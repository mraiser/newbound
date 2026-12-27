let mut arr = DataArray::new();
for j in recent_jobs(&target, 30) { arr.push_object(j); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("jobs", arr);
out