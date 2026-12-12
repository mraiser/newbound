use ndata::dataobject::DataObject;
use crate::dev::editcommand::lookup_cmd_id::lookup_cmd_id;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "cmd"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: String = o.get_string("cmd");
        read_command(arg_0, arg_1, arg_2)
    })
}

pub fn read_command(lib: String, ctl: String, cmd: String) -> DataObject {
let store = DataStore::new();
let real_id = lookup_cmd_id(lib.clone(), ctl.clone(), cmd.clone());
let mut o = store.get_data(&lib, &real_id).get_object("data");
o.put_string("cmd_id", &real_id);
o
}
