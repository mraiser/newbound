use ndata::dataobject::DataObject;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["seq"], || {
        let arg_0: i64 = o.get_int("seq");
        away(arg_0)
    })
}

pub fn away(seq: i64) -> DataObject {
// "While you were away": what came after `seq`, one group per kind, newest first.
// seq 0 (a browser that has never been here) gets no groups, only the current seq.
let (cur, rows) = recent();
let mut groups: Vec<DataObject> = Vec::new();
if seq > 0 && seq < cur {
  for r in rows.into_iter().rev().filter(|r| r.try_get_int("seq").unwrap_or(0) > seq) {
    let kind = r.get_string("kind");
    if let Some(g) = groups.iter_mut().find(|g| g.get_string("kind") == kind) {
      let n = g.get_int("count");
      g.put_int("count", n + 1);
      continue;
    }
    let mut g = DataObject::new();
    g.put_string("kind", &kind);
    for k in ["app", "app_name", "img", "what", "title", "url", "level"] { g.put_string(k, &r.try_get_string(k).unwrap_or_default()); }
    g.put_int("count", 1);
    g.put_int("at", r.try_get_int("at").unwrap_or(0));
    groups.push(g);
  }
}
let mut a = DataArray::new();
for g in groups { a.push_object(g); }
let mut o = DataObject::new();
o.put_int("seq", cur);
o.put_array("groups", a);
reply_obj(o)

}
