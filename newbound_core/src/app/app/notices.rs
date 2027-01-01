use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

/// A program on the PATH (no shell, nothing run).
fn on_path(name: &str) -> bool {
  let file = if cfg!(windows) { format!("{}.exe", name) } else { name.to_string() };
  std::env::var_os("PATH").map(|p| std::env::split_paths(&p).any(|d| d.join(&file).is_file())).unwrap_or(false)
}
fn strs(v: &[&str]) -> DataArray { let mut a = DataArray::new(); for x in v { a.push_string(x); } a }
#[allow(clippy::too_many_arguments)]
fn mbo(id: &str, name: &str, tech: &str, license: &str, out: &str, outy: bool, summary: &str, a: [&str; 6], notes: &[&str]) -> DataObject {
  let mut o = DataObject::new();
  for (k, v) in [("id", id), ("name", name), ("tech", tech), ("license", license), ("out", out), ("summary", summary)] { o.put_string(k, v); }
  o.put_boolean("outy", outy);
  for (k, v) in ["what", "why", "how", "spy", "license_text", "safe"].iter().zip(a.iter()) { o.put_string(k, v); }
  o.put_array("notes", strs(notes));
  o
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        notices()
    })
}

pub fn notices() -> DataObject {
let d = match std::env::consts::OS { "macos" => "Mac", "windows" => "Windows PC", _ => "device" };
let mut items = DataArray::new();

// Rust: only when cargo is here (the ready-made bundle needs none)
if on_path("cargo") {
  let rustup = on_path("rustup");
  items.push_object(mbo("rust", "Rust", if rustup { "rustc + cargo, from rustup" } else { "rustc + cargo" }, "MIT or Apache 2.0",
    "When Newbound builds Rust code (crates.io)", true,
    &format!("Builds the Rust parts of Newbound and its libraries, on this {}.", d),
    [&format!("Rust, the language most of Newbound is written in: its compiler (rustc) and build tool (cargo){}.", if rustup { ", set up by rustup" } else { "" }),
     &format!("Newbound builds Rust code on this {}: when it\u{2019}s rebuilt, and when you install or change a library that has Rust code. That way the program fits this {} exactly.", d, d),
     "Newbound runs cargo build in its own folder. The first time, cargo downloads the code libraries it needs from crates.io and keeps them. Reinstall, in Device settings \u{203a} Advanced, also runs rustup update.",
     "Only while it builds: to crates.io for code libraries it doesn\u{2019}t have yet, and during Reinstall to Rust\u{2019}s own servers for updates. Not in between.",
     "MIT or Apache 2.0, both permissive. It builds Newbound; its license doesn\u{2019}t reach Newbound\u{2019}s code or yours.",
     "Cargo checks every download against its fingerprint in Cargo.lock. Newbound runs it only when it builds."],
    &["rustup update updates Rust for this whole user account, which can change other Rust projects on it.",
      "Newbound didn\u{2019}t install this copy, unless you used its Windows installer, which offers rustup."]));
}

// Python: only in a build with the Python runtime
if cfg!(feature = "python_runtime") {
  let bundled = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.join("python").is_dir())).unwrap_or(false);
  items.push_object(mbo("python", "Python", if bundled { "CPython 3.13 (python-build-standalone)" } else { "this device\u{2019}s Python" }, "PSF", "No", false,
    "Runs the Newbound commands written in Python.",
    [if bundled { "Python, a programming language. This copy came with Newbound: CPython 3.13, packed by the python-build-standalone project, in the python folder next to Newbound." }
     else { "Python, a programming language. This Newbound uses the Python installed on this device." },
     "Some Newbound commands, and ones you write, are in Python.",
     "It runs inside Newbound when a Python command runs. Packages you add go in a virtual environment next to Newbound\u{2019}s data folder.",
     "Not by itself. It does what Python commands ask, and a command you add could connect out like any program.",
     "The Python Software Foundation license, permissive. It doesn\u{2019}t reach Newbound\u{2019}s code or yours.",
     if bundled { "One fixed version, packed when this release was built. Newbound never downloads or updates it later." } else { "Newbound never installs or updates it." }],
    if bundled { &["It brings small libraries of its own, each under its own license. We haven\u{2019}t checked every one.", "We didn\u{2019}t read Python\u{2019}s code; it\u{2019}s one of the most used languages."][..] }
    else { &["We can\u{2019}t vouch for a copy we didn\u{2019}t install."][..] }));
}

// Let's Encrypt: only in a build with Secure address (https)
#[cfg(feature = "https")]
{
  let on = crate::app::https::status::enabled();
  items.push_object(mbo("letsencrypt", "Let\u{2019}s Encrypt", "acme-v02.api.letsencrypt.org", "Their terms",
    if on { "With Secure address on (on now)" } else { "Only with Secure address on (off now)" }, on,
    &format!("Gives this {} a certificate, if you turn on Secure address.", d),
    ["A free, nonprofit service that hands out the certificates browsers trust.",
     "So phones and other computers can open this Newbound at an https address with no browser warning, and use its camera, mic and alerts.",
     "Only after you turn on Secure address in Device settings: Newbound asks for a certificate, proves the name is this device\u{2019}s through Newbound\u{2019}s own name server, and renews it when Let\u{2019}s Encrypt says it\u{2019}s time.",
     &format!("While Secure address is on, it talks to Let\u{2019}s Encrypt for the certificate and its renewals. Let\u{2019}s Encrypt sees this {}\u{2019}s internet address and the name the certificate is for.", d),
     "Let\u{2019}s Encrypt\u{2019}s Subscriber Agreement. Device settings shows it before you turn Secure address on.",
     &format!("Off by default. The certificate\u{2019}s keys are made on this {} and never leave it.", d)],
    &["Certificates are public: anyone can look up the names they were made for.",
      "The name server that proves the name is Newbound\u{2019}s own (newboundnetwork.com), so it isn\u{2019}t on this list."]));
}

// The code built into Newbound
items.push_object(mbo("libs", "Code inside Newbound", "Rust libraries \u{b7} jQuery 3.6.1 \u{b7} three.js \u{b7} CodeMirror 6 \u{b7} QRCode.js \u{b7} Noto Sans", "Permissive",
  "No", false, "Pieces of code and a font built into Newbound\u{2019}s program and pages.",
  ["Open-source pieces built into Newbound: a few hundred Rust code libraries (for things like JSON and encryption), jQuery, three.js for the 3D views, CodeMirror for the code editor, QRCode.js for connection codes, and the Noto Sans font for names in 3D.",
   "Writing all of them ourselves would take years. We replace some with our own code over time.",
   "They\u{2019}re part of Newbound. Nothing is fetched while you use it.",
   "No. None of them connects out by itself.",
   "Almost all permissive: MIT, Apache 2.0, BSD, ISC, Zlib and Unicode, and OFL for the font. Six of the Rust libraries use MPL 2.0, which only asks that changes to their own files stay open.",
   "Fixed versions. The Rust libraries are checked against their fingerprints in Cargo.lock when Newbound is built."],
  &["We didn\u{2019}t read every line of them.", "Newbound carries two copies of three.js, an older one and r180."]));

let mut out = DataObject::new();
out.put_string("device", d);
out.put_string("term", "software");
out.put_array("before", DataArray::new());
out.put_string("line", "");
out.put_array("items", items);
out

}
