use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use std::fs;
use std::path::Path;
use std::path::PathBuf;

// dev.deploy engine. Everything lives under this instance's runtime/dev/deploy
// (per-instance, git-ignored):
//   targets/<name>/target.json   the record: name, desc, libs[], include_core,
//                                builder_dir?, features, env{}, params[], steps[]
//   targets/<name>/files/        the target's own build files (default.nix,
//                                flake.nix, ...), mirrored into the build
//                                folder before any step runs
//   targets/<name>/overlay/      what stage/copy steps copy into MASTER
//   build/<name>/                the build folder ($WORK); MASTER is inside it.
//                                target.build_dir moves it (a drive with more room)
//   jobs/<target>-<epoch>/       one run: scripts, status, log
// A target carries no machine paths except an optional builder_dir. Step
// kinds: stage {copies}, copy {copies}, rebuild {build_builder},
// ffi {manifests, lockfile}, sh {cwd, script}. Nothing here names a library
// other than the four core ones: the library set is the closure of
// target.libs over each meta.json `uses`, and the FFI crate roots are read
// from meta.json the way flowlang reads them.

pub const CORE_LIBS: [&str; 4] = ["app", "dev", "peer", "security"];
pub const DEFAULT_FEATURES: &str = "serde_support,python_runtime";
pub const DEFAULT_LOCKFILE: &str = "nix-shell -p cargo --run 'cargo generate-lockfile'";
/// Names the runner owns: a target's env or params may not redefine them
/// (MASTER in particular is what the stage step wipes).
pub const RESERVED_ENV: [&str; 19] = ["TARGET", "BASE", "DATA", "TARGET_DIR", "FILES", "MASTER", "OVERLAY", "BUILDER", "WORK", "FEATURES", "LIBS", "FFI_ROOTS", "JOB_DIR", "LOG", "N", "CUR", "CUR_ID", "PATH", "HOME"];
/// Settings of the first layout, when a target pointed at folders elsewhere.
pub const LEGACY_KEYS: [&str; 3] = ["master_dir", "overlay_dir", "work_dir"];

pub fn base_dir() -> PathBuf {
  let store = DataStore::new();
  let root = store.root.canonicalize().unwrap();
  root.parent().unwrap().to_path_buf()
}

pub fn deploy_dir() -> PathBuf {
  base_dir().join("runtime").join("dev").join("deploy")
}

pub fn targets_dir() -> PathBuf { deploy_dir().join("targets") }
pub fn target_dir(name: &str) -> PathBuf { targets_dir().join(name) }
pub fn target_file(name: &str) -> PathBuf { target_dir(name).join("target.json") }
pub fn legacy_target_file(name: &str) -> PathBuf { targets_dir().join(format!("{}.json", name)) }
/// Holds the id of the target's newest job.
pub fn last_file(name: &str) -> PathBuf { target_dir(name).join("last") }
pub fn build_dir(name: &str) -> PathBuf { deploy_dir().join("build").join(name) }

/// Marks a folder as one target's build folder (it holds the target's name).
/// The engine only builds in, and only deletes, a folder that is empty or
/// carries its own target's marker.
pub const BUILD_MARKER: &str = ".newbound-deploy-build";

/// Where a target builds: target.build_dir when set (a drive with more room),
/// else build/<name>/ under this instance's deploy folder, which is git-ignored.
pub fn work_dir_of(t: &DataObject) -> Result<PathBuf, String> {
  let name = gs(t, "name");
  let custom = gs(t, "build_dir");
  if custom.is_empty() { return Ok(build_dir(&name)); }
  if !abs_ok(&custom) { return Err("target.build_dir must be an absolute path without '..' (or empty for the default)".to_string()); }
  let p = PathBuf::from(&custom);
  if p.components().count() < 3 { return Err(format!("target.build_dir '{}' is too close to the filesystem root", custom)); }
  let base = base_dir();
  if base.starts_with(&p) { return Err(format!("target.build_dir '{}' contains this instance ({})", custom, base.display())); }
  let dd = deploy_dir();
  if p.starts_with(base.join("data")) || p.starts_with(dd.join("targets")) || p.starts_with(dd.join("jobs")) {
    return Err(format!("target.build_dir '{}' is inside this instance's store or deploy records", custom));
  }
  Ok(p)
}

pub fn err_obj(msg: &str) -> DataObject {
  let mut o = DataObject::new();
  o.put_string("status", "err");
  o.put_string("msg", msg);
  o
}

pub fn safe_name(s: &str) -> bool {
  !s.is_empty() && s.len() <= 64 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

pub fn gs(o: &DataObject, k: &str) -> String {
  if !o.has(k) { return String::new(); }
  let d = o.get_property(k);
  if d.is_string() { d.string() } else { String::new() }
}

pub fn gb(o: &DataObject, k: &str) -> bool {
  if !o.has(k) { return false; }
  let d = o.get_property(k);
  if d.is_boolean() { d.boolean() } else { false }
}

pub fn ga(o: &DataObject, k: &str) -> DataArray {
  if !o.has(k) { return DataArray::new(); }
  let d = o.get_property(k);
  if d.is_array() { d.array() } else { DataArray::new() }
}

pub fn read_json(p: &Path) -> Result<DataObject, String> {
  let s = fs::read_to_string(p).map_err(|e| format!("{}: {}", p.display(), e))?;
  if !s.trim_start().starts_with('{') { return Err(format!("{}: not a JSON object", p.display())); }
  DataObject::try_from_string(&s).map_err(|_| format!("{}: malformed JSON", p.display()))
}

pub fn load_target(name: &str) -> Result<DataObject, String> {
  if !safe_name(name) { return Err(format!("'{}' is not a valid target name (letters, digits, - and _)", name)); }
  let p = target_file(name);
  if p.exists() { return read_json(&p); }
  let l = legacy_target_file(name);
  if l.exists() { return read_json(&l); }
  Err(format!("no target named '{}'", name))
}

/// Every target on this instance: a folder holding target.json, or a record
/// of the first layout (targets/<name>.json) not yet re-saved.
pub fn target_names() -> Vec<String> {
  let mut names: Vec<String> = Vec::new();
  if let Ok(rd) = fs::read_dir(targets_dir()) {
    for e in rd.flatten() {
      let n = e.file_name().to_string_lossy().to_string();
      let p = e.path();
      if p.is_dir() {
        if safe_name(&n) && p.join("target.json").is_file() && !names.contains(&n) { names.push(n); }
      } else if let Some(stem) = n.strip_suffix(".json") {
        let s = stem.to_string();
        if safe_name(&s) && !names.contains(&s) { names.push(s); }
      }
    }
  }
  names.sort();
  names
}

/// A target's files/ or overlay/ folder; the target must be saved in the folder layout.
pub fn area_dir(target: &str, into: &str) -> Result<PathBuf, String> {
  if !safe_name(target) { return Err(format!("'{}' is not a valid target name", target)); }
  if !target_file(target).exists() { return Err(format!("no target named '{}' (save it with dev.deploy.save_target first)", target)); }
  if into != "files" && into != "overlay" { return Err("into must be \"files\" or \"overlay\"".to_string()); }
  Ok(target_dir(target).join(into))
}

pub fn lib_meta(lib: &str) -> Option<DataObject> {
  let p = base_dir().join("data").join(lib).join("meta.json");
  read_json(&p).ok()
}

/// Single-quote a string for bash.
pub fn q(s: &str) -> String {
  format!("'{}'", s.replace('\'', "'\\''"))
}

pub fn rel_ok(p: &str) -> bool {
  !p.is_empty() && !p.starts_with('/') && !p.contains('\n') && !p.split('/').any(|c| c == ".." || c.is_empty())
}

pub fn abs_ok(p: &str) -> bool {
  p.starts_with('/') && !p.contains('\n') && !p.split('/').any(|c| c == "..")
}

pub fn env_key_ok(k: &str) -> Result<(), String> {
  let shape = !k.is_empty() && !k.chars().next().unwrap().is_ascii_digit() && k.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_');
  if !shape { return Err(format!("'{}' must be UPPER_SNAKE_CASE", k)); }
  if RESERVED_ENV.contains(&k) { return Err(format!("'{}' is set by the runner and cannot be redefined", k)); }
  Ok(())
}

/// target.libs (+ core) closed over each library's meta.json `uses`, sorted.
pub fn lib_closure(libs: &DataArray, include_core: bool) -> Result<Vec<String>, String> {
  let mut want: Vec<String> = Vec::new();
  if include_core { for c in CORE_LIBS.iter() { want.push(c.to_string()); } }
  for i in 0..libs.len() {
    let d = libs.get_property(i);
    if d.is_string() { want.push(d.string()); }
  }
  let mut seen: Vec<String> = Vec::new();
  while let Some(l) = want.pop() {
    if seen.contains(&l) { continue; }
    if !safe_name(&l) { return Err(format!("'{}' is not a valid library name", l)); }
    let m = match lib_meta(&l) {
      Some(m) => m,
      None => return Err(format!("library '{}' is not in this store (no data/{}/meta.json)", l, l)),
    };
    let uses = ga(&m, "uses");
    for i in 0..uses.len() {
      let d = uses.get_property(i);
      if d.is_string() { want.push(d.string()); }
    }
    seen.push(l);
  }
  seen.sort();
  Ok(seen)
}

/// The FFI crate roots the chosen libraries declare, as flowlang reads them
/// (DataStore::crate_info_from_meta): cargo.ffi = true and a root other than ".".
pub fn ffi_roots(libs: &[String]) -> Vec<String> {
  let mut roots: Vec<String> = Vec::new();
  for l in libs.iter() {
    if let Some(m) = lib_meta(l) {
      let mut root = gs(&m, "root");
      if root.is_empty() { root = "cmd".to_string(); }
      let ffi = if m.has("cargo") && m.get_property("cargo").is_object() { gb(&m.get_object("cargo"), "ffi") } else { false };
      if ffi && root != "." && !roots.contains(&root) { roots.push(root); }
    }
  }
  roots
}

/// The values a run uses for the target's declared params: the given value,
/// else the param's default, else its first option - always one of the options.
pub fn resolve_params(t: &DataObject, given: &DataObject) -> Result<Vec<(String, String)>, String> {
  let decl = ga(t, "params");
  let mut out: Vec<(String, String)> = Vec::new();
  let mut names: Vec<String> = Vec::new();
  for i in 0..decl.len() {
    let d = decl.get_property(i);
    if !d.is_object() { return Err("target.params entries must be objects {name, label, options, default}".to_string()); }
    let p = d.object();
    let name = gs(&p, "name");
    env_key_ok(&name).map_err(|e| format!("target.params name {}", e))?;
    if names.contains(&name) { return Err(format!("duplicate param '{}'", name)); }
    let opts = ga(&p, "options");
    let mut values: Vec<String> = Vec::new();
    for k in 0..opts.len() {
      let o = opts.get_property(k);
      if o.is_object() { values.push(gs(&o.object(), "value")); }
      else if o.is_string() { values.push(o.string()); }
    }
    if values.is_empty() { return Err(format!("param '{}' has no options", name)); }
    let mut v = gs(given, &name);
    if v.is_empty() { v = gs(&p, "default"); }
    if v.is_empty() { v = values[0].clone(); }
    if !values.contains(&v) { return Err(format!("param {}: '{}' is not one of its options", name, v)); }
    names.push(name.clone());
    out.push((name, v));
  }
  for (k, _v) in given.objects() {
    if !names.contains(&k) { return Err(format!("this target has no param '{}'", k)); }
  }
  Ok(out)
}

pub fn copies_script(arr: &DataArray) -> Result<String, String> {
  let mut out = String::new();
  for i in 0..arr.len() {
    let d = arr.get_property(i);
    if !d.is_object() { return Err("copies entries must be objects {from, to}".to_string()); }
    let c = d.object();
    let from = gs(&c, "from");
    let to = gs(&c, "to");
    if !rel_ok(&from) || !rel_ok(&to) {
      return Err(format!("copy '{}' -> '{}': from (under the overlay) and to (under MASTER) must be relative paths without '..'", from, to));
    }
    let src = format!("\"$OVERLAY\"/{}", q(&from));
    let dst = format!("\"$MASTER\"/{}", q(&to));
    let mut body = format!("mkdir -p \"$(dirname {})\"\ncp -RLT {} {}\n", dst, src, dst);
    if gb(&c, "optional") {
      body = format!("if [ -e {} ]; then\n{}else\n  echo skip, not in the overlay: {}\nfi\n", src, body, q(&from));
    }
    let cond = gs(&c, "if_exists");
    if !cond.is_empty() {
      if !rel_ok(&cond) { return Err(format!("copy '{}': if_exists must be a relative path under MASTER", from)); }
      body = format!("if [ -e \"$MASTER\"/{} ]; then\n{}fi\n", q(&cond), body);
    }
    out.push_str(&body);
  }
  Ok(out)
}

const STAGE_SH: &str = r##"[ -n "$MASTER" ] || { echo "MASTER is not set" >&2; exit 1; }
if [ -e "$MASTER" ] && [ -n "$(ls -A "$MASTER" 2>/dev/null)" ]; then
  if [ ! -d "$MASTER/data" ] || [ ! -f "$MASTER/config.properties" ]; then
    echo "refusing to wipe $MASTER: it is not empty and does not look like a staged MASTER (no data/ + config.properties)" >&2
    exit 1
  fi
fi
rm -rf "$MASTER"
mkdir -p "$MASTER/data"
for lib in $LIBS; do
  [ -d "$DATA/$lib" ] || { echo "library $lib is not in $DATA" >&2; exit 1; }
  cp -RL "$DATA/$lib" "$MASTER/data/"
done
"##;

const BUILD_BUILDER_SH: &str = r##"(cd "$BUILDER" && cargo build --release --features="$FEATURES")
"##;

const REBUILD_SH: &str = r##"[ -x "$BUILDER/target/release/newbound" ] || { echo "no builder binary at $BUILDER/target/release/newbound" >&2; exit 1; }
cd "$MASTER"
"$BUILDER/target/release/newbound" rebuild
"##;

const FFI_SH: &str = r##"# The (flowlang, ndata) versions a Cargo.lock resolves - the "core pair".
core_pair() {
  awk '/^name = "(flowlang|ndata)"$/ { n = $3 } n && /^version = / { print n "=" $3; n = "" }' "$1" \
    | tr -d '"' | sort | xargs
}
echo "FFI crate roots: ${FFI_ROOTS:-(none)}"
for root in $FFI_ROOTS; do
  if [ ! -f "$MASTER/$root/Cargo.toml" ]; then
    echo "error: the rebuild did not scaffold $MASTER/$root (declared by the store as an FFI root)" >&2
    exit 1
  fi
  # A hand-tuned manifest in the overlay wins over the generated one.
  if [ -f "$OVERLAY/@MANIFESTS@/$root/Cargo.toml" ]; then
    cp "$OVERLAY/@MANIFESTS@/$root/Cargo.toml" "$MASTER/$root/"
  fi
  # The host passes its own feature set to every crate (the ABI contract wants
  # the same flowlang/ndata layout on both sides); give a manifest that lacks
  # the three feature lines the platform's compile step expects.
  if ! grep -q '^\[features\]' "$MASTER/$root/Cargo.toml"; then
    printf '\n[features]\ndefault = []\n' >> "$MASTER/$root/Cargo.toml"
  fi
  if ! grep -q '^serde_support *=' "$MASTER/$root/Cargo.toml"; then
    sed -i '/^\[features\]/a serde_support = ["serde", "serde_json", "flowlang/serde_support", "ndata/serde_support"]\npython_runtime = ["flowlang/python_runtime"]\njavascript_runtime = ["flowlang/javascript_runtime"]' "$MASTER/$root/Cargo.toml"
  fi
  # An empty [workspace] table makes the crate its own workspace root
  # whatever the root manifest says.
  if ! grep -q '^\[workspace\]' "$MASTER/$root/Cargo.toml"; then
    printf '\n# Self-contained: not a member of the host checkout workspace\n[workspace]\n' >> "$MASTER/$root/Cargo.toml"
  fi
  (cd "$MASTER/$root" && @LOCKFILE@)
done
# The host refuses a dylib whose flowlang/ndata differ from its own, and that
# refusal only surfaces at runtime on the device. Catch the drift here.
[ -f "$MASTER/Cargo.lock" ] || { echo "error: $MASTER/Cargo.lock is missing - generate the host lockfile before the ffi step" >&2; exit 1; }
HOST_PAIR=$(core_pair "$MASTER/Cargo.lock")
for root in $FFI_ROOTS; do
  CRATE_PAIR=$(core_pair "$MASTER/$root/Cargo.lock")
  if [ "$CRATE_PAIR" != "$HOST_PAIR" ]; then
    echo "error: $root resolves ($CRATE_PAIR) but the host resolves ($HOST_PAIR);" >&2
    echo "  the dylib would be refused at load time. Pin the root Cargo.toml's" >&2
    echo "  flowlang/ndata to the crate's exact versions (or vice versa) and re-run." >&2
    exit 1
  fi
done
echo "core pair ($HOST_PAIR) is consistent across the host and the FFI crates: ${FFI_ROOTS:-(none)}"
"##;

const RUNNER_HEAD: &str = r##"#!/usr/bin/env bash
# Generated by dev.deploy - do not edit; start a new run instead.
JOB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export JOB_DIR
LOG="$JOB_DIR/run.log"
N=@N@
st() {
  printf '{"state":"%s","step":%s,"steps":%s,"step_id":"%s","pid":%s,"time":%s}\n' "$1" "$2" "$N" "$3" "$$" "$(date +%s)" > "$JOB_DIR/status.tmp" && mv "$JOB_DIR/status.tmp" "$JOB_DIR/status.json"
}
# artifact <file|docker|other> <path or ref> [bytes]: a step records what it
# produced (artifacts.tsv); the size is looked up when not given.
artifact() {
  local kind="$1" ref="$2" size="${3:-}"
  if [ -z "$size" ]; then
    case "$kind" in
      file) size=$(stat -c %s "$ref" 2>/dev/null || echo 0) ;;
      docker) size=$(docker image inspect -f '{{.Size}}' "$ref" 2>/dev/null || echo 0) ;;
      *) size=0 ;;
    esac
  fi
  printf '%s\t%s\t%s\t%s\n' "$kind" "$ref" "$size" "$(date +%s)" >> "$JOB_DIR/artifacts.tsv"
  echo "artifact: $kind $ref ($size bytes)"
}
export -f artifact
# steps.tsv: n, id, start|end, epoch, then the log size at start or the exit code at end.
run() {
  CUR="$1"; CUR_ID="$2"
  st running "$1" "$2"
  printf '%s\t%s\tstart\t%s\t%s\n' "$1" "$2" "$(date +%s)" "$(wc -c < "$LOG" | tr -d ' ')" >> "$JOB_DIR/steps.tsv"
  echo "=== [$1/$N] $2 === $(date '+%F %T')" >> "$LOG"
  bash "$JOB_DIR/$3" >> "$LOG" 2>&1 < /dev/null 9>&-
  rc=$?
  printf '%s\t%s\tend\t%s\t%s\n' "$1" "$2" "$(date +%s)" "$rc" >> "$JOB_DIR/steps.tsv"
  if [ $rc -ne 0 ]; then
    echo "=== FAILED: $2 (exit $rc) ===" >> "$LOG"
    st failed "$1" "$2"
    exit $rc
  fi
}
trap 'echo "=== CANCELLED ===" >> "$LOG"; st cancelled "${CUR:-0}" "${CUR_ID:-}"; exit 143' TERM INT
# One build at a time across all targets: wait here for the instance-wide
# lock. It is released when this runner exits, however it exits.
st queued 0 ""
exec 9> "$JOB_DIR/../.lock"
if command -v flock >/dev/null 2>&1; then flock 9; fi
"##;

// Runs after the exports: the build folder mirrors the target's own files
// before any step, so an edited default.nix is what the next step builds.
const RUNNER_SYNC: &str = r##"mkdir -p "$WORK" || { echo "=== FAILED: cannot create $WORK ===" >> "$LOG"; st failed 0 ""; exit 1; }
# Build only in a folder that is empty or already this target's build folder.
MARK="$WORK/.newbound-deploy-build"
if [ -f "$MARK" ]; then
  if [ "$(cat "$MARK")" != "$TARGET" ]; then
    echo "=== FAILED: $WORK is the build folder of another target ($(cat "$MARK")) ===" >> "$LOG"; st failed 0 ""; exit 1
  fi
elif [ -n "$(ls -A "$WORK" 2>/dev/null)" ]; then
  echo "=== FAILED: refusing to build in $WORK: it is not empty and is not a deploy build folder ===" >> "$LOG"; st failed 0 ""; exit 1
else
  printf '%s\n' "$TARGET" > "$MARK"
fi
if [ -d "$FILES" ] && [ -n "$(ls -A "$FILES" 2>/dev/null)" ]; then
  echo "=== files: $FILES -> $WORK ===" >> "$LOG"
  cp -RLT "$FILES" "$WORK" >> "$LOG" 2>&1 9>&- || { echo "=== FAILED: could not copy the target's files into the build folder ===" >> "$LOG"; st failed 0 ""; exit 1; }
fi
"##;

pub fn step_script(s: &DataObject) -> Result<String, String> {
  let id = gs(s, "id");
  let kind = gs(s, "kind");
  let mut out = String::from("set -eo pipefail\n");
  match kind.as_str() {
    "stage" => {
      out.push_str(STAGE_SH);
      out.push_str(&copies_script(&ga(s, "copies"))?);
    }
    "copy" => {
      out.push_str(&copies_script(&ga(s, "copies"))?);
    }
    "rebuild" => {
      if gb(s, "build_builder") { out.push_str(BUILD_BUILDER_SH); }
      out.push_str(REBUILD_SH);
    }
    "ffi" => {
      let mut lock = gs(s, "lockfile");
      if lock.is_empty() { lock = DEFAULT_LOCKFILE.to_string(); }
      if lock.contains('\n') { return Err(format!("step '{}': lockfile must be one command line", id)); }
      let mut man = gs(s, "manifests");
      if man.is_empty() { man = "CARGO".to_string(); }
      if !rel_ok(&man) || !man.chars().all(|c| c.is_ascii_alphanumeric() || c == '/' || c == '_' || c == '-' || c == '.') {
        return Err(format!("step '{}': manifests must be a plain relative path under the overlay", id));
      }
      out.push_str(&FFI_SH.replace("@MANIFESTS@", &man).replace("@LOCKFILE@", &lock));
    }
    "sh" => {
      let mut cwd = gs(s, "cwd");
      if cwd.is_empty() { cwd = "$WORK".to_string(); }
      if cwd.contains('"') || cwd.contains('`') || cwd.contains('\n') || cwd.contains('\\') {
        return Err(format!("step '{}': cwd may not contain quotes, backticks, backslashes or newlines", id));
      }
      let script = gs(s, "script");
      if script.trim().is_empty() { return Err(format!("step '{}': an sh step needs a script", id)); }
      out.push_str(&format!("cd \"{}\"\n", cwd));
      out.push_str(&script);
      if !script.ends_with('\n') { out.push('\n'); }
    }
    _ => return Err(format!("step '{}': unknown kind '{}' (stage, copy, rebuild, ffi, sh)", id, kind)),
  }
  Ok(out)
}

fn ex(env: &mut String, k: &str, v: &str) {
  env.push_str(&format!("export {}={}\n", k, q(v)));
}

/// build_plan_with, with every param at its default.
pub fn build_plan(t: &DataObject, from: &str, to: &str) -> Result<DataObject, String> {
  build_plan_with(t, from, to, &DataObject::new())
}

/// Everything a run needs, computed without touching the disk:
/// {target, libs, pulled_in, ffi_roots, params, paths{target_dir, files,
/// overlay, work, master, builder}, env, steps[{n, id, kind, label, file,
/// selected, manual, script}], runner}.
pub fn build_plan_with(t: &DataObject, from: &str, to: &str, given: &DataObject) -> Result<DataObject, String> {
  let name = gs(t, "name");
  if !safe_name(&name) { return Err("target.name must be letters, digits, - and _".to_string()); }
  for k in LEGACY_KEYS.iter() {
    if t.has(*k) {
      return Err(format!("target.{} is no longer a setting: a target's overlay and files live in its own folder (runtime/dev/deploy/targets/{}/) and it builds in runtime/dev/deploy/build/{}/ - import them with dev.deploy.import_path and save the record without it", k, name, name));
    }
  }
  // Every path is the engine's own, inside this instance's runtime folder.
  let base = base_dir();
  let tdir = target_dir(&name);
  let overlay = tdir.join("overlay");
  let files = tdir.join("files");
  let work = work_dir_of(t)?;
  let master = work.join("MASTER");
  // The newbound whose binary scaffolds MASTER: this instance unless told otherwise.
  let mut builder = gs(t, "builder_dir");
  if builder.is_empty() { builder = base.display().to_string(); }
  if !abs_ok(&builder) { return Err("target.builder_dir must be an absolute path (or empty for this instance)".to_string()); }
  let builder_is_base = Path::new(&builder) == base.as_path();
  let mut features = gs(t, "features");
  if features.is_empty() { features = DEFAULT_FEATURES.to_string(); }
  if !features.chars().all(|c| c.is_ascii_alphanumeric() || c == ',' || c == '_' || c == '-') {
    return Err("target.features must be a comma-separated list of cargo feature names".to_string());
  }

  let requested = ga(t, "libs");
  let include_core = if t.has("include_core") { gb(t, "include_core") } else { true };
  let libs = lib_closure(&requested, include_core)?;
  let roots = ffi_roots(&libs);
  let params = resolve_params(t, given)?;

  let mut env = String::new();
  ex(&mut env, "TARGET", &name);
  ex(&mut env, "BASE", &base.display().to_string());
  ex(&mut env, "DATA", &base.join("data").display().to_string());
  ex(&mut env, "TARGET_DIR", &tdir.display().to_string());
  ex(&mut env, "FILES", &files.display().to_string());
  ex(&mut env, "OVERLAY", &overlay.display().to_string());
  ex(&mut env, "WORK", &work.display().to_string());
  ex(&mut env, "MASTER", &master.display().to_string());
  ex(&mut env, "BUILDER", &builder);
  ex(&mut env, "FEATURES", &features);
  ex(&mut env, "LIBS", &libs.join(" "));
  ex(&mut env, "FFI_ROOTS", &roots.join(" "));
  if t.has("env") && t.get_property("env").is_object() {
    let e = t.get_object("env");
    let mut keys: Vec<String> = Vec::new();
    for (k, _v) in e.objects() { keys.push(k); }
    keys.sort();
    for k in keys.iter() {
      env_key_ok(k).map_err(|e| format!("target.env key {}", e))?;
      if params.iter().any(|(n, _)| n == k) { return Err(format!("'{}' is both a param and an env key", k)); }
      ex(&mut env, k, &gs(&e, k));
    }
  }
  let mut pobj = DataObject::new();
  for (k, v) in params.iter() {
    ex(&mut env, k, v);
    pobj.put_string(k, v);
  }

  let steps = ga(t, "steps");
  if steps.len() == 0 { return Err("target.steps is empty".to_string()); }
  let mut ids: Vec<String> = Vec::new();
  for i in 0..steps.len() {
    let d = steps.get_property(i);
    if !d.is_object() { return Err("target.steps entries must be objects".to_string()); }
    let s = d.object();
    let id = gs(&s, "id");
    if !safe_name(&id) { return Err(format!("step {}: id must be letters, digits, - and _", i + 1)); }
    if ids.contains(&id) { return Err(format!("duplicate step id '{}'", id)); }
    // cargo build in the instance's own checkout would relink the running host.
    if gs(&s, "kind") == "rebuild" && gb(&s, "build_builder") && builder_is_base {
      return Err(format!("step '{}': build_builder needs target.builder_dir set to another newbound checkout; it will not rebuild this running instance", id));
    }
    ids.push(id);
  }
  let a = if from.is_empty() { 0 } else {
    match ids.iter().position(|x| x == from) { Some(p) => p, None => return Err(format!("no step '{}' (from)", from)) }
  };
  let b = if to.is_empty() { ids.len() - 1 } else {
    match ids.iter().position(|x| x == to) { Some(p) => p, None => return Err(format!("no step '{}' (to)", to)) }
  };
  if a > b { return Err(format!("step '{}' comes after '{}'", from, to)); }

  let mut runner = RUNNER_HEAD.replace("@N@", &ids.len().to_string());
  runner.push_str(&env);
  runner.push_str(RUNNER_SYNC);
  let mut out_steps = DataArray::new();
  for i in 0..steps.len() {
    let s = steps.get_property(i).object();
    let id = ids[i].clone();
    let script = step_script(&s)?;
    let file = format!("step_{:02}_{}.sh", i + 1, id);
    let selected = i >= a && i <= b;
    if selected { runner.push_str(&format!("run {} {} {}\n", i + 1, id, file)); }
    let mut o = DataObject::new();
    o.put_int("n", (i + 1) as i64);
    o.put_string("id", &id);
    o.put_string("kind", &gs(&s, "kind"));
    o.put_string("label", &gs(&s, "label"));
    o.put_string("file", &file);
    o.put_boolean("selected", selected);
    o.put_boolean("manual", gb(&s, "manual"));
    o.put_string("script", &script);
    out_steps.push_object(o);
  }
  runner.push_str(&format!("echo \"=== DONE ===\" >> \"$LOG\"\nst done {} {}\n", b + 1, ids[b]));

  let mut pulled = DataArray::new();
  let mut all = DataArray::new();
  let mut req: Vec<String> = Vec::new();
  for i in 0..requested.len() {
    let d = requested.get_property(i);
    if d.is_string() { req.push(d.string()); }
  }
  for l in libs.iter() {
    all.push_string(l);
    if !req.contains(l) && !(include_core && CORE_LIBS.contains(&l.as_str())) { pulled.push_string(l); }
  }
  let mut fr = DataArray::new();
  for r in roots.iter() { fr.push_string(r); }

  let mut paths = DataObject::new();
  paths.put_string("target_dir", &tdir.display().to_string());
  paths.put_string("files", &files.display().to_string());
  paths.put_string("overlay", &overlay.display().to_string());
  paths.put_string("work", &work.display().to_string());
  paths.put_string("master", &master.display().to_string());
  paths.put_string("builder", &builder);

  let mut out = DataObject::new();
  out.put_string("target", &name);
  out.put_array("libs", all);
  out.put_array("pulled_in", pulled);
  out.put_array("ffi_roots", fr);
  out.put_object("params", pobj);
  out.put_object("paths", paths);
  out.put_string("env", &env);
  out.put_array("steps", out_steps);
  out.put_string("runner", &runner);
  Ok(out)
}
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["target", "from", "to", "params"], || {
        let arg_0: String = o.get_string("target");
        let arg_1: String = o.get_string("from");
        let arg_2: String = o.get_string("to");
        let arg_3: DataObject = o.get_object("params");
        plan(arg_0, arg_1, arg_2, arg_3)
    })
}

pub fn plan(target: String, from: String, to: String, params: DataObject) -> DataObject {
let t = match load_target(&target) {
  Ok(t) => t,
  Err(e) => return err_obj(&e),
};
let to = if to.is_empty() { crate::dev::deploy::preflight::default_to(&t, &from) } else { to };
match build_plan_with(&t, &from, &to, &params) {
  Ok(mut o) => { o.put_string("status", "ok"); o }
  Err(e) => err_obj(&e),
}
}
