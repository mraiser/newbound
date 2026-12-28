use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use flowlang::appserver::fire_event;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use crate::security::security::init::secure_id;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["nn_sessionid"], || {
        let arg_0: String = o.get_string("nn_sessionid");
        logout(arg_0)
    })
}

pub fn logout(nn_sessionid: String) -> DataObject {
// Sign out (DESIGN.md §X.17, the You menu). Ends the calling session: it
// becomes a fresh anonymous session under a new id, and the old id stops
// existing at once, so a page, tab or socket still holding it is no one.
// Over HTTP the reply's Set-Cookie carries the new id; a websocket caller
// reads it from data.sessionid, as after app.app.login. Only this session
// ends: the person stays signed in on their other devices. Sessions made for
// local callers (newbound mcp, the desktop window: expire i64::MAX) are not
// a person's sign-in and are left alone. Signing out when nobody is signed
// in is not an error (signed_out is false). The page clears this browser's
// "keep me signed in" cookie itself (app.ui's ui.you), since a reply over
// the websocket has no headers.
let system = DataStore::globals().get_object("system");
let mut sessions = system.get_object("sessions");
let mut sid = nn_sessionid.clone();
let mut who = String::new();
if sessions.has(&nn_sessionid) {
  let mut session = sessions.get_object(&nn_sessionid);
  let user = session.try_get_string("username").unwrap_or_default();
  let local = session.has("expire") && session.get_property("expire").is_number() && session.get_int("expire") == i64::MAX;
  if !local && user != "" && user != "anonymous" {
    let newid = secure_id();
    let mut anon = DataObject::new();
    anon.put_string("displayname", "Anonymous");
    anon.put_array("groups", DataArray::new());
    anon.put_string("username", "anonymous");
    // The session object itself changes (every handle to it sees "anonymous"),
    // then moves to the new id; the old id is removed.
    session.put_string("id", &newid);
    session.put_string("username", "anonymous");
    session.put_object("user", anon);
    sessions.put_object(&newid, session);
    sessions.remove_property(&nn_sessionid);
    // HTTP Basic keeps one session per user name; forget it if it was this one.
    if system.has("basic_sessions") {
      let mut basic = system.get_object("basic_sessions");
      if basic.has(&user) && Data::as_string(basic.get_property(&user)) == nn_sessionid { basic.remove_property(&user); }
    }
    sid = newid;
    who = user;
  }
}
let mut d = DataObject::new();
d.put_string("sessionid", &sid);
d.put_boolean("signed_out", who != "");
if who != "" {
  let mut e = DataObject::new();
  e.put_string("user", &who);
  fire_event("security", "LOGOUT", e);
}
let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_object("data", d);
o

}
