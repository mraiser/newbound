use ndata::dataobject::DataObject;
use flowlang::datastore::*;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        libs()
    })
}

pub fn libs() -> DataArray {
let o = DataStore::globals().get_object("system").get_object("libraries");
let mut a = DataArray::new();
for (_k,v) in o.objects(){ a.push_property(v); }
a
}
