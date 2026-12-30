use ndata::dataobject::DataObject;
use std::fs;
use std::process::Command;
use std::process::Stdio;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["action"], || {
        let arg_0: String = o.get_string("action");
        autostart(arg_0)
    })
}

pub fn autostart(action: String) -> DataObject {
// "Start with this computer" (Applications > Settings > Starting up).
// action: status | on | off | handover. Always answers the state after the
// action; a failure is in `error`, never a half-done state.
// Linux: a systemd USER unit for this Newbound folder, run as the person who
// runs Newbound, never root. Starting before anyone signs in needs "linger";
// we try `loginctl enable-linger` (no sudo) and say so when it isn't allowed.
// macOS and Windows: not yet (supported = false, why = "notyet").
fn run(cmd: &str, args: &[&str]) -> (bool, String) {
  match Command::new(cmd).args(args).stdin(Stdio::null()).output() {
    Ok(out) => (out.status.success(), format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr)).trim().to_string()),
    Err(e) => (false, e.to_string()),
  }
}
// systemd unit values: % starts a specifier, so double it
fn sd(s: &str) -> String { s.replace('%', "%%") }

let action = action.trim().to_lowercase();
let mut o = DataObject::new();
o.put_string("action", &action);
o.put_string("os", std::env::consts::OS);
o.put_boolean("supported", false);
o.put_boolean("enabled", false);
o.put_boolean("managed", false);
o.put_boolean("linger", false);
if !["status", "on", "off", "handover"].contains(&action.as_str()) {
  o.put_string("error", "Unknown action. Use status, on, off or handover.");
  return o;
}

let cwd = fs::read_link("/proc/self/cwd").or_else(|_| std::env::current_dir()).unwrap_or_default();
let cwd_s = cwd.display().to_string();
// one start-up entry per Newbound folder, so two copies on one computer never share one
let mut h: u32 = 2166136261;
for b in cwd_s.bytes() { h ^= b as u32; h = h.wrapping_mul(16777619); }
let unit = format!("newbound-{:08x}.service", h);
let home = std::env::var("HOME").unwrap_or_default();
let file = format!("{}/.config/systemd/user/{}", home, unit);
let user = std::env::var("USER").ok().filter(|u| !u.is_empty()).unwrap_or_else(|| run("id", &["-un"]).1);
o.put_string("unit", &unit);
o.put_string("file", &file);
o.put_string("folder", &cwd_s);
o.put_string("user", &user);
o.put_string("log", &format!("journalctl --user -u {}", unit));
o.put_string("check", &format!("systemctl --user status {}", unit));

if std::env::consts::OS != "linux" {
  o.put_string("why", "notyet");
  if action != "status" { o.put_string("error", "Not on this system yet. It comes to Linux and the Raspberry Pi first."); }
  return o;
}
if std::path::Path::new("/.dockerenv").exists() || std::path::Path::new("/run/.containerenv").exists() {
  o.put_string("why", "container");
  if action != "status" { o.put_string("error", "This Newbound runs in a container. The container decides when it starts: use its restart setting."); }
  return o;
}
if !std::path::Path::new("/run/systemd/system").exists() {
  o.put_string("why", "nosystemd");
  if action != "status" { o.put_string("error", "This computer has no systemd, the start-up helper Newbound knows."); }
  return o;
}
let (mgr_ok, mgr_msg) = run("systemctl", &["--user", "show-environment"]);
if !mgr_ok {
  o.put_string("why", "nousermgr");
  o.put_string("detail", &mgr_msg);
  if action != "status" { o.put_string("error", &format!("Can't reach your systemd user manager: {}", mgr_msg)); }
  return o;
}
o.put_boolean("supported", true);

let cg = fs::read_to_string("/proc/self/cgroup").unwrap_or_default();
let managed = cg.contains(&format!("/{}", unit));
let mut error = String::new();

if action == "on" {
  let exe = match fs::read_link("/proc/self/exe") { Ok(p) => p.display().to_string(), Err(e) => { o.put_string("error", &format!("Can't find this program's path: {}", e)); return o; } };
  let path = std::env::var("PATH").unwrap_or_else(|_| "/usr/local/bin:/usr/bin:/bin".to_string());
  let text = format!("[Unit]\nDescription=Newbound ({folder})\nDocumentation=https://newbound.com\n# Turned on in Applications > Settings > Starting up. Turn off there to remove this file.\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nType=simple\nWorkingDirectory={folder}\nExecStart=\"{exe}\"\nEnvironment=NEWBOUND_HEADLESS=1\nEnvironment=\"PATH={path}\"\nRestart=on-failure\nRestartSec=5\n\n[Install]\nWantedBy=default.target\n",
    folder = sd(&cwd_s), exe = sd(&exe), path = sd(&path));
  let dir = format!("{}/.config/systemd/user", home);
  if let Err(e) = fs::create_dir_all(&dir) { error = format!("Can't make {}: {}", dir, e); }
  else if let Err(e) = fs::write(&file, &text) { error = format!("Can't write {}: {}", file, e); }
  else {
    let _ = run("systemctl", &["--user", "daemon-reload"]);
    let (ok, msg) = run("systemctl", &["--user", "enable", &unit]);
    if !ok {
      let _ = fs::remove_file(&file);
      let _ = run("systemctl", &["--user", "daemon-reload"]);
      error = format!("systemd refused the start-up file: {}", msg);
    } else if run("loginctl", &["show-user", &user, "-p", "Linger", "--value"]).1 != "yes" {
      // before sign-in needs linger; allowed without a password on many systems
      let (lok, lmsg) = run("loginctl", &["enable-linger", &user]);
      if !lok { o.put_string("linger_detail", &lmsg); }
    }
  }
}
if action == "off" {
  let _ = run("systemctl", &["--user", "disable", &unit]);
  if std::path::Path::new(&file).exists() {
    if let Err(e) = fs::remove_file(&file) { error = format!("Can't remove {}: {}", file, e); }
  }
  let _ = run("systemctl", &["--user", "daemon-reload"]);
}

let enabled = std::path::Path::new(&file).exists() && run("systemctl", &["--user", "is-enabled", &unit]).1 == "enabled";
let linger = run("loginctl", &["show-user", &user, "-p", "Linger", "--value"]).1 == "yes";
o.put_boolean("enabled", enabled);
o.put_boolean("managed", managed);
o.put_boolean("linger", linger);

if action == "handover" && error.is_empty() {
  // this copy was started by hand: stop it and let systemd start the unit
  if !enabled { error = "Turn it on first.".to_string(); }
  else if managed { error = "This copy already runs from the start-up file.".to_string(); }
  else {
    let pid = std::process::id();
    let script = format!("while kill -0 {} 2>/dev/null; do sleep 0.2; done; systemctl --user start {}", pid, unit);
    let mut w = Command::new("/bin/sh");
    w.arg("-c").arg(&script).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    #[cfg(unix)]
    { use std::os::unix::process::CommandExt; w.process_group(0); }
    match w.spawn() {
      Ok(_) => {
        // answer first, then leave; systemd starts the unit once we're gone
        std::thread::spawn(|| { std::thread::sleep(std::time::Duration::from_millis(750)); std::process::exit(0); });
        o.put_boolean("handing_over", true);
      }
      Err(e) => error = format!("Couldn't hand over: {}", e),
    }
  }
}
if !error.is_empty() { o.put_string("error", &error); }
o
}
