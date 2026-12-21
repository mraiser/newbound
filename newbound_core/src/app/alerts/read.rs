use ndata::dataobject::DataObject;
use ndata::data::Data;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["seqs"], || {
        let arg_0: Data = o.get_property("seqs");
        read(arg_0)
    })
}

pub fn read(seqs: Data) -> DataObject {
// Marks alerts read for this device (the dot in the bell's list): seqs = [n, …] or "all".
let which = match pick(&seqs) { Ok(w) => w, Err(e) => return reply_err(&e) };
let (cur, n) = edit_rows(|rows| {
  let mut n = 0;
  for r in rows.iter_mut() {
    let hit = match &which { None => true, Some(v) => v.contains(&r.try_get_int("seq").unwrap_or(0)) };
    if hit && !r.try_get_boolean("read").unwrap_or(false) { r.put_boolean("read", true); n += 1; }
  }
  n
});
let mut o = DataObject::new();
o.put_int("seq", cur);
o.put_int("changed", n);
reply_obj(o)

}
