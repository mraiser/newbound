use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::peer::peer::public_address::{stun_servers, DEFAULT_STUN_SERVERS};

/// Who runs a STUN server, as people know them: Google, Cloudflare, Nextcloud, or its host.
fn stun_owner(s: &str) -> String {
  let host = s.rsplit_once(':').map(|x| x.0).unwrap_or(s).trim_start_matches('[').trim_end_matches(']').to_lowercase();
  if host.ends_with("google.com") { "Google".into() }
  else if host.ends_with("cloudflare.com") { "Cloudflare".into() }
  else if host.ends_with("nextcloud.com") { "Nextcloud".into() }
  else { host }
}
fn and_list(v: &[String]) -> String {
  match v.len() { 0 => String::new(), 1 => v[0].clone(), 2 => format!("{} and {}", v[0], v[1]),
    n => format!("{} and {}", v[..n - 1].join(", "), v[n - 1]) }
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        notices()
    })
}

pub fn notices() -> DataObject {
let d = match std::env::consts::OS { "macos" => "Mac", "windows" => "Windows PC", _ => "device" };
let mut items = DataArray::new();
if let Some(servers) = stun_servers() {
  let mut owners: Vec<String> = Vec::new();
  for s in &servers { let o = stun_owner(s); if !owners.contains(&o) { owners.push(o); } }
  let custom = servers.join(",") != DEFAULT_STUN_SERVERS;
  let who = and_list(&owners);
  let hosts: Vec<String> = servers.iter().map(|s| s.rsplit_once(':').map(|x| x.0.to_string()).unwrap_or(s.clone())).collect();
  let mut o = DataObject::new();
  o.put_string("id", "stun");
  o.put_string("name", "STUN servers");
  o.put_string("tech", &hosts.join(" \u{b7} "));
  o.put_string("license", "Their terms");
  o.put_string("out", "When you add a connection");
  o.put_boolean("outy", true);
  o.put_string("summary", &format!("Tell this {} its internet address, for your connection code.", d));
  o.put_string("what", &if custom {
    format!("Servers that answer one question: what does this {}\u{2019}s internet address look like from outside? Newbound asks the ones set in config.properties: {}.", d, who)
  } else {
    format!("Public servers that answer one question: what does this {}\u{2019}s internet address look like from outside? The ones Newbound asks are run by {}.", d, who)
  });
  o.put_string("why", &format!("Your connection code holds this {}\u{2019}s internet address, so the other device can reach it directly. Behind a home router, Newbound can\u{2019}t see that address by itself.", d));
  o.put_string("how", "When you open Add connection in Peers, Newbound sends one small question to each server at once, from the same port other devices will knock on. The answer goes into your code, and Newbound keeps it for 2 minutes. Nothing is sent on a timer or in the background.");
  o.put_string("spy", &format!("Each server sees this {}\u{2019}s internet address and port, and when you asked. The question holds nothing else: no name, no keys, not your code. The servers run under their own terms and may keep logs.", d));
  o.put_string("license_text", "Nothing to accept. They\u{2019}re public services, each under its owner\u{2019}s own terms. The code that asks them is ours.");
  o.put_string("safe", &format!("Only when you add a connection. {} You can turn them off, or use your own, with the stun_servers line in config.properties.",
    if owners.len() > 1 { format!("{} different owners, so no single one is needed.", ["", "One", "Two", "Three", "Four", "Five"].get(owners.len()).copied().unwrap_or("Several")) } else { String::new() }).replace("  ", " "));
  let mut n = DataArray::new();
  n.push_string("Turned off, a code made behind a home router may not let the other device reach you; then it only works on the same local network.");
  n.push_string("We haven\u{2019}t read their owners\u{2019} logging rules.");
  o.put_array("notes", n);
  items.push_object(o);
}
let mut out = DataObject::new();
out.put_string("device", d);
out.put_string("term", "services");
out.put_array("before", DataArray::new());
out.put_string("line", "");
out.put_array("items", items);
out

}
