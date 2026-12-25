use ndata::dataobject::DataObject;
use crate::dev::deploy::plan::*;
use crate::dev::deploy::start::*;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["job", "offset"], || {
        let arg_0: String = o.get_string("job");
        let arg_1: i64 = o.get_int("offset");
        status(arg_0, arg_1)
    })
}

pub fn status(job: String, offset: i64) -> DataObject {
let mut o = match job_state(&job) {
  Ok(o) => o,
  Err(e) => return err_obj(&e),
};
let (text, next, size) = read_log(&job, offset);
o.put_string("log", &text);
o.put_int("log_next", next);
o.put_int("log_size", size);
o.put_string("status", "ok");
o
}
