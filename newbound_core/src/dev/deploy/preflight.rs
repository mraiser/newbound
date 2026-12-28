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

// Build-folder checks, shared with dev.deploy.check_target.
// The nearest folder that exists at or above a path.
pub fn existing(p: &Path) -> std::path::PathBuf {
  let mut c = p.to_path_buf();
  while !c.exists() { if !c.pop() { break; } }
  c
}
// Is the path safe from git? Not in a repository, or ignored by it.
pub fn git_excluded(p: &Path) -> (bool, String) {
  let mut r = existing(p);
  loop {
    if r.join(".git").exists() { break; }
    if !r.pop() { return (true, "not inside a git repository".to_string()); }
  }
  let res = std::process::Command::new("git").arg("-C").arg(&r).arg("check-ignore").arg("-q").arg("--").arg(p)
    .stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null()).status();
  match res {
    Ok(s) if s.code() == Some(0) => (true, format!("ignored by the git repository at {}", r.display())),
    Ok(s) if s.code() == Some(1) => (false, format!("inside the git repository at {} and NOT ignored - ignore it there or set target.build_dir", r.display())),
    _ => (true, format!("inside the git repository at {}; could not ask git whether it is ignored", r.display())),
  }
}
// Free space where a path will live, from df.
pub fn free_space(p: &Path) -> String {
  let e = existing(p);
  let o = match std::process::Command::new("df").arg("-Pk").arg(&e).stdin(std::process::Stdio::null()).output() {
    Ok(o) => o,
    Err(_) => return "unknown".to_string(),
  };
  let text = String::from_utf8_lossy(&o.stdout).to_string();
  let line = match text.lines().nth(1) { Some(l) => l, None => return "unknown".to_string() };
  let f: Vec<&str> = line.split_whitespace().collect();
  if f.len() < 6 { return "unknown".to_string(); }
  let kb = f[3].parse::<f64>().unwrap_or(0.0);
  format!("{:.0} GB free on {}", kb / 1048576.0, f[5])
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
let paths = plan.get_object("paths");
let overlay = paths.get_string("overlay");
let files = paths.get_string("files");
let builder = paths.get_string("builder");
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

let builder_ok = Path::new(&builder).is_dir();
if !builder_ok { ok = false; }
add_check(&mut checks, "builder_dir", builder_ok, true, &builder);
let work = paths.get_string("work");
let wp = Path::new(&work);
// Usable: absent, empty, or already this target's build folder.
let mark = std::fs::read_to_string(wp.join(BUILD_MARKER)).unwrap_or_default();
let empty = std::fs::read_dir(wp).map(|mut rd| rd.next().is_none()).unwrap_or(true);
let usable = empty || mark.trim() == target;
if !usable { ok = false; }
add_check(&mut checks, "build folder", usable, true,
  &if usable { work.clone() } else { format!("{} is not empty and is not this target's build folder", work) });
let (git_ok, git_detail) = git_excluded(wp);
if !git_ok { ok = false; }
add_check(&mut checks, "build folder excluded from git", git_ok, true, &git_detail);
add_check(&mut checks, "build folder free space", true, false, &free_space(wp));
let nfiles = std::fs::read_dir(&files).map(|rd| rd.count()).unwrap_or(0);
add_check(&mut checks, "target files", nfiles > 0, false, &format!("{} entries in {}", nfiles, files));

// The builder binary must exist unless a rebuild step builds it first.
let tsteps = ga(&t, "steps");
let mut builds_builder = false;
let mut rebuilds = false;
for i in 0..tsteps.len() {
  let s = tsteps.get_property(i).object();
  if gs(&s, "kind") == "rebuild" { rebuilds = true; if gb(&s, "build_builder") { builds_builder = true; } }
}
let bin = Path::new(&builder).join("target").join("release").join("newbound");
let bin_ok = bin.is_file();
if rebuilds && !builds_builder && !bin_ok { ok = false; }
add_check(&mut checks, "builder binary", bin_ok, rebuilds && !builds_builder, &bin.display().to_string());

// Every overlay source a stage/copy step names, in the target's own overlay.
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
out.put_object("paths", paths);
out.put_array("checks", checks);
out
}
