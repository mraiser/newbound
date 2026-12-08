use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["repo", "verb", "args"], || {
        let arg_0: String = o.get_string("repo");
        let arg_1: String = o.get_string("verb");
        let arg_2: DataArray = o.get_array("args");
        read(arg_0, arg_1, arg_2)
    })
}

pub fn read(repo: String, verb: String, args: DataArray) -> DataObject {
crate::dev::git::gitrun::gitrun(repo, verb, args, "read".to_string())
}
