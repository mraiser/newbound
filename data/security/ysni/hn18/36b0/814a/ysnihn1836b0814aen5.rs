let mut out = DataObject::new();
for (id, user) in live_users().objects() {
  if !user.is_object() { continue; }
  let mut u = user.object().shallow_copy();
  u.remove_property("password");
  out.put_object(&id, u);
}
out