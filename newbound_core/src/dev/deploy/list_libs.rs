use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::gi;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        list_libs()
    })
}

pub fn list_libs() -> DataObject {
let reg = DataStore::globals().get_object("system").get_object("libraries");
let mut ids: Vec<String> = Vec::new();
for (k, _v) in reg.objects() { ids.push(k); }
ids.sort();
let mut arr = DataArray::new();
for id in ids.iter() {
  if !safe_name(id) { continue; }
  // Only a library with a meta.json can be staged into an image.
  let m = match lib_meta(id) { Some(m) => m, None => continue };
  let mut root = gs(&m, "root");
  if root.is_empty() { root = "cmd".to_string(); }
  let ffi = if m.has("cargo") && m.get_property("cargo").is_object() { gb(&m.get_object("cargo"), "ffi") } else { false };
  let mut uses = DataArray::new();
  let u = ga(&m, "uses");
  for i in 0..u.len() {
    let d = u.get_property(i);
    if d.is_string() { uses.push_string(&d.string()); }
  }
  let mut o = DataObject::new();
  o.put_string("id", id);
  o.put_string("desc", &gs(&m, "desc"));
  o.put_int("version", gi(&m, "version"));
  o.put_string("root", &root);
  o.put_boolean("ffi", ffi);
  o.put_array("uses", uses);
  arr.push_object(o);
}
let mut core = DataArray::new();
for c in CORE_LIBS.iter() { core.push_string(c); }
let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_array("libs", arr);
out.put_array("core", core);
out
}
