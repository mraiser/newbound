use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use ndata::data::Data;
use crate::app::util::zip::zip;
use crate::app::util::hash::hash;

pub fn execute(o: DataObject) -> DataObject {
    use std::panic;
    for p in ["lib"] {
        if !o.has(p) {
            let mut e = DataObject::new();
            e.put_string("status", "err");
            e.put_string("msg", &format!("missing required parameter: {}", p));
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", e);
            return result_obj;
        }
    }
    let ax = panic::catch_unwind(panic::AssertUnwindSafe(|| {
        let arg_0: String = o.get_string("lib");
        lib_info(arg_0)
    }));
    match ax {
        Ok(ax) => {
            let mut result_obj = DataObject::new();
    result_obj.put_object("a", ax);
            result_obj
        }
        Err(err) => {
            let mut err_obj = DataObject::new();
            err_obj.put_string("status", "err");

            let msg = if let Some(s) = err.downcast_ref::<&str>() {
                s.to_string()
            } else if let Some(s) = err.downcast_ref::<String>() {
                s.clone()
            } else {
                "Unknown panic occurred".to_string()
            };

            err_obj.put_string("msg", &msg);
            // Wrapped in the same `a` envelope a successful return uses.
            // Unwrapped, callers that unpack the envelope (newbound's
            // format_result, for one) report an opaque 500 — "Not an object:
            // DString(\"err\")" — instead of this message.
            let mut result_obj = DataObject::new();
            result_obj.put_object("a", err_obj);
            result_obj
        }
    }
}

pub fn lib_info(lib: String) -> DataObject {
// One package build at a time per process: Update All has several peers
// asking for the same library at once.
static LOCK: Mutex<()> = Mutex::new(());

fn err(msg: &str) -> DataObject {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", msg);
    o
}
fn read_obj(p: &Path) -> Option<DataObject> {
    let s = fs::read_to_string(p).ok()?;
    let w = DataObject::try_from_string(&format!("{{\"a\":{}}}", s)).ok()?;
    w.try_get_object("a").ok()
}
fn ver(o: &DataObject) -> Option<i64> {
    if !o.has("version") { return None; }
    Data::as_string(o.get_property("version")).trim().parse::<i64>().ok()
}

if lib.is_empty() || !lib.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
    return err("not a library name");
}
let store = DataStore::new();
let datapath = store.root.join(&lib);
let devroot = store.root.parent().unwrap().join("runtime").join("dev").join("libraries");
let metafile = devroot.join(format!("{}.json", lib));
let zipfile = |v: i64| devroot.join(format!("{}_{}.zip", lib, v));

let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());

let pkg = read_obj(&metafile);
// The store's own version. Only a library that carries one - it has been
// published somewhere, at some time - is ever packaged here: data-only
// libraries (runtime, job stores ...) have none and are never zipped.
let (meta, v) = match read_obj(&datapath.join("meta.json")).and_then(|m| ver(&m).map(|v| (m, v))) {
    Some(x) => x,
    None => return match pkg {
        Some(p) => p,
        None => err(&format!("library {} has no package on this device and has never been published (data/{}/meta.json carries no version)", lib, lib)),
    },
};
if let Some(p) = &pkg {
    if ver(p) == Some(v) && p.has("hash") && zipfile(v).is_file() { return p.clone(); }
}

// The package is missing or names another version than the store holds
// (the library got here by git, not by Publish or a peer install): build it
// from data/<lib>, exactly what Publish zips and hashes.
let dir = datapath.to_string_lossy().to_string();
let built = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| -> Result<DataObject, String> {
    fs::create_dir_all(&devroot).map_err(|e| format!("cannot create {}: {}", devroot.display(), e))?;
    let tmp = devroot.join(format!(".{}_{}.{}.tmp.zip", lib, v, std::process::id()));
    let tmps = tmp.to_string_lossy().to_string();
    // The receiver checks the unzipped content against this hash, so the
    // folder must not have changed while it was being zipped.
    let mut h = String::new();
    let mut steady = false;
    for _ in 0..2 {
        let _ = fs::remove_file(&tmp);
        let before = hash(dir.clone());
        if !zip(dir.clone(), tmps.clone()) {
            let _ = fs::remove_file(&tmp);
            return Err("the zip command failed - is 'zip' installed and on the PATH?".to_string());
        }
        h = hash(dir.clone());
        if h == before { steady = true; break; }
    }
    if !steady {
        let _ = fs::remove_file(&tmp);
        return Err(format!("data/{} kept changing while it was being packaged - try again", lib));
    }
    fs::rename(&tmp, zipfile(v)).map_err(|e| format!("cannot write the package: {}", e))?;
    fs::write(devroot.join(format!("{}.hash", lib)), &h).map_err(|e| format!("cannot write the package hash: {}", e))?;

    let mut p = DataObject::new();
    for k in ["author", "authorname", "authororg", "authorkey"] {
        p.put_string(k, &meta.try_get_string(k).unwrap_or_default());
    }
    p.put_string("id", &lib);
    p.put_string("version", &v.to_string());
    p.put_string("hash", &h);
    // Not a Publish: this is whatever this device's data/<lib> held at this
    // version when it was first asked for.
    p.put_string("built_from", "local");
    let me = DataStore::globals().try_get_object("system").ok()
        .and_then(|s| s.try_get_object("apps").ok())
        .and_then(|a| a.try_get_object("app").ok())
        .and_then(|a| a.try_get_object("runtime").ok())
        .and_then(|r| r.try_get_string("uuid").ok())
        .unwrap_or_default();
    p.put_string("built_by", &me);
    p.put_int("built_time", std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0));
    let tmpj = devroot.join(format!(".{}.{}.tmp.json", lib, std::process::id()));
    fs::write(&tmpj, p.to_string()).map_err(|e| format!("cannot write the package record: {}", e))?;
    fs::rename(&tmpj, &metafile).map_err(|e| format!("cannot write the package record: {}", e))?;

    // older packages of this library
    let (pre, keep) = (format!("{}_", lib), format!("{}_{}.zip", lib, v));
    if let Ok(rd) = fs::read_dir(&devroot) {
        for e in rd.flatten() {
            let n = e.file_name().to_string_lossy().to_string();
            if n == keep || !n.starts_with(&pre) || !n.ends_with(".zip") { continue; }
            let mid = &n[pre.len()..n.len() - 4];
            if !mid.is_empty() && mid.chars().all(|c| c.is_ascii_digit()) { let _ = fs::remove_file(e.path()); }
        }
    }
    Ok(p)
}));
match built {
    Ok(Ok(p)) => p,
    Ok(Err(m)) => err(&format!("library {} could not be packaged: {}", lib, m)),
    Err(_) => err(&format!("library {} could not be packaged: data/{} could not be read", lib, lib)),
}
}
