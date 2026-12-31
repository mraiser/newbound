use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;
use flowlang::flowlang::data::write::write;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["theme", "nn_sessionid"], || {
        let arg_0: String = o.get_string("theme");
        let arg_1: String = o.get_string("nn_sessionid");
        set_theme(arg_0, arg_1)
    })
}

pub fn set_theme(theme: String, nn_sessionid: String) -> DataObject {
// Saves the person's theme (DESIGN.md §X.17) in their own runtime record,
// theme_<username> in the runtime library, made the first time they pick one.
// The themes they made (app.app.set_look) stay in it as they are.
// The security user record is never touched, and devices (other Newbound
// peers, which sign in as users with a 36-character id) get no record.
// The theme is an id ('graphite', 'half-light', or one of the person's own):
// lower-case letters, digits and - _ . : only, at most 64 characters.
// Readers and writers stay empty: only an admin reads someone else's record.
let mut o = DataObject::new();
let theme = theme.trim().to_string();
let id_ok = !theme.is_empty() && theme.len() <= 64
  && theme.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || "-_.:".contains(c));
if !id_ok {
  o.put_string("status", "err");
  o.put_string("msg", "That isn't a theme id.");
  return o;
}
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
if !valid_user_id(&user) || (user == "anonymous" && security) {
  o.put_string("status", "err");
  o.put_string("msg", "Sign in to pick a theme.");
  return o;
}
if user.len() == 36 {
  o.put_string("status", "err");
  o.put_string("msg", "Devices get no theme.");
  return o;
}
let rid = format!("theme_{}", user);
let store = DataStore::new();
let mut d = DataObject::new();
d.put_string("user", &user);
d.put_string("theme", &theme);
if store.exists("runtime", &rid) {
  if let Ok(a) = store.get_data("runtime", &rid).get_object("data").try_get_array("themes") { d.put_array("themes", a); }
}
write("runtime".to_string(), rid, d, DataArray::new(), DataArray::new());

let mut r = DataObject::new();
r.put_string("theme", &theme);
r.put_boolean("saved", true);
r.put_boolean("person", true);
o.put_string("status", "ok");
o.put_object("data", r);
o

}
