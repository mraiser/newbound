use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use std::process::Command;
use std::process::Stdio;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["job"], || {
        let arg_0: String = o.get_string("job");
        cancel(arg_0)
    })
}

pub fn cancel(job: String) -> DataObject {
let o = match job_state(&job) {
  Ok(o) => o,
  Err(e) => return err_obj(&e),
};
let state = gs(&o, "state");
if state != "running" && state != "starting" {
  return err_obj(&format!("job {} is not running ({})", job, state));
}
// The runner was started as its own process group (pgid = the pid recorded
// at start), so one signal reaches bash and whatever step it is waiting on.
let pgid = match job_dir(&job).and_then(|d| read_json(&d.join("job.json"))) {
  Ok(j) => gi(&j, "pid"),
  Err(e) => return err_obj(&e),
};
if pgid <= 1 { return err_obj("the job has no recorded process group"); }
let sent = Command::new("kill").arg("-TERM").arg("--").arg(format!("-{}", pgid))
  .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
  .status().map(|s| s.success()).unwrap_or(false);
if !sent { return err_obj(&format!("could not signal process group {}", pgid)); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("job", &job);
out.put_int("signalled", pgid);
out
}
