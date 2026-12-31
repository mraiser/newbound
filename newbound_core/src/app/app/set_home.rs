use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use crate::security::security::init::valid_user_id;
use ndata::dataarray::DataArray;
use flowlang::flowlang::data::write::write;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["part", "value", "nn_sessionid"], || {
        let arg_0: String = o.get_string("part");
        let arg_1: String = o.get_string("value");
        let arg_2: String = o.get_string("nn_sessionid");
        set_home(arg_0, arg_1, arg_2)
    })
}

pub fn set_home(part: String, value: String, nn_sessionid: String) -> DataObject {
// Saves one part of the person's Applications home in their own runtime
// record home_<username> (made the first time; readers and writers stay
// empty, so only an admin reads someone else's). part and value:
//   order  {mine, off, peers}: each a list of app ids (at most 300)
//   folds  {mine, off, peers}: true when that section is folded
//   icon   {app, icon}: the icon this person sees for an app: "n:<app id>"
//          (another app's own), "s:<name>" (a stock icon of the kit), a
//          "data:image/png;base64,…" picture (the page makes every file a
//          256 px PNG first; at most 400 KB), or null for the app's own
//   room   {app, color}: "#rrggbb" for the app's room color, or null for
//          Automatic (the app's room token)
// The app's own record and library are never touched. Anonymous callers
// and devices are refused.
let err = |m: &str| { let mut e = DataObject::new(); e.put_string("status", "err"); e.put_string("msg", m); e };
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let user = if sessions.has(&nn_sessionid) {
  sessions.get_object(&nn_sessionid).try_get_string("username").unwrap_or_default()
} else { String::new() };
if !valid_user_id(&user) || (user == "anonymous" && security) { return err("Sign in to arrange your apps."); }
if user.len() == 36 { return err("Devices get no Applications home."); }
if value.len() > 600000 { return err("That's too big to save."); }
let v = match DataObject::try_from_string(&format!("{{\"v\":{}}}", value)) {
  Ok(w) => w.get_property("v"),
  Err(_) => { return err("That isn't something to save."); }
};
let app_ok = |s: &str| !s.is_empty() && s.len() <= 64 && s.chars().all(|c| c.is_ascii_alphanumeric() || "_-.".contains(c));
let rid = format!("home_{}", user);
let store = DataStore::new();
let mut rec = DataObject::new();
for k in ["order", "folds", "icons", "rooms"] { rec.put_object(k, DataObject::new()); }
if store.exists("runtime", &rid) {
  let old = store.get_data("runtime", &rid).get_object("data");
  for k in ["order", "folds", "icons", "rooms"] {
    if let Ok(o) = old.try_get_object(k) { rec.put_object(k, o); }
  }
}
if part == "order" || part == "folds" {
  if !v.is_object() { return err("That isn't something to save."); }
  let v = v.object();
  let mut clean = DataObject::new();
  for sec in ["mine", "off", "peers"] {
    if !v.has(sec) { continue; }
    let x = v.get_property(sec);
    if part == "order" {
      if !x.is_array() { return err("An order is a list of apps."); }
      let mut a = DataArray::new();
      let list = x.array();
      if list.len() > 300 { return err("At most 300 apps in a section."); }
      for i in list.objects() {
        if !i.is_string() || !app_ok(&i.string()) { return err("An order holds only app ids."); }
        a.push_string(&i.string());
      }
      clean.put_array(sec, a);
    } else {
      if !x.is_boolean() { return err("A fold is on or off."); }
      clean.put_boolean(sec, x.boolean());
    }
  }
  rec.put_object(if part == "order" { "order" } else { "folds" }, clean);
}
else if part == "icon" || part == "room" {
  if !v.is_object() { return err("That isn't something to save."); }
  let v = v.object();
  let app = v.try_get_string("app").unwrap_or_default();
  if !app_ok(&app) { return err("That isn't an app id."); }
  let key = if part == "icon" { "icons" } else { "rooms" };
  let mut m = rec.get_object(key);
  let x = if v.has(if part == "icon" { "icon" } else { "color" }) { v.get_property(if part == "icon" { "icon" } else { "color" }) } else { ndata::data::Data::DNull };
  if x.is_null() { if m.has(&app) { m.remove_property(&app); } }
  else {
    if !x.is_string() { return err("That isn't something to save."); }
    let s = x.string();
    let ok = if part == "room" {
      s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit())
    } else if let Some(n) = s.strip_prefix("n:") { app_ok(n) }
    else if let Some(n) = s.strip_prefix("s:") { !n.is_empty() && n.len() <= 64 && n.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') }
    else if let Some(b) = s.strip_prefix("data:image/png;base64,") {
      !b.is_empty() && b.len() <= 400000 && b.chars().all(|c| c.is_ascii_alphanumeric() || "+/=".contains(c))
    } else { false };
    if !ok { return err(if part == "room" { "A room color is #rrggbb." } else { "An icon is another app's, a stock icon or a PNG picture." }); }
    if m.clone().keys().len() >= 300 && !m.has(&app) { return err("Too many apps."); }
    m.put_string(&app, &s);
  }
}
else { return err("Nothing to save by that name."); }
let mut d = rec.clone();
d.put_string("user", &user);
write("runtime".to_string(), rid, d, DataArray::new(), DataArray::new());
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", rec);
o

}
