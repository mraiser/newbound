if let Some(e) = busy_err(&target) { return e; }
let p = match target_path(&target, &into, &path) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
let md = match fs::symlink_metadata(&p) {
  Ok(m) => m,
  Err(_) => return err_obj(&format!("no {} in the target's {}", path, into)),
};
let what = if md.is_dir() { "folder" } else { "file" };
let res = if md.is_dir() { fs::remove_dir_all(&p) } else { fs::remove_file(&p) };
if let Err(e) = res { return err_obj(&format!("cannot remove {}: {}", p.display(), e)); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("path", &path);
out.put_string("removed", what);
out