use ndata::dataobject::DataObject;
use crate::security::security::init::get_user;
use crate::peer::service::listen::{get_best, get_tcp, get_udp, get_relay};
use crate::peer::service::exec::exec_over;
pub fn execute(o: DataObject) -> DataObject {
    use std::panic;
    for p in ["uuid", "mode", "app", "cmd", "params"] {
        if !o.has(p) {
            let mut e = DataObject::new();
            e.put_string("status", "err");
            e.put_string("msg", &format!("missing required parameter: {}", p));
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", e);
            return result_obj;
        }
    }
    let ax = panic::catch_unwind(panic::AssertUnwindSafe(|| {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("mode");
        let arg_2: String = o.get_string("app");
        let arg_3: String = o.get_string("cmd");
        let arg_4: DataObject = o.get_object("params");
        exec_via(arg_0, arg_1, arg_2, arg_3, arg_4)
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_object("a", ax);
            result_obj
        }
        Err(err) => {
            let mut err_obj = DataObject::new();
            err_obj.put_string("status", "err");

            let msg = if let Some(s) = err.downcast_ref::<&str>() {
                s.to_string()
            } else if let Some(s) = err.downcast_ref::<String>() {
                s.clone()
            } else {
                "Unknown panic occurred".to_string()
            };

            err_obj.put_string("msg", &msg);
            // Wrapped in the same `a` envelope a successful return uses.
            // Unwrapped, callers that unpack the envelope (newbound's
            // format_result, for one) report an opaque 500 — "Not an object:
            // DString(\"err\")" — instead of this message.
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", err_obj);
            result_obj
        }
    }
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
