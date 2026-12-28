let t = match load_target(&name) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_object("target", t);
out.put_string("busy", &target_busy(&name).unwrap_or_default());
out