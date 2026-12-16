use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use std::fs;
use std::path::{Path, PathBuf};
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["op", "repo"], || {
        let arg_0: String = o.get_string("op");
        let arg_1: String = o.get_string("repo");
        local_only(arg_0, arg_1)
    })
}

pub fn local_only(op: String, repo: String) -> DataObject {
// Local-only files: tracked files this box rewrites and has told git to ignore
// (git update-index --skip-worktree) - on the instance's own checkout the
// builder-written Cargo.lock, Cargo.toml, newbound_core/src/api.rs and
// src/generated_initializer.rs. git never overwrites such a file, so a
// checkout, merge or pull that has to change one refuses. park sets this box's
// copies aside and puts the tracked versions back so git can work; unpark puts
// the copies back and flags the files again. The copies and a manifest live in
// runtime/dev/local_only/<repo path>/ (instance-local) until unpark, so a run
// that stops in between loses nothing.
fn fail(msg: &str) -> DataObject {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", msg);
    o
}
fn git(path: &str, args: &[&str]) -> (bool, Vec<u8>, String) {
    match std::process::Command::new("git").arg("--no-optional-locks").arg("-C").arg(path).args(args).output() {
        Ok(o) => (o.status.success(), o.stdout, String::from_utf8_lossy(&o.stderr).trim().to_string()),
        Err(e) => (false, Vec::new(), format!("git could not be run: {}", e)),
    }
}
fn text(b: &[u8]) -> String { String::from_utf8_lossy(b).trim().to_string() }
fn canon(p: &str) -> String {
    Path::new(p).canonicalize().map(|c| c.to_string_lossy().to_string()).unwrap_or_else(|_| p.to_string())
}
// a registered repo name, or a path
fn resolve(repo: &str) -> String {
    let reg = crate::dev::git::repos::repos();
    if let Ok(repos) = reg.try_get_object("repos") {
        if let Ok(e) = repos.try_get_object(repo) {
            if let Ok(p) = e.try_get_string("path") { return canon(&p); }
        }
    }
    canon(repo)
}
fn save_dir(rp: &str) -> PathBuf {
    // inside the checkout's own git dir: never tracked, never swept, and it stays with the checkout
    let (ok, out, _) = git(rp, &["rev-parse", "--absolute-git-dir"]);
    let gd = if ok && !text(&out).is_empty() { PathBuf::from(text(&out)) } else { Path::new(rp).join(".git") };
    gd.join("newbound_local_only")
}
fn safe_rel(p: &str) -> bool {
    !p.is_empty() && !p.starts_with('/') && !p.split('/').any(|s| s.is_empty() || s == "." || s == "..")
}
fn load(dir: &Path) -> Vec<(String, String)> {
    let mut v = Vec::new();
    if let Ok(s) = fs::read_to_string(dir.join("manifest.json")) {
        if let Ok(w) = DataObject::try_from_string(&format!("{{\"a\":{}}}", s)) {
            if let Ok(m) = w.try_get_object("a") {
                if let Ok(a) = m.try_get_array("files") {
                    for f in a.objects() {
                        if let ndata::data::Data::DObject(_) = f {
                            let f = f.object();
                            let p = f.try_get_string("path").unwrap_or_default();
                            if safe_rel(&p) { v.push((p, f.try_get_string("blob").unwrap_or_default())); }
                        }
                    }
                }
            }
        }
    }
    v
}
fn save(dir: &Path, rp: &str, v: &Vec<(String, String)>) -> Result<(), String> {
    if v.is_empty() {
        let _ = fs::remove_dir_all(dir);
        return Ok(());
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut a = DataArray::new();
    for (p, b) in v {
        let mut f = DataObject::new();
        f.put_string("path", p);
        f.put_string("blob", b);
        a.push_object(f);
    }
    let mut m = DataObject::new();
    m.put_string("repo_path", rp);
    m.put_array("files", a);
    let tmp = dir.join("manifest.json.tmp");
    fs::write(&tmp, m.to_string()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, dir.join("manifest.json")).map_err(|e| e.to_string())
}
fn flagged(rp: &str) -> Result<Vec<String>, String> {
    let (ok, out, err) = git(rp, &["ls-files", "-v", "-z"]);
    if !ok { return Err(format!("git ls-files failed: {}", err)); }
    let mut v = Vec::new();
    for e in out.split(|b| *b == 0) {
        if e.len() > 2 && (e[0] == b'S' || e[0] == b's') && e[1] == b' ' {
            let p = String::from_utf8_lossy(&e[2..]).to_string();
            if safe_rel(&p) { v.push(p); }
        }
    }
    Ok(v)
}
fn names(v: &Vec<String>) -> String { v.join(", ") }

let op = op.trim().to_string();
let repo = repo.trim().to_string();
if repo.is_empty() { return fail("repo is required (a registered repo name or a path)"); }
let rp = resolve(&repo);
if !Path::new(&rp).join(".git").exists() { return fail(&format!("'{}' is not a git checkout", repo)); }
let dir = save_dir(&rp);
let mut man = load(&dir);

let mut o = DataObject::new();
o.put_string("status", "ok");
o.put_string("path", &rp);
let mut steps = DataArray::new();
let mut warnings = DataArray::new();
let mut errors = DataArray::new();

if op == "list" {
    let fl = match flagged(&rp) { Ok(v) => v, Err(e) => return fail(&e) };
    let mut a = DataArray::new();
    for p in &fl { a.push_string(p); }
    let mut b = DataArray::new();
    for (p, _) in &man { b.push_string(p); }
    o.put_int("count", fl.len() as i64);
    o.put_array("files", a);
    o.put_array("parked", b);
    return o;
}

if op == "park" {
    let fl = match flagged(&rp) { Ok(v) => v, Err(e) => return fail(&e) };
    let mut done: Vec<String> = Vec::new();
    for p in fl {
        if man.iter().any(|(q, _)| *q == p) { continue; }
        let work = Path::new(&rp).join(&p);
        if !work.is_file() { continue; }
        let (ok, out, err) = git(&rp, &["rev-parse", "--verify", "--quiet", &format!(":{}", p)]);
        if !ok { errors.push_string(&format!("{}: not set aside - git does not know its tracked version: {}", p, err)); continue; }
        let blob = text(&out);
        let dest = dir.join("files").join(&p);
        if let Some(d) = dest.parent() { let _ = fs::create_dir_all(d); }
        if let Err(e) = fs::copy(&work, &dest) { errors.push_string(&format!("{}: not set aside - could not copy it: {}", p, e)); continue; }
        // the manifest names the file before the tree is touched
        man.push((p.clone(), blob));
        if let Err(e) = save(&dir, &rp, &man) {
            man.pop();
            errors.push_string(&format!("{}: not set aside - could not write the manifest: {}", p, e));
            continue;
        }
        let (ok1, _, e1) = git(&rp, &["update-index", "--no-skip-worktree", "--", &p]);
        let (ok2, _, e2) = if ok1 { git(&rp, &["checkout", "--", &p]) } else { (false, Vec::new(), e1) };
        if !ok2 {
            let _ = fs::copy(&dest, &work);
            let _ = git(&rp, &["update-index", "--skip-worktree", "--", &p]);
            man.pop();
            let _ = save(&dir, &rp, &man);
            errors.push_string(&format!("{}: not set aside: {}", p, e2));
            continue;
        }
        done.push(p);
    }
    if !done.is_empty() {
        steps.push_string(&format!("set aside this box's copy of {} local-only file(s): {}", done.len(), names(&done)));
    }
    let mut a = DataArray::new();
    for p in &done { a.push_string(p); }
    o.put_int("count", done.len() as i64);
    o.put_int("parked", man.len() as i64);
    o.put_array("files", a);
    o.put_array("steps", steps);
    o.put_array("warnings", warnings);
    o.put_array("errors", errors);
    return o;
}

if op == "unpark" {
    if man.is_empty() {
        o.put_int("count", 0);
        o.put_int("parked", 0);
        o.put_array("files", DataArray::new());
        o.put_array("steps", steps);
        o.put_array("warnings", warnings);
        o.put_array("errors", errors);
        return o;
    }
    let (mid, _, _) = git(&rp, &["rev-parse", "--verify", "--quiet", "MERGE_HEAD"]);
    if mid { return fail("a merge is in progress - finish it (commit) or abort it (merge --abort) first; the local-only files stay set aside until then"); }
    let mut left: Vec<(String, String)> = Vec::new();
    let mut files = DataArray::new();
    let mut done: Vec<String> = Vec::new();
    for (p, blob) in man.drain(..) {
        let work = Path::new(&rp).join(&p);
        let saved = dir.join("files").join(&p);
        if !saved.is_file() {
            warnings.push_string(&format!("{}: its set-aside copy is missing - left as git has it, no longer ignored", p));
            continue;
        }
        let mut how = "same";
        let (tracked, out, _) = git(&rp, &["rev-parse", "--verify", "--quiet", &format!(":{}", p)]);
        if !tracked {
            how = "untracked";
            warnings.push_string(&format!("{}: no longer tracked here - this box's copy was put back as an untracked file", p));
        } else {
            let newblob = text(&out);
            if newblob != blob {
                // the tracked version changed underneath: fold the change into this box's copy
                let base = dir.join("base.tmp");
                let other = dir.join("other.tmp");
                let (b1, bo, _) = git(&rp, &["cat-file", "blob", &blob]);
                let (b2, oo, _) = git(&rp, &["cat-file", "blob", &newblob]);
                let mut merged = false;
                if b1 && b2 && fs::write(&base, &bo).is_ok() && fs::write(&other, &oo).is_ok() {
                    if let Ok(m) = std::process::Command::new("git").arg("merge-file").arg("-p").arg(&saved).arg(&base).arg(&other).output() {
                        if m.status.code() == Some(0) && fs::write(&saved, &m.stdout).is_ok() { merged = true; }
                    }
                }
                let _ = fs::remove_file(&base);
                let _ = fs::remove_file(&other);
                if merged { how = "merged"; }
                else {
                    how = "kept";
                    warnings.push_string(&format!("{}: its tracked version changed and the change does not combine cleanly with this box's copy - this box's copy was kept as it was (git show HEAD:{} shows the new tracked version)", p, p));
                }
            }
        }
        if let Some(d) = work.parent() { let _ = fs::create_dir_all(d); }
        if let Err(e) = fs::copy(&saved, &work) {
            errors.push_string(&format!("{}: could not put this box's copy back: {} - it is still in {}", p, e, saved.to_string_lossy()));
            left.push((p, blob));
            continue;
        }
        if tracked {
            let (ok, _, e) = git(&rp, &["update-index", "--skip-worktree", "--", &p]);
            if !ok { warnings.push_string(&format!("{}: put back, but git could not be told to ignore it again: {}", p, e)); }
        }
        let _ = fs::remove_file(&saved);
        let mut f = DataObject::new();
        f.put_string("path", &p);
        f.put_string("how", how);
        files.push_object(f);
        done.push(p);
    }
    if let Err(e) = save(&dir, &rp, &left) { errors.push_string(&format!("could not update the manifest: {}", e)); }
    if !done.is_empty() {
        steps.push_string(&format!("put back this box's copy of {} local-only file(s): {}", done.len(), names(&done)));
    }
    for w in warnings.objects() { if let ndata::data::Data::DString(x) = w { steps.push_string(&x); } }
    if errors.len() > 0 { o.put_string("status", "err"); o.put_string("msg", &errors.get_string(0)); }
    o.put_int("count", done.len() as i64);
    o.put_int("parked", left.len() as i64);
    o.put_array("files", files);
    o.put_array("steps", steps);
    o.put_array("warnings", warnings);
    o.put_array("errors", errors);
    return o;
}

fail("op must be list, park or unpark")
}
