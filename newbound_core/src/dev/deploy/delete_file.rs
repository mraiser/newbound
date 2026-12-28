use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into", "path"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        let arg_2: String = o.get_string("path");
        delete_file(arg_0, arg_1, arg_2)
    })
}

pub fn delete_file(target: String, into: String, path: String) -> DataObject {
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
// Keep what is about to go, so the delete can be undone.
let _ = backup_path(&target, &into, &path, "delete");
let res = if md.is_dir() { fs::remove_dir_all(&p) } else { fs::remove_file(&p) };
if let Err(e) = res { return err_obj(&format!("cannot remove {}: {}", p.display(), e)); }
// Folders this emptied go too (the file list shows files only), up to but
// never including the area's own root. remove_dir refuses a non-empty folder.
if let Ok(root) = area_dir(&target, &into) {
  let mut cur = p.parent().map(|x| x.to_path_buf());
  while let Some(d) = cur {
    if d == root || !d.starts_with(&root) { break; }
    if fs::remove_dir(&d).is_err() { break; }
    cur = d.parent().map(|x| x.to_path_buf());
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("path", &path);
out.put_string("removed", what);
out
}
