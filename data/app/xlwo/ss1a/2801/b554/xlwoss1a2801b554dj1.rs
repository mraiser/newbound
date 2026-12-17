set_state(|o| { o.put_boolean("enabled", false); o.put_string("status", "off"); });
#[cfg(feature = "https")]
crate::app::https::listener::unload();
view()
