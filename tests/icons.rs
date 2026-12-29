//! The kit's action icons (data/app/_ASSETS/icons/ui/), held to
//! docs/design/icons.md: every icon in the sprite has a dark, a light and an
//! accent file and the other way round; each is drawn on the 24 grid with the
//! 1.75 stroke, round caps and joins, in its theme's one ink (the sprite's in
//! currentColor). And the kit has what its parts are documented to take:
//! ui.table's icon(row) names `folder` and `file` (Files' rows, docs/kit.md).

use std::collections::BTreeSet;
use std::fs;
use std::path::PathBuf;

fn ui() -> PathBuf { PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("data/app/_ASSETS/icons/ui") }

const THEMES: [(&str, &str); 3] = [("dark", "#d8dee6"), ("light", "#394652"), ("accent", "#f0a63c")];
const RULES: [&str; 4] = ["viewBox=\"0 0 24 24\"", "stroke-width=\"1.75\"", "stroke-linecap=\"round\"", "stroke-linejoin=\"round\""];

fn sprite() -> String { fs::read_to_string(ui().join("sprite.svg")).expect("the sprite") }

fn symbols() -> Vec<(String, String)> {
  // (id, the whole <symbol …>…</symbol>)
  let s = sprite();
  let mut out = Vec::new();
  let mut rest = s.as_str();
  while let Some(i) = rest.find("<symbol id=\"") {
    let from = &rest[i..];
    let id_end = from[12..].find('"').expect("a symbol's id") + 12;
    let id = from[12..id_end].to_string();
    let end = from.find("</symbol>").expect("a symbol's end") + "</symbol>".len();
    out.push((id, from[..end].to_string()));
    rest = &from[end..];
  }
  out
}

fn themed(theme: &str) -> BTreeSet<String> {
  fs::read_dir(ui().join(theme)).expect("a theme's folder").filter_map(|e| {
    let n = e.ok()?.file_name().into_string().ok()?;
    n.strip_suffix(".svg").map(|s| s.to_string())
  }).collect()
}

#[test]
fn every_icon_in_every_theme() {
  let ids: BTreeSet<String> = symbols().into_iter().map(|(id, _)| id).collect();
  assert!(!ids.is_empty(), "the sprite has no symbols");
  for (theme, _) in THEMES {
    let files = themed(theme);
    let missing: Vec<_> = ids.difference(&files).collect();
    let extra: Vec<_> = files.difference(&ids).collect();
    assert!(missing.is_empty(), "{}: no file for {:?}", theme, missing);
    assert!(extra.is_empty(), "{}: not in the sprite: {:?}", theme, extra);
  }
}

#[test]
fn drawn_to_the_rules() {
  for (theme, ink) in THEMES {
    for n in themed(theme) {
      let s = fs::read_to_string(ui().join(theme).join(format!("{}.svg", n))).unwrap();
      for r in RULES { assert!(s.contains(r), "{}/{}.svg lacks {}", theme, n, r); }
      assert!(s.contains(&format!("stroke=\"{}\"", ink)), "{}/{}.svg isn't in {}'s ink {}", theme, n, theme, ink);
      assert!(s.contains("<title>"), "{}/{}.svg has no title", theme, n);
    }
  }
  for (id, sym) in symbols() {
    for r in RULES { assert!(sym.contains(r), "sprite #{} lacks {}", id, r); }
    assert!(sym.contains("stroke=\"currentColor\""), "sprite #{} isn't in currentColor", id);
  }
}

#[test]
fn the_same_drawing_in_every_theme() {
  // only the ink differs between a theme's file and the sprite's symbol
  let body = |s: &str| -> String {
    let a = s.find('>').unwrap() + 1;
    let b = s.rfind("</").unwrap();
    s[a..b].replace("<title>", "\u{0}").split('\u{0}').map(|x| match x.find("</title>") { Some(i) => x[i + 8..].to_string(), None => x.to_string() }).collect()
  };
  for (id, sym) in symbols() {
    let want = body(&sym);
    for (theme, _) in THEMES {
      let s = fs::read_to_string(ui().join(theme).join(format!("{}.svg", id))).unwrap();
      assert_eq!(body(&s), want, "{}/{}.svg draws something else than the sprite's #{}", theme, id, id);
    }
  }
}

#[test]
fn folder_and_file_for_files_rows() {
  let ids: Vec<String> = symbols().into_iter().map(|(id, _)| id).collect();
  for want in ["folder", "file"] {
    assert!(ids.iter().any(|x| x == want), "the kit has no {} icon (ui.table's icon(row), docs/kit.md)", want);
  }
  let dark = |n: &str| fs::read_to_string(ui().join("dark").join(format!("{}.svg", n))).unwrap();
  assert_ne!(dark("folder"), dark("file"), "file and folder are the same drawing");
  assert!(dark("file").contains("<title>File</title>"), "the file icon isn't titled File");
}
