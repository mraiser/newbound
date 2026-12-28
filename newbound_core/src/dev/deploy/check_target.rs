use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::preflight::git_excluded;
use crate::dev::deploy::preflight::free_space;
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
let paths = plan.get_object("paths");
// Overlay entries a stage/copy step needs that the target's overlay lacks.
let overlay = paths.get_string("overlay");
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
// Where it would build: usable (absent, empty or already this target's),
// out of git's sight, and how much room the drive has.
let name = gs(&target, "name");
let work = paths.get_string("work");
let wp = Path::new(&work);
let mark = std::fs::read_to_string(wp.join(BUILD_MARKER)).unwrap_or_default();
let empty = std::fs::read_dir(wp).map(|mut rd| rd.next().is_none()).unwrap_or(true);
let (git_ok, git_detail) = git_excluded(wp);
let mut build = DataObject::new();
build.put_string("path", &work);
build.put_boolean("custom", !gs(&target, "build_dir").is_empty());
build.put_boolean("usable", empty || mark.trim() == name);
build.put_boolean("git_ok", git_ok);
build.put_string("git", &git_detail);
build.put_string("free", &free_space(wp));
let builder = paths.get_string("builder");
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &name);
out.put_array("libs", plan.get_array("libs"));
out.put_array("pulled_in", plan.get_array("pulled_in"));
out.put_array("ffi_roots", plan.get_array("ffi_roots"));
out.put_object("build", build);
out.put_boolean("builder_bin", Path::new(&builder).join("target").join("release").join("newbound").is_file());
out.put_object("paths", paths);
out.put_string("env", &plan.get_string("env"));
out.put_array("steps", plan.get_array("steps"));
out.put_array("missing", missing);
out
}
