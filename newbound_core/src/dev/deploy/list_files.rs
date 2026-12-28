use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use crate::dev::deploy::import_path::*;
use std::fs;
use std::path::PathBuf;

// Helpers for the target editor's commands (list_files, read_file,
// write_file, delete_file, get_target, check_target) and for every command
// that changes a target's definition.

/// The id of the target's run in progress (queued included), if any.
pub fn target_busy(name: &str) -> Option<String> {
  let last = fs::read_to_string(last_file(name)).ok()?;
  let id = last.trim().to_string();
  let js = job_state(&id).ok()?;
  if is_active(&gs(&js, "state")) { Some(id) } else { None }
}

/// The refusal every definition-changing command answers while the target
/// builds: the stage step reads the overlay live, so an edit mid-run could
/// produce a mixed build.
pub fn busy_err(name: &str) -> Option<DataObject> {
  target_busy(name).map(|j| err_obj(&format!("target '{}' is building ({}); its definition cannot change until the run ends", name, j)))
}

/// A path inside a target's files/ or overlay/ area.
pub fn target_path(target: &str, into: &str, path: &str) -> Result<PathBuf, String> {
  let dir = area_dir(target, into)?;
  if !rel_ok(path) { return Err("path must be a relative path without '..'".to_string()); }
  Ok(dir.join(path))
}

// ── history: the previous version of whatever the editor replaces ──
// targets/<name>/history/<id>/ holds entry.json {id, time, op, into, path,
// kind, files, bytes} and data (a copy of the file, folder or record as it
// was). into is "files", "overlay" or "record". The newest HISTORY_KEEP are kept.
use std::path::Path;
use std::process::Command;
use std::process::Stdio;
use std::time::SystemTime;
use std::time::UNIX_EPOCH;

pub const HISTORY_KEEP: usize = 40;
/// Anything larger is replaced without a copy being kept.
pub const HISTORY_MAX_BYTES: i64 = 64 * 1024 * 1024;

pub fn history_dir(target: &str) -> PathBuf { target_dir(target).join("history") }

/// What an (into, path) pair names: the record, an area's root, or a path inside an area.
pub fn history_dest(target: &str, into: &str, path: &str) -> Result<PathBuf, String> {
  if into == "record" { return Ok(target_file(target)); }
  let dir = area_dir(target, into)?;
  if path.is_empty() { return Ok(dir); }
  if !rel_ok(path) { return Err("path must be a relative path without '..'".to_string()); }
  Ok(dir.join(path))
}

fn history_ids(target: &str) -> Vec<String> {
  let mut ids: Vec<String> = Vec::new();
  if let Ok(rd) = fs::read_dir(history_dir(target)) {
    for e in rd.flatten() {
      let n = e.file_name().to_string_lossy().to_string();
      if safe_name(&n) && e.path().is_dir() { ids.push(n); }
    }
  }
  ids.sort();
  ids
}

/// The kept versions, newest first.
pub fn history_entries(target: &str) -> Vec<DataObject> {
  let mut ids = history_ids(target);
  ids.reverse();
  let mut out: Vec<DataObject> = Vec::new();
  for id in ids.iter() {
    if let Ok(e) = read_json(&history_dir(target).join(id).join("entry.json")) { out.push(e); }
  }
  out
}

/// Keep a copy of what is stored at (into, path) before it is replaced or
/// removed. Returns the history id, or "" when there was nothing to keep.
pub fn backup_path(target: &str, into: &str, path: &str, op: &str) -> String {
  backup_path_keep(target, into, path, op, "")
}

/// backup_path that never prunes the entry `protect` (the one being restored).
pub fn backup_path_keep(target: &str, into: &str, path: &str, op: &str, protect: &str) -> String {
  let src = match history_dest(target, into, path) { Ok(p) => p, Err(_) => return String::new() };
  let md = match fs::symlink_metadata(&src) { Ok(m) => m, Err(_) => return String::new() };
  let mut n: i64 = 0;
  let mut bytes: i64 = 0;
  tree_size(&src, &mut n, &mut bytes, 0);
  if n == 0 || bytes > HISTORY_MAX_BYTES { return String::new(); }
  let ms = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
  let hd = history_dir(target);
  let mut id = format!("{}", ms);
  let mut k = 0;
  while hd.join(&id).exists() { k += 1; id = format!("{}-{}", ms, k); }
  let ed = hd.join(&id);
  if fs::create_dir_all(&ed).is_err() { return String::new(); }
  let copied = Command::new("cp").arg("-RT").arg("--").arg(&src).arg(ed.join("data"))
    .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
    .status().map(|s| s.success()).unwrap_or(false);
  if !copied { let _ = fs::remove_dir_all(&ed); return String::new(); }
  let mut e = DataObject::new();
  e.put_string("id", &id);
  e.put_int("time", (ms / 1000) as i64);
  e.put_string("op", op);
  e.put_string("into", into);
  e.put_string("path", path);
  e.put_string("kind", if md.is_dir() { "dir" } else { "file" });
  e.put_int("files", n);
  e.put_int("bytes", bytes);
  if fs::write(ed.join("entry.json"), e.to_string()).is_err() { let _ = fs::remove_dir_all(&ed); return String::new(); }
  let mut ids = history_ids(target);
  while ids.len() > HISTORY_KEEP {
    let old = ids.remove(0);
    if old == protect { continue; }
    let _ = fs::remove_dir_all(hd.join(&old));
  }
  id
}

/// Is this path something on disk? (For callers that only import this file's helpers.)
pub fn exists(p: &Path) -> bool { fs::symlink_metadata(p).is_ok() }

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        list_files(arg_0, arg_1)
    })
}

pub fn list_files(target: String, into: String) -> DataObject {
let dir = match area_dir(&target, &into) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
let mut arr = DataArray::new();
let mut total: i64 = 0;
if dir.is_dir() {
  let mut list: Vec<(String, PathBuf)> = Vec::new();
  if let Err(e) = walk_files(&dir, "", &mut list, 0) { return err_obj(&format!("cannot list the target's {}: {}", into, e)); }
  for (rel, p) in list.iter() {
    let size = fs::metadata(p).map(|m| m.len() as i64).unwrap_or(0);
    total += size;
    let mut o = DataObject::new();
    o.put_string("path", rel);
    o.put_int("size", size);
    arr.push_object(o);
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("into", &into);
out.put_int("bytes", total);
out.put_array("files", arr);
out.put_string("busy", &target_busy(&target).unwrap_or_default());
out
}
