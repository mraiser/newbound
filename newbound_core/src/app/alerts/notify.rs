use ndata::dataobject::DataObject;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["alert"], || {
        let arg_0: DataObject = o.get_object("alert");
        notify(arg_0)
    })
}

pub fn notify(alert: DataObject) -> DataObject {
match raise(&alert) {
  Ok(row) => reply_obj(row),
  Err(e) => reply_err(&e),
}

}
