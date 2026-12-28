//! The person's theme (DESIGN.md §X.17, kit v1): `app.app.theme` reads and
//! `app.app.set_theme` writes one runtime record per person,
//! `theme_<username>` in the store's `runtime` library.
//!
//! - It is made only when someone picks a theme, and only for them.
//! - It follows the person: another sign-in of the same person reads it.
//! - The security user records are never touched.
//! - Devices (other Newbound peers, which sign in as users with a
//!   36-character id) and anonymous callers get no record.

mod common;

use common::{command_id, Client, Instance};
use std::fs;
use std::path::{Path, PathBuf};

fn theme(c: &mut Client) -> (String, bool, bool) {
    let r = c.get("/app/theme").json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let d = r.get_object("data");
    (d.get_string("theme"), d.get_boolean("saved"), d.get_boolean("person"))
}

fn set(c: &mut Client, id: &str) -> ndata::dataobject::DataObject {
    c.get(&format!("/app/set_theme?theme={}", common::encode(id))).json()
}

/// Every theme record in the instance's store: (file name, content).
fn records(dir: &Path) -> Vec<(String, String)> {
    fn walk(d: &Path, out: &mut Vec<PathBuf>) {
        if let Ok(rd) = fs::read_dir(d) {
            for e in rd.flatten() {
                let p = e.path();
                if p.is_dir() { walk(&p, out); } else { out.push(p); }
            }
        }
    }
    let mut files = Vec::new();
    walk(&dir.join("data").join("runtime"), &mut files);
    let mut out: Vec<(String, String)> = files
        .into_iter()
        .filter(|p| p.file_name().map(|n| n.to_string_lossy().starts_with("theme_")).unwrap_or(false))
        .map(|p| (p.file_name().unwrap().to_string_lossy().to_string(), fs::read_to_string(&p).unwrap_or_default()))
        .collect();
    out.sort();
    out
}

fn users(dir: &Path) -> Vec<(String, Vec<u8>)> {
    let mut out: Vec<(String, Vec<u8>)> = fs::read_dir(dir.join("users"))
        .unwrap()
        .flatten()
        .map(|e| (e.file_name().to_string_lossy().to_string(), fs::read(e.path()).unwrap()))
        .collect();
    out.sort();
    out
}

#[test]
fn the_theme_is_a_record_per_person() {
    let inst = Instance::start();
    let users0 = users(&inst.dir);

    // nobody has picked: the default, and no record
    let mut admin = inst.login_admin();
    assert_eq!(theme(&mut admin), ("graphite".to_string(), false, true));
    assert!(records(&inst.dir).is_empty(), "a record before anyone picked: {:?}", records(&inst.dir));

    // the admin picks Half-Light
    let r = set(&mut admin, "half-light");
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    assert_eq!(theme(&mut admin), ("half-light".to_string(), true, true));
    let recs = records(&inst.dir);
    assert_eq!(recs.len(), 1, "{:?}", recs);
    assert_eq!(recs[0].0, "theme_admin");
    assert!(recs[0].1.contains("\"half-light\"") && recs[0].1.contains("\"admin\""), "{}", recs[0].1);

    // it follows the person: a second sign-in (another browser) reads it
    let mut admin2 = inst.login_admin();
    assert_eq!(theme(&mut admin2).0, "half-light");

    // someone else doesn't get it, and gets no record by reading
    let mut user = inst.login_user();
    assert_eq!(theme(&mut user), ("graphite".to_string(), false, true));
    assert_eq!(records(&inst.dir).len(), 1);

    // their own pick is theirs alone
    let r = set(&mut user, "graphite");
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    assert_eq!(theme(&mut user), ("graphite".to_string(), true, true));
    assert_eq!(theme(&mut admin).0, "half-light");
    let names: Vec<String> = records(&inst.dir).into_iter().map(|r| r.0).collect();
    assert_eq!(names, ["theme_admin", "theme_tester"]);

    // the security user records never changed
    assert!(users(&inst.dir) == users0, "picking a theme changed a file in users/");
}

#[test]
fn anonymous_callers_and_devices_get_no_theme() {
    let inst = Instance::start();

    // not signed in: the default, refused, no record
    let mut anon = inst.client();
    assert_eq!(theme(&mut anon), ("graphite".to_string(), false, false));
    let r = set(&mut anon, "half-light");
    assert_eq!(r.get_string("status"), "err", "{}", r.to_string());

    // a device: a user with a peer's 36-character id
    let device = "0f8fad5b-d9cb-469f-a165-70867728950e";
    let password = common::random_token();
    let mut admin = inst.login_admin();
    let args = format!(
        r#"{{"id":"{}","displayname":"A device","password":"{}","groups":["testers"],"keepalive":null,"address":null,"port":null}}"#,
        device, password
    );
    let r = admin.exec("security", &command_id("security", "security", "setuser"), &args).json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let users0 = users(&inst.dir);

    let mut dev = inst.login(device, &password);
    assert_eq!(theme(&mut dev), ("graphite".to_string(), false, false));
    let r = set(&mut dev, "half-light");
    assert_eq!(r.get_string("status"), "err", "{}", r.to_string());
    assert_eq!(r.get_string("msg"), "Devices get no theme.");

    assert!(records(&inst.dir).is_empty(), "a record for an anonymous caller or a device: {:?}", records(&inst.dir));
    assert!(users(&inst.dir) == users0, "a theme call changed a file in users/");
}

#[test]
fn a_theme_id_is_a_plain_name() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    for bad in ["", "Half-Light", "half light", "../../users/admin", "x".repeat(65).as_str()] {
        let r = set(&mut admin, bad);
        assert_eq!(r.get_string("status"), "err", "{:?} was taken: {}", bad, r.to_string());
    }
    assert!(records(&inst.dir).is_empty(), "{:?}", records(&inst.dir));
    assert_eq!(theme(&mut admin), ("graphite".to_string(), false, true));
}

#[test]
fn deleting_a_user_removes_their_theme() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let mut user = inst.login_user();
    assert_eq!(set(&mut admin, "half-light").get_string("status"), "ok");
    assert_eq!(set(&mut user, "half-light").get_string("status"), "ok");
    let names: Vec<String> = records(&inst.dir).into_iter().map(|r| r.0).collect();
    assert_eq!(names, ["theme_admin", "theme_tester"]);

    let r = admin.get(&format!("/security/deleteuser?id={}", common::USER)).json();
    assert_eq!(r.get_string("msg"), "OK", "{}", r.to_string());
    let names: Vec<String> = records(&inst.dir).into_iter().map(|r| r.0).collect();
    assert_eq!(names, ["theme_admin"], "the deleted user's theme record stayed");
    assert_eq!(theme(&mut admin).0, "half-light", "someone else's theme went too");

    // a user who never picked a theme: deleting works the same
    let r = admin.get("/security/deleteuser?id=nobody-here").json();
    assert_eq!(r.get_string("msg"), "Not found", "{}", r.to_string());
}
