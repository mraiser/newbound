// This file is auto-generated and managed by the flowlang build script.
use flowlang::rustcmd::Transform;
pub mod scan_uses;
pub mod save_library_config;
pub mod get_library_config;
pub fn cmdinit(cmds: &mut Vec<(String, Transform, String)>) {
    cmds.push(("gxysqz19721b331c9r54".to_string(), get_library_config::execute, "".to_string()));
    cmds.push(("wjhsqs19720f20d2ct8d".to_string(), save_library_config::execute, "".to_string()));
    cmds.push(("gwkguy1a28ac11685q3".to_string(), scan_uses::execute, "".to_string()));
}
