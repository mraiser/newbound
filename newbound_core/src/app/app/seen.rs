use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["nn_sessionid"], || {
        let arg_0: String = o.get_string("nn_sessionid");
        seen(arg_0)
    })
}

pub fn seen(nn_sessionid: String) -> DataObject {
// The failures the signed-in person has seen (kit 12's ui.seen): the runtime
// record seen_<username>, which app.app.set_seen makes the first time they
// see one. A failure flashes until it's in this list (HALF-LIGHT.md v1.1,
// What's lit without pointing); the list belongs to the person, so it
// survives a reload and follows them to another browser. Only the caller's
// own record is read. Nobody signed in, or a device (another Newbound peer
// signs in as a user too, with a 36-character id): an empty list and
// person false. With security off there are no people: everyone shares the
// record of "anonymous".
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
let person = valid_user_id(&user) && user.len() != 36 && (user != "anonymous" || !security);

let mut keys = DataArray::new();
if person {
  let id = format!("seen_{}", user);
  let store = DataStore::new();
  if store.exists("runtime", &id) {
    if let Ok(a) = store.get_data("runtime", &id).get_object("data").try_get_array("keys") {
      for k in a.objects() { if k.is_string() { keys.push_string(&k.string()); } }
    }
  }
}
let mut d = DataObject::new();
d.put_boolean("person", person);
d.put_array("keys", keys);
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", d);
o

}
