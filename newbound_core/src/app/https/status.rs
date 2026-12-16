use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use crate::app::https::renew::{read_state, settings, now};

// What Settings → Secure address shows. One view for every command here.

pub fn enabled() -> bool {
  let st = read_state();
  st.has("enabled") && Data::as_string(st.get_property("enabled")) == "true"
}

fn http_port() -> i64 {
  let c = flowlang::datastore::DataStore::globals().get_object("system").get_object("config");
  if c.has("http_port") { Data::as_string(c.get_property("http_port")).parse().unwrap_or(0) } else { 0 }
}

/// The address this computer uses on its main network (no packet is sent).
pub fn lan_ip() -> Option<String> {
  let s = std::net::UdpSocket::bind("0.0.0.0:0").ok()?;
  s.connect("192.0.2.1:9").ok()?;
  let ip = s.local_addr().ok()?.ip();
  if ip.is_unspecified() || ip.is_loopback() { None } else { Some(ip.to_string()) }
}

/// The secure name for an address, or None when the zone can't serve it
/// (only private IPv4, CGNAT and IPv6 ULA: choice B6).
pub fn secure_host(ip: &str, code: &str, zone: &str) -> Option<String> {
  match ip.parse::<std::net::IpAddr>().ok()? {
    std::net::IpAddr::V4(v) => {
      let o = v.octets();
      let private = o[0] == 10 || (o[0] == 172 && (o[1] & 0xf0) == 16) || (o[0] == 192 && o[1] == 168) || (o[0] == 100 && (o[1] & 0xc0) == 64);
      if !private { return None; }
      Some(format!("{}-{}-{}-{}.{}.{}", o[0], o[1], o[2], o[3], code, zone))
    }
    std::net::IpAddr::V6(v) => {
      if (v.segments()[0] & 0xfe00) != 0xfc00 { return None; }
      Some(format!("{}.{}.{}", v.to_string().replace(':', "-"), code, zone))
    }
  }
}

pub fn view() -> DataObject {
  let st = read_state();
  let s = settings();
  let mut o = DataObject::new();
  let built = cfg!(feature = "https");
  o.put_boolean("built_in", built);
  let on = enabled();
  o.put_boolean("enabled", on);
  let raw = if st.has("status") { st.get_string("status") } else { String::new() };
  let not_after = if st.has("not_after") { st.get_int("not_after") } else { 0 };
  let loaded = crate::app::https::listener::loaded();
  #[cfg(feature = "https")] let busy = crate::app::https::renew::busy();
  #[cfg(not(feature = "https"))] let busy = false;
  let status = if !built || !on { "off" }
    else if busy { "working" }
    else if loaded && not_after > now() { "on" }
    else if not_after > 0 && not_after <= now() { "expired" }
    else if raw == "failed" { "failed" }
    else { "failed" };
  o.put_string("status", status);
  o.put_int("step", if st.has("step") { st.get_int("step") } else { 0 });
  for k in ["error", "error_kind"] { if st.has(k) && status != "on" { o.put_string(k, &st.get_string(k)); } }
  for k in ["not_after", "renew_at", "next_try", "issued"] { if st.has(k) { o.put_int(k, st.get_int(k)); } }
  o.put_string("zone", &s.zone);
  o.put_int("port", http_port());
  o.put_boolean("name_server_set", !s.nbdns.is_empty());
  #[cfg(feature = "https")]
  if let Some(code) = crate::app::https::renew::device_code() {
    o.put_string("code", &code);
    let mut list = DataArray::new();
    if let Some(ip) = lan_ip() {
      if let Some(h) = secure_host(&ip, &code, &s.zone) {
        let mut a = DataObject::new();
        a.put_string("ip", &ip);
        a.put_string("url", &format!("https://{}:{}", h, http_port()));
        list.push_object(a);
      }
    }
    o.put_array("addresses", list);
  }
  o
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        status()
    })
}

pub fn status() -> DataObject {
view()
}
