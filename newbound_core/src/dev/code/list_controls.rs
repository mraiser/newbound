use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib"], || {
        let arg_0: String = o.get_string("lib");
        list_controls(arg_0)
    })
}

pub fn list_controls(lib: String) -> DataArray {
let store = DataStore::new();
let id = "controls";
if store.exists(&lib, id) { 
  let o = store.get_data(&lib, &id);
  return o.get_object("data").get_array("list");
}
DataArray::new()
}
