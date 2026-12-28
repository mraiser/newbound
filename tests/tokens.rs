//! Design tokens have one source: `app.tokens` (DESIGN.md §X.7, §X.15).
//!
//! - Every value the design guide writes down (`docs/design/DESIGN.md` and
//!   `bench.md`: a `--name: value` in the text, a `| --name | #hex |` table
//!   row, the avatar table) is what `app.tokens` declares.
//! - Every token the guide names exists in `app.tokens`.
//! - `app.ui` repeats every `app.tokens` token with the same value. (Pages
//!   that load only `app.ui` need them, and `app.tokens` can't be loaded
//!   everywhere: it also resets the page.)
//!
//! Plain file reads, no instance.

use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

const TOKENS: &str = "data/app/qhsk/kx19/f9b1/198d/qhskkx19f9b1198d5ne.css";
const UI: &str = "data/app/iplz/rq18/2e9d/8b80/iplzrq182e9d8b80fz2c9.css";

fn read(rel: &str) -> String {
    fs::read_to_string(Path::new(env!("CARGO_MANIFEST_DIR")).join(rel)).unwrap_or_else(|e| panic!("{}: {}", rel, e))
}

/// One spelling per value: lower case, no spaces.
fn norm(v: &str) -> String {
    v.chars().filter(|c| !c.is_whitespace()).collect::<String>().to_lowercase()
}

fn strip_comments(css: &str) -> String {
    let mut out = String::new();
    let mut rest = css;
    while let Some(i) = rest.find("/*") {
        out.push_str(&rest[..i]);
        rest = match rest[i + 2..].find("*/") { Some(j) => &rest[i + 2 + j + 2..], None => "" };
    }
    out.push_str(rest);
    out
}

/// The custom properties of a sheet's `:root { … }` blocks, in order.
fn root_vars(css: &str) -> BTreeMap<String, String> {
    let css = strip_comments(css);
    let mut vars = BTreeMap::new();
    let mut rest = css.as_str();
    while let Some(i) = rest.find(":root") {
        let after = &rest[i..];
        let (Some(open), Some(close)) = (after.find('{'), after.find('}')) else { break };
        for decl in after[open + 1..close].split(';') {
            if let Some((k, v)) = decl.split_once(':') {
                let k = k.trim();
                if k.starts_with("--") {
                    vars.insert(k.to_string(), norm(v));
                }
            }
        }
        rest = &after[close + 1..];
    }
    vars
}

/// What the guide says: (token, value) pairs, and every token it names.
fn guide() -> (Vec<(String, String, String)>, Vec<(String, String)>) {
    let mut values = Vec::new();
    let mut names = Vec::new();
    for doc in ["docs/design/DESIGN.md", "docs/design/bench.md"] {
        let text = read(doc);
        for line in text.lines() {
            let ticks: Vec<&str> = line.split('`').skip(1).step_by(2).collect();
            for t in &ticks {
                let name = t.split(':').next().unwrap().trim();
                if name.starts_with("--") && name[2..].chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-') {
                    names.push((name.to_string(), doc.to_string()));
                    // `--name: value` written out in the text
                    if let Some((_, v)) = t.split_once(':') {
                        values.push((name.to_string(), norm(v), doc.to_string()));
                    }
                }
            }
            // a table row: | `--name` | `#hex` | …
            let cells: Vec<&str> = line.split('|').map(|c| c.trim()).collect();
            if cells.len() > 2 && cells[1].starts_with("`--") && cells[2].starts_with("`#") {
                let name = cells[1].split('`').nth(1).unwrap_or("");
                let hexes: Vec<&str> = cells[2..].iter().filter(|c| c.starts_with("`#")).map(|c| c.trim_matches('`')).collect();
                if name.contains("-N") {
                    // the avatar table: one column per colour, 1 to 8
                    for (i, h) in hexes.iter().enumerate() {
                        values.push((name.replace("-N", &format!("-{}", i + 1)), norm(h), doc.to_string()));
                    }
                } else {
                    values.push((name.to_string(), norm(hexes[0]), doc.to_string()));
                }
            }
        }
    }
    (values, names)
}

#[test]
fn the_guide_values_are_app_tokens_values() {
    let tokens = root_vars(&read(TOKENS));
    let (values, _) = guide();
    assert!(values.len() > 30, "found only {} values in the guide: did its format change?", values.len());
    let wrong: Vec<String> = values
        .iter()
        .filter(|(n, v, _)| tokens.get(n) != Some(v))
        .map(|(n, v, d)| format!("{}: {} says {}, app.tokens has {:?}", n, d, v, tokens.get(n)))
        .collect();
    assert!(wrong.is_empty(), "app.tokens differs from the guide:\n{}", wrong.join("\n"));
}

#[test]
fn every_token_the_guide_names_is_in_app_tokens() {
    let tokens = root_vars(&read(TOKENS));
    let (_, names) = guide();
    let missing: Vec<String> = names
        .iter()
        .filter(|(n, _)| !n.contains("-N") && !tokens.contains_key(n))
        .map(|(n, d)| format!("{} (named in {})", n, d))
        .collect();
    assert!(missing.is_empty(), "app.tokens lacks:\n{}", missing.join("\n"));
}

#[test]
fn app_ui_repeats_app_tokens_exactly() {
    let tokens = root_vars(&read(TOKENS));
    let ui = root_vars(&read(UI));
    assert!(tokens.len() > 70, "app.tokens has only {} tokens: did the parser break?", tokens.len());
    let drift: Vec<String> = tokens
        .iter()
        .filter(|(n, v)| ui.get(*n) != Some(v))
        .map(|(n, v)| format!("{}: app.tokens {}, app.ui {:?}", n, v, ui.get(n)))
        .collect();
    assert!(drift.is_empty(), "app.ui has drifted from app.tokens:\n{}", drift.join("\n"));
}

/// The built-in themes (DESIGN.md §X.17): theme controls in the `app` library.
const THEMES: &[(&str, &str)] = &[
    ("graphite", "data/app/lips/rl1a/2b9e/0df1/lipsrl1a2b9e0df18s0.css"),
    ("half-light", "data/app/gkoz/yl1a/2b9e/0df1/gkozyl1a2b9e0df1di0.css"),
];

/// A theme is a look, never behavior: its css only sets tokens that
/// `app.tokens` declares, and only under `:root[data-theme="<its id>"]`, so it
/// reaches the pages that draw with the tokens and nothing else (a page that
/// draws its own screens keeps its look). Graphite, the default, sets none.
#[test]
fn themes_only_set_tokens_under_their_own_id() {
    let tokens = root_vars(&read(TOKENS));
    for (id, file) in THEMES {
        let css = strip_comments(&read(file));
        let want = format!(":root[data-theme=\"{}\"]", id);
        for block in css.split('}') {
            let block = block.trim();
            if block.is_empty() { continue; }
            let (sel, body) = block.split_once('{').unwrap_or_else(|| panic!("{}: not a rule: {}", id, block));
            assert_eq!(norm(sel), norm(&want), "{}: a rule outside its own theme: {}", id, sel.trim());
            for decl in body.split(';') {
                let decl = decl.trim();
                if decl.is_empty() { continue; }
                let name = decl.split(':').next().unwrap().trim();
                assert!(name.starts_with("--"), "{}: sets {}, not a token", id, name);
                assert!(tokens.contains_key(name), "{}: sets {}, which app.tokens doesn't declare", id, name);
            }
        }
    }
    assert!(strip_comments(&read(THEMES[0].1)).trim().is_empty(), "Graphite is app.tokens itself: its control adds nothing");
}
