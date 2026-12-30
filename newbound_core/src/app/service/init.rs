use ndata::dataobject::DataObject;
use std::thread;
use std::panic;
use std::fs;
use flowlang::datastore::*;
use std::net::TcpListener;
use flowlang::appserver::save_config;
use flowlang::appserver::fire_event;
use flowlang::flowlang::system::unique_session_id::unique_session_id;
use flowlang::flowlang::system::time::time;
use flowlang::flowlang::http::hex_decode::hex_decode;
use std::net::TcpStream;
use std::sync::Once;
// Removed: use state::Storage;
// Removed: use std::sync::RwLock;
use ndata::sharedmutex::GlobalSharedMutex; // Added for GlobalSharedMutex
use ndata::heap::Heap;
use flowlang::flowlang::file::mime_type::mime_type;
use flowlang::rfc2822date::RFC2822Date;
use std::path::Path;
use std::fs::metadata;
use flowlang::sha1::SHA1;
use flowlang::base64::Base64;
use flowlang::appserver::lookup_command_id;
use flowlang::command::Command;
use flowlang::appserver::add_event_hook;
use std::io::Write;
use std::io::Read;
use core::time::Duration;
use crate::peer::service::exec::exec;
use crate::security::security::init::check_security;
use ndata::Data;
use ndata::dataarray::DataArray;
use ndata::databytes::DataBytes;
// HTTP Basic (prep_request) uses these in every build, not only the non-webview boot login.
use crate::security::security::init::get_user;
use crate::security::security::init::log_in;

#[cfg(not(feature = "webview"))]
use flowlang::flowlang::system::system_call::system_call;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        init()
    })
}

pub fn init() -> String {
  START.call_once(|| {
    // Modified: Use GlobalSharedMutex's init method
    WEBSOCKHEAP.init(Heap::new());
  });

  let beat = Duration::from_millis(10);
  let system = DataStore::globals().get_object("system");
  while !system.has("security_ready") { thread::sleep(beat); }

  // Start HTTP
  thread::spawn(http_listen);

  let hook = |app: &str, event: &str, data: DataObject| {
    let de = Data::DString(event.to_string());
    // Modified: Use .lock() instead of .get().write().unwrap()
    let mut sockheap = WEBSOCKHEAP.lock();
    for sockref in sockheap.keys(){
      let sock = sockheap.get(sockref);
      let subs = sock.sub.clone();
      if subs.has(&app){
        let app_subs = subs.get_array(&app); // Renamed variable to avoid conflict
        if app_subs.index_of(de.clone()) != -1 {
          let stream = sock.stream.try_clone().unwrap();
          // FIXME - Remove the dead ones
          if !websock_message(stream, &sock.wlock, data.to_string()) {
            //sockheap.decr(sockref); // Ensure .decr() is available on Heap or via DerefMut
            println!("DEAD WEBSOCK {}", sockref);
          }
        }
      }
    }
  };
  add_event_hook(hook);

  "OK".to_string()
}

#[derive(Debug)]
pub struct WebsockConnection {
  pub stream: TcpStream,
  pub sub: DataObject,
  // Held for the whole of each frame written to this connection.
  pub wlock: std::sync::Arc<std::sync::Mutex<()>>,
}

static START: Once = Once::new();
// Modified: Replaced Storage<RwLock<Heap<WebsockConnection>>> with GlobalSharedMutex
pub static WEBSOCKHEAP: GlobalSharedMutex<Heap<WebsockConnection>> = GlobalSharedMutex::new();

// Maximum aggregate decoded bytes for one Content-Length or chunked body.
pub const MAX_RAW_BODY: usize = 64 * 1024 * 1024;
pub const MAX_CHUNK_LINE: usize = 4096;
pub const MAX_TRAILER_LINE: usize = 8192;
pub const MAX_TRAILER_BYTES: usize = 64 * 1024;

#[derive(Debug)]
pub struct ChunkedBodyError {
  pub code: i64,
  pub message: String,
}

impl ChunkedBodyError {
  fn bad_request(message: &str) -> Self {
    Self { code: 400, message: message.to_string() }
  }
  fn too_large() -> Self {
    Self { code: 413, message: "Request body exceeds the 64 MiB limit".to_string() }
  }
}

// Read a CRLF-terminated protocol line without accepting a bare LF, EOF, or
// an unbounded line. The delimiter is removed; every other byte is checked
// by the caller. This is deliberately separate from the legacy read_line,
// which is permissive and remains in use by existing MIME handling.
fn read_strict_crlf_line(stream: &mut TcpStream, limit: usize) -> Result<Vec<u8>, ChunkedBodyError> {
  let mut line = Vec::new();
  let mut one = [0u8; 1];
  loop {
    if stream.read_exact(&mut one).is_err() {
      return Err(ChunkedBodyError::bad_request("Truncated chunked request line"));
    }
    if one[0] == b'\n' {
      return Err(ChunkedBodyError::bad_request("Chunked request lines must end with CRLF"));
    }
    if one[0] == b'\r' {
      if stream.read_exact(&mut one).is_err() || one[0] != b'\n' {
        return Err(ChunkedBodyError::bad_request("Chunked request lines must end with CRLF"));
      }
      return Ok(line);
    }
    if line.len() >= limit {
      return Err(ChunkedBodyError::bad_request("Chunked request line is too long"));
    }
    line.push(one[0]);
  }
}

fn valid_token(token: &[u8]) -> bool {
  !token.is_empty() && token.iter().all(|b| matches!(b,
    b'!' | b'#' | b'$' | b'%' | b'&' | b'\'' | b'*' | b'+' | b'-' | b'.' |
    b'^' | b'_' | b'`' | b'|' | b'~' | b'0'..=b'9' | b'A'..=b'Z' | b'a'..=b'z'))
}

fn valid_chunk_extensions(line: &[u8]) -> bool {
  // RFC 9112 chunk-ext: *( ";" token [ "=" ( token / quoted-string ) ] ).
  // Whitespace around the size is intentionally not accepted; a quoted
  // extension value may contain HTAB/SP and the normal qdtext/quoted-pair
  // range, but never controls, CRLF, or an unterminated escape.
  let mut parts = line.splitn(2, |b| *b == b';');
  let size = parts.next().unwrap_or(&[]);
  if size.is_empty() || !size.iter().all(|b| b.is_ascii_hexdigit()) { return false; }
  let extensions = match parts.next() { Some(v) => v, None => return true };
  // splitn removed the semicolon separating size from the first extension.
  // Enter the parser positioned immediately AFTER that delimiter; subsequent
  // delimiters remain in `extensions` and are consumed at the loop bottom.
  let mut i = 0usize;
  while i < extensions.len() {
    let start = i;
    let start = i;
    while i < extensions.len() && extensions[i] != b';' && extensions[i] != b'=' { i += 1; }
    if !valid_token(&extensions[start..i]) { return false; }
    if i < extensions.len() && extensions[i] == b'=' {
      i += 1;
      if i < extensions.len() && extensions[i] == b'"' {
        i += 1;
        let mut closed = false;
        while i < extensions.len() {
          match extensions[i] {
            b'"' => { i += 1; closed = true; break; },
            b'\\' => {
              i += 1;
              if i >= extensions.len() || !matches!(extensions[i], b'\t' | b' '..=b'~' | 0x80..=0xff) { return false; }
              i += 1;
            },
            b'\t' | b' '..=b'!' | b'#'..=b'[' | b']'..=b'~' | 0x80..=0xff => i += 1,
            _ => return false,
          }
        }
        if !closed || (i < extensions.len() && extensions[i] != b';') { return false; }
      }
      else {
        let start = i;
        while i < extensions.len() && extensions[i] != b';' { i += 1; }
        if !valid_token(&extensions[start..i]) { return false; }
      }
    }
    if i < extensions.len() {
      if extensions[i] != b';' { return false; }
      i += 1;
    }
  }
  true
}

fn consume_trailers(stream: &mut TcpStream) -> Result<(), ChunkedBodyError> {
  let mut total = 0usize;
  loop {
    let line = read_strict_crlf_line(stream, MAX_TRAILER_LINE)?;
    if line.is_empty() { return Ok(()); }
    total = total.checked_add(line.len() + 2)
      .ok_or_else(|| ChunkedBodyError::bad_request("Trailer section is too large"))?;
    if total > MAX_TRAILER_BYTES {
      return Err(ChunkedBodyError::bad_request("Trailer section is too large"));
    }
    // No obs-fold or whitespace before the colon. Trailer field values are
    // consumed for framing only and are never exposed as request headers.
    let colon = line.iter().position(|b| *b == b':')
      .ok_or_else(|| ChunkedBodyError::bad_request("Malformed chunk trailer"))?;
    if !valid_token(&line[..colon]) { return Err(ChunkedBodyError::bad_request("Malformed chunk trailer name")); }
    if line[colon + 1..].iter().any(|b| !matches!(b, b'\t' | b' '..=b'~' | 0x80..=0xff)) {
      return Err(ChunkedBodyError::bad_request("Malformed chunk trailer value"));
    }
  }
}

// Decode exactly one chunked message. A successful return means the final
// zero-size chunk, its CRLF, and the complete trailer section were consumed;
// the next unread byte therefore belongs to the next request, if any.
pub fn read_chunked_body(stream: &mut TcpStream, max_body: usize) -> Result<Vec<u8>, ChunkedBodyError> {
  let mut decoded = Vec::new();
  loop {
    let size_line = read_strict_crlf_line(stream, MAX_CHUNK_LINE)?;
    if !valid_chunk_extensions(&size_line) {
      return Err(ChunkedBodyError::bad_request("Malformed chunk size or extension"));
    }
    let size_text = size_line.split(|b| *b == b';').next().unwrap_or(&[]);
    let size_text = std::str::from_utf8(size_text).unwrap_or("");
    let chunk_size = u64::from_str_radix(size_text, 16)
      .map_err(|_| ChunkedBodyError::bad_request("Chunk size is invalid or overflows"))?;
    if chunk_size > max_body as u64 || decoded.len() as u64 + chunk_size > max_body as u64 {
      return Err(ChunkedBodyError::too_large());
    }
    if chunk_size == 0 {
      // The trailer section starts immediately after this size line. When
      // empty, its first blank line supplies the final CRLF.
      consume_trailers(stream)?;
      return Ok(decoded);
    }
    let start = decoded.len();
    decoded.resize(start + chunk_size as usize, 0);
    if stream.read_exact(&mut decoded[start..]).is_err() {
      return Err(ChunkedBodyError::bad_request("Truncated chunk data"));
    }
    let mut crlf = [0u8; 2];
    if stream.read_exact(&mut crlf).is_err() || crlf != *b"\r\n" {
      return Err(ChunkedBodyError::bad_request("Chunk data must be followed by CRLF"));
    }
  }
}

// A listener on a port this machine will actually let us use: `want` first
// (0 = no preference). When the OS refuses `want` outright (PermissionDenied:
// on Windows a port inside a range Hyper-V, WSL or WinNAT reserved at boot -
// which can take a working port away after any restart; elsewhere a
// privileged port), the first port from 5773 up that binds. Fallbacks stay
// below 49152: Windows hands out the ports above and reserves them in blocks,
// so one saved from there can go bad later. A port another program holds
// (AddrInUse) is not replaced - that is usually a second Newbound on the same
// folder - and comes back as Err. `udp`: the port must bind for UDP as well
// (P2P uses one number for both). The String is a note for the log when the
// port is not the one asked for, else empty.
pub fn bind_port(ip: &str, want: u16, udp: bool, avoid: &[u16]) -> Result<(TcpListener, String), String> {
  let try_port = |p: u16| -> std::io::Result<TcpListener> {
    let l = TcpListener::bind((ip, p))?;
    if udp { std::net::UdpSocket::bind((ip, l.local_addr()?.port()))?; }
    Ok(l)
  };
  let mut note = String::new();
  if want != 0 {
    match try_port(want) {
      Ok(l) => return Ok((l, note)),
      Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => {
        note = format!("port {} is not available on this machine ({})", want, e);
      }
      Err(e) => return Err(format!("port {}: {}", want, e)),
    }
  }
  // A scanned port must be free on the wildcard address too: Windows lets a
  // specific address (127.0.0.1) bind beside another process's 0.0.0.0 on the
  // same port, and that process then answers everywhere but here.
  let unspecified = if ip.contains(':') { "::" } else { "0.0.0.0" };
  let free_everywhere = |p: u16| -> bool {
    if ip == unspecified { return true; }
    TcpListener::bind((unspecified, p)).is_ok()
      && (!udp || std::net::UdpSocket::bind((unspecified, p)).is_ok())
  };
  for p in 5773u16..49152 {
    if p == want || avoid.contains(&p) || !free_everywhere(p) { continue; }
    if let Ok(l) = try_port(p) {
      if !note.is_empty() { note = format!("{}; using {} instead", note, p); }
      return Ok((l, note));
    }
  }
  Err(if note.is_empty() { "no free port below 49152".to_string() } else { note })
}

pub fn http_listen() {
  let mut system = DataStore::globals().get_object("system");
  let mut config = system.get_object("config");
  let ipaddr = config.get_string("http_address");
  let port_str = config.get_string("http_port"); // Renamed to avoid conflict with port variable

  let b = port_str == "0";
  // A configured port the OS refuses is replaced for this run only: the
  // config keeps the owner's choice, and the log says where to go instead.
  let want: u16 = port_str.trim().parse().unwrap_or(0);
  let listener = match bind_port(&ipaddr, want, false, &[]) {
    Ok((l, note)) => { if !note.is_empty() { println!("HTTP {}", note); } l }
    Err(e) => panic!("HTTP could not listen: {}", e),
  };
  let port = listener.local_addr().unwrap().port();
  println!("HTTP TCP listening on port {}", port);

  config.put_int("http_port", port as i64);
  if b { save_config(config.clone()); }

  system.put_boolean("http_ready", true);
  // HTTPS on the same port, when the owner turned it on (Settings → Secure address).
  crate::app::https::listener::startup();

  // NEWBOUND_HEADLESS: set by the start-up file (dev.dev.autostart), so a copy
  // the computer starts never opens a browser, whatever config.properties says.
  #[cfg(not(feature = "webview"))]
  if std::env::var("NEWBOUND_HEADLESS").is_err() && (!config.has("headless") || !(Data::as_string(config.get_property("headless")) == "true".to_string())) {
    let user_opt = get_user("admin"); // Renamed to avoid conflict
    if user_opt.is_some(){
      thread::spawn(move || {
        let user = user_opt.unwrap();

        // FIXME - Make session creation a function
        let session_id = crate::security::security::init::secure_id(); // audit C3
        let mut session = DataObject::new();
        session.put_int("count", 0);
        session.put_string("id", &session_id);
        session.put_string("username", "admin");
        session.put_object("user", user.clone());
        let sessiontimeoutmillis = system.get_object("config").get_int("sessiontimeoutmillis");
        let expire = time() + sessiontimeoutmillis;
        session.put_int("expire", expire);
        let mut sessions = system.get_object("sessions");
        sessions.put_object(&session_id, session.clone());

        let pass = user.get_string("password");
        if log_in(&session_id, "admin", &pass){
          let default_app = system.get_string("default_app");

          let mut s = "http://localhost:".to_string();
          s += &port.to_string();
          s += "/";
          s += &default_app;
          s += "/index.html?sessionid=";
          s += &session_id;

          // the desktop's URL opener: open (macOS), the URL protocol
          // handler (Windows), xdg-open elsewhere
          let mut a = DataArray::new();
          if cfg!(target_os = "macos") { a.push_string("open"); }
          else if cfg!(windows) { a.push_string("rundll32"); a.push_string("url.dll,FileProtocolHandler"); }
          else { a.push_string("xdg-open"); }
          a.push_string(&s);
          system_call(a);
        }
      });
    }
  }

  let max_keep_alive = Duration::from_millis(3000);
  for stream_result in listener.incoming() { // Renamed stream to stream_result
    let mut stream = stream_result.unwrap();
    let _x = stream.set_read_timeout(Some(max_keep_alive));
    thread::spawn(move || {
      let remote_addr = stream.peer_addr().unwrap();
      // HTTPS on the same port: a TLS connection is served through a
      // decrypting loopback stream; remote_addr stays the real client.
      let mut is_tls = false;
      match crate::app::https::listener::wrap(&stream) {
        crate::app::https::listener::Wrapped::Tls(inner) => { stream = inner; is_tls = true; }
        crate::app::https::listener::Wrapped::Drop => { return; }
        crate::app::https::listener::Wrapped::Plain => {}
      }
//      let mut keepalivecount = 0;
      loop {
//        if keepalivecount > 0 { println!("keepalivecount {}", keepalivecount); }
        let mut line = match read_line_capped(&mut stream, MAX_REQUEST_LINE) {
          Ok(l) => l,
          Err(_) => { refuse_head(&mut stream, "414 URI Too Long"); return; }
        };
        let count = line.len();
//        println!("line len {}", count);
        if count == 0 { break; }
        // A request line must end in CRLF and read "METHOD SP PATH SP PROTOCOL";
        // anything else is answered 400 instead of panicking this thread.
        if !line.ends_with("\r\n") { refuse_head(&mut stream, "400 Bad Request"); return; }
        line.truncate(count-2);
        let count_space = match line.find(" ") {
          Some(i) => i,
          None => { refuse_head(&mut stream, "400 Bad Request"); return; }
        };
        let method = (&line[0..count_space]).to_string();
        line = (&line[count_space+1..]).to_string();
        let count_space_opt = line.find(" "); // Renamed count to count_space_opt
        if count_space_opt.is_none() {
          println!("HTTP TCP unexpected request protocol: {}", line);
          refuse_head(&mut stream, "400 Bad Request");
          return;
        }

        let count_space2 = count_space_opt.unwrap(); // Renamed count to count_space2
        let protocol = (&line[count_space2+1..]).to_string();
        let path = (&line[0..count_space2]).to_string();

        let mut headers = DataObject::new();
        let mut last = "".to_string();
        let mut header_count = 0usize;
        let mut header_bytes = 0usize;
        loop {
          let line_header = match read_line_capped(&mut stream, MAX_HEADER_LINE) {
            Ok(l) => l,
            Err(_) => { refuse_head(&mut stream, "431 Request Header Fields Too Large"); return; }
          };
          let mut count_header = line_header.len(); // Renamed count to count_header
          if count_header <= 2 {
            break;
          }
          // Folded continuation lines count too.
          header_count += 1;
          header_bytes += count_header;
          if header_count > MAX_HEADER_COUNT || header_bytes > MAX_HEADER_BYTES {
            refuse_head(&mut stream, "431 Request Header Fields Too Large");
            return;
          }
          if (&line_header[0..1]).to_string() != " ".to_string(){
            count_header = line_header.find(":").unwrap();
            let mut key = (&line_header[0..count_header]).to_string();
            key = key.to_uppercase();
            let mut val = (&line_header[count_header+1..]).to_string();
            val = val.trim().to_string();
            if !headers.has(&key) {
              headers.put_string(&key, &val);
            }
            else {
              let d = headers.get_property(&key);
              if d.is_array() {
                d.array().push_string(&val);
              }
              else {
                let old = d.string();
                let mut v = DataArray::new();
                v.push_string(&old);
                v.push_string(&val);
                headers.put_array(&key, v);
              }
            }
            last = key;
          }
          else {
            let d = headers.get_property(&last);
            if d.is_array(){
              let mut v = d.array();
              let n = v.len() - 1;
              let mut old = v.get_string(n);
              v.remove_property(n);
              old = old + "\r\n" + line_header.trim_end();
              v.push_string(&old);
            }
            else {
              let mut old = d.string();
              old = old + "\r\n" + line_header.trim_end();
              headers.put_string(&last, &old);
            }
          }
        }

        let mut querystring = "".to_string();
        let mut params = DataObject::new();
        let mut raw_body = DataBytes::from_bytes(&Vec::new());
        let mut request_error = "".to_string();
        let mut request_error_code = 400i64;
        let mut ka_force_close = false;
        let mut chunked_body = false;

        if headers.has("TRANSFER-ENCODING") {
          // HTTP/1.1 chunk framing is decoded before the existing content-type
          // handlers, so JSON POST, form POST, and DAV PUT all receive exactly
          // one decoded body. A declared Content-Length is ignored for chunked
          // messages; chunk bytes, never that stale length, delimit the request.
          let transfer_encoding = headers.get_string("TRANSFER-ENCODING");
          if transfer_encoding.eq_ignore_ascii_case("chunked") {
            match read_chunked_body(&mut stream, MAX_RAW_BODY) {
              Ok(body_buf) => {
                raw_body = DataBytes::from_bytes(&body_buf);
                headers.put_string("CONTENT-LENGTH", &body_buf.len().to_string());
                headers.remove_property("TRANSFER-ENCODING");
                chunked_body = true;
              },
              Err(e) => {
                request_error_code = e.code;
                request_error = e.message;
                // Consume this response only. Never interpret an invalid chunk
                // line, body suffix, or trailer as another HTTP request.
                ka_force_close = true;
              }
            }
          }
          else if !transfer_encoding.eq_ignore_ascii_case("identity") {
            request_error_code = 501;
            request_error = format!("Transfer-Encoding {} is not supported", transfer_encoding);
            // An unsupported coding has no known request boundary. Do not
            // reuse the connection and possibly parse its payload as HTTP.
            ka_force_close = true;
          }
        }

        // Owns this request's multipart upload dir (if any); dropped - and the dir
        // removed - when this request is finished, after the command has returned
        // and the response has been written.
        let mut upload_tmp = UploadDirGuard(None);
        if method == "POST" && !chunked_body && request_error.is_empty() {
          // A chunked body has already been consumed above and is passed to
          // the command as raw_body. Never read its payload a second time.
          // The legacy Content-Length POST parsers retain their socket path.
          let clstr = headers.try_get_string("CONTENT-LENGTH").unwrap_or_else(|_| "0".to_string());
          let ctstr = match headers.has("CONTENT-TYPE") {
            true => headers.get_string("CONTENT-TYPE"),
            false => "text/plain".to_string()
          };
          let max = match clstr.parse::<usize>() {
            Ok(n) => n,
            Err(_) => {
              request_error = "Invalid Content-Length".to_string();
              ka_force_close = true;
              0
            }
          };
          if max > MAX_RAW_BODY {
            request_error_code = 413;
            request_error = "Request body exceeds the 64 MiB limit".to_string();
            ka_force_close = true;
          }

          let s = ctstr.to_lowercase();
          // Form bodies (multipart and urlencoded) are read whole, exactly
          // Content-Length bytes (already capped at MAX_RAW_BODY), and parsed
          // from this buffer. The parsers never read the socket, so they cannot
          // grow past the declared length, wait for the read timeout on the
          // last value, or eat a pipelined next request.
          let mut form_buf: Vec<u8> = Vec::new();
          if request_error.is_empty() && !s.contains("application/json") && max > 0 {
            form_buf = vec![0; max];
            if let Err(e) = stream.read_exact(&mut form_buf) {
              request_error = format!("Error reading form body: {}", e);
              ka_force_close = true;
              form_buf = Vec::new();
            }
          }
          let mut form: &[u8] = &form_buf[..];
          if request_error.is_empty() && s.contains("application/json") {
            if max > 0 {
                let mut body_buf = vec![0; max];
                match stream.read_exact(&mut body_buf) {
                    Ok(_) => {
                        let body_str = String::from_utf8_lossy(&body_buf).to_string();
                        let json_params = DataObject::from_string(&body_str);
                        params = json_params;
                    },
                    Err(e) => {
                        request_error = format!("Error reading JSON body: {}", e);
                        ka_force_close = true;
                    }
                }
            }
          }
          else if request_error.is_empty() && s.starts_with("multipart/form-data") {
            // MULTIPART
            let boundary = ctstr.split("boundary=").nth(1).map(|s| s.trim_matches('"'));
            if let Some(boundary_str) = boundary {
                let boundary_sep = "--".to_string() + boundary_str;
                let boundary_end = boundary_sep.clone() + "--";

                // Private per-request dir (random name, 0700). When it cannot be
                // created safely, file parts are dropped; text fields still parse.
                upload_tmp.0 = new_upload_dir();
                if upload_tmp.0.is_none() {
                    println!("Failed to create upload temp dir; file parts will be dropped");
                }
                let mut upload_seq = 0;

                // Read until first boundary
                loop {
                    let line = read_line(&mut form);
                    if line.is_empty() { break; } // End of body
                    if line.trim() == boundary_sep { break; } // Found start
                }

                // Loop over parts
                loop {
                    let part_headers = parse_mime_headers(&mut form);
                    if !part_headers.has("CONTENT-DISPOSITION") {
                        // Invalid part, probably end of stream
                        break;
                    }

                    let (name, filename_opt) = parse_content_disposition(&part_headers.get_string("CONTENT-DISPOSITION"));
                    if name.is_empty() { continue; } // Skip part with no name

                    let mut part_data: Vec<u8> = Vec::new();
                    let mut is_end = false;

                    // Read part body
                    loop {
                        let line_bytes_res = read_line_as_bytes(&mut form);
                        if line_bytes_res.is_err() { 
                            is_end = true; // Stream ended unexpectedly
                            break; 
                        }
                        let line_bytes = line_bytes_res.unwrap();
                        
                        // Check if this line is a boundary
                        let line_trimmed = trim_bytes_crlf(&line_bytes); // Trim only \r\n
                        
                        if line_trimmed == boundary_sep.as_bytes() {
                            break; // End of this part
                        }
                        if line_trimmed == boundary_end.as_bytes() {
                            is_end = true;
                            break; // End of all parts
                        }
                        
                        // Not a boundary, add to data
                        part_data.extend_from_slice(&line_bytes);
                    }
                    
                    // We read one line too many (the boundary). The *actual* data
                    // ends before the \r\n of the *previous* line.
                    if part_data.ends_with(b"\r\n") {
                        part_data.truncate(part_data.len() - 2);
                    }

                    // Process the data
                    if let Some(filename) = filename_opt {
                        if !filename.is_empty() {
                            // It's a file
                            // Server-chosen name; the client's filename is only a
                            // sanitized display param (<name>_filename), never a path.
                            if let Some(temp_dir) = upload_tmp.0.as_ref() {
                                let temp_path = temp_dir.join(format!("upload_{}", upload_seq));
                                upload_seq += 1;
                                if let Err(e) = write_upload_file(&temp_path, &part_data) {
                                    println!("Failed to write temp file: {}", e);
                                } else {
                                    params.put_string(&name, temp_path.to_str().unwrap_or(""));
                                    if let Some(display) = safe_upload_name(&filename) {
                                        params.put_string(&(name.clone() + "_filename"), &display);
                                    }
                                }
                            }
                        } else {
                             // Field with an empty filename, treat as text
                             params.put_string(&name, &String::from_utf8_lossy(&part_data));
                        }
                    } else {
                        // It's form data
                        params.put_string(&name, &String::from_utf8_lossy(&part_data));
                    }

                    if is_end { break; }
                }

                // No cleanup here: upload_tmp (UploadDirGuard) removes the dir when
                // the request is finished, so commands can read their tempfile params.

            } else {
                println!("Multipart request without boundary!");
            }
          }
          else if request_error.is_empty() {
            // DEFAULT: Handle application/x-www-form-urlencoded
            let mut max_i64 = max as i64; // Use i64 for compatibility with old logic
            while max_i64 > 0 {
              let mut b_post = false; // Renamed b to b_post
              let mut buf = vec![];
              let n = read_until(&mut form, b'=', &mut buf);
              max_i64 -= n as i64;
              let mut key = String::from_utf8_lossy(&buf).to_string();
              if key.ends_with("=") {
                key = (&key[..n-1]).to_string();
              }

              buf = vec![];
              let n_val = read_until(&mut form, b'&', &mut buf); // Renamed n to n_val
              max_i64 -= n_val as i64;
              let mut value = String::from_utf8_lossy(&buf).to_string();
              if value.ends_with("&") {
                value = (&value[..n_val-1]).to_string();
              }
              else { b_post = true; }

              key = key.replace("+"," ");
              value = value.replace("+"," ");
              key = hex_decode(key);
              value = hex_decode(value);

              params.put_string(&key, &value);

              if b_post { break; }
            }
          }
        }

        else if method != "GET" && method != "HEAD" && !chunked_body {
          // Chunked bodies of every method were already consumed above.
          // Preserve arbitrary non-POST request bodies (WebDAV PUT/PROPFIND,
          // JSON PATCH, etc.) without decoding or newline transformation.
          // Consume or reject the body on every path so keep-alive stays framed.
          let content_length = headers.try_get_string("CONTENT-LENGTH").unwrap_or_else(|_| "0".to_string());
          let body_len = match content_length.parse::<usize>() {
            Ok(n) => n,
            Err(_) => {
              request_error = "Invalid Content-Length".to_string();
              ka_force_close = true;
              0
            }
          };
          if request_error.is_empty() && body_len > MAX_RAW_BODY {
            request_error_code = 413;
            request_error = "Request body exceeds the 64 MiB limit".to_string();
            // The oversized payload is still on the socket. Do not consume
            // part of it and mistake its remainder for another request.
            ka_force_close = true;
          }
          if request_error.is_empty() && body_len > 0 {
            let mut body_buf = vec![0; body_len];
            match stream.read_exact(&mut body_buf) {
              Ok(_) => raw_body = DataBytes::from_bytes(&body_buf),
              Err(e) => {
                request_error = format!("Error reading request body: {}", e);
                ka_force_close = true;
              }
            }
          }
        }

        // Chunked JSON POST was decoded above, before the legacy POST branch.
        // Populate command params here, exactly as the Content-Length JSON
        // branch does, rather than delivering only raw_body and losing fields.
        // Invalid UTF-8/JSON becomes a framed 400, not a listener-thread panic.
        if method == "POST" && chunked_body && request_error.is_empty() {
          let content_type = headers.try_get_string("CONTENT-TYPE").unwrap_or_else(|_| "text/plain".to_string());
          if content_type.to_lowercase().contains("application/json") {
            match String::from_utf8(raw_body.get_data()) {
              Ok(body_text) => {
                match DataObject::try_from_string(&format!("{{\"body\":{}}}", body_text)) {
                  Ok(wrapper) => {
                    let body_data = wrapper.get_property("body");
                    if body_data.is_object() { params = body_data.object(); }
                    else { request_error = "JSON request body must be an object".to_string(); }
                  },
                  Err(_) => { request_error = "Invalid JSON request body".to_string(); }
                }
              },
              Err(_) => { request_error = "JSON request body is not UTF-8".to_string(); }
            }
            if !request_error.is_empty() {
              request_error_code = 400;
              ka_force_close = true;
            }
          }
        }

        let cmd_path:String; // Renamed cmd to cmd_path
        if path.contains("?"){
          let i = path.find("?").unwrap();
          cmd_path = path[0..i].to_string();
          querystring = path[i+1..].to_string();
          let mut oneline = querystring.to_owned();
          let mut oneparam:String;
          while oneline.len() > 0 {
            if oneline.contains("&")  {
              let i_amp = oneline.find("&").unwrap(); // Renamed i to i_amp
              oneparam = oneline[0..i_amp].to_string();
              oneline = oneline[i_amp+1..].to_string();
            }
            else {
              oneparam = oneline;
              oneline = "".to_string();
            }

            if oneparam.contains("=") {
              let i_eq = oneparam.find("=").unwrap(); // Renamed i to i_eq
              let key = hex_decode(oneparam[0..i_eq].to_string());
              let value = hex_decode(oneparam[i_eq+1..].to_string());
              params.put_string(&key, &value);
            }
          }
        }
        else {
          cmd_path = path;
        }
        let loc = remote_addr.to_string();
        headers.put_string("nn-userlocation", &loc);
        let mut request = DataObject::new();

        if headers.has("ACCEPT-LANGUAGE"){
          let lang = headers.get_string("ACCEPT-LANGUAGE");
          request.put_string("language", &lang);
        }
        else {
          request.put_string("language", "*");
        }

        //if headers.has("HOST"){
        //  let h = headers.get_string("HOST");
        //  request.put_string("host", &h);
        //}
        request.put_string("host", &headers.try_get_string("HOST").unwrap_or("".to_string()));

        //if headers.has("REFERER"){
        //  let h = headers.get_string("REFERER");
        //  request.put_string("referer", &h);
        //}
        request.put_string("referer", &headers.try_get_string("REFERER").unwrap_or("".to_string()));
        
        request.put_string("protocol", &protocol);
        request.put_string("path", &cmd_path);
        request.put_string("loc", &loc);
        // true when this connection is TLS (HTTPS on the same port).
        request.put_boolean("tls", is_tls);
        request.put_string("method", &method);
        request.put_string("querystring", &querystring);
        request.put_object("headers", headers.clone()); // Clone headers before moving to request
        request.put_object("params", params);
        request.put_bytes("body", raw_body);
        if !request_error.is_empty() {
          request.put_string("request_error", &request_error);
          request.put_int("request_error_code", request_error_code);
        }

        let now = time();
        request.put_int("timestamp", now);

        fire_event("app", "HTTP_BEGIN", request.clone());

        let mut ka;
        if headers.has("CONNECTION") { ka = headers.get_string("CONNECTION"); }
        else { ka = "close".to_string(); }
        if ka_force_close { ka = "close".to_string(); }

        let mut response_obj = DataObject::new(); // Renamed response to response_obj to avoid conflict
        let dataref = response_obj.data_ref;

        let result = panic::catch_unwind(|| {
          let mut p = DataObject::get(dataref);
          if !request_error.is_empty() {
            let mut o = DataObject::new();
            o.put_int("code", request_error_code);
            o.put_string("msg", "BAD REQUEST");
            o.put_string("mimetype", "text/plain; charset=utf-8");
            o.put_string("body", &request_error);
            p.put_object("a", o);
          }
          else {
            let o = handle_request(request.clone(), stream.try_clone().unwrap());
            p.put_object("a", o);
          }
        });

        match result {
          Ok(_x) => (),
          Err(e) => {
            let s = match e.downcast::<String>() {
              Ok(panic_msg) => format!("{}", panic_msg),
              Err(e) => match e.downcast::<&'static str>() {
                Ok(panic_msg) => panic_msg.to_string(),
                Err(_) => "unknown error".to_string()
              }
            };

            let o = server_error_page(&s);
            response_obj.put_object("a", o); // Use response_obj
          }
        }

        if headers.has("SEC-WEBSOCKET-KEY") {
          fire_event("app", "WEBSOCK_END", request.clone());
          let sockref = request.get_int("websocket_id");
          // Modified: Use .lock()
          WEBSOCKHEAP.lock().decr(sockref as usize);
        }
        else {
          let mut final_response = response_obj.get_object("a").clone(); // Use response_obj, Renamed response to final_response

          let body_content:String; // Renamed body to body_content
          let mimetype:String;
          let len:i64;
          let code:u16;
          let msg:String;
          let mut response_headers:DataObject; // Renamed headers to response_headers

          let mut isfile = final_response.has("file") && final_response.get_property("file").is_string();
          let mut isbytes = final_response.has("body") && final_response.get_property("body").is_bytes();

          if isbytes {
            let bytes = final_response.get_bytes("body");
            let mt = bytes.get_mime_type();
            if mt.is_some() { final_response.put_string("mimetype", &mt.unwrap()); }
            if bytes.current_len() == 3 && bytes.get_data() == [52, 48, 52] { // "404"
              let p = "html/404.html";
              if Path::new(&p).exists() {
                final_response.put_string("file", &p);
                final_response.put_string("mimetype", "text/html");
                isfile = true;
              }
              final_response.put_int("code", 404);
              final_response.put_string("msg", "NOT FOUND");
              isbytes = false;
            }
          }

          // A File answer that names no regular file is a 404, decided here - before code, msg,
          // type and length are read - so nothing downstream sends the path or opens a missing file.
          if isfile && !Path::new(&final_response.get_string("file")).is_file() {
            if final_response.has("len") { final_response.remove_property("len"); }
            if final_response.has("headers") && final_response.get_property("headers").is_object() {
              let mut h = final_response.get_object("headers");
              if h.has("Content-Length") { h.remove_property("Content-Length"); }
              if h.has("Content-Type") { h.remove_property("Content-Type"); }
            }
            let p = "html/404.html";
            if Path::new(&p).is_file() {
              final_response.put_string("file", &p);
              final_response.put_string("mimetype", "text/html");
            }
            else {
              final_response.remove_property("file");
              final_response.put_string("body", "Not found");
              final_response.put_string("mimetype", "text/plain");
              final_response.put_int("len", 9);
              isfile = false;
            }
            final_response.put_int("code", 404);
            final_response.put_string("msg", "NOT FOUND");
            isbytes = false;
          }

          if isfile { body_content = final_response.get_string("file"); }
          else if final_response.has("body") && final_response.get_property("body").is_string() { body_content = final_response.get_string("body"); }
          else { body_content = "".to_owned(); }

          if final_response.has("code") && final_response.get_property("code").is_int() { code = final_response.get_int("code") as u16; }
          else { code = 200; }

          if final_response.has("msg") && final_response.get_property("msg").is_string() { msg = final_response.get_string("msg"); }
          else {
            if code < 200 { msg = "INFO".to_string(); }
            else if code < 300 { msg = "OK".to_string(); }
            else if code < 400 { msg = "REDIRECT".to_string(); }
            else if code < 500 { msg = "CLIENT ERROR".to_string(); }
            else { msg = "SERVER ERROR".to_string(); }
          }

          if final_response.has("headers") && final_response.get_property("headers").is_object() { response_headers = final_response.get_object("headers"); }
          else { response_headers = DataObject::new(); }

          if final_response.has("mimetype") && final_response.get_property("mimetype").is_string() { mimetype = final_response.get_string("mimetype"); }
          else if response_headers.has("Content-Type") { mimetype = response_headers.get_string("Content-Type"); }
          else if isfile { mimetype = mime_type(cmd_path.clone()); } // Use cmd_path
          else { mimetype = "text/plain".to_string(); }

          if final_response.has("len") && final_response.get_property("len").is_int() { len = final_response.get_int("len"); }
          else if response_headers.has("Content-Length") { len = response_headers.get_int("Content-Length"); }
          else if isfile {
            let lenx = fs::metadata(&body_content);
            if lenx.is_ok() { len = lenx.unwrap().len() as i64; }
            else {
              final_response.put_int("code", 404); // Modify final_response
              final_response.put_string("msg", "NOT FOUND");
              isfile = false;
              len = -1;
            }
          }
          else if isbytes {
            let bytes = final_response.get_bytes("body");
            let x = bytes.stream_len();
            if x != 0 { len = x as i64; }
            else { len = -1; }
          }
          else { len = body_content.len() as i64; }

          // Range requests on files (RFC 9110 §14): one byte range gets 206
          // and just those bytes, so a browser can seek in a long video and a
          // download can resume. Several ranges, a malformed header or a
          // non-200 response get the whole file, as the RFC allows; a range
          // that starts past the end gets 416 and no body.
          let mut code = code;
          let mut msg = msg;
          let mut len = len;
          let mut range: Option<(u64, u64)> = None;
          let mut no_body = false;
          if isfile && code == 200 && len >= 0 && (method == "GET" || method == "HEAD") {
            response_headers.put_string("Accept-Ranges", "bytes");
            if let Ok(r) = headers.try_get_string("RANGE") {
              let total = len as u64;
              match byte_range(&r, total) {
                Some(Ok((a, b))) => {
                  range = Some((a, b));
                  code = 206;
                  msg = "Partial Content".to_string();
                  len = (b - a + 1) as i64;
                  response_headers.put_string("Content-Range", &format!("bytes {}-{}/{}", a, b, total));
                }
                Some(Err(())) => {
                  code = 416;
                  msg = "Range Not Satisfiable".to_string();
                  len = 0;
                  no_body = true;
                  response_headers.put_string("Content-Range", &format!("bytes */{}", total));
                }
                None => {}
              }
            }
          }

          let date = RFC2822Date::new(now).to_string();

          response_headers.put_string("Date", &date);
          response_headers.put_string("Content-Type", &mimetype);
          if len == -1 { ka = "close".to_string(); }
          else { response_headers.put_string("Content-Length", &len.to_string()); }
          // Every response advertises whether its connection can be reused.
          // HEAD retains the equivalent GET length but suppresses every body
          // representation below: regular files, byte streams, and strings.
          response_headers.put_string("Connection", &ka);

          // Request-framing errors are answered before handle_request creates
          // or refreshes a session. Do not panic trying to emit a session
          // cookie on that early-error path: the promised 400/413 response
          // must still reach the client and the connection must then close.
          if request.has("session") && request.get_property("session").is_object() {
            let session = request.get_object("session");
            if session.has("id") && session.get_property("id").is_string() {
              let session_id_cookie = session.get_string("id");
              let later = now + 31536000000;
              // SameSite=Lax: the browser keeps the cookie off requests made
              // by other sites (forms, fetch, images, script tags - the JSONP
              // callback path included) and sends it only on a top-level
              // link. Secure when this request came over TLS, so the cookie
              // never rides a plain-http request to this address.
              // The name is this instance's own (session_cookie_name), so a
              // second instance on the same host keeps its own cookie.
              let mut cookie = session_cookie_name() + "=" + &session_id_cookie + "; Path=/; Expires=" + &RFC2822Date::new(later).to_string() + "; SameSite=Lax";
              if request.has("tls") && request.get_boolean("tls") { cookie += "; Secure"; }
              response_headers.put_string("Set-Cookie", &cookie);
            }
          }

          // No blanket Access-Control-Allow-Origin. Only a site listed in
          // allowed_origins is named, and the answer then varies by Origin.
          let allowed = allowed_origins();
          if !allowed.is_empty() {
            response_headers.put_string("Vary", "Origin");
            let origin = request_origin(&headers);
            if !origin.is_empty() && allowed.contains(&origin) {
              response_headers.put_string("Access-Control-Allow-Origin", &origin);
            }
          }

          let mut reshead = "HTTP/1.1 ".to_string() + &code.to_string() + " " + &msg + "\r\n";
          for (k,v) in response_headers.objects() {
            let hv = Data::as_string(v);
            // audit C4, defence in depth: a header name or value carrying
            // CR or LF is never written (no response splitting).
            if k.contains('\r') || k.contains('\n') || hv.contains('\r') || hv.contains('\n') { continue; }
            reshead = reshead + &k + ": " + &hv + "\r\n";
          }
          reshead = reshead + "\r\n";

          if method == "HEAD" || no_body {
            let _x = stream.write(reshead.as_bytes());
          }
          else if let (true, Some((a, b))) = (isfile, range) {
            let _x = stream.write(reshead.as_bytes());
            if let Ok(mut file) = fs::File::open(&body_content) {
              use std::io::Seek;
              if file.seek(std::io::SeekFrom::Start(a)).is_ok() {
                let mut left = b - a + 1;
                let mut buf = vec![0u8; 65024];
                while left > 0 {
                  let want = core::cmp::min(left, buf.len() as u64) as usize;
                  let n = match std::io::Read::read(&mut file, &mut buf[..want]) { Ok(n) => n, Err(_) => break };
                  if n == 0 { break; }
                  if stream.write_all(&buf[..n]).is_err() { break; }
                  left -= n as u64;
                }
              }
            }
          }
          else if isfile {
            let _x = stream.write(reshead.as_bytes());
            let mut file = fs::File::open(&body_content).unwrap();
            let chunk_size = core::cmp::min(file.metadata().unwrap().len(), 65024) as usize;
            loop {
              let mut chunk = Vec::with_capacity(chunk_size);
              let n = std::io::Read::by_ref(&mut file).take(chunk_size as u64).read_to_end(&mut chunk).unwrap();
              if n == 0 { break; }
              let x = stream.write(&chunk);
              if x.is_err() { break; }
              if n < chunk_size { break; }
            }
          }
          else if isbytes {
            let bytes = final_response.get_bytes("body");
            let _x = stream.write(reshead.as_bytes());
            let mut timeout = 0;
            while bytes.is_read_open() {
              let chunk_size = core::cmp::max(0x4000, bytes.current_len()); // Ensure chunk_size is not zero if current_len is zero
              let chunk = bytes.read(chunk_size);
              let x = stream.write(&chunk);
              if x.is_err() { break; }
              if chunk.len() == 0 {
                timeout += 1;
                let beat = Duration::from_millis(timeout);
                thread::sleep(beat);
                if timeout > 246 { println!("Unusually long wait for stream data... Abort"); break; }
              }
              else { timeout = 0; }
            }
            bytes.close_read();
          }
          else {
            let full_response_str = reshead + &body_content; // Renamed response to full_response_str
            let _x = stream.write(full_response_str.as_bytes());
          }

          fire_event("app", "HTTP_END", final_response); // Use final_response

          let _x = stream.flush();
        }
        if ka.to_lowercase() != "keep-alive" { break; }

        DataStore::gc();
      }
    });
  }
}

// The server error page (DESIGN.md §X.20): "Something went wrong", Try
// again and a short reference. The page never repeats the address or anything
// from the request; what went wrong goes to the log only, under the same
// reference, so the two can be matched up.
pub fn server_error_page(detail: &str) -> DataObject {
  let reference = error_reference();
  println!("HTTP 500 [{}]: {}", reference, detail);
  let mut o = DataObject::new();
  match fs::read_to_string("html/500.html") {
    Ok(page) => {
      o.put_string("body", &page.replace("NB_ERROR_REF", &reference));
      o.put_string("mimetype", "text/html; charset=utf-8");
    }
    Err(_) => {
      o.put_string("body", &format!("Something went wrong. Reference for help: {}", reference));
      o.put_string("mimetype", "text/plain; charset=utf-8");
    }
  }
  o.put_int("code", 500);
  o.put_string("msg", "SERVER ERROR");
  o
}

// A short reference for one server error: 8 hex digits, from the time and a
// counter, so two errors in the same instant still differ.
pub fn error_reference() -> String {
  static N: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
  let n = N.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
  let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos() as u64).unwrap_or(0);
  let mut h: u64 = 0xcbf29ce484222325;
  for b in t.to_le_bytes().iter().chain(n.to_le_bytes().iter()) {
    h ^= *b as u64;
    h = h.wrapping_mul(0x100000001b3);
  }
  format!("{:08x}", (h >> 32) as u32)
}

pub fn handle_request(mut request: DataObject, stream: TcpStream) -> DataObject {
  // HTTPS is on: a plain-http request from another machine is sent to the
  // secure address before any session is touched or any command runs.
  if let Some(res) = https_redirect(&request) { return res; }
  let session_id = prep_request(request.clone());
  // The cross-site verdict is made HERE, from the headers a browser really
  // sent, and only recorded. do_get refuses commands on it (static files stay
  // public). peer.peer.local calls do_get directly for requests forwarded by
  // another peer: those never carry the mark, the peer session governs them.
  let cs = cross_site(&request.get_object("headers"));
  if !cs.is_empty() { request.put_string("cross_site", cs); }
  handle_websocket(request.clone(), stream, session_id.to_owned());
  do_get(request, session_id)
}

// A request header as a trimmed string; "" when absent. Header names are
// stored upper-case.
pub fn header_value(headers: &DataObject, name: &str) -> String {
  if !headers.has(name) { return "".to_string(); }
  Data::as_string(headers.get_property(name)).trim().to_string()
}

// allowed_origins= in config.properties: other sites that may use this server
// from a browser, e.g. allowed_origins=https://example.com (comma-separated,
// scheme://host[:port]). Empty for normal use. Read on every request. Needed
// behind a reverse proxy that rewrites Host and sends no X-Forwarded-Host.
pub fn allowed_origins() -> Vec<String> {
  let config = DataStore::globals().get_object("system").get_object("config");
  if !config.has("allowed_origins") { return Vec::new(); }
  Data::as_string(config.get_property("allowed_origins")).split(',')
    .map(|s| s.trim().trim_end_matches('/').to_lowercase())
    .filter(|s| !s.is_empty())
    .collect()
}

// The Origin header, lower-case, without a trailing slash; "" when absent.
pub fn request_origin(headers: &DataObject) -> String {
  header_value(headers, "ORIGIN").to_lowercase().trim_end_matches('/').to_string()
}

// SECURITY (audit C1), ONE rule for the websocket handshake and for HTTP
// commands: browsers send the session cookie to this server from pages of
// other sites, so a request that names its page (Origin) must come from this
// server's own address. None = no Origin header (curl, scripts, mount clients,
// same-origin GETs, links): not judged here. Some(true) = the Origin's
// host[:port] equals Host (or X-Forwarded-Host, which a browser cannot set,
// for reverse proxies), or the Origin is listed in allowed_origins.
// Some(false) = another site ("null" included).
pub fn origin_verdict(headers: &DataObject) -> Option<bool> {
  if !headers.has("ORIGIN") { return None; }
  let origin = request_origin(headers);
  let origin_host = origin.splitn(2, "://").nth(1).unwrap_or("").to_string();
  if origin_host.is_empty() { return Some(false); }
  for h in ["HOST", "X-FORWARDED-HOST"] {
    if header_value(headers, h).to_lowercase() == origin_host { return Some(true); }
  }
  Some(allowed_origins().iter().any(|a| a == &origin))
}

// How a request is cross-site: "" = it is not (or cannot be told);
// "origin" = its Origin is another site; "fetch" = no Origin, but the browser
// says Sec-Fetch-Site: cross-site (a link, redirect, image or script tag on
// another site; browsers send this header over https and to localhost only).
// A missing Sec-Fetch-Site passes: non-browser clients do not send it.
pub fn cross_site(headers: &DataObject) -> &'static str {
  match origin_verdict(headers) {
    Some(true) => "",
    Some(false) => "origin",
    None => if header_value(headers, "SEC-FETCH-SITE").to_lowercase() == "cross-site" { "fetch" } else { "" },
  }
}

// True when library and command both list the anonymous group: the command
// is public whoever asks, whatever the security setting.
fn open_to_anonymous(command: &Command) -> bool {
  let libraries = DataStore::globals().get_object("system").get_object("libraries");
  if !libraries.has(&command.lib) { return false; }
  let lib = libraries.get_object(&command.lib);
  if !lib.has("readers") || !lib.get_property("readers").is_array() { return false; }
  lib.get_array("readers").objects().into_iter().any(|g| Data::as_string(g) == "anonymous")
    && command.readers.iter().any(|r| r == "anonymous")
}

// Should the HTTP command app/cmd be refused for a request marked cross-site
// (kind from cross_site)? "origin": always. "fetch": unless the command is
// open to anonymous, so shared links, sign-in callbacks and public assets
// keep working when reached from another site. An unknown command is not
// refused here: it gets its 404 as usual.
pub fn command_refuses_cross_site(kind: &str, app: &str, cmd: &str) -> bool {
  if kind.is_empty() { return false; }
  let (found, db, id) = lookup_command_id(app.to_string(), cmd.to_string());
  if !found { return false; }
  if kind == "origin" { return true; }
  !open_to_anonymous(&Command::new(&db, &id))
}

// With a certificate loaded the same port still answers plain http. A request
// that arrived that way from another machine is answered with a redirect to
// the secure address and nothing else: no session, no cookie, no command. So
// a link on another site to http://this-server/... cannot run a command with
// a signed-in cookie. This machine itself (loopback) keeps plain http.
fn https_redirect(request: &DataObject) -> Option<DataObject> {
  if !crate::app::https::listener::loaded() { return None; }
  if !request.has("tls") || request.get_boolean("tls") { return None; }
  let loopback = request.get_string("loc").parse::<std::net::SocketAddr>().map(|a| match a.ip() {
    std::net::IpAddr::V4(v4) => v4.is_loopback(),
    std::net::IpAddr::V6(v6) => v6.is_loopback() || v6.to_ipv4_mapped().map(|v4| v4.is_loopback()).unwrap_or(false),
  }).unwrap_or(false);
  if loopback { return None; }

  let mut res = DataObject::new();
  let host = request.get_string("host").trim().to_string();
  if host.is_empty() || host.contains(|c: char| c.is_whitespace() || c == '/' || c == '\\' || c == '@' || c == '?' || c == '#') {
    res.put_int("code", 400);
    res.put_string("msg", "BAD REQUEST");
    res.put_string("mimetype", "text/plain; charset=utf-8");
    res.put_string("body", "This server answers on https.");
    return Some(res);
  }
  // The name the certificate covers for this host when there is one (an IP
  // address has a secure name); else the same host over https.
  let name = if host.starts_with('[') { host[1..].split(']').next().unwrap_or("").to_string() }
    else { host.rsplitn(2, ':').last().unwrap_or("").to_string() };
  let mut location = "https://".to_string() + &host;
  let su = crate::app::https::secure_url::secure_url(name);
  if su.has("url") { location = su.get_string("url"); }
  location += &request.get_string("path");
  let qs = request.get_string("querystring");
  if !qs.is_empty() { location += "?"; location += &qs; }

  res.put_int("code", 307);
  res.put_string("msg", "TEMPORARY REDIRECT");
  let mut h = DataObject::new();
  h.put_string("Location", &location);
  res.put_object("headers", h);
  res.put_string("mimetype", "text/plain; charset=utf-8");
  res.put_string("body", "This server answers on https.");
  Some(res)
}

pub fn basic_auth_enabled() -> bool {
  let config = DataStore::globals().get_object("system").get_object("config");
  config.has("basicauth") && Data::as_string(config.get_property("basicauth")) == "true"
}

// Parses "Basic <base64(user:pass)>" into (user, pass). None for any other
// scheme or a malformed value; never panics on client input.
pub fn basic_credentials(header: &str) -> Option<(String, String)> {
  let b = header.trim().as_bytes();
  if b.len() < 7 || !b[..6].eq_ignore_ascii_case(b"basic ") { return None; }
  let mut out: Vec<u8> = Vec::new();
  let mut acc: u32 = 0;
  let mut bits = 0;
  for &c in &b[6..] {
    let v = match c {
      b'A'..=b'Z' => c - b'A',
      b'a'..=b'z' => c - b'a' + 26,
      b'0'..=b'9' => c - b'0' + 52,
      b'+' => 62,
      b'/' => 63,
      b'=' | b' ' => continue,
      _ => return None,
    };
    acc = (acc << 6) | v as u32;
    bits += 6;
    if bits >= 8 {
      bits -= 8;
      out.push((acc >> bits) as u8);
      acc &= (1u32 << bits) - 1;
    }
  }
  let s = String::from_utf8(out).ok()?;
  let i = s.find(':')?;
  Some((s[..i].to_string(), s[i + 1..].to_string()))
}

// The session id valid Basic credentials stand for, or "" when they are wrong.
// Keeps the current session when it already belongs to that user; otherwise
// reuses the user's entry in system.basic_sessions, minting and logging in a
// session only when that one has expired.
// `addr` is the client address (nn-userlocation) wrong tries are counted by:
// the password goes through security's check_password, so repeated wrong
// Basic credentials are slowed down exactly like a wrong login - this call
// blocks while a wrong answer is held back.
fn basic_session(username: &str, password: &str, current: &str, addr: &str) -> String {
  if username == "" || password == "" { return "".to_string(); }
  if crate::security::security::init::check_password(username, password, addr).is_err() { return "".to_string(); }

  let mut system = DataStore::globals().get_object("system");
  let mut sessions = system.get_object("sessions");
  let owned = |sid: &str| -> bool {
    if sid == "" || !sessions.has(sid) { return false; }
    let s = sessions.get_object(sid);
    s.has("username") && Data::as_string(s.get_property("username")) == username
  };
  if owned(current) { return current.to_string(); }

  if !system.has("basic_sessions") { system.put_object("basic_sessions", DataObject::new()); }
  let mut map = system.get_object("basic_sessions");
  if map.has(username) {
    let sid = Data::as_string(map.get_property(username));
    if owned(&sid) { return sid; }
  }

  let sid = crate::security::security::init::secure_id(); // audit C3
  let mut session = DataObject::new();
  session.put_int("count", 0);
  session.put_string("id", &sid);
  let mut anon = DataObject::new();
  anon.put_string("displayname", "Anonymous");
  anon.put_array("groups", DataArray::new());
  anon.put_string("username", "anonymous");
  session.put_string("username", "anonymous");
  session.put_object("user", anon);
  session.put_int("expire", time() + system.get_object("config").get_int("sessiontimeoutmillis"));
  sessions.put_object(&sid, session);
  if crate::security::security::init::log_in_from(&sid, username, password, addr).is_err() { return "".to_string(); }
  map.put_string(username, &sid);
  sid
}

// audit C4: the shape of a session id a client may present (query parameter
// or cookie): 16-128 chars of [A-Za-z0-9_-]. Covers secure_id (32 hex) and
// unique_session_id (alphanumeric).
pub fn valid_session_id(id: &str) -> bool {
  let n = id.len();
  n >= 16 && n <= 128 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

// The session cookie's name, one per instance: sessionid_<http port>.
// Browsers keep cookies per host, not per port, so two instances on one
// machine shared a cookie named plainly `sessionid`; each kept overwriting
// the other's id, and a login (which moves the session to a fresh id) signed
// the other instance's tab out. The port is the one this server listens on
// (config http_port, set by http_listen), not the one a proxy shows the
// browser - so pages get the name from the server (session_cookie_js at the
// top of api.js), never from location.port. The old name is never written
// or deleted: an instance that has not been updated still uses it.
pub const LEGACY_SESSION_COOKIE: &str = "sessionid";

pub fn session_cookie_name() -> String {
  let config = DataStore::globals().get_object("system").get_object("config");
  let port = if config.has("http_port") { Data::as_string(config.get_property("http_port")) } else { "".to_string() };
  session_cookie_name_for(&port)
}

pub fn session_cookie_name_for(port: &str) -> String {
  let digits: String = port.chars().filter(|c| c.is_ascii_digit()).collect();
  if digits.is_empty() || digits == "0" { LEGACY_SESSION_COOKIE.to_string() }
  else { format!("{}_{}", LEGACY_SESSION_COOKIE, digits) }
}

// The session ids a Cookie header carries: (this instance's own cookie, the
// old shared `sessionid`), each empty when absent. Every cookie is looked at,
// so the answer does not depend on the order the browser sent them in.
pub fn session_cookie_ids(cookies: &str, own_name: &str) -> (String, String) {
  let own = own_name.to_string() + "=";
  let old = LEGACY_SESSION_COOKIE.to_string() + "=";
  let mut mine = String::new();
  let mut legacy = String::new();
  for cookie in cookies.split(';') {
    let c = cookie.trim();
    if c.starts_with(&own) { if mine.is_empty() { mine = c[own.len()..].to_string(); } }
    else if c.starts_with(&old) { if legacy.is_empty() { legacy = c[old.len()..].to_string(); } }
  }
  (mine, legacy)
}

// One line of JavaScript that tells a page this instance's cookie name.
pub fn session_cookie_js() -> String {
  format!("var NB_SESSION_COOKIE='{}';", session_cookie_name())
}

// api.js (the app library's asset every page loads) with session_cookie_js
// in front of its first line - no newline, so its line numbers stay as they
// are in the store. None for any other file.
pub fn api_js_with_cookie_name(file: &str) -> Option<String> {
  if !file.ends_with("api.js") { return None; }
  let own = DataStore::new().root.join("app").join("_ASSETS").join("api.js");
  let a = fs::canonicalize(file).ok()?;
  let b = fs::canonicalize(&own).ok()?;
  if a != b { return None; }
  let src = fs::read_to_string(&a).ok()?;
  Some(session_cookie_js() + &src)
}

pub fn prep_request(mut request: DataObject) -> String {
  let system = DataStore::globals().get_object("system");

  let params = request.get_object("params");
  let mut headers = request.get_object("headers");

  let mut session_id = "".to_string();
  if params.has("session_id") { session_id = params.get_string("session_id"); }
  else {
    if headers.has("COOKIE") {
      let cookies = headers.get_string("COOKIE");
      // This instance's own cookie, wherever it stands in the header. The
      // old shared `sessionid` counts only when this server already holds
      // that session (a client from before the per-port name): on a shared
      // host it usually carries ANOTHER instance's id, and adopting that
      // would put both instances back on one id.
      let (mine, legacy) = session_cookie_ids(&cookies, &session_cookie_name());
      if mine != "" { session_id = mine; }
      else if legacy != "" && valid_session_id(&legacy) && system.get_object("sessions").has(&legacy) { session_id = legacy; }
    }
  }
  // audit C4: a client may bring its own session id, but only one in the
  // server's own alphabet. Anything else (CR/LF, ';', spaces...) is dropped
  // and a fresh id is minted below, so it can never reach Set-Cookie.
  if session_id != "" && !valid_session_id(&session_id) { session_id = "".to_string(); }
  // HTTP Basic, opt-in (basicauth=true in config.properties). Mount clients
  // (rclone, davfs2) keep no cookies, so valid credentials select one reused
  // session per user. The password is checked on every request.
  if basic_auth_enabled() && headers.has("AUTHORIZATION") {
    if let Some((buser, bpass)) = basic_credentials(&Data::as_string(headers.get_property("AUTHORIZATION"))) {
      let addr = if headers.has("nn-userlocation") { Data::as_string(headers.get_property("nn-userlocation")) } else { "unknown".to_string() };
      let sid = basic_session(&buser, &bpass, &session_id, &addr);
      if sid != "" { session_id = sid; }
      else { request.put_boolean("basic_failed", true); }
    }
  }
  if session_id == "" { session_id = crate::security::security::init::secure_id(); } // audit C3
  let mut sessions = system.get_object("sessions");
  let mut session;
  if !sessions.has(&session_id) {
    session = DataObject::new();
    session.put_int("count", 0);
    session.put_string("id", &session_id);

    let mut user = DataObject::new();
    user.put_string("displayname", "Anonymous");
    user.put_array("groups", DataArray::new());
    user.put_string("username", "anonymous");
    session.put_string("username", "anonymous");
    session.put_object("user", user);

    sessions.put_object(&session_id, session.clone());
  }
  else {
    session = sessions.get_object(&session_id);
  }

  let expire = time() + system.get_object("config").get_int("sessiontimeoutmillis");
  session.put_int("expire", expire);

  let count = session.get_int("count") + 1;
  session.put_int("count", count);

  if session.has("user") {
    headers.put_string("nn-username", &session.get_string("username"));
    let groups = session.get_object("user").get_array("groups");
    headers.put_array("nn-groups", groups);
  }
  else {
    headers.put_string("nn-username", "anonymous");
    headers.put_string("nn-groups", "anonymous"); // Should likely be an empty array or specific string
  }

  request.put_object("session", session);
  request.put_string("sessionid", &session_id);

  session_id
}

pub fn handle_websocket(mut request: DataObject, mut stream: TcpStream, session_id:String) -> bool {
  // An ordinary HTTP request must retain the session prepared above for its
  // response cookie. Do not move a headers handle out of the request record.
  let is_websocket = {
    let headers = request.get_object("headers");
    headers.has("SEC-WEBSOCKET-KEY")
  };
  if !is_websocket { return false; }
  let headers = request.get_object("headers");

  // SECURITY (audit C1): browsers attach Origin to every websocket handshake
  // and send the session cookie cross-site, so a page on another site could
  // otherwise drive this socket as the logged-in user. When Origin is present
  // its host[:port] must equal Host (or X-Forwarded-Host, which a browser
  // cannot set, for reverse proxies). Non-browser clients send no Origin and
  // are governed by check_security alone.
  // The rule itself is origin_verdict, shared with HTTP commands (do_get);
  // it also honors allowed_origins in config.properties.
  if origin_verdict(&headers) == Some(false) {
    println!("Websocket refused: cross-origin handshake from {}", request_origin(&headers));
    let _ = stream.write(b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
    let _ = stream.shutdown(std::net::Shutdown::Both);
    return true;
  }

  stream.set_read_timeout(None).expect("set_read_timeout call failed");

  let key = headers.get_string("SEC-WEBSOCKET-KEY");
  let key_trimmed = key.trim(); // Renamed key to key_trimmed
  let final_key = key_trimmed.to_string() + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"; // Renamed key to final_key
  let mut checksum = SHA1::new();
  let _hash = checksum.update(&final_key);
  let hash = checksum.finish();
  let key2: String = Base64::encode(hash).into_iter().collect();
  let mut response_str = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n".to_string(); // Renamed response to response_str
  response_str += "Sec-WebSocket-Accept: ";
  response_str += key2.trim();
  response_str += "\r\n";
  response_str += "Sec-WebSocket-Protocol: newbound\r\n\r\n";
  stream.write(response_str.as_bytes()).unwrap();

  let subs = DataObject::new();
  let subref = subs.data_ref;
  let wlock = std::sync::Arc::new(std::sync::Mutex::new(()));
  let con = WebsockConnection{
    stream: stream.try_clone().unwrap(),
    sub: subs,
    wlock: wlock.clone(),
  };
  // Modified: Use .lock()
  let sockref = WEBSOCKHEAP.lock().push(con);
  request.put_int("websocket_id", sockref as i64);

  fire_event("app", "WEBSOCK_BEGIN", request.clone());

  let base:i64 = 2;
  let pow7 = base.pow(7);
  let mut dead = false;

  let system = DataStore::globals().get_object("system");
  loop {
    if !system.get_boolean("running") { break; }

    let mut lastopcode = 0;
    let mut baos: Vec<u8> = Vec::new();

    loop {
      let mut buf = [0; 1];
      let q = stream.read_exact(&mut buf);
      if q.is_ok(){
        let i_val = buf[0] as i64; // Renamed i to i_val
        let fin = (pow7 & i_val) != 0;
        let rsv1 = (base.pow(6) & i_val) != 0;
        let rsv2 = (base.pow(5) & i_val) != 0;
        let rsv3 = (base.pow(4) & i_val) != 0;

        if rsv1 || rsv2 || rsv3 { panic!("Websocket failed - Unimplimented"); }

        let mut opcode = 0xf & i_val;

        let _ = stream.read_exact(&mut buf).unwrap();
        let i_mask_check = buf[0] as i64; // Renamed i to i_mask_check
        let mask = (pow7 & i_mask_check) != 0;
        if !mask { panic!("Websocket failed - Mask required"); }

        let mut len = i_mask_check - pow7;

        if len == 126 {
          let mut len_buf = [0; 2]; // Renamed buf to len_buf
          let _ = stream.read_exact(&mut len_buf).unwrap();
          len = (len_buf[0] as i64 & 0x000000FF) << 8;
          len += len_buf[1] as i64 & 0x000000FF;
        }
        else if len == 127 {
          let mut len_buf_large = [0; 8]; // Renamed buf to len_buf_large
          let _ = stream.read_exact(&mut len_buf_large).unwrap();
          len = (len_buf_large[0] as i64 & 0x000000FF) << 56;
          len += (len_buf_large[1] as i64 & 0x000000FF) << 48;
          len += (len_buf_large[2] as i64 & 0x000000FF) << 40;
          len += (len_buf_large[3] as i64 & 0x000000FF) << 32;
          len += (len_buf_large[4] as i64 & 0x000000FF) << 24;
          len += (len_buf_large[5] as i64 & 0x000000FF) << 16;
          len += (len_buf_large[6] as i64 & 0x000000FF) << 8;
          len += len_buf_large[7] as i64 & 0x000000FF;
        }

        // Frame size cap (C5). The length comes straight off the wire - up to
        // 2^63, or negative once the top bit is set - and used to be handed to
        // vec![0; len]. A failed allocation ABORTS the whole process, so one
        // unauthenticated frame could kill the instance. A frame, and the
        // message its fragments add up to, is capped at 16 MiB: above it the
        // socket gets close code 1009 (message too big) and is dropped, and
        // nothing is allocated.
        const MAX_WS_MESSAGE: i64 = 16 * 1024 * 1024;
        if len < 0 || len > MAX_WS_MESSAGE || (baos.len() as i64) + len > MAX_WS_MESSAGE {
          println!("Websocket closed: frame length {} is over the {} byte message limit", len, MAX_WS_MESSAGE);
          {
            let _guard = wlock.lock().unwrap_or_else(|e| e.into_inner());
            let _ = stream.write_all(&[0x88, 0x02, 0x03, 0xF1]);
          }
          let _ = stream.shutdown(std::net::Shutdown::Both);
          dead = true;
          break;
        }

        let len_usize = len as usize; // Renamed len to len_usize

        let mut maskkey = [0; 4];
        let _ = stream.read_exact(&mut maskkey).unwrap();

        // Read incrementally: the buffer grows with the bytes that actually
        // arrive, so a client that announces a large frame and sends nothing
        // holds no memory.
        let mut payload_buf: Vec<u8> = Vec::new(); // Renamed buf to payload_buf
        let got = (&mut stream).take(len as u64).read_to_end(&mut payload_buf);
        if got.is_err() || payload_buf.len() != len_usize { dead = true; break; }
        let mut idx:usize = 0; // Renamed i to idx
        while idx < len_usize {
          payload_buf[idx] = payload_buf[idx] ^ maskkey[idx % 4];
          idx += 1;
        }

        baos.append(&mut payload_buf);

        if opcode == 0 {
          println!("continuation frame");
        }
        else if opcode == 1 || opcode == 2 { lastopcode = opcode; }
        else if opcode == 8 {  break; }
        else if opcode == 9 {
          println!("ping");
        }
        else if opcode == 10 {
          println!("pong");
        }
        else {
          println!("UNEXPECTED OPCODE: {}", opcode);
        }

        if fin {
          if opcode == 0 {
            opcode = lastopcode;
          }

          if opcode == 1 {
            break;
          }
          else if opcode == 2 {
            break;
          }
        }
      }
      else {
        //println!("BAD WEBSOCK NO GOOD");
        dead = true;
        break;
      }
    }
    if dead { break; }

    let msg_str = "".to_string() + &String::from_utf8_lossy(&baos); // Renamed msg to msg_str
    if msg_str.starts_with("cmd ") || msg_str.starts_with("sub ") {

      let stream_clone = stream.try_clone().unwrap(); // Renamed stream to stream_clone
      let request_clone = request.clone(); // Renamed request to request_clone
      let sid_clone = session_id.to_owned(); // Renamed sid to sid_clone
      let wlock_clone = wlock.clone();
      thread::spawn(move || {
        if msg_str.starts_with("cmd ") {
          let cmd_payload = &msg_str[4..]; // Renamed msg to cmd_payload
          let mut d = DataObject::from_string(cmd_payload);

          let mut params = d.get_object("params").deep_copy();

          // A login moves the session to a fresh id (app.app.login), so the id
          // this socket was opened on can go stale while the socket stays up.
          // A frame may therefore name its session in params.sessionid, as an
          // HTTP request does with its cookie - but only an id of the valid
          // shape that ALREADY EXISTS on the server. An unknown id is ignored,
          // never created, so nothing can be planted through a frame; knowing
          // a live id is the same bearer capability HTTP already honours.
          let sessions = DataStore::globals().get_object("system").get_object("sessions");
          let mut sid = sid_clone;
          if params.has("sessionid") && params.get_property("sessionid").is_string() {
            let named = params.get_string("sessionid");
            if named != sid && valid_session_id(&named) && sessions.has(&named) { sid = named; }
          }

          for (k,v) in request_clone.objects() {
            params.set_property(&("nn_".to_string()+&k), v);
          }
          // nn_session / nn_sessionid come from the session resolved for THIS
          // frame, not from the handle taken at the handshake: that handle
          // follows the session object when a login moves it, and would hand
          // the logged-in session to a socket opened on the retired id.
          if sessions.has(&sid) {
            params.put_object("nn_session", sessions.get_object(&sid));
          }
          else {
            let mut user = DataObject::new();
            user.put_string("displayname", "Anonymous");
            user.put_array("groups", DataArray::new());
            user.put_string("username", "anonymous");
            let mut anon = DataObject::new();
            anon.put_int("count", 0);
            anon.put_string("id", &sid);
            anon.put_string("username", "anonymous");
            anon.put_object("user", user);
            params.put_object("nn_session", anon);
          }
          params.put_string("nn_sessionid", &sid);
          d.put_object("params", params);

          let o = handle_command(d, sid);
          websock_message(stream_clone, &wlock_clone, o.to_string());
        }
        else if msg_str.starts_with("sub ") {
          let sub_payload = &msg_str[4..]; // Renamed msg to sub_payload
          let d = DataObject::from_string(sub_payload);
          let app = d.get_string("app");
          let event = d.get_string("event");

          // Audit X-0: events carry whole HTTP requests and responses, login
          // records and peer records, so only an ADMIN session may subscribe
          // (any session when security is off, as check_security). The
          // session is resolved per frame exactly as a cmd frame's is: the
          // handshake id, or a sessionid named in the frame when it has the
          // valid shape and already exists. A refused sub adds nothing.
          let system = DataStore::globals().get_object("system");
          let mut allowed = !system.get_object("config").get_boolean("security");
          if !allowed {
            let sessions = system.get_object("sessions");
            let mut sid = sid_clone;
            if d.has("sessionid") && d.get_property("sessionid").is_string() {
              let named = d.get_string("sessionid");
              if named != sid && valid_session_id(&named) && sessions.has(&named) { sid = named; }
            }
            if sessions.has(&sid) {
              let session = sessions.get_object(&sid);
              if session.has("user") && session.get_property("user").is_object() {
                let user = session.get_object("user");
                if user.has("groups") && user.get_property("groups").is_array() {
                  for g in user.get_array("groups").objects() {
                    if g.is_string() && g.string() == "admin" { allowed = true; break; }
                  }
                }
              }
            }
          }

          if allowed {
            let mut subs_obj = DataObject::get(subref); // Renamed subs to subs_obj
            if !subs_obj.has(&app) { subs_obj.put_array(&app, DataArray::new()); }
            subs_obj.get_array(&app).push_string(&event);
          }
          else {
            println!("WEBSOCK sub refused (not an admin session): {} / {}", app, event);
          }
        }
        else {
          println!("Unknown websocket command: {}", msg_str);
        }
      });
    }
  }
  true
}

/// True when a URL or file path cannot climb out of the folder it is joined
/// onto: no ".." component (split on / and \), no NUL byte. Lexical on
/// purpose - symlinks an owner placed inside a served folder keep working.
pub fn path_is_safe(p:&str) -> bool {
  !p.contains('\0') && !p.split(|c| c == '/' || c == '\\').any(|s| s == "..")
}

pub fn do_get(mut request:DataObject, session_id:String) -> DataObject {
  let mut res = DataObject::new();

  let path_decoded = hex_decode(request.get_string("path")); // Renamed path to path_decoded
  // Path traversal guard: the URL path is joined onto html/ and
  // runtime/<app>/html/ below and handed to commands as nn_path. A path
  // with a ".." component (raw or percent-encoded) is refused before any
  // of that happens, so no request can name a file outside those folders.
  if !path_is_safe(&request.get_string("path")) || !path_is_safe(&path_decoded) {
    res.put_int("code", 400);
    res.put_string("msg", "BAD REQUEST");
    res.put_string("mimetype", "text/plain; charset=utf-8");
    res.put_string("body", "Bad request");
    return res;
  }

  let system = DataStore::globals().get_object("system");
  let mut p = "html".to_string() + &path_decoded;
  let mut b_found = false; // Renamed b to b_found

  let params = request.get_object("params");

  if Path::new(&p).exists() {
    let md = metadata(&p).unwrap();
    if md.is_dir() {
      if !p.ends_with("/") { p += "/"; }
      p += "index.html";
      if Path::new(&p).exists() { b_found = true; }
    }
    else { b_found = true; }
  }

  if b_found {
    res.put_string("file", &p);
    res.put_string("mimetype", &mime_type(p.clone())); // Pass owned string or reference
  }
  else if path_decoded == "/" {
    let default_app = system.get_string("default_app");
    let p_redirect = "/".to_owned() + &default_app + "/index.html"; // Renamed p to p_redirect
    res.put_int("code", 302);
    res.put_string("msg", "FOUND");
    let mut h = DataObject::new();
    h.put_string("Location", &p_redirect);
    res.put_object("headers", h);
  }
  else {
    {
      let mut sa = path_decoded.split("/");
      if sa.clone().count() < 2 {
        println!("Unknown http request url {}", &path_decoded);
        // b_found remains false
      }
      else {
        let appname = sa.nth(1).unwrap().to_string();
        let apps = system.get_object("apps");
        if apps.has(&appname) {
          let app = apps.get_object(&appname);
          request.put_object("app", app);
          let mut a_path_parts = DataArray::new(); // Renamed a to a_path_parts
          for mut s_part in sa { // Renamed s to s_part
            if s_part == "" { s_part = "index.html"; }
            a_path_parts.push_string(s_part);
          }
          if a_path_parts.len() == 0 { a_path_parts.push_string("index.html"); }

          let cmd = a_path_parts.get_string(0);
          let mut current_path = cmd.to_owned(); // Renamed path to current_path
          a_path_parts.remove_property(0);
          for p_part in a_path_parts.objects() { // Renamed p to p_part
            current_path += "/";
            current_path += &p_part.string();
          }

          let mut p_app_html = "runtime/".to_string() + &appname + "/html/" + &current_path; // Renamed p to p_app_html

          if Path::new(&p_app_html).exists() {
            let md = metadata(&p_app_html).unwrap();
            if md.is_dir() {
              if !p_app_html.ends_with("/") { p_app_html += "/"; }
              p_app_html += "index.html";
              if Path::new(&p_app_html).exists() { b_found = true; }
            }
            else { b_found = true; }
          }

          if b_found {
            res.put_string("file", &p_app_html);
            res.put_string("mimetype", &mime_type(p_app_html.clone()));
          }
          else {
            let mut p_app_src = "runtime/".to_string() + &appname + "/src/html/" + &appname + "/" + &current_path; // Renamed p to p_app_src

            if Path::new(&p_app_src).exists() {
              let md = metadata(&p_app_src).unwrap();
              if md.is_dir() {
                if !p_app_src.ends_with("/") { p_app_src += "/"; }
                p_app_src += "index.html";
                if Path::new(&p_app_src).exists() { b_found = true; }
              }
              else { b_found = true; }
            }

            if b_found {
              res.put_string("file", &p_app_src);
              res.put_string("mimetype", &mime_type(p_app_src.clone()));
            }
            else {
              let mut d_cmd = DataObject::new(); // Renamed d to d_cmd
              d_cmd.put_string("bot", &appname);
              d_cmd.put_string("cmd", &cmd);
              d_cmd.put_int("pid", 0); // pid is Data enum, ensure correct type or conversion
              let mut params_clone = params.deep_copy(); // Renamed params to params_clone
              d_cmd.put_object("params", params_clone.clone());

              for (k,v) in request.objects() {
                // set_property stores the Data value. Clone it so the
                // temporary iterator value cannot make a later GC collect
                // the request's session/headers while this same connection
                // is still serializing its response.
                params_clone.set_property(&("nn_".to_string()+&k), v.clone());
              }

              // Cross-site requests (marked by handle_request) do not run
              // commands: another website must not act with a signed-in
              // visitor's cookie. See command_refuses_cross_site.
              let cross = if request.has("cross_site") { Data::as_string(request.get_property("cross_site")) } else { "".to_string() };
              let d_result = if command_refuses_cross_site(&cross, &appname, &cmd) {
                println!("HTTP command refused: cross-site request ({}) for /{}/{}", cross, appname, cmd);
                let mut refused = DataObject::new();
                refused.put_string("nn_return_type", "cross-site");
                refused
              }
              else { handle_command(d_cmd, session_id.to_owned()) }; // Renamed d to d_result
              let r_type = d_result.get_string("nn_return_type"); // Renamed r to r_type
              if r_type == "cross-site" {
                b_found = true;
                res.put_int("code", 403);
                res.put_string("msg", "FORBIDDEN");
                res.put_string("mimetype", "text/plain; charset=utf-8");
                res.put_string("body", "Forbidden: this server does not take commands from other websites.");
              }
              else if r_type != "404" {
                b_found = true;
                // Explicit opt-in for protocol adapters (WebDAV, webhooks,
                // etc.). Ordinary command responses retain their JSON shape.
                if r_type == "FLAT" && d_result.has("nn_http") && d_result.get_boolean("nn_http") {
                  res = d_result;
                }
                else if d_result.has("nn_http_denial") && d_result.has("status") && d_result.get_string("status") == "err" && d_result.has("msg") && d_result.get_string("msg").starts_with("UNAUTHORIZED:") {
                  // Protocol clients need an HTTP denial, not a JSON error in a 200.
                  // Nobody logged in (or wrong Basic credentials) and Basic is
                  // enabled: challenge, so mount clients send credentials.
                  // Logged in but not in the command's groups: 403.
                  let anon = !request.has("session") || Data::as_string(request.get_object("session").get_property("username")) == "anonymous";
                  if basic_auth_enabled() && (anon || request.has("basic_failed")) {
                    res.put_int("code", 401);
                    res.put_string("msg", "UNAUTHORIZED");
                    let mut h = DataObject::new();
                    h.put_string("WWW-Authenticate", "Basic realm=\"Newbound\", charset=\"UTF-8\"");
                    res.put_object("headers", h);
                    res.put_string("mimetype", "text/plain; charset=utf-8");
                    res.put_string("body", "Unauthorized");
                  }
                  else {
                    res.put_int("code", 403);
                    res.put_string("msg", "FORBIDDEN");
                    res.put_string("mimetype", "text/plain; charset=utf-8");
                    res.put_string("body", "Forbidden");
                  }
                }
                else if r_type == "File" {
                  // api.js goes out with this instance's session cookie name
                  // in front (api_js_with_cookie_name); every other file as is.
                  let f = d_result.get_string("data");
                  let named = if appname == "app" && cmd == "asset" { api_js_with_cookie_name(&f) } else { None };
                  match named {
                    Some(js) => res.put_string("body", &js),
                    None => res.put_string("file", &f),
                  }
                  res.put_string("mimetype", &mime_type(p_app_src.clone())); // Or appropriate path
                }
                else if r_type == "InputStream" {
                  res.put_bytes("body", d_result.get_bytes("data"));
                  res.put_string("mimetype", &mime_type(p_app_src.clone())); // Or appropriate path
                }
                else {
                  let s_json;
                  if params.has("callback") {
                    s_json = params.get_string("callback") + "(" + &d_result.to_string() + ")";
                  }
                  else {
                    s_json = d_result.to_string();
                  }
                  res.put_string("body", &s_json);
                  res.put_string("mimetype", "application/json");
                }
              }
            }
          }
        }
      }
    }

    if !b_found {
      let p_404 = "html/404.html"; // Renamed p to p_404
      if Path::new(&p_404).exists() {
        res.put_string("file", &p_404);
        res.put_string("mimetype", "text/html");
      }
      res.put_int("code", 404);
      res.put_string("msg", "NOT FOUND");
    }
  }

  res
}

fn websock_message(mut stream: TcpStream, wlock: &std::sync::Mutex<()>, msg:String) -> bool {
  let msg_bytes = msg.as_bytes(); // Renamed msg to msg_bytes

  let n = msg_bytes.len() as i64;
  let mut reply: Vec<u8> = Vec::new();

  reply.push(129);

  if n < 126 {
    reply.push((n & 0xFF) as u8);
  }
  else if n < 65536 {
    reply.push(126);
    reply.push(((n >> 8) & 0xFF) as u8);
    reply.push((n & 0xFF) as u8);
  }
  else {
    reply.push(127);
    reply.push(((n >> 56) & 0xFF) as u8);
    reply.push(((n >> 48) & 0xFF) as u8);
    reply.push(((n >> 40) & 0xFF) as u8);
    reply.push(((n >> 32) & 0xFF) as u8);
    reply.push(((n >> 24) & 0xFF) as u8);
    reply.push(((n >> 16) & 0xFF) as u8);
    reply.push(((n >> 8) & 0xFF) as u8);
    reply.push((n & 0xFF) as u8);
  }

  reply.extend_from_slice(msg_bytes);

  // One frame at a time per connection: command threads and the event
  // broadcaster all write to clones of the same socket, and a frame larger
  // than the free send buffer would otherwise interleave with another's.
  let _guard = wlock.lock().unwrap_or_else(|e| e.into_inner());
  let ok = stream.write_all(&reply).is_ok();
  // A frame that stopped partway leaves the stream unreadable: end it cleanly.
  if !ok { let _ = stream.shutdown(std::net::Shutdown::Both); }
  ok
}

pub fn handle_command(d: DataObject, sid: String) -> DataObject {
  let system = DataStore::globals().get_object("system");
  let sessions = system.get_object("sessions");
  if sessions.has(&sid){
    let mut session = sessions.get_object(&sid);
    let mut user = session.get_object("user");
    let last_contact = time();
    let expire = last_contact + system.get_object("config").get_int("sessiontimeoutmillis");
    session.put_int("expire", expire);
    user.put_int("last_contact", last_contact);
  }

  let app = d.get_string("bot");
  let cmd = d.get_string("cmd");
  let pid = d.get_property("pid"); // pid is Data, not necessarily i64
  let params = d.get_object("params");

  let mut o_result; // Renamed o to o_result
  // SECURITY (audit C1): a "peer" field must never bypass authorization.
  // "local" is not a peer: it falls through to the ordinary check_security
  // path below under the caller's own session. Any other peer is forwarded
  // only when the caller may run peer.peer.remote - the same permission the
  // HTTP route /peer/remote/<uuid>/... requires (the far side then applies
  // its own check_security to the peer session).
  let peer_target = if d.has("peer") { Data::as_string(d.get_property("peer")) } else { "local".to_string() };
  if peer_target != "local" {
    let (b_remote_found, remote_db, remote_id) = lookup_command_id("peer".to_string(), "remote".to_string());
    if b_remote_found && check_security(&Command::new(&remote_db, &remote_id), &sid) {
      o_result = exec(peer_target, app, cmd, params);
    }
    else {
      o_result = DataObject::new();
      o_result.put_string("status", "err");
      let err = format!("UNAUTHORIZED: {}", &cmd);
      o_result.put_string("msg", &err);
      o_result.put_string("nn_return_type", "String");
    }
  }
  else {
    let (b_cmd_found, ctldb, id) = lookup_command_id(app, cmd.to_owned()); // Renamed b to b_cmd_found

    if b_cmd_found {
      let command = Command::new(&ctldb, &id);
      if check_security(&command, &sid) {
        // One response shape for every surface (HTTP, websocket, peer calls): flowlang's
        // Command::respond casts the arguments, runs the command and never panics. A real
        // failure (panic, missing or ill-typed argument, failed flow) is {status: "err", msg};
        // a value the command returned stays a value.
        let r_return_type = command.return_type.to_owned();
        let (resp, failed) = command.respond(params);
        o_result = resp;
        o_result.put_string("nn_return_type", if failed { "500" } else { &r_return_type });
      }
      else {
        o_result = DataObject::new();
        o_result.put_string("status", "err");
        // A command that declares nn_method speaks HTTP itself (a protocol
        // adapter): do_get answers its denial as 401/403, not JSON in a 200.
        if command.params.iter().any(|p| p.0 == "nn_method") { o_result.put_boolean("nn_http_denial", true); }
        let err = format!("UNAUTHORIZED: {}", &cmd);
        o_result.put_string("msg", &err);
        o_result.put_string("nn_return_type", "String");
      }
    }
    else {
      o_result = DataObject::new();
      o_result.put_string("status", "err");
      let err = format!("Unknown command: {}", &cmd);
      o_result.put_string("msg", &err);
      o_result.put_string("nn_return_type", "404");
    }
  }

  if !o_result.has("status") { o_result.put_string("status", "ok"); }
  o_result.set_property("pid", pid); // pid is Data
  o_result
}

// Caps on the request head, which is read before any authentication.
pub const MAX_REQUEST_LINE: usize = 1024 * 1024;
pub const MAX_HEADER_LINE: usize = 16 * 1024;
pub const MAX_HEADER_COUNT: usize = 100;
pub const MAX_HEADER_BYTES: usize = 128 * 1024;

// read_line with a cap: Err once `limit` bytes have been read without the
// line ending. Used for the request line and the request headers, the only
// lines read straight off the socket; form bodies are read by Content-Length
// into a buffer first and parsed from that.
fn read_line_capped<R: Read>(reader: &mut R, limit: usize) -> Result<String, ()> {
  let mut buf = [0];
  let mut line: String = "".to_string();
  let mut n = 0usize;
  loop {
    if n >= limit { return Err(()); }
    let res = reader.read_exact(&mut buf);
    if res.is_err() { break; }
    n += 1;
    line.push(buf[0] as char);
    if buf[0] == b'\r' {
      let res_lf = reader.read_exact(&mut buf);
      if res_lf.is_err() { break; }
      n += 1;
      line.push(buf[0] as char);
      if buf[0] == b'\n' {
        break;
      }
    }
  }
  Ok(line)
}

// Answer a request whose head was refused and leave the connection to be closed.
fn refuse_head(stream: &mut TcpStream, status: &str) {
  let reply = format!("HTTP/1.1 {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", status);
  let _ = stream.write_all(reply.as_bytes());
}

fn read_line<R: Read>(reader: &mut R) -> String {
  let mut buf = [0];
  let mut line: String = "".to_string();
  loop {
    let res = reader.read_exact(&mut buf);
    if res.is_err() { break; }
    line.push(buf[0] as char);
    if buf[0] == b'\r' {
      let res_lf = reader.read_exact(&mut buf); // Renamed res to res_lf
      if res_lf.is_err() { break; }
      line.push(buf[0] as char);
      if buf[0] == b'\n' {
        break;
      }
    }
  }
  line
}

fn read_until<R: Read>(reader: &mut R, c: u8, bufout: &mut Vec<u8>) -> usize {
  let mut buf = [0];
  let mut i = 0;
  loop {
    let res = reader.read_exact(&mut buf);
    if res.is_err() { break; }
    i += 1;
    bufout.push(buf[0]);
    if buf[0] == c {
      break;
    }
  }
  i
}

// Helper function to read a line as raw bytes (including \r\n)
fn read_line_as_bytes<R: Read>(reader: &mut R) -> std::io::Result<Vec<u8>> {
    let mut buf = [0];
    let mut line: Vec<u8> = Vec::new();
    loop {
        match reader.read_exact(&mut buf) {
            Ok(_) => {
                line.push(buf[0]); // PUSH THE BYTE
                if buf[0] == b'\n' {
                    break; // Found \n
                }
            },
            Err(e) => return if line.is_empty() { Err(e) } else { Ok(line) } // Return partial line on EOF
        }
    }
    Ok(line)
}

pub fn format_result(command:Command, o:DataObject) -> DataObject {
  // The one response shape lives in flowlang (Command::format_result); kept here for callers.
  command.format_result(o)
}

// Helper to parse MIME part headers
fn parse_mime_headers<R: Read>(stream: &mut R) -> DataObject {
    let mut headers = DataObject::new();
    let mut last_key = "".to_string();
    loop {
        let line = read_line(stream); // read_line returns String, strips \r\n
        if line.trim().is_empty() {
            break; // End of headers
        }
        if line.starts_with(' ') || line.starts_with('\t') {
            // Multi-line header
            if !last_key.is_empty() {
                let old_val = headers.get_string(&last_key);
                headers.put_string(&last_key, &(old_val + "\r\n" + line.trim()));
            }
        } else {
            if let Some(idx) = line.find(':') {
                let key = line[..idx].to_uppercase().trim().to_string();
                let val = line[idx+1..].trim().to_string();
                headers.put_string(&key, &val);
                last_key = key;
            }
        }
    }
    headers
}

// ---- multipart upload hardening (C2) ----
// The client's filename is NEVER used as a path. File parts are written under
// server-chosen names inside a private per-request directory, which lives until
// the request is finished and is removed by this guard on every exit path.
struct UploadDirGuard(Option<std::path::PathBuf>);
impl Drop for UploadDirGuard {
    fn drop(&mut self) {
        if let Some(p) = self.0.take() {
            if let Err(e) = fs::remove_dir_all(&p) { println!("Failed to clean temp dir: {}", e); }
        }
    }
}

fn upload_random_name() -> String {
    let mut s = String::new();
    #[cfg(unix)]
    {
        let mut b = [0u8; 16];
        if let Ok(mut f) = fs::File::open("/dev/urandom") {
            if f.read_exact(&mut b).is_ok() { for x in b.iter() { s += &format!("{:02x}", x); } }
        }
    }
    s += &unique_session_id();
    s.chars().filter(|c| c.is_ascii_alphanumeric()).collect()
}

// Creates <tmp>/newbound_uploads/<random> (0700 on unix). The leaf must be NEW,
// and on unix the parent must be a real directory owned by this user and closed
// to everyone else - otherwise no directory is returned and file parts are dropped.
fn new_upload_dir() -> Option<std::path::PathBuf> {
    let mut parent = std::env::temp_dir();
    parent.push("newbound_uploads");
    let leaf_name = upload_random_name();
    if leaf_name.is_empty() { return None; }
    let leaf = parent.join(&leaf_name);
    #[cfg(unix)]
    {
        use std::os::unix::fs::{DirBuilderExt, MetadataExt, PermissionsExt};
        let mut b = fs::DirBuilder::new();
        b.mode(0o700);
        let _ = b.create(&parent); // already existing is fine; verified below
        if b.create(&leaf).is_err() { return None; }
        let ok = match (fs::symlink_metadata(&parent), fs::symlink_metadata(&leaf)) {
            (Ok(pm), Ok(lm)) => {
                let mut ok = pm.file_type().is_dir() && lm.file_type().is_dir() && pm.uid() == lm.uid();
                if ok && pm.mode() & 0o077 != 0 {
                    ok = fs::set_permissions(&parent, fs::Permissions::from_mode(0o700)).is_ok();
                }
                ok
            },
            _ => false
        };
        if !ok { let _ = fs::remove_dir(&leaf); return None; }
    }
    #[cfg(not(unix))]
    {
        if fs::create_dir_all(&parent).is_err() { return None; }
        if fs::create_dir(&leaf).is_err() { return None; }
    }
    Some(leaf)
}

// Writes one upload; refuses to follow or replace anything already at the path.
fn write_upload_file(path: &Path, data: &[u8]) -> std::io::Result<()> {
    let mut o = fs::OpenOptions::new();
    o.write(true).create_new(true);
    #[cfg(unix)]
    { use std::os::unix::fs::OpenOptionsExt; o.mode(0o600); }
    let mut f = o.open(path)?;
    f.write_all(data)
}

// One byte range from a Range header (RFC 9110 §14.1.2) over a file of
// `total` bytes: "bytes=a-b", "bytes=a-" or "bytes=-n". Some(Ok((first,
// last))) inclusive; Some(Err(())) when it starts past the end (416); None
// when the header is not one plain byte range (serve the whole file).
pub fn byte_range(h: &str, total: u64) -> Option<Result<(u64, u64), ()>> {
  let spec = h.trim().strip_prefix("bytes=")?.trim();
  if spec.contains(',') { return None; }
  let (a, b) = spec.split_once('-')?;
  let (a, b) = (a.trim(), b.trim());
  if a.is_empty() {
    let n: u64 = b.parse().ok()?;
    if n == 0 { return Some(Err(())); }
    if total == 0 { return Some(Err(())); }
    return Some(Ok((total.saturating_sub(n), total - 1)));
  }
  let first: u64 = a.parse().ok()?;
  if first >= total { return Some(Err(())); }
  let last = if b.is_empty() { total - 1 } else { let l: u64 = b.parse().ok()?; if l < first { return None; } l.min(total - 1) };
  Some(Ok((first, last)))
}

// The client's filename reduced to a DISPLAY name: the text after the last / or \,
// refused when empty, "." or "..", over 255 bytes, or holding a control character
// (NUL included) or ':' (drive prefixes, alternate data streams).
pub fn safe_upload_name(raw: &str) -> Option<String> {
    let base = raw.rsplit(|c| c == '/' || c == '\\').next().unwrap_or("").trim();
    if base.is_empty() || base == "." || base == ".." || base.len() > 255 { return None; }
    if base.chars().any(|c| c.is_control() || c == ':') { return None; }
    Some(base.to_string())
}

// Helper to parse Content-Disposition header
fn parse_content_disposition(disp: &str) -> (String, Option<String>) {
    let mut name = "".to_string();
    let mut filename = None;
    for part in disp.split(';') {
        let part = part.trim();
        if let Some(v) = part.strip_prefix("name=\"") {
            name = v.strip_suffix('"').unwrap_or(v).to_string();
        } else if let Some(v) = part.strip_prefix("filename=\"") {
            filename = Some(v.strip_suffix('"').unwrap_or(v).to_string());
        }
    }
    (name, filename)
}

// Helper to trim \r\n from the end of a byte slice
fn trim_bytes_crlf(bytes: &[u8]) -> &[u8] {
    let mut end = bytes.len();
    if end > 0 && bytes[end - 1] == b'\n' {
        end -= 1;
    }
    if end > 0 && bytes[end - 1] == b'\r' {
        end -= 1;
    }
    &bytes[..end]
}
