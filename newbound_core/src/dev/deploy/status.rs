use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["job", "offset", "limit"], || {
        let arg_0: String = o.get_string("job");
        let arg_1: i64 = o.get_int("offset");
        let arg_2: i64 = o.get_int("limit");
        status(arg_0, arg_1, arg_2)
    })
}

pub fn status(job: String, offset: i64, limit: i64) -> DataObject {
let mut o = match job_state(&job) {
  Ok(o) => o,
  Err(e) => return err_obj(&e),
};
let (text, next, size) = read_log_range(&job, offset, limit);
o.put_string("log", &text);
o.put_int("log_next", next);
o.put_int("log_size", size);
o.put_string("status", "ok");
o
}
