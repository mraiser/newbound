use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;
use flowlang::flowlang::data::write::write;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["themes", "nn_sessionid"], || {
        let arg_0: String = o.get_string("themes");
        let arg_1: String = o.get_string("nn_sessionid");
        set_look(arg_0, arg_1)
    })
}

pub fn set_look(themes: String, nn_sessionid: String) -> DataObject {
// Saves the themes a person made on Applications ▸ Themes (DESIGN.md §X.17)
// in their own runtime record, theme_<username>, next to the theme they use
// (app.app.set_theme). The whole list comes each time, as JSON: at most 50
// themes, 64 KB. A theme is only its id, name, where it came from, its base
// (graphite or half-light: its css comes from that built-in control) and its
// values: token names and short CSS values. app.ui turns those into css under
// :root[data-theme="<id>"]; nothing else is kept, so a theme can't carry a
// rule, a url() or an @import. If the theme in use is gone from the list, the
// person goes back to graphite. The security user record is never touched,
// devices get no record, and readers and writers stay empty (only an admin
// reads someone else's record).
let err = |m: &str| { let mut e = DataObject::new(); e.put_string("status", "err"); e.put_string("msg", m); e };
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
if !valid_user_id(&user) || (user == "anonymous" && security) { return err("Sign in to save a theme."); }
if user.len() == 36 { return err("Devices get no theme."); }
if themes.len() > 65536 { return err("That's more than 64 KB of themes."); }
let wrap = match DataObject::try_from_string(&format!("{{\"t\":{}}}", themes)) {
  Ok(w) => w,
  Err(_) => { return err("That isn't a list of themes."); }
};
if !wrap.get_property("t").is_array() { return err("That isn't a list of themes."); }
let list = wrap.get_array("t");
if list.len() > 50 { return err("At most 50 themes."); }
let id_ok = |s: &str| !s.is_empty() && s.len() <= 64
  && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || "-_.:".contains(c));
let text_ok = |s: &str, max: usize| s.chars().count() <= max && !s.chars().any(|c| c.is_control());
let key_ok = |s: &str| !s.is_empty() && s.len() <= 32 && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
let val_ok = |s: &str| !s.is_empty() && s.len() <= 48 && !s.to_lowercase().contains("url")
  && !s.to_lowercase().contains("expression")
  && s.chars().all(|c| c.is_ascii_alphanumeric() || "#.,%() -/".contains(c));
let mut clean = DataArray::new();
let mut ids: Vec<String> = Vec::new();
for t in list.objects() {
  if !t.is_object() { return err("A theme in the list isn't a theme."); }
  let t = t.object();
  let id = t.try_get_string("id").unwrap_or_default();
  if !id_ok(&id) || id == "graphite" || id == "half-light" || ids.contains(&id) { return err("A theme's id is missing, taken or not allowed."); }
  let name = t.try_get_string("name").unwrap_or_default().trim().to_string();
  if name.is_empty() || !text_ok(&name, 64) { return err("A theme needs a name of at most 64 letters."); }
  let from = t.try_get_string("from").unwrap_or_default();
  if !text_ok(&from, 64) { return err("A theme's origin is too long."); }
  let base = t.try_get_string("base").unwrap_or_default();
  if base != "graphite" && base != "half-light" { return err("A theme must be made from Graphite or Half-Light."); }
  let mut v = DataObject::new();
  if t.has("v") {
    if !t.get_property("v").is_object() { return err("A theme's values aren't a list of values."); }
    let vals = t.get_object("v").objects();
    if vals.len() > 40 { return err("A theme has too many values."); }
    for (k, x) in vals {
      if !key_ok(&k) || !x.is_string() || !val_ok(&x.string()) { return err("A theme may hold only colors and sizes."); }
      v.put_string(&k, &x.string());
    }
  }
  let mut c = DataObject::new();
  c.put_string("id", &id);
  c.put_string("name", &name);
  c.put_string("from", &from);
  c.put_string("base", &base);
  c.put_boolean("room", t.try_get_boolean("room").unwrap_or(false));
  c.put_int("ver", t.try_get_int("ver").unwrap_or(1).max(1).min(1000000));
  c.put_int("saved", t.try_get_int("saved").unwrap_or(0).max(0));
  c.put_object("v", v);
  ids.push(id);
  clean.push_object(c);
}
let rid = format!("theme_{}", user);
let store = DataStore::new();
let mut theme = "graphite".to_string();
if store.exists("runtime", &rid) {
  theme = store.get_data("runtime", &rid).get_object("data").try_get_string("theme").unwrap_or("graphite".to_string());
}
if theme.is_empty() || (theme != "graphite" && theme != "half-light" && !ids.contains(&theme)) { theme = "graphite".to_string(); }
let mut d = DataObject::new();
d.put_string("user", &user);
d.put_string("theme", &theme);
d.put_array("themes", clean.clone());
write("runtime".to_string(), rid, d, DataArray::new(), DataArray::new());

let mut r = DataObject::new();
r.put_string("theme", &theme);
r.put_array("themes", clean);
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", r);
o

}
