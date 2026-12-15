use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        discovery()
    })
}

pub fn discovery() -> DataObject {
let system = DataStore::globals().get_object("system");
system.get_object("discovery")
}
