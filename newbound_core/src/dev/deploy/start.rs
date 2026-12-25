use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use std::fs;
use std::io::Read;
use std::io::Seek;
use std::io::SeekFrom;
use std::path::PathBuf;
use std::process::Command;
use std::process::Stdio;
use std::time::SystemTime;
use std::time::UNIX_EPOCH;

// Job helpers shared by dev.deploy.{start,status,cancel,list_jobs,list_targets}.
// A job is a folder runtime/dev/deploy/jobs/<target>-<epoch>/ holding
// job.json (what was started), target.json (the record it was started from),
// run.sh + step_NN_<id>.sh (what runs), status.json (written by the runner
// between steps) and run.log.

pub fn now_secs() -> i64 {
  SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

pub fn job_dir(job: &str) -> Result<PathBuf, String> {
  if !safe_name(job) { return Err(format!("'{}' is not a valid job id", job)); }
  Ok(deploy_dir().join("jobs").join(job))
}

pub fn gi(o: &DataObject, k: &str) -> i64 {
  if !o.has(k) { return 0; }
  let d = o.get_property(k);
  if d.is_int() { d.int() } else { 0 }
}

// /proc answers on Linux; elsewhere `kill -0` does.
pub fn pid_alive(pid: i64) -> bool {
  if pid <= 0 { return false; }
  if std::path::Path::new("/proc/self").exists() {
    return std::path::Path::new(&format!("/proc/{}", pid)).exists();
  }
  Command::new("kill").arg("-0").arg(pid.to_string())
    .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
    .status().map(|s| s.success()).unwrap_or(false)
}

/// job.json merged with the runner's status.json:
/// adds state (starting|running|done|failed|cancelled|stalled), step, step_id, time.
pub fn job_state(job: &str) -> Result<DataObject, String> {
  let dir = job_dir(job)?;
  let jp = dir.join("job.json");
  if !jp.exists() { return Err(format!("no job '{}'", job)); }
  let mut o = read_json(&jp)?;
  let mut state = "starting".to_string();
  let mut pid = gi(&o, "pid");
  let mut step = 0;
  let mut step_id = String::new();
  let mut time = gi(&o, "started");
  // A mid-rename read just leaves the previous answer's shape: starting.
  if let Ok(s) = read_json(&dir.join("status.json")) {
    state = gs(&s, "state");
    step = gi(&s, "step");
    step_id = gs(&s, "step_id");
    time = gi(&s, "time");
    if gi(&s, "pid") > 0 { pid = gi(&s, "pid"); }
  }
  // A runner that died without reporting (OOM, kill -9, a Newbound restart)
  // must not read as running forever: the pid is the truth.
  if (state == "running" || state == "starting") && !pid_alive(pid) {
    state = "stalled".to_string();
  }
  o.put_string("state", &state);
  o.put_int("step", step);
  o.put_string("step_id", &step_id);
  o.put_int("time", time);
  o.put_int("pid", pid);
  Ok(o)
}

/// The log from byte `offset` on (offset < 0: the last 4000 bytes), at most
/// 256 KiB per call. Returns (text, next_offset, size).
pub fn read_log(job: &str, offset: i64) -> (String, i64, i64) {
  let p = match job_dir(job) { Ok(d) => d.join("run.log"), Err(_) => return (String::new(), 0, 0) };
  let mut f = match fs::File::open(&p) { Ok(f) => f, Err(_) => return (String::new(), 0, 0) };
  let size = f.metadata().map(|m| m.len() as i64).unwrap_or(0);
  let mut from = if offset < 0 { size - 4000 } else { offset };
  if from < 0 { from = 0; }
  if from > size { from = size; }
  let cap: i64 = 256 * 1024;
  if size - from > cap { from = size - cap; }
  if f.seek(SeekFrom::Start(from as u64)).is_err() { return (String::new(), size, size); }
  let mut buf: Vec<u8> = Vec::new();
  let _ = f.take((size - from) as u64).read_to_end(&mut buf);
  let next = from + buf.len() as i64;
  (String::from_utf8_lossy(&buf).to_string(), next, size)
}
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "from", "to"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("from");
        let arg_2: String = o.get_string("to");
        start(arg_0, arg_1, arg_2)
    })
}

pub fn start(target: String, from: String, to: String) -> DataObject {
if cfg!(windows) { return err_obj("dev.deploy runs its steps with bash; Windows is not supported yet"); }
let t = match load_target(&target) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let to = if to.is_empty() { crate::dev::deploy::preflight::default_to(&t, &from) } else { to };
let plan = match build_plan(&t, &from, &to) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};

// One run per target at a time: the stage step wipes MASTER.
let last_path = deploy_dir().join("targets").join(format!("{}.last", target));
if let Ok(last) = fs::read_to_string(&last_path) {
  if let Ok(js) = job_state(last.trim()) {
    let st = gs(&js, "state");
    if st == "running" || st == "starting" {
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
j.put_array("libs", plan.get_array("libs"));
j.put_array("ffi_roots", plan.get_array("ffi_roots"));
j.put_array("steps", brief);
let _ = fs::write(dir.join("job.json"), j.to_string());
let _ = fs::write(&last_path, &job);

match job_state(&job) {
  Ok(mut o) => { o.put_string("status", "ok"); o }
  Err(e) => err_obj(&e),
}
}
