use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        list_libraries()
    })
}

pub fn list_libraries() -> DataArray {
crate::api::app::app::libs()
}
