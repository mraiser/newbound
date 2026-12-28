use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: DataObject = o.get_object("target");
        save_target(arg_0)
    })
}

pub fn save_target(target: DataObject) -> DataObject {
let name = gs(&target, "name");
if !safe_name(&name) { return err_obj("target.name must be letters, digits, - and _"); }
// Not while it builds: a run in progress must finish on the definition it started with.
if let Some(e) = crate::dev::deploy::list_files::busy_err(&name) { return e; }
// A record that cannot be planned is not saved: every stored target is runnable.
let plan = match build_plan(&target, "", "") {
  Ok(p) => p,
  Err(e) => return err_obj(&format!("target not saved: {}", e)),
};
let dir = target_dir(&name);
for sub in ["files", "overlay"].iter() {
  if let Err(e) = fs::create_dir_all(dir.join(sub)) { return err_obj(&format!("cannot create {}/{}: {}", dir.display(), sub, e)); }
}
let p = target_file(&name);
let legacy = legacy_target_file(&name);
let existed = p.exists() || legacy.exists();
// Keep the record this save replaces, when it differs.
let text = target.to_string();
if fs::read_to_string(&p).map(|old| old != text).unwrap_or(false) {
  let _ = crate::dev::deploy::list_files::backup_path(&name, "record", "target.json", "save");
}
if let Err(e) = fs::write(&p, target.to_string()) { return err_obj(&format!("cannot write {}: {}", p.display(), e)); }
// A record of the first layout is replaced by the folder; its marker moves in.
if legacy.exists() {
  let _ = fs::remove_file(&legacy);
  let old_last = targets_dir().join(format!("{}.last", name));
  if old_last.exists() { let _ = fs::rename(&old_last, last_file(&name)); }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &name);
out.put_boolean("created", !existed);
out.put_array("libs", plan.get_array("libs"));
out.put_array("pulled_in", plan.get_array("pulled_in"));
out.put_array("ffi_roots", plan.get_array("ffi_roots"));
out.put_object("paths", plan.get_object("paths"));
out
}
