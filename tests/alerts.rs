//! Alerts (`app.alerts`): kinds declared in `data/<lib>/_ASSETS/alerts.json`,
//! the per-kind switch, the checks an alert must pass, the kept list the
//! pages poll (`since`, `away`), admin-only access, and the `app ALERT`
//! event reaching an admin's socket.

mod common;

use common::{command_id, Instance};
use ndata::dataobject::DataObject;
use std::fs;
use std::time::{Duration, Instant};

const DEMO: &str = r#"{"kinds":[
 {"kind":"demo.message","what":"New messages"},
 {"kind":"demo.motion","what":"Motion seen","default":false},
 {"kind":"demo.ring","what":"Incoming calls","rings":true},
 {"kind":"other.thing","what":"Not this library's kind"}
]}"#;

/// An instance with a `demo` library that declares alert kinds.
fn with_demo() -> Instance {
    let inst = Instance::start();
    let assets = inst.dir.join("data").join("demo").join("_ASSETS");
    fs::create_dir_all(&assets).unwrap();
    fs::write(inst.dir.join("data").join("demo").join("meta.json"), r#"{"readers":[],"username":"system","writers":[]}"#).unwrap();
    fs::write(assets.join("alerts.json"), DEMO).unwrap();
    inst
}

fn call(c: &mut common::Client, cmd: &str, args: &str) -> DataObject {
    c.exec("app", &command_id("app", "alerts", cmd), args).json()
}

fn notify(c: &mut common::Client, alert: &str) -> DataObject {
    call(c, "notify", &format!(r#"{{"alert":{}}}"#, alert))
}

#[test]
fn kinds_come_from_installed_libraries() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let r = call(&mut admin, "kinds", "{}");
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    assert_eq!(r.get_array("data").len(), 0, "no library declares kinds yet");

    let inst = with_demo();
    let mut admin = inst.login_admin();
    let r = call(&mut admin, "kinds", "{}");
    let kinds: Vec<DataObject> = r.get_array("data").objects().into_iter().map(|d| d.object()).collect();
    let names: Vec<String> = kinds.iter().map(|k| k.get_string("kind")).collect();
    assert_eq!(names, ["demo.message", "demo.motion", "demo.ring"], "a kind must start with its own library's name");
    let motion = &kinds[1];
    assert!(!motion.get_boolean("default") && !motion.get_boolean("on"));
    assert!(kinds[2].get_boolean("rings") && kinds[0].get_boolean("on"));
    assert_eq!(kinds[0].get_string("app"), "demo");
    assert!(kinds[0].get_int("since") > 0);
}

#[test]
fn an_alert_must_pass_the_checks() {
    let inst = with_demo();
    let mut admin = inst.login_admin();

    let r = notify(&mut admin, r#"{"kind":"demo.message","title":"Marc","body":"Line one\nline two","url":"../peerchat/index.html#chat=a:b","tag":"chat <marc>"}"#);
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let row = r.get_object("data");
    assert_eq!(row.get_int("seq"), 1);
    assert_eq!(row.get_string("body"), "Line one line two", "one line of plain text");
    assert_eq!(row.get_string("url"), "../peerchat/index.html#chat=a:b");
    assert_eq!(row.get_string("tag"), "chatmarc");
    assert_eq!(row.get_string("level"), "info");

    for (alert, why) in [
        (r#"{"kind":"demo.motion","title":"x"}"#, "switched off"),
        (r#"{"kind":"nope.x","title":"x"}"#, "not declared"),
        (r#"{"kind":"other.thing","title":"x"}"#, "not declared"),
        (r#"{"kind":"Demo.Message","title":"x"}"#, "not a kind"),
        (r#"{"kind":"demo.message","title":"  "}"#, "needs a title"),
    ] {
        let r = notify(&mut admin, alert);
        assert_eq!(r.get_string("status"), "err", "{} should be dropped", alert);
        assert!(r.get_string("msg").contains(why), "{}: {}", alert, r.get_string("msg"));
    }

    // Links only to pages on this Newbound.
    for (url, kept) in [
        ("javascript:alert(1)", false), ("https://example.com/", false), ("//example.com/x", false),
        ("data:text/html,x", false), ("../calls/index.html", true), ("/peer/index.html?x=1", true),
    ] {
        let r = notify(&mut admin, &format!(r#"{{"kind":"demo.message","title":"t","url":"{}"}}"#, url));
        let got = r.get_object("data").get_string("url");
        assert_eq!(got.is_empty(), !kept, "{} -> {:?}", url, got);
    }

    let long = "x".repeat(500);
    let r = notify(&mut admin, &format!(r#"{{"kind":"demo.message","title":"{}","body":"{}","level":"error"}}"#, long, long));
    let row = r.get_object("data");
    assert_eq!(row.get_string("title").chars().count(), 80);
    assert_eq!(row.get_string("body").chars().count(), 200);
    assert!(row.get_string("body").ends_with('…'));
    assert_eq!(row.get_string("level"), "error");
}

#[test]
fn one_app_is_limited_to_thirty_a_minute() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    for i in 0..30 {
        let r = notify(&mut admin, r#"{"kind":"demo.message","title":"t"}"#);
        assert_eq!(r.get_string("status"), "ok", "alert {}: {}", i + 1, r.to_string());
    }
    let r = notify(&mut admin, r#"{"kind":"demo.message","title":"t"}"#);
    assert_eq!(r.get_string("status"), "err");
    assert!(r.get_string("msg").contains("in a minute"), "{}", r.to_string());
}

#[test]
fn the_switch_is_kept_for_this_device() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let r = call(&mut admin, "set_kind", r#"{"kind":"demo.motion","on":true}"#);
    assert!(r.get_object("data").get_boolean("on"), "{}", r.to_string());
    assert_eq!(notify(&mut admin, r#"{"kind":"demo.motion","title":"Door"}"#).get_string("status"), "ok");
    let file = inst.dir.join("runtime").join("app").join("alerts").join("settings.json");
    assert!(fs::read_to_string(&file).unwrap().contains("demo.motion"));

    // Back to the app's default: nothing is kept for it.
    call(&mut admin, "set_kind", r#"{"kind":"demo.motion","on":false}"#);
    assert!(!fs::read_to_string(&file).unwrap().contains("demo.motion"));
    assert_eq!(notify(&mut admin, r#"{"kind":"demo.motion","title":"Door"}"#).get_string("status"), "err");

    let r = call(&mut admin, "set_kind", r#"{"kind":"demo.nothing","on":true}"#);
    assert_eq!(r.get_string("status"), "err");
}

#[test]
fn pages_poll_since_and_away() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    notify(&mut admin, r#"{"kind":"demo.message","title":"one"}"#);
    notify(&mut admin, r#"{"kind":"demo.ring","title":"Missed call","record_only":true}"#);
    notify(&mut admin, r#"{"kind":"demo.message","title":"three","url":"../x/index.html"}"#);

    let r = call(&mut admin, "since", r#"{"seq":0}"#).get_object("data");
    assert_eq!(r.get_int("seq"), 3);
    let titles: Vec<String> = r.get_array("rows").objects().into_iter().map(|d| d.object().get_string("title")).collect();
    assert_eq!(titles, ["one", "three"], "record_only alerts are kept but never pop up");
    let r = call(&mut admin, "since", r#"{"seq":1}"#).get_object("data");
    assert_eq!(r.get_array("rows").len(), 1);

    // A browser that has never been here gets no summary.
    let r = call(&mut admin, "away", r#"{"seq":0}"#).get_object("data");
    assert_eq!(r.get_int("seq"), 3);
    assert_eq!(r.get_array("groups").len(), 0);

    let groups: Vec<DataObject> = call(&mut admin, "away", r#"{"seq":1}"#).get_object("data")
        .get_array("groups").objects().into_iter().map(|d| d.object()).collect();
    assert_eq!(groups.len(), 2, "one group per kind");
    assert_eq!(groups[0].get_string("kind"), "demo.message", "newest first");
    assert_eq!(groups[0].get_int("count"), 1);
    assert_eq!(groups[0].get_string("url"), "../x/index.html");
    assert_eq!(groups[1].get_string("kind"), "demo.ring", "record_only alerts are in the summary");

    // Kept on disk with its sequence number, so a restart carries on from there.
    let kept = fs::read_to_string(inst.dir.join("runtime").join("app").join("alerts").join("recent.json")).unwrap();
    assert!(kept.contains("\"seq\":3"), "{}", kept);
}

#[test]
fn only_admins_get_alerts() {
    let inst = with_demo();
    for mut c in [inst.client(), inst.login_user()] {
        for (cmd, args) in [("kinds", "{}"), ("since", r#"{"seq":0}"#), ("notify", r#"{"alert":{"kind":"demo.message","title":"x"}}"#)] {
            let r = call(&mut c, cmd, args);
            assert_eq!(r.get_string("status"), "err", "{} must be refused: {}", cmd, r.to_string());
        }
    }
}

#[test]
fn the_notify_event_runs_on_notify() {
    // The control listens for app NOTIFY with on_notify...
    let ctl = common::store_record("app", &control_id("alerts"));
    let events = ctl.get_object("data").get_array("event");
    let handler = events.objects().into_iter().map(|d| d.object()).find(|e| e.get_string("name") == "notify")
        .expect("app.alerts has a 'notify' event handler");
    let rec = common::store_record("app", &handler.get_string("id")).get_object("data");
    assert_eq!((rec.get_string("bot"), rec.get_string("event")), ("app".to_string(), "NOTIFY".to_string()));
    assert_eq!(rec.get_string("cmd"), command_id("app", "alerts", "on_notify"));

    // ...which takes the event's data as its params, as the event loop passes it.
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let r = call(&mut admin, "on_notify", r#"{"alert":{"kind":"demo.message","title":"From an event"}}"#);
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let r = call(&mut admin, "on_notify", r#"{"alert":{"kind":"demo.motion","title":"off"}}"#);
    assert_eq!(r.get_string("status"), "err");
}

#[test]
fn an_alert_reaches_an_admin_socket() {
    let inst = with_demo();
    let mut admin = inst.login_admin();
    let mut ws = inst.login_admin().websocket();
    ws.send_text(r#"sub {"app":"app","event":"ALERT"}"#);
    // The sub has no reply; give the server a moment to register it.
    std::thread::sleep(Duration::from_millis(300));
    notify(&mut admin, r#"{"kind":"demo.message","title":"Over the socket"}"#);
    let deadline = Instant::now() + Duration::from_secs(10);
    loop {
        assert!(Instant::now() < deadline, "no ALERT event arrived");
        let t = ws.recv_text();
        if t.contains("\"ALERT\"") {
            assert!(t.contains("Over the socket"), "{}", t);
            break;
        }
    }
}

/// The record id of a control of the app library, by name.
fn control_id(name: &str) -> String {
    let list = common::store_record("app", "controls").get_object("data").get_array("list");
    list.objects().into_iter().map(|d| d.object()).find(|o| o.get_string("name") == name)
        .map(|o| o.get_string("id")).expect("control in the app library")
}

#[test]
fn peers_declares_its_link_kinds_off_and_its_watch_runs() {
    // Peers declares "A device went offline" / "back online", both off until
    // switched on; peer.peer.watch_links (a 30 s timer) raises them.
    let inst = Instance::start_with_apps(&["app", "dev", "security", "peer"]);
    let mut admin = inst.login_admin();
    let r = call(&mut admin, "kinds", "{}");
    let kinds: Vec<DataObject> = r.get_array("data").objects().into_iter().map(|d| d.object()).filter(|k| k.get_string("app") == "peer").collect();
    let names: Vec<String> = kinds.iter().map(|k| k.get_string("kind")).collect();
    assert_eq!(names, ["peer.offline", "peer.online"], "{}", r.to_string());
    assert!(kinds.iter().all(|k| !k.get_boolean("default") && !k.get_boolean("on")));
    // No peers yet: the watch has nothing to say.
    let w = admin.exec("peer", &command_id("peer", "peer", "watch_links"), "{}").json();
    assert_eq!(w.get_string("status"), "ok", "{}", w.to_string());
    let recent = inst.dir.join("runtime").join("app").join("alerts").join("recent.json");
    assert!(!recent.exists() || !fs::read_to_string(&recent).unwrap().contains("peer."), "no alert without peers");
}
