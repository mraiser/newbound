#![allow(non_camel_case_types, unused_variables, unused_imports, dead_code)]
pub use ::ndata::dataobject::DataObject;
pub use ::ndata::dataarray::DataArray;
pub use ::ndata::databytes::DataBytes;
pub use ::ndata::data::Data;

pub mod app {
    pub mod api {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod app {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn apps() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ynjjnl182f0c30c2ej26bb", d).get_array("a")
        }

        pub fn asset(nn_path: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            ::flowlang::rustcmd::RustCmd::call("hxusrn182ebab0fc8o1102", d).get_string("a")
        }

        pub fn assets(lib: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("uirppm183059f5a37z1b0c", d).get_array("a")
        }

        pub fn delete(lib: String, id: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("mhnrjq18347bcd5f7t27", d).get_string("a")
        }

        pub fn deletelib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("hkgorn1834268eb07k1406", d).get_string("a")
        }

        pub fn deviceid() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jypyqw1836795f8fbn2", d).get_string("a")
        }

        pub fn eventoff(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("xrysgt18350cb35cet3", d).get_string("a")
        }

        pub fn eventon(id: String, app: String, event: String, cmdlib: String, cmdid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("app", &app);
            d.put_string("event", &event);
            d.put_string("cmdlib", &cmdlib);
            d.put_string("cmdid", &cmdid);
            ::flowlang::rustcmd::RustCmd::call("wlnoru18350ecc36cr4", d).get_string("a")
        }

        pub fn events(app: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("app", &app);
            ::flowlang::rustcmd::RustCmd::call("spumvi1834c2cf1e6t2", d).get_array("a")
        }

        pub fn exec(lib: String, id: String, args: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_object("args", args);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("thoxjp182ee8eaebdt225", d).get_object("a")
        }

        pub fn jsapi(nn_path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            ::flowlang::rustcmd::RustCmd::call("zmzwjn182ee9c7f0ar314", d).get_object("a")
        }

        pub fn libs() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtnluk1834262fb3fl137e", d).get_array("a")
        }

        pub fn login(user: String, pass: String, nn_sessionid: String, nn_headers: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("user", &user);
            d.put_string("pass", &pass);
            d.put_string("nn_sessionid", &nn_sessionid);
            d.set_property("nn_headers", nn_headers);
            ::flowlang::rustcmd::RustCmd::call("ztizvj182ee99186cp2d2", d).get_object("a")
        }

        pub fn newlib(lib: String, readers: DataArray, writers: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_array("readers", readers);
            d.put_array("writers", writers);
            ::flowlang::rustcmd::RustCmd::call("stskpj183421d8115xd3f", d).get_string("a")
        }

        pub fn read(lib: String, id: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nyzimq182eabf7339p7c5", d).get_object("a")
        }

        pub fn settings(settings: Data) -> DataObject {
            let mut d = DataObject::new();
            d.set_property("settings", settings);
            ::flowlang::rustcmd::RustCmd::call("knhvsn182f9997b1dxd04", d).get_object("a")
        }

        pub fn spawn(lib: String, ctl: String, cmd: String, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("tvigvw19268109f0fg2a60", d).get_object("a")
        }

        pub fn timeroff(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("hompli1835678a4efz2", d).get_string("a")
        }

        pub fn timeron(id: String, data: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("spjvvp183568021f1o2", d).get_string("a")
        }

        pub fn uninstall(app: String) -> String {
            let mut d = DataObject::new();
            d.put_string("app", &app);
            ::flowlang::rustcmd::RustCmd::call("gttrqg18303bc96c9w898", d).get_string("a")
        }

        pub fn unique_session_id() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ynpmir183479da2b9r25f8", d).get_string("a")
        }

        pub fn write(lib: String, id: Data, data: DataObject, readers: Data, writers: Data, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.set_property("id", id);
            d.put_object("data", data);
            d.set_property("readers", readers);
            d.set_property("writers", writers);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("yjjxqk18303e75f8atb5a", d).get_object("a")
        }

        pub fn alerts_moon() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tjqsjk1a2b31582b7p1", d).get_object("a")
        }

        pub fn theme(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("yvzzqq1a2b9e035fap1", d).get_object("a")
        }

        pub fn set_theme(theme: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("theme", &theme);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("tjgrop1a2b9e055cao1", d).get_object("a")
        }

        pub fn logout(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("owihoq1a2bb339d35t1", d).get_object("a")
        }

        pub fn header_addons(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("pyjkrt1a2c617e7ebl1", d).get_object("a")
        }

        pub fn set_look(themes: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("themes", &themes);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("mnnwpn1a2c8ffb3f9z1", d).get_object("a")
        }

        pub fn notices() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hyritv1a2c8e3310cs1", d).get_object("a")
        }

        pub fn home(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("tmzlxq1a2c9adbc47h1", d).get_object("a")
        }

        pub fn set_home(part: String, value: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("part", &part);
            d.put_string("value", &value);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("hhjjou1a2c9adbc6bu1", d).get_object("a")
        }

        pub fn seen(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ixizkl1a2ca10299en1", d).get_object("a")
        }

        pub fn set_seen(keys: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("keys", &keys);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("qjtkhh1a2ca108178g1", d).get_object("a")
        }

    }
    pub mod appcard {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod appinfo {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod dial {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod list {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod list_item {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod login {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod service {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn init() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mjkrmm183e1fdb2d2r8", d).get_string("a")
        }

        pub fn test_path_traversal() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ixvtqm1a1ee719698y4", d).get_object("a")
        }

        pub fn test_cross_site() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ruznnu1a2b8620d34z7", d).get_object("a")
        }

    }
    pub mod shape {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod ui {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod ui_reference {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod util {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn hash(file: String) -> String {
            let mut d = DataObject::new();
            d.put_string("file", &file);
            ::flowlang::rustcmd::RustCmd::call("kgkxpw183664f5554q4", d).get_string("a")
        }

        pub fn init() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("thtpku18366290644p4", d).get_string("a")
        }

        pub fn zip(srcdir: String, destfile: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("srcdir", &srcdir);
            d.put_string("destfile", &destfile);
            ::flowlang::rustcmd::RustCmd::call("guuqrj1836147b650zd", d).get_boolean("a")
        }

    }
    pub mod sceneexpr {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenetokens {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenedoc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod sceneproject {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod tokens {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod webgl {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod home {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenehost {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod alerts {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn kinds() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zjuuxj1a27a0b4e0en1", d).get_object("a")
        }

        pub fn set_kind(kind: String, on: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("kind", &kind);
            d.set_property("on", on);
            ::flowlang::rustcmd::RustCmd::call("xioljq1a27a0b79abv1", d).get_object("a")
        }

        pub fn notify(alert: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("alert", alert);
            ::flowlang::rustcmd::RustCmd::call("vrvnru1a27a0b8cc1y1", d).get_object("a")
        }

        pub fn on_notify(alert: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("alert", alert);
            ::flowlang::rustcmd::RustCmd::call("jpspsh1a27a0b9fc3x1", d).get_object("a")
        }

        pub fn since(seq: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("seq", seq);
            ::flowlang::rustcmd::RustCmd::call("vxqhmm1a27a0bb302o1", d).get_object("a")
        }

        pub fn away(seq: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("seq", seq);
            ::flowlang::rustcmd::RustCmd::call("mmsqru1a27a0bc660o1", d).get_object("a")
        }

        pub fn list() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("znuimi1a290ed7564j1", d).get_object("a")
        }

        pub fn read(seqs: Data) -> DataObject {
            let mut d = DataObject::new();
            d.set_property("seqs", seqs);
            ::flowlang::rustcmd::RustCmd::call("jsnkgx1a290ed8a6bn1", d).get_object("a")
        }

        pub fn remove(seqs: Data, app: Data) -> DataObject {
            let mut d = DataObject::new();
            d.set_property("seqs", seqs);
            d.set_property("app", app);
            ::flowlang::rustcmd::RustCmd::call("khphnx1a290ed9e86w1", d).get_object("a")
        }

    }
    pub mod https {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn listener() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("igsptr1a28012d633s1", d).get_object("a")
        }

        pub fn renew() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hmwstz1a280189cddp1", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xxwiqs1a2801b2c31q1", d).get_object("a")
        }

        pub fn enable() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gkwiyv1a2801b402fn1", d).get_object("a")
        }

        pub fn disable() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xlwoss1a2801b554dj1", d).get_object("a")
        }

        pub fn check() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nzpwtn1a2801b693fg1", d).get_object("a")
        }

        pub fn secure_url(host: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("host", &host);
            ::flowlang::rustcmd::RustCmd::call("homhwj1a2801b7c99j1", d).get_object("a")
        }

    }
    pub mod header {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod graphite {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod half_light {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod system {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod themes {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

pub mod dev {
    pub mod dev {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn check(lib: String, ctl: String, cmd: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("gsxkwg184e3fc96f9s2e1", d).get_string("a")
        }

        pub fn compile(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("gjssly1834862d5acg37d9", d).get_object("a")
        }

        pub fn compile_rust() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mhxogz1858786d9e1scf", d).get_string("a")
        }

        pub fn install_lib(uuid: String, lib: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("kqgjmx1840a9081cdh172", d).get_boolean("a")
        }

        pub fn lib_archive(lib: String, version: i64) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_int("version", version);
            ::flowlang::rustcmd::RustCmd::call("uykmrm183dbd15cdeu7b", d).get_string("a")
        }

        pub fn lib_info(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("knwozu1840a764abcu135", d).get_object("a")
        }

        pub fn rebuild_lib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("yypums1847731c7fap5", d).get_string("a")
        }

        pub fn activate_lib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("lrgoyo19fe9049accu1", d).get_string("a")
        }

        pub fn crate_versions() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wysojo1a052c43c59ha", d).get_object("a")
        }

        pub fn update_crates(flowlang: String, ndata: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("flowlang", &flowlang);
            d.put_string("ndata", &ndata);
            ::flowlang::rustcmd::RustCmd::call("mzhpqp1a052c4c270sc", d).get_object("a")
        }

        pub fn update_crates_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nxnqxj1a052c503b6ke", d).get_object("a")
        }

        pub fn restart_instance() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zosxwm1a052c55690j10", d).get_string("a")
        }

        pub fn hard_reset(url: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("lwnwig1a052f17ecdt4", d).get_object("a")
        }

        pub fn materialize_apps(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("xoxqhg1a1d58553dcz1", d).get_object("a")
        }

        pub fn refresh_apps(lib: String, apps: DataArray, removed: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_array("apps", apps);
            d.put_array("removed", removed);
            ::flowlang::rustcmd::RustCmd::call("ztrojz1a1fa186c0ex1", d).get_object("a")
        }

        pub fn fetch_lib(uuid: String, lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("upgtwj1a24327c7c7n1", d).get_object("a")
        }

        pub fn activate_libs(libs: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("libs", libs);
            ::flowlang::rustcmd::RustCmd::call("ovuvtu1a24328d6c0w5", d).get_object("a")
        }

        pub fn publish_state(libs: String, detail: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("libs", &libs);
            d.put_boolean("detail", detail);
            ::flowlang::rustcmd::RustCmd::call("tkonqu1a2a33acef7v1", d).get_object("a")
        }

        pub fn dirty_libs(libs: String, refresh: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("libs", &libs);
            d.put_boolean("refresh", refresh);
            ::flowlang::rustcmd::RustCmd::call("vxmxql1a2bddcbb4ay1", d).get_object("a")
        }

        pub fn autostart(action: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("action", &action);
            ::flowlang::rustcmd::RustCmd::call("ljhjot1a2c4188346h1", d).get_object("a")
        }

        pub fn notices() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nuyxxr1a2c8e3320bk5", d).get_object("a")
        }

    }
    pub mod editcommand {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn compile_command(lib: String, control_name: String, cmd_name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_name", &control_name);
            d.put_string("cmd_name", &cmd_name);
            ::flowlang::rustcmd::RustCmd::call("wmjmsm19e30a16655r3439", d).get_object("a")
        }

        pub fn delete_command(lib: String, control_id: String, cmd_id: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("cmd_id", &cmd_id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zjkntl19e309a2635o3426", d).get_string("a")
        }

        pub fn save_command(lib: String, cmd_id: String, lang: String, code: String, imports: String, returntype: String, params: DataArray, desc: String, groups: String, readers: DataArray, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("cmd_id", &cmd_id);
            d.put_string("lang", &lang);
            d.put_string("code", &code);
            d.put_string("imports", &imports);
            d.put_string("returntype", &returntype);
            d.put_array("params", params);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            d.put_array("readers", readers);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("yqvnwh19e30916b04l3410", d).get_string("a")
        }

        pub fn read_command(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("hkhmnw19e55777c46x41", d).get_object("a")
        }

        pub fn lookup_cmd_id(lib: String, ctl: String, cmd: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("vpqniv19e558047aeo59", d).get_string("a")
        }

    }
    pub mod editcontrol {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn add_component(lib: String, control_id: String, component_type: String, name: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("component_type", &component_type);
            d.put_string("name", &name);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ywmyvk19e2d0d215ai2c5b", d).get_object("a")
        }

        pub fn appdata(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("vsxqui18332a86185i159", d).get_object("a")
        }

        pub fn get_control(lib: String, id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("ljxttx19e2c502d8bg2ab1", d).get_object("a")
        }

        pub fn get_publish_context(lib: String, control_id: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lhknos19e2d258cb6w2c94", d).get_object("a")
        }

        pub fn lookup_id(lib: String, name: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("ggkslj19e2c58bb61q2ac8", d).get_string("a")
        }

        pub fn publishapp(data: DataObject) -> DataArray {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("iwvgmq1835bb194ffo8", d).get_array("a")
        }

        pub fn save_control(lib: String, id: String, html: String, css: String, js: String, groups: String, desc: String, readers: DataArray, inline_data: DataObject, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("html", &html);
            d.put_string("css", &css);
            d.put_string("js", &js);
            d.put_string("groups", &groups);
            d.put_string("desc", &desc);
            d.put_array("readers", readers);
            d.put_object("inline_data", inline_data);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uwoygr19e2c6bab55r2af6", d).get_string("a")
        }

    }
    pub mod github {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn import(url: String) -> String {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("nnjgwh189dcdca95fq7c", d).get_string("a")
        }

        pub fn list() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lovuhn189dc981ebch2f", d).get_object("a")
        }

        pub fn update(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("hioqsq19fe7789bcaj1", d).get_string("a")
        }

        pub fn remove(lib: String, delete_repository: bool) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_boolean("delete_repository", delete_repository);
            ::flowlang::rustcmd::RustCmd::call("lumrkn19fe778ea1bu3", d).get_string("a")
        }

    }
    pub mod libsettings {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn get_library_config(id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("gxysqz19721b331c9r54", d).get_object("a")
        }

        pub fn save_library_config(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("wjhsqs19720f20d2ct8d", d).get_object("a")
        }

        pub fn scan_uses(lib: String, skip: String, write: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("skip", &skip);
            d.put_boolean("write", write);
            ::flowlang::rustcmd::RustCmd::call("gwkguy1a28ac11685q3", d).get_object("a")
        }

    }
    pub mod plugins {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_plugins() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zvmhyt19763d3e070i43", d).get_object("a")
        }

        pub fn available() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qhqrkh1a1e0c79732x1", d).get_object("a")
        }

    }
    pub mod ctls {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod sceneeditor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod floweditor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod floweditor3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod editor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod preview {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod libs {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod card {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod jump {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod frame {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod toast {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod session {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowdoc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowproject {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowprims {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowlayout {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod facets {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod code {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_commands(lib: String, ctl: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            ::flowlang::rustcmd::RustCmd::call("ypmryt19ec1558019m1c2c", d).get_array("a")
        }

        pub fn list_controls(lib: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("nhpgow19e9ddf15a2k6", d).get_array("a")
        }

        pub fn list_libraries() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mtjtsw19e9dd5bcefg1de5", d).get_array("a")
        }

        pub fn add_library(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("kqzknr19ec8a3ea32offa", d).get_string("a")
        }

        pub fn upsert_command(lib: String, ctl: String, cmd: String, lang: String, return_type: String, params: DataArray, imports: String, code_body: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("lang", &lang);
            d.put_string("return_type", &return_type);
            d.put_array("params", params);
            d.put_string("imports", &imports);
            d.put_string("code_body", &code_body);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ovwolr19ec8c38800z1047", d).get_object("a")
        }

        pub fn patch_command_body(lib: String, ctl: String, cmd: String, old_snippet: String, new_snippet: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("old_snippet", &old_snippet);
            d.put_string("new_snippet", &new_snippet);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("slvzur19ed5ad5cc7k2c99", d).get_object("a")
        }

        pub fn read_command(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("krpzxz19ed5b4aed9v2cad", d).get_object("a")
        }

        pub fn delete_command(lib: String, ctl: String, cmd: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("xqjpyg19ed5c0337dy2cca", d).get_object("a")
        }

        pub fn search_commands(lib: String, ctl: String, query: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("query", &query);
            ::flowlang::rustcmd::RustCmd::call("shlglp19ed5d11bf9i2cf3", d).get_array("a")
        }

        pub fn invoke_command(lib: String, ctl: String, cmd: String, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("hviwtu19ed5dc7dc5x2d10", d).get_object("a")
        }

        pub fn evaluate_rust(imports: String, code: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("imports", &imports);
            d.put_string("code", &code);
            ::flowlang::rustcmd::RustCmd::call("nwnguj19ee5977c28s1527", d).get_object("a")
        }

        pub fn read_control_facet(lib: String, ctl: String, facet: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("facet", &facet);
            ::flowlang::rustcmd::RustCmd::call("vwswvs19f95a61d29j3943", d).get_object("a")
        }

        pub fn patch_control_facet(lib: String, ctl: String, facet: String, old_snippet: String, new_snippet: String, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("facet", &facet);
            d.put_string("old_snippet", &old_snippet);
            d.put_string("new_snippet", &new_snippet);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uyonls19f95a61d2cp3945", d).get_object("a")
        }

        pub fn list_control_patches(lib: String, ctl: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("zkjqpy19f95a61d2eu3947", d).get_object("a")
        }

        pub fn set_library_meta(lib: String, desc: String, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("ouqqjw19f95a61d2fu3949", d).get_object("a")
        }

        pub fn set_control_meta(lib: String, ctl: String, desc: String, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("trogig19f95a61d30w394b", d).get_object("a")
        }

        pub fn set_command_meta(lib: String, ctl: String, cmd: String, desc: String, groups: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("hlsjpo19f95a61d32q394d", d).get_object("a")
        }

        pub fn list_assets(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("iltsxi19f96bdd724l566d", d).get_object("a")
        }

        pub fn write_asset(lib: String, name: String, content: String, tempfile: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            d.put_string("content", &content);
            d.put_string("tempfile", &tempfile);
            ::flowlang::rustcmd::RustCmd::call("vxxmwl19f96bdd725r566f", d).get_object("a")
        }

        pub fn rename_asset(lib: String, from: String, to: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("from", &from);
            d.put_string("to", &to);
            ::flowlang::rustcmd::RustCmd::call("qosxxk19f96bdd725z5671", d).get_object("a")
        }

        pub fn delete_asset(lib: String, name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("qvipjk19f96bdd726s5673", d).get_object("a")
        }

        pub fn read_flow_body(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("nprqom19f9925517fn789d", d).get_object("a")
        }

        pub fn write_flow_body(lib: String, ctl: String, cmd: String, body: DataObject, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("body", body);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("vksvyz19f99255185j789f", d).get_object("a")
        }

        pub fn set_timer(lib: String, ctl: String, name: String, cmd: String, start: i64, startunit: String, interval: i64, intervalunit: String, repeat: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("cmd", &cmd);
            d.put_int("start", start);
            d.put_string("startunit", &startunit);
            d.put_int("interval", interval);
            d.put_string("intervalunit", &intervalunit);
            d.put_boolean("repeat", repeat);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("kxtnil19f99e8b05bj9cfd", d).get_object("a")
        }

        pub fn remove_timer(lib: String, ctl: String, name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ppjvhg19f99e8b05fv9cff", d).get_object("a")
        }

        pub fn set_event_handler(lib: String, ctl: String, name: String, bot: String, event: String, cmd: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("bot", &bot);
            d.put_string("event", &event);
            d.put_string("cmd", &cmd);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("slwolg19f99e8b060l9d01", d).get_object("a")
        }

        pub fn remove_event_handler(lib: String, ctl: String, name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lyqmyx19f99e8b061q9d03", d).get_object("a")
        }

        pub fn read_control_scene(lib: String, ctl: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            ::flowlang::rustcmd::RustCmd::call("vtynpg19fa345cd8eyb2ff", d).get_object("a")
        }

        pub fn write_control_scene(lib: String, ctl: String, scene: DataObject, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_object("scene", scene);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ltwuws19fa345cd8erb301", d).get_object("a")
        }

        pub fn delete_library(lib: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("juhgqn19faf571a9az1", d).get_object("a")
        }

        pub fn delete_control(lib: String, ctl: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("tjhhxj19faf577471h1", d).get_object("a")
        }

        pub fn move_control(lib: String, ctl: String, to_lib: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("to_lib", &to_lib);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("pyjtgq19fb05aeb0cm1", d).get_object("a")
        }

        pub fn set_meta_identity(displayname: String, organization: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("displayname", &displayname);
            d.put_string("organization", &organization);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("pxilgw19fb08d4430k1", d).get_object("a")
        }

        pub fn get_meta_identity() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lgiozw19fb094fdfau1", d).get_object("a")
        }

        pub fn unpublish_app(lib: String, app: String, remove_runtime: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("app", &app);
            d.put_boolean("remove_runtime", remove_runtime);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ijyuys19fb09ff451g1", d).get_object("a")
        }

        pub fn set_plugin(name: String, target_lib: String, target_ctl: String, plugin_lib: String, plugin_ctl: String, selector: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("target_lib", &target_lib);
            d.put_string("target_ctl", &target_ctl);
            d.put_string("plugin_lib", &plugin_lib);
            d.put_string("plugin_ctl", &plugin_ctl);
            d.put_string("selector", &selector);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("owxtlg19fb3b6cfd6v1", d).get_object("a")
        }

        pub fn remove_plugin(name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("znpnwu19fb3b71711u3", d).get_object("a")
        }

        pub fn set_tags(lib: String, ctl: String, cmd: String, tags: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("tags", &tags);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("vsxqpy19fb84a1ba4m1", d).get_object("a")
        }

        pub fn set_groups(lib: String, ctl: String, cmd: String, groups: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("groups", &groups);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ywwgiq19fb84a4e57h3", d).get_object("a")
        }

        pub fn set_command_imports(lib: String, ctl: String, cmd: String, imports: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("imports", &imports);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("opoush19fbdfbfefbn1", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ioyipx19feee23f1bq1", d).get_object("a")
        }

        pub fn create_control(lib: String, name: String, desc: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            d.put_string("desc", &desc);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("isnhix1a108282fe6n3c", d).get_object("a")
        }

        pub fn find(kind: String, lib: String, ctl: String, cmd: String, name: String, id: String, source_kind: String, query: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("kind", &kind);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("name", &name);
            d.put_string("id", &id);
            d.put_string("source_kind", &source_kind);
            d.put_string("query", &query);
            ::flowlang::rustcmd::RustCmd::call("zhwgvy1a10c906584k214", d).get_object("a")
        }

        pub fn trace_flow(lib: String, ctl: String, cmd: String, args: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("msuuqu1a165e00598r1161", d).get_object("a")
        }

        pub fn check_python(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("tgzgxv1a19e04dfe3g1", d).get_object("a")
        }

        pub fn check_js(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("uuowqh1a1a0efa6baj1", d).get_object("a")
        }

        pub fn patch_journal(op: String, lib: String, ctl: String, to_lib: String, entry: DataObject, limit: i64, dry_run: bool, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("to_lib", &to_lib);
            d.put_object("entry", entry);
            d.put_int("limit", limit);
            d.put_boolean("dry_run", dry_run);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("klvnjy1a1c17d9880h47", d).get_object("a")
        }

        pub fn convert_patch_journals(lib: String, ctl: String, limit: i64, dry_run: bool, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_int("limit", limit);
            d.put_boolean("dry_run", dry_run);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("wtturu1a1c1872c7av89", d).get_object("a")
        }

        pub fn rename_control(lib: String, ctl: String, to: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("to", &to);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("klsgxu1a2c4674b13i1", d).get_object("a")
        }

    }
    pub mod viewctx {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod git {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn gitrun(repo: String, verb: String, args: DataArray, mode: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            d.put_string("mode", &mode);
            ::flowlang::rustcmd::RustCmd::call("nqypsj1a02428c568n8", d).get_object("a")
        }

        pub fn read(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("gnwoym1a02428f099ra", d).get_object("a")
        }

        pub fn write(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("qxjlkg1a024290af0wc", d).get_object("a")
        }

        pub fn remote_op(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("kjjhrz1a0242924e2ke", d).get_object("a")
        }

        pub fn set_repo(name: String, path: String, origin: String, role: String, autocommit: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("path", &path);
            d.put_string("origin", &origin);
            d.put_string("role", &role);
            d.put_boolean("autocommit", autocommit);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ztnxkn1a0242976cdh10", d).get_object("a")
        }

        pub fn remove_repo(name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ohzpil1a02429afb3x12", d).get_object("a")
        }

        pub fn repos() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qnmlxy1a02429d988k14", d).get_object("a")
        }

        pub fn autocommit_sweep() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xlqhrg1a02521633dv7", d).get_object("a")
        }

        pub fn merge_to_master(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("rwuprt1a05cfd1d26o118", d).get_object("a")
        }

        pub fn abandon_branch(repo: String, branch: String, discard: bool, delete_remote: bool, next_branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            d.put_boolean("discard", discard);
            d.put_boolean("delete_remote", delete_remote);
            d.put_string("next_branch", &next_branch);
            ::flowlang::rustcmd::RustCmd::call("hgoiwu1a05cfe25f6g11c", d).get_object("a")
        }

        pub fn set_autocommit(name: String, autocommit: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("autocommit", autocommit);
            ::flowlang::rustcmd::RustCmd::call("hzykqu1a05d00c1a3r124", d).get_object("a")
        }

        pub fn store_status(repo: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            ::flowlang::rustcmd::RustCmd::call("olzqvh1a05d34239fp1", d).get_object("a")
        }

        pub fn commit_unit(repo: String, lib: String, ctl: String, message: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("message", &message);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("rgkipv1a05d34ad79m3", d).get_object("a")
        }

        pub fn repo_state(repo: String, fetch: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_boolean("fetch", fetch);
            ::flowlang::rustcmd::RustCmd::call("uptjzh1a0733cce74r7", d).get_object("a")
        }

        pub fn start_branch(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("ymlwwx1a0733d3513t9", d).get_object("a")
        }

        pub fn update_from_master(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("wrwzmq1a0733d8548hb", d).get_object("a")
        }

        pub fn carry_branch(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("ljkngp1a0740a1c47j1", d).get_object("a")
        }

        pub fn untrack_generated(repo: String, message: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("message", &message);
            ::flowlang::rustcmd::RustCmd::call("slhoyo1a0740a96d8s3", d).get_object("a")
        }

        pub fn commit_paths(repo: String, paths: DataArray, message: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_array("paths", paths);
            d.put_string("message", &message);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("syixmu1a1c65a566fh1", d).get_object("a")
        }

        pub fn after_update(repo: String, old_head: String, new_head: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("old_head", &old_head);
            d.put_string("new_head", &new_head);
            ::flowlang::rustcmd::RustCmd::call("gjymhm1a1fa195533h4", d).get_object("a")
        }

        pub fn overlay(op: String, repo: String, lib: String, entry: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("repo", &repo);
            d.put_string("lib", &lib);
            d.put_object("entry", entry);
            ::flowlang::rustcmd::RustCmd::call("ktslky1a1fba9bd72u1", d).get_object("a")
        }

        pub fn local_only(op: String, repo: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("repo", &repo);
            ::flowlang::rustcmd::RustCmd::call("hjzvoy1a27fa6fe35z1", d).get_object("a")
        }

    }
    pub mod flownode {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowspike {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowview3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowedit3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowtoken {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowstep {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn step(state: DataObject, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("state", state);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("kwjhgp1a16a026788s1c8", d).get_object("a")
        }

        pub fn run(body: DataObject, args: DataObject, policy: String, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_string("policy", &policy);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("qktspz1a16a0b52e9u214", d).get_object("a")
        }

        pub fn validate(body: DataObject, args: DataObject, events: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_array("events", events);
            ::flowlang::rustcmd::RustCmd::call("phmyms1a16a0b6cbfw216", d).get_object("a")
        }

        pub fn parity(lib: String, ctl: String, cmd: String, args: DataObject, presets: DataObject, policy: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_object("presets", presets);
            d.put_string("policy", &policy);
            ::flowlang::rustcmd::RustCmd::call("uzuhpw1a16a0b877fz218", d).get_object("a")
        }

        pub fn drive(state: DataObject, mode: String, pick: DataObject, target: DataObject, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("state", state);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            d.put_object("target", target);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("iijpnu1a16a2cc451mc1", d).get_object("a")
        }

        pub fn debug_reap() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xuyiro1a16a466259h99", d).get_object("a")
        }

        pub fn debug_stop(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("lojxro1a16a467d30i9b", d).get_object("a")
        }

        pub fn debug_set_breakpoints(session: String, list: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_array("list", list);
            ::flowlang::rustcmd::RustCmd::call("lyxgmp1a16a4698d4x9d", d).get_object("a")
        }

        pub fn debug_step(session: String, mode: String, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("wojtzq1a16a46b4bcy9f", d).get_object("a")
        }

        pub fn debug_state(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("tgoxzr1a16a46d1d9ja2", d).get_object("a")
        }

        pub fn debug_start(lib: String, ctl: String, cmd: String, body: DataObject, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("body", body);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("nmmhrq1a16a46ef33ra4", d).get_object("a")
        }

        pub fn run_flow(lib: String, ctl: String, cmd: String, args: DataObject, events: i64, budget: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_int("events", events);
            d.put_int("budget", budget);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zixhvt1a1921dffe4of5", d).get_object("a")
        }

    }
    pub mod flowdebug {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod search {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn index(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("liktqq1a1d0627555v2", d).get_object("a")
        }

        pub fn query(lib: String, ctl: String, kinds: String, query: String, limit: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("kinds", &kinds);
            d.put_string("query", &query);
            d.put_int("limit", limit);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("rmyhtz1a1d062caa1m4", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xxnqrs1a1d063005aq6", d).get_object("a")
        }

    }
    pub mod deploy {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn plan(target: String, from: String, to: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("from", &from);
            d.put_string("to", &to);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("kkyuvm1a2a999361el86", d).get_object("a")
        }

        pub fn start(target: String, from: String, to: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("from", &from);
            d.put_string("to", &to);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("nzysoq1a2a99a7cc4o8b", d).get_object("a")
        }

        pub fn save_target(target: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("target", target);
            ::flowlang::rustcmd::RustCmd::call("ixgrlq1a2a99a9d78m8f", d).get_object("a")
        }

        pub fn status(job: String, offset: i64, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("job", &job);
            d.put_int("offset", offset);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("nlqpwj1a2a99b1b01k93", d).get_object("a")
        }

        pub fn cancel(job: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("job", &job);
            ::flowlang::rustcmd::RustCmd::call("ihprkq1a2a99b3870h96", d).get_object("a")
        }

        pub fn list_targets() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zzsulg1a2a99b56c8l99", d).get_object("a")
        }

        pub fn list_jobs(target: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            ::flowlang::rustcmd::RustCmd::call("itxkzs1a2a99b74cdz9d", d).get_object("a")
        }

        pub fn preflight(target: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            ::flowlang::rustcmd::RustCmd::call("igooiy1a2a99ccd50ia2", d).get_object("a")
        }

        pub fn delete_target(name: String, jobs: bool, build: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("jobs", jobs);
            d.put_boolean("build", build);
            ::flowlang::rustcmd::RustCmd::call("ihrqvk1a2aab99744s4d", d).get_object("a")
        }

        pub fn import_path(target: String, into: String, from: String, to: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("from", &from);
            d.put_string("to", &to);
            ::flowlang::rustcmd::RustCmd::call("tyzmqq1a2ad3b7340i5e0", d).get_object("a")
        }

        pub fn patch_file(target: String, into: String, path: String, old_snippet: String, new_snippet: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("path", &path);
            d.put_string("old_snippet", &old_snippet);
            d.put_string("new_snippet", &new_snippet);
            ::flowlang::rustcmd::RustCmd::call("mxosgx1a2ad3b9110v5e4", d).get_object("a")
        }

        pub fn drift(target: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            ::flowlang::rustcmd::RustCmd::call("olzptk1a2adee20aci775", d).get_object("a")
        }

        pub fn list_files(target: String, into: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            ::flowlang::rustcmd::RustCmd::call("npzksx1a2b8309cacp698", d).get_object("a")
        }

        pub fn read_file(target: String, into: String, path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("szktjs1a2b830bfdfn69b", d).get_object("a")
        }

        pub fn write_file(target: String, into: String, path: String, content: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("path", &path);
            d.put_string("content", &content);
            ::flowlang::rustcmd::RustCmd::call("strrwy1a2b830e0d7n69f", d).get_object("a")
        }

        pub fn delete_file(target: String, into: String, path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("ivsptk1a2b831014eo6a2", d).get_object("a")
        }

        pub fn get_target(name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("jvivrq1a2b8312194z6a5", d).get_object("a")
        }

        pub fn check_target(target: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("target", target);
            ::flowlang::rustcmd::RustCmd::call("himory1a2b8314262u6a8", d).get_object("a")
        }

        pub fn list_libs() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nipjrs1a2ba2e2ee0w25", d).get_object("a")
        }

        pub fn duplicate_target(name: String, new_name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("new_name", &new_name);
            ::flowlang::rustcmd::RustCmd::call("trivsh1a2ba2e4e39m29", d).get_object("a")
        }

        pub fn list_history(target: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            ::flowlang::rustcmd::RustCmd::call("giilnu1a2ba3c4aa0j1d", d).get_object("a")
        }

        pub fn restore_history(target: String, id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("nkrvgj1a2ba3c711ft20", d).get_object("a")
        }

        pub fn diff_file(target: String, into: String, path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("target", &target);
            d.put_string("into", &into);
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("vzrvsx1a2ba3c9775i24", d).get_object("a")
        }

        pub fn rename_target(name: String, new_name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("new_name", &new_name);
            ::flowlang::rustcmd::RustCmd::call("rjmsgh1a2ba3cbd5cy27", d).get_object("a")
        }

    }
    pub mod signature {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

pub mod peer {
    pub mod headsup {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod peer {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn discovery() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mlrhvx183e6eabd19xb4", d).get_object("a")
        }

        pub fn info(nn_sessionid: String, uuid: Data, salt: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            d.set_property("uuid", uuid);
            d.set_property("salt", salt);
            ::flowlang::rustcmd::RustCmd::call("tkwkml18390d46728m8", d).get_object("a")
        }

        pub fn local(request: DataObject, nn_session: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("request", request);
            d.put_object("nn_session", nn_session);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nylhvq183f6b61e43oc2", d).get_object("a")
        }

        pub fn peers() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ywokvt1838c110d92l8", d).get_array("a")
        }

        pub fn remote(nn_path: String, nn_params: DataObject, nn_headers: DataObject) -> DataBytes {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            d.put_object("nn_params", nn_params);
            d.put_object("nn_headers", nn_headers);
            ::flowlang::rustcmd::RustCmd::call("txnvil183f6ffdf58w1d", d).get_bytes("a")
        }

        pub fn peer_key(uuid: String, action: String, publickey: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("action", &action);
            d.put_string("publickey", &publickey);
            ::flowlang::rustcmd::RustCmd::call("xsjxyj1a1f8e3c8bej1", d).get_object("a")
        }

        pub fn connect_back(addresses: DataArray, port: i64, nn_session: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("addresses", addresses);
            d.put_int("port", port);
            d.put_object("nn_session", nn_session);
            ::flowlang::rustcmd::RustCmd::call("ihhmto1a23bf18a31j3f", d).get_object("a")
        }

        pub fn watch_links() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("shxjgz1a27ecd63dfr1", d).get_string("a")
        }

        pub fn public_address(refresh: Data) -> DataObject {
            let mut d = DataObject::new();
            d.set_property("refresh", refresh);
            ::flowlang::rustcmd::RustCmd::call("sqhhvg1a280005411o1", d).get_object("a")
        }

        pub fn connect(uuid: String, targets: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.set_property("targets", targets);
            ::flowlang::rustcmd::RustCmd::call("rtwygl1a280045792z1", d).get_object("a")
        }

        pub fn tiles() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rnrlzm1a2aacc38ads29", d).get_object("a")
        }

        pub fn notices() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gnuurp1a2c8893e69pb", d).get_object("a")
        }

    }
    pub mod peer_model {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod reboot {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hygrki1842eac55a9w2a", d).get_object("a")
        }

        pub fn reboot() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jmhvzv1843439faa0i305", d).get_object("a")
        }

    }
    pub mod service {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn close_stream(uuid: String, streamid: i64, write: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("streamid", streamid);
            d.put_boolean("write", write);
            ::flowlang::rustcmd::RustCmd::call("zqxtsm18d3d4ef2b3j101", d).get_object("a")
        }

        pub fn discovery() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtxmqr183e5ff3ef5u82", d).get_string("a")
        }

        pub fn exec(uuid: String, app: String, cmd: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("app", &app);
            d.put_string("cmd", &cmd);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("nmojwg18386b2f0d2n2", d).get_object("a")
        }

        pub fn get_stream(uuid: String, stream_id: i64) -> DataBytes {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("stream_id", stream_id);
            ::flowlang::rustcmd::RustCmd::call("hlmugl188ab38379arb5", d).get_bytes("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("grvupm18379e9a159n8", d).get_object("a")
        }

        pub fn listen(ipaddr: String, port: i64) -> i64 {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("irxuhn18379cef5bcp4", d).get_int("a")
        }

        pub fn listen_udp(ipaddr: String, port: i64) -> i64 {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("rgxowg183ad6b7a12u6", d).get_int("a")
        }

        pub fn maintenance() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rjntml18385b15b5ch0", d).get_string("a")
        }

        pub fn new_stream(uuid: String) -> i64 {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            ::flowlang::rustcmd::RustCmd::call("myuvuz18d36f76d2cg3", d).get_int("a")
        }

        pub fn session_expire(user: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("user", user);
            ::flowlang::rustcmd::RustCmd::call("lvvzvn183bd066566j4", d).get_object("a")
        }

        pub fn stream_write(uuid: String, stream_id: i64, data: DataBytes) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("stream_id", stream_id);
            d.put_bytes("data", data);
            ::flowlang::rustcmd::RustCmd::call("pmumpq18d39a2594cp3", d).get_boolean("a")
        }

        pub fn tcp_connect(uuid: String, ipaddr: String, port: i64) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("ltnpiq18385ba6cc7u3", d).get_boolean("a")
        }

        pub fn udp_connect(ipaddr: String, port: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("gloivk183adf03115od", d).get_object("a")
        }

        pub fn connection_status(uuid: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            ::flowlang::rustcmd::RustCmd::call("kvvslq1a23895946fp9b", d).get_array("a")
        }

        pub fn exec_via(uuid: String, mode: String, app: String, cmd: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("mode", &mode);
            d.put_string("app", &app);
            d.put_string("cmd", &cmd);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("ymihwq1a2389e7eb0s29", d).get_object("a")
        }

    }
    pub mod peer_select {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod moons {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn kinds() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wzotkj1a2b3143df9j1", d).get_object("a")
        }

        pub fn ask(uuid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            ::flowlang::rustcmd::RustCmd::call("ktzxik1a2b3146627j1", d).get_object("a")
        }

    }
}

pub mod security {
    pub mod security {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn current_user(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ihxsxh18410251dfapf7", d).get_object("a")
        }

        pub fn deleteuser(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("jszjgy1836bfe023ckc", d).get_string("a")
        }

        pub fn groups() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qjmvtm1836b1bc850o9", d).get_array("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("suvlkp1846cfa2235q2c", d).get_object("a")
        }

        pub fn setuser(id: String, displayname: String, password: String, groups: DataArray, keepalive: Data, address: Data, port: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("displayname", &displayname);
            d.put_string("password", &password);
            d.put_array("groups", groups);
            d.set_property("keepalive", keepalive);
            d.set_property("address", address);
            d.set_property("port", port);
            ::flowlang::rustcmd::RustCmd::call("soqxoo1836bb51d5dy2", d).get_object("a")
        }

        pub fn users() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ysnihn1836b0814aen5", d).get_object("a")
        }

        pub fn test_login_delay() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("kwjyut1a2b8d00e44l9", d).get_object("a")
        }

        pub fn test_delete_user() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ysgsks1a2b91b5668v4", d).get_object("a")
        }

    }
}

