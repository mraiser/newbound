use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["nn_sessionid"], || {
        let arg_0: String = o.get_string("nn_sessionid");
        theme(arg_0)
    })
}

pub fn theme(nn_sessionid: String) -> DataObject {
// The person's theme (DESIGN.md §X.17): the runtime record theme_<username>
// that app.app.set_theme makes when someone picks a theme, and the themes they
// made on Applications ▸ Themes (app.app.set_look), as "themes": [] when there
// are none. Only the caller's own record is read. No record, nobody signed in,
// or a device (another Newbound peer signs in as a user too, with a
// 36-character id): the default, graphite. With security off there are no
// people: everyone shares the record of "anonymous".
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
let person = valid_user_id(&user) && user.len() != 36 && (user != "anonymous" || !security);

let mut d = DataObject::new();
d.put_string("theme", "graphite");
d.put_boolean("saved", false);
d.put_boolean("person", person);
let mut themes = DataArray::new();
if person {
  let id = format!("theme_{}", user);
  let store = DataStore::new();
  if store.exists("runtime", &id) {
    let rec = store.get_data("runtime", &id).get_object("data");
    let t = rec.try_get_string("theme").unwrap_or_default();
    if !t.is_empty() {
      d.put_string("theme", &t);
      d.put_boolean("saved", true);
    }
    if let Ok(a) = rec.try_get_array("themes") { themes = a; }
  }
}
d.put_array("themes", themes);
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", d);
o

}
