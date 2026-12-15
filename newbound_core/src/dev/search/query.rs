use ndata::dataobject::DataObject;
use crate::dev::search::index::search;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "kinds", "query", "limit", "nn_sessionid"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: String = o.get_string("kinds");
        let arg_3: String = o.get_string("query");
        let arg_4: i64 = o.get_int("limit");
        let arg_5: String = o.get_string("nn_sessionid");
        query(arg_0, arg_1, arg_2, arg_3, arg_4, arg_5)
    })
}

pub fn query(lib: String, ctl: String, kinds: String, query: String, limit: i64, nn_sessionid: String) -> DataObject {
search(&lib, &ctl, &kinds, &query, limit, Some(&nn_sessionid))
}
