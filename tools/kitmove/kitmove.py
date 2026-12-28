#!/usr/bin/env python3
"""The kit-move workflow: prove an app lost nothing when it moved onto the kit.

  kitmove.py run      <app> [--source SRC] [--out DIR] [--only a,b]   run the browser tasks once
  kitmove.py snapshot <app> [--source SRC]                           record the "before" picture
  kitmove.py check    <app> [--before REF] [--after SRC]             run everything, compare, report
  kitmove.py report   <app> --run DIR                                rewrite the report from a check
  kitmove.py guards   <app> [--before REF] [--after SRC]             api.js unchanged, theme lines published

An app from another repo (KITMOVE_APP_DIRS, see appcfg.py) also takes
--app-before REF / --app-after SRC: its own repo's side of the comparison
(default: its repo's origin/main before, its checkout after).

SRC is a checkout folder or a git ref (default: this checkout). Everything
runs on disposable sandboxes inside a private network namespace (Linux), so
nothing can reach a live instance or the LAN.

Outputs go to $KITMOVE_OUT (default tools/kitmove/out/, gitignored):
screenshots, raw traffic and reports. The repo keeps only the ledger and the
normalized call baseline (ledgers/<app>.calls.json).
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
sys.path.insert(0, str(HERE))
import sandbox as sb  # noqa: E402
import appcfg  # noqa: E402

NODE = os.environ.get("KITMOVE_NODE", "node")
OUT_ROOT = Path(os.environ.get("KITMOVE_OUT", HERE / "out"))


def node(*args, capture=False):
    cmd = [NODE, str(HERE / "browser" / "runner.mjs")] + [str(a) for a in args]
    # an app's tasks in another repo import core's shared ones from here
    env = dict(os.environ, KITMOVE_CORE_APPS=str(HERE / "apps"))
    if capture:
        return subprocess.run(cmd, capture_output=True, text=True, check=True, env=env).stdout
    return subprocess.call(cmd, env=env)


def extra_libs():
    """Other people's libraries to load too: KITMOVE_EXTRA_LIBS=/path/a/data/x:/path/b/data/y"""
    v = os.environ.get("KITMOVE_EXTRA_LIBS", "")
    return [p for p in v.split(os.pathsep) if p]


def list_tasks(app):
    return json.loads(node("--app", app, "--spec", appcfg.get(app)["spec"], "--list", capture=True))


def app_libs(app, app_src=None):
    """The data folders of the app's own repo to load into every sandbox, from
    `app_src` (a folder or a ref of that repo) when given: (libs, Source or None)."""
    cfg = appcfg.get(app)
    if not cfg["external"]:
        return [], None
    if not app_src:
        return cfg["libs"], None
    src = sb.Source(app_src, repo=cfg["repo"], paths=["data"])
    return [src.root / "data" / p.name for p in cfg["libs"]], src


# ------------------------------------------------------------ run

def run(app, source=None, out=None, only=None, theme_css=None, binary=None, quiet=False, other=None, other_binary=None,
        app_src=None, app_other=None):
    """Run the app's browser tasks group by group, each group on fresh sandboxes.

    `other` is a second source (a git ref): an instance whose spec says
    "source": "other" runs it, so an old peer can talk to a new one. Groups
    that need it are skipped when there is none."""
    spec = list_tasks(app)
    cfg = appcfg.get(app)
    libs, asrc = app_libs(app, app_src)
    olibs, aosrc = app_libs(app, app_other) if app_other else (libs, None)
    out = Path(out or OUT_ROOT / app / time.strftime("run-%Y%m%d-%H%M%S"))
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    src = sb.Source(source)
    osrc = sb.Source(other) if other else None
    meta = {"app": app, "source": src.label, "started": time.strftime("%Y-%m-%d %H:%M:%S"), "groups": {}}
    if cfg["external"]:
        meta["app_source"] = asrc.label if asrc else sb.Source(str(cfg["repo"]), repo=cfg["repo"], paths=["data"]).label
    if src.rust_differs_from_checkout():
        meta["warning"] = ("the source's generated Rust differs from this checkout's; the checkout's binary "
                           "runs the source's store. Build the source's binary and pass --binary for an exact run.")
        print("WARNING:", meta["warning"], file=sys.stderr)
    cmd_ids = command_ids([src.root] + [p.parent.parent for p in libs])
    (out / "cmd_ids.json").write_text(json.dumps(cmd_ids))
    results = []
    groups = {}
    for t in spec["tasks"]:
        if only and t["id"] not in only:
            continue
        groups.setdefault(t["group"], []).append(t["id"])
    port = 6200
    try:
        for gname, ids in groups.items():
            gspec = spec["groups"].get(gname) or {"A": {}}
            if any(isinstance(v, dict) and v.get("peer") for v in gspec.values()) and not sb.isolated():
                # Peers announce themselves on the LAN: never outside a private network.
                results += [{"id": i, "group": gname, "status": "skipped", "features": [],
                             "error": "needs peers, which only run inside a private network namespace (Linux)"} for i in ids]
                continue
            if any(isinstance(v, dict) and v.get("source") == "other" for v in gspec.values()) and not osrc:
                results += [{"id": i, "group": gname, "status": "skipped", "features": [],
                             "error": "needs a second source (check --before REF)"} for i in ids]
                continue
            gout = out / gname
            gout.mkdir()
            t0 = time.time()
            with sb.Group() as g:
                insts = {}
                for key, ispec in gspec.items():
                    if key in ("pair", "setup"):
                        continue
                    port += 1
                    mine = osrc if ispec.get("source") == "other" else src
                    insts[key] = g.add(sb.Instance(
                        f"{key}", mine, apps=ispec.get("apps"), peer=ispec.get("peer", False),
                        config=ispec.get("config"), binary=other_binary if mine is osrc and other_binary else binary,
                        p2p_port=port if ispec.get("peer") else None,
                        extra_libs=extra_libs() + (olibs if mine is osrc else libs), dylibs=cfg["dylibs"], env=cfg.get("env"),
                        workdir=os.environ.get("KITMOVE_WORKDIR"))).start()
                for a, b in gspec.get("pair", []):
                    sb.pair(insts[a], insts[b])
                if gspec.get("setup"):
                    import setups
                    setups.run(insts, gspec["setup"])
                state = {"instances": {k: i.state() for k, i in insts.items()}, "other_address": sb.OTHER_ADDRESS,
                         "cmd_ids": cmd_ids}
                (gout / "state.json").write_text(json.dumps(state, indent=1))
                args = ["--state", gout / "state.json", "--app", app, "--spec", cfg["spec"], "--out", gout, "--only", ",".join(ids)]
                if theme_css:
                    args += ["--theme-css", theme_css]
                node(*args)
                logs = {k: i.log()[-20000:] for k, i in insts.items()}
            for k, lg in logs.items():
                (gout / f"newbound-{k}.log").write_text(lg)
            (gout / "state.json").unlink()  # it holds session ids
            r = json.loads((gout / "results.json").read_text()) if (gout / "results.json").is_file() else \
                [{"id": i, "status": "fail", "error": "the runner crashed; see the log above"} for i in ids]
            for x in r:
                x["group"] = gname
            results += r
            meta["groups"][gname] = {"tasks": ids, "seconds": round(time.time() - t0, 1)}
    finally:
        for x in (src, osrc, asrc, aosrc):
            if x:
                x.cleanup()
    meta["finished"] = time.strftime("%Y-%m-%d %H:%M:%S")
    (out / "results.json").write_text(json.dumps(results, indent=1))
    (out / "meta.json").write_text(json.dumps(meta, indent=1))
    if not quiet:
        n = {}
        for x in results:
            n[x["status"]] = n.get(x["status"], 0) + 1
        print(f"{app} on {src.label}: " + ", ".join(f"{v} {k}" for k, v in sorted(n.items())) + f"  → {out}")
    return out, results


# ------------------------------------------------------------ calls

def command_ids(root):
    """{command record id: 'lib.ctl.cmd'} for every library in a store: what
    app/exec calls carry instead of a name."""
    from store import Store
    st = Store(root)
    out = {}
    for lib in st.libs():
        for ctl in st.controls(lib):
            for m in st.commands(lib, ctl):
                out[m["id"]] = f"{lib}.{ctl}.{m['name']}"
    return out


VOLATILE = [
    (re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I), "<uuid>"),
    (re.compile(r"^[0-9a-f]{32}$", re.I), "<hex32>"),
    (re.compile(r"^[0-9a-f]{64}$", re.I), "<key>"),
    (re.compile(r"^\d{12,}$"), "<time>"),
    (re.compile(r"^[a-z]{6}[0-9a-z]{12,16}$"), "<id>"),
]


def shape(v):
    """A value as the diff should see it: literals kept, volatile ones masked."""
    if isinstance(v, (dict, list)):
        return type(v).__name__
    s = str(v)
    if s.startswith("{") or s.startswith("["):
        try:
            j = json.loads(s)
            if isinstance(j, dict):
                return "{" + ",".join(sorted(j.keys())) + "}"
            return "[list]"
        except ValueError:
            pass
    for rx, tag in VOLATILE:
        if rx.match(s):
            return tag
    if re.fullmatch(r"\d+", s) and len(s) > 3:
        return "<number>"
    return s[:60]


def normalize_calls(raw, ids=None):
    """Raw traffic -> ordered unique list of 'lib.cmd(param=shape,...)' strings."""
    out = []
    for c in raw:
        lib = cmd = None
        params = {}
        if c["type"] == "ws-out" and c.get("data", "").startswith("cmd "):
            try:
                w = json.loads(c["data"][4:])
            except ValueError:
                continue
            lib, cmd, params = w.get("bot"), w.get("cmd"), dict(w.get("params") or {})
            if w.get("peer"):
                params["@peer"] = "<peer>"
        elif c["type"] == "ws-out" and c.get("data", "").startswith("sub "):
            try:
                w = json.loads(c["data"][4:])
                lib, cmd = w.get("app"), "sub:" + str(w.get("event"))
            except ValueError:
                continue
        elif c["type"] == "faked-ws":
            lib, cmd, params = c["lib"], c["cmd"], dict(c.get("params") or {})
            params["@faked"] = c.get("action")
        elif c["type"] in ("http", "faked-http"):
            m = re.match(r"https?://[^/]+/([\w-]+)/([\w-]+)(?:\?(.*))?$", c["url"])
            if not m or re.search(r"\.\w+$", m.group(2)):
                continue
            lib, cmd = m.group(1), m.group(2)
            if m.group(3):
                from urllib.parse import parse_qsl
                params = dict(parse_qsl(m.group(3), keep_blank_values=True))
            if c.get("body") and c.get("method") == "POST":
                from urllib.parse import parse_qsl
                try:
                    params.update(dict(parse_qsl(c["body"], keep_blank_values=True)))
                except ValueError:
                    pass
            if c["type"] == "faked-http":
                params["@faked"] = c.get("action")
        if not lib:
            continue
        params.pop("sessionid", None)
        if lib == "app" and cmd == "exec" and "id" in params:
            name = (ids or {}).get(params["id"])
            if name:
                l2, _, c2 = name.split(".")
                try:
                    a = json.loads(params.get("args") or "{}")
                except ValueError:
                    a = {}
                lib, cmd = l2, c2
                params = {k: v for k, v in (a.items() if isinstance(a, dict) else [])}
                params["@via"] = "exec"
            else:
                params["id"] = "<cmd id>"
        if lib == "app" and cmd in ("read", "write") and re.match(r"^[a-z]{6}[0-9a-z]{12,16}$", params.get("id", "")):
            params["id"] = "<record id>"
        sig = f"{lib}.{cmd}(" + ",".join(f"{k}={shape(v)}" for k, v in sorted(params.items())) + ")"
        if sig not in out:
            out.append(sig)
    return out


def calls_of(run_dir):
    res = {}
    idf = Path(run_dir) / "cmd_ids.json"
    ids = json.loads(idf.read_text()) if idf.is_file() else {}
    for f in sorted(Path(run_dir).glob("*/calls/*.json")):
        res[f.stem] = normalize_calls(json.loads(f.read_text()), ids)
    return res


def diff_calls(before, after):
    out = {}
    for task in sorted(set(before) | set(after)):
        b, a = before.get(task), after.get(task)
        if b is None or a is None:
            out[task] = {"only_in": "after" if b is None else "before"}
            continue
        gone = [x for x in b if x not in a]
        new = [x for x in a if x not in b]
        if gone or new:
            out[task] = {"gone": gone, "new": new}
    return out


def commands_reachable(calls):
    s = set()
    for lst in calls.values():
        for sig in lst:
            s.add(sig.split("(")[0])
    return s


# ------------------------------------------------------------ screens

def screens_of(run_dir):
    """{task/state: {png, inventory, contrast, layout}} for a run."""
    res = {}
    for f in sorted(Path(run_dir).glob("*/shots/*/*.json")):
        key = f"{f.parent.name}/{f.stem}"
        d = json.loads(f.read_text())
        d["png"] = str(f.with_suffix(".png"))
        res[key] = d
    return res


def inv_key(x):
    return f'{x["role"]} “{x["name"]}”' + (" (disabled)" if x.get("disabled") else "")


def diff_inventories(before, after):
    out = {}
    for k in sorted(set(before) | set(after)):
        b, a = before.get(k), after.get(k)
        if not b or not a:
            out[k] = {"only_in": "after" if not b else "before"}
            continue
        bi = [inv_key(x) for x in b["inventory"]]
        ai = [inv_key(x) for x in a["inventory"]]
        gone = [x for x in bi if x not in ai]
        new = [x for x in ai if x not in bi]
        if gone or new:
            out[k] = {"gone": gone, "new": new}
    return out


def look_issues(screens):
    """New-style look problems per screen: contrast failures and layout issues."""
    out = {}
    for k, d in screens.items():
        bad = [c for c in d.get("contrast", []) if c.get("ratio") and not c.get("disabled")]
        unknown = [c for c in d.get("contrast", []) if c.get("unknown")]
        out[k] = {"contrast": bad, "contrast_unknown": len(unknown), "layout": d.get("layout", [])}
    return out


def pixel_diff(pairs, out_dir):
    """Compare before/after screenshots in headless Chrome (no image library).
    pairs: [(key, before_png, after_png)] -> {key: {changed: fraction, size: [..], diff: png}}"""
    if not pairs:
        return {}
    job = Path(out_dir) / "pixdiff-job.json"
    job.write_text(json.dumps([{"key": k, "a": a, "b": b, "out": str(Path(out_dir) / ("diff-" + k.replace("/", "--") + ".png"))}
                               for k, a, b in pairs]))
    subprocess.call([NODE, str(HERE / "browser" / "pixdiff.mjs"), str(job), str(Path(out_dir) / "pixdiff.json")])
    p = Path(out_dir) / "pixdiff.json"
    return json.loads(p.read_text()) if p.is_file() else {}


# ------------------------------------------------------------ snapshot / check

def baseline_look(screens):
    """Each screen's contrast and layout problems as the baseline keeps them,
    so a check against the baseline reports only new ones."""
    out = {}
    for k, v in look_issues(screens).items():
        if v["contrast"] or v["layout"]:
            out[k] = {"contrast": [{"text": c["text"], "where": c.get("where")} for c in v["contrast"]], "layout": v["layout"]}
    return out


def snapshot(app, source=None, binary=None, app_src=None):
    out, results = run(app, source, OUT_ROOT / app / "baseline", binary=binary, app_src=app_src)
    calls = calls_of(out)
    meta = json.loads((out / "meta.json").read_text())
    screens = screens_of(out)
    base = {"source": meta["source"], "taken": meta["finished"], "tasks": {r["id"]: r["status"] for r in results},
            "calls": calls,
            "screens": {k: [inv_key(x) for x in v["inventory"]] for k, v in screens.items()},
            "look": baseline_look(screens)}
    if meta.get("app_source"):
        base["app_source"] = meta["app_source"]
    lp = appcfg.get(app)["ledgers"] / f"{app}.baseline.json"
    lp.write_text(json.dumps(base, indent=1, ensure_ascii=False) + "\n")
    print(f"baseline: {len(calls)} tasks' calls, {len(screens)} screens → {lp}; pictures in {out}")
    return out


def check(app, before=None, after=None, binary=None, before_binary=None, theme_css=None, only=None,
          app_before=None, app_after=None):
    stamp = time.strftime("%Y%m%d-%H%M%S")
    root = OUT_ROOT / app / f"check-{stamp}"
    root.mkdir(parents=True)
    import ledger as L
    summary = {"app": app, "when": time.strftime("%Y-%m-%d %H:%M"), "before": before, "after": after or "this checkout"}
    cfg = appcfg.get(app)
    if cfg["external"]:
        # the app's own repo: its main branch before, its checkout after
        app_before = app_before or (before and "origin/main")
        summary.update(app_before=app_before, app_after=app_after or "its checkout")

    # 1. the ledger: is every code item still there, or reviewed?
    led_res = L.refresh(app, quiet=True)
    summary["ledger"] = led_res

    # 2. browser tasks, after (and before, to compare)
    a_out, a_res = run(app, after, root / "after", only=only, binary=binary, theme_css=theme_css, other=before, other_binary=before_binary,
                       app_src=app_after, app_other=app_before)
    b_out = b_res = None
    if before:
        b_out, b_res = run(app, before, root / "before", only=only, binary=before_binary, theme_css=theme_css, other=after or str(REPO), other_binary=binary,
                           app_src=app_before, app_other=app_after or str(cfg["repo"]))
    summary["tasks"] = {"after": a_res, "before": b_res}

    # 3. same calls
    a_calls = calls_of(a_out)
    if b_out:
        b_calls = calls_of(b_out)
    else:
        bp = cfg["ledgers"] / f"{app}.baseline.json"
        b_calls = json.loads(bp.read_text())["calls"] if bp.is_file() else {}
    summary["calls_diff"] = diff_calls(b_calls, a_calls)
    summary["commands_lost"] = sorted(commands_reachable(b_calls) - commands_reachable(a_calls))
    summary["commands_new"] = sorted(commands_reachable(a_calls) - commands_reachable(b_calls))

    # 4. screens: what's on screen, pictures, look
    a_scr = screens_of(a_out)
    if b_out:
        b_scr = screens_of(b_out)
        summary["screens_diff"] = diff_inventories(b_scr, a_scr)
        pairs = [(k, b_scr[k]["png"], a_scr[k]["png"]) for k in a_scr if k in b_scr]
        summary["pixels"] = pixel_diff(pairs, root)
        b_look = look_issues(b_scr)
    else:
        bp = cfg["ledgers"] / f"{app}.baseline.json"
        base_inv = json.loads(bp.read_text())["screens"] if bp.is_file() else {}
        summary["screens_diff"] = {}
        for k in sorted(set(base_inv) | set(a_scr)):
            bi = base_inv.get(k)
            ai = [inv_key(x) for x in a_scr[k]["inventory"]] if k in a_scr else None
            if bi is None or ai is None:
                summary["screens_diff"][k] = {"only_in": "after" if bi is None else "before"}
            elif [x for x in bi if x not in ai] or [x for x in ai if x not in bi]:
                summary["screens_diff"][k] = {"gone": [x for x in bi if x not in ai], "new": [x for x in ai if x not in bi]}
        summary["pixels"] = {}
        b_look = json.loads(bp.read_text()).get("look", {}) if bp.is_file() else {}
    a_look = look_issues(a_scr)
    new_look = {}
    for k, v in a_look.items():
        old = b_look.get(k, {"contrast": [], "layout": []})
        # record ids and times differ per run: compare them masked, like calls
        oc = {(shape(c["text"]), c.get("where")) for c in old["contrast"]}
        ol = {json.dumps(x, sort_keys=True) for x in old["layout"]}
        nc = [c for c in v["contrast"] if (shape(c["text"]), c.get("where")) not in oc]
        nl = [x for x in v["layout"] if json.dumps(x, sort_keys=True) not in ol]
        if nc or nl:
            new_look[k] = {"contrast": nc, "layout": nl}
    summary["look_new"] = new_look
    summary["look_after"] = a_look

    # 5. file guards: api.js unchanged, the published page has the theme lines
    import guards as G
    summary["guards"] = G.run(app, before, after, app_before=app_before, app_after=app_after)

    # 6. backend + contract tests, design check (only when asked: they build)
    if os.environ.get("KITMOVE_CARGO", "1") == "1":
        env = dict(os.environ)
        r = subprocess.run(["cargo", "test", "--release", "--features=serde_support", "--test", "contracts", "--test", "tokens"],
                           cwd=REPO, capture_output=True, text=True, env=env)
        summary["cargo"] = {"ok": r.returncode == 0, "tail": (r.stdout + r.stderr)[-4000:]}
    dc = subprocess.run([sys.executable, str(REPO / "tools" / "design_check.py"), "--base", before or "origin/master"],
                        cwd=REPO, capture_output=True, text=True)
    summary["design_check"] = {"ok": dc.returncode == 0, "tail": (dc.stdout + dc.stderr)[-3000:]}

    (root / "summary.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False))
    import report as R
    page = R.write(app, root, summary)
    print("report:", page)
    return root, summary


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("verb", choices=["run", "snapshot", "check", "report", "guards"])
    ap.add_argument("app")
    ap.add_argument("--source")
    ap.add_argument("--before")
    ap.add_argument("--after")
    ap.add_argument("--out")
    ap.add_argument("--only")
    ap.add_argument("--binary")
    ap.add_argument("--before-binary")
    ap.add_argument("--theme-css")
    ap.add_argument("--run")
    ap.add_argument("--no-isolation", action="store_true")
    ap.add_argument("--app-before", help="an app from another repo: its repo's ref (or folder) for the before side")
    ap.add_argument("--app-after", help="an app from another repo: its repo's folder (or ref) for the after side")
    a = ap.parse_args()
    if a.verb == "report":
        import report as R
        root = Path(a.run)
        print(R.write(a.app, root, json.loads((root / "summary.json").read_text())))
        return
    if a.verb == "guards":
        import guards as G
        g = G.run(a.app, a.before, a.after, app_before=a.app_before, app_after=a.app_after)
        print(json.dumps(g, indent=1))
        sys.exit(1 if G.failed(g) else 0)
    if not a.no_isolation:
        sb.isolate()
    only = a.only.split(",") if a.only else None
    if a.verb == "run":
        _, res = run(a.app, a.source, a.out, only, a.theme_css, a.binary, app_src=a.app_after)
        sys.exit(1 if any(r["status"] in ("fail", "unexpected-pass") for r in res) else 0)
    if a.verb == "snapshot":
        snapshot(a.app, a.source, a.binary, app_src=a.app_after)
    if a.verb == "check":
        root, s = check(a.app, a.before, a.after, a.binary, a.before_binary, a.theme_css, only, a.app_before, a.app_after)
        import guards as G
        bad = any(r["status"] in ("fail", "unexpected-pass") for r in s["tasks"]["after"]) or s["commands_lost"] or G.failed(s["guards"])
        sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
