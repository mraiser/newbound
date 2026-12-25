if !safe_name(&name) { return err_obj("name must be letters, digits, - and _"); }
let dir = target_dir(&name);
let legacy = legacy_target_file(&name);
if !target_file(&name).exists() && !legacy.exists() { return err_obj(&format!("no target named '{}'", name)); }
let mine = recent_jobs(&name, 1000);
for j in mine.iter() {
  if is_active(&gs(j, "state")) {
    return err_obj(&format!("target '{}' has a run in progress: {}", name, gs(j, "job")));
  }
}
// The definition: the record, its files and its overlay.
if dir.exists() {
  if let Err(e) = fs::remove_dir_all(&dir) { return err_obj(&format!("cannot remove {}: {}", dir.display(), e)); }
}
let _ = fs::remove_file(&legacy);
let _ = fs::remove_file(targets_dir().join(format!("{}.last", name)));
let mut removed: i64 = 0;
if jobs {
  for j in mine.iter() {
    if let Ok(d) = job_dir(&gs(j, "job")) {
      if fs::remove_dir_all(&d).is_ok() { removed += 1; }
    }
  }
}
let mut build_removed = false;
let mut build_note = String::new();
let b = build_dir(&name);
if build && b.exists() {
  match fs::remove_dir_all(&b) {
    Ok(_) => { build_removed = true; }
    Err(e) => { build_note = format!("could not remove {}: {}", b.display(), e); }
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("name", &name);
out.put_int("jobs_removed", removed);
out.put_int("jobs_kept", if jobs { mine.len() as i64 - removed } else { mine.len() as i64 });
out.put_boolean("build_removed", build_removed);
if !build_note.is_empty() { out.put_string("build_note", &build_note); }
out