use ndata::dataobject::DataObject;
use crate::dev::dev::fetch_lib::fetch;
use crate::dev::dev::activate_lib::activate_lib;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["uuid", "lib"], || {
        let arg_0: String = o.get_string("uuid");
        let arg_1: String = o.get_string("lib");
        install_lib(arg_0, arg_1)
    })
}

pub fn install_lib(uuid: String, lib: String) -> bool {
    // Download, verify and install the package (data/<lib>, runtime/<app>, the
    // package record) - the half shared with dev.dev.fetch_lib. generate is
    // false because activate_lib generates the Rust itself and skips the
    // compile when the generated source already matches the store.
    let f = fetch(uuid, lib.to_owned(), false);
    if f.try_get_string("status").unwrap_or_default() == "err" { panic!("{}", f.try_get_string("msg").unwrap_or_default()); }

    // Shared activation (dev.dev.activate_lib): a static library rebuilds in
    // place; an FFI library gets its crate manifest mended, its crate built
    // and hot-loaded. A 'RESTART' answer means one restart is needed - the
    // true return signals that, and the caller must surface it to the user.
    let r = activate_lib(lib.to_owned());
    if r.starts_with("ERROR") { panic!("{}", activation_failure(&lib, &r)); }
    println!("{}", r);
    r.starts_with("RESTART")
}

// What a failed install says when activating the library failed. Activating
// an FFI library builds its crate on this device, and cargo downloads the
// crates it needs (crates.io) on the first build. On a device without
// internet that download fails: say so in plain words. Cargo's own report
// goes to the log. Any other failure is passed on as it is.
pub fn activation_failure(lib: &str, report: &str) -> String {
    if build_needs_network(report) {
        println!("{}", report);
        return format!("library {} has code that must be built on this device, and the first build needs an internet connection to download the Rust packages it uses. Connect to the internet and try again.", lib);
    }
    report.to_string()
}

// True when a cargo report says it could not fetch what the build needs
// (registry index, crate, git dependency) because the network failed.
pub fn build_needs_network(report: &str) -> bool {
    let r = report.to_lowercase();
    let fetching = [
        "failed to download", "failed to get `", "unable to update registry", "failed to update registry",
        "failed to fetch", "failed to load source for dependency", "failed to query replaced source registry",
    ].iter().any(|p| r.contains(p));
    let network = [
        "could not resolve host", "couldn't resolve host", "failed to resolve address", "could not connect to server",
        "couldn't connect to server", "failed to connect to", "connection refused", "network is unreachable",
        "timed out", "spurious network error",
    ].iter().any(|p| r.contains(p));
    fetching && network
}
