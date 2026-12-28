"""File-level checks that need no sandbox, from Marc's answers on themes (2026-12-27).

1. api.js stays as it is. Apps with their own UI load it too, so it must stay
   lightweight: theme code never goes in it. Every copy is hashed before and
   after; any change is a failure for a kit move.

2. The published page carries the theme lines. They set the theme in <head>
   before the body draws. Publishing doesn't change for themes (Marc,
   2026-12-28): the lines are not in the publish template, each kit app
   carries them in its own page, copied from Applications' page, the first
   one on the kit. A published copy only gets them when its app is published
   again, so each kit PR ends with a republish, and this catches one that
   didn't.
   "Theme lines" = the lines in the <head> of Applications' page that mention
   a theme. Until it has any, the check says "waiting" and fails nothing.

  python3 tools/kitmove/guards.py <app> [--before REF] [--after SRC]
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sandbox as sb  # noqa: E402
import appcfg  # noqa: E402

API_JS = ["data/app/_ASSETS/api.js", "data/app/_APPS/app/src/html/app/api.js", "runtime/app/src/html/app/api.js"]
# where the theme lines are copied from: Applications' own page
REFERENCE = ["runtime/app/src/html/app/index.html"]
# the app's id is its library's id, except where the ledger says otherwise
LIB = {"applications": "app", "development": "dev", "peers": "peer", "security": "security"}


def _sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else None


def api_js(before_root, after_root):
    rows, ok = [], True
    for rel in API_JS:
        b, a = _sha(Path(before_root) / rel), _sha(Path(after_root) / rel)
        same = b == a
        ok = ok and same
        rows.append({"file": rel, "before": b and b[:12], "after": a and a[:12], "same": same})
    return {"ok": ok, "files": rows}


def _head(text):
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    m = re.search(r"<head[^>]*>(.*?)(</head>|<body)", text, re.S | re.I)
    return m.group(1) if m else ""


def _norm(line):
    return re.sub(r"\s+", " ", line).strip()


def theme_lines(root):
    """The theme lines in the reference page's <head>."""
    for rel in REFERENCE:
        p = Path(root) / rel
        if p.is_file():
            lines = [_norm(x) for x in _head(p.read_text(errors="replace")).split("\n") if re.search(r"theme", x, re.I)]
            if lines:
                return rel, lines
    return None, []


def page_has_theme(root, lib):
    """Is the app's published page carrying the theme lines in <head>?"""
    tpl, want = theme_lines(root)
    out = {"reference": tpl, "theme_lines": want, "pages": []}
    if not want:
        out.update(status="waiting", why="Applications' page has no theme lines yet")
        return out
    pages = [f"data/{lib}/_APPS/{lib}/src/html/{lib}/index.html", f"runtime/{lib}/src/html/{lib}/index.html"]
    status = "pass"
    for rel in pages:
        p = Path(page_root or root) / rel
        if not p.is_file():
            continue
        head = {_norm(x) for x in _head(p.read_text(errors="replace")).split("\n")}
        # a line may sit on one line with others (CR-only pages): look in the whole head too
        whole = _norm(_head(p.read_text(errors="replace")))
        missing = [x for x in want if x not in head and x not in whole]
        out["pages"].append({"page": rel, "missing": missing})
        if missing:
            status = "fail"
    if not out["pages"]:
        status = "fail"
        out["why"] = f"no published page for {lib}"
    elif status == "fail":
        out["why"] = "the page lacks the theme lines: copy them into its own page, then publish the app again"
    out["status"] = status
    return out


def run(app, before=None, after=None, app_before=None, app_after=None):
    cfg = appcfg.get(app)
    lib = cfg["lib"]
    b, a = sb.Source(before or "origin/master"), sb.Source(after)
    # an app from another repo: its published page is in that repo
    pa = sb.Source(app_after or str(cfg["repo"]), repo=cfg["repo"], paths=["data"]) if cfg["external"] else None
    try:
        out = {"before": b.label, "after": a.label,
               "api_js": api_js(b.root, a.root), "theme_lines": page_has_theme(a.root, lib, pa.root if pa else None)}
        if pa:
            out["app_after"] = pa.label
        return out
    finally:
        for x in (b, a, pa):
            if x:
                x.cleanup()


def failed(g):
    return (not g["api_js"]["ok"]) or g["theme_lines"]["status"] == "fail"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("app")
    ap.add_argument("--before")
    ap.add_argument("--after")
    a = ap.parse_args()
    g = run(a.app, a.before, a.after)
    print(json.dumps(g, indent=1))
    sys.exit(1 if failed(g) else 0)


if __name__ == "__main__":
    main()
