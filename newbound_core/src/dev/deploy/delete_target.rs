use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["name", "jobs"], || {
        let arg_0: String = o.get_string("name");
        let arg_1: bool = o.get_boolean("jobs");
        delete_target(arg_0, arg_1)
    })
}

pub fn delete_target(name: String, jobs: bool) -> DataObject {
if !safe_name(&name) { return err_obj("name must be letters, digits, - and _"); }
let dir = deploy_dir().join("targets");
let p = dir.join(format!("{}.json", name));
if !p.exists() { return err_obj(&format!("no target named '{}'", name)); }
let mine = recent_jobs(&name, 1000);
for j in mine.iter() {
  if is_active(&gs(j, "state")) {
    return err_obj(&format!("target '{}' has a run in progress: {}", name, gs(j, "job")));
  }
}
if let Err(e) = fs::remove_file(&p) { return err_obj(&format!("cannot remove {}: {}", p.display(), e)); }
let _ = fs::remove_file(dir.join(format!("{}.last", name)));
let mut removed: i64 = 0;
if jobs {
  for j in mine.iter() {
    if let Ok(d) = job_dir(&gs(j, "job")) {
      if fs::remove_dir_all(&d).is_ok() { removed += 1; }
    }
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &name);
out.put_int("jobs_removed", removed);
out.put_int("jobs_kept", if jobs { mine.len() as i64 - removed } else { mine.len() as i64 });
out
}
