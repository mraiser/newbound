use flowlang::datastore::DataStore;
use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "limit"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: i64 = o.get_int("limit");
        list_control_patches(arg_0, arg_1, arg_2)
    })
}

pub fn list_control_patches(lib: String, ctl: String, limit: i64) -> DataObject {
let ctlid = crate::api::dev::editcontrol::lookup_id(lib.clone(), ctl.clone());

let store = DataStore::new();
if !store.exists(&lib, &ctlid) {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", &format!("Control '{}' not found in library '{}'", ctl, lib));
    return o;
}

// Runtime-backed journals are instance-local; an unconverted source
// journal remains readable. Reads do not migrate or modify either copy.
// The public response deliberately retains its historical FLAT shape.
// Runtime journals live in data/runtime; legacy source journals are only
// a fallback until the first write or an explicit conversion.
let r = crate::dev::code::patch_journal::patch_journal(
    "read".to_string(), lib, ctl, String::new(), DataObject::new(), limit, false, String::new());
if r.get_string("status") != "ok" { return r; }
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_array("patches", r.get_array("patches"));
o
}
