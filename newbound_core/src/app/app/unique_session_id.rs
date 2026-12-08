use ndata::dataobject::DataObject;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        unique_session_id()
    })
}

pub fn unique_session_id() -> String {
flowlang::flowlang::system::unique_session_id::unique_session_id()
}
