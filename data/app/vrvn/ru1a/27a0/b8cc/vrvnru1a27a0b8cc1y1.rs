match raise(&alert) {
  Ok(row) => reply_obj(row),
  Err(e) => reply_err(&e),
}
