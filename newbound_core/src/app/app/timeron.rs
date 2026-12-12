use ndata::dataobject::DataObject;
use flowlang::appserver::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["id", "data"], || {
        let arg_0: String = o.get_string("id");
        let arg_1: DataObject = o.get_object("data");
        timeron(arg_0, arg_1)
    })
}

pub fn timeron(id: String, data: DataObject) -> String {
add_timer(&id, data);
"OK".to_string()
}
