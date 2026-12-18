#!/usr/bin/env python3
"""Voice check for Newbound docs: the anti-slop check in VOICE.md.

Reads its rules from the two tables in VOICE.md ("House rules the check
reads" and "Signs of machine writing"), so the guide and the check can't
drift apart. The first table is the guide's own house rules; the second is
our list of habits of unedited machine-written text. Only what a script can
see is here. Whether a page sounds right stays with people.

    python3 voice_check.py docs/guide.md docs/how-it-works.md
    python3 voice_check.py --rules path/to/VOICE.md page.md
    python3 voice_check.py --list-rules
    python3 voice_check.py --json page.md

What it reads: prose, headings, list items and table text. What it skips:
code blocks, `inline code`, link addresses, HTML tags and comments, and, for
the word rules, anything in "double quotes" (the app's own messages, or
examples of what not to write) and bold text of five words or fewer (UI
labels). The fuzzy rules (echo, even-rhythm, group-of-three,
rhetorical-question) are low-weight hints.

A hit kept on purpose gets a marker with a reason on the same line:
<!-- voice-ok: reason -->. A marker alone on a line covers the next line.

Each hit adds its rule's weight to the page's score. A page passes when its
score is at most the pass mark that VOICE.md gives. Exit code 1 when a page
fails, 2 when the rules can't be read.

Without --rules it looks for VOICE.md next to this file, then in ../docs/
(the layout of an app repo with a pinned copy in tools/).

Python 3.8 or newer, standard library only. Runs on Linux, macOS, Windows
and the Pi.
"""
import argparse
import json
import re
import sys
from bisect import bisect_right
from pathlib import Path

RULE_SECTIONS = ("House rules the check reads", "Signs of machine writing")
PASS_MARK = re.compile(r"passes with a score of (\d+) or less")
GAP = r"\s+[^!?|]{1,60}?\s+"  # what `…` in an item stands for
CODE_SPAN = re.compile(r"(`+)(.+?)\1", re.S)
WAIVER = re.compile(r"<!--\s*voice-ok:\s*(\S[^>]*?)\s*-->")
HTML_COMMENT = re.compile(r"<!--.*?-->", re.S)
IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
LINK_TARGET = re.compile(r"\]\([^)\s]*(?:\s+\"[^\"]*\")?\)")
REF_DEF = re.compile(r"^\s*\[[^\]]+\]:\s*\S+.*$")
AUTOLINK = re.compile(r"<(?:https?|mailto|ftp):[^>\s]*>", re.I)
BARE_URL = re.compile(r"\b(?:https?|ftp)://[^\s)<>\]]+", re.I)
HTML_TAG = re.compile(r"</?[A-Za-z][^<>]*>")
ENTITY = re.compile(r"&(?:#\d+|#x[0-9a-fA-F]+|[A-Za-z][A-Za-z0-9]*);")
QUOTED = re.compile(r"\"[^\"\n]*(?:\n[^\"\n]*)?\"|“[^”]*”")
BOLD = re.compile(r"(\*\*|__)(?=\S)(.+?)(?<=\S)\1")
FENCE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")
LIST_ITEM = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+")
TABLE_RULE = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$")
SENTENCE_END = re.compile(r"[.!?][\"\u201d')\]]*(?=\s+(?:[\"\u201c'(*_]*[A-Z0-9])|\s*$)|\|")
WORD = re.compile(r"[A-Za-z0-9][\w'’-]*")

# Words that stay lowercase in a title-case heading, so they say nothing
# about the heading's case.
SMALL_WORDS = set("a an and as at but by for from if in into of on or per the to vs via with".split())

LABEL_WORDS = 5  # bold text this short is a UI label (house rule 1)


class RulesError(Exception):
    pass


class Rule:
    def __init__(self, rid, weight, items, why, instead=""):
        self.id = rid
        self.weight = weight
        self.items = items
        self.why = why
        self.instead = instead

    def __repr__(self):
        return "Rule(%s, %d, %r)" % (self.id, self.weight, self.items)


class Hit:
    def __init__(self, rule, first, last, text):
        self.rule = rule
        self.line = first
        self.last = last
        self.text = text
        self.waived = None  # the reason, when a voice-ok marker covers it

    def as_dict(self):
        return {"rule": self.rule.id, "line": self.line, "text": self.text, "weight": self.rule.weight,
                "why": self.rule.why, "instead": self.rule.instead, "kept": self.waived}


class Result:
    def __init__(self, path, hits, max_score):
        self.path = path
        self.hits = hits
        self.max_score = max_score

    @property
    def counted(self):
        return [h for h in self.hits if not h.waived]

    @property
    def kept(self):
        return [h for h in self.hits if h.waived]

    @property
    def score(self):
        return sum(h.rule.weight for h in self.counted)

    @property
    def passed(self):
        return self.score <= self.max_score


# ---------------------------------------------------------------- the rules


def default_rules_path():
    here = Path(__file__).resolve().parent
    for p in (here / "VOICE.md", here.parent / "docs" / "VOICE.md"):
        if p.is_file():
            return p
    return here / "VOICE.md"


def _cells(row):
    row = row.strip()
    if row.startswith("|"):
        row = row[1:]
    if row.endswith("|"):
        row = row[:-1]
    # A pipe inside `code` is part of the cell.
    out, cur, tick = [], "", False
    for ch in row:
        if ch == "`":
            tick = not tick
        if ch == "|" and not tick:
            out.append(cur.strip())
            cur = ""
        else:
            cur += ch
    out.append(cur.strip())
    return out


def _section(text, title):
    m = re.search(r"^(#{2,4})\s+%s\s*$" % re.escape(title), text, re.M)
    if not m:
        raise RulesError("no \"%s\" heading" % title)
    rest = text[m.end():]
    nxt = re.search(r"^#{1,%d}\s" % len(m.group(1)), rest, re.M)
    return rest[:nxt.start()] if nxt else rest


def _table(section, title):
    rows = [l for l in section.splitlines() if l.strip().startswith("|")]
    if len(rows) < 3:
        raise RulesError("no rules table under \"%s\"" % title)
    head = [c.lower() for c in _cells(rows[0])]
    if head[:3] != ["rule", "weight", "looks for"] or len(head) < 4:
        raise RulesError("the table under \"%s\" should start with the columns Rule, Weight, "
                         "Looks for, then the reason, not %s" % (title, head))
    for row in rows[2:]:
        c = _cells(row)
        if len(c) < 4:
            raise RulesError("short row: %s" % row.strip())
        yield c


def parse_rules(text):
    """(rules, pass mark) from the rules tables in VOICE.md."""
    pm = PASS_MARK.findall(text)
    if len(pm) != 1:
        raise RulesError("VOICE.md should say once that a page \"passes with a score of N or less\"")
    rules, seen, owner = [], set(), {}
    for title in RULE_SECTIONS:
        for c in _table(_section(text, title), title):
            rid = re.findall(r"`([^`]+)`", c[0])
            if len(rid) != 1:
                raise RulesError("each rule needs one `id`: %s" % " | ".join(c))
            rid = rid[0]
            if rid in seen:
                raise RulesError("rule %s is listed twice" % rid)
            seen.add(rid)
            try:
                weight = int(c[1])
            except ValueError:
                raise RulesError("rule %s: weight %r isn't a whole number" % (rid, c[1]))
            items = [i.strip() for i in re.findall(r"`([^`]+)`", c[2]) if i.strip()]
            if not items:
                raise RulesError("rule %s has nothing to look for (put the items in `code`)" % rid)
            if rid in BUILT_IN and not BUILT_IN[rid][1](items):
                raise RulesError("rule %s: %s" % (rid, BUILT_IN[rid][2]))
            for i in items:
                key = i.lower()
                if re.match(r"^[\d.]+$", key):
                    continue
                if key in owner and owner[key] != rid:
                    raise RulesError("`%s` is in both %s and %s" % (i, owner[key], rid))
                owner[key] = rid
            clean = lambda s: re.sub(r"\s+", " ", s).strip()
            rules.append(Rule(rid, weight, items, clean(c[3]), clean(c[4]) if len(c) > 4 else ""))
    return rules, int(pm[0])


def load_rules(path=None):
    path = Path(path) if path else default_rules_path()
    try:
        text = path.read_text(encoding="utf-8")
    except OSError as e:
        raise RulesError("can't read %s: %s" % (path, e))
    try:
        return parse_rules(text)
    except RulesError as e:
        raise RulesError("%s: %s" % (path, e))


def _words(part):
    return r"\s+".join(re.escape(w).replace("'", "['\u2019]") for w in part.split())


def phrase_pattern(items, case=False):
    """One regex for a list of `items`: whole words, `*` = any ending,
    `…` = a few words in between."""
    alts = []
    for it in sorted(items, key=len, reverse=True):
        it = it.replace("\u2019", "'")
        star = it.endswith("*")
        core = it[:-1] if star else it
        body = GAP.join(_words(p) for p in core.split("\u2026"))
        if star:
            body += r"[\w'\u2019-]*"
        first_w = re.match(r"\w", core) is not None
        last_w = star or re.search(r"\w$", core) is not None
        if first_w and last_w:
            alts.append(r"(?<![\w-])%s(?![\w-])" % body)
        elif first_w:
            alts.append(r"(?<![\w-])%s" % body)
        elif last_w:
            alts.append(r"%s(?![\w-])" % body)
        else:
            # Punctuation (`!`, `&`): not when it sits inside a word, as in R&D.
            alts.append(r"(?:(?<!\w)%s|%s(?!\w))" % (body, body))
    return re.compile("|".join(alts), 0 if case else re.I)


# ------------------------------------------------------------- the page


class Block:
    """A paragraph, heading, list item or table row: lines that belong together."""

    def __init__(self, kind, first):
        self.kind = kind
        self.first = first
        self.lines = []

    def text(self):
        return "\n".join(self.lines)

    def line_at(self, offset, starts):
        return self.first + bisect_right(starts, offset) - 1


def blocks(text):
    """Splits a Markdown page into blocks, leaving out code blocks, front matter,
    table rules and link definitions."""
    out, cur, fence = [], None, None
    lines = text.splitlines()
    start = 0
    if lines and lines[0].strip() == "---":
        for j in range(1, len(lines)):
            if lines[j].strip() in ("---", "..."):
                start = j + 1
                break
    in_comment = False

    def close():
        nonlocal cur
        if cur and cur.lines:
            out.append(cur)
        cur = None

    for n in range(start, len(lines)):
        raw = lines[n]
        no = n + 1
        f = FENCE.match(raw)
        if fence:
            if f and f.group(1)[0] == fence[0] and len(f.group(1)) >= len(fence):
                fence = None
            continue
        if f:
            close()
            fence = f.group(1)
            continue
        # An HTML comment that spans lines: keep the line (for markers), blank the rest.
        if in_comment:
            if "-->" in raw:
                in_comment = False
                raw = " " * (raw.index("-->") + 3) + raw[raw.index("-->") + 3:]
            else:
                if cur:
                    cur.lines.append(" " * len(raw))
                continue
        if "<!--" in HTML_COMMENT.sub("", raw):
            in_comment = True
        s = raw.strip()
        if not s:
            close()
            continue
        if REF_DEF.match(raw):
            close()
            continue
        if s.startswith("|"):
            close()
            if not TABLE_RULE.match(s):
                b = Block("table", no)
                b.lines.append(raw)
                out.append(b)
            continue
        if s.startswith("#"):
            close()
            b = Block("heading", no)
            b.lines.append(raw)
            out.append(b)
            continue
        if s.startswith(">"):
            raw = re.sub(r"^\s*(>\s?)+", lambda m: " " * len(m.group(0)), raw)
            if not raw.strip():
                close()
                continue
        if LIST_ITEM.match(raw):
            close()
            cur = Block("item", no)
        elif cur is None:
            cur = Block("para", no)
        cur.lines.append(raw)
    close()
    return out


def _mask(text, pattern):
    """Blanks every match of pattern, keeping offsets (and newlines) in place."""
    return pattern.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), text)


def views(block):
    """Three views of a block's text, all the same length as the raw text:
    raw (only HTML comments blanked), prose (code, links and tags blanked) and
    words (prose with quotes and short bold labels blanked too)."""
    raw = _mask(block.text(), HTML_COMMENT)
    t = raw
    # A code span counts as one word ("x"), so sentence lengths stay honest.
    t = CODE_SPAN.sub(lambda m: "x" + re.sub(r"[^\n]", " ", m.group(0)[1:]), t)
    t = _mask(t, IMAGE)
    t = _mask(t, LINK_TARGET)
    t = _mask(t, AUTOLINK)
    t = _mask(t, BARE_URL)
    t = _mask(t, HTML_TAG)
    t = _mask(t, ENTITY)
    if block.kind == "heading":
        t = re.sub(r"^(\s*)(#+)", lambda m: m.group(1) + " " * len(m.group(2)), t)
        t = re.sub(r"\s#+\s*$", lambda m: " " * len(m.group(0)), t)
    if block.kind == "item":
        t = LIST_ITEM.sub(lambda m: " " * len(m.group(0)), t, count=1)
    prose = t
    w = QUOTED.sub(lambda m: m.group(0)[0] + re.sub(r"[^\n]", " ", m.group(0)[1:-1]) + m.group(0)[-1], t)
    w = BOLD.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)) if len(WORD.findall(m.group(2))) <= LABEL_WORDS
                 else m.group(0), w)
    # Emphasis marks and table pipes are not words.
    w = re.sub(r"[*_]{1,3}(?=\w)|(?<=\w)[*_]{1,3}", lambda m: " " * len(m.group(0)), w)
    return raw, prose, w


def sentences(text):
    """(start, end) of each sentence in a view; table cells end a sentence too."""
    out, start = [], 0
    for m in SENTENCE_END.finditer(text):
        end = m.end()
        if text[start:end].strip(" \n|"):
            out.append((start, end))
        start = end
    if text[start:].strip(" \n|"):
        out.append((start, len(text)))
    return out


# ------------------------------------------------------- built-in rules
# BUILT_IN maps a rule id to (finder, a check that the items make sense,
# what's wrong if they don't). A finder gets (rule, blocks) and yields
# (block, start, end) offsets into that block's views. Rules without a
# built-in are plain item lists (find_phrase).

STOP = set("""a an and are as at be been but by can do does for from has have if in into is it its
it's not of on or so that the their them then there these they this to was were what when which who
will with you your yours we our us also than too very just only one two""".split())


def per_block(fn):
    def finder(rule, bs):
        for b in bs:
            for a, z in fn(rule, b):
                yield b, a, z
    return finder


@per_block
def find_phrase(rule, b):
    pat = getattr(rule, "_pat", None)
    if pat is None:
        pat = rule._pat = phrase_pattern(rule.items)
    for m in pat.finditer(b.words):
        yield m.start(), m.end()


@per_block
def find_em_dash(rule, b):
    # Everywhere outside code, quotes included.
    for ch in rule.items:
        for m in re.finditer(re.escape(ch), b.prose):
            yield m.start(), m.end()


@per_block
def find_in_raw(rule, b):
    # Inside `code` too, since the marker is usually written as code. Only a
    # marker with words after it counts: a page that names the marker itself,
    # like VOICE.md, isn't leaving one behind.
    pat = phrase_pattern(rule.items)
    for m in pat.finditer(b.raw):
        if re.match(r"\s*\w", b.raw[m.end():]):
            yield m.start(), m.end()


@per_block
def find_caps(rule, b):
    for m in phrase_pattern(rule.items, case=True).finditer(b.words):
        yield m.start(), m.end()


@per_block
def find_ampersand(rule, b):
    # "Privacy & Security" is a name; "short & simple" is "and" in a hurry.
    for ch in rule.items:
        for m in re.finditer(r"(?<=\s)%s(?=\s+[a-z])" % re.escape(ch), b.words):
            yield m.start(), m.end()


@per_block
def find_hedges(rule, b):
    pat = phrase_pattern(rule.items[1:])
    need = int(rule.items[0])
    for a, z in sentences(b.words):
        found = list(pat.finditer(b.words, a, z))
        if len(found) >= need:
            yield found[0].start(), found[-1].end()


@per_block
def find_title_case(rule, b):
    if b.kind != "heading":
        return
    need = int(rule.items[0])
    names = {i.lower() for i in rule.items[1:]}
    ws = list(WORD.finditer(b.words))
    rest = [m for m in ws[1:] if m.group(0).lower() not in SMALL_WORDS]
    caps = [m for m in rest if m.group(0)[0].isupper() and not m.group(0).isupper()
            and m.group(0).lower() not in names]
    lower = [m for m in rest if m.group(0)[0].islower()]
    if len(caps) >= need and not lower:
        yield ws[0].start(), ws[-1].end()


@per_block
def find_long_sentence(rule, b):
    if b.kind == "table":
        return
    limit = int(rule.items[0])
    for a, z in sentences(b.prose):
        if len(WORD.findall(b.prose[a:z])) > limit:
            yield _trim(b.prose, a, z)


@per_block
def find_long_paragraph(rule, b):
    if b.kind in ("para", "item") and len(WORD.findall(b.prose)) > int(rule.items[0]):
        yield _trim(b.prose, 0, len(b.prose))


# Three single words that close a clause: "fast, simple, and secure."
TRIPLE = re.compile(r"(?<![\w,-])(?<!, )([a-z][\w'-]*), ([a-z][\w'-]*),? (?:and|or) ([a-z][\w'-]*)(?=[.,;:!?)]|\s*$)")


@per_block
def find_group_of_three(rule, b):
    if b.kind == "table":
        return
    found = list(TRIPLE.finditer(b.words))
    if len(found) >= int(rule.items[0]):
        yield found[0].start(), found[-1].end()


@per_block
def find_colon_heading(rule, b):
    if b.kind != "heading":
        return
    m = re.search(r"^(.*?\w.*?):\s+(.*\w.*)$", b.words.strip())
    if m and len(WORD.findall(m.group(2))) >= int(rule.items[0]):
        a = len(b.words) - len(b.words.lstrip())
        yield _trim(b.words, a, len(b.words))


def _content(text):
    return {w.lower().strip("'’") for w in WORD.findall(text)
            if len(w) > 3 and w.lower() not in STOP and not w.isdigit()}


@per_block
def find_echo(rule, b):
    if b.kind not in ("para", "item"):
        return
    share = float(rule.items[0])
    ss = sentences(b.words)
    for (a1, z1), (a2, z2) in zip(ss, ss[1:]):
        w1, w2 = _content(b.words[a1:z1]), _content(b.words[a2:z2])
        if len(w1) >= 5 and len(w2) >= 5 and len(w1 & w2) / min(len(w1), len(w2)) >= share:
            yield _trim(b.words, a2, z2)


@per_block
def find_even_rhythm(rule, b):
    if b.kind not in ("para", "item"):
        return
    need, spread = int(rule.items[0]), float(rule.items[1])
    ss = sentences(b.prose)
    lens = [len(WORD.findall(b.prose[a:z])) for a, z in ss]
    if len(lens) < need or min(lens) < 5:
        return
    mean = sum(lens) / len(lens)
    sd = (sum((n - mean) ** 2 for n in lens) / len(lens)) ** 0.5
    if sd / mean <= spread:
        yield _trim(b.prose, 0, len(b.prose))


@per_block
def find_rhetorical(rule, b):
    if b.kind not in ("para", "item"):
        return
    limit = int(rule.items[0])
    ss = sentences(b.words)
    for (a, z), _next in zip(ss, ss[1:]):
        s = b.words[a:z].strip()
        if s.endswith("?") and len(WORD.findall(s)) <= limit:
            yield _trim(b.words, a, z)


# A bold phrase that ends in its own punctuation, then more text: "**Fast setup:** ...".
# A bold UI label followed by a colon ("**Inactive**: ...") is a definition, not a lead.
BOLD_LEAD = re.compile(r"^\s*(?:[-*+]|\d+[.)])\s+(?:[^\w\s*_`]+\s*)?(\*\*|__)[^*_]*?\w[.:!?]\1\s+\S+")


def find_bold_leads(rule, bs):
    need, share = int(rule.items[0]), int(rule.items[1])
    run = []
    for b in bs + [None]:
        if b is not None and b.kind == "item":
            run.append(b)
            continue
        if len(run) >= need:
            bold = sum(1 for i in run if BOLD_LEAD.match(i.lines[0]))
            if bold * 100 >= share * len(run):
                yield run[0], len(run[0].lines[0]) - len(run[0].lines[0].lstrip()), len(run[0].lines[0])
        run = []


def _codepoints(items):
    out = []
    for i in items:
        lo, _, hi = i.partition("-")
        out.append((int(lo, 16), int(hi or lo, 16)))
    return out


@per_block
def find_emoji(rule, b):
    if b.kind not in ("item", "heading"):
        return
    ranges = _codepoints(rule.items)
    m = re.match(r"\s*[*_]*\s*(\S)", b.prose)
    if m and any(lo <= ord(m.group(1)) <= hi for lo, hi in ranges):
        yield m.start(1), m.end(1)


def find_summary_end(rule, bs):
    heads = [b for b in bs if b.kind == "heading"]
    if len(heads) < 2:
        return
    last = heads[-1]
    text = re.sub(r"[^\w\s]", " ", last.words).strip().lower()
    text = re.sub(r"\s+", " ", text)
    for i in sorted(rule.items, key=len, reverse=True):
        if text == i.lower() or text.startswith(i.lower() + " ") or text.endswith(" " + i.lower()):
            yield last, 0, len(last.raw.rstrip())
            return


def _trim(text, a, z):
    seg = text[a:z]
    return a + len(seg) - len(seg.lstrip()), a + len(seg.rstrip())


def _num(n):
    return lambda i: len(i) >= n and all(re.match(r"^\d+(\.\d+)?$", x) for x in i[:n])


def _hex(i):
    return all(re.match(r"^[0-9A-Fa-f]{4,6}(-[0-9A-Fa-f]{4,6})?$", x) for x in i)


BUILT_IN = {
    "em-dash": (find_em_dash, lambda i: True, ""),
    "todo-verify": (find_in_raw, lambda i: True, ""),
    "caps-stress": (find_caps, lambda i: True, ""),
    "ampersand": (find_ampersand, lambda i: True, ""),
    "hedge-stack": (find_hedges, lambda i: _num(1)(i) and len(i) > 1,
                    "first item is how many hedges make a stack, then the hedges"),
    "title-case": (find_title_case, _num(1), "first item is how many capitalized words"),
    "long-sentence": (find_long_sentence, _num(1), "the item is the word limit"),
    "long-paragraph": (find_long_paragraph, _num(1), "the item is the word limit"),
    "group-of-three": (find_group_of_three, _num(1), "the item is how many threes in one paragraph"),
    "colon-heading": (find_colon_heading, _num(1), "the item is how many words after the colon"),
    "echo": (find_echo, _num(1), "the item is the share of words two sentences have in common"),
    "even-rhythm": (find_even_rhythm, _num(2), "the items are how many sentences and the spread"),
    "rhetorical-question": (find_rhetorical, _num(1), "the item is the longest question, in words"),
    "bold-leads": (find_bold_leads, _num(2), "the items are how many items and the share in percent"),
    "emoji": (find_emoji, _hex, "the items are code points in hex, or ranges like 1F300-1FAFF"),
    "summary-end": (find_summary_end, lambda i: True, ""),
}


# ------------------------------------------------------------ checking


def waivers(text):
    """{line number: reason} for every voice-ok marker. A marker alone on a
    line covers the next non-blank line."""
    out = {}
    lines = text.splitlines()
    for n, line in enumerate(lines, 1):
        m = WAIVER.search(line)
        if not m:
            continue
        out[n] = m.group(1)
        if not WAIVER.sub("", line).strip():
            for k in range(n + 1, len(lines) + 1):
                if lines[k - 1].strip():
                    out[k] = m.group(1)
                    break
    return out


def check_text(text, rules, max_score, path="<text>"):
    keep = waivers(text)
    bs = blocks(text)
    for b in bs:
        b.raw, b.prose, b.words = views(b)
        b.starts = [0]
        for line in b.lines[:-1]:
            b.starts.append(b.starts[-1] + len(line) + 1)
    hits = []
    for rule in rules:
        finder = BUILT_IN[rule.id][0] if rule.id in BUILT_IN else find_phrase
        for b, a, z in finder(rule, bs):
            first, last = b.line_at(a, b.starts), b.line_at(max(a, z - 1), b.starts)
            snippet = re.sub(r"\s+", " ", b.raw[a:z]).strip()
            if len(snippet) > 80:
                snippet = snippet[:77] + "..."
            h = Hit(rule, first, last, snippet)
            for n in range(first, last + 1):
                if n in keep:
                    h.waived = keep[n]
                    break
            hits.append(h)
    hits.sort(key=lambda h: (h.line, h.rule.id))
    return Result(path, hits, max_score)


def check_file(path, rules, max_score):
    return check_text(Path(path).read_text(encoding="utf-8"), rules, max_score, str(path))


def report(result, out=None):
    out = out or sys.stdout
    for h in result.hits:
        tag = "kept (%s)" % h.waived if h.waived else "+%d" % h.rule.weight
        out.write("%s:%d: %s: \"%s\" %s [%s]\n" % (result.path, h.line, h.rule.id, h.text, h.rule.why, tag))
    kept = len(result.kept)
    out.write("%s: score %d, %s (pass mark %d)%s\n" % (
        result.path, result.score, "pass" if result.passed else "FAIL", result.max_score,
        "; %d hit%s kept with voice-ok" % (kept, "" if kept == 1 else "s") if kept else ""))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pages", nargs="*", help="Markdown pages to check")
    ap.add_argument("--rules", help="the VOICE.md to read the rules from")
    ap.add_argument("--json", action="store_true", help="print the results as JSON")
    ap.add_argument("--list-rules", action="store_true", help="print the rules and the pass mark")
    args = ap.parse_args(argv)
    try:
        rules, max_score = load_rules(args.rules)
    except RulesError as e:
        print("voice_check: %s" % e, file=sys.stderr)
        return 2
    if args.list_rules:
        print("pass mark: score %d or less" % max_score)
        for r in rules:
            print("%-16s %d  %s" % (r.id, r.weight, r.why))
        return 0
    if not args.pages:
        ap.error("name at least one page")
    results = [check_file(p, rules, max_score) for p in args.pages]
    if args.json:
        print(json.dumps([{"path": r.path, "score": r.score, "pass": r.passed, "max_score": r.max_score,
                           "hits": [h.as_dict() for h in r.hits]} for r in results], indent=2))
    else:
        for r in results:
            report(r)
    return 0 if all(r.passed for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
