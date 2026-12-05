use ndata::dataobject::DataObject;
use crate::dev::dev::fetch_lib::fetch;
use crate::dev::dev::activate_lib::activate_lib;

pub fn execute(o: DataObject) -> DataObject {
    use std::panic;
    for p in ["uuid", "lib"] {
        if !o.has(p) {
            let mut e = DataObject::new();
            e.put_string("status", "err");
            e.put_string("msg", &format!("missing required parameter: {}", p));
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", e);
            return result_obj;
        }
    }
    let ax = panic::catch_unwind(panic::AssertUnwindSafe(|| {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("lib");
        install_lib(arg_0, arg_1)
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_boolean("a", ax);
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

pub fn install_lib(uuid: String, lib: String) -> bool {
    // Download, verify and install the package (data/<lib>, runtime/<app>, the
    // package record) - the half shared with dev.dev.fetch_lib. generate is
    // false because activate_lib generates the Rust itself and skips the
    // compile when the generated source already matches the store.
    let _f = fetch(uuid, lib.to_owned(), false);

    // Shared activation (dev.dev.activate_lib): a static library rebuilds in
    // place; an FFI library gets its crate manifest mended, its crate built
    // and hot-loaded. A 'RESTART' answer means one restart is needed - the
    // true return signals that, and the caller must surface it to the user.
    let r = activate_lib(lib.to_owned());
    if r.starts_with("ERROR") { panic!("{}", r); }
    println!("{}", r);
    r.starts_with("RESTART")
}
