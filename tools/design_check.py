#!/usr/bin/env python3
"""Design check for Newbound UI code. The rules are in docs/design/DESIGN.md.

Reads the numbers from the design standard in this repo (docs/design/DESIGN.md,
bench.md, icons.md) and checks the UI files under data/ (.css, .js, .html, .svg).
This is the home copy; app repos run the same file with their own --root, or a
copy pinned to a commit of this repo. Only rules a script can judge for certain are
here. Whether a screen looks right stays with people.

Ratchet: by default only lines added or changed against --base must comply.
Older lines are counted and summed up, never failed, so a change that touches
one line of an old file doesn't have to fix the whole file. A CSS line whose only
change is a renamed class in its selector (`.wb-left { gap: 6px }` becoming
`.ctls-left { gap: 6px }`) counts as old too: its declarations are word for word
what they were, so renaming a class never means restyling what it names.

    python3 tools/design_check.py                     changed lines vs origin/master
    python3 tools/design_check.py --base origin/master --committed   ignore uncommitted work
    python3 tools/design_check.py --all               full audit, never fails
    python3 tools/design_check.py --all --markdown docs/design-audit.md
    python3 tools/design_check.py --all --root ../peerchat   another app's checkout
    python3 tools/design_check_test.py                the check's own tests

A line that breaks a rule on purpose carries a comment `design-ok: <reason>`.

Where the tokens are defined isn't checked: in app.tokens and in app.ui's copy of
the tokens, the custom properties set in :root and the @font-face rules. The rest
of those two files is checked like any other (app.ui keeps its X.14 component values).

Rules (D = error on a changed line, W = warning only):
  D01 colour literal         colours come only from app.tokens (X.7, X.15)
  D02 unknown token          var(--x) must name an app.tokens token (X.7)
  D03 font family            fonts come from --sans, --mono or --disp (X.8)
  D04 font size              only the size scale (X.8)
  D05 spacing                margin, padding and gap use the spacing scale (X.14)
  D06 corner radius          8 or 10 px, fully round, or 25% for app tiles (X.14)
  D07 shadow                 only the three shadows in X.14
  D08 native picker          no native date or colour picker (X.11, bench 5.4)
  D09 hexagon                no ⬡ anywhere (DESIGN.md, bench 3.2 change)
  D10 icon effects           icons are flat: no gradient, filter, shadow,
                             non-scaling stroke (icons.md)
  D11 icon grid              icon viewBox and stroke width (icons.md)
  D12 tile plate             app tile plates are see-through (icons.md v1.1)
  D13 icon size              an SVG file has no fixed width or height (icons.md)
  D14 focus ring             keyboard focus is a 2 px amber ring on :focus-visible,
                             never the hover look alone (X.10, v1.4)
  D15 field rule             a rule a value must follow is a help line linked with
                             aria-describedby, not only a placeholder (X.11)
  D16 floating banner        a banner sits in the page, never floats over
                             controls (X.12)
  D17 phone sheet            under 760 px a popover, drawer or dialog is a
                             full-width sheet (X.12)
  D18 pill height            a fully round count, pill or banner is 18, 24 or
                             32 px tall (X.14)
  D19 Peers only             the Newbound greens and the Peers scene tokens
                             (--canvas-3d, --grid-3d, --this-device, --moon-*)
                             stay in icons and Peers (X.6, X.7)
  D20 page template          a page has a doctype and lang, and allows zoom
                             (X.15 phase 0, X.16)
  D21 breakpoint             a width breakpoint is 760 px (phones), the one
                             breakpoint; the header goes compact when it
                             doesn't fit, not at a width (X.2 v1.14, X.15 v1.8)
  W01 font weight            X.8 lists only 400 and 500 (700 for strong)
  W02 click ring             a ring on :focus shows on a mouse click too; use
                             :focus-visible (fields excepted) (X.10)

CSS rules are read per rule block for D14 to D18, so those see only .css
files, not styles written inside JS or HTML.

Needs git. Standard library only.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

DESIGN = "docs/design/DESIGN.md"
BENCH = "docs/design/bench.md"
ICONS = "docs/design/icons.md"
UI_ROOT = "data/"
UI_EXT = (".css", ".js", ".html", ".svg")

IN_CI = os.environ.get("GITHUB_ACTIONS") == "true"

# Names app.tokens (contract v1) already ships for things the standard
# describes in words but never names: the display face and the facet hues.
CONTRACT_NAMES = {"--disp": None, "--f-html": "html", "--f-css": "css", "--f-js": "js",
                  "--f-data": "data", "--f-3d": "3d", "--f-cmd": "commands"}

RULES = {
    "D01": "colour literal", "D02": "unknown token", "D03": "font family",
    "D04": "font size", "D05": "spacing", "D06": "corner radius", "D07": "shadow",
    "D08": "native picker", "D09": "hexagon", "D10": "icon effects",
    "D11": "icon grid", "D12": "tile plate", "D13": "icon size", "D14": "focus ring",
    "D15": "field rule", "D16": "floating banner", "D17": "phone sheet", "D18": "pill height",
    "D19": "Peers only", "D20": "page template", "D21": "breakpoint", "W01": "font weight", "W02": "click ring",
}

# The Peers app's library: the one place the Peers scene tokens belong (X.6).
PEERS_LIB = "peer"
# app.ui, the shared stylesheet: the one place the components' own values are allowed (X.14 v1.8).
UI_CONTROL = "data/app/iplz/rq18/2e9d/8b80/iplzrq182e9d8b80fz2c9"
# app.tokens, where the tokens are declared (X.7). It and app.ui's copy of the tokens
# (tests/tokens.rs keeps the two equal) are where the colours, fonts and sizes are defined,
# so their token definitions aren't checked: the custom properties set in :root, and the
# @font-face rules behind --sans and --mono. The rest of both files is checked as usual.
TOKENS_CONTROL = "data/app/qhsk/kx19/f9b1/198d/qhskkx19f9b1198d5ne"
# app.graphite, the flat look (kit 16): the look's tokens app.ui left to the looks, with
# Graphite's values, and the few rules Half-Light draws its own way, taken from app.ui
# as they were. It is part of the kit's sheet, so it's checked as app.ui is.
GRAPHITE_CONTROL = "data/app/lips/rl1a/2b9e/0df1/lipsrl1a2b9e0df18s0"
TOKEN_FILES = (TOKENS_CONTROL + ".css", UI_CONTROL + ".css", GRAPHITE_CONTROL + ".css")
# A theme (DESIGN.md §X.17) is a control whose css sets token values under
# :root[data-theme="<its id>"]: those blocks define tokens too, in any library (the
# Theme manager's themes may live anywhere), so their custom properties aren't checked
# either. Only the custom properties: anything else in such a block is checked as usual.
THEME_ROOT = re.compile(r""":root\[data-theme=(["']?)[\w.:-]+\1\]""")
DIALOG_WORDS = {"pop", "popover", "popup", "drawer", "dialog", "modal"}
FIELD_TAG = re.compile(r"<(?:input|textarea|select)\b[^>]*>|<\w+\b[^>]*(?:contenteditable|"
                       r"role\s*=\s*\\?[\"'](?:textbox|searchbox|combobox))[^>]*>", re.I)
INPUT_TAG = re.compile(r"<(input|textarea)\b[^>]*>", re.I)
# Words that make a placeholder a rule ("lowercase letters, digits and _ only").
RULE_WORDS = re.compile(r"\b(only|must|at least|at most|no more than|letters|digits|characters|"
                        r"lower-?case|upper-?case|no spaces|allowed|required)\b|\ba-z\b|\b0-9\b", re.I)
RING = re.compile(r"var\(\s*--accent\s*\)")
NO_OUTLINE = re.compile(r"^(none|0(px)?)$")

NAMED_COLOURS = ("black white red green blue yellow orange purple gray grey silver maroon "
                 "navy teal olive lime aqua fuchsia pink brown gold cyan magenta indigo violet "
                 "beige coral crimson khaki salmon tomato turquoise").split()
COLOUR_PROPS = re.compile(r"^(color|background(-color)?|border(-(top|right|bottom|left))?(-color)?|"
                          r"outline(-color)?|fill|stroke|box-shadow|text-shadow|caret-color|"
                          r"accent-color|text-decoration(-color)?|column-rule(-color)?)$")
HEX = re.compile(r"(?<![&\w])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])")
FUNC = re.compile(r"\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[^)]*\)", re.I)
PX = re.compile(r"(?<![\w.#-])(-?\d*\.?\d+)px\b")
WAIVER = re.compile(r"design-ok:\s*\S")
# CSS-like declarations inside JS or HTML strings: only properties we judge.
JS_DECL = re.compile(r"(?<![\w-])(color|background(?:-color)?|border(?:-(?:top|right|bottom|left))?(?:-color)?|"
                     r"outline(?:-color)?|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|"
                     r"font(?:-family|-size|-weight)?|margin(?:-[a-z-]+)?|padding(?:-[a-z-]+)?|gap|row-gap|"
                     r"column-gap|border(?:-[a-z]+)*-radius)\s*:\s*([^;'\"`}<>]*)")
CSS_DECL = re.compile(r"(?<![\w-])(-{0,2}[a-zA-Z][\w-]*)\s*:\s*([^;{}]*)")
JS_STYLE = re.compile(r"\.style\.(fontSize|fontFamily|fontWeight|margin\w*|padding\w*|gap|rowGap|columnGap|"
                      r"borderRadius|\w*[Rr]adius|boxShadow|color|background\w*|border\w*Color|fill|stroke)"
                      r"\s*=\s*['\"`]([^'\"`]*)['\"`]")
ATTR_COLOUR = re.compile(r"=\s*\\?['\"`]\s*(#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^)]*\))")
PICKER = re.compile(r"type\s*=\s*\\?['\"]?(date|datetime-local|month|week|color)\b", re.I)
HEXAGON = re.compile(r"⬡|&#x2b21;|&#11041;|\\u2b21", re.I)
ICON_FX = re.compile(r"<(linearGradient|radialGradient|filter)\b|\bfilter\s*=|drop-shadow|"
                     r"non-scaling-stroke", re.I)
SVG_TAG = re.compile(r"<svg\b[^>]*>", re.I)
G_TAG = re.compile(r"<g\b[^>]*>", re.I)


def camel_to_css(name):
    return re.sub(r"[A-Z]", lambda m: "-" + m.group(0).lower(), name)


def norm(v):
    return re.sub(r"(?<![\d.])0\.", ".", re.sub(r"\s+", "", v).lower())


class Standard:
    """The numbers, read from the pinned docs. Fails loudly if a doc changed shape."""

    def __init__(self, root):
        d = (root / DESIGN).read_text(encoding="utf-8")
        b = (root / BENCH).read_text(encoding="utf-8")
        i = (root / ICONS).read_text(encoding="utf-8")
        m = re.search(r"at commit `([0-9a-f]{40})`", d)
        if m:
            self.pin = m.group(1)
        else:
            r = subprocess.run(["git", "-C", str(root), "rev-parse", "--short", "HEAD"], capture_output=True, text=True)
            self.pin = "mraiser/newbound@" + r.stdout.strip() if r.returncode == 0 else "this repo"

        self.sizes = self._nums(d, r"\*\*Size scale:\*\*\s*([\d, ]+(?:and )?\d*) px", "the size scale (X.8)")
        self.spacing = self._nums(d, r"\*\*Spacing:\*\*[^.]*?one of ([\d, ]+(?:and )?\d*) px", "the spacing scale (X.14)")
        m = re.search(r"\*\*Corners:\*\*\s*(\d+) px for controls[^.]*?, (\d+) px for cards", d)
        if not m:
            self._shape("the corner radii (X.14)")
        self.radii = {int(m.group(1)), int(m.group(2))}
        self.tile_radius = "25%" if "App tiles keep 25%" in d else None
        # v1.1: avatar initials are sized to their circle (`font-size: 40cqh`), the one text off the scale.
        m = re.search(r"`font-size: (\d+cqh)`", d)
        self.initials = m.group(1) if m else None
        m = re.search(r"\*\*Depth:\*\*(.*)", d)
        self.shadows = [norm(s) for s in re.findall(r"`([^`]*rgba\([^`]*)`", m.group(1))] if m else []
        if len(self.shadows) < 3:
            self._shape("the three shadows (X.14)")

        # Token names and values: bench §5.2 table and facet line, DESIGN.md X.7.
        self.tokens = {}
        for name, val in re.findall(r"^\| `(--[\w-]+)` \| `([^`]+)` \|", b, re.M):
            self.tokens[name] = val
        facets = dict(re.findall(r"(\w+) `(#[0-9A-Fa-f]{6})`", b[b.find("Facet hues"):b.find("All neutrals")]))
        for name, key in CONTRACT_NAMES.items():
            self.tokens[name] = facets.get(key) if key else None
        for key in ("good", "danger"):
            self.tokens["--" + key] = facets.get(key)
        for name in re.findall(r"`(--[\w-]+)", d):
            self.tokens.setdefault(name, None)
        for name, val in re.findall(r"`(--[\w-]+):\s*([^`]+)`", d):
            self.tokens[name] = val.strip()
        if "--ground" not in self.tokens or "--danger-text" not in self.tokens:
            self._shape("the token names (bench 5.2, X.7)")
        # The tokens contract (docs/kit.md): every name app.tokens sets is stable and apps
        # may rely on it, the sizes and spacing too (--header-height, --space-8,
        # --radius-control…), which the guide describes in words but doesn't list. Read
        # them from app.tokens itself, so an app repo checked with --root knows them too
        # (in core they were only known because app.tokens declares them in data/).
        tok = root / (TOKENS_CONTROL + ".css")
        if tok.is_file():
            for name in re.findall(r"^\s*(--[\w-]+)\s*:", tok.read_text(encoding="utf-8"), re.M):
                self.tokens.setdefault(name, None)
        # v1.1 X.7: the avatar table names `--avatar-N` and `--avatar-N-text`, N = 1..8.
        m = re.search(r"\| `--avatar-N` \(circle\) \|(.*)\n\s*\| `--avatar-N-text` \(name\) \|(.*)", d)
        if m:
            for n, (circle, name) in enumerate(zip(re.findall(r"`(#[0-9A-Fa-f]{6})`", m.group(1)),
                                                   re.findall(r"`(#[0-9A-Fa-f]{6})`", m.group(2))), 1):
                self.tokens["--avatar-%d" % n] = circle
                self.tokens["--avatar-%d-text" % n] = name
            self.tokens.pop("--avatar-N", None)
            self.tokens.pop("--avatar-N-text", None)
        # v1.4 X.6/X.7: the moon colours are named in X.7 and valued in X.6 ("Alerts coral `#E2725B`").
        moons = dict((k.lower(), v) for k, v in re.findall(r"(\w+) \w+ `(#[0-9A-Fa-f]{6})`",
                                                             d[d.find("**Moons"):d.find("**This device")]))
        for name in [t for t in self.tokens if t.startswith("--moon-")]:
            self.tokens[name] = moons.get(name[len("--moon-"):], self.tokens[name])
        # Tokens only the Peers scene may use (X.6, X.7): its canvas, grid, own name and moons.
        self.peers_only = {t for t in self.tokens if t.startswith("--moon-")} | \
                          {t for t in ("--canvas-3d", "--grid-3d", "--this-device") if t in self.tokens}
        if len(self.peers_only) < 8:
            self._shape("the Peers tokens (X.6, X.7)")
        # v1.7 X.7: coral means alerts, on the bell's badge as well as on the Peers moons.
        if "**Coral means alerts**" in d:
            self.peers_only.discard("--moon-alerts")
        # The Newbound greens (X.7): icons, the Peers grid and the this-device name only.
        m = re.search(r"\*\*The Newbound greens\*\* are dark green `(#[0-9A-Fa-f]{6})` and lime `(#[0-9A-Fa-f]{6})`", d)
        if not m:
            self._shape("the Newbound greens (X.7)")
        self.greens = {m.group(1).lower(), m.group(2).lower()}

        # Badges and pills (X.14): fully round, with fixed heights.
        self.pill_heights = {int(n) for n in re.findall(r"\*\*(?:count|pill|banner)\*\* (\d+) px", d)}
        if len(self.pill_heights) < 3:
            self._shape("the count, pill and banner heights (X.14)")
        # Phones (X.12): under this width a dialog is a full-width sheet.
        m = re.search(r"\*\*Phones \(under (\d+) px\):\*\* every popover, drawer and dialog opens as a full-width sheet", d)
        if not m:
            self._shape("the phone width for sheets (X.12)")
        self.phone = int(m.group(1))
        # v1.8 X.15: one phone breakpoint. Until v1.14, X.2 also named a narrow width (1024 px) where
        # search turned into an icon; since v1.14 the header goes compact when it doesn't fit, so a
        # guide without that sentence has the phone breakpoint only.
        m = re.search(r"\*\*One phone breakpoint: (\d+) px\.\*\*", d)
        n = re.search(r"under (\d+) px the search box becomes a search icon", d)
        self.breakpoints = {int(x.group(1)) for x in (m, n) if x} | {self.phone}
        # v1.8 X.14: values the shared components (app.ui) may keep off the scales.
        self.comp_spacing, self.comp_sizes, self.comp_radii = set(), set(), set()
        m = re.search(r"\*\*Inside the shared components\*\*.*?\n((?:\s*\|.*\n)+)", d, re.S)
        if m:
            for v, kind in re.findall(r"^\s*\| (\d+) px ?(sides|gap|text|corners)? \|", m.group(1), re.M):
                {"text": self.comp_sizes, "corners": self.comp_radii}.get(kind, self.comp_spacing).add(int(v))
        # Exceptions to the scales, each tied to what it's for.
        m = re.search(r"\*\*Big emoji:\*\*[^.]*?at (\d+) px", d)
        self.emoji_size = int(m.group(1)) if m else None
        m = re.search(r"exception is bold that people write themselves[^.]*?uses (\d00)", d)
        self.own_bold = m.group(1) if m else None
        m = re.search(r"All buttons: \d+ px tall, (\d+) px side padding", d)
        self.button_sides = int(m.group(1)) if m and "one padding off the spacing scale" in d else None
        # v1.4 focus (X.10), field rules (X.11), banners (X.12), page template (X.15, X.16).
        for what, phrase in (("the keyboard focus ring (X.10)", "`:focus-visible` only"),
                             ("the field rules (X.11)", "Never only in the placeholder"),
                             ("the banners (X.12)", "They never float over controls"),
                             ("the page template (X.15)", "no `maximum-scale=1`")):
            if phrase not in d:
                self._shape(what)

        # Icons: palette from the front matter, grid from the coordinate table.
        fm = i.split("\n---", 1)[0]
        self.icon_colours = {c.lower() for c in re.findall(r'"(#[0-9a-fA-F]{6})"', fm)}
        self.grid = {}
        for vb, stroke in re.findall(r"^\|[^|]+\| `(0 0 \d+ \d+)` \|[^|]*\| ([\d.]+) ", i, re.M):
            self.grid[vb] = float(stroke)
        if len(self.grid) < 3 or not self.icon_colours:
            self._shape("the icon grid or palette (icons.md)")
        self.plate_see_through = 'fill="none"' in i and "see-through" in i

    @staticmethod
    def _nums(text, pattern, what):
        m = re.search(pattern, text)
        if not m:
            Standard._shape(what)
        return {int(n) for n in re.findall(r"\d+", m.group(1))}

    @staticmethod
    def _shape(what):
        sys.exit("design_check: couldn't read %s from the pinned docs. "
                 "Did a new copy change its wording? Update tools/design_check.py." % what)


class Issue:
    __slots__ = ("path", "line", "rule", "msg", "value")

    def __init__(self, path, line, rule, msg, value=""):
        self.path, self.line, self.rule, self.msg, self.value = path, line, rule, msg, value


def split_var(s, start):
    """s[start:] begins with 'var('. Returns (name, fallback or None, end index)."""
    depth, i = 0, start + 3
    comma = None
    while i < len(s):
        c = s[i]
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if depth == 0:
                break
        elif c == "," and depth == 1 and comma is None:
            comma = i
        i += 1
    inner_end = i
    name = s[start + 4:comma if comma else inner_end].strip()
    fb = s[comma + 1:inner_end].strip() if comma else None
    return name, fb, inner_end + 1


class Scanner:
    def __init__(self, std, declared=(), field_classes=()):
        self.std = std
        # Classes put on <input>, <textarea> or <select> anywhere: their :focus ring is right (X.11).
        self.field_classes = set(field_classes)
        self.sel = ""          # selectors of the CSS rule the current line is in
        self.peers_app = False
        self.in_ui = False
        # Custom properties any UI file sets (CSS, or JS like style="--h:120"):
        # local layout values, not colours from outside app.tokens.
        self.declared = set(declared)

    # ---------------------------------------------------------- text prep
    @staticmethod
    def css_lines(text):
        """Per line, only the characters that sit inside a declaration block."""
        out, buf, stack, sel = [], [], [], []
        in_comment = False
        i = 0
        while i < len(text):
            c = text[i]
            if in_comment:
                if text.startswith("*/", i):
                    in_comment = False
                    buf.append("  ")
                    i += 2
                    continue
                buf.append("\n" if c == "\n" else " ")
            elif text.startswith("/*", i):
                in_comment = True
                buf.append("  ")
                i += 2
                continue
            elif c == "{":
                head = "".join(sel).strip()
                stack.append("rules" if re.match(r"@(media|supports|container|layer|document)\b", head) else "decl")
                sel = []
                buf.append(" ")
            elif c == "}":
                if stack:
                    stack.pop()
                sel = []
                buf.append(";")
            elif c == "\n":
                buf.append("\n")
                if not (stack and stack[-1] == "decl"):
                    sel.append(" ")
            elif stack and stack[-1] == "decl":
                buf.append(c)
            else:
                sel.append(c)
                if c == ";":
                    sel = []
                buf.append(" ")
            i += 1
        out = "".join(buf).split("\n")
        return out

    @staticmethod
    def strip_block_comments(text, open_, close):
        out, i, depth = [], 0, False
        while i < len(text):
            if not depth and text.startswith(open_, i):
                depth = True
                out.append(" " * len(open_))
                i += len(open_)
                continue
            if depth and text.startswith(close, i):
                depth = False
                out.append(" " * len(close))
                i += len(close)
                continue
            c = text[i]
            out.append(c if (not depth or c == "\n") else " ")
            i += 1
        return "".join(out).split("\n")

    @staticmethod
    def css_blocks(text):
        """Style rules of a CSS file: [{sel, line, media, decls: [(prop, value, line)]}].
        `media` holds the heads of the at-rules around it ("@media (max-width: 759px)")."""
        clean = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)
        blocks, stack, head_start, i = [], [], 0, 0
        while i < len(clean):
            c = clean[i]
            if c == "{":
                head = clean[head_start:i].strip()
                if head.startswith("@"):
                    stack.append(("at", head))
                else:
                    end = clean.find("}", i)
                    end = len(clean) if end < 0 else end
                    body, decls, pos = clean[i + 1:end], [], i + 1
                    for m in re.finditer(r"([-\w]+)\s*:\s*([^;]*)", body):
                        decls.append((m.group(1).lower(), m.group(2).strip(),
                                      clean.count("\n", 0, pos + m.start()) + 1))
                    raw_head = clean[head_start:i]
                    first = head_start + len(raw_head) - len(raw_head.lstrip())
                    blocks.append({"sel": " ".join(head.split()), "line": clean.count("\n", 0, first) + 1,
                                   "media": [h for k, h in stack if k == "at"], "decls": decls,
                                   "end": clean.count("\n", 0, end) + 1})
                    i = end
                head_start = i + 1
            elif c == "}":
                if stack:
                    stack.pop()
                head_start = i + 1
            elif c == ";":
                head_start = i + 1  # @import ...; and friends (style blocks are skipped whole)
            i += 1
        return blocks

    @staticmethod
    def token_lines(text, themes_only=False):
        """Line numbers that define tokens: each `--name: value;` in a :root rule (all
        its lines), and every @font-face rule whole. Only for TOKEN_FILES. With
        themes_only (any other css file): only the custom properties set in a theme's
        :root[data-theme="<id>"] rule."""
        clean = re.sub(r"/\*.*?\*/", lambda m: re.sub(r"[^\n]", " ", m.group(0)), text, flags=re.S)
        line_of = lambda i: clean.count("\n", 0, i) + 1
        lines, head_start, i = set(), 0, 0
        while i < len(clean):
            c = clean[i]
            if c == "{":
                head = " ".join(clean[head_start:i].split())
                if head.startswith("@") and not head.lower().startswith("@font-face"):
                    head_start = i + 1  # @media and friends: look inside
                else:
                    end = clean.find("}", i)
                    end = len(clean) if end < 0 else end
                    if themes_only:
                        if THEME_ROOT.fullmatch(head):
                            for m in re.finditer(r"(-{2}[\w-]+)\s*:[^;]*", clean[i + 1:end]):
                                lines.update(range(line_of(i + 1 + m.start()), line_of(i + 1 + m.end()) + 1))
                    elif head.lower().startswith("@font-face"):
                        first = head_start + len(clean[head_start:i]) - len(clean[head_start:i].lstrip())
                        lines.update(range(line_of(first), line_of(end) + 1))
                    elif head == ":root":
                        for m in re.finditer(r"(-{2}[\w-]+)\s*:[^;]*", clean[i + 1:end]):
                            lines.update(range(line_of(i + 1 + m.start()), line_of(i + 1 + m.end()) + 1))
                    i = end
                    head_start = i + 1
            elif c in "};":
                head_start = i + 1
            i += 1
        return lines

    @staticmethod
    def subjects(sel):
        """The last compound selector of each selector in a list: what the rule styles."""
        out = []
        for part in re.split(r",(?![^()]*\))", sel):
            part = part.strip()
            if part:
                out.append(re.split(r"\s*[>+~]\s*|\s+(?![^()]*\))", part)[-1])
        return out

    # ---------------------------------------------------------- one file
    def scan(self, path, text):
        ext = Path(path).suffix
        raw = text.split("\n")
        declared = self.declared | set(re.findall(r"(--[\w-]+)\s*:", text))
        if ext == ".css":
            lines = self.css_lines(text)
        elif ext == ".js":
            lines = [l if not l.lstrip().startswith("//") else "" for l in self.strip_block_comments(text, "/*", "*/")]
        else:
            lines = self.strip_block_comments(text, "<!--", "-->")
        issues = []
        waived = 0
        blocks = self.css_blocks(text) if ext == ".css" else []
        sel_at = defaultdict(list)  # line -> selectors of the rules on it, for the exceptions
        for b in blocks:
            for n in range(b["line"], b["end"] + 1):
                sel_at[n].append(b["sel"])
        self.peers_app = path.startswith(UI_ROOT + PEERS_LIB + "/")
        self.in_ui = path.startswith(UI_CONTROL) or path.startswith(GRAPHITE_CONTROL)
        tokens = (self.token_lines(text) if path in TOKEN_FILES
                  else self.token_lines(text, themes_only=True) if ext == ".css" else set())
        for n, line in enumerate(lines, 1):
            if n in tokens:
                continue  # where the tokens are defined
            if n <= len(raw) and WAIVER.search(raw[n - 1]):
                waived += 1
                continue
            found = []
            self.sel = ", ".join(sel_at.get(n, ()))
            self.check_breakpoints(raw[n - 1] if n <= len(raw) else "", found)
            self.scan_line(ext, line, raw[n - 1] if n <= len(raw) else "", declared, found)
            for rule, msg, value in found:
                issues.append(Issue(path, n, rule, msg, value))
        self.sel = ""
        whole = []
        if ext == ".svg":
            self.scan_svg_file(path, text, issues)
        if ext == ".css":
            self.scan_css_blocks(path, blocks, whole)
        if ext == ".html":
            self.scan_page(path, text, whole)
        issues += [i for i in whole if i.line not in tokens and
                   not (i.line <= len(raw) and WAIVER.search(raw[i.line - 1]))]
        return issues, waived

    def check_breakpoints(self, raw, out):
        """D21: widths in @media and matchMedia are the guide's breakpoints (X.2, X.15 v1.8)."""
        if "@media" not in raw and "matchMedia" not in raw:
            return
        ok = set()
        for b in self.std.breakpoints:
            ok |= {b, b - 1, b + 1}  # max-width: 759px and min-width: 761px are the same line
        for m in re.finditer(r"\((?:max|min)-width\s*:\s*(\d+(?:\.\d+)?)px\s*\)", raw):
            if float(m.group(1)) not in ok:
                others = " or ".join(str(b) for b in sorted(self.std.breakpoints) if b != self.std.phone)
                where = ("phones switch at %d px and narrow windows at %s px; use those (X.2, X.15)"
                         % (self.std.phone, others) if others else
                         "the one breakpoint is %d px (phones); the header goes compact when it doesn't fit, "
                         "not at a width (X.2, X.15)" % self.std.phone)
                out.append(("D21", "breakpoint %spx: %s" % (m.group(1), where), m.group(1) + "px"))

    def scan_line(self, ext, line, raw, declared, out):
        if not line.strip():
            return
        if ext == ".css":
            decls = [(p.lower(), v) for p, v in CSS_DECL.findall(line)]
        elif ext == ".svg":
            decls = []
        else:
            decls = [(p.lower(), v) for p, v in JS_DECL.findall(line)]
            decls += [(camel_to_css(p), v) for p, v in JS_STYLE.findall(line)]
        colour_spans = []
        for prop, value in decls:
            self.check_decl(prop, value, declared, out, colour_spans)

        if ext != ".css":
            # Colours outside declarations: SVG attributes, canvas styles, rgb() anywhere.
            for m in ATTR_COLOUR.finditer(line):
                v = m.group(1)
                if ext == ".svg":
                    if v.lower() not in self.std.icon_colours:
                        out.append(("D01", "colour %s isn't in the icons.md palette" % v, v))
                elif not any(v in s for s in colour_spans):
                    out.append(("D01", "colour %s: use currentColor or a token (X.7)" % v, v))
            if ext != ".svg":
                for m in FUNC.finditer(line):
                    v = m.group(0)
                    if not any(v in s for s in colour_spans) and not ATTR_COLOUR.search(line[max(0, m.start() - 3):m.end()]):
                        out.append(("D01", "colour %s: use a token from app.tokens (X.7)" % v, v))

        for m in re.finditer(r"var\(\s*(--[\w-]+)", line):
            if m.group(1) not in self.std.tokens and m.group(1) not in declared:
                out.append(("D02", "%s isn't an app.tokens token (X.7)" % m.group(1), m.group(1)))
            elif m.group(1) in self.std.peers_only and not self.peers_app:
                out.append(("D19", "%s is for the Peers scene only (X.6, X.7)" % m.group(1), m.group(1)))
        if ext != ".svg":
            for k, (rule, msg, value) in enumerate(out):
                if rule == "D01" and value.lower() in self.std.greens:
                    out[k] = ("D19", "the Newbound green %s belongs to icons, the Peers grid (--grid-3d) and "
                              "the this-device name (--this-device); a green state uses --good (X.7)" % value, value)
        if ext in (".html", ".js"):
            self.check_fields(line, out)
        if PICKER.search(line):
            out.append(("D08", "native %s picker: use a Newbound control (X.11)" % PICKER.search(line).group(1).lower(), ""))
        if HEXAGON.search(raw):
            out.append(("D09", "the ⬡ glyph is gone everywhere (DESIGN.md, bench 3.2)", "⬡"))
        if ICON_FX.search(line) and ("<svg" in line or ext == ".svg" or "<path" in line):
            out.append(("D10", "icons are flat: no gradient, filter, shadow or non-scaling stroke (icons.md)", ICON_FX.search(line).group(0)))
        if ext != ".svg":
            for tag in SVG_TAG.findall(line):
                self.check_svg_tag(tag, None, out)

    # ---------------------------------------------------------- v1.4 rules
    def check_fields(self, line, out):
        """D15: a rule a value must follow is a help line under the field, linked with
        aria-describedby, never only the placeholder (X.11)."""
        for m in INPUT_TAG.finditer(line):
            tag = m.group(0)
            if re.search(r"aria-describedby", tag):
                continue
            ph = re.search(r"placeholder\s*=\s*\\?[\"']([^\"'\\]*)", tag)
            if re.search(r"\spattern\s*=", tag):
                out.append(("D15", "a field with a pattern: say its rule in a help line under it, linked "
                            "with aria-describedby (X.11)", "pattern"))
            elif ph and RULE_WORDS.search(ph.group(1)):
                out.append(("D15", "placeholder \"%s\" states a rule: put it in a help line under the field, "
                            "linked with aria-describedby (X.11)" % ph.group(1), ph.group(1)))
        for m in re.finditer(r"\.placeholder\s*=\s*['\"`]([^'\"`]*)", line):
            if RULE_WORDS.search(m.group(1)) and "aria-describedby" not in line:
                out.append(("D15", "placeholder \"%s\" states a rule: put it in a help line under the field, "
                            "linked with aria-describedby (X.11)" % m.group(1), m.group(1)))

    def is_field(self, subject):
        if re.match(r"(input|textarea|select)\b", subject) or "contenteditable" in subject:
            return True
        names = re.findall(r"\.([\w-]+)", subject)
        return any(n in self.field_classes for n in names) or \
            any(re.search(r"input|field|textarea|select|search", n) for n in names)

    def scan_css_blocks(self, path, blocks, out):
        """D14, W02, D16, D17, D18: rules that need the whole CSS rule block."""
        phone_tokens, dialogs = set(), []
        for b in blocks:
            subs = self.subjects(b["sel"])
            decl = {}
            for prop, value, line in b["decls"]:
                decl[prop] = (value.replace("!important", "").strip().lower(), line)
            val = lambda p: decl[p][0] if p in decl else None
            ring = any(p in decl and RING.search(decl[p][0]) for p in ("outline", "outline-color", "box-shadow"))

            # D14: focus takes the outline away and draws no ring: the hover look alone (X.10).
            parts = [x.strip() for x in re.split(r",(?![^()]*\))", b["sel"]) if x.strip()]
            focus = [x for x in parts if re.search(r":focus(-visible)?(?![-\w])", self.subjects(x)[0])
                     and ":not(:focus-visible)" not in x]
            off = next((p for p in ("outline", "outline-style", "outline-width")
                        if p in decl and NO_OUTLINE.match(decl[p][0])), None)
            if focus and off and not ring:
                out.append(Issue(path, decl[off][1], "D14",
                                 "%s takes the outline away and draws no ring: keyboard focus is a 2 px amber "
                                 "ring on :focus-visible, not the hover look (X.10)" % ", ".join(focus), focus[0]))
            # W02: a ring on plain :focus shows on a mouse click too, except on text fields (X.10, X.11).
            click = [x for x in parts if re.search(r":focus(?![-\w])", self.subjects(x)[0])
                     and not self.is_field(self.subjects(x)[0])]
            if click and ring:
                line = next(decl[p][1] for p in ("outline", "outline-color", "box-shadow")
                            if p in decl and RING.search(decl[p][0]))
                out.append(Issue(path, line, "W02", "%s shows the ring on a mouse click too: use :focus-visible "
                                 "(fields keep it on click) (X.10)" % ", ".join(click), click[0]))
            # D16: a banner floats over the page instead of sitting in it (X.12).
            pos = val("position")
            if pos in ("fixed", "absolute"):
                for x in subs:
                    if re.search(r"[.#][\w-]*banner", x):
                        out.append(Issue(path, decl["position"][1], "D16",
                                         "%s is position: %s: a banner sits in the page under the header and "
                                         "pushes the content down, never over controls (X.12)" % (x, pos), x))
            # D18: a fully round count, pill or banner has a fixed height from X.14.
            r = val("border-radius")
            h = re.fullmatch(r"(\d+)px", val("height") or "")
            texty = "font-size" in decl or "font" in decl or \
                any(re.search(r"[.#][\w-]*(pill|badge|count|chip|banner|tag)", x) for x in subs)
            if r and re.fullmatch(r"\d{3,}px", r) and int(r[:-2]) >= 999 and h and texty and val("width") != val("height"):
                if int(h.group(1)) not in self.std.pill_heights:
                    out.append(Issue(path, decl["height"][1], "D18",
                                     "%s is fully round and %s px tall: a count, pill or banner is %s px (X.14)"
                                     % (", ".join(subs), h.group(1), self.scale(self.std.pill_heights)),
                                     h.group(0)))
            # D17, part 1: which dialogs this file has, and which it styles for phones.
            tokens = set()
            for x in subs:
                if re.match(r"dialog\b", x):
                    tokens.add("dialog")
                for name in re.findall(r"[.#]([\w-]+)", x):
                    if set(re.split(r"[-_]", name)) & DIALOG_WORDS:
                        tokens.add(name)
            media = " ".join(b["media"])
            narrow = [int(n) for n in re.findall(r"max-width\s*:\s*(\d+)px", media)]
            wide = [int(n) for n in re.findall(r"min-width\s*:\s*(\d+)px", media)]
            for t in re.findall(r"[\w-]+", b["sel"]):
                if any(n <= self.std.phone for n in narrow) or any(n >= self.std.phone - 1 for n in wide):
                    phone_tokens.add(t)
            if tokens and not media:
                sheet = (val("left") in ("0", "0px") and val("right") in ("0", "0px")) or \
                        val("inset") in ("0", "0px") or val("width") in ("100%", "100vw")
                if not sheet and (val("width") or pos in ("fixed", "absolute")):
                    dialogs.append((b, tokens))
        # D17, part 2: each dialog needs a rule for phones, where it becomes a full-width sheet (X.12).
        seen = set()
        for b, tokens in dialogs:
            for t in sorted(tokens - seen):
                seen.add(t)
                if t not in phone_tokens:
                    out.append(Issue(path, b["line"], "D17",
                                     "%s is a dialog with no phone rule: under %d px it opens as a full-width sheet "
                                     "from the bottom (add it to an @media (max-width: %dpx) block) (X.12)"
                                     % (("." + t) if t != "dialog" else t, self.std.phone, self.std.phone - 1), t))

    def scan_page(self, path, text, out):
        """D20: a page has a doctype, lang, and lets people zoom (X.15 phase 0, X.16)."""
        if not re.search(r"<html\b|<head\b|<!doctype", text, re.I):
            return  # a fragment (a control's HTML), not a page
        def line_of(i):
            return text.count("\n", 0, i) + 1
        start = len(text) - len(text.lstrip())
        if not re.match(r"<!doctype html\s*>", text[start:], re.I):
            out.append(Issue(path, line_of(start), "D20", "a page starts with <!DOCTYPE html> (X.15 phase 0)", "doctype"))
        m = re.search(r"<html\b[^>]*>", text, re.I)
        if not m or not re.search(r"\slang\s*=", m.group(0)):
            out.append(Issue(path, line_of(m.start() if m else start), "D20",
                             "the page needs <html lang=\"en\"> (X.15 phase 0, X.16)", "lang"))
        for m in re.finditer(r"<meta\b[^>]*>", text, re.I):
            t = m.group(0)
            z = re.search(r"maximum-scale\s*=\s*1(\.0*)?(?![\d.])|user-scalable\s*=\s*(no|0)\b", t, re.I)
            if "viewport" in t and z:
                out.append(Issue(path, line_of(m.start()), "D20",
                                 "the viewport blocks zoom (%s): people must be able to pinch-zoom (X.15 phase 0, X.16)"
                                 % z.group(0), z.group(0)))

    # ---------------------------------------------------------- declarations
    def resolve_vars(self, value, out, spans):
        """Removes var(...) groups. A literal fallback must equal the token's value."""
        s, res, i = value, [], 0
        while True:
            j = s.find("var(", i)
            if j < 0:
                res.append(s[i:])
                break
            res.append(s[i:j])
            name, fb, end = split_var(s, j)
            if fb:
                inner = self.resolve_vars(fb, out, spans) if "var(" in fb else fb
                known = self.std.tokens.get(name)
                lit = [m.group(0) for m in HEX.finditer(inner)] + [m.group(0) for m in FUNC.finditer(inner)]
                for v in lit:
                    if known and norm(v) == norm(known):
                        spans.append(v)
                    elif known is None and name in self.std.tokens:
                        spans.append(v)  # the standard names it but gives no value to compare
                    else:
                        spans.append(v)
                        out.append(("D01", "fallback %s for %s isn't the token's value %s (X.7)" % (v, name, known or "?"), v))
            res.append(" ")
            i = end
        return "".join(res)

    def check_decl(self, prop, value, declared, out, spans):
        value = value.replace("!important", "").strip()
        if not value:
            return
        if re.match(r"^(-webkit-)?mask(-image)?$", prop):
            return  # a mask's colours only say what shows through; nothing is painted in them
        bare = self.resolve_vars(value, out, spans)

        if prop == "box-shadow" or "drop-shadow" in bare:
            if norm(value) in self.std.shadows or norm(bare) in self.std.shadows:
                spans.extend(m.group(0) for m in FUNC.finditer(value))
            else:
                for m in list(HEX.finditer(bare)) + list(FUNC.finditer(bare)):
                    spans.append(m.group(0))
                    out.append(("D07", "shadow `%s` isn't one of the three in X.14" % value.strip(), value.strip()))
                    break
        for m in list(HEX.finditer(bare)) + list(FUNC.finditer(bare)):
            if m.group(0) in spans:
                continue
            spans.append(m.group(0))
            shown = m.group(0)
            if "  " in shown:  # a var() was inside: show what the code says
                f = re.search(re.escape(shown.split("(")[0]) + r"\([^;]*?\)\s*(?=[,;]|$)", value)
                shown = f.group(0).strip() if f else shown
            what = "declares its own colour" if prop.startswith("--") else "use a token from app.tokens"
            out.append(("D01", "colour %s in %s: %s (X.7)" % (shown, prop, what), shown))
        if COLOUR_PROPS.match(prop):
            for w in re.findall(r"[a-zA-Z]+", bare):
                if w.lower() in NAMED_COLOURS:
                    out.append(("D01", "colour `%s` in %s: use a token from app.tokens (X.7)" % (w, prop), w.lower()))

        if prop == "font-family":
            left = re.sub(r"\b(inherit|initial|unset)\b|,", " ", bare).strip()
            if left:
                out.append(("D03", "font-family `%s`: use var(--sans), var(--mono) or var(--disp) (X.8)" % value, value))
        elif prop == "font":
            if not re.fullmatch(r"\s*(inherit|initial|unset)\s*", bare):
                rest = bare
                m = re.search(r"(?<![\w.])(\d*\.?\d+)(px|em|rem|%|pt)(?:\s*/\s*[\d.]+\w*%?)?", rest)
                if m:
                    self.check_size(m.group(0).split("/")[0].strip(), out)
                    rest = rest[:m.start()] + rest[m.end():]
                    self.check_weight(rest[:m.start()], out)
                rest = re.sub(r"\b(normal|italic|oblique|bold|bolder|lighter|small-caps|\d{3})\b|,", " ", rest).strip()
                if rest:
                    out.append(("D03", "font family `%s`: use var(--sans), var(--mono) or var(--disp) (X.8)" % rest, rest))
        elif prop == "font-size":
            if "var(" not in value:
                self.check_size(bare.strip(), out)
        elif prop == "font-weight":
            self.check_weight(bare, out)
        elif re.match(r"^(margin|padding)(-[a-z-]+)?$|^(row-|column-)?gap$", prop):
            # A button's side padding is the one value off the scale (X.10): padding-left/right/inline,
            # or the 2nd and 4th value of the padding shorthand.
            button = self.std.button_sides and re.search(r"btn|button", self.sel, re.I)
            for m in PX.finditer(bare):
                v, k = m.group(1), len(bare[:m.start()].split())  # k: which value of the shorthand
                n = abs(float(v))
                if button and n == self.std.button_sides and \
                        (re.match(r"padding-(left|right|inline)", prop) or (prop == "padding" and k in (1, 3))):
                    continue
                if n and self.in_ui and n in self.std.comp_spacing:
                    continue  # a component's own value (X.14 v1.8)
                if n and n not in self.std.spacing:
                    out.append(("D05", "%s %spx: spacing is one of %s px (X.14)" % (prop, v, self.scale(self.std.spacing)), "%spx" % v))
        elif re.match(r"^border(-[a-z]+)*-radius$", prop):
            for tok in re.split(r"[\s/]+", bare.strip()):
                if not tok or tok in ("0", "inherit", "initial", "unset"):
                    continue
                m = re.fullmatch(r"(\d*\.?\d+)(px|%)", tok)
                ok = False
                if m:
                    n, unit = float(m.group(1)), m.group(2)
                    ok = (unit == "px" and (n == 0 or n in self.std.radii or n >= 999 or
                                            (self.in_ui and n in self.std.comp_radii))) or \
                         (unit == "%" and (n >= 50 or (self.std.tile_radius and tok == self.std.tile_radius)))
                if not ok:
                    out.append(("D06", "radius %s: corners are %s px, fully round, or 25%% for app tiles (X.14)"
                                % (tok, " or ".join(str(r) for r in sorted(self.std.radii))), tok))

    def check_size(self, v, out):
        if re.fullmatch(r"inherit|initial|unset|", v):
            return
        if self.std.initials and v == self.std.initials:
            return
        if self.std.emoji_size and v == "%dpx" % self.std.emoji_size and "emoji" in self.sel.lower():
            return  # big emoji (X.8)
        m = re.fullmatch(r"(\d*\.?\d+)px", v)
        if m and self.in_ui and float(m.group(1)) in self.std.comp_sizes:
            return  # a component's own size, e.g. chip labels (X.14 v1.8)
        if not m or float(m.group(1)) not in self.std.sizes:
            out.append(("D04", "font size %s: the scale is %s px (X.8)" % (v, self.scale(self.std.sizes)), v))

    def check_weight(self, v, out):
        for w in re.findall(r"\b([1-9]00|bold|bolder)\b", v):
            if w == self.std.own_bold and self.sel and \
                    all(re.match(r"(strong|b)\b", x) for x in self.subjects(self.sel)):
                continue  # bold people write themselves (X.8)
            if w not in ("400", "500"):
                out.append(("W01", "font weight %s: X.8 lists 400 and 500" % w, w))

    @staticmethod
    def scale(s):
        return ", ".join(str(n) for n in sorted(s))

    # ---------------------------------------------------------- icons
    def check_svg_tag(self, tag, group, out):
        m = re.search(r'viewBox\s*=\s*\\?["\']([^"\'\\]+)', tag)
        if not m:
            return
        vb = " ".join(m.group(1).split())
        if vb not in self.std.grid:
            out.append(("D11", "icon viewBox \"%s\": use %s (icons.md)" % (vb, ", ".join('"%s"' % g for g in self.std.grid)), vb))
            return
        sw = re.search(r'stroke-width\s*=\s*\\?["\']([\d.]+)', tag)
        scale = 1.0
        if not sw and group:
            sw = re.search(r'stroke-width\s*=\s*["\']([\d.]+)', group)
            sc = re.search(r"scale\(\s*([\d.]+)", group)
            scale = float(sc.group(1)) if sc else 1.0
        if sw:
            eff = float(sw.group(1)) * scale
            want = self.std.grid[vb]
            if abs(eff - want) > 0.01:
                out.append(("D11", "stroke %.2f on a %s grid: icons.md says %s" % (eff, vb.split()[-1], want), "%.2f" % eff))

    def scan_svg_file(self, path, text, issues):
        def line_of(i):
            return text.count("\n", 0, i) + 1
        m = SVG_TAG.search(text)
        if not m:
            return
        tag = m.group(0)
        if re.search(r"\s(width|height)\s*=", tag):
            issues.append(Issue(path, line_of(m.start()), "D13", "an SVG file sets no width or height; the page sizes it (icons.md)"))
        g = G_TAG.search(text, m.end())
        found = []
        self.check_svg_tag(tag, g.group(0) if g else None, found)
        for rule, msg, value in found:
            issues.append(Issue(path, line_of(m.start()), rule, msg, value))
        for r in re.finditer(r"<rect\b[^>]*>", text):
            t = r.group(0)
            if re.search(r'width="63"', t) and re.search(r'height="63"', t) and self.std.plate_see_through:
                fill = re.search(r'fill="([^"]*)"', t)
                if not fill or fill.group(1) != "none":
                    issues.append(Issue(path, line_of(r.start()), "D12",
                                        "app tile plate has a fill: tiles are see-through, fill=\"none\" (icons.md v1.1)",
                                        fill.group(1) if fill else ""))


# -------------------------------------------------------------- git
def git(*args):
    r = subprocess.run(["git", *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise RuntimeError("git %s: %s" % (" ".join(args), r.stderr.strip()))
    return r.stdout


def ui_file(p):
    return p.startswith(UI_ROOT) and p.endswith(UI_EXT)


def all_files(committed):
    files = git("ls-files", "-z", "--", UI_ROOT).split("\0")
    if not committed:
        files += git("ls-files", "-z", "-o", "--exclude-standard", "--", UI_ROOT).split("\0")
    return sorted({f for f in files if f and ui_file(f)})


def read(path, committed):
    if committed:
        try:
            return git("show", "HEAD:" + path)
        except RuntimeError:
            return None
    p = Path(path)
    return p.read_text(encoding="utf-8", errors="replace") if p.exists() else None


_CLASS = re.compile(r"\.-?[A-Za-z_][\w-]*")


def same_but_class_names(path, line):
    """A CSS line with every class name in its selector (the text before `{`)
    blanked, so a line that only renamed a class compares equal to the old one.
    Declarations are compared word for word. Other files and lines without `{`
    are returned as they are."""
    if not path.endswith(".css") or "{" not in line:
        return line
    sel, rest = line.split("{", 1)
    return _CLASS.sub(".*", sel) + "{" + rest


def new_lines_in_diff(diff):
    """{path: set of new line numbers} from `git diff -U0` output: the lines
    added or changed, less the CSS lines whose only change is a renamed class
    (same_but_class_names), each matched to a removed line of the same hunk."""
    out = defaultdict(set)
    path, removed, added = None, Counter(), []

    def close():
        # each removed line can stand for one added line, no more
        for n, text in added:
            key = same_but_class_names(path, text)
            if removed[key] > 0:
                removed[key] -= 1
            else:
                out[path].add(n)

    for line in diff.splitlines():
        if line.startswith("+++ ") or line.startswith("@@"):
            close()
            removed, added = Counter(), []
            if line.startswith("+++ "):
                p = line[4:]
                path = p[2:] if p.startswith("b/") else None
            elif path and ui_file(path):
                m = re.search(r"\+(\d+)(?:,(\d+))?", line)
                start = int(m.group(1))
                nxt = start
        elif path and ui_file(path) and not line.startswith("--- "):
            if line.startswith("-"):
                removed[same_but_class_names(path, line[1:])] += 1
            elif line.startswith("+"):
                added.append((nxt, line[1:]))
                nxt += 1
    close()
    return out


def changed_lines(base, committed):
    """{path: set of new line numbers} for lines added or changed since base."""
    mb = git("merge-base", base, "HEAD").strip()
    args = ["diff", "-U0", "--no-color", "--no-ext-diff", mb] + (["HEAD"] if committed else []) + ["--", UI_ROOT]
    out = new_lines_in_diff(git(*args))
    if not committed:
        for f in git("ls-files", "-z", "-o", "--exclude-standard", "--", UI_ROOT).split("\0"):
            if f and ui_file(f):
                out[f].update(range(1, Path(f).read_text(encoding="utf-8", errors="replace").count("\n") + 2))
    return out


# -------------------------------------------------------------- output
def control_name(path):
    """data/calls/ab/cd/ef/gh/<id>.css -> the control's name from its meta file."""
    p = Path(path)
    meta = p.with_suffix("")
    if meta.exists() and meta.is_file():
        try:
            name = json.loads(meta.read_text(encoding="utf-8", errors="replace"))["data"]["name"]
            return "`%s` %s" % (name, p.suffix.lstrip("."))
        except (ValueError, KeyError, TypeError):
            pass
    if "/_APPS/" in path:
        return "app shell " + p.name
    return p.name


def say(level, issue):
    msg = "%s %s" % (issue.rule, issue.msg)
    if IN_CI:
        print("::%s file=%s,line=%d::%s" % (level, issue.path, issue.line, msg))
    else:
        print("%s: %s:%d: %s" % (level, issue.path, issue.line, msg))


def markdown(std, issues, waived, files, head):
    errs = [i for i in issues if i.rule.startswith("D")]
    warns = [i for i in issues if i.rule.startswith("W")]
    by_rule = Counter(i.rule for i in issues)
    files_by_rule = defaultdict(set)
    for i in issues:
        files_by_rule[i.rule].add(i.path)
    apps = sorted({"/".join(f.split("/")[:2]) for f in files})
    L = ["# Design audit: %s" % ", ".join("`%s`" % a for a in apps), "",
         "Generated by Newbound's design check (`tools/design_check.py --all --markdown`) at commit `%s`, "
         "against the design standard at `%s` ([DESIGN.md](https://github.com/mraiser/newbound/blob/master/docs/design/DESIGN.md)). "
         "Run it again to refresh; don't edit by hand." % (head[:12], std.pin), "",
         "This is the whole UI as it is today. It never fails a build: the check only fails lines a change adds or edits.", "",
         "## Size", "",
         "- **%d issues** (%d errors, %d warnings) in %d of %d UI files." % (len(issues), len(errs), len(warns),
                                                                          len({i.path for i in issues}), len(files)),
         "- %d line%s marked `design-ok`." % (waived, "" if waived == 1 else "s"), "",
         "| Rule | What | Issues | Files |", "|---|---|---|---|"]
    for r in sorted(RULES):
        if by_rule[r]:
            L.append("| %s | %s | %d | %d |" % (r, RULES[r], by_rule[r], len(files_by_rule[r])))
    L += ["", "## By file", "", "| File | Control | Errors | Warnings |", "|---|---|---|---|"]
    per = defaultdict(lambda: [0, 0])
    for i in issues:
        per[i.path][0 if i.rule.startswith("D") else 1] += 1
    for f in sorted(per, key=lambda f: -sum(per[f])):
        L.append("| `%s` | %s | %d | %d |" % (f, control_name(f), per[f][0], per[f][1]))
    L += ["", "## Values off the scale", "",
          "What a redesign has to map. Count of uses, most common first.", ""]
    for r, title in (("D05", "Spacing (scale: %s px)" % Scanner.scale(std.spacing)),
                     ("D04", "Font size (scale: %s px)" % Scanner.scale(std.sizes)),
                     ("D06", "Corner radius (8 or 10 px, round, 25%)"),
                     ("D01", "Colour literals"), ("W01", "Font weight")):
        c = Counter(i.value for i in issues if i.rule == r and i.value)
        if c:
            L.append("- **%s:** %s" % (title, ", ".join("`%s` ×%d" % (v, n) for v, n in c.most_common())))
    L += ["", "## Every issue", ""]
    for f in sorted(per):
        L += ["<details><summary><code>%s</code> (%s): %d</summary>" % (f, control_name(f), sum(per[f])), "",
              "| Line | Rule | Issue |", "|---|---|---|"]
        for i in sorted((i for i in issues if i.path == f), key=lambda i: (i.line, i.rule)):
            L.append("| %d | %s | %s |" % (i.line, i.rule, i.msg.replace("|", "\\|")))
        L += ["", "</details>", ""]
    return "\n".join(L).replace("\u2014", "-") + "\n"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default="origin/master", help="branch to compare with (default origin/master)")
    ap.add_argument("--all", action="store_true", help="audit every UI file; never fails")
    ap.add_argument("--committed", action="store_true", help="check HEAD only: ignore uncommitted and untracked files")
    ap.add_argument("--markdown", help="with --all: write the audit as Markdown to this file")
    ap.add_argument("--root", help="check another app's git checkout (its data/) against this repo's pinned standard")
    args = ap.parse_args()
    if args.markdown:
        args.markdown = os.path.abspath(args.markdown)

    root = Path(git("rev-parse", "--show-toplevel").strip())
    std = Standard(root)
    if args.root:
        os.chdir(args.root)
        root = Path(git("rev-parse", "--show-toplevel").strip())
    os.chdir(root)
    files = all_files(args.committed)
    texts = {f: read(f, args.committed) for f in files}
    declared = set()
    for text in texts.values():
        declared |= set(re.findall(r"(--[\w-]+)\s*:", text or ""))
        declared |= set(re.findall(r"setProperty\(\s*['\"](--[\w-]+)", text or ""))
    fields = set()
    for text in texts.values():
        for tag in FIELD_TAG.finditer(text or ""):
            m = re.search(r"class\s*=\s*\\?[\"']([^\"'\\]*)", tag.group(0))
            fields |= set(m.group(1).split()) if m else set()
    scanner = Scanner(std, declared - set(std.tokens), fields)

    results, waived = [], 0
    for f in files:
        text = texts[f]
        if text is None:
            continue
        found, w = scanner.scan(f, text)
        results += found
        waived += w

    lines = []
    if args.all:
        errs = sum(1 for i in results if i.rule.startswith("D"))
        print("design: %d issues (%d errors, %d warnings) in %d of %d UI files, standard %s"
              % (len(results), errs, len(results) - errs, len({i.path for i in results}), len(files), std.pin[:12]))
        for r, n in sorted(Counter(i.rule for i in results).items()):
            print("  %s %-15s %d" % (r, RULES[r], n))
        if args.markdown:
            Path(args.markdown).write_text(markdown(std, results, waived, files, git("rev-parse", "HEAD").strip()),
                                           encoding="utf-8")
            print("wrote " + args.markdown)
        lines.append("- ok: full audit, %d issues in %d files (never fails)" % (len(results), len({i.path for i in results})))
        failed = False
    else:
        try:
            changed = changed_lines(args.base, args.committed)
        except RuntimeError as e:
            sys.exit("design_check: %s" % e)
        new = [i for i in results if i.line in changed.get(i.path, ())]
        old = len(results) - len(new)
        errors = [i for i in new if i.rule.startswith("D")]
        for i in sorted(new, key=lambda i: (i.path, i.line)):
            say("error" if i.rule.startswith("D") else "warning", i)
            lines.append("- **%s**: %s:%d: %s %s" % ("error" if i.rule.startswith("D") else "warning",
                                                     i.path, i.line, i.rule, i.msg))
        touched = sum(len(v) for v in changed.values())
        if not changed:
            msg = "no UI lines changed"
        elif errors:
            msg = None
        else:
            msg = ("1 changed UI line meets the design standard" if touched == 1 else
                   "%d changed UI lines meet the design standard" % touched)
        if msg:
            print("ok: " + msg)
            lines.append("- ok: " + msg)
        else:
            print("design: %d issue%s on changed lines. Rules: docs/DESIGN.md; a deliberate exception "
                  "gets a `design-ok: <reason>` comment on the line" % (len(errors), "" if len(errors) == 1 else "s"))
        note = ("older issues in the UI: %d in %d files, not counted (python3 tools/design_check.py --all)"
                % (old, len({i.path for i in results if i.line not in changed.get(i.path, ())})))
        print("note: " + note)
        lines.append("- note: " + note)
        failed = bool(errors)

    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write("## Design checks\n\n" + "\n".join(lines) + "\n")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
