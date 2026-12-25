// This file is auto-generated and managed by the flowlang build script.
use flowlang::rustcmd::Transform;
pub mod remove;
pub mod read;
pub mod list;
pub mod away;
pub mod since;
pub mod on_notify;
pub mod notify;
pub mod set_kind;
pub mod kinds;
pub fn cmdinit(cmds: &mut Vec<(String, Transform, String)>) {
    cmds.push(("zjuuxj1a27a0b4e0en1".to_string(), kinds::execute, "".to_string()));
    cmds.push(("xioljq1a27a0b79abv1".to_string(), set_kind::execute, "".to_string()));
    cmds.push(("vrvnru1a27a0b8cc1y1".to_string(), notify::execute, "".to_string()));
    cmds.push(("jpspsh1a27a0b9fc3x1".to_string(), on_notify::execute, "".to_string()));
    cmds.push(("vxqhmm1a27a0bb302o1".to_string(), since::execute, "".to_string()));
    cmds.push(("mmsqru1a27a0bc660o1".to_string(), away::execute, "".to_string()));
    cmds.push(("znuimi1a290ed7564j1".to_string(), list::execute, "".to_string()));
    cmds.push(("jsnkgx1a290ed8a6bn1".to_string(), read::execute, "".to_string()));
    cmds.push(("khphnx1a290ed9e86w1".to_string(), remove::execute, "".to_string()));
}
