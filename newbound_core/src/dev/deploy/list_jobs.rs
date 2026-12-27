use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: String = o.get_string("target");
        list_jobs(arg_0)
    })
}

pub fn list_jobs(target: String) -> DataObject {
let mut arr = DataArray::new();
for j in recent_jobs(&target, 30) { arr.push_object(j); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("jobs", arr);
out
}
