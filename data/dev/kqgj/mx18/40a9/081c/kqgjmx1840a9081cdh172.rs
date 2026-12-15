    // Download, verify and install the package (data/<lib>, runtime/<app>, the
    // package record) - the half shared with dev.dev.fetch_lib. generate is
    // false because activate_lib generates the Rust itself and skips the
    // compile when the generated source already matches the store.
    let _f = fetch(uuid, lib.to_owned(), false);

    // Shared activation (dev.dev.activate_lib): a static library rebuilds in
    // place; an FFI library gets its crate manifest mended, its crate built
    // and hot-loaded. A 'RESTART' answer means one restart is needed - the
    // true return signals that, and the caller must surface it to the user.
    let r = activate_lib(lib.to_owned());
    if r.starts_with("ERROR") { panic!("{}", r); }
    println!("{}", r);
    r.starts_with("RESTART")