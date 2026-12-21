use ndata::dataobject::DataObject;
use ndata::data::Data;
use ndata::dataarray::DataArray;
use flowlang::flowlang::system::time::time;
use std::thread;
use crate::security::security::init::{get_user, set_user};
use crate::peer::service::listen::get_relay;
use crate::peer::peer::connect_back::{parse_targets, direct_candidates, seen_for, udp_mappings, has_direct, attempt_direct, MAX_TARGETS};
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid", "targets"], || {
        let arg_0: String = o.get_string("uuid");
        let arg_1: Data = o.get_property("targets");
        connect(arg_0, arg_1)
    })
}

pub fn connect(uuid: String, targets: Data) -> DataObject {
let mut o = DataObject::new();
let mut user = match get_user(&uuid) {
  Some(u) => u,
  None => {
    o.put_string("status", "err");
    o.put_string("msg", "Not a known device. Add it first.");
    return o;
  }
};
// Targets: a JSON array of IP strings and/or {ip, udp_port}, as
// connect_back::parse_targets takes it. Over HTTP it arrives as text.
let list: Option<DataArray> = match targets {
  d if d.is_array() => Some(d.array()),
  Data::DString(s) => {
    let t = s.trim().to_string();
    if t.starts_with('[') && t.ends_with(']') {
      match std::panic::catch_unwind(|| DataArray::from_string(&t)) {
        Ok(a) => Some(a),
        Err(_) => {
          o.put_string("status", "err");
          o.put_string("msg", "targets isn't a valid JSON list.");
          return o;
        }
      }
    } else { None }
  }
  _ => None,
};
if let Some(list) = list {
  let (ips, udp) = parse_targets(&list);
  let mut arr = DataArray::new();
  for (ip, p) in &udp { let mut e = DataObject::new(); e.put_string("ip", ip); e.put_int("udp_port", *p); arr.push_object(e); }
  for ip in &ips { arr.push_string(ip); }
  let old = knock_list(&user).to_string();
  if arr.len() > 0 && arr.to_string() != old {
    user.put_array("knock", arr);
    user.put_int("knock_since", time());
    set_user(&uuid, user.clone());
  }
}
o.put_string("status", "ok");
if has_direct(&uuid) {
  o.put_boolean("started", false);
  o.put_string("reason", "already connected");
  return o;
}
let (cands, port, udp) = knock_targets(&uuid, &user);
o.put_int("targets", (cands.len() + udp.len()) as i64);
match start_knock(&uuid, true) {
  Ok(()) => { o.put_boolean("started", true); }
  Err(reason) => { o.put_boolean("started", false); o.put_string("reason", reason); }
}
let _ = port;
o
}

/// Every first-connection attempt for a peer goes through here, from this
/// command or from peer.service.maintenance, so there is never more than one
/// in flight per peer and both follow the same schedule.
struct KnockState { next: i64, late_fails: i64, busy: bool, sig: String, since: i64, linked: bool, tries: i64, last: i64 }
static KNOCK: std::sync::Mutex<Option<std::collections::HashMap<String, KnockState>>> = std::sync::Mutex::new(None);

fn with_state<R>(uuid: &str, f: impl FnOnce(&mut KnockState) -> R) -> R {
  let mut g = KNOCK.lock().unwrap_or_else(|e| e.into_inner());
  let map = g.get_or_insert_with(std::collections::HashMap::new);
  let now = time();
  let st = map.entry(uuid.to_string()).or_insert(KnockState { next: 0, late_fails: 0, busy: false, sig: String::new(), since: now, linked: false, tries: 0, last: 0 });
  f(st)
}

/// The peer's stored knock list. Saved user records come back from their
/// properties file with the list as JSON text, so both forms are accepted.
pub fn knock_list(user: &DataObject) -> DataArray {
  if !user.has("knock") { return DataArray::new(); }
  let v = user.get_property("knock");
  if v.is_array() { return v.array(); }
  let t = Data::as_string(v).trim().to_string();
  if t.starts_with('[') && t.ends_with(']') {
    if let Ok(a) = std::panic::catch_unwind(|| DataArray::from_string(&t)) { return a; }
  }
  DataArray::new()
}

/// How long to wait before the next knock: every 30 s for the first 10
/// minutes after the peer's code was added (or changed, or the link
/// dropped, or this device started), then 1, 2, 4, 8, 15 and 30 minutes.
pub fn knock_delay(elapsed_ms: i64, late_fails: i64) -> i64 {
  if elapsed_ms < 600_000 { return 30_000; }
  let steps = [60_000i64, 120_000, 240_000, 480_000, 900_000, 1_800_000];
  steps[std::cmp::min(std::cmp::max(late_fails, 0), 5) as usize]
}

/// Where to knock: the stored knock list first (a public UDP mapping from a
/// connection code, then IPs), then the peer's other known and reported
/// addresses, as the relay-to-direct upgrade builds them.
pub fn knock_targets(uuid: &str, user: &DataObject) -> (Vec<String>, i64, Vec<(String, i64)>) {
  let mut port = -1;
  for k in ["p2p_port", "p2pport", "port"] {
    if port < 1 && user.has(k) { port = Data::as_string(user.get_property(k)).parse::<i64>().unwrap_or(-1); }
  }
  let knock = knock_list(user);
  let (ips, mut udp) = parse_targets(&knock);
  let addrs = if user.has("addresses") && user.get_property("addresses").is_array() { user.get_array("addresses") } else { DataArray::new() };
  let mut extra: Vec<String> = ips.clone();
  for (ip, _) in seen_for(uuid) { extra.push(ip); }
  if user.has("address") { extra.push(Data::as_string(user.get_property("address"))); }
  let mut cands = direct_candidates(&addrs, &extra);
  cands.truncate(MAX_TARGETS);
  for m in udp_mappings(uuid) { if !udp.contains(&m) && udp.len() < MAX_TARGETS { udp.push(m); } }
  (cands, port, udp)
}

/// Starts one knock attempt in a thread unless one is running, or (when not
/// `now`) unless the schedule says it isn't time yet.
pub fn start_knock(uuid: &str, now_please: bool) -> Result<(), &'static str> {
  // The P2P UDP socket opens a few seconds after start; listen_udp sets
  // session_pubkey once it runs. Knocking before that would touch a socket
  // that isn't there yet.
  if !flowlang::datastore::DataStore::globals().get_object("system").has("session_pubkey") { return Err("P2P UDP isn't running yet"); }
  let t = time();
  let ok = with_state(uuid, |st| {
    if st.busy { return Err("already trying"); }
    if !now_please && t < st.next { return Err("not yet"); }
    st.busy = true;
    st.tries += 1;
    st.last = t;
    Ok(())
  });
  ok?;
  let id = uuid.to_string();
  thread::spawn(move || {
    let up = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| match get_user(&id) {
      None => false,
      Some(user) => {
        let (cands, port, udp) = knock_targets(&id, &user);
        attempt_direct(&id, &cands, port, &udp)
      }
    })).unwrap_or(false);
    with_state(&id, |st| {
      let elapsed = time() - st.since;
      if up { st.late_fails = 0; } else if elapsed >= 600_000 { st.late_fails += 1; }
      st.next = time() + knock_delay(elapsed, st.late_fails);
      st.busy = false;
    });
  });
  Ok(())
}

/// One maintenance pass for one peer: knock when it is a "Stay connected"
/// peer with a knock list (added by code or address) and no link at all -
/// no TCP, no UDP, no relay (relayed peers have the relay-to-direct
/// upgrade). A dropped link or a changed knock list restarts the 30 s phase.
pub fn maintain(uuid: &str, user: &DataObject) {
  let keep = user.has("keepalive") && Data::as_string(user.get_property("keepalive")) == "true";
  let knock = knock_list(user);
  if !keep || knock.len() == 0 { return; }
  let linked = has_direct(uuid) || get_relay(user.clone()).map(|c| c.is_alive()).unwrap_or(false);
  let sig = knock.to_string();
  let go = with_state(uuid, |st| {
    let t = time();
    if st.sig != sig { st.sig = sig.clone(); st.since = t; st.late_fails = 0; st.next = 0; st.tries = 0; }
    if linked { st.linked = true; return false; }
    if st.linked { st.linked = false; st.since = t; st.late_fails = 0; st.next = 0; }
    true
  });
  if go { let _ = start_knock(uuid, false); }
}

/// What the knock schedule looks like for a peer: {busy, tries,
/// last_ms_ago, next_in_ms, since_ms, late_fails}; empty when the peer has
/// none. peer.peer.peers adds it to the peer's record as knock_state.
pub fn knock_status(uuid: &str) -> DataObject {
  let mut o = DataObject::new();
  let g = KNOCK.lock().unwrap_or_else(|e| e.into_inner());
  if let Some(map) = g.as_ref() {
    if let Some(st) = map.get(uuid) {
      let t = time();
      o.put_boolean("busy", st.busy);
      o.put_int("tries", st.tries);
      o.put_int("last_ms_ago", if st.last > 0 { t - st.last } else { -1 });
      o.put_int("next_in_ms", std::cmp::max(st.next - t, 0));
      o.put_int("since_ms", t - st.since);
      o.put_int("late_fails", st.late_fails);
    }
  }
  o
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn knock_list_both_forms() {
    static INIT_TEST_DATA: std::sync::Once = std::sync::Once::new();
    INIT_TEST_DATA.call_once(|| { DataObject::init(); DataArray::init(); ndata::databytes::DataBytes::init(); });
    let mut u = DataObject::new();
    assert_eq!(knock_list(&u).len(), 0);
    u.put_string("knock", "[\"203.0.113.10\",{\"ip\":\"203.0.113.10\",\"udp_port\":4000}]");
    assert_eq!(knock_list(&u).len(), 2);
    let mut a = DataArray::new(); a.push_string("203.0.113.20");
    u.put_array("knock", a);
    assert_eq!(knock_list(&u).len(), 1);
    u.put_string("knock", "not a list");
    assert_eq!(knock_list(&u).len(), 0);
  }

  #[test]
  fn schedule() {
    assert_eq!(knock_delay(0, 0), 30_000);
    assert_eq!(knock_delay(9 * 60_000, 3), 30_000);
    assert_eq!(knock_delay(11 * 60_000, 0), 60_000);
    assert_eq!(knock_delay(11 * 60_000, 1), 120_000);
    assert_eq!(knock_delay(11 * 60_000, 4), 900_000);
    assert_eq!(knock_delay(11 * 60_000, 5), 1_800_000);
    assert_eq!(knock_delay(11 * 60_000, 50), 1_800_000);
    assert_eq!(knock_delay(11 * 60_000, -1), 60_000);
  }
}

#[allow(dead_code)]
fn _connect_end() {

}
