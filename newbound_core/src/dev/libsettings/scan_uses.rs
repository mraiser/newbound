use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use std::collections::BTreeSet;
use std::path::Path;

fn scan_uses_walk(dir: &Path, files: &mut Vec<std::path::PathBuf>) {
  if let Ok(rd) = std::fs::read_dir(dir) {
    for e in rd.flatten() {
      let p = e.path();
      if p.is_dir() { scan_uses_walk(&p, files); }
      else if p.extension().map(|x| x == "rs").unwrap_or(false) { files.push(p); }
    }
  }
}

// Every identifier that follows `api::` in the text, including the members of
// a braced list (`api::{app, dev::code}`).
fn scan_uses_names(text: &str, out: &mut BTreeSet<String>) {
  let ident = |s: &str| -> String {
    s.trim_start().chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '_').collect()
  };
  let mut rest = text;
  while let Some(i) = rest.find("api::") {
    let before_ok = rest[..i].chars().last().map(|c| !(c.is_ascii_alphanumeric() || c == '_')).unwrap_or(true);
    rest = &rest[i + 5..];
    if !before_ok { continue; }
    if rest.starts_with('{') {
      let end = rest.find('}').unwrap_or(rest.len());
      for part in rest[1..end].split(',') {
        let n = ident(part);
        if !n.is_empty() { out.insert(n); }
      }
    } else {
      let n = ident(rest);
      if !n.is_empty() { out.insert(n); }
    }
  }
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "skip", "write"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("skip");
        let arg_2: bool = o.get_boolean("write");
        scan_uses(arg_0, arg_1, arg_2)
    })
}

pub fn scan_uses(lib: String, skip: String, write: bool) -> DataObject {
let store = DataStore::new();
let data_root = store.root.clone();

// every installed library, with the module name its api uses (- becomes _)
let mut all: Vec<String> = Vec::new();
if let Ok(rd) = std::fs::read_dir(&data_root) {
  for e in rd.flatten() {
    if e.path().is_dir() {
      if let Ok(n) = e.file_name().into_string() { all.push(n); }
    }
  }
}
all.sort();

let skip: Vec<String> = skip.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
let one = lib.trim().to_string();
let every = one.is_empty() || one == "*";
if !every && !all.contains(&one) { panic!("There is no library named {}", one); }

let mut rows = DataArray::new();
let mut written = 0i64;
for l in &all {
  if !every && l != &one { continue; }
  let mut row = DataObject::new();
  row.put_string("lib", l);
  let meta_path = data_root.join(l).join("meta.json");
  let meta_text = std::fs::read_to_string(&meta_path).unwrap_or_default();
  let has_root = !meta_text.is_empty() && {
    let m = DataObject::from_string(&meta_text);
    m.has("root") && m.get_property("root").is_string() && !m.get_string("root").is_empty()
  };
  let (root, _ffi) = store.lib_crate_info(l);
  row.put_string("root", &root);

  let mut files = Vec::new();
  scan_uses_walk(&Path::new(&root).join("src").join(l.replace("-", "_")), &mut files);
  row.put_int("files", files.len() as i64);
  let mut names = BTreeSet::new();
  for f in &files {
    if let Ok(t) = std::fs::read_to_string(f) { scan_uses_names(&t, &mut names); }
  }
  let mut found = DataArray::new();
  let mut found_v: Vec<String> = Vec::new();
  for other in &all {
    if other != l && names.contains(&other.replace("-", "_")) {
      found.push_string(other);
      found_v.push(other.to_owned());
    }
  }
  row.put_array("found", found);

  let mut declared_v: Option<Vec<String>> = None;
  if !meta_text.is_empty() {
    let m = DataObject::from_string(&meta_text);
    if m.has("uses") && m.get_property("uses").is_array() {
      let mut d = DataArray::new();
      let mut dv = Vec::new();
      for v in m.get_array("uses").objects() {
        if v.is_string() { d.push_string(&v.string()); dv.push(v.string()); }
      }
      row.put_array("declared", d);
      declared_v = Some(dv);
    }
  }
  row.put_boolean("differs", declared_v.as_ref() != Some(&found_v));

  let mut did = false;
  let why = if !write { "" }
    else if skip.contains(l) { "skipped: named in skip" }
    else if meta_text.is_empty() { "skipped: no meta.json" }
    else if !has_root { "skipped: no crate root of its own (it builds in cmd)" }
    else if files.is_empty() { "skipped: no generated Rust to read" }
    else if declared_v.as_ref() == Some(&found_v) { "unchanged" }
    else {
      let mut m = DataObject::from_string(&meta_text);
      let mut a = DataArray::new();
      for n in &found_v { a.push_string(n); }
      m.put_array("uses", a);
      match std::fs::write(&meta_path, m.to_string()) {
        Ok(_) => { did = true; written += 1; "written" }
        Err(_) => "failed: could not write meta.json",
      }
    };
  row.put_boolean("written", did);
  if !why.is_empty() { row.put_string("note", why); }
  rows.push_object(row);
}

let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_boolean("write", write);
out.put_int("written", written);
out.put_array("libraries", rows);
out
}
