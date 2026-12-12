use ndata::dataobject::DataObject;
use flowlang::appserver::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["id"], || {
        let arg_0: String = o.get_string("id");
        timeroff(arg_0)
    })
}

pub fn timeroff(id: String) -> String {
let b = remove_timer(&id);
if b { return "OK".to_string(); }
format!("Not found: {}", id)
}
