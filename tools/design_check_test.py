#!/usr/bin/env python3
"""Self-tests for tools/design_check.py: each rule finds what it should and
nothing else. Reads the standard in docs/design/, so a guide change that moves
its wording fails here first.

    python3 tools/design_check_test.py

Standard library only.
"""
import os
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
os.chdir(ROOT)
import design_check as dc  # noqa: E402

STD = dc.Standard(ROOT)


def rules(text, path="data/calls/x/x.css", fields=()):
    """The rule IDs the check reports for one file's text."""
    found, _ = dc.Scanner(STD, (), fields).scan(path, text)
    return sorted(i.rule for i in found)


class Standard(unittest.TestCase):
    def test_reads_this_repo(self):
        self.assertRegex(STD.pin, r"^(mraiser/newbound@[0-9a-f]+|this repo)$")

    def test_new_tokens(self):
        t = STD.tokens
        self.assertEqual(t["--canvas-3d"], "#000000")
        self.assertEqual(t["--grid-3d"].lower(), "#4b8c2a")
        self.assertEqual(t["--this-device"].lower(), "#83bc00")
        self.assertEqual(t["--moon-chats"].lower(), "#56a3d9")
        self.assertEqual({n for n in t if n.startswith("--moon-")},
                         {"--moon-alerts", "--moon-alerts-gold", "--moon-chats", "--moon-camera",
                          "--moon-fillmore", "--moon-files"})
        # v1.10: moons take their app's icon colour; the Alerts moon is gold, the bell stays coral.
        self.assertEqual(t["--moon-camera"].lower(), "#56a3d9")
        self.assertEqual(t["--moon-alerts-gold"].lower(), "#f4c430")
        self.assertEqual(t["--moon-alerts"].lower(), "#e2725b")
        self.assertEqual(t["--avatar-8-text"].lower(), "#90d5c4")
        self.assertNotIn("--avatar-N", t)

    def test_size_tokens_from_app_tokens(self):
        # an app repo (checked with --root, nothing declared of its own) may use the
        # kit's size and spacing tokens: the tokens contract names them in app.tokens
        for name in ("--header-height", "--control-height", "--space-8", "--radius-control", "--row-height"):
            self.assertIn(name, STD.tokens)
        self.assertEqual(rules(".x { height: var(--header-height); padding: var(--space-8); border-radius: var(--radius-control); }"), [])
        self.assertEqual(rules(".x { height: var(--not-a-token); }"), ["D02"])

    def test_numbers(self):
        self.assertEqual(STD.radii, {8, 10})
        self.assertEqual(STD.pill_heights, {18, 24, 32})
        self.assertEqual(STD.phone, 760)
        self.assertEqual(STD.greens, {"#4b8c2a", "#83bc00"})
        self.assertIn("#e4567a", STD.icon_colours)  # icons.md v1.3 raspberry

    def test_v18(self):
        self.assertEqual(STD.tokens["--scrim"], "rgba(23,26,30,.7)")
        self.assertEqual(STD.breakpoints, {760})  # v1.14: no narrow width; the header goes compact when it doesn't fit
        self.assertEqual((STD.comp_spacing, STD.comp_sizes, STD.comp_radii), ({6, 10, 12, 14}, {12}, {4, 6}))  # v1.22: the search box's 12 px sides
        self.assertNotIn("--moon-alerts", STD.peers_only)  # v1.7: coral means alerts
        self.assertIn("--moon-alerts-gold", STD.peers_only)  # v1.10: the gold is the Alerts moon's only


class V17V18(unittest.TestCase):
    def test_alert_badge_may_use_coral(self):
        self.assertEqual(rules(".bell .badge { background: var(--moon-alerts); }"), [])

    def test_mask_is_not_a_colour(self):
        self.assertEqual(rules(".b { mask-image: radial-gradient(circle, transparent 10px, #000 10.5px); }"), [])

    def test_click_case_is_fine(self):
        self.assertEqual(rules(".b:focus:not(:focus-visible) { outline: none; }\n"
                               ".b:focus-visible { outline: 2px solid var(--accent); }"), [])

    def test_breakpoints(self):
        self.assertEqual(rules("@media (max-width: 640px) { .x { display: none; } }"), ["D21"])
        self.assertEqual(rules("@media (max-width: 759px) { .x { display: none; } }"), [])
        self.assertEqual(rules("@media (max-width: 1023px) { .x { display: none; } }"), ["D21"])  # v1.14
        self.assertEqual(rules("if (matchMedia('(max-width: 640px)').matches) go();", "data/calls/x/x.js"), ["D21"])

    def test_component_values_only_in_app_ui(self):
        css = ".nb-tab { padding: 0 10px; } .nb-chip { font-size: 12px; } .nb-menu button { border-radius: 6px; }"
        self.assertEqual(rules(css, dc.UI_CONTROL + ".css"), [])
        self.assertEqual(rules(css), ["D04", "D05", "D06"])

    def test_scrim_token(self):
        self.assertEqual(rules(".s { background: var(--scrim); }"), [])
        self.assertEqual(rules(".s { background: rgba(0, 0, 0, .5); }"), ["D01"])


class TokenFiles(unittest.TestCase):  # where the tokens are defined isn't checked
    TOKENS = ('@font-face {\n  font-family: "Newbound Sans";\n  font-weight: 700;\n}\n'
              ":root {\n  color-scheme: dark;\n  --paper: #f6f4ee;\n  --grid-3d: #4B8C2A;\n"
              "  --moon-alerts-gold: #F4C430;\n  --shadow-popover: 0 12px 32px\n    rgba(0,0,0,.6);\n"
              "  --sans: \"Newbound Sans\", system-ui, sans-serif;\n}\n")
    REST = (".x { color: #f6f4ee; }\n.lbl { font-size: 10px; }\n"
            ".nb-tab { padding: 0 10px; } .nb-row { padding: 0 9px; }\n")

    def test_token_definitions_skipped(self):
        for path in (dc.TOKENS_CONTROL + ".css", dc.UI_CONTROL + ".css"):
            self.assertEqual(rules(self.TOKENS, path), [], path)

    def test_same_text_elsewhere_is_checked(self):
        self.assertEqual(rules(self.TOKENS), ["D01", "D01", "D03", "D19", "W01"])
        self.assertEqual(rules(self.TOKENS, dc.UI_CONTROL + ".js"),
                         rules(self.TOKENS, "data/calls/x/x.js"))  # only the CSS defines tokens

    def test_rest_of_app_ui_still_checked(self):
        # A colour outside :root, a size off the scale, and X.14 component values: 10 px is
        # one of app.ui's own, 9 px isn't.
        self.assertEqual(rules(self.TOKENS + self.REST, dc.UI_CONTROL + ".css"), ["D01", "D04", "D05"])
        self.assertEqual(rules(self.TOKENS + self.REST, dc.TOKENS_CONTROL + ".css"), ["D01", "D04", "D05", "D05"])

    def test_only_custom_properties_in_root(self):
        self.assertEqual(rules(":root { --a: #123456; color: #123456; }", dc.TOKENS_CONTROL + ".css"), [])  # one line
        self.assertEqual(rules(":root {\n  --a: #123456;\n  color: #123456;\n}", dc.TOKENS_CONTROL + ".css"), ["D01"])
        self.assertEqual(rules(".x {\n  --a: #123456;\n}", dc.TOKENS_CONTROL + ".css"), ["D01"])

    def test_root_inside_media(self):
        css = "@media (prefers-reduced-motion: reduce) {\n  :root {\n    --glass: rgba(0,0,0,.5);\n  }\n}\n"
        self.assertEqual(rules(css, dc.TOKENS_CONTROL + ".css"), [])

    def test_theme_tokens_skipped_anywhere(self):
        # a theme's values for the tokens are its own (DESIGN.md §X.17), in any library
        css = ':root[data-theme="half-light"] {\n  --ground: #000000;\n  --panel: #1a1a1a;\n}\n'
        self.assertEqual(rules(css), [])
        self.assertEqual(rules(css.replace('"half-light"', "half-light")), [])
        # but only the custom properties, only in a theme's own :root rule, only in css
        self.assertEqual(rules(':root[data-theme="x"] {\n  --a: #123456;\n  color: #123456;\n}'), ["D01"])
        self.assertEqual(rules('.x[data-theme="x"] {\n  --a: #123456;\n}'), ["D01"])
        self.assertEqual(rules(':root[data-theme="x"] .y {\n  --a: #123456;\n}'), ["D01"])
        self.assertEqual(rules(css, "data/calls/x/x.js"), rules(css.replace("[data-theme=\"half-light\"]", ""), "data/calls/x/x.js"))

    def test_real_files_have_no_token_issues(self):
        # what each defines (kit 16: the look's tokens, --ground among them, are
        # app.graphite's; app.ui keeps the shared ones and the fonts)
        has = {dc.TOKENS_CONTROL + ".css": ("--ground:", "@font-face"), dc.UI_CONTROL + ".css": ("--space-8:", "@font-face"),
               dc.GRAPHITE_CONTROL + ".css": ("--ground:",)}
        self.assertEqual(set(has), set(dc.TOKEN_FILES))
        for path in dc.TOKEN_FILES:
            text = Path(path).read_text(encoding="utf-8")
            skip = dc.Scanner.token_lines(text)
            raw = text.split("\n")
            for want in has[path]:
                self.assertTrue(any(want in raw[n - 1] for n in skip), (path, want))
            found, _ = dc.Scanner(STD).scan(path, text)
            self.assertEqual([i for i in found if i.line in skip], [], path)


class FocusRing(unittest.TestCase):  # D14, W02
    def test_hover_look_alone(self):
        self.assertEqual(rules(".b:hover, .b:focus-visible { background: var(--panel-2); outline: none; }"), ["D14"])

    def test_ring_is_fine(self):
        self.assertEqual(rules(".b:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }"), [])
        self.assertEqual(rules(".b.main:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--panel), "
                               "0 0 0 4px var(--accent); }"), [])

    def test_focus_within_is_not_focus(self):
        self.assertEqual(rules(".row:focus-within { outline: none; }"), [])

    def test_click_ring(self):
        self.assertEqual(rules(".b:focus { outline: 2px solid var(--accent); }"), ["W02"])

    def test_fields_keep_the_ring_on_click(self):
        self.assertEqual(rules("input:focus, .x-input:focus { outline: 2px solid var(--accent); }"), [])
        self.assertEqual(rules(".cmp:focus { outline: 2px solid var(--accent); }", fields={"cmp"}), [])

    def test_waiver(self):
        self.assertEqual(rules(".b:focus-visible { outline: none; } /* design-ok: test */"), [])


class FieldRules(unittest.TestCase):  # D15
    def test_rule_in_placeholder(self):
        self.assertEqual(rules('<input placeholder="lowercase letters, digits and _ only">', "data/calls/x/x.html"),
                         ["D15"])
        self.assertEqual(rules("inp.placeholder = 'At least 8 characters';", "data/calls/x/x.js"), ["D15"])

    def test_pattern_without_help_line(self):
        self.assertEqual(rules('<input pattern="[a-z_]+" aria-label="Name">', "data/calls/x/x.html"), ["D15"])

    def test_help_line_linked(self):
        self.assertEqual(rules('<input pattern="[a-z_]+" placeholder="letters only" aria-describedby="h">',
                               "data/calls/x/x.html"), [])

    def test_plain_placeholder(self):
        self.assertEqual(rules("h += '<input class=\"x\" placeholder=\"Message '+esc(to)+'\">';", "data/calls/x/x.js"), [])


class Banners(unittest.TestCase):  # D16
    def test_floating(self):
        self.assertEqual(rules(".x-banner { position: fixed; top: 0; }"), ["D16"])

    def test_in_the_page(self):
        self.assertEqual(rules(".x-banner { position: sticky; top: 0; }"), [])
        self.assertEqual(rules(".x-banner button { position: absolute; }"), [])


class PhoneSheets(unittest.TestCase):  # D17
    def test_no_phone_rule(self):
        self.assertEqual(rules(".pop { position: absolute; width: 340px; }"), ["D17"])
        self.assertEqual(sorted(rules(".x-modal { width: 440px; }\n@media (max-width: 1024px) { .x-modal { width: 400px; } }")),
                         ["D17", "D21"])  # v1.14: 1024 px is no longer a breakpoint either

    def test_phone_rule(self):
        self.assertEqual(rules(".pop { position: absolute; width: 340px; }\n"
                               "@media (max-width: 759px) { .pop { left: 0; right: 0; bottom: 0; width: auto; } }"), [])

    def test_already_a_sheet(self):
        self.assertEqual(rules(".x-drawer { position: absolute; left: 0; right: 0; bottom: 0; }"), [])

    def test_not_a_dialog(self):
        self.assertEqual(rules(".x-popular { position: absolute; width: 340px; }"), [])


class Pills(unittest.TestCase):  # D18
    def test_wrong_height(self):
        self.assertEqual(rules(".count { height: 20px; padding: 0 4px; border-radius: 999px; font-size: 11px; }"), ["D18"])

    def test_right_height(self):
        self.assertEqual(rules(".count { height: 18px; padding: 0 4px; border-radius: 999px; font-size: 11px; }"), [])

    def test_round_things_without_text(self):
        self.assertEqual(rules(".sw { width: 36px; height: 20px; border-radius: 999px; }"), [])
        self.assertEqual(rules(".meter { height: 4px; border-radius: 999px; }"), [])
        self.assertEqual(rules(".dot { width: 8px; height: 8px; border-radius: 999px; font-size: 11px; }"), [])


class PeersOnly(unittest.TestCase):  # D19
    def test_peers_tokens_elsewhere(self):
        self.assertEqual(rules(".x { color: var(--this-device); }"), ["D19"])
        self.assertEqual(rules(".x { background: var(--moon-files); }"), ["D19"])

    def test_peers_tokens_in_peers(self):
        self.assertEqual(rules(".x { color: var(--this-device); }", "data/peer/x/x.css"), [])

    def test_green_literal(self):
        self.assertEqual(rules(".x { color: #83BC00; }"), ["D19"])

    def test_green_in_an_icon(self):
        self.assertEqual(rules('<svg viewBox="0 0 64 64"><path stroke="#4b8c2a"/></svg>', "data/calls/_ASSETS/x.svg"), [])


class PageTemplate(unittest.TestCase):  # D20
    def test_old_page(self):
        page = ("<html>\n<head>\n<meta name='viewport' content='width=device-width, initial-scale=1, "
                "maximum-scale=1'>\n</head>\n<body></body>\n</html>\n")
        self.assertEqual(rules(page, "data/calls/_APPS/calls/src/html/calls/index.html"), ["D20", "D20", "D20"])

    def test_good_page(self):
        page = ('<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta name="viewport" '
                'content="width=device-width, initial-scale=1">\n</head>\n<body></body>\n</html>\n')
        self.assertEqual(rules(page, "data/calls/x/index.html"), [])

    def test_fragment(self):
        self.assertEqual(rules('<div class="x"></div>', "data/calls/x/x.html"), [])


class Exceptions(unittest.TestCase):  # X.8 big emoji and own bold, X.10 button sides
    def test_big_emoji(self):
        self.assertEqual(rules(".msg.emoji-only { font-size: 48px; }"), [])
        self.assertEqual(rules(".msg { font-size: 48px; }"), ["D04"])

    def test_own_bold(self):
        self.assertEqual(rules(".msg strong, .msg b { font-weight: 700; }"), [])
        self.assertEqual(rules(".name { font-weight: 700; }"), ["W01"])

    def test_button_sides(self):
        self.assertEqual(rules(".x-btn { padding: 0 14px; }"), [])
        self.assertEqual(rules(".x-row { padding: 0 14px; }"), ["D05"])
        self.assertEqual(rules(".x-btn { padding: 14px 0; }"), ["D05"])  # sides only


def diff(path, *hunks):
    """`git diff -U0` text for one file: each hunk is (new_start, removed, added)."""
    out = ["diff --git a/%s b/%s" % (path, path), "index 1..2 100644", "--- a/" + path, "+++ b/" + path]
    for start, rem, add in hunks:
        out.append("@@ -%d,%d +%d,%d @@" % (start, len(rem), start, len(add)))
        out += ["-" + x for x in rem] + ["+" + x for x in add]
    return "\n".join(out) + "\n"


class RenamedClasses(unittest.TestCase):  # the ratchet: a renamed class isn't new styling
    P = "data/dev/x/x.css"

    def new(self, *hunks, path=None):
        return sorted(dc.new_lines_in_diff(diff(path or self.P, *hunks)).get(path or self.P, ()))

    def test_only_the_class_renamed(self):
        self.assertEqual(self.new((5, [".wb-left { gap: 6px; }", ".nb-workbench .wb-x { font-size: 10.5px; }"],
                                      [".ctls-left { gap: 6px; }", ".nb-ctls .ctls-x { font-size: 10.5px; }"])), [])

    def test_a_value_changed_too(self):
        self.assertEqual(self.new((5, [".wb-left { gap: 6px; }"], [".ctls-left { gap: 8px; }"])), [5])

    def test_a_declaration_added(self):
        self.assertEqual(self.new((5, [".wb-left { gap: 8px; }"], [".ctls-left { gap: 8px; color: red; }"])), [5])

    def test_element_or_id_changed(self):
        self.assertEqual(self.new((5, [".a div { gap: 6px; }", "#one { gap: 6px; }"],
                                      [".a span { gap: 6px; }", "#two { gap: 6px; }"])), [5, 6])

    def test_new_line_is_new(self):
        self.assertEqual(self.new((5, [], [".ctls-left { gap: 6px; }"])), [5])

    def test_one_old_line_covers_one_new_line(self):
        self.assertEqual(self.new((5, [".wb-a { gap: 6px; }"], [".ctls-a { gap: 6px; }", ".ctls-b { gap: 6px; }"])), [6])

    def test_only_within_its_hunk(self):
        self.assertEqual(self.new((5, [".wb-a { gap: 6px; }"], []), (20, [], [".ctls-a { gap: 6px; }"])), [20])

    def test_declaration_lines_compared_as_they_are(self):
        self.assertEqual(self.new((5, ["  gap: 6px;"], ["  gap: 6px;"])), [])
        self.assertEqual(self.new((5, ["  gap: 6px;"], ["  gap: 7px;"])), [5])

    def test_not_for_js_or_html(self):
        js = "data/dev/x/x.js"
        self.assertEqual(self.new((5, ["el.className = 'wb-a'; el.style.gap = '6px';"],
                                      ["el.className = 'ctls-a'; el.style.gap = '6px';"]), path=js), [5])

    def test_decimals_are_values_not_classes(self):
        self.assertEqual(self.new((5, [".a { font-size: 10.5px; }"], [".a { font-size: 11.5px; }"])), [5])

    def test_many_files(self):
        text = diff("data/a/a.css", (3, [".wb-a { gap: 6px; }"], [".ctls-a { gap: 6px; }"])) + \
            diff("data/b/b.css", (3, [".wb-a { gap: 6px; }"], [".ctls-a { gap: 7px; }"]))
        out = dc.new_lines_in_diff(text)
        self.assertEqual((sorted(out.get("data/a/a.css", ())), sorted(out["data/b/b.css"])), ([], [3]))


if __name__ == "__main__":
    os.chdir(ROOT)
    unittest.main(verbosity=1)
