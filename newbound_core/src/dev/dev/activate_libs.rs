use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use flowlang::buildrust::build_all;
use flowlang::buildrust::build_lib;
use flowlang::buildrust::rebuild_rust_api;
use crate::dev::dev::compile::build_compile_command;
use crate::dev::dev::compile::execute_compile_command;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["libs"], || {
        let arg_0: DataArray = o.get_array("libs");
        activate_libs(arg_0)
    })
}

pub fn activate_libs(libs: DataArray) -> DataObject {
let store = DataStore::new();
let base = store.root.canonicalize().unwrap().parent().unwrap().to_path_buf();

let mut skipped = DataArray::new();
let mut warnings = DataArray::new();

// Group by where the Rust is compiled: every FFI crate root is one build;
// all static libraries share the host build.
let mut groups: Vec<(String, bool, Vec<String>)> = Vec::new();
let mut any_ffi = false;
for l in libs.objects() {
    if !l.is_string() { continue; }
    let lib = l.string();
    let name_ok = !lib.is_empty() && lib.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
    if !name_ok || !store.root.join(&lib).join("meta.json").exists() {
        let mut s = DataObject::new();
        s.put_string("lib", &lib);
        s.put_string("msg", "not an installed library");
        skipped.push_object(s);
        continue;
    }
    let (root, ffi) = store.lib_crate_info(&lib);
    let key = if ffi { root } else { String::new() };
    if ffi { any_ffi = true; }
    match groups.iter_mut().find(|g| g.0 == key && g.1 == ffi) {
        Some(g) => { if !g.2.contains(&lib) { g.2.push(lib); } }
        None => groups.push((key, ffi, vec![lib])),
    }
}

// Generate everything before anything is compiled, so a library that uses
// another library of the same update finds its source already there.
for g in &groups {
    for lib in &g.2 {
        let l = lib.to_owned();
        if std::panic::catch_unwind(move || build_lib(l)).is_err() {
            warnings.push_string(&format!("source generation of {} failed", lib));
        }
    }
}
if any_ffi {
    // teach the initializer about the crates (build_all also writes the
    // workspace exclude) and regenerate the typed api - as activate_lib does
    if std::panic::catch_unwind(|| { build_all(); rebuild_rust_api(); }).is_err() {
        warnings.push_string("build_all / rebuild_rust_api failed");
    }
}

// FFI crates first (they go live at once), the host build last.
groups.sort_by_key(|g| !g.1);

let mut roots = DataArray::new();
let mut failed = 0;
let mut restart = false;
for (key, ffi, glibs) in groups {
    let mut r = DataObject::new();
    let mut la = DataArray::new();
    for lib in &glibs { la.push_string(lib); }
    r.put_array("libs", la);
    r.put_boolean("ffi", ffi);
    let (ok, msg);
    if ffi {
        r.put_string("root", &key);
        let dir = base.join(&key);
        // The builder's default crate manifest omits the feature wiring the
        // host's feature flags require, and the [workspace] opt-out - mend
        // both in place (idempotent), exactly as activate_lib does.
        let manifest = dir.join("Cargo.toml");
        if let Ok(s) = std::fs::read_to_string(&manifest) {
            let mut s = s;
            let mut mended = false;
            if !s.contains("serde_support") {
                s = s.replace("[features]", "[features]\nserde_support = [\"serde\", \"serde_json\", \"flowlang/serde_support\", \"ndata/serde_support\"]\npython_runtime = [\"flowlang/python_runtime\"]\njavascript_runtime = [\"flowlang/javascript_runtime\"]");
                mended = true;
            }
            if !s.contains("[workspace]") {
                s.push_str("\n# Self-contained: not a member of the host checkout's cargo workspace\n[workspace]\n");
                mended = true;
            }
            if mended { let _x = std::fs::write(&manifest, &s); }
        }
        let (bad, err) = execute_compile_command(build_compile_command(), dir.display().to_string());
        if bad { ok = false; msg = format!("crate build failed: {}", err); }
        else {
            match flowlang::hotswap::load(&key) {
                Ok(_) => { ok = true; msg = "live".to_string(); }
                Err(e) => { ok = false; msg = format!("crate built but hot-load failed: {}", e); }
            }
        }
    } else {
        r.put_string("root", ".");
        // The host binary is what a static library's Rust lands in. If the
        // build replaces it, the running process is stale: restart needed.
        let exe = std::env::current_exe().ok().map(|p| p.to_string_lossy().to_string());
        let replaced_before = exe.as_ref().map(|p| p.ends_with(" (deleted)")).unwrap_or(false);
        let exe = exe.map(|p| std::path::PathBuf::from(p.trim_end_matches(" (deleted)")));
        let stamp = |p: &Option<std::path::PathBuf>| p.as_ref().and_then(|p| std::fs::metadata(p).ok()).and_then(|m| m.modified().ok());
        let before = stamp(&exe);
        let (bad, err) = execute_compile_command(build_compile_command(), base.display().to_string());
        if bad { ok = false; msg = format!("compile failed: {}", err); }
        else {
            let need = replaced_before || stamp(&exe) != before;
            r.put_boolean("restart", need);
            if need { restart = true; }
            ok = true;
            msg = if need { "compiled - restart to load".to_string() } else { "compiled - nothing to load".to_string() };
        }
    }
    if !ok { failed += 1; }
    r.put_string("status", if ok { "ok" } else { "err" });
    r.put_string("msg", &msg);
    println!("ACTIVATE LIBS {} {:?}: {}", if ffi { key.as_str() } else { "(host)" }, glibs, if ok { msg.as_str() } else { "FAILED" });
    roots.push_object(r);
}

let mut out = DataObject::new();
out.put_boolean("restart", restart);
out.put_int("failed", failed);
out.put_array("roots", roots);
out.put_array("skipped", skipped);
out.put_array("warnings", warnings);
out
}
