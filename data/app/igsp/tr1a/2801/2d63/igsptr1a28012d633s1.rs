let mut o = DataObject::new();
o.put_boolean("built_in", cfg!(feature = "https"));
o.put_boolean("loaded", loaded());
o