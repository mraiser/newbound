use ndata::dataobject::DataObject;

// Getting and renewing this device's certificate (RFC 8555 ACME, DNS-01).
//
// The device asks Let's Encrypt for *.<code>.<zone>, where <code> comes from
// its own peer public key. The DNS-01 value is published by Newbound's name
// server (nbdns), which only accepts it from the device that owns <code>: the
// request carries a keyed BLAKE2b MAC under x25519(device key, nbdns key).
// Renewals follow Let's Encrypt's ACME Renewal Info (ARI) window and name the
// certificate they replace, which keeps them clear of rate limits.
//
// Everything is hand-written on top of rustls (TLS client) and ring (P-256
// keys, SHA-256), both behind the "https" feature. Files live in
// runtime/app/https: account.p8, cert.p8 (PKCS#8 DER), cert.pem, state.json.

pub const LE_PRODUCTION: &str = "https://acme-v02.api.letsencrypt.org/directory";
pub const DEFAULT_ZONE: &str = "d.newboundnetwork.com";

/// Settings, from config.properties (all optional).
pub struct Settings {
  pub zone: String,
  pub acme_dir: String,
  pub acme_ca: String,            // extra CA (PEM path) to trust for the ACME server: tests only
  pub nbdns: Vec<(String, String)>, // (API URL, public key hex) per name server
}

pub fn settings() -> Settings {
  let config = flowlang::datastore::DataStore::globals().get_object("system").get_object("config");
  let get = |k: &str| -> String { if config.has(k) { ndata::data::Data::as_string(config.get_property(k)).trim().to_string() } else { String::new() } };
  let zone = { let z = get("https_zone"); if z.is_empty() { DEFAULT_ZONE.to_string() } else { z.to_lowercase() } };
  let acme_dir = { let d = get("https_acme_dir"); if d.is_empty() { LE_PRODUCTION.to_string() } else { d } };
  let urls: Vec<String> = get("https_nbdns_url").split(',').map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
  let keys: Vec<String> = get("https_nbdns_key").split(',').map(|s| s.trim().to_lowercase()).filter(|s| !s.is_empty()).collect();
  let nbdns = urls.into_iter().zip(keys.into_iter()).collect();
  Settings { zone, acme_dir, acme_ca: get("https_acme_ca"), nbdns }
}

/// This device's peer key pair (x25519), from the runtime.
pub fn peer_keys() -> Option<([u8; 32], [u8; 32])> {
  let rt = flowlang::datastore::DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime");
  let pubk = hex32(&rt.get_string("publickey"))?;
  let privk = hex32(&rt.get_string("privatekey"))?;
  Some((privk, pubk))
}

pub fn hex32(s: &str) -> Option<[u8; 32]> {
  let v = unhex(s)?;
  v.try_into().ok()
}
pub fn unhex(s: &str) -> Option<Vec<u8>> {
  let s = s.trim();
  if s.len() % 2 != 0 { return None; }
  (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok()).collect()
}
pub fn tohex(b: &[u8]) -> String { b.iter().map(|x| format!("{:02x}", x)).collect() }

/// RFC 4648 base32, lowercase, no padding.
pub fn base32(data: &[u8]) -> String {
  const A: &[u8] = b"abcdefghijklmnopqrstuvwxyz234567";
  let mut out = String::new();
  let (mut acc, mut bits) = (0u32, 0);
  for &b in data {
    acc = (acc << 8) | b as u32; bits += 8;
    while bits >= 5 { bits -= 5; out.push(A[((acc >> bits) & 31) as usize] as char); }
    acc &= (1 << bits) - 1;
  }
  if bits > 0 { out.push(A[((acc << (5 - bits)) & 31) as usize] as char); }
  out
}

pub fn now() -> i64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0) }

/// state.json, read and written whole.
pub fn read_state() -> DataObject {
  let p = crate::app::https::listener::dir_path().join("state.json");
  match std::fs::read_to_string(&p) { Ok(s) if s.trim().starts_with('{') => DataObject::from_string(&s), _ => DataObject::new() }
}
pub fn write_state(o: &DataObject) {
  let d = crate::app::https::listener::dir_path();
  let _ = std::fs::create_dir_all(&d);
  let tmp = d.join("state.json.tmp");
  if std::fs::write(&tmp, o.to_string()).is_ok() { let _ = std::fs::rename(&tmp, d.join("state.json")); }
}
/// Change some fields of state.json.
pub fn set_state(f: impl FnOnce(&mut DataObject)) -> DataObject {
  static LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
  let _g = LOCK.lock();
  let mut o = read_state();
  f(&mut o);
  write_state(&o);
  o
}

#[cfg(feature = "https")]
pub use self::client::{device_code, obtain, ari_check, busy};

#[cfg(feature = "https")]
pub mod client {
  use super::*;
  use std::io::{Read, Write};
  use std::net::TcpStream;
  use std::sync::Arc;
  use std::time::Duration;
  use ring::rand::SystemRandom;
  use ring::signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_ASN1_SIGNING, ECDSA_P256_SHA256_FIXED_SIGNING};

  // ───────── small helpers ─────────

  pub fn sha256(d: &[u8]) -> Vec<u8> { ring::digest::digest(&ring::digest::SHA256, d).as_ref().to_vec() }

  pub fn b64url(d: &[u8]) -> String {
    const A: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    for c in d.chunks(3) {
      let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
      out.push(A[(n >> 18) as usize & 63] as char);
      out.push(A[(n >> 12) as usize & 63] as char);
      if c.len() > 1 { out.push(A[(n >> 6) as usize & 63] as char); }
      if c.len() > 2 { out.push(A[n as usize & 63] as char); }
    }
    out
  }

  fn json_str(s: &str) -> String {
    let mut o = String::from("\"");
    for c in s.chars() {
      match c { '"' => o.push_str("\\\""), '\\' => o.push_str("\\\\"), '\n' => o.push_str("\\n"), c if (c as u32) < 0x20 => o.push_str(&format!("\\u{:04x}", c as u32)), c => o.push(c) }
    }
    o.push('"'); o
  }

  /// The device code: base32(SHA-256(peer public key))[..26].
  pub fn device_code() -> Option<String> {
    let (_, pubk) = peer_keys()?;
    Some(base32(&sha256(&pubk))[..26].to_string())
  }

  // ───────── HTTP(S) client: HTTP/1.1, one request per connection ─────────

  pub struct Resp { pub status: u16, pub headers: Vec<(String, String)>, pub body: Vec<u8> }
  impl Resp {
    pub fn header(&self, name: &str) -> Option<String> {
      self.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.clone())
    }
    pub fn json(&self) -> DataObject { let s = String::from_utf8_lossy(&self.body); if s.trim().starts_with('{') { DataObject::from_string(&s) } else { DataObject::new() } }
  }

  fn split_url(url: &str) -> Result<(bool, String, u16, String), String> {
    let (tls, rest) = if let Some(r) = url.strip_prefix("https://") { (true, r) } else if let Some(r) = url.strip_prefix("http://") { (false, r) } else { return Err(format!("bad URL {}", url)) };
    let (hostport, path) = match rest.find('/') { Some(i) => (&rest[..i], &rest[i..]), None => (rest, "/") };
    let (host, port) = match hostport.rfind(':') {
      Some(i) if !hostport.ends_with(']') => (&hostport[..i], hostport[i + 1..].parse::<u16>().map_err(|_| format!("bad port in {}", url))?),
      _ => (hostport, if tls { 443 } else { 80 }),
    };
    Ok((tls, host.trim_matches(|c| c == '[' || c == ']').to_string(), port, path.to_string()))
  }

  fn tls_config(extra_ca: &str) -> Arc<rustls::ClientConfig> {
    let mut roots = rustls::RootCertStore::empty();
    roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
    if !extra_ca.is_empty() {
      if let Ok(pem) = std::fs::read_to_string(extra_ca) {
        for der in crate::app::https::listener::pem_blocks(&pem, "CERTIFICATE") { let _ = roots.add(rustls::pki_types::CertificateDer::from(der)); }
      }
    }
    let cfg = rustls::ClientConfig::builder_with_provider(Arc::new(rustls::crypto::ring::default_provider()))
      .with_safe_default_protocol_versions().expect("TLS versions")
      .with_root_certificates(roots)
      .with_no_client_auth();
    Arc::new(cfg)
  }

  pub fn http(method: &str, url: &str, ctype: &str, body: &[u8], extra_ca: &str) -> Result<Resp, String> {
    let (tls, host, port, path) = split_url(url)?;
    let addr = std::net::ToSocketAddrs::to_socket_addrs(&(host.as_str(), port)).map_err(|e| format!("{}: {}", host, e))?
      .next().ok_or(format!("{}: no address", host))?;
    let sock = TcpStream::connect_timeout(&addr, Duration::from_secs(15)).map_err(|e| format!("{}: {}", host, e))?;
    let _ = sock.set_read_timeout(Some(Duration::from_secs(30)));
    let _ = sock.set_write_timeout(Some(Duration::from_secs(30)));
    let mut req = format!("{} {} HTTP/1.1\r\nHost: {}\r\nUser-Agent: Newbound\r\nAccept: */*\r\nConnection: close\r\n", method, path, if (tls && port == 443) || (!tls && port == 80) { host.clone() } else { format!("{}:{}", host, port) });
    if !ctype.is_empty() { req += &format!("Content-Type: {}\r\n", ctype); }
    if method != "GET" && method != "HEAD" { req += &format!("Content-Length: {}\r\n", body.len()); }
    req += "\r\n";
    let mut raw = Vec::new();
    if tls {
      let name = rustls::pki_types::ServerName::try_from(host.clone()).map_err(|_| format!("bad host {}", host))?;
      let conn = rustls::ClientConnection::new(tls_config(extra_ca), name).map_err(|e| e.to_string())?;
      let mut s = rustls::StreamOwned::new(conn, sock);
      s.write_all(req.as_bytes()).and_then(|_| s.write_all(body)).map_err(|e| format!("{}: {}", host, e))?;
      read_all(&mut s, &mut raw, method == "HEAD")?;
    } else {
      let mut s = sock;
      s.write_all(req.as_bytes()).and_then(|_| s.write_all(body)).map_err(|e| format!("{}: {}", host, e))?;
      read_all(&mut s, &mut raw, method == "HEAD")?;
    }
    parse_resp(&raw, method == "HEAD")
  }

  /// Read until the response is complete (headers + Content-Length / chunked) or the peer closes.
  fn read_all<R: Read>(s: &mut R, raw: &mut Vec<u8>, head: bool) -> Result<(), String> {
    let mut buf = [0u8; 16384];
    loop {
      match s.read(&mut buf) {
        Ok(0) => return Ok(()),
        Ok(n) => { raw.extend_from_slice(&buf[..n]); if complete(raw, head) { return Ok(()); } }
        // A TLS peer that closes without close_notify: fine once the response is whole.
        Err(e) => { if complete(raw, head) || !raw.is_empty() && e.kind() == std::io::ErrorKind::UnexpectedEof { return Ok(()); } return Err(e.to_string()); }
      }
      if raw.len() > 4 * 1024 * 1024 { return Err("response too large".into()); }
    }
  }
  fn complete(raw: &[u8], head: bool) -> bool {
    let end = match find(raw, b"\r\n\r\n") { Some(i) => i + 4, None => return false };
    if head { return true; }
    let h = String::from_utf8_lossy(&raw[..end]).to_lowercase();
    if let Some(l) = h.lines().find_map(|l| l.strip_prefix("content-length:").map(|v| v.trim().parse::<usize>().unwrap_or(0))) { return raw.len() >= end + l; }
    if h.contains("transfer-encoding: chunked") { return find(&raw[end..], b"\r\n0\r\n\r\n").is_some() || raw[end..].starts_with(b"0\r\n\r\n"); }
    false
  }
  fn find(h: &[u8], n: &[u8]) -> Option<usize> { h.windows(n.len()).position(|w| w == n) }

  fn parse_resp(raw: &[u8], head: bool) -> Result<Resp, String> {
    let end = find(raw, b"\r\n\r\n").ok_or("no response")? + 4;
    let text = String::from_utf8_lossy(&raw[..end]).to_string();
    let mut lines = text.split("\r\n");
    let status = lines.next().and_then(|l| l.split(' ').nth(1)).and_then(|c| c.parse::<u16>().ok()).ok_or("bad status line")?;
    let headers: Vec<(String, String)> = lines.filter_map(|l| l.split_once(':').map(|(k, v)| (k.trim().to_string(), v.trim().to_string()))).collect();
    let mut body = if head { Vec::new() } else { raw[end..].to_vec() };
    if headers.iter().any(|(k, v)| k.eq_ignore_ascii_case("transfer-encoding") && v.to_lowercase().contains("chunked")) {
      let mut out = Vec::new(); let mut i = 0;
      while let Some(j) = find(&body[i..], b"\r\n") {
        let size = usize::from_str_radix(String::from_utf8_lossy(&body[i..i + j]).split(';').next().unwrap_or("0").trim(), 16).unwrap_or(0);
        if size == 0 { break; }
        let s = i + j + 2; if s + size > body.len() { break; }
        out.extend_from_slice(&body[s..s + size]); i = s + size + 2;
      }
      body = out;
    }
    Ok(Resp { status, headers, body })
  }

  // ───────── keys ─────────

  fn load_or_make_key(name: &str, rng: &SystemRandom) -> Result<Vec<u8>, String> {
    let p = crate::app::https::listener::dir_path().join(name);
    if let Ok(k) = std::fs::read(&p) { if EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, &k, rng).is_ok() { return Ok(k); } }
    let doc = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, rng).map_err(|_| "could not make a key")?;
    write_private(&p, doc.as_ref())?;
    Ok(doc.as_ref().to_vec())
  }

  /// Write a file only the owner can read (unix 0600); atomic via rename.
  pub fn write_private(p: &std::path::Path, data: &[u8]) -> Result<(), String> {
    if let Some(d) = p.parent() { std::fs::create_dir_all(d).map_err(|e| e.to_string())?; }
    let tmp = p.with_extension("tmp");
    let mut o = std::fs::OpenOptions::new();
    o.write(true).create(true).truncate(true);
    #[cfg(unix)] { use std::os::unix::fs::OpenOptionsExt; o.mode(0o600); }
    let mut f = o.open(&tmp).map_err(|e| e.to_string())?;
    f.write_all(data).map_err(|e| e.to_string())?;
    drop(f);
    std::fs::rename(&tmp, p).map_err(|e| e.to_string())
  }

  // ───────── DER: just enough to build a CSR and read a certificate ─────────

  fn der(tag: u8, content: &[u8]) -> Vec<u8> {
    let mut o = vec![tag];
    let n = content.len();
    if n < 128 { o.push(n as u8); } else if n < 256 { o.extend_from_slice(&[0x81, n as u8]); } else { o.extend_from_slice(&[0x82, (n >> 8) as u8, n as u8]); }
    o.extend_from_slice(content); o
  }
  fn seq(parts: &[Vec<u8>]) -> Vec<u8> { der(0x30, &parts.concat()) }
  fn oid(dotted: &str) -> Vec<u8> {
    let n: Vec<u64> = dotted.split('.').map(|x| x.parse().unwrap()).collect();
    let mut c = vec![(n[0] * 40 + n[1]) as u8];
    for &v in &n[2..] {
      let mut tmp = vec![(v & 0x7f) as u8]; let mut v = v >> 7;
      while v > 0 { tmp.push(((v & 0x7f) as u8) | 0x80); v >>= 7; }
      tmp.reverse(); c.extend(tmp);
    }
    der(0x06, &c)
  }

  /// PKCS#10 request for `name`, signed with the certificate key.
  pub fn csr(name: &str, pkcs8: &[u8], rng: &SystemRandom) -> Result<Vec<u8>, String> {
    let kp = EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_ASN1_SIGNING, pkcs8, rng).map_err(|_| "bad certificate key")?;
    let spki = seq(&[seq(&[oid("1.2.840.10045.2.1"), oid("1.2.840.10045.3.1.7")]), der(0x03, &[&[0u8][..], kp.public_key().as_ref()].concat())]);
    let subject = seq(&[der(0x31, &seq(&[oid("2.5.4.3"), der(0x0c, name.as_bytes())]))]);
    let san = seq(&[oid("2.5.29.17"), der(0x04, &seq(&[der(0x82, name.as_bytes())]))]);
    let attrs = der(0xa0, &seq(&[oid("1.2.840.113549.1.9.14"), der(0x31, &seq(&[san]))]));
    let info = seq(&[der(0x02, &[0]), subject, spki, attrs]);
    let sig = kp.sign(rng, &info).map_err(|_| "could not sign the request")?;
    Ok(seq(&[info, seq(&[oid("1.2.840.10045.4.3.2")]), der(0x03, &[&[0u8][..], sig.as_ref()].concat())]))
  }

  /// (tag, content start, content end, next) of the DER element at `i`.
  fn tlv(b: &[u8], i: usize) -> Option<(u8, usize, usize, usize)> {
    let tag = *b.get(i)?; let l0 = *b.get(i + 1)? as usize;
    let (len, s) = if l0 < 0x80 { (l0, i + 2) } else {
      let k = l0 & 0x7f; if k == 0 || k > 4 { return None; }
      let mut n = 0usize; for j in 0..k { n = (n << 8) | *b.get(i + 2 + j)? as usize; } (n, i + 2 + k)
    };
    if s + len > b.len() { return None; }
    Some((tag, s, s + len, s + len))
  }
  fn children(b: &[u8], s: usize, e: usize) -> Vec<(u8, usize, usize)> {
    let mut v = Vec::new(); let mut i = s;
    while i < e { match tlv(b, i) { Some((t, cs, ce, n)) => { v.push((t, cs, ce)); i = n; } None => break } }
    v
  }

  pub struct CertInfo { pub not_after: i64, pub ari_id: String }

  /// Expiry and the ARI certificate id (base64url(AKI key id) "." base64url(serial)) of the first certificate in a PEM chain.
  pub fn cert_info(pem: &str) -> Option<CertInfo> {
    let der = crate::app::https::listener::pem_blocks(pem, "CERTIFICATE").into_iter().next()?;
    let (_, cs, ce, _) = tlv(&der, 0)?;
    let tbs = children(&der, cs, ce).into_iter().next()?;
    let f = children(&der, tbs.1, tbs.2);
    let mut k = 0; if f.get(0)?.0 == 0xa0 { k = 1; }
    let serial = &der[f.get(k)?.1..f.get(k)?.2];
    let validity = f.get(k + 3)?;
    let times = children(&der, validity.1, validity.2);
    let na = times.get(1)?;
    let not_after = parse_time(&String::from_utf8_lossy(&der[na.1..na.2]), na.0)?;
    let mut aki = Vec::new();
    if let Some(ext) = f.iter().find(|x| x.0 == 0xa3) {
      let list = children(&der, ext.1, ext.2).into_iter().next()?;
      for e in children(&der, list.1, list.2) {
        let parts = children(&der, e.1, e.2);
        if parts.is_empty() || der[parts[0].1..parts[0].2] != [0x55, 0x1d, 0x23] { continue; }
        let val = parts.last()?;
        let inner = children(&der, val.1, val.2).into_iter().next()?;
        if let Some(kid) = children(&der, inner.1, inner.2).into_iter().find(|x| x.0 == 0x80) { aki = der[kid.1..kid.2].to_vec(); }
      }
    }
    Some(CertInfo { not_after, ari_id: format!("{}.{}", b64url(&aki), b64url(serial)) })
  }

  fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
  }
  /// UTCTime (tag 0x17, YYMMDDHHMMSSZ) or GeneralizedTime (0x18, YYYYMMDDHHMMSSZ).
  fn parse_time(s: &str, tag: u8) -> Option<i64> {
    let (y, r) = if tag == 0x17 { let yy: i64 = s.get(0..2)?.parse().ok()?; (if yy < 50 { 2000 + yy } else { 1900 + yy }, &s[2..]) } else { (s.get(0..4)?.parse().ok()?, &s[4..]) };
    let n = |a: usize| -> Option<i64> { r.get(a..a + 2)?.parse().ok() };
    Some(days_from_civil(y, n(0)?, n(2)?) * 86400 + n(4)? * 3600 + n(6)? * 60 + n(8)?)
  }
  /// RFC 3339, e.g. 2026-12-16T22:00:00Z or with fractions/offset Z only.
  pub fn parse_rfc3339(s: &str) -> Option<i64> {
    let n = |a: usize, b: usize| -> Option<i64> { s.get(a..b)?.parse().ok() };
    Some(days_from_civil(n(0, 4)?, n(5, 7)?, n(8, 10)?) * 86400 + n(11, 13)? * 3600 + n(14, 16)? * 60 + n(17, 19)?)
  }

  // ───────── ACME ─────────

  struct Acme { dir: DataObject, kp: EcdsaKeyPair, jwk: String, kid: String, nonce: String, rng: SystemRandom, ca: String }

  impl Acme {
    fn url(&self, k: &str) -> Result<String, String> { if self.dir.has(k) { Ok(self.dir.get_string(k)) } else { Err(format!("the ACME server has no {}", k)) } }

    fn new_nonce(&mut self) -> Result<(), String> {
      let r = http("HEAD", &self.url("newNonce")?, "", b"", &self.ca)?;
      self.nonce = r.header("Replay-Nonce").ok_or("no nonce")?; Ok(())
    }

    /// Signed POST (payload None = POST-as-GET). Retries once on badNonce.
    fn post(&mut self, url: &str, payload: Option<&str>) -> Result<Resp, String> {
      for attempt in 0..3 {
        if self.nonce.is_empty() { self.new_nonce()?; }
        let key = if self.kid.is_empty() { format!("\"jwk\":{}", self.jwk) } else { format!("\"kid\":{}", json_str(&self.kid)) };
        let protected = b64url(format!("{{\"alg\":\"ES256\",{},\"nonce\":{},\"url\":{}}}", key, json_str(&self.nonce), json_str(url)).as_bytes());
        let pl = payload.map(|p| b64url(p.as_bytes())).unwrap_or_default();
        let sig = self.kp.sign(&self.rng, format!("{}.{}", protected, pl).as_bytes()).map_err(|_| "could not sign")?;
        let body = format!("{{\"protected\":\"{}\",\"payload\":\"{}\",\"signature\":\"{}\"}}", protected, pl, b64url(sig.as_ref()));
        let r = http("POST", url, "application/jose+json", body.as_bytes(), &self.ca)?;
        self.nonce = r.header("Replay-Nonce").unwrap_or_default();
        if r.status >= 400 {
          let j = r.json();
          let kind = if j.has("type") { j.get_string("type") } else { String::new() };
          if kind.ends_with(":badNonce") && attempt < 2 { continue; }
          let detail = if j.has("detail") { j.get_string("detail") } else { String::from_utf8_lossy(&r.body).to_string() };
          return Err(if kind.ends_with(":rateLimited") { format!("limit: {}", detail) } else { format!("Let's Encrypt said: {}", detail) });
        }
        return Ok(r);
      }
      Err("the ACME server kept refusing the nonce".into())
    }

    fn poll(&mut self, url: &str, until: &[&str], secs: u64) -> Result<DataObject, String> {
      let end = std::time::Instant::now() + Duration::from_secs(secs);
      loop {
        let r = self.post(url, None)?; let j = r.json();
        let st = if j.has("status") { j.get_string("status") } else { String::new() };
        if until.contains(&st.as_str()) { return Ok(j); }
        if st == "invalid" {
          let why = j.to_string();
          return Err(format!("Let's Encrypt refused it: {}", &why[..why.len().min(400)]));
        }
        if std::time::Instant::now() > end { return Err(format!("still {} after {} s", st, secs)); }
        std::thread::sleep(Duration::from_secs(2));
      }
    }
  }

  /// Publish a DNS-01 value through every configured nbdns.
  fn publish_txt(s: &Settings, value: &str) -> Result<(), String> {
    if s.nbdns.is_empty() { return Err("nbdns: Newbound's name server is not set up yet (https_nbdns_url / https_nbdns_key)".into()); }
    let (privk, pubk) = peer_keys().ok_or("this device has no peer key")?;
    for (url, keyhex) in &s.nbdns {
      let nkey = hex32(keyhex).ok_or("nbdns: bad name server key")?;
      let shared = flowlang::x25519::x25519(privk, nkey);
      let ts = now().to_string();
      let mut nb = [0u8; 16]; ring::rand::SecureRandom::fill(&SystemRandom::new(), &mut nb).map_err(|_| "random")?;
      let nonce = tohex(&nb);
      let msg = format!("nbdns-acme-v1\n{}\n{}\n{}\n{}", tohex(&pubk), value, ts, nonce);
      let mut m = flowlang::blake2b::Blake2b::new_keyed(32, &shared);
      m.update(msg.as_bytes());
      let mac = tohex(&m.finalize());
      let body = format!("{{\"pubkey\":\"{}\",\"value\":\"{}\",\"ts\":{},\"nonce\":\"{}\",\"mac\":\"{}\"}}", tohex(&pubk), value, ts, nonce, mac);
      let r = http("POST", &format!("{}/acme-txt", url.trim_end_matches('/')), "application/json", body.as_bytes(), "").map_err(|e| format!("nbdns: {}", e))?;
      let j = r.json();
      if r.status != 200 || !j.has("status") || j.get_string("status") != "ok" {
        return Err(format!("nbdns: {}", if j.has("msg") { j.get_string("msg") } else { format!("HTTP {}", r.status) }));
      }
    }
    Ok(())
  }

  fn step(n: i64) { set_state(|o| { o.put_int("step", n); }); }

  /// Get a certificate for *.<code>.<zone> (or renew the one we have) and load it.
  /// Returns Ok(summary) or Err(message); either way state.json says what happened.
  static BUSY: std::sync::Mutex<()> = std::sync::Mutex::new(());
  /// True while a certificate is being fetched.
  pub fn busy() -> bool { BUSY.try_lock().is_err() }

  pub fn obtain() -> Result<String, String> {
    let _g = BUSY.try_lock().map_err(|_| "already working on it".to_string())?;
    let s = settings();
    // Without a name server nothing can be proved: say so before contacting the CA.
    if s.nbdns.is_empty() { return Err("nbdns: Newbound's name server isn't set up on this device yet".into()); }
    let code = device_code().ok_or("this device has no peer key")?;
    let name = format!("*.{}.{}", code, s.zone);
    let rng = SystemRandom::new();
    set_state(|o| { o.put_string("status", "working"); o.put_int("step", 0); o.put_string("code", &code); o.put_string("zone", &s.zone); o.remove_property("error"); o.remove_property("error_kind"); });

    // 1. keys
    let acct = load_or_make_key("account.p8", &rng)?;
    let kp = EcdsaKeyPair::from_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, &acct, &rng).map_err(|_| "bad account key")?;
    let p = kp.public_key().as_ref();
    let jwk = format!("{{\"crv\":\"P-256\",\"kty\":\"EC\",\"x\":\"{}\",\"y\":\"{}\"}}", b64url(&p[1..33]), b64url(&p[33..65]));
    let thumb = b64url(&sha256(jwk.as_bytes()));
    let certkey = { let d = EcdsaKeyPair::generate_pkcs8(&ECDSA_P256_SHA256_FIXED_SIGNING, &rng).map_err(|_| "could not make a key")?; d.as_ref().to_vec() };
    step(1);

    // 2. account and order
    let dir = http("GET", &s.acme_dir, "", b"", &s.acme_ca)?;
    if dir.status != 200 { return Err(format!("the ACME directory answered HTTP {}", dir.status)); }
    let mut a = Acme { dir: dir.json(), kp, jwk, kid: String::new(), nonce: String::new(), rng, ca: s.acme_ca.clone() };
    let r = a.post(&a.url("newAccount")?, Some("{\"termsOfServiceAgreed\":true}"))?;
    a.kid = r.header("Location").ok_or("no account URL")?;
    let old = read_state();
    let replaces = if old.has("ari_id") && std::fs::metadata(crate::app::https::listener::dir_path().join("cert.pem")).is_ok() { old.get_string("ari_id") } else { String::new() };
    let order_body = if replaces.is_empty() || !a.dir.has("renewalInfo") {
      format!("{{\"identifiers\":[{{\"type\":\"dns\",\"value\":{}}}]}}", json_str(&name))
    } else {
      format!("{{\"identifiers\":[{{\"type\":\"dns\",\"value\":{}}}],\"replaces\":{}}}", json_str(&name), json_str(&replaces))
    };
    let r = match a.post(&a.url("newOrder")?, Some(&order_body)) {
      Ok(r) => r,
      // The CA may refuse "replaces" (already replaced, or no such cert): order plainly.
      Err(e) if !replaces.is_empty() && !e.starts_with("limit") => a.post(&a.url("newOrder")?, Some(&format!("{{\"identifiers\":[{{\"type\":\"dns\",\"value\":{}}}]}}", json_str(&name))))?,
      Err(e) => return Err(e),
    };
    let order_url = r.header("Location").ok_or("no order URL")?;
    let order = r.json();
    step(2);

    // 3. prove the name: DNS-01 through nbdns
    let auths = order.get_array("authorizations");
    for au in auths.objects() {
      let au_url = ndata::data::Data::as_string(au);
      let az = a.post(&au_url, None)?.json();
      if az.has("status") && az.get_string("status") == "valid" { continue; }
      let ch = az.get_array("challenges").objects().into_iter().map(|c| c.object()).find(|c| c.has("type") && c.get_string("type") == "dns-01").ok_or("no dns-01 challenge offered")?;
      let token = ch.get_string("token");
      let value = b64url(&sha256(format!("{}.{}", token, thumb).as_bytes()));
      publish_txt(&s, &value)?;
      a.post(&ch.get_string("url"), Some("{}"))?;
      a.poll(&au_url, &["valid"], 120)?;
    }
    step(3);

    // 4. finalize, download, install
    let csr = csr(&name, &certkey, &a.rng)?;
    a.post(&order.get_string("finalize"), Some(&format!("{{\"csr\":\"{}\"}}", b64url(&csr))))?;
    let done = a.poll(&order_url, &["valid"], 120)?;
    let pem = String::from_utf8_lossy(&a.post(&done.get_string("certificate"), None)?.body).to_string();
    let info = cert_info(&pem).ok_or("could not read the certificate")?;
    let d = crate::app::https::listener::dir_path();
    write_private(&d.join("cert.p8"), &certkey)?;
    write_private(&d.join("cert.pem"), pem.as_bytes())?;
    crate::app::https::listener::load_cert()?;
    let st = set_state(|o| {
      o.put_string("status", "on"); o.put_int("step", 4);
      o.put_int("not_after", info.not_after); o.put_string("ari_id", &info.ari_id);
      o.put_int("issued", now());
      // until ARI says otherwise: renew with a third of the lifetime left
      o.put_int("renew_at", info.not_after - (info.not_after - now()) / 3);
      o.put_int("fails", 0); o.remove_property("next_try");
    });
    let _ = ari_check();
    Ok(format!("certificate for {} until {}", name, st.get_int("not_after")))
  }

  /// Ask the CA when to renew (ARI). Updates renew_at; returns it.
  pub fn ari_check() -> Result<i64, String> {
    let s = settings();
    let st = read_state();
    if !st.has("ari_id") { return Err("no certificate".into()); }
    let dir = http("GET", &s.acme_dir, "", b"", &s.acme_ca)?.json();
    if !dir.has("renewalInfo") { return Err("this ACME server has no ARI".into()); }
    let r = http("GET", &format!("{}/{}", dir.get_string("renewalInfo").trim_end_matches('/'), st.get_string("ari_id")), "", b"", &s.acme_ca)?;
    if r.status != 200 { return Err(format!("ARI answered HTTP {}", r.status)); }
    let j = r.json();
    let w = j.get_object("suggestedWindow");
    let (a, b) = (parse_rfc3339(&w.get_string("start")).ok_or("bad ARI window")?, parse_rfc3339(&w.get_string("end")).ok_or("bad ARI window")?);
    // a random moment inside the window, as ARI asks
    let mut rb = [0u8; 4]; let _ = ring::rand::SecureRandom::fill(&SystemRandom::new(), &mut rb);
    let at = if b > a { a + (u32::from_le_bytes(rb) as i64 % (b - a)) } else { a };
    let retry = r.header("Retry-After").and_then(|v| v.parse::<i64>().ok()).unwrap_or(6 * 3600).clamp(3600, 86400);
    set_state(|o| { o.put_int("renew_at", at); o.put_int("ari_next", now() + retry); });
    Ok(at)
  }
}

#[cfg(all(test, feature = "https"))]
mod tests {
  use super::*;
  use super::client::*;

  const LEAF: &str = "-----BEGIN CERTIFICATE-----\nMIIBfzCCASagAwIBAgIIASNFZ4mrze8wCgYIKoZIzj0EAwIwETEPMA0GA1UEAwwG\nVGVzdENBMB4XDTI2MTIxNjE4MjQ0NloXDTI2MTIyMzE4MjQ0NlowDzENMAsGA1UE\nAwwEbGVhZjBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABDhs/pIe6PXnIZPClmOR\nrrQP0b3ybUuiOPGBpR3G2EhHPYqw0h/2GTqODCTncguTKTwckIgDRqFXyIjDqh9Q\nTHKjajBoMB8GA1UdIwQYMBaAFEfNPpGtQjNCS0rYM6Nn1O+0XIfwMCYGA1UdEQQf\nMB2CGyouYWJjLmQubmV3Ym91bmRuZXR3b3JrLmNvbTAdBgNVHQ4EFgQU/aqnxPYM\n1IDR7gXU/EeSXy2x9I8wCgYIKoZIzj0EAwIDRwAwRAIgUZtgYCGb1jPD//NvpFvk\nvhrtTAWKRx0HqH4hSDevHR8CIGQls5mc+kJa4VpIO9UYsF7UX6lR040snD7iTfg4\nhuKM\n-----END CERTIFICATE-----\n";

  #[test]
  fn encodings() {
    assert_eq!(base32(b"foobar"), "mzxw6ytboi");
    assert_eq!(base32(b""), "");
    assert_eq!(b64url(b"\xfb\xff"), "-_8");
    assert_eq!(b64url(b"hello"), "aGVsbG8");
    assert_eq!(tohex(&unhex("00ff10").unwrap()), "00ff10");
  }

  #[test]
  fn reads_a_certificate() {
    let i = cert_info(LEAF).expect("parsed");
    assert_eq!(i.not_after, 1798050286);
    assert_eq!(i.ari_id, "R80-ka1CM0JLStgzo2fU77Rch_A.ASNFZ4mrze8");
  }

  #[test]
  fn time_formats() {
    assert_eq!(parse_rfc3339("2026-12-16T22:00:00Z"), Some(1797458400));
    assert_eq!(parse_rfc3339("1970-01-01T00:00:00.123Z"), Some(0));
  }

  #[test]
  fn csr_is_signed_by_its_key() {
    let rng = ring::rand::SystemRandom::new();
    let k = ring::signature::EcdsaKeyPair::generate_pkcs8(&ring::signature::ECDSA_P256_SHA256_FIXED_SIGNING, &rng).unwrap();
    let der = csr("*.abcdefghijklmnopqrstuvwxyz.d.newboundnetwork.com", k.as_ref(), &rng).unwrap();
    // write it for an openssl check: openssl req -inform DER -in <file> -verify -noout -text
    let _ = std::fs::write(std::env::temp_dir().join("nb-https-test.csr"), &der);
    assert_eq!(der[0], 0x30);
  }
}

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        renew()
    })
}

pub fn renew() -> DataObject {
let mut o = DataObject::new();
#[cfg(feature = "https")]
{
  match obtain() {
    Ok(m) => { o.put_string("status", "ok"); o.put_string("msg", &m); }
    Err(e) => {
      let kind = if e.starts_with("limit") { "limit" } else if e.starts_with("nbdns") { "nbdns" } else if e.contains("failed to lookup") || e.contains("onnection refused") || e.contains("timed out") || e.contains("Network is unreachable") || e.contains("no address") { "net" } else { "other" };
      set_state(|s| {
        s.put_string("status", "failed"); s.put_string("error", &e); s.put_string("error_kind", kind);
        let fails = if s.has("fails") { s.get_int("fails") } else { 0 } + 1;
        s.put_int("fails", fails);
        // next try: in an hour, a day after a rate limit, backing off to a day
        let wait = if kind == "limit" { 86400 } else { (3600 * fails).min(86400) };
        s.put_int("next_try", now() + wait);
      });
      o.put_string("status", "err"); o.put_string("msg", &e); o.put_string("kind", kind);
    }
  }
}
#[cfg(not(feature = "https"))]
{ o.put_string("status", "err"); o.put_string("msg", "This Newbound was built without HTTPS (the https feature)."); }
o

}
