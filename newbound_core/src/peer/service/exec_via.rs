use ndata::dataobject::DataObject;
use crate::security::security::init::get_user;
use crate::peer::service::listen::{get_best, get_tcp, get_udp, get_relay};
use crate::peer::service::exec::exec_over;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid", "mode", "app", "cmd", "params"], || {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("mode");
        let arg_2: String = o.get_string("app");
        let arg_3: String = o.get_string("cmd");
        let arg_4: DataObject = o.get_object("params");
        exec_via(arg_0, arg_1, arg_2, arg_3, arg_4)
    })
}

pub fn exec_via(uuid: String, mode: String, app: String, cmd: String, params: DataObject) -> DataObject {
let user = match get_user(&uuid) {
  Some(u) => u,
  None => { let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "No such peer"); return o; },
};
let con = match mode.to_lowercase().as_str() {
  "tcp" => get_tcp(user.clone()),
  "udp" => get_udp(user.clone()),
  "relay" => get_relay(user.clone()),
  _ => get_best(user.clone()),
};
match con {
  Some(con) if con.is_alive() => exec_over(con, &user, &uuid, &app, &cmd, params),
  _ => {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", &format!("No live {} connection to peer", if mode == "" { "best".to_string() } else { mode.to_uppercase() }));
    o
  }
}
}
