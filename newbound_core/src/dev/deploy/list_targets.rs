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

// One scan of the newest jobs serves every target.
let jobs = recent_jobs("", 80);
let mut active: Option<DataObject> = None;
let mut queued: i64 = 0;
for j in jobs.iter() {
  let s = gs(j, "state");
  if !is_active(&s) { continue; }
  if s == "queued" { queued += 1; }
  // The running job is the one that holds the lock; queued ones are newer.
  if active.is_none() || s != "queued" { active = Some(j.clone()); }
}

let mut arr = DataArray::new();
for n in names.iter() {
  let mut t = match load_target(n) {
    Ok(t) => t,
    Err(e) => { let mut b = DataObject::new(); b.put_string("name", n); b.put_string("error", &e); b }
  };
  // What the record resolves to today: the library closure and FFI roots.
  let mut libs_now = DataArray::new();
  match build_plan(&t, "", "") {
    Ok(p) => {
      libs_now = p.get_array("libs");
      t.put_array("resolved_libs", p.get_array("libs"));
      t.put_array("pulled_in", p.get_array("pulled_in"));
      t.put_array("ffi_roots", p.get_array("ffi_roots"));
    }
    Err(e) => { t.put_string("error", &e); }
  }

  let mut last_build: Option<DataObject> = None;
  let mut typical = DataObject::new();
  let mut first = true;
  for j in jobs.iter() {
    if gs(j, "target") != *n { continue; }
    if first { t.put_object("last_job", j.clone()); first = false; }
    let steps = ga(j, "steps");
    let mut from_start = false;
    for i in 0..steps.len() {
      let d = steps.get_property(i);
      if !d.is_object() { continue; }
      let s = d.object();
      if gi(&s, "n") == 1 && gb(&s, "selected") { from_start = true; }
      let id = gs(&s, "id");
      // How long each step took the last time it succeeded.
      if gs(&s, "state") == "done" && s.has("ended") && !typical.has(&id) {
        typical.put_int(&id, gi(&s, "ended") - gi(&s, "started"));
      }
    }
    // The last build = the newest run from the first step that finished.
    if last_build.is_none() && from_start && gs(j, "state") == "done" { last_build = Some(j.clone()); }
  }
  t.put_object("typical", typical);

  let mut changed = DataArray::new();
  if let Some(lb) = last_build {
    if lb.has("versions") && lb.get_property("versions").is_object() {
      let old = lb.get_object("versions");
      let now = lib_versions(&libs_now);
      for i in 0..libs_now.len() {
        let l = libs_now.get_string(i);
        let cur = gi(&now, &l);
        if !old.has(&l) {
          let mut c = DataObject::new();
          c.put_string("lib", &l);
          c.put_int("to", cur);
          c.put_boolean("added", true);
          changed.push_object(c);
        } else if gi(&old, &l) != cur {
          let mut c = DataObject::new();
          c.put_string("lib", &l);
          c.put_int("from", gi(&old, &l));
          c.put_int("to", cur);
          changed.push_object(c);
        }
      }
    }
    t.put_object("last_build", lb);
  }
  t.put_array("changed", changed);
  arr.push_object(t);
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("targets", arr);
if let Some(a) = active { out.put_object("active", a); }
out.put_int("queued", queued);
out
}
