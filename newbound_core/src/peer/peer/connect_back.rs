use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use flowlang::datastore::DataStore;
use flowlang::flowlang::system::time::time;
use flowlang::blake2b::Blake2b;
use std::thread;
use std::time::Duration;
use crate::security::security::init::get_user;
use crate::peer::service::listen::{get_tcp, get_udp, get_relay, to_hex, P2PStream};
use crate::peer::service::exec::exec;
use crate::peer::service::tcp_connect::tcp_connect;
use crate::peer::service::udp_connect::udp_connect;
use crate::peer::service::listen_udp::UDPCON;
pub fn execute(o: DataObject) -> DataObject {
    use std::panic;
    for p in ["addresses", "port", "nn_session"] {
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
        let arg_0: DataArray = o.get_array("addresses");
        let arg_1: i64 = o.get_int("port");
        let arg_2: DataObject = o.get_object("nn_session");
        connect_back(arg_0, arg_1, arg_2)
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

pub fn connect_back(addresses: DataArray, port: i64, nn_session: DataObject) -> DataObject {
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
let (cands, mut udp) = parse_targets(&addresses);
// Learn where our relaying peer sees both of us over UDP (the real NAT
// mappings), aim at the caller's, and hand ours back in the answer.
if let Some(user) = get_user(&uuid) {
  if let Some(rc) = get_relay(user) {
    if let P2PStream::Relay(ref rs, _) = rc.stream { learn_mappings(&rs.from, &uuid); }
  }
}
for m in udp_mappings(&uuid) {
  if !udp.contains(&m) && cands.len() + udp.len() < MAX_TARGETS { udp.push(m); }
}
let mut mine = DataArray::new();
for (ip, p) in udp_mappings(&my_uuid()).into_iter().take(4) {
  let mut e = DataObject::new();
  e.put_string("ip", &ip);
  e.put_int("udp_port", p);
  mine.push_object(e);
}
o.put_array("mapping", mine);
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

/// A key for one connection that both of its ends compute identically: the
/// round id (epoch) of the end with the lower peer id, then the other's.
/// Used to agree which duplicate direct link to keep. None until both
/// epochs are known (both ends announced aead2 on this connection).
pub fn link_key(me: &str, peer: &str, my_epoch: u64, peer_epoch: u64) -> Option<(u64, u64)> {
  if my_epoch == 0 || peer_epoch == 0 || me == peer { return None; }
  Some(if me < peer { (my_epoch, peer_epoch) } else { (peer_epoch, my_epoch) })
}

/// This instance's peer id.
pub fn my_uuid() -> String {
  DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime").get_string("uuid")
}

/// A public (internet-routable) IP: routable_ip minus private, shared
/// (CGNAT 100.64/10), benchmarking, reserved and IPv6 ULA ranges. A UDP
/// mapping only helps a peer behind another NAT if it is public.
pub fn is_global(ip: &str) -> bool {
  use std::net::IpAddr;
  let ip: IpAddr = match routable_ip(ip).and_then(|s| s.parse().ok()) { Some(i) => i, None => return false };
  match ip {
    IpAddr::V4(v4) => {
      let o = v4.octets();
      !(v4.is_private() || (o[0] == 100 && (o[1] & 0xc0) == 64) || (o[0] == 198 && (o[1] & 0xfe) == 18) || o[0] == 0 || o[0] >= 240)
    }
    IpAddr::V6(v6) => (v6.segments()[0] & 0xfe00) != 0xfc00,
  }
}

/// Public UDP mappings reported for a peer (or ourselves), newest first.
pub fn udp_mappings(target: &str) -> Vec<(String, i64)> {
  seen_for(target).into_iter().filter_map(|(ip, up)| match up { Some(p) if is_global(&ip) => Some((ip, p)), _ => None }).collect()
}

/// Asks `via` (over our best link to it) where it sees the given peers, and
/// records the answer (record_seen).
fn ask_seen(via: &str, ids: &[String]) {
  let salt = flowlang::rand::secure_id();
  let mut arr = DataArray::new();
  for id in ids {
    let mut h = Blake2b::new(10);
    h.update(salt.as_bytes());
    h.update(id.as_bytes());
    arr.push_string(&to_hex(&h.finalize()));
  }
  let mut p = DataObject::new();
  p.put_array("uuid", arr);
  p.put_string("salt", &salt);
  let r = exec(via.to_string(), "peer".to_string(), "info".to_string(), p);
  if r.has("status") && r.get_string("status") == "ok" && r.has("data") && r.get_property("data").is_object() {
    let d = r.get_object("data");
    if d.has("seen") && d.get_property("seen").is_object() { record_seen(via, &d.get_object("seen")); }
  }
}

/// Before a direct attempt through NATs: learn where the relaying peer `via`
/// sees us and `target`. When no public UDP mapping is known for us yet,
/// first open UDP to via's public address so it can observe one (the STUN
/// step; our router may rewrite the UDP source port, so our own port is not
/// a usable target). Bounded to a few seconds.
pub fn learn_mappings(via: &str, target: &str) {
  let me = my_uuid();
  let ids = [me.clone(), target.to_string()];
  ask_seen(via, &ids);
  if !udp_mappings(&me).is_empty() { return; }
  let user = match get_user(via) { Some(u) => u, None => return };
  let mut port = -1;
  for k in ["p2p_port", "p2pport", "port"] {
    if port < 1 && user.has(k) { port = Data::as_string(user.get_property(k)).parse::<i64>().unwrap_or(-1); }
  }
  if port < 1 || port > 65535 { return; }
  let addrs = if user.has("addresses") && user.get_property("addresses").is_array() { user.get_array("addresses") } else { DataArray::new() };
  let mut extra: Vec<String> = seen_for(via).into_iter().map(|(ip, _)| ip).collect();
  if user.has("address") { extra.push(Data::as_string(user.get_property("address"))); }
  let targets: Vec<String> = direct_candidates(&addrs, &extra).into_iter().filter(|ip| is_global(ip) && udp_can_reach(ip)).take(3).collect();
  if targets.is_empty() { return; }
  for ip in &targets {
    let t = if ip.contains(':') { format!("[{}]", ip) } else { ip.clone() };
    let _ = udp_connect(t, port);
  }
  for _ in 0..12 {
    thread::sleep(Duration::from_millis(250));
    if get_udp(user.clone()).map(|c| c.is_alive()).unwrap_or(false) { break; }
  }
  thread::sleep(Duration::from_millis(500));
  ask_seen(via, &ids);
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
  for waits in [2, 2, 4, 4, 6, 6, 8, 8] {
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
}
