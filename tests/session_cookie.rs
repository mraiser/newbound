//! The session cookie has one name per instance: `sessionid_<http port>`.
//!
//! Browsers keep cookies per host, not per port, so two instances on one
//! machine used to share a cookie named `sessionid`: each overwrote the
//! other's id, and a login (which moves the session to a fresh id) signed the
//! other instance's tab out.
//!
//! - Every response sets `sessionid_<port>` and never the old name.
//! - The server reads its own cookie wherever it stands in the header.
//! - The old shared name counts only for a session the server already holds;
//!   an id it does not know (another instance's) is not adopted.
//! - `api.js` is served with the name in front, so pages need not guess the
//!   port (behind a proxy `location.port` is another one).
//! - Two instances visited by one browser keep their own sign-ins.

mod common;

use std::collections::BTreeMap;

use common::{session_cookie, Instance, Response};

const FOREIGN: &str = "0123456789abcdef0123456789abcdef";

/// GET `path` with exactly this Cookie header (none when empty).
fn get_with(inst: &Instance, path: &str, cookies: &str) -> Response {
    let mut c = inst.client();
    if cookies.is_empty() {
        c.get(path)
    } else {
        c.request("GET", path, &[("Cookie", cookies)], None)
    }
}

fn who_is(r: &Response) -> String {
    let j = r.json();
    assert_eq!(j.get_string("status"), "ok", "{}", j.to_string());
    let d = j.get_object("data");
    if d.has("id") { d.get_string("id") } else { d.get_string("username") }
}

/// The id of a fresh admin session on `inst`.
fn admin_session(inst: &Instance) -> String {
    inst.login("admin", &inst.admin_password).session.expect("a session after login")
}

/// One browser's cookies for one host: every cookie goes to every instance
/// on it, whatever the port, and each instance's Set-Cookie is kept by name.
struct Browser {
    jar: BTreeMap<String, String>,
}

impl Browser {
    fn new() -> Browser {
        Browser { jar: BTreeMap::new() }
    }

    fn get(&mut self, inst: &Instance, path: &str) -> Response {
        let header = self.jar.iter().map(|(k, v)| format!("{}={}", k, v)).collect::<Vec<_>>().join("; ");
        let r = get_with(inst, path, &header);
        for name in [session_cookie(inst.port), "sessionid".to_string()] {
            if let Some(v) = r.cookie(&name) {
                self.jar.insert(name, v);
            }
        }
        r
    }

    fn login(&mut self, inst: &Instance) {
        let r = self.get(inst, &format!("/app/login?user=admin&pass={}", inst.admin_password));
        assert_eq!(r.json().get_string("status"), "ok", "{}", r.text());
    }

    fn who(&mut self, inst: &Instance) -> String {
        who_is(&self.get(inst, "/security/current_user"))
    }
}

#[test]
fn the_cookie_is_named_by_the_port() {
    let inst = Instance::start();
    let r = get_with(&inst, "/security/current_user", "");
    assert!(r.cookie(&session_cookie(inst.port)).is_some(), "no {} cookie set", session_cookie(inst.port));
    assert!(r.cookie("sessionid").is_none(), "the old shared cookie name is still set");
}

#[test]
fn another_instances_id_is_not_adopted() {
    let inst = Instance::start();
    // what a browser sends when another instance on this host set `sessionid`
    let r = get_with(&inst, "/security/current_user", &format!("sessionid={}", FOREIGN));
    let own = r.cookie(&session_cookie(inst.port)).expect("own cookie");
    assert_ne!(own, FOREIGN, "an id this server never issued became its session");
    assert!(r.cookie("sessionid").is_none(), "the old shared cookie was written");
    // ... and the same for another instance's per-port cookie
    let r = get_with(&inst, "/security/current_user", &format!("sessionid_1={}", FOREIGN));
    assert_ne!(r.cookie(&session_cookie(inst.port)).expect("own cookie"), FOREIGN);
}

#[test]
fn the_own_cookie_wins_wherever_it_stands() {
    let inst = Instance::start();
    let sid = admin_session(&inst);
    let own = format!("{}={}", session_cookie(inst.port), sid);
    for header in [
        format!("sessionid={}; sessionid_1={}; {}", FOREIGN, FOREIGN, own),
        format!("{}; sessionid={}; sessionid_1={}", own, FOREIGN, FOREIGN),
        format!("sessionid_1={}; {}; sessionid={}", FOREIGN, own, FOREIGN),
    ] {
        let r = get_with(&inst, "/security/current_user", &header);
        assert_eq!(who_is(&r), "admin", "Cookie: {}", header);
        assert_eq!(r.cookie(&session_cookie(inst.port)).as_deref(), Some(sid.as_str()), "Cookie: {}", header);
    }
}

#[test]
fn the_old_name_counts_only_for_a_session_held_here() {
    let inst = Instance::start();
    let sid = admin_session(&inst);
    // a client from before the per-port name, presenting a live session
    let r = get_with(&inst, "/security/current_user", &format!("sessionid={}", sid));
    assert_eq!(who_is(&r), "admin");
    // it is handed the per-port cookie, and the old one is left alone
    assert_eq!(r.cookie(&session_cookie(inst.port)).as_deref(), Some(sid.as_str()));
    assert!(r.cookie("sessionid").is_none());
    // the own cookie, when present, is the one that counts
    let anon = get_with(&inst, "/security/current_user", "").cookie(&session_cookie(inst.port)).expect("own cookie");
    let r = get_with(&inst, "/security/current_user", &format!("sessionid={}; {}={}", sid, session_cookie(inst.port), anon));
    assert_eq!(who_is(&r), "anonymous");
}

#[test]
fn two_instances_in_one_browser_keep_their_own_sign_ins() {
    let a = Instance::start();
    let b = Instance::start();
    assert_ne!(a.port, b.port);
    let mut browser = Browser::new();

    // both visited, then a sign-in on A (which moves A's session to a new id)
    assert_eq!(browser.who(&a), "anonymous");
    assert_eq!(browser.who(&b), "anonymous");
    let b_before = browser.jar[&session_cookie(b.port)].clone();
    browser.login(&a);
    assert_eq!(browser.who(&a), "admin");
    assert_eq!(browser.who(&b), "anonymous");
    assert_eq!(browser.jar[&session_cookie(b.port)], b_before, "A's login changed B's session");

    // a sign-in on B leaves A signed in
    browser.login(&b);
    assert_eq!(browser.who(&b), "admin");
    assert_eq!(browser.who(&a), "admin", "B's login signed A out");

    // sign out on A leaves B signed in
    let r = browser.get(&a, "/app/logout");
    assert_eq!(r.json().get_string("status"), "ok", "{}", r.text());
    assert_eq!(browser.who(&a), "anonymous");
    assert_eq!(browser.who(&b), "admin", "A's sign out signed B out");

    assert!(!browser.jar.contains_key("sessionid"), "the old shared cookie was written");
    assert_ne!(browser.jar[&session_cookie(a.port)], browser.jar[&session_cookie(b.port)]);
}

#[test]
fn api_js_is_served_with_the_cookie_name() {
    let inst = Instance::start();
    let r = get_with(&inst, "/app/asset/app/api.js", "");
    assert_eq!(r.status, 200);
    let text = r.text();
    let first = format!("var NB_SESSION_COOKIE='{}';", session_cookie(inst.port));
    assert!(text.starts_with(&first), "api.js starts: {}", &text[..text.len().min(80)]);
    // in front of the first line, not above it: line numbers stay the store's
    let on_disk = std::fs::read_to_string(inst.dir.join("data/app/_ASSETS/api.js")).expect("api.js in the instance");
    assert_eq!(text, first.clone() + &on_disk);
    assert_eq!(r.header("content-length").and_then(|v| v.parse::<usize>().ok()), Some(r.body.len()));
    assert!(r.header("content-type").unwrap_or_default().contains("javascript"), "{:?}", r.header("content-type"));
    // other assets are served as they are
    let other = get_with(&inst, "/app/asset/app/alerts-sw.js", "");
    assert_eq!(other.status, 200);
    {
        assert!(!other.text().contains("NB_SESSION_COOKIE"));
    }
}
