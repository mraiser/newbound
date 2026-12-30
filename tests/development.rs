//! Development's library and control commands, each run on its own
//! disposable instance: what Libraries' New library, New control, meta,
//! delete and delete library buttons rely on (the kit-move ledger's
//! DEV-07, DEV-09, DEV-10, DEV-11 and DEV-16). The page checks names before
//! it sends them; these tests hold what the commands themselves do.

mod common;

use common::{command_id, Client, Instance, Response};
use ndata::dataobject::DataObject;

fn json(r: &Response, what: &str) -> DataObject {
    assert_eq!(r.status, 200, "{}: HTTP {}: {}", what, r.status, r.text());
    r.json()
}

fn assert_ok(r: &Response, what: &str) -> DataObject {
    let j = json(r, what);
    assert_eq!(j.get_string("status"), "ok", "{}: {}", what, r.text());
    j
}

fn assert_denied(r: &Response, what: &str) {
    let j = json(r, what);
    assert_eq!(j.get_string("status"), "err", "{} should be denied: {}", what, r.text());
    assert!(j.get_string("msg").starts_with("UNAUTHORIZED"), "{}: {}", what, r.text());
}

/// A command whose own answer says it refused: the HTTP call works, and
/// the text says why.
fn assert_refused(r: &Response, what: &str, says: &str) {
    let t = r.text();
    assert_eq!(r.status, 200, "{}: HTTP {}: {}", what, r.status, t);
    assert!(t.contains("\"err\""), "{} should be refused: {}", what, t);
    assert!(t.contains(says), "{}: expected {:?} in {}", what, says, t);
}

struct Dev {
    add_library: String,
    list_libraries: String,
    create_control: String,
    list_controls: String,
    delete_control: String,
    delete_library: String,
    set_library_meta: String,
}

impl Dev {
    fn new() -> Dev {
        let id = |c: &str| command_id("dev", "code", c);
        Dev {
            add_library: id("add_library"),
            list_libraries: id("list_libraries"),
            create_control: id("create_control"),
            list_controls: id("list_controls"),
            delete_control: id("delete_control"),
            delete_library: id("delete_library"),
            set_library_meta: id("set_library_meta"),
        }
    }

    fn control_names(&self, c: &mut Client, lib: &str) -> Vec<String> {
        let j = assert_ok(&c.exec("dev", &self.list_controls, &format!(r#"{{"lib":"{}"}}"#, lib)), "list_controls");
        j.get_array("data").objects().into_iter().map(|d| d.object().get_string("name")).collect()
    }
}

fn meta(inst: &Instance, lib: &str) -> DataObject {
    let p = inst.dir.join("data").join(lib).join("meta.json");
    DataObject::from_string(&std::fs::read_to_string(&p).unwrap_or_else(|e| panic!("{}: {}", p.display(), e)))
}

// ---------------------------------------------------------------- DEV-07, DEV-09, DEV-16, DEV-10

#[test]
fn dev_new_library_new_control_and_delete_in_order() {
    let inst = Instance::start();
    let dev = Dev::new();
    let lib_dir = inst.dir.join("data").join("kmlib");

    // Only an admin makes a library.
    let mut anon = inst.client();
    let mut user = inst.login_user();
    assert_denied(&anon.exec("dev", &dev.add_library, r#"{"lib":"kmlib"}"#), "add_library as anonymous");
    assert_denied(&user.exec("dev", &dev.add_library, r#"{"lib":"kmlib"}"#), "add_library as a plain user");
    assert!(!lib_dir.exists(), "a denied add_library made {}", lib_dir.display());

    // New library: made in the instance, never the checkout; listed at once.
    let mut admin = inst.login_admin();
    let r = assert_ok(&admin.exec("dev", &dev.add_library, r#"{"lib":"kmlib"}"#), "add_library");
    assert!(r.get_string("msg").starts_with("OK"), "add_library: {}", r.to_string());
    assert!(lib_dir.join("meta.json").is_file(), "no {}", lib_dir.join("meta.json").display());
    assert!(!common::repo_root().join("data").join("kmlib").exists());
    let libs = assert_ok(&admin.exec("dev", &dev.list_libraries, "{}"), "list_libraries");
    assert!(libs.to_string().contains("\"kmlib\""), "list_libraries lacks kmlib: {}", libs.to_string());

    // The same name again changes nothing (the page refuses it before sending).
    let r = assert_ok(&admin.exec("dev", &dev.add_library, r#"{"lib":"kmlib"}"#), "add_library again");
    assert!(r.get_string("msg").contains("already exists"), "add_library again: {}", r.to_string());

    // New control: only an admin; listed in the library; admin only (no readers, no groups label).
    let args = r#"{"lib":"kmlib","name":"first","desc":"A test control.","author":"tester"}"#;
    assert_denied(&user.exec("dev", &dev.create_control, args), "create_control as a plain user");
    assert!(dev.control_names(&mut admin, "kmlib").is_empty());
    let r = assert_ok(&admin.exec("dev", &dev.create_control, args), "create_control");
    // FLAT commands answer at the top level, beside status.
    assert_eq!(r.get_string("created"), "true", "create_control: {}", r.to_string());
    let ctlid = r.get_string("id");
    assert_eq!(dev.control_names(&mut admin, "kmlib"), vec!["first".to_string()]);
    let p = (ctlid.clone() + "________________")[..16].to_string();
    let rec = lib_dir.join(&p[0..4]).join(&p[4..8]).join(&p[8..12]).join(&p[12..16]).join(&ctlid);
    let rec = DataObject::from_string(&std::fs::read_to_string(&rec).expect("control record"));
    assert_eq!(rec.get_array("readers").len(), 0, "a new control should be admin only: {}", rec.to_string());
    assert!(!rec.get_object("data").has("groups"), "a new control carries no groups label: {}", rec.to_string());

    // A name the library already has is refused, and nothing is added.
    assert_refused(&admin.exec("dev", &dev.create_control, args), "create_control again", "already exists");
    assert_eq!(dev.control_names(&mut admin, "kmlib"), vec!["first".to_string()]);

    // delete library refuses while the library has a control.
    let del_lib = r#"{"lib":"kmlib","author":"tester"}"#;
    assert_denied(&user.exec("dev", &dev.delete_library, del_lib), "delete_library as a plain user");
    assert_refused(&admin.exec("dev", &dev.delete_library, del_lib), "delete_library with a control", "delete them first");
    assert!(lib_dir.join("meta.json").is_file(), "a refused delete_library removed the library");

    // delete on the control card, then delete library works.
    let del_ctl = r#"{"lib":"kmlib","ctl":"first","author":"tester"}"#;
    assert_denied(&user.exec("dev", &dev.delete_control, del_ctl), "delete_control as a plain user");
    assert_ok(&admin.exec("dev", &dev.delete_control, del_ctl), "delete_control");
    assert!(dev.control_names(&mut admin, "kmlib").is_empty(), "delete_control left the control listed");
    assert_ok(&admin.exec("dev", &dev.delete_library, del_lib), "delete_library");
    assert!(!lib_dir.join("meta.json").exists(), "delete_library left {}", lib_dir.display());
}

// ---------------------------------------------------------------- DEV-11

#[test]
fn dev_library_meta_replaces_but_never_clears_the_description() {
    let inst = Instance::start();
    let dev = Dev::new();
    let mut admin = inst.login_admin();
    assert_ok(&admin.exec("dev", &dev.add_library, r#"{"lib":"kmmeta"}"#), "add_library");

    let mut user = inst.login_user();
    let set = r#"{"lib":"kmmeta","desc":"First words.","groups":""}"#;
    assert_denied(&user.exec("dev", &dev.set_library_meta, set), "set_library_meta as a plain user");
    assert!(!meta(&inst, "kmmeta").has("desc"), "a denied set_library_meta wrote a description");

    let r = assert_ok(&admin.exec("dev", &dev.set_library_meta, set), "set_library_meta");
    assert!(r.get_boolean("changed"), "{}", r.to_string());
    assert_eq!(meta(&inst, "kmmeta").get_string("desc"), "First words.");

    let r = assert_ok(
        &admin.exec("dev", &dev.set_library_meta, r#"{"lib":"kmmeta","desc":"Second words.","groups":""}"#),
        "set_library_meta again",
    );
    assert!(r.get_boolean("changed"));
    assert_eq!(meta(&inst, "kmmeta").get_string("desc"), "Second words.");

    // An empty description changes nothing: meta can replace it, not clear it.
    let r = assert_ok(
        &admin.exec("dev", &dev.set_library_meta, r#"{"lib":"kmmeta","desc":"","groups":""}"#),
        "set_library_meta empty",
    );
    assert!(!r.get_boolean("changed"), "{}", r.to_string());
    assert_eq!(meta(&inst, "kmmeta").get_string("desc"), "Second words.");
}

// ---------------------------------------------------------------- DEV-L60 (the rename's tool)

#[test]
fn dev_rename_control_keeps_the_id_and_refuses_what_it_must() {
    let inst = Instance::start();
    let dev = Dev::new();
    let rename = command_id("dev", "code", "rename_control");
    let mut admin = inst.login_admin();
    let mut user = inst.login_user();
    assert_ok(&admin.exec("dev", &dev.add_library, r#"{"lib":"kmren"}"#), "add_library");
    let made = assert_ok(&admin.exec("dev", &dev.create_control, r#"{"lib":"kmren","name":"shelf","desc":"","author":"tester"}"#), "create_control shelf");
    assert_ok(&admin.exec("dev", &dev.create_control, r#"{"lib":"kmren","name":"other","desc":"","author":"tester"}"#), "create_control other");
    let id = made.get_string("id");

    // Only an admin renames; a refused rename changes nothing.
    let args = r#"{"lib":"kmren","ctl":"shelf","to":"libs","author":"tester"}"#;
    assert_denied(&user.exec("dev", &rename, args), "rename_control as a plain user");
    assert_refused(&admin.exec("dev", &rename, r#"{"lib":"kmren","ctl":"shelf","to":"Bad Name","author":""}"#), "a name outside the rules", "isn't a control name");
    assert_refused(&admin.exec("dev", &rename, r#"{"lib":"kmren","ctl":"shelf","to":"other","author":""}"#), "a taken name", "already has a control named");
    assert_refused(&admin.exec("dev", &rename, r#"{"lib":"kmren","ctl":"nope","to":"libs","author":""}"#), "an unknown control", "not found");
    let mut names = dev.control_names(&mut admin, "kmren");
    names.sort();
    assert_eq!(names, vec!["other".to_string(), "shelf".to_string()]);

    // The rename: the index and the record say the new name, under the same id.
    let r = assert_ok(&admin.exec("dev", &rename, args), "rename_control");
    assert_eq!(r.get_string("id"), id, "rename_control changed the id: {}", r.to_string());
    let mut names = dev.control_names(&mut admin, "kmren");
    names.sort();
    assert_eq!(names, vec!["libs".to_string(), "other".to_string()]);
    let p = (id.clone() + "________________")[..16].to_string();
    let rec = inst.dir.join("data").join("kmren").join(&p[0..4]).join(&p[4..8]).join(&p[8..12]).join(&p[12..16]).join(&id);
    let rec = DataObject::from_string(&std::fs::read_to_string(&rec).expect("control record"));
    assert_eq!(rec.get_object("data").get_string("name"), "libs", "the record keeps its old name: {}", rec.to_string());
}
