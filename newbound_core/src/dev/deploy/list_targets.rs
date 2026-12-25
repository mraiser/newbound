use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        list_targets()
    })
}

pub fn list_targets() -> DataObject {
let dir = deploy_dir().join("targets");
let mut names: Vec<String> = Vec::new();
if let Ok(rd) = fs::read_dir(&dir) {
  for e in rd.flatten() {
    let n = e.file_name().to_string_lossy().to_string();
    if let Some(stem) = n.strip_suffix(".json") {
      if safe_name(stem) { names.push(stem.to_string()); }
    }
  }
}
names.sort();
let mut arr = DataArray::new();
for n in names.iter() {
  let mut t = match load_target(n) {
    Ok(t) => t,
    Err(e) => { let mut b = DataObject::new(); b.put_string("name", n); b.put_string("error", &e); b }
  };
  // What the record resolves to today: the library closure and FFI roots.
  match build_plan(&t, "", "") {
    Ok(p) => {
      t.put_array("resolved_libs", p.get_array("libs"));
      t.put_array("pulled_in", p.get_array("pulled_in"));
      t.put_array("ffi_roots", p.get_array("ffi_roots"));
    }
    Err(e) => { t.put_string("error", &e); }
  }
  if let Ok(last) = fs::read_to_string(dir.join(format!("{}.last", n))) {
    if let Ok(js) = job_state(last.trim()) { t.put_object("last_job", js); }
  }
  arr.push_object(t);
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("targets", arr);
out
}
