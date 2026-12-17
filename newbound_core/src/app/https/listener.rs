use ndata::dataobject::DataObject;

// HTTPS for the web server, on the same port as http.
//
// A TLS connection is told apart by its first byte (0x16, a TLS handshake
// record; no http request starts with it). The TLS layer decrypts into a
// private loopback socket pair and the unchanged http handler serves the
// other end, with the real client address kept by the caller. Nothing here
// runs unless a certificate is loaded, so http behaves exactly as before.
//
// The only third-party crates (rustls with ring) sit behind the "https"
// feature. Without it this command only reports that HTTPS is not built in.

/// What the web server should do with a new connection.
pub enum Wrapped {
  /// Plain http: serve the stream as it is.
  Plain,
  /// TLS: serve this loopback stream instead; it carries the decrypted bytes.
  Tls(std::net::TcpStream),
  /// A TLS connection that failed its handshake: close it.
  Drop,
}

/// runtime/app/https: keys, certificate and state (admin-only files).
pub fn dir_path() -> std::path::PathBuf { std::path::PathBuf::from("runtime").join("app").join("https") }

#[cfg(not(feature = "https"))]
pub fn wrap(_stream: &std::net::TcpStream) -> Wrapped { Wrapped::Plain }
#[cfg(not(feature = "https"))]
pub fn startup() {}
#[cfg(not(feature = "https"))]
pub fn loaded() -> bool { false }

#[cfg(feature = "https")]
pub use self::tls::{wrap, startup, load, load as load_cert, unload, loaded, pem_blocks};

#[cfg(feature = "https")]
pub mod tls {
  use super::Wrapped;
  use std::io::{Read, Write};
  use std::net::{Shutdown, TcpListener, TcpStream};
  use std::path::PathBuf;
  use std::sync::{Arc, Mutex, OnceLock, RwLock};
  use std::thread;
  use std::time::Duration;
  use rustls::pki_types::{CertificateDer, PrivateKeyDer, PrivatePkcs8KeyDer};
  use rustls::server::{ClientHello, ResolvesServerCert};
  use rustls::sign::CertifiedKey;

  static CURRENT: RwLock<Option<Arc<CertifiedKey>>> = RwLock::new(None);
  static CONFIG: OnceLock<Arc<rustls::ServerConfig>> = OnceLock::new();

  /// The certificate in use; swapped on renewal without a restart.
  #[derive(Debug)]
  struct Current;
  impl ResolvesServerCert for Current {
    fn resolve(&self, _hello: ClientHello<'_>) -> Option<Arc<CertifiedKey>> {
      CURRENT.read().ok().and_then(|c| c.clone())
    }
  }

  fn config() -> Arc<rustls::ServerConfig> {
    CONFIG.get_or_init(|| {
      let provider = Arc::new(rustls::crypto::ring::default_provider());
      let mut c = rustls::ServerConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .expect("TLS versions")
        .with_no_client_auth()
        .with_cert_resolver(Arc::new(Current));
      // The handler speaks HTTP/1.1 only.
      c.alpn_protocols = vec![b"http/1.1".to_vec()];
      Arc::new(c)
    }).clone()
  }

  fn dir() -> PathBuf { super::dir_path() }

  /// The DER bodies of every `-----BEGIN <label>-----` block in a PEM text.
  pub fn pem_blocks(pem: &str, label: &str) -> Vec<Vec<u8>> {
    let begin = format!("-----BEGIN {}-----", label);
    let end = format!("-----END {}-----", label);
    let mut out = Vec::new();
    let mut rest = pem;
    while let Some(i) = rest.find(&begin) {
      let after = &rest[i + begin.len()..];
      let j = match after.find(&end) { Some(j) => j, None => break };
      if let Some(d) = b64_decode(&after[..j]) { out.push(d); }
      rest = &after[j + end.len()..];
    }
    out
  }

  /// Standard base64 (whitespace ignored, padding optional).
  fn b64_decode(s: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(s.len() * 3 / 4);
    let mut acc: u32 = 0;
    let mut bits = 0;
    for c in s.bytes() {
      let v = match c {
        b'A'..=b'Z' => c - b'A',
        b'a'..=b'z' => c - b'a' + 26,
        b'0'..=b'9' => c - b'0' + 52,
        b'+' => 62,
        b'/' => 63,
        b'=' | b' ' | b'\r' | b'\n' | b'\t' => continue,
        _ => return None,
      } as u32;
      acc = (acc << 6) | v;
      bits += 6;
      if bits >= 8 { bits -= 8; out.push((acc >> bits) as u8); acc &= (1 << bits) - 1; }
    }
    Some(out)
  }

  /// Load cert.pem (chain) and cert.p8 (PKCS#8 DER key) from runtime/app/https.
  pub fn load() -> Result<(), String> {
    let pem = std::fs::read_to_string(dir().join("cert.pem")).map_err(|e| format!("cert.pem: {}", e))?;
    let key = std::fs::read(dir().join("cert.p8")).map_err(|e| format!("cert.p8: {}", e))?;
    let certs: Vec<CertificateDer<'static>> = pem_blocks(&pem, "CERTIFICATE").into_iter().map(CertificateDer::from).collect();
    if certs.is_empty() { return Err("cert.pem holds no certificate".to_string()); }
    let key = PrivateKeyDer::Pkcs8(PrivatePkcs8KeyDer::from(key));
    let signer = rustls::crypto::ring::sign::any_supported_type(&key).map_err(|e| format!("cert.p8: {}", e))?;
    let ck = CertifiedKey::new(certs, signer);
    ck.keys_match().map_err(|e| format!("key and certificate don't match: {}", e))?;
    *CURRENT.write().unwrap() = Some(Arc::new(ck));
    Ok(())
  }

  pub fn unload() { *CURRENT.write().unwrap() = None; }

  pub fn loaded() -> bool { CURRENT.read().map(|c| c.is_some()).unwrap_or(false) }

  /// At server start: load the certificate if the owner turned HTTPS on.
  pub fn startup() {
    let on = std::fs::read_to_string(dir().join("state.json"))
      .map(|s| ndata::dataobject::DataObject::from_string(&s))
      .map(|o| o.has("enabled") && ndata::data::Data::as_string(o.get_property("enabled")) == "true")
      .unwrap_or(false);
    if !on { return; }
    match load() {
      Ok(()) => println!("HTTPS on the same port as http"),
      Err(e) => println!("HTTPS is on but no certificate is loaded yet: {}", e),
    }
  }

  /// Decide what a new web connection is. Only peeks when a certificate is loaded.
  pub fn wrap(stream: &TcpStream) -> Wrapped {
    if !loaded() { return Wrapped::Plain; }
    let mut first = [0u8; 1];
    match stream.peek(&mut first) {
      Ok(1) if first[0] == 0x16 => {}
      _ => return Wrapped::Plain,
    }
    match start(stream) { Some(inner) => Wrapped::Tls(inner), None => Wrapped::Drop }
  }

  fn start(stream: &TcpStream) -> Option<TcpStream> {
    let mut sock = stream.try_clone().ok()?;
    let _ = sock.set_read_timeout(Some(Duration::from_secs(15)));
    let _ = sock.set_write_timeout(Some(Duration::from_secs(30)));
    let mut conn = rustls::ServerConnection::new(config()).ok()?;
    conn.set_buffer_limit(None);
    while conn.is_handshaking() {
      if conn.complete_io(&mut sock).is_err() { let _ = sock.shutdown(Shutdown::Both); return None; }
    }
    // After the handshake the http handler's own keep-alive timeout decides
    // when an idle connection ends (websockets stay open).
    let _ = sock.set_read_timeout(None);

    let (outer, inner) = loopback_pair()?;
    let _ = inner.set_read_timeout(Some(Duration::from_millis(3000)));
    let conn = Arc::new(Mutex::new(conn));

    // client -> handler
    {
      let conn = conn.clone();
      let mut rd = sock.try_clone().ok()?;
      let mut wr = sock.try_clone().ok()?;
      let mut to_handler = outer.try_clone().ok()?;
      thread::spawn(move || {
        let mut buf = vec![0u8; 16384];
        let mut plain = vec![0u8; 16384];
        loop {
          let n = match rd.read(&mut buf) { Ok(0) | Err(_) => break, Ok(n) => n };
          let mut out = Vec::new();
          let mut closed = false;
          {
            let mut c = match conn.lock() { Ok(c) => c, Err(_) => break };
            let mut slice = &buf[..n];
            while !slice.is_empty() {
              match c.read_tls(&mut slice) { Ok(0) => break, Ok(_) => {}, Err(_) => { closed = true; break; } }
              if c.process_new_packets().is_err() { let _ = c.write_tls(&mut wr); closed = true; break; }
            }
            loop {
              match c.reader().read(&mut plain) {
                Ok(0) => { closed = true; break; }
                Ok(k) => out.extend_from_slice(&plain[..k]),
                Err(_) => break,
              }
            }
            while c.wants_write() { if c.write_tls(&mut wr).is_err() { closed = true; break; } }
          }
          if !out.is_empty() && to_handler.write_all(&out).is_err() { break; }
          if closed { break; }
        }
        let _ = to_handler.shutdown(Shutdown::Write);
      });
    }

    // handler -> client
    {
      let conn = conn.clone();
      let mut wr = sock;
      let mut from_handler = outer;
      thread::spawn(move || {
        let mut buf = vec![0u8; 16384];
        loop {
          let n = match from_handler.read(&mut buf) { Ok(n) => n, Err(_) => 0 };
          let mut c = match conn.lock() { Ok(c) => c, Err(_) => break };
          if n == 0 {
            c.send_close_notify();
            while c.wants_write() { if c.write_tls(&mut wr).is_err() { break; } }
            break;
          }
          if c.writer().write_all(&buf[..n]).is_err() { break; }
          let mut ok = true;
          while c.wants_write() { if c.write_tls(&mut wr).is_err() { ok = false; break; } }
          if !ok { break; }
        }
        let _ = wr.shutdown(Shutdown::Both);
      });
    }
    Some(inner)
  }

  /// Two connected TCP sockets on 127.0.0.1. The accepting end is checked to be
  /// ours, so no other local program can slip into the pair.
  fn loopback_pair() -> Option<(TcpStream, TcpStream)> {
    let l = TcpListener::bind("127.0.0.1:0").ok()?;
    let a = TcpStream::connect(l.local_addr().ok()?).ok()?;
    let mine = a.local_addr().ok()?;
    for _ in 0..16 {
      let (b, from) = l.accept().ok()?;
      if from == mine {
        let _ = a.set_nodelay(true);
        let _ = b.set_nodelay(true);
        return Some((a, b));
      }
    }
    None
  }
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        listener()
    })
}

pub fn listener() -> DataObject {
let mut o = DataObject::new();
o.put_boolean("built_in", cfg!(feature = "https"));
o.put_boolean("loaded", loaded());
o
}
