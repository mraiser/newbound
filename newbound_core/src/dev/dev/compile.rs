use ndata::dataobject::DataObject;
use flowlang::buildrust::*;
use flowlang::datastore::DataStore;
use ndata::dataarray::DataArray;
use std::process::Command;
use std::process::Stdio;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "ctl", "cmd"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("ctl");
        let arg_2: String = o.get_string("cmd");
        compile(arg_0, arg_1, arg_2)
    })
}

pub fn compile(lib: String, ctl: String, cmd: String) -> DataObject {
// ---- PRONG 3 setup: result cache key ----
let key = format!("{}:{}:{}", &lib, &ctl, &cmd);
let store = DataStore::new();
let root = store.get_lib_root(&lib);

// A JavaScript command has nothing to build either: flowlang runs its body
// straight from the store. Building the crate for it anyway answered
// "cargo exited 0 but no artifact advanced" wherever no artifact existed
// yet (a bundle, a fresh checkout), so upsert_command reported a stored,
// runnable JavaScript command as a compile error.
//
// Its compile result is a quick check instead - a V8 syntax check, no tsc -
// so syntax errors are reported like compile errors; dev.code.check_js adds
// the tsc type check. build() writes its editor files (<cmd>.js with JSDoc
// types, flowlang.d.ts).
let cmd_type = store.get_data(&lib, &store.lookup_cmd_id(&lib, &ctl, &cmd)).get_object("data").get_string("type");
// TypeScript is the same case: flowlang runs it from an esbuild bundle,
// which build() makes and check_quick reports on.
if cmd_type == "javascript" || cmd_type == "js" || cmd_type == "typescript" || cmd_type == "ts" {
    let _ = std::panic::catch_unwind(|| build(&lib, &ctl, &cmd, &root));
    #[cfg(feature = "javascript_runtime")]
    let outcome = {
        let r = flowlang::jscmd::check_quick(&lib, &store.lookup_cmd_id(&lib, &ctl, &cmd));
        if r.get_string("status") != "ok" {
            format!("error: {}", r.get_string("msg"))
        } else if r.get_boolean("clean") {
            "OK".to_string()
        } else {
            let mut lines = Vec::new();
            for p in r.get_array("problems").objects() {
                let p = p.object();
                lines.push(format!("error: {} ({}, {})", p.get_string("message"), r.get_string("command"), p.get_string("where")));
            }
            lines.join("\n")
        }
    };
    #[cfg(not(feature = "javascript_runtime"))]
    let outcome = "OK".to_string();
    let mut c = result_cache();
    c.put_string(&key, &outcome);
    return package(&outcome);
}

let changed = build(&lib, &ctl, &cmd, &root);

// A Python command has no cargo artifact: build() above generated its
// source, and that is all there is to build. Its compile result is a quick
// check instead - compile + import in a separate Python process, no mypy -
// so syntax and import errors are reported like compile errors.
// dev.code.check_python adds the mypy type check.
let cmd_id = store.lookup_cmd_id(&lib, &ctl, &cmd);
if store.get_data(&lib, &cmd_id).get_object("data").get_string("type") == "python" {
    let r = flowlang::pycmd::check_quick(&lib, &cmd_id);
    let outcome = if r.get_string("status") != "ok" {
        format!("error: {}", r.get_string("msg"))
    } else if r.get_boolean("clean") {
        "OK".to_string()
    } else {
        let mut lines = Vec::new();
        for p in r.get_array("problems").objects() {
            let p = p.object();
            if p.get_string("severity") == "error" {
                lines.push(format!("error: {} ({}, {})", p.get_string("message"), r.get_string("command"), p.get_string("where")));
            }
        }
        lines.join("\n")
    };
    let mut c = result_cache();
    c.put_string(&key, &outcome);
    return package(&outcome);
}

if !changed {
    // PRONG 3: unchanged code returns the last REAL result, not assumed success.
    // Fixes the known save-twice-reports-success bug (within a service session).
    // But never trust it while the crate's ARTIFACT is missing: a derived
    // instance ships no target/, so the first upsert of store-identical code
    // answered OK with no dylib ever built. Fall through and build for real.
    if newest_artifact_mtime(&root).is_some() {
        let c = result_cache();
        if c.has(&key) {
            let last = c.get_string(&key);
            return package(&last);
        }
        // No record yet (first call since restart): legacy behavior
        return package("OK");
    }
}

let before = newest_artifact_mtime(&root);
let ja = build_compile_command();
let (failed, text) = execute_compile_command(ja, root.display().to_string());

let outcome: String;
if failed {
    // PRONG 1: exit status was the verdict; `text` is the extracted error report (never empty)
    outcome = text;
} else {
    // PRONG 2: a successful build of changed sources must advance an artifact
    let after = newest_artifact_mtime(&root);
    let advanced = match (before, after) {
        (Some(b0), Some(a)) => a > b0,
        (None, Some(_)) => true,
        _ => false,
    };
    if advanced {
        outcome = "OK".to_string();
    } else {
        outcome = format!("error: cargo exited 0 but no artifact advanced under {}. That is the whole observed fact; do not infer a cause from this message. The check itself may be probing the wrong target dir for this crate. Try `rebuild_lib` to reset build state.", effective_target_dir(&root).display());
    }
}

// PRONG 4: an FFI-rooted build goes live before we answer - OK means the
// new code is executable NOW, not after a watcher tick. flowlang::hotswap
// owns loading (there is no file watcher anymore); this is the compile
// path's synchronous reload. Static (rlib) crates keep their
// host-rebuild-and-restart rhythm.
let outcome = if outcome == "OK" {
    let (root_name, is_ffi) = store.lib_crate_info(&lib);
    if is_ffi {
        match flowlang::hotswap::reload(&root_name) {
            Ok(_) => outcome,
            Err(e) => format!("error: build succeeded but hot-load failed: {}", e),
        }
    } else {
        outcome
    }
} else {
    outcome
};

let mut c = result_cache();
c.put_string(&key, &outcome);
package(&outcome)
}

// ---- module-level helpers ----

fn package(outcome: &str) -> DataObject {
    let mut r = DataObject::new();
    if outcome == "OK" {
        r.put_string("status", "ok");
    } else {
        r.put_string("status", "err");
    }
    r.put_string("msg", outcome);
    r
}

fn result_cache() -> DataObject {
    let mut g = DataStore::globals();
    if !g.has("COMPILE_CACHE") {
        g.put_object("COMPILE_CACHE", DataObject::new());
    }
    g.get_object("COMPILE_CACHE")
}

// Where cargo ACTUALLY writes this crate's artifacts. A crate EXCLUDED from
// the workspace (any FFI-rooted library) gets its own target/;
// a workspace MEMBER (newbound_core, which hosts app/dev/peer/security) gets
// the WORKSPACE's target/ and its own never exists - so looking only under
// <root>/target found nothing, and every SUCCESSFUL non-FFI compile reported
// "cargo reported success but produced no new build artifact".
fn effective_target_dir(root: &std::path::Path) -> std::path::PathBuf {
    let profile = if cfg!(debug_assertions) { "debug" } else { "release" };
    let own = root.join("target").join(profile);
    // Decide STRUCTURALLY, not by which directories happen to exist: a
    // workspace member's own target/ is never written even if something else
    // created it, and an excluded crate's own target/ is simply absent until
    // its first build (the caller's None-then-Some comparison covers that).
    let name = root.file_name().and_then(|s| s.to_str()).unwrap_or("").to_string();
    let mut cur = root.parent();
    while let Some(dir) = cur {
        let manifest = dir.join("Cargo.toml");
        if manifest.is_file() {
            if let Ok(s) = std::fs::read_to_string(&manifest) {
                if s.contains("[workspace]") {
                    // Textual read of the workspace manifest's exclude list.
                    // An excluded crate keeps its own target - absent on a
                    // fresh checkout, which the None-then-Some comparison in
                    // the caller already handles correctly.
                    let excluded = match s.find("exclude") {
                        Some(i) => match s[i..].find('[') {
                            Some(o) => match s[i + o..].find(']') {
                                Some(c) => s[i + o..i + o + c].contains(&format!("\"{}\"", name)),
                                None => false,
                            },
                            None => false,
                        },
                        None => false,
                    };
                    if excluded { return own; }
                    return dir.join("target").join(profile);
                }
            }
        }
        cur = dir.parent();
    }
    own
}

fn newest_artifact_mtime(root: &std::path::Path) -> Option<std::time::SystemTime> {
    let dir = effective_target_dir(root);
    let mut newest: Option<std::time::SystemTime> = None;
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for e in entries.flatten() {
            let p = e.path();
            let is_artifact = p.extension().and_then(|x| x.to_str())
                .map(|ext| ext == "so" || ext == "rlib" || ext == "dylib" || ext == "dll" || ext == "a")
                .unwrap_or(false);
            if is_artifact {
                if let Ok(md) = e.metadata() {
                    if let Ok(t) = md.modified() {
                        if newest.map_or(true, |n| t > n) { newest = Some(t); }
                    }
                }
            }
        }
    }
    newest
}

pub fn extract_error_text(stderr: &str) -> String {
    // Pull the rustc error blocks (header line + continuation until blank).
    // A cargo error keeps its "Caused by:" chain: each link comes after a
    // blank line, and the last one is the real cause (no network, a missing
    // crate...). Without it a failed download read only "failed to get `x`
    // as a dependency".
    // If nothing matches (killed build, decorated output), fall back to the raw tail —
    // NEVER return an empty error for a failed build.
    let mut s = String::new();
    let mut in_block = false;
    let lines: Vec<&str> = stderr.lines().collect();
    for (i, line) in lines.iter().enumerate() {
        if in_block {
            s += line; s += "\n";
            in_block = !line.trim().is_empty()
                || lines.get(i + 1).map(|n| n.starts_with("Caused by:")).unwrap_or(false);
        } else if line.starts_with("error") {
            s += line; s += "\n";
            in_block = true;
        }
    }
    if s.trim().is_empty() {
        let chars: Vec<char> = stderr.chars().collect();
        let start = chars.len().saturating_sub(4000);
        s = format!("error: cargo failed without recognizable rustc output. Raw stderr tail:\n{}",
                    chars[start..].iter().collect::<String>());
    }
    s
}

pub fn system_call_in_dir(command: DataArray, dir: String) -> DataObject {
  let mut out = DataObject::new();

  let mut command = command.clone();
  let a = command.get_string(0);
  command.remove_property(0);

  let mut args = Vec::<String>::new();
  for arg in command.objects() {
    args.push(arg.string());
  }

  println!("executing command in directory {}", &dir);
  let cmd = Command::new(&a)
  .args(args)
  .current_dir(&dir)
  .env("CARGO_TERM_COLOR", "never") // never let decorated output defeat error parsing
  .stderr(Stdio::piped())
  .stdout(Stdio::piped())
  .spawn();

  if cmd.is_err() {
    let msg = "Unable to execute system call ".to_string()+&a+" "+&command.to_string();
    println!("{}", msg);
    out.put_string("err", &msg);
    out.put_string("status", "err");
    out.put_int("code", -1);
  }
  else {
    let cmd = cmd.unwrap();
    let output = cmd.wait_with_output().unwrap();
    let result = std::str::from_utf8(&output.stdout).unwrap_or("");
    let error = std::str::from_utf8(&output.stderr).unwrap_or("");

    // Exit code is the verdict: 0 = success, None = killed by signal (-9)
    let code_val = output.status.code().map(|c| c as i64).unwrap_or(-9);

    out.put_string("status", "ok");
    out.put_string("out", result);
    out.put_string("err", error);
    out.put_int("code", code_val);
  }

  out
}

// Windows will not let cargo overwrite the running host's .exe, but it will
// let us rename it. Park the running image as <exe>.old-<pid>-<n> before a
// build so the link step can write a fresh one; if the build left none (it
// failed, or built some other crate), the parked image goes back.
//
// The image has more than one name: cargo links into
// build/<package>/<hash>/out/ (deps/<crate>-<hash>.exe before cargo 1.100)
// and hard-links the result to target/<profile>/. A hard link shares the
// lock, so the linker fails (LNK1104) unless every name moves.
#[cfg(windows)]
fn running_exe_names(exe: &std::path::Path) -> Vec<std::path::PathBuf> {
  let mut v = vec![exe.to_path_buf()];
  let (dir, stem, name) = match (exe.parent(), exe.file_stem(), exe.file_name()) {
    (Some(d), Some(s), Some(n)) => (d, s.to_string_lossy().to_string(), n.to_os_string()),
    _ => return v,
  };
  if let Ok(rd) = std::fs::read_dir(dir.join("build").join(&stem)) {
    for e in rd.flatten() {
      let p = e.path().join("out").join(&name);
      if p.exists() { v.push(p); }
    }
  }
  let deps_prefix = format!("{}-", stem);
  if let Ok(rd) = std::fs::read_dir(dir.join("deps")) {
    for e in rd.flatten() {
      let n = e.file_name().to_string_lossy().to_string();
      if n.starts_with(&deps_prefix) && n.ends_with(".exe") { v.push(e.path()); }
    }
  }
  v
}
#[cfg(windows)]
fn park_running_exe() -> Vec<(std::path::PathBuf, std::path::PathBuf)> {
  use std::sync::atomic::{AtomicUsize, Ordering};
  static N: AtomicUsize = AtomicUsize::new(0);
  let mut parked = Vec::new();
  let exe = match std::env::current_exe() { Ok(e) => e, Err(_) => return parked };
  if exe.file_name().map(|n| n.to_string_lossy().contains(".old-")).unwrap_or(true) { return parked; }
  for img in running_exe_names(&exe) {
    let (dir, name) = match (img.parent(), img.file_name()) {
      (Some(d), Some(n)) => (d.to_path_buf(), n.to_string_lossy().to_string()),
      _ => continue,
    };
    // sweep images parked by earlier processes; one still running stays locked and survives
    let prefix = format!("{}.old-", name);
    if let Ok(rd) = std::fs::read_dir(&dir) {
      for e in rd.flatten() {
        if e.file_name().to_string_lossy().starts_with(&prefix) { let _ = std::fs::remove_file(e.path()); }
      }
    }
    let p = dir.join(format!("{}{}-{}", prefix, std::process::id(), N.fetch_add(1, Ordering::SeqCst)));
    if std::fs::rename(&img, &p).is_err() { continue; }
    // an unlocked copy back in its place, timestamp kept: an unchanged build
    // stays fresh (no needless relink), a changed one overwrites the copy
    let _ = std::fs::copy(&p, &img);
    parked.push((img, p));
  }
  parked
}
#[cfg(windows)]
fn unpark_running_exe(p: Vec<(std::path::PathBuf, std::path::PathBuf)>) {
  for (img, parked) in p {
    if !img.exists() { let _ = std::fs::rename(&parked, &img); }
  }
}

pub fn execute_compile_command(ja: DataArray, dir: String) -> (bool, String) {
  // Signature preserved for rebuild_lib / compile_rust. Semantics upgraded:
  // `true` now means "the build FAILED" (exit-code verdict), and the String is
  // the extracted error report — instead of "some line started with 'error'".
  #[cfg(windows)]
  let parked = park_running_exe();
  let o = system_call_in_dir(ja, dir);
  #[cfg(windows)]
  unpark_running_exe(parked);
  if o.get_string("status") != "ok" {
    return (true, format!("error: {}", o.get_string("err")));
  }
  let code = o.get_int("code");
  if code == 0 {
    return (false, String::new());
  }
  let stderr = o.get_string("err");
  (true, extract_error_text(&stderr))
}

pub fn build_compile_command() -> DataArray {
  let mut ja = DataArray::new();
  ja.push_string("cargo");
  ja.push_string("build");

  #[cfg(not(debug_assertions))]
  ja.push_string("--release");

  let mut features = "".to_string();

  #[cfg(feature="serde_support")]
  {
    features += ",serde_support";
  }

  #[cfg(feature="python_runtime")]
  {
    features += ",python_runtime";
  }

  #[cfg(feature="javascript_runtime")]
  {
    features += ",javascript_runtime";
  }

  #[cfg(feature="java_runtime")]
  {
    features += ",java_runtime";
  }

  #[cfg(feature="webview")]
  {
    features += ",webview";
  }

  if features != "".to_string() {
    features = features[1..].to_string();
    features = "--features=".to_string() + &features;
    ja.push_string(&features);
  }
  ja
}
