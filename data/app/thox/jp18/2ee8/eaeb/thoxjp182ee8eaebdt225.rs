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