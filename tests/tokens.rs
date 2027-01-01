//! Design tokens have one source: `app.tokens` (DESIGN.md §X.7, §X.15).
//!
//! - Every value the design guide writes down (`docs/design/DESIGN.md` and
//!   `bench.md`: a `--name: value` in the text, a `| --name | #hex |` table
//!   row, the avatar table) is what `app.tokens` declares.
//! - Every token the guide names exists in `app.tokens`.
//! - `app.ui` and `app.graphite` together repeat every `app.tokens` token
//!   with the same value, each token in one of them (kit 16): `app.ui`, the
//!   base, the ones every look shares; `app.graphite`, the flat look, the
//!   look's own, which Half-Light gives its own values. (Pages that load
//!   only the kit need them, and `app.tokens` can't be loaded everywhere: it
//!   also resets the page.)
//!
//! Plain file reads, no instance.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

const TOKENS: &str = "data/app/qhsk/kx19/f9b1/198d/qhskkx19f9b1198d5ne.css";
const UI: &str = "data/app/iplz/rq18/2e9d/8b80/iplzrq182e9d8b80fz2c9.css";
/// app.graphite, the flat look (kit 16): app.ui loads it after its own sheet
/// whenever the look on the page isn't made from Half-Light.
const GRAPHITE: &str = "data/app/lips/rl1a/2b9e/0df1/lipsrl1a2b9e0df18s0.css";
const HALF_LIGHT: &str = "data/app/gkoz/yl1a/2b9e/0df1/gkozyl1a2b9e0df1di0.css";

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
fn app_ui_and_graphite_repeat_app_tokens_exactly() {
    let tokens = root_vars(&read(TOKENS));
    let ui = root_vars(&read(UI));
    let flat = root_vars(&read(GRAPHITE));
    assert!(tokens.len() > 70, "app.tokens has only {} tokens: did the parser break?", tokens.len());
    assert!(flat.len() > 20, "app.graphite has only {} tokens: did the parser break?", flat.len());
    let both: Vec<&String> = ui.keys().filter(|n| flat.contains_key(*n)).collect();
    assert!(both.is_empty(), "in app.ui and app.graphite both (one place each): {:?}", both);
    let drift: Vec<String> = tokens
        .iter()
        .filter(|(n, v)| ui.get(*n).or(flat.get(*n)) != Some(v))
        .map(|(n, v)| format!("{}: app.tokens {}, app.ui {:?}, app.graphite {:?}", n, v, ui.get(n), flat.get(n)))
        .collect();
    assert!(drift.is_empty(), "app.ui and app.graphite have drifted from app.tokens:\n{}", drift.join("\n"));
}

/// The base leaves the look to the looks (kit 16): every token Half-Light
/// gives its own value is Graphite's in app.graphite, never in app.ui, so
/// Half-Light overrides nothing of the base's.
#[test]
fn the_base_leaves_the_looks_tokens_to_the_looks() {
    let ui = root_vars(&read(UI));
    let flat = root_vars(&read(GRAPHITE));
    let hl = half_light_tokens();
    let in_base: Vec<&String> = hl.keys().filter(|n| ui.contains_key(*n)).collect();
    assert!(in_base.is_empty(), "Half-Light sets these, so Graphite's value belongs in app.graphite, not app.ui: {:?}", in_base);
    let not_hl: Vec<&String> = flat.keys().filter(|n| !hl.contains_key(*n)).collect();
    assert!(not_hl.is_empty(), "app.graphite sets these, which every look shares (they belong in app.ui): {:?}", not_hl);
}

/// Half-Light's own token values: its unconditional `:root[data-theme="half-light"]` rule.
fn half_light_tokens() -> BTreeMap<String, String> {
    let mut set = BTreeMap::new();
    for (sel, body) in css_rules(&read(HALF_LIGHT)) {
        if norm(&sel) != norm(":root[data-theme=\"half-light\"]") { continue; }
        for decl in body.split(';') {
            if let Some((k, v)) = decl.split_once(':') {
                if k.trim().starts_with("--") { set.insert(k.trim().to_string(), norm(v)); }
            }
        }
    }
    set
}

/// The built-in themes with a sheet of their own scoped to their id
/// (DESIGN.md §X.17): Half-Light. Graphite, the flat look, is the kit's
/// (kit 16): see graphite_is_flat.
const THEMES: &[(&str, &str)] = &[
    ("half-light", HALF_LIGHT),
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
/// - loads nothing (no `url()`, no `@import`) and uses no at-rule but `@media`,
///   except `@view-transition { navigation: auto; }` inside
///   `@media (prefers-reduced-motion: no-preference)`: a theme may ask for a
///   page change to be a passage (Half-Light's), never while the person asks
///   for less motion. Its own rules then style the passage's pseudo-elements
///   like any other, under its `:root[data-theme="<id>"]`.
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
        // a page change as a passage, only while the person hasn't asked for less motion
        if sel.trim_end().ends_with("@view-transition") {
            let decls: String = body.split_whitespace().collect::<Vec<_>>().join(" ");
            let cond = norm(sel.trim_end().trim_end_matches("@view-transition"));
            if cond != norm("@media (prefers-reduced-motion: no-preference)") || decls.trim_end_matches(';').trim() != "navigation: auto" {
                bad.push(format!("a view transition outside @media (prefers-reduced-motion: no-preference), or more than navigation: auto: {}", sel));
            }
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

/// Every built-in theme keeps the rules.
#[test]
fn themes_set_tokens_and_style_only_the_kits_parts() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    for (id, file) in THEMES {
        let bad = theme_problems(id, &read(file), &tokens, &kit);
        assert!(bad.is_empty(), "{}:\n{}", id, bad.join("\n"));
    }
}

/// What breaks the flat look's rules (kit 16). app.graphite is the kit's
/// own sheet for the looks not made from Half-Light, loaded after app.ui's,
/// so it's written as app.ui is (no theme prefix: the same specificity and
/// place as the rules it took from app.ui). Its css:
/// - styles only the kit's parts (its classes are app.ui's), no element by
///   its id, loads nothing, and uses no at-rule but `@media`;
/// - sets tokens only in its `:root` rule, only tokens app.tokens declares;
/// - is flat: no filter, backdrop-filter, blend mode, animation or
///   transition;
/// - holds only what is Graphite's own: each token is one Half-Light gives
///   its own value, and each declaration one Half-Light draws its own way
///   (the same selector, the same property or a shorthand of it). So it
///   never decides anything on a Half-Light page, even if it were there.
fn flat_problems(css: &str, hl: &str, tokens: &BTreeMap<String, String>, kit: &BTreeSet<String>) -> Vec<String> {
    let mut bad = Vec::new();
    let css = strip_comments(css);
    if css.to_lowercase().contains("url(") || css.contains("@import") {
        bad.push("loads something from elsewhere".to_string());
    }
    let prefix = norm(":root[data-theme=\"half-light\"]");
    // Half-Light's (media condition, selector) -> properties
    let mut hl_props: BTreeMap<(String, String), BTreeSet<String>> = BTreeMap::new();
    for (sel, body) in css_rules(hl) {
        let (cond, list) = split_media(&sel);
        for one in selectors(&list) {
            let n = norm(&one);
            let Some(rest) = n.strip_prefix(&prefix) else { continue };
            let e = hl_props.entry((cond.clone(), rest.to_string())).or_default();
            for decl in body.split(';') {
                if let Some((k, _)) = decl.split_once(':') { e.insert(k.trim().to_lowercase()); }
            }
        }
    }
    let hl_tok = {
        let mut t = BTreeSet::new();
        for (sel, body) in css_rules(hl) {
            if norm(&sel) != prefix { continue; }
            for decl in body.split(';') {
                if let Some((k, _)) = decl.split_once(':') { t.insert(k.trim().to_string()); }
            }
        }
        t
    };
    for (sel, body) in css_rules(&css) {
        if sel.starts_with('@') && !sel.starts_with("@media") {
            bad.push(format!("an at-rule the flat look doesn't use: {}", sel));
            continue;
        }
        let (cond, list) = split_media(&sel);
        let is_root = norm(&list) == ":root";
        for one in selectors(&list) {
            if one.contains('#') { bad.push(format!("styles an element by its id: {}", one)); }
            if !is_root && norm(&one).starts_with(":root") { bad.push(format!("a rule scoped like a theme's: {}", one)); }
            for c in class_names(&one) {
                if !kit.contains(&c) { bad.push(format!("styles .{}, which isn't one of the kit's parts", c)); }
            }
        }
        for decl in body.split(';') {
            let Some((name, _)) = decl.split_once(':') else { continue };
            let name = name.trim().to_lowercase();
            if name.is_empty() { continue; }
            for light in ["filter", "backdrop-filter", "-webkit-backdrop-filter", "mix-blend-mode", "animation", "transition"] {
                if name == light || name.starts_with(&format!("{}-", light)) {
                    bad.push(format!("light or motion in the flat look: {} ({})", name, list.trim()));
                }
            }
            if name.starts_with("--") {
                if !is_root { bad.push(format!("sets {} outside its :root rule ({})", name, list.trim())); }
                else if !tokens.contains_key(&name) { bad.push(format!("sets {}, which app.tokens doesn't declare", name)); }
                else if !hl_tok.contains(&name) { bad.push(format!("sets {}, which Half-Light doesn't give its own value (every look shares it: app.ui)", name)); }
                continue;
            }
            if is_root { continue; }
            for one in selectors(&list) {
                let n = norm(&one);
                let mut has = hl_props.get(&(cond.clone(), n.clone())).cloned().unwrap_or_default();
                has.extend(hl_props.get(&(String::new(), n.clone())).cloned().unwrap_or_default());
                if !has.iter().any(|p| *p == name || name.starts_with(&format!("{}-", p))) {
                    bad.push(format!("{} {{ {} }}: Half-Light doesn't draw it its own way, so every look shares it (app.ui)", one, name));
                }
            }
        }
    }
    bad
}

/// A rule's `@media` condition (normalized, "" for none) and its selector list.
fn split_media(sel: &str) -> (String, String) {
    match sel.strip_prefix("@media") {
        Some(rest) => {
            let (mut depth, mut cut) = (0, rest.len());
            for (k, c) in rest.char_indices() {
                if c == '(' { depth += 1; }
                if c == ')' {
                    depth -= 1;
                    if depth == 0 && !rest[k + 1..].trim_start().starts_with("and") && !rest[k + 1..].trim_start().starts_with(',') { cut = k + 1; break; }
                }
            }
            (norm(&rest[..cut]), rest[cut..].to_string())
        }
        None => (String::new(), sel.to_string()),
    }
}

#[test]
fn graphite_is_flat() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    let css = read(GRAPHITE);
    assert!(css.contains("--ground"), "app.graphite holds Graphite's palette");
    let bad = flat_problems(&css, &strip_comments(&read(HALF_LIGHT)), &tokens, &kit);
    assert!(bad.is_empty(), "app.graphite:\n{}", bad.join("\n"));
}

/// The flat rules catch what they're for: each of these breaks one.
#[test]
fn flat_rules_catch_what_breaks_them() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    let hl = ":root[data-theme=\"half-light\"] { --ground: #000; --panel: #111; }\n\
              :root[data-theme=\"half-light\"] .nb-btn { background: none; border: 0; }\n\
              @media (max-width: 759px) { :root[data-theme=\"half-light\"] .nb-toast { padding: 0; } }";
    let ok = ":root { --ground: #171a1e; color-scheme: dark; }\n.nb-btn { background-color: red; border-left: 1px solid red; }\n\
              @media (max-width: 759px) { .nb-toast { padding-left: 4px; } }";
    assert!(flat_problems(ok, hl, &tokens, &kit).is_empty(), "{:?}", flat_problems(ok, hl, &tokens, &kit));
    for wrong in [
        ".nb-btn { color: red; }",                                   // Half-Light doesn't draw it its own way
        ".nb-toast { padding: 0; }",                                 // only on phones in Half-Light
        ":root { --line: #333; }",                                   // a token every look shares
        ":root { --hl-glow: #fff; }",                                // a name apps would have to know
        ".nb-btn { --ground: #000; }",                               // a token outside :root
        ".nb-btn { background: none; backdrop-filter: blur(4px); }", // light
        ".nb-btn { background: none; transition: background .2s; }",// motion
        ".ap-tile { background: none; }",                            // an app's own class
        "#main { background: none; }",                               // an element by its id
        ":root[data-theme=\"graphite\"] .nb-btn { background: none; }", // scoped like a theme
        "@keyframes k { from { opacity: 0; } }",                     // an at-rule
        ".nb-btn { background: url(x.png); }",                       // loads something
    ] {
        assert!(!flat_problems(wrong, hl, &tokens, &kit).is_empty(), "not caught: {}", wrong);
    }
}

/// The rules catch what they're for: each of these breaks exactly one.
#[test]
fn theme_rules_catch_what_breaks_them() {
    let tokens = root_vars(&read(TOKENS));
    let kit = kit_classes();
    let ok = ":root[data-theme=\"x\"] { --ground: #000; }\n:root[data-theme=\"x\"] :is(.nb-btn, .nb-hdr) img { color: red; }\n\
              @media (max-width: 759px) and (hover: none) { :root[data-theme=\"x\"] .nb-toast { left: 0; } :root[data-theme=\"x\"] { --text: #fff; } }\n\
              @media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }\n\
              :root[data-theme=\"x\"]::view-transition-group(*) { animation-delay: 1s; }";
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
        "@view-transition { navigation: auto; }",                              // a passage even with Reduce motion on
        "@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; types: x; } }", // more than the passage
        "::view-transition-group(*) { animation-delay: 1s; }",                 // every theme's passage
    ] {
        assert!(!theme_problems("x", wrong, &tokens, &kit).is_empty(), "not caught: {}", wrong);
    }
}

/// Half-Light gives its own value for the tokens that make its look (the
/// walls, words, what you can press, the shapes, no shadows), so none of
/// Graphite's shows through by accident.
#[test]
fn half_light_sets_its_own_look() {
    let css = read(HALF_LIGHT);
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
    let graphite_js = GRAPHITE.replace(".css", ".js");
    assert!(!Path::new(env!("CARGO_MANIFEST_DIR")).join(&graphite_js).exists(), "Graphite has no script");
    let js = read(&HALF_LIGHT.replace(".css", ".js"));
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
