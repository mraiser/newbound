use flowlang::datastore::DataStore;
use flowlang::flowlang::system::time::time;
use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "to", "author", "nn_sessionid"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: String = o.get_string("to");
        let arg_3: String = o.get_string("author");
        let arg_4: String = o.get_string("nn_sessionid");
        rename_control(arg_0, arg_1, arg_2, arg_3, arg_4)
    })
}

pub fn rename_control(lib: String, ctl: String, to: String, author: String, nn_sessionid: String) -> DataObject {
// rename_control - gives a control a new name and keeps everything else: its
// id, its facets, its commands, its timers and events, and its patch journal
// (the journal is keyed by the id, not the name). The record's name and the
// library's controls index (data.list, the single source of name -> id) change
// together. A taken name, an unknown control or a name outside the rules
// (lowercase letters, digits and _, starting with a letter) is refused and
// nothing changes. JOURNALED on the control's patch journal (facet "control",
// op "rename"). Code that mounts the control by name, plugin registrations
// that target it, and its generated Rust module (newbound rebuild) follow
// separately.

let author = {
    let a = author.trim().to_string();
    if !a.is_empty() { a } else {
        let mut who = String::new();
        if !nn_sessionid.is_empty() {
            let system = DataStore::globals().get_object("system");
            if system.has("sessions") {
                let sessions = system.get_object("sessions");
                if sessions.has(&nn_sessionid) {
                    let session = sessions.get_object(&nn_sessionid);
                    if session.has("user") {
                        who = session.get_object("user").try_get_string("displayname").unwrap_or_default();
                    }
                    if who.trim().is_empty() {
                        who = session.try_get_string("username").unwrap_or_default();
                    }
                }
            }
        }
        if who.trim().is_empty() { "anonymous".to_string() } else { who }
    }
};

fn refuse(msg: &str) -> DataObject {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", msg);
    o
}

let to = to.trim().to_string();
let ctl = ctl.trim().to_string();
let good = !to.is_empty()
    && to.chars().next().map(|c| c.is_ascii_lowercase()).unwrap_or(false)
    && to.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_');
if !good {
    return refuse(&format!("'{}' isn't a control name: lowercase letters, digits and _ only, starting with a letter", to));
}
if to == ctl {
    return refuse(&format!("Control '{}' already has that name", ctl));
}

let store = DataStore::new();
if !store.exists(&lib, &"controls".to_string()) {
    return refuse(&format!("Library '{}' has no controls index (does it exist?)", lib));
}
let mut index = store.get_data(&lib, &"controls".to_string());
let mut index_data = index.get_object("data");
let list = if index_data.has("list") { index_data.get_array("list") } else { DataArray::new() };

let mut at: Option<usize> = None;
let mut ctlid = String::new();
for i in 0..list.len() {
    let item = match list.try_get_object(i) { Ok(x) => x, Err(_) => continue };
    let name = item.try_get_string("name").unwrap_or_default();
    if name == to {
        return refuse(&format!("Library '{}' already has a control named '{}'", lib, to));
    }
    if name == ctl && at.is_none() {
        at = Some(i);
        ctlid = item.try_get_string("id").unwrap_or_default();
    }
}
let at = match at {
    Some(i) if !ctlid.is_empty() && store.exists(&lib, &ctlid) => i,
    _ => return refuse(&format!("Control '{}' not found in library '{}'", ctl, lib)),
};

// the record: only its name changes
let mut record = store.get_data(&lib, &ctlid);
let mut data_obj = record.get_object("data");
data_obj.put_string("name", &to);
record.put_object("data", data_obj);
record.put_int("time", time());
store.set_data(&lib, &ctlid, record);

// the index: the same entry, the new name
let mut entry = list.get_object(at);
entry.put_string("name", &to);
index_data.put_array("list", list);
index.put_object("data", index_data);
index.put_int("time", time());
store.set_data(&lib, &"controls".to_string(), index);

let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_string("id", &ctlid);
o.put_string("lib", &lib);
o.put_string("from", &ctl);
o.put_string("to", &to);

// JOURNAL: a problem with the journal is reported on the result, never as a
// failed rename.
let mut was = DataObject::new();
was.put_string("name", &ctl);
let mut now = DataObject::new();
now.put_string("name", &to);
let mut j_entry = DataObject::new();
j_entry.put_string("author", &author);
j_entry.put_string("facet", "control");
j_entry.put_string("cmd", "");
j_entry.put_string("op", "rename");
j_entry.put_string("old", &was.to_string());
j_entry.put_string("new", &now.to_string());
j_entry.put_string("label", &format!("rename control {}.{} to {}.{}", lib, ctl, lib, to));
let j_r = crate::dev::code::patch_journal::patch_journal("append".to_string(), lib.clone(), ctlid.clone(), String::new(), j_entry, 0, false, nn_sessionid.clone());
if j_r.has("status") && j_r.get_string("status") == "ok" {
    o.put_string("patch_id", &j_r.try_get_string("patch_id").unwrap_or_default());
} else {
    o.put_string("journal_warning", &j_r.try_get_string("msg").unwrap_or_default());
}
o

}
