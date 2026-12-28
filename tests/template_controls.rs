//! The controls every page's header is made of are readable by everyone
//! (Marc's rule: a control that's structural to a page is readable by anyone
//! the page lets in, and so are the theme controls).
//!
//! - `app:header`, `app:tokens` and `app:home` answer `app/read` for an admin,
//!   a plain signed-in user and someone not signed in, the way `app.ui`,
//!   `app.graphite` and `app.half_light` already do.
//! - `app:home` never sends anyone to the sign-in page: each page checks who
//!   may use it. On a new device it makes the `runtime` library, and only
//!   when the library is missing (`app.newlib` resets it each time it runs).

mod common;

use common::{store_record, Instance};

const HEADER: &str = "ylvmkj1a2867dc4cdp0";
const TOKENS: &str = "qhskkx19f9b1198d5ne";
const HOME: &str = "lqjgsq1a03ef45425nf";
const UI: &str = "iplzrq182e9d8b80fz2c9";
const GRAPHITE: &str = "lipsrl1a2b9e0df18s0";
const HALF_LIGHT: &str = "gkozyl1a2b9e0df1di0";

#[test]
fn header_tokens_and_home_are_readable_by_everyone() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let mut user = inst.login_user();
    let mut anon = inst.client();
    for (who, c) in [("admin", &mut admin), ("a plain user", &mut user), ("nobody signed in", &mut anon)] {
        for (name, id, facet) in [
            ("header", HEADER, "js"),
            ("tokens", TOKENS, "css"),
            ("home", HOME, "js"),
            ("ui", UI, "js"),
            ("graphite", GRAPHITE, "css"),
            ("half_light", HALF_LIGHT, "css"),
        ] {
            let r = c.get(&format!("/app/read?lib=app&id={}", id)).json();
            assert!(r.has("data"), "{} can't read app:{}: {}", who, name, r.to_string());
            let d = r.get_object("data");
            assert_eq!(d.get_string("name"), name, "app:{} for {}", name, who);
            assert!(d.has(facet) && !d.get_string(facet).is_empty(), "app:{} came without its {} for {}", name, facet, who);
        }
    }
}

#[test]
fn the_records_name_anonymous_and_home_sends_nobody_to_sign_in() {
    for (name, id) in [("header", HEADER), ("tokens", TOKENS), ("home", HOME)] {
        let rec = store_record("app", id);
        assert!(
            rec.get_array("readers").objects().iter().any(|r| r.string() == "anonymous"),
            "app:{} isn't readable by everyone",
            name
        );
        assert_eq!(rec.get_object("data").get_string("groups"), "anonymous", "app:{}'s groups label", name);
    }
    let js = std::fs::read_to_string(common::repo_root().join("data/app/lqjg/sq1a/03ef/4542/lqjgsq1a03ef45425nf.js")).unwrap();
    assert!(!js.contains("login.html"), "app:home sends people to the sign-in page");
    // it makes the runtime library only when the library is missing
    let read = js.find("../app/read").expect("app:home doesn't look for the runtime library first");
    let make = js.find("../app/newlib").expect("app:home no longer makes the runtime library on a new device");
    assert!(read < make && js.contains("NO SUCH LIBRARY"), "app:home calls app.newlib without checking the library is missing");
}
