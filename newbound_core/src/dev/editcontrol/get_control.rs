use ndata::dataobject::DataObject;
use crate::dev::editcontrol::lookup_id::lookup_id;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "id"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("id");
        get_control(arg_0, arg_1)
    })
}

pub fn get_control(lib: String, id: String) -> DataObject {
let real_id = lookup_id(lib.clone(), id);
DataStore::new().get_data(&lib, &real_id).get_object("data")
}
