let mut o = match job_state(&job) {
  Ok(o) => o,
  Err(e) => return err_obj(&e),
};
let (text, next, size) = read_log_range(&job, offset, limit);
o.put_string("log", &text);
o.put_int("log_next", next);
o.put_int("log_size", size);
o.put_string("status", "ok");
o