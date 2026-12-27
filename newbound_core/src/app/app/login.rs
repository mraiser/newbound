use ndata::dataobject::DataObject;
use crate::security::security::init::log_in_from; 
use crate::security::security::init::secure_id;
use flowlang::datastore::DataStore;
use ndata::data::Data;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["user", "pass", "nn_sessionid", "nn_headers"], || {
        let arg_0: String = o.get_string("user");
        let arg_1: String = o.get_string("pass");
        let arg_2: String = o.get_string("nn_sessionid");
        let arg_3: Data = o.get_property("nn_headers");
        login(arg_0, arg_1, arg_2, arg_3)
    })
}

pub fn login(user: String, pass: String, nn_sessionid: String, nn_headers: Data) -> DataObject {
let mut res = DataObject::new();

// Who is trying: wrong tries are counted per user name and per caller (see
// security.security.init check_password). A session that is already someone
// (a peer's session, or a signed-in user logging in as another) is counted
// by that identity - a peer supplies its own params and headers, so an
// address taken from them could be changed on every try. Anyone else is
// counted by the client address the HTTP listener recorded.
let mut addr = "".to_string();
{
  let sessions = DataStore::globals().get_object("system").get_object("sessions");
  if sessions.has(&nn_sessionid) {
    let s = sessions.get_object(&nn_sessionid);
    if s.has("username") {
      let who = Data::as_string(s.get_property("username"));
      if who != "" && who != "anonymous" { addr = format!("user:{}", who); }
    }
  }
}
if addr == "" && nn_headers.is_object() {
  let h = nn_headers.object();
  if h.has("nn-userlocation") { addr = Data::as_string(h.get_property("nn-userlocation")); }
}
if addr == "" { addr = "unknown".to_string(); }

let (status, msg) = match log_in_from(&nn_sessionid, &user, &pass, &addr) {
  Ok(()) => {
    // Session fixation: the id this login arrived on may have been chosen by
    // someone else (a link carrying ?session_id= / ?sessionid=). Move the now
    // authenticated session to a fresh id and retire the old one. The session
    // object itself moves, so an HTTP login's Set-Cookie carries the new id;
    // websocket clients read it from "sessionid" in the reply.
    let mut sid = nn_sessionid.clone();
    let mut sessions = DataStore::globals().get_object("system").get_object("sessions");
    if sessions.has(&nn_sessionid) {
      let mut session = sessions.get_object(&nn_sessionid);
      let newid = secure_id();
      session.put_string("id", &newid);
      sessions.put_object(&newid, session);
      sessions.remove_property(&nn_sessionid);
      sid = newid;
    }
    res.put_string("sessionid", &sid);
    ("ok".to_string(), format!("You are now logged in\", \"sessionid\": \"{}", sid))
  }
  Err(wait) if wait > 0 => {
    // Refused without checking the password: an earlier wrong answer for
    // this name and caller is still being held back.
    let secs = (wait + 999) / 1000;
    res.put_int("retry_after", secs);
    ("err".to_string(), format!("UNAUTHORIZED: too many wrong tries, wait {} s and try again", secs))
  }
  Err(_) => ("err".to_string(), format!("UNAUTHORIZED: {}", user)),
};

res.put_string("status", &status);
res.put_string("msg", &msg);

res
}
