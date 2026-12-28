use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::*;
use std::fs;
use std::process::Command;
use std::process::Stdio;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "id"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("id");
        restore_history(arg_0, arg_1)
    })
}

pub fn restore_history(target: String, id: String) -> DataObject {
if !safe_name(&target) || !target_file(&target).exists() { return err_obj(&format!("no target named '{}'", target)); }
if let Some(e) = busy_err(&target) { return e; }
if !safe_name(&id) { return err_obj("not a valid history id"); }
let ed = history_dir(&target).join(&id);
let entry = match read_json(&ed.join("entry.json")) {
  Ok(e) => e,
  Err(_) => return err_obj(&format!("no history entry '{}' for this target", id)),
};
let into = gs(&entry, "into");
let path = gs(&entry, "path");
let data = ed.join("data");
if !exists(&data) { return err_obj("that history entry has no data"); }
let dst = match history_dest(&target, &into, &path) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
// A record must still belong to this target and still plan.
if into == "record" {
  let t = match read_json(&data) { Ok(t) => t, Err(e) => return err_obj(&e) };
  if gs(&t, "name") != target { return err_obj(&format!("that record was saved under the name '{}'", gs(&t, "name"))); }
  if let Err(e) = build_plan(&t, "", "") { return err_obj(&format!("that record no longer plans: {}", e)); }
}
// What is there now is kept too, so a restore can itself be undone.
let kept = backup_path_keep(&target, &into, &path, "restore", &id);
if let Ok(md) = fs::symlink_metadata(&dst) {
  let res = if md.is_dir() { fs::remove_dir_all(&dst) } else { fs::remove_file(&dst) };
  if let Err(e) = res { return err_obj(&format!("cannot replace {}: {}", dst.display(), e)); }
}
if let Some(parent) = dst.parent() {
  if let Err(e) = fs::create_dir_all(parent) { return err_obj(&format!("cannot create {}: {}", parent.display(), e)); }
}
let res = Command::new("cp").arg("-RT").arg("--").arg(&data).arg(&dst).stdin(Stdio::null()).output();
match res {
  Ok(o) => {
    if !o.status.success() { return err_obj(&format!("restore failed: {}", String::from_utf8_lossy(&o.stderr).trim())); }
  }
  Err(e) => return err_obj(&format!("cannot run cp: {}", e)),
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("into", &into);
out.put_string("path", &path);
out.put_string("kept", &kept);
out
}
