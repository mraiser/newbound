use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use std::path::Path;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: DataObject = o.get_object("target");
        check_target(arg_0)
    })
}

pub fn check_target(target: DataObject) -> DataObject {
let plan = match build_plan(&target, "", "") {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
// Overlay entries a stage/copy step needs that the target's overlay lacks.
let overlay = plan.get_object("paths").get_string("overlay");
let mut missing = DataArray::new();
let steps = ga(&target, "steps");
for i in 0..steps.len() {
  let s = steps.get_property(i).object();
  let kind = gs(&s, "kind");
  if kind != "stage" && kind != "copy" { continue; }
  let copies = ga(&s, "copies");
  for k in 0..copies.len() {
    let c = copies.get_property(k).object();
    let from = gs(&c, "from");
    if gb(&c, "optional") || from.is_empty() { continue; }
    if !Path::new(&overlay).join(&from).exists() {
      let mut m = DataObject::new();
      m.put_string("step", &gs(&s, "id"));
      m.put_string("from", &from);
      missing.push_object(m);
    }
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &gs(&target, "name"));
out.put_array("libs", plan.get_array("libs"));
out.put_array("pulled_in", plan.get_array("pulled_in"));
out.put_array("ffi_roots", plan.get_array("ffi_roots"));
out.put_object("paths", plan.get_object("paths"));
out.put_string("env", &plan.get_string("env"));
out.put_array("steps", plan.get_array("steps"));
out.put_array("missing", missing);
out
}
