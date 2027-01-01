use ndata::dataobject::DataObject;
/*
use std::io::prelude::*;
use std::io::{Seek, Write};
use std::iter::Iterator;
use zip::result::ZipError;
use zip::write::FileOptions;

use std::fs::File;
use std::path::Path;
//use walkdir::{DirEntry, WalkDir};
*/

use std::path::Path;
use std::env;
use ndata::dataarray::DataArray;
use flowlang::flowlang::system::system_call::system_call;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &["srcdir", "destfile"], || {
        let arg_0: String = o.get_string("srcdir");
        let arg_1: String = o.get_string("destfile");
        zip(arg_0, arg_1)
    })
}

pub fn zip(srcdir: String, destfile: String) -> bool {
let src_path = Path::new(&srcdir);

if !src_path.is_dir() {
  return false;
}

let dest_file_path = Path::new(&destfile);
let abs_dest_file_path_str: String = if dest_file_path.is_absolute() {
  destfile.to_string()
} else {
  match env::current_dir() {
    Ok(cwd) => cwd.join(dest_file_path).to_string_lossy().into_owned(),
    Err(_) => {
      return false;
    }
  }
};

let command_string = format!(
  "cd '{}' && zip -qr '{}' .",
  srcdir, // Path to cd into
  abs_dest_file_path_str  // Absolute path for the output zip file
);

// No bash or zip on Windows. Its own tar (bsdtar, in System32 since
// Windows 10 1803) writes zip, -a picking the format from the .zip name;
// called by full path because Git for Windows puts a GNU tar earlier on
// PATH, and that one can't. The top-level entries are named one by one
// (nothing expands a wildcard there), so the archive holds the same
// relative paths `zip -qr .` writes.
if cfg!(windows) {
  let tar = std::path::Path::new(&std::env::var("SystemRoot").unwrap_or_else(|_| "C:/Windows".to_string())).join("System32").join("tar.exe");
  let mut names: Vec<String> = match std::fs::read_dir(src_path) {
    Ok(rd) => rd.flatten().map(|e| e.file_name().to_string_lossy().to_string()).collect(),
    Err(_) => return false,
  };
  if names.is_empty() { return false; }
  names.sort();
  let _ = std::fs::remove_file(&abs_dest_file_path_str);
  let mut cmd_array = DataArray::new();
  cmd_array.push_string(&tar.to_string_lossy());
  for a in ["-a", "-c", "-f", &abs_dest_file_path_str, "-C", &srcdir] { cmd_array.push_string(a); }
  for n in names { cmd_array.push_string(&n); }
  let result_array = system_call(cmd_array);
  return result_array.get_string("status") == "ok" && Path::new(&abs_dest_file_path_str).is_file();
}

// Success is bash's exit status and the archive being there, as on
// Windows. system_call only reports whether bash started, so without this
// a computer with no `zip` (NixOS, a minimal Linux) got "ok" and no file.
let output = std::process::Command::new("bash")
  .arg("-c")
  .arg(&command_string)
  .stdin(std::process::Stdio::null())
  .output();
match output {
  Ok(out) => out.status.success() && Path::new(&abs_dest_file_path_str).is_file(),
  Err(_) => false,
}

/*
  let method = zip::CompressionMethod::Deflated;
  let x = doit(&srcdir, &destfile, method);
  if x.is_err() { return false; }
  true
}

fn zip_dir<T>(
    it: &mut dyn Iterator<Item = DirEntry>,
    prefix: &str,
    writer: T,
    method: zip::CompressionMethod,
) -> zip::result::ZipResult<()>
where
    T: Write + Seek,
{
    let mut zip = zip::ZipWriter::new(writer);
    let options = FileOptions::default()
        .compression_method(method)
        .unix_permissions(0o755);

    let mut buffer = Vec::new();
    for entry in it {
        let path = entry.path();
        let name = path.strip_prefix(Path::new(prefix)).unwrap();

        // Write file or directory explicitly
        // Some unzip tools unzip files with directory paths correctly, some do not!
        if path.is_file() {
//            println!("adding file {:?} as {:?} ...", path, name);
            #[allow(deprecated)]
            zip.start_file_from_path(name, options)?;
            let mut f = File::open(path)?;

            f.read_to_end(&mut buffer)?;
            zip.write_all(&*buffer)?;
            buffer.clear();
        } else if !name.as_os_str().is_empty() {
            // Only if not root! Avoids path spec / warning
            // and mapname conversion failed error on unzip
//            println!("adding dir {:?} as {:?} ...", path, name);
            #[allow(deprecated)]
            zip.add_directory_from_path(name, options)?;
        }
    }
    zip.finish()?;
    Result::Ok(())
}

fn doit(
    src_dir: &str,
    dst_file: &str,
    method: zip::CompressionMethod,
) -> zip::result::ZipResult<()> {
    if !Path::new(src_dir).is_dir() {
        return Err(ZipError::FileNotFound);
    }

    let path = Path::new(dst_file);
    let file = File::create(&path).unwrap();

    let walkdir = WalkDir::new(src_dir);
    let it = walkdir.into_iter();

    zip_dir(&mut it.filter_map(|e| e.ok()), src_dir, file, method)?;

    Ok(())
*/
}
