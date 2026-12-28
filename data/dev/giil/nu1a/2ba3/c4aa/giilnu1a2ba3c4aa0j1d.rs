if !safe_name(&target) || !target_file(&target).exists() { return err_obj(&format!("no target named '{}'", target)); }
let mut arr = DataArray::new();
for e in history_entries(&target) { arr.push_object(e); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_string("target", &target);
out.put_int("keep", HISTORY_KEEP as i64);
out.put_array("entries", arr);
out