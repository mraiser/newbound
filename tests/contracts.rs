//! Command contracts from the kit-move ledgers (tools/kitmove/ledgers/).
//!
//! Each ledger lists the commands an app's page calls today. While the app
//! moves onto the kit, those commands must keep existing, keep taking the
//! params the page sends, keep their permission groups, and keep answering
//! each kind of user the way they do now. A change here is either a bug in
//! the move or a deliberate change, which then updates the ledger
//! (`tools/kitmove/ledger.py contracts <app>`) in the same PR.
//!
//! Commands that change the device, rebuild it, or need the peer library are
//! checked for existence, params and groups only; the ledger says why.

mod common;
use common::Instance;
use ndata::data::Data;
use ndata::dataarray::DataArray;
use ndata::dataobject::DataObject;
use std::fs;
use std::path::PathBuf;

fn ledgers() -> Vec<(String, DataObject)> {
    let dir = common::repo_root().join("tools").join("kitmove").join("ledgers");
    let mut out = Vec::new();
    let mut files: Vec<PathBuf> = match fs::read_dir(&dir) {
        Ok(rd) => rd.filter_map(|e| e.ok().map(|e| e.path())).collect(),
        Err(_) => return out,
    };
    files.sort();
    for p in files {
        let name = p.file_name().unwrap().to_string_lossy().to_string();
        // the curated ledger only: <app>.json
        if !name.ends_with(".json") || name.matches('.').count() != 1 {
            continue;
        }
        let text = fs::read_to_string(&p).unwrap();
        common::store_record("app", "controls"); // makes sure ndata is initialised
        out.push((name.trim_end_matches(".json").to_string(), DataObject::from_string(&text)));
    }
    out
}

fn contracts(led: &DataObject) -> Vec<DataObject> {
    if !led.has("contracts") {
        return Vec::new();
    }
    led.get_array("contracts").objects().into_iter().map(|d| d.object()).collect()
}

/// The command's implementation record: params and groups.
fn command_meta(lib: &str, ctl: &str, cmd: &str) -> Option<DataObject> {
    let controls = common::store_record(lib, "controls").get_object("data").get_array("list");
    let ctl_id = controls
        .objects()
        .into_iter()
        .map(|d| d.object())
        .find(|o| o.get_string("name") == ctl)?
        .get_string("id");
    let entry = common::store_record(lib, &ctl_id)
        .get_object("data")
        .get_array("cmd")
        .objects()
        .into_iter()
        .map(|d| d.object())
        .find(|o| o.get_string("name") == cmd)?;
    let rec = common::store_record(lib, &entry.get_string("id")).get_object("data");
    let ty = rec.get_string("type");
    Some(common::store_record(lib, &rec.get_string(&ty)).get_object("data"))
}

fn names(a: &DataArray) -> Vec<String> {
    a.objects()
        .into_iter()
        .map(|d| match d {
            Data::DObject(_) => d.object().get_string("name"),
            _ => Data::as_string(d),
        })
        .collect()
}

#[test]
fn ledger_commands_exist_take_their_params_and_keep_their_groups() {
    let mut problems = Vec::new();
    let mut n = 0;
    for (app, led) in ledgers() {
        for c in contracts(&led) {
            let full = c.get_string("cmd");
            let parts: Vec<&str> = full.split('.').collect();
            let (lib, ctl, cmd) = (parts[0], parts[1], parts[2]);
            n += 1;
            let meta = match command_meta(lib, ctl, cmd) {
                Some(m) => m,
                None => {
                    problems.push(format!("{}: {} no longer exists", app, full));
                    continue;
                }
            };
            let declared = if meta.has("params") { names(&meta.get_array("params")) } else { Vec::new() };
            for p in names(&c.get_array("sends")) {
                if !declared.contains(&p) {
                    problems.push(format!("{}: the page sends `{}` to {}, which no longer declares it", app, p, full));
                }
            }
            if c.has("groups") && !c.get_property("groups").is_null() {
                let want = c.get_string("groups");
                let have = if meta.has("groups") { meta.get_string("groups") } else { String::new() };
                if want != have {
                    problems.push(format!("{}: {} groups changed from `{}` to `{}`", app, full, want, have));
                }
            }
        }
    }
    assert!(n > 0, "no ledger contracts found in tools/kitmove/ledgers");
    assert!(problems.is_empty(), "contract changes:\n  {}", problems.join("\n  "));
}

#[test]
fn ledger_commands_answer_each_kind_of_user_as_before() {
    let mut problems = Vec::new();
    for (app, led) in ledgers() {
        let list: Vec<DataObject> = contracts(&led)
            .into_iter()
            .filter(|c| c.has("invoke") && !c.get_property("invoke").is_null())
            .collect();
        if list.is_empty() {
            continue;
        }
        let inst = Instance::start();
        let mut admin = inst.login_admin();
        let mut user = inst.login_user();
        let mut anon = inst.client();
        for c in list {
            let full = c.get_string("cmd");
            let parts: Vec<&str> = full.split('.').collect();
            let inv = c.get_object("invoke");
            let args = inv.get_object("args").to_string();
            let id = common::command_id(parts[0], parts[1], parts[2]);
            for (who, client) in [("admin", &mut admin), ("tester", &mut user), ("anonymous", &mut anon)] {
                if !inv.has(who) {
                    continue;
                }
                let want = inv.get_string(who);
                let r = client.exec(parts[0], &id, &args);
                let have = if r.status == 200 {
                    let j = r.json();
                    if j.has("status") { j.get_string("status") } else { "?".to_string() }
                } else {
                    "http-error".to_string()
                };
                if want != have {
                    problems.push(format!("{}: {} as {} answered `{}`, the ledger says `{}`", app, full, who, have, want));
                }
            }
        }
    }
    assert!(problems.is_empty(), "answers changed:\n  {}", problems.join("\n  "));
}
