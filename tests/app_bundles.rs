//! The core apps' installed copies match their bundles. A core library ships
//! its app as data/<lib>/_APPS/<app>/ and this checkout also tracks the
//! installed copy runtime/<app>/ (a fresh clone boots from it). After a pull,
//! dev.git.after_update copies the bundle over the installed copy; when the
//! two are committed out of step that leaves the checkout modified. So every
//! file a core bundle ships must be byte-identical under runtime/<app>/:
//! whoever commits a bundle change commits the installed copy with it
//! (dev.dev.refresh_apps makes the copy; dev.git.store_status groups both).

use std::fs;
use std::path::{Path, PathBuf};

fn root() -> PathBuf { PathBuf::from(env!("CARGO_MANIFEST_DIR")) }

fn files(dir: &Path, base: &Path, out: &mut Vec<PathBuf>) {
  let mut entries: Vec<PathBuf> = fs::read_dir(dir).expect("a bundle folder").filter_map(|e| e.ok().map(|e| e.path())).collect();
  entries.sort();
  for p in entries {
    if p.is_dir() { files(&p, base, out); }
    else { out.push(p.strip_prefix(base).expect("a path in the bundle").to_path_buf()); }
  }
}

#[test]
fn core_apps_installed_copies_match_their_bundles() {
  let mut wrong: Vec<String> = Vec::new();
  let mut checked = 0;
  for app in ["app", "dev", "peer", "security"] {
    let bundle = root().join("data").join(app).join("_APPS").join(app);
    let installed = root().join("runtime").join(app);
    let mut list = Vec::new();
    files(&bundle, &bundle, &mut list);
    assert!(list.iter().any(|p| p == Path::new("app.properties")), "{app}: the bundle has no app.properties");
    for rel in list {
      checked += 1;
      let want = fs::read(bundle.join(&rel)).expect("a bundle file");
      match fs::read(installed.join(&rel)) {
        Ok(have) if have == want => {}
        Ok(_) => wrong.push(format!("runtime/{app}/{} differs from its bundle", rel.display())),
        Err(_) => wrong.push(format!("runtime/{app}/{} is missing", rel.display())),
      }
    }
  }
  assert!(checked > 20, "only {checked} bundle files found");
  assert!(wrong.is_empty(), "commit the installed copy with the bundle (dev.dev.refresh_apps makes it):\n{}", wrong.join("\n"));
}
