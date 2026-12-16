let mut o = DataObject::new();
#[cfg(feature = "https")]
{
  match obtain() {
    Ok(m) => { o.put_string("status", "ok"); o.put_string("msg", &m); }
    Err(e) => {
      let kind = if e.starts_with("limit") { "limit" } else if e.starts_with("nbdns") { "nbdns" } else if e.contains("failed to lookup") || e.contains("onnection refused") || e.contains("timed out") || e.contains("Network is unreachable") || e.contains("no address") { "net" } else { "other" };
      set_state(|s| {
        s.put_string("status", "failed"); s.put_string("error", &e); s.put_string("error_kind", kind);
        let fails = if s.has("fails") { s.get_int("fails") } else { 0 } + 1;
        s.put_int("fails", fails);
        // next try: in an hour, a day after a rate limit, backing off to a day
        let wait = if kind == "limit" { 86400 } else { (3600 * fails).min(86400) };
        s.put_int("next_try", now() + wait);
      });
      o.put_string("status", "err"); o.put_string("msg", &e); o.put_string("kind", kind);
    }
  }
}
#[cfg(not(feature = "https"))]
{ o.put_string("status", "err"); o.put_string("msg", "This Newbound was built without HTTPS (the https feature)."); }
o
