use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        notices()
    })
}

pub fn notices() -> DataObject {
let d = match std::env::consts::OS { "macos" => "Mac", "windows" => "Windows PC", _ => "device" };
let file = if cfg!(windows) { "git.exe" } else { "git" };
let has_git = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).any(|x| x.join(file).is_file())).unwrap_or(false);
let mut items = DataArray::new();
if has_git {
  let mut o = DataObject::new();
  for (k, v) in [("id", "git"), ("name", "Git"), ("tech", "git"), ("license", "GPL 2.0"), ("out", "When it fetches or pushes (usually GitHub)")] { o.put_string(k, v); }
  o.put_boolean("outy", true);
  o.put_string("summary", "Keeps the versions of your libraries in Development.");
  o.put_string("what", "The most used tool for keeping versions of code.");
  o.put_string("why", "Development uses it to save, compare and share versions of your libraries, and to import libraries from GitHub and update them.");
  o.put_string("how", &format!("It runs as its own program on this {}, when Development asks it to: the repos panel checks each repo\u{2019}s remote when it opens or refreshes, and sync, import and update fetch or push. Another app can ask Development to run it too.", d));
  o.put_string("spy", "Only when it fetches or pushes: to the address each repo names, usually GitHub. That server sees this device\u{2019}s internet address, and what you push.");
  o.put_string("license_text", "GPL 2.0. It runs as its own program, so its license doesn\u{2019}t reach Newbound\u{2019}s code or yours.");
  o.put_string("safe", "Newbound runs it only for the repos you set up in Development and the libraries you import. It never commits or pushes to master or main on its own.");
  let mut n = DataArray::new();
  n.push_string("We can\u{2019}t vouch for a copy we didn\u{2019}t install. Newbound\u{2019}s Windows installer offers Git for Windows; elsewhere it\u{2019}s your system\u{2019}s.");
  o.put_array("notes", n);
  items.push_object(o);
}
let mut out = DataObject::new();
out.put_string("device", d);
out.put_string("term", "software");
out.put_array("before", DataArray::new());
out.put_string("line", "");
out.put_array("items", items);
out

}
