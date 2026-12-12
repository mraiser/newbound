use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use crate::app::app::read::read as app_read;
use crate::app::app::write::write as app_write;
use ndata::Data::DString;
use ndata::Data::DArray;
use ndata::Data::DNull;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["lib", "control_id", "component_type", "name", "nn_sessionid"], || {
        let arg_0: String = o.get_string("lib");
        let arg_1: String = o.get_string("control_id");
        let arg_2: String = o.get_string("component_type");
        let arg_3: String = o.get_string("name");
        let arg_4: String = o.get_string("nn_sessionid");
        add_component(arg_0, arg_1, arg_2, arg_3, arg_4)
    })
}

pub fn add_component(lib: String, control_id: String, component_type: String, name: String, nn_sessionid: String) -> DataObject {
// 1. Create the new ID by writing an empty payload
let new_id = app_write(lib.clone(), DNull, DataObject::new(), DNull, DNull, nn_sessionid.clone()).get_string("id");

let mut comp_data = DataObject::new();
comp_data.put_string("name", &name);
comp_data.put_string("id", &new_id);

// If it's a Command, we must initialize the legacy java target
// TODO - Verify this is no longer referenced prior to removing legacy java field
if component_type == "cmd" {
  let mut empty_java = DataObject::new();
  empty_java.put_string("java", "return null;");
  let java_id = app_write(lib.clone(), DNull, empty_java, DNull, DNull, nn_sessionid.clone()).get_string("id");
  comp_data.put_string("java", &java_id);
} 

// Save the component's metadata
app_write(lib.clone(), DString(new_id), comp_data.clone(), DNull, DNull, nn_sessionid.clone());

// 2. Attach the new component to its parent control
let mut parent = app_read(lib.clone(), control_id.clone(), nn_sessionid.clone()).get_object("data");
let mut arr = if parent.has(&component_type) {
  parent.get_array(&component_type)
} else {
  DataArray::new()
};

arr.push_object(comp_data.clone());
parent.put_array(&component_type, arr);

app_write(lib, DString(control_id), parent, DNull, DNull, nn_sessionid.clone());

// Return the new component configuration
comp_data
}
