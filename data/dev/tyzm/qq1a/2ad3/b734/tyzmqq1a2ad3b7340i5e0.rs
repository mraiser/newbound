if let Some(e) = crate::dev::deploy::list_files::busy_err(&target) { return e; }
let dir = match area_dir(&target, &into) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
if !abs_ok(&from) { return err_obj("from must be an absolute path without '..'"); }
let src = Path::new(&from);
if !src.exists() { return err_obj(&format!("{} does not exist", from)); }
// Never copy a tree that contains the deploy folder into itself.
if let Ok(c) = src.canonicalize() {
  if deploy_dir().starts_with(&c) { return err_obj(&format!("{} contains this instance's deploy folder", from)); }
}
let dst = if to.is_empty() {
  if !src.is_dir() { return err_obj("to is required when from is a file"); }
  dir.clone()
} else {
  if !rel_ok(&to) { return err_obj("to must be a relative path without '..' (or empty to copy a folder's contents into the root)"); }
  dir.join(&to)
};
// Keep what this import replaces or merges into (a re-import can overwrite edits).
if dst.exists() { let _ = crate::dev::deploy::list_files::backup_path(&target, &into, &to, "import"); }
if let Some(parent) = dst.parent() {
  if let Err(e) = fs::create_dir_all(parent) { return err_obj(&format!("cannot create {}: {}", parent.display(), e)); }
}
// cp -RLT: follow symlinks (as the staging scripts always did) and treat the
// destination as the thing itself. The source is only read.
let res = Command::new("cp").arg("-RLT").arg("--").arg(&from).arg(&dst)
  .stdin(Stdio::null()).output();
match res {
  Ok(o) => {
    if !o.status.success() {
      return err_obj(&format!("copy failed: {}", String::from_utf8_lossy(&o.stderr).trim()));
    }
  }
  Err(e) => return err_obj(&format!("cannot run cp: {}", e)),
}
let mut n: i64 = 0;
let mut bytes: i64 = 0;
tree_size(&dst, &mut n, &mut bytes, 0);
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("into", &into);
out.put_string("path", &dst.display().to_string());
out.put_int("files", n);
out.put_int("bytes", bytes);
// Where it came from, and what every file looked like then (for dev.deploy.drift).
match record_source(&target, &into, &to, &from) {
  Ok(k) => { out.put_int("tracked", k); }
  Err(e) => { out.put_int("tracked", 0); out.put_string("untracked", &format!("imported, but drift is not tracked for it: {}", e)); }
}
out