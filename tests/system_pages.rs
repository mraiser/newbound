//! The pages outside any app (DESIGN.md §X.20) and what the kit's parts need
//! from the server (kit v1, the parts PR).
//!
//! - Page not found and Something went wrong are the approved pages: the
//!   `app.system` control on the page's body, readable by everyone, and no
//!   links to the web.
//! - A system page never repeats what was typed into the address or the
//!   request. The server error page shows a short reference instead; what went
//!   wrong goes to the log only, under the same reference.
//! - `app.apps` passes on the `kit` key an app's library ships in its
//!   meta.json (Newbound search's pages, settings and things to do), and only
//!   when it is an object.

mod common;

use common::{repo_root, store_record, Instance};
use std::fs;

const SYSTEM_CTL: &str = "zrszjr1a2bb72f40ay0";

fn page(name: &str) -> String {
    fs::read_to_string(repo_root().join("html").join(name)).unwrap_or_else(|e| panic!("html/{}: {}", name, e))
}

#[test]
fn system_pages_are_the_kits_and_never_link_to_the_web() {
    let rec = store_record("app", SYSTEM_CTL);
    assert_eq!(rec.get_object("data").get_string("name"), "system");
    // these pages are for people who aren't signed in or aren't admins too
    assert!(rec.get_array("readers").objects().iter().any(|r| r.string() == "anonymous"), "app.system isn't readable by everyone");
    for (name, kind) in [("404.html", "\"page\":\"notfound\""), ("500.html", "\"page\":\"error\"")] {
        let p = page(name);
        assert!(p.starts_with("<!DOCTYPE html>"), "{} has no doctype", name);
        assert!(p.contains("lang=\"en\""), "{} has no lang", name);
        assert!(p.contains(SYSTEM_CTL) && p.contains(kind), "{} doesn't mount app.system as {}", name, kind);
        assert!(p.contains("<base href=\"/app/\">"), "{} must name what it loads from /app/: it is sent for any address", name);
        assert!(!p.contains("http://") && !p.contains("https://") && !p.contains("newbound.com"), "{} links to the web", name);
        assert!(p.contains("Newbound needs JavaScript."), "{} has no JavaScript-off line", name);
    }
    assert!(page("500.html").contains("NB_ERROR_REF"), "500.html has no place for the reference");
}

#[test]
fn the_server_error_page_shows_a_reference_never_the_request() {
    store_record("app", SYSTEM_CTL); // ndata, before any DataObject
    let secret = "called `Option::unwrap()` on GET /zz/<script>alert(1)</script>?token=KM_SECRET_1";
    let a = newbound_core::app::service::init::server_error_page(secret);
    let b = newbound_core::app::service::init::server_error_page(secret);
    assert_eq!(a.get_int("code"), 500);
    assert!(a.get_string("mimetype").starts_with("text/html"));
    let body = a.get_string("body");
    for bad in ["KM_SECRET_1", "<script>alert", "unwrap", "/zz/"] {
        assert!(!body.contains(bad), "the error page repeats {:?}", bad);
    }
    assert!(!body.contains("NB_ERROR_REF"), "the reference wasn't filled in");
    // the reference: 8 hex digits, in the page, different each time
    let refs: Vec<String> = [&a, &b].iter().map(|o| {
        let s = o.get_string("body");
        let i = s.find("\"ref\":\"").expect("no reference in the page") + 7;
        s[i..i + 8].to_string()
    }).collect();
    assert!(refs.iter().all(|r| r.len() == 8 && r.chars().all(|c| c.is_ascii_hexdigit())), "references {:?}", refs);
    assert_ne!(refs[0], refs[1], "two errors got the same reference");
    let r = newbound_core::app::service::init::error_reference();
    assert_eq!(r.len(), 8);
}

#[test]
fn not_found_never_repeats_the_address() {
    let inst = Instance::start();
    let mut c = inst.login_admin();
    let r = c.get("/kmzz-KM_ADDR_1/page.html?q=KM_QUERY_1&x=%3Cscript%3E");
    assert_eq!(r.status, 404);
    let body = r.text();
    assert!(body.contains("\"page\":\"notfound\""), "not the system page: {}", &body[..body.len().min(300)]);
    for bad in ["KM_ADDR_1", "KM_QUERY_1", "kmzz", "%3Cscript"] {
        assert!(!body.contains(bad), "the not-found page repeats {:?}", bad);
    }
    // an app's address whose app isn't on this device: the same page (it asks
    // app.apps itself which case it is, and never shows the name it was given)
    let mut anon = inst.client();
    let r = anon.get("/nosuchapp/index.html");
    assert_eq!(r.status, 404);
    assert!(r.text().contains("\"page\":\"notfound\""));
    assert!(!r.text().contains("nosuchapp"));
    // everyone can load what the page needs
    let r = anon.get(&format!("/app/read?lib=app&id={}", SYSTEM_CTL));
    assert!(r.text().contains("\"status\":\"ok\""), "anonymous can't read app.system: {}", r.text());
}

#[test]
fn app_apps_passes_on_each_libraries_kit_metadata() {
    let inst = Instance::start();
    // the kit key security ships (kit v1 "App metadata"), and a malformed one
    let meta = inst.dir.join("data").join("security").join("meta.json");
    let mut m: String = fs::read_to_string(&meta).unwrap();
    assert!(m.trim_end().ends_with('}'));
    m = m.trim_end().trim_end_matches('}').to_string()
        + ",\"kit\":{\"v\":1,\"pages\":[{\"id\":\"users\",\"label\":\"Users\"}],\"settings\":true,\"pagefind\":\"Search users\","
        + "\"actions\":[{\"label\":\"Add a user\",\"at\":\"#new=user\",\"cmd\":\"security.security.setuser\"}]}}";
    fs::write(&meta, &m).unwrap();
    let dev = inst.dir.join("data").join("dev").join("meta.json");
    let d: String = fs::read_to_string(&dev).unwrap();
    fs::write(&dev, d.trim_end().trim_end_matches('}').to_string() + ",\"kit\":\"not an object\"}").unwrap();

    for mut c in [inst.login_admin(), inst.login_user()] {
        let r = c.get("/app/apps").json();
        assert_eq!(r.get_string("status"), "ok", "{}", r.to_string());
        let apps = r.get_array("data");
        let find = |id: &str| apps.objects().into_iter().map(|a| a.object()).find(|a| a.get_string("id") == id).unwrap();
        let sec = find("security");
        assert!(sec.has("kit"), "security's kit metadata isn't passed on");
        let kit = sec.get_object("kit");
        assert_eq!(kit.get_string("pagefind"), "Search users");
        assert_eq!(kit.get_array("pages").get_object(0).get_string("label"), "Users");
        assert_eq!(kit.get_array("actions").get_object(0).get_string("cmd"), "security.security.setuser");
        assert!(!find("dev").has("kit"), "a kit that isn't an object was passed on");
        assert!(!find("app").has("kit"), "Applications ships no kit metadata yet");
    }
}
