use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::datastore::DataStore;
use crate::app::service::init::{origin_verdict, cross_site, command_refuses_cross_site, allowed_origins, do_get};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        test_cross_site()
    })
}

pub fn test_cross_site() -> DataObject {
let mut checks = DataArray::new();
let mut all_ok = true;
let mut add = |name:&str, ok:bool, detail:String| {
  let mut c = DataObject::new();
  c.put_string("check", name);
  c.put_boolean("ok", ok);
  c.put_string("detail", &detail);
  checks.push_object(c);
  if !ok { all_ok = false; }
};
let hdr = |pairs:&[(&str,&str)]| -> DataObject {
  let mut h = DataObject::new();
  for (k,v) in pairs { h.put_string(k, v); }
  h
};

// allowed_origins is set for part 2 only and put back afterwards.
let mut config = DataStore::globals().get_object("system").get_object("config");
let had = config.has("allowed_origins");
let before = if had { ndata::data::Data::as_string(config.get_property("allowed_origins")) } else { "".to_string() };
if had { config.remove_property("allowed_origins"); }

// 1. the Origin rule, nothing configured
let v = |o:Option<bool>| match o { None => "none", Some(true) => "own", Some(false) => "other" };
let cases: [(&str, &[(&str,&str)], &str, &str); 12] = [
  ("no Origin", &[("HOST","box:5773")], "none", ""),
  ("own address", &[("HOST","box:5773"),("ORIGIN","http://box:5773")], "own", ""),
  ("own address, case and slash", &[("HOST","Box:5773"),("ORIGIN","HTTP://BOX:5773/")], "own", ""),
  ("own address over https", &[("HOST","box.example"),("ORIGIN","https://box.example")], "own", ""),
  ("another site", &[("HOST","box:5773"),("ORIGIN","http://evil.example")], "other", "origin"),
  ("same host, other port", &[("HOST","box:5773"),("ORIGIN","http://box:8080")], "other", "origin"),
  ("Origin null", &[("HOST","box:5773"),("ORIGIN","null")], "other", "origin"),
  ("empty Origin", &[("HOST","box:5773"),("ORIGIN","")], "other", "origin"),
  ("reverse proxy, X-Forwarded-Host", &[("HOST","127.0.0.1:5773"),("X-FORWARDED-HOST","pub.example"),("ORIGIN","https://pub.example")], "own", ""),
  ("no Origin, Sec-Fetch-Site cross-site", &[("HOST","box:5773"),("SEC-FETCH-SITE","cross-site")], "none", "fetch"),
  ("no Origin, Sec-Fetch-Site same-origin / none", &[("HOST","box:5773"),("SEC-FETCH-SITE","same-origin")], "none", ""),
  ("own Origin wins over Sec-Fetch-Site", &[("HOST","box:5773"),("ORIGIN","http://box:5773"),("SEC-FETCH-SITE","cross-site")], "own", ""),
];
for (name, pairs, want_v, want_c) in cases.iter() {
  let h = hdr(pairs);
  let gv = v(origin_verdict(&h));
  let gc = cross_site(&h);
  add(name, gv == *want_v && gc == *want_c, format!("verdict {} (want {}), cross_site '{}' (want '{}')", gv, want_v, gc, want_c));
}

// 2. allowed_origins
config.put_string("allowed_origins", " https://pub.example/ , http://Other.example:8080 ");
let list = allowed_origins();
add("allowed_origins parsed", list == vec!["https://pub.example".to_string(), "http://other.example:8080".to_string()], format!("{:?}", list));
let h = hdr(&[("HOST","127.0.0.1:5773"),("ORIGIN","https://pub.example")]);
add("listed origin passes", origin_verdict(&h) == Some(true) && cross_site(&h) == "", v(origin_verdict(&h)).to_string());
let h = hdr(&[("HOST","127.0.0.1:5773"),("ORIGIN","http://pub.example")]);
add("listed host, other scheme refused", origin_verdict(&h) == Some(false), v(origin_verdict(&h)).to_string());
let h = hdr(&[("HOST","127.0.0.1:5773"),("ORIGIN","https://evil.example")]);
add("unlisted origin refused", origin_verdict(&h) == Some(false), v(origin_verdict(&h)).to_string());
if had { config.put_string("allowed_origins", &before); } else { config.remove_property("allowed_origins"); }
add("allowed_origins put back", allowed_origins().len() == if had { before.split(',').filter(|s| !s.trim().is_empty()).count() } else { 0 }, format!("{:?}", allowed_origins()));

// 3. which commands a cross-site request may reach
for (kind, app, cmd, want) in [
  ("", "app", "deletelib", false),
  ("origin", "app", "deletelib", true),
  ("fetch", "app", "deletelib", true),
  ("origin", "app", "asset", true),
  ("fetch", "app", "asset", false),
  ("origin", "app", "no_such_command_xyz", false),
  ("fetch", "app", "no_such_command_xyz", false),
] {
  let got = command_refuses_cross_site(kind, app, cmd);
  add("command_refuses_cross_site", got == want, format!("kind '{}' {}/{} -> {} (want {})", kind, app, cmd, got, want));
}

// 4. do_get answers 403 without running the command (deletelib is never reached)
for kind in ["origin", "fetch"] {
  let mut req = DataObject::new();
  req.put_string("path", "/app/deletelib");
  let mut params = DataObject::new();
  params.put_string("lib", "no_such_library_xyz");
  req.put_object("params", params);
  req.put_string("cross_site", kind);
  let r = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| do_get(req, "".to_string())));
  match r {
    Ok(res) => {
      let code = if res.has("code") { res.get_int("code") } else { 200 };
      add("do_get refuses command", code == 403, format!("kind '{}' /app/deletelib -> code {}", kind, code));
    }
    Err(_) => add("do_get refuses command", false, format!("kind '{}' panicked", kind)),
  }
}

let n = checks.len() as i64;
let mut out = DataObject::new();
out.put_string("status", if all_ok { "ok" } else { "err" });
out.put_boolean("all_ok", all_ok);
out.put_int("count", n);
out.put_array("checks", checks);
out
}
