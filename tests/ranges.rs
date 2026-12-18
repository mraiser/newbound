//! Range requests on files (RFC 9110 §14): one byte range gets 206 and just
//! those bytes, so a browser can seek in a long video and a download can
//! resume. Anything else gets the whole file, or 416 past the end.

mod common;

use common::Instance;

#[test]
fn file_responses_answer_one_byte_range() {
    let inst = Instance::start();
    let dir = inst.dir.join("runtime").join("app").join("html");
    std::fs::create_dir_all(&dir).expect("create runtime/app/html");
    let data: Vec<u8> = (0..100_000u32).map(|i| (i % 251) as u8).collect();
    std::fs::write(dir.join("range.bin"), &data).expect("write range.bin");
    let path = "/app/range.bin";
    let mut c = inst.client();

    let full = c.get(path);
    assert_eq!(full.status, 200, "plain GET");
    assert_eq!(full.body, data, "plain GET body");
    assert_eq!(full.header("Accept-Ranges"), Some("bytes"));

    let cases: [(&str, usize, usize); 4] = [
        ("bytes=100-199", 100, 199),
        ("bytes=-10", 99_990, 99_999),
        ("bytes=99990-", 99_990, 99_999),
        ("bytes=99000-200000", 99_000, 99_999),
    ];
    for (range, a, b) in cases {
        let r = c.request("GET", path, &[("Range", range)], None);
        assert_eq!(r.status, 206, "{}", range);
        assert_eq!(r.body, data[a..=b].to_vec(), "{} body", range);
        assert_eq!(r.header("Content-Range"), Some(format!("bytes {}-{}/100000", a, b).as_str()), "{}", range);
        assert_eq!(r.header("Content-Length"), Some((b - a + 1).to_string().as_str()), "{}", range);
    }

    let past = c.request("GET", path, &[("Range", "bytes=100000-")], None);
    assert_eq!(past.status, 416, "range past the end");
    assert_eq!(past.header("Content-Range"), Some("bytes */100000"));
    assert!(past.body.is_empty(), "416 has no body");

    // Several ranges, or a header that is not a plain byte range: the whole file.
    for range in ["bytes=0-1,5-6", "items=0-1", "bytes=9-3"] {
        let r = c.request("GET", path, &[("Range", range)], None);
        assert_eq!(r.status, 200, "{}", range);
        assert_eq!(r.body, data, "{} body", range);
    }

    let head = c.request("HEAD", path, &[("Range", "bytes=0-99")], None);
    assert_eq!(head.status, 206, "HEAD with a range");
    assert_eq!(head.header("Content-Length"), Some("100"));
    assert!(head.body.is_empty(), "HEAD has no body");
}
