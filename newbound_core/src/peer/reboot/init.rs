use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use flowlang::flowlang::data::write::write;
use flowlang::datastore::DataStore;
use crate::peer::peer::tiles::tiles;
pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        init()
    })
}

pub fn init() -> DataObject {
// Boot timer. The list of dashboard tiles is derived by peer.peer.tiles from
// the `tile` facets in the store; this only MIRRORS that answer into the
// runtime record controls_available, which a viewer running an older Peers
// app still reads from this machine. Nothing reads the record here any more
// except tiles itself, for registrations made by libraries that have not
// adopted the facet. Written only when it differs.
let d = tiles();
let store = DataStore::new();
let same = store.exists("runtime", "controls_available")
    && store.get_data("runtime", "controls_available").try_get_object("data")
        .map(|old| old.to_string() == d.to_string()).unwrap_or(false);
if !same { write("runtime".to_string(), "controls_available".to_string(), d.clone(), DataArray::new(), DataArray::new()); }
d
}
