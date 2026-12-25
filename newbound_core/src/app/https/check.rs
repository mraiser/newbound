#![allow(unused_imports)]
use ndata::dataobject::DataObject;
use crate::app::https::status::{view, enabled};
use crate::app::https::renew::{read_state, now};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        check()
    })
}

pub fn check() -> DataObject {
// Hourly: renew inside the ARI window, retry after a failure, refresh ARI.
#[cfg(feature = "https")]
{
  if !enabled() || crate::app::https::renew::busy() { return view(); }
  let st = read_state();
  let n = now();
  let not_after = if st.has("not_after") { st.get_int("not_after") } else { 0 };
  let have = crate::app::https::listener::dir_path().join("cert.pem").exists() && not_after > 0;
  if have && !crate::app::https::listener::loaded() && not_after > n { let _ = crate::app::https::listener::load_cert(); }
  let renew_at = if st.has("renew_at") { st.get_int("renew_at") } else { 0 };
  let retry_ok = !st.has("next_try") || n >= st.get_int("next_try");
  if (!have || n >= renew_at || n >= not_after) && retry_ok {
    std::thread::spawn(|| { let _ = crate::app::https::renew::renew(); });
  } else if have && (!st.has("ari_next") || n >= st.get_int("ari_next")) {
    let _ = crate::app::https::renew::ari_check();
  }
}
view()

}
