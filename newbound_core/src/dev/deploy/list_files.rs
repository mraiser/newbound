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
