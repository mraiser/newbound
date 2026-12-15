use ndata::dataobject::DataObject;
use crate::dev::dev::compile::compile;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "control_name", "cmd_name"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("control_name");
        let arg_2: String = o.get_string("cmd_name");
        compile_command(arg_0, arg_1, arg_2)
    })
}

pub fn compile_command(lib: String, control_name: String, cmd_name: String) -> DataObject {
compile(lib, control_name, cmd_name)
}
