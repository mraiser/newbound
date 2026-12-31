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

use std::collections::{BTreeMap, BTreeSet};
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
/// The kit's own stylesheets: app.ui (with its parts), app:header and the
/// bell (app.alerts). A theme may style only the classes these name.
const KIT_SHEETS: &[&str] = &[
    UI,
    "data/app/ylvm/kj1a/2867/dc4c/ylvmkj1a2867dc4cdp0.css",
    "data/app/nzyl/xi1a/27a0/b46f/nzylxi1a27a0b46f2j0.css",
];

/// A sheet's style rules as (selector, declarations), with the rules inside
/// `@media` blocks lifted out (their condition is kept in front of the
/// selector). Other at-rules come back with their prelude as the selector.
fn css_rules(css: &str) -> Vec<(String, String)> {
    let css = strip_comments(css);
    let mut out = Vec::new();
    let b = css.as_bytes();
    let (mut i, mut start) = (0, 0);
    while i < b.len() {
        if b[i] == b'{' {
            let prelude = css[start..i].trim().to_string();
            // the matching close
            let (mut depth, mut j) = (1, i + 1);
            while j < b.len() && depth > 0 {
                if b[j] == b'{' { depth += 1; }
                if b[j] == b'}' { depth -= 1; }
                j += 1;
            }
            let body = &css[i + 1..j.saturating_sub(1)];
            if prelude.starts_with("@media") {
                for (sel, decls) in css_rules(body) {
                    out.push((format!("{} {}", prelude, sel), decls));
                }
            } else {
                out.push((prelude, body.to_string()));
            }
            i = j;
            start = j;
            continue;
        }
        i += 1;
    }
    out
}

/// The selectors of a list, split on the commas outside parentheses.
fn selectors(list: &str) -> Vec<String> {
    let (mut out, mut cur, mut depth) = (Vec::new(), String::new(), 0);
    for c in list.chars() {
        match c {
            '(' => { depth += 1; cur.push(c); }
            ')' => { depth -= 1; cur.push(c); }
            ',' if depth == 0 => { out.push(cur.trim().to_string()); cur.clear(); }
            _ => cur.push(c),
        }
    }
    if !cur.trim().is_empty() { out.push(cur.trim().to_string()); }
    out
}

/// The class names a selector or a sheet names (`.nb-btn` → `nb-btn`).
fn class_names(text: &str) -> BTreeSet<String> {
    let mut out = BTreeSet::new();
    let b: Vec<char> = text.chars().collect();
    let mut i = 0;
    while i < b.len() {
        if b[i] == '.' && i + 1 < b.len() && (b[i + 1].is_ascii_alphabetic() || b[i + 1] == '-' || b[i + 1] == '_') {
            let mut j = i + 1;
            while j < b.len() && (b[j].is_ascii_alphanumeric() || b[j] == '-' || b[j] == '_') { j += 1; }
            out.insert(b[i + 1..j].iter().collect());
            i = j;
        } else {
            i += 1;
        }
    }
    out
}

/// What breaks the theme rules in one theme's css (DESIGN.md §X.17). A theme
/// is a look, never behavior. Its css:
/// - sets custom properties only in its own `:root[data-theme="<id>"]` rule
///   (also inside `@media`), and only tokens `app.tokens` declares, so it
///   never adds a name an app would have to know about;
/// - starts every selector with `:root[data-theme="<id>"]`, so it reaches
///   nothing while another theme is on;
/// - styles only the kit's own parts: every class it names is one app.ui,
///   app:header or the bell defines, never an app's own (no per-app css),
///   and no element by its id;
/// - loads nothing (no `url()`, no `@import`) and uses no at-rule but `@media`.
fn theme_problems(id: &str, css: &str, tokens: &BTreeMap<String, String>, kit: &BTreeSet<String>) -> Vec<String> {
    let mut bad = Vec::new();
    let css = strip_comments(css);
    let root = norm(&format!(":root[data-theme=\"{}\"]", id));
    if css.to_lowercase().contains("url(") {
        bad.push("loads something from elsewhere (url())".to_string());
    }
    for (sel, body) in css_rules(&css) {
        if sel.starts_with('@') && !sel.starts_with("@media") {
            bad.push(format!("an at-rule a theme doesn't use: {}", sel));
            continue;
        }
        // the selector after any @media condition
        let list = match sel.strip_prefix("@media") {
            Some(rest) => {
                let (mut depth, mut cut) = (0, rest.len());
                for (k, c) in rest.char_indices() {
                    if c == '(' { depth += 1; }
                    if c == ')' {
                        depth -= 1;
                        if depth == 0 && !rest[k + 1..].trim_start().starts_with("and") { cut = k + 1; break; }
                    }
                }
                rest[cut..].to_string()
            }
            None => sel.clone(),
        };
        for one in selectors(&list) {
            if !norm(&one).starts_with(&root) {
                bad.push(format!("a rule outside its own theme: {}", one));
            }
            if one.contains('#') {
                bad.push(format!("styles an element by its id: {}", one));
            }
            for c in class_names(&one) {
                if !kit.contains(&c) {
                    bad.push(format!("styles .{}, which isn't one of the kit's parts (app.ui, app:header, the bell)", c));
                }
            }
        }
        let is_root = selectors(&list).len() == 1 && norm(&list) == root;
        for decl in body.split(';') {
            let decl = decl.trim();
            if decl.is_empty() { continue; }
            let name = decl.split(':').next().unwrap().trim();
            if name.starts_with("--") && !is_root {
                bad.push(format!("sets {} outside its :root rule ({})", name, list.trim()));
            } else if name.starts_with("--") && !tokens.contains_key(name) {
                bad.push(format!("sets {}, which app.tokens doesn't declare", name));
            }
        }
    }
    bad
}

fn kit_classes() -> BTreeSet<String> {
    let mut kit = BTreeSet::new();
    for f in KIT_SHEETS {
        kit.extend(class_names(&strip_comments(&read(f))));
    }
    assert!(kit.contains("nb-btn") && kit.contains("nb-hdr") && kit.contains("nb-hdr-bell"), "the kit's sheets moved: {:?}", KIT_SHEETS);
    kit
}

/// Every built-in theme keeps the rules. Graphite, the default, is
/// app.tokens itself: its control adds nothing.
#[test]
fn themes_set_tokens_and_style_only_the_kits_parts() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    for (id, file) in THEMES {
        let bad = theme_problems(id, &read(file), &tokens, &kit);
        assert!(bad.is_empty(), "{}:\n{}", id, bad.join("\n"));
    }
    assert!(strip_comments(&read(THEMES[0].1)).trim().is_empty(), "Graphite is app.tokens itself: its control adds nothing");
}

/// The rules catch what they're for: each of these breaks exactly one.
#[test]
fn theme_rules_catch_what_breaks_them() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    let ok = ":root[data-theme=\"x\"] { --ground: #000; }\n:root[data-theme=\"x\"] :is(.nb-btn, .nb-hdr) img { color: red; }\n\
              @media (max-width: 759px) and (hover: none) { :root[data-theme=\"x\"] .nb-toast { left: 0; } :root[data-theme=\"x\"] { --text: #fff; } }";
    assert!(theme_problems("x", ok, &tokens, &kit).is_empty(), "{:?}", theme_problems("x", ok, &tokens, &kit));
    for wrong in [
        ".nb-btn { color: red; }",                                             // reaches every theme
        ":root[data-theme=\"x\"] .nb-btn, .nb-ib { color: red; }",             // the second selector does
        ":root[data-theme=\"y\"] .nb-btn { color: red; }",                     // another theme's
        ":root[data-theme=\"x\"] .ap-tile { color: red; }",                    // an app's own class
        ":root[data-theme=\"x\"] #main { color: red; }",                       // an element by its id
        ":root[data-theme=\"x\"] { --hl-glow: #fff; }",                        // a name apps would have to know
        ":root[data-theme=\"x\"] .nb-btn { --ground: #000; }",                 // a token outside :root
        ":root[data-theme=\"x\"] body { background: url(https://example.com/x.png); }", // loads something
        "@import \"other.css\"; :root[data-theme=\"x\"] { --ground: #000; }",  // loads something
        "@keyframes k { from { opacity: 0; } }",                               // an at-rule a theme doesn't use
        "@media (any-hover: none) { .nb-btn { color: red; } }",                // outside the theme, inside @media
    ] {
        assert!(!theme_problems("x", wrong, &tokens, &kit).is_empty(), "not caught: {}", wrong);
    }
}

/// Half-Light gives its own value for the tokens that make its look (the
/// walls, words, what you can press, the shapes, no shadows), so none of
/// Graphite's shows through by accident.
#[test]
fn half_light_sets_its_own_look() {
    let css = read(THEMES[1].1);
    let mut set = BTreeMap::new();
    for (sel, body) in css_rules(&css) {
        if norm(&sel) != norm(":root[data-theme=\"half-light\"]") { continue; }
        for decl in body.split(';') {
            if let Some((k, v)) = decl.split_once(':') {
                if k.trim().starts_with("--") { set.insert(k.trim().to_string(), norm(v)); }
            }
        }
    }
    let graphite = root_vars(&read(TOKENS));
    for t in ["--ground", "--panel", "--panel-2", "--panel-3", "--line", "--line-soft", "--text", "--text-dim", "--text-faint",
              "--accent", "--accent-dim", "--on-accent", "--accent-tint", "--danger", "--danger-text", "--danger-tint", "--good",
              "--glass", "--glass-edge", "--scrim", "--radius-control", "--radius-card", "--shadow-popover", "--shadow-drawer"] {
        let v = set.get(t).unwrap_or_else(|| panic!("Half-Light doesn't set {}", t));
        assert_ne!(Some(v), graphite.get(t), "Half-Light's {} is Graphite's value", t);
    }
}

/// A built-in theme may bring a script (its control's js facet, kit 10: app.ui
/// runs it while the theme is on). It is still a look, never behavior. Its
/// script:
/// - finds things on the page only by the kit's classes (the ones app.ui,
///   app:header or the bell define), never by an app's own;
/// - talks to no server and loads nothing: no fetch, XMLHttpRequest,
///   WebSocket, EventSource, beacon, import(), the kit's json or send_ (what
///   it needs comes through app.ui, e.g. ui.room);
/// - runs no code it builds (no eval, no new Function) and never sets the
///   theme itself.
/// Graphite has none.
fn script_problems(js: &str, kit: &BTreeSet<String>) -> Vec<String> {
    let mut bad = Vec::new();
    // comments out: /* */, and // at a line's start or after a space
    let code: String = strip_comments(js).lines()
        .map(|l| match l.find("//") { Some(i) if i == 0 || l[..i].ends_with(char::is_whitespace) => &l[..i], _ => l })
        .collect::<Vec<_>>().join("\n");
    for (what, why) in [
        ("fetch(", "talks to a server"), ("XMLHttpRequest", "talks to a server"), ("WebSocket", "talks to a server"),
        ("EventSource", "talks to a server"), ("sendBeacon", "talks to a server"), ("import(", "loads code"),
        ("json(", "talks to a server (the kit's json)"), ("send_", "talks to a server (a command)"),
        ("eval(", "runs code it builds"), ("new Function", "runs code it builds"),
        ("theme.set(", "sets the theme"), ("data-theme", "sets the theme"),
    ] {
        if code.contains(what) { bad.push(format!("{} ({})", why, what)); }
    }
    // the selectors it looks things up by
    for call in ["querySelector(", "querySelectorAll(", "closest(", "matches("] {
        for part in code.split(call).skip(1) {
            let q = part.trim_start();
            let Some(quote) = q.chars().next().filter(|c| *c == '\'' || *c == '"') else { continue };
            let Some(end) = q[1..].find(quote) else { continue };
            for c in class_names(&q[1..1 + end]) {
                if !kit.contains(&c) {
                    bad.push(format!("finds .{} by its class, which isn't one of the kit's parts", c));
                }
            }
        }
    }
    bad
}

#[test]
fn theme_scripts_use_only_the_kit_and_talk_to_no_server() {
    let kit = kit_classes();
    let graphite_js = THEMES[0].1.replace(".css", ".js");
    assert!(!Path::new(env!("CARGO_MANIFEST_DIR")).join(&graphite_js).exists(), "Graphite has no script");
    let js = read(&THEMES[1].1.replace(".css", ".js"));
    assert!(js.contains("effects:"), "Half-Light's script lists its effects");
    let bad = script_problems(&js, &kit);
    assert!(bad.is_empty(), "half-light's script:\n{}", bad.join("\n"));
}

/// The script rules catch what they're for.
#[test]
fn theme_script_rules_catch_what_breaks_them() {
    let kit = kit_classes();
    let ok = "var t = document.querySelectorAll('.nb-hdr .nb-home[data-x]');\n// fetch( in a comment is fine\nt.closest(\".nb-hdr\");";
    assert!(script_problems(ok, &kit).is_empty(), "{:?}", script_problems(ok, &kit));
    for wrong in [
        "document.querySelector('.appcard-wrap')",   // an app's own class
        "el.closest('.ap-tile .nb-hdr')",            // the same, in a longer selector
        "fetch('/app/apps')",                        // talks to a server
        "json('../app/apps', '', f)",                // the same, through the kit
        "eval(s)",                                   // runs code it builds
        "ui.theme.set('graphite')",                  // sets the theme
        "document.documentElement.setAttribute('data-theme', 'x')",
    ] {
        assert!(!script_problems(wrong, &kit).is_empty(), "not caught: {}", wrong);
    }
}
