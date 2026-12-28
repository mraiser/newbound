//! A peer's update of a library that this device has installed from a git
//! checkout, while that checkout holds uncommitted edits to it. The update is
//! refused, which protects the edits. The refusal is answered as an error
//! the person updating can act on from the other device: it names this
//! device and says what to do there, keeps this device's paths out of it,
//! and is not a server panic. Nothing is touched.
//!
//! The refusal comes before the peer is ever asked for anything, so no peer
//! is needed: dev.dev.fetch_lib is called the way Peers' Update All calls it
//! on the device being updated.

mod common;
use common::Instance;
use ndata::dataobject::DataObject;
use std::fs;
use std::path::Path;
use std::process::Command;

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

fn git(dir: &Path, args: &[&str]) {
    let out = Command::new("git")
        .arg("-C")
        .arg(dir)
        .args(["-c", "user.name=test", "-c", "user.email=test@localhost", "-c", "commit.gpgsign=false"])
        .args(args)
        .output()
        .expect("run git");
    assert!(out.status.success(), "git {:?}: {}", args, String::from_utf8_lossy(&out.stderr));
}

#[cfg(unix)]
fn link_dir(target: &Path, link: &Path) -> std::io::Result<()> {
    std::os::unix::fs::symlink(target, link)
}

#[cfg(windows)]
fn link_dir(target: &Path, link: &Path) -> std::io::Result<()> {
    std::os::windows::fs::symlink_dir(target, link)
}

#[test]
fn an_update_onto_uncommitted_edits_is_skipped_with_words_for_the_other_device() {
    let inst = Instance::start();

    // data/kmtest -> <instance>/checkout/kmtest, a library in a git checkout
    let repo = inst.dir.join("checkout");
    let libdir = repo.join("kmtest");
    fs::create_dir_all(&libdir).unwrap();
    fs::write(libdir.join("meta.json"), "{\"version\":1}").unwrap();
    git(&repo, &["init", "-q"]);
    git(&repo, &["add", "-A"]);
    git(&repo, &["commit", "-qm", "kmtest v1"]);
    if let Err(e) = link_dir(&libdir, &inst.dir.join("data").join("kmtest")) {
        // Windows without the symlink privilege: nothing to test here.
        eprintln!("skipped: cannot make a directory symlink here ({})", e);
        return;
    }
    // this device's own work, not committed yet
    fs::write(libdir.join("edit.txt"), "unsaved work\n").unwrap();

    let mut admin = inst.login_admin();
    let r = admin.get("/dev/fetch_lib?uuid=some-peer&lib=kmtest");
    let j = r.json();
    let msg = err_msg(&j).unwrap_or_else(|| panic!("the update was not refused: {}", r.text()));

    assert_eq!(
        msg,
        "Skipped: kmtest has uncommitted changes in Development on NEWBOUND_TEST. Commit or discard them there first, then update again.",
        "reply: {}",
        r.text()
    );
    let dir = inst.dir.to_string_lossy().to_string();
    assert!(!msg.contains(&dir), "the reply shows this device's paths: {}", msg);

    // a refusal, not a server panic
    let log = inst.log();
    assert!(!log.contains("fetch_lib.rs"), "the refusal panicked:\n{}", log);
    assert!(log.contains("Skipped a peer update of kmtest"), "the refusal is not in the log:\n{}", log);

    // nothing touched: the link, the edit, the committed file
    assert!(fs::symlink_metadata(inst.dir.join("data").join("kmtest")).unwrap().file_type().is_symlink());
    assert_eq!(fs::read_to_string(libdir.join("edit.txt")).unwrap(), "unsaved work\n");
    assert_eq!(fs::read_to_string(libdir.join("meta.json")).unwrap(), "{\"version\":1}");
}
