//! Installing a library with Rust code builds its crate on this device, and
//! the first build downloads the crates it uses. On a device without internet
//! that download fails. The install must say so in plain words instead of
//! passing on cargo's report, and the build report itself must keep cargo's
//! cause ("Caused by: ... could not connect"), which says what went wrong.
//!
//! "No internet" is made portable and quick: cargo's crates.io source is
//! replaced, for this one build, by a registry on a local port that nothing
//! listens on, with no retries. Nothing is downloaded and no real network is
//! needed.

use newbound_core::dev::dev::compile::extract_error_text;
use newbound_core::dev::dev::install_lib::{activation_failure, build_needs_network};
use std::fs;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicUsize, Ordering};

static N: AtomicUsize = AtomicUsize::new(0);

/// A throwaway crate under the system temp dir; removed when dropped.
struct Crate(PathBuf);

impl Crate {
    fn new(deps: &str, main: &str) -> Crate {
        let dir = std::env::temp_dir().join(format!(
            "nb-offline-build-{}-{}",
            std::process::id(),
            N.fetch_add(1, Ordering::SeqCst)
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("src")).unwrap();
        fs::write(
            dir.join("Cargo.toml"),
            format!("[package]\nname = \"kmtest\"\nversion = \"0.1.0\"\nedition = \"2021\"\n\n[dependencies]\n{}\n\n[workspace]\n", deps),
        )
        .unwrap();
        fs::write(dir.join("src").join("main.rs"), main).unwrap();
        Crate(dir)
    }
}

impl Drop for Crate {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

/// `cargo build` in `dir`; returns cargo's stderr. `extra` goes before the
/// build's own arguments.
fn cargo_build(dir: &Path, extra: &[String]) -> String {
    let cargo = option_env!("CARGO").unwrap_or("cargo");
    let out = Command::new(cargo)
        .args(extra)
        .arg("build")
        .current_dir(dir)
        .env("CARGO_TERM_COLOR", "never")
        .env("CARGO_TARGET_DIR", dir.join("target"))
        .env_remove("CARGO_NET_OFFLINE")
        .output()
        .expect("run cargo");
    assert!(!out.status.success(), "the build was expected to fail");
    String::from_utf8_lossy(&out.stderr).to_string()
}

/// cargo's report for a build whose crates can't be downloaded.
fn report_without_network() -> String {
    // a local port that nothing listens on
    let port = TcpListener::bind("127.0.0.1:0").unwrap().local_addr().unwrap().port();
    let c = Crate::new("ndata = \"0.3\"", "fn main() {}\n");
    let cfg = [
        "source.crates-io.replace-with=\"nowhere\"".to_string(),
        format!("source.nowhere.registry=\"sparse+http://127.0.0.1:{}/index/\"", port),
        "net.retry=0".to_string(),
    ];
    let mut extra = Vec::new();
    for c in cfg {
        extra.push("--config".to_string());
        extra.push(c);
    }
    extract_error_text(&cargo_build(&c.0, &extra))
}

#[test]
fn a_failed_download_keeps_its_cause_in_the_build_report() {
    let report = report_without_network();
    let low = report.to_lowercase();
    assert!(
        low.contains("could not connect") || low.contains("couldn't connect") || low.contains("connection refused"),
        "the report lost cargo's cause:\n{}",
        report
    );
    assert!(build_needs_network(&report), "not recognised as a network failure:\n{}", report);
}

#[test]
fn an_install_without_internet_says_so_in_plain_words() {
    let report = report_without_network();
    let msg = activation_failure("kmtest", &format!("ERROR: crate build failed: {}", report));
    assert!(msg.contains("kmtest"), "{}", msg);
    assert!(msg.contains("needs an internet connection"), "{}", msg);
    assert!(msg.contains("try again"), "{}", msg);
    for raw in ["ERROR", "cargo", "failed to get", "Caused by", "127.0.0.1"] {
        assert!(!msg.contains(raw), "the message passes on cargo's report ({}): {}", raw, msg);
    }
}

#[test]
fn other_build_failures_are_passed_on_unchanged() {
    // A crate with no dependencies and a type error: nothing to download.
    let c = Crate::new("", "fn main() { let _x: u32 = \"not a number\"; }\n");
    let report = extract_error_text(&cargo_build(&c.0, &["--offline".to_string()]));
    assert!(report.contains("error[E0308]"), "unexpected report:\n{}", report);
    assert!(!build_needs_network(&report), "a type error was taken for a network failure:\n{}", report);
    let r = format!("ERROR: crate build failed: {}", report);
    assert_eq!(activation_failure("kmtest", &r), r);
}
