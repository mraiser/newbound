use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use std::num::ParseIntError;
use std::net::TcpStream;
use std::io::Read;
use std::io::Write;
use std::thread;
use std::sync::Once;
use std::net::TcpListener;
use ndata::data::*;
use flowlang::datastore::DataStore;
use flowlang::flowlang::system::unique_session_id::unique_session_id;
use flowlang::aes::Aes256;
use flowlang::flowlang::system::time::time;
use flowlang::flowlang::file::write_properties::write_properties;
use crate::app::service::init::handle_command;
use flowlang::appserver::fire_event;
use crate::peer::peer::peers::user_to_peer;
use std::io;
use std::net::SocketAddr;
use ndata::databytes::DataBytes;
use crate::peer::service::listen_udp::UdpStream; 
use std::net::Shutdown;
use std::time::Duration;
use std::collections::{HashMap, VecDeque};
use std::path::Path;
use std::fs;
use crate::security::security::init::get_user;
use crate::security::security::init::set_user;
use core::sync::atomic::{AtomicPtr, Ordering as AtomicOrdering, AtomicUsize, AtomicI64}; 
use std::fmt;
use flowlang::x25519::*;
use flowlang::rand::*;
use flowlang::blake2b::Blake2b;
use flowlang::chacha20poly1305;
use std::sync::{Arc, Mutex, Condvar};

use ndata::sharedmutex::SharedMutex;

use std::sync::atomic::AtomicBool;
use std::panic::{catch_unwind, AssertUnwindSafe};
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["ipaddr", "port"], || {
        let arg_0: String = o.get_string("ipaddr");
        let arg_1: i64 = o.get_int("port");
        listen(arg_0, arg_1)
    })
}

pub fn listen(ipaddr: String, port: i64) -> i64 {
do_init();
    do_listen(ipaddr, port)
}

#[derive(Debug)]
pub enum P2PError {
    Io(io::Error),
    Crypto(String),
    Logic(String),
    NotFound(String), 
}

impl fmt::Display for P2PError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            P2PError::Io(e) => write!(f, "IO error: {}", e),
            P2PError::Crypto(s) => write!(f, "Crypto error: {}", s),
            P2PError::Logic(s) => write!(f, "Logic error: {}", s),
            P2PError::NotFound(s) => write!(f, "Not found: {}", s),
        }
    }
}

impl std::error::Error for P2PError {}

impl From<io::Error> for P2PError {
    fn from(err: io::Error) -> P2PError {
        P2PError::Io(err)
    }
}

const GLOBAL_UNINITIALIZED: usize = 0;
const GLOBAL_INITIALIZING: usize = 1;
const GLOBAL_INITIALIZED: usize = 2;

#[derive(Debug)]
struct GlobalSharedMutex<T: Send> {
    state: AtomicUsize, 
    ptr: AtomicPtr<SharedMutex<T>>, 
}

impl<T: Send> GlobalSharedMutex<T> {
    const fn new() -> Self {
        GlobalSharedMutex {
            state: AtomicUsize::new(GLOBAL_UNINITIALIZED),
            ptr: AtomicPtr::new(std::ptr::null_mut()),
        }
    }

    fn initialize(&self, initial_data: T) {
        match self.state.compare_exchange(GLOBAL_UNINITIALIZED, GLOBAL_INITIALIZING, AtomicOrdering::Acquire, AtomicOrdering::Relaxed) {
            Ok(_) => { 
                let new_sm = SharedMutex::new();
                let mut boxed_sm = Box::new(new_sm);
                boxed_sm.set(initial_data);
                self.ptr.store(Box::into_raw(boxed_sm), AtomicOrdering::Release);
                self.state.store(GLOBAL_INITIALIZED, AtomicOrdering::Release); 
            }
            Err(current_state) => {
                if current_state == GLOBAL_INITIALIZING {
                    while self.state.load(AtomicOrdering::Acquire) == GLOBAL_INITIALIZING {
                        std::hint::spin_loop();
                    }
                }
            }
        }
    }

    fn get(&self) -> &SharedMutex<T> {
        loop {
            match self.state.load(AtomicOrdering::Acquire) {
                GLOBAL_INITIALIZED => {
                    let ptr = self.ptr.load(AtomicOrdering::Acquire);
                    return unsafe { &*ptr };
                }
                GLOBAL_INITIALIZING => std::hint::spin_loop(),
                _ => panic!("[GLOBAL_INIT] GlobalSharedMutex not initialized"),
            }
        }
    }
}

unsafe impl<T: Send> Sync for GlobalSharedMutex<T> {}
unsafe impl<T: Send> Send for GlobalSharedMutex<T> {}

static INIT_GLOBALS_ONCE: Once = Once::new();

static P2PCONS: GlobalSharedMutex<HashMap<i64, P2PConnection>> = GlobalSharedMutex::new();
static STREAMWRITERS: GlobalSharedMutex<HashMap<i64, i64>> = GlobalSharedMutex::new();
static STREAMREADERS: GlobalSharedMutex<HashMap<i64, DataBytes>> = GlobalSharedMutex::new();
static STREAMCONTROL: GlobalSharedMutex<HashMap<i64, Arc<(Mutex<bool>, Condvar)>>> = GlobalSharedMutex::new();

pub const MAX_LEGACY_FRAME: usize = 16400;
pub const MAX_STREAM_PAYLOAD: usize = 16000;
const CHUNK_WIRE: usize = 15000;
// A relayed frame travels inside a 'fwd '/'rcv ' envelope, and may come back
// inside an 'err fwd' reply: up to 46 bytes plus the inner frame (2-byte
// length + body). A sealed envelope adds 24 more (counter + tag). The largest
// envelope must stay within MAX_LEGACY_FRAME for every hop to accept it.
pub const MAX_RELAY_FRAME: usize = MAX_LEGACY_FRAME - 72;
const MAX_CHUNK_MESSAGE: usize = 16 * 1024 * 1024;

pub fn legacy_frame(cipher: &Aes256, plaintext: &[u8]) -> io::Result<Vec<u8>> {
    let encrypted = encrypt(cipher, plaintext);
    if encrypted.is_empty() || encrypted.len() > MAX_LEGACY_FRAME {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "P2P frame exceeds the legacy 16400-byte limit"));
    }
    let len = encrypted.len() as i16;
    let mut frame = len.to_be_bytes().to_vec();
    frame.extend_from_slice(&encrypted);
    Ok(frame)
}

fn send_legacy_frame(stream: &mut P2PStream, cipher: &Aes256, plaintext: &[u8], sid: String) -> io::Result<usize> {
    let frame = legacy_frame(cipher, plaintext)?;
    match stream.write(&frame, sid) {
        Ok(n) if n == frame.len() => Ok(n),
        Ok(_) => Err(io::Error::new(io::ErrorKind::WriteZero, "Incomplete P2P frame write")),
        Err(e) => Err(e),
    }
}

fn send_chunked(stream: &mut P2PStream, cipher: &Aes256, payload: &[u8], sid: String) -> io::Result<()> {
    if payload.len() > MAX_CHUNK_MESSAGE {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "P2P message exceeds the 16 MiB safety limit"));
    }
    let id = rand_i64();
    let total = ((payload.len() + CHUNK_WIRE - 1) / CHUNK_WIRE) as i64;
    for i in 0..total {
        let start = i as usize * CHUNK_WIRE;
        let end = (start + CHUNK_WIRE).min(payload.len());
        let mut p = Vec::with_capacity(32 + end - start);
        p.extend_from_slice(b"xfr ");
        p.extend_from_slice(&id.to_be_bytes());
        p.extend_from_slice(&i.to_be_bytes());
        p.extend_from_slice(&total.to_be_bytes());
        p.extend_from_slice(&((end - start) as u32).to_be_bytes());
        p.extend_from_slice(&payload[start..end]);
        send_legacy_frame(stream, cipher, &p, sid.clone())?;
    }
    Ok(())
}

fn do_init() {
    INIT_GLOBALS_ONCE.call_once(|| {
        P2PCONS.initialize(HashMap::new());
        STREAMWRITERS.initialize(HashMap::new());
        STREAMREADERS.initialize(HashMap::new());
        STREAMCONTROL.initialize(HashMap::new());
    });
}

#[derive(Debug, Clone)]
pub struct RelayStream {
    pub from: String,
    pub to: String,
    pub buf: Arc<(Mutex<VecDeque<Vec<u8>>>, Condvar)>,
    pub last_contact: Arc<AtomicI64>,
}

impl RelayStream {
    pub fn new(from: String, to: String) -> RelayStream {
        RelayStream {
            from,
            to,
            buf: Arc::new((Mutex::new(VecDeque::new()), Condvar::new())),
            last_contact: Arc::new(AtomicI64::new(time())),
        }
    }

    pub fn last_contact(&self) -> i64 {
        self.last_contact.load(AtomicOrdering::Relaxed)
    }
}

#[derive(Debug, Clone)]
pub enum P2PStream {
    Tcp(Arc<TcpStream>, Arc<Mutex<()>>),
    Relay(RelayStream, Arc<Mutex<()>>),
    Udp(UdpStream),
}

impl P2PStream {
    pub fn is_tcp(&self) -> bool {
        matches!(self, P2PStream::Tcp(_, _))
    }

    pub fn is_udp(&self) -> bool {
        matches!(self, P2PStream::Udp(_))
    }

    pub fn is_relay(&self) -> bool {
        matches!(self, P2PStream::Relay(_, _))
    }

    pub fn mode(&self) -> String {
        match self {
            P2PStream::Tcp(_, _) => "TCP".to_string(),
            P2PStream::Relay(_, _) => "RELAY".to_string(),
            P2PStream::Udp(_) => "UDP".to_string(),
        }
    }

    pub fn try_clone(&self) -> io::Result<P2PStream> {
        Ok(self.clone()) // Completely removes OS try_clone syscall bottlenecks!
    }

    pub fn write(&mut self, buf: &[u8], _sid: String) -> io::Result<usize> {
        let final_result: io::Result<usize>;
        
        match self {
            P2PStream::Tcp(stream, lock) => {
                let _guard = lock.lock().unwrap(); // Lock acquired inside the branch!
                let mut total_written = 0;
                let mut current_result: io::Result<usize> = Ok(0);
                let mut ref_stream = &**stream; 

                while total_written < buf.len() {
                    match ref_stream.write(&buf[total_written..]) {
                        Ok(0) => {
                            current_result = Err(io::Error::new(io::ErrorKind::WriteZero, "failed to write whole buffer to TCP stream (write zero)"));
                            break;
                        }
                        Ok(n) => total_written += n,
                        Err(ref e) if e.kind() == io::ErrorKind::Interrupted => continue,
                        Err(e) => {
                            current_result = Err(e);
                            break;
                        }
                    }
                }

                if current_result.is_ok() {
                    if total_written == buf.len() {
                        final_result = Ok(total_written);
                    } else {
                        final_result = Err(io::Error::new(io::ErrorKind::WriteZero, "failed to write whole buffer to TCP stream (incomplete write)"));
                    }
                } else {
                    final_result = current_result;
                }
            }
            P2PStream::Relay(stream_relay, lock) => {
                let _guard = lock.lock().unwrap(); // Lock acquired inside the branch!
                let from = &stream_relay.from.clone();
                let to = &stream_relay.to;
                if buf.len() < 2 || buf.len() - 2 > MAX_RELAY_FRAME {
                    return Err(io::Error::new(io::ErrorKind::InvalidData, "P2P frame exceeds the relay frame limit"));
                }

                let user_opt = get_user(&from);
                if user_opt.is_none() {
                    return Err(io::Error::new(io::ErrorKind::NotFound, format!("No such relay user {}", from)));
                }
                let user = user_opt.unwrap();

                let con_opt = get_tcp(user);
                if con_opt.is_none() {
                     return Err(io::Error::new(io::ErrorKind::NotConnected, format!("No TCP route to relay {}", from)));
                }

                let con = con_opt.unwrap();

                let mut bytes_to_send = ("fwd ".to_string() + &to).as_bytes().to_vec();
                let buf_len = buf.len() as i16;
                bytes_to_send.extend_from_slice(&buf_len.to_be_bytes());
                bytes_to_send.extend_from_slice(buf);

                // The fwd envelope is one ordinary frame on the TCP link to the
                // relaying peer, sealed by that link's own send_frame (which may
                // itself have upgraded). Report the caller's frame as written.
                final_result = con.send_frame(&bytes_to_send).map(|_| buf.len());
            }
            P2PStream::Udp(stream_udp) => {
                final_result = stream_udp.write(buf);
            }
        }
        final_result
    }

    pub fn read_exact(&mut self, buf: &mut [u8]) -> io::Result<()> {
        match self {
            P2PStream::Tcp(stream, _) => {
                let mut ref_stream = &**stream;
                let mut offset = 0;
                while offset < buf.len() {
                    match ref_stream.read(&mut buf[offset..]) {
                        Ok(0) => return Err(io::Error::new(io::ErrorKind::UnexpectedEof, "P2P TCP closed")),
                        Ok(n) => { offset += n; },
                        Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
                        Err(e) if e.kind() == io::ErrorKind::WouldBlock || e.kind() == io::ErrorKind::TimedOut => {
                            if offset > 0 { continue; }
                            return Err(e);
                        },
                        Err(e) => return Err(e),
                    }
                }
                Ok(())
            }
            P2PStream::Relay(stream, _) => {
                let len_to_read = buf.len();
                let mut total_bytes_read = 0;
                let (lock, cvar) = &*stream.buf;
                let mut queue = lock.lock().unwrap();

                while total_bytes_read < len_to_read {
                    while queue.is_empty() {
                        let result = cvar.wait_timeout(queue, Duration::from_millis(450)).unwrap();
                        queue = result.0;
                        if result.1.timed_out() && queue.is_empty() {
                            return Err(io::Error::new(io::ErrorKind::TimedOut, "Timeout waiting for relay data"));
                        }
                    }

                    if let Some(packet) = queue.front_mut() {
                        let bytes_to_copy = std::cmp::min(packet.len(), len_to_read - total_bytes_read);
                        buf[total_bytes_read .. total_bytes_read + bytes_to_copy].copy_from_slice(&packet[0..bytes_to_copy]);
                        total_bytes_read += bytes_to_copy;

                        if bytes_to_copy == packet.len() {
                            queue.pop_front();
                        } else {
                            packet.drain(0..bytes_to_copy);
                        }
                    }
                }
                Ok(())
            }
            P2PStream::Udp(stream) => {
                stream.read_exact(buf)
            }
        }
    }

    pub fn read_some(&self, buf: &mut [u8]) -> io::Result<usize> {
        match self {
            P2PStream::Tcp(stream, _) => {
                let mut stream = &**stream;
                stream.read(buf)
            },
            _ => Err(io::Error::new(io::ErrorKind::Unsupported, "read_some is TCP-only")),
        }
    }

    pub fn peer_addr(&self) -> io::Result<SocketAddr> {
        match self {
            P2PStream::Tcp(stream, _) => stream.peer_addr(),
            P2PStream::Relay(_, _) => Err(io::Error::new(io::ErrorKind::Unsupported, "peer_addr not supported for RelayStream")),
            P2PStream::Udp(stream) => Ok(stream.src),
        }
    }

    pub fn describe(&self) -> String {
        match self {
            P2PStream::Tcp(stream, _) => {
                match stream.peer_addr() {
                    Ok(addr) => addr.to_string(),
                    Err(_) => "TCP (disconnected)".to_string(),
                }
            }
            P2PStream::Relay(stream, _) => format!("via {} to {}", stream.from, stream.to),
            P2PStream::Udp(stream) => stream.src.to_string(),
        }
    }

    pub fn shutdown(&self) -> io::Result<()> {
        match self {
            P2PStream::Tcp(stream, _) => stream.shutdown(Shutdown::Both),
            P2PStream::Relay(_, _) => Ok(()),
            P2PStream::Udp(stream) => {
                stream.shutdown();
                Ok(())
            }
        }
    }

    pub fn peek(&self, buf: &mut [u8]) -> io::Result<usize> {
        match self {
            P2PStream::Tcp(stream, _) => stream.peek(buf),
            P2PStream::Relay(_, _) => Err(io::Error::new(io::ErrorKind::Unsupported, "peek not supported for RelayStream")),
            P2PStream::Udp(_) => Err(io::Error::new(io::ErrorKind::Unsupported, "peek not supported for UdpStream")),
        }
    }

    pub fn last_contact(&self) -> i64 {
        match self {
            P2PStream::Tcp(_, _) => time(),
            P2PStream::Relay(stream, _) => stream.last_contact(),
            P2PStream::Udp(stream) => stream.last_contact(),
        }
    }
}

/// Per-connection state of the AEAD upgrade (ChaCha20-Poly1305 under keys
/// from a fresh ephemeral exchange). Each direction switches independently:
/// tx at our "ky2 " marker, rx at the peer's. None = legacy static-key AES.
#[derive(Debug, Default)]
pub struct AeadState {
    /// This end's round id (random, nonzero; new on every reset). Every
    /// exchange message names both ends' epochs, so a message from an
    /// earlier round can never be paired with a later one.
    pub my_epoch: u64,
    /// The far end's round id, learned from its "cap"; 0 = unknown.
    pub peer_epoch: u64,
    /// Relay only: we sent a capability request ("ask") and await its answer.
    pub asked: bool,
    /// Our ephemeral X25519 keypair (private, public) while the exchange runs.
    pub my_eph: Option<([u8; 32], [u8; 32])>,
    /// Receive key derived, waiting for the peer's switch marker.
    pub rx_key_pending: Option<[u8; 32]>,
    /// Send key and the next frame counter.
    pub tx: Option<([u8; 32], u64)>,
    /// Receive key and the lowest acceptable frame counter.
    pub rx: Option<([u8; 32], u64)>,
    /// Last relay resync (rate limit).
    pub last_resync: i64,
    /// aead3 only: our ML-KEM key pair (decapsulation key, encapsulation key)
    /// while the exchange runs.
    pub my_kem: Option<(Vec<u8>, Vec<u8>)>,
    /// aead3 only: the far end's "ky3 " and our answer to it: (its X25519
    /// ephemeral, its ML-KEM key, our ciphertext to that key, that secret).
    pub peer_kem: Option<([u8; 32], Vec<u8>, Vec<u8>, [u8; 32])>,
    /// The current keys came from the hybrid (aead3) exchange.
    pub pq: bool,
    /// When the first application frame of this round asked to be sent
    /// (0 = none yet): the start of the hold and floor timeouts.
    pub hold_from: i64,
}

/// aead3 = the aead2 exchange plus ML-KEM in both directions (hybrid: the
/// keys are at least as strong as aead2's even if the ML-KEM part fails).
const KEM: flowlang::mlkem::Params = flowlang::mlkem::MLKEM1024;
/// "ky3 " = [sender epoch:8][receiver epoch:8][X25519 ephemeral:32][ML-KEM key].
const KY3_LEN: usize = 52 + KEM.ek_len();
/// "kc3 " = [sender epoch:8][receiver epoch:8][ML-KEM ciphertext].
const KC3_LEN: usize = 20 + KEM.ct_len();

/// The aead3 directional keys (tx, rx) for the end `me`: the aead2 pair
/// (which binds the X25519 ephemeral and static secrets, both ids, both
/// ephemerals and both epochs) mixed with both ML-KEM secrets and the ML-KEM
/// keys and ciphertexts they came from. "in" = addressed to this end (our key,
/// the ciphertext we received), "out" = addressed to the far end. Everything
/// is ordered by peer id, so both ends hash the same bytes.
fn aead3_mix(me: &str, peer: &str, v2: &([u8; 32], [u8; 32]), ek_in: &[u8], ek_out: &[u8], ct_in: &[u8], ct_out: &[u8], ss_in: &[u8; 32], ss_out: &[u8; 32]) -> ([u8; 32], [u8; 32]) {
    let low = me < peer;
    let (k_lo, k_hi) = if low { (&v2.0, &v2.1) } else { (&v2.1, &v2.0) };
    let (ss_lo, ss_hi) = if low { (ss_in, ss_out) } else { (ss_out, ss_in) };
    let (ek_lo, ek_hi) = if low { (ek_in, ek_out) } else { (ek_out, ek_in) };
    let (ct_lo, ct_hi) = if low { (ct_in, ct_out) } else { (ct_out, ct_in) };
    let base = aead_kdf(&[b"newbound-p2p-aead-v3", k_lo, k_hi, ss_lo, ss_hi, ek_lo, ek_hi, ct_lo, ct_hi]);
    (aead_kdf(&[&base, b"dir", me.as_bytes()]), aead_kdf(&[&base, b"dir", peer.as_bytes()]))
}

impl P2PConnection {
    /// The cipher level of each direction (send, receive): 0 legacy,
    /// 1 aead2, 2 aead3.
    pub fn cipher_levels(&self) -> (u8, u8) {
        let st = self.aead.lock().unwrap();
        let l = if st.pq { 2 } else { 1 };
        (if st.tx.is_some() { l } else { 0 }, if st.rx.is_some() { l } else { 0 })
    }

    /// Gate for application frames (see await_cipher_at), at this peer's floor.
    fn await_cipher(&self) -> io::Result<()> {
        self.await_cipher_at(cipher_floor(&self.uuid))
    }

    /// Holds an application frame until this connection's send side has
    /// upgraded, so nothing but the upgrade itself travels under the legacy
    /// cipher to a far end that can do better. With the floor met the hold
    /// ends when frames are sealed, when the far end announced that it cannot
    /// upgrade, or after HOLD_GRACE_MS (a far end that never announces).
    /// Below the floor the send fails - at once when the far end cannot reach
    /// it, else after CIPHER_WAIT_MS - and the connection is closed (a relay
    /// re-keys). A send from the reader thread never waits.
    fn await_cipher_at(&self, floor: u8) -> io::Result<()> {
        let reader = IN_READER.with(|r| r.get());
        loop {
            let (level, started) = {
                let mut st = self.aead.lock().unwrap();
                if st.hold_from == 0 { st.hold_from = time(); }
                (if st.tx.is_none() { 0u8 } else if st.pq { 2 } else { 1 }, st.hold_from)
            };
            // What the far end offered: None = no announcement yet.
            let offered: Option<u8> = {
                let caps = self.capabilities.lock().unwrap();
                if caps.clone().keys().len() == 0 { None }
                else {
                    let has = |k: &str| caps.has(k) && Data::as_string(caps.get_property(k)) == "true";
                    Some(if has("aead3") { 2 } else if has("aead2") { 1 } else { 0 })
                }
            };
            let waited = time() - started;
            if level >= floor {
                if level > 0 || offered == Some(0) || reader || waited >= HOLD_GRACE_MS { return Ok(()); }
            }
            else {
                let hopeless = level > 0 || match offered { Some(o) => o < floor, None => false };
                if reader || hopeless || waited >= CIPHER_WAIT_MS {
                    let msg = format!("P2P peer {} is at cipher {} but min_cipher requires {}", &self.uuid, cipher_name(level), cipher_name(floor));
                    if !reader {
                        println!("{}; closing the connection", &msg);
                        if self.stream.is_relay() { self.aead_resync(); }
                        else { self.alive.store(false, AtomicOrdering::SeqCst); let _ = self.stream.shutdown(); }
                    }
                    return Err(io::Error::new(io::ErrorKind::PermissionDenied, msg));
                }
            }
            thread::sleep(Duration::from_millis(10));
        }
    }

    /// aead3, step 1 (both ends offered aead3 and know each other's epoch):
    /// make our X25519 ephemeral and ML-KEM key pair and send the public
    /// halves, once per round.
    fn aead3_start(&self) {
        let (mine, peer, public, ek) = {
            let mut st = self.aead.lock().unwrap();
            if st.my_epoch == 0 || st.peer_epoch == 0 || st.my_eph.is_some() || st.tx.is_some() { return; }
            let (private, public) = generate_x25519_keypair();
            let (ek, dk) = flowlang::mlkem::keygen(&KEM);
            st.my_eph = Some((private, public));
            st.my_kem = Some((dk, ek.clone()));
            (st.my_epoch, st.peer_epoch, public, ek)
        };
        let mut m = b"ky3 ".to_vec();
        m.extend_from_slice(&mine.to_be_bytes());
        m.extend_from_slice(&peer.to_be_bytes());
        m.extend_from_slice(&public);
        m.extend_from_slice(&ek);
        let _ = self.send_frame(&m);
    }

    /// aead3, step 2: the far end's public halves for round (sender, receiver)
    /// arrived. Encapsulate to its ML-KEM key and send the ciphertext.
    /// Stale rounds are ignored. false = this round cannot complete.
    fn aead3_offer(&self, sender: u64, receiver: u64, peer_eph: &[u8; 32], peer_ek: &[u8]) -> bool {
        {
            let st = self.aead.lock().unwrap();
            if receiver != st.my_epoch || sender != st.peer_epoch { return true; } // stale round
            if st.tx.is_some() || st.peer_kem.is_some() { return true; } // duplicate
        }
        self.aead3_start();
        let (ct, ss) = match flowlang::mlkem::encaps(&KEM, peer_ek) { Ok(x) => x, Err(_) => return false };
        let (mine, peer) = {
            let mut st = self.aead.lock().unwrap();
            if receiver != st.my_epoch || sender != st.peer_epoch || st.tx.is_some() || st.peer_kem.is_some() { return true; }
            st.peer_kem = Some((*peer_eph, peer_ek.to_vec(), ct.clone(), ss));
            (st.my_epoch, st.peer_epoch)
        };
        let mut m = b"kc3 ".to_vec();
        m.extend_from_slice(&mine.to_be_bytes());
        m.extend_from_slice(&peer.to_be_bytes());
        m.extend_from_slice(&ct);
        self.send_frame(&m).is_ok()
    }

    /// aead3, step 3: the far end's ciphertext for our ML-KEM key arrived
    /// (always after its "ky3 "). Derive both keys, send the switch marker
    /// ("ky2 ", as in aead2) under the old cipher and seal every later frame
    /// with the new key - all under the send lock. A tampered ciphertext
    /// gives keys the far end does not share, so its first sealed frame fails.
    /// false = this round cannot complete.
    fn aead3_accept(&self, sender: u64, receiver: u64, ct_in: &[u8]) -> bool {
        let _tx = self.tx_lock.lock().unwrap();
        let (eph, kem, far, mine, peer) = {
            let st = self.aead.lock().unwrap();
            if receiver != st.my_epoch || sender != st.peer_epoch || st.tx.is_some() { return true; }
            match (&st.my_eph, &st.my_kem, &st.peer_kem) {
                (Some(e), Some(k), Some(p)) => (*e, k.clone(), p.clone(), st.my_epoch, st.peer_epoch),
                _ => return false,
            }
        };
        let ss_in = match flowlang::mlkem::decaps(&KEM, &kem.0, ct_in) { Ok(s) => s, Err(_) => return false };
        let v2 = match derive_aead_keys(&self.uuid, &eph.0, &eph.1, &far.0, mine, peer) { Some(k) => k, None => return false };
        let me = DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime").get_string("uuid");
        let (tx_key, rx_key) = aead3_mix(&me, &self.uuid, &v2, &kem.1, &far.1, ct_in, &far.2, &ss_in, &far.3);
        self.aead.lock().unwrap().rx_key_pending = Some(rx_key);
        let mut m = b"ky2 ".to_vec();
        m.extend_from_slice(&mine.to_be_bytes());
        m.extend_from_slice(&peer.to_be_bytes());
        if self.write_frame_locked(&m).is_err() { return false; }
        let mut st = self.aead.lock().unwrap();
        st.tx = Some((tx_key, 0));
        st.pq = true;
        st.my_eph = None; // the private halves are no longer needed
        st.my_kem = None;
        st.peer_kem = None;
        true
    }
}

/// Cipher levels for the floor: 0 = legacy static-key AES, 1 = aead2,
/// 2 = aead3. An unrecognized name fails closed (aead3): a typo must not
/// silently mean legacy.
pub fn cipher_level(name: &str) -> u8 {
    match name.trim().to_ascii_lowercase().as_str() {
        "" | "legacy" => 0,
        "aead2" => 1,
        _ => 2,
    }
}

pub fn cipher_name(level: u8) -> &'static str {
    match level { 0 => "legacy", 1 => "aead2", _ => "aead3" }
}

static FLOOR_CACHE: Mutex<(i64, u8)> = Mutex::new((0, 0));

/// The instance floor: min_cipher in runtime/peer/botd.properties (absent =
/// legacy). The file is re-read at most every 5 seconds, so a change takes
/// effect without a restart.
fn instance_floor() -> u8 {
    let now = time();
    let mut c = match FLOOR_CACHE.lock() { Ok(c) => c, Err(p) => p.into_inner() };
    if c.0 != 0 && now - c.0 < 5000 { return c.1; }
    let mut level = 0;
    if let Ok(text) = fs::read_to_string(Path::new("runtime").join("peer").join("botd.properties")) {
        for line in text.lines() {
            let line = line.trim();
            if line.starts_with('#') { continue; }
            if let Some((k, v)) = line.split_once('=') {
                if k.trim() == "min_cipher" { level = cipher_level(v); }
            }
        }
    }
    *c = (now, level);
    level
}

/// The lowest cipher accepted on connections to this peer: the stricter of
/// the instance floor and a min_cipher field on the peer's user record.
pub fn cipher_floor(uuid: &str) -> u8 {
    let mut level = instance_floor();
    if cfg!(test) { return level; }
    if let Some(u) = get_user(uuid) {
        if u.has("min_cipher") { level = level.max(cipher_level(&Data::as_string(u.get_property("min_cipher")))); }
    }
    level
}

/// Frames of the upgrade itself; the only ones that may travel below the floor.
fn is_kex_frame(p: &[u8]) -> bool {
    p.len() >= 4 && matches!(&p[..4], b"cap " | b"ky1 " | b"ky2 " | b"ky3 " | b"kc3 ")
}

/// How long an application frame waits for the upgrade on a connection whose
/// far end has not said (yet) whether it can upgrade.
const HOLD_GRACE_MS: i64 = if cfg!(test) { 0 } else { 2000 };
/// How long a far end may take to reach the floor before the send fails.
const CIPHER_WAIT_MS: i64 = 10000;

thread_local! { static IN_READER: std::cell::Cell<bool> = std::cell::Cell::new(false); }

/// Marks the current thread as a connection's reader while it handles a
/// frame: the reader is the thread that completes the upgrade, so a send made
/// from it must never wait for the upgrade.
struct ReaderMark(bool);
impl ReaderMark {
    fn enter() -> ReaderMark { ReaderMark(IN_READER.with(|r| r.replace(true))) }
}
impl Drop for ReaderMark {
    fn drop(&mut self) { let was = self.0; IN_READER.with(|r| r.set(was)); }
}

fn new_epoch() -> u64 {
    loop { let e = secure_u64(); if e != 0 { return e; } }
}

fn epoch_hex(e: u64) -> String { format!("{:016x}", e) }

fn parse_epoch(caps: &DataObject, key: &str) -> u64 {
    if !caps.has(key) { return 0; }
    u64::from_str_radix(&Data::as_string(caps.get_property(key)), 16).unwrap_or(0)
}

/// Sealed frame body = [counter:8 BE][ciphertext || tag:16].
const AEAD_HDR: usize = 8;

fn aead_nonce(ctr: u64) -> [u8; 12] {
    let mut n = [0u8; 12];
    n[4..].copy_from_slice(&ctr.to_be_bytes());
    n
}

fn aead_kdf(parts: &[&[u8]]) -> [u8; 32] {
    let mut h = Blake2b::new(32);
    for p in parts { h.update(p); }
    let r = h.finalize();
    let mut k = [0u8; 32];
    k.copy_from_slice(&r[..32]);
    k
}

/// Both directional keys for a connection to `peer_uuid`: (tx, rx). The base
/// key binds the ephemeral secret, the static-key secret (so a party that
/// swaps ephemerals in transit still cannot compute it), both ids and both
/// ephemeral publics. Each side's tx equals the other side's rx.
fn derive_aead_keys(peer_uuid: &str, my_priv: &[u8; 32], my_pub: &[u8; 32], peer_pub: &[u8; 32], my_epoch: u64, peer_epoch: u64) -> Option<([u8; 32], [u8; 32])> {
    let runtime = DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime");
    let my_uuid = runtime.get_string("uuid");
    let my_static: [u8; 32] = decode_hex(&runtime.get_string("privatekey")).ok()?.try_into().ok()?;
    let user = get_user(peer_uuid)?;
    if !user.has("publickey") { return None; }
    let peer_static: [u8; 32] = decode_hex(&Data::as_string(user.get_property("publickey"))).ok()?.try_into().ok()?;
    let eph = x25519(*my_priv, *peer_pub);
    if eph.iter().all(|b| *b == 0) { return None; } // low-order point
    let stat = x25519(my_static, peer_static);
    let mine_low = my_uuid.as_str() < peer_uuid;
    let (lo_u, hi_u) = if mine_low { (my_uuid.as_str(), peer_uuid) } else { (peer_uuid, my_uuid.as_str()) };
    let (lo_e, hi_e) = if mine_low { (my_pub, peer_pub) } else { (peer_pub, my_pub) };
    let (lo_x, hi_x) = if mine_low { (my_epoch, peer_epoch) } else { (peer_epoch, my_epoch) };
    let (lo_x, hi_x) = (lo_x.to_be_bytes(), hi_x.to_be_bytes());
    let parts: [&[u8]; 9] = [b"newbound-p2p-aead-v2", &eph, &stat, lo_u.as_bytes(), hi_u.as_bytes(), lo_e, hi_e, &lo_x, &hi_x];
    let base = aead_kdf(&parts);
    let tx = aead_kdf(&[&base, b"dir", my_uuid.as_bytes()]);
    let rx = aead_kdf(&[&base, b"dir", peer_uuid.as_bytes()]);
    Some((tx, rx))
}

#[derive(Clone, Debug)]
pub struct P2PConnection {
    pub stream: P2PStream,
    pub sessionid: String,
    pub cipher: Aes256,
    pub uuid: String,
    pub res: DataObject,
    pub pending: DataArray,
    pub last_read: Arc<AtomicI64>,
    pub alive: Arc<AtomicBool>,
    pub chunks: Arc<Mutex<HashMap<i64, (i64, i64, HashMap<i64, Vec<u8>>)>>>,
    pub capabilities: Arc<Mutex<DataObject>>,
    // Partial TCP reads survive an idle timeout; a new frame header is never
    // parsed from the middle of the previous frame.
    pub inbox: Arc<Mutex<VecDeque<u8>>>,
    // Serializes encrypt+write for every message frame on this connection
    // (send_frame). Shared by all duplicates of the connection.
    pub tx_lock: Arc<Mutex<()>>,
    // The AEAD upgrade's keys and counters (see AeadState).
    pub aead: Arc<Mutex<AeadState>>,
}

impl P2PConnection {

    pub fn get(conid: i64) -> P2PConnection {
        do_init();
        let p2pcons_guard = P2PCONS.get().read();
        p2pcons_guard.get(&conid).expect("P2PConnection not found for conid").duplicate()
    }

    pub fn try_get(conid: i64) -> Option<P2PConnection> {
        do_init();
        let p2pcons_guard = P2PCONS.get().read();
        p2pcons_guard.get(&conid).map(|conn| conn.duplicate())
    }

    pub fn list() -> Vec<i64> {
        do_init();
        let p2pcons_guard = P2PCONS.get().read();
        p2pcons_guard.keys().cloned().collect()
    }

    pub fn duplicate(&self) -> P2PConnection {
        P2PConnection {
            stream: self.stream.clone(),
            sessionid: self.sessionid.clone(),
            cipher: self.cipher.clone(),
            uuid: self.uuid.clone(),
            res: self.res.clone(),
            pending: self.pending.clone(),
            last_read: self.last_read.clone(),
            alive: self.alive.clone(),
            chunks: self.chunks.clone(),
            capabilities: self.capabilities.clone(),
            inbox: self.inbox.clone(),
            tx_lock: self.tx_lock.clone(),
            aead: self.aead.clone(),
        }
    }

    pub fn begin(uuid: String, stream: P2PStream) -> (i64, P2PConnection) {
        do_init();
        let user = get_user(&uuid).expect("[P2P_CONN_BEGIN] User not found");
        let mut cons = user.get_array("connections");

        let system = DataStore::globals().get_object("system");
        let runtime = system.get_object("apps").get_object("app").get_object("runtime");

        let my_private_hex = runtime.get_string("privatekey");
        let my_private_bytes = decode_hex(&my_private_hex).unwrap();
        let my_private_arr: [u8; 32] = my_private_bytes.try_into().unwrap();

        let peer_public_hex = user.get_string("publickey");
        let peer_public_bytes = decode_hex(&peer_public_hex).unwrap();
        let peer_public_arr: [u8; 32] = peer_public_bytes.try_into().unwrap();

        let shared_secret = x25519(my_private_arr, peer_public_arr);
        let cipher = Aes256::new(&shared_secret);

        let sessionid = crate::security::security::init::secure_id(); // audit C3
        let new_p2p_connection = P2PConnection {
            stream,
            sessionid: sessionid.to_owned(),
            cipher,
            uuid: uuid.to_string(),
            res: DataObject::new(),
            pending: DataArray::new(),
            last_read: Arc::new(AtomicI64::new(time())),
            alive: Arc::new(AtomicBool::new(true)),
            chunks: Arc::new(Mutex::new(HashMap::new())),
            capabilities: Arc::new(Mutex::new(DataObject::new())),
            inbox: Arc::new(Mutex::new(VecDeque::new())),
            tx_lock: Arc::new(Mutex::new(())),
            aead: Arc::new(Mutex::new(AeadState::default())),
        };

        let sessiontimeoutmillis = system.get_object("config").get_int("sessiontimeoutmillis");
        let mut session_obj = DataObject::new();
        session_obj.put_int("count", 0);
        session_obj.put_string("id", &sessionid);
        session_obj.put_string("username", &uuid);
        session_obj.put_object("user", user.clone());
        session_obj.put_int("expire", time() + sessiontimeoutmillis);

        let mut sessions_map = system.get_object("sessions");
        sessions_map.put_object(&sessionid, session_obj.clone());

        let conid;
        {
            let mut p2pcons_map_guard = P2PCONS.get().lock();
            loop {
                let random_id = rand_i64();
                if !p2pcons_map_guard.contains_key(&random_id) {
                    conid = random_id;
                    let duplicated_conn_for_map = new_p2p_connection.duplicate();
                    p2pcons_map_guard.insert(conid, duplicated_conn_for_map);
                    cons.push_int(conid);
                    break;
                }
            }
        }

        fire_event("peer", "UPDATE", user_to_peer(user.clone(), uuid.to_string()));
        fire_event("peer", "CONNECT", user_to_peer(user.clone(), uuid.to_string()));

        (conid, new_p2p_connection)
    }

    pub fn shutdown(&self, uuid_str: &str, conid: i64) -> io::Result<()> {
        do_init();
        self.alive.store(false, AtomicOrdering::SeqCst);
        let _ = self.stream.shutdown();
        let controls: Vec<Arc<(Mutex<bool>, Condvar)>> = STREAMCONTROL.get().read().values().cloned().collect();
        for control in controls { control.1.notify_all(); }
        // Wake every request waiting on this connection with a real error;
        // callers remove their own pending id after observing the response.
        let mut responses = self.res.clone();
        for pid in self.pending.objects() {
            if let Data::DInt(pid) = pid {
                if !self.res.has(&pid.to_string()) {
                    let mut error = DataObject::new();
                    error.put_string("status", "err");
                    error.put_string("msg", "P2P connection closed before a response arrived");
                    error.put_int("pid", pid);
                    responses.put_object(&pid.to_string(), error);
                }
            }
        }
        let user_opt = get_user(uuid_str);

        if let Some(user) = user_opt {
            user.get_array("connections").remove_data(Data::DInt(conid));
            fire_event("peer", "UPDATE", user_to_peer(user.clone(), uuid_str.to_string()));
            fire_event("peer", "DISCONNECT", user_to_peer(user.clone(), uuid_str.to_string()));
        }

        let removed_con_opt: Option<P2PConnection>;
        {
            let mut p2pcons_map_guard = P2PCONS.get().lock();
            removed_con_opt = p2pcons_map_guard.remove(&conid);
        }

        if let Some(removed_con) = removed_con_opt {
            let shutdown_result = removed_con.stream.shutdown(); 

            // Relays through this peer ride whichever TCP link to it is live;
            // only tear them down when none is left.
            let still_tcp = get_user(uuid_str).and_then(|u| get_tcp(u)).is_some();
            if removed_con.stream.is_tcp() && !still_tcp {
                let users_map = DataStore::globals().get_object("system").get_object("users");
                for (uuid2, _u_val) in users_map.objects() {
                    if uuid2.len() == 36 && uuid_str != uuid2 {
                        relay(uuid_str, &uuid2, false);
                    }
                }
            }

            let mut sessions_map = DataStore::globals().get_object("system").get_object("sessions");
            sessions_map.remove_property(&removed_con.sessionid);

            return shutdown_result;
        }

        Ok(())
    }

    pub fn is_alive(&self) -> bool {
        self.alive.load(AtomicOrdering::SeqCst)
    }

    pub fn last_contact(&self) -> i64 {
        if self.stream.is_tcp() { self.last_read.load(AtomicOrdering::SeqCst) } else { self.stream.last_contact() }
    }

    pub fn supports(&self, feature: &str) -> bool {
        let caps = self.capabilities.lock().unwrap();
        caps.has(feature) && caps.get_boolean(feature)
    }

    /// Encrypts one plaintext message and writes it as a single frame, under
    /// the connection's send lock. EVERY message frame on a connection must go
    /// through here (handshake bytes excepted), so the cipher in use can change
    /// between frames but never in the middle of one.
    pub fn send_frame(&self, plaintext: &[u8]) -> io::Result<usize> {
        // Only the upgrade's own frames may precede the upgrade (cipher floor).
        if !is_kex_frame(plaintext) { self.await_cipher()?; }
        let _tx = self.tx_lock.lock().unwrap();
        self.write_frame_locked(plaintext)
    }

    /// send_frame's body; the caller holds tx_lock.
    fn write_frame_locked(&self, plaintext: &[u8]) -> io::Result<usize> {
        let body = self.seal_body(plaintext);
        if body.is_empty() || body.len() > MAX_LEGACY_FRAME {
            return Err(io::Error::new(io::ErrorKind::InvalidData, "P2P frame exceeds the legacy 16400-byte limit"));
        }
        let mut frame = (body.len() as u16).to_be_bytes().to_vec();
        frame.extend_from_slice(&body);
        let mut stream = self.stream.clone();
        match stream.write(&frame, self.sessionid.clone()) {
            Ok(n) if n == frame.len() => Ok(n),
            Ok(_) => Err(io::Error::new(io::ErrorKind::WriteZero, "Incomplete P2P frame write")),
            Err(e) => Err(e),
        }
    }

    /// One frame body under the current send state: sealed after our switch
    /// marker, legacy AES before it.
    fn seal_body(&self, plaintext: &[u8]) -> Vec<u8> {
        let mut st = self.aead.lock().unwrap();
        if let Some((key, ctr)) = st.tx.as_mut() {
            let n = *ctr;
            *ctr += 1;
            let mut body = n.to_be_bytes().to_vec();
            body.extend_from_slice(&chacha20poly1305::seal(&*key, &aead_nonce(n), b"", plaintext));
            return body;
        }
        drop(st);
        encrypt(&self.cipher, plaintext)
    }

    /// One received frame body under the current receive state. None rejects
    /// it: a failed tag, a replayed or out-of-order counter, or bad legacy
    /// ciphertext.
    pub fn open_body(&self, body: &[u8]) -> Option<Vec<u8>> {
        let mut st = self.aead.lock().unwrap();
        if let Some((key, next)) = st.rx.as_mut() {
            if body.len() < AEAD_HDR + chacha20poly1305::TAG_LEN { return None; }
            let ctr = u64::from_be_bytes(body[..AEAD_HDR].try_into().unwrap());
            if ctr < *next { return None; }
            let pt = chacha20poly1305::open(&*key, &aead_nonce(ctr), b"", &body[AEAD_HDR..])?;
            *next = ctr + 1;
            return Some(pt);
        }
        drop(st);
        let pt = decrypt(&self.cipher, body);
        if pt.is_empty() && !body.is_empty() { return None; }
        Some(pt)
    }

    /// Opens a frame body this side sealed itself (a relay frame returned
    /// undeliverable in 'err fwd'), using our send key and the frame's counter.
    fn open_own(&self, body: &[u8]) -> Option<Vec<u8>> {
        let st = self.aead.lock().unwrap();
        let (key, _) = st.tx.as_ref()?;
        if body.len() < AEAD_HDR + chacha20poly1305::TAG_LEN { return None; }
        let ctr = u64::from_be_bytes(body[..AEAD_HDR].try_into().unwrap());
        chacha20poly1305::open(key, &aead_nonce(ctr), b"", &body[AEAD_HDR..])
    }

    /// This end's epoch, created on first use, and the far end's (0 = unknown).
    fn epochs(&self) -> (u64, u64) {
        let mut st = self.aead.lock().unwrap();
        if st.my_epoch == 0 { st.my_epoch = new_epoch(); }
        (st.my_epoch, st.peer_epoch)
    }

    /// Sends a capability announcement carrying the AEAD v2 offer ("aead2")
    /// and this end's epoch. ask = relay capability request (the far end
    /// starts a new round and answers); re = the asker's epoch this
    /// announcement answers. Older peers store the extra keys and ignore them.
    pub fn announce(&self, mut caps: DataObject, ask: bool, re: u64) {
        let (mine, _) = self.epochs();
        caps.put_boolean("aead2", true);
        caps.put_boolean("aead3", true);
        caps.put_string("epoch", &epoch_hex(mine));
        if ask { caps.put_boolean("ask", true); self.aead.lock().unwrap().asked = true; }
        if re != 0 { caps.put_string("re", &epoch_hex(re)); }
        let _ = self.send_frame(("cap ".to_string() + &caps.to_string()).as_bytes());
    }

    /// AEAD upgrade, step 1 (both ends offered aead2 and know each other's
    /// epoch): make our ephemeral key and send its public half, once per
    /// round, naming the round (our epoch, theirs).
    fn aead_start(&self) {
        // The far end offered aead3 too: run the hybrid exchange instead.
        if self.supports("aead3") { self.aead3_start(); return; }
        let (mine, peer, public) = {
            let mut st = self.aead.lock().unwrap();
            if st.my_epoch == 0 || st.peer_epoch == 0 || st.my_eph.is_some() || st.tx.is_some() { return; }
            let (private, public) = generate_x25519_keypair();
            st.my_eph = Some((private, public));
            (st.my_epoch, st.peer_epoch, public)
        };
        let mut m = b"ky1 ".to_vec();
        m.extend_from_slice(&mine.to_be_bytes());
        m.extend_from_slice(&peer.to_be_bytes());
        m.extend_from_slice(&public);
        let _ = self.send_frame(&m);
    }

    /// AEAD upgrade, step 2: the far end's ephemeral key for round
    /// (sender, receiver) arrived. A message from any other round is stale and
    /// ignored. Derive both keys, send the switch marker under the old cipher,
    /// and seal every later frame with the new key - all under the send lock,
    /// so no frame straddles the switch and no reset can interleave.
    /// false = this round cannot complete.
    fn aead_accept(&self, sender: u64, receiver: u64, peer_eph: &[u8; 32]) -> bool {
        {
            let st = self.aead.lock().unwrap();
            if receiver != st.my_epoch || sender != st.peer_epoch { return true; } // stale round
            if st.tx.is_some() { return true; } // duplicate
        }
        self.aead_start();
        let _tx = self.tx_lock.lock().unwrap();
        let (my_priv, my_pub, mine, peer) = {
            let st = self.aead.lock().unwrap();
            if receiver != st.my_epoch || sender != st.peer_epoch || st.tx.is_some() { return true; }
            match st.my_eph { Some((a, b)) => (a, b, st.my_epoch, st.peer_epoch), None => return false }
        };
        let (tx_key, rx_key) = match derive_aead_keys(&self.uuid, &my_priv, &my_pub, peer_eph, mine, peer) {
            Some(k) => k,
            None => return false,
        };
        self.aead.lock().unwrap().rx_key_pending = Some(rx_key);
        let mut m = b"ky2 ".to_vec();
        m.extend_from_slice(&mine.to_be_bytes());
        m.extend_from_slice(&peer.to_be_bytes());
        if self.write_frame_locked(&m).is_err() { return false; }
        let mut st = self.aead.lock().unwrap();
        st.tx = Some((tx_key, 0));
        st.my_eph = None; // the ephemeral private key is no longer needed
        true
    }

    /// AEAD upgrade, step 3: the far end's switch marker for round
    /// (sender, receiver) arrived; every later frame from it is sealed.
    /// Stale rounds are ignored. false = no key was waiting for this round.
    fn aead_switch_rx(&self, sender: u64, receiver: u64) -> bool {
        let mut st = self.aead.lock().unwrap();
        if receiver != st.my_epoch || sender != st.peer_epoch { return true; } // stale round
        match st.rx_key_pending.take() {
            Some(k) => { st.rx = Some((k, 0)); true }
            None => false,
        }
    }

    /// Relay: an answer to our capability request. Accepted only when it
    /// answers our current round; records the far end's epoch.
    fn aead_answered(&self, re: u64, peer: u64) -> bool {
        let mut st = self.aead.lock().unwrap();
        if !st.asked || re != st.my_epoch || peer == 0 { return false; }
        st.asked = false;
        st.peer_epoch = peer;
        true
    }

    /// Starts a new round: legacy cipher both ways, fresh epoch, far end
    /// unknown (relay only: the far end was recreated or lost sync).
    fn aead_reset(&self) {
        let _tx = self.tx_lock.lock().unwrap();
        let mut st = self.aead.lock().unwrap();
        let last = st.last_resync;
        *st = AeadState::default();
        st.last_resync = last;
        st.my_epoch = new_epoch();
    }

    /// Relay only: the far end's frames cannot be read. Start a new round and
    /// send a capability request, which makes the far end start one too.
    /// At most once every 5 seconds.
    fn aead_resync(&self) {
        {
            let mut st = self.aead.lock().unwrap();
            let now = time();
            if now - st.last_resync < 5000 { return; }
            st.last_resync = now;
        }
        self.aead_reset();
        self.announce(relay_capabilities(), true, 0);
    }

    pub fn send_command(&self, method: &str, payload: &[u8]) -> io::Result<()> {
        // Chunk whenever the far end announced xfrm on THIS connection (TCP
        // handshake, relay creation, or UDP connect); peers that never
        // announce it get one legacy frame, exactly as before.
        if self.supports("xfrm") && payload.len() + 4 > CHUNK_WIRE {
            let mut message = method.as_bytes().to_vec();
            message.extend_from_slice(payload);
            if message.len() > MAX_CHUNK_MESSAGE {
                return Err(io::Error::new(io::ErrorKind::InvalidData, "P2P message exceeds the 16 MiB safety limit"));
            }
            let id = rand_i64();
            let total = ((message.len() + CHUNK_WIRE - 1) / CHUNK_WIRE) as i64;
            for i in 0..total {
                let start = i as usize * CHUNK_WIRE;
                let end = (start + CHUNK_WIRE).min(message.len());
                let mut p = Vec::with_capacity(32 + end - start);
                p.extend_from_slice(b"xfr ");
                p.extend_from_slice(&id.to_be_bytes());
                p.extend_from_slice(&i.to_be_bytes());
                p.extend_from_slice(&total.to_be_bytes());
                p.extend_from_slice(&((end - start) as u32).to_be_bytes());
                p.extend_from_slice(&message[start..end]);
                self.send_frame(&p)?;
            }
            return Ok(());
        }
        let mut bytes = method.as_bytes().to_vec();
        bytes.extend_from_slice(payload);
        self.send_frame(&bytes).map(|_| ())
    }

    pub fn begin_stream(&mut self) -> i64 {
        do_init();
        let mut streamwriters_map_guard = STREAMWRITERS.get().lock();
        let new_stream_id: i64;
        loop {
            let random_val = rand_i64();
            if random_val != -1 && !streamwriters_map_guard.contains_key(&random_val) {
                new_stream_id = random_val;
                break;
            }
        }
        streamwriters_map_guard.insert(new_stream_id, -1);
        if self.supports("flow") { STREAMCONTROL.get().lock().insert(new_stream_id, Arc::new((Mutex::new(false), Condvar::new()))); }
        new_stream_id
    }

    pub fn join_stream(&mut self, stream_to_join_id: i64) -> DataBytes {
        do_init();
        let new_downstream_id: i64;
        let new_databytes_for_reader = DataBytes::new();
        {
            let mut streamreaders_map_guard = STREAMREADERS.get().lock();
            loop {
                let random_val = rand_i64();
                if random_val != -1 && !streamreaders_map_guard.contains_key(&random_val) {
                    new_downstream_id = random_val;
                    break;
                }
            }
            streamreaders_map_guard.insert(new_downstream_id, new_databytes_for_reader.clone());
        }
        if self.supports("flow") {
            let control = Arc::new((Mutex::new(false), Condvar::new()));
            STREAMCONTROL.get().lock().insert(new_downstream_id, control.clone());
            let mut monitor = self.duplicate();
            let reader = new_databytes_for_reader.clone();
            thread::spawn(move || {
                let mut was_paused = false;
                while monitor.alive.load(AtomicOrdering::SeqCst) {
                    let exists = STREAMREADERS.get().read().contains_key(&new_downstream_id);
                    if !exists || !reader.is_read_open() { break; }
                    let backlog = reader.current_len();
                    if was_paused && backlog < 1024 * 1024 {
                        let mut message = b"s_6 ".to_vec();
                        message.extend_from_slice(&new_downstream_id.to_be_bytes());
                        let _ = monitor.send_frame(&message);
                        *control.0.lock().unwrap() = false;
                        was_paused = false;
                    } else if backlog > 4 * 1024 * 1024 { was_paused = true; }
                    thread::sleep(Duration::from_millis(100));
                }
                if let Some(control) = STREAMCONTROL.get().lock().remove(&new_downstream_id) { control.1.notify_all(); }
            });
        }

        let mut message_bytes = "s_1 ".as_bytes().to_vec();
        message_bytes.extend_from_slice(&stream_to_join_id.to_be_bytes());
        message_bytes.extend_from_slice(&new_downstream_id.to_be_bytes());

        let _write_result = self.send_frame(&message_bytes);

        new_databytes_for_reader
    }

    pub fn write_stream(&mut self, upstream_id: i64, data_to_write: &Vec<u8>) -> bool {
        do_init();
        if !self.alive.load(AtomicOrdering::SeqCst) { return false; }
        if data_to_write.len() > MAX_STREAM_PAYLOAD { return false; }
        if let Some(control) = STREAMCONTROL.get().read().get(&upstream_id).cloned() {
            let (lock, cvar) = &*control;
            let mut paused = lock.lock().unwrap();
            let deadline = std::time::Instant::now() + Duration::from_secs(30);
            while *paused && self.alive.load(AtomicOrdering::SeqCst) {
                let left = deadline.saturating_duration_since(std::time::Instant::now());
                if left.is_zero() { return false; }
                let (guard, _) = cvar.wait_timeout(paused, left).unwrap();
                paused = guard;
            }
        }
        if !self.alive.load(AtomicOrdering::SeqCst) { return false; }
        let downstream_id: i64;
        let mut timeout = 0;
        loop {
            {
                let streamwriters_map_guard = STREAMWRITERS.get().read();
                if let Some(val) = streamwriters_map_guard.get(&upstream_id) {
                    if *val != -1 {
                        downstream_id = *val;
                        break;
                    }
                } else {
                    return false;
                }
            }

            timeout += 1;
            if timeout > 500 {
                return false;
            }
            let beat = Duration::from_millis(timeout.min(50));
            thread::sleep(beat);
        }

        let mut message_bytes = "s_2 ".as_bytes().to_vec();
        message_bytes.extend_from_slice(&downstream_id.to_be_bytes());
        let data_len = data_to_write.len() as u16;
        message_bytes.extend_from_slice(&data_len.to_be_bytes());
        message_bytes.extend_from_slice(data_to_write);

        let write_result = self.send_frame(&message_bytes);
        write_result.is_ok()
    }

    pub fn end_stream_write(&mut self, upstream_id: i64) {
        do_init();
        let downstream_id_opt: Option<i64>;
        {
            let mut streamwriters_map_guard = STREAMWRITERS.get().lock();
            downstream_id_opt = streamwriters_map_guard.remove(&upstream_id);
            if let Some(control) = STREAMCONTROL.get().lock().remove(&upstream_id) { control.1.notify_all(); }
        }

        if let Some(downstream_id) = downstream_id_opt {
            if downstream_id != -1 {
                let mut message_bytes = "s_3 ".as_bytes().to_vec();
                message_bytes.extend_from_slice(&downstream_id.to_be_bytes());

                let _write_result = self.send_frame(&message_bytes);
            }
        }
    }

    pub fn end_stream_read(&mut self, downstream_id: i64) {
        do_init();
        {
            let mut streamreaders_map_guard = STREAMREADERS.get().lock();
            streamreaders_map_guard.remove(&downstream_id);
        }
        if let Some(control) = STREAMCONTROL.get().lock().remove(&downstream_id) {
            control.1.notify_all();
        }
    }
}

pub fn get_best(user: DataObject) -> Option<P2PConnection> {
    do_init();
    let mut best_conn: Option<P2PConnection> = None;
    let p2pcons_guard = P2PCONS.get().read();
    let user_connections = user.get_array("connections");
    let cutoff = time() - 120000;
    for con_id_data in user_connections.objects() {
        if let Data::DInt(conid) = con_id_data {
            if let Some(current) = p2pcons_guard.get(&conid) {
                if !current.alive.load(AtomicOrdering::SeqCst) || current.last_contact() < cutoff { continue; }
                let replace = match &best_conn {
                    None => true,
                    Some(best) => {
                        let current_rank = if current.stream.is_tcp() { 3 } else if current.stream.is_udp() { 2 } else { 1 };
                        let best_rank = if best.stream.is_tcp() { 3 } else if best.stream.is_udp() { 2 } else { 1 };
                        current_rank > best_rank || (current_rank == best_rank && current.last_contact() > best.last_contact())
                    }
                };
                if replace { best_conn = Some(current.duplicate()); }
            }
        }
    }
    best_conn
}

pub fn get_tcp(user: DataObject) -> Option<P2PConnection> {
    do_init();
    let mut best_conn: Option<P2PConnection> = None;
    let p2pcons_guard = P2PCONS.get().read();
    let user_connections = user.get_array("connections");
    let cutoff = time() - 120000;
    for con_id_data in user_connections.objects() {
        if let Data::DInt(conid) = con_id_data {
            if let Some(conn) = p2pcons_guard.get(&conid) {
                if conn.stream.is_tcp() && conn.alive.load(AtomicOrdering::SeqCst) && conn.last_contact() >= cutoff {
                    if best_conn.as_ref().map(|c: &P2PConnection| c.last_contact() < conn.last_contact()).unwrap_or(true) {
                        best_conn = Some(conn.duplicate());
                    }
                }
            }
        }
    }
    best_conn
}

pub fn get_udp(user: DataObject) -> Option<P2PConnection> {
    do_init();
    let p2pcons_guard = P2PCONS.get().read();
    let user_connections = user.get_array("connections");

    for con_id_data in user_connections.objects() {
        if let Data::DInt(conid) = con_id_data {
            if let Some(conn) = p2pcons_guard.get(&conid) {
                if conn.stream.is_udp() {
                    return Some(conn.duplicate());
                }
            }
        }
    }
    None
}

pub fn get_relay(user: DataObject) -> Option<P2PConnection> {
    do_init();
    let p2pcons_guard = P2PCONS.get().read();
    let user_connections = user.get_array("connections");

    for con_id_data in user_connections.objects() {
        if let Data::DInt(conid) = con_id_data {
            if let Some(conn) = p2pcons_guard.get(&conid) {
                if conn.stream.is_relay() {
                    return Some(conn.duplicate());
                }
            }
        }
    }
    None
}


pub fn relay(from_uuid: &str, to_uuid: &str, connected: bool) -> Option<P2PConnection> {
    do_init();
    let user_to = match get_user(to_uuid) {
        Some(u) => u,
        None => return None,
    };
    let user_connections = user_to.get_array("connections");

    {
        let p2pcons_guard = P2PCONS.get().read();
        for con_id_data in user_connections.objects() {
            if let Data::DInt(conid) = con_id_data {
                if let Some(p2p_conn_ref) = p2pcons_guard.get(&conid) {
                    if let P2PStream::Relay(ref relay_stream, _) = p2p_conn_ref.stream {
                        if relay_stream.from == from_uuid && relay_stream.to == to_uuid {
                            if connected {
                                return Some(p2p_conn_ref.duplicate());
                            } else {
                                let conn_to_shutdown = p2p_conn_ref.duplicate();
                                drop(p2pcons_guard);
                                let _ = conn_to_shutdown.shutdown(to_uuid, conid);
                                return None;
                            }
                        }
                    }
                }
            }
        }
    }

    if connected {
        // begin() derives the relay cipher from the target's static key and
        // panics without one; a keyless peer simply gets no relay.
        let key_ok = user_to.has("publickey")
            && decode_hex(&Data::as_string(user_to.get_property("publickey"))).map(|k| k.len() == 32).unwrap_or(false);
        if !key_ok { return None; }
        let new_relay_stream = RelayStream::new(from_uuid.to_string(), to_uuid.to_string());
        let p2p_stream = P2PStream::Relay(new_relay_stream, Arc::new(Mutex::new(())));
        let (_conid, new_conn) = P2PConnection::begin(to_uuid.to_string(), p2p_stream);
        // Relays have no handshake, so advertise chunking support on creation.
        // Either end can be recreated alone (one side restarts), so a fresh
        // end also asks the far end to announce back ("ask"). Older peers
        // store the extra key and never answer - the same as before.
        new_conn.announce(relay_capabilities(), true, 0);
        return Some(new_conn);
    }
    None
}

/// What this side supports on a relay connection.
fn relay_capabilities() -> DataObject {
    let mut caps = DataObject::new();
    caps.put_boolean("xfrm", true);
    caps.put_int("max_message", MAX_CHUNK_MESSAGE as i64);
    caps
}

pub fn handshake(stream: &mut P2PStream, peer: Option<String>) -> Option<(i64, P2PConnection)> {
  let system = DataStore::globals().get_object("system");
  let runtime = system.get_object("apps").get_object("app").get_object("runtime");
  let my_uuid = runtime.get_string("uuid");

  let my_public = runtime.get_string("publickey");
  let my_private_hex = runtime.get_string("privatekey");
  let my_private = decode_hex(&my_private_hex).unwrap();
  let my_private: [u8; 32] = my_private.try_into().unwrap();

  let (my_session_private, my_session_public) = generate_x25519_keypair();

  let init = peer.is_some();
  // Every read/write below can fail on a live socket (30 s read / 15 s write
  // timeouts surface as WouldBlock, a peer can hang up mid-handshake) and every
  // decoded value comes from the remote end: a failure ends the handshake
  // (None), it never panics the thread.
  if init { stream.write(&my_session_public, "HANDSHAKE".to_string()).ok()?; }

  let mut bytes = vec![0u8; 32];
  if stream.read_exact(&mut bytes).is_err() { return None;}

  let remote_session_public: [u8; 32] = bytes.try_into().ok()?;

  if !init { stream.write(&my_session_public, "HANDSHAKE".to_string()).ok()?; }

  let shared_secret = x25519(my_session_private, remote_session_public);
  let cipher = Aes256::new(&shared_secret);

  let bytes = encrypt(&cipher, my_uuid.as_bytes());
  stream.write(&bytes, "HANDSHAKE".to_string()).ok()?;

  let mut bytes = vec![0u8; 48];
  stream.read_exact(&mut bytes).ok()?;
  let mut bytes = decrypt(&cipher, &bytes);
  bytes.resize(36, 0);
  let uuid = String::from_utf8(bytes).ok()?;
  if init && peer.unwrap().to_owned() != uuid { return None; }

  let user = get_user(&uuid);
  if user.is_some(){
    let mut user = user.unwrap();
    let havekey = user.has("publickey");

    let my_step;
    if havekey { my_step = 1; } else { my_step = 0; }
    stream.write(&[my_step], "HANDSHAKE".to_string()).ok()?;

    let mut bytes = vec![0u8; 1];
    if stream.read_exact(&mut bytes).is_err() { return None; }

    let remote_step = bytes[0];

    if remote_step == 0 {
      let bytes = encrypt(&cipher, &decode_hex(&my_public).ok()?);
      stream.write(&bytes, "HANDSHAKE".to_string()).ok()?;
    }
    else if remote_step != 1 {
      return None;
    }

    let peer_public_string;
    let mut saveme = false;
    if !havekey {
      let mut bytes = vec![0u8; 32];
      stream.read_exact(&mut bytes).ok()?;
      peer_public_string = to_hex(&decrypt(&cipher, &bytes));
      saveme = true;
    }
    else { peer_public_string = user.get_string("publickey"); }

    let peer_public = decode_hex(&peer_public_string).ok()?;
    let peer_public: [u8; 32] = peer_public.try_into().ok()?;

    let shared_secret = x25519(my_private, peer_public);
    let cipher = Aes256::new(&shared_secret);

    let isok;
    if init {
      let mut bytes = vec![0u8; 16];
      stream.read_exact(&mut bytes).ok()?;
      let mut bytes = decrypt(&cipher, &bytes);
      bytes.resize(16, 0);
      // A wrong key decrypts to garbage, which is rarely UTF-8: compare bytes.
      if bytes != b"What's good, yo?" { isok = false; }
      else {
        let buf = encrypt(&cipher, b"All is good now!");
        stream.write(&buf, "HANDSHAKE".to_string()).ok()?;
        isok = true;
      }
    }
    else {
      let buf = encrypt(&cipher, b"What's good, yo?");
      stream.write(&buf, "HANDSHAKE".to_string()).ok()?;

      let mut bytes = vec![0u8; 16];
      stream.read_exact(&mut bytes).ok()?;
      let mut bytes = decrypt(&cipher, &bytes);
      bytes.resize(16, 0);

      isok = bytes == b"All is good now!"
    }

    if isok {
      if saveme {
        // P-2: first-contact key, proof verified. If an offline or vouched key
        // was pinned while this handshake ran, it wins: a different key is refused.
        if user.has("publickey") {
          if !user.get_string("publickey").eq_ignore_ascii_case(&peer_public_string) { return None; }
        }
        else {
          user.put_string("publickey", &peer_public_string);
          crate::peer::peer::peer_key::stamp(&mut user, "tofu", "");
          set_user(&uuid, user.clone());
        }
      }
      let (conid, con) = P2PConnection::begin(uuid.to_owned(), stream.try_clone().unwrap());

      let mut capabilities = DataObject::new();
      capabilities.put_boolean("xfrm", true);
      capabilities.put_boolean("flow", true);
      capabilities.put_int("max_message", MAX_CHUNK_MESSAGE as i64);
      con.announce(capabilities, false, 0);
      return Some((conid, con));
    }
  }
  None
}

fn do_listen(ipaddr: String, port: i64) -> i64 {
    let system_globals = DataStore::globals().get_object("system");
    let config = system_globals.get_object("config");
    let http_port: u16 = if config.has("http_port") { Data::as_string(config.get_property("http_port")).trim().parse().unwrap_or(0) } else { 0 };

    #[allow(unused_mut)]
    let mut want: u16 = if port > 0 && port < 65536 { port as u16 } else { 0 };
    // Windows reserves ports from 49152 up in blocks at boot (Hyper-V, WSL,
    // WinNAT): an OS-assigned P2P port saved from there works until the day it
    // doesn't. Move it below while it still binds.
    #[cfg(windows)]
    if want >= 49152 {
        println!("P2P port {} is in the range Windows can reserve at boot; moving it below 49152", want);
        want = 0;
    }
    // TCP and UDP share the P2P port, so both must bind; never the HTTP port.
    let listener: TcpListener = match crate::app::service::init::bind_port(&ipaddr, want, true, &[http_port]) {
        Ok((l, note)) => { if !note.is_empty() { println!("P2P {}", note); } l }
        Err(e) => { println!("P2P could not listen: {}", e); return -1; }
    };

    let actual_port = listener.local_addr().unwrap().port();

    let mut peer_runtime_config = system_globals.get_object("apps").get_object("peer").get_object("runtime");
    peer_runtime_config.put_int("port", actual_port as i64);

    // The P2P port is the platform's own pick, not the owner's: keep the one
    // it ended up on (first start, or a fallback) for the next start.
    if actual_port as i64 != port {
        let properties_path = Path::new("runtime").join("peer").join("botd.properties");
        if let Some(parent_dir) = properties_path.parent() {
            let _ = fs::create_dir_all(parent_dir);
        }
        let _ = write_properties(properties_path.to_string_lossy().into_owned(), peer_runtime_config);
    }

    println!("P2P TCP listening on port {}", actual_port);

    thread::spawn(move || {
        for stream_result in listener.incoming() {
            if !DataStore::globals().get_object("system").get_boolean("running") { break; }
            match stream_result {
                Ok(tcp_stream) => {
                    let _ = tcp_stream.set_nodelay(true);
                    let _ = tcp_stream.set_read_timeout(Some(Duration::from_secs(30)));
                    let _ = tcp_stream.set_write_timeout(Some(Duration::from_secs(15)));
                    thread::spawn(move || {
                        let remote_addr_str = tcp_stream.peer_addr().map_or_else(|_| "unknown".to_string(), |a| a.to_string());
                        let mut event_data = DataObject::new();
                        event_data.put_string("addr", &remote_addr_str);
                        fire_event("peer", "TCP_REQUEST_RECEIVED", event_data);

                        let mut p2p_stream = P2PStream::Tcp(Arc::new(tcp_stream), Arc::new(Mutex::new(())));
                        if let Some((conid, p2p_connection)) = handshake(&mut p2p_stream, None) {
                            // Capabilities travel after the unchanged security
                            // handshake so legacy readers can safely skip them.
                            let mut caps = DataObject::new();
                            caps.put_boolean("xfrm", true);
                            caps.put_boolean("flow", true);
                            caps.put_int("max_message", MAX_CHUNK_MESSAGE as i64);
                            p2p_connection.announce(caps, false, 0);
                            handle_connection(conid, p2p_connection);
                        } else {
                            let _ = p2p_stream.shutdown();
                        }
                    });
                }
                Err(_) => {}
            }
        }
    });
    actual_port as i64
}

pub fn handle_connection(conid: i64, p2p_conn: P2PConnection) {
    let mut current_connection = p2p_conn;
    let system_globals = DataStore::globals().get_object("system");
    let result = catch_unwind(AssertUnwindSafe(|| {
        while system_globals.get_boolean("running") {
            if !current_connection.alive.load(AtomicOrdering::SeqCst) { break; }
            if !handle_next_message(&mut current_connection) { break; }
        }
    }));
    if result.is_err() { println!("P2P reader panic; closing connection {} to {}", conid, &current_connection.uuid); }
    let _ = current_connection.shutdown(&current_connection.uuid, conid);
}

pub fn handle_next_message(conn: &mut P2PConnection) -> bool {
    let encrypted_payload_bytes = match read_frame(conn) {
        Ok(Some(frame)) => frame,
        Ok(None) => return true,
        Err(_) => return false,
    };
    handle_frame(conn, encrypted_payload_bytes)
}

pub fn handle_frame(conn: &mut P2PConnection, encrypted_payload_bytes: Vec<u8>) -> bool {
    let system_globals = DataStore::globals().get_object("system");
    let sessions_map = system_globals.get_object("sessions");
    if !sessions_map.has(&conn.sessionid) { return false; }
    let mut current_session = sessions_map.get_object(&conn.sessionid);

    let decrypted_payload = match conn.open_body(&encrypted_payload_bytes) {
        Some(p) => p,
        None => {
            if !conn.stream.is_relay() { return false; }
            // A relay end can be recreated alone and then speaks the legacy
            // cipher; its capability request is the one legacy frame accepted
            // here (it resets this end). Anything else: re-key both ends.
            let p = decrypt(&conn.cipher, &encrypted_payload_bytes);
            if p.starts_with(b"cap ") { p } else { conn.aead_resync(); return true; }
        }
    };
    if decrypted_payload.len() < 4 { return false; }

    let method_str = match String::from_utf8(decrypted_payload[0..4].to_vec()) {
        Ok(s) => s,
        Err(_) => {
            // Relay: a sealed frame read by a freshly recreated end decrypts
            // to garbage under the legacy cipher. Re-key; don't close.
            if conn.stream.is_relay() { conn.aead_resync(); return true; }
            return false;
        }
    };

    // Cipher floor, receive side: below the peer's floor only the upgrade's
    // own frames are read; anything else closes the connection (a relay
    // re-keys instead).
    if !is_kex_frame(&decrypted_payload) {
        let floor = cipher_floor(&conn.uuid);
        if floor > 0 {
            let level = conn.cipher_levels().1;
            if level < floor {
                println!("P2P peer {} sent a frame at cipher {} but min_cipher requires {}", &conn.uuid, cipher_name(level), cipher_name(floor));
                if conn.stream.is_relay() { conn.aead_resync(); return true; }
                return false;
            }
        }
    }
    // Sends made while this frame is handled never wait for the upgrade:
    // this thread is the one that completes it.
    let _reader = ReaderMark::enter();

    let session_timeout_millis = system_globals.get_object("config").get_int("sessiontimeoutmillis");
    current_session.put_int("expire", time() + session_timeout_millis);
    let new_count = current_session.get_int("count") + 1;
    current_session.put_int("count", new_count);

    if method_str == "cap " {
        let mut received: Option<DataObject> = None;
        if let Ok(text) = std::str::from_utf8(&decrypted_payload[4..]) {
            let wrapped = format!("{{\"cap\":{}}}", text.trim_matches('\0'));
            if let Ok(parsed) = DataObject::try_from_string(&wrapped) {
                if parsed.get_property("cap").is_object() { received = Some(parsed.get_object("cap").deep_copy()); }
            }
        }
        let received = match received { Some(r) => r, None => return true };
        let flag = |k: &str| received.has(k) && Data::as_string(received.get_property(k)) == "true";
        let ask = flag("ask");
        let v2 = flag("aead2");
        let their_epoch = if v2 { parse_epoch(&received, "epoch") } else { 0 };
        let re = parse_epoch(&received, "re");
        *conn.capabilities.lock().unwrap() = received.deep_copy();
        if conn.stream.is_relay() {
            if ask {
                // Both ends asked at once (both recreated): the lower peer id
                // keeps its own request outstanding and ignores the other's.
                if v2 && conn.aead.lock().unwrap().asked {
                    let my_uuid = DataStore::globals().get_object("system").get_object("apps").get_object("app").get_object("runtime").get_string("uuid");
                    if my_uuid.as_str() < conn.uuid.as_str() { return true; }
                }
                // A freshly created far end speaks the legacy cipher: start a
                // new round here and answer its request. The answer never
                // carries "ask", so two ends can never answer in a loop.
                conn.aead_reset();
                if their_epoch != 0 { conn.aead.lock().unwrap().peer_epoch = their_epoch; }
                conn.announce(relay_capabilities(), false, their_epoch);
                conn.aead_start();
            } else if their_epoch != 0 && conn.aead_answered(re, their_epoch) {
                conn.aead_start();
            }
        } else if their_epoch != 0 {
            // TCP/UDP: each side announces once, right after connecting.
            { let mut st = conn.aead.lock().unwrap(); if st.peer_epoch == 0 { st.peer_epoch = their_epoch; } }
            conn.aead_start();
        }
        return true;
    }

    if method_str == "ky1 " {
        if decrypted_payload.len() < 52 { return true; }
        let sender = u64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let receiver = u64::from_be_bytes(decrypted_payload[12..20].try_into().unwrap());
        let peer_eph: [u8; 32] = decrypted_payload[20..52].try_into().unwrap();
        // Both ends offered aead3, so an aead2 key here means the offer was
        // altered in transit: never complete the weaker exchange.
        if !conn.supports("aead3") && conn.aead_accept(sender, receiver, &peer_eph) { return true; }
        if conn.stream.is_relay() { conn.aead_resync(); return true; }
        return false;
    }

    if method_str == "ky3 " || method_str == "kc3 " {
        let key = method_str == "ky3 ";
        if decrypted_payload.len() < (if key { KY3_LEN } else { KC3_LEN }) { return true; }
        let sender = u64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let receiver = u64::from_be_bytes(decrypted_payload[12..20].try_into().unwrap());
        let ok = if !conn.supports("aead3") { false }
            else if key {
                let peer_eph: [u8; 32] = decrypted_payload[20..52].try_into().unwrap();
                conn.aead3_offer(sender, receiver, &peer_eph, &decrypted_payload[52..KY3_LEN])
            }
            else { conn.aead3_accept(sender, receiver, &decrypted_payload[20..KC3_LEN]) };
        if ok { return true; }
        if conn.stream.is_relay() { conn.aead_resync(); return true; }
        return false;
    }

    if method_str == "ky2 " {
        if decrypted_payload.len() < 20 { return true; }
        let sender = u64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let receiver = u64::from_be_bytes(decrypted_payload[12..20].try_into().unwrap());
        if conn.aead_switch_rx(sender, receiver) { return true; }
        if conn.stream.is_relay() { conn.aead_resync(); return true; }
        return false;
    }

    if method_str == "xfr " {
        if decrypted_payload.len() < 32 { return false; }
        let id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let index = i64::from_be_bytes(decrypted_payload[12..20].try_into().unwrap());
        let total = i64::from_be_bytes(decrypted_payload[20..28].try_into().unwrap());
        let part_len = u32::from_be_bytes(decrypted_payload[28..32].try_into().unwrap()) as usize;
        if total <= 0 || total > (MAX_CHUNK_MESSAGE / CHUNK_WIRE + 1) as i64 || index < 0 || index >= total { return false; }
        if part_len > CHUNK_WIRE || decrypted_payload.len() < 32 + part_len { return false; }
        let part = decrypted_payload[32..32 + part_len].to_vec();
        let complete = {
            let mut all = conn.chunks.lock().unwrap();
            let now = time();
            // Abandoned or hostile fragmented messages cannot retain memory
            // indefinitely. Each transfer also has a hard 16 MiB bound.
            all.retain(|_, (_, updated, _)| now - *updated < 120000);
            let buffered: usize = all.values().map(|(_, _, parts)| parts.values().map(|p| p.len()).sum::<usize>()).sum();
            if buffered + part.len() > MAX_CHUNK_MESSAGE { return false; }
            let entry = all.entry(id).or_insert_with(|| (total, now, HashMap::new()));
            if entry.0 != total { all.remove(&id); return false; }
            entry.1 = now;
            entry.2.insert(index, part);
            if entry.2.len() as i64 == total {
                let (_, _, parts) = all.remove(&id).unwrap();
                let mut bytes = Vec::new();
                for i in 0..total { if let Some(p) = parts.get(&i) { bytes.extend_from_slice(p); } else { return false; } }
                if bytes.len() > MAX_CHUNK_MESSAGE { return false; }
                Some(bytes)
            } else { None }
        };
        if let Some(bytes) = complete { return dispatch_complete_message(conn, &bytes); }
        return true;
    }

    if method_str == "s_1 " {
        if decrypted_payload.len() < 20 { return false; }
        let writer_stream_id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let reader_downstream_id = i64::from_be_bytes(decrypted_payload[12..20].try_into().unwrap());

        let mut streamwriters_map_guard = STREAMWRITERS.get().lock();
        streamwriters_map_guard.insert(writer_stream_id, reader_downstream_id);
        if conn.supports("flow") {
            STREAMCONTROL.get().lock().entry(writer_stream_id).or_insert_with(|| Arc::new((Mutex::new(false), Condvar::new())));
        }

    } else if method_str == "s_2 " {
        if decrypted_payload.len() < 14 { return false; }
        let reader_downstream_id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let data_chunk_len = i16::from_be_bytes(decrypted_payload[12..14].try_into().unwrap()) as usize;

        if decrypted_payload.len() < 14 + data_chunk_len { return false; }
        let data_chunk = &decrypted_payload[14 .. 14 + data_chunk_len];

        let mut dead_reader = false;
        {
            let streamreaders_map_guard = STREAMREADERS.get().read();
            if let Some(databytes_handle) = streamreaders_map_guard.get(&reader_downstream_id) {
                // write() returns false once the local consumer has closed
                // its side (the appserver does that when its client goes
                // away) - report back so an open-ended stream stops sending
                if !databytes_handle.is_write_open() || !databytes_handle.write(data_chunk) {
                    dead_reader = true;
                }
            }
            else {
                dead_reader = true;
            }
        }
        if conn.supports("flow") {
            let backlog = STREAMREADERS.get().read().get(&reader_downstream_id).map(|b| b.current_len()).unwrap_or(0);
            if let Some(control) = STREAMCONTROL.get().read().get(&reader_downstream_id).cloned() {
                let should_pause = backlog > 4 * 1024 * 1024;
                let mut paused = control.0.lock().unwrap();
                if should_pause && !*paused {
                    *paused = true;
                    let mut message = b"s_5 ".to_vec();
                    message.extend_from_slice(&reader_downstream_id.to_be_bytes());
                    let _ = conn.send_frame(&message);
                }
                // Resume is emitted by join_stream's drain monitor only after
                // the consumer has actually reduced the queue below low water.
            }
        }
        if dead_reader {
            {
                let mut streamreaders_map_guard = STREAMREADERS.get().lock();
                streamreaders_map_guard.remove(&reader_downstream_id);
            }
            let mut message_bytes = "s_4 ".as_bytes().to_vec();
            message_bytes.extend_from_slice(&reader_downstream_id.to_be_bytes());
            let _x = conn.send_frame(&message_bytes);
        }

    } else if method_str == "s_4 " {
        if decrypted_payload.len() < 12 { return false; }
        let reader_downstream_id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());

        // the remote consumer is gone: retire the matching writer so the
        // next write_stream returns false and the sending pump stops
        let mut streamwriters_map_guard = STREAMWRITERS.get().lock();
        let mut dead_upstream: Option<i64> = None;
        for (k, v) in streamwriters_map_guard.iter() {
            if *v == reader_downstream_id { dead_upstream = Some(*k); break; }
        }
        if let Some(k) = dead_upstream {
            streamwriters_map_guard.remove(&k);
            if let Some(control) = STREAMCONTROL.get().lock().remove(&k) { control.1.notify_all(); }
        }

    } else if method_str == "s_5 " || method_str == "s_6 " {
        if decrypted_payload.len() < 12 { return false; }
        let reader_downstream_id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());
        let upstream = STREAMWRITERS.get().read().iter().find_map(|(k,v)| if *v == reader_downstream_id { Some(*k) } else { None });
        if let Some(upstream) = upstream {
            if let Some(control) = STREAMCONTROL.get().read().get(&upstream).cloned() {
                *control.0.lock().unwrap() = method_str == "s_5 ";
                control.1.notify_all();
            }
        }

    } else if method_str == "s_3 " {
        if decrypted_payload.len() < 12 { return false; }
        let reader_downstream_id = i64::from_be_bytes(decrypted_payload[4..12].try_into().unwrap());

        let streamreaders_map_guard = STREAMREADERS.get().read();
        if let Some(databytes_handle) = streamreaders_map_guard.get(&reader_downstream_id) {
            databytes_handle.close_write();
        }
        if let Some(control) = STREAMCONTROL.get().lock().remove(&reader_downstream_id) { control.1.notify_all(); }

    } else if method_str == "rcv " {
        if decrypted_payload.len() < 4 + 36 + 2 { return false; }
        let from_uuid = String::from_utf8_lossy(&decrypted_payload[4..40]).into_owned();
        let sub_packet_len = i16::from_be_bytes(decrypted_payload[40..42].try_into().unwrap()) as usize;
        if decrypted_payload.len() < 42 + sub_packet_len { return false; }
        let original_payload_with_len_prefix = &decrypted_payload[42 .. 42 + sub_packet_len];

        if let Some(mut relay_conn_to_sender) = relay(&conn.uuid, &from_uuid, true) {
            // The forwarded payload is one whole legacy frame: [len:2][ciphertext].
            // Handle it here, in arrival order - no queue, no reader thread.
            let inner = original_payload_with_len_prefix;
            let ok = inner.len() >= 2 && {
                let inner_len = u16::from_be_bytes([inner[0], inner[1]]) as usize;
                inner_len > 0 && inner_len <= MAX_LEGACY_FRAME && inner.len() >= 2 + inner_len && {
                    if let P2PStream::Relay(ref relay_stream_to_sender, _) = relay_conn_to_sender.stream {
                        relay_stream_to_sender.last_contact.store(time(), AtomicOrdering::Relaxed);
                    }
                    let frame = inner[2 .. 2 + inner_len].to_vec();
                    handle_frame(&mut relay_conn_to_sender, frame)
                }
            };
            if !ok { relay(&conn.uuid, &from_uuid, false); }
        }

    } else if method_str == "fwd " {
        if decrypted_payload.len() < 4 + 36 + 2 { return false; }
        let target_uuid = String::from_utf8_lossy(&decrypted_payload[4..40]).into_owned();
        let sub_packet_len = i16::from_be_bytes(decrypted_payload[40..42].try_into().unwrap()) as usize;
        if decrypted_payload.len() < 42 + sub_packet_len { return false; }
        let actual_payload_to_forward = &decrypted_payload[42 .. 42 + sub_packet_len];

        if let Some(target_user) = get_user(&target_uuid) {
            if let Some(mut tcp_conn_to_target) = get_tcp(target_user) {
                let mut message_for_target = "rcv ".as_bytes().to_vec();
                message_for_target.extend_from_slice(conn.uuid.as_bytes());
                message_for_target.extend_from_slice(&(sub_packet_len as i16).to_be_bytes());
                message_for_target.extend_from_slice(actual_payload_to_forward);

                let _ = tcp_conn_to_target.send_frame(&message_for_target);
            } else {
                let error_message_str = format!("err fwd {}", target_uuid);
                let mut error_payload_bytes = error_message_str.as_bytes().to_vec();
                error_payload_bytes.extend_from_slice(&(actual_payload_to_forward.len() as i16).to_be_bytes());
                error_payload_bytes.extend_from_slice(actual_payload_to_forward);

                let _ = conn.send_frame(&error_payload_bytes);
            }
        } else {
             let error_message_str = format!("err fwd {}", target_uuid);
             let mut error_payload_bytes = error_message_str.as_bytes().to_vec();
             error_payload_bytes.extend_from_slice(&(actual_payload_to_forward.len() as i16).to_be_bytes());
             error_payload_bytes.extend_from_slice(actual_payload_to_forward);
             let _ = conn.send_frame(&error_payload_bytes);
        }

    } else if method_str == "err " {
        if decrypted_payload.len() < 4 + 4 + 36 + 2 { return false; }
        let error_type = String::from_utf8_lossy(&decrypted_payload[4..8]).into_owned();
        if error_type == "fwd " {
            let failed_target_uuid = String::from_utf8_lossy(&decrypted_payload[8..44]).trim_matches('\0').to_string();
            let original_payload_len = i16::from_be_bytes(decrypted_payload[44..46].try_into().unwrap()) as usize;
            if decrypted_payload.len() < 46 + original_payload_len { return false; }

            if let Some(failed_user) = get_user(&failed_target_uuid) {
                let system = DataStore::globals().get_object("system");
                let runtime = system.get_object("apps").get_object("app").get_object("runtime");
                let my_private_hex = runtime.get_string("privatekey");

                let my_private = decode_hex(&my_private_hex).unwrap();
                let my_private_arr: [u8; 32] = my_private.try_into().unwrap();

                let peer_public_hex = failed_user.get_string("publickey");
                let peer_public = decode_hex(&peer_public_hex).unwrap();
                let peer_public_arr: [u8; 32] = peer_public.try_into().unwrap();

                let shared_secret_to_failed = x25519(my_private_arr, peer_public_arr);
                let cipher_to_failed = Aes256::new(&shared_secret_to_failed);

                let returned_frame = &decrypted_payload[46 .. 46 + original_payload_len];
                // The returned payload is the whole legacy frame [len:2][ciphertext].
                let command_object_encrypted_bytes: &[u8] = if returned_frame.len() >= 2 { &returned_frame[2..] } else { returned_frame };
                let own = get_relay(failed_user.clone()).and_then(|rc| rc.open_own(command_object_encrypted_bytes));
                let command_object_decrypted_bytes = own.unwrap_or_else(|| decrypt(&cipher_to_failed, command_object_encrypted_bytes));
                let command_object_str = String::from_utf8_lossy(&command_object_decrypted_bytes).trim_matches('\0').to_string();

                if command_object_str.starts_with("cmd ") {
                    let command_json_str = &command_object_str[4..];
                    let command_data_obj = match DataObject::try_from_string(command_json_str) { Ok(d) => d, Err(_) => return true };
                    if command_data_obj.has("pid") {
                        let pid = command_data_obj.get_int("pid");
                        let mut err_response = DataObject::new();
                        err_response.put_string("status", "err");
                        let msg_string = format!("No route to host: {}", failed_target_uuid);
                        err_response.put_string("msg", &msg_string);
                        err_response.put_int("pid", pid);
                        // The request waits on the relay connection's res, not on
                        // this TCP link to the relaying peer.
                        let mut target_res = conn.res.clone();
                        if let Some(relay_conn) = get_relay(failed_user.clone()) {
                            if let P2PStream::Relay(ref rs, _) = relay_conn.stream {
                                if rs.from == conn.uuid { target_res = relay_conn.res.clone(); }
                            }
                        }
                        target_res.put_object(&pid.to_string(), err_response);
                    }
                }
            }
            relay(&conn.uuid, &failed_target_uuid, false);
        }

    } else if method_str == "cmd " {
        let msg_str = String::from_utf8_lossy(&decrypted_payload[4..]).trim_matches('\0').to_string();
        let command_data_obj = match DataObject::try_from_string(&msg_str) { Ok(d) => d, Err(_) => return false };
        let mut params_obj = command_data_obj.get_object("params");
        params_obj.put_string("nn_sessionid", &conn.sessionid);
        params_obj.put_object("nn_session", current_session.clone());

        let thread_conn_stream_clone = conn.duplicate();
        let thread_conn_cipher = conn.cipher.clone();
        let thread_conn_sessionid = conn.sessionid.clone();
        let thread_conn_uuid = conn.uuid.clone();

        thread::spawn(move || {
            let mut result_obj = handle_command(command_data_obj, thread_conn_sessionid.clone());

            if result_obj.has("nn_return_type") && result_obj.get_string("nn_return_type") == "File" {
                let file_path_str = result_obj.get_string("data");
                if Path::new(&file_path_str).exists() {
                    if let Some(user_for_file_transfer) = get_user(&thread_conn_uuid) {
                        if let Some(mut file_transfer_conn) = get_best(user_for_file_transfer) {
                            let stream_id_for_file = file_transfer_conn.begin_stream();
                            result_obj.put_int("stream_id", stream_id_for_file);

                            let path_clone_for_thread = file_path_str.clone();
                            thread::spawn(move || {
                                if let Ok(mut file) = fs::File::open(&path_clone_for_thread) {
                                    let chunk_size = MAX_STREAM_PAYLOAD;
                                    let mut buffer = vec![0; chunk_size];
                                    loop {
                                        match file.read(&mut buffer) {
                                            Ok(0) => break,
                                            Ok(n) => {
                                                if !file_transfer_conn.write_stream(stream_id_for_file, &buffer[..n].to_vec()) {
                                                    break;
                                                }
                                            }
                                            Err(_e) => break,
                                        }
                                    }
                                }
                                file_transfer_conn.end_stream_write(stream_id_for_file);
                            });
                        }
                    }
                }
            }

            let payload = result_obj.to_string();
            if thread_conn_stream_clone.send_command("res ", payload.as_bytes()).is_err() {
                let mut error = DataObject::new();
                error.put_string("status", "err");
                error.put_string("msg", "P2P response exceeds the legacy frame limit; peer does not support chunking");
                if result_obj.has("pid") { error.set_property("pid", result_obj.get_property("pid")); }
                let _ = thread_conn_stream_clone.send_command("res ", error.to_string().as_bytes());
            }
        });

    } else if method_str == "res " {
        let msg_str = String::from_utf8_lossy(&decrypted_payload[4..]).trim_matches('\0').to_string();
        let response_data_obj = match DataObject::try_from_string(&msg_str) { Ok(d) => d, Err(_) => return false };
        let pid_val = response_data_obj.get_int("pid");
        // First response per pid wins: older peers follow a delivered relay
        // response with a spurious error for the same pid.
        if conn.res.has(&pid_val.to_string()) && conn.pending.clone().objects().iter().any(|p| matches!(p, Data::DInt(x) if *x == pid_val)) { return true; }
        conn.res.put_object(&pid_val.to_string(), response_data_obj);
    } 

    true
}

fn read_frame(conn: &mut P2PConnection) -> io::Result<Option<Vec<u8>>> {
    if !conn.stream.is_tcp() {
        // UDP and Relay already provide exact legacy message reads; they do
        // not implement TCP peek and need no partial-frame compatibility path.
        let mut header = [0u8;2];
        conn.stream.read_exact(&mut header)?;
        let len = u16::from_be_bytes(header) as usize;
        if len == 0 || len > MAX_LEGACY_FRAME { return Err(io::Error::new(io::ErrorKind::InvalidData, "Invalid P2P frame length")); }
        let mut frame = vec![0u8;len];
        conn.stream.read_exact(&mut frame)?;
        return Ok(Some(frame));
    }
    let mut header: Option<usize> = None;
    loop {
        {
            let mut inbox = conn.inbox.lock().unwrap();
            if header.is_none() && inbox.len() >= 2 {
                let len = u16::from_be_bytes([inbox[0], inbox[1]]) as usize;
                // Old senders cast lengths to signed i16. Values above 16400
                // were rejected by old receivers, but on TCP their two-byte
                // wrapped representation is unambiguous once the entire frame
                // has arrived. Do not decrypt until then: this is not stream
                // resynchronization and cannot mistake ciphertext for JSON.
                if len == 0 { return Err(io::Error::new(io::ErrorKind::InvalidData, "Zero-length P2P frame")); }
                header = Some(len);
            }
            if let Some(len) = header {
                if inbox.len() >= len + 2 {
                    inbox.drain(..2);
                    let frame: Vec<u8> = inbox.drain(..len).collect();
                    return Ok(Some(frame));
                }
            }
        }
        if !conn.alive.load(AtomicOrdering::SeqCst) { return Err(io::Error::new(io::ErrorKind::NotConnected, "P2P connection closed")); }
        let mut buf = [0u8; 16384];
        match conn.stream.read_some(&mut buf) {
            Ok(0) => {
                conn.alive.store(false, AtomicOrdering::SeqCst);
                return Err(io::Error::new(io::ErrorKind::UnexpectedEof, "P2P socket closed"));
            },
            Ok(n) => {
                conn.last_read.store(time(), AtomicOrdering::SeqCst);
                conn.inbox.lock().unwrap().extend(buf[..n].iter().copied());
            },
            Err(e) if e.kind() == io::ErrorKind::WouldBlock || e.kind() == io::ErrorKind::TimedOut => {
                if conn.last_contact() < time() - 120000 {
                    conn.alive.store(false, AtomicOrdering::SeqCst);
                    return Err(io::Error::new(io::ErrorKind::TimedOut, "P2P receive liveness timeout"));
                }
                return Ok(None);
            },
            Err(e) => {
                conn.alive.store(false, AtomicOrdering::SeqCst);
                return Err(e);
            }
        }
    }
}

fn dispatch_complete_message(conn: &mut P2PConnection, message: &[u8]) -> bool {
    // Reassembly is bounded and produces an ordinary legacy plaintext message.
    if message.starts_with(b"cmd ") {
        if let Ok(text) = std::str::from_utf8(&message[4..]) {
            if let Ok(command) = DataObject::try_from_string(text.trim_matches('\0')) {
                let mut params = command.get_object("params");
                params.put_string("nn_sessionid", &conn.sessionid);
                let sessions = DataStore::globals().get_object("system").get_object("sessions");
                if sessions.has(&conn.sessionid) { params.put_object("nn_session", sessions.get_object(&conn.sessionid)); }
                let mut response_conn = conn.duplicate();
                thread::spawn(move || {
                    let result = handle_command(command, response_conn.sessionid.clone());
                    let payload = result.to_string();
                    if response_conn.send_command("res ", payload.as_bytes()).is_err() {
                        let mut error = DataObject::new();
                        error.put_string("status", "err");
                        error.put_string("msg", "P2P response exceeds the legacy frame limit; peer does not support chunking");
                        if result.has("pid") { error.set_property("pid", result.get_property("pid")); }
                        let _ = response_conn.send_command("res ", error.to_string().as_bytes());
                    }
                });
                return true;
            }
        }
        return false;
    }
    if message.starts_with(b"res ") {
        if let Ok(text) = std::str::from_utf8(&message[4..]) {
            if let Ok(result) = DataObject::try_from_string(text.trim_matches('\0')) {
                conn.res.put_object(&result.get_int("pid").to_string(), result);
                return true;
            }
        }
        return false;
    }
    false
}

pub fn encrypt(cipher: &Aes256, buf: &[u8]) -> Vec<u8> {
    let mut temp_buf = buf.to_vec();
    while temp_buf.len() % 16 != 0 {
        temp_buf.push(0);
    }
    cipher.encrypt_blocks(&mut temp_buf);
    temp_buf
}

pub fn decrypt(cipher: &Aes256, buf: &[u8]) -> Vec<u8> {
    if buf.len() % 16 != 0 { return Vec::new(); }
    let mut result_buf = buf.to_vec();
    cipher.decrypt_blocks(&mut result_buf);
    result_buf
}

pub fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{:02X}", byte)).collect()
}

pub fn decode_hex(hex_str: &str) -> Result<Vec<u8>, ParseIntError> {
    (0..hex_str.len())
        .step_by(2)
        .map(|i| {
            let end = std::cmp::min(i + 2, hex_str.len());
            u8::from_str_radix(&hex_str[i..end], 16)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Ids for the shared stream and connection tables. flowlang's rand_i64()
    // updates one global state without a lock, so two tests that call it at
    // the same moment can draw the same id and see each other's entries: a
    // paused STREAMCONTROL entry left by flow_control_wakes_on_drain_and_shutdown
    // made stream_producers_use_legacy_compatible_chunks wait out its 30 s
    // deadline. A counter never repeats.
    fn unique_id() -> i64 {
        static NEXT: AtomicI64 = AtomicI64::new(0x5eed_0000_0000);
        NEXT.fetch_add(1, AtomicOrdering::SeqCst)
    }

    fn cipher() -> Aes256 { Aes256::new(&[7u8;32]) }

    fn fixture() -> (P2PConnection, TcpStream) {
        static INIT_TEST_DATA: Once = Once::new();
        INIT_TEST_DATA.call_once(|| { DataObject::init(); DataArray::init(); DataBytes::init(); });
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let join = thread::spawn(move || listener.accept().unwrap().0);
        let client = TcpStream::connect(addr).unwrap();
        let server = join.join().unwrap();
        client.set_read_timeout(Some(Duration::from_millis(50))).unwrap();
        client.set_write_timeout(Some(Duration::from_secs(2))).unwrap();
        server.set_read_timeout(Some(Duration::from_secs(2))).unwrap();
        server.set_write_timeout(Some(Duration::from_secs(2))).unwrap();
        let stream = P2PStream::Tcp(Arc::new(client), Arc::new(Mutex::new(())));
        let con = P2PConnection {
            stream,
            sessionid: "test".to_string(),
            cipher: cipher(),
            uuid: "test".to_string(),
            res: DataObject::new(),
            pending: DataArray::new(),
            last_read: Arc::new(AtomicI64::new(time())),
            alive: Arc::new(AtomicBool::new(true)),
            chunks: Arc::new(Mutex::new(HashMap::new())),
            capabilities: Arc::new(Mutex::new(DataObject::new())),
            inbox: Arc::new(Mutex::new(VecDeque::new())),
            tx_lock: Arc::new(Mutex::new(())),
            aead: Arc::new(Mutex::new(AeadState::default())),
        };
        (con, server)
    }

    #[test]
    fn legacy_frame_bytes_and_bounds() {
        let c = cipher();
        let plain = b"res {\"status\":\"ok\",\"pid\":1}";
        let actual = legacy_frame(&c, plain).unwrap();
        let encrypted = encrypt(&c, plain);
        let mut expected = (encrypted.len() as i16).to_be_bytes().to_vec();
        expected.extend_from_slice(&encrypted);
        assert_eq!(actual, expected, "small legacy frames must remain byte-identical");
        let len = u16::from_be_bytes([actual[0], actual[1]]) as usize;
        assert_eq!(len, encrypted.len());
        assert!(legacy_frame(&c, &vec![b'x';MAX_LEGACY_FRAME+1]).is_err());
    }

    #[test]
    fn fragmented_frames_reassemble_without_desync() {
        let (mut con, mut server) = fixture();
        let first = legacy_frame(&con.cipher, b"cap {}").unwrap();
        let second = legacy_frame(&con.cipher, b"res {}").unwrap();
        // Handshakes, not sleeps: the rest of the frame is written only after
        // the reader has seen the partial one, and later reads retry until
        // the frame completes, so a slow scheduler cannot reorder the steps.
        let (partial_sent, wait_partial) = std::sync::mpsc::channel::<()>();
        let (go_on, wait_go) = std::sync::mpsc::channel::<()>();
        let writer = thread::spawn(move || {
            server.write_all(&first[..1]).unwrap();
            partial_sent.send(()).unwrap();
            wait_go.recv().unwrap();
            server.write_all(&first[1..]).unwrap();
            server.write_all(&second).unwrap();
        });
        fn next_frame(con: &mut P2PConnection) -> Vec<u8> {
            let deadline = std::time::Instant::now() + Duration::from_secs(10);
            loop {
                if let Some(frame) = read_frame(con).unwrap() { return frame; }
                assert!(std::time::Instant::now() < deadline, "frame never completed");
            }
        }
        wait_partial.recv().unwrap();
        assert_eq!(read_frame(&mut con).unwrap(), None);
        go_on.send(()).unwrap();
        let one = next_frame(&mut con);
        assert_eq!(decrypt(&con.cipher,&one)[..6], b"cap {}"[..]);
        let two = next_frame(&mut con);
        assert_eq!(decrypt(&con.cipher,&two)[..6], b"res {}"[..]);
        writer.join().unwrap();
    }

    #[test]
    fn old_wrapped_large_frame_is_recovered_without_resync() {
        let (mut con, mut server) = fixture();
        let payload = vec![b'a';36810];
        let encrypted = encrypt(&con.cipher,&payload);
        assert_eq!(encrypted.len(),36816);
        let mut old = (encrypted.len() as i16).to_be_bytes().to_vec();
        old.extend_from_slice(&encrypted);
        let normal = legacy_frame(&con.cipher,b"res {}").unwrap();
        old.extend_from_slice(&normal);
        server.write_all(&old).unwrap();
        let first = read_frame(&mut con).unwrap().unwrap();
        assert_eq!(first.len(),36816);
        assert_eq!(&first[..],&encrypted[..]);
        let second = read_frame(&mut con).unwrap().unwrap();
        assert_eq!(decrypt(&con.cipher,&second)[..6],b"res {}"[..]);
    }

    #[test]
    fn cipher_floor_names_and_gate() {
        assert_eq!(cipher_level(""), 0);
        assert_eq!(cipher_level(" Legacy "), 0);
        assert_eq!(cipher_level("aead2"), 1);
        assert_eq!(cipher_level("AEAD3"), 2);
        assert_eq!(cipher_level("aed2"), 2); // a typo fails closed
        assert_eq!(cipher_name(0), "legacy");
        assert_eq!(cipher_name(1), "aead2");
        assert_eq!(cipher_name(2), "aead3");
        assert!(is_kex_frame(b"cap {}") && is_kex_frame(b"ky3 x") && is_kex_frame(b"ky2 "));
        assert!(!is_kex_frame(b"cmd {}") && !is_kex_frame(b"ca"));

        // A far end that announced no upgrade: legacy passes a legacy floor
        // and is refused, at once, by any higher one.
        let (con, _server) = fixture();
        con.capabilities.lock().unwrap().put_boolean("xfrm", true);
        assert_eq!(con.cipher_levels(), (0, 0));
        assert!(con.await_cipher_at(0).is_ok());
        assert!(con.await_cipher_at(1).is_err());
        assert!(!con.is_alive()); // the refusal closed the connection

        // aead2 keys: meets an aead2 floor, refused by an aead3 floor.
        let (con, _server) = fixture();
        con.capabilities.lock().unwrap().put_boolean("aead2", true);
        { let mut st = con.aead.lock().unwrap(); st.tx = Some(([1u8; 32], 0)); st.rx = Some(([2u8; 32], 0)); }
        assert_eq!(con.cipher_levels(), (1, 1));
        assert!(con.await_cipher_at(0).is_ok());
        assert!(con.await_cipher_at(1).is_ok());
        assert!(con.is_alive());
        assert!(con.await_cipher_at(2).is_err());

        // Hybrid keys meet every floor.
        let (con, _server) = fixture();
        { let mut st = con.aead.lock().unwrap(); st.tx = Some(([1u8; 32], 0)); st.rx = Some(([2u8; 32], 0)); st.pq = true; }
        assert_eq!(con.cipher_levels(), (2, 2));
        assert!(con.await_cipher_at(2).is_ok());

        // On the reader thread a send below the floor fails without waiting
        // and without closing: the exchange may still be running.
        let (con, _server) = fixture();
        {
            let _mark = ReaderMark::enter();
            assert!(con.await_cipher_at(1).is_err());
            assert!(con.is_alive());
            assert!(con.await_cipher_at(0).is_ok());
        }
        assert!(!IN_READER.with(|r| r.get()));
    }

    #[test]
    fn no_capability_means_legacy_fallback() {
        let (con, _server) = fixture();
        let mut c = con.duplicate();
        assert!(!c.supports("xfrm"));
        assert!(c.send_command("res ", &vec![b'x';MAX_LEGACY_FRAME+1]).is_err());
        c.capabilities.lock().unwrap().put_boolean("xfrm",true);
        assert!(c.supports("xfrm"));
    }

    #[test]
    fn chunk_roundtrip_stays_within_legacy_frames() {
        let (mut con, mut server) = fixture();
        con.capabilities.lock().unwrap().put_boolean("xfrm",true);
        let payload = vec![b'a';64000];
        con.send_command("res ",&payload).unwrap();
        let mut received = Vec::new();
        for _ in 0..5 {
            let mut h = [0u8;2]; server.read_exact(&mut h).unwrap();
            let n = u16::from_be_bytes(h) as usize;
            assert!(n <= MAX_LEGACY_FRAME);
            let mut frame = vec![0u8;n];server.read_exact(&mut frame).unwrap();
            let msg = decrypt(&con.cipher,&frame);
            assert_eq!(&msg[..4],b"xfr ");
            let id = i64::from_be_bytes(msg[4..12].try_into().unwrap());
            let idx = i64::from_be_bytes(msg[12..20].try_into().unwrap());
            let total = i64::from_be_bytes(msg[20..28].try_into().unwrap());
            let mut chunks = con.chunks.lock().unwrap();
            let entry = chunks.entry(id).or_insert_with(||(total,time(),HashMap::new()));
            let part_len = u32::from_be_bytes(msg[28..32].try_into().unwrap()) as usize;
            entry.2.insert(idx,msg[32..32+part_len].to_vec());
            if entry.2.len() as i64 == total {
                let (_,_,parts)=chunks.remove(&id).unwrap();
                for i in 0..total { received.extend_from_slice(parts.get(&i).unwrap()); }
                break;
            }
        }
        assert_eq!(&received[..4],b"res ");
        assert_eq!(&received[4..],&payload[..]);
    }

    #[test]
    fn stream_producers_use_legacy_compatible_chunks() {
        do_init();
        let (mut sender, mut wire) = fixture();
        let upstream_id = unique_id();
        let downstream_id = unique_id();
        STREAMWRITERS.get().lock().insert(upstream_id, downstream_id);

        // The old 0x4000 producer size was rejected before it reached the wire.
        assert!(!sender.write_stream(upstream_id, &vec![0u8; 0x4000]));
        let payload: Vec<u8> = (0..MAX_STREAM_PAYLOAD).map(|i| (i % 251) as u8).collect();
        assert!(sender.write_stream(upstream_id, &payload));

        let mut header = [0u8; 2];
        wire.read_exact(&mut header).unwrap();
        let len = i16::from_be_bytes(header) as usize;
        assert!(len > 0 && len <= MAX_LEGACY_FRAME);
        let mut frame = vec![0u8; len];
        wire.read_exact(&mut frame).unwrap();
        let message = decrypt(&sender.cipher, &frame);
        assert_eq!(&message[..4], b"s_2 ");
        assert_eq!(i64::from_be_bytes(message[4..12].try_into().unwrap()), downstream_id);
        let n = i16::from_be_bytes(message[12..14].try_into().unwrap()) as usize;
        assert_eq!(n, MAX_STREAM_PAYLOAD);
        assert_eq!(&message[14..14+n], &payload);
        STREAMWRITERS.get().lock().remove(&upstream_id);
    }

    #[test]
    fn flow_control_wakes_on_drain_and_shutdown() {
        do_init();
        let id = unique_id();
        let control = Arc::new((Mutex::new(false), Condvar::new()));
        STREAMCONTROL.get().lock().insert(id,control.clone());
        *control.0.lock().unwrap() = true;
        let waiting = control.clone();
        let worker = thread::spawn(move || {
            let (lock,cvar)=&*waiting;
            let mut paused=lock.lock().unwrap();
            let started=std::time::Instant::now();
            while *paused && started.elapsed()<Duration::from_secs(2) {
                let (next,_)=cvar.wait_timeout(paused,Duration::from_millis(100)).unwrap();paused=next;
            }
            !*paused
        });
        thread::sleep(Duration::from_millis(50));
        *control.0.lock().unwrap()=false;control.1.notify_all();
        assert!(worker.join().unwrap());
        *control.0.lock().unwrap()=true;control.1.notify_all();
        STREAMCONTROL.get().lock().remove(&id);
    }

    #[test]
    fn stale_and_dead_connections_are_not_selected() {
        do_init();
        let (stale, _a) = fixture();
        let (fresh, _b) = fixture();
        let stale_id=unique_id();let fresh_id=unique_id();
        stale.last_read.store(time()-121000,AtomicOrdering::SeqCst);
        fresh.last_read.store(time(),AtomicOrdering::SeqCst);
        P2PCONS.get().lock().insert(stale_id,stale.duplicate());
        P2PCONS.get().lock().insert(fresh_id,fresh.duplicate());
        let mut user=DataObject::new();let mut ids=DataArray::new();ids.push_int(stale_id);ids.push_int(fresh_id);user.put_array("connections",ids);
        let selected=get_best(user.clone()).unwrap();
        assert_eq!(selected.sessionid,fresh.sessionid);
        assert_eq!(get_tcp(user.clone()).unwrap().sessionid,fresh.sessionid);
        fresh.alive.store(false,AtomicOrdering::SeqCst);
        assert!(get_best(user.clone()).is_none());
        assert!(get_tcp(user).is_none());
        P2PCONS.get().lock().remove(&stale_id);P2PCONS.get().lock().remove(&fresh_id);
    }

    #[test]
    fn aead_frames_seal_open_and_reject_replay() {
        let (con, mut server) = fixture();
        let key = [5u8; 32];
        let mut hdr = [0u8; 2];
        // Legacy until the send side switches.
        con.send_frame(b"cmd legacy").unwrap();
        server.read_exact(&mut hdr).unwrap();
        let mut body = vec![0u8; u16::from_be_bytes(hdr) as usize];
        server.read_exact(&mut body).unwrap();
        assert_eq!(&decrypt(&con.cipher, &body)[..10], b"cmd legacy");
        // Sealed after the switch: [counter:8][ciphertext||tag:16].
        con.aead.lock().unwrap().tx = Some((key, 0));
        con.send_frame(b"cmd sealed").unwrap();
        server.read_exact(&mut hdr).unwrap();
        let mut body = vec![0u8; u16::from_be_bytes(hdr) as usize];
        server.read_exact(&mut body).unwrap();
        assert_eq!(body.len(), 8 + 10 + 16);
        assert_eq!(u64::from_be_bytes(body[..8].try_into().unwrap()), 0);
        // The receive side opens it once; replay, tamper and truncation fail.
        con.aead.lock().unwrap().rx = Some((key, 0));
        assert_eq!(con.open_body(&body).unwrap(), b"cmd sealed".to_vec());
        assert!(con.open_body(&body).is_none(), "replay must be rejected");
        con.aead.lock().unwrap().rx = Some((key, 0));
        let mut t = body.clone();
        t[12] ^= 1;
        assert!(con.open_body(&t).is_none(), "tamper must be rejected");
        assert!(con.open_body(&body[..20]).is_none(), "truncation must be rejected");
        // Wrong key fails too.
        con.aead.lock().unwrap().rx = Some(([6u8; 32], 0));
        assert!(con.open_body(&body).is_none());
        // The counter advances per frame.
        con.send_frame(b"x").unwrap();
        server.read_exact(&mut hdr).unwrap();
        let mut body2 = vec![0u8; u16::from_be_bytes(hdr) as usize];
        server.read_exact(&mut body2).unwrap();
        assert_eq!(u64::from_be_bytes(body2[..8].try_into().unwrap()), 1);
    }

    #[test]
    fn aead_rounds_ignore_stale_messages() {
        let (con, _server) = fixture();
        {
            let mut st = con.aead.lock().unwrap();
            st.my_epoch = 11; st.peer_epoch = 22;
            st.rx_key_pending = Some([3u8; 32]);
        }
        // A switch marker from an earlier round (either epoch wrong) is ignored.
        assert!(con.aead_switch_rx(21, 11));
        assert!(con.aead_switch_rx(22, 10));
        assert!(con.aead.lock().unwrap().rx.is_none());
        assert!(con.aead.lock().unwrap().rx_key_pending.is_some());
        // The current round's marker switches the receive side.
        assert!(con.aead_switch_rx(22, 11));
        assert!(con.aead.lock().unwrap().rx.is_some());
        // A marker for the current round with no key waiting is an error.
        assert!(!con.aead_switch_rx(22, 11));
        // Relay answers: only an answer to our outstanding request counts.
        {
            let mut st = con.aead.lock().unwrap();
            *st = AeadState::default();
            st.my_epoch = 5; st.asked = true;
        }
        assert!(!con.aead_answered(4, 9), "answer to an older request");
        assert!(!con.aead_answered(5, 0), "answer without an epoch");
        assert!(con.aead_answered(5, 9));
        assert_eq!(con.aead.lock().unwrap().peer_epoch, 9);
        assert!(!con.aead_answered(5, 9), "answered only once");
        // A reset starts a new round with a fresh, nonzero epoch.
        con.aead_reset();
        let st = con.aead.lock().unwrap();
        assert!(st.my_epoch != 0 && st.my_epoch != 5);
        assert_eq!(st.peer_epoch, 0);
        assert!(st.tx.is_none() && st.rx.is_none() && !st.asked);
    }

    #[test]
    fn direct_candidates_keep_only_routable_literals() {
        use crate::peer::peer::connect_back::direct_candidates;
        static INIT_TEST_DATA: Once = Once::new();
        INIT_TEST_DATA.call_once(|| { DataObject::init(); DataArray::init(); DataBytes::init(); });
        let mut a = DataArray::new();
        for s in ["192.168.68.109", "172.17.0.1", "100.121.81.104", "fe80::615a:330f:9b37:edd9",
                  "fd7a:115c:a1e0::c733:5169", "127.0.0.1", "::1", "0.0.0.0", "169.254.3.4",
                  "224.0.0.1", "255.255.255.255", "newbound.io", "[2001:db8::7]", "192.168.68.109"] {
            a.push_string(s);
        }
        let got = direct_candidates(&a, &["192.168.106.88".to_string()]);
        assert_eq!(got, vec!["192.168.106.88", "192.168.68.109", "172.17.0.1", "100.121.81.104",
                             "fd7a:115c:a1e0::c733:5169", "2001:db8::7"]);
    }

    #[test]
    fn connect_back_targets_parse_and_cap() {
        use crate::peer::peer::connect_back::{parse_targets, routable_ip};
        static INIT_TEST_DATA: Once = Once::new();
        INIT_TEST_DATA.call_once(|| { DataObject::init(); DataArray::init(); DataBytes::init(); });
        assert_eq!(routable_ip("::ffff:203.0.113.9"), Some("203.0.113.9".to_string()));
        assert_eq!(routable_ip("[2001:db8::7]"), Some("2001:db8::7".to_string()));
        assert_eq!(routable_ip("::ffff:127.0.0.1"), None);
        let obj = |ip: &str, p: i64| { let mut e = DataObject::new(); e.put_string("ip", ip); e.put_int("udp_port", p); e };
        let mut a = DataArray::new();
        a.push_object(obj("203.0.113.9", 51820));
        a.push_object(obj("203.0.113.9", 51820)); // duplicate
        a.push_object(obj("203.0.113.9", 0));     // bad port
        a.push_object(obj("127.0.0.1", 4000));    // loopback
        a.push_string("192.168.1.206");
        a.push_string("192.168.1.206");           // duplicate
        a.push_string("not-an-ip");
        a.push_string("fe80::1");                 // link-local
        let (ips, udp) = parse_targets(&a);
        assert_eq!(ips, vec!["192.168.1.206"]);
        assert_eq!(udp, vec![("203.0.113.9".to_string(), 51820)]);
        // At most 8 targets, kept in order.
        let mut b = DataArray::new();
        for i in 1..=12 { b.push_string(&format!("198.51.100.{}", i)); }
        let (ips, udp) = parse_targets(&b);
        assert_eq!(ips.len() + udp.len(), 8);
        assert_eq!(ips[0], "198.51.100.1");
        assert_eq!(ips[7], "198.51.100.8");
    }

    #[test]
    fn is_global_rejects_private_ranges() {
        use crate::peer::peer::connect_back::is_global;
        for ip in ["192.82.0.130", "5.30.100.165", "3.139.62.5", "2001:db8::7", "::ffff:203.0.113.9"] { assert!(is_global(ip), "{}", ip); }
        for ip in ["192.168.106.3", "10.8.0.1", "172.17.0.1", "172.31.30.172", "100.121.81.104", "198.18.0.1",
                   "127.0.0.1", "0.0.0.0", "240.0.0.1", "169.254.1.1", "fd7a:115c:a1e0::c733:5169", "fe80::1", "::1", "not-an-ip"] {
            assert!(!is_global(ip), "{}", ip);
        }
    }

    #[test]
    fn aead3_keys_agree_from_both_ends() {
        use flowlang::mlkem::{keygen, encaps, decaps};
        let (a, b) = ("3ef9632a-6b6a-4aab-b408-1c55a34cd2a5", "63f340aa-c8ad-4112-8810-4bd31ecaac71");
        assert_eq!(KY3_LEN, 52 + 1568);
        assert_eq!(KC3_LEN, 20 + 1568);
        // Each end makes a key pair and encapsulates to the other's key.
        let (ek_a, dk_a) = keygen(&KEM);
        let (ek_b, dk_b) = keygen(&KEM);
        let (ct_to_b, ss_a_out) = encaps(&KEM, &ek_b).unwrap();
        let (ct_to_a, ss_b_out) = encaps(&KEM, &ek_a).unwrap();
        let ss_a_in = decaps(&KEM, &dk_a, &ct_to_a).unwrap();
        let ss_b_in = decaps(&KEM, &dk_b, &ct_to_b).unwrap();
        // The aead2 pair as each end holds it: A's tx is B's rx.
        let (v2_a, v2_b) = (([1u8; 32], [2u8; 32]), ([2u8; 32], [1u8; 32]));
        let (tx_a, rx_a) = aead3_mix(a, b, &v2_a, &ek_a, &ek_b, &ct_to_a, &ct_to_b, &ss_a_in, &ss_a_out);
        let (tx_b, rx_b) = aead3_mix(b, a, &v2_b, &ek_b, &ek_a, &ct_to_b, &ct_to_a, &ss_b_in, &ss_b_out);
        assert_eq!(tx_a, rx_b);
        assert_eq!(rx_a, tx_b);
        assert_ne!(tx_a, rx_a);
        assert_ne!(tx_a, v2_a.0, "the ML-KEM secrets change the key");
        // A ciphertext altered in transit leaves the two ends with different keys.
        let mut bad = ct_to_b.clone();
        bad[0] ^= 1;
        let ss_bad = decaps(&KEM, &dk_b, &bad).unwrap();
        let (tx_b2, rx_b2) = aead3_mix(b, a, &v2_b, &ek_b, &ek_a, &bad, &ct_to_a, &ss_bad, &ss_b_out);
        assert_ne!(tx_a, rx_b2);
        assert_ne!(rx_a, tx_b2);
        // A malformed key is refused, not encapsulated to.
        assert!(encaps(&KEM, &vec![0xffu8; KEM.ek_len()]).is_err());
        assert!(encaps(&KEM, &ek_a[..100]).is_err());
    }

    #[test]
    fn aead3_rounds_ignore_stale_messages_and_need_the_offer() {
        let (con, _server) = fixture();
        {
            let mut st = con.aead.lock().unwrap();
            st.my_epoch = 11;
            st.peer_epoch = 22;
        }
        let (ek, _dk) = flowlang::mlkem::keygen(&KEM);
        // Stale rounds change nothing and send nothing.
        assert!(con.aead3_offer(21, 11, &[9u8; 32], &ek));
        assert!(con.aead3_accept(22, 10, &vec![0u8; KEM.ct_len()]));
        assert!(con.aead.lock().unwrap().my_eph.is_none());
        // A ciphertext before the far end's key cannot complete the round.
        assert!(!con.aead3_accept(22, 11, &vec![0u8; KEM.ct_len()]));
        // A malformed ML-KEM key fails the round.
        assert!(!con.aead3_offer(22, 11, &[9u8; 32], &vec![0xffu8; KEM.ek_len()]));
        // A good offer: our own keys are made, the answer is recorded once.
        assert!(con.aead3_offer(22, 11, &[9u8; 32], &ek));
        {
            let st = con.aead.lock().unwrap();
            assert!(st.my_eph.is_some() && st.my_kem.is_some() && st.peer_kem.is_some());
            assert!(st.tx.is_none() && !st.pq);
        }
        let first = con.aead.lock().unwrap().peer_kem.clone().unwrap().2;
        assert!(con.aead3_offer(22, 11, &[9u8; 32], &ek));
        assert_eq!(con.aead.lock().unwrap().peer_kem.clone().unwrap().2, first, "a repeated offer is ignored");
        con.aead_reset();
        let st = con.aead.lock().unwrap();
        assert!(st.my_kem.is_none() && st.peer_kem.is_none() && !st.pq);
    }

    #[test]
    fn link_key_agrees_from_both_ends() {
        use crate::peer::peer::connect_back::link_key;
        let (a, b) = ("3ef9632a-6b6a-4aab-b408-1c55a34cd2a5", "63f340aa-c8ad-4112-8810-4bd31ecaac71");
        // Link X: A's epoch 7, B's epoch 9. Link Y: A's epoch 3, B's epoch 20.
        let x_a = link_key(a, b, 7, 9).unwrap();
        let x_b = link_key(b, a, 9, 7).unwrap();
        assert_eq!(x_a, x_b);
        let y_a = link_key(a, b, 3, 20).unwrap();
        let y_b = link_key(b, a, 20, 3).unwrap();
        assert_eq!(y_a, y_b);
        // Both ends rank the two links identically, so they keep the same one.
        assert_eq!(x_a < y_a, x_b < y_b);
        // Unknown round ids, or a link to ourselves, give no key.
        assert!(link_key(a, b, 0, 9).is_none());
        assert!(link_key(a, b, 7, 0).is_none());
        assert!(link_key(a, a, 7, 9).is_none());
    }

    #[test]
    fn newest_live_connection_is_selected() {
        let (a, _sa) = fixture();
        let (b, _sb) = fixture();
        assert!(a.alive.load(AtomicOrdering::SeqCst));
        a.last_read.store(time()-5000,AtomicOrdering::SeqCst);
        b.last_read.store(time(),AtomicOrdering::SeqCst);
        assert!(b.last_contact() > a.last_contact());
    }

}
