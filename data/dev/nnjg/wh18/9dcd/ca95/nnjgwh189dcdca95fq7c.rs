// The bare `exec` path does not initialize globals, and load_library needs
// them; init_globals is safe to rerun (same posture as dev.dev.install_lib).
flowlang::appserver::init_globals();

// FIXME - assumes Newbound folder is in working directory

let repodirx = Path::new("repositories");
if !repodirx.exists() { let _x = std::fs::create_dir_all(repodirx); }
let tempdir = repodirx.join(unique_session_id());

let mut a = DataArray::new();
a.push_string("git");
a.push_string("clone");
// LF checkout regardless of the machine's git defaults: Git for Windows
// ships core.autocrlf=true, which would hand the store CRLF files. -c
// also writes the setting into the clone, so later git work keeps it.
a.push_string("-c");
a.push_string("core.autocrlf=false");
a.push_string(&url);
a.push_string(&tempdir.clone().into_os_string().into_string().unwrap());
system_call(a);

if !tempdir.exists() { return "ERROR: Unable to clone git repository at ".to_string()+&url; }

// A library repo carries data/<lib> at its root; runtime/<lib> is OPTIONAL
// (app html/properties - many libraries have none). One repo may carry
// SEVERAL libraries (newbound-agent: agent + kb + scratch), so collect them
// all, check every collision BEFORE moving anything, then install each.
let datadirxx = tempdir.join("data");
if !datadirxx.exists() {
    let _x = std::fs::remove_dir_all(&tempdir);
    return "ERROR: No Newbound Library found (repo has no data/ directory)".to_string();
}
let mut libids: Vec<String> = Vec::new();
for d in std::fs::read_dir(&datadirxx).unwrap() {
    let d = d.unwrap();
    if d.path().is_dir() { libids.push(d.file_name().into_string().unwrap()); }
}
libids.sort();
if libids.is_empty() {
    let _x = std::fs::remove_dir_all(&tempdir);
    return "ERROR: No Newbound Library found (data/ is empty)".to_string();
}

// The repo's name on disk: the URL basename (stripped of .git), falling
// back to the first library - for the common one-lib repo the two agree,
// which keeps the historical repositories/<lib> layout.
let mut reponame = url.trim().trim_end_matches('/').rsplit('/').next().unwrap_or("").trim_end_matches(".git").trim().to_string();
if reponame.is_empty() { reponame = libids[0].clone(); }
let repodir = repodirx.join(&reponame);
if repodir.exists() {
    let _x = std::fs::remove_dir_all(&tempdir);
    return "ERROR: There is already a repository named ".to_string()+&reponame;
}
for libid in &libids {
    let datadir = Path::new("data").join(libid);
    let runtimedir = Path::new("runtime").join(libid);
    if datadir.exists() || runtimedir.exists() {
        let _x = std::fs::remove_dir_all(&tempdir);
        return "ERROR: There is already a Library named ".to_string()+libid;
    }
}

let _x = std::fs::rename(tempdir.clone(), repodir.clone());

// Register in the dev.git registry (role library, autocommit on) so the
// memory-hygiene shipped test, the git_state sensor, and the autocommit
// sweeper all see it from the first moment. Registration failure is not
// fatal to the install - dev.code.init re-registers at next boot.
let _r = crate::dev::git::set_repo::set_repo(
    reponame.clone(),
    repodir.to_string_lossy().to_string(),
    url.trim().to_string(),
    "library".to_string(), true,
    "system".to_string(), String::new());

let mut oks: Vec<String> = Vec::new();
let mut errs: Vec<String> = Vec::new();
let mut restart = false;
for libid in &libids {
    let datadir = Path::new("data").join(libid);
    let runtimedir = Path::new("runtime").join(libid);
    let _x = symlink(repodir.join("data").join(libid).canonicalize().unwrap(), &datadir);
    let rsrc = repodir.join("runtime").join(libid);
    if rsrc.exists() {
        let _x = symlink(rsrc.canonicalize().unwrap(), &runtimedir);
    }
    // A repo with no runtime/ folder still bundles its apps in
    // data/<lib>/_APPS - set them up the way install_lib does, or they
    // only ever show as "Available" from a peer (dev.dev.materialize_apps).
    // Never fatal to the import.
    let lid = libid.to_owned();
    if let Err(_) = std::panic::catch_unwind(move || crate::dev::dev::materialize_apps::materialize_apps(lid)) {
        println!("dev.github.import: could not set up the apps library {:?} carries", libid);
    }

    load_library(libid);

    // For an FFI library the repo may carry its tracked crate dir
    // (reviewable src, manifest with the feature wiring) - link it
    // before activation so the build uses it.
    let meta_path = repodir.join("data").join(libid).join("meta.json");
    if let Ok(s) = std::fs::read_to_string(&meta_path) {
        let meta = DataObject::from_string(&s);
        if meta.has("cargo") {
            let cargo = meta.get_object("cargo");
            if cargo.has("ffi") && cargo.get_boolean("ffi") {
                let root = if meta.has("root") { meta.get_string("root") } else { libid.to_owned() };
                let cratesrc = repodir.join(&root);
                let cratedst = Path::new(&root).to_path_buf();
                if cratesrc.exists() && !cratedst.exists() {
                    let _x = symlink(cratesrc.canonicalize().unwrap(), cratedst);
                }
            }
        }
    }
}

// Activate only once EVERY library in the repo is linked and loaded. The
// libraries of one repo call each other through the generated typed api
// (crate::api::<lib>::...), which is regenerated from the store at
// activation time - activating each library as it lands would build the
// first ones (alphabetically) against an api missing their siblings.
for libid in &libids {
    // Shared activation: rebuild for static libs, initializer + crate +
    // host build for FFI libs (dev.dev.activate_lib).
    // Activation must never abort the loop: rebuild_lib now returns ERROR
    // strings on compile failure, and any residual panic deeper in the
    // build path is caught here and collected like any other error.
    let r = match std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| activate_lib(libid.to_owned()))) {
        Ok(r) => r,
        Err(e) => {
            let why = if let Some(s) = e.downcast_ref::<String>() { s.clone() }
                else if let Some(s) = e.downcast_ref::<&str>() { s.to_string() }
                else { "unknown panic".to_string() };
            format!("ERROR: activation panicked: {}", why)
        }
    };
    println!("UPDATED LIBRARY {:?}", libid);
    if r.starts_with("ERROR") { errs.push(format!("{}: {}", libid, r)); }
    else {
        if r.starts_with("RESTART") { restart = true; }
        oks.push(libid.to_owned());
    }
}

let mut msg = if errs.is_empty() {
    format!("OK: {} (repo {})", oks.join(", "), reponame)
} else if oks.is_empty() {
    format!("ERROR: {}", errs.join("; "))
} else {
    format!("OK: {} (repo {}); FAILED: {}", oks.join(", "), reponame, errs.join("; "))
};
if restart {
    msg += " - restart Newbound once to activate the new hot-reload crate";
}
msg