use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;

// The live user records (system.users), passwords included. For Rust callers
// inside the process that need the real handles; never return it from a
// command. The users command itself answers password-free copies.
pub fn live_users() -> DataObject {
  DataStore::globals().get_object("system").get_object("users")
}

pub fn execute(_: DataObject) -> DataObject {
    use std::panic;
    let ax = panic::catch_unwind(panic::AssertUnwindSafe(|| {
        users()
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_object("a", ax);
            result_obj
        }
        Err(err) => {
            let mut err_obj = DataObject::new();
            err_obj.put_string("status", "err");

            let msg = if let Some(s) = err.downcast_ref::<&str>() {
                s.to_string()
            } else if let Some(s) = err.downcast_ref::<String>() {
                s.clone()
            } else {
                "Unknown panic occurred".to_string()
            };

            err_obj.put_string("msg", &msg);
            // Wrapped in the same `a` envelope a successful return uses.
            // Unwrapped, callers that unpack the envelope (newbound's
            // format_result, for one) report an opaque 500 — "Not an object:
            // DString(\"err\")" — instead of this message.
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", err_obj);
            result_obj
        }
    }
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
