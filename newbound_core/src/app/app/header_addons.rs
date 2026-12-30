use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use crate::app::alerts::kinds::{lib_assets, warn_once, word_ok, text, field, clip};
use crate::security::security::init::check_auth;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["nn_sessionid"], || {
        let arg_0: String = o.get_string("nn_sessionid");
        header_addons(arg_0)
    })
}

pub fn header_addons(nn_sessionid: String) -> DataObject {
// Header add-ons (DESIGN.md §X.2): buttons another library adds to the shared
// header's Newbound-wide group (… ? │ add-ons · bell · You). A library
// declares them in data/<lib>/_ASSETS/header.json:
//   {"addons":[{"id":"<lib>.<name>","label":"Words","title":"Drawer title",
//     "icon":"file.svg","control":"<lib>:<ctl>","needs":["admin"],
//     "askFromHelp":true,"askLabel":"Ask about this"}]}
// The icon is a file in the same _ASSETS folder; the control opens in the
// header's drawer. askFromHelp (true) puts askLabel (default "Ask <label>")
// in the help panel (?), which opens the add-on with a way back to help.
// Answered: {list:[{id, lib, label, title, icon_url, control, and with
// askFromHelp: ask_from_help, ask_label}]}, at most four, only those of an
// active app, whose control the caller may read and who is in one of `needs` (admins always; none = anyone
// who may read the control; with security off, everyone). An entry that
// doesn't fit is skipped and logged once. A pure read.
let store = DataStore::new();
let system = DataStore::globals().get_object("system");
let security = system.get_object("config").get_boolean("security");
let sessions = system.get_object("sessions");
let mut groups: Vec<String> = Vec::new();
if sessions.has(&nn_sessionid) {
  let s = sessions.get_object(&nn_sessionid);
  if s.has("user") {
    let u = s.get_object("user");
    if let Ok(Data::DArray(_)) = u.try_get_property("groups") {
      for g in u.get_array("groups").objects() { groups.push(text(&g)); }
    }
  }
}
let admin = groups.iter().any(|g| g == "admin");

// active apps' libraries: runtime/<dir>/app.properties' ctldb, <dir> turned on
let apps = system.get_object("apps");
let mut active: Vec<String> = Vec::new();
if let Ok(rd) = std::fs::read_dir(store.root.parent().unwrap().join("runtime")) {
  for e in rd.flatten() {
    let dir = e.file_name().to_string_lossy().to_string();
    if !apps.has(&dir) { continue; }
    if let Ok(s) = std::fs::read_to_string(e.path().join("app.properties")) {
      for line in s.lines() {
        if let Some((k, v)) = line.split_once('=') {
          if k.trim() == "ctldb" { active.push(v.trim().to_string()); }
        }
      }
    }
  }
}

let mut list = DataArray::new();
let mut seen: Vec<String> = Vec::new();
for (lib, s) in lib_assets("header.json") {
  let file = format!("data/{}/_ASSETS/header.json", lib);
  let entries = match DataObject::try_from_string(&s).ok().and_then(|o| o.try_get_array("addons").ok()) {
    Some(a) => a,
    None => { warn_once(&format!("{} is not {{\"addons\":[…]}}", file)); continue; }
  };
  // the library's controls by name
  let ctls: Vec<(String, String)> = if store.exists(&lib, "controls") {
    store.get_data(&lib, "controls").get_object("data").try_get_array("list").map(|a| a.objects().into_iter()
      .filter(|c| c.is_object()).map(|c| { let c = c.object(); (field(&c, "name"), field(&c, "id")) }).collect()).unwrap_or_default()
  } else { Vec::new() };
  for k in entries.objects() {
    if !k.is_object() { continue; }
    let k = k.object();
    let id = field(&k, "id");
    let bad = |why: &str| warn_once(&format!("{}: \"{}\" skipped: {}", file, clip(&id, 60), why));
    match id.split_once('.') {
      Some((l, rest)) if l == lib && word_ok(rest, 40, false) => {}
      _ => { bad(&format!("\"id\" must be {}.<name>", lib)); continue; }
    }
    let control = field(&k, "control");
    let ctl = match control.split_once(':') {
      Some((l, c)) if l == lib && word_ok(c, 60, false) => c.to_string(),
      _ => { bad(&format!("\"control\" {} must be {}:<control>", clip(&control, 60), lib)); continue; }
    };
    let ctlid = match ctls.iter().find(|(n, _)| *n == ctl) {
      Some((_, i)) if !i.is_empty() => i.clone(),
      _ => { bad(&format!("no control {} in {}", control, lib)); continue; }
    };
    let icon = field(&k, "icon");
    let icon_ok = icon.len() <= 80 && icon.ends_with(".svg") && !icon.starts_with('.')
      && icon.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.');
    if !icon_ok { bad(&format!("\"icon\" {} must be an .svg file name in {}'s _ASSETS", clip(&icon, 60), lib)); continue; }
    if !store.root.join(&lib).join("_ASSETS").join(&icon).is_file() { bad(&format!("its icon {} isn't in {}'s _ASSETS", icon, lib)); continue; }
    let label = clip(&field(&k, "label"), 24);
    if label.is_empty() { bad("\"label\" is empty"); continue; }
    let title = { let t = clip(&field(&k, "title"), 80); if t.is_empty() { clip(&field(&k, "label"), 80) } else { t } };
    let needs: Vec<String> = match k.try_get_property("needs") {
      Err(_) | Ok(Data::DNull) => Vec::new(),
      Ok(Data::DArray(_)) => k.get_array("needs").objects().iter().map(|g| text(g)).filter(|g| !g.is_empty()).collect(),
      Ok(_) => { bad("\"needs\" must be a list of groups"); continue; }
    };
    if seen.contains(&id) { continue; }
    seen.push(id.clone());

    // who may see it
    if !active.contains(&lib) { continue; }
    if !check_auth(&lib, &ctlid, &nn_sessionid, false) { continue; }
    if security && !admin && !needs.is_empty() && !needs.iter().any(|g| groups.contains(g)) { continue; }
    if list.len() >= 4 { continue; }
    let mut o = DataObject::new();
    o.put_string("id", &id);
    o.put_string("lib", &lib);
    o.put_string("label", &label);
    o.put_string("title", &title);
    o.put_string("icon_url", &format!("/app/asset/{}/{}", lib, icon));
    o.put_string("control", &control);
    if let Ok(Data::DBoolean(true)) = k.try_get_property("askFromHelp") {
      let a = clip(&field(&k, "askLabel"), 40);
      o.put_boolean("ask_from_help", true);
      o.put_string("ask_label", &if a.is_empty() { clip(&format!("Ask {}", label), 40) } else { a });
    }
    list.push_object(o);
  }
}
let mut d = DataObject::new();
d.put_array("list", list);
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", d);
o

}
