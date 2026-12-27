// This file is auto-generated and managed by the flowlang build script.
use flowlang::rustcmd::Transform;
pub mod drift;
pub mod patch_file;
pub mod import_path;
pub mod delete_target;
pub mod preflight;
pub mod list_jobs;
pub mod list_targets;
pub mod cancel;
pub mod status;
pub mod save_target;
pub mod start;
pub mod plan;
pub fn cmdinit(cmds: &mut Vec<(String, Transform, String)>) {
    cmds.push(("kkyuvm1a2a999361el86".to_string(), plan::execute, "".to_string()));
    cmds.push(("nzysoq1a2a99a7cc4o8b".to_string(), start::execute, "".to_string()));
    cmds.push(("ixgrlq1a2a99a9d78m8f".to_string(), save_target::execute, "".to_string()));
    cmds.push(("nlqpwj1a2a99b1b01k93".to_string(), status::execute, "".to_string()));
    cmds.push(("ihprkq1a2a99b3870h96".to_string(), cancel::execute, "".to_string()));
    cmds.push(("zzsulg1a2a99b56c8l99".to_string(), list_targets::execute, "".to_string()));
    cmds.push(("itxkzs1a2a99b74cdz9d".to_string(), list_jobs::execute, "".to_string()));
    cmds.push(("igooiy1a2a99ccd50ia2".to_string(), preflight::execute, "".to_string()));
    cmds.push(("ihrqvk1a2aab99744s4d".to_string(), delete_target::execute, "".to_string()));
    cmds.push(("tyzmqq1a2ad3b7340i5e0".to_string(), import_path::execute, "".to_string()));
    cmds.push(("mxosgx1a2ad3b9110v5e4".to_string(), patch_file::execute, "".to_string()));
    cmds.push(("olzptk1a2adee20aci775".to_string(), drift::execute, "".to_string()));
}
