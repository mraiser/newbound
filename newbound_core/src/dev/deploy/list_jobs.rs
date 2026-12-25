use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: String = o.get_string("target");
        list_jobs(arg_0)
    })
}

pub fn list_jobs(target: String) -> DataObject {
let dir = deploy_dir().join("jobs");
// Job ids end in their start time (<target>-<epoch>): newest first.
let mut ids: Vec<(i64, String)> = Vec::new();
if let Ok(rd) = fs::read_dir(&dir) {
  for e in rd.flatten() {
    let n = e.file_name().to_string_lossy().to_string();
    if !safe_name(&n) { continue; }
    if !target.is_empty() && !n.starts_with(&format!("{}-", target)) { continue; }
    let t = n.rsplit('-').next().and_then(|x| x.parse::<i64>().ok()).unwrap_or(0);
    ids.push((t, n));
  }
}
ids.sort();
ids.reverse();
let mut arr = DataArray::new();
for (_t, id) in ids.iter() {
  if arr.len() >= 30 { break; }
  if let Ok(js) = job_state(id) {
    if target.is_empty() || gs(&js, "target") == target { arr.push_object(js); }
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("jobs", arr);
out
}
