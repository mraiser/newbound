use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::security::security::init::end_sessions;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        test_delete_user()
    })
}

pub fn test_delete_user() -> DataObject {
// Throwaway session tables only: the live system.sessions is never touched.
fn session(username:&str, expire:i64) -> DataObject {
  let mut s = DataObject::new();
  s.put_string("username", username);
  s.put_int("expire", expire);
  let mut u = DataObject::new();
  u.put_string("id", username);
  u.put_array("groups", DataArray::new());
  s.put_object("user", u);
  s
}

let mut checks = DataArray::new();
let mut all_ok = true;
let mut add = |name:&str, ok:bool, detail:String| {
  let mut c = DataObject::new();
  c.put_string("check", name);
  c.put_boolean("ok", ok);
  c.put_string("detail", &detail);
  checks.push_object(c);
  if !ok { all_ok = false; }
};

let mut sessions = DataObject::new();
sessions.put_object("s1", session("bob", 1000));
sessions.put_object("s2", session("bob", 2000));
sessions.put_object("s3", session("carol", 1000));
sessions.put_object("s4", session("admin", i64::MAX));
sessions.put_object("s5", session("admin", 5000));
sessions.put_object("s6", DataObject::new());
sessions.put_string("s7", "not a session");
let mut basic = DataObject::new();
basic.put_string("bob", "s2");
basic.put_string("carol", "s3");

let ended = end_sessions(&mut sessions, &mut basic, "bob");
add("both sessions of the deleted user are removed", ended.len() == 2 && !sessions.has("s1") && !sessions.has("s2"),
  format!("ended {} s1 {} s2 {}", ended.len(), sessions.has("s1"), sessions.has("s2")));
add("the removed sessions are returned with their user", ended.iter().all(|s| s.get_string("username") == "bob" && s.get_object("user").get_string("id") == "bob"),
  format!("{}", ended.len()));
add("other users' sessions are kept", sessions.has("s3") && sessions.has("s4") && sessions.has("s5"),
  format!("s3 {} s4 {} s5 {}", sessions.has("s3"), sessions.has("s4"), sessions.has("s5")));
add("entries without a username or that are not objects are left alone", sessions.has("s6") && sessions.has("s7"),
  format!("s6 {} s7 {}", sessions.has("s6"), sessions.has("s7")));
add("the user's Basic entry is dropped, others kept", !basic.has("bob") && basic.has("carol"),
  format!("bob {} carol {}", basic.has("bob"), basic.has("carol")));

let again = end_sessions(&mut sessions, &mut basic, "bob");
add("a second call ends nothing", again.is_empty(), format!("{}", again.len()));

let ended = end_sessions(&mut sessions, &mut basic, "admin");
add("a login session of admin is removed", ended.len() == 1 && !sessions.has("s5"),
  format!("ended {} s5 {}", ended.len(), sessions.has("s5")));
add("a never-expiring local session is kept", sessions.has("s4"), format!("s4 {}", sessions.has("s4")));

let ended = end_sessions(&mut sessions, &mut basic, "nobody");
add("an unknown user ends nothing", ended.is_empty() && sessions.has("s3"), format!("{}", ended.len()));

let ended = end_sessions(&mut sessions, &mut basic, "");
add("an empty name does not match sessions without a username", ended.is_empty() && sessions.has("s6"), format!("{}", ended.len()));

let mut out = DataObject::new();
out.put_string("status", "ok");
out.put_boolean("all_ok", all_ok);
out.put_int("count", checks.len() as i64);
out.put_array("checks", checks);
out
}
