use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "version"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: i64 = o.get_int("version");
        lib_archive(arg_0, arg_1)
    })
}

pub fn lib_archive(lib: String, version: i64) -> String {
let filename = lib + "_" + &version.to_string() + ".zip";
let file_path = DataStore::new().root.parent().unwrap().join("runtime").join("dev").join("libraries").join(&filename);

file_path.into_os_string().into_string().unwrap()
}
