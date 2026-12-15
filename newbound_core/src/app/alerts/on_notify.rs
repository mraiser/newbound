use ndata::dataobject::DataObject;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["alert"], || {
        let arg_0: DataObject = o.get_object("alert");
        on_notify(arg_0)
    })
}

pub fn on_notify(alert: DataObject) -> DataObject {
// The app NOTIFY event: fire_event("app", "NOTIFY", {"alert": {kind, title, body, url, tag, level, record_only}}).
match raise(&alert) {
  Ok(row) => reply_obj(row),
  Err(e) => { warn_once(&e); reply_err(&e) }
}

}
