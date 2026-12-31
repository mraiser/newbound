use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use ndata::dataarray::DataArray;
use crate::app::util::hash::hash;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["libs", "refresh"], || {
        let arg_0: String = o.get_string("libs");
        let arg_1: bool = o.get_boolean("refresh");
        dirty_libs(arg_0, arg_1)
    })
}

pub fn dirty_libs(libs: String, refresh: bool) -> DataObject {
// One check at a time per process: two Libraries pages opening together must not
// both hash the same suspect library.
static LOCK: Mutex<()> = Mutex::new(());
// lib -> (answered at ms, state, files)
static CACHE: Mutex<Vec<(String, u128, String, i64)>> = Mutex::new(Vec::new());
const CACHE_MS: u128 = 5000;

fn fnv(h: &mut u64, b: &[u8]) {
    for x in b { *h ^= *x as u64; *h = h.wrapping_mul(0x100000001b3); }
}
fn ver_of(p: &Path) -> Option<i64> {
    let s = fs::read_to_string(p).ok()?;
    let w = DataObject::try_from_string(&format!("{{\"a\":{}}}", s)).ok()?;
    let o = w.try_get_object("a").ok()?;
    if !o.has("version") { return None; }
    ndata::data::Data::as_string(o.get_property("version")).trim().parse::<i64>().ok()
}
// Stats only: no file is opened. Follows symlinks, as the package hash does.
fn walk(dir: &Path, rel: &str, depth: usize, h: &mut u64, n: &mut i64) -> bool {
    if depth > 64 { return false; }
    let rd = match fs::read_dir(dir) { Ok(r) => r, Err(_) => return false };
    let mut names: Vec<String> = rd.flatten().map(|e| e.file_name().to_string_lossy().to_string()).collect();
    names.sort();
    for name in names {
        let p = dir.join(&name);
        let r = if rel.is_empty() { name.clone() } else { format!("{}/{}", rel, name) };
        let md = match fs::metadata(&p) {
            Ok(m) => m,
            Err(_) => { fnv(h, format!("{}|?\n", r).as_bytes()); continue; }
        };
        if md.is_dir() {
            fnv(h, format!("{}/\n", r).as_bytes());
            if !walk(&p, &r, depth + 1, h, n) { return false; }
        } else {
            let mt = md.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_nanos()).unwrap_or(0);
            fnv(h, format!("{}|{}|{}\n", r, md.len(), mt).as_bytes());
            *n += 1;
        }
    }
    true
}
fn git(dir: &Path, args: &[&str]) -> Option<(i32, String)> {
    let o = std::process::Command::new("git").arg("--no-optional-locks").arg("-C").arg(dir).args(args)
        .stdin(std::process::Stdio::null()).stderr(std::process::Stdio::null()).output().ok()?;
    Some((o.status.code().unwrap_or(-1), String::from_utf8_lossy(&o.stdout).to_string()))
}
// The commit that last published the library: the newest one that changed
// meta.json's version to the value it has now (else the newest one that
// touched meta.json). None outside a git checkout or without git.
fn git_base(dir: &Path) -> Option<String> {
    let meta = fs::read_to_string(dir.join("meta.json")).ok()?;
    let mut found: Option<String> = None;
    if let Some(i) = meta.find("\"version\":") {
        let rest = &meta[i..];
        let end = rest.find(|c| c == ',' || c == '}').unwrap_or(rest.len());
        let needle = format!("-S{}", &rest[..end]);
        if let Some((0, out)) = git(dir, &["log", "-1", "--format=%H", &needle, "--", "meta.json"]) {
            let c = out.trim().to_string();
            if !c.is_empty() { found = Some(c); }
        }
    }
    if found.is_none() {
        let (code, out) = git(dir, &["log", "-1", "--format=%H", "--", "meta.json"])?;
        let c = out.trim().to_string();
        if code == 0 && !c.is_empty() { found = Some(c); }
    }
    found
}
// Is the library folder exactly what that commit holds? Tracked files by
// diff against the commit; new files by an untracked listing.
fn git_clean(dir: &Path, commit: &str) -> Option<bool> {
    let (code, _) = git(dir, &["diff", "--quiet", commit, "--", "."])?;
    if code == 1 { return Some(false); }
    if code != 0 { return None; }
    let (code, out) = git(dir, &["ls-files", "--others", "--exclude-standard", "--", "."])?;
    if code != 0 { return None; }
    Some(out.trim().is_empty())
}

let t0 = Instant::now();
let store = DataStore::new();
let devroot = store.root.parent().unwrap().join("runtime").join("dev").join("libraries");
let mut names: Vec<String> = libs.split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty() && s != "*").collect();
if names.is_empty() {
    // one listing of data/ itself; nothing below it is read here
    if let Ok(rd) = fs::read_dir(&store.root) {
        for e in rd.flatten() {
            if e.path().join("meta.json").is_file() { names.push(e.file_name().to_string_lossy().to_string()); }
        }
    }
    names.sort();
}

let _guard = LOCK.lock().unwrap_or_else(|e| e.into_inner());
let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
let mut cache = CACHE.lock().unwrap_or_else(|e| e.into_inner());
let mut out = DataArray::new();
let mut changed = DataArray::new();
let mut hashed = 0i64;
for lib in names {
    let l0 = Instant::now();
    let mut o = DataObject::new();
    o.put_string("lib", &lib);
    let datapath = store.root.join(&lib);
    if !lib.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') || !datapath.join("meta.json").is_file() {
        o.put_string("state", "missing");
        out.push_object(o);
        continue;
    }
    // two small files: a store version ahead of the package means the
    // library came from elsewhere (git) since it was packaged here
    let sv = ver_of(&datapath.join("meta.json"));
    let pv = ver_of(&devroot.join(format!("{}.json", lib)));
    if let Some(v) = sv { o.put_int("store_version", v); }
    if let Some(v) = pv { o.put_int("package_version", v); }
    if !refresh {
        if let Some(c) = cache.iter().find(|c| c.0 == lib && now.saturating_sub(c.1) < CACHE_MS) {
            o.put_string("state", &c.2);
            o.put_string("how", "cache");
            o.put_int("files", c.3);
            if c.2 == "changed" { changed.push_string(&lib); }
            out.push_object(o);
            continue;
        }
    }
    let mut files = 0i64;
    let mut how = "stat";
    // The baseline: this device's package hash, or - for a library that got
    // here by git and was never packaged here - the commit that set the
    // version its meta.json carries (what was last published).
    let canon = fs::canonicalize(&datapath).unwrap_or_else(|_| datapath.clone());
    let mut gitbase: Option<String> = None;
    let pkg0: Option<String> = match fs::read_to_string(devroot.join(format!("{}.hash", lib))) {
        Ok(p) => Some(p.trim().to_string()),
        Err(_) => { gitbase = git_base(&canon); gitbase.as_ref().map(|c| format!("git:{}", c)) }
    };
    if let Some(c) = &gitbase {
        o.put_string("baseline", "git");
        o.put_string("base_commit", c);
    }
    let state: String = match pkg0 {
        None => "unpublished".to_string(),
        Some(pkg) => {
            let mut h = 0xcbf29ce484222325u64;
            if !walk(&datapath, "", 0, &mut h, &mut files) {
                "unknown".to_string()
            } else {
                let fp = format!("{:016x}", h);
                // <lib>.stat: the package hash it was checked against, then the
                // fingerprint seen clean, then the fingerprint seen changed.
                let statfile = devroot.join(format!("{}.stat", lib));
                let st = fs::read_to_string(&statfile).unwrap_or_default();
                let mut lines = st.lines();
                let (sh, sc, sd) = (lines.next().unwrap_or(""), lines.next().unwrap_or(""), lines.next().unwrap_or(""));
                if sh == pkg && sc == fp { "clean".to_string() }
                else if sh == pkg && sd == fp { "changed".to_string() }
                else {
                    // a suspect: the stats moved (or were never stamped, or the
                    // library was packaged again). Only now are the files read.
                    let verdict: Option<bool> = match &gitbase {
                        Some(c) => { how = "git"; git_clean(&canon, c) }
                        None => {
                            how = "hash";
                            hashed += 1;
                            let d = datapath.to_string_lossy().to_string();
                            let p = pkg.clone();
                            std::panic::catch_unwind(move || hash(d)).ok().map(|hh| hh.trim() == p)
                        }
                    };
                    match verdict {
                        None => "unknown".to_string(),
                        Some(clean) => {
                            let _ = fs::create_dir_all(&devroot);
                            let body = if clean { format!("{}\n{}\n\n", pkg, fp) } else { format!("{}\n\n{}\n", pkg, fp) };
                            let tmp = devroot.join(format!(".{}.{}.tmp.stat", lib, std::process::id()));
                            if fs::write(&tmp, body).is_ok() { let _ = fs::rename(&tmp, &statfile); }
                            if clean { "clean".to_string() } else { "changed".to_string() }
                        }
                    }
                }
            }
        }
    };
    o.put_string("state", &state);
    o.put_string("how", how);
    o.put_int("files", files);
    o.put_int("ms", l0.elapsed().as_millis() as i64);
    if state == "changed" { changed.push_string(&lib); }
    cache.retain(|c| c.0 != lib);
    if state != "unknown" { cache.push((lib.clone(), now, state, files)); }
    out.push_object(o);
}
let mut res = DataObject::new();
res.put_string("status", "ok");
res.put_boolean("dirty", changed.len() > 0);
res.put_array("changed", changed);
res.put_int("hashed", hashed);
res.put_int("ms", t0.elapsed().as_millis() as i64);
res.put_array("libraries", out);
res
}
