let dir = match area_dir(&target, &into) {
  Ok(d) => d,
  Err(e) => return err_obj(&e),
};
let mut arr = DataArray::new();
let mut total: i64 = 0;
if dir.is_dir() {
  let mut list: Vec<(String, PathBuf)> = Vec::new();
  if let Err(e) = walk_files(&dir, "", &mut list, 0) { return err_obj(&format!("cannot list the target's {}: {}", into, e)); }
  for (rel, p) in list.iter() {
    let size = fs::metadata(p).map(|m| m.len() as i64).unwrap_or(0);
    total += size;
    let mut o = DataObject::new();
    o.put_string("path", rel);
    o.put_int("size", size);
    arr.push_object(o);
  }
}
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_string("into", &into);
out.put_int("bytes", total);
out.put_array("files", arr);
out.put_string("busy", &target_busy(&target).unwrap_or_default());
out