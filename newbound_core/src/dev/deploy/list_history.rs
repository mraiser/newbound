use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::*;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target"], || {
        let arg_0: String = o.get_string("target");
        list_history(arg_0)
    })
}

pub fn list_history(target: String) -> DataObject {
if !safe_name(&target) || !target_file(&target).exists() { return err_obj(&format!("no target named '{}'", target)); }
let mut arr = DataArray::new();
for e in history_entries(&target) { arr.push_object(e); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_int("keep", HISTORY_KEEP as i64);
out.put_array("entries", arr);
out
}
