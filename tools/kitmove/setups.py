"""Setup steps a task group can ask for before its browser tasks run, named in
the group's spec: "setup": [["publish_app", "B", "kmtest", "KM Test"], ...].
Each runs on the group's own sandboxes, through the same commands a person's
clicks would reach (dev.code, dev.editcontrol.publishapp, dev.dev.install_lib)."""
import sandbox as sb


def publish_app(insts, on, lib, name, desc="A test app made by the kit-move suite"):
    """Make a small library with one control on `on` and publish it as an app."""
    i = insts[on]
    if lib not in (i.get("/app/libs").get("data") or {}) and not any(
            x.get("id") == lib for x in (i.get("/app/libs").get("data") or []) if isinstance(x, dict)):
        r = i.call("dev", "code", "add_library", {"lib": lib})
        if r.get("status") != "ok":
            raise RuntimeError(f"add_library {lib} on {on}: {r}")
        r = i.call("dev", "code", "create_control", {"lib": lib, "name": "main", "desc": desc, "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"create_control on {on}: {r}")
    return republish(insts, on, lib, name, desc)


# A page that skips the kit: its own markup and fixed colors, no app:header,
# no app.ui parts, no tokens. It still loads api.js (every published page does).
OWN_UI_HTML = """<main class="own">
  <h1>Own UI</h1>
  <p>This app draws everything itself and uses none of the kit.</p>
  <button type="button" class="own-btn">Plain button</button>
</main>"""
OWN_UI_CSS = """html, body { margin: 0; background: #fdf6e3; }
.own { font: 16px/1.5 Georgia, serif; color: #073642; padding: 32px; }
.own h1 { font-size: 28px; color: #b58900; margin: 0 0 8px; }
.own-btn { font: inherit; background: #268bd2; color: #fff; border: 2px solid #073642; border-radius: 0; padding: 6px 14px; }"""


def own_ui_app(insts, on, lib, name):
    """A published app with its own UI that skips the kit (themes must leave it alone)."""
    i = insts[on]
    publish_app(insts, on, lib, name, "A test app with its own UI, made by the kit-move suite")
    for facet, src in (("html", OWN_UI_HTML), ("css", OWN_UI_CSS)):
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove own UI",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"own UI {facet} on {on}: {r}")
    return republish(insts, on, lib, name)


def ui_surface(inst):
    """What a page can use from this instance's app.ui: the names it sets on
    `me` (functions and values), and its `ui.version` if it has one."""
    import re
    from store import Store
    st = Store(inst.dir)
    js = st.attachment("app", st.controls("app")["ui"], "js") or ""
    names = set(re.findall(r"^me\.(\w+)\s*=", js, re.M))
    v = re.search(r"^me\.version\s*=\s*(\d+)", js, re.M)
    return names, int(v.group(1)) if v else None


def kit_app(insts, on, lib, name, old):
    """A moved app, published on `on` (the newer device): a page on the kit
    (app:ui, app:header) that uses everything `on`'s app.ui has and `old`'s
    lacks, as a page written against the newer kit would. When the newer kit
    has `ui.version`, the page checks it first, as KIT-v1's "Older peers"
    proposes: too old, and it says so instead of breaking."""
    import json as _json
    mine, need = ui_surface(insts[on])
    theirs, _ = ui_surface(insts[old])
    new = sorted(mine - theirs)
    i = insts[on]
    publish_app(insts, on, lib, name, "A moved app made by the kit-move suite (old peer / new peer)")
    html = ("<div class='data-control' data-control='app:ui:{}'></div>\n"
            "<div class='data-control' data-control='app:header:{\"title\":\"" + name + "\"}'></div>\n"
            "<main><p id='km-state' role='status'>Loading…</p></main>")
    js = ("var me = this;\n"
          "var NEW = " + _json.dumps(new) + ", NEED = " + _json.dumps(need) + ";\n"
          "me.uiReady = function(ui) {\n"
          "  var st = document.getElementById('km-state');\n"
          "  if (NEED != null && !(ui.version >= NEED)) { st.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }\n"
          "  NEW.forEach(function(n) { if (ui[n] === undefined) throw new TypeError('ui.' + n + ' is not a function'); });\n"
          "  st.textContent = 'KM Kit ready';\n"
          "};\n")
    for facet, src in (("html", html), ("js", js)):
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove kit app",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"kit app {facet} on {on}: {r}")
    r = republish(insts, on, lib, name)
    print(f"kit_app {lib} on {on}: uses {new or 'nothing new'} from app.ui; ui.version needed: {need}")
    return r


# A page on the kit that shows every one of the kit's parts (kit v1 "The
# parts"), one at a time, from its address: #part=state&kind=error, #part=table,
# #part=toast&kind=undo, #part=confirm, #part=banner, #part=side&kind=nomatch,
# #part=conn. The header is app:header with three tabs and a page action, the
# widest header an app has, so the narrow-window rules show.
PARTS_HTML = """<div class='data-control' data-control='app:ui:{}'></div>
<div class='data-control' data-control='app:header:{"title":"Automations","help":"#help","tabs":[{"id":"all","label":"All"},{"id":"runs","label":"Runs"},{"id":"vault","label":"Vault"}],"active":"all","action":{"label":"New automation","icon":"../app/asset/app/icons/ui/dark/add.svg"},"settings":true}'></div>
<div class='nb-frame'><main class='km-main' data-region='center'></main></div>"""
PARTS_CSS = """.km-page { padding: var(--space-24); }
.km-side { display: flex; }
.km-side nav { width: var(--sidelist-width); min-height: 400px; border-right: 1px solid var(--line); }
.km-side .km-side-find { padding: var(--space-12) var(--space-16) var(--space-4); }
.km-gap { height: 20px; }
@media (max-width: 759px) { .km-page { padding: var(--space-16); } }"""
PARTS_JS = r"""var me = this;
var ME = document.getElementById(me.UUID);
var N = Date.parse('2026-12-28T10:00:00Z'), DAY = 86400000;
var RUNS = [['r1','Daily backup','ok',N-8*3600e3,412,'you'],['r2','Check site every hour','ok',N-3600e3,2,'timer'],['r3','Snapshot when motion','bad',N-2*3600e3,9,'Kitchen Pi'],
  ['r4','Remind Marc on Fridays','off',N-DAY,0,'timer'],['r5','Daily backup','run',N-60e3,38,'you'],['r6','Check site every hour','wait',N,0,'timer']]
  .map(function(r) { return { id: r[0], name: r[1], status: r[2], when: r[3], dur: r[4], by: r[5] }; });
var PILL = { ok: 'OK', run: 'Running', bad: 'Failed', off: 'Skipped', wait: 'Queued' };
var STATES = {
  loading: { kind: 'loading', text: 'Loading automations…' },
  slow: { kind: 'slow', text: 'Still loading your automations. This is taking longer than usual.' },
  empty: { kind: 'empty', text: 'No automations yet.', help: 'An automation does something on its own: on a schedule, or when something happens.', action: { label: 'New automation' } },
  nomatch: { kind: 'nomatch', text: 'No automations match “backup”.' },
  error: { kind: 'error', text: 'Couldn’t load your automations.', help: 'Newbound on this device didn’t answer in time. Try again in a moment.',
    details: [{ title: 'Command', value: 'automations.automations.list' }, { title: 'Answer', value: 'timed out after 10 s' }, { title: 'When', value: 'Dec 28, 10:02:14' }] },
  peer: { kind: 'peer', text: 'Couldn’t load runs from Kitchen Pi.', peer: 'Kitchen Pi' },
  noaccess: { kind: 'noaccess', app: 'Automations' }
};
me.uiReady = function(ui) {
  var main = ME.querySelector('.km-main');
  if (!(ui.version >= 2)) { main.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
  window.kmParts = { ui: ui };
  ui.route(function(a) {
    var part = a.part || 'state', kind = a.kind || '';
    main.replaceChildren();
    var page = document.createElement('div');
    page.className = 'km-page';
    main.appendChild(page);
    if (part === 'side') {
      page.className = 'km-side';
      page.innerHTML = '<nav class="nb-side" aria-label="Chats"><div class="km-side-find"></div><div class="km-list"></div></nav><div class="km-page"><div class="nb-ph"><h2>Marc</h2><p>Online</p></div></div>';
      window.kmParts.pf = ui.pagefind(page.querySelector('.km-side-find'), { placeholder: 'Search chats', value: kind === 'nomatch' ? 'zz' : '' });
      if (kind === 'nomatch') ui.state(page.querySelector('.km-list'), { kind: 'nomatch', text: 'No chats match “zz”.' });
      return;
    }
    var top = document.createElement('div');
    top.className = 'nb-pagetop';
    top.innerHTML = '<div class="nb-ph"><h2>All automations</h2><p>Things this device does on its own.</p></div>';
    page.appendChild(top);
    window.kmParts.pf = ui.pagefind(top, { placeholder: 'Search automations', value: kind === 'nomatch' ? 'backup' : '' });
    var spot = document.createElement('div');
    spot.className = 'km-spot';
    page.appendChild(spot);
    if (part === 'state') {
      if (kind === 'wait') window.kmParts.wait = ui.loading(spot, 'Loading automations…');
      else ui.state(spot, STATES[kind] || STATES.error);
    }
    else if (part === 'table') {
      page.insertBefore(document.createElement('div'), spot).className = 'km-gap';
      var rows = RUNS;
      if (kind === 'many') { rows = []; for (var i = 0; i < 230; i++) rows.push(Object.assign({}, RUNS[i % 6], { id: 'm' + i })); }
      window.kmParts.table = ui.table(spot, {
        name: 'km-runs',
        columns: [
          { id: 'name', label: 'Automation', sort: true },
          { id: 'status', label: 'Status', width: '140px', pill: function(r) { return { dot: r.status, text: PILL[r.status] }; } },
          { id: 'when', label: 'Started', width: '150px', sort: true, date: true },
          { id: 'dur', label: 'Took', width: '100px', num: true, sort: true, value: function(r) { return r.dur; },
            text: function(r) { return r.dur ? (r.dur < 60 ? r.dur + ' s' : Math.floor(r.dur / 60) + ' min ' + (r.dur % 60) + ' s') : '—'; } },
          { id: 'by', label: 'By', width: '140px' },
          { id: 'id', label: 'ID', width: '90px', details: true }
        ],
        rows: kind === 'empty' || kind === 'loading' ? [] : rows,
        sort: { id: 'when', dir: 'desc' },
        select: kind === 'select' ? { actions: [{ label: 'Delete runs…', danger: true, onClick: function(r) { ui.toast(r.length + ' runs deleted.'); } }] } : null,
        actions: [{ label: 'Open', onClick: function(r) { ui.toast('Opened ' + r.name + '.'); } }, { label: 'Run again', onClick: function() {} },
          { label: 'Copy run ID', onClick: function() {} }, { label: 'Delete run…', danger: true, onClick: function() {} }],
        open: function(r) { ui.toast('Opened ' + r.name + '.'); },
        empty: { text: 'No runs yet.', help: 'Runs show up here after an automation does something.' }
      });
      if (kind === 'loading') window.kmParts.table.state({ kind: 'loading', text: 'Loading runs…' });
    }
    else if (part === 'toast' || part === 'confirm') {
      spot.innerHTML = '<div class="km-gap"></div><button type="button" class="nb-btn danger km-del">Delete automation…</button>';
      var del = spot.querySelector('.km-del');
      del.addEventListener('click', function() {
        ui.confirmDelete(del, { name: 'Daily backup', onDelete: function(done) { setTimeout(function() { done(); ui.toast('Daily backup deleted.'); }, 200); } });
      });
      if (kind === 'saved') ui.toast('Daily backup saved.');
      if (kind === 'undo') ui.toast('Daily backup turned off.', { action: 'Undo', onAction: function() { ui.toast('Daily backup turned on.'); } });
      if (kind === 'long') ui.toast('a-very-long-file-name-from-the-kitchen-camera-export-2026-12-24.mp4 moved to Backups.', { action: 'View' });
    }
    else if (part === 'banner') {
      window.kmParts.banner = ui.banner(main, { text: 'Kitchen Pi is offline. Its runs are the ones saved before it went.', actions: [{ label: 'Show runs', kind: 'secondary' }] });
    }
    else if (part === 'conn') {
      document.addEventListener('nb-refresh', function() { window.kmParts.refreshed = (window.kmParts.refreshed || 0) + 1; });
    }
  });
};"""


def parts_app(insts, on, lib, name):
    """A published app on the kit whose page shows the kit's parts (PARTS_JS)."""
    i = insts[on]
    publish_app(insts, on, lib, name, "The kit's parts, one at a time, made by the kit-move suite")
    for facet, src in (("html", PARTS_HTML), ("css", PARTS_CSS), ("js", PARTS_JS)):
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove parts page",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"parts page {facet} on {on}: {r}")
    return republish(insts, on, lib, name)


def kit_meta(insts, on, lib, meta):
    """The kit metadata an app's library ships (kit v1 "App metadata"): the
    `kit` key in its meta.json, written into this sandbox's copy (no dev.code
    command writes it yet)."""
    import json as _json
    p = insts[on].dir / "data" / lib / "meta.json"
    m = _json.loads(p.read_text())
    m["kit"] = meta
    p.write_text(_json.dumps(m))


def turn_off(insts, on, lib):
    """Turn an app off, as Applications' Turn off does (app.settings apps)."""
    import json as _json, urllib.parse as _up
    i = insts[on]
    apps = [a for a in str(i.get("/app/settings?settings=%7B%7D")["data"].get("apps", "")).split(",") if a and a != lib]
    r = i.get("/app/settings?settings=" + _up.quote(_json.dumps({"apps": ",".join(apps)})))
    if r.get("status") != "ok":
        raise RuntimeError(f"turn off {lib} on {on}: {r}")


def republish(insts, on, lib, name=None, desc=None):
    """Publish `lib` again from `on`: its version goes up, and `on` becomes its author."""
    i = insts[on]
    ctls = i.call("dev", "code", "list_controls", {"lib": lib})["data"]
    cid = [c for c in ctls if c["name"] == "main"][0]["id"]
    props = i.call("dev", "editcontrol", "get_publish_context", {"lib": lib, "control_id": cid, "nn_sessionid": ""})["data"]["properties"]
    props.update({"id": lib})
    if name:
        props["name"] = name
    if desc:
        props["desc"] = desc
    r = i.call("dev", "editcontrol", "publishapp", {"data": props})
    if r.get("status") != "ok":
        raise RuntimeError(f"publish {lib} on {on}: {r}")
    commit(i, lib)
    return r


def commit(inst, lib):
    """A library made with dev.code.add_library is a git checkout; commit what
    publishing wrote, as its developer would. (A peer's update is refused
    while the checkout has uncommitted edits.)"""
    import subprocess
    repo = inst.dir / "repositories" / lib
    if (repo / ".git").exists():
        env = {"GIT_AUTHOR_NAME": "kitmove", "GIT_AUTHOR_EMAIL": "kitmove@localhost",
               "GIT_COMMITTER_NAME": "kitmove", "GIT_COMMITTER_EMAIL": "kitmove@localhost", "PATH": "/usr/bin:/bin"}
        subprocess.run(["git", "-C", str(repo), "add", "-A"], check=True, env=env, capture_output=True)
        subprocess.run(["git", "-C", str(repo), "commit", "-qm", "published", "--allow-empty"], check=True, env=env, capture_output=True)


def install_from(insts, on, lib, frm):
    """On `on`, install `lib` from peer `frm` (what Applications' Install does)."""
    uuid = sb.info(insts[frm])["uuid"]
    r = insts[on].get(f"/dev/install_lib?lib={lib}&uuid={uuid}", timeout=600)
    if r.get("status") != "ok":
        raise RuntimeError(f"install {lib} on {on} from {frm}: {r}")
    commit(insts[on], lib)
    return r


def lib_version(inst, lib):
    for x in inst.get("/app/libs").get("data") or []:
        if isinstance(x, dict) and x.get("id") == lib:
            return x.get("version")
    return None


def run(insts, steps):
    for step in steps or []:
        fn, args = step[0], step[1:]
        globals()[fn](insts, *args)
