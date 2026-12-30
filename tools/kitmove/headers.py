"""Every app's header, compared part by part, so the shared header can't drift.

Starts one sandbox with the core apps and every other app it is given, signs
in as admin, and opens each app's page in each look (Graphite, Half-Light)
at each width. On every page with the kit's header (.nb-hdr) it reads the
right side: the page action, Newbound search, Show details, ⚙, ?, header
add-ons, the bell and You, with each part's box, font, color and icon. Then
it checks:

  - each part looks the same in every app whose header is in the same state
    (full or compact) as Applications' (only the page action's words may
    differ): an app's own CSS that leaks into the header shows up here;
  - ⚙ is the kit's settings.svg icon, named "Settings";
  - the parts come in the guide's order (§X.2).

Pages with their own header (no .nb-hdr) are listed, not compared.

  python3 tools/kitmove/headers.py [--source SRC] [--binary BIN]
      [--widths 1440,1023,390] [--themes graphite,half-light] [--out DIR]
      [--apps app,peer,…] [--lib PATH/data/<lib> …]

Apps from other repos come in the way the rest of the suite takes them:
KITMOVE_EXTRA_LIBS (data/<lib> folders), the "libs" of every KITMOVE_APP_DIRS
kitmove.json, or --lib. Writes headers.json and one picture of each header
to DIR (default $KITMOVE_OUT/headers-<time>). Exits 1 on a difference.
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import sandbox as sb  # noqa: E402
import appcfg  # noqa: E402

NODE = os.environ.get("KITMOVE_NODE", "node")
OUT_ROOT = Path(os.environ.get("KITMOVE_OUT", HERE / "out"))
CORE_PAGES = ["app", "peer", "security", "dev"]


def other_libs(extra):
    libs = [Path(p) for p in os.environ.get("KITMOVE_EXTRA_LIBS", "").split(os.pathsep) if p]
    dylibs = {}
    for d in appcfg.app_dirs():
        f = d / "kitmove.json"
        if not f.is_file():
            continue
        conf = json.loads(f.read_text())
        repo = (d / conf.get("repo", "..")).resolve()
        for a in conf.get("apps", {}).values():
            libs += [repo / "data" / lib for lib in a.get("libs", [])]
            for lib, crate in a.get("crates", {}).items():
                so = repo / crate / "target" / "release" / appcfg.dylib_name(lib)
                if so.is_file():
                    dylibs[lib] = so
    libs += [Path(p) for p in extra]
    seen, out = set(), []
    for p in libs:
        p = p.resolve()
        if p.is_dir() and p.name not in seen:
            seen.add(p.name)
            out.append(p)
    return out, dylibs


def pages(inst):
    """Every app on the instance with a page of its own, core apps first."""
    found = []
    for lib in inst.apps:
        if (inst.dir / "runtime" / lib / "src" / "html" / lib / "index.html").is_file() or lib in CORE_PAGES:
            found.append(lib)
    return [a for a in CORE_PAGES if a in found] + sorted(a for a in found if a not in CORE_PAGES)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", help="a checkout folder or a git ref (default: this checkout)")
    ap.add_argument("--binary")
    ap.add_argument("--widths", default="1440,1023,390")
    ap.add_argument("--themes", default="graphite,half-light")
    ap.add_argument("--apps", help="only these pages (libraries), in this order")
    ap.add_argument("--lib", action="append", default=[], help="another repo's data/<lib> folder (repeatable)")
    ap.add_argument("--out")
    ap.add_argument("--no-isolation", action="store_true")
    a = ap.parse_args()
    if not a.no_isolation:
        sb.isolate()
    out = Path(a.out) if a.out else OUT_ROOT / time.strftime("headers-%Y%m%d-%H%M%S")
    out.mkdir(parents=True, exist_ok=True)
    libs, dylibs = other_libs(a.lib)
    src = sb.Source(a.source)
    rc = 1
    try:
        with sb.Group() as g:
            inst = g.add(sb.Instance("headers", src, apps=list(sb.CORE), peer=True, binary=a.binary,
                                     p2p_port=sb.free_port(), extra_libs=libs, dylibs=dylibs,
                                     workdir=os.environ.get("KITMOVE_WORKDIR"))).start()
            names = a.apps.split(",") if a.apps else pages(inst)
            st = out / "state.json"
            st.write_text(json.dumps({"instances": {"A": inst.state()}}))
            try:
                rc = subprocess.call([NODE, str(HERE / "browser" / "headers.mjs"), "--state", str(st), "--apps", ",".join(names),
                                      "--widths", a.widths, "--themes", a.themes, "--out", str(out)])
            finally:
                st.unlink()  # it holds a session id
            (out / "newbound.log").write_text(inst.log()[-20000:])
    finally:
        src.cleanup()
    meta = {"source": src.label, "libs": [p.name for p in libs], "finished": time.strftime("%Y-%m-%d %H:%M:%S")}
    (out / "meta.json").write_text(json.dumps(meta, indent=1))
    print(f"headers on {src.label}: {'PASS' if rc == 0 else 'FAIL'}  → {out}")
    sys.exit(rc)


if __name__ == "__main__":
    main()
