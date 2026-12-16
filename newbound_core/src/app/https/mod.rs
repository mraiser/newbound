// This file is auto-generated and managed by the flowlang build script.
use flowlang::rustcmd::Transform;
pub mod renew;
pub mod listener;
pub fn cmdinit(cmds: &mut Vec<(String, Transform, String)>) {
    cmds.push(("igsptr1a28012d633s1".to_string(), listener::execute, "".to_string()));
    cmds.push(("hmwstz1a280189cddp1".to_string(), renew::execute, "".to_string()));
}
