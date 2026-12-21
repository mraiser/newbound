mod generated_initializer;

use std::env;
use flowlang::appserver::*;
use flowlang::buildrust::build_all;
use flowlang::buildrust::rebuild_rust_api;
use ndata::dataobject::DataObject;

fn main() {
  env::set_var("RUST_BACKTRACE", "1");
  {
    let data_ref = flowlang::init("data");
    generated_initializer::initialize_all_commands(data_ref);

    let params: Vec<String> = env::args().collect();
    if params.len() > 1{
      let x = &params[1];
      if x == "exec" {
        let lib = &params[2];
        let ctl = &params[3];
        let cmd = &params[4];
        let data = DataObject::from_string(&params[5]);
        let o = flowlang::command::Command::lookup(lib, ctl, cmd).execute(data);
        match o {
          Ok(o) => println!("\n{}", o.to_string()),
          // A failed flow: {status: "err", msg: what failed and where, flow_error: the details}.
          Err(e) => { println!("\n{}", e.to_envelope().to_string()); std::process::exit(1); }
        }
        return;
      }

      if x == "rebuild" {
        println!("REBUILDING ALL");
        build_all();
        rebuild_rust_api();
        return;
      }

      // newbound heal: rebuild every library crate that is stale for this
      // host (see heal_ffi_libs), including ones an earlier boot gave up on.
      if x == "heal" {
        init_globals();
        let (healed, failed) = heal_ffi_libs(true);
        println!("{} rebuilt, {} failed{}", healed, failed.len(),
          if failed.is_empty() { String::new() } else { format!(" ({})", failed.join(", ")) });
        std::process::exit(if failed.is_empty() { 0 } else { 1 });
      }

      if x == "recompile" {
        let lib = if params.len() > 2 { Some(params[2].to_owned()) } else { None };
        recompile(lib);
        return;
      }

      if x == "mcp" {
        init_globals();
        let sid = newbound_core::security::security::init::secure_id();
        newbound_core::security::security::init::admin_session(&sid);
        spawn_mcp_gc();
        mcp_run(&sid);
        return;
      }

      // newbound jstest [--no-check] [files or directories]: *.test.js and
      // *.test.ts files (type-checked first) run in the
      // JavaScript engine, with every library's commands reachable through
      // flowlang.call / flowlang.api.
      if x == "jstest" {
        #[cfg(feature = "javascript_runtime")]
        {
          init_globals();
          std::process::exit(flowlang::jscmd::run_tests(params[2..].to_vec()));
        }
        #[cfg(not(feature = "javascript_runtime"))]
        {
          eprintln!("newbound jstest needs the JavaScript runtime: build with --features=serde_support,javascript_runtime");
          std::process::exit(2);
        }
      }

      // newbound jsbundle: the esbuild bundle of every JavaScript/TypeScript
      // command that runs from one (imports, or TypeScript) - build output a
      // package ships so that its deployments need no esbuild or
      // node_modules. Exits 1 if any cannot be built.
      if x == "jsbundle" {
        #[cfg(feature = "javascript_runtime")]
        {
          let (done, failed) = flowlang::builder::javascript::build_bundles(&flowlang::datastore::DataStore::new());
          for label in &done { println!("bundled {}", label); }
          for (label, why) in &failed { eprintln!("FAILED {}: {}", label, why); }
          println!("{} bundled, {} failed", done.len(), failed.len());
          std::process::exit(if failed.is_empty() { 0 } else { 1 });
        }
        #[cfg(not(feature = "javascript_runtime"))]
        {
          eprintln!("newbound jsbundle needs the JavaScript runtime: build with --features=serde_support,javascript_runtime");
          std::process::exit(2);
        }
      }

      // newbound pytest [pytest args]: pytest inside the embedded Python
      // runtime, with every library's commands - newbound's Rust commands
      // included - reachable through flowlang.call / flowlang.api.
      if x == "pytest" {
        #[cfg(feature = "python_runtime")]
        {
          init_globals();
          std::process::exit(flowlang::pyenv::run_pytest(params[2..].to_vec()));
        }
        #[cfg(not(feature = "python_runtime"))]
        {
          eprintln!("newbound pytest needs the embedded Python runtime: build with --features=serde_support,python_runtime");
          std::process::exit(2);
        }
      }
    }

    spawn_boot_heal();

    #[cfg(not(feature = "webview"))]
    run();

    #[cfg(feature = "webview")]
    {
      use newbound_core::security::security::init::admin_session;
      use newbound_core::security::security::init::get_user;
      use newbound_core::security::security::init::secure_id;
      use flowlang::datastore::DataStore;
      use newbound_core::security::security::init::log_in;
      use core::time::Duration;
      use std::thread;
      use wry::{
        application::{
          event::{Event, WindowEvent},
          event_loop::{ControlFlow, EventLoop},
          window::WindowBuilder,
        },
        webview::WebViewBuilder,
      };

      thread::spawn(move || {
        run();
      });

      let beat = Duration::from_millis(10);
      let globals = DataStore::globals();
      while !globals.has("system") { thread::sleep(beat); }
      let system = globals.get_object("system");
      while !system.has("http_ready") { thread::sleep(beat); }

      let config = system.get_object("config");
      let user = get_user("admin").unwrap();
      let session_id = secure_id(); // audit C3
      admin_session(&session_id);

      let pass = user.get_string("password");
      if log_in(&session_id, "admin", &pass){
        let port = config.get_int("http_port");
        let default_app = system.get_string("default_app");

        let mut s = "http://localhost:".to_string();
        s += &port.to_string();
        s += "/";
        s += &default_app;
        s += "/index.html?sessionid=";
        s += &session_id;

        let event_loop = EventLoop::new();
        let window = WindowBuilder::new()
          .with_title("Newbound")
          .build(&event_loop).unwrap();
        let _webview = WebViewBuilder::new(window).unwrap()
          .with_url(&s).unwrap()
          .build().unwrap();

        event_loop.run(move |event, _, control_flow| {
          *control_flow = ControlFlow::Wait;

          match event {
            Event::WindowEvent {
              event: WindowEvent::CloseRequested,
              ..
            } => *control_flow = ControlFlow::Exit,
            _ => (),
          }
        });
      }
    }
  }
}

// Compile the FFI crate roots in one go - no source regeneration, just the
// same feature-matched cargo build the platform's compile path runs. With no
// library named, every library whose meta.json declares cargo.ffi is built;
// with one named, only that library's crate root is.
fn recompile(only: Option<String>) {
  use flowlang::datastore::DataStore;
  use newbound_core::dev::dev::compile::build_compile_command;
  use newbound_core::dev::dev::compile::execute_compile_command;

  let store = DataStore::new();
  let libs: Vec<String> = match only {
    Some(lib) => {
      if !store.root.join(&lib).join("meta.json").exists() {
        println!("ERROR: no such library: {}", lib);
        std::process::exit(1);
      }
      vec![lib]
    },
    None => {
      let mut v = Vec::new();
      if let Ok(entries) = std::fs::read_dir(&store.root) {
        for e in entries.flatten() {
          if let Some(name) = e.file_name().to_str() {
            let (_root, ffi) = store.lib_crate_info(name);
            if ffi { v.push(name.to_string()); }
          }
        }
      }
      v.sort();
      v
    }
  };

  let mut failed = Vec::new();
  for lib in &libs {
    let root = store.get_lib_root(lib).display().to_string();
    println!("RECOMPILING {} ({})", lib, &root);
    let (bad, err) = execute_compile_command(build_compile_command(), root);
    if bad {
      println!("{}", err);
      failed.push(lib.to_owned());
    }
  }
  println!("{} compiled, {} failed{}", libs.len() - failed.len(), failed.len(),
    if failed.is_empty() { String::new() } else { format!(" ({})", failed.join(", ")) });
  if !failed.is_empty() { std::process::exit(1); }
}

// Library crates that went stale under the host, rebuilt in place.
//
// A library with its own Rust crate (meta.json cargo.ffi) runs as a dylib the
// host hot-loads (flowlang::hotswap). Pulling core can move flowlang, and then
// every such dylib was built against the old one: hotswap refuses those that
// carry the ABI contract symbol ("ABI contract mismatch") and loads older ones
// unchecked. Nothing rebuilt them - dev.git.after_update skips the instance's
// own checkout, and a library repo's update only rebuilds what changed in it.
//
// A crate root is stale when hotswap did not load it, or when its Cargo.lock
// names a flowlang other than the host's. Each stale root goes through the
// platform's own activation (dev.dev.activate_lib: re-pin flowlang and ndata,
// regenerate, build the crate, hot-load it) - no restart.
//
// The server runs this in the background at boot; `newbound heal` runs it in
// the foreground. A root that fails is remembered against the host's ABI
// contract in runtime/dev/ffi_heal.json, so a crate that cannot build here (a
// Unix-only one on Windows) is not rebuilt on every start; it is tried again
// once flowlang moves, or by `newbound heal`. NEWBOUND_FFI_HEAL=0 turns the
// boot pass off.

struct StaleLib { lib: String, root: String, why: String }

fn host_flowlang() -> String {
  let c = flowlang::hotswap::contract();
  c.split(';').next().unwrap_or("").trim_start_matches("flowlang=").to_string()
}

// The flowlang version in a crate's Cargo.lock: what its dylib was last built
// against.
fn locked_flowlang(dir: &std::path::Path) -> Option<String> {
  let s = std::fs::read_to_string(dir.join("Cargo.lock")).ok()?;
  let mut in_flowlang = false;
  for line in s.lines() {
    let l = line.trim();
    if l == "[[package]]" { in_flowlang = false; }
    else if l == "name = \"flowlang\"" { in_flowlang = true; }
    else if in_flowlang && l.starts_with("version = ") {
      return Some(l["version = ".len()..].trim_matches('"').to_string());
    }
  }
  None
}

fn stale_ffi_libs() -> Vec<StaleLib> {
  use flowlang::datastore::DataStore;
  let store = DataStore::new();
  let host = host_flowlang();
  let loaded: Vec<String> = flowlang::hotswap::loaded().into_iter().map(|(root, _)| root).collect();

  let mut libs = Vec::new();
  if let Ok(entries) = std::fs::read_dir(&store.root) {
    for e in entries.flatten() {
      if !e.path().join("meta.json").exists() { continue; }
      if let Some(name) = e.file_name().to_str() { libs.push(name.to_string()); }
    }
  }
  libs.sort();

  // Several libraries can share one crate root (oneshot_base): one build each.
  let mut seen = std::collections::HashSet::new();
  let mut stale = Vec::new();
  for lib in libs {
    let (root, ffi) = store.lib_crate_info(&lib);
    if !ffi || !seen.insert(root.clone()) { continue; }
    let dir = store.get_lib_root(&lib);
    if !dir.join("Cargo.toml").exists() { continue; }
    let why = if !loaded.contains(&root) {
      "not loaded".to_string()
    } else {
      match locked_flowlang(&dir) {
        Some(v) if v != host => format!("built against flowlang {}, host has {}", v, host),
        _ => continue,
      }
    };
    stale.push(StaleLib { lib, root, why });
  }
  stale
}

// Returns how many crate roots were rebuilt and the libraries that failed.
// `force` retries roots an earlier pass gave up on under this same contract.
fn heal_ffi_libs(force: bool) -> (usize, Vec<String>) {
  use flowlang::datastore::DataStore;
  use newbound_core::dev::dev::activate_lib::activate_lib;

  let contract = flowlang::hotswap::contract().to_string();
  let file = DataStore::new().root.parent().unwrap().join("runtime").join("dev").join("ffi_heal.json");
  let mut gave_up = std::fs::read_to_string(&file).ok()
    .and_then(|s| DataObject::try_from_string(&s).ok())
    .unwrap_or_else(DataObject::new);
  let mut changed = false;
  let mut healed = 0;
  let mut failed = Vec::new();

  for s in stale_ffi_libs() {
    if !force && gave_up.has(&s.root) && gave_up.get_property(&s.root).is_string()
      && gave_up.get_string(&s.root) == contract {
      println!("heal: skipping {} ({}): it failed to build for this host before; `newbound heal` retries", s.lib, s.why);
      continue;
    }
    println!("heal: rebuilding {} ({})", s.lib, s.why);
    let lib = s.lib.clone();
    let r = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| activate_lib(lib)))
      .unwrap_or_else(|_| "ERROR: activation panicked".to_string());
    if r.starts_with("OK") {
      healed += 1;
      println!("heal: {} is live", s.lib);
      if gave_up.has(&s.root) { gave_up.remove_property(&s.root); changed = true; }
    } else {
      // A failed build answers with cargo's whole output: keep the tail.
      let lines: Vec<&str> = r.lines().collect();
      let tail = lines[lines.len().saturating_sub(12)..].join("\n");
      println!("heal: {} failed:\n{}", s.lib, tail);
      gave_up.put_string(&s.root, &contract);
      changed = true;
      failed.push(s.lib);
    }
  }

  if changed {
    if let Some(dir) = file.parent() { let _ = std::fs::create_dir_all(dir); }
    let _ = std::fs::write(&file, gave_up.to_string());
  }
  (healed, failed)
}

// The boot pass: after the server is up (HTTP listening, or a minute gone),
// on its own thread - a rebuild takes minutes and the server needs none of it
// to serve; each library comes live when its build finishes.
fn spawn_boot_heal() {
  if env::var("NEWBOUND_FFI_HEAL").map(|v| v == "0").unwrap_or(false) { return; }
  std::thread::spawn(|| {
    use flowlang::datastore::DataStore;
    let globals = DataStore::globals();
    for _ in 0..240 {
      if globals.has("system") && globals.get_object("system").has("http_ready") { break; }
      std::thread::sleep(std::time::Duration::from_millis(250));
    }
    let (healed, failed) = heal_ffi_libs(false);
    if healed > 0 || !failed.is_empty() {
      println!("heal: {} rebuilt, {} failed{}", healed, failed.len(),
        if failed.is_empty() { String::new() } else { format!(" ({})", failed.join(", ")) });
    }
  });
}

// ndata frees a dropped object only when gc() runs, and an MCP process runs it
// only inside a tools/call. Between calls flowlang's hotswap poller still reads
// every library's meta each tick, so an idle `newbound mcp` grew without bound
// (about 110 MB an hour with 24 libraries). The HTTP instance collects after
// every request; this is the same for a process that may get none for hours.
fn spawn_mcp_gc() {
  let _ = std::thread::Builder::new()
    .name("mcp-gc".to_string())
    .spawn(|| loop {
      std::thread::sleep(std::time::Duration::from_secs(30));
      flowlang::datastore::DataStore::gc();
    });
}

// flowlang::mcp::mcp::mcp::run, plus the session. Commands called over MCP
// are not gated (no check_security: stdio is local, admin trust), but many of
// them pass their nn_sessionid on to check_auth or read the session's user,
// and with no session behind it those answered as an anonymous caller:
// filtered search results, UNAUTHORIZED reads and writes, "Key '' not found".
// Here every tools/call gets nn_sessionid and nn_session set to the process's
// own admin session (security.security.init admin_session; it lives in THIS
// process's system.sessions only - the HTTP instance never sees it) before it
// is dispatched, replacing whatever the client sent - as app.service.init
// does for an HTTP request. Tool schemas still list nn_sessionid; any
// placeholder will do.
// A copy of flowlang's loop until its run() takes a pre-dispatch hook.
fn mcp_run(sid: &str) {
  use std::io::{self, BufRead, Write};
  use newbound_core::security::security::init::admin_session;

  eprintln!("[flow] MCP flow started - expecting JSON-RPC over stdin/stdout");
  // stdout is the JSON-RPC channel: a Python command's print() goes to stderr.
  flowlang::pycmd::stdout_is_protocol();

  let stdin = io::stdin();
  let stdout = io::stdout();
  let mut stdout_lock = stdout.lock();

  for line in stdin.lock().lines() {
    let line = match line {
      Ok(line) => line,
      Err(err) => { eprintln!("[flow] Error reading stdin: {}", err); break; }
    };
    if line.trim().is_empty() { continue; }

    match DataObject::try_from_string(&line) {
      Ok(query) => {
        if !query.has("id") || !query.get_property("id").is_number() {
          eprintln!("[flow] Ignoring message without a numeric id: {}", line);
          continue;
        }

        if query.has("method") && query.get_property("method").is_string()
          && query.get_string("method") == "tools/call"
          && query.has("params") && query.get_property("params").is_object() {
          let mut params = query.get_object("params");
          if !params.has("arguments") || !params.get_property("arguments").is_object() {
            params.put_object("arguments", DataObject::new());
          }
          // Made again if a command (app.app.login) retired it.
          let session = admin_session(sid);
          let mut arguments = params.get_object("arguments");
          arguments.put_string("nn_sessionid", sid);
          arguments.put_object("nn_session", session);
        }

        let response = flowlang::mcp::mcp::mcp::mcp(query);
        writeln!(stdout_lock, "{}", response.to_string()).unwrap();
        stdout_lock.flush().unwrap();
      }
      Err(err) => {
        eprintln!("[flow] Error during request: {}", err);
        let mut error = DataObject::new();
        error.put_int("code", -32603);
        error.put_string("message", &format!("Internal error: {}", err));
        let mut fallback = DataObject::new();
        fallback.put_string("jsonrpc", "2.0");
        fallback.put_null("id");
        fallback.put_object("error", error);
        writeln!(stdout_lock, "{}", fallback.to_string()).unwrap();
        stdout_lock.flush().unwrap();
      }
    }
  }

  eprintln!("[flow] Stream closed. Exiting MCP flow.");
}
