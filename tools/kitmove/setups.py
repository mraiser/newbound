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
.km-side nav { min-height: 400px; }
.km-side .km-side-find { padding: var(--space-12) var(--space-16) var(--space-4); }
.km-gap { height: 20px; }
.km-col { width: 360px; max-width: 100%; margin-top: var(--space-24); display: flex; flex-direction: column; align-items: flex-start; }
.km-col > .nb-field, .km-col > .km-set { align-self: stretch; }
.km-col > fieldset { margin-top: var(--space-16); }
.km-set { border: 1px solid var(--line); border-radius: var(--radius-card); padding: 0 var(--space-16); }
.km-sideh { display: flex; min-height: 480px; }
.km-bar { display: flex; flex-wrap: wrap; gap: var(--space-8); margin-top: var(--space-24); }
.km-counts { display: flex; flex-wrap: wrap; gap: var(--space-24); }
.km-ct { display: inline-flex; align-items: center; gap: var(--space-8); font-size: 13px; color: var(--text); }
.km-line { margin-top: var(--space-24); font-size: 13px; color: var(--text-dim); }
@media (max-width: 759px) { .km-page { padding: var(--space-16); } .km-sideh { flex: 1; min-width: 0; } .km-sideh + .km-page { display: none; } .km-chats.km-open .km-sideh { display: none; } .km-chats.km-open .km-sideh + .km-page { display: block; flex: 1; } }"""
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
// kit-parts-2: fields, checkbox rows, switches, the side list, popovers and
// drawers, counts. Each draws its states side by side.
function kmHead(page, h, p) {
  var d = document.createElement('div');
  d.className = 'nb-ph';
  d.innerHTML = '<h2></h2><p></p>';
  d.firstChild.textContent = h;
  d.lastChild.textContent = p;
  page.appendChild(d);
}
function kmCol(page, cls) {
  var c = document.createElement('div');
  c.className = 'km-col ' + (cls || '');
  page.appendChild(c);
  return c;
}
var NEW_PARTS = {
  field: function(ui, page) {
    kmHead(page, 'Edit automation', 'What it does and when.');
    var c = kmCol(page);
    c.appendChild(ui.field({ label: 'Short name', value: 'daily_backup', help: 'Lowercase letters, digits and _ only.' }));
    c.appendChild(ui.field({ label: 'Folder', placeholder: '/home/backups', info: { text: 'Where each backup is written, on this device.', details: [{ title: 'Setting key', value: 'automations.backup.folder' }] } }));
    c.appendChild(ui.field({ label: 'Repeat', type: 'select', options: ['Every day', 'Every hour', 'Every week'] }));
    c.appendChild(ui.field({ label: 'Notes', type: 'textarea', rows: 2 }));
    c.appendChild(ui.field({ label: 'Device', value: 'Kitchen Pi', disabled: true, help: 'Set when the automation was made.' }));
    var k = ui.field({ label: 'Keep for', value: 'ten', help: 'A number of days, 1 to 365.' });
    c.appendChild(k);
    ui.fieldError(k.input, 'Type a number from 1 to 365.', { focus: false });
    var c2 = kmCol(page);
    c2.appendChild(ui.check({ label: 'Delete the recordings too' }));
    c2.appendChild(ui.check({ label: 'Don’t ask again', checked: true }));
    c2.appendChild(ui.check({ label: 'Keep a copy on Kitchen Pi', disabled: true, help: 'Kitchen Pi is offline.' }));
    var must = ui.check({ label: 'I have a copy of these files somewhere else', help: 'Check this to go on.' });
    c2.appendChild(must);
    must.input.setAttribute('aria-invalid', 'true');
    must.querySelector('.nb-help').classList.add('nb-err');
    var fs = document.createElement('fieldset');
    fs.className = 'nb-checks';
    fs.innerHTML = '<legend>Tell me when</legend>';
    fs.appendChild(ui.check({ label: 'A run fails', checked: true }));
    fs.appendChild(ui.check({ label: 'A run is skipped' }));
    fs.appendChild(ui.check({ label: 'A run takes longer than usual, which can happen when the device is busy with something else' }));
    c2.appendChild(fs);
    window.kmParts.fieldsDrawn = true;
  },
  sw: function(ui, page) {
    kmHead(page, 'Switches', 'They act at once: no Save.');
    var c = kmCol(page);
    window.kmParts.changes = [];
    c.appendChild(ui.sw({ label: 'Motion alerts', onChange: function(on) { window.kmParts.changes.push(on); } }));
    c.appendChild(ui.sw({ label: 'Active', on: true }));
    c.appendChild(ui.sw({ label: 'Record sound', disabled: true, reason: 'This camera has no microphone.' }));
    c.appendChild(ui.sw({ label: 'Back up at night', onChange: function(on, fail) { setTimeout(function() { fail('Couldn’t save: Kitchen Pi didn’t answer.'); }, 100); } }));
    c.appendChild(ui.sw({ name: 'Daily backup', on: true }));
    var set = kmCol(page);
    set = set.appendChild(document.createElement('div'));
    set.className = 'km-set';
    set.appendChild(ui.sw({ row: true, label: 'Motion alerts', on: true }));
    set.appendChild(ui.sw({ row: true, label: 'A peer goes offline' }));
    set.appendChild(ui.sw({ row: true, label: 'An automation fails', on: true }));
  },
  sidelist: function(ui, page, kind) {
    page.className = 'km-side';
    var holder = document.createElement('div');
    holder.className = 'km-sideh';
    page.appendChild(holder);
    var right = document.createElement('div');
    right.className = 'km-page';
    page.appendChild(right);
    kmHead(right, 'Marc', 'Online');
    window.kmParts.picked = null;
    window.kmParts.side = ui.side(holder, {
      label: 'Chats', find: { placeholder: 'Search chats' }, selected: 'marc',
      sections: [{ label: 'Today', rows: [{ id: 'marc', title: 'Marc', time: '10:02', dot: 'ok' }, { id: 'kp', title: 'Kitchen Pi', meta: 'offline', time: '09:40', dot: 'off' },
        { id: 'nas', title: 'Backups on the big NAS in the garage, the one with four disks', time: '08:15', dot: 'run' }] },
        { label: 'Earlier', rows: [{ id: 'sam', title: 'Sam', time: 'Dec 24' }, { id: 'ana', title: 'Ana', time: 'Dec 20', dot: 'wait' }] }],
      onSelect: function(r) { window.kmParts.picked = r.id; },
      actions: kind === 'plain' ? null : function(r) { return [{ label: 'Rename', onClick: function() { window.kmParts.renamed = r.id; } }, { label: 'Delete chat…', danger: true, onClick: function() {} }]; }
    });
  },
  pop: function(ui, page, kind) {
    kmHead(page, 'Popovers and drawers', 'Up to four fields: a popover. More: a drawer.');
    var bar = document.createElement('div');
    bar.className = 'km-bar';
    bar.innerHTML = '<button type="button" class="nb-btn secondary km-cam">Camera settings</button><button type="button" class="nb-btn quiet km-sort">Sort</button>'
      + '<button type="button" class="nb-btn secondary km-edit">Edit user…</button><button type="button" class="nb-btn quiet km-after">After</button>';
    page.appendChild(bar);
    window.kmParts.log = [];
    function camera() {
      var b = document.createElement('div');
      b.appendChild(ui.field({ label: 'Name', value: 'Kitchen' }));
      b.appendChild(ui.field({ label: 'Keep recordings', type: 'select', options: ['7 days', '30 days', '90 days'], help: 'Saving restarts recording.' }));
      window.kmParts.p = ui.pop(bar.querySelector('.km-cam'), { title: 'Camera settings', body: b,
        foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main', onClick: function(close) { window.kmParts.log.push('saved'); close(); } }],
        onClose: function() { window.kmParts.log.push('closed'); } });
    }
    function sort() {
      var b = document.createElement('div');
      b.appendChild(ui.sw({ row: true, label: 'Newest first', on: true }));
      b.appendChild(ui.sw({ row: true, label: 'Group by device' }));
      window.kmParts.p = ui.pop(bar.querySelector('.km-sort'), { title: 'Sort', body: b });
    }
    function edit() {
      var b = document.createElement('div');
      ['Name', 'Username', 'Email', 'Groups', 'Password'].forEach(function(l) { b.appendChild(ui.field({ label: l, type: l === 'Password' ? 'password' : 'text' })); });
      window.kmParts.d = ui.drawer({ title: 'Edit user', body: b, foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main' }] });
    }
    bar.querySelector('.km-cam').addEventListener('click', camera);
    bar.querySelector('.km-sort').addEventListener('click', sort);
    bar.querySelector('.km-edit').addEventListener('click', edit);
    bar.querySelector('.km-after').addEventListener('click', function() { window.kmParts.log.push('after'); });
    if (kind === 'pop') camera();
    if (kind === 'sort') sort();
    if (kind === 'drawer') edit();
  },
  count: function(ui, page) {
    kmHead(page, 'Counts', 'Unread, missed.');
    var c = kmCol(page, 'km-counts');
    c.innerHTML = '<span class="km-ct">Unread <span class="nb-count">3</span></span><span class="km-ct">Waiting <span class="nb-count">128</span></span>'
      + '<span class="km-ct">Missed <span class="nb-count red">2</span></span><span class="km-ct">Status <span class="nb-pill"><span class="nb-dot run" aria-hidden="true"></span>Running</span></span>';
  }
};
// kit-gaps (ui.version 5): the page action that changes after load, a table
// cell's second line and a row icon, the spot under the header, one popover
// at a time.
var FILE_IC = 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#d8dee6" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4"/></svg>');
var THIS_YEAR = new Date().getFullYear();
function kmHdr() { var h = document.querySelector('.nb-hdr'); return h && h.parentElement.api; }
function kmSpot(page) {
  page.appendChild(document.createElement('div')).className = 'km-gap';
  var s = document.createElement('div');
  page.appendChild(s);
  return s;
}
var GAP_PARTS = {
  action: function(ui, page, kind) {
    kmHead(page, 'New automation', 'From the recipe “Check a website”.');
    var c = kmCol(page);
    var f = [ui.field({ label: 'Name', value: 'Check site every hour' }),
      ui.field({ label: 'Website address', placeholder: 'https://…', help: 'The page to check.' }),
      ui.field({ label: 'Tell who', placeholder: 'A person or group', help: 'Who gets the alert when it’s down.' })];
    f.forEach(function(x) { c.appendChild(x); });
    if (kind === 'busy') { f[1].input.value = 'https://example.com'; f[2].input.value = 'Marc'; }
    window.kmParts.presses = 0;
    window.kmParts.saves = 0;
    window.kmParts.onAction = function() {
      window.kmParts.presses++;
      var blank = f.slice(1).filter(function(x) { return !x.input.value.trim(); });
      f.forEach(function(x) { ui.clearFieldError(x.input); });
      if (blank.length) { blank.forEach(function(x, i) { ui.fieldError(x.input, 'Fill this in.', { focus: i === 0 }); }); return; }
      window.kmParts.saves++;
      kmHdr().setBusy('Saving…');
      setTimeout(function() { kmHdr().setBusy(false); ui.toast('Check site every hour saved.'); }, kind === 'busy' ? 600000 : 1500);
    };
    (function set() {
      var H = kmHdr();
      if (!H || !H.setAction) { setTimeout(set, 100); return; }
      H.setAction({ label: 'Save', icon: '../app/asset/app/icons/ui/dark/save.svg' });
      window.kmParts.actionChanged = true;
      if (kind === 'busy') window.kmParts.onAction();
    })();
  },
  people: function(ui, page) {
    kmHead(page, 'People', 'Accounts that sign in to this device. The ID is the username they sign in with.');
    window.kmParts.opened = null;
    window.kmParts.table = ui.table(kmSpot(page), {
      name: 'km-people',
      columns: [{ id: 'name', label: 'Name', sort: true, width: '45%', sub: { text: function(r) { return r.id; }, label: 'ID', mono: true, sort: true } },
        { id: 'groups', label: 'Groups' }],
      rows: [{ id: 'carol', name: 'Carol Example', groups: 'cameras, update' }, { id: 'admin', name: 'Test Admin', groups: 'admin' },
        { id: 'tester', name: 'Test User', groups: 'testers' }],
      sort: { id: 'name', dir: 'asc' },
      actions: [{ label: 'Edit', onClick: function() {} }, { label: 'Delete…', danger: true, onClick: function() {} }],
      open: function(r) { window.kmParts.opened = r.id; }
    });
  },
  files: function(ui, page) {
    kmHead(page, 'Documents', 'In My files.');
    var now = new Date(), ago = function(d) { return new Date(now.getTime() - d * 86400000).getTime(); };
    window.kmParts.table = ui.table(kmSpot(page), {
      name: 'km-files',
      icon: function(r) { return r.kind === 'folder' ? 'folder' : FILE_IC; },
      columns: [{ id: 'name', label: 'Name', sort: true },
        { id: 'size', label: 'Size', num: true, width: '110px', sort: true, text: function(r) { return r.size == null ? '—' : r.size < 1024 * 1024 ? Math.round(r.size / 1024) + ' KB' : (r.size / 1048576).toFixed(1) + ' MB'; } },
        { id: 'at', label: 'Changed', date: true, width: '180px', sort: true }],
      rows: [{ id: 'b', name: 'Backups', kind: 'folder', size: null, at: ago(0) }, { id: 'p', name: 'Photos', kind: 'folder', size: null, at: Date.parse('2024-06-03T09:05:00') },
        { id: 't', name: 'theme-notes.md', kind: 'file', size: 4096, at: ago(1) }, { id: 'i', name: 'invoice-december.pdf', kind: 'file', size: 217088, at: Date.parse((THIS_YEAR - 1) + '-12-26T16:40:00') }],
      sort: { id: 'name', dir: 'asc' },
      actions: [{ label: 'Download', onClick: function() {} }, { label: 'Delete…', danger: true, onClick: function() {} }],
      open: function() {}
    });
  },
  slot: function(ui, page, kind) {
    kmHead(page, 'Documents', 'In My files.');
    var bar = document.createElement('div');
    bar.className = 'km-bar';
    bar.innerHTML = '<button type="button" class="nb-btn secondary km-miss">Missed call</button><button type="button" class="nb-btn secondary km-off">Kitchen Pi offline</button>';
    page.appendChild(bar);
    window.kmParts.log = [];
    window.kmParts.missed = function() {
      return ui.topBanner({ title: 'Missed video call from eyevea', text: '11:40', dismiss: true,
        actions: [{ label: 'Call back', kind: 'secondary', onClick: function() { window.kmParts.log.push('call back'); } }],
        onDismiss: function() { window.kmParts.log.push('dismissed'); } });
    };
    window.kmParts.offline = function() {
      return ui.topBanner({ text: 'Kitchen Pi is offline. Its files are the ones saved before it went.', dot: 'off', actions: [{ label: 'Show files', kind: 'secondary' }] });
    };
    bar.querySelector('.km-miss').addEventListener('click', function() { window.kmParts.missed(); });
    bar.querySelector('.km-off').addEventListener('click', function() { window.kmParts.offline(); });
    if (kind === 'missed') window.kmParts.missed();
  },
  pop2: function(ui, page) {
    kmHead(page, 'One at a time', 'Opening one closes the other.');
    var line = document.createElement('p');
    line.className = 'km-line';
    line.textContent = 'Runs are kept for 30 days.';
    line.appendChild(ui.infoButton({ name: 'Runs', text: 'Each time an automation ran.' }));
    page.appendChild(line);
    var bar = document.createElement('div');
    bar.className = 'km-bar';
    bar.innerHTML = '<button type="button" class="nb-btn secondary km-cam">Camera settings</button><button type="button" class="nb-btn secondary km-edit">Edit user…</button>';
    page.appendChild(bar);
    window.kmParts.log = [];
    bar.querySelector('.km-cam').addEventListener('click', function(e) {
      var b = document.createElement('div');
      b.appendChild(ui.field({ label: 'Name', value: 'Kitchen' }));
      ui.pop(e.currentTarget, { title: 'Camera settings', body: b, foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main' }] });
    });
    bar.querySelector('.km-edit').addEventListener('click', function() {
      var b = document.createElement('div');
      b.appendChild(ui.field({ label: 'Name', value: 'Carol Example', info: { text: 'The name others see.', details: [{ title: 'Username', value: 'carol' }] } }));
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'nb-btn danger';
      del.textContent = 'Delete user…';
      del.addEventListener('click', function() {
        ui.confirm({ title: 'Delete user', text: 'Delete Carol Example?', ok: 'Delete', cb: function(yes) { window.kmParts.log.push(yes ? 'deleted' : 'kept'); } });
      });
      b.appendChild(del);
      ui.drawer({ title: 'Edit user', body: b, foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main' }] });
    });
  },
  // v1.16: one Cancel while deleting. Security's Edit user drawer, and a
  // popover, each with a type-the-name delete confirm
  deldrawer: function(ui, page, kind) {
    kmHead(page, 'People', 'Accounts that sign in to this device.');
    var bar = document.createElement('div');
    bar.className = 'km-bar';
    bar.innerHTML = '<button type="button" class="nb-btn secondary km-edit">Edit user…</button><button type="button" class="nb-btn secondary km-cam">Camera settings</button>';
    page.appendChild(bar);
    window.kmParts.log = [];
    function delBtn(label, name, fail) {
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'nb-btn danger';
      del.textContent = label;
      del.addEventListener('click', function() {
        ui.confirmDelete(del, { name: name, onDelete: function(done) { setTimeout(function() {
          if (window.kmParts.failDelete) done('Couldn’t delete: Kitchen Pi didn’t answer.');
          else { done(); window.kmParts.log.push('deleted ' + name); if (window.kmParts.d) window.kmParts.d.close(); } }, 150); } });
      });
      return del;
    }
    function edit() {
      var b = document.createElement('div');
      b.appendChild(ui.field({ label: 'Name', value: 'Carol Example' }));
      b.appendChild(ui.field({ label: 'Password', type: 'password', help: 'Leave it empty to keep the current one.' }));
      b.appendChild(delBtn('Delete user…', 'carol'));
      window.kmParts.d = ui.drawer({ title: 'Edit user', body: b,
        foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main', onClick: function(close) { window.kmParts.log.push('saved'); close(); } }] });
    }
    function camera() {
      var b = document.createElement('div');
      b.appendChild(ui.field({ label: 'Name', value: 'Kitchen' }));
      b.appendChild(delBtn('Remove camera…', 'Kitchen'));
      window.kmParts.p = ui.pop(bar.querySelector('.km-cam'), { title: 'Camera settings', body: b, foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main' }] });
    }
    bar.querySelector('.km-edit').addEventListener('click', edit);
    bar.querySelector('.km-cam').addEventListener('click', camera);
    if (kind === 'drawer') edit();
    if (kind === 'pop') camera();
  },
  // v1.16: a Peerchat/Calls-style list and its item. On phones the list is
  // the first page; a chat opens full screen with its name as the header's
  // path, and ‹ ("Back to <title>") comes back to the list
  chats: function(ui, page) {
    page.className = 'km-side km-chats';
    var holder = document.createElement('div');
    holder.className = 'km-sideh';
    page.appendChild(holder);
    var right = document.createElement('div');
    right.className = 'km-page km-chat';
    page.appendChild(right);
    window.kmParts.opened = null;
    function show(r) {
      window.kmParts.opened = r ? r.id : null;
      page.classList.toggle('km-open', !!r);
      right.replaceChildren();
      if (r) kmHead(right, r.title, r.meta || 'Online');
      if (kmHdr()) kmHdr().setPath(r ? [{ label: r.title }] : []);
      window.kmParts.pathSet = !!r;
    }
    window.kmParts.side = ui.side(holder, {
      label: 'Chats', find: { placeholder: 'Search chats' },
      sections: [{ label: 'Today', rows: [{ id: 'marc', title: 'Marc', time: '10:02', dot: 'ok' }, { id: 'kp', title: 'Kitchen Pi', meta: 'offline', time: '09:40', dot: 'off' },
        { id: 'fam', title: 'Family photos from the summer trip', time: '08:15' }] }],
      onSelect: function(r) { show(r); }
    });
    window.kmParts.backs = 0;
    document.querySelector('.nb-hdr').parentElement.addEventListener('nb-header-title', function() {
      if (!document.querySelector('.km-chats')) return;
      window.kmParts.backs++;
      show(null);
      var b = holder.querySelector('.nb-row.on .nb-row-b, .nb-row-b'); if (b) b.focus();
    });
  },
  // v1.16: on phones an opened item shows only its last step. The header
  // gets a path: kind 'one' Files' "My share", 'two' two steps (a short last
  // one: KM Parts' header has Automations' right side), 'long' a name too
  // long for a phone
  path: function(ui, page, kind) {
    var steps = kind === 'two' ? [{ label: 'My share' }, { label: 'Logs' }]
      : kind === 'long' ? [{ label: 'Back up the kitchen camera’s recordings to the big NAS every night' }] : [{ label: 'My share' }];
    kmHead(page, steps[steps.length - 1].label, 'Opened from the list.');
    window.kmParts.steps = [];
    (function set() {
      var H = kmHdr();
      if (!H || !H.setPath) { setTimeout(set, 100); return; }
      H.setPath(steps);
      window.kmParts.pathSet = true;
    })();
  }
};
me.uiReady = function(ui) {
  var main = ME.querySelector('.km-main');
  if (!(ui.version >= 2)) { main.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
  window.kmParts = { ui: ui };
  document.addEventListener('nb-header-action', function(e) { if (window.kmParts.onAction) window.kmParts.onAction(e); });
  document.addEventListener('nb-header-title', function() { (window.kmParts.steps = window.kmParts.steps || []).push('title'); });
  document.addEventListener('nb-header-step', function(e) { (window.kmParts.steps = window.kmParts.steps || []).push('step ' + e.detail.index); });
  ui.route(function(a) {
    var part = a.part || 'state', kind = a.kind || '';
    window.kmParts.onAction = null;
    if (window.kmParts.actionChanged && kmHdr() && kmHdr().setAction) {
      kmHdr().setBusy(false);
      kmHdr().setAction({ label: 'New automation', icon: '../app/asset/app/icons/ui/dark/add.svg' });
      window.kmParts.actionChanged = false;
    }
    if (window.kmParts.pathSet && kmHdr()) { kmHdr().setPath([]); window.kmParts.pathSet = false; }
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
    else if (NEW_PARTS[part]) {
      // kit-parts-2's parts (ui.version 4)
      if (!(ui.version >= 4)) { page.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
      top.remove(); spot.remove();
      NEW_PARTS[part](ui, page, kind, main);
    }
    else if (GAP_PARTS[part]) {
      // kit-gaps' parts (ui.version 5)
      if (!(ui.version >= 5)) { page.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
      top.remove(); spot.remove();
      GAP_PARTS[part](ui, page, kind, main);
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


def gear_app(insts, on, lib, name):
    """A published app on the kit with no settings of its own (⚙ everywhere,
    v1.17): app:header without "settings", so ⚙ opens the kit's "<App>
    settings" drawer with only This app."""
    i = insts[on]
    publish_app(insts, on, lib, name, "An app with no settings of its own, made by the kit-move suite")
    html = ("<div class='data-control' data-control='app:ui:{}'></div>\n"
            "<div class='data-control' data-control='app:header:{\"title\":\"" + name + "\"}'></div>\n"
            "<main><p id='km-state' role='status'>KM Gear ready</p></main>")
    r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": "html", "old_snippet": "",
                                                      "new_snippet": html, "base": "", "label": "kitmove gear app",
                                                      "author": "", "nn_sessionid": ""})
    if r.get("status") != "ok":
        raise RuntimeError(f"gear app html on {on}: {r}")
    return republish(insts, on, lib, name)


ADDON_ICON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4Z" fill="none" '
              'stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>')


def addon_app(insts, on, lib, name):
    """A published app on the kit whose library adds a header add-on
    (_ASSETS/header.json, ui.version 8): a button after ?'s line that opens
    the library's `pane` control in the drawer beside the page. Its own page
    has ? too, so the add-on and help share the drawer. The pane counts how
    often it is mounted (window.kmPaneMounts) and has a text box whose words
    must survive closing and opening again."""
    import json as _json
    i = insts[on]
    publish_app(insts, on, lib, name, "An app that adds a header add-on, made by the kit-move suite")
    html = ("<div class='data-control' data-control='app:ui:{}'></div>\n"
            "<div class='data-control' data-control='app:header:{\"title\":\"" + name + "\",\"help\":true}'></div>\n"
            "<div class='nb-frame'><main data-region='center'><p id='km-state' role='status'>KM Addon ready</p></main></div>")
    r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "main", "facet": "html", "old_snippet": "",
                                                      "new_snippet": html, "base": "", "label": "kitmove addon app",
                                                      "author": "", "nn_sessionid": ""})
    if r.get("status") != "ok":
        raise RuntimeError(f"addon app html on {on}: {r}")
    r = i.call("dev", "code", "create_control", {"lib": lib, "name": "pane", "desc": "What the header add-on opens", "author": "", "nn_sessionid": ""})
    if r.get("status") != "ok":
        raise RuntimeError(f"addon pane on {on}: {r}")
    pane = {"html": "<div class='km-pane'><p>KM pane body</p><label>Note <input type='text' class='km-note'></label></div>",
            "js": "var me = this;\nwindow.kmPaneMounts = (window.kmPaneMounts || 0) + 1;\n"}
    for facet, src in pane.items():
        r = i.call("dev", "code", "patch_control_facet", {"lib": lib, "ctl": "pane", "facet": facet, "old_snippet": "",
                                                          "new_snippet": src, "base": "", "label": "kitmove addon pane",
                                                          "author": "", "nn_sessionid": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"addon pane {facet} on {on}: {r}")
    header = {"addons": [{"id": lib + ".pane", "label": "KM Pane", "title": "KM pane", "icon": "km-pane.svg",
                          "control": lib + ":pane", "needs": ["admin"],
                          # help's Ask button opens it (addons-ask)
                          "askFromHelp": True, "askLabel": "Ask KM"}]}
    for fname, content in (("header.json", _json.dumps(header)), ("km-pane.svg", ADDON_ICON)):
        r = i.call("dev", "code", "write_asset", {"lib": lib, "name": fname, "content": content, "tempfile": ""})
        if r.get("status") != "ok":
            raise RuntimeError(f"addon asset {fname} on {on}: {r}")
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


def git_env():
    """The environment kitmove runs git in: a fixed identity and no HOME, so
    the developer's own git config stays out of it, but the caller's PATH,
    because git isn't in /usr/bin everywhere (NixOS, Homebrew, Windows)."""
    import os
    env = {"GIT_AUTHOR_NAME": "kitmove", "GIT_AUTHOR_EMAIL": "kitmove@localhost",
           "GIT_COMMITTER_NAME": "kitmove", "GIT_COMMITTER_EMAIL": "kitmove@localhost",
           "PATH": os.environ.get("PATH", os.defpath)}
    if "SYSTEMROOT" in os.environ:  # Windows programs need it to start
        env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
    return env


def commit(inst, lib):
    """A library made with dev.code.add_library is a git checkout; commit what
    publishing wrote, as its developer would. (A peer's update is refused
    while the checkout has uncommitted edits.)"""
    import subprocess
    repo = inst.dir / "repositories" / lib
    if (repo / ".git").exists():
        env = git_env()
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


def meta_identity(insts, on, name):
    """Who publishes from `on` (Development's publisher name): a library
    published there carries it as its authorname."""
    r = insts[on].call("dev", "code", "set_meta_identity", {"displayname": name, "organization": "", "author": "", "nn_sessionid": ""})
    if r.get("status") != "ok":
        raise RuntimeError(f"meta identity on {on}: {r}")


def runtime_lib(insts, on):
    """The runtime library a real install has (Peers' dashboards live there)."""
    r = insts[on].call("dev", "code", "add_library", {"lib": "runtime"})
    if r.get("status") != "ok" and "exists" not in str(r).lower():
        raise RuntimeError(f"runtime library on {on}: {r}")


def lib_version(inst, lib):
    for x in inst.get("/app/libs").get("data") or []:
        if isinstance(x, dict) and x.get("id") == lib:
            return x.get("version")
    return None


def run(insts, steps):
    for step in steps or []:
        fn, args = step[0], step[1:]
        globals()[fn](insts, *args)
