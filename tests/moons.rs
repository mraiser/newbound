//! Peers moons: the moons apps declare in `data/<lib>/_ASSETS/moons.json`
//! (`peer.moons.kinds`), the Alerts moon provider (`app.app.alerts_moon`) and
//! who may call it, and `peer.moons.ask`, which asks one peer for every
//! peer-scope moon and maps each reply to a state. The real two-device path
//! is checked on sandbox peers (QA 1); the harness runs one instance.

mod common;

use common::{command_id, Instance};
use ndata::dataobject::DataObject;
use std::fs;

const APPS: &[&str] = &["app", "dev", "security", "peer"];

const DEMO_ALERTS: &str = r#"{"kinds":[
 {"kind":"demo.message","what":"New messages"},
 {"kind":"demo.ring","what":"Missed calls"}
]}"#;

const DEMO_MOONS: &str = r#"{"moons":[
 {"moon":"demo.count","name":"Demo","what":"A count from the demo app.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["M4 5h16v11H4Z"],"open":"../demo/index.html#peer={peer}"},
 {"moon":"demo.here","name":"Here","what":"Asked on this device.","cmd":"moon_here","scope":"local","color":"moon-chats","icon":["M4 5h16v11H4Z"]},
 {"moon":"demo.noname","what":"No name.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["M4 5h16v11H4Z"]},
 {"moon":"other.thing","name":"Other","what":"Not this library's moon.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["M4 5h16v11H4Z"]},
 {"moon":"demo.many","name":"Many","what":"Too many paths.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["M1 1","M2 2","M3 3","M4 4","M5 5","M6 6","M7 7"]},
 {"moon":"demo.long","name":"Long","what":"A path too long.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["M1 1LONG"]},
 {"moon":"demo.script","name":"Script","what":"Not path data.","cmd":"moon","scope":"peer","color":"moon-camera","icon":["<script>"]},
 {"moon":"demo.where","name":"Where","what":"Bad scope.","cmd":"moon","scope":"everywhere","color":"moon-camera","icon":["M1 1"]},
 {"moon":"demo.paint","name":"Paint","what":"Not a moon token.","cmd":"moon","scope":"peer","color":"danger","icon":["M1 1"]},
 {"moon":"demo.away","name":"Away","what":"Opens another site: open dropped.","cmd":"moon","scope":"local","color":"moon-files","icon":["M1 1"],"open":"https://example.com/"}
]}"#;

/// An instance with Peers and a `demo` library that declares alert kinds and moons.
fn with_demo() -> Instance {
    let inst = Instance::start_with_apps(APPS);
    let demo = inst.dir.join("data").join("demo");
    fs::create_dir_all(demo.join("_ASSETS")).unwrap();
    fs::write(demo.join("meta.json"), r#"{"readers":[],"username":"system","writers":[]}"#).unwrap();
    fs::write(demo.join("_ASSETS").join("alerts.json"), DEMO_ALERTS).unwrap();
    let long = format!("M1 1{}", " L2 2".repeat(90));
    fs::write(demo.join("_ASSETS").join("moons.json"), DEMO_MOONS.replace("M1 1LONG", &long)).unwrap();
    inst
}

fn moons(c: &mut common::Client, cmd: &str, args: &str) -> DataObject {
    c.exec("peer", &command_id("peer", "moons", cmd), args).json()
}

/// A moon provider called the way a peer's link calls it: /<lib>/<cmd>.
fn provider(c: &mut common::Client) -> DataObject {
    c.get("/app/alerts_moon").json()
}

fn objects(a: ndata::dataarray::DataArray) -> Vec<DataObject> {
    a.objects().into_iter().map(|d| d.object()).collect()
}

fn notify(c: &mut common::Client, alert: &str) -> DataObject {
    c.exec("app", &command_id("app", "alerts", "notify"), &format!(r#"{{"alert":{}}}"#, alert)).json()
}

/// Puts the fixture user in `groups` (before they log in).
fn set_user_groups(inst: &Instance, groups: &str) {
    let mut admin = inst.login_admin();
    let args = format!(r#"{{"id":"{}","displayname":"Test User","password":"","groups":{},"keepalive":null,"address":null,"port":null}}"#, common::USER, groups);
    let r = admin.exec("security", &command_id("security", "security", "setuser"), &args).json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
}

#[test]
fn kinds_come_from_installed_libraries() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let r = moons(&mut admin, "kinds", "{}");
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let kinds = objects(r.get_array("data"));
    let ids: Vec<String> = kinds.iter().map(|k| k.get_string("moon")).collect();
    assert_eq!(ids, ["app.alerts", "demo.count", "demo.here", "demo.away"], "malformed entries are dropped: {}", r.to_string());

    let alerts = &kinds[0];
    assert_eq!(alerts.get_string("lib"), "app");
    assert_eq!(alerts.get_string("scope"), "peer");
    assert_eq!(alerts.get_string("color"), "moon-alerts-gold");
    assert_eq!(alerts.get_string("cmd"), "alerts_moon");
    assert_eq!(alerts.get_array("icon").len(), 2);

    let demo = &kinds[1];
    assert_eq!(demo.get_string("open"), "../demo/index.html#peer={peer}");
    assert_eq!(kinds[2].get_string("scope"), "local");
    assert!(!kinds[3].has("open"), "an open link to another site is dropped");

    // Kinds is a pure read: it keeps nothing.
    assert!(!inst.dir.join("runtime").join("app").join("alerts").join("kinds.json").exists());

    // Admin only.
    for mut c in [inst.client(), inst.login_user()] {
        let r = moons(&mut c, "kinds", "{}");
        assert_eq!(r.get_string("status"), "err", "must be refused: {}", r.to_string());
    }
}

#[test]
fn alerts_moon_counts_unread_by_kind() {
    let inst = with_demo();
    let mut admin = inst.login_admin();

    // Nothing yet: nothing to show.
    let r = provider(&mut admin);
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let d = r.get_object("data");
    assert!(d.has("show"), "{}", r.to_string());
    assert!(!d.get_boolean("show"));
    assert_eq!(d.get_int("n"), 0);

    for a in [
        r#"{"kind":"demo.message","title":"SECRET-TITLE-1","body":"SECRET-BODY"}"#,
        r#"{"kind":"demo.message","title":"SECRET-TITLE-2"}"#,
        r#"{"kind":"demo.ring","title":"SECRET-TITLE-3","record_only":true}"#,
    ] {
        assert_eq!(notify(&mut admin, a).get_string("status"), "ok");
    }
    let read = admin.exec("app", &command_id("app", "alerts", "read"), r#"{"seqs":[1]}"#).json();
    assert_eq!(read.get_string("status"), "ok", "{}", read.to_string());

    let r = provider(&mut admin);
    let text = r.to_string();
    assert!(!text.contains("SECRET"), "never a title or body: {}", text);
    let d = r.get_object("data");
    assert!(d.get_boolean("show"));
    assert_eq!(d.get_int("n"), 2, "{}", text);
    assert_eq!(d.get_string("badge"), "2");
    let lines = objects(d.get_array("lines"));
    let mut got: Vec<(i64, String)> = lines.iter().map(|l| (l.get_int("n"), l.get_string("what"))).collect();
    got.sort();
    assert_eq!(got, [(1, "Missed calls".to_string()), (1, "New messages".to_string())], "record-only alerts count too");

    // More than nine: "9+".
    for _ in 0..9 { notify(&mut admin, r#"{"kind":"demo.message","title":"t"}"#); }
    let d = provider(&mut admin).get_object("data");
    assert_eq!(d.get_int("n"), 11);
    assert_eq!(d.get_string("badge"), "9+");
}

#[test]
fn alerts_moon_is_status_or_admin() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    assert_eq!(provider(&mut admin).get_string("status"), "ok");

    // Another group, and anonymous: refused.
    for mut c in [inst.client(), inst.login_user()] {
        let r = provider(&mut c);
        assert_eq!(r.get_string("status"), "err", "{}", r.to_string());
        assert!(r.get_string("msg").starts_with("UNAUTHORIZED"), "{}", r.to_string());
    }

    // In status: allowed.
    set_user_groups(&inst, r#"["status"]"#);
    let r = provider(&mut inst.login_user());
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
}

#[test]
fn moon_is_a_pure_read() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let mut ws = inst.login_admin().websocket();
    ws.send_text(r#"sub {"app":"app","event":"ALERTS_CHANGED"}"#);
    std::thread::sleep(std::time::Duration::from_millis(300));
    let next_changed = |ws: &mut common::WebSocket| -> String {
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(10);
        loop {
            assert!(std::time::Instant::now() < deadline, "no ALERTS_CHANGED arrived");
            let t = ws.recv_text();
            if t.contains("\"ALERTS_CHANGED\"") { return t; }
        }
    };

    notify(&mut admin, r#"{"kind":"demo.message","title":"one"}"#);
    assert!(next_changed(&mut ws).contains("\"seq\":1"));
    let dir = inst.dir.join("runtime").join("app").join("alerts");
    let snapshot = || (fs::read(dir.join("recent.json")).ok(), fs::read(dir.join("kinds.json")).ok(), fs::read(dir.join("settings.json")).ok());
    let before = snapshot();

    for _ in 0..3 {
        assert_eq!(provider(&mut admin).get_string("status"), "ok");
    }
    assert_eq!(snapshot(), before, "the provider must not write");

    // The first ALERTS_CHANGED after the moon calls is the next real alert's.
    notify(&mut admin, r#"{"kind":"demo.message","title":"two"}"#);
    let t = next_changed(&mut ws);
    assert!(t.contains("\"seq\":2"), "the moon fired an event: {}", t);
}

#[test]
fn ask_maps_replies_without_a_peer() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let unknown = "00000000-0000-4000-8000-000000000000";
    let r = moons(&mut admin, "ask", &format!(r#"{{"uuid":"{}"}}"#, unknown));
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let d = r.get_object("data");
    let mut ids = d.clone().keys();
    ids.sort();
    assert_eq!(ids, ["app.alerts", "demo.count"], "peer-scope moons only: {}", r.to_string());
    for id in ids {
        assert_eq!(d.get_object(&id).get_string("state"), "offline", "{}", r.to_string());
    }

    // Not a proxy: lib and command come from the installed moons only.
    let params: Vec<String> = {
        let rec = common::store_record("peer", &command_id("peer", "moons", "ask")).get_object("data");
        let rust = common::store_record("peer", &rec.get_string("rust")).get_object("data");
        objects(rust.get_array("params")).iter().map(|p| p.get_string("name")).collect()
    };
    assert_eq!(params, ["uuid"]);
    let r = moons(&mut admin, "ask", &format!(r#"{{"uuid":"{}","lib":"dev","cmd":"hard_reset"}}"#, unknown));
    assert_eq!(r.get_object("data").get_object("app.alerts").get_string("state"), "offline");

    // "local" is not a peer.
    let r = moons(&mut admin, "ask", r#"{"uuid":"local"}"#);
    assert_eq!(r.get_object("data").get_object("app.alerts").get_string("state"), "offline", "{}", r.to_string());

    // Admin only, a status user included.
    set_user_groups(&inst, r#"["status"]"#);
    for mut c in [inst.client(), inst.login_user()] {
        let r = moons(&mut c, "ask", &format!(r#"{{"uuid":"{}"}}"#, unknown));
        assert_eq!(r.get_string("status"), "err", "must be refused: {}", r.to_string());
    }
}

#[test]
fn ask_maps_and_clamps_each_reply() {
    use newbound_core::peer::moons::kinds::reply_state;
    common::store_record("app", "controls"); // ndata ready in this process
    let st = |json: &str| reply_state(&DataObject::from_string(json));

    assert_eq!(st(r#"{"status":"err","msg":"UNAUTHORIZED: alerts_moon"}"#).get_string("state"), "blocked");
    assert_eq!(st(r#"{"status":"err","msg":"Unknown command: moon","nn_return_type":"404"}"#).get_string("state"), "absent");
    for m in ["No such peer", "No route to peer", "No live route to peer", "No route to host (os error 113)",
              "P2P connection closed while awaiting response", "SERVICE EXEC TIMEOUT; stale P2P connection closed for reconnect"] {
        assert_eq!(st(&format!(r#"{{"status":"err","msg":"{}"}}"#, m)).get_string("state"), "offline", "{}", m);
    }
    assert_eq!(st(r#"{"status":"err","msg":"panicked at x"}"#).get_string("state"), "error");
    assert_eq!(st(r#"{"status":"ok","data":"text"}"#).get_string("state"), "error");
    assert_eq!(st(r#"{"status":"ok","data":{"n":3}}"#).get_string("state"), "error", "show is required");
    assert_eq!(st(r#"{"status":"ok","data":{"show":true,"n":-1}}"#).get_string("state"), "error");
    assert_eq!(st(r#"{"status":"ok","data":{"show":false,"n":3,"lines":[{"n":1,"what":"x"}]}}"#).to_string(), r#"{"show":false,"state":"none"}"#);

    let long = "w".repeat(300);
    let o = st(&format!(r#"{{"status":"ok","data":{{"show":true,"n":12,"badge":"12","mark":"<b>x</b>","title":"dropped",
        "lines":[{{"n":1,"what":"{}"}},{{"n":2,"what":"<b>x</b>"}},{{"n":3,"what":"c"}},{{"n":4,"what":"d"}},{{"n":5,"what":"e"}},{{"n":6,"what":"f"}}]}}}}"#, long));
    assert_eq!(o.get_string("state"), "show");
    assert_eq!(o.get_int("n"), 12);
    assert_eq!(o.get_string("badge"), "9+", "counts above 9 read 9+");
    assert!(o.get_property("mark").is_null(), "only rec or low");
    assert!(!o.has("title"), "only the contract's fields pass");
    let lines = objects(o.get_array("lines"));
    assert_eq!(lines.len(), 5, "at most 5 lines");
    assert_eq!(lines[0].get_string("what").chars().count(), 40);
    assert_eq!(lines[1].get_string("what"), "<b>x</b>", "kept as text; the page shows it as text");
    assert_eq!((lines[4].get_int("n"), lines[4].get_string("what")), (11, "Other".to_string()), "the rest fold into Other");

    let o = st(r#"{"status":"ok","data":{"show":true,"badge":"212GB!","mark":"low"}}"#);
    assert_eq!(o.get_string("badge"), "212G", "at most 4 characters");
    assert_eq!(o.get_string("mark"), "low");
    let o = st(r#"{"status":"ok","data":{"show":true,"mark":"rec"}}"#);
    assert_eq!(o.get_string("mark"), "rec");
    assert!(!o.has("badge") && !o.has("n"));
}
