let x = get_user(&id);
let mut user;
if x.is_none() { user = DataObject::new(); }
else { user = x.unwrap(); }
user.put_string("displayname", &displayname);
// An empty password keeps the one on record (callers no longer receive it, so
// they cannot send it back); an account with none yet gets a random one.
if password != "" { user.put_string("password", &password); }
else if !user.has("password") { user.put_string("password", &secure_id()); }
user.put_array("groups", groups);
user.put_string("id", &id);
if Data::as_string(keepalive.clone()) != "null".to_string() { user.set_property("keepalive", keepalive); }
if Data::as_string(address.clone()) != "null".to_string() { user.set_property("address", address); }
if Data::as_string(port.clone()) != "null".to_string() { user.set_property("port", port.clone()); }
if Data::as_string(port.clone()) != "null".to_string() { user.set_property("p2pport", port); }
if !user.has("connections") { user.put_array("connections", DataArray::new()); }
set_user(&id, user.clone());

// The reply is a copy without the password: with empty-keeps-existing, the
// live record would otherwise hand the stored password to the caller.
let mut out = user.shallow_copy();
out.remove_property("password");
out