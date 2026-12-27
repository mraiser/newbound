use ndata::dataobject::DataObject;
use ndata::dataarray::DataArray;
use std::collections::HashMap;
use std::sync::Mutex;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use crate::security::security::init::{LoginTries, login_try, login_delay_ms, login_addr, login_key, login_prune, same_text, LOGIN_MAX_KEYS, LOGIN_QUIET_MS, LOGIN_MAX_DELAY_MS};

pub fn execute(o: DataObject) -> DataObject {
    ::flowlang::rustcmd::guard(&o, &[], || {
        test_login_delay()
    })
}

pub fn test_login_delay() -> DataObject {
let mut checks = DataArray::new();
let mut all_ok = true;
let mut add = |name: &str, ok: bool, detail: String| {
  let mut c = DataObject::new();
  c.put_string("check", name);
  c.put_boolean("ok", ok);
  c.put_string("detail", &detail);
  checks.push_object(c);
  if !ok { all_ok = false; }
};

// 1. the delay ladder
{
  let got: Vec<i64> = [1u32, 2, 3, 4, 5, 6, 7, 8, 9, 10, 100, u32::MAX].iter().map(|f| login_delay_ms(*f)).collect();
  let want: Vec<i64> = vec![0, 0, 0, 1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000, 30000];
  add("delay ladder: three free tries, then 1 s doubling to 30 s", got == want && LOGIN_MAX_DELAY_MS == 30000, format!("{:?}", got));
}

// 2. one name and address: free tries, hold, refusal without a check
{
  let mut m: HashMap<String, LoginTries> = HashMap::new();
  let k = login_key("admin", "10.0.0.1:1000");
  let mut ran = 0;
  let mut r = Vec::new();
  for _ in 0..3 { r.push(login_try(&mut m, &k, 0, || { ran += 1; false })); }
  add("first three wrong tries answer at once", r.iter().all(|x| *x == (false, 0, 0)) && ran == 3, format!("{:?}", r));
  let r4 = login_try(&mut m, &k, 0, || { ran += 1; false });
  add("fourth wrong try is held 1 s", r4 == (false, 1000, 0) && ran == 4, format!("{:?}", r4));
  let r5 = login_try(&mut m, &k, 500, || { ran += 1; false });
  add("a try while an answer is held is refused unchecked", r5 == (false, 0, 500) && ran == 4, format!("{:?} checks run {}", r5, ran));
  let r6 = login_try(&mut m, &k, 999, || { ran += 1; true });
  add("the right password is refused unchecked too while held", r6 == (false, 0, 1) && ran == 4, format!("{:?} checks run {}", r6, ran));
  let r7 = login_try(&mut m, &k, 1000, || { ran += 1; false });
  add("after the hold the next wrong try is checked and held 2 s", r7 == (false, 2000, 0) && ran == 5, format!("{:?}", r7));
  let r8 = login_try(&mut m, &k, 3000, || { ran += 1; true });
  add("a right password after the hold is accepted and clears the count", r8 == (true, 0, 0) && !m.contains_key(&k), format!("{:?} entries {}", r8, m.len()));
  let r9 = login_try(&mut m, &k, 3000, || false);
  add("after a right password the free tries are back", r9 == (false, 0, 0), format!("{:?}", r9));
}

// 3. the delay keeps doubling to the cap
{
  let mut m: HashMap<String, LoginTries> = HashMap::new();
  let k = login_key("admin", "10.0.0.1");
  let mut now = 0i64;
  let mut delays = Vec::new();
  for _ in 0..12 {
    let (_, d, w) = login_try(&mut m, &k, now, || false);
    if w > 0 { delays.push(-1); }
    delays.push(d);
    now += d;
  }
  add("twelve wrong tries in a row, each after its hold", delays == vec![0, 0, 0, 1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000, 30000], format!("{:?}", delays));
}

// 4. fifteen quiet minutes clear the count
{
  let mut m: HashMap<String, LoginTries> = HashMap::new();
  let k = login_key("admin", "10.0.0.1");
  let mut now = 0i64;
  for _ in 0..6 { let (_, d, _) = login_try(&mut m, &k, now, || false); now += d; }
  let still = login_try(&mut m, &k, now + LOGIN_QUIET_MS - 5000, || false);
  let mut m2: HashMap<String, LoginTries> = HashMap::new();
  let mut now2 = 0i64;
  for _ in 0..6 { let (_, d, _) = login_try(&mut m2, &k, now2, || false); now2 += d; }
  let last2 = m2.get(&k).map(|t| t.last).unwrap_or(0);
  let cleared = login_try(&mut m2, &k, last2 + LOGIN_QUIET_MS + 1, || false);
  add("a wrong try within 15 minutes still counts on", still.1 == 8000, format!("{:?}", still));
  add("15 quiet minutes clear the count", cleared == (false, 0, 0) && m2.get(&k).map(|t| t.fails) == Some(1), format!("{:?}", cleared));
}

// 5. name and address together
{
  let mut m: HashMap<String, LoginTries> = HashMap::new();
  let a = login_key("admin", "10.0.0.1:5000");
  let a2 = login_key("admin", "10.0.0.1:6000");
  let b = login_key("admin", "10.0.0.2:5000");
  let c = login_key("guest", "10.0.0.1:5000");
  for _ in 0..4 { login_try(&mut m, &a, 0, || false); }
  let same = login_try(&mut m, &a2, 10, || true);
  let other_addr = login_try(&mut m, &b, 10, || true);
  let other_name = login_try(&mut m, &c, 10, || false);
  add("another port on the same address is the same counter", a == a2 && same.2 > 0, format!("{} / {} -> {:?}", a, a2, same));
  add("the same name from another address is not held up", other_addr == (true, 0, 0), format!("{:?}", other_addr));
  add("another name from the same address has its own count", other_name == (false, 0, 0), format!("{:?}", other_name));
}

// 6. what part of an address is counted
{
  let cases: Vec<(&str, &str)> = vec![
    ("192.168.1.5:54321", "192.168.1.5"),
    ("192.168.1.5", "192.168.1.5"),
    ("[2001:db8:1:2:aaaa:bbbb:cccc:dddd]:443", "2001:db8:1:2::/64"),
    ("[2001:db8:1:2::1]:50000", "2001:db8:1:2::/64"),
    ("2001:db8:1:3::1", "2001:db8:1:3::/64"),
    ("[::ffff:10.0.0.7]:80", "10.0.0.7"),
    ("[::1]:8080", "0:0:0:0::/64"),
    ("peer:0b1c2d3e-aaaa-bbbb-cccc-000000000001", "peer:0b1c2d3e-aaaa-bbbb-cccc-000000000001"),
    ("", "unknown"),
    ("  ", "unknown"),
    ("a\nb", "a b"),
  ];
  let mut bad = Vec::new();
  for (i, want) in cases.iter() { let got = login_addr(i); if &got != want { bad.push(format!("{:?} -> {:?}, expected {:?}", i, got, want)); } }
  add("address: port dropped, IPv6 by /64, IPv4-mapped as IPv4, labels kept", bad.is_empty(), if bad.is_empty() { format!("{} cases", cases.len()) } else { bad.join("; ") });
  let long = "x".repeat(500);
  let key = login_key(&"n".repeat(500), &long);
  add("an over-long address or name cannot make an over-long key", login_addr(&long).len() == 80 && key.len() == 80 + 1 + 128, format!("key length {}", key.len()));
}

// 7. the table cannot grow without limit
{
  let mut m: HashMap<String, LoginTries> = HashMap::new();
  for i in 0..(LOGIN_MAX_KEYS + 500) {
    login_try(&mut m, &login_key(&format!("name{}", i), "10.0.0.9"), i as i64, || false);
  }
  let newest = login_key(&format!("name{}", LOGIN_MAX_KEYS + 499), "10.0.0.9");
  let oldest = login_key("name0", "10.0.0.9");
  add("more names than the table holds: size stays at the cap, oldest dropped", m.len() == LOGIN_MAX_KEYS && m.contains_key(&newest) && !m.contains_key(&oldest), format!("entries {} cap {}", m.len(), LOGIN_MAX_KEYS));
  let later = LOGIN_MAX_KEYS as i64 + 500 + LOGIN_QUIET_MS + 1;
  login_try(&mut m, &login_key("fresh", "10.0.0.9"), later, || false);
  add("a full table of quiet entries is emptied by the next new name", m.len() == 1, format!("entries {}", m.len()));
  let mut m3: HashMap<String, LoginTries> = HashMap::new();
  for i in 0..LOGIN_MAX_KEYS {
    m3.insert(format!("k{}", i), LoginTries { fails: 9, last: 100 + i as i64, held_until: if i == 0 { 100 } else { 50_000 } });
  }
  login_prune(&mut m3, 1000);
  add("prune drops an entry that holds no answer before one that does", m3.len() == LOGIN_MAX_KEYS - 1 && !m3.contains_key("k0"), format!("entries {}", m3.len()));
}

// 8. tries sent at the same time
{
  let table: Arc<Mutex<HashMap<String, LoginTries>>> = Arc::new(Mutex::new(HashMap::new()));
  let ran = Arc::new(AtomicUsize::new(0));
  let k = login_key("admin", "10.0.0.1");
  let mut handles = Vec::new();
  for _ in 0..100 {
    let table = table.clone();
    let ran = ran.clone();
    let k = k.clone();
    handles.push(std::thread::spawn(move || {
      let mut m = table.lock().unwrap();
      login_try(&mut m, &k, 0, || { ran.fetch_add(1, Ordering::SeqCst); false })
    }));
  }
  let mut at_once = 0; let mut held = 0; let mut refused = 0;
  for h in handles {
    let (_, d, w) = h.join().unwrap();
    if w > 0 { refused += 1; } else if d > 0 { held += 1; } else { at_once += 1; }
  }
  let checked = ran.load(Ordering::SeqCst);
  add("100 tries at the same time: 4 passwords checked, 96 refused unchecked", at_once == 3 && held == 1 && refused == 96 && checked == 4, format!("answered at once {}, held {}, refused {}, passwords checked {}", at_once, held, refused, checked));
}

// 9. the comparison
{
  let ok = same_text("secret", "secret") && !same_text("secret", "secreT") && !same_text("secret", "secre")
    && !same_text("secret", "secretsecret") && !same_text("secret", "") && !same_text("", "x") && same_text("", "")
    && !same_text("ab", "abab") && !same_text("\0", "\0\0");
  add("password comparison: equal only when identical", ok, "9 cases".to_string());
}

let mut out = DataObject::new();
out.put_string("status", if all_ok { "ok" } else { "err" });
out.put_boolean("all_ok", all_ok);
out.put_int("count", checks.len() as i64);
out.put_array("checks", checks);
out
}
