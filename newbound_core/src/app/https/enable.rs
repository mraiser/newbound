#![allow(unused_imports)]
use ndata::dataobject::DataObject;
use crate::app::https::status::{view};
use crate::app::https::renew::{read_state, set_state, now};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        enable()
    })
}

pub fn enable() -> DataObject {
#[cfg(not(feature = "https"))]
{ let mut o = view(); o.put_string("msg", "This Newbound was built without HTTPS."); return o; }
#[cfg(feature = "https")]
{
  set_state(|o| { o.put_boolean("enabled", true); });
  let st = read_state();
  let valid = st.has("not_after") && st.get_int("not_after") > now() + 86400;
  if valid && crate::app::https::listener::load_cert().is_ok() {
    set_state(|o| { o.put_string("status", "on"); });
  } else if !crate::app::https::renew::busy() {
    set_state(|o| { o.put_string("status", "working"); o.put_int("step", 0); o.remove_property("error"); o.remove_property("error_kind"); });
    std::thread::spawn(|| { let _ = crate::app::https::renew::renew(); });
    std::thread::sleep(std::time::Duration::from_millis(200));
  }
  view()
}

}
