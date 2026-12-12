use ndata::dataobject::DataObject;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;
use std::thread;
use ndata::data::Data;
use crate::peer::service::listen::get_best;
use crate::security::security::init::get_user;
use flowlang::command::Command;
use flowlang::flowlang::system::time::time;
use crate::peer::service::listen::P2PConnection;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid", "app", "cmd", "params"], || {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("app");
        let arg_2: String = o.get_string("cmd");
        let arg_3: DataObject = o.get_object("params");
        exec(arg_0, arg_1, arg_2, arg_3)
    })
}

pub fn exec(uuid: String, app: String, cmd: String, params: DataObject) -> DataObject {
if uuid == "local" {
  let cmd = Command::lookup(&app.clone(), &app.clone(), &cmd.clone());
  // The same response a remote peer's handle_command gives: Command::respond formats by the
  // declared return type and reports a real failure as {status: "err", msg}.
  return cmd.respond(params).0;
}

let user = get_user(&uuid);
if user.is_none() {
  let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "No such peer"); return o;
}
let user = user.unwrap();
if user.get_array("connections").len() == 0 {
  let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "No route to peer"); return o;
}

let con = match get_best(user.clone()) {
  Some(con) => con,
  None => { let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "No live route to peer"); return o; },
};
exec_over(con, &user, &uuid, &app, &cmd, params)
}

/// Sends one command to a peer over the given connection and waits for its
/// response. exec() passes the best connection; peer.service.exec_via picks
/// one by transport.
pub fn exec_over(con: P2PConnection, user: &DataObject, uuid: &str, app: &str, cmd: &str, params: DataObject) -> DataObject {
let pid;
#[allow(static_mut_refs)]
unsafe { pid = NEXT_CMD.fetch_add(1, Ordering::SeqCst) as i64; }
let mut d = DataObject::new();
d.put_string("bot", app);
d.put_string("cmd", cmd);
d.put_int("pid", pid);
d.put_object("params", params);
let conid = P2PConnection::list().into_iter().find(|id| {
  P2PConnection::try_get(*id).map(|other| other.sessionid == con.sessionid).unwrap_or(false)
}).unwrap_or(-1);
let mut res = con.res.clone();
let mut pending = con.pending.clone();
pending.push_int(pid);

if let Err(e) = con.send_command("cmd ", d.to_string().as_bytes()) {
  pending.remove_data(Data::DInt(pid));
  // InvalidData = the message was refused for size before anything was
  // written; the connection is intact and must stay up.
  let oversized = e.kind() == std::io::ErrorKind::InvalidData;
  if !oversized {
    con.alive.store(false, Ordering::SeqCst);
    if conid >= 0 { let _ = con.shutdown(&con.uuid, conid); }
  }
  let mut o = DataObject::new(); o.put_string("status", "err");
  if oversized { o.put_string("msg", &format!("P2P request too large for this connection: {}", e)); }
  else { o.put_string("msg", "P2P request could not be sent within the legacy frame limit or its connection failed"); }
  return o;
}

let pidstr = pid.to_string();
let name = if user.has("displayname") { user.get_string("displayname") } else { uuid.to_string() };
let started = time();
let mut last_notice = started;
while !res.has(&pidstr) {
  if !con.alive.load(Ordering::SeqCst) {
    pending.remove_data(Data::DInt(pid));
    let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "P2P connection closed while awaiting response"); return o;
  }
  let now = time();
  if now - last_notice > 30000 {
    println!("P2P still awaiting response [{}/{}/{}/{}] after {} ms", &name, &app, &cmd, pid, now-started);
    last_notice = now;
  }
  let limit = if app == "peer" && cmd == "info" { 15000 } else { 120000 };
  if now - started > limit {
    pending.remove_data(Data::DInt(pid));
    con.alive.store(false, Ordering::SeqCst);
    if conid >= 0 { let _ = con.shutdown(&con.uuid, conid); }
    let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "SERVICE EXEC TIMEOUT; stale P2P connection closed for reconnect"); return o;
  }
  thread::sleep(Duration::from_millis(10));
}

let o = res.get_object(&pidstr);
res.remove_property(&pidstr);
pending.remove_data(Data::DInt(pid));
o
}

static mut NEXT_CMD: AtomicUsize = AtomicUsize::new(1);

fn wait() {
  thread::yield_now();
}
