use ndata::dataobject::DataObject;
use crate::security::security::users::live_users as users;
use ndata::data::Data;
use crate::peer::service::tcp_connect::tcp_connect;
use std::thread;
use std::collections::HashMap;
use crate::peer::service::exec::exec;
use flowlang::flowlang::system::time::time;
use ndata::dataarray::DataArray;
use flowlang::appserver::fire_event;
use crate::peer::peer::peers::user_to_peer;
use flowlang::datastore::DataStore;
use crate::peer::service::listen::relay;
use crate::peer::service::listen::get_tcp;
use crate::peer::service::listen::get_udp;
use crate::peer::service::listen::get_relay;
use flowlang::blake2b::Blake2b;
use flowlang::flowlang::system::unique_session_id::unique_session_id;
use crate::peer::service::listen::to_hex;
use crate::peer::service::listen::P2PConnection;
use crate::peer::service::listen::P2PStream;
use crate::peer::service::exec::exec_over;
use crate::security::security::init::get_user;
use crate::peer::peer::connect_back::{direct_candidates, attempt_direct, record_seen, seen_for, learn_mappings, parse_targets, my_uuid, link_key};

pub fn execute(_: DataObject) -> DataObject {
    use std::panic;
    let ax = panic::catch_unwind(panic::AssertUnwindSafe(|| {
        maintenance()
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_string("a", &ax);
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

pub fn maintenance() -> String {
let pollx2 = 60000; 

// Kill any connection with no response over 2x poll period
let mut live = Vec::new();
{
  let now = time();
  let pcons = P2PConnection::list();
  for id in pcons {
    let con = P2PConnection::get(id);
    if !con.alive.load(std::sync::atomic::Ordering::SeqCst) || con.last_contact() < now - pollx2 {
      let _x = con.shutdown(&con.uuid, id as i64);
    }
    else { live.push(con.duplicate()); }
  }
}

// Duplicate direct links: when both ends fire at once (the relay-to-direct
// upgrade), two links of the same kind can complete. Both ends rank them by
// link_key - the two round ids ordered by peer id, which each end sees
// identically - and keep the lowest, so they close the same ones without
// exchanging anything. Links whose round ids are not known yet are skipped.
{
  let me = my_uuid();
  let mut groups: HashMap<(String, String), Vec<((u64, u64), i64, P2PConnection)>> = HashMap::new();
  for id in P2PConnection::list() {
    let con = match P2PConnection::try_get(id) { Some(c) => c, None => continue };
    if !con.is_alive() || con.stream.is_relay() { continue; }
    let (mine, theirs) = { let st = con.aead.lock().unwrap(); (st.my_epoch, st.peer_epoch) };
    if let Some(k) = link_key(&me, &con.uuid, mine, theirs) {
      groups.entry((con.uuid.clone(), con.stream.mode())).or_insert_with(Vec::new).push((k, id, con));
    }
  }
  for (_, mut links) in groups {
    if links.len() < 2 { continue; }
    links.sort_by(|a, b| a.0.cmp(&b.0));
    for (_, id, con) in links.into_iter().skip(1) {
      let uuid = con.uuid.clone();
      let _ = con.shutdown(&uuid, id);
    }
  }
}

// Ping every connected user and update user data
// If keepalive but no live connection, connect TCP
// Upgrade relay to UDP
// Upgrade UDP to TCP

let users = users();
let mut ask = DataArray::new();
let salt = unique_session_id();

for (uuid, user) in users.objects(){
  if uuid.len() == 36 {
    let user = user.object();
    
    let mut hasher = Blake2b::new(10);
    hasher.update(salt.as_bytes());
    hasher.update(uuid.as_bytes());
    let res = hasher.finalize();
    let hash = to_hex(&res);
    ask.push_string(&hash);
    
    if get_tcp(user.clone()).is_none() {
      if user.has("keepalive") && Data::as_string(user.get_property("keepalive")) == "true" {
        if user.has("address") && user.has("port") {
          let ipaddr = user.get_string("address");
          let port = Data::as_string(user.get_property("port")).parse::<i64>();
          if port.is_ok() {
            let port = port.unwrap();
            thread::spawn(move || {
              tcp_connect(uuid, ipaddr, port);
            });
          }
        }
      }
    }
  }
}

// Relay selection: at most one relay per peer, decided here in one thread so
// a pass can never open duplicates. Uses each TCP peer's reported links
// (user.peers) from the previous pass.
{
  let mut vias: Vec<String> = Vec::new();
  for (uuid, user) in users.objects() {
    if uuid.len() == 36 && get_tcp(user.object()).is_some() { vias.push(uuid.to_string()); }
  }
  let reaches = |via: &str, target: &str| -> bool {
    if via == target || !users.has(via) { return false; }
    let vu = users.get_object(via);
    if !(vu.has("peers") && vu.get_property("peers").is_object()) { return false; }
    let p = vu.get_object("peers");
    p.has(target) && Data::as_string(p.get_property(target)).starts_with("tcp#")
  };
  for (uuid2, user2) in users.objects() {
    if uuid2.len() != 36 { continue; }
    let user2 = user2.object();
    let mut existing: Vec<String> = Vec::new();
    for c in user2.get_array("connections").objects() {
      if let Data::DInt(conid) = c {
        if let Some(con) = P2PConnection::try_get(conid) {
          if let P2PStream::Relay(ref rs, _) = con.stream {
            if con.is_alive() { existing.push(rs.from.clone()); }
          }
        }
      }
    }
    // A direct link makes every relay redundant.
    if get_tcp(user2.clone()).is_some() || get_udp(user2.clone()).is_some() {
      for via in existing { relay(&via, &uuid2, false); }
      continue;
    }
    // Keep one existing relay (prefer one whose via still reports a TCP link);
    // dead routes clean themselves up via err fwd or the via's TCP shutdown.
    if !existing.is_empty() {
      let keep = existing.iter().find(|v| reaches(v, &uuid2)).cloned().unwrap_or(existing[0].clone());
      for via in existing { if via != keep { relay(&via, &uuid2, false); } }
      continue;
    }
    // Otherwise open one via the lowest-latency qualifying peer.
    let mut best: Option<(i64, String)> = None;
    for via in &vias {
      if !reaches(via, &uuid2) { continue; }
      let vu = users.get_object(via);
      let lat = if vu.has("latency") { Data::as_string(vu.get_property("latency")).parse::<i64>().unwrap_or(i64::MAX) } else { i64::MAX };
      if best.as_ref().map(|(l, _)| lat < *l).unwrap_or(true) { best = Some((lat, via.clone())); }
    }
    if let Some((_, via)) = best { let _ = relay(&via, &uuid2, true); }
  }
}

// Relay-only "Stay connected" peers: try to upgrade to a direct link. Every
// address the peer advertises is tried over UDP and TCP, and the far end is
// asked over the relay to try ours at the same moment (simultaneous attempts
// are what get through NATs that allow it; older peers just answer 404).
// One attempt in flight per peer, backing off 1, 2, 4 ... 30 minutes; a
// direct link clears the state, and relay selection above then drops the
// redundant relay on the next pass.
{
  let mut g = DataStore::globals();
  if !g.has("peer_direct") { g.put_object("peer_direct", DataObject::new()); }
  let mut state = g.get_object("peer_direct");
  let now = time();
  let my_id = my_uuid();
  for (uuid, user) in users.objects() {
    if uuid.len() != 36 { continue; }
    let user = user.object();
    let keep = user.has("keepalive") && Data::as_string(user.get_property("keepalive")) == "true";
    let direct = get_tcp(user.clone()).is_some() || get_udp(user.clone()).is_some();
    if direct || !keep { if state.has(&uuid) { state.remove_property(&uuid); } continue; }
    let relay_con = match get_relay(user.clone()) { Some(c) if c.is_alive() => c, _ => continue };
    if !state.has(&uuid) {
      let mut s = DataObject::new();
      s.put_int("next", 0); s.put_int("fails", 0); s.put_boolean("busy", false);
      state.put_object(&uuid, s);
    }
    let mut st = state.get_object(&uuid);
    // A newly learned UDP mapping for this peer or for us is worth an
    // attempt right away instead of waiting out the backoff.
    let sig = {
      let mut v: Vec<String> = seen_for(&uuid).into_iter().chain(seen_for(&my_id).into_iter())
        .filter_map(|(ip, up)| up.map(|p| format!("{}:{}", ip, p))).collect();
      v.sort(); v.dedup(); v.join(",")
    };
    if !st.get_boolean("busy") && st.has("sig") && st.get_string("sig") != sig { st.put_int("next", 0); }
    st.put_string("sig", &sig);
    if st.get_boolean("busy") || now < st.get_int("next") { continue; }
    st.put_boolean("busy", true);
    let uuid2 = uuid.to_string();
    let state2 = state.clone();
    thread::spawn(move || {
      let mut st = state2.get_object(&uuid2);
      // Any panic inside the attempt still clears "busy" below; otherwise
      // this peer would never be retried until restart.
      let ok = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| match get_user(&uuid2) {
        None => false,
        Some(user) => {
          let mut port = -1;
          for k in ["p2p_port", "p2pport", "port"] {
            if port < 1 && user.has(k) { port = Data::as_string(user.get_property(k)).parse::<i64>().unwrap_or(-1); }
          }
          let addrs = if user.has("addresses") && user.get_property("addresses").is_array() { user.get_array("addresses") } else { DataArray::new() };
          // Where other peers see it first (public address, NAT-mapped UDP
          // port), then its stored and advertised addresses. All are hints:
          // the handshake has to prove the key.
          // First learn where the relaying peer sees both ends over UDP (the
          // real NAT mappings; a router may rewrite our UDP source port).
          if let P2PStream::Relay(ref rs, _) = relay_con.stream { learn_mappings(&rs.from, &uuid2); }
          let seen = seen_for(&uuid2);
          let mut extra: Vec<String> = seen.iter().map(|(ip, _)| ip.clone()).collect();
          if user.has("address") { extra.push(Data::as_string(user.get_property("address"))); }
          let mut cands = direct_candidates(&addrs, &extra);
          cands.truncate(8);
          let mut udp_extra: Vec<(String, i64)> = seen.iter().filter_map(|(ip, up)| up.map(|p| (ip.clone(), p))).collect();
          // Ask the far end to try us while we try it: where peers see us
          // first, then our own interfaces.
          let me = crate::peer::peer::info::info("".to_string(), Data::DNull, Data::DNull);
          if me.has("addresses") && me.has("p2p_port") {
            let my_uuid = DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime").get_string("uuid");
            let mine_seen = seen_for(&my_uuid);
            let mut arr = DataArray::new();
            let mut n = 0;
            for (ip, up) in &mine_seen {
              if let Some(p) = up { if n < 8 { let mut e = DataObject::new(); e.put_string("ip", ip); e.put_int("udp_port", *p); arr.push_object(e); n += 1; } }
            }
            let seen_ips: Vec<String> = mine_seen.iter().map(|(ip, _)| ip.clone()).collect();
            for ip in direct_candidates(&me.get_array("addresses"), &seen_ips) { if n < 8 { arr.push_string(&ip); n += 1; } }
            let mut p = DataObject::new();
            p.put_array("addresses", arr);
            p.put_int("port", Data::as_string(me.get_property("p2p_port")).parse::<i64>().unwrap_or(-1));
            let (u3, user3) = (uuid2.clone(), user.clone());
            // Synchronous: the far end learns its own mapping, starts its
            // attempt and answers with that mapping, so both ends fire at
            // each other's real NAT mapping at about the same moment.
            let r = exec_over(relay_con.duplicate(), &user3, &u3, "peer", "connect_back", p);
            if r.has("data") && r.get_property("data").is_object() {
              let d = r.get_object("data");
              if d.has("mapping") && d.get_property("mapping").is_array() {
                let (_, m) = parse_targets(&d.get_array("mapping"));
                for x in m { if !udp_extra.contains(&x) { udp_extra.push(x); } }
              }
            }
          }
          attempt_direct(&uuid2, &cands, port, &udp_extra)
        }
      })).unwrap_or(false);
      let fails = if ok { 0 } else { st.get_int("fails") + 1 };
      let delay = if ok { 0 } else { std::cmp::min(60000i64 << std::cmp::min(fails - 1, 5), 1_800_000) };
      st.put_int("fails", fails);
      st.put_int("next", time() + delay);
      st.put_boolean("busy", false);
    });
  }
}

// Ask about ourselves too: updated peers then report where they see us
// (our public address and UDP mapping) under "seen". Older peers just find
// no match for the hash.
{
  let my_uuid = DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime").get_string("uuid");
  let mut hasher = Blake2b::new(10);
  hasher.update(salt.as_bytes());
  hasher.update(my_uuid.as_bytes());
  ask.push_string(&to_hex(&hasher.finalize()));
}

let adr = ask.data_ref;
for (uuid, user) in users.objects(){
  if uuid.len() == 36 {
    let mut user = user.object();
    if crate::peer::service::listen::get_best(user.clone()).is_some() {
      user.put_boolean("connected", true);
      let salt = salt.to_owned();
      ask.incr();
      thread::spawn(move || {
        let system = DataStore::globals().get_object("system");
        
        let ask = DataArray::get(adr);
        ask.decr();
        let t1 = time();
        let mut d = DataObject::new();
        d.put_array("uuid", ask);
        d.put_string("salt", &salt);
        let o = exec(user.get_string("id"), "peer".to_string(), "info".to_string(), d);
        if o.get_string("status") == "ok" {
          let o = o.get_object("data");
          let t2 = time();
          let l = t2 - t1;
          user.put_int("latency", l);
          if !user.has("addresses") { user.put_array("addresses", DataArray::new()); }
          let mut addrs = user.get_array("addresses");
          let v = o.get_array("addresses");
          for a in v.objects(){
            addrs.push_unique(a);
          }
          user.put_string("displayname", &o.get_string("name"));
          user.put_string("session_id", &o.get_string("session_id"));
          user.put_int("http_port", o.get_int("http_port"));
          user.put_int("p2p_port", o.get_int("p2p_port"));
          
          let cons = o.get_object("connections");
          user.put_object("peers", cons.clone());
          // Where this peer sees us and the peers we share: hints for direct
          // connection attempts only (see peer.peer.connect_back).
          if o.has("seen") && o.get_property("seen").is_object() { record_seen(&uuid, &o.get_object("seen")); }

          // P-2: a connected, trusted peer vouches for keys we lack. Keyless
          // records get the key pinned; a differing first-contact key is flagged.
          if o.has("keys") && o.get_property("keys").is_object() {
            let _ = crate::peer::peer::peer_key::apply_vouch(&uuid, &o.get_object("keys"));
          }
          
          // Relay selection happens once per pass in the main maintenance
          // thread (see "Relay selection" above), never per info thread.
          let _ = &system;
          
          // Fixme - notify if something changes (latency?)
          fire_event("peer", "UPDATE", user_to_peer(user, uuid));
        }
      });
    }
    else {
      user.put_boolean("connected", false);
      // Fixme - notify if something changes (latency?)
      fire_event("peer", "UPDATE", user_to_peer(user, uuid));
    }
  }
}

"OK".to_string()
}
