//! The help panel's guides (DESIGN.md §X.13, `ui.help`, `ui.version` 6).
//!
//! `?` opens the app's own guide from its library, so it works offline and
//! matches the version on the device: `data/<lib>/_ASSETS/help/guide.md` and
//! `how-it-works.md`. Those are copies of `docs/apps/<app>/`, where the guides
//! are written and reviewed. This keeps the copies exact, so help can never
//! say something the docs don't:
//!
//! - every core app with a guide in `docs/apps/` has both copies in its
//!   library, byte for byte the same;
//! - no library carries help for a guide that isn't in `docs/apps/`.
//!
//! Plain file reads, no instance.

use std::fs;
use std::path::Path;

/// Each core app's docs folder and the library its page lives in (`ctldb`).
const APPS: &[(&str, &str)] = &[("applications", "app"), ("development", "dev"), ("peers", "peer"), ("security", "security")];
const KINDS: &[&str] = &["guide.md", "how-it-works.md"];

fn root() -> &'static Path {
    Path::new(env!("CARGO_MANIFEST_DIR"))
}

#[test]
fn every_core_guide_is_in_its_library() {
    let mut wrong = Vec::new();
    for (dir, lib) in APPS {
        for kind in KINDS {
            let doc = root().join("docs/apps").join(dir).join(kind);
            let copy = root().join("data").join(lib).join("_ASSETS/help").join(kind);
            let a = fs::read(&doc).unwrap_or_else(|e| panic!("{}: {}", doc.display(), e));
            match fs::read(&copy) {
                Ok(b) if b == a => {}
                Ok(_) => wrong.push(format!("data/{}/_ASSETS/help/{} differs from docs/apps/{}/{}: copy it again with dev.code.write_asset", lib, kind, dir, kind)),
                Err(_) => wrong.push(format!("data/{}/_ASSETS/help/{} is missing (docs/apps/{}/{})", lib, kind, dir, kind)),
            }
        }
    }
    assert!(wrong.is_empty(), "help copies out of step with the docs:\n{}", wrong.join("\n"));
}

#[test]
fn every_docs_folder_is_listed() {
    // a new core guide must be added to APPS above, so its copy is checked
    let mut missing = Vec::new();
    for e in fs::read_dir(root().join("docs/apps")).expect("docs/apps") {
        let e = e.expect("docs/apps entry");
        if !e.path().join("guide.md").is_file() {
            continue;
        }
        let name = e.file_name().to_string_lossy().to_string();
        if !APPS.iter().any(|(d, _)| *d == name) {
            missing.push(name);
        }
    }
    assert!(missing.is_empty(), "guides in docs/apps with no library listed in tests/help_docs.rs: {:?}", missing);
}

#[test]
fn no_stray_help_in_core_libraries() {
    for (_, lib) in APPS {
        let dir = root().join("data").join(lib).join("_ASSETS/help");
        for e in fs::read_dir(&dir).unwrap_or_else(|e| panic!("{}: {}", dir.display(), e)) {
            let name = e.expect("help entry").file_name().to_string_lossy().to_string();
            assert!(KINDS.contains(&name.as_str()), "data/{}/_ASSETS/help/{} has no doc it comes from", lib, name);
        }
    }
}
