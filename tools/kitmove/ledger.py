"""The feature ledger: one list per app of everything it does today, from
three sources, with each item's test status.

  ledgers/<app>.json       curated: features, links from code to features,
                           test status. Hand-edited; this tool never drops
                           a curated field.
  ledgers/<app>.scan.json  generated: the code scan (scan.py), the "before"
                           picture of the page's code.
  ledgers/<app>.md         generated: the readable view for a PR.

  python3 tools/kitmove/ledger.py init    <app>   first ledger from docs + parity + scan
  python3 tools/kitmove/ledger.py refresh <app>   rescan; report new, vanished and unreviewed items
  python3 tools/kitmove/ledger.py render  <app>   write the .md
  python3 tools/kitmove/ledger.py contracts <app> record each command's params, groups and answers
  python3 tools/kitmove/ledger.py mark <app> <run> set each feature's test status from a run

Every code item must be reviewed: linked to a feature (`APPS-07`), or marked
`internal: why`, `kit: why` or `dead: why`. Unreviewed items are listed by
`refresh` and fail `check`: that is where forgotten features hide.
"""
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
sys.path.insert(0, str(HERE))
from scan import scan_app  # noqa: E402
import appcfg  # noqa: E402


def ldir(app):
    """The folder with the app's ledger files (core's, or the app repo's)."""
    return appcfg.get(app)["ledgers"]
KINDS_REVIEWED = ("command", "element", "handler", "timer", "shortcut", "storage", "storage_event",
                  "route", "server_event", "message", "kit_api", "link", "dynamic_call", "dynamic_control")


def item_key(it):
    """Stable identity of a code item across scans (no line numbers)."""
    extra = ""
    if it["kind"] == "command":
        extra = "(" + ",".join(it["sent_params"]) + ")" if isinstance(it.get("sent_params"), list) else "(dynamic)"
    return f'{it["where"]} {it["kind"]} {it["key"]}{extra}'


def is_automated(ref):
    """A test ref that runs by itself: a Rust test (file.rs::name) or a test
    command in the store. Browser refs are added by `mark`."""
    return ".rs::" in ref or ref.startswith("store test:")


def load(app):
    return json.loads((ldir(app) / f"{app}.json").read_text())


def save(app, led):
    ldir(app).mkdir(parents=True, exist_ok=True)
    (ldir(app) / f"{app}.json").write_text(json.dumps(led, indent=1, ensure_ascii=False) + "\n")


# ------------------------------------------------------------ sources

def parse_docs(guide, how):
    feats = {}
    for line in Path(guide).read_text().splitlines():
        m = re.match(r"- `([A-Z]+-\d+)` (.*)", line)
        if m:
            feats[m.group(1)] = {"text": m.group(2)}
    if how and Path(how).is_file():
        for line in Path(how).read_text().splitlines():
            m = re.match(r"\| `([A-Z]+-\d+)` \|(.*)\|(.*)\|(.*)\|", line)
            if m and m.group(1) in feats:
                feats[m.group(1)]["docs_check"] = {"do": m.group(2).strip(), "expect": m.group(3).strip(),
                                                   "tests": m.group(4).strip()}
    return feats


def parse_parity(path):
    rows, notes, section = [], [], None
    if not path or not Path(path).is_file():
        return rows, notes
    lines = Path(path).read_text().splitlines()
    for n, line in enumerate(lines):
        # a table's header row is the one right above its |---| line
        if n + 1 < len(lines) and re.match(r"\|\s*-{3,}", lines[n + 1]):
            continue
        if line.startswith("## "):
            section = line[3:].strip()
            continue
        m = re.match(r"\| (.+?) \| (.+?) \|$", line)
        b = re.match(r"- (.+): ([^:]+)$", line)
        if m and not m.group(1).startswith("Feature") and not m.group(1).startswith("---"):
            rows.append({"feature": m.group(1), "where": m.group(2)})
        elif b and section and not re.match(r"(Different|Missing|Not |Extra)", section):
            # the bullet form: "- what it does: where in the mockup"
            rows.append({"feature": b.group(1), "where": b.group(2), "section": section})
        elif line.startswith("- ") and section:
            notes.append({"section": section, "text": line[2:]})
    return rows, notes


def doc_tests_by_code(cell, repo, tests_dir):
    """An app repo whose test names start with a code (r01_..., a01–a05),
    as its how-it-works cell lists them: each code becomes file::name.
    Backticked names are found by name; `lib.cmd` is a test command in the
    store. N-codes and other unknown codes are kept as they are (by hand)."""
    files = sorted((Path(repo) / tests_dir).glob("*.rs"))
    src = {f: f.read_text(errors="replace") for f in files}
    out = []

    def find(name, prefix):
        # only #[test] functions; a code may also stand later in a name (p01_p02_p03_...)
        pat = re.compile(r"#\[test\]\s*(?:#\[[^\]]*\]\s*)*(?:async\s+)?fn\s+(" + ((r"(?:\w+_)?" + re.escape(name) + r"\w*") if prefix else re.escape(name)) + r")\s*\(")
        hits = [(f, m.group(1)) for f, t in src.items() for m in pat.finditer(t)]
        return [f"{f.relative_to(repo).as_posix()}::{n}" for f, n in hits]

    for tok in re.split(r",\s*", cell.strip()):
        tok = tok.strip()
        if not tok or "none" in tok:
            continue
        m = re.fullmatch(r"`([\w.]+)`", tok)
        if m and "." in m.group(1):
            out.append("store test: " + m.group(1))
            continue
        if m:
            out += find(m.group(1), False) or [tok]
            continue
        r = re.fullmatch(r"([a-z]+)(\d+)[–-]([a-z]+)?(\d+)", tok)
        codes = [f"{r.group(1)}{i:0{len(r.group(2))}d}" for i in range(int(r.group(2)), int(r.group(4)) + 1)] if r else [tok]
        for c in codes:
            hits = find(c + "_", True) if re.fullmatch(r"[a-z]+\d*", c) else []
            out += hits or [f"{c} (by hand)"]
    return list(dict.fromkeys(out))


def doc_tests(cell, cfg=None):
    """Test names from the how-it-works 'tests' cell, e.g. S `name` (note)."""
    if cfg and cfg.get("tests_dir"):
        return doc_tests_by_code(cell or "", cfg["repo"], cfg["tests_dir"])
    if not cell or "none" in cell:
        return []
    # the legends of the how-it-works pages: S smoke, AL alerts, W writes,
    # X session_expiry, B basic_auth, WS websocket
    files = {"S": "smoke", "AL": "alerts", "W": "writes", "X": "session_expiry", "B": "basic_auth", "WS": "websocket"}
    out = []
    for pre, names in re.findall(r"\b([A-Z]{1,3})\s+((?:`\w+`(?:,\s*)?)+)", cell):
        for n in re.findall(r"`(\w+)`", names):
            out.append(f"tests/{files.get(pre, pre)}.rs::{n}")
    return out


# ------------------------------------------------------------ commands

def init(app, cfg):
    docs = parse_docs(cfg["repo"] / cfg["guide"], cfg["repo"] / cfg.get("how", ""))
    # The design team's parity lists live outside the repo: point
    # KITMOVE_PARITY_DIR at their folder. Without it the ledger has no parity rows.
    pdir = os.environ.get("KITMOVE_PARITY_DIR")
    parity, pnotes = parse_parity(Path(pdir) / cfg["parity"] if pdir and cfg.get("parity") else None)
    features = []
    for fid, f in docs.items():
        dt = doc_tests(f.get("docs_check", {}).get("tests"), cfg)
        auto = [x for x in dt if is_automated(x)]
        features.append({"id": fid, "text": f["text"], "sources": ["docs"],
                         "test": {"status": "tested" if auto else "needs", "refs": dt,
                                  "note": f.get("docs_check", {}).get("tests", "")},
                         "code": [], "parity": []})
    led = {"app": app, "root": cfg["root"], "follow": cfg.get("follow", []), "sources": {"guide": cfg["guide"], "how": cfg.get("how"),
                                                        "parity": ("design parity list " + cfg["parity"]) if parity else None},
           "features": features, "parity_rows": parity, "parity_notes": pnotes, "code_review": {}}
    save(app, led)
    refresh(app)


def refresh(app, quiet=False):
    led = load(app)
    lib, ctl = led["root"].split(".")
    scan = scan_app(appcfg.get(app)["store_roots"], lib, ctl, led.get("follow"))
    items = {}
    for it in scan["items"]:
        if it["kind"] not in KINDS_REVIEWED:
            continue
        k = item_key(it)
        if k in items:
            items[k]["count"] = items[k].get("count", 1) + 1
            items[k].setdefault("lines", [items[k].get("line")]).append(it.get("line"))
            continue
        items[k] = it
    prev_path = ldir(app) / f"{app}.scan.json"
    prev = json.loads(prev_path.read_text()) if prev_path.is_file() else None
    out = {"root": scan["root"], "controls": scan["controls"], "items": items}
    review = led.setdefault("code_review", {})
    # A rename (ledgers/<app>.rename.json: {"map": {old key: new key}}) moves
    # each reviewed item, and the last scan's, to its new key first, so a
    # renamed item counts as the same item and only a real loss vanishes. A
    # mapped key the new scan doesn't have still vanishes.
    rp = ldir(app) / f"{app}.rename.json"
    if rp.is_file():
        rmap = json.loads(rp.read_text()).get("map", {})
        if prev:
            prev["items"] = {rmap.get(k, k): v for k, v in prev["items"].items()}
        for k in [k for k in list(review) if k in rmap]:
            review.setdefault(rmap[k], review[k])
            if rmap[k] != k:
                del review[k]
    feats = {f["id"] for f in led["features"]}
    new = [k for k in items if prev and k not in prev["items"]]
    vanished = [k for k in (prev["items"] if prev else {}) if k not in items]
    unreviewed = [k for k in items if k not in review]
    bad_links = [k for k, v in review.items() if isinstance(v, list) and any(x not in feats for x in v)]
    prev_path.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    # Feature -> code links are derived from code_review.
    for f in led["features"]:
        f["code"] = sorted(k for k, v in review.items() if isinstance(v, list) and f["id"] in v and k in items)
    save(app, led)
    render(app)
    res = {"items": len(items), "new": new, "vanished": vanished, "unreviewed": unreviewed, "bad_links": bad_links,
           "stale_reviews": [k for k in review if k not in items]}
    if not quiet:
        print(f"{app}: {len(items)} code items, {len(unreviewed)} unreviewed, {len(new)} new, {len(vanished)} vanished")
        for k in unreviewed:
            print("  unreviewed:", k)
        for k in vanished:
            print("  VANISHED:", k)
        for k in bad_links:
            print("  links to unknown feature:", k)
    return res


def render(app):
    led = load(app)
    sp = ldir(app) / f"{app}.scan.json"
    scan = json.loads(sp.read_text()) if sp.is_file() else {"items": {}, "controls": []}
    review = led.get("code_review", {})
    st = {"tested": "✅ tested", "needs": "⬜ needs a test", "manual": "✋ can't automate", "expected-fail": "❌ expected to fail"}
    L = [f"# {app}: feature ledger", "",
         "Generated by `tools/kitmove/ledger.py render` from the curated "
         f"`{app}.json` and the code scan `{app}.scan.json`. Don't edit by hand.", ""]
    counts = {}
    for f in led["features"]:
        counts[f["test"]["status"]] = counts.get(f["test"]["status"], 0) + 1
    L.append("**Features:** " + ", ".join(f"{n} {st.get(s, s)}" for s, n in sorted(counts.items())) +
             f" · **code items:** {len(scan['items'])}, {sum(1 for k in scan['items'] if k not in review)} unreviewed")
    L += ["", "## Features", "", "| ID | Feature | Sources | Test | Covered by |", "|---|---|---|---|---|"]
    for f in led["features"]:
        t = f["test"]
        cov = "<br>".join(f"`{r}`" for r in t.get("refs", []))
        if t.get("why"):
            cov += ("<br>" if cov else "") + t["why"]
        L.append(f"| `{f['id']}` | {f['text'].replace('|', '/')} | {', '.join(f['sources'])} | {st.get(t['status'], t['status'])} | {cov} |")
    L += ["", "## Pages this app is made of", "", "| Control | Kind | Loaded by |", "|---|---|---|"]
    for c in scan["controls"]:
        kind = "kit (not scanned)" if c.get("kit") else ("shared" if c.get("shared") else "this app")
        L.append(f"| `{c['lib']}.{c['ctl']}` | {kind} | {', '.join(c['loaded_by']) or 'root'} |")
    L += ["", "## Code items", "", "Each item is linked to a feature, or says why it isn't one.", "",
          "| Where | Kind | Item | Review |", "|---|---|---|---|"]
    for k, it in sorted(scan["items"].items(), key=lambda kv: (kv[1]["where"], kv[1]["kind"], kv[1]["key"])):
        v = review.get(k, "**UNREVIEWED**")
        v = ", ".join(f"`{x}`" for x in v) if isinstance(v, list) else v
        extra = ""
        if it["kind"] == "command":
            extra = f" ({it.get('groups') or 'no group'})"
            if it.get("problem"):
                extra += f" ⚠ {it['problem']}"
        L.append(f"| `{it['where']}` | {it['kind']} | {it['key'].replace('|', '/')}{extra} | {v} |")
    if led.get("parity_notes"):
        L += ["", "## Notes from the Half-Light parity list", ""]
        for n in led["parity_notes"]:
            L.append(f"- *{n['section']}*: {n['text']}" + (f" → {n['answer']}" if n.get("answer") else ""))
    if led.get("parity_answers"):
        L += ["", "## Where the Half-Light parity list and today's page differ", ""]
        for row, why in led["parity_answers"].items():
            L.append(f"- *{row}*: {why}")
    (ldir(app) / f"{app}.md").write_text("\n".join(L) + "\n")



if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    verb, app = sys.argv[1], sys.argv[2]
    if verb == "init":
        init(app, appcfg.get(app))
    elif verb == "refresh":
        r = refresh(app)
        sys.exit(1 if r["unreviewed"] or r["bad_links"] else 0)
    elif verb == "render":
        render(app)
    elif verb in ("contracts", "mark"):
        pass  # handled at the end of the file
    else:
        sys.exit(__doc__)


# ------------------------------------------------------------ contracts

# Commands the contract test may really call: they only read. Everything
# else is checked for existence, params and groups only, with the reason.
SAFE_ARGS = {
    "app.app.apps": {}, "app.app.libs": {}, "app.app.deviceid": {},
    "app.app.read": {"lib": "runtime", "id": "metabot_applist_filters"},
    "app.app.settings": {"settings": "{}"},
    "dev.dev.crate_versions": {}, "dev.dev.update_crates_status": {},
    "security.security.current_user": {}, "security.security.users": {}, "security.security.groups": {},
    "app.https.secure_url": {"host": "127.0.0.1"},
    "app.alerts.kinds": {}, "app.alerts.list": {},
    "dev.plugins.list_plugins": {},
}
NEVER = {"dev.dev.restart_instance": "restarts Newbound (may call systemctl)",
         "dev.dev.hard_reset": "reinstalls Newbound and runs rustup",
         "dev.dev.update_crates": "rewrites manifests and rebuilds"}


def contracts(app):
    """Fill led['contracts'] from the scan (and the recorded baseline, which
    shows commands the code builds at runtime), with what each role gets back
    today. tests/contracts.rs then holds every later build to it."""
    import sandbox as sb
    from store import Store
    led = load(app)
    cfg = appcfg.get(app)
    scan = json.loads((ldir(app) / f"{app}.scan.json").read_text())
    st = Store(cfg["store_roots"])
    names = {}
    for it in scan["items"].values():
        if it["kind"] == "command" and it.get("resolved"):
            names[f'{it["lib"]}.{it["ctl"]}.{it["cmd"]}'] = sorted(set(names.get(f'{it["lib"]}.{it["ctl"]}.{it["cmd"]}', []) + (it["sent_params"] if isinstance(it.get("sent_params"), list) else [])))
    bp = ldir(app) / f"{app}.baseline.json"
    if bp.is_file():
        for sigs in json.loads(bp.read_text())["calls"].values():
            for sig in sigs:
                lc = sig.split("(")[0]
                if lc.count(".") != 1 or ":" in lc:
                    continue
                lib, cmd = lc.split(".")
                # The recording keeps lib.cmd, not the control: when several
                # controls have a command of that name (lib.items.list and
                # lib.runs.list), hold every one of them.
                for ctl0, _ in st.find_command(lib, cmd):
                    names.setdefault(f"{lib}.{ctl0}.{cmd}", [])
    out = []
    with sb.Group() as g:
        inst = g.add(sb.Instance("contracts", sb.Source(str(REPO)), apps=["app", "dev", "security"],
                                 extra_libs=cfg["libs"], dylibs=cfg["dylibs"], env=cfg.get("env"))).start()
        safe = dict(SAFE_ARGS, **cfg.get("safe_args", {}))
        for full in sorted(names):
            lib, ctl, cmd = full.split(".")
            meta = next((m for m in st.commands(lib, ctl) if m["name"] == cmd), None)
            c = {"cmd": full, "sends": names[full], "params": meta["params"] if meta else None,
                 "groups": meta["groups"] if meta else None}
            if full in NEVER:
                c["invoke"] = None
                c["why"] = "never called by a test: " + NEVER[full]
            elif lib == "peer":
                c["invoke"] = None
                c["why"] = "needs the peer library, which the contract test leaves out (LAN discovery); the browser suite covers it inside a private network"
            elif full in safe:
                c["invoke"] = {"args": safe[full]}
                for who in ("admin", "tester", None):
                    try:
                        r = inst.call(lib, ctl, cmd, safe[full], user=who)
                        c["invoke"][who or "anonymous"] = (r or {}).get("status", "?")
                    except Exception as e:  # an HTTP error is an answer too
                        c["invoke"][who or "anonymous"] = "http-error"
            else:
                c["invoke"] = None
                c["why"] = "not on the read-only list (SAFE_ARGS): it changes the device or needs set-up; the browser suite runs it on a disposable sandbox"
            out.append(c)
    led["contracts"] = out
    save(app, led)
    print(f"{app}: {len(out)} contracts, {sum(1 for c in out if c['invoke'])} called")


# Features no task can prove, and why. Kept here so `mark` never marks them
# "needs a test" again by mistake.
MANUAL = {
    "applications": {
        "APPS-29": "needs an app that declares alert kinds; the core declares none. The kinds list itself is covered by tests/alerts.rs",
        "APPS-35": "needs a real rebuild running in the background; the suite never runs one (it rebuilds the machine's Newbound)",
        "APPS-39": "needs a real certificate and Newbound's name server; the lookup command is held by tests/contracts.rs",
    },
    "security": {
        "SEC-19": "the sandboxes write their own admin user, so no task sees a first start; check by hand: start a fresh instance with no users/ folder and look for users/admin.properties with a random password",
    },
}
PARTLY = {
    "applications": {
        "APPS-14": "the no-restart path is tested (the app arrives turned off); the restart-needed path needs an app with Rust that changes the host",
        "APPS-28": "the steps are checked in Chrome only",
    },
    "development": {
        "DEV-10": "tests/development.rs deletes a control through the command; the card's \"really delete?\" click and the refusal for a published app's main control aren't run",
        "DEV-11": "the library's meta through the command (replace, never clear); the control's and the command's meta, and the panel, aren't run",
        "DEV-16": "the refusal while a control is left and the delete after, through the command; the \"really delete?\" click isn't run",
    },
}


def mark(app, run_dir):
    """Set each feature's test status from a run's results (browser tasks)
    plus the Rust tests already named in the docs."""
    led = load(app)
    cfg = appcfg.get(app)
    manual = dict(MANUAL.get(app, {}), **cfg.get("manual", {}))
    partly = dict(PARTLY.get(app, {}), **cfg.get("partly", {}))
    results = json.loads((Path(run_dir) / "results.json").read_text())
    by = {}
    for r in results:
        for f in r.get("features", []):
            by.setdefault(f, []).append(r)
    for f in led["features"]:
        t = f["test"]
        rust = [x for x in t.get("refs", []) if is_automated(x)]
        by_hand = [x for x in t.get("refs", []) if x.endswith("(by hand)")]
        passing = [r for r in by.get(f["id"], []) if r["status"] == "pass"]
        failing = [r for r in by.get(f["id"], []) if r["status"] in ("fail", "expected-fail")]
        refs = rust + by_hand + [f"browser: {cfg['spec'].name} › {r['id']}" if cfg["external"] else f"browser: apps/{cfg['spec'].name} › {r['id']}" for r in passing]
        t["refs"] = refs
        t.pop("why", None)
        if f["id"] in manual:
            t["status"], t["why"] = "manual", manual[f["id"]]
        elif passing or rust:
            t["status"] = "tested"
            if f["id"] in partly:
                t["why"] = "partly: " + partly[f["id"]]
        elif failing:
            t["status"] = "expected-fail" if all(r["status"] == "expected-fail" for r in failing) else "needs"
            t["why"] = "; ".join((r.get("error") or "").splitlines()[0][:200] for r in failing)
        else:
            t["status"] = "needs"
    save(app, led)
    render(app)
    n = {}
    for f in led["features"]:
        n[f["test"]["status"]] = n.get(f["test"]["status"], 0) + 1
    print(app, n)


if __name__ == "__main__" and len(sys.argv) > 2 and sys.argv[1] == "contracts":
    contracts(sys.argv[2])
if __name__ == "__main__" and len(sys.argv) > 3 and sys.argv[1] == "mark":
    mark(sys.argv[2], sys.argv[3])
