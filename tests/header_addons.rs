//! Header add-ons (`app.app.header_addons`): the buttons another library adds
//! to the shared header's Newbound-wide group, declared in
//! `data/<lib>/_ASSETS/header.json`. Only entries of an active app, whose
//! control the caller may read and whose `needs` the caller is in; bad
//! entries are skipped. The browser side (the button, the drawer) is checked
//! by the kit-move task `addons` (tools/kitmove/apps/addons.mjs).

mod common;

use common::{command_id, Instance};
use ndata::dataobject::DataObject;
use std::fs;
use std::path::Path;

const DEMO_HEADER: &str = r#"{"addons":[
 {"id":"demo.chat","label":"Demo chat","title":"Chat about this page","icon":"chat.svg","control":"demo:chat","needs":["chatters"],"askFromHelp":true,"askLabel":"Ask the demo"},
 {"id":"demo.open","label":"Open","icon":"chat.svg","control":"demo:open","askFromHelp":true},
 {"id":"demo.locked","label":"Locked","icon":"chat.svg","control":"demo:locked","needs":[],"askFromHelp":"yes"},
 {"id":"other.chat","label":"Not this library's id","icon":"chat.svg","control":"demo:chat"},
 {"id":"demo.Bad Name","label":"Bad id","icon":"chat.svg","control":"demo:chat"},
 {"id":"demo.elsewhere","label":"Another library's control","icon":"chat.svg","control":"app:header"},
 {"id":"demo.nosuch","label":"No such control","icon":"chat.svg","control":"demo:nosuch"},
 {"id":"demo.path","label":"Icon path","icon":"../app/chat.svg","control":"demo:open"},
 {"id":"demo.png","label":"Not an svg","icon":"chat.png","control":"demo:open"},
 {"id":"demo.site","label":"Another site","icon":"https://example.com/x.svg","control":"demo:open"},
 {"id":"demo.gone","label":"Missing icon file","icon":"gone.svg","control":"demo:open"},
 {"id":"demo.nolabel","icon":"chat.svg","control":"demo:open"},
 {"id":"demo.needs","label":"Needs not a list","icon":"chat.svg","control":"demo:open","needs":"admin"},
 {"id":"demo.chat","label":"Same id again","icon":"chat.svg","control":"demo:open"},
 {"id":"demo.long","label":"A label that is far too long for a header button","icon":"chat.svg","control":"demo:open"},
 {"id":"demo.fifth","label":"Fifth","icon":"chat.svg","control":"demo:open"}
]}"#;

const IDLE_HEADER: &str = r#"{"addons":[{"id":"idle.chat","label":"Idle","icon":"chat.svg","control":"idle:chat"}]}"#;

const ICON: &str = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>"#;

/// A store record at its sharded path (flowlang's DataStore::get_data_file).
fn record(lib_dir: &Path, id: &str, readers: &str, data: &str) -> std::io::Result<()> {
    let padded: String = id.chars().chain(std::iter::repeat('_')).take(16).collect();
    let mut p = lib_dir.to_path_buf();
    for i in 0..4 {
        p = p.join(&padded[i * 4..i * 4 + 4]);
    }
    fs::create_dir_all(&p)?;
    fs::write(
        p.join(id),
        format!(r#"{{"data":{},"id":"{}","readers":{},"writers":[],"time":0,"username":"system"}}"#, data, id, readers),
    )
}

/// A library with controls (name, id, readers) and a header.json.
fn library(dir: &Path, lib: &str, readers: &str, ctls: &[(&str, &str, &str)], header: &str) -> std::io::Result<()> {
    let d = dir.join("data").join(lib);
    fs::create_dir_all(d.join("_ASSETS"))?;
    fs::write(d.join("meta.json"), format!(r#"{{"readers":{},"username":"system","writers":[]}}"#, readers))?;
    fs::write(d.join("_ASSETS").join("header.json"), header)?;
    fs::write(d.join("_ASSETS").join("chat.svg"), ICON)?;
    let list: Vec<String> = ctls.iter().map(|(n, id, _)| format!(r#"{{"id":"{}","name":"{}"}}"#, id, n)).collect();
    record(&d, "controls", "[]", &format!(r#"{{"list":[{}]}}"#, list.join(",")))?;
    for (n, id, r) in ctls {
        record(&d, id, r, &format!(r#"{{"name":"{}","lib":"{}","ctl":"{}","cmd":[]}}"#, n, lib, id))?;
    }
    // its app: runtime/<lib>/app.properties, active only when config.apps names it
    let rt = dir.join("runtime").join(lib);
    fs::create_dir_all(&rt)?;
    fs::write(rt.join("app.properties"), format!("id={0}\nname={0}\nctldb={0}\nctlid={1}\nlibraries={0}\n", lib, ctls[0].1))
}

/// The demo app (active) and the idle app (installed, turned off).
fn prepare(dir: &Path) -> std::io::Result<()> {
    library(dir, "demo", r#"["testers"]"#, &[
        ("chat", "democtlchat", r#"["testers"]"#),
        ("open", "democtlopen", r#"["testers"]"#),
        ("locked", "democtllocked", "[]"),
    ], DEMO_HEADER)?;
    library(dir, "idle", r#"["testers"]"#, &[("chat", "idlectlchat", r#"["testers"]"#)], IDLE_HEADER)
}

fn with_demo(security: &str) -> Instance {
    Instance::start_prepared(common::DEFAULT_APPS, &[("apps", "app,dev,security,demo"), ("security", security)], prepare)
}

fn addons(c: &mut common::Client) -> Vec<DataObject> {
    let r = c.get("/app/header_addons").json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    r.get_object("data").get_array("list").objects().into_iter().map(|d| d.object()).collect()
}

fn ids(list: &[DataObject]) -> Vec<String> {
    list.iter().map(|o| o.get_string("id")).collect()
}

/// Puts the fixture user in `groups` (before they log in).
fn set_user_groups(inst: &Instance, groups: &str) {
    let mut admin = inst.login_admin();
    let args = format!(r#"{{"id":"{}","displayname":"Test User","password":"","groups":{},"keepalive":null,"address":null,"port":null}}"#, common::USER, groups);
    let r = admin.exec("security", &command_id("security", "security", "setuser"), &args).json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
}

#[test]
fn ask_from_help_is_passed_through() {
    let inst = with_demo("on");
    let list = addons(&mut inst.login_admin());
    let by = |id: &str| list.iter().find(|o| o.get_string("id") == id).cloned().unwrap();
    // askFromHelp true: the flag and the button's words (askLabel, else "Ask <label>")
    let chat = by("demo.chat");
    assert!(chat.get_boolean("ask_from_help"), "{}", chat.to_string());
    assert_eq!(chat.get_string("ask_label"), "Ask the demo");
    let open = by("demo.open");
    assert!(open.get_boolean("ask_from_help"));
    assert_eq!(open.get_string("ask_label"), "Ask Open");
    // anything but true (here "yes") and no flag at all: neither field
    for id in ["demo.locked", "demo.long"] {
        let o = by(id);
        assert!(!o.has("ask_from_help") && !o.has("ask_label"), "{}", o.to_string());
    }
}

#[test]
fn admin_sees_valid_entries_of_active_apps() {
    let inst = with_demo("on");
    let list = addons(&mut inst.login_admin());
    // bad entries skipped, the same id once, at most four, the idle app's none
    assert_eq!(ids(&list), ["demo.chat", "demo.open", "demo.locked", "demo.long"], "{:?}", list.iter().map(|o| o.to_string()).collect::<Vec<_>>());
    let chat = &list[0];
    assert_eq!(chat.get_string("lib"), "demo");
    assert_eq!(chat.get_string("label"), "Demo chat");
    assert_eq!(chat.get_string("title"), "Chat about this page");
    assert_eq!(chat.get_string("icon_url"), "/app/asset/demo/chat.svg");
    assert_eq!(chat.get_string("control"), "demo:chat");
    assert_eq!(list[1].get_string("title"), "Open", "no title: the label");
    let long = list[3].get_string("label");
    assert!(long.chars().count() <= 24 && long.ends_with('…'), "a long label is clipped: {}", long);

    // its icon is served by app.asset
    let icon = inst.login_admin().get("/app/asset/demo/chat.svg");
    assert_eq!(icon.status, 200);
    assert!(icon.text().contains("<svg"), "{}", icon.text());

    // each bad entry is logged, naming the file
    let log = inst.log();
    for why in ["other.chat", "demo:nosuch", "app:header", "../app/chat.svg", "chat.png", "gone.svg", "demo.Bad Name", "demo.nolabel", "demo.needs"] {
        assert!(log.lines().any(|l| l.contains("data/demo/_ASSETS/header.json") && l.contains(why)), "no warning about {}:\n{}", why, log);
    }
}

#[test]
fn needs_and_control_readers_decide_for_others() {
    let inst = with_demo("on");
    // in testers (may read demo:chat and demo:open), not in chatters
    let list = addons(&mut inst.login_user());
    assert_eq!(ids(&list), ["demo.open", "demo.long", "demo.fifth"], "not demo.chat (needs chatters), not demo.locked (its control)");

    // in chatters too: demo.chat shows
    set_user_groups(&inst, r#"["testers","chatters"]"#);
    let list = addons(&mut inst.login_user());
    assert_eq!(ids(&list), ["demo.chat", "demo.open", "demo.long", "demo.fifth"]);

    // in chatters only: the library is no longer readable, so nothing
    set_user_groups(&inst, r#"["chatters"]"#);
    assert!(addons(&mut inst.login_user()).is_empty());

    // nobody signed in: nothing
    assert!(addons(&mut inst.client()).is_empty());
}

#[test]
fn with_security_off_everyone_sees_them() {
    let inst = with_demo("off");
    let list = addons(&mut inst.client());
    assert_eq!(ids(&list), ["demo.chat", "demo.open", "demo.locked", "demo.long"]);
}

#[test]
fn an_inactive_apps_entries_are_skipped() {
    // idle is installed with a valid header.json; turned on (demo off), it shows
    let inst = Instance::start_prepared(common::DEFAULT_APPS, &[("apps", "app,dev,security,idle")], prepare);
    assert_eq!(ids(&addons(&mut inst.login_admin())), ["idle.chat"], "turned on, idle's add-on shows; demo's don't");
    // turned off (not in config.apps), it doesn't
    let inst = with_demo("on");
    let all = ids(&addons(&mut inst.login_admin()));
    assert!(!all.contains(&"idle.chat".to_string()), "turned off, it doesn't: {:?}", all);
}

#[test]
fn header_addons_is_a_pure_read_open_to_anyone() {
    let inst = with_demo("on");
    let rec = common::store_record("app", &command_id("app", "app", "header_addons"));
    let readers: Vec<String> = rec.get_array("readers").objects().into_iter().map(|d| d.string()).collect();
    assert_eq!(readers, ["anonymous"]);
    let mut admin = inst.login_admin();
    addons(&mut admin);
    let before: Vec<_> = walk(&inst.dir.join("runtime"));
    for _ in 0..3 {
        addons(&mut admin);
    }
    assert_eq!(walk(&inst.dir.join("runtime")), before, "header_addons must not write");
}

fn walk(p: &Path) -> Vec<(String, u64)> {
    let mut out = Vec::new();
    if let Ok(rd) = fs::read_dir(p) {
        for e in rd.flatten() {
            let path = e.path();
            if path.is_dir() {
                out.extend(walk(&path));
            } else if let Ok(m) = e.metadata() {
                out.push((path.display().to_string(), m.len()));
            }
        }
    }
    out.sort();
    out
}
