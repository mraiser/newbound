// Drops alerts from this device: seqs = [n, …] or "all"; app (a library name) narrows it
// to that app's alerts. The seq is kept, so numbers are never given out twice.
let which = match pick(&seqs) { Ok(w) => w, Err(e) => return reply_err(&e) };
let app = if app.is_null() { String::new() } else { text(&app).trim().to_string() };
let (cur, n) = edit_rows(|rows| {
  let before = rows.len();
  rows.retain(|r| {
    let hit = (match &which { None => true, Some(v) => v.contains(&r.try_get_int("seq").unwrap_or(0)) })
      && (app.is_empty() || r.try_get_string("app").unwrap_or_default() == app);
    !hit
  });
  (before - rows.len()) as i64
});
let mut o = DataObject::new();
o.put_int("seq", cur);
o.put_int("removed", n);
reply_obj(o)
