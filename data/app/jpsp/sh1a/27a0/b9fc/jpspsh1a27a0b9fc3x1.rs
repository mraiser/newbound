// The app NOTIFY event: fire_event("app", "NOTIFY", {"alert": {kind, title, body, url, tag, level, record_only}}).
match raise(&alert) {
  Ok(row) => reply_obj(row),
  Err(e) => { warn_once(&e); reply_err(&e) }
}
