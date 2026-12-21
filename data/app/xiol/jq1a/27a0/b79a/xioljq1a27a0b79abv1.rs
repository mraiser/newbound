let found = declared().into_iter().find(|k| k.get_string("kind") == kind);
let mut k = match found { Some(k) => k, None => return reply_err("unknown kind") };
let on = flag(&on);
{
  let _g = files();
  let mut s = read_obj("settings.json");
  let mut sw = s.try_get_object("kinds").unwrap_or(DataObject::new());
  // Only differences from the app's default are kept, so a changed default reaches everyone else.
  if on == k.get_boolean("default") { sw.remove_property(&kind); } else { sw.put_boolean(&kind, on); }
  s.put_object("kinds", sw);
  write_obj("settings.json", &s);
}
k.put_boolean("on", on);
reply_obj(k)
