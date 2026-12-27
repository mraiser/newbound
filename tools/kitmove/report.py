"""The short report a kit-move PR carries: missing features, changed calls,
changed pictures. Written as report.md (paste into the PR) and report.html
(with the pictures) in the check's folder."""
import html
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _ledger(app):
    p = HERE / "ledgers" / f"{app}.json"
    return json.loads(p.read_text()) if p.is_file() else {"features": []}


def verdict(s):
    after = s["tasks"]["after"] or []
    fails = [r for r in after if r["status"] in ("fail", "unexpected-pass")]
    led = s.get("ledger", {})
    problems = []
    if fails:
        problems.append(f"{len(fails)} task(s) fail")
    if s.get("commands_lost"):
        problems.append(f"{len(s['commands_lost'])} command(s) no longer called")
    if led.get("vanished"):
        problems.append(f"{len(led['vanished'])} code item(s) vanished")
    if led.get("unreviewed"):
        problems.append(f"{len(led['unreviewed'])} code item(s) unreviewed")
    gone = {k: v for k, v in s.get("screens_diff", {}).items() if v.get("gone")}
    if gone:
        problems.append(f"{len(gone)} screen(s) lost a control")
    if s.get("look_new"):
        problems.append(f"{len(s['look_new'])} screen(s) with new look issues")
    if s.get("cargo") and not s["cargo"]["ok"]:
        problems.append("backend/contract tests fail")
    g = s.get("guards")
    if g and not g["api_js"]["ok"]:
        problems.append("api.js changed")
    if g and g["theme_lines"]["status"] == "fail":
        problems.append("the published page lacks the theme lines (not republished?)")
    return ("NEEDS REVIEW: " + "; ".join(problems)) if problems else "PASS: nothing lost"


def write(app, root, s):
    root = Path(root)
    led = _ledger(app)
    feats = {f["id"]: f for f in led["features"]}
    after = s["tasks"]["after"] or []
    before = {r["id"]: r for r in (s["tasks"]["before"] or [])}
    by_feature = {}
    for r in after:
        for f in r.get("features", []):
            by_feature.setdefault(f, []).append(r)
    L = [f"# Kit move check: {app}", "",
         f"{s['when']} · before: `{s.get('before') or 'committed baseline'}` · after: `{s['after']}`", "",
         f"**{verdict(s)}**", ""]

    # 1. missing features
    L += ["## 1. Missing features", ""]
    rows = []
    for r in after:
        if r["status"] in ("fail", "unexpected-pass"):
            was = before.get(r["id"], {}).get("status", "—")
            rows.append(f"| `{r['id']}` | {', '.join(r.get('features', [])) or '—'} | {r['status']} (before: {was}) | {html.escape((r.get('error') or '').splitlines()[0][:180]) if r.get('error') else ''} |")
    if rows:
        L += ["| Task | Features | Result | Why |", "|---|---|---|---|"] + rows
    else:
        L.append("Every task passes" + (" (expected failures listed in section 6)." if any(r["status"] == "expected-fail" for r in after) else "."))
    if s.get("commands_lost"):
        L += ["", "Commands the page called before and doesn't call now: " + ", ".join(f"`{c}`" for c in s["commands_lost"])]
    led_r = s.get("ledger", {})
    if led_r.get("vanished"):
        L += ["", "Code items gone since the ledger was made (each needs a reason in the ledger):", ""] + [f"- `{k}`" for k in led_r["vanished"][:60]]
    if led_r.get("unreviewed"):
        L += ["", "New code items nobody has reviewed yet:", ""] + [f"- `{k}`" for k in led_r["unreviewed"][:60]]
    gone = {k: v for k, v in s.get("screens_diff", {}).items() if v.get("gone")}
    if gone:
        L += ["", "Controls on screen before that aren't there now:", ""]
        for k, v in gone.items():
            L.append(f"- `{k}`: " + "; ".join(v["gone"][:12]))
    L.append("")

    # 2. changed calls
    L += ["## 2. Changed calls", ""]
    cd = s.get("calls_diff", {})
    if not cd:
        L.append("Every task makes the same calls as before.")
    for task, d in cd.items():
        if d.get("only_in"):
            L.append(f"- `{task}`: only {d['only_in']}")
            continue
        L.append(f"- `{task}`")
        for x in d.get("gone", []):
            L.append(f"  - − `{x}`")
        for x in d.get("new", []):
            L.append(f"  - + `{x}`")
    if s.get("commands_new"):
        L += ["", "New commands: " + ", ".join(f"`{c}`" for c in s["commands_new"])]
    L.append("")

    # 3. changed pictures
    L += ["## 3. Changed pictures", ""]
    px = s.get("pixels", {})
    changed = sorted(((k, v) for k, v in px.items() if v["changed"] > 0.001 or v["sizeA"] != v["sizeB"]), key=lambda kv: -kv[1]["changed"])
    if not px:
        L.append("No before pictures to compare (run with --before REF).")
    elif not changed:
        L.append(f"All {len(px)} pictures match.")
    else:
        L += [f"{len(changed)} of {len(px)} pictures changed. Expected in a move: check each is only the look.", "",
              "| Screen | Changed | Size before → after |", "|---|---|---|"]
        for k, v in changed:
            L.append(f"| `{k}` | {v['changed'] * 100:.1f}% | {v['sizeA'][0]}×{v['sizeA'][1]} → {v['sizeB'][0]}×{v['sizeB'][1]} |")
    new_inv = {k: v for k, v in s.get("screens_diff", {}).items() if v.get("new") and not v.get("gone")}
    if new_inv:
        L += ["", "Screens with controls that weren't there before:", ""] + [f"- `{k}`: " + "; ".join(v["new"][:10]) for k, v in new_inv.items()]
    L.append("")

    # 4. look
    L += ["## 4. Look", ""]
    ln = s.get("look_new", {})
    if not ln:
        L.append("No new contrast or layout problems." if s["tasks"]["before"] else "Look problems on today's screens (the after run is compared against these):")
    for k, v in ln.items():
        for c in v["contrast"][:6]:
            L.append(f"- `{k}` contrast {c['ratio']} < {c['need']}: “{c['text']}” ({c.get('where')})")
        for x in v["layout"][:6]:
            L.append(f"- `{k}` {x['kind']}: " + json.dumps({a: b for a, b in x.items() if a != 'kind'}, ensure_ascii=False))
    if not s["tasks"]["before"]:
        for k, v in s.get("look_after", {}).items():
            for c in v["contrast"][:3]:
                L.append(f"- `{k}` contrast {c['ratio']} < {c['need']}: “{c['text']}”")
            for x in v["layout"][:3]:
                L.append(f"- `{k}` {x['kind']}: " + json.dumps({a: b for a, b in x.items() if a != 'kind'}, ensure_ascii=False))
    dc = s.get("design_check")
    if dc:
        L += ["", f"Design check: {'passes' if dc['ok'] else 'FAILS'}."]
    L.append("")

    # 5. backend
    L += ["## 5. Backend and contracts", ""]
    cg = s.get("cargo")
    if cg:
        L.append("`cargo test --test contracts --test tokens`: " + ("passes" if cg["ok"] else "FAILS"))
        if not cg["ok"]:
            L += ["```", cg["tail"][-1500:], "```"]
    else:
        L.append("Not run (KITMOVE_CARGO=0).")
    g = s.get("guards")
    if g:
        aj = g["api_js"]
        L.append("")
        L.append("`api.js` unchanged: " + ("yes" if aj["ok"] else "NO, changed: " + ", ".join(
            f"`{f['file']}`" for f in aj["files"] if not f["same"]) + " (theme code never goes in api.js)"))
        tl = g["theme_lines"]
        if tl["status"] == "waiting":
            L.append("Theme lines in the published page: waiting (" + tl["why"] + ")")
        elif tl["status"] == "pass":
            L.append("Theme lines in the published page: yes")
        else:
            miss = "; ".join(f"`{x['page']}` lacks {len(x['missing'])}" for x in tl["pages"] if x["missing"])
            L.append("Theme lines in the published page: NO. " + (miss or tl.get("why", "")) + ". Publish the app again.")
    L.append("")

    # 6. tasks and features
    L += ["## 6. Tasks", "", "| Task | Result | Before | Features |", "|---|---|---|---|"]
    for r in after:
        L.append(f"| `{r['id']}` | {r['status']} | {before.get(r['id'], {}).get('status', '—')} | {', '.join(r.get('features', []))} |")
    cov = {"tested": 0, "needs": 0, "manual": 0, "expected-fail": 0}
    for f in led["features"]:
        cov[f["test"]["status"]] = cov.get(f["test"]["status"], 0) + 1
    L += ["", f"Ledger: {len(led['features'])} features: {cov.get('tested', 0)} tested, {cov.get('needs', 0)} need a test, "
          f"{cov.get('manual', 0)} can't be automated, {cov.get('expected-fail', 0)} expected to fail."]
    untested = [fid for fid, f in feats.items() if f["test"]["status"] == "needs"]
    if untested:
        L.append("Still without a test: " + ", ".join(f"`{x}`" for x in untested))
    md = "\n".join(L) + "\n"
    (root / "report.md").write_text(md)

    # html: the same, with the pictures
    H = ["<!doctype html><meta charset=utf-8><title>Kit move check: " + html.escape(app) + "</title>",
         "<style>body{font:14px/1.5 system-ui,sans-serif;max-width:1100px;margin:24px auto;padding:0 16px;color:#1c1c1c}"
         "code{background:#f2f2f2;padding:1px 4px;border-radius:4px}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:4px 8px;text-align:left;vertical-align:top}"
         ".pics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.pics img{width:100%;border:1px solid #ccc}h2{margin-top:32px}</style>"]
    for line in md.splitlines():
        esc = html.escape(line)
        import re
        esc = re.sub(r"`([^`]+)`", r"<code>\1</code>", esc)
        esc = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", esc)
        if line.startswith("# "):
            H.append(f"<h1>{esc[2:]}</h1>")
        elif line.startswith("## "):
            H.append(f"<h2>{esc[3:]}</h2>")
        elif line.startswith("|---"):
            continue
        elif line.startswith("|"):
            cells = [c.strip() for c in esc.strip("|").split("|")]
            H.append("<table><tr>" + "".join(f"<td>{c}</td>" for c in cells) + "</tr></table>")
        elif line.startswith("- ") or line.startswith("  - "):
            H.append(f"<div style='margin-left:{24 if line.startswith('  ') else 8}px'>• {esc.lstrip(' -')}</div>")
        elif line.startswith("```"):
            continue
        else:
            H.append(f"<p>{esc}</p>" if line else "")
    if changed:
        H.append("<h2>Pictures: before · after · difference</h2>")
        for k, v in changed[:40]:
            a = Path(root / "before").glob(f"*/shots/{k}.png")
            b = Path(root / "after").glob(f"*/shots/{k}.png")
            a, b = next(a, None), next(b, None)
            H.append(f"<h3><code>{html.escape(k)}</code> {v['changed'] * 100:.1f}%</h3><div class=pics>")
            for p in (a, b, Path(v["diff"])):
                if p:
                    H.append(f"<img src='{html.escape(str(Path(p).relative_to(root)))}'>")
            H.append("</div>")
    (root / "report.html").write_text("\n".join(H))
    return root / "report.html"
