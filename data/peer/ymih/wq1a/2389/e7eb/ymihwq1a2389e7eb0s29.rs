let user = match get_user(&uuid) {
  Some(u) => u,
  None => { let mut o = DataObject::new(); o.put_string("status", "err"); o.put_string("msg", "No such peer"); return o; },
};
let con = match mode.to_lowercase().as_str() {
  "tcp" => get_tcp(user.clone()),
  "udp" => get_udp(user.clone()),
  "relay" => get_relay(user.clone()),
  _ => get_best(user.clone()),
};
match con {
  Some(con) if con.is_alive() => exec_over(con, &user, &uuid, &app, &cmd, params),
  _ => {
    let mut o = DataObject::new();
    o.put_string("status", "err");
    o.put_string("msg", &format!("No live {} connection to peer", if mode == "" { "best".to_string() } else { mode.to_uppercase() }));
    o
  }
}