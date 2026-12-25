use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use std::path::Path;

pub fn add_check(checks: &mut DataArray, name: &str, pass: bool, required: bool, detail: &str) {
  let mut c = DataObject::new();
  c.put_string("name", name);
  c.put_boolean("ok", pass);
  c.put_boolean("required", required);
  c.put_string("detail", detail);
  checks.push_object(c);
}

pub fn on_path(tool: &str) -> Option<String> {
  let path = std::env::var("PATH").unwrap_or_default();
  for dir in path.split(':') {
    if dir.is_empty() { continue; }
    let p = Path::new(dir).join(tool);
    if p.is_file() { return Some(p.display().to_string()); }
  }
  None
}

/// The step a run stops at when the caller names no `to`: the one before the
/// first step marked "manual": true that comes after `from`. Manual steps
/// (a registry push, a switch on a live device) only run when named.
/// "" means the last step.
pub fn default_to(t: &DataObject, from: &str) -> String {
  let steps = ga(t, "steps");
  let mut a = 0;
  let mut ids: Vec<String> = Vec::new();
  let mut manual: Vec<bool> = Vec::new();
  for i in 0..steps.len() {
    let d = steps.get_property(i);
    if !d.is_object() { return String::new(); }
    let s = d.object();
    let id = gs(&s, "id");
    if !from.is_empty() && id == from { a = i; }
    ids.push(id);
    manual.push(gb(&s, "manual"));
  }
  for i in (a + 1)..ids.len() {
    if manual[i] { return ids[i - 1].clone(); }
  }
  String::new()
}
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: String = o.get_string("target");
        preflight(arg_0)
    })
}

pub fn preflight(target: String) -> DataObject {
let t = match load_target(&target) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let plan = match build_plan(&t, "", "") {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
let mut checks = DataArray::new();
let mut ok = true;

// Everything the steps would run, to tell which tools this target needs.
let steps = plan.get_array("steps");
let mut scripts = String::new();
for i in 0..steps.len() { scripts.push_str(&steps.get_property(i).object().get_string("script")); }

for tool in ["bash", "nix-build", "nix-shell", "nix", "cargo", "git", "docker", "zstd", "nixos-rebuild"].iter() {
  let needed = *tool == "bash" || scripts.contains(tool);
  let found = on_path(tool);
  let detail = match &found { Some(p) => p.clone(), None => "not on PATH".to_string() };
  if needed && found.is_none() { ok = false; }
  add_check(&mut checks, &format!("tool: {}", tool), found.is_some(), needed, &detail);
}

for key in ["overlay_dir", "builder_dir", "work_dir"].iter() {
  let p = gs(&t, key);
  let pass = Path::new(&p).is_dir();
  if !pass { ok = false; }
  add_check(&mut checks, key, pass, true, &p);
}
let master = gs(&t, "master_dir");
let parent_ok = Path::new(&master).parent().map(|p| p.is_dir()).unwrap_or(false);
if !parent_ok { ok = false; }
add_check(&mut checks, "master_dir parent", parent_ok, true, &master);

// The builder binary must exist unless a rebuild step builds it first.
let tsteps = ga(&t, "steps");
let mut builds_builder = false;
let mut rebuilds = false;
for i in 0..tsteps.len() {
  let s = tsteps.get_property(i).object();
  if gs(&s, "kind") == "rebuild" { rebuilds = true; if gb(&s, "build_builder") { builds_builder = true; } }
}
let bin = Path::new(&gs(&t, "builder_dir")).join("target").join("release").join("newbound");
let bin_ok = bin.is_file();
if rebuilds && !builds_builder && !bin_ok { ok = false; }
add_check(&mut checks, "builder binary", bin_ok, rebuilds && !builds_builder, &bin.display().to_string());

// Every overlay source a stage/copy step names.
let overlay = gs(&t, "overlay_dir");
for i in 0..tsteps.len() {
  let s = tsteps.get_property(i).object();
  let kind = gs(&s, "kind");
  if kind != "stage" && kind != "copy" { continue; }
  let copies = ga(&s, "copies");
  for k in 0..copies.len() {
    let c = copies.get_property(k).object();
    let from = gs(&c, "from");
    let required = !gb(&c, "optional");
    let pass = Path::new(&overlay).join(&from).exists();
    if required && !pass { ok = false; }
    add_check(&mut checks, &format!("overlay: {}", from), pass, required, &format!("step {}", gs(&s, "id")));
  }
}

let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_boolean("ok", ok);
out.put_array("libs", plan.get_array("libs"));
out.put_array("pulled_in", plan.get_array("pulled_in"));
out.put_array("ffi_roots", plan.get_array("ffi_roots"));
out.put_array("checks", checks);
out
}
