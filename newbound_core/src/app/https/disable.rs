#![allow(unused_imports)]
use ndata::dataobject::DataObject;
use crate::app::https::status::{view};
use crate::app::https::renew::{set_state};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        disable()
    })
}

pub fn disable() -> DataObject {
set_state(|o| { o.put_boolean("enabled", false); o.put_string("status", "off"); });
#[cfg(feature = "https")]
crate::app::https::listener::unload();
view()

}
