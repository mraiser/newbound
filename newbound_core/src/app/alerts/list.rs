use ndata::dataobject::DataObject;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        list()
    })
}

pub fn list() -> DataObject {
// The bell's list: every kept alert, newest first, record-only ones too, each with
// `read` (false until read on this device), and the current seq.
let (cur, rows) = recent();
let mut a = DataArray::new();
for mut r in rows.into_iter().rev() {
  let read = r.try_get_boolean("read").unwrap_or(false);
  r.put_boolean("read", read);
  a.push_object(r);
}
let mut o = DataObject::new();
o.put_int("seq", cur);
o.put_array("rows", a);
reply_obj(o)

}
