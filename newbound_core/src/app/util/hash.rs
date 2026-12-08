use ndata::dataobject::DataObject;
use flowlang::blake2b::Blake2b;
use std::path::Path;
use std::fs;
use std::io::prelude::*;
use std::fs::File;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["file"], || {
        let arg_0: String = o.get_string("file");
        hash(arg_0)
    })
}

pub fn hash(file: String) -> String {
  let path = Path::new(&file);
  let mut hasher = Blake2b::new(64);
  hash_path(&path, &mut hasher);
  let res = hasher.finalize();
  let mut s = "".to_string();
  for b in res {
    s += &format!("{:02X?}", b);
  }
  s
}

pub fn hash_path(path:&Path, hasher:&mut Blake2b) {
  if path.is_dir() { 
    hash_dir(path, hasher); 
  }
  else {
    hash_file(path, hasher);
  }
}

pub fn hash_file(path:&Path, hasher:&mut Blake2b) {
  let mut f = File::open(path).unwrap();
  let mut buffer = Vec::new();
  let _x = f.read_to_end(&mut buffer).unwrap();
  hasher.update(&buffer);
}

pub fn hash_dir(path:&Path, hasher:&mut Blake2b) {
  let mut vec = Vec::new();
  for file in fs::read_dir(path).unwrap() {
    let path = file.unwrap().path().into_os_string().into_string().unwrap();
    if !path.starts_with(".") {
      vec.push(path);
    }
  }
  vec.sort();
  for file in vec {
    let path = Path::new(&file);
    hash_path(&path, hasher);
  }
}
