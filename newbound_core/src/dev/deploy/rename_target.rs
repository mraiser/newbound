use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["name", "new_name"], || {
        let arg_0: String = o.get_string("name");
        let arg_1: String = o.get_string("new_name");
        rename_target(arg_0, arg_1)
    })
}

pub fn rename_target(name: String, new_name: String) -> DataObject {
if !safe_name(&name) || !safe_name(&new_name) { return err_obj("target names are letters, digits, - and _"); }
if name == new_name { return err_obj("that is already its name"); }
if !target_file(&name).exists() { return err_obj(&format!("no target named '{}'", name)); }
if let Some(e) = crate::dev::deploy::list_files::busy_err(&name) { return e; }
let dst = target_dir(&new_name);
if dst.exists() || legacy_target_file(&new_name).exists() { return err_obj(&format!("there is already a target named '{}'", new_name)); }
let mut t = match load_target(&name) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let custom = !gs(&t, "build_dir").is_empty();
let old_work = match work_dir_of(&t) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
let new_default = build_dir(&new_name);
if !custom && new_default.exists() { return err_obj(&format!("a build folder for '{}' already exists: {}", new_name, new_default.display())); }
let jobs = recent_jobs(&name, 1000);

if let Err(e) = fs::rename(target_dir(&name), &dst) { return err_obj(&format!("cannot rename the target's folder: {}", e)); }
t.put_string("name", &new_name);
if let Err(e) = fs::write(dst.join("target.json"), t.to_string()) {
  let _ = fs::rename(&dst, target_dir(&name));
  return err_obj(&format!("cannot write the record: {}", e));
}

// The build folder follows: a default one is moved, a custom one stays put;
// either way its marker now names the new target.
let mut note = String::new();
let mut build_moved = false;
let mut work = old_work.clone();
if !custom && old_work.exists() {
  match fs::rename(&old_work, &new_default) {
    Ok(_) => { build_moved = true; work = new_default.clone(); }
    Err(e) => { note = format!("the build folder {} could not be moved ({}); the next run starts a fresh one", old_work.display(), e); }
  }
}
if fs::read_to_string(work.join(BUILD_MARKER)).map(|m| m.trim() == name).unwrap_or(false) {
  let _ = fs::write(work.join(BUILD_MARKER), format!("{}\n", new_name));
}

// The run history follows too: job ids are <target>-<epoch>.
let last_old = fs::read_to_string(dst.join("last")).unwrap_or_default().trim().to_string();
let mut last_new = String::new();
let mut renamed: i64 = 0;
for j in jobs.iter() {
  let old_id = gs(j, "job");
  let suffix = old_id.rsplit('-').next().unwrap_or("").to_string();
  let new_id = format!("{}-{}", new_name, suffix);
  let (od, nd) = match (job_dir(&old_id), job_dir(&new_id)) {
    (Ok(a), Ok(b)) => (a, b),
    _ => continue,
  };
  if nd.exists() || fs::rename(&od, &nd).is_err() { continue; }
  if let Ok(mut rec) = read_json(&nd.join("job.json")) {
    rec.put_string("job", &new_id);
    rec.put_string("target", &new_name);
    let _ = fs::write(nd.join("job.json"), rec.to_string());
  }
  if old_id == last_old { last_new = new_id.clone(); }
  // Artifacts recorded inside the build folder moved with it.
  if build_moved {
    if let Ok(tsv) = fs::read_to_string(nd.join("artifacts.tsv")) {
      let op = format!("{}/", old_work.display());
      let np = format!("{}/", new_default.display());
      let mut fixed = String::new();
      for l in tsv.lines() {
        let mut f: Vec<String> = l.split('\t').map(|x| x.to_string()).collect();
        if f.len() >= 2 && f[1].starts_with(&op) { f[1] = format!("{}{}", np, &f[1][op.len()..]); }
        fixed.push_str(&f.join("\t"));
        fixed.push('\n');
      }
      let _ = fs::write(nd.join("artifacts.tsv"), fixed);
    }
  }
  renamed += 1;
}
if !last_new.is_empty() { let _ = fs::write(dst.join("last"), &last_new); }
else if !last_old.is_empty() { let _ = fs::remove_file(dst.join("last")); }

let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &new_name);
out.put_string("from", &name);
out.put_int("jobs_renamed", renamed);
out.put_int("jobs_left", jobs.len() as i64 - renamed);
out.put_boolean("build_moved", build_moved);
if !note.is_empty() { out.put_string("note", &note); }
out
}
