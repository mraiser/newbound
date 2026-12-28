use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::target_path;
use crate::dev::deploy::import_path::load_sources;
use std::path::Path;
use std::process::Command;
use std::process::Stdio;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "into", "path"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("into");
        let arg_2: String = o.get_string("path");
        diff_file(arg_0, arg_1, arg_2)
    })
}

pub fn diff_file(target: String, into: String, path: String) -> DataObject {
let p = match target_path(&target, &into, &path) {
  Ok(p) => p,
  Err(e) => return err_obj(&e),
};
if !p.is_file() { return err_obj(&format!("no file {} in the target's {}", path, into)); }
// The import this file came in with: the most specific one, the newest on a tie.
let entries = load_sources(&target);
let mut best: Option<(usize, String)> = None;
for i in 0..entries.len() {
  let d = entries.get_property(i);
  if !d.is_object() { continue; }
  let e = d.object();
  if gs(&e, "into") != into { continue; }
  let to = gs(&e, "to");
  let from = gs(&e, "from");
  let src = if gs(&e, "kind") == "file" {
    if to != path { continue; }
    from
  } else if to.is_empty() {
    format!("{}/{}", from, path)
  } else {
    let prefix = format!("{}/", to);
    if !path.starts_with(&prefix) { continue; }
    format!("{}/{}", from, &path[prefix.len()..])
  };
  let rank = to.len() + 1;
  if best.as_ref().map(|b| rank >= b.0).unwrap_or(true) { best = Some((rank, src)); }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("path", &path);
let src = match best {
  Some((_, s)) => s,
  None => { out.put_boolean("tracked", false); return out; }
};
out.put_boolean("tracked", true);
out.put_string("from", &src);
if !Path::new(&src).is_file() { out.put_boolean("source_missing", true); return out; }
out.put_boolean("source_missing", false);
// Old side = the target's copy, new side = the source: what a re-import would change.
let res = Command::new("diff").arg("-u")
  .arg("--label").arg(format!("this target: {}/{}", into, path))
  .arg("--label").arg(format!("source: {}", src))
  .arg("--").arg(&p).arg(&src).stdin(Stdio::null()).output();
let o = match res {
  Ok(o) => o,
  Err(e) => return err_obj(&format!("cannot run diff: {}", e)),
};
let code = o.status.code().unwrap_or(2);
if code > 1 { return err_obj(&format!("diff failed: {}", String::from_utf8_lossy(&o.stderr).trim())); }
let mut text = String::from_utf8_lossy(&o.stdout).to_string();
let cap = 256 * 1024;
let mut truncated = false;
if text.len() > cap {
  let mut c = cap;
  while !text.is_char_boundary(c) { c -= 1; }
  text.truncate(c);
  truncated = true;
}
out.put_boolean("same", code == 0);
out.put_string("diff", &text);
out.put_boolean("truncated", truncated);
out
}
