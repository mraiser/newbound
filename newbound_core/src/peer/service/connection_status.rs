use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use flowlang::datastore::DataStore;
use flowlang::flowlang::system::time::time;
use crate::peer::service::listen::P2PConnection;
pub fn execute(o: DataObject) -> DataObject {
    use std::panic;
    for p in ["uuid"] {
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
        connection_status(arg_0)
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_array("a", ax);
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

pub fn connection_status(uuid: String) -> DataArray {
let users = DataStore::globals().get_object("system").get_object("users");
let mut out = DataArray::new();
for id in P2PConnection::list() {
  let con = match P2PConnection::try_get(id) { Some(c) => c, None => continue };
  if uuid != "" && con.uuid != uuid { continue; }
  let mut o = DataObject::new();
  o.put_int("conid", id);
  o.put_string("uuid", &con.uuid);
  if users.has(&con.uuid) {
    let u = users.get_object(&con.uuid);
    if u.has("displayname") { o.put_string("name", &Data::as_string(u.get_property("displayname"))); }
  }
  o.put_string("mode", &con.stream.mode());
  o.put_string("route", &con.stream.describe());
  o.put_boolean("alive", con.is_alive());
  o.put_int("idle_ms", time() - con.last_contact());
  o.put_object("capabilities", con.capabilities.lock().unwrap().deep_copy());
  // Cipher state only - never key material.
  let st = con.aead.lock().unwrap();
  o.put_string("tx", &match st.tx { Some((_, n)) => format!("aead (next counter {})", n), None => "legacy".to_string() });
  o.put_string("rx", &match st.rx { Some((_, n)) => format!("aead (next counter {})", n), None => "legacy".to_string() });
  o.put_string("kex", if st.tx.is_none() { "static x25519" } else if st.pq { "x25519+mlkem1024" } else { "x25519" });
  o.put_string("min_cipher", crate::peer::service::listen::cipher_name(crate::peer::service::listen::cipher_floor(&con.uuid)));
  o.put_boolean("exchange_pending", st.my_eph.is_some() || st.rx_key_pending.is_some());
  o.put_boolean("request_outstanding", st.asked);
  o.put_boolean("peer_round_known", st.peer_epoch != 0);
  out.push_object(o);
}
out
}
