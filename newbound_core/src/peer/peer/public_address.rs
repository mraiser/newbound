use ndata::dataobject::DataObject;
use ndata::data::Data;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use flowlang::flowlang::system::time::time;
use std::thread;
use std::time::Duration;
use crate::peer::service::listen_udp::UDPCON;
use crate::peer::peer::connect_back::{record_seen, my_uuid, udp_can_reach};
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["refresh"], || {
        let arg_0: Data = o.get_property("refresh");
        public_address(arg_0)
    })
}

pub fn public_address(refresh: Data) -> DataObject {
let force = match refresh {
  Data::DBoolean(b) => b,
  Data::DString(s) => s == "true" || s == "1",
  Data::DInt(i) => i != 0,
  _ => false,
};
lookup(force)
}

/// The STUN magic cookie (RFC 5389). peer.service.listen_udp checks bytes 4..8
/// of every packet for it before its command switch, and hands those packets
/// to on_stun_packet.
pub const STUN_COOKIE: [u8; 4] = [0x21, 0x12, 0xA4, 0x42];
/// Used when config.properties has no stun_servers line. Independent public
/// servers run by others; none is ours. stun_servers=off turns lookups off.
pub const DEFAULT_STUN_SERVERS: &str = "stun.l.google.com:19302,stun.cloudflare.com:3478,stun.nextcloud.com:3478";
const CACHE_MS: i64 = 120_000;

struct Pending { txid: [u8; 12], server: std::net::SocketAddr, mapped: Option<std::net::SocketAddr> }
static PENDING: std::sync::Mutex<Vec<Pending>> = std::sync::Mutex::new(Vec::new());
static LOOKUP: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn pending() -> std::sync::MutexGuard<'static, Vec<Pending>> { PENDING.lock().unwrap_or_else(|e| e.into_inner()) }

/// Called by the P2P UDP receive loop for packets that carry the STUN cookie.
/// True only for a Binding success answer to one of our own pending lookups,
/// from the server it was sent to; anything else returns false and goes on to
/// the normal command switch untouched.
pub fn on_stun_packet(buf: &[u8], src: std::net::SocketAddr) -> bool {
  if buf.len() < 20 || buf[4..8] != STUN_COOKIE || buf[0] != 0x01 || buf[1] != 0x01 { return false; }
  let mut p = pending();
  for e in p.iter_mut() {
    if e.txid[..] == buf[8..20] && e.server == src {
      if e.mapped.is_none() { e.mapped = parse_binding_success(buf, &e.txid); }
      return true;
    }
  }
  false
}

/// A Binding Request: type 0x0001, no attributes, the cookie, the transaction id.
pub fn binding_request(txid: &[u8; 12]) -> [u8; 20] {
  let mut b = [0u8; 20];
  b[0] = 0x00; b[1] = 0x01;
  b[4..8].copy_from_slice(&STUN_COOKIE);
  b[8..20].copy_from_slice(txid);
  b
}

/// The mapped address in a Binding success response (0x0101) for `txid`:
/// XOR-MAPPED-ADDRESS (0x0020) if present, else MAPPED-ADDRESS (0x0001).
/// None for anything malformed, an error response or another transaction.
pub fn parse_binding_success(buf: &[u8], txid: &[u8; 12]) -> Option<std::net::SocketAddr> {
  if buf.len() < 20 || buf[0] != 0x01 || buf[1] != 0x01 || buf[4..8] != STUN_COOKIE || buf[8..20] != txid[..] { return None; }
  let len = u16::from_be_bytes([buf[2], buf[3]]) as usize;
  let end = std::cmp::min(buf.len(), 20 + len);
  let mut i = 20;
  let mut plain: Option<std::net::SocketAddr> = None;
  while i + 4 <= end {
    let t = u16::from_be_bytes([buf[i], buf[i + 1]]);
    let l = u16::from_be_bytes([buf[i + 2], buf[i + 3]]) as usize;
    if i + 4 + l > end { break; }
    let v = &buf[i + 4..i + 4 + l];
    if t == 0x0020 { if let Some(a) = decode_address(v, true, txid) { return Some(a); } }
    if t == 0x0001 && plain.is_none() { plain = decode_address(v, false, txid); }
    i += 4 + l + ((4 - l % 4) % 4);
  }
  plain
}

fn decode_address(v: &[u8], xor: bool, txid: &[u8; 12]) -> Option<std::net::SocketAddr> {
  use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
  if v.len() < 4 { return None; }
  let mut port = u16::from_be_bytes([v[2], v[3]]);
  if xor { port ^= 0x2112; }
  match v[1] {
    0x01 if v.len() >= 8 => {
      let mut a = [v[4], v[5], v[6], v[7]];
      if xor { for k in 0..4 { a[k] ^= STUN_COOKIE[k]; } }
      Some(SocketAddr::new(IpAddr::V4(Ipv4Addr::from(a)), port))
    }
    0x02 if v.len() >= 20 => {
      let mut a = [0u8; 16];
      a.copy_from_slice(&v[4..20]);
      if xor {
        let mut key = [0u8; 16];
        key[..4].copy_from_slice(&STUN_COOKIE);
        key[4..].copy_from_slice(txid);
        for k in 0..16 { a[k] ^= key[k]; }
      }
      Some(SocketAddr::new(IpAddr::V6(Ipv6Addr::from(a)), port))
    }
    _ => None,
  }
}

/// normal: 2+ answers, all the same ip:port. strict: 2+ answers that differ
/// (the router picks a new port per destination). unknown: fewer than 2.
pub fn classify(answers: &[(String, i64)]) -> &'static str {
  if answers.len() < 2 { return "unknown"; }
  if answers.iter().all(|a| a == &answers[0]) { "normal" } else { "strict" }
}

/// The configured server list: config.properties stun_servers (comma
/// separated host:port), the defaults when absent or empty, None for "off".
pub fn stun_servers() -> Option<Vec<String>> {
  let config = DataStore::globals().get_object("system").get_object("config");
  let raw = if config.has("stun_servers") { Data::as_string(config.get_property("stun_servers")) } else { String::new() };
  let raw = raw.trim().to_string();
  if raw.eq_ignore_ascii_case("off") { return None; }
  let raw = if raw.is_empty() { DEFAULT_STUN_SERVERS.to_string() } else { raw };
  Some(raw.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect())
}

/// Looks up this device's public address as seen from outside, from the P2P
/// UDP socket itself (the mapping peers must knock on). Cached 120 s unless
/// `force`. Only runs when asked: nothing calls it on a timer.
pub fn lookup(force: bool) -> DataObject {
  use std::net::ToSocketAddrs;
  let _one = LOOKUP.lock().unwrap_or_else(|e| e.into_inner());
  let mut g = DataStore::globals();
  let now = time();
  if !force && g.has("peer_public_address") {
    let c = g.get_object("peer_public_address");
    if c.has("checked") && now - c.get_int("checked") < CACHE_MS { return c.deep_copy(); }
  }
  let mut out = DataObject::new();
  let mut names = DataArray::new();
  let servers = match stun_servers() {
    None => {
      out.put_array("mappings", DataArray::new());
      out.put_string("net", "off");
      out.put_int("asked", 0);
      out.put_int("answered", 0);
      out.put_int("checked", now);
      out.put_array("servers", names);
      g.put_object("peer_public_address", out.deep_copy());
      return out;
    }
    Some(s) => s,
  };
  for s in &servers { names.push_string(s); }
  // The P2P UDP socket opens a few seconds after start (peer.service.init);
  // listen_udp sets session_pubkey once it runs. Wait up to 5 s, then answer
  // honestly instead of touching a socket that isn't there yet.
  let system = DataStore::globals().get_object("system");
  let mut waited = 0;
  while !system.has("session_pubkey") && waited < 5000 { thread::sleep(Duration::from_millis(100)); waited += 100; }
  if !system.has("session_pubkey") {
    out.put_array("mappings", DataArray::new());
    out.put_string("net", "unknown");
    out.put_string("error", "The P2P UDP socket isn't running yet. Try again in a few seconds.");
    out.put_int("asked", 0);
    out.put_int("answered", 0);
    out.put_int("checked", now);
    out.put_array("servers", names);
    return out;
  }
  // Resolve, keeping only addresses our socket can send to.
  let mut mine: Vec<([u8; 12], String, std::net::SocketAddr)> = Vec::new();
  for s in &servers {
    let addr = s.to_socket_addrs().ok().and_then(|mut it| it.find(|a| udp_can_reach(&a.ip().to_string())));
    if let Some(a) = addr {
      let mut txid = [0u8; 12];
      flowlang::rand::fill_bytes(&mut txid);
      mine.push((txid, s.clone(), a));
    }
  }
  {
    let mut p = pending();
    for (t, _, a) in &mine { p.push(Pending { txid: *t, server: *a, mapped: None }); }
  }
  let answered = |t: &[u8; 12]| -> bool { pending().iter().any(|e| &e.txid == t && e.mapped.is_some()) };
  for _round in 0..3 {
    for (t, _, a) in &mine {
      if answered(t) { continue; }
      let req = binding_request(t);
      if let Err(e) = UDPCON.lock().send_to(&req, a) { println!("STUN request to {} failed: {}", a, e); }
    }
    for _ in 0..20 {
      thread::sleep(Duration::from_millis(25));
      if mine.iter().all(|(t, _, _)| answered(t)) { break; }
    }
    if mine.iter().all(|(t, _, _)| answered(t)) { break; }
  }
  let mut results: Vec<(String, std::net::SocketAddr)> = Vec::new();
  {
    let mut p = pending();
    for (t, label, _) in &mine {
      if let Some(e) = p.iter().find(|e| &e.txid == t) { if let Some(m) = e.mapped { results.push((label.clone(), m)); } }
    }
    p.retain(|e| !mine.iter().any(|(t, _, _)| &e.txid == t));
  }
  let me = my_uuid();
  let mut maps = DataArray::new();
  let mut pairs: Vec<(String, i64)> = Vec::new();
  for (label, m) in &results {
    let ip = m.ip().to_string();
    let port = m.port() as i64;
    let mut e = DataObject::new();
    e.put_string("ip", &ip);
    e.put_int("udp_port", port);
    e.put_string("server", label);
    maps.push_object(e);
    pairs.push((ip.clone(), port));
    // Where we are seen from outside: the same bookkeeping peers' reports use,
    // so connect_back and attempt_direct pick it up as udp_mappings(me).
    let mut v = DataObject::new();
    v.put_string("ip", &ip);
    v.put_int("udp_port", port);
    v.put_int("age_ms", 0);
    let mut seen = DataObject::new();
    seen.put_object(&me, v);
    record_seen(&format!("stun:{}", label), &seen);
  }
  out.put_array("mappings", maps);
  out.put_string("net", classify(&pairs));
  out.put_int("asked", servers.len() as i64);
  out.put_int("answered", results.len() as i64);
  out.put_int("checked", now);
  out.put_array("servers", names);
  g.put_object("peer_public_address", out.deep_copy());
  out
}

#[cfg(test)]
mod tests {
  use super::*;

  const TX: [u8; 12] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  fn response(attrs: &[(u16, Vec<u8>)]) -> Vec<u8> {
    let mut body = Vec::new();
    for (t, v) in attrs {
      body.extend_from_slice(&t.to_be_bytes());
      body.extend_from_slice(&(v.len() as u16).to_be_bytes());
      body.extend_from_slice(v);
      while body.len() % 4 != 0 { body.push(0); }
    }
    let mut b = vec![0x01, 0x01];
    b.extend_from_slice(&(body.len() as u16).to_be_bytes());
    b.extend_from_slice(&STUN_COOKIE);
    b.extend_from_slice(&TX);
    b.extend_from_slice(&body);
    b
  }
  fn xor_v4(ip: [u8; 4], port: u16) -> Vec<u8> {
    let p = (port ^ 0x2112).to_be_bytes();
    let mut v = vec![0, 1, p[0], p[1]];
    for k in 0..4 { v.push(ip[k] ^ STUN_COOKIE[k]); }
    v
  }

  #[test]
  fn request_bytes() {
    let r = binding_request(&TX);
    assert_eq!(&r[0..4], &[0, 1, 0, 0]);
    assert_eq!(&r[4..8], &STUN_COOKIE);
    assert_eq!(&r[8..20], &TX);
  }

  #[test]
  fn xor_mapped_v4() {
    let b = response(&[(0x0020, xor_v4([203, 0, 113, 7], 44477))]);
    assert_eq!(parse_binding_success(&b, &TX), Some("203.0.113.7:44477".parse().unwrap()));
  }

  #[test]
  fn xor_preferred_over_plain() {
    let b = response(&[(0x0001, vec![0, 1, 0x1f, 0x90, 198, 51, 100, 1]), (0x0020, xor_v4([203, 0, 113, 7], 9))]);
    assert_eq!(parse_binding_success(&b, &TX), Some("203.0.113.7:9".parse().unwrap()));
  }

  #[test]
  fn plain_mapped_only() {
    let b = response(&[(0x0001, vec![0, 1, 0x1f, 0x90, 203, 0, 113, 9])]);
    assert_eq!(parse_binding_success(&b, &TX), Some("203.0.113.9:8080".parse().unwrap()));
  }

  #[test]
  fn xor_mapped_v6() {
    let ip: std::net::Ipv6Addr = "2001:db8::7".parse().unwrap();
    let mut key = [0u8; 16];
    key[..4].copy_from_slice(&STUN_COOKIE);
    key[4..].copy_from_slice(&TX);
    let o = ip.octets();
    let p = (443u16 ^ 0x2112).to_be_bytes();
    let mut v = vec![0, 2, p[0], p[1]];
    for k in 0..16 { v.push(o[k] ^ key[k]); }
    let b = response(&[(0x0020, v)]);
    assert_eq!(parse_binding_success(&b, &TX), Some("[2001:db8::7]:443".parse().unwrap()));
  }

  #[test]
  fn rejects_bad_input() {
    let good = response(&[(0x0020, xor_v4([203, 0, 113, 7], 1))]);
    // truncated attribute
    let mut t = good.clone(); t.truncate(26);
    assert_eq!(parse_binding_success(&t, &TX), None);
    // wrong cookie
    let mut c = good.clone(); c[4] = 0;
    assert_eq!(parse_binding_success(&c, &TX), None);
    // wrong transaction
    assert_eq!(parse_binding_success(&good, &[0u8; 12]), None);
    // error response
    let mut e = good.clone(); e[1] = 0x11;
    assert_eq!(parse_binding_success(&e, &TX), None);
    // too short
    assert_eq!(parse_binding_success(&good[..10], &TX), None);
  }

  #[test]
  fn classify_net() {
    let a = ("203.0.113.10".to_string(), 4000);
    let b = ("203.0.113.10".to_string(), 4001);
    assert_eq!(classify(&[]), "unknown");
    assert_eq!(classify(&[a.clone()]), "unknown");
    assert_eq!(classify(&[a.clone(), a.clone()]), "normal");
    assert_eq!(classify(&[a.clone(), b.clone()]), "strict");
  }

  #[test]
  fn foreign_packet_not_consumed() {
    let b = response(&[(0x0020, xor_v4([203, 0, 113, 7], 1))]);
    assert!(!on_stun_packet(&b, "203.0.113.30:3478".parse().unwrap()));
    let mut helo = vec![0u8; 33];
    helo[4..8].copy_from_slice(&STUN_COOKIE);
    assert!(!on_stun_packet(&helo, "203.0.113.30:3478".parse().unwrap()));
  }
}

#[allow(dead_code)]
fn _public_address_end() {

}
