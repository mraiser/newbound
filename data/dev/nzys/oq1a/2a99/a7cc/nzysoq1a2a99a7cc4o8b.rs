if cfg!(windows) { return err_obj("dev.deploy runs its steps with bash; Windows is not supported yet"); }
let t = match load_target(&target) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let to = if to.is_empty() { crate::dev::deploy::preflight::default_to(&t, &from) } else { to };
let plan = match build_plan_with(&t, &from, &to, &params) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};

// One run per target at a time, queued ones included: the stage step wipes
// MASTER. Across targets the runner itself waits for the instance-wide lock.
let last_path = deploy_dir().join("targets").join(format!("{}.last", target));
if let Ok(last) = fs::read_to_string(&last_path) {
  if let Ok(js) = job_state(last.trim()) {
    if is_active(&gs(&js, "state")) {
      return err_obj(&format!("target '{}' already has a run in progress: {}", target, last.trim()));
    }
  }
}

let started = now_secs();
let job = format!("{}-{}", target, started);
let dir = match job_dir(&job) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
if dir.exists() { return err_obj(&format!("job {} already exists; try again in a second", job)); }
if let Err(e) = fs::create_dir_all(&dir) { return err_obj(&format!("cannot create {}: {}", dir.display(), e)); }

let steps = plan.get_array("steps");
let mut brief = DataArray::new();
for i in 0..steps.len() {
  let s = steps.get_property(i).object();
  if let Err(e) = fs::write(dir.join(s.get_string("file")), s.get_string("script")) {
    return err_obj(&format!("cannot write step file: {}", e));
  }
  let mut b = DataObject::new();
  b.put_int("n", s.get_int("n"));
  b.put_string("id", &s.get_string("id"));
  b.put_string("kind", &s.get_string("kind"));
  b.put_string("label", &s.get_string("label"));
  b.put_boolean("selected", s.get_boolean("selected"));
  b.put_boolean("manual", s.get_boolean("manual"));
  brief.push_object(b);
}
let runner = dir.join("run.sh");
if let Err(e) = fs::write(&runner, plan.get_string("runner")) { return err_obj(&format!("cannot write run.sh: {}", e)); }
let _ = fs::write(dir.join("run.log"), "");
// The record a run was started from, for the history.
let _ = fs::write(dir.join("target.json"), t.to_string());

let mut c = Command::new("bash");
c.arg(&runner).current_dir(&dir).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
#[cfg(unix)]
{
  use std::os::unix::process::CommandExt;
  // Its own process group: cancel signals the whole tree, and the run
  // does not die with a terminal that happens to own this server.
  c.process_group(0);
}
let mut child = match c.spawn() {
  Ok(ch) => ch,
  Err(e) => return err_obj(&format!("cannot start bash: {}", e)),
};
let pid = child.id() as i64;
std::thread::spawn(move || { let _ = child.wait(); });

let mut j = DataObject::new();
j.put_string("job", &job);
j.put_string("target", &target);
j.put_string("from", &from);
j.put_string("to", &to);
j.put_int("started", started);
j.put_int("pid", pid);
// What was built: the library versions at the moment the run started.
j.put_object("versions", lib_versions(&plan.get_array("libs")));
j.put_object("params", plan.get_object("params"));
j.put_array("libs", plan.get_array("libs"));
j.put_array("ffi_roots", plan.get_array("ffi_roots"));
j.put_array("steps", brief);
let _ = fs::write(dir.join("job.json"), j.to_string());
let _ = fs::write(&last_path, &job);

match job_state(&job) {
  Ok(mut o) => { o.put_string("status", "ok"); o }
  Err(e) => err_obj(&e),
}