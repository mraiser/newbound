let mut o = DataObject::new();
// The caller is the authenticated peer on this P2P session - never a
// parameter - so a peer can only ask for connections to itself.
let uuid = if nn_session.has("username") { Data::as_string(nn_session.get_property("username")) } else { "".to_string() };
if uuid.len() != 36 || get_user(&uuid).is_none() {
  o.put_string("status", "err");
  o.put_string("msg", "connect_back is only available to an authenticated peer");
  return o;
}
o.put_string("status", "ok");
if has_direct(&uuid) {
  o.put_boolean("started", false);
  o.put_string("reason", "already connected directly");
  return o;
}
// At most one request per peer per minute.
let mut g = DataStore::globals();
if !g.has("peer_connect_back") { g.put_object("peer_connect_back", DataObject::new()); }
let mut seen = g.get_object("peer_connect_back");
let now = time();
if seen.has(&uuid) && now - seen.get_int(&uuid) < 60000 {
  o.put_boolean("started", false);
  o.put_string("reason", "rate limited");
  return o;
}
seen.put_int(&uuid, now);
if port < 1 || port > 65535 {
  o.put_boolean("started", false);
  o.put_string("reason", "bad port");
  return o;
}
let mut cands = direct_candidates(&addresses, &[]);
cands.truncate(8);
o.put_int("candidates", cands.len() as i64);
o.put_boolean("started", !cands.is_empty());
if !cands.is_empty() {
  thread::spawn(move || { attempt_direct(&uuid, &cands, port); });
}
o
}

/// Usable direct-connection targets from a peer's advertised addresses plus
/// any extras: IP literals only, minus loopback, unspecified, multicast,
/// broadcast and link-local (which need an interface scope we do not have).
pub fn direct_candidates(addresses: &DataArray, extra: &[String]) -> Vec<String> {
  use std::net::IpAddr;
  let mut raw: Vec<String> = extra.to_vec();
  for a in addresses.objects() { raw.push(Data::as_string(a)); }
  let mut out: Vec<String> = Vec::new();
  for s in raw {
    let s = s.trim().trim_start_matches('[').trim_end_matches(']').to_string();
    let ip: IpAddr = match s.parse() { Ok(ip) => ip, Err(_) => continue };
    let bad = ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || match ip {
      IpAddr::V4(v4) => v4.is_link_local() || v4.is_broadcast(),
      IpAddr::V6(v6) => (v6.segments()[0] & 0xffc0) == 0xfe80,
    };
    if !bad && !out.contains(&s) { out.push(s); }
  }
  out
}

/// True when the peer has a live TCP or UDP connection.
pub fn has_direct(uuid: &str) -> bool {
  match get_user(uuid) {
    Some(u) => get_tcp(u.clone()).map(|c| c.is_alive()).unwrap_or(false) || get_udp(u).map(|c| c.is_alive()).unwrap_or(false),
    None => false,
  }
}

/// Tries to open a direct connection to the peer at each candidate address:
/// one UDP HELO to every candidate first (cheap, never blocks; the handshake
/// completes in the UDP listener), then TCP to each in turn (10 s connect
/// timeout each). Both handshakes authenticate the peer's key, so a wrong
/// address can never produce a connection to anyone else. Returns true once
/// a direct link is up.
pub fn attempt_direct(uuid: &str, candidates: &[String], port: i64) -> bool {
  if port < 1 || port > 65535 || candidates.is_empty() { return has_direct(uuid); }
  for ip in candidates {
    let target = if ip.contains(':') { format!("[{}]", ip) } else { ip.clone() };
    let _ = udp_connect(target, port);
  }
  for _ in 0..6 {
    thread::sleep(Duration::from_millis(250));
    if has_direct(uuid) { return true; }
  }
  for ip in candidates {
    if has_direct(uuid) { return true; }
    if tcp_connect(uuid.to_string(), ip.clone(), port) { return true; }
  }
  has_direct(uuid)