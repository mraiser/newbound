use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use std::fs;
use std::io::Read;
use std::path::Path;
use std::path::PathBuf;
use std::process::Command;
use std::process::Stdio;
use std::time::SystemTime;
use std::time::UNIX_EPOCH;

// Provenance of imported files: targets/<name>/sources.json holds
// {entries:[{into, to, from, kind: file|dir, time, files:{rel: hash}}]} -
// one entry per import, with the hash of every file as it was in the SOURCE
// at import time. dev.deploy.drift compares both sides against it.

/// Per-import limit on tracked files; a bigger tree is imported untracked.
pub const MAX_TRACKED: usize = 5000;

/// Files and bytes under a path (bounded: stops counting past 200k files).
pub fn tree_size(p: &Path, n: &mut i64, bytes: &mut i64, depth: usize) {
  if depth > 40 || *n > 200_000 { return; }
  let md = match fs::symlink_metadata(p) { Ok(m) => m, Err(_) => return };
  if md.is_dir() {
    if let Ok(rd) = fs::read_dir(p) {
      for e in rd.flatten() { tree_size(&e.path(), n, bytes, depth + 1); }
    }
  } else {
    *n += 1;
    *bytes += md.len() as i64;
  }
}

/// FNV-1a 64 of a file's bytes, as 16 hex digits. A change detector, not a
/// security hash.
pub fn file_hash(p: &Path) -> Option<String> {
  let mut f = fs::File::open(p).ok()?;
  let mut h: u64 = 0xcbf29ce484222325;
  let mut buf = vec![0u8; 65536];
  loop {
    let n = f.read(&mut buf).ok()?;
    if n == 0 { break; }
    for b in &buf[..n] {
      h ^= *b as u64;
      h = h.wrapping_mul(0x100000001b3);
    }
  }
  Some(format!("{:016x}", h))
}

/// Every file under root as (relative path, path), following symlinks the
/// way the import's cp -L does. A lone file is listed as ".".
pub fn walk_files(root: &Path, rel: &str, out: &mut Vec<(String, PathBuf)>, depth: usize) -> Result<(), String> {
  if depth > 40 { return Err(format!("{} is nested too deeply", root.display())); }
  let md = fs::metadata(root).map_err(|e| format!("{}: {}", root.display(), e))?;
  if md.is_dir() {
    let mut names: Vec<String> = Vec::new();
    let rd = fs::read_dir(root).map_err(|e| format!("{}: {}", root.display(), e))?;
    for e in rd.flatten() { names.push(e.file_name().to_string_lossy().to_string()); }
    names.sort();
    for n in names.iter() {
      let r = if rel.is_empty() { n.clone() } else { format!("{}/{}", rel, n) };
      walk_files(&root.join(n), &r, out, depth + 1)?;
    }
  } else {
    if out.len() >= MAX_TRACKED { return Err(format!("more than {} files", MAX_TRACKED)); }
    out.push((if rel.is_empty() { ".".to_string() } else { rel.to_string() }, root.to_path_buf()));
  }
  Ok(())
}

pub fn sources_file(target: &str) -> PathBuf { target_dir(target).join("sources.json") }

pub fn load_sources(target: &str) -> DataArray {
  match read_json(&sources_file(target)) {
    Ok(o) => ga(&o, "entries"),
    Err(_) => DataArray::new(),
  }
}

/// Record (or replace) the provenance entry for one import. Returns how many
/// files it tracks.
pub fn record_source(target: &str, into: &str, to: &str, from: &str) -> Result<i64, String> {
  let src = Path::new(from);
  let mut list: Vec<(String, PathBuf)> = Vec::new();
  walk_files(src, "", &mut list, 0)?;
  let mut files = DataObject::new();
  for (rel, p) in list.iter() {
    let h = file_hash(p).ok_or_else(|| format!("cannot read {}", p.display()))?;
    files.put_string(rel, &h);
  }
  let mut entry = DataObject::new();
  entry.put_string("into", into);
  entry.put_string("to", to);
  entry.put_string("from", from);
  entry.put_string("kind", if src.is_dir() { "dir" } else { "file" });
  entry.put_int("time", SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0));
  entry.put_object("files", files);

  let old = load_sources(target);
  let mut entries = DataArray::new();
  for i in 0..old.len() {
    let d = old.get_property(i);
    if !d.is_object() { continue; }
    let e = d.object();
    if gs(&e, "into") == into && gs(&e, "to") == to { continue; }
    entries.push_object(e);
  }
  entries.push_object(entry);
  let mut o = DataObject::new();
  o.put_array("entries", entries);
  fs::write(sources_file(target), o.to_string()).map_err(|e| format!("cannot write sources.json: {}", e))?;
  Ok(list.len() as i64)
}
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into", "from", "to"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        let arg_2: String = o.get_string("from");
        let arg_3: String = o.get_string("to");
        import_path(arg_0, arg_1, arg_2, arg_3)
    })
}

pub fn import_path(target: String, into: String, from: String, to: String) -> DataObject {
if let Some(e) = crate::dev::deploy::list_files::busy_err(&target) { return e; }
let dir = match area_dir(&target, &into) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
if !abs_ok(&from) { return err_obj("from must be an absolute path without '..'"); }
let src = Path::new(&from);
if !src.exists() { return err_obj(&format!("{} does not exist", from)); }
// Never copy a tree that contains the deploy folder into itself.
if let Ok(c) = src.canonicalize() {
  if deploy_dir().starts_with(&c) { return err_obj(&format!("{} contains this instance's deploy folder", from)); }
}
let dst = if to.is_empty() {
  if !src.is_dir() { return err_obj("to is required when from is a file"); }
  dir.clone()
} else {
  if !rel_ok(&to) { return err_obj("to must be a relative path without '..' (or empty to copy a folder's contents into the root)"); }
  dir.join(&to)
};
// Keep what this import replaces or merges into (a re-import can overwrite edits).
if dst.exists() { let _ = crate::dev::deploy::list_files::backup_path(&target, &into, &to, "import"); }
if let Some(parent) = dst.parent() {
  if let Err(e) = fs::create_dir_all(parent) { return err_obj(&format!("cannot create {}: {}", parent.display(), e)); }
}
// cp -RLT: follow symlinks (as the staging scripts always did) and treat the
// destination as the thing itself. The source is only read.
let res = Command::new("cp").arg("-RLT").arg("--").arg(&from).arg(&dst)
  .stdin(Stdio::null()).output();
match res {
  Ok(o) => {
    if !o.status.success() {
      return err_obj(&format!("copy failed: {}", String::from_utf8_lossy(&o.stderr).trim()));
    }
  }
  Err(e) => return err_obj(&format!("cannot run cp: {}", e)),
}
let mut n: i64 = 0;
let mut bytes: i64 = 0;
tree_size(&dst, &mut n, &mut bytes, 0);
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("into", &into);
out.put_string("path", &dst.display().to_string());
out.put_int("files", n);
out.put_int("bytes", bytes);
// Where it came from, and what every file looked like then (for dev.deploy.drift).
match record_source(&target, &into, &to, &from) {
  Ok(k) => { out.put_int("tracked", k); }
  Err(e) => { out.put_int("tracked", 0); out.put_string("untracked", &format!("imported, but drift is not tracked for it: {}", e)); }
}
out
}
