use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::import_path::*;
use std::collections::HashMap;
use std::path::Path;
use std::path::PathBuf;

/// A name list for the reply: at most 50 names.
pub fn names(v: &[String]) -> DataArray {
  let mut a = DataArray::new();
  for s in v.iter().take(50) { a.push_string(s); }
  a
}
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: String = o.get_string("target");
        drift(arg_0)
    })
}

pub fn drift(target: String) -> DataObject {
if !safe_name(&target) { return err_obj("target must be letters, digits, - and _"); }
if !target_file(&target).exists() { return err_obj(&format!("no target named '{}'", target)); }
let entries = load_sources(&target);
let mut out_entries = DataArray::new();
let mut drifted: i64 = 0;
let mut edited: i64 = 0;
for i in 0..entries.len() {
  let d = entries.get_property(i);
  if !d.is_object() { continue; }
  let e = d.object();
  let into = gs(&e, "into");
  let to = gs(&e, "to");
  let from = gs(&e, "from");
  if (into != "files" && into != "overlay") || (!to.is_empty() && !rel_ok(&to)) { continue; }
  let area = target_dir(&target).join(&into);
  let local_root = if to.is_empty() { area } else { area.join(&to) };
  let recorded = if e.has("files") && e.get_property("files").is_object() { e.get_object("files") } else { DataObject::new() };
  let mut rec: Vec<(String, String)> = Vec::new();
  for (k, v) in recorded.objects() { if v.is_string() { rec.push((k, v.string())); } }
  rec.sort();

  let mut source_changed: Vec<String> = Vec::new();
  let mut source_removed: Vec<String> = Vec::new();
  let mut source_added: Vec<String> = Vec::new();
  let mut local_changed: Vec<String> = Vec::new();
  let mut local_missing: Vec<String> = Vec::new();
  let mut source_error = String::new();

  // The source as it is now, against what it was at import.
  let src = Path::new(&from);
  let source_missing = !src.exists();
  if !source_missing {
    let mut list: Vec<(String, PathBuf)> = Vec::new();
    match walk_files(src, "", &mut list, 0) {
      Ok(_) => {
        let mut now: HashMap<String, PathBuf> = HashMap::new();
        for (rel, p) in list.into_iter() { now.insert(rel, p); }
        for (rel, h) in rec.iter() {
          match now.get(rel) {
            Some(p) => { if file_hash(p).as_deref() != Some(h.as_str()) { source_changed.push(rel.clone()); } }
            None => source_removed.push(rel.clone()),
          }
        }
        let mut added: Vec<String> = now.keys().filter(|k| !recorded.has(k.as_str())).cloned().collect();
        added.sort();
        source_added = added;
      }
      Err(er) => { source_error = er; }
    }
  }
  // The target's copy, against the same record: edits made here.
  for (rel, h) in rec.iter() {
    let p = if rel == "." { local_root.clone() } else { local_root.join(rel) };
    if !p.is_file() { local_missing.push(rel.clone()); }
    else if file_hash(&p).as_deref() != Some(h.as_str()) { local_changed.push(rel.clone()); }
  }

  let src_n = source_changed.len() + source_removed.len() + source_added.len();
  let loc_n = local_changed.len() + local_missing.len();
  let state = if source_missing { "source_missing" }
    else if !source_error.is_empty() { "unreadable" }
    else if src_n > 0 { "drifted" }
    else { "same" };
  if state == "drifted" { drifted += 1; }
  if loc_n > 0 { edited += 1; }

  let mut o = DataObject::new();
  o.put_string("into", &into);
  o.put_string("to", &to);
  o.put_string("from", &from);
  o.put_string("kind", &gs(&e, "kind"));
  o.put_int("time", if e.has("time") && e.get_property("time").is_int() { e.get_int("time") } else { 0 });
  o.put_int("tracked", rec.len() as i64);
  o.put_string("state", state);
  if !source_error.is_empty() { o.put_string("source_error", &source_error); }
  o.put_int("source_differs", src_n as i64);
  o.put_array("source_changed", names(&source_changed));
  o.put_array("source_added", names(&source_added));
  o.put_array("source_removed", names(&source_removed));
  o.put_int("edited_here", loc_n as i64);
  o.put_array("local_changed", names(&local_changed));
  o.put_array("local_missing", names(&local_missing));
  out_entries.push_object(o);
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_int("imports", out_entries.len() as i64);
out.put_int("drifted", drifted);
out.put_int("edited", edited);
out.put_array("entries", out_entries);
out
}
