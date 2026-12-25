use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::dev::search::index::search;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "query"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: String = o.get_string("query");
        search_commands(arg_0, arg_1, arg_2)
    })
}

pub fn search_commands(lib: String, ctl: String, query: String) -> DataArray {
// A filter over the global store search (dev.search), restricted to
// commands: the index rules records out by trigram mask and every hit is
// verified against the live command, so the haystack is unchanged (name,
// parameter names, desc, imports, source). An empty query matches nothing.
let mut results = DataArray::new();
let r = search(&lib, &ctl, "command", &query, 1_000_000, None);
if r.has("matches") {
    let ms = r.get_array("matches");
    for i in 0..ms.len() {
        let m = ms.get_object(i);
        let mut o = DataObject::new();
        o.put_string("lib", &m.get_string("lib"));
        o.put_string("ctl", &m.get_string("ctl"));
        o.put_string("cmd", &m.get_string("name"));
        results.push_object(o);
    }
}
results
}
