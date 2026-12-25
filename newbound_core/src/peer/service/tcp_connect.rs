use ndata::dataobject::DataObject;
use std::net::TcpStream;
use std::thread;
use crate::peer::service::listen::handshake;
use crate::peer::service::listen::handle_connection;
use crate::peer::service::listen::P2PStream;
use std::sync::Arc;
use std::sync::Mutex;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid", "ipaddr", "port"], || {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("ipaddr");
        let arg_2: i64 = o.get_int("port");
        tcp_connect(arg_0, arg_1, arg_2)
    })
}

pub fn tcp_connect(uuid: String, ipaddr: String, port: i64) -> bool {
use std::net::ToSocketAddrs;
if port < 1 || port > 65535 { return false; }
// Resolve first (hostnames, IPv4 and bare IPv6 literals), then try each
// resolved address with the 10 s connect timeout.
let addrs = match (ipaddr.trim(), port as u16).to_socket_addrs() {
  Ok(addrs) => addrs,
  Err(_) => return false,
};
let mut stream: std::io::Result<TcpStream> = Err(std::io::Error::new(std::io::ErrorKind::NotFound, "no address resolved"));
for addr in addrs {
  stream = TcpStream::connect_timeout(&addr, std::time::Duration::from_secs(10));
  if stream.is_ok() { break; }
}
if stream.is_ok() {
  let stream = stream.unwrap();
  let _ = stream.set_nodelay(true);
  let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(30)));
  let _ = stream.set_write_timeout(Some(std::time::Duration::from_secs(15)));
  let mut stream = P2PStream::Tcp(Arc::new(stream), Arc::new(Mutex::new(())));
  let con = handshake(&mut stream, Some(uuid));
  if con.is_some() {
    thread::spawn(move || {
      let (conid, con) = con.unwrap();
      handle_connection(conid, con);
    });
    return true;
  }
}
false
}
