use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use crate::security::security::init::get_user;
use crate::security::security::init::set_user;
use crate::security::security::init::secure_id;
use crate::security::security::init::valid_user_id;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["id", "displayname", "password", "groups", "keepalive", "address", "port"], || {
        let arg_0: String = o.get_string("id");
        let arg_1: String = o.get_string("displayname");
        let arg_2: String = o.get_string("password");
        let arg_3: DataArray = o.get_array("groups");
        let arg_4: Data = o.get_property("keepalive");
        let arg_5: Data = o.get_property("address");
        let arg_6: Data = o.get_property("port");
        setuser(arg_0, arg_1, arg_2, arg_3, arg_4, arg_5, arg_6)
    })
}

pub fn setuser(id: String, displayname: String, password: String, groups: DataArray, keepalive: Data, address: Data, port: Data) -> DataObject {
let x = get_user(&id);
// The id is the file name in users/ and the name is one line of that file.
// An account already on record keeps its id; a new one must be usable.
if x.is_none() && !valid_user_id(&id) {
  panic!("User id not accepted: use only letters, numbers, underscore and hyphen");
}
if displayname.chars().any(|c| c.is_control()) {
  panic!("Display name not accepted: it contains a line break or another control character");
}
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
}
