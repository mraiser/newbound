use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use std::fs;
use std::process::Command;
use std::process::Stdio;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["name", "new_name"], || {
        let arg_0: String = o.get_string("name");
        let arg_1: String = o.get_string("new_name");
        duplicate_target(arg_0, arg_1)
    })
}

pub fn duplicate_target(name: String, new_name: String) -> DataObject {
if !safe_name(&name) || !safe_name(&new_name) { return err_obj("target names are letters, digits, - and _"); }
if name == new_name { return err_obj("the copy needs a different name"); }
if !target_file(&name).exists() { return err_obj(&format!("no target named '{}'", name)); }
let dst = target_dir(&new_name);
if dst.exists() || legacy_target_file(&new_name).exists() { return err_obj(&format!("there is already a target named '{}'", new_name)); }
// The definition only: record, files, overlay and their import records.
let res = Command::new("cp").arg("-RT").arg("--").arg(target_dir(&name)).arg(&dst).stdin(Stdio::null()).output();
match res {
  Ok(o) => {
    if !o.status.success() {
      let _ = fs::remove_dir_all(&dst);
      return err_obj(&format!("copy failed: {}", String::from_utf8_lossy(&o.stderr).trim()));
    }
  }
  Err(e) => return err_obj(&format!("cannot run cp: {}", e)),
}
// Not its run history: the newest-job marker stays with the original.
let _ = fs::remove_file(dst.join("last"));
// Nor its edit history: that belongs to the original.
let _ = fs::remove_dir_all(dst.join("history"));
let mut t = match read_json(&dst.join("target.json")) {
  Ok(t) => t,
  Err(e) => { let _ = fs::remove_dir_all(&dst); return err_obj(&e); }
};
t.put_string("name", &new_name);
// Two targets cannot share a build folder: the copy builds in the default one.
let cleared = !gs(&t, "build_dir").is_empty();
if t.has("build_dir") { t.remove_property("build_dir"); }
if let Err(e) = build_plan(&t, "", "") {
  let _ = fs::remove_dir_all(&dst);
  return err_obj(&format!("the copy would not plan: {}", e));
}
if let Err(e) = fs::write(dst.join("target.json"), t.to_string()) {
  let _ = fs::remove_dir_all(&dst);
  return err_obj(&format!("cannot write the copy's record: {}", e));
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &new_name);
out.put_string("from", &name);
out.put_boolean("build_dir_cleared", cleared);
out
}
