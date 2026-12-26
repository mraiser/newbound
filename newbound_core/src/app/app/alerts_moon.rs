use ndata::dataobject::DataObject;
use crate::app::alerts::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        alerts_moon()
    })
}

pub fn alerts_moon() -> DataObject {
// The Alerts moon (asked by another device's Peers through peer.moons.ask): how many alerts
// on this device are unread (the device-wide `read` flag), with a count per kind. A pure
// read of runtime/app/alerts/recent.json: no lock, no write, never declared(). Counts and
// each kind's `what` only, never an alert's title or body.
let path = home().join("runtime").join("app").join("alerts").join("recent.json");
let rows: Vec<DataObject> = std::fs::read_to_string(&path).ok()
  .and_then(|s| DataObject::try_from_string(&s).ok())
  .and_then(|o| o.try_get_array("rows").ok())
  .map(|a| a.objects().into_iter().filter(|r| r.is_object()).map(|r| r.object()).collect())
  .unwrap_or_default();
let mut by: Vec<(String, String, i64)> = Vec::new();
for r in rows.iter() {
  if r.try_get_boolean("read").unwrap_or(false) { continue; }
  let kind = field(r, "kind");
  match by.iter_mut().find(|x| x.0 == kind) {
    Some(x) => x.2 += 1,
    None => {
      let what = clip(&field(r, "what"), 40);
      by.push((kind.clone(), if what.is_empty() { "Other".to_string() } else { what }, 1));
    }
  }
}
by.sort_by(|a, b| b.2.cmp(&a.2));
let n: i64 = by.iter().map(|x| x.2).sum();
let mut lines = DataArray::new();
let mut other = 0;
for (i, x) in by.iter().enumerate() {
  if by.len() > 5 && i >= 4 { other += x.2; continue; }
  let mut l = DataObject::new();
  l.put_int("n", x.2);
  l.put_string("what", &x.1);
  lines.push_object(l);
}
if other > 0 {
  let mut l = DataObject::new();
  l.put_int("n", other);
  l.put_string("what", "Other");
  lines.push_object(l);
}
let mut o = DataObject::new();
o.put_boolean("show", n > 0);
o.put_int("n", n);
if n > 0 { o.put_string("badge", &if n > 9 { "9+".to_string() } else { n.to_string() }); }
o.put_null("mark");
o.put_array("lines", lines);
reply_obj(o)

}
