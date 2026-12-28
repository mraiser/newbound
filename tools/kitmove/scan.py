"""Scan an app's page code: every command it calls, every control it loads,
every handler, timer, saved setting, shortcut and message it has.

The page is a tree of controls: the root control's HTML and JS load others
(data-control='lib:ctl', installControl(el, 'lib', 'ctl', ...)). The scanner
follows that tree across libraries. Kit controls (app:ui, app:tokens,
app:header) are recorded as used but not descended into: they are the kit,
not the app. Shared controls (app:home and what it loads) are descended into
and tagged `shared`, because what they do is part of the page today.

Pattern-based on purpose (no JS parser, nothing installed). What it can't
see, it says: dynamic call sites are listed, and the live traffic recording
(record.mjs) fills in the commands they make.
"""
import re
from html.parser import HTMLParser

from store import Store

KIT = {("app", "ui"), ("app", "tokens"), ("app", "header")}


# ------------------------------------------------------------ JS lexing

def strip_js_comments(src):
    """Blank out // and /* */ comments, keeping strings, regexes and line numbers."""
    out = []
    i, n = 0, len(src)
    last_sig = ""  # last significant char, to tell a regex from a division
    while i < n:
        c = src[i]
        if c in "'\"`":
            j = i + 1
            while j < n and src[j] != c:
                if src[j] == "\\":
                    j += 1
                j += 1
            out.append(src[i:j + 1])
            i = j + 1
            last_sig = c
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "/":
            j = src.find("\n", i)
            j = n if j < 0 else j
            out.append(" " * (j - i))
            i = j
            continue
        if c == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append(re.sub(r"[^\n]", " ", src[i:j]))
            i = j
            continue
        if c == "/" and (last_sig == "" or last_sig in "(,=:[!&|?{};+-*%<>~^"):
            # a regex literal
            j = i + 1
            in_class = False
            while j < n and src[j] != "\n":
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "[":
                    in_class = True
                elif src[j] == "]":
                    in_class = False
                elif src[j] == "/" and not in_class:
                    break
                j += 1
            out.append(src[i:j + 1])
            i = j + 1
            last_sig = "/"
            continue
        out.append(c)
        if not c.isspace():
            last_sig = c
        i += 1
    return "".join(out)


def line_of(src, pos):
    return src.count("\n", 0, pos) + 1


def enclosing_function(src, pos):
    """Name of the nearest named function/method before pos (best effort)."""
    best = None
    for m in re.finditer(r"function\s+([A-Za-z_$][\w$]*)\s*\(|(?:me|window|ME)\.([A-Za-z_$][\w$]*)\s*=\s*function", src[:pos]):
        best = m.group(1) or m.group(2)
    return best or "(top level)"


def call_args(src, pos):
    """The text of the argument list starting at the '(' at or after pos."""
    i = src.find("(", pos)
    if i < 0:
        return ""
    depth, j = 0, i
    while j < len(src):
        ch = src[j]
        if ch in "'\"`":
            q = ch
            j += 1
            while j < len(src) and src[j] != q:
                if src[j] == "\\":
                    j += 1
                j += 1
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return src[i + 1:j]
        j += 1
    return src[i + 1:]


def split_top(args):
    """Split an argument list at top-level commas."""
    parts, depth, cur, i = [], 0, [], 0
    while i < len(args):
        ch = args[i]
        if ch in "'\"`":
            q = ch
            j = i + 1
            while j < len(args) and args[j] != q:
                if args[j] == "\\":
                    j += 1
                j += 1
            cur.append(args[i:j + 1])
            i = j + 1
            continue
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        if ch == "," and depth == 0:
            parts.append("".join(cur).strip())
            cur = []
        else:
            cur.append(ch)
        i += 1
    if cur:
        parts.append("".join(cur).strip())
    return parts


def literal(s):
    m = re.fullmatch(r"\s*(['\"])(.*)\1\s*", s or "", re.S)
    return m.group(2) if m else None


def query_param_names(expr):
    """Param names in a 'a=1&b=' + x string expression."""
    names = []
    for lit in re.findall(r"(['\"])(.*?)(?<!\\)\1", expr or ""):
        for k in re.findall(r"(?:^|&)([A-Za-z_][\w]*)=", lit[1]):
            if k not in names:
                names.append(k)
    return names


def object_keys(expr):
    """The top-level keys of an object literal: `{ data: {a, b}, lib }` is
    data and lib (a nested object's keys are not params, and shorthand
    `lib` sends lib). None when it isn't a literal or spreads another object."""
    m = re.match(r"\s*\{(.*)\}\s*$", expr or "", re.S)
    if not m:
        return None
    keys = []
    for part in split_top(m.group(1)):
        if not part:
            continue
        if part.startswith("..."):
            return None
        k = re.match(r"['\"]?([A-Za-z_$][\w$]*)['\"]?\s*(?::|$)", part)
        if k:
            keys.append(k.group(1))
    return keys


# ------------------------------------------------------------ HTML

class _Elements(HTMLParser):
    INTERACTIVE = {"button", "a", "input", "select", "textarea"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []
        self.labels = {}
        self.controls = []
        self.stack = []
        self._text_for = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        dc = a.get("data-control")
        if dc and ":" in dc:
            parts = dc.split(":", 2)
            self.controls.append((parts[0].strip(), parts[1].strip(), self.getpos()[0]))
        role = a.get("role", "")
        if tag in self.INTERACTIVE or role in ("button", "switch", "tab", "menuitem", "link", "checkbox"):
            el = {"tag": tag, "id": a.get("id", ""), "class": a.get("class", ""), "role": role,
                  "type": a.get("type", ""), "aria_label": a.get("aria-label", ""), "title": a.get("title", ""),
                  "href": a.get("href", ""), "name": a.get("name", ""), "onclick": a.get("onclick", ""),
                  "for": "", "text": "", "line": self.getpos()[0]}
            self.items.append(el)
            if tag not in ("input",):
                self._text_for.append([el, len(self.stack)])
        if tag == "label":
            lab = {"for": a.get("for", ""), "text": ""}
            self._text_for.append([lab, len(self.stack)])
            self.labels.setdefault("_all", []).append(lab)
        if tag not in ("input", "br", "img", "meta", "link", "hr"):
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if self.stack and tag in self.stack:
            while self.stack:
                t = self.stack.pop()
                if t == tag:
                    break
        self._text_for = [x for x in self._text_for if x[1] < len(self.stack)]

    def handle_data(self, data):
        t = " ".join(data.split())
        if not t:
            return
        for el, _ in self._text_for:
            el["text"] = (el["text"] + " " + t).strip()


def accessible_name(el, labels):
    if el.get("aria_label"):
        return el["aria_label"]
    if el.get("id"):
        for lab in labels:
            if lab["for"] == el["id"] and lab["text"]:
                return lab["text"]
    if el.get("text"):
        return el["text"][:80]
    return el.get("title", "")


# ------------------------------------------------------------ the scan

CALL_PATTERNS = [
    # json('../lib/cmd', args, cb)
    ("json", re.compile(r"\bjson\s*\(\s*(['\"])\.\./([\w-]+)/([\w-]+)\1")),
    # fetch / xhr.open / location to ../lib/cmd (not .html, not assets)
    ("url", re.compile(r"(['\"])\.\./([\w-]+)/([\w-]+)(?:\?[^'\"]*)?\1")),
]


def scan_control(store, lib, ctl, shared=False):
    cid, rec = store.control(lib, ctl)
    res = {"lib": lib, "ctl": ctl, "id": cid, "found": bool(rec), "shared": shared,
           "items": [], "children": []}
    if not rec:
        return res
    where = f"{lib}.{ctl}"
    js_raw = store.attachment(lib, cid, "js") or ""
    html = store.attachment(lib, cid, "html") or ""
    js = strip_js_comments(js_raw)
    own_cmds = {m["name"] for m in store.commands(lib, ctl)}
    items = res["items"]

    def add(kind, key, pos=None, src=js, **kw):
        it = {"kind": kind, "key": key, "where": where}
        if pos is not None:
            it["line"] = line_of(src, pos)
            it["file"] = "js" if src is js else "html"
            if src is js:
                it["near"] = enclosing_function(src, pos)
        it.update(kw)
        items.append(it)

    # ---- child controls
    p = _Elements()
    p.feed(html)
    for clib, cctl, ln in p.controls:
        res["children"].append({"lib": clib, "ctl": cctl, "how": "data-control", "line": ln, "file": "html"})
    for m in re.finditer(r"data-control=(['\"])([\w-]+):([\w-]+)", js):
        res["children"].append({"lib": m.group(2), "ctl": m.group(3), "how": "data-control (js)", "line": line_of(js, m.start())})
    for m in re.finditer(r"\binstallControl\s*\(", js):
        a = split_top(call_args(js, m.start()))
        if len(a) >= 3 and literal(a[1]) is not None and literal(a[2]) is not None:
            res["children"].append({"lib": literal(a[1]), "ctl": literal(a[2]), "how": "installControl", "line": line_of(js, m.start())})
        else:
            add("dynamic_control", "installControl(" + ", ".join(a[:3]) + ")", m.start())

    # ---- commands
    seen_spans = set()
    for m in re.finditer(r"\bsend_([A-Za-z_]\w*)\s*\(", js):
        cmd = m.group(1)
        a = split_top(call_args(js, m.start()))
        keys = object_keys(a[0]) if a and a[0].startswith("{") else None
        add("command", f"{lib}.{cmd}", m.start(), lib=lib, cmd=cmd, via="send_",
            sent_params=keys if keys is not None else ("(dynamic)" if a and not a[0].startswith("function") else []),
            note="" if cmd in own_cmds else f"send_{cmd} is not a command of {where}")
    for m in re.finditer(r"\bjson\s*\(\s*(['\"])\.\./([\w-]+)/([\w-]+)\1", js):
        a = split_top(call_args(js, m.start()))
        seen_spans.add(m.start(1))
        add("command", f"{m.group(2)}.{m.group(3)}", m.start(), lib=m.group(2), cmd=m.group(3), via="json",
            sent_params=query_param_names(a[1]) if len(a) > 1 else [])
    for m in re.finditer(r"\bjson\s*\(\s*([^'\"\s][^,]*),", js):
        add("dynamic_call", "json(" + m.group(1).strip() + ", ...)", m.start(), via="json")
    # Wrappers. invokeP/invoke = (l, c, m, a) => ...invokeCommand(l, c, m, ...)
    # take the same three names; code = (m, a) => invokeP("dev", "code", m, a)
    # binds the library and control. Both kinds are followed. The body is
    # read with a lookahead: a wrapper declared on the next line (invoke right
    # after invokeP) must still be found.
    aliases = {"invokeCommand"}
    for _ in range(3):
        for m in re.finditer(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(\s*([\w$]+)\s*,\s*([\w$]+)\s*,\s*([\w$]+)[^)]*\)\s*=>(?=([^\n]*(?:\n[^\n]*){0,8}))", js):
            body = m.group(5)
            for a in list(aliases):
                if re.search(re.escape(a) + r"\s*\(\s*" + m.group(2) + r"\s*,\s*" + m.group(3) + r"\s*,\s*" + m.group(4) + r"\b", body):
                    aliases.add(m.group(1))
    bound = {}
    for m in re.finditer(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(\s*([\w$]+)[^)]*\)\s*=>\s*(?:await\s*)?([\w$]+)\s*\(\s*['\"]([\w-]+)['\"]\s*,\s*['\"]([\w-]+)['\"]\s*,\s*\2\b", js):
        if m.group(3) in aliases:
            bound[m.group(1)] = (m.group(4), m.group(5))
    for name, (blib, bctl) in bound.items():
        for m in re.finditer(r"(?<![\w$.])" + re.escape(name) + r"\s*\(\s*(['\"])([\w-]+)\1", js):
            a = split_top(call_args(js, m.start()))
            keys = object_keys(a[1]) if len(a) > 1 else []
            add("command", f"{blib}.{m.group(2)}", m.start(), lib=blib, ctl=bctl, cmd=m.group(2), via=name + "()",
                sent_params=keys if keys is not None else "(dynamic)")
        for m in re.finditer(r"(?<![\w$.])" + re.escape(name) + r"\s*\(\s*(?!['\")])", js):
            if not js[m.end():m.end() + 1] in "'\"":
                add("dynamic_call", f"{name}(<computed>)", m.start(), via=name + "()")
    for alias in sorted(aliases - {"invokeCommand"}):
        for m in re.finditer(r"(?<![\w$.])" + re.escape(alias) + r"\s*\(\s*(['\"])([\w-]+)\1\s*,\s*(['\"])([\w-]+)\3\s*,\s*(['\"])([\w-]+)\5", js):
            a = split_top(call_args(js, m.start()))
            keys = object_keys(a[3]) if len(a) > 3 else []
            add("command", f"{m.group(2)}.{m.group(6)}", m.start(), lib=m.group(2), ctl=m.group(4), cmd=m.group(6),
                via=alias + "()", sent_params=keys if keys is not None else "(dynamic)")
    for m in re.finditer(r"\binvokeCommand\s*\(", js):
        a = split_top(call_args(js, m.start()))
        if len(a) >= 3 and all(literal(x) is not None for x in a[:3]):
            keys = object_keys(a[3]) if len(a) > 3 else []
            add("command", f"{literal(a[0])}.{literal(a[2])}", m.start(), lib=literal(a[0]), ctl=literal(a[1]),
                cmd=literal(a[2]), via="invokeCommand", sent_params=keys if keys is not None else "(dynamic)")
        else:
            add("dynamic_call", "invokeCommand(" + ", ".join(a[:3]) + ")", m.start(), via="invokeCommand")
    for m in re.finditer(r"(['\"])\.\./([\w-]+)/([\w./-]+?)(\?[^'\"]*)?\1", js + "\n" + html):
        if m.start(1) in seen_spans:
            continue
        tgt = m.group(3)
        src = js if m.start() < len(js) else html
        pos = m.start() if src is js else m.start() - len(js) - 1
        if re.search(r"\.(html|js|css|png|svg|jpg|ico|json)$", tgt) or "/" in tgt:
            add("link", f"../{m.group(2)}/{tgt}", pos, src=src)
        elif src is js and re.search(r"\bjson\s*\(\s*$", js[max(0, m.start() - 12):m.start()]):
            pass
        else:
            add("command", f"{m.group(2)}.{tgt}", pos, src=src, lib=m.group(2), cmd=tgt, via="url",
                sent_params=query_param_names(m.group(4) or ""))
    for m in re.finditer(r"['\"]\.\./['\"]\s*\+", js):
        add("link", "../ + (dynamic)", m.start())
    for m in re.finditer(r"new\s+WebSocket|\.subscribe\s*\(|\bwindow\.NB\w+", js):
        add("server_event", m.group(0).strip(), m.start())

    # ---- handlers
    # Variables that hold an element: var unBtn = ME.querySelector('.x');
    var_sel = []  # (pos, name, selector): the latest assignment before a use wins
    for m in re.finditer(r"(?:\b(?:var|let|const)\s+)?([A-Za-z_$][\w$]*)\s*=\s*([^;\n]*)", js):
        rhs = m.group(2)
        s1 = re.findall(r"(?:querySelector(?:All)?|closest)\s*\(\s*(['\"])(.*?)\1", rhs)
        s2 = re.findall(r"\b(?:dget|getElementById)\s*\(\s*(['\"])(.*?)\1", rhs)
        if s1:
            var_sel.append((m.start(), m.group(1), s1[-1][1]))
        elif s2:
            var_sel.append((m.start(), m.group(1), "#" + s2[-1][1]))
    for m in re.finditer(r"querySelectorAll\s*\(\s*(['\"])(.*?)\1\s*\)\s*\.forEach\s*\(\s*(?:function\s*\(\s*([\w$]+)|\(?\s*([\w$]+)\s*\)?\s*=>)", js):
        var_sel.append((m.end(), m.group(3) or m.group(4), m.group(2)))
    var_sel.sort()

    def resolve(name, pos):
        hit = None
        for p0, n0, sel in var_sel:
            if p0 > pos:
                break
            if n0 == name:
                hit = sel
        return hit

    # Buttons the kit closes for us: ui.popup({"closeselector": ".x"})
    for m in re.finditer(r"closeselector['\"]?\s*:\s*(['\"])(.+?)\1", js):
        add("handler", f"click {m.group(2)} (closed by ui.popup)", m.start(), event="click", target=m.group(2), by_kit=True)
    for m in re.finditer(r"\.addEventListener\s*\(\s*(['\"])([\w:-]+)\1", js):
        line_start = js.rfind("\n", 0, m.start()) + 1
        before = js[line_start:m.start()]
        sels = re.findall(r"(?:querySelector(?:All)?|closest)\s*\(\s*(['\"])(.*?)\1", before)
        ids = re.findall(r"\b(?:dget|getElementById)\s*\(\s*(['\"])(.*?)\1", before)
        helper = re.findall(r"\b(?:eq|q)\s*\(\s*(['\"])(.*?)\1", before)
        target = (sels[-1][1] if sels else ("#" + ids[-1][1] if ids else (helper[-1][1] if helper else "")))
        if not target:
            tail = re.findall(r"([A-Za-z_$][\w$.]*)\s*$", before)
            v = tail[-1] if tail else "?"
            target = resolve(v, m.start()) or "(" + v + ")"
        add("handler", f"{m.group(2)} {target}", m.start(), event=m.group(2), target=target)
    for m in re.finditer(r"\.on(click|change|input|keydown|keyup|submit|load|error|timeout)\s*=", js):
        add("handler", f"{m.group(1)} (.on{m.group(1)})", m.start(), event=m.group(1), target="(property)")

    # ---- shortcuts
    for m in re.finditer(r"\.(key|code)\s*(?:===?|!==?)\s*(['\"])(.+?)\2", js):
        if "." in m.group(3) and len(m.group(3)) > 3:
            # e.key in a 'storage' event: another tab changed a saved setting.
            add("storage_event", "storage event " + m.group(3), m.start())
            continue
        mods = sorted(set(re.findall(r"\b(altKey|ctrlKey|metaKey|shiftKey)\b", js[max(0, m.start() - 200):m.end() + 200])))
        add("shortcut", "+".join([x.replace("Key", "") for x in mods] + [m.group(3)]), m.start(), keyname=m.group(3))
    for m in re.finditer(r"keyCode\s*===?\s*(\d+)", js):
        add("shortcut", "keyCode " + m.group(1), m.start())

    # ---- timers
    for m in re.finditer(r"\b(setInterval|setTimeout|requestAnimationFrame)\s*\(", js):
        a = split_top(call_args(js, m.start()))
        delay = a[1] if len(a) > 1 else ""
        add("timer", f"{m.group(1)} {delay} in {enclosing_function(js, m.start())}", m.start(), delay=delay)

    # ---- saved settings
    for m in re.finditer(r"localStorage\s*(?:\)\s*)?\.\s*(getItem|setItem|removeItem)\s*\(\s*(['\"])(.+?)\2", js):
        add("storage", "localStorage " + m.group(3), m.start(), op=m.group(1))
    for m in re.finditer(r"['\"]lib=runtime&id=([\w-]+)", js):
        add("storage", "runtime record " + m.group(1), m.start())
    for m in re.finditer(r"\blocation\.hash\b|hashchange", js):
        add("route", "#hash", m.start())

    # ---- kit API used
    for m in re.finditer(r"\b(?:ui|me\.ui|document\.body\.api\.ui|api\.ui)\.(\w+)\s*\(", js):
        add("kit_api", "ui." + m.group(1), m.start())

    # ---- user-facing messages
    for m in re.finditer(r"\b(alert|confirm|prompt|snackbarMsg|ssToast|toast)\s*\(\s*(['\"])(.+?)\2", js):
        add("message", m.group(3)[:120], m.start(), via=m.group(1))
    for m in re.finditer(r"\b(alert|confirm)\s*\(\s*(?!['\"])", js):
        add("message", f"{m.group(1)}(dynamic text)", m.start(), via=m.group(1))

    # ---- elements
    labels = p.labels.get("_all", [])
    for el in p.items:
        name = accessible_name(el, labels)
        cls = el["class"].split()
        key_parts = [el["tag"]]
        if el["id"]:
            key_parts.append("#" + el["id"])
        elif cls:
            key_parts.append("." + cls[0])
        key = "".join(key_parts) + (f" “{name}”" if name else "")
        handled = []
        for h in items:
            if h["kind"] != "handler":
                continue
            t = h["target"]
            last = re.split(r"[\s>]+", t.strip())[-1] if t else ""
            for part in re.findall(r"([#.][\w-]+)", last):
                if (part.startswith("#") and part[1:] == el["id"]) or (part.startswith(".") and part[1:] in cls):
                    handled.append(h["key"])
                    break
            if last.startswith("input[name=") and el["name"] and el["name"] in last:
                handled.append(h["key"])
        status = "handled" if handled or el["onclick"] else ("link" if el["href"] else ("field" if el["tag"] in ("input", "select", "textarea") else "no handler found"))
        items.append({"kind": "element", "key": key, "where": where, "file": "html", "line": el["line"],
                      "tag": el["tag"], "elid": el["id"], "class": el["class"], "role": el["role"],
                      "name": name, "has_name": bool(name), "handlers": handled, "status": status})
    return res


def scan_app(root_dir, lib, ctl, follow=None):
    """Walk the control tree from lib.ctl. Returns {controls: [...], items: [...]}.

    `follow` names controls the page loads by a name it computes at runtime
    (installControl(el, "dev", name)), which the walk can't see: the ledger
    config lists them so they're scanned too."""
    store = Store(root_dir)
    todo = [(lib, ctl, False, None)] + [(f.split(".")[0], f.split(".")[1], False, "(loaded by a computed name)") for f in (follow or [])]
    seen = {}
    order = []
    while todo:
        l, c, shared, parent = todo.pop(0)
        k = (l, c)
        if k in seen:
            if parent and parent not in seen[k]["loaded_by"]:
                seen[k]["loaded_by"].append(parent)
            continue
        if k in KIT:
            seen[k] = {"lib": l, "ctl": c, "kit": True, "loaded_by": [parent] if parent else [], "items": [], "children": []}
            order.append(k)
            continue
        r = scan_control(store, l, c, shared)
        r["loaded_by"] = [parent] if parent else []
        r["kit"] = False
        seen[k] = r
        order.append(k)
        for ch in r["children"]:
            # Anything the root's own library doesn't own, or app.home, is shared.
            child_shared = shared or (ch["lib"], ch["ctl"]) == ("app", "home") or (ch["lib"] != lib)
            todo.append((ch["lib"], ch["ctl"], child_shared, f"{l}.{c}"))

    items = []
    for k in order:
        for it in seen[k]["items"]:
            it["shared"] = seen[k].get("shared", False)
            items.append(it)

    # A button may be wired by another control (a dialog's close button by the
    # control that opened it): match unhandled elements against every handler.
    handlers = [h for h in items if h["kind"] == "handler"]
    for el in items:
        if el["kind"] != "element" or el["status"] != "no handler found":
            continue
        cls = el["class"].split()
        for h in handlers:
            last = re.split(r"[\s>]+", h["target"].strip())[-1] if h["target"] else ""
            for part in re.findall(r"([#.][\w-]+)", last):
                if (part.startswith("#") and part[1:] == el["elid"]) or (part.startswith(".") and part[1:] in cls):
                    el["handlers"].append(h["key"] + " (in " + h["where"] + ")")
        if el["handlers"]:
            el["status"] = "handled"

    # Resolve each command to its control and declared params/groups.
    for it in items:
        if it["kind"] != "command":
            continue
        hits = store.find_command(it["lib"], it["cmd"])
        if it.get("ctl"):
            hits = [h for h in hits if h[0] == it["ctl"]] or hits
        if not hits:
            it["resolved"] = False
            it["problem"] = "no such command in the store"
            continue
        ctl0, meta = hits[0]
        it["resolved"] = True
        it["ctl"] = ctl0
        if len(hits) > 1:
            it["ambiguous"] = [h[0] for h in hits]
        it["declared_params"] = meta["params"]
        it["groups"] = meta["groups"]
        it["returntype"] = meta["returntype"]
        sent = it.get("sent_params")
        if isinstance(sent, list):
            extra = [s for s in sent if s not in meta["params"]]
            missing = [s for s in meta["params"] if s not in sent and s != "nn_sessionid"]
            if extra:
                it["problem"] = "sends params the command doesn't declare: " + ", ".join(extra)
            if missing and it["via"] != "send_":
                it.setdefault("warnings", []).append("declared but not sent: " + ", ".join(missing))

    controls = [{"lib": seen[k]["lib"], "ctl": seen[k]["ctl"], "id": seen[k].get("id"),
                 "kit": seen[k].get("kit", False), "shared": seen[k].get("shared", False),
                 "found": seen[k].get("found", True), "loaded_by": seen[k]["loaded_by"]} for k in order]
    return {"root": f"{lib}.{ctl}", "controls": controls, "items": items}


if __name__ == "__main__":
    import json
    import sys
    r = scan_app(sys.argv[1], sys.argv[2], sys.argv[3])
    json.dump(r, sys.stdout, indent=1)
