use ndata::dataobject::DataObject;
use flowlang::appserver::fire_event;
use flowlang::flowlang::system::time::time;
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock, LazyLock};

const OFFLINE_MS: i64 = 60_000;
const QUIET_MS: i64 = 120_000;
struct Link { connected: bool, since: i64, ever: bool, alerted: bool }
static SEEN: LazyLock<Mutex<HashMap<String, Link>>> = LazyLock::new(|| Mutex::new(HashMap::new()));
static FIRST: OnceLock<i64> = OnceLock::new();

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        watch_links()
    })
}

pub fn watch_links() -> String {
// Peer links -> Newbound's Alerts: "peer.offline" and "peer.online" (both off
// until switched on in Alert settings, under the bell; kinds in _ASSETS/alerts.json).
// Runs on a 30 s timer. Links drop and come back by themselves, so a device
// counts as offline only when it has connected since this start and then
// stays disconnected for a minute; "back online" only follows such an alert.
// Nothing in the first two minutes after start, while every peer connects.
let now = time();
let first = *FIRST.get_or_init(|| now);
let mut seen = SEEN.lock().unwrap_or_else(|e| e.into_inner());
let mut out: Vec<(String, String, bool)> = Vec::new();
for p in crate::peer::peer::peers::peers().objects() {
  let p = p.object();
  let id = p.try_get_string("id").unwrap_or_default();
  if id.is_empty() { continue; }
  let name = p.try_get_string("name").ok().filter(|n| !n.is_empty()).unwrap_or(id.clone());
  let connected = p.try_get_boolean("connected").unwrap_or(false);
  let e = seen.entry(id.clone()).or_insert(Link { connected, since: now, ever: connected, alerted: false });
  if connected != e.connected { e.connected = connected; e.since = now; }
  if connected { e.ever = true; }
  if connected && e.alerted {
    e.alerted = false;
    out.push((id, name, true));
  } else if !connected && e.ever && !e.alerted && now - e.since >= OFFLINE_MS && now - first >= QUIET_MS {
    e.alerted = true;
    out.push((id, name, false));
  }
}
drop(seen);
for (id, name, online) in out {
  let mut a = DataObject::new();
  a.put_string("kind", if online { "peer.online" } else { "peer.offline" });
  a.put_string("title", &if online { format!("{} is back online", name) } else { format!("{} went offline", name) });
  a.put_string("body", if online { "The connection to this device is back." } else { "No connection to this device for a minute. Newbound keeps trying." });
  a.put_string("url", "../peer/index.html");
  a.put_string("tag", &format!("peer-link-{}", id));
  let mut d = DataObject::new();
  d.put_object("alert", a);
  fire_event("app", "NOTIFY", d);
}
"OK".to_string()

}
