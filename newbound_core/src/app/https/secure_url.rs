#![allow(unused_imports)]
use ndata::dataobject::DataObject;
use crate::app::https::status::{view, secure_host};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["host"], || {
        let arg_0: String = o.get_string("host");
        secure_url(arg_0)
    })
}

pub fn secure_url(host: String) -> DataObject {
// For the "Open securely" card: the secure address for the host this page
// was opened on (location.hostname), when there is one. Anyone may ask:
// it only says what DNS and certificate logs already show.
let mut o = DataObject::new();
let v = view();
let on = v.get_string("status") == "on";
o.put_boolean("on", on);
o.put_boolean("expired", v.get_string("status") == "expired");
o.put_boolean("turned_on", v.get_boolean("enabled"));
if v.has("code") {
  let code = v.get_string("code");
  let zone = v.get_string("zone");
  let h = host.trim().trim_matches(|c| c == '[' || c == ']').to_lowercase();
  let name = if h.ends_with(&format!(".{}.{}", code, zone)) { Some(h.clone()) } else { secure_host(&h, &code, &zone) };
  if let Some(n) = name { o.put_string("url", &format!("https://{}:{}", n, v.get_int("port"))); }
}
o

}
