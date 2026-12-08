use ndata::dataobject::DataObject;
use crate::security::security::init::delete_user;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["id"], || {
        let arg_0: String = o.get_string("id");
        deleteuser(arg_0)
    })
}

pub fn deleteuser(id: String) -> String {
delete_user(&id);
"OK".to_string()
}
