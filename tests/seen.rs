//! The failures a person has seen (kit 12's ui.seen): `app.app.seen` reads and
//! `app.app.set_seen` adds to one runtime record per person,
//! `seen_<username>` in the store's `runtime` library. A failure flashes in
//! Half-Light until it is in this list, so the list must belong to the
//! person and survive a reload.
//!
//! - It is made only when someone sees a failure, and only for them.
//! - It follows the person: another sign-in of the same person reads it.
//! - Keys are plain lines; the list keeps the 1000 newest, a key seen again
//!   moves to the newest end.
//! - Devices and anonymous callers get no record; the security user
//!   records are never touched; deleting a user removes theirs.

mod common;

use common::{command_id, Client, Instance};
use std::fs;
use std::path::{Path, PathBuf};

fn seen(c: &mut Client) -> (Vec<String>, bool) {
    let r = c.get("/app/seen").json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let d = r.get_object("data");
    let keys = d.get_array("keys").objects().into_iter().map(|k| k.string()).collect();
    (keys, d.get_boolean("person"))
}

fn mark(c: &mut Client, keys: &[&str]) -> ndata::dataobject::DataObject {
    c.get(&format!("/app/set_seen?keys={}", common::encode(&keys.join("\n")))).json()
}

/// Every seen record in the instance's store: (file name, content).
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
        .filter(|p| p.file_name().map(|n| n.to_string_lossy().starts_with("seen_")).unwrap_or(false))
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
fn the_seen_list_is_a_record_per_person() {
    let inst = Instance::start();
    let users0 = users(&inst.dir);

    // nobody has seen anything: an empty list, and no record
    let mut admin = inst.login_admin();
    assert_eq!(seen(&mut admin), (vec![], true));
    assert!(records(&inst.dir).is_empty(), "{:?}", records(&inst.dir));

    // the admin sees two failures
    let r = mark(&mut admin, &["automations/run/r1", "alert/dev.test/4"]);
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    assert_eq!(r.get_object("data").get_int("added"), 2);
    assert_eq!(seen(&mut admin).0, ["automations/run/r1", "alert/dev.test/4"]);

    // the same again adds nothing, and moves it to the newest end
    let r = mark(&mut admin, &["automations/run/r1"]);
    assert_eq!(r.get_object("data").get_int("added"), 0);
    assert_eq!(seen(&mut admin).0, ["alert/dev.test/4", "automations/run/r1"]);

    // it follows the person: another sign-in (another browser) reads it
    let mut admin2 = inst.login_admin();
    assert_eq!(seen(&mut admin2).0.len(), 2);

    // someone else has seen nothing
    let mut user = inst.login_user();
    assert_eq!(seen(&mut user), (vec![], true));
    assert_eq!(mark(&mut user, &["automations/run/r9"]).get_string("status"), "ok");
    assert_eq!(seen(&mut user).0, ["automations/run/r9"]);
    assert_eq!(seen(&mut admin).0.len(), 2);
    let names: Vec<String> = records(&inst.dir).into_iter().map(|r| r.0).collect();
    assert_eq!(names, ["seen_admin", "seen_tester"]);

    assert!(users(&inst.dir) == users0, "the seen list changed a file in users/");
}

#[test]
fn the_list_keeps_the_newest_thousand_and_takes_only_plain_keys() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    for bad in [String::new(), "x".repeat(201), "a\u{1}b".to_string()] {
        let r = mark(&mut admin, &[bad.as_str()]);
        assert_eq!(r.get_string("status"), "err", "{:?} was taken: {}", bad, r.to_string());
    }
    let many: Vec<String> = (0..101).map(|i| format!("k{}", i)).collect();
    let r = mark(&mut admin, &many.iter().map(|s| s.as_str()).collect::<Vec<_>>());
    assert_eq!(r.get_string("status"), "err", "101 keys in one call were taken");
    assert!(records(&inst.dir).is_empty());

    for n in 0..11 {
        let keys: Vec<String> = (0..100).map(|i| format!("f{}", n * 100 + i)).collect();
        let r = mark(&mut admin, &keys.iter().map(|s| s.as_str()).collect::<Vec<_>>());
        assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    }
    let (keys, _) = seen(&mut admin);
    assert_eq!(keys.len(), 1000);
    assert_eq!(keys[0], "f100", "the oldest hundred went");
    assert_eq!(keys[999], "f1099");
}

#[test]
fn anonymous_callers_and_devices_keep_no_list() {
    let inst = Instance::start();

    let mut anon = inst.client();
    assert_eq!(seen(&mut anon), (vec![], false));
    let r = mark(&mut anon, &["x/1"]);
    assert_eq!(r.get_string("status"), "err", "{}", r.to_string());

    let device = "0f8fad5b-d9cb-469f-a165-70867728950e";
    let password = common::random_token();
    let mut admin = inst.login_admin();
    let args = format!(
        r#"{{"id":"{}","displayname":"A device","password":"{}","groups":["testers"],"keepalive":null,"address":null,"port":null}}"#,
        device, password
    );
    let r = admin.exec("security", &command_id("security", "security", "setuser"), &args).json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let mut dev = inst.login(device, &password);
    assert_eq!(seen(&mut dev), (vec![], false));
    let r = mark(&mut dev, &["x/1"]);
    assert_eq!(r.get_string("msg"), "Devices keep no seen list.");
    assert!(records(&inst.dir).is_empty(), "{:?}", records(&inst.dir));
}

#[test]
fn deleting_a_user_removes_their_seen_list() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let mut user = inst.login_user();
    assert_eq!(mark(&mut admin, &["a/1"]).get_string("status"), "ok");
    assert_eq!(mark(&mut user, &["a/1"]).get_string("status"), "ok");
    let r = admin.get(&format!("/security/deleteuser?id={}", common::USER)).json();
    assert_eq!(r.get_string("msg"), "OK", "{}", r.to_string());
    let names: Vec<String> = records(&inst.dir).into_iter().map(|r| r.0).collect();
    assert_eq!(names, ["seen_admin"], "the deleted user's seen list stayed");
    assert_eq!(seen(&mut admin).0, ["a/1"], "someone else's list went too");
}
