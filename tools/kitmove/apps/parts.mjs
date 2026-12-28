// The kit's parts (kit v1 "The parts"; DESIGN.md §X.2, §X.18–§X.22), on a
// page made for them: setups.parts_app publishes "KM Parts", a page on the
// kit (app:ui, app:header with three tabs and a page action) that shows one
// part at a time from its address (#part=state&kind=error, #part=table, …).
// Applications' task list includes these:
//
//   import { partsGroups, partsTasks } from './parts.mjs';
//
// They check what each part does (words, roles, keys, timing) and how it sits
// (the content's left edge, the header's center line, the 16 and 24 px edges),
// and take a picture of each state at 1440, 1024 and 390 px (the header at
// 1440, 1100, 1024, 1023 and 390).
// Before the parts PR the page says it needs a newer Newbound: every task
// here fails there, as a new feature should.

const CORE = ['app', 'dev', 'security'];
const PAGE = '/kmparts/index.html';
// The kit metadata KM Parts ships for Newbound search (kit v1 "App metadata"),
// as an app's library would in its meta.json.
const KIT_META = {
  v: 1, pages: [{ id: 'runs', label: 'Runs' }, { id: 'vault', label: 'Vault' }], settings: true, pagefind: 'Search automations',
  actions: [{ label: 'New automation', at: '#new', cmd: 'kmparts.main.save', words: 'create add' },
    { label: 'Back up this device', at: '#template=backup', cmd: 'kmparts.main.save', words: 'backup' }],
};

export const partsGroups = {
  parts: { A: { apps: CORE }, setup: [['parts_app', 'A', 'kmparts', 'KM Parts'], ['kit_meta', 'A', 'kmparts', KIT_META]] },
  // an app that is installed but turned off
  partsoff: { A: { apps: CORE }, setup: [['parts_app', 'A', 'kmparts', 'KM Parts'], ['turn_off', 'A', 'kmparts']] },
  // "Sign in as someone else" ends the session, so it gets a device of its own
  noaccess: { A: { apps: CORE } },
};

async function open(t, hash, opts = {}) {
  await t.open(PAGE + (hash ? '#' + hash : ''), opts);
  await t.until(() => t.eval('!!window.kmParts'), 'the parts page (it needs the parts PR)', 15000);
  await t.sleep(300);
}
async function show(t, hash) {
  await t.eval(`location.hash = ${JSON.stringify(hash)}`);
  await t.sleep(400);
}
// Where things sit: the page heading's left edge, the state's line, help line
// and button (a quiet button's words), in px.
const EDGES = `(() => {
  const r = (e) => e && e.getBoundingClientRect();
  const words = (el) => { if (!el) return null; const g = document.createRange(); g.selectNodeContents(el); const q = g.getClientRects()[0]; return q ? Math.round(q.left * 10) / 10 : null; };
  const st = document.querySelector('.nb-state');
  const h2 = document.querySelector('.km-page .nb-ph h2, .nb-syscol h2');
  const ln = st && (st.querySelector('.nb-state-ln > span:not(.nb-dot)') || st.querySelector('h2'));
  const b = st && st.querySelector('.nb-state-acts .nb-btn');
  const dot = st && st.querySelector('.nb-state-ln .nb-dot');
  return { edge: h2 && Math.round(r(h2).left * 10) / 10, line: words(ln), help: words(st && st.querySelector('.nb-state-help')),
    btn: b && (b.classList.contains('quiet') ? words(b) : Math.round(r(b).left * 10) / 10),
    dot: dot && ln ? Math.abs((r(dot).top + r(dot).height / 2) - (r(ln).top + r(ln).height / 2)) : 0,
    dotLeft: dot ? Math.round(r(dot).left * 10) / 10 : null,
    role: st && st.getAttribute('role'), text: st && st.textContent };
})()`;
// The header's right side: each control's center against the bar's, and the edge.
const HEADER = `(() => {
  const r = (e) => e.getBoundingClientRect();
  const H = document.querySelector('.nb-hdr'); const mid = r(H).top + r(H).height / 2;
  const items = [...document.querySelectorAll('.nb-hdr-right > *')].filter((e) => e.getClientRects().length);
  const off = items.map((e) => Math.abs(r(e).top + r(e).height / 2 - mid));
  const sw = document.querySelector('.nb-hdr-sw'), lbl = sw.querySelector('.nb-hdr-sw-label');
  const act = document.querySelector('.nb-hdr-action');
  const title = document.querySelector('.nb-hdr-title');
  return { worst: Math.max(...off), edge: Math.round(innerWidth - r(items[items.length - 1]).right),
    swWords: lbl.getClientRects().length && r(lbl).width > 1, swName: sw.textContent.trim(), swW: Math.round(r(sw).width),
    actWords: r(act.querySelector('.nb-hdr-action-label')).width > 1, actName: act.getAttribute('aria-label') || act.textContent.trim(),
    actInRow: !!act.closest('.nb-hdr-tabrow'), findW: Math.round(r(document.querySelector('.nb-find')).width),
    titleCut: title.scrollWidth > title.clientWidth, swShown: sw.getClientRects().length > 0,
    compact: !!document.querySelector('.nb-compact .nb-hdr'), fullFits: fullFits() };
  // whether the full header would fit here: lay it out in full for a moment
  // (nothing is painted in between) and look at the title and the row
  function fullFits() {
    const c = document.querySelector('.nb-compact'); if (c) c.classList.remove('nb-compact');
    const t = document.querySelector('.nb-hdr-title'), h = document.querySelector('.nb-hdr');
    const fits = t.scrollWidth <= t.clientWidth && h.scrollWidth <= h.clientWidth;
    if (c) c.classList.add('nb-compact');
    return fits;
  }
})()`;

const near = (a, b, tol = 1) => a != null && b != null && Math.abs(a - b) <= tol;

export const partsTasks = [
  // ---------------------------------------------------------------- states (§X.19)
  {
    id: 'kit-states', group: 'parts', features: [], timeout: 240,
    title: 'States: loading, still loading, empty, no matches, error, peer, no access: the words, the role, the content\'s left edge; error\'s ⓘ with Show details',
    run: async (t) => {
      const want = {
        loading: ['Loading automations…', 'status'], slow: ['Still loading your automations.', 'status'], empty: ['No automations yet.', 'status'],
        nomatch: ['No automations match “backup”.', 'status'], error: ['Couldn’t load your automations.', 'alert'],
        peer: ['Kitchen Pi didn’t answer. It may be offline or asleep.', 'alert'], noaccess: ['Ask your Newbound admin to give you access.', 'status'],
      };
      await open(t, 'part=state&kind=loading');
      for (const k of Object.keys(want)) {
        await show(t, 'part=state&kind=' + k);
        const e = await t.eval(EDGES);
        t.expect(e.text && e.text.includes(want[k][0]), `${k}: the words are “${e.text}”`);
        t.expect(e.role === want[k][1], `${k}: role ${e.role}, not ${want[k][1]}`);
        // the line starts on the content's edge (its ring dot, when it has one)
        t.expect(near(e.dotLeft != null ? e.dotLeft : e.line, e.edge) && (e.help == null || near(e.help, e.edge)), `${k}: not on the content's edge: ${JSON.stringify(e)}`);
        t.expect(e.btn == null || near(e.btn, e.edge), `${k}: the button is off the edge: ${JSON.stringify(e)}`);
        t.expect(e.dot <= 0.5, `${k}: the dot isn't centered on the words (${e.dot} px)`);
        await t.shot('state-' + k);
      }
      // Try again (slow and error) and Clear search (no matches) are there
      await show(t, 'part=state&kind=slow');
      await t.find('button', 'Try again');
      await show(t, 'part=state&kind=nomatch');
      await t.click('button', 'Clear search');
      t.expect(await t.eval('window.kmParts.pf.value() === ""'), 'Clear search left the page search filled');
      // the technical part is in an ⓘ, with Show details on
      await show(t, 'part=state&kind=error');
      t.expect(!(await t.has('button', 'About Technical details')), 'the ⓘ shows with Show details off');
      await t.click('switch', 'Show details');
      await t.click('button', 'About Technical details');
      await t.find('dialog', /Technical details/);
      await t.see('automations.automations.list');
      await t.shot('state-error-details');
      await t.press('Escape');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'About Technical details', 'Escape doesn\'t put focus back on the ⓘ');
      await t.click('switch', 'Show details');
      // phones
      await t.viewport(390, 844, true);
      for (const k of ['error', 'empty', 'noaccess']) {
        await show(t, 'part=state&kind=' + k);
        const e = await t.eval(EDGES);
        t.expect(near(e.dotLeft != null ? e.dotLeft : e.line, 16) && near(e.edge, 16), `${k} on a phone: not on the 16 px edge: ${JSON.stringify(e)}`);
        await t.shot('state-' + k + '-390');
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-loading', group: 'parts', features: [],
    title: 'ui.loading shows nothing for 0.4 s, then the loading state; done() takes it away',
    run: async (t) => {
      await open(t, 'part=state&kind=empty');
      const r = await t.eval(`new Promise((res) => { const ui = window.kmParts.ui, el = document.createElement('div'); document.querySelector('.km-page').appendChild(el); const w = ui.loading(el, 'Loading automations…'); const seen = {};
        setTimeout(() => { seen.at300 = !!el.querySelector('.nb-state'); }, 300);
        setTimeout(() => { seen.at600 = !!el.querySelector('.nb-state-loading'); w.done(); seen.afterDone = !!el.querySelector('.nb-state'); res(seen); }, 600); })`);
      t.expect(r.at300 === false, 'something showed before 0.4 s');
      t.expect(r.at600 === true, 'the loading state did not show after 0.4 s');
      t.expect(r.afterDone === false, 'done() left the loading state');
      t.ctx.note = JSON.stringify(r);
    },
  },

  // ---------------------------------------------------------------- tables (§X.22)
  {
    id: 'kit-table', group: 'parts', features: [], timeout: 240,
    title: 'Table: 32 px header, 40 px rows on the content\'s edge, sorting kept per browser, ⋯ menu by keyboard, Enter opens a row, checkboxes with a bar, Show more past 200, the phone list',
    run: async (t) => {
      await open(t, 'part=table');
      const m = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const td = document.querySelector('.nb-table-t tbody td'); const g = document.createRange(); g.selectNodeContents(td);
        return { th: r(document.querySelector('.nb-table-t th')).height, tr: r(document.querySelector('.nb-table-t tbody tr')).height, first: g.getClientRects()[0].left,
          edge: r(document.querySelector('.km-page .nb-ph h2')).left, right: innerWidth - r(document.querySelector('.nb-table-t')).right,
          sorted: document.querySelector('th[aria-sort]').textContent + ' ' + document.querySelector('th[aria-sort]').getAttribute('aria-sort'),
          took: getComputedStyle(document.querySelectorAll('.nb-table-t tbody td')[3]).textAlign }; })()`);
      // a collapsed border shares its 1 px line: the header measures 32 to 33 px
      t.expect(m.th >= 32 && m.th <= 33 && m.tr === 40, `header ${m.th} px, rows ${m.tr} px`);
      t.expect(near(m.first, m.edge) && m.right === 24, `not on the content's edges: ${JSON.stringify(m)}`);
      t.expect(m.sorted === 'Started↓ descending' && m.took === 'right', `sort or numbers: ${JSON.stringify(m)}`);
      await t.shot('table');
      // sort: ↑ then ↓, kept after a reload
      await t.click('button', 'Automation');
      t.expect(await t.eval(`document.querySelector('th[aria-sort]').getAttribute('aria-sort')`) === 'ascending', 'the first click doesn\'t sort ascending');
      await t.click('button', /^Automation/);
      await t.page.reload();
      await t.until(() => t.eval('!!document.querySelector("th[aria-sort]")'), 'the table again');
      t.expect(await t.eval(`document.querySelector('th[aria-sort]').textContent`) === 'Automation↓', 'the order wasn\'t kept');
      // ⋯ menu from the keyboard; Escape back to ⋯
      await t.hover('button', 'More for Snapshot when motion');
      await t.shot('table-hover');
      await t.click('button', 'More for Snapshot when motion');
      t.expect(await t.eval(`!!document.querySelector('.nb-tmenu[role=menu]')`), 'no menu');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Open', 'focus isn\'t on the first item');
      await t.press('ArrowDown');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Run again', 'ArrowDown doesn\'t move');
      await t.shot('table-menu');
      await t.eval(`document.querySelector('.nb-tmenu-i').focus()`);  // a picture takes the focus away
      await t.press('Escape');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'More for Snapshot when motion', 'Escape doesn\'t put focus back on ⋯');
      // Enter on a row opens it
      await t.eval(`document.querySelector('.nb-table-t tbody tr').focus()`);
      await t.press('Enter');
      await t.see('Opened ');
      await t.eval(`document.querySelector('.nb-toast .nb-toast-x').click()`);  // ✕ closes the toast
      // checkboxes and the bar
      await show(t, 'part=table&kind=select');
      t.expect(!(await t.has('status', /selected/)), 'a bar with nothing checked');
      await t.click('checkbox', 'Select Daily backup');
      await t.see('1 selected');
      await t.click('checkbox', 'Select all');
      await t.see('6 selected');
      await t.shot('table-select');
      await t.click('button', 'Clear');
      await t.notSee('selected');
      // past 200 rows: Show more
      await show(t, 'part=table&kind=many');
      t.expect(await t.eval(`document.querySelectorAll('.nb-table-t tbody tr').length`) === 200, 'not 200 rows at first');
      await t.click('button', 'Show more');
      t.expect(await t.eval(`document.querySelectorAll('.nb-table-t tbody tr').length`) === 230, 'Show more doesn\'t show the rest');
      // empty and loading: the state under the header
      await show(t, 'part=table&kind=empty');
      await t.see('No runs yet.');
      await t.shot('table-empty');
      await show(t, 'part=table&kind=loading');
      await t.see('Loading runs…');
      // phones: a list
      await t.viewport(390, 844, true);
      await show(t, 'part=table');
      t.expect(await t.eval(`!document.querySelector('.nb-table-t') && document.querySelectorAll('.nb-table-li').length === 6`), 'not a list on a phone');
      await t.find('button', /^Automation [↑↓]$/);
      await t.shot('table-390');
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- toasts (§X.21), delete confirm (§X.12)
  {
    id: 'kit-toast', group: 'parts', features: [], timeout: 180,
    title: 'Toast: bottom center 24 px up, gone after 4 s (6 s with a button), pointing pauses it, a new one replaces the old; 16 px edges on a phone',
    run: async (t) => {
      await open(t, 'part=toast&kind=saved');
      await t.see('Daily backup saved.');
      const g = await t.eval(`(() => { const q = document.querySelector('.nb-toast').getBoundingClientRect(); return { bottom: innerHeight - q.bottom, mid: (q.left + q.right) / 2 - innerWidth / 2, w: q.width, n: document.querySelectorAll('.nb-toast').length }; })()`);
      t.expect(g.bottom === 24 && Math.abs(g.mid) <= 0.5 && g.w >= 320 && g.w <= 560 && g.n === 1, 'where it sits: ' + JSON.stringify(g));
      await t.shot('toast');
      await t.sleep(4300);
      t.expect(!(await t.eval(`!!document.querySelector('.nb-toast')`)), 'still there after 4 s');
      await show(t, 'part=toast&kind=undo');
      await t.find('button', 'Undo');
      await t.shot('toast-undo');
      await t.hover('button', 'Undo');
      await t.sleep(6500);
      t.expect(await t.eval(`!!document.querySelector('.nb-toast')`), 'pointing at it didn\'t pause the clock');
      await t.click('button', 'Undo');
      await t.see('Daily backup turned on.');
      t.expect(await t.eval(`document.querySelectorAll('.nb-toast').length`) === 1, 'more than one toast');
      await t.viewport(390, 844, true);
      await show(t, 'part=toast&kind=long');
      const p = await t.eval(`(() => { const q = document.querySelector('.nb-toast').getBoundingClientRect(); return { l: q.left, r: innerWidth - q.right, b: innerHeight - q.bottom }; })()`);
      t.expect(p.l === 16 && p.r === 16 && p.b === 16, 'phone edges: ' + JSON.stringify(p));
      await t.shot('toast-390');
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-confirm-delete', group: 'parts', features: [],
    title: 'Delete confirm: type the exact name; Escape puts the button back; Enter deletes',
    run: async (t) => {
      await open(t, 'part=confirm');
      await t.click('button', 'Delete automation…');
      await t.find('textbox', 'Type “Daily backup” to delete it.');
      t.expect(await t.eval(`document.querySelector('.nb-cdel .nb-btn.danger').disabled`), 'Delete works before the name is typed');
      await t.page.type('Daily back');
      t.expect(await t.eval(`document.querySelector('.nb-cdel .nb-btn.danger').disabled`), 'Delete works with half the name');
      await t.shot('confirm');
      await t.eval(`document.querySelector('.nb-cdel input').focus()`);  // a picture takes the focus away
      await t.press('Escape');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Delete automation…', 'Escape doesn\'t put the button back');
      await t.press('Enter');
      await t.page.type('Daily backup');
      await t.press('Enter');
      await t.see('Daily backup deleted.');
      t.expect(!(await t.has('textbox', /to delete it/)), 'the field is still there');
    },
  },
  {
    id: 'kit-banner', group: 'parts', features: [],
    title: 'Banner: in the page right under the header, pushing the content down, covering nothing',
    run: async (t) => {
      await open(t, 'part=banner');
      // the first-visit alerts banner (app.alerts, the same part) comes first; put it away
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      const b = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const b = document.querySelector('.nb-banner:not(.nb-connbar)'); const h = document.querySelector('.nb-hdr');
        return { top: r(b).top, hdr: r(h).bottom, h: r(b).height, pos: getComputedStyle(b).position, below: r(document.querySelector('.km-page')).top - r(b).bottom }; })()`);
      t.expect(b.top === b.hdr && b.h >= 48 && b.pos === 'static' && b.below >= 0, 'where it sits: ' + JSON.stringify(b));
      await t.find('button', 'Show runs');
      await t.shot('banner');
    },
  },
  {
    id: 'kit-pagefind', group: 'parts', features: [],
    title: 'The page\'s own search: right of the heading (240 px) or on top of the side list; / goes there; Escape empties it',
    run: async (t) => {
      await open(t, 'part=state&kind=empty');
      const p = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const f = document.querySelector('.nb-pagefind'); const h = document.querySelector('.km-page .nb-ph h2'); return { w: r(f).width, top: r(f).top - r(h).top, right: innerWidth - r(f).right }; })()`);
      t.expect(p.w === 240 && p.right === 24 && Math.abs(p.top) <= 1, 'where it sits: ' + JSON.stringify(p));
      await t.page.key('/', { text: '/' });
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Search automations', '/ doesn\'t go to the page search');
      await t.page.type('backup');
      await t.press('Escape');
      t.expect(await t.eval('window.kmParts.pf.value()') === '', 'Escape didn\'t empty it');
      await show(t, 'part=side&kind=nomatch');
      await t.see('No chats match “zz”.');
      await t.shot('side-nomatch');
      await t.click('button', 'Clear search');
      t.expect(await t.eval('window.kmParts.pf.value()') === '', 'Clear search didn\'t empty it');
    },
  },

  // ---------------------------------------------------------------- the header (§X.2, v1.14)
  {
    id: 'kit-header', group: 'parts', features: [], timeout: 300,
    title: 'Header: one center line; full while it fits, compact when the full header doesn\'t fit (v1.14: Newbound search its icon, Show details only its switch, the action only its icon, names kept), never by a width; the title is never cut; back to full as soon as it fits; on a phone the action ends the tab row',
    run: async (t) => {
      const at = async (w, h, mobile) => { await t.viewport(w, h, mobile); await open(t, 'part=state&kind=empty'); return t.eval(HEADER); };
      const full = (x) => x.swWords && x.actWords && x.findW === 220 && !x.compact;
      const compact = (x) => !x.swWords && x.swName === 'Show details' && x.swW === 40 && !x.actWords && x.actName === 'New automation' && x.findW === 32 && x.compact;
      // KM Parts has the widest header an app has: a title, three tabs and an action
      const wide = await at(1440, 900, false);
      t.expect(wide.worst <= 0.5 && wide.edge === 16, '1440: ' + JSON.stringify(wide));
      t.expect(full(wide) && !wide.titleCut, '1440 is full, the title whole: ' + JSON.stringify(wide));
      await t.shot('header-1440');
      const mid = await at(1100, 800, false);
      t.expect(!mid.titleCut && mid.worst <= 0.5 && (full(mid) || compact(mid)) && mid.compact === !mid.fullFits, '1100: ' + JSON.stringify(mid));
      await t.shot('header-1100');
      const ten = await at(1024, 768, false);
      t.expect(compact(ten) && !ten.titleCut && !ten.fullFits && ten.worst <= 0.5, '1024 is compact, "Automations" whole: ' + JSON.stringify(ten));
      await t.shot('header-1024');
      const nar = await at(1023, 768, false);
      t.expect(compact(nar) && !nar.titleCut && nar.worst <= 0.5 && nar.edge === 16, '1023 is compact, "Automations" whole: ' + JSON.stringify(nar));
      await t.shot('header-1023');
      // a short header (a title, no tabs, no action) stays full in the same
      // window: it goes by its own contents, not by the width. The page's
      // header is swapped for one.
      await t.eval(`(() => {
        const box = document.createElement('div');
        box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Automations","help":"#help","settings":true}\\'></div>';
        document.querySelector('.nb-hdr').parentElement.replaceWith(box);
        activateControls(box);
      })()`);
      await t.until(() => t.eval("!!document.querySelector('.nb-hdr .nb-find')"), 'the short header', 15000);
      await t.sleep(300);
      const short = await t.eval(HEADER);
      const bare = await t.eval("({ tabs: document.querySelectorAll('.nb-hdr-tab').length, action: !!document.querySelector('.nb-hdr-action:not([hidden])') })");
      t.expect(!bare.tabs && !bare.action, 'the short header has tabs or an action: ' + JSON.stringify(bare));
      t.expect(short.swWords && short.findW === 220 && !short.compact && !short.titleCut && short.worst <= 0.5, '1023, a short header is full: ' + JSON.stringify(short));
      await t.shot('header-1023-short');
      // Applications' title bar is short too: full at 1023
      await t.open('/app/index.html');
      await t.until(() => t.eval("!!document.querySelector('.titlebar .nb-find')"), 'Applications\' Newbound search', 15000);
      await t.sleep(300);
      const apps = await t.eval(`({ w: Math.round(document.querySelector('.titlebar .nb-find').getBoundingClientRect().width), compact: document.querySelector('.titlebar').classList.contains('nb-compact') })`);
      t.expect(apps.w === 220 && !apps.compact, '1023, Applications is full: ' + JSON.stringify(apps));
      // resizing, without a reload: compact only when the full header doesn't
      // fit, back to full as soon as it does, the title never cut
      await at(1440, 900, false);
      const seen = [];
      for (const w of [1300, 1200, 1150, 1120, 1100, 1080, 1050, 1024, 1023, 900, 800, 760, 800, 1023, 1100, 1150, 1200, 1440]) {
        await t.viewport(w, 900, false);
        await t.sleep(250);
        const x = await t.eval(HEADER);
        seen.push(w + (x.compact ? ' compact' : ' full'));
        t.expect(!x.titleCut && x.worst <= 0.5, w + ': the title is cut: ' + JSON.stringify(x));
        t.expect(x.compact === !x.fullFits && (x.compact ? compact(x) : full(x)), w + ': compact should be ' + !x.fullFits + ': ' + JSON.stringify(x));
      }
      t.ctx.note = seen.join(', ');
      const ph = await at(390, 844, true);
      t.expect(ph.actInRow && !ph.swShown && ph.edge === 16 && ph.findW === 32 && ph.compact, '390: ' + JSON.stringify(ph));
      await t.find('button', 'You: Test Admin');
      await t.shot('header-390');
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- the connection bar (§X.19)
  {
    id: 'kit-connection', group: 'parts', features: [], timeout: 120,
    title: 'Connection bar: only when a plain request fails too; "Trying again in 8 s." with Try now; "Back online." for 3 s, then nb-refresh; the restart words',
    run: async (t) => {
      await open(t, 'part=conn');
      // a socket drop alone (the device still answers): nothing shows
      await t.eval(`document.dispatchEvent(new CustomEvent('nb-socket', { detail: { state: 'closed' } }))`);
      await t.sleep(3000);
      t.expect(!(await t.has('status', /Can’t reach Newbound/)), 'the bar showed while the device still answered');
      // the device can't be reached: plain requests fail too
      await t.eval(`(() => { const f = window.fetch; window.__kmFetch = f; window.fetch = (u, o) => String(u).includes('nb-ping') ? Promise.reject(new TypeError('offline')) : f(u, o); })()`);
      await t.eval(`document.dispatchEvent(new CustomEvent('nb-socket', { detail: { state: 'closed' } }))`);
      await t.see('Can’t reach Newbound on this device. Trying again in', { timeout: 8000 });
      await t.find('button', 'Try now');
      const g = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const b = document.querySelector('.nb-connbar'); return { top: r(b).top, hdr: r(document.querySelector('.nb-hdr')).bottom, pos: getComputedStyle(b).position }; })()`);
      t.expect(g.top === g.hdr && g.pos === 'static', 'not under the header, in the page: ' + JSON.stringify(g));
      await t.shot('conn-lost');
      // back
      await t.eval(`window.fetch = window.__kmFetch`);
      await t.click('button', 'Try now');
      await t.see('Back online.', { timeout: 5000 });
      await t.shot('conn-back');
      await t.until(() => t.eval(`!document.querySelector('.nb-connbar') || document.querySelector('.nb-connbar').hidden`), 'the bar going away', 6000);
      t.expect(await t.eval('window.kmParts.refreshed') === 1, 'no nb-refresh after Back online.');
      // Restart now: its own words
      await t.eval(`window.kmParts.ui.connbar.restarting()`);
      await t.see('Newbound is restarting. This takes about 20 seconds.');
      await t.shot('conn-restarting');
      // on a phone, under the tab row
      await t.viewport(390, 844, true);
      await open(t, 'part=conn');
      await t.eval(`window.kmParts.ui.connbar.restarting()`);
      const p = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); return { top: r(document.querySelector('.nb-connbar')).top, row: r(document.querySelector('.nb-hdr-tabrow')).bottom }; })()`);
      t.expect(p.top === p.row, 'not under the tab row: ' + JSON.stringify(p));
      await t.shot('conn-390');
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- Newbound search (§X.18)
  {
    id: 'newbound-search', group: 'parts', features: [], timeout: 180,
    title: 'Newbound search: Ctrl K anywhere, also while typing; apps, things to do, jump to, Search in…; keys; Esc back where you were; / on a page without its own search; recents; full screen on a phone',
    run: async (t) => {
      const ctrlK = () => t.page.key('k', { modifiers: 2, text: '' }).then(() => t.sleep(400));
      await t.open('/app/index.html');
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await t.find('button', 'Search Newbound');
      await t.shot('search-box');
      await ctrlK();
      await t.find('dialog', 'Search Newbound');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Search Newbound', 'the field doesn\'t have the cursor');
      await t.page.type('km');
      await t.sleep(600);
      const groups = await t.eval(`[...document.querySelectorAll('.nb-find-gh')].map((g) => g.textContent.trim())`);
      t.expect(groups[0] === 'Apps', 'groups: ' + JSON.stringify(groups));
      await t.find('option', /^KM Parts/);
      await t.eval(`(() => { const i = document.querySelector('.nb-find-panel input'); i.value = 'backup'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await t.sleep(300);
      const g2 = await t.eval(`[...document.querySelectorAll('.nb-find-gh')].map((g) => g.textContent.trim())`);
      t.expect(JSON.stringify(g2) === JSON.stringify(['Things to do', 'Search in…']), 'groups for “backup”: ' + JSON.stringify(g2));
      await t.find('option', /^Back up this device/);
      await t.find('option', /^Search KM Parts for “backup”/);
      await t.shot('search-backup');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);
      // nothing but Search in…
      await t.eval(`(() => { const i = document.querySelector('.nb-find-panel input'); i.value = 'zzq'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await t.see('No app, device, command or page matches “zzq”.');
      await t.shot('search-nothing');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);  // a picture takes the focus away
      // keys: ↓ moves, Esc closes and goes back to the box
      await t.eval(`(() => { const i = document.querySelector('.nb-find-panel input'); i.value = 'run'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await t.sleep(200);
      const first = await t.eval(`document.querySelector('.nb-find-sel .nb-find-t').textContent`);
      await t.press('ArrowDown');
      const second = await t.eval(`document.querySelector('.nb-find-sel .nb-find-t').textContent`);
      t.expect(first !== second, 'ArrowDown doesn\'t move');
      await t.press('Escape');
      await t.gone('dialog', 'Search Newbound');
      // Enter opens the place: Search in… opens the app with its own search filled in
      await t.click('button', 'Search Newbound');
      await t.page.type('backup');
      await t.sleep(300);
      await t.eval(`(() => { const its = [...document.querySelectorAll('.nb-find-it')]; const i = its.findIndex((x) => x.textContent.startsWith('Search KM Parts')); for (let k = 0; k < i; k++) document.querySelector('.nb-find-panel input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); })()`);
      await t.press('Enter');
      await t.until(() => t.eval(`location.pathname === '/kmparts/index.html'`), 'KM Parts', 10000);
      t.expect(await t.eval(`decodeURIComponent(location.hash)`) === '#q=backup', 'address: ' + await t.eval('location.hash'));
      // the empty box: recent searches and places, with Clear
      await t.until(() => t.eval('!!window.kmParts'), 'the parts page');
      await ctrlK();
      await t.see('Recent');
      await t.find('option', /^backup/);
      await t.shot('search-recent');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);
      await t.click('button', 'Clear');
      await t.notSee('Recent');
      await t.press('Escape');
      // Ctrl K while typing in a field; / goes to the page's own search here
      await t.eval(`window.kmParts.pf.focus()`);
      await ctrlK();
      await t.find('dialog', 'Search Newbound');
      await t.press('Escape');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Search automations', 'Esc didn\'t go back to the field');
      await t.eval('document.activeElement.blur()');
      await t.page.key('/', { text: '/' });
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Search automations', '/ didn\'t go to the page\'s own search');
      // Applications has no search of its own: / opens Newbound search there
      await t.open('/app/index.html');
      await t.page.key('/', { text: '/' });
      await t.sleep(300);
      await t.find('dialog', 'Search Newbound');
      await t.press('Escape');
      // Show details: a thing to do shows its command
      await t.eval('document.body.ui.details.set(true)');
      await ctrlK();
      await t.page.type('new');
      await t.sleep(300);
      await t.see('kmparts.main.save');
      await t.shot('search-details');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);
      await t.press('Escape');
      await t.eval('document.body.ui.details.set(false)');
      // a phone: the box is an icon; the panel is the whole screen, with Cancel
      await t.viewport(390, 844, true);
      await t.open('/app/index.html');
      await t.click('button', 'Search Newbound');
      const full = await t.eval(`(() => { const q = document.querySelector('.nb-find-panel').getBoundingClientRect(); return q.left === 0 && q.top === 0 && q.width === innerWidth && q.height === innerHeight; })()`);
      t.expect(full, 'not full screen on a phone');
      await t.find('button', 'Cancel');
      await t.shot('search-390');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);
      await t.click('button', 'Cancel');
      await t.gone('dialog', 'Search Newbound');
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'search-non-admin', group: 'parts', features: [],
    title: 'Newbound search for someone who isn\'t an admin: no peers, and only apps and things to do opened to their groups',
    run: async (t) => {
      await t.open('/app/index.html', { as: 'tester', settle: 1500 });
      await t.find('heading', 'No access');
      // No access keeps Newbound search, to go to an app they may use
      await t.find('button', 'Search Newbound');
      await t.page.key('k', { modifiers: 2, text: '' });
      await t.find('dialog', 'Search Newbound');
      await t.page.type('se');
      await t.sleep(800);
      // Security's commands are open to anonymous callers only: not an app opened to the testers group
      t.expect(!(await t.has('option', /^Security/)), 'Security is offered to someone it isn\'t opened to');
      t.expect(!(await t.eval(`[...document.querySelectorAll('.nb-find-gh')].some((g) => g.textContent.trim() === 'Peers')`)), 'peers for someone who isn\'t an admin');
      await t.shot('search-non-admin');
      await t.eval(`document.querySelector('.nb-find-panel input').focus()`);
      await t.press('Escape');
      await t.gone('dialog', 'Search Newbound');
      const r = await t.eval(`new Promise((res) => json('../app/apps', '', (x) => res(x && x.status)))`);
      t.expect(r === 'ok', 'app.apps refused someone signed in: ' + r);
    },
  },

  // ---------------------------------------------------------------- system pages (§X.20)
  {
    id: 'not-found', group: 'parts', features: [], timeout: 120,
    title: 'Page not found: the slim header, the words, All apps; nothing from the address or the request; signed in or not; on a phone',
    run: async (t) => {
      for (const as of ['admin', null]) {
        if (!as) await t.signOut();
        await t.open('/kmzz-<i>x</i>/page.html?q=KM_MARKER_1', { as, settle: 1200 });
        await t.find('heading', 'Page not found');
        await t.see('The address may be mistyped, or the page was removed.');
        await t.find('button', 'All apps');
        const page = await t.eval('document.documentElement.outerHTML');
        t.expect(!/kmzz|KM_MARKER_1/.test(page), 'the page repeats the address');
        t.expect(await t.has('button', 'You: Test Admin') === (as === 'admin'), 'You ' + (as ? 'missing' : 'shown to nobody'));
        await t.shot('not-found-' + (as || 'anonymous'));
      }
      await t.viewport(390, 844, true);
      await t.open('/nosuch/index.html', { settle: 1200 });
      await t.find('heading', 'Page not found');
      await t.shot('not-found-390');
      await t.viewport(1440, 900, false);
      await t.open('/nosuch/index.html', { settle: 1200 });
      await t.click('button', 'All apps');
      await t.until(() => t.eval(`location.pathname === '/app/index.html'`), 'Applications');
    },
  },
  {
    id: 'app-turned-off', group: 'partsoff', features: [], timeout: 120,
    title: 'An app that is turned off: its own words, Turn on for admins, "Ask your Newbound admin" for others',
    run: async (t) => {
      await t.open('/kmparts/index.html', { as: 'tester', settle: 1500 });
      await t.find('heading', 'KM Parts is turned off');
      await t.see('Ask your Newbound admin to turn it on.');
      t.expect(!(await t.has('button', 'Turn on')), 'Turn on for someone who isn\'t an admin');
      await t.shot('off-user');
      await t.open('/kmparts/index.html', { settle: 1500 });
      await t.find('heading', 'KM Parts is turned off');
      await t.see('Its data is still here. Turn it on to use it.');
      await t.shot('off-admin');
      // the first-visit alerts ask (a banner under the bar) has a Turn on of its own
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await t.click('button', 'Turn on');
      await t.until(() => t.eval('!!window.kmParts'), 'KM Parts after Turn on', 20000);
    },
  },
  {
    id: 'no-access', group: 'noaccess', features: [],
    title: 'No access (APP-4): someone signed in who isn\'t an admin gets the page with their name, and Sign in as someone else',
    run: async (t) => {
      await t.open('/app/index.html', { as: 'tester', settle: 1500 });
      t.expect(await t.eval('location.pathname') === '/app/index.html', 'sent to ' + await t.eval('location.pathname'));
      await t.find('heading', 'No access');
      await t.see('Your account, Test User, doesn’t have permission to open Applications. Ask your Newbound admin to give you access.');
      await t.find('button', 'You: Test User');
      t.expect(!(await t.has('button', 'Alerts')), 'a bell for someone who isn\'t an admin');
      await t.shot('no-access');
      await t.viewport(390, 844, true);
      await t.open('/app/index.html', { as: 'tester', settle: 1500 });
      await t.find('heading', 'No access');
      await t.shot('no-access-390');
      await t.viewport(1440, 900, false);
      await t.click('button', 'Sign in as someone else');
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'the sign-in page', 10000);
      const who = await t.http('A', '/security/current_user', 'tester');
      t.expect(who.status !== 'ok' || !(who.data || {}).id, 'the session is still someone');
    },
  },
];
