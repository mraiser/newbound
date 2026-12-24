let t = match load_target(&target) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let to = if to.is_empty() { crate::dev::deploy::preflight::default_to(&t, &from) } else { to };
match build_plan(&t, &from, &to) {
  Ok(mut o) => { o.put_string("status", "ok"); o }
  Err(e) => err_obj(&e),
}