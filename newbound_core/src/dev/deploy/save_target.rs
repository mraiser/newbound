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
// A record that cannot be planned is not saved: every stored target is runnable.
let plan = match build_plan(&target, "", "") {
  Ok(p) => p,
  Err(e) => return err_obj(&format!("target not saved: {}", e)),
};
let dir = deploy_dir().join("targets");
if let Err(e) = fs::create_dir_all(&dir) { return err_obj(&format!("cannot create {}: {}", dir.display(), e)); }
let p = dir.join(format!("{}.json", name));
let existed = p.exists();
if let Err(e) = fs::write(&p, target.to_string()) { return err_obj(&format!("cannot write {}: {}", p.display(), e)); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &name);
out.put_boolean("created", !existed);
out.put_array("libs", plan.get_array("libs"));
out.put_array("pulled_in", plan.get_array("pulled_in"));
out.put_array("ffi_roots", plan.get_array("ffi_roots"));
out
}
