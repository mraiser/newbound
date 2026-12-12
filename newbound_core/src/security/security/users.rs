use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;

// The live user records (system.users), passwords included. For Rust callers
// inside the process that need the real handles; never return it from a
// command. The users command itself answers password-free copies.
pub fn live_users() -> DataObject {
  DataStore::globals().get_object("system").get_object("users")
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        users()
    })
}

pub fn users() -> DataObject {
let mut out = DataObject::new();
for (id, user) in live_users().objects() {
  if !user.is_object() { continue; }
  let mut u = user.object().shallow_copy();
  u.remove_property("password");
  out.put_object(&id, u);
}
out
}
