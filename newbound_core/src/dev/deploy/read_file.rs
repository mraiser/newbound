use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::*;
use std::fs;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into", "path"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        let arg_2: String = o.get_string("path");
        read_file(arg_0, arg_1, arg_2)
    })
}

pub fn read_file(target: String, into: String, path: String) -> DataObject {
let p = match target_path(&target, &into, &path) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
if !p.is_file() { return err_obj(&format!("no file {} in the target's {}", path, into)); }
let size = fs::metadata(&p).map(|m| m.len() as i64).unwrap_or(0);
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("path", &path);
out.put_int("size", size);
let mut text = String::new();
let mut binary = false;
let too_large = size > 1024 * 1024;
if !too_large {
  match fs::read(&p) {
    Ok(bytes) => match String::from_utf8(bytes) {
      Ok(s) => { text = s; }
      Err(_) => { binary = true; }
    },
    Err(e) => return err_obj(&format!("cannot read {}: {}", path, e)),
  }
}
out.put_boolean("binary", binary);
out.put_boolean("too_large", too_large);
out.put_string("text", &text);
out
}
