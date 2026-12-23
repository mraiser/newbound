use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use std::fs;
use std::path::Path;
use std::collections::HashMap;
use ndata::data::Data;
use ndata::dataarray::DataArray;
use crate::app::util::hash::hash;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["libs", "detail"], || {
        let arg_0: String = o.get_string("libs");
        let arg_1: bool = o.get_boolean("detail");
        publish_state(arg_0, arg_1)
    })
}

pub fn publish_state(libs: String, detail: bool) -> DataObject {
let store = DataStore::new();
let devroot = store.root.parent().unwrap().join("runtime").join("dev").join("libraries");
let me = DataStore::globals().try_get_object("system").ok()
    .and_then(|s| s.try_get_object("apps").ok())
    .and_then(|a| a.try_get_object("app").ok())
    .and_then(|a| a.try_get_object("runtime").ok())
    .and_then(|r| r.try_get_string("uuid").ok())
    .unwrap_or_default();
let mut out = DataArray::new();
let mut dirty = false;
for lib in libs.split(',').map(|s| s.trim()).filter(|s| !s.is_empty()) {
    let mut o = DataObject::new();
    o.put_string("lib", lib);
    let datapath = store.root.join(lib);
    if !lib.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') || !datapath.join("meta.json").is_file() {
        o.put_string("state", "missing");
        o.put_string("note", "no such library on this device");
        out.push_object(o);
        continue;
    }
    if let Some(v) = read_obj(&datapath.join("meta.json")).as_ref().and_then(ver) { o.put_int("store_version", v); }
    let pkg = read_obj(&devroot.join(format!("{}.json", lib)));
    let pv = pkg.as_ref().and_then(ver);
    if let Some(v) = pv { o.put_int("package_version", v); }
    if let Some(p) = &pkg {
        let source = if p.has("built_from") { "packaged on this device (not a publish)".to_string() }
            else if me.is_empty() { "packaged".to_string() }
            else if p.try_get_string("author").unwrap_or_default() == me { "published here".to_string() }
            else { format!("installed from {}", p.try_get_string("authorname").unwrap_or_default()) };
        o.put_string("source", &source);
    }
    let hashfile = devroot.join(format!("{}.hash", lib));
    if let Some(t) = fs::metadata(&hashfile).ok().and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()) { o.put_int("packaged_at", t.as_millis() as i64); }
    let dir = datapath.to_string_lossy().to_string();
    let state = match fs::read_to_string(&hashfile) {
        Err(_) => "unpublished",
        Ok(old) => {
            let d = dir.clone();
            match std::panic::catch_unwind(move || hash(d)) {
                Ok(h) => if h.trim() == old.trim() { "clean" } else { "changed" },
                Err(_) => { o.put_string("note", "the library folder could not be read"); "unknown" }
            }
        }
    };
    o.put_string("state", state);
    if state != "clean" { dirty = true; }
    if detail && state == "changed" {
        let zip = devroot.join(format!("{}_{}.zip", lib, pv.unwrap_or(-1)));
        match if zip.is_file() { zip_entries(&zip) } else { Err("the last package's zip is not on this device, so there is nothing to compare with".to_string()) } {
            Err(m) => o.put_string("note", &m),
            Ok(mut ents) => {
                let mut files: Vec<String> = Vec::new();
                walk(&datapath, "", &mut files);
                let mut diffs: Vec<(&str, String)> = Vec::new();
                for rel in files {
                    match ents.remove(&rel) {
                        None => diffs.push(("new", rel)),
                        Some((crc, size)) => {
                            let same = match fs::read(datapath.join(&rel)) {
                                Ok(b) => b.len() as u64 == size && crc32(&b) == crc,
                                Err(_) => false,
                            };
                            if !same { diffs.push(("modified", rel)); }
                        }
                    }
                }
                let mut gone: Vec<String> = ents.into_keys().collect();
                gone.sort();
                for rel in gone { diffs.push(("deleted", rel)); }
                o.put_int("count", diffs.len() as i64);
                if diffs.is_empty() { o.put_string("note", "no file differs from the package zip (the hash differs by file order or an empty folder)"); }
                let labels = store_labels(lib);
                let mut order: Vec<String> = Vec::new();
                let mut groups: HashMap<String, DataObject> = HashMap::new();
                for (st, rel) in diffs.iter().take(500) {
                    let (unit, ctl, what) = describe(lib, rel, &labels);
                    if !groups.contains_key(&unit) {
                        let mut g = DataObject::new();
                        g.put_string("unit", &unit);
                        g.put_string("ctl", &ctl);
                        g.put_array("items", DataArray::new());
                        groups.insert(unit.clone(), g);
                        order.push(unit.clone());
                    }
                    let mut item = DataObject::new();
                    item.put_string("state", st);
                    item.put_string("what", &what);
                    item.put_string("path", rel);
                    groups[&unit].get_array("items").push_object(item);
                }
                let mut ga = DataArray::new();
                for u in order { ga.push_object(groups[&u].clone()); }
                o.put_array("changes", ga);
            }
        }
    }
    out.push_object(o);
}
let mut res = DataObject::new();
res.put_string("status", "ok");
res.put_boolean("dirty", dirty);
res.put_array("libraries", out);
res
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
fn crc32(data: &[u8]) -> u32 {
    let mut t = [0u32; 256];
    for i in 0..256u32 {
        let mut c = i;
        for _ in 0..8 { c = if c & 1 != 0 { 0xEDB88320 ^ (c >> 1) } else { c >> 1 }; }
        t[i as usize] = c;
    }
    let mut c = !0u32;
    for b in data { c = t[((c ^ *b as u32) & 0xFF) as usize] ^ (c >> 8); }
    !c
}
// The zip's central directory: file name -> (crc32, uncompressed size).
// Read natively (no unzip): plain zip only, which is what Publish writes.
fn zip_entries(p: &Path) -> Result<HashMap<String, (u32, u64)>, String> {
    let b = fs::read(p).map_err(|e| format!("cannot read the package zip: {}", e))?;
    let u16at = |i: usize| u16::from_le_bytes([b[i], b[i + 1]]) as usize;
    let u32at = |i: usize| u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]);
    if b.len() < 22 { return Err("the package zip is not a zip".to_string()); }
    let mut e = b.len() - 22;
    while u32at(e) != 0x06054b50 {
        if e == 0 { return Err("the package zip is not a zip".to_string()); }
        e -= 1;
    }
    let off = u32at(e + 16);
    if off == 0xFFFF_FFFF { return Err("the package zip is too large to compare (zip64)".to_string()); }
    let mut p = off as usize;
    let mut m = HashMap::new();
    while p + 46 <= b.len() && u32at(p) == 0x02014b50 {
        let (n, x, k) = (u16at(p + 28), u16at(p + 30), u16at(p + 32));
        if p + 46 + n > b.len() { break; }
        let name = String::from_utf8_lossy(&b[p + 46..p + 46 + n]).to_string();
        if !name.ends_with('/') { m.insert(name, (u32at(p + 16), u32at(p + 24) as u64)); }
        p += 46 + n + x + k;
    }
    Ok(m)
}
fn walk(root: &Path, rel: &str, out: &mut Vec<String>) {
    let dir = if rel.is_empty() { root.to_path_buf() } else { root.join(rel) };
    let mut names: Vec<String> = match fs::read_dir(&dir) {
        Ok(rd) => rd.flatten().map(|e| e.file_name().to_string_lossy().to_string()).collect(),
        Err(_) => return,
    };
    names.sort();
    for n in names {
        let r = if rel.is_empty() { n } else { format!("{}/{}", rel, n) };
        if root.join(&r).is_dir() { walk(root, &r, out); } else { out.push(r); }
    }
}
/// One record a library's controls index reaches. kind: index | control |
/// component (name = timer | event) | command (name = the command's name,
/// empty when its record is missing) | impl (lang = rust, python, ...).
/// unit is "lib.control" (the bare lib for the index).
pub struct StoreRef {
    pub kind: &'static str,
    pub unit: String,
    pub ctl_id: String,
    pub ctl_name: String,
    pub name: String,
    pub lang: String,
}
/// Record id -> StoreRef for every record a library's controls index reaches:
/// controls, their commands and impls, timer/event components. THE path->store
/// resolver map: dev.git.store_status and publish_state both label from it.
pub fn store_labels(lib: &str) -> HashMap<String, StoreRef> {
    let mut m = HashMap::new();
    let store = DataStore::new();
    let has = |id: &str| {
        let mut s = id.to_string();
        while s.len() < 16 { s.push('_'); }
        store.root.join(lib).join(&s[0..4]).join(&s[4..8]).join(&s[8..12]).join(&s[12..16]).join(id).is_file()
    };
    let mk = |kind: &'static str, unit: &str, ctl_id: &str, ctl_name: &str, name: &str, lang: &str| StoreRef {
        kind, unit: unit.to_string(), ctl_id: ctl_id.to_string(), ctl_name: ctl_name.to_string(),
        name: name.to_string(), lang: lang.to_string(),
    };
    m.insert("controls".to_string(), mk("index", lib, "", "", "", ""));
    if !has("controls") { return m; }
    let d = store.get_data(lib, "controls").get_object("data");
    let list = match d.try_get_array("list").or_else(|_| d.try_get_array("controls")) { Ok(a) => a, _ => return m };
    for c in list.objects() {
        let co = match c { Data::DObject(_) => c.object(), _ => continue };
        let cid = match co.try_get_string("id") { Ok(s) => s, _ => continue };
        let cname = co.try_get_string("name").unwrap_or_else(|_| cid.clone());
        let unit = format!("{}.{}", lib, cname);
        m.insert(cid.clone(), mk("control", &unit, &cid, &cname, "", ""));
        if !has(&cid) { continue; }
        let cd = store.get_data(lib, &cid).get_object("data");
        for key in ["cmd", "event", "timer"] {
            let arr = match cd.try_get_array(key) { Ok(a) => a, _ => continue };
            for e in arr.objects() {
                let eid = match e {
                    Data::DString(s) => s,
                    Data::DObject(_) => match e.object().try_get_string("id") { Ok(s) => s, _ => continue },
                    _ => continue,
                };
                if key != "cmd" {
                    m.insert(eid, mk("component", &unit, &cid, &cname, key, ""));
                    continue;
                }
                if !has(&eid) {
                    m.insert(eid, mk("command", &unit, &cid, &cname, "", ""));
                    continue;
                }
                let ed = store.get_data(lib, &eid).get_object("data");
                let cmdname = ed.try_get_string("name").unwrap_or_else(|_| eid.clone());
                m.insert(eid, mk("command", &unit, &cid, &cname, &cmdname, ""));
                for k in ["rust", "python", "flow", "js", "java", "javascript", "typescript"] {
                    if let Ok(iid) = ed.try_get_string(k) {
                        if iid.len() >= 8 { m.insert(iid, mk("impl", &unit, &cid, &cname, &cmdname, k)); }
                    }
                }
            }
        }
    }
    m
}
fn ref_label(r: &StoreRef) -> String {
    match r.kind {
        "index" => "controls index".to_string(),
        "control" => format!("control '{}'", r.ctl_name),
        "component" => format!("{} of control '{}'", r.name, r.ctl_name),
        "command" => if r.name.is_empty() { "command record".to_string() } else { format!("command '{}' record", r.name) },
        _ => format!("command '{}' {}", r.name, r.lang),
    }
}
fn describe(lib: &str, rel: &str, labels: &HashMap<String, StoreRef>) -> (String, String, String) {
    let comps: Vec<&str> = rel.split('/').collect();
    let l = lib.to_string();
    if comps[0] == "meta.json" || comps[0] == "version.txt" { return (l, String::new(), format!("library metadata ({})", comps[0])); }
    if comps[0] == "_ASSETS" { return (l, String::new(), format!("asset {}", comps[1..].join("/"))); }
    if comps[0] == "_APPS" { return (l, String::new(), format!("publish metadata {}", comps[1..].join("/"))); }
    let fname = comps[comps.len() - 1];
    let (base, suffix) = if let Some(p) = fname.find("_patches") { (&fname[..p], "patches") }
        else if let Some(p) = fname.find('.') { (&fname[..p], &fname[p + 1..]) }
        else { (fname, "") };
    match labels.get(base) {
        None => (l, String::new(), format!("store record {} (not reachable from the controls index)", fname)),
        Some(r) => {
            let label = ref_label(r);
            let what = if suffix == "patches" { format!("{} - legacy patch journal", label) }
                else if suffix.is_empty() { label.clone() }
                else if label.starts_with("control") { format!("{} facet", suffix) }
                else { format!("{} source ({})", label, suffix) };
            (r.unit.clone(), r.ctl_id.clone(), what)
        }
    }

}
