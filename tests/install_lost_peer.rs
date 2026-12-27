//! Installing a library from a peer that can't be reached: it went offline,
//! or its connection dropped mid-install. Only the peer's own answer can say
//! it has not published the library; a call that got no answer at all is a
//! lost connection. The install says that, names the peer, and installs
//! nothing - instead of sending the person to the other device to Publish.
//!
//! The peer library isn't loaded here, so the peer is a known device with no
//! live connection: what this device sees once the peer has gone away.

mod common;
use common::Instance;
use ndata::dataobject::DataObject;

/// The message of an err reply, in either shape a command answers with.
fn err_msg(j: &DataObject) -> Option<String> {
    if j.try_get_string("status").unwrap_or_default() != "ok" {
        return Some(j.try_get_string("msg").unwrap_or_default());
    }
    let d = j.try_get_object("data").ok()?;
    if d.try_get_string("status").unwrap_or_default() == "err" {
        return Some(d.try_get_string("msg").unwrap_or_default());
    }
    None
}

#[test]
fn a_peer_that_went_away_is_a_lost_connection_not_an_unpublished_library() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let peer = "9f2c1d7e-5a4b-4c3d-8e2f-1a0b9c8d7e6f";
    let r = admin.get(&format!(
        "/security/setuser?id={}&displayname=Gone%20Peer&password=&groups=%5B%5D&keepalive=false&address=127.0.0.1&port=1",
        peer
    ));
    assert_eq!(r.json().get_string("status"), "ok", "setuser: {}", r.text());

    // Applications' Install (install_lib) and Peers' Update All (fetch_lib)
    for cmd in ["install_lib", "fetch_lib"] {
        let r = admin.get(&format!("/dev/{}?uuid={}&lib=kmtest", cmd, peer));
        let msg = err_msg(&r.json()).unwrap_or_else(|| panic!("{} did not fail: {}", cmd, r.text()));
        assert_eq!(
            msg,
            "Lost the connection to Gone Peer during the install, so library kmtest was not installed. Try again when Gone Peer is back online.",
            "{}: {}",
            cmd,
            r.text()
        );
    }
    assert!(!inst.dir.join("data").join("kmtest").exists(), "something of kmtest was installed");
}

#[test]
fn a_peer_this_device_does_not_know_is_not_blamed_for_publishing() {
    let inst = Instance::start();
    let mut admin = inst.login_admin();
    let r = admin.get("/dev/install_lib?uuid=no-such-device&lib=kmtest");
    let msg = err_msg(&r.json()).unwrap_or_else(|| panic!("install_lib did not fail: {}", r.text()));
    assert_eq!(
        msg,
        "no-such-device is not a peer this device knows, so library kmtest was not installed.",
        "{}",
        r.text()
    );
    assert!(!inst.dir.join("data").join("kmtest").exists(), "something of kmtest was installed");
}
