use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["nn_sessionid"], || {
        let arg_0: String = o.get_string("nn_sessionid");
        home(arg_0)
    })
}

pub fn home(nn_sessionid: String) -> DataObject {
// The person's Applications home (DESIGN.md §X.5, Applications home): the
// runtime record home_<username>, next to their theme_<username>, that
// app.app.set_home makes when they first arrange it. {order: {mine, off,
// peers}: app ids in the order they put them, folds: {mine, off, peers}: true
// when a section is folded, icons: {app id: their icon}, rooms: {app id:
// #rrggbb}}; each part empty until set. Only the caller's own record is read.
// No record, nobody signed in, or a device (36-character id): all empty, and
// person false. With security off everyone shares "anonymous"'s.
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
let person = valid_user_id(&user) && user.len() != 36 && (user != "anonymous" || !security);
let mut d = DataObject::new();
for k in ["order", "folds", "icons", "rooms"] { d.put_object(k, DataObject::new()); }
d.put_boolean("person", person);
if person {
  let id = format!("home_{}", user);
  let store = DataStore::new();
  if store.exists("runtime", &id) {
    let rec = store.get_data("runtime", &id).get_object("data");
    for k in ["order", "folds", "icons", "rooms"] {
      if let Ok(o) = rec.try_get_object(k) { d.put_object(k, o); }
    }
  }
}
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", d);
o

}
