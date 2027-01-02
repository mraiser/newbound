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
  v: 1, room: '#d96ba0', pages: [{ id: 'runs', label: 'Runs' }, { id: 'vault', label: 'Vault' }], settings: true, pagefind: 'Search automations',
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
// open() again on the page it's already on only changes the address after #
// (no new page; the load it waits for never comes): fresh() always loads it.
let freshN = 0;
async function fresh(t, hash, opts = {}) {
  await t.open(PAGE + '?fresh=' + (++freshN) + (hash ? '#' + hash : ''), opts);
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
    role: st && st.getAttribute('role'), text: st && st.textContent,
    // Half-Light centers a state under its door (HL-Design's Empty, loading, went wrong)
    mid: st && Math.round((r(st).left + r(st).width / 2) * 10) / 10,
    mids: st ? [st.querySelector('.nb-state-ln > span:not(.nb-dot)') || st.querySelector('h2'), st.querySelector('.nb-state-help'), b].filter(Boolean)
      .map((x) => { const g = document.createRange(); g.selectNodeContents(x); const q = g.getBoundingClientRect(); return Math.round((q.left + q.width / 2) * 10) / 10; }) : [] };
})()`;
// A Half-Light run (KITMOVE_LOOK=half-light) draws page states centered, the
// door above the line: their words are on the state's center, not the edge.
const HL_LOOK = process.env.KITMOVE_LOOK === 'half-light';
const centered = (e) => e.mids.every((m) => Math.abs(m - e.mid) <= 1.5);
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

// Where the keyboard is: the focused control's name, whether it shows the
// ring (the page's own search rings its box, §X.4), and its size.
const RING = `(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return { name: '(page)', ring: false, w: 0, h: 0 };
  const el = a.closest('.nb-pagefind') || a;
  const c = getComputedStyle(el), b = el.getBoundingClientRect();
  return { name: __km.name(a), fv: a.matches(':focus-visible'), w: Math.round(b.width), h: Math.round(b.height),
    ring: c.outlineStyle === 'solid' && c.outlineWidth === '2px' && c.outlineColor === 'rgb(240, 166, 60)' };
})()`;
// A control's target: how far from its center a tap still lands on it (or on
// its label), across and down, in px. A table's checkbox takes its cell.
const HIT = `function __kmHit(el) {
  const b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  const own = (x, y) => { const h = document.elementFromPoint(x, y); const l = el.closest('label'); return !!h && (h === el || el.contains(h) || (l && (h === l || l.contains(h)))); };
  const span = (dx, dy) => { let n = 0; while (n < 60 && own(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
  return { w: span(-1, 0) + span(1, 0) + 1, h: span(0, -1) + span(0, 1) + 1 };
}`;
// Targets under 24 px (WCAG 2.2 AA): every control on screen, by where a tap
// lands (a checkbox with a label: the label's target too).
const SMALL = `(() => {
  ${HIT}
  const out = [];
  for (const el of document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=switch], [tabindex="0"]')) {
    if (!__km.visible(el) || el.closest('.nb-sr-only')) continue;
    const b = el.getBoundingClientRect();
    if (el.matches('input[type=checkbox]') && el.closest('label')) el.scrollIntoView({ block: 'center' });
    const t = el.matches('input[type=checkbox]') && el.closest('label') ? __kmHit(el) : { w: b.width, h: b.height };
    if (t.w < 24 || t.h < 24) out.push({ name: __km.name(el) || el.className, w: Math.round(t.w), h: Math.round(t.h) });
  }
  return out;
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
        if (HL_LOOK) t.expect(centered(e), `${k}: Half-Light's state isn't centered: ${JSON.stringify(e)}`);
        else {
          // the line starts on the content's edge (its ring dot, when it has one)
          t.expect(near(e.dotLeft != null ? e.dotLeft : e.line, e.edge) && (e.help == null || near(e.help, e.edge)), `${k}: not on the content's edge: ${JSON.stringify(e)}`);
          t.expect(e.btn == null || near(e.btn, e.edge), `${k}: the button is off the edge: ${JSON.stringify(e)}`);
          t.expect(e.dot <= 0.5, `${k}: the dot isn't centered on the words (${e.dot} px)`);
        }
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
        if (HL_LOOK) t.expect(near(e.edge, 16) && centered(e), `${k} on a phone: Half-Light's state isn't centered: ${JSON.stringify(e)}`);
        else t.expect(near(e.dotLeft != null ? e.dotLeft : e.line, 16) && near(e.edge, 16), `${k} on a phone: not on the 16 px edge: ${JSON.stringify(e)}`);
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
          took: getComputedStyle(document.querySelectorAll('.nb-table-t tbody td')[3]).textAlign,
          // the space after a column's words (--nb-table-gap) and Started's room for its words (its 150 px less the kit's 16)
          ...(() => { const ths = [...document.querySelectorAll('.nb-table-t thead th')], st = ths.find((x) => /^Started/.test(x.textContent)), cs = getComputedStyle(st), i = ths.indexOf(st);
            const cells = [...document.querySelectorAll('.nb-table-t tbody tr')].map((tr) => tr.children[i]);
            return { gap: cs.paddingRight, vw: innerWidth, room: Math.round((r(st).width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 10) / 10, cut: cells.filter((c) => c.scrollWidth > c.clientWidth).length }; })() }; })()`);
      // a collapsed border shares its 1 px line: the header measures 32 to 33 px
      // Half-Light's heading is HL-Design's 26 px (20 px words, 6 px under them)
      if (HL_LOOK) t.expect(m.th === 26 && m.tr === 40, `Half-Light: header ${m.th} px, rows ${m.tr} px`);
      else t.expect(m.th >= 32 && m.th <= 33 && m.tr === 40, `header ${m.th} px, rows ${m.tr} px`);
      // Half-Light's table reaches 14 px past the content on each side (a lit row's shape), its words stay on the edge
      t.expect(near(m.first, m.edge) && m.right === (HL_LOOK ? 10 : 24), `not on the content's edges: ${JSON.stringify(m)}`);
      t.expect(m.sorted === 'Started↓ descending' && m.took === 'right', `sort or numbers: ${JSON.stringify(m)}`);
      // Half-Light spaces columns as HL-Design's 28 px (Alex's lists-columns call) from 1400 px wide, the kit's 16 px up to 1024
      // and in between on the way; a column an app sized keeps its words' room
      const gap = HL_LOOK ? Math.min(28, Math.max(16, 16 + (m.vw - 1024) * 0.032)) : 16;
      t.expect(Math.abs(parseFloat(m.gap) - gap) <= 0.05 && m.room === 134 && m.cut === 0, `the gap between columns (${gap} px) or Started's room: ${JSON.stringify(m)}`);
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
      // Half-Light: the mockup's pill, 28 px up and as wide as its words (HL-Design .toast); it rises 8 px as it comes
      const hl = await t.eval(`document.documentElement.getAttribute('data-theme') === 'half-light'`);
      if (hl) await t.sleep(400);
      const g = await t.eval(`(() => { const q = document.querySelector('.nb-toast').getBoundingClientRect(); return { bottom: innerHeight - q.bottom, mid: (q.left + q.right) / 2 - innerWidth / 2, w: q.width, n: document.querySelectorAll('.nb-toast').length }; })()`);
      t.expect(g.bottom === (hl ? 28 : 24) && Math.abs(g.mid) <= 0.5 && g.w >= (hl ? 0 : 320) && g.w <= 560 && g.n === 1, 'where it sits: ' + JSON.stringify(g));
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
      if (hl) await t.sleep(400);
      const p = await t.eval(`(() => { const q = document.querySelector('.nb-toast').getBoundingClientRect(); return { l: q.left, r: innerWidth - q.right, b: innerHeight - q.bottom }; })()`);
      // Half-Light: the same pill in the middle, 28 px up, at most the window less 12 px a side
      if (hl) t.expect(Math.abs(p.l - p.r) <= 0.5 && p.l >= 12 && p.b === 28, 'phone pill: ' + JSON.stringify(p));
      else t.expect(p.l === 16 && p.r === 16 && p.b === 16, 'phone edges: ' + JSON.stringify(p));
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
      // Half-Light (step 2): HL-Design's page search is 220 px
      t.expect(p.w === (HL_LOOK ? 220 : 240) && p.right === 24 && Math.abs(p.top) <= 1, 'where it sits: ' + JSON.stringify(p));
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
      const full = (x) => x.swWords && x.actWords && x.findW === 320 && !x.compact;
      const compact = (x) => !x.swWords && x.swName === 'Show details' && x.swW === 40 && !x.actWords && x.actName === 'New automation' && x.findW === 32 && x.compact;
      // KM Parts has the widest header an app has: a title, three tabs and an action
      const wide = await at(1440, 900, false);
      t.expect(wide.worst <= 0.5 && wide.edge === 24, '1440: ' + JSON.stringify(wide));
      t.expect(full(wide) && !wide.titleCut, '1440 is full, the title whole: ' + JSON.stringify(wide));
      await t.shot('header-1440');
      const mid = await at(1100, 800, false);
      t.expect(!mid.titleCut && mid.worst <= 0.5 && (full(mid) || compact(mid)) && mid.compact === !mid.fullFits, '1100: ' + JSON.stringify(mid));
      await t.shot('header-1100');
      const ten = await at(1024, 768, false);
      t.expect(compact(ten) && !ten.titleCut && !ten.fullFits && ten.worst <= 0.5, '1024 is compact, "Automations" whole: ' + JSON.stringify(ten));
      await t.shot('header-1024');
      const nar = await at(1023, 768, false);
      t.expect(compact(nar) && !nar.titleCut && nar.worst <= 0.5 && nar.edge === 24, '1023 is compact, "Automations" whole: ' + JSON.stringify(nar));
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
      t.expect(short.swWords && short.findW === 320 && !short.compact && !short.titleCut && short.worst <= 0.5, '1023, a short header is full: ' + JSON.stringify(short));
      await t.shot('header-1023-short');
      // Applications' header is short too: full at 1023 (its own title bar
      // before its move onto the kit, app:header after)
      const BAR = `(document.querySelector('.titlebar') || document.querySelector('.nb-hdr'))`;
      await t.open('/app/index.html');
      await t.until(() => t.eval(`!!${BAR} && !!${BAR}.querySelector('.nb-find')`), 'Applications\' Newbound search', 15000);
      await t.sleep(300);
      const apps = await t.eval(`({ w: Math.round(${BAR}.querySelector('.nb-find').getBoundingClientRect().width), compact: ${BAR}.classList.contains('nb-compact') || !!${BAR}.closest('.nb-compact') })`);
      t.expect(apps.w === 320 && !apps.compact, '1023, Applications is full: ' + JSON.stringify(apps));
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
      t.expect(ph.actInRow && !ph.swShown && ph.edge === 8 && ph.findW === 32 && ph.compact, '390: ' + JSON.stringify(ph));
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
  // ---------------------------------------------------------------- keyboard and touch (kit v1 Gate 1)
  // Every control reached with Tab, in the order it's drawn, each with the
  // 2 px amber ring (DESIGN.md §X.10), none on a mouse click; Enter or Space
  // works it; Escape closes what opened and puts focus back; nothing only on
  // hover; targets of 24 px or more (§X.16, WCAG 2.2 AA).
  {
    id: 'kit-keyboard', group: 'parts', features: [], timeout: 240,
    title: 'Keyboard: Tab reaches every control in the order it\'s drawn, each with the 2 px amber ring (none on a click); Enter and Space work them; Escape closes and puts focus back',
    run: async (t) => {
      await fresh(t, 'part=state&kind=empty');
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      // from ⌂, the first control (Tab, then Shift+Tab, so ⌂ has the keyboard's ring too)
      await t.eval(`document.querySelector('.nb-hdr .nb-home').focus()`);
      await t.press('Tab');
      await t.press('Tab', 8);
      const seen = [await t.eval(RING)];
      for (let i = 0; i < 12; i++) { await t.press('Tab'); seen.push(await t.eval(RING)); }
      const names = seen.map((x) => x.name);
      const want = ['All apps', 'All', 'Runs', 'Vault', 'New automation', 'Search Newbound', 'Show details', 'Settings', 'Help', 'Alerts', 'You: Test Admin', 'Search automations', 'New automation'];
      t.expect(JSON.stringify(names) === JSON.stringify(want), 'Tab order: ' + names.join(' · '));
      const noRing = seen.filter((x) => !x.ring);
      t.expect(!noRing.length, 'no 2 px amber ring on: ' + JSON.stringify(noRing));
      const small = seen.filter((x) => x.w < 24 || x.h < 24);
      t.expect(!small.length, 'targets under 24 px: ' + JSON.stringify(small));
      // a mouse click shows no ring
      await t.click('button', 'Settings');
      const m = await t.eval(RING);
      t.expect(m.name === 'Settings' && !m.fv && !m.ring, 'a click shows a ring: ' + JSON.stringify(m));
      // Space works a tab; Space and Enter flip Show details
      await t.eval(`document.querySelector('.nb-hdr-tab[data-id=runs]').focus()`);
      await t.press(' ');
      t.expect(await t.eval(`document.querySelector('.nb-hdr-tab[data-id=runs]').getAttribute('aria-current')`) === 'page', 'Space doesn\'t pick a tab');
      await t.eval(`document.querySelector('.nb-hdr-sw').focus()`);
      const sw0 = await t.eval(`document.querySelector('.nb-hdr-sw').getAttribute('aria-checked')`);
      await t.press(' ');
      const sw1 = await t.eval(`document.querySelector('.nb-hdr-sw').getAttribute('aria-checked')`);
      await t.press('Enter');
      const sw2 = await t.eval(`document.querySelector('.nb-hdr-sw').getAttribute('aria-checked')`);
      t.expect(sw0 !== sw1 && sw1 !== sw2, `Space and Enter don't flip Show details: ${sw0} ${sw1} ${sw2}`);
      // Enter opens Newbound search; Escape closes it, back on its box
      await t.eval(`document.querySelector('.nb-hdr .nb-find').focus()`);
      await t.press('Enter');
      await t.find('dialog', 'Search Newbound');
      await t.press('Escape');
      t.expect(!(await t.has('dialog', 'Search Newbound')) && await t.eval('__km.name(document.activeElement)') === 'Search Newbound', 'Escape doesn\'t close search and go back to its box');
      // the bell: Enter opens its panel, Escape closes it, back on the bell
      await t.eval(`document.querySelector('.nb-hdr [aria-label=Alerts]').focus()`);
      await t.press('Enter');
      await t.sleep(400);
      const bellOpen = await t.eval(`document.querySelector('.nb-hdr [aria-label=Alerts]').getAttribute('aria-expanded')`);
      await t.press('Escape');
      t.expect(bellOpen === 'true' && await t.eval('__km.name(document.activeElement)') === 'Alerts', 'the bell\'s panel by keyboard: ' + bellOpen);
      // the error state: its ⓘ and Try again by Tab
      await show(t, 'part=state&kind=error');
      await t.eval('document.body.ui.details.set(true); document.querySelector(".nb-pagefind input").focus(); 0');
      await t.press('Tab');
      const i1 = await t.eval(RING);
      await t.press('Tab');
      const i2 = await t.eval(RING);
      t.expect(i1.name === 'About Technical details' && i1.ring && i2.name === 'Try again' && i2.ring, 'the error state by Tab: ' + JSON.stringify([i1, i2]));
      await t.eval('document.body.ui.details.set(false); 0');
      // a table: sort headers, rows (Enter opens), ⋯, checkboxes, each with the ring
      await show(t, 'part=table&kind=select');
      await t.eval(`document.querySelector('.nb-pagefind input').focus()`);
      const tab = [];
      for (let i = 0; i < 8; i++) { await t.press('Tab'); tab.push(await t.eval(RING)); }
      t.expect(tab.every((x) => x.ring), 'a table stop without the ring: ' + JSON.stringify(tab.filter((x) => !x.ring)));
      t.expect(tab[0].name === 'Select all' && tab[1].name === 'Automation' && /^More for /.test(tab[6].name), 'table Tab order: ' + tab.map((x) => x.name).join(' · '));
      // Space on a row's checkbox checks it; on ⋯ opens the menu
      await t.press('Tab', 8);
      await t.press('Tab', 8);
      t.expect(/^Select /.test(await t.eval('__km.name(document.activeElement)')), 'Shift+Tab twice from the row isn\'t its checkbox');
      await t.press(' ');
      await t.see('1 selected');
      await t.eval(`document.querySelector('.nb-table-t tbody td.nb-table-act .nb-ib').focus()`);
      await t.press(' ');
      t.expect(await t.eval(`!!document.querySelector('.nb-tmenu[role=menu]')`), 'Space doesn\'t open ⋯');
      await t.press('Escape');
      t.expect(/^More for /.test(await t.eval('__km.name(document.activeElement)')), 'Escape doesn\'t go back to ⋯');
      // phones: the tab row and the page action at its end, by Tab too
      await t.viewport(390, 844, true);
      await fresh(t, 'part=state&kind=empty');
      await t.eval(`document.querySelector('.nb-hdr .nb-home').focus()`);
      await t.press('Tab');
      await t.press('Tab', 8);
      const ph = [await t.eval(RING)];
      for (let i = 0; i < 11; i++) { await t.press('Tab'); ph.push(await t.eval(RING)); }
      const phn = ph.map((x) => x.name);
      for (const n of ['All apps', 'Search Newbound', 'Settings', 'Help', 'You: Test Admin', 'All', 'Runs', 'Vault', 'New automation', 'Search automations'])
        t.expect(phn.includes(n), `on a phone Tab doesn't reach “${n}”: ` + phn.join(' · '));
      t.expect(ph.every((x) => x.ring), 'a phone stop without the ring: ' + JSON.stringify(ph.filter((x) => !x.ring)));
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-you-keys', group: 'parts', features: [], timeout: 120,
    title: 'You menu by keyboard: Enter opens it on your theme; Tab past either end closes it and goes on as if it weren\'t there; Escape closes it, back on You',
    run: async (t) => {
      await fresh(t, 'part=state&kind=empty');
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      const you = 'You: Test Admin';
      await t.eval(`__km.one('button', ${JSON.stringify(you)}).focus()`);
      await t.press('Enter');
      await t.find('dialog', /Test Admin/);
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Graphite Default', 'Enter doesn\'t open the menu on your theme: ' + await t.eval('__km.name(document.activeElement)'));
      // the theme list ends with More themes… (v1.18, for admins), then Sign out
      await t.press('Tab');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'More themes…', 'Tab doesn\'t reach More themes…: ' + await t.eval('__km.name(document.activeElement)'));
      // past the last control (Sign out): closed, and on to what follows You
      await t.press('Tab');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Sign out', 'Tab doesn\'t reach Sign out');
      await t.press('Tab');
      const after = await t.eval('__km.name(document.activeElement)');
      t.expect(!(await t.has('dialog', /Test Admin/)), 'Tab past Sign out leaves the menu open behind you (focus on “' + after + '”)');
      t.expect(after === 'Search automations', 'Tab past Sign out doesn\'t go on from You: “' + after + '”');
      // before the first control (✕): closed, back on You
      await t.eval(`__km.one('button', ${JSON.stringify(you)}).focus()`);
      await t.press('Enter');
      await t.find('dialog', /Test Admin/);
      await t.eval(`document.querySelector('.nb-you-x').focus()`);
      await t.press('Tab', 8);   // Shift+Tab
      t.expect(!(await t.has('dialog', /Test Admin/)) && await t.eval('__km.name(document.activeElement)') === you, 'Shift+Tab before ✕ doesn\'t close the menu, back on You');
      // Escape: closed, back on You
      await t.press('Enter');
      await t.find('dialog', /Test Admin/);
      await t.press('Escape');
      t.expect(!(await t.has('dialog', /Test Admin/)) && await t.eval('__km.name(document.activeElement)') === you, 'Escape doesn\'t close the menu, back on You');
      // on a phone (a sheet): the same
      await t.viewport(390, 844, true);
      await fresh(t, 'part=state&kind=empty');
      await t.eval(`__km.one('button', ${JSON.stringify(you)}).focus()`);
      await t.press('Enter');
      await t.find('dialog', /Test Admin/);
      await t.eval(`document.querySelector('.nb-you-signout').focus()`);
      await t.press('Tab');
      t.expect(!(await t.has('dialog', /Test Admin/)), 'on a phone, Tab past Sign out leaves the sheet open');
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-toast-keys', group: 'parts', features: [], timeout: 120,
    title: 'Toast by keyboard: Tab reaches Undo and ✕; Undo, ✕ or Escape close it and put focus back where it was',
    run: async (t) => {
      await fresh(t, 'part=toast');
      const back = 'Delete automation…';
      const toast = (o) => t.eval(`window.kmParts.ui.toast('Daily backup turned off.', ${JSON.stringify(o)}); 0`);
      await t.eval(`__km.one('button', ${JSON.stringify(back)}).focus()`);
      await toast({ action: 'Undo' });
      // Tab from where you are goes on through the page to the toast
      let n = 0;
      while (n++ < 20 && await t.eval('__km.name(document.activeElement)') !== 'Undo') await t.press('Tab');
      const u = await t.eval(RING);
      t.expect(u.name === 'Undo' && u.ring, 'Tab doesn\'t reach Undo with the ring: ' + JSON.stringify(u));
      // put the focus where it was, then into the toast
      await t.eval(`__km.one('button', ${JSON.stringify(back)}).focus(); document.querySelector('.nb-toast .nb-btn').focus(); 0`);
      await t.press('Enter');
      t.expect(!(await t.eval(`!!document.querySelector('.nb-toast')`)), 'Undo didn\'t close the toast');
      t.expect(await t.eval('__km.name(document.activeElement)') === back, 'after Undo focus is on “' + await t.eval('__km.name(document.activeElement)') + '”, not back where it was');
      // Escape inside it closes it, back where you were
      await toast({ action: 'Undo' });
      await t.eval(`__km.one('button', ${JSON.stringify(back)}).focus(); document.querySelector('.nb-toast .nb-toast-x').focus(); 0`);
      await t.press('Escape');
      t.expect(!(await t.eval(`!!document.querySelector('.nb-toast')`)), 'Escape doesn\'t close the toast');
      t.expect(await t.eval('__km.name(document.activeElement)') === back, 'after Escape focus is on “' + await t.eval('__km.name(document.activeElement)') + '”');
      // ✕ closes it, back where you were
      await toast({});
      await t.eval(`__km.one('button', ${JSON.stringify(back)}).focus(); document.querySelector('.nb-toast .nb-toast-x').focus(); 0`);
      await t.press('Enter');
      t.expect(await t.eval('__km.name(document.activeElement)') === back, 'after ✕ focus is on “' + await t.eval('__km.name(document.activeElement)') + '”');
    },
  },
  {
    id: 'kit-touch', group: 'parts', features: [], timeout: 240,
    title: 'Touch: a table\'s checkbox takes the whole box around it (a near miss checks it, never opens the row); ⋯ shows without pointing on any touch screen; every target on every part 24 px or more',
    run: async (t) => {
      // a tap 10 px under a row's checkbox, still in its cell: lands on the
      // checkbox (its label), never on the row. On a desktop a real click
      // checks it; under touch emulation every input event arrives twice in
      // this harness, so on a phone the tap is checked by where it lands.
      for (const [w, h, mobile, sel] of [[1440, 900, false, '.nb-table-t tbody .nb-check'], [390, 844, true, '.nb-table-li .nb-check']]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=table&kind=select');
        if (!mobile && await t.has('button', 'Not now')) await t.click('button', 'Not now');
        await t.sleep(600);
        const p = await t.eval(`(() => { const c = document.querySelector(${JSON.stringify(sel)}); const b = c.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2 + 10;
          const h = document.elementFromPoint(x, y); const l = c.closest('label'); return { x, y, lands: !!h && (h === c || (l && (h === l || l.contains(h)))), hit: h ? h.tagName + '.' + h.className : null }; })()`);
        t.expect(p.lands, `${w}: a tap 10 px under the checkbox lands on ${p.hit}, not on the checkbox`);
        if (!mobile) {
          await t.page.mouse(p.x, p.y);
          await t.sleep(400);
          const r = await t.eval(`({ checked: document.querySelector(${JSON.stringify(sel)}).checked, toast: (document.querySelector('.nb-toast') || {}).textContent || '' })`);
          t.expect(r.checked && !/Opened/.test(r.toast), `${w}: a click just under the checkbox ${r.toast ? 'opened the row' : 'did nothing'}: ` + JSON.stringify(r));
        }
        const box = await t.eval(`(() => { ${HIT} return __kmHit(document.querySelector(${JSON.stringify(sel)})); })()`);
        t.expect(box.w >= 24 && box.h >= 24, `${w}: the checkbox's target is ${box.w} × ${box.h} px`);
        // the box itself is where it was (§X.22: the first column on the content's edge)
        const at = await t.eval(`Math.round(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().left)`);
        t.expect(at === (mobile ? 16 : 24), `${w}: the checkbox moved to ${at} px`);
      }
      await t.viewport(1440, 900, false);
      // a touch screen with a mouse too (a touch laptop): ⋯ shows without
      // pointing. Headless Chrome can't pretend to be one (it ignores the
      // any-pointer feature), so this reads the rule: the stylesheet shows ⋯
      // for (any-pointer: coarse), not only for (hover: none)
      await fresh(t, 'part=table');
      const rule = await t.eval(`(() => {
        const out = [];
        for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; }
          for (const r of rs) if (r.media && /any-pointer: *coarse/.test(r.conditionText || r.media.mediaText))
            for (const x of r.cssRules) if (/nb-table-act/.test(x.selectorText) && x.style.visibility === 'visible') out.push(r.conditionText || r.media.mediaText); }
        return out;
      })()`);
      t.expect(rule.length > 0, 'on a touch laptop ⋯ shows only when pointed at: no (any-pointer: coarse) rule shows it');
      // and a touch tablet (touch only) shows it without pointing
      await t.viewport(1024, 768, true);
      await fresh(t, 'part=table');
      const v = await t.eval(`getComputedStyle(document.querySelector('.nb-table-t td.nb-table-act .nb-ib')).visibility`);
      t.expect(v === 'visible', 'on a touch tablet ⋯ shows only when pointed at: ' + v);
      await t.viewport(1440, 900, false);
      // every target on every part, desktop and phone
      for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=state&kind=empty');
        for (const hsh of ['part=state&kind=error', 'part=table&kind=select', 'part=toast&kind=undo', 'part=confirm', 'part=banner', 'part=side']) {
          await show(t, hsh);
          await t.eval('document.body.ui.details.set(true); 0');
          if (hsh === 'part=confirm') await t.click('button', 'Delete automation…');
          const small = await t.eval(SMALL);
          t.expect(!small.length, `${w} ${hsh}: targets under 24 px: ` + JSON.stringify(small));
        }
        await t.eval('document.body.ui.details.set(false); 0');
      }
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- kit-parts-2: fields, switches, side list, popovers, counts
  {
    id: 'kit-fields', group: 'parts', features: [], timeout: 240,
    title: 'Fields and checkbox rows: label above, 32 px field, its rule linked; errors linked and red-edged; the ring on click; words check the box; disabled says why; pictures at rest, pointed at and on the keyboard, 1440 / 1023 / 390',
    run: async (t) => {
      await fresh(t, 'part=field');
      const m = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const f = [...document.querySelectorAll('.nb-field')]; const a = f[0];
        const lab = a.querySelector('.nb-label'), inp = a.querySelector('.nb-input'), help = a.querySelector('.nb-help');
        const k = f[5].querySelector('.nb-input'), err = f[5].querySelector('.nb-field-err');
        return { h: r(inp).height, gap1: Math.round(r(inp).top - r(lab).bottom), gap2: Math.round(r(help).top - r(inp).bottom), forOk: lab.htmlFor === inp.id,
          described: (inp.getAttribute('aria-describedby') || '').split(' ').includes(help.id), labelLeft: Math.round(r(lab).left), inLeft: Math.round(r(inp).left),
          err: !!err && k.getAttribute('aria-invalid') === 'true' && (k.getAttribute('aria-describedby') || '').includes(err.id) && getComputedStyle(k).borderColor,
          errAfterRule: !!err && err.previousElementSibling && err.previousElementSibling.classList.contains('nb-help'),
          sel: f[2].querySelector('select.nb-input') && r(f[2].querySelector('select')).height, ta: r(f[3].querySelector('textarea')).height,
          dis: f[4].querySelector('.nb-input').disabled, ph: getComputedStyle(f[1].querySelector('.nb-input'), '::placeholder').color }; })()`);
      // Half-Light: HL-Design's fields, 36 px, 10 px from the label and to the rule, the words on the label's edge and the shape 14 px past
      if (HL_LOOK) {
        t.expect(m.h === 36 && m.sel === 36, 'Half-Light: fields aren\'t 36 px: ' + JSON.stringify(m));
        t.expect(m.gap1 === 10 && m.gap2 === 10, 'Half-Light: label, field and rule aren\'t 10 px apart: ' + JSON.stringify(m));
      } else {
        t.expect(m.h === 32 && m.sel === 32, 'fields aren\'t 32 px: ' + JSON.stringify(m));
        t.expect(m.gap1 === 4 && m.gap2 === 4, 'label, field and rule aren\'t 4 px apart: ' + JSON.stringify(m));
      }
      t.expect(m.forOk && m.described, 'the label or the rule isn\'t linked to the field: ' + JSON.stringify(m));
      t.expect(m.labelLeft === m.inLeft + (HL_LOOK ? 14 : 0), 'the label and the field don\'t share a left edge: ' + JSON.stringify(m));
      // Half-Light's mistake is a red glow, not an edge
      t.expect(HL_LOOK ? !!m.err : m.err === 'rgb(193, 90, 90)', 'the error isn\'t linked or red-edged: ' + JSON.stringify(m));
      t.expect(m.errAfterRule, 'the error isn\'t under the field\'s rule');
      t.expect(m.ta >= 32 && m.dis, 'text area or disabled field: ' + JSON.stringify(m));
      // a field you can't change (Alex, Q2): the label and the field at 45%, like buttons, checkboxes and switches; its reason stays readable
      const dz = await t.eval(`(() => { const f = document.querySelectorAll('.nb-field')[4]; const o = (e) => getComputedStyle(e).opacity;
        return { label: o(f.querySelector('.nb-label')), field: o(f.querySelector('.nb-input')), reason: o(f.querySelector('.nb-help')) }; })()`);
      t.expect(dz.label === '0.45' && dz.field === '0.45' && dz.reason === '1', 'a disabled field (label and field 0.45, reason 1): ' + JSON.stringify(dz));
      // a one-line text area is a field's 32 px, its 1 px edges included (Alex, Q5: 5 + 20 + 5)
      const ta1 = await t.eval(`(() => { const f = document.body.ui.field({ label: 'One line', type: 'textarea', rows: 1 }); document.querySelector('.km-col').appendChild(f);
        const h = f.input.getBoundingClientRect().height; f.remove(); return h; })()`);
      t.expect(ta1 === (HL_LOOK ? 36 : 32), 'a one-line text area is ' + ta1 + ' px, not a field\'s ' + (HL_LOOK ? 36 : 32));
      // a click on the words puts the cursor in the field, with the ring (fields keep it on click)
      await t.clickText('Short name', { exact: true });
      const r1 = await t.eval(RING);
      t.expect(r1.name === 'Short name' && r1.ring, 'a click on the label: ' + JSON.stringify(r1));
      // the ⓘ shows with Show details, after the label
      t.expect(!(await t.has('button', 'About Folder')), 'Folder\'s ⓘ shows with Show details off');
      await t.eval('document.body.ui.details.set(true); 0');
      await t.find('button', 'About Folder');
      await t.click('button', 'About Folder');
      await t.see('automations.backup.folder');
      await t.press('Escape');
      await t.eval('document.body.ui.details.set(false); 0');
      // checkbox rows: the words check it, Space checks it, disabled doesn't
      const ck = (n) => t.eval(`__km.one('checkbox', ${JSON.stringify(n)}).checked`);
      await t.clickText('Delete the recordings too', { exact: true });
      t.expect(await ck('Delete the recordings too'), 'a click on the words doesn\'t check the box');
      await t.eval(`__km.one('checkbox', 'Delete the recordings too').focus()`);
      await t.press(' ');
      t.expect(!(await ck('Delete the recordings too')), 'Space doesn\'t uncheck the box');
      const r2 = await t.eval(RING);
      t.expect(r2.ring && r2.w === 16, 'the box\'s keyboard ring: ' + JSON.stringify(r2));
      await t.clickText('Keep a copy on Kitchen Pi', { exact: true });
      t.expect(!(await ck('Keep a copy on Kitchen Pi')), 'a disabled box checked');
      const g = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const l = [...document.querySelectorAll('.nb-check-l')]; const box = l[0].querySelector('.nb-check'), words = l[0].querySelector('span');
        const long = l[6], lw = long.querySelector('span'), rg = document.createRange(); rg.selectNodeContents(lw); const lines = [...rg.getClientRects()];
        const dis = document.querySelectorAll('.nb-check-l')[2]; const h = dis.nextElementSibling;
        return { row: Math.round(r(l[0]).height), gap: Math.round(r(words).left - r(box).right), center: Math.abs((r(box).top + 8) - (r(words).top + 10)),
          wrapLeft: lines.length > 1 ? Math.round(lines[lines.length - 1].left - lines[0].left) : null, op: getComputedStyle(dis).opacity,
          help: h && h.classList.contains('nb-help') ? (() => { const q = document.createRange(); q.selectNodeContents(h); return Math.round(q.getClientRects()[0].left - r(dis).left); })() : null,
          described: (dis.querySelector('input').getAttribute('aria-describedby') || '') === (h && h.id),
          legend: getComputedStyle(document.querySelector('fieldset.nb-checks legend')).fontSize }; })()`);
      t.expect(g.row === 32 && g.gap === 8 && g.center <= 1, 'the checkbox row: ' + JSON.stringify(g));
      t.expect(g.wrapLeft === 0, 'a wrapped label doesn\'t run on under its own first word: ' + JSON.stringify(g));
      t.expect(g.op === '0.45' && g.help === 24 && g.described, 'the disabled row or its help line: ' + JSON.stringify(g));
      // pictures: at rest, pointed at, on the keyboard, at three widths
      for (const [w, h, mobile] of [[1440, 900, false], [1023, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=field');
        if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
        await t.shot('fields-' + w, { full: true });
        await t.hover('checkbox', 'Delete the recordings too');
        await t.shot('fields-hover-' + w, { full: true });
        await t.eval(`__km.one('textbox', 'Folder').focus(); 0`);
        await t.shot('fields-focus-' + w, { full: true, keepFocus: true });
        await t.eval(`__km.one('textbox', 'Keep for').focus(); 0`);
        await t.press('Tab');
        await t.shot('fields-check-focus-' + w, { full: true, keepFocus: true });
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-switch', group: 'parts', features: [], timeout: 240,
    title: 'Switch: one look, 40 × 32 target; click, Space and Enter flip it and it acts at once; disabled does nothing and says why; a failed save flips back and says why; in a settings row the track ends on the row\'s edge',
    run: async (t) => {
      await fresh(t, 'part=sw');
      const st = (n) => t.eval(`__km.one('switch', ${JSON.stringify(n)}).getAttribute('aria-checked')`);
      await t.find('switch', 'Motion alerts');
      t.expect(await st('Motion alerts') === 'false' && await st('Active') === 'true', 'the switches don\'t start as drawn');
      await t.click('switch', 'Motion alerts');
      t.expect(await st('Motion alerts') === 'true', 'a click doesn\'t flip it');
      await t.eval(`__km.one('switch', 'Motion alerts').focus()`);
      await t.press(' ');
      t.expect(await st('Motion alerts') === 'false', 'Space doesn\'t flip it');
      await t.press('Enter');
      t.expect(await st('Motion alerts') === 'true', 'Enter doesn\'t flip it');
      const ring = await t.eval(RING);
      t.expect(ring.ring && ring.h === 32 && ring.w >= 40, 'the switch\'s ring or target: ' + JSON.stringify(ring));
      t.expect(JSON.stringify(await t.eval('window.kmParts.changes')) === '[true,false,true]', 'onChange didn\'t run on each flip: ' + JSON.stringify(await t.eval('window.kmParts.changes')));
      // disabled: nothing happens, the reason is on screen and linked
      await t.click('switch', 'Record sound');
      t.expect(await st('Record sound') === 'false', 'a disabled switch flipped');
      const d = await t.eval(`(() => { const b = __km.one('switch', 'Record sound'); const id = b.getAttribute('aria-describedby'); const h = id && document.getElementById(id);
        return { reason: h && h.textContent, color: getComputedStyle(b).color, dis: b.getAttribute('aria-disabled') }; })()`);
      t.expect(d.reason === 'This camera has no microphone.' && d.dis === 'true', 'a disabled switch doesn\'t say why: ' + JSON.stringify(d));
      // a failed save: back where it was, and why
      await t.click('switch', 'Back up at night');
      await t.sleep(400);
      const f = await t.eval(`(() => { const b = __km.one('switch', 'Back up at night'); const id = (b.getAttribute('aria-describedby') || '').split(' ').pop(); const e = id && document.getElementById(id);
        return { on: b.getAttribute('aria-checked'), msg: e && e.textContent, role: e && e.getAttribute('role'), color: e && getComputedStyle(e).color }; })()`);
      t.expect(f.on === 'false' && /didn’t answer/.test(f.msg || '') && f.role === 'alert', 'a failed save: ' + JSON.stringify(f));
      // no words: named by its row
      await t.find('switch', 'Daily backup');
      // the parts: track 28 × 16, a 10 px knob; in a settings row the track's right edge is the row's
      const g = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const b = __km.one('switch', 'Active'), i = b.querySelector('i'), k = getComputedStyle(i, '::after');
        const row = document.querySelector('.nb-setrow');
        return { track: [Math.round(r(i).width), Math.round(r(i).height)], knob: k.width, gap: Math.round(r(b.querySelector('span')).left - r(i).right),
          rowH: Math.round(r(row).height), rowName: __km.name(row.querySelector('.nb-sw')) }; })()`);
      t.expect(g.track.join() === '28,16' && g.knob === '10px' && g.gap === 8, 'the switch\'s parts: ' + JSON.stringify(g));
      t.expect(g.rowH === 40 && g.rowName === 'Motion alerts', 'the settings row: ' + JSON.stringify(g));
      const edge = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const row = document.querySelector('.nb-setrow'); return Math.round(r(row).right - r(row.querySelector('.nb-sw i')).right); })()`);
      t.expect(edge === 0, 'in a settings row the track ends ' + edge + ' px from the row\'s edge, not on it');
      // on its own (Alex, Q3): the track on the content's edge, lined up with the heading and with its own reason line
      const solo = await t.eval(`(() => { const L = (e) => Math.round(e.getBoundingClientRect().left); const words = (el) => { const g = document.createRange(); g.selectNodeContents(el); return Math.round(g.getClientRects()[0].left); };
        const a = __km.one('switch', 'Active'), d = __km.one('switch', 'Record sound'), why = document.getElementById(d.getAttribute('aria-describedby'));
        return { heading: words(document.querySelector('.nb-ph h2')), track: L(a.querySelector('i')), disabledTrack: L(d.querySelector('i')), reason: words(why) }; })()`);
      t.expect(solo.track === solo.heading && solo.disabledTrack === solo.heading && solo.reason === solo.heading, 'a switch on its own isn\'t on the content\'s edge: ' + JSON.stringify(solo));
      // the knob on the on track is the dark --on-accent (§X.11, Alex's Q7 B): the kit's switch, the header's Show details, the You menu's
      await t.eval('document.body.ui.details.set(true); 0');
      await t.sleep(300);
      const knob = await t.eval(`(() => { const k = (b) => b ? getComputedStyle(b.querySelector('i'), '::after').backgroundColor : null;
        const y = document.createElement('button'); y.className = 'nb-you-sw2'; y.setAttribute('aria-checked', 'true'); y.innerHTML = '<i></i>'; document.body.appendChild(y);
        const you = k(y); y.remove();
        return { sw: k(__km.one('switch', 'Active')), header: k(document.querySelector('.nb-hdr-sw[aria-checked="true"]')), you }; })()`);
      await t.eval('document.body.ui.details.set(false); 0');
      t.expect(knob.sw === 'rgb(26, 20, 8)' && knob.header === 'rgb(26, 20, 8)' && knob.you === 'rgb(26, 20, 8)', 'the on knob isn\'t --on-accent everywhere: ' + JSON.stringify(knob));
      for (const [w, h, mobile] of [[1440, 900, false], [1023, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=sw');
        if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
        await t.shot('switch-' + w);
        await t.hover('switch', 'Motion alerts');
        await t.shot('switch-hover-' + w);
        await t.eval(`__km.one('switch', 'Motion alerts').focus(); 0`);
        await t.press('Tab');
        await t.shot('switch-focus-' + w, { keepFocus: true });
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-side', group: 'parts', features: [], timeout: 240,
    title: 'Side list: 280 px, 40 px rows on one 16 px left line, the picked row\'s amber bar; Tab, Enter and the ⋯ menu by keyboard; ⋯ replaces the time when pointed at and on focus; on touch the time, then ⋯; the ⋯ menu --panel-2; the whole width on phones',
    run: async (t) => {
      await fresh(t, 'part=sidelist');
      const m = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const nav = document.querySelector('.nb-side'); const rows = [...nav.querySelectorAll('.nb-row')];
        const words = (el) => { const g = document.createRange(); g.selectNodeContents(el); return g.getClientRects()[0].left; };
        const t0 = rows[1].querySelector('.nb-row-t'), lab = nav.querySelector('.nb-mlabel');
        return { w: Math.round(r(nav).width), h: rows.map((x) => Math.round(r(x).height)), title: Math.round(words(t0) - r(nav).left), label: Math.round(words(lab) - r(nav).left),
          bar: getComputedStyle(rows[0]).borderLeftColor, picked: rows[0].querySelector('.nb-row-b').getAttribute('aria-current'), bg: getComputedStyle(rows[0]).backgroundColor,
          more: getComputedStyle(rows[1].querySelector('.nb-row-more')).display, time: getComputedStyle(rows[1].querySelector('.nb-row-tm')).display, line: getComputedStyle(nav).borderRightColor }; })()`);
      t.expect(m.w === 280 && m.h.every((x) => x === 40), 'width or rows: ' + JSON.stringify(m));
      // Graphite: labels and words 16 px in, the picked row --panel-2 with a 2 px amber bar;
      // Half-Light (step 2): rows 8 px in, labels and words 22 px in (8 + 14), the picked row no shape at rest
      const edge = HL_LOOK ? 22 : 16;
      t.expect(m.label === edge, 'section labels don\'t start ' + edge + ' px in: ' + JSON.stringify(m));
      t.expect(m.picked === 'true' && (HL_LOOK ? m.bg === 'rgba(0, 0, 0, 0)' : m.bar === 'rgb(240, 166, 60)'), 'the picked row: ' + JSON.stringify(m));
      // a screen you can't point with (this headless browser says (hover: none)) always shows ⋯; one you can shows the time until you point
      const touchy = await t.eval(`matchMedia('(hover: none), (any-pointer: coarse)').matches`);
      // on a touch screen both stay, the time then ⋯ (Alex, Q4)
      t.expect(touchy ? m.more !== 'none' && m.time !== 'none' : m.more === 'none' && m.time !== 'none', 'a row\'s ⋯ and time (touch: ' + touchy + '): ' + JSON.stringify(m));
      const hoverRule = await t.eval(`[...document.styleSheets].some((sh) => { try { return [...sh.cssRules].some((r) => /nb-row-acts:hover \\.nb-row-more/.test(r.selectorText || '') && /nb-row-acts:focus-within/.test(r.selectorText || '')); } catch (e) { return false; } })`);
      t.expect(hoverRule, 'no rule shows ⋯ on pointing and on keyboard focus');
      // a row's words start 16 px in, under the section label (the dot comes first when there is one)
      const nodot = await t.eval(`(() => { const nav = document.querySelector('.nb-side'); const r = [...nav.querySelectorAll('.nb-row')].find((x) => !x.querySelector('.nb-dot'));
        const g = document.createRange(); g.selectNodeContents(r.querySelector('.nb-row-t')); return Math.round(g.getClientRects()[0].left - nav.getBoundingClientRect().left); })()`);
      t.expect(nodot === edge, 'a row\'s words start ' + nodot + ' px in, not ' + edge);
      // pointing: ⋯ replaces the time
      const hp = await t.eval(`__km.point(document.querySelectorAll('.nb-row-b')[1])`);
      await t.page.hover(hp.x, hp.y);
      await t.sleep(400);
      const hv = await t.eval(`(() => { const r = document.querySelectorAll('.nb-row')[1]; return [getComputedStyle(r.querySelector('.nb-row-more')).display, getComputedStyle(r.querySelector('.nb-row-tm')).display, getComputedStyle(r).backgroundColor]; })()`);
      t.expect(hv[0] !== 'none' && (touchy ? hv[1] !== 'none' : hv[1] === 'none'), 'pointing at a row: ⋯ and the time (touch: ' + touchy + '): ' + hv);
      await t.shot('side-hover-1440');
      // keyboard: search, then each row and (once you're on it) its ⋯
      await t.eval(`document.querySelector('.nb-side-find input').focus()`);
      await t.press('Tab');
      const k1 = await t.eval(RING);
      t.expect(/^Marc/.test(k1.name) && k1.ring === false, 'Tab from the search: ' + JSON.stringify(k1));
      const rowRing = await t.eval(`(() => { const r = document.activeElement.closest('.nb-row'), c = getComputedStyle(r); return c.outlineStyle + ' ' + c.outlineWidth + ' ' + c.outlineColor + ' ' + c.outlineOffset; })()`);
      t.expect(rowRing === 'solid 2px rgb(240, 166, 60) -2px', 'the row\'s keyboard ring isn\'t inside the row: ' + rowRing);
      await t.press('Tab');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'More for Marc', 'Tab from a row doesn\'t go to its ⋯: ' + await t.eval('__km.name(document.activeElement)'));
      await t.press('Tab');
      await t.press('Enter');
      t.expect(await t.eval('window.kmParts.picked') === 'kp' && await t.eval(`document.querySelectorAll('.nb-row')[1].classList.contains('on')`), 'Enter on a row doesn\'t pick it');
      await t.press('Tab');
      await t.press('Enter');
      await t.until(() => t.eval('!!document.querySelector(".nb-tmenu")'), 'the ⋯ menu', 5000);
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Rename', 'the ⋯ menu doesn\'t start on its first item');
      // its look (Alex, Q8): --panel-2, --panel-3 under the pointer, the Design System page's Menu card
      const mi = await t.eval(`__km.point(document.querySelectorAll('.nb-tmenu-i')[1])`);
      await t.page.hover(mi.x, mi.y);
      await t.sleep(300);
      const look = await t.eval(`(() => { const m = document.querySelector('.nb-tmenu'), i = m.querySelectorAll('.nb-tmenu-i'); return [getComputedStyle(m).backgroundColor, getComputedStyle(i[1]).backgroundColor]; })()`);
      t.expect(look[0] === 'rgb(38, 44, 51)' && look[1] === 'rgb(45, 52, 60)', 'the ⋯ menu isn\'t --panel-2 with --panel-3 under the pointer: ' + look);
      await t.press('Escape');
      t.expect(await t.eval('__km.name(document.activeElement)') === 'More for Kitchen Pi', 'Escape doesn\'t go back to ⋯');
      await t.press('Enter');
      await t.press('Enter');
      t.expect(await t.eval('window.kmParts.renamed') === 'kp', 'the menu\'s item didn\'t run');
      // the search on top
      t.expect(await t.has('searchbox', 'Search chats') || await t.has('textbox', 'Search chats'), 'no search on top of the list');
      // touch: ⋯ always there; phones: the list is the page
      await t.viewport(1024, 768, true);
      await fresh(t, 'part=sidelist');
      const tch = await t.eval(`(() => { const r = document.querySelectorAll('.nb-row')[1], tm = r.querySelector('.nb-row-tm'), mo = r.querySelector('.nb-row-more');
        return { more: getComputedStyle(mo).display, time: getComputedStyle(tm).display, after: Math.round(mo.getBoundingClientRect().left - tm.getBoundingClientRect().right) }; })()`);
      t.expect(tch.more !== 'none' && tch.time !== 'none' && tch.after >= 0, 'on a touch screen the time, then ⋯: ' + JSON.stringify(tch));
      await t.viewport(1440, 900, false);
      for (const [w, h, mobile] of [[1440, 900, false], [1023, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=sidelist');
        if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
        if (mobile) {
          const pw = await t.eval(`Math.round(document.querySelector('.nb-side').getBoundingClientRect().width)`);
          t.expect(pw === 390, 'on a phone the list is ' + pw + ' px, not the whole width');
        }
        await t.shot('side-' + w);
        await t.eval(`document.querySelectorAll('.nb-row-b')[1].focus(); 0`);
        await t.press('Tab');
        await t.press('Tab');
        await t.shot('side-focus-' + w, { keepFocus: true });
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-pop', group: 'parts', features: [], timeout: 300,
    title: 'Popover and drawer: under the button / on the right below the header; one at a time; Escape, ✕ and Cancel close and go back; Tab past the end goes on from the button; a sheet with the scrim on phones',
    run: async (t) => {
      await fresh(t, 'part=pop');
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await t.click('button', 'Camera settings');
      await t.find('dialog', 'Camera settings');
      const p = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const b = __km.one('button', 'Camera settings'), d = document.querySelector('.nb-pop');
        return { top: Math.round(r(d).top - r(b).bottom), left: Math.round(r(d).left - r(b).left), w: Math.round(r(d).width), focus: __km.name(document.activeElement),
          exp: b.getAttribute('aria-expanded'), head: Math.round(r(d.querySelector('.nb-pop-h')).height), shadow: getComputedStyle(d).boxShadow !== 'none',
          foot: [...d.querySelectorAll('.nb-foot .nb-btn')].map((x) => x.textContent).join(',') }; })()`);
      t.expect(p.top === 4 && p.left === 0 && p.w === 344, 'the popover isn\'t under its button, 344 px (Alex, Q5): ' + JSON.stringify(p));
      t.expect(p.focus === 'Name' && p.exp === 'true' && p.head === 48 && p.shadow && p.foot === 'Cancel,Save', 'the popover: ' + JSON.stringify(p));
      await t.shot('pop-1440');
      await t.press('Escape');
      t.expect(!(await t.has('dialog', 'Camera settings')) && await t.eval('__km.name(document.activeElement)') === 'Camera settings', 'Escape doesn\'t close it, back on its button');
      // the same button again closes it; ✕ and Cancel close it, back on the button
      await t.click('button', 'Camera settings');
      await t.click('button', 'Camera settings');
      t.expect(!(await t.has('dialog', 'Camera settings')), 'its button again doesn\'t close it');
      for (const closer of ['Close', 'Cancel']) {
        await t.click('button', 'Camera settings');
        await t.click('button', closer);
        t.expect(!(await t.has('dialog', 'Camera settings')) && await t.eval('__km.name(document.activeElement)') === 'Camera settings', closer + ' doesn\'t close it, back on its button');
      }
      await t.click('button', 'Camera settings');
      await t.click('button', 'Save');
      t.expect((await t.eval('window.kmParts.log')).includes('saved'), 'Save didn\'t run');
      // Tab past Save: closed, and on to what follows its button (Sort)
      await t.eval(`__km.one('button', 'Camera settings').focus()`);
      await t.press('Enter');
      await t.find('dialog', 'Camera settings');
      await t.eval(`__km.one('button', 'Save').focus()`);
      await t.press('Tab');
      t.expect(!(await t.has('dialog', 'Camera settings')) && await t.eval('__km.name(document.activeElement)') === 'Sort', 'Tab past Save: ' + await t.eval('__km.name(document.activeElement)'));
      // with no footer it applies at once and a click outside closes it
      await t.click('button', 'Sort');
      await t.find('dialog', 'Sort');
      t.expect(!(await t.eval(`!!document.querySelector('.nb-pop .nb-foot')`)), 'a popover that applies at once has a footer');
      await t.shot('pop-sort-1440');
      await t.click('heading', 'Popovers and drawers');
      t.expect(!(await t.has('dialog', 'Sort')), 'a click outside doesn\'t close the popover');
      // one at a time
      await t.click('button', 'Camera settings');
      await t.click('button', 'Edit user…', { force: true });
      t.expect(!(await t.has('dialog', 'Camera settings')) && await t.has('dialog', 'Edit user'), 'two open at once');
      const d = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const d = document.querySelector('.nb-drawer'), h = document.querySelector('.nb-hdr');
        return { top: Math.round(r(d).top - r(h).bottom), right: Math.round(innerWidth - r(d).right), bottom: Math.round(innerHeight - r(d).bottom), w: Math.round(r(d).width),
          shadow: getComputedStyle(d).boxShadow, focus: __km.name(document.activeElement), scrim: !!document.querySelector('.nb-pop-scrim:not([hidden])') }; })()`);
      t.expect(d.top === 0 && d.right === 0 && d.bottom === 0 && d.w === 420 && d.focus === 'Name' && !d.scrim, 'the drawer: ' + JSON.stringify(d));
      await t.shot('drawer-1440');
      // non-modal: the page beside it still works, the drawer stays
      await t.click('button', 'After');
      t.expect((await t.eval('window.kmParts.log')).includes('after') && await t.has('dialog', 'Edit user'), 'the page beside the drawer doesn\'t work, or the drawer closed');
      // Tab past its last control: on from what opened it, the drawer stays open
      await t.eval(`[...document.querySelectorAll('.nb-drawer .nb-foot .nb-btn')].pop().focus()`);
      await t.press('Tab');
      t.expect(await t.has('dialog', 'Edit user') && await t.eval('__km.name(document.activeElement)') === 'After', 'Tab past the drawer\'s Save: ' + await t.eval('__km.name(document.activeElement)'));
      await t.eval(`document.querySelector('.nb-drawer .nb-input').focus()`);
      await t.press('Escape');
      t.expect(!(await t.has('dialog', 'Edit user')) && await t.eval('__km.name(document.activeElement)') === 'Edit user…', 'Escape doesn\'t close the drawer, back on Edit user…');
      // 1023 and phones: a sheet from the bottom, the scrim behind
      for (const [w, h, mobile] of [[1023, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        for (const k of ['pop', 'drawer']) {
          await fresh(t, 'part=pop&kind=' + k);
          await t.find('dialog', k === 'pop' ? 'Camera settings' : 'Edit user');
          const s = await t.eval(`(() => { const d = document.querySelector('.nb-pop, .nb-drawer'), b = d.getBoundingClientRect();
            return { sheet: d.classList.contains('nb-sheet'), left: Math.round(b.left), right: Math.round(innerWidth - b.right), bottom: Math.round(innerHeight - b.bottom), scrim: !!document.querySelector('.nb-pop-scrim:not([hidden])') }; })()`);
          if (mobile) t.expect(s.sheet && s.left === 0 && s.right === 0 && s.bottom === 0 && s.scrim, `${k} on a phone isn't a sheet: ` + JSON.stringify(s));
          else t.expect(!s.sheet && !s.scrim, `${k} at ${w} is a sheet: ` + JSON.stringify(s));
          await t.shot(k + '-' + w);
        }
        if (mobile) {
          await t.press('Escape');
          t.expect(!(await t.has('dialog', 'Edit user')), 'Escape doesn\'t close the sheet');
        }
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-count', group: 'parts', features: [], timeout: 120,
    title: 'Counts: 18 px tall, at least as wide, 11/500 tabular figures; red is red text on a red tint with a red edge, never white on red',
    run: async (t) => {
      await fresh(t, 'part=count');
      const c = await t.eval(`[...document.querySelectorAll('.nb-count')].map((e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return { h: Math.round(b.height), w: Math.round(b.width), f: s.fontSize + ' ' + s.fontWeight, num: s.fontVariantNumeric, color: s.color, edge: s.borderTopColor }; })`);
      // Half-Light: a small lit number, 14 px, no ring
      t.expect(c.length === 3 && c.every((x) => x.h === 18 && (HL_LOOK ? x.f === '14px 500' : x.w >= 18 && x.f === '11px 500') && x.num === 'tabular-nums'), 'counts: ' + JSON.stringify(c));
      t.expect(c[2].color === 'rgb(224, 133, 133)' && c[2].edge !== c[0].edge, 'the red count: ' + JSON.stringify(c[2]));
      for (const [w, h, mobile] of [[1440, 900, false], [1023, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=count');
        if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
        await t.shot('count-' + w);
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-parts2-touch', group: 'parts', features: [], timeout: 240,
    title: 'Touch and targets on the new parts: every target 24 px or more on desktop and phone; the side list\'s ⋯ shows on any touch screen (any-pointer: coarse)',
    run: async (t) => {
      for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=field');
        for (const hsh of ['part=field', 'part=sw', 'part=sidelist', 'part=pop&kind=pop', 'part=pop&kind=drawer', 'part=count']) {
          await fresh(t, hsh);
          await t.eval('document.body.ui.details.set(true); 0');
          const small = await t.eval(SMALL);
          t.expect(!small.length, `${w} ${hsh}: targets under 24 px: ` + JSON.stringify(small));
        }
        await t.eval('document.body.ui.details.set(false); 0');
      }
      await t.viewport(1440, 900, false);
      await fresh(t, 'part=sidelist');
      const rule = await t.eval(`(() => {
        const out = [];
        for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; }
          for (const r of rs) if (r.media && /any-pointer: *coarse/.test(r.conditionText || r.media.mediaText))
            for (const x of r.cssRules) if (/nb-row-more/.test(x.selectorText) && x.style.display && x.style.display !== 'none') out.push(x.selectorText); }
        return out;
      })()`);
      t.expect(rule.length > 0, 'on a touch laptop the side list\'s ⋯ shows only when pointed at: no (any-pointer: coarse) rule shows it');
    },
  },

  // ---------------------------------------------------------------- the room and the regions (kit v1 Gate 1)
  {
    id: 'kit-regions', group: 'parts', features: [], timeout: 120,
    title: 'Regions: the page frame has left, center and right; center is the page as it was, left and right are empty and take no space',
    run: async (t) => {
      for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=state&kind=empty');
        const r = await t.eval(`(() => {
          const ui = document.body.ui, f = document.querySelector('.nb-frame');
          const g = ui.regions ? ui.regions() : null;
          const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width), e.getClientRects().length]; };
          return { v: ui.version, frame: f && getComputedStyle(f).display, names: g && Object.keys(g).join(','),
            left: g && box(g.left), right: g && box(g.right), center: g && box(g.center), main: g && g.center && g.center.tagName,
            leftHidden: g && g.left && g.left.hidden, rightHidden: g && g.right && g.right.hidden,
            edge: Math.round(document.querySelector('.km-page .nb-ph h2').getBoundingClientRect().left) };
        })()`);
        t.expect(r.v >= 3, 'ui.version is ' + r.v);
        t.expect(r.frame === 'contents' && r.names === 'left,center,right' && r.main === 'MAIN', `${w}: the frame: ` + JSON.stringify(r));
        t.expect(r.leftHidden && r.rightHidden && r.left[2] === 0 && r.right[2] === 0, `${w}: left or right takes space: ` + JSON.stringify(r));
        t.expect(r.center[0] === 0 && r.center[1] === w && r.edge === (mobile ? 16 : 24), `${w}: the center isn't the whole page: ` + JSON.stringify(r));
        await t.shot('regions-' + w);
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-looks', group: 'parts', features: [], timeout: 480,
    title: 'The kit-parts-2 parts in both looks at 1440 and 390 (fields, switches, the side list and its ⋯ menu, a popover, a drawer, counts); in Half-Light they take its look: a line under fields, glass that floats, a side list with no panel, a lit switch and checkbox, a glowing red count',
    run: async (t) => {
      // pictures first (they compare with the same pictures on the other side), checks at the end
      const hl = {}, gr = {};
      const notNow = async () => { if (await t.has('button', 'Not now')) await t.click('button', 'Not now'); };
      const theme = (id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=count');
          await theme(look);
          for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
            await t.viewport(w, h, mobile);
            const tag = look + '-' + w, m = look === 'half-light' && w === 1440 ? hl : look === 'graphite' && w === 1440 ? gr : null;
            await fresh(t, 'part=field');
            await notNow();
            await t.shot('looks-fields-' + tag, { full: true });
            if (m) m.field = await t.eval(`(() => { const i = document.querySelector('.nb-field .nb-input'), c = getComputedStyle(i); return { edge: c.borderTopColor, line: c.backgroundImage.startsWith('linear-gradient'), theme: document.documentElement.getAttribute('data-theme') }; })()`);
            await fresh(t, 'part=sw');
            await t.shot('looks-switch-' + tag);
            if (m) m.sw = await t.eval(`(() => { const i = __km.one('switch', 'Active').querySelector('i'); const k = getComputedStyle(i, '::after'); return { glow: getComputedStyle(i).boxShadow !== 'none', knob: k.backgroundColor, light: k.backgroundImage }; })()`);
            await fresh(t, 'part=sidelist');
            await t.shot('looks-side-' + tag);
            if (m) m.side = await t.eval(`(() => { const nav = document.querySelector('.nb-side'), on = nav.querySelector('.nb-row.on'), t0 = nav.querySelectorAll('.nb-row-t')[1];
              const g = document.createRange(); g.selectNodeContents(t0);
              return { bg: getComputedStyle(nav).backgroundColor, line: getComputedStyle(nav).borderRightColor, bar: getComputedStyle(on).borderLeftColor, words: Math.round(g.getClientRects()[0].left - nav.getBoundingClientRect().left) }; })()`);
            // its ⋯ menu, the second item under the pointer
            await t.eval(`document.querySelectorAll('.nb-row-more')[1].click(); 0`);
            await t.until(() => t.eval('!!document.querySelector(".nb-tmenu")'), 'the ⋯ menu', 5000);
            const mi = await t.eval(`__km.point(document.querySelectorAll('.nb-tmenu-i')[1])`);
            await t.page.hover(mi.x, mi.y);
            await t.sleep(300);
            await t.shot('looks-menu-' + tag);
            // opened by their buttons, once the header is drawn (a drawer sits under it)
            await fresh(t, 'part=pop');
            await notNow();
            await t.click('button', 'Camera settings');
            await t.find('dialog', 'Camera settings');
            await t.shot('looks-pop-' + tag);
            if (m) m.pop = await t.eval(`(() => { const d = document.querySelector('.nb-pop'), c = getComputedStyle(d); return { w: Math.round(d.getBoundingClientRect().width), blur: c.backdropFilter }; })()`);
            await t.press('Escape');
            await t.click('button', 'Edit user…');
            await t.find('dialog', 'Edit user');
            await t.shot('looks-drawer-' + tag);
            if (m) m.drawer = await t.eval(`(() => { const r = (e) => e.getBoundingClientRect(); const d = document.querySelector('.nb-drawer'), h = document.querySelector('.nb-hdr');
              return { top: Math.round(r(d).top - r(h).bottom), right: Math.round(innerWidth - r(d).right), bottom: Math.round(innerHeight - r(d).bottom), blur: getComputedStyle(d).backdropFilter }; })()`);
            await fresh(t, 'part=count');
            await t.shot('looks-counts-' + tag);
            if (m) m.count = await t.eval(`(() => { const c = document.querySelectorAll('.nb-count'); const s = (e) => getComputedStyle(e); return { bg: s(c[0]).backgroundColor, ring: s(c[0]).borderTopWidth, red: s(c[2]).boxShadow !== 'none' || s(c[2]).textShadow !== 'none' }; })()`);
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=count');
        await theme('graphite');
      }
      const clear = 'rgba(0, 0, 0, 0)';
      // Graphite: the kit's own look (the picks), nothing of Half-Light's
      t.expect(gr.field && gr.field.edge === 'rgb(51, 59, 68)' && !gr.field.line && gr.field.theme !== 'half-light', 'Graphite fields: ' + JSON.stringify(gr.field));
      t.expect(gr.side && gr.side.bg === 'rgb(31, 36, 42)' && gr.side.bar === 'rgb(240, 166, 60)', 'Graphite side list: ' + JSON.stringify(gr.side));
      t.expect(gr.drawer && gr.drawer.top === 0 && gr.drawer.right === 0 && gr.drawer.bottom === 0, 'Graphite drawer: ' + JSON.stringify(gr.drawer));
      // Half-Light: its look on the new parts
      t.expect(hl.field && hl.field.theme === 'half-light' && hl.field.edge === clear && hl.field.line, 'Half-Light fields (no box, a line under): ' + JSON.stringify(hl.field));
      // HL-Design's knob is light itself, a white gradient (half-light.html's switch)
      t.expect(hl.sw && hl.sw.glow && /^linear-gradient\(rgb\(255, 255, 255\)/.test(hl.sw.light || ''), 'Half-Light switch (lit when on, its light knob): ' + JSON.stringify(hl.sw));
      // HL-Design's left part: rows 8 px in from the list's sides, their words 14 px in: 22 from its edge,
      // 6 px further in than Graphite's 16 (both before the row's icon)
      t.expect(hl.side && hl.side.bg === clear && hl.side.line === clear && hl.side.bar === clear && gr.side && hl.side.words === gr.side.words + 6, 'Half-Light side list (no panel, no line, no amber bar, the words 6 px further in than Graphite\'s, as HL-Design has them): ' + JSON.stringify([hl.side, gr.side && gr.side.words]));
      t.expect(hl.pop && hl.pop.w === 344 && hl.pop.blur === 'blur(14px) saturate(1.6)', 'Half-Light popover (glass): ' + JSON.stringify(hl.pop));
      // the mockup's drawer: 4 px under the header, 12 px from the side and bottom (HL-Design .gp.nb-drawer)
      t.expect(hl.drawer && hl.drawer.top === 4 && hl.drawer.right === 12 && hl.drawer.bottom === 12 && hl.drawer.blur === 'blur(14px) saturate(1.6)', 'Half-Light drawer (glass, 4 px under the header, 12 px in): ' + JSON.stringify(hl.drawer));
      t.expect(hl.count && hl.count.bg === clear && hl.count.ring === '0px' && hl.count.red, 'Half-Light counts (a lit number, no ring; the red one glows): ' + JSON.stringify(hl.count));
    },
  },
  {
    id: 'kit-room', group: 'parts', features: [], timeout: 120,
    title: 'Room color: --room is the app\'s kit metadata room, else its icon\'s color; Graphite doesn\'t use it and asks nothing for it',
    run: async (t) => {
      const room = `(() => ({ token: getComputedStyle(document.documentElement).getPropertyValue('--room').trim().toLowerCase(),
        set: document.documentElement.style.getPropertyValue('--room'), api: document.body.ui.room ? document.body.ui.room.current() : null }))()`;
      // Graphite: the token's default, nothing set on the page, no lookup
      await fresh(t, 'part=state&kind=empty');
      const g = await t.eval(room);
      t.expect(g.token === '#d8dee6' && !g.set, 'in Graphite: ' + JSON.stringify(g));
      // Half-Light: KM Parts' metadata says rose
      await t.eval(`new Promise((ok) => document.body.ui.theme.set('half-light', ok))`);
      await fresh(t, 'part=state&kind=empty');
      await t.until(async () => (await t.eval(room)).token === '#d96ba0', 'KM Parts\' room from its kit metadata', 8000).catch(() => null);
      const h = await t.eval(room);
      t.expect(h.token === '#d96ba0' && h.api === '#d96ba0', 'KM Parts in Half-Light: ' + JSON.stringify(h));
      // Applications ships no room: its icon's color
      await t.open('/app/index.html');
      await t.until(async () => (await t.eval(room)).token === '#56a3d9', 'Applications\' room from its icon', 8000).catch(() => null);
      const a = await t.eval(room);
      t.expect(a.token === '#56a3d9', 'Applications in Half-Light: ' + JSON.stringify(a));
      await t.eval(`new Promise((ok) => document.body.ui.theme.set('graphite', ok))`);
    },
  },
  {
    id: 'kit-room-first-frame', group: 'parts', features: [], timeout: 120,
    title: 'Room color before the first paint: on a second Applications page in Half-Light, the first frame drawn in Half-Light already has its room (no flash of the default); in Graphite nothing is set',
    run: async (t) => {
      // every frame of every page this tab opens, from the very start: the
      // theme on <html>, --room there, and whether app.ui has run yet
      await t.beforeLoad(`window.__kmFrames = []; (function f() { const d = document.documentElement;
        if (d) window.__kmFrames.push({ theme: d.getAttribute('data-theme'), room: getComputedStyle(d).getPropertyValue('--room').trim().toLowerCase(),
          inline: d.style.getPropertyValue('--room'), ui: !!(document.body && document.body.ui) });
        if (window.__kmFrames.length < 400) requestAnimationFrame(f); })();`);
      const first = `(() => { const f = window.__kmFrames || []; const i = f.findIndex((x) => x.theme === 'half-light'); return i < 0 ? null : Object.assign({ at: i }, f[i]); })()`;
      // a page that carries the head theme line (Applications; KM Parts'
      // published page doesn't, so app.ui sets its theme): the first page in
      // Half-Light learns Applications' room, its icon's ink
      await t.open('/app/index.html');
      await t.eval(`new Promise((ok) => document.body.ui.theme.set('half-light', ok))`);
      try {
        await t.until(async () => (await t.eval(`document.body.ui.room.current()`)) === '#56a3d9', 'Applications\' room on the first page', 8000);
        // the second page: its first Half-Light frame already has it, before app.ui runs. A
        // page that loads fast may have run app.ui by its very first frame; Half-Light from
        // frame 0 is then the proof (no frame was ever drawn in the default)
        await t.open('/app/index.html?second=1');
        const h = await t.eval(first);
        t.expect(h && (h.at === 0 || !h.ui), 'the page was in Half-Light only once app.ui ran (no head theme line?): ' + JSON.stringify(h));
        t.expect(h && h.room === '#56a3d9', 'the second page\'s first Half-Light frame has room “' + (h && h.room) + '”, not Applications\' #56a3d9: ' + JSON.stringify(h));
      } finally {
        // Graphite again, whatever happened above, so a failure here can't leave the tasks after it in Half-Light
        await t.eval(`new Promise((ok) => document.body.ui.theme.set('graphite', ok))`);
      }
      // Graphite: nothing set on any frame
      await t.open('/app/index.html?second=2');
      const g = await t.eval(`(window.__kmFrames || []).filter((x) => x.inline).length`);
      t.expect(g === 0, 'in Graphite --room was set on ' + g + ' frames');
    },
  },
];
