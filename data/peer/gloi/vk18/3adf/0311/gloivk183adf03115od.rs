let system = DataStore::globals().get_object("system");
if system.has("session_pubkey"){
  // Temp key pair for initial exchange
  let my_session_public: [u8; 32] = system.get_bytes("session_pubkey").get_data().try_into().unwrap();
  //let my_session_public = PublicKey::from(my_session_public);
  //let my_session_public = my_session_public.as_bytes();

  let mut buf = Vec::new();
  buf.push(0);
  buf.extend_from_slice(&my_session_public);
  let socket_address = ipaddr+":"+&port.to_string();
  //let _x = UDPCON.get().write().unwrap().send_to(&buf, socket_address).unwrap();
  // A send can fail for ordinary reasons (an IPv6 target on an IPv4-only
  // socket, an unreachable network); that is a failed attempt, never a panic.
  if let Err(e) = UDPCON.lock().send_to(&buf, &socket_address) {
    println!("P2P UDP HELO to {} failed: {}", socket_address, e);
  }
}
DataObject::new()