use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::list_files::*;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["name"], || {
        let arg_0: String = o.get_string("name");
        get_target(arg_0)
    })
}

pub fn get_target(name: String) -> DataObject {
let t = match load_target(&name) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_object("target", t);
out.put_string("busy", &target_busy(&name).unwrap_or_default());
out
}
