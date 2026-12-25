use ndata::dataobject::DataObject;
use flowlang::datastore::DataStore;
use ndata::data::Data;
use ndata::dataarray::DataArray;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        tiles()
    })
}

pub fn tiles() -> DataObject {
// Dashboard tiles declare themselves: a control that can sit on a peer's
// dashboard (the Peers HUD's Add Control list) carries a `tile` facet - JSON
// text {title, desc?, big?, groups?, ...}. The facet ships with the library,
// so the list is DERIVED from what is installed: nothing registers at boot
// and a removed library's tiles are gone with it. This replaces libraries
// writing themselves into the runtime record controls_available. Entries
// still in that record are kept while their control exists and has no facet,
// so a library that has not adopted the facet keeps its tile. Read-only.
fn field(o: &DataObject, k: &str) -> String {
    o.try_get_string(k).unwrap_or_default().trim().to_string()
}
// The house idiom: wrap the text so a well-formed non-object never panics.
fn parse_any(text: &str) -> Option<DataObject> {
    DataObject::try_from_string(&format!("{{\"a\":{}}}", text)).ok()
}
fn defaults(o: &mut DataObject, key: &str, source: &str) {
    o.put_string("type", key);
    if o.try_get_boolean("big").is_err() { o.put_boolean("big", false); }
    if field(o, "position").is_empty() { o.put_string("position", "inline"); }
    if o.try_get_array("groups").is_err() {
        let mut g = DataArray::new();
        g.push_string("admin");
        o.put_array("groups", g);
    }
    o.put_string("source", source);
}

let store = DataStore::new();
let mut lib_ids: Vec<String> = Vec::new();
for l in crate::api::app::app::libs().objects() {
    if let Data::DObject(_) = l {
        let id = field(&l.object(), "id");
        if !id.is_empty() { lib_ids.push(id); }
    }
}
lib_ids.sort();

let mut out = DataObject::new();
let mut known: std::collections::HashSet<String> = std::collections::HashSet::new();
for lib in &lib_ids {
    if !store.exists(lib, "controls") { continue; }
    let index = store.get_data(lib, "controls");
    let list = match index.try_get_object("data") {
        Ok(d) => match d.try_get_array("list") { Ok(a) => a, Err(_) => continue },
        Err(_) => continue,
    };
    for c in list.objects() {
        let c = match c { Data::DObject(_) => c.object(), _ => continue };
        let ctl = field(&c, "name");
        let id = field(&c, "id");
        if ctl.is_empty() || id.len() < 16 || !id.is_ascii() { continue; }
        let key = format!("{}:{}", lib, ctl);
        known.insert(key.clone());
        // A facet is an attachment: a sibling file <id>.<facet> beside the
        // record. Probing it costs one stat per control and reads no record.
        let path = store.root.join(lib).join(&id[0..4]).join(&id[4..8])
            .join(&id[8..12]).join(&id[12..16]).join(format!("{}.tile", id));
        if !path.is_file() { continue; }
        let text = match std::fs::read_to_string(&path) { Ok(t) => t, Err(_) => continue };
        let wrapped = match parse_any(&text) { Some(w) => w, None => continue };
        let mut o = match wrapped.try_get_object("a") { Ok(o) => o.deep_copy(), Err(_) => continue };
        if field(&o, "title").is_empty() { continue; }
        defaults(&mut o, &key, "facet");
        out.put_object(&key, o);
    }
}
// Legacy registrations: only for a control that is still installed and does
// not declare itself.
if store.exists("runtime", "controls_available") {
    if let Ok(d) = store.get_data("runtime", "controls_available").try_get_object("data") {
        for (k, v) in d.objects() {
            let v = match v { Data::DObject(_) => v.object(), _ => continue };
            let key = field(&v, "type");
            if key.is_empty() || key != k || out.has(&key) || !known.contains(&key) { continue; }
            if field(&v, "title").is_empty() { continue; }
            // peer.reboot.init mirrors this command's answer into the record
            // for older viewers; a mirrored facet entry whose facet has since
            // gone must not come back as a legacy registration.
            if field(&v, "source") == "facet" { continue; }
            let mut o = v.deep_copy();
            defaults(&mut o, &key, "legacy");
            out.put_object(&key, o);
        }
    }
}
out
}
