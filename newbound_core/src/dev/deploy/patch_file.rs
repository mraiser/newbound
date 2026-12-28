use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into", "path", "old_snippet", "new_snippet"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        let arg_2: String = o.get_string("path");
        let arg_3: String = o.get_string("old_snippet");
        let arg_4: String = o.get_string("new_snippet");
        patch_file(arg_0, arg_1, arg_2, arg_3, arg_4)
    })
}

pub fn patch_file(target: String, into: String, path: String, old_snippet: String, new_snippet: String) -> DataObject {
if let Some(e) = crate::dev::deploy::list_files::busy_err(&target) { return e; }
let dir = match area_dir(&target, &into) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
if !rel_ok(&path) { return err_obj("path must be a relative path without '..'"); }
let p = dir.join(&path);
if !p.is_file() { return err_obj(&format!("no file {} in the target's {}", path, into)); }
let s = match fs::read_to_string(&p) {
  Ok(s) => s,
  Err(e) => return err_obj(&format!("{}: {} (only text files can be patched)", path, e)),
};
if old_snippet.is_empty() { return err_obj("old_snippet is empty"); }
let n = s.matches(old_snippet.as_str()).count();
if n != 1 { return err_obj(&format!("old_snippet matches {} times in {}; it must match exactly once", n, path)); }
let new = s.replacen(old_snippet.as_str(), &new_snippet, 1);
let _ = crate::dev::deploy::list_files::backup_path(&target, &into, &path, "edit");
if let Err(e) = fs::write(&p, &new) { return err_obj(&format!("cannot write {}: {}", p.display(), e)); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("path", &p.display().to_string());
out.put_int("bytes", new.len() as i64);
out
}
