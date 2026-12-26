// ---- Shared by peer.moons.kinds and peer.moons.ask: the moons an app hands Peers ----
//
// An app declares its moons in data/<lib>/_ASSETS/moons.json:
//   {"moons":[{"moon":"camera.rec","name":"Camera","what":"A red dot while its camera records.",
//              "cmd":"moon","scope":"peer","color":"moon-camera","icon":["M4 8h…"],
//              "open":"../camera/index.html#peer={peer}"}]}
// and answers with a small command (`cmd`, convention `moon`) that takes no parameters:
//   scope "peer":  asked on the OTHER device (by peer.moons.ask, over the peer link, with empty
//                  parameters) about that device itself; its groups are "status":
//                  {show, n, badge, mark, lines}
//   scope "local": asked on THIS device about every peer at once; admin only:
//                  {by_peer: {<uuid>: {show, n, badge, mark}}}
// A provider is a pure read: no writes, no network, no walks, answers at once.
// Counts are only ever held in memory: in ask's reply and the Peers page.

pub use ndata::dataobject::DataObject;
pub use ndata::dataarray::DataArray;
pub use ndata::data::Data;
pub use crate::app::alerts::kinds::{lib_assets, warn_once, word_ok, text, field, clip, safe_url, reply_ok, reply_obj, reply_list, reply_err};

pub const MAX_PATHS: usize = 6;
pub const MAX_PATH_LEN: usize = 400;
pub const MAX_BADGE: usize = 4;
pub const MAX_LINES: usize = 5;
pub const MAX_WHAT: usize = 40;

/// An icon path: SVG path data characters only.
fn path_ok(p: &str) -> bool {
  !p.trim().is_empty() && p.len() <= MAX_PATH_LEN
    && p.chars().all(|c| c.is_ascii_digit() || " ,.-+eE".contains(c) || "MmLlHhVvCcSsQqTtAaZz".contains(c))
}

/// One manifest entry checked per the contract, with its library; None (logged once) when it doesn't fit.
pub fn check_entry(lib: &str, k: &DataObject) -> Option<DataObject> {
  let bad = |why: &str| { warn_once(&format!("data/{}/_ASSETS/moons.json: {}", lib, why)); None };
  for f in ["moon", "name", "what", "cmd", "scope", "color", "icon"] {
    if !k.has(f) || k.get_property(f).is_null() { return bad(&format!("an entry has no \"{}\"", f)); }
  }
  let moon = field(k, "moon");
  match moon.split_once('.') {
    Some((l, rest)) if l == lib && word_ok(rest, 60, true) => {}
    _ => return bad(&format!("\"{}\" must be {}.<what>", clip(&moon, 60), lib)),
  }
  let cmd = field(k, "cmd");
  if !word_ok(&cmd, 60, false) { return bad(&format!("{}: \"cmd\" must be a command name", moon)); }
  let scope = field(k, "scope");
  if scope != "peer" && scope != "local" { return bad(&format!("{}: \"scope\" must be peer or local", moon)); }
  let color = field(k, "color");
  if !color.starts_with("moon-") || !word_ok(&color, 40, false) { return bad(&format!("{}: \"color\" must be a --moon-* token name", moon)); }
  let icon = match k.get_property("icon") { Data::DArray(_) => k.get_array("icon"), _ => return bad(&format!("{}: \"icon\" must be a list of paths", moon)) };
  if icon.len() == 0 || icon.len() > MAX_PATHS { return bad(&format!("{}: \"icon\" needs 1 to {} paths", moon, MAX_PATHS)); }
  let mut paths = DataArray::new();
  for p in icon.objects() {
    let p = text(&p);
    if !path_ok(&p) { return bad(&format!("{}: an icon path is not SVG path data of at most {} characters", moon, MAX_PATH_LEN)); }
    paths.push_string(&p);
  }
  let name = clip(&field(k, "name"), 24);
  let what = clip(&field(k, "what"), 80);
  if name.is_empty() { return bad(&format!("{}: \"name\" is empty", moon)); }
  let mut r = DataObject::new();
  r.put_string("moon", &moon);
  r.put_string("lib", lib);
  r.put_string("name", &name);
  r.put_string("what", &what);
  r.put_string("cmd", &cmd);
  r.put_string("scope", &scope);
  r.put_string("color", &color);
  r.put_array("icon", paths);
  if k.has("open") && !k.get_property("open").is_null() {
    let open = safe_url(&field(k, "open"));
    if open.is_empty() { warn_once(&format!("data/{}/_ASSETS/moons.json: {}: \"open\" must be a page on this device; dropped", lib, moon)); }
    else { r.put_string("open", &open); }
  }
  Some(r)
}

/// Every moon declared by an installed library, checked. A pure read.
pub fn moon_kinds() -> Vec<DataObject> {
  let mut out: Vec<DataObject> = Vec::new();
  for (lib, s) in lib_assets("moons.json") {
    let list = match DataObject::try_from_string(&s).ok().and_then(|o| o.try_get_array("moons").ok()) {
      Some(a) => a,
      None => { warn_once(&format!("data/{}/_ASSETS/moons.json is not {{\"moons\":[…]}}", lib)); continue; }
    };
    for k in list.objects() {
      if !k.is_object() { continue; }
      if let Some(r) = check_entry(&lib, &k.object()) {
        if out.iter().any(|x| x.get_string("moon") == r.get_string("moon")) { continue; }
        out.push(r);
      }
    }
  }
  out
}

fn int_of(d: &Data) -> Option<i64> {
  match d { Data::DInt(i) => Some(*i), Data::DFloat(f) if f.fract() == 0.0 => Some(*f as i64), _ => None }
}

/// A provider's entry {show, n, badge, mark, lines} clamped per the contract; None when it doesn't fit.
pub fn clamp_entry(d: &DataObject) -> Option<DataObject> {
  let show = match d.try_get_property("show") { Ok(Data::DBoolean(b)) => b, _ => return None };
  let mut o = DataObject::new();
  o.put_boolean("show", show);
  if !show { return Some(o); }
  let n = match d.try_get_property("n") {
    Ok(Data::DNull) | Err(_) => None,
    Ok(v) => match int_of(&v) { Some(i) if i >= 0 => Some(i), _ => return None },
  };
  if let Some(n) = n { o.put_int("n", n); }
  if d.has("badge") && !d.get_property("badge").is_null() {
    let b = d.get_property("badge");
    let mut s = match b { Data::DString(s) => s, Data::DInt(i) => i.to_string(), _ => return None };
    s = s.chars().filter(|c| !c.is_control()).collect::<String>().trim().to_string();
    if let Ok(v) = s.parse::<i64>() { if v > 9 { s = "9+".to_string(); } }
    let s: String = s.chars().take(MAX_BADGE).collect();
    if !s.is_empty() { o.put_string("badge", &s); }
  }
  match d.try_get_property("mark") {
    Ok(Data::DString(m)) if m == "rec" || m == "low" => o.put_string("mark", &m),
    _ => o.put_null("mark"),
  }
  if let Ok(Data::DArray(_)) = d.try_get_property("lines") {
    let mut lines = DataArray::new();
    let all: Vec<DataObject> = d.get_array("lines").objects().into_iter().filter(|l| l.is_object()).map(|l| l.object()).collect();
    let mut other = 0i64;
    for (i, l) in all.iter().enumerate() {
      let ln = l.try_get_property("n").ok().and_then(|v| int_of(&v)).unwrap_or(0).max(0);
      if i >= MAX_LINES - 1 && all.len() > MAX_LINES { other += ln; continue; }
      let mut x = DataObject::new();
      x.put_int("n", ln);
      x.put_string("what", &clip(&field(l, "what"), MAX_WHAT));
      lines.push_object(x);
    }
    if other > 0 || all.len() > MAX_LINES {
      let mut x = DataObject::new();
      x.put_int("n", other);
      x.put_string("what", "Other");
      lines.push_object(x);
    }
    o.put_array("lines", lines);
  }
  Some(o)
}

/// What a peer's reply to a provider call means: show / none / blocked / absent / offline / error.
pub fn reply_state(r: &DataObject) -> DataObject {
  let st = |s: &str| { let mut o = DataObject::new(); o.put_string("state", s); o };
  let status = r.try_get_string("status").unwrap_or_default();
  if status == "err" {
    let msg = r.try_get_string("msg").unwrap_or_default();
    if msg.starts_with("UNAUTHORIZED") { return st("blocked"); }
    if msg.starts_with("Unknown command") { return st("absent"); }
    if ["No such peer", "No route to peer", "No live route to peer", "P2P connection closed while awaiting response"].contains(&msg.as_str())
      || msg.starts_with("No route to host") || msg.starts_with("SERVICE EXEC TIMEOUT") { return st("offline"); }
    return st("error");
  }
  if status != "ok" { return st("error"); }
  let d = match r.try_get_property("data") { Ok(Data::DObject(_)) => r.get_object("data"), _ => return st("error") };
  match clamp_entry(&d) {
    Some(mut o) => {
      let s = if o.get_boolean("show") { "show" } else { "none" };
      o.put_string("state", s);
      o
    }
    None => st("error"),
  }
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        kinds()
    })
}

pub fn kinds() -> DataObject {
// Every moon this device's installed apps declare (data/<lib>/_ASSETS/moons.json), checked: [{moon, lib, name, what, cmd, scope, color, icon, open?}].
let mut a = DataArray::new();
for k in moon_kinds() { a.push_object(k); }
reply_list(a)

}
