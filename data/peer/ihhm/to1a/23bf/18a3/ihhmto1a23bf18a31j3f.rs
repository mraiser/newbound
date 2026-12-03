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
// At most one request per peer per minute: addresses are only hints, but
// nobody gets to make us dial arbitrary lists in a loop.
let mut g = DataStore::globals();
if !g.has("peer_connect_back") { g.put_object("peer_connect_back", DataObject::new()); }
let mut recent = g.get_object("peer_connect_back");
let now = time();
if recent.has(&uuid) && now - recent.get_int(&uuid) < 60000 {
  o.put_boolean("started", false);
  o.put_string("reason", "rate limited");
  return o;
}
recent.put_int(&uuid, now);
if port < 1 || port > 65535 {
  o.put_boolean("started", false);
  o.put_string("reason", "bad port");
  return o;
}
let (cands, udp) = parse_targets(&addresses);
let total = cands.len() + udp.len();
o.put_int("candidates", total as i64);
o.put_boolean("started", total > 0);
if total > 0 {
  thread::spawn(move || { attempt_direct(&uuid, &cands, port, &udp); });
}
o
}

/// Most direct-connection targets taken from one list or request.
pub const MAX_TARGETS: usize = 8;
/// Reported addresses kept per peer, and how long they stay usable.
const SEEN_PER_PEER: usize = 4;
const SEEN_TTL_MS: i64 = 600_000;

/// A usable direct-connection IP: an IP literal (IPv4-mapped IPv6 becomes
/// IPv4) that is not loopback, unspecified, multicast, broadcast or
/// link-local (link-local needs an interface scope we do not have).
pub fn routable_ip(s: &str) -> Option<String> {
  use std::net::IpAddr;
  let s = s.trim().trim_start_matches('[').trim_end_matches(']');
  let mut ip: IpAddr = s.parse().ok()?;
  if let IpAddr::V6(v6) = ip { if let Some(v4) = v6.to_ipv4_mapped() { ip = IpAddr::V4(v4); } }
  let bad = ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || match ip {
    IpAddr::V4(v4) => v4.is_link_local() || v4.is_broadcast(),
    IpAddr::V6(v6) => (v6.segments()[0] & 0xffc0) == 0xfe80,
  };
  if bad { None } else { Some(ip.to_string()) }
}

/// Usable direct-connection IPs from extras then advertised addresses, in
/// order, without duplicates.
pub fn direct_candidates(addresses: &DataArray, extra: &[String]) -> Vec<String> {
  let mut raw: Vec<String> = extra.to_vec();
  for a in addresses.objects() { raw.push(Data::as_string(a)); }
  let mut out: Vec<String> = Vec::new();
  for s in raw {
    if let Some(ip) = routable_ip(&s) { if !out.contains(&ip) { out.push(ip); } }
  }
  out
}

/// A connect_back address list: each entry is an IP string (tried over UDP
/// and TCP at the request's port) or {ip, udp_port} (an observed UDP
/// mapping, tried over UDP at that port). Invalid entries are dropped; at
/// most MAX_TARGETS are kept, in order.
pub fn parse_targets(addresses: &DataArray) -> (Vec<String>, Vec<(String, i64)>) {
  let mut ips: Vec<String> = Vec::new();
  let mut udp: Vec<(String, i64)> = Vec::new();
  for a in addresses.objects() {
    if ips.len() + udp.len() >= MAX_TARGETS { break; }
    if a.is_object() {
      let e = a.object();
      if !e.has("ip") || !e.has("udp_port") { continue; }
      let ip = match routable_ip(&Data::as_string(e.get_property("ip"))) { Some(ip) => ip, None => continue };
      let p = Data::as_string(e.get_property("udp_port")).parse::<i64>().unwrap_or(0);
      if p < 1 || p > 65535 { continue; }
      if !udp.contains(&(ip.clone(), p)) { udp.push((ip, p)); }
    } else if let Some(ip) = routable_ip(&Data::as_string(a)) {
      if !ips.contains(&ip) { ips.push(ip); }
    }
  }
  (ips, udp)
}

/// Whether our P2P UDP socket can send to this IP: an IPv4-bound socket
/// reaches IPv4 only; an IPv6 socket may be dual-stack, so it tries both
/// (a failed send is harmless).
pub fn udp_can_reach(ip: &str) -> bool {
  let target_v4 = !ip.contains(':');
  match UDPCON.lock().local_addr() {
    Ok(local) => if local.is_ipv4() { target_v4 } else { true },
    Err(_) => false,
  }
}

/// True when the peer has a live TCP or UDP connection.
pub fn has_direct(uuid: &str) -> bool {
  match get_user(uuid) {
    Some(u) => get_tcp(u.clone()).map(|c| c.is_alive()).unwrap_or(false) || get_udp(u).map(|c| c.is_alive()).unwrap_or(false),
    None => false,
  }
}

/// Tries to open a direct connection to the peer: UDP HELO to every target
/// (each candidate IP at `port`, plus each observed UDP mapping) in a few
/// rounds, so packets from both ends cross while each NAT holds an outbound
/// mapping; then TCP to each candidate IP in turn (10 s timeout each). The
/// handshakes prove the peer's key, so a wrong or false address only costs a
/// failed attempt. Returns true once a direct link is up.
pub fn attempt_direct(uuid: &str, candidates: &[String], port: i64, udp_extra: &[(String, i64)]) -> bool {
  let port_ok = port >= 1 && port <= 65535;
  let mut targets: Vec<(String, i64)> = udp_extra.to_vec();
  if port_ok { for ip in candidates { if !targets.contains(&(ip.clone(), port)) { targets.push((ip.clone(), port)); } } }
  if targets.is_empty() { return has_direct(uuid); }
  // Only targets our UDP socket can reach: an IPv4-bound socket cannot send
  // to IPv6 (EAFNOSUPPORT). TCP below still tries every candidate.
  targets.retain(|(ip, _)| udp_can_reach(ip));
  for waits in [2, 2, 4, 6] {
    if targets.is_empty() { break; }
    for (ip, p) in &targets {
      let t = if ip.contains(':') { format!("[{}]", ip) } else { ip.clone() };
      let _ = udp_connect(t, *p);
    }
    for _ in 0..waits {
      thread::sleep(Duration::from_millis(250));
      if has_direct(uuid) { return true; }
    }
  }
  if port_ok {
    for ip in candidates {
      if has_direct(uuid) { return true; }
      if tcp_connect(uuid.to_string(), ip.clone(), port) { return true; }
    }
  }
  has_direct(uuid)
}

/// Records where `reporter` sees other peers (the `seen` map from its
/// peer.peer.info answer): {target: {ip, udp_port?, age_ms}}. Only peers we
/// know, or ourselves, are kept; addresses must be routable and recent; each
/// target keeps one entry per reporter and its 4 newest overall, for 10
/// minutes. These are hints for attempt_direct only - never written into a
/// user's address or addresses.
pub fn record_seen(reporter: &str, seen: &DataObject) {
  let system = DataStore::globals().get_object("system");
  let me = system.get_object("apps").get_object("app").get_object("runtime").get_string("uuid");
  let users = system.get_object("users");
  let mut g = DataStore::globals();
  if !g.has("peer_seen") { g.put_object("peer_seen", DataObject::new()); }
  let mut all = g.get_object("peer_seen");
  let now = time();
  for (target, v) in seen.objects() {
    if target.len() != 36 || target.as_str() == reporter { continue; }
    if target != me && !users.has(&target) { continue; }
    if !v.is_object() { continue; }
    let v = v.object();
    if !v.has("ip") { continue; }
    let ip = match routable_ip(&Data::as_string(v.get_property("ip"))) { Some(ip) => ip, None => continue };
    let age = if v.has("age_ms") { Data::as_string(v.get_property("age_ms")).parse::<i64>().unwrap_or(-1) } else { 0 };
    if age < 0 || age > 120_000 { continue; }
    let mut e = DataObject::new();
    e.put_string("ip", &ip);
    if v.has("udp_port") {
      let p = Data::as_string(v.get_property("udp_port")).parse::<i64>().unwrap_or(0);
      if p >= 1 && p <= 65535 { e.put_int("udp_port", p); }
    }
    e.put_string("by", reporter);
    e.put_int("time", now - age);
    if !all.has(&target) { all.put_object(&target, DataObject::new()); }
    let mut per = all.get_object(&target);
    per.put_object(reporter, e);
    prune_seen(&mut per, now);
  }
}

fn prune_seen(per: &mut DataObject, now: i64) {
  let mut live: Vec<(String, i64)> = Vec::new();
  for (k, v) in per.objects() {
    let t = if v.is_object() && v.object().has("time") { v.object().get_int("time") } else { 0 };
    if now - t > SEEN_TTL_MS { per.remove_property(&k); } else { live.push((k.to_string(), t)); }
  }
  live.sort_by(|a, b| b.1.cmp(&a.1));
  for (k, _) in live.iter().skip(SEEN_PER_PEER) { per.remove_property(k); }
}

/// Recent reported addresses for a peer (or ourselves), newest first:
/// (ip, observed UDP port if any).
pub fn seen_for(target: &str) -> Vec<(String, Option<i64>)> {
  let g = DataStore::globals();
  if !g.has("peer_seen") { return Vec::new(); }
  let all = g.get_object("peer_seen");
  if !all.has(target) { return Vec::new(); }
  let mut per = all.get_object(target);
  prune_seen(&mut per, time());
  let mut rows: Vec<(i64, String, Option<i64>)> = Vec::new();
  for (_, v) in per.objects() {
    if !v.is_object() { continue; }
    let v = v.object();
    let up = if v.has("udp_port") { Some(v.get_int("udp_port")) } else { None };
    rows.push((v.get_int("time"), v.get_string("ip"), up));
  }
  rows.sort_by(|a, b| b.0.cmp(&a.0));
  let mut out: Vec<(String, Option<i64>)> = Vec::new();
  for (_, ip, up) in rows { if !out.contains(&(ip.clone(), up)) { out.push((ip, up)); } }
  out