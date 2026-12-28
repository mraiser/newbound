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