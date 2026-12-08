use ndata::dataobject::DataObject;
use flowlang::command::Command;
use crate::app::service::init::format_result;
use crate::security::security::init::check_auth;
use std::panic;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "id", "args", "nn_sessionid"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("id");
        let arg_2: DataObject = o.get_object("args");
        let arg_3: String = o.get_string("nn_sessionid");
        exec(arg_0, arg_1, arg_2, arg_3)
    })
}

pub fn exec(lib: String, id: String, args: DataObject, nn_sessionid: String) -> DataObject {
if !flowlang::datastore::DataStore::globals().get_object("system").get_object("libraries").has(&lib) {
  let mut o = DataObject::new();
  o.put_string("status", "err");
  o.put_string("msg", &format!("NO SUCH LIBRARY: {}", lib));
  return o;
}
if check_auth(&lib, &id, &nn_sessionid, false) {
  let mut args = args.clone();
  args.put_string("nn_sessionid", &nn_sessionid);
  // Command::respond casts the arguments, runs the command and never panics: a real failure
  // is {status: "err", msg}, a returned value is formatted by the declared return type.
  return Command::new(&lib, &id).respond(args).0;
}
DataObject::from_string("{\"status\":\"err\",\"msg\":\"UNAUTHORIZED\"}")
}
