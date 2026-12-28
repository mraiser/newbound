if let Some(e) = busy_err(&target) { return e; }
let p = match target_path(&target, &into, &path) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
if p.is_dir() { return err_obj(&format!("{} is a folder in the target's {}", path, into)); }
let created = !p.exists();
// Keep the version this write replaces, when it differs.
if !created && fs::read_to_string(&p).map(|old| old != content).unwrap_or(true) {
  let _ = backup_path(&target, &into, &path, "edit");
}
if let Some(parent) = p.parent() {
  if let Err(e) = fs::create_dir_all(parent) { return err_obj(&format!("cannot create {}: {}", parent.display(), e)); }
}
if let Err(e) = fs::write(&p, &content) { return err_obj(&format!("cannot write {}: {}", p.display(), e)); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("path", &path);
out.put_int("bytes", content.len() as i64);
out.put_boolean("created", created);
out