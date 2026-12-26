// ---- Shared by every app.alerts command: kinds, switches, recent alerts, replies ----
//
// An app declares what it can alert about in data/<lib>/_ASSETS/alerts.json:
//   {"kinds":[{"kind":"calls.ring","what":"Incoming calls","default":true,"rings":true}]}
// and raises an alert with fire_event("app", "NOTIFY", {"alert": {...}}) (no build
// dependency on this control) or with the admin-only command app.alerts.notify.
// Each alert that passes the checks is kept in runtime/app/alerts/recent.json and
// fired as app ALERT to the open pages (app.alerts in every ⌂ header shows it).
// Any change to the kept list (a new alert, record-only too; read; remove) also fires
// app ALERTS_CHANGED {seq}, so every open bell updates its badge and list.

pub use ndata::dataobject::DataObject;
pub use ndata::dataarray::DataArray;
pub use ndata::data::Data;
pub use flowlang::datastore::DataStore;
pub use flowlang::appserver::fire_event;
pub use flowlang::flowlang::system::time::time;
use std::sync::Mutex;
use std::sync::MutexGuard;
use std::path::PathBuf;

/// Alerts kept for the bell's list, "since" and "While you were away".
pub const MAX_RECENT: usize = 200;
/// At most this many alerts in one "since" answer.
pub const MAX_SINCE: usize = 50;
/// At most this many alerts a minute from one app; the rest are dropped.
pub const MAX_PER_MIN: usize = 30;
pub const MAX_TITLE: usize = 80;
pub const MAX_BODY: usize = 200;

static FILES: Mutex<()> = Mutex::new(());
static RATE: Mutex<Vec<(String, i64)>> = Mutex::new(Vec::new());
static WARNED: Mutex<Vec<String>> = Mutex::new(Vec::new());

pub fn files() -> MutexGuard<'static, ()> { FILES.lock().unwrap_or_else(|e| e.into_inner()) }

// ---- replies (FLAT) ----

pub fn reply_ok(data: Data) -> DataObject {
  let mut o = DataObject::new();
  o.put_string("status", "ok");
  o.set_property("data", data);
  o
}
pub fn reply_obj(d: DataObject) -> DataObject { reply_ok(Data::DObject(d.data_ref)) }
pub fn reply_list(a: DataArray) -> DataObject { reply_ok(Data::DArray(a.data_ref)) }
pub fn reply_err(msg: &str) -> DataObject {
  let mut o = DataObject::new();
  o.put_string("status", "err");
  o.put_string("msg", msg);
  o
}

/// Logs once per message, so a chatty app can't fill the log.
pub fn warn_once(msg: &str) {
  let mut w = WARNED.lock().unwrap_or_else(|e| e.into_inner());
  if w.iter().any(|k| k == msg) { return; }
  if w.len() > 500 { w.clear(); }
  w.push(msg.to_string());
  eprintln!("app.alerts: {}", msg);
}

// ---- values ----

pub fn text(d: &Data) -> String {
  match d {
    Data::DString(s) => s.clone(),
    Data::DInt(i) => i.to_string(),
    Data::DFloat(f) => f.to_string(),
    Data::DBoolean(b) => b.to_string(),
    _ => String::new(),
  }
}
pub fn field(o: &DataObject, k: &str) -> String { if o.has(k) { text(&o.get_property(k)) } else { String::new() } }

/// Any truthy-looking value: true, "true", 1, "on".
pub fn flag(d: &Data) -> bool {
  match d {
    Data::DBoolean(b) => *b,
    Data::DInt(i) => *i != 0,
    _ => { let s = text(d).to_lowercase(); s == "true" || s == "1" || s == "on" }
  }
}
pub fn field_flag(o: &DataObject, k: &str, default: bool) -> bool {
  if o.has(k) && !o.get_property(k).is_null() { flag(&o.get_property(k)) } else { default }
}

/// One line of plain text, at most n characters (an ellipsis marks a cut).
pub fn clip(s: &str, n: usize) -> String {
  let one: String = s.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
  let one = one.split_whitespace().collect::<Vec<_>>().join(" ");
  if one.chars().count() <= n { return one; }
  let mut t: String = one.chars().take(n.saturating_sub(1)).collect();
  t = t.trim_end().to_string();
  t.push('…');
  t
}

pub fn word_ok(s: &str, max: usize, dots: bool) -> bool {
  !s.is_empty() && s.len() <= max
    && s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_' || c == '-' || (dots && c == '.'))
}

/// A kind is <library>.<what>: lowercase letters, digits, '_' and '-' (and '.' after the first dot).
pub fn split_kind(k: &str) -> Option<(String, String)> {
  let (lib, rest) = k.split_once('.')?;
  if word_ok(lib, 40, false) && word_ok(rest, 60, true) { Some((lib.to_string(), rest.to_string())) } else { None }
}

/// Only a page on this Newbound ("../peerchat/index.html#…" or "/peerchat/…"). Anything
/// else (another site, javascript:, data:) is cleared, so an alert can't send anyone elsewhere.
pub fn safe_url(u: &str) -> String {
  let u = u.trim();
  if u.is_empty() || u.len() > 500 || u.chars().any(|c| c.is_control() || c.is_whitespace()) { return String::new(); }
  let path = u.split(|c| c == '#' || c == '?').next().unwrap_or("");
  let ok = (path.starts_with("../") || (path.starts_with('/') && !path.starts_with("//")))
    && !path.contains(':') && !path.contains('\\');
  if ok { u.to_string() } else { String::new() }
}

/// A notification tag: letters, digits and - _ . : only.
pub fn safe_tag(t: &str) -> String {
  t.chars().filter(|c| c.is_ascii_alphanumeric() || "-_.:".contains(*c)).take(80).collect()
}

// ---- files: runtime/app/alerts/{kinds,settings,recent}.json ----

pub fn home() -> PathBuf { DataStore::new().root.parent().unwrap().to_path_buf() }

pub fn dir() -> PathBuf {
  let d = home().join("runtime").join("app").join("alerts");
  let _ = std::fs::create_dir_all(&d);
  d
}

pub fn read_obj(name: &str) -> DataObject {
  match std::fs::read_to_string(dir().join(name)) {
    Ok(s) => DataObject::try_from_string(&s).unwrap_or(DataObject::new()),
    Err(_) => DataObject::new(),
  }
}

pub fn write_obj(name: &str, o: &DataObject) {
  let d = dir();
  let tmp = d.join(format!("{}.tmp", name));
  if std::fs::write(&tmp, o.to_string()).is_ok() { let _ = std::fs::rename(&tmp, d.join(name)); }
}

/// name= and img= of runtime/<lib>/app.properties.
fn app_props(lib: &str) -> (String, String) {
  let mut name = String::new();
  let mut img = String::new();
  if let Ok(s) = std::fs::read_to_string(home().join("runtime").join(lib).join("app.properties")) {
    for line in s.lines() {
      if let Some((k, v)) = line.split_once('=') {
        if k.trim() == "name" { name = v.trim().to_string(); }
        if k.trim() == "img" { img = v.trim().to_string(); }
      }
    }
  }
  if name.is_empty() {
    let mut c = lib.chars();
    name = match c.next() { Some(f) => f.to_uppercase().collect::<String>() + c.as_str(), None => String::new() };
  }
  if !img.starts_with('/') || img.contains(':') { img = String::new(); }
  (name, img)
}

/// Every kind declared by an installed library, with this device's switch. The first
/// time a kind is seen is remembered (`since`): pages ask again, once, when an app that
/// rings arrives while alerts are off.
/// Every installed library that ships data/<lib>/_ASSETS/<name>, sorted by library:
/// (lib, file text). A pure read; shared with peer.moons.kinds (moons.json).
pub fn lib_assets(name: &str) -> Vec<(String, String)> {
  let data = DataStore::new().root;
  let mut libs: Vec<String> = match std::fs::read_dir(&data) {
    Ok(rd) => rd.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().to_string()).collect(),
    Err(_) => Vec::new(),
  };
  libs.sort();
  let mut out = Vec::new();
  for lib in libs {
    if !word_ok(&lib, 40, false) { continue; }
    if let Ok(s) = std::fs::read_to_string(data.join(&lib).join("_ASSETS").join(name)) { out.push((lib, s)); }
  }
  out
}

pub fn declared() -> Vec<DataObject> {
  let found = lib_assets("alerts.json");
  let _g = files();
  let mut seen = read_obj("kinds.json");
  let switches = read_obj("settings.json").try_get_object("kinds").unwrap_or(DataObject::new());
  let now = time();
  let mut changed = false;
  let mut out: Vec<DataObject> = Vec::new();
  for (lib, s) in found {
    let list = match DataObject::try_from_string(&s).ok().and_then(|o| o.try_get_array("kinds").ok()) {
      Some(a) => a,
      None => { warn_once(&format!("data/{}/_ASSETS/alerts.json is not {{\"kinds\":[…]}}", lib)); continue; }
    };
    let (name, img) = app_props(&lib);
    for k in list.objects() {
      if !k.is_object() { continue; }
      let k = k.object();
      let kind = field(&k, "kind");
      match split_kind(&kind) {
        Some((l, _)) if l == lib => {}
        _ => { warn_once(&format!("data/{}/_ASSETS/alerts.json: \"{}\" must be {}.<what>", lib, clip(&kind, 60), lib)); continue; }
      }
      if out.iter().any(|x| x.get_string("kind") == kind) { continue; }
      let def = field_flag(&k, "default", true);
      if !seen.has(&kind) { seen.put_int(&kind, now); changed = true; }
      let mut r = DataObject::new();
      r.put_string("kind", &kind);
      r.put_string("app", &lib);
      r.put_string("app_name", &name);
      r.put_string("img", &img);
      r.put_string("what", &clip(&field(&k, "what"), 80));
      r.put_boolean("default", def);
      r.put_boolean("rings", field_flag(&k, "rings", false));
      r.put_int("since", seen.try_get_int(&kind).unwrap_or(now));
      r.put_boolean("on", if switches.has(&kind) { flag(&switches.get_property(&kind)) } else { def });
      out.push(r);
    }
  }
  if changed { write_obj("kinds.json", &seen); }
  out
}

/// Counts an alert from `lib`; false when it sent MAX_PER_MIN in the last minute.
pub fn rate_ok(lib: &str) -> bool {
  let now = time();
  let mut v = RATE.lock().unwrap_or_else(|e| e.into_inner());
  v.retain(|(_, t)| now - *t < 60_000);
  if v.iter().filter(|(l, _)| l == lib).count() >= MAX_PER_MIN { return false; }
  v.push((lib.to_string(), now));
  true
}

/// Checks an alert, keeps it and passes it to the open pages. Err says why it was dropped.
pub fn raise(a: &DataObject) -> Result<DataObject, String> {
  let kind = field(a, "kind");
  let (lib, _) = split_kind(&kind).ok_or_else(|| format!("\"{}\" is not a kind (<library>.<what>)", clip(&kind, 60)))?;
  let decl = declared().into_iter().find(|k| k.get_string("kind") == kind)
    .ok_or_else(|| format!("{} is not declared in data/{}/_ASSETS/alerts.json", kind, lib))?;
  if !decl.get_boolean("on") { return Err(format!("{} is switched off", kind)); }
  let title = clip(&field(a, "title"), MAX_TITLE);
  if title.is_empty() { return Err(format!("{}: an alert needs a title", kind)); }
  if !rate_ok(&lib) { return Err(format!("{} sent more than {} alerts in a minute", lib, MAX_PER_MIN)); }
  let record_only = field_flag(a, "record_only", false);
  let mut row = DataObject::new();
  row.put_string("kind", &kind);
  row.put_string("app", &lib);
  row.put_string("app_name", &decl.get_string("app_name"));
  row.put_string("img", &decl.get_string("img"));
  row.put_string("what", &decl.get_string("what"));
  row.put_string("title", &title);
  row.put_string("body", &clip(&field(a, "body"), MAX_BODY));
  row.put_string("url", &safe_url(&field(a, "url")));
  row.put_string("tag", &safe_tag(&field(a, "tag")));
  row.put_string("level", if field(a, "level") == "error" { "error" } else { "info" });
  row.put_boolean("record_only", record_only);
  row.put_int("at", time());
  {
    let _g = files();
    let rec = read_obj("recent.json");
    let seq = rec.try_get_int("seq").unwrap_or(0) + 1;
    row.put_int("seq", seq);
    let old = rec.try_get_array("rows").map(|a| a.objects()).unwrap_or_default();
    let mut rows = DataArray::new();
    for r in old.iter().skip(old.len().saturating_sub(MAX_RECENT - 1)) {
      if r.is_object() { rows.push_object(r.object()); }
    }
    rows.push_object(row.clone());
    let mut n = DataObject::new();
    n.put_int("seq", seq);
    n.put_array("rows", rows);
    write_obj("recent.json", &n);
  }
  if !record_only { fire_event("app", "ALERT", row.deep_copy()); }
  changed(row.get_int("seq"));
  Ok(row)
}

/// Tells the open pages the kept list changed: app ALERTS_CHANGED {seq}.
pub fn changed(seq: i64) {
  let mut d = DataObject::new();
  d.put_int("seq", seq);
  fire_event("app", "ALERTS_CHANGED", d);
}

/// The rows a read or remove names: "all" is None, otherwise the seqs, from an array of
/// numbers (a JSON array in a string, as a query string sends it, works too).
pub fn pick(d: &Data) -> Result<Option<Vec<i64>>, String> {
  let bad = || "seqs must be \"all\" or a list of alert numbers".to_string();
  let a = match d {
    Data::DString(s) if s.trim() == "all" => return Ok(None),
    Data::DString(s) => DataObject::try_from_string(&format!("{{\"a\":{}}}", s)).ok()
      .and_then(|o| o.try_get_array("a").ok()).ok_or_else(bad)?,
    Data::DArray(_) => d.array(),
    _ => return Err(bad()),
  };
  let mut v = Vec::new();
  for x in a.objects() {
    match x {
      Data::DInt(i) => v.push(i),
      Data::DFloat(f) if f.fract() == 0.0 => v.push(f as i64),
      Data::DString(s) => v.push(s.trim().parse::<i64>().map_err(|_| bad())?),
      _ => return Err(bad()),
    }
  }
  Ok(Some(v))
}

/// Changes the kept rows under the file lock. `f` edits them (oldest first) and says how
/// many it changed; only then is the file written and ALERTS_CHANGED fired. The seq is
/// kept as it is, so a removed alert's number is never given out again. Returns (seq, n).
pub fn edit_rows<F: FnOnce(&mut Vec<DataObject>) -> i64>(f: F) -> (i64, i64) {
  let (seq, n) = {
    let _g = files();
    let rec = read_obj("recent.json");
    let seq = rec.try_get_int("seq").unwrap_or(0);
    let mut rows: Vec<DataObject> = rec.try_get_array("rows").map(|a| a.objects()).unwrap_or_default()
      .into_iter().filter(|r| r.is_object()).map(|r| r.object()).collect();
    let n = f(&mut rows);
    if n > 0 {
      let mut a = DataArray::new();
      for r in rows { a.push_object(r); }
      let mut o = DataObject::new();
      o.put_int("seq", seq);
      o.put_array("rows", a);
      write_obj("recent.json", &o);
    }
    (seq, n)
  };
  if n > 0 { changed(seq); }
  (seq, n)
}

/// The kept alerts, oldest first, and the newest seq.
pub fn recent() -> (i64, Vec<DataObject>) {
  let _g = files();
  let rec = read_obj("recent.json");
  let rows = rec.try_get_array("rows").map(|a| a.objects()).unwrap_or_default()
    .into_iter().filter(|r| r.is_object()).map(|r| r.object()).collect();
  (rec.try_get_int("seq").unwrap_or(0), rows)
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        kinds()
    })
}

pub fn kinds() -> DataObject {
let mut a = DataArray::new();
for k in declared() { a.push_object(k); }
reply_list(a)

}
