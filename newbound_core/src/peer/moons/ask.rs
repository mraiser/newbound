use ndata::dataobject::DataObject;
use crate::peer::moons::kinds::*;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid"], || {
        let arg_0: String = o.get_string("uuid");
        ask(arg_0)
    })
}

pub fn ask(uuid: String) -> DataObject {
// Asks one peer for every peer-scope moon installed here, in one answer:
// {<moon id>: {state, show?, n?, badge?, mark?, lines?}}. Each provider is called on that
// peer with EMPTY parameters, one after another; the far side's own Security decides.
// Not a proxy: lib and command come from this device's installed moons only.
let kinds: Vec<DataObject> = moon_kinds().into_iter().filter(|k| k.get_string("scope") == "peer").collect();
let online = uuid.len() == 36 && match crate::security::security::init::get_user(&uuid) {
  Some(u) => crate::peer::peer::peers::user_to_peer(u, uuid.clone()).get_boolean("connected"),
  None => false,
};
let mut out = DataObject::new();
let mut gone = !online;
for k in kinds {
  let st = if gone {
    let mut o = DataObject::new(); o.put_string("state", "offline"); o
  } else {
    let r = crate::peer::service::exec::exec(uuid.clone(), k.get_string("lib"), k.get_string("cmd"), DataObject::new());
    let s = reply_state(&r);
    // A link that failed or timed out: don't try the rest this round.
    if s.get_string("state") == "offline" { gone = true; }
    s
  };
  out.put_object(&k.get_string("moon"), st);
}
reply_obj(out)

}
