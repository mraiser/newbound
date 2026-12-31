use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;
use flowlang::flowlang::data::write::write;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["keys", "nn_sessionid"], || {
        let arg_0: String = o.get_string("keys");
        let arg_1: String = o.get_string("nn_sessionid");
        set_seen(arg_0, arg_1)
    })
}

pub fn set_seen(keys: String, nn_sessionid: String) -> DataObject {
// Adds failures to the signed-in person's seen list (kit 12's ui.seen), the
// runtime record seen_<username>, made the first time. keys: one failure's
// key per line (an app's own name for one failure, e.g. a run's id, so the
// next failure of the same thing is new again): 1 to 200 characters, no
// control characters, at most 100 a call. The list keeps the 1000 newest;
// a key seen again moves to the newest end. The security user record is
// never touched, and devices get no list. Readers and writers stay empty:
// only an admin reads someone else's record.
let mut o = DataObject::new();
let wanted: Vec<String> = keys.split('\n').map(|k| k.trim_end_matches('\r').to_string()).filter(|k| !k.is_empty()).collect();
let ok = !wanted.is_empty() && wanted.len() <= 100
  && wanted.iter().all(|k| k.chars().count() <= 200 && !k.chars().any(|c| c.is_control()));
if !ok {
  o.put_string("status", "err");
  o.put_string("msg", "Those aren't failures' keys.");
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
  o.put_string("msg", "Sign in to keep what you've seen.");
  return o;
}
if user.len() == 36 {
  o.put_string("status", "err");
  o.put_string("msg", "Devices keep no seen list.");
  return o;
}
let id = format!("seen_{}", user);
let store = DataStore::new();
let mut all: Vec<String> = Vec::new();
if store.exists("runtime", &id) {
  if let Ok(a) = store.get_data("runtime", &id).get_object("data").try_get_array("keys") {
    for k in a.objects() { if k.is_string() { all.push(k.string()); } }
  }
}
let mut added = 0;
for k in wanted {
  if let Some(i) = all.iter().position(|x| *x == k) { all.remove(i); } else { added += 1; }
  all.push(k);
}
if all.len() > 1000 { all.drain(0..all.len() - 1000); }
let mut a = DataArray::new();
for k in &all { a.push_string(k); }
let mut d = DataObject::new();
d.put_string("user", &user);
d.put_array("keys", a);
write("runtime".to_string(), id, d, DataArray::new(), DataArray::new());

let mut r = DataObject::new();
r.put_int("added", added);
r.put_int("count", all.len() as i64);
r.put_boolean("person", true);
o.put_string("status", "ok");
o.put_object("data", r);
o

}
