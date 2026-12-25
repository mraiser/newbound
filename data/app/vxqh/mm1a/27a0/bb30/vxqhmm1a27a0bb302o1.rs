// The open pages' poll: alerts after `seq` (pop-up ones only), at most MAX_SINCE, oldest first.
let (cur, rows) = recent();
let mut list: Vec<DataObject> = rows.into_iter()
  .filter(|r| r.try_get_int("seq").unwrap_or(0) > seq && !r.try_get_boolean("record_only").unwrap_or(false))
  .collect();
if list.len() > MAX_SINCE { list = list.split_off(list.len() - MAX_SINCE); }
let mut a = DataArray::new();
for r in list { a.push_object(r); }
let mut o = DataObject::new();
o.put_int("seq", cur);
o.put_array("rows", a);
reply_obj(o)
