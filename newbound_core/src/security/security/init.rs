use ndata::dataobject::DataObject;
use std::thread;
use std::fs;
use core::time::Duration;
use flowlang::datastore::DataStore;
use flowlang::flowlang::system::time::time;
use flowlang::appserver::fire_event;
use ndata::dataarray::DataArray;
use ndata::data::Data;
use flowlang::flowlang::object::index_of::index_of;
use flowlang::command::Command;
use flowlang::flowlang::file::write_properties::write_properties;
use std::fs::create_dir_all;
use flowlang::flowlang::system::unique_session_id::unique_session_id;
use flowlang::flowlang::file::read_properties::read_properties;
use std::collections::HashMap;
use std::sync::Mutex;
use std::sync::OnceLock;
use std::time::Instant;
use std::net::IpAddr;
use std::net::SocketAddr;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        init()
    })
}

pub fn init() -> DataObject {
  load_users();

  thread::spawn(move || {
    let mut system = DataStore::globals().get_object("system");
    system.put_boolean("security_ready", true);
    
    // Check sessions
    let dur = Duration::from_millis(5000);
    let mut sessions = system.get_object("sessions");
    let sessiontimeoutmillis = system.get_object("config").get_int("sessiontimeoutmillis");

    while system.get_boolean("running") {
      let expired = time() - sessiontimeoutmillis; 
      for (k,v) in sessions.objects() {
        let v = v.object();
        let expire = v.get_int("expire");
        if expire < expired {
          println!("Session expired {} {} {}", k, v.get_string("username"), v.get_object("user").get_string("displayname"));
          sessions.remove_property(&k);
          fire_event("app", "SESSION_EXPIRE", v);
        }
      }
      thread::sleep(dur);
    }
  });

  DataObject::new()
}

pub fn check_auth(lib:&str, id:&str, session_id:&str, write:bool) -> bool {
  let store = DataStore::new();
  let system = DataStore::globals().get_object("system");
  
  if !system.get_object("config").get_boolean("security") { 
    return true; 
  }
  
  // An uninstalled library has no entry in system.libraries: deny, don't panic.
  let libraries = system.get_object("libraries");
  if !libraries.has(lib) { return false; }
  let libdata = libraries.get_object(lib);
  let libgroups = libdata.get_array("readers");
  
  let which;
  if write { which = "writers"; }
  else { which = "readers"; }
  
  let ogroups;
  if !store.get_data_file(lib, id).exists() {
    ogroups = libgroups.clone();
  }
  else {
    let data = store.get_data(lib, id);
    if data.has(which) { ogroups = data.get_array(which); }
    else { ogroups = DataArray::new(); }
  }
  
  let lg = Data::DArray(libgroups.data_ref);
  let og = Data::DArray(ogroups.data_ref);
    
  if index_of(lg.clone(), Data::DString("anonymous".to_string())) != -1 {
    if index_of(og.clone(), Data::DString("anonymous".to_string())) != -1 {
      return true;
    }
  }

  let sessions = system.get_object("sessions");
  let groups;
  if sessions.has(session_id) {
    let session = sessions.get_object(session_id);
    let user = session.get_object("user");
    groups = user.get_array("groups");
  }
  else { groups = DataArray::new(); }
  
  if index_of(Data::DArray(groups.data_ref), Data::DString("admin".to_string())) != -1 {
    return true;
  }
  
  for g in groups.objects() {
    if index_of(lg.clone(), g.clone()) != -1 {
      if index_of(og.clone(), g.clone()) != -1 {
        return true;
      }
    }
  }
    
  false
}

pub fn check_security(command:&Command, session_id:&str) -> bool {
//  println!("session id: {}", session_id);
  let system = DataStore::globals().get_object("system");
  
  if !system.get_object("config").get_boolean("security") { 
    return true; 
  }
    
  let libraries = system.get_object("libraries");
  if !libraries.has(&command.lib) { return false; }
  let lib = libraries.get_object(&command.lib);
  
  let libgroups = lib.get_property("readers");
  let cmdgroups = &command.readers;
  if index_of(libgroups.clone(), Data::DString("anonymous".to_string())) != -1 {
    if cmdgroups.iter().position(|r| r == "anonymous").is_some() {
      return true;
    }
  }
  
  let sessions = system.get_object("sessions");
  let groups;
  if sessions.has(session_id) {
    let session = sessions.get_object(session_id);
    let user = session.get_object("user");
    groups = user.get_array("groups");
  }
  else { groups = DataArray::new(); }
  
  if index_of(Data::DArray(groups.data_ref), Data::DString("admin".to_string())) != -1 {
    return true;
  }
  
  for g in groups.objects() {
    if index_of(libgroups.clone(), Data::DString("anonymous".to_string())) != -1 || index_of(libgroups.clone(), g.clone()) != -1 {
      if cmdgroups.iter().position(|r| r == &(g.string())).is_some() {
        return true;
      }
    }
  }
    
  false
}

// Logs a session in. For callers with no client address (the desktop's own
// auto-login): wrong tries are counted under the address "unknown".
pub fn log_in(sessionid:&str, username:&str, password:&str) -> bool {
  log_in_from(sessionid, username, password, "unknown").is_ok()
}

// Logs a session in for a try that came from `addr` (see check_password).
// Err(0) = wrong name or password; Err(ms) = refused without checking the
// password, because an answer for this name and address is being held back
// for that many more milliseconds.
pub fn log_in_from(sessionid:&str, username:&str, password:&str, addr:&str) -> Result<(), i64> {
  let mut e = DataObject::new();
  e.put_string("user", username);
  e.put_string("sessionid", sessionid);
  e.put_string("address", &login_addr(addr));
  match check_password(username, password, addr) {
    Ok(user) => {
      let system = DataStore::globals().get_object("system");
      let sessions = system.get_object("sessions");
      let mut session = sessions.get_object(sessionid);
      session.put_string("username", username);
      session.put_object("user", user);

      fire_event("security", "LOGIN", e);
      Ok(())
    }
    Err(wait) => {
      if wait > 0 { e.put_int("wait_ms", wait); }
      fire_event("security", "LOGIN_FAIL", e);
      Err(wait)
    }
  }
}

// ---------------------------------------------------------------------------
// Slowing down repeated wrong logins. THE one place a password is compared:
// log_in_from and the HTTP Basic check (app.service.init basic_session) both
// come through check_password.
//
// Wrong tries are counted per user name AND client address together (with
// the name alone, anyone could keep the real admin waiting). The first
// LOGIN_FREE_TRIES wrong tries answer at once, for typos. After that the
// wrong answer is held back 1 s, 2 s, 4 s ... up to LOGIN_MAX_DELAY_MS. While
// an answer is held back, other tries for the same name and address are
// refused without checking the password - every request has its own thread,
// so a sleep alone would let 100 tries wait side by side. A right password
// clears the count, and so do LOGIN_QUIET_MS without a wrong try. Unknown
// user names are counted and delayed the same way, so the timing does not
// show which names exist.
//
// Limits: the count is in memory (a restart clears it); behind a reverse
// proxy every client has the proxy's address, so the count is then per name.
// ---------------------------------------------------------------------------
pub const LOGIN_FREE_TRIES: u32 = 3;
pub const LOGIN_MAX_DELAY_MS: i64 = 30_000;
pub const LOGIN_QUIET_MS: i64 = 15 * 60 * 1000;
pub const LOGIN_MAX_KEYS: usize = 4096;

pub struct LoginTries {
  pub fails: u32,       // wrong tries since the last right one
  pub last: i64,        // when the last wrong try was checked (ms)
  pub held_until: i64,  // tries before this moment are refused unchecked (ms)
}

fn login_table() -> &'static Mutex<HashMap<String, LoginTries>> {
  static TABLE: OnceLock<Mutex<HashMap<String, LoginTries>>> = OnceLock::new();
  TABLE.get_or_init(|| Mutex::new(HashMap::new()))
}

// Milliseconds on a clock that never jumps (the wall clock can be set back,
// which would hold a name for as long as the jump).
fn login_now() -> i64 {
  static START: OnceLock<Instant> = OnceLock::new();
  START.get_or_init(Instant::now).elapsed().as_millis() as i64
}

// How long the answer to the Nth wrong try in a row is held back.
pub fn login_delay_ms(fails:u32) -> i64 {
  if fails <= LOGIN_FREE_TRIES { return 0; }
  let n = (fails - LOGIN_FREE_TRIES - 1).min(20);
  (1000i64 << n).min(LOGIN_MAX_DELAY_MS)
}

// The part of a client address wrong tries are counted by: the IP without
// its port; an IPv6 address by its /64 (one client owns the whole /64 and
// could use a new address for every try); an IPv4-mapped IPv6 address as
// IPv4. Text that is not an address (peer:<uuid>, user:<id>, unknown) is
// kept, without control characters and at most 80 characters.
pub fn login_addr(loc:&str) -> String {
  let s = loc.trim();
  let ip: Option<IpAddr> = match s.parse::<SocketAddr>() {
    Ok(a) => Some(a.ip()),
    Err(_) => s.trim_start_matches('[').trim_end_matches(']').parse::<IpAddr>().ok(),
  };
  match ip {
    Some(IpAddr::V4(v4)) => v4.to_string(),
    Some(IpAddr::V6(v6)) => {
      if let Some(v4) = v6.to_ipv4_mapped() { return v4.to_string(); }
      let g = v6.segments();
      format!("{:x}:{:x}:{:x}:{:x}::/64", g[0], g[1], g[2], g[3])
    }
    None => {
      let t: String = clean_text(s).chars().take(80).collect();
      if t.is_empty() { "unknown".to_string() } else { t }
    }
  }
}

// The counter key for a name and an address. The name is cut at 128
// characters so a try cannot store an arbitrarily long key.
pub fn login_key(username:&str, addr:&str) -> String {
  let name: String = username.chars().take(128).collect();
  format!("{}|{}", login_addr(addr), name)
}

// Makes room in a full table: drops everything quiet for LOGIN_QUIET_MS, and
// when that frees nothing, the entry with the oldest wrong try (one that is
// not holding an answer back, when there is one).
pub fn login_prune(map:&mut HashMap<String, LoginTries>, now:i64) {
  map.retain(|_, t| now - t.last <= LOGIN_QUIET_MS);
  if map.len() < LOGIN_MAX_KEYS { return; }
  let mut victim: Option<(bool, i64, String)> = None;
  for (k, t) in map.iter() {
    let cand = (now < t.held_until, t.last);
    let better = match &victim { None => true, Some((h, l, _)) => cand < (*h, *l) };
    if better { victim = Some((cand.0, cand.1, k.clone())); }
  }
  if let Some((_, _, k)) = victim { map.remove(&k); }
}

// One try against a counter table, at time `now` (ms). `check` compares the
// password; it runs only when the try is not refused. Returns
// (ok, delay_ms, wait_ms): ok = right password (the count is cleared);
// delay_ms = how long the caller must hold this wrong answer back;
// wait_ms > 0 = refused unchecked, an earlier answer is held that much longer.
// The caller holds the table's lock for the whole call, so tries sent at the
// same time are judged one after the other. Pure apart from `check`.
pub fn login_try<F: FnOnce() -> bool>(map:&mut HashMap<String, LoginTries>, key:&str, now:i64, check:F) -> (bool, i64, i64) {
  let state = map.get(key).map(|t| (t.last, t.held_until));
  if let Some((last, held_until)) = state {
    if now - last > LOGIN_QUIET_MS { map.remove(key); }
    else if now < held_until { return (false, 0, held_until - now); }
  }
  if check() {
    map.remove(key);
    return (true, 0, 0);
  }
  if !map.contains_key(key) && map.len() >= LOGIN_MAX_KEYS { login_prune(map, now); }
  let t = map.entry(key.to_string()).or_insert(LoginTries { fails: 0, last: now, held_until: now });
  t.fails = t.fails.saturating_add(1);
  t.last = now;
  let delay = login_delay_ms(t.fails);
  t.held_until = now + delay;
  (false, delay, 0)
}

// Compares two texts in time that depends on the length of `given` only, not
// on where they first differ.
pub fn same_text(stored:&str, given:&str) -> bool {
  let a = stored.as_bytes();
  let b = given.as_bytes();
  let mut diff: u8 = if a.len() == b.len() { 0 } else { 1 };
  for i in 0..b.len() {
    let x = if a.is_empty() { 0 } else { a[i % a.len()] };
    diff |= x ^ b[i];
  }
  diff == 0
}

// Checks a user's password for a try that came from `addr` (a client address
// such as nn-userlocation, or a label like peer:<uuid>). Ok(user record) when
// it is right. Err(0) when the name or password is wrong - returned only
// after the delay for this name and address has passed, so THIS CALL CAN
// BLOCK for up to LOGIN_MAX_DELAY_MS. Err(ms) when the try was refused
// without checking, because an earlier wrong answer is still held back.
pub fn check_password(username:&str, password:&str, addr:&str) -> Result<DataObject, i64> {
  let key = login_key(username, addr);
  let mut found: Option<DataObject> = None;
  let (ok, delay, wait) = {
    let mut map = login_table().lock().unwrap_or_else(|p| p.into_inner());
    login_try(&mut map, &key, login_now(), || {
      match get_user(username) {
        Some(u) => {
          let ok = u.has("password") && same_text(&Data::as_string(u.get_property("password")), password);
          if ok { found = Some(u); }
          ok
        }
        None => {
          // the same work as for a known name
          let _ = same_text("00000000000000000000000000000000", password);
          false
        }
      }
    })
  };
  if ok { if let Some(u) = found { return Ok(u); } }
  if wait > 0 { return Err(wait); }
  if delay > 0 { thread::sleep(Duration::from_millis(delay as u64)); }
  Err(0)
}

pub fn get_user(username:&str) -> Option<DataObject> {
  let system = DataStore::globals().get_object("system");
  if system.get_object("config").get_boolean("security") { 
    let users = system.get_object("users");
    if users.has(username) {
      return Some(users.get_object(username));
    }
  }
  None
}

// Deletes a user: true when the user was on record and is gone, file included.
pub fn delete_user(username:&str) -> bool{
  let (found, file_gone, _ended) = remove_user(username);
  found && file_gone
}

// Deletes a user and ends their sessions. Returns (found, file_gone, ended):
// found = the user was on record (and is now out of system.users);
// file_gone = users/<id>.properties no longer exists (when false the user
// comes back at the next start); ended = how many sessions were ended.
// Nothing here refuses: the user's own account and the last admin are
// deleted like any other (the Security page warns; see deleteuser's desc).
pub fn remove_user(username:&str) -> (bool, bool, usize) {
  let system = DataStore::globals().get_object("system");
  if !system.get_object("config").get_boolean("security") { return (false, false, 0); }
  if !system.has("users") { return (false, false, 0); }
  let mut users = system.get_object("users");
  if !users.has(username) { return (false, false, 0); }
  users.remove_property(username);
  let root = DataStore::new().root.parent().unwrap().join("users");
  let propfile = root.join(&(username.to_owned()+".properties"));
  let file_gone = fs::remove_file(&propfile).is_ok() || !propfile.exists();

  // A session keeps its own handle to the user record, so without this a
  // deleted admin would keep admin access for as long as the session lives.
  let mut ended = 0;
  if system.has("sessions") {
    let mut sessions = system.get_object("sessions");
    let mut basic = if system.has("basic_sessions") { system.get_object("basic_sessions") } else { DataObject::new() };
    for s in end_sessions(&mut sessions, &mut basic, username) {
      ended += 1;
      println!("Session ended, user deleted {}", username);
      // As the sweeper does for an expired session: peer.service.session_expire
      // closes a deleted device's connections on this event.
      fire_event("app", "SESSION_EXPIRE", s);
    }
  }
  (true, file_gone, ended)
}

// Removes every session of `username` from `sessions` and the user's entry
// from `basic` (system.basic_sessions: user -> session id). Returns the
// removed sessions. Kept: a session that never expires (expire i64::MAX) -
// those are made only by admin_session for a caller that is local by
// construction (newbound mcp, the desktop window), not by a login. Pure: no
// globals, no events (regression: security.security.test_delete_user).
pub fn end_sessions(sessions:&mut DataObject, basic:&mut DataObject, username:&str) -> Vec<DataObject> {
  let mut keys = Vec::new();
  for (k, v) in sessions.objects() {
    if !v.is_object() { continue; }
    let s = v.object();
    if !s.has("username") || Data::as_string(s.get_property("username")) != username { continue; }
    if s.has("expire") && s.get_property("expire").is_number() && s.get_int("expire") == i64::MAX { continue; }
    keys.push(k);
  }
  let mut ended = Vec::new();
  for k in keys {
    if !sessions.has(&k) { continue; }
    let s = sessions.get_object(&k);
    sessions.remove_property(&k);
    ended.push(s);
  }
  if basic.has(username) { basic.remove_property(username); }
  ended
}

pub fn set_user(username:&str, user:DataObject) {
  let system = DataStore::globals().get_object("system");
  if system.get_object("config").get_boolean("security") { 
    let mut users = system.get_object("users");
    if !users.has(&username) { users.put_object(username, user.deep_copy()); }
    
    let mut user = user.deep_copy();
    let groups = user.get_array("groups");
    let mut s = "".to_string();
    for g in groups.objects() {
      let g = g.string();
      if s != "" { s += ","; }
      s += &g
    }
    user.put_string("groups", &s);
    // The id is the file name: never write outside users/ or to a name with
    // control characters. (New ids are held to valid_user_id in setuser.)
    if username.is_empty() || username == "." || username == ".."
      || username.chars().any(|c| c.is_control() || c == '/' || c == '\\') {
      println!("set_user: not saving a user with an unusable id");
      return;
    }
    // One key=value per line: every key and value is written as text with its
    // control characters replaced by a space, so no value - a peer's name or
    // session id included - can add a line (a second groups= line) to the file.
    let mut clean = DataObject::new();
    for (k, v) in user.objects() {
      clean.put_string(&clean_text(&k), &clean_text(&Data::as_string(v)));
    }
    let root = DataStore::new().root.parent().unwrap().join("users");
    let propfile = root.join(&(username.to_owned()+".properties"));
    write_properties(propfile.into_os_string().into_string().unwrap(), clean);
  }
}

// A users/<id>.properties file is one key=value per line, so a line break
// inside a value would start a new line - e.g. a second groups= line. Every
// control character becomes a space. Used by set_user for everything it
// saves, and by callers that take text from a peer.
pub fn clean_text(s:&str) -> String {
  s.chars().map(|c| if c.is_control() { ' ' } else { c }).collect()
}

// A user id is also the file name in users/: letters, digits, underscore and
// hyphen only (peer ids are hyphenated UUIDs).
pub fn valid_user_id(id:&str) -> bool {
  !id.is_empty() && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

pub fn load_users() {
  let mut system = DataStore::globals().get_object("system");
  if system.get_object("config").get_boolean("security") { 
    let mut users;
    let mut b = false;
    if system.has("users") { users = system.get_object("users"); }
    else {
      b = true;
      users = DataObject::new();
    }
    
    let root = DataStore::new().root.parent().unwrap().join("users");
    let propfile = root.join("admin.properties");
    if !propfile.exists() {
      let _x = create_dir_all(&root);
      let mut admin = DataObject::new();
      admin.put_string("displayname", "System Administrator");
      admin.put_string("groups", "admin");
      admin.put_string("password", &secure_id());
      write_properties(propfile.into_os_string().into_string().unwrap(), admin);
    }
    
    for file in fs::read_dir(&root).unwrap() {
      let file = file.unwrap();
      let name = file.file_name().into_string().unwrap();
      if name.ends_with(".properties") {
        let mut user = read_properties(file.path().into_os_string().into_string().unwrap());
        let id = &name[..name.len()-11];
        let groups = user.get_string("groups");
        let mut da = DataArray::new();
        for group in groups.split(",") { da.push_string(group); }
        user.put_array("groups", da);
        user.put_array("connections", DataArray::new());
        user.put_string("id", &id);
        
        if user.has("addresses"){
          let s = user.get_string("addresses");
          let da = DataArray::from_string(&s);
          user.put_array("addresses", da);
        }
        
        users.put_object(id, user);
      }
    }
    
    if b { system.put_object("users", users.clone()); }
  }
}

// A never-expiring admin session for a caller that is local by construction:
// the MCP server on stdio (newbound mcp) and the desktop webview. Made under
// the given id in THIS process's system.sessions; returns the session. The
// user is a copy of the admin record WITHOUT its password, so nothing that
// hands back nn_session can leak it. With security off there are no users:
// a stand-in admin. Safe to call again - it only acts when the id has no
// session (app.app.login retires the id it logs in).
pub fn admin_session(session_id:&str) -> DataObject {
  let mut system = DataStore::globals().get_object("system");
  if !system.has("sessions") { system.put_object("sessions", DataObject::new()); }
  let mut sessions = system.get_object("sessions");
  if sessions.has(session_id) { return sessions.get_object(session_id); }

  // security.security.init loads the users in the server; a process that
  // never ran it (newbound mcp) has none yet.
  if !system.has("users") { load_users(); }
  let mut user = match get_user("admin") {
    Some(u) => u.deep_copy(),
    None => {
      let mut u = DataObject::new();
      u.put_string("id", "admin");
      u.put_string("displayname", "System Administrator");
      let mut groups = DataArray::new();
      groups.push_string("admin");
      u.put_array("groups", groups);
      u.put_array("connections", DataArray::new());
      u
    }
  };
  if user.has("password") { user.remove_property("password"); }

  let mut session = DataObject::new();
  session.put_int("count", 0);
  session.put_string("id", session_id);
  session.put_string("username", "admin");
  session.put_object("user", user);
  session.put_int("expire", i64::MAX);
  sessions.put_object(session_id, session.clone());
  session
}

// Audit C3: session ids, generated passwords and other secrets must not come
// from flowlang's unique_session_id() - that is a short id built for
// uniqueness (and the store's record-id shape), not secrecy. secure_id() is
// 128 bits straight from the OS CSPRNG, as 32 hex chars, fail-closed. The
// implementation lives in flowlang (>= 0.3.49) so the peer crypto and every
// library share one generator; this name stays for existing callers.
pub fn secure_id() -> String {
  flowlang::rand::secure_id()
}
