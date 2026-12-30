//! Sign out (DESIGN.md §X.17, kit v1): `app.app.logout`, behind Sign out in
//! the You menu, ends the calling session.
//!
//! - The session becomes anonymous under a new id, which the reply hands back
//!   (Set-Cookie over HTTP, data.sessionid over the websocket).
//! - The old id is gone at once: a browser, tab or socket still holding it is
//!   nobody.
//! - Only this session ends: the same person stays signed in elsewhere.
//! - Signing out with nobody signed in is not an error.

mod common;

use common::{Client, Instance, USER};
use ndata::dataobject::DataObject;

fn who(c: &mut Client) -> String {
    let r = c.get("/security/current_user").json();
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    // a signed-in person's record names them in "id"; the anonymous one in "username"
    let d = r.get_object("data");
    if d.has("id") { d.get_string("id") } else { d.get_string("username") }
}

/// An admin-only command: ok for an admin, refused for anyone else.
fn admin_ok(c: &mut Client) -> bool {
    c.get("/app/libs").json().get_string("status") == "ok"
}

fn logout(c: &mut Client) -> (DataObject, Option<String>) {
    let r = c.get("/app/logout");
    assert_eq!(r.status, 200, "HTTP {}: {}", r.status, r.text());
    let cookie = r.cookie(&c.cookie_name());
    let j = r.json();
    assert_eq!(j.get_string("status"), "ok", "{}", j.to_string());
    (j.get_object("data"), cookie)
}

/// A client that sends `sid` as its session cookie, like a second tab or a
/// copy of the old cookie.
fn with_session(inst: &Instance, sid: &str) -> Client {
    let mut c = inst.client();
    c.session = Some(sid.to_string());
    c
}

#[test]
fn sign_out_ends_this_session() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    assert_eq!(who(&mut admin), "admin");
    assert!(admin_ok(&mut admin));
    let old = admin.session.clone().expect("a session cookie after login");

    let (d, cookie) = logout(&mut admin);
    assert!(d.get_boolean("signed_out"), "{}", d.to_string());
    let new = d.get_string("sessionid");
    assert_ne!(new, old, "the session kept its id");
    assert_eq!(cookie.as_deref(), Some(new.as_str()), "the reply's Set-Cookie isn't the new id");

    // the browser now holds the new, anonymous session
    assert_eq!(admin.session.as_deref(), Some(new.as_str()));
    assert_eq!(who(&mut admin), "anonymous");
    assert!(!admin_ok(&mut admin), "an admin-only command answered after sign out");
    let t = admin.get("/app/theme").json();
    assert!(!t.get_object("data").get_boolean("person"), "the theme still sees a person: {}", t.to_string());

    // the old id is nobody: another tab, or a copy of the old cookie
    let mut stale = with_session(&inst, &old);
    assert_eq!(who(&mut stale), "anonymous");
    assert!(!admin_ok(&mut stale), "the old session id still works");

    // signing in again works as before
    let mut again = inst.login_admin();
    assert_eq!(who(&mut again), "admin");
}

#[test]
fn only_this_session_ends() {
    let inst = Instance::start();
    let mut here = inst.login_admin();
    let mut there = inst.login_admin();
    let mut someone = inst.login_user();

    logout(&mut here);
    assert_eq!(who(&mut here), "anonymous");
    assert_eq!(who(&mut there), "admin", "the same person's other session was signed out");
    assert!(admin_ok(&mut there));
    assert_eq!(who(&mut someone), USER, "someone else was signed out");
}

#[test]
fn signing_out_with_nobody_signed_in_is_fine() {
    let inst = Instance::start();
    let mut anon = inst.client();
    let (d, _) = logout(&mut anon);
    assert!(!d.get_boolean("signed_out"), "{}", d.to_string());
    assert_eq!(who(&mut anon), "anonymous");

    // twice in a row: the second one has nothing to end
    let mut admin = inst.login_admin();
    assert!(logout(&mut admin).0.get_boolean("signed_out"));
    assert!(!logout(&mut admin).0.get_boolean("signed_out"));
    assert_eq!(who(&mut admin), "anonymous");
}

#[test]
fn sign_out_over_the_websocket() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let old = admin.session.clone().unwrap();
    let mut ws = admin.websocket();
    let r = ws.command("security", "current_user", "{}", 1);
    assert_eq!(r.get_object("data").get_string("id"), "admin");

    // the page sends its session id with every frame, as api.js does
    let named = format!(r#"{{"sessionid":"{}"}}"#, old);
    let r = ws.command("app", "logout", &named, 2);
    assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
    let d = r.get_object("data");
    assert!(d.get_boolean("signed_out"), "{}", r.to_string());
    let new = d.get_string("sessionid");
    assert_ne!(new, old);

    // the socket opened on the old id is nobody now, whatever id a frame names
    // (current_user has no session record to read for it, so it answers err)
    let r = ws.command("security", "current_user", &named, 3);
    let nobody = r.get_string("status") == "err" || !r.get_object("data").has("id");
    assert!(nobody, "the old socket still reads as a person: {}", r.to_string());
    let r = ws.command("app", "libs", &named, 4);
    assert_eq!(r.get_string("status"), "err", "an admin-only command answered on the old socket: {}", r.to_string());
    let r = ws.command("security", "current_user", &format!(r#"{{"sessionid":"{}"}}"#, new), 5);
    assert_eq!(r.get_object("data").get_string("username"), "anonymous", "{}", r.to_string());

    // and over HTTP with the new id too
    let mut next = with_session(&inst, &new);
    assert_eq!(who(&mut next), "anonymous");
    let mut stale = with_session(&inst, &old);
    assert_eq!(who(&mut stale), "anonymous");
}
