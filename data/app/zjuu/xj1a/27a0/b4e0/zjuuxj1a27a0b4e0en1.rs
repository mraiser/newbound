let mut a = DataArray::new();
for k in declared() { a.push_object(k); }
reply_list(a)
