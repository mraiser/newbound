// This file is auto-generated and managed by the flowlang build script.
use flowlang::rustcmd::Transform;
pub mod secure_url;
pub mod check;
pub mod disable;
pub mod enable;
pub mod status;
pub mod renew;
pub mod listener;
pub fn cmdinit(cmds: &mut Vec<(String, Transform, String)>) {
    cmds.push(("igsptr1a28012d633s1".to_string(), listener::execute, "".to_string()));
    cmds.push(("hmwstz1a280189cddp1".to_string(), renew::execute, "".to_string()));
    cmds.push(("xxwiqs1a2801b2c31q1".to_string(), status::execute, "".to_string()));
    cmds.push(("gkwiyv1a2801b402fn1".to_string(), enable::execute, "".to_string()));
    cmds.push(("xlwoss1a2801b554dj1".to_string(), disable::execute, "".to_string()));
    cmds.push(("nzpwtn1a2801b693fg1".to_string(), check::execute, "".to_string()));
    cmds.push(("homhwj1a2801b7c99j1".to_string(), secure_url::execute, "".to_string()));
}
