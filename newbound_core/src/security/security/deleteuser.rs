use ndata::dataobject::DataObject;
use crate::security::security::init::remove_user;
use flowlang::datastore::DataStore;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["id"], || {
        let arg_0: String = o.get_string("id");
        deleteuser(arg_0)
    })
}

pub fn deleteuser(id: String) -> String {
// No refusal here by decision (2026-12-26): the Security page warns before
// deleting the signed-in account or the last admin; this command's desc is
// the warning for callers that have no dialog.
let (found, file_gone, _ended) = remove_user(&id);
// The person's theme record (app.app.set_theme), Applications home record
// (app.app.set_home: order, folds, icons, room colors) and the failures
// they've seen (app.app.set_seen) go with them, so a new user given the same
// name later starts from the default look and home and sees every failure as new.
if found {
  let store = DataStore::new();
  for rid in [format!("theme_{}", id), format!("home_{}", id), format!("seen_{}", id)] {
    if store.exists("runtime", &rid) { let _ = std::fs::remove_file(store.get_data_file("runtime", &rid)); }
  }
}
if !found { "Not found".to_string() }
else if !file_gone {
  format!("ERROR: {} is removed and signed out, but users/{}.properties could not be deleted. The user comes back at the next start unless that file is removed.", id, id)
}
else { "OK".to_string() }
}
