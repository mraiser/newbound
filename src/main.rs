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

      if x == "recompile" {
        let lib = if params.len() > 2 { Some(params[2].to_owned()) } else { None };
        recompile(lib);
        return;
      }

      if x == "mcp" {
        init_globals();
        let sid = newbound_core::security::security::init::secure_id();
        mcp_session(&sid);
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

    #[cfg(not(feature = "webview"))]
    run();

    #[cfg(feature = "webview")]
    {
      use crate::security::security::init::get_user;
      use flowlang::flowlang::system::unique_session_id::unique_session_id;
      use ndata::dataobject::DataObject;
      use flowlang::datastore::DataStore;
      use crate::security::security::init::log_in;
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

      // FIXME - Make session creation a function
      let config = system.get_object("config");
      let user = get_user("admin").unwrap();
      let session_id = unique_session_id();
      let mut session = DataObject::new();
      session.put_int("count", 0);
      session.put_string("id", &session_id);
      session.put_string("username", "admin");
      session.put_object("user", user.clone());
      session.put_int("expire", i64::MAX);
      let mut sessions = system.get_object("sessions");
      sessions.put_object(&session_id, session.clone());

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

// The MCP server's own session. Commands called over MCP are not gated
// (no check_security: stdio is local, admin trust), but many of them pass
// their nn_sessionid on to check_auth or read the session's user, and with no
// session behind it those answered as an anonymous caller: filtered search
// results, UNAUTHORIZED reads and writes, "Key '' not found". This makes one
// admin session for the process, under the given id, in THIS process's
// system.sessions only - the HTTP instance never sees it. The user is a copy
// of the admin record without its password, so no command can hand the
// password back through nn_session. Safe to call again: it only acts when the
// session is gone (app.app.login retires the id it logs in).
fn mcp_session(sid: &str) {
  use flowlang::datastore::DataStore;
  use ndata::dataarray::DataArray;
  use newbound_core::security::security::init::{get_user, load_users};

  let mut system = DataStore::globals().get_object("system");
  if !system.has("sessions") { system.put_object("sessions", DataObject::new()); }
  let mut sessions = system.get_object("sessions");
  if sessions.has(sid) { return; }

  // security.security.init is what loads the users in the server; nothing
  // has run it here. With security off there are no users: a stand-in admin.
  if !system.has("users") { load_users(); }
  let mut user = match get_user("admin") {
    Some(u) => u.deep_copy(),
    None => {
      let mut u = DataObject::new();
      u.put_string("id", "admin");
      u.put_string("displayname", "System Administrator");
      let mut groups = DataArray::new();
      groups.push_string("admin");
      u.put_array("groups", groups);
      u.put_array("connections", DataArray::new());
      u
    }
  };
  if user.has("password") { user.remove_property("password"); }

  let mut session = DataObject::new();
  session.put_int("count", 0);
  session.put_string("id", sid);
  session.put_string("username", "admin");
  session.put_object("user", user);
  session.put_int("expire", i64::MAX);
  sessions.put_object(sid, session);
}

// flowlang::mcp::mcp::mcp::run, plus the session: every tools/call gets
// nn_sessionid and nn_session set to the MCP session before it is dispatched,
// replacing whatever the client sent - as app.service.init does for an HTTP
// request. Tool schemas still list nn_sessionid; any placeholder will do.
fn mcp_run(sid: &str) {
  use std::io::{self, BufRead, Write};
  use flowlang::datastore::DataStore;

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
          mcp_session(sid);
          let sessions = DataStore::globals().get_object("system").get_object("sessions");
          let mut arguments = params.get_object("arguments");
          arguments.put_string("nn_sessionid", sid);
          arguments.put_object("nn_session", sessions.get_object(sid));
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
