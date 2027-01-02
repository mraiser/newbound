// The kit gaps PR (ui.version 5): what the four wave-1 moves (Security,
// Automations, Files, Calls) had to work around, on KM Parts
// (setups.parts_app). Applications' task list includes these after the parts
// tasks. Before the kit gaps PR the new parts say they need a newer Newbound,
// so every task here fails on master, as a new feature should.
//
//   kit-hidden        [hidden] wins in app.ui too (not only app.tokens)
//   kit-action        the page action changes after load: Save, busy "Saving…"
//   kit-table-two     a cell's second line (name over ID), sortable by it
//   kit-table-icon    a row icon when rows are different kinds (Files)
//   kit-when          ui.when keeps the year when it isn't this year
//   kit-slot          the spot under the header: one banner at a time
//   kit-slot-alerts   the alerts ask uses the same spot
//   kit-one-open      one popover, drawer, menu, ⓘ or You menu at a time
//   kit-fit-zero      a title squeezed to 0 px goes compact
//   kit-tabs-row      pick A: the tabs get their own row when even compact cuts the title
//   kit-tabrow        the phone tab row fits four tabs and the action
//   kit-tabrow-scroll the tab row never scrolls up and down (no scrollbar arrows), the chosen tab's line on its edge
//   kit-no-jump       nothing moves while the header and its banner load
//   kit-gaps-looks    the new looks in Graphite and Half-Light at 1440, 1023, 390

const PAGE = '/kmparts/index.html';
const ICON = '../app/asset/app/icons/ui/dark/';

let freshN = 0;
async function fresh(t, hash, opts = {}) {
  await t.open(PAGE + '?gaps=' + (++freshN) + (hash ? '#' + hash : ''), opts);
  await t.until(() => t.eval('!!window.kmParts'), 'the parts page', 15000);
  await t.sleep(300);
}
async function needs5(t) {
  const v = await t.eval('document.body.ui && document.body.ui.version');
  t.expect(v >= 5, 'app.ui is version ' + v + ', the kit gaps need 5');
}
const notNow = async (t) => { if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); } };
const theme = (t, id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
// The header Automations has: four tabs and New automation (its move, Dec 29)
const AUTOMATIONS_HEADER = `(() => {
  const box = document.createElement('div');
  box.innerHTML = '<div class="data-control" data-control=\\'app:header:{"title":"Automations","help":"#help","tabs":[{"id":"all","label":"All"},{"id":"runs","label":"Runs"},{"id":"credentials","label":"Credentials"},{"id":"connections","label":"Connections"}],"active":"all","action":{"label":"New automation","icon":"${ICON}add.svg"},"settings":true}\\'></div>';
  document.querySelector('.nb-hdr').parentElement.replaceWith(box);
  activateControls(box);
})()`;
async function automationsHeader(t) {
  await t.eval(AUTOMATIONS_HEADER);
  await t.until(() => t.eval("document.querySelectorAll('.nb-hdr-tab').length === 4 && !!document.querySelector('.nb-hdr .nb-find')"), 'Automations\' header', 15000);
  await t.sleep(400);
}
const r1 = (x) => Math.round(x * 10) / 10;
const ACTION = `(() => {
  const r1 = (x) => Math.round(x * 10) / 10;
  const a = document.querySelector('.nb-hdr-action'), r = a.getBoundingClientRect(), c = getComputedStyle(a);
  const lbl = a.querySelector('.nb-hdr-action-label'), sp = a.querySelector('.nb-hdr-action-busy');
  const spR = sp && sp.getClientRects().length ? sp.getBoundingClientRect() : null, lR = lbl.getBoundingClientRect();
  return { label: lbl.textContent, name: a.getAttribute('aria-label') || a.textContent.trim(), busy: a.getAttribute('aria-busy'), dis: a.getAttribute('aria-disabled') || (a.disabled ? 'disabled' : null),
    hidden: a.hidden, opacity: c.opacity, color: c.color, border: c.borderTopColor, h: Math.round(r.height), w: Math.round(r.width),
    spin: !!spR, spinW: spR && r1(spR.width), spinMid: spR && r1(spR.top + spR.height / 2 - (r.top + r.height / 2)),
    labelMid: lR.width > 1 ? r1(lR.top + lR.height / 2 - (r.top + r.height / 2)) : null, inRow: !!a.closest('.nb-hdr-tabrow'),
    icon: !!a.querySelector('.nb-hdr-action-ic img, .nb-hdr-action-ic svg'), iconShown: !!(a.querySelector('.nb-hdr-action-ic') || {}).getClientRects && a.querySelector('.nb-hdr-action-ic').getClientRects().length > 0 };
})()`;

export const gapsTasks = [
  // ---------------------------------------------------------------- [hidden]
  {
    id: 'kit-hidden', group: 'parts', features: [], timeout: 120,
    title: '[hidden] always wins on a page that loads only app:ui (kit.md: part of the contract): a hidden .nb-btn takes no room, and the delete confirm\'s own button goes away',
    run: async (t) => {
      await fresh(t, 'part=confirm');
      await notNow(t);
      const tokens = await t.eval(`[...document.querySelectorAll('[data-control]')].some((e) => /^app:tokens/.test(e.getAttribute('data-control')))`);
      t.expect(!tokens, 'KM Parts loads app:tokens: this test needs a page with app:ui only');
      const probe = await t.eval(`(() => { const b = document.createElement('button'); b.className = 'nb-btn secondary'; b.hidden = true; b.textContent = 'x';
        document.querySelector('.km-page').appendChild(b); const d = getComputedStyle(b).display; b.remove(); return d; })()`);
      t.expect(probe === 'none', 'a hidden .nb-btn shows (display ' + probe + ')');
      await t.click('button', 'Delete automation…');
      await t.find('textbox', /Type/);
      const gone = await t.eval(`(() => { const b = [...document.querySelectorAll('.km-del')][0]; return { hidden: b.hidden, rects: b.getClientRects().length }; })()`);
      t.expect(gone.hidden && gone.rects === 0, 'the delete confirm\'s button stays on screen while it asks: ' + JSON.stringify(gone));
      await t.shot('hidden-confirm');
    },
  },

  // ---------------------------------------------------------------- the page action (pick B)
  {
    id: 'kit-action', group: 'parts', features: [], timeout: 300,
    title: 'Page action, pick B: an app changes it after load (setAction); it never looks disabled; pressing it with blanks marks them on their fields; busy is "Saving…" with the ring dot, aria-busy, and can\'t be pressed twice; compact and on phones the ring dot takes the icon\'s place',
    run: async (t) => {
      await fresh(t, 'part=action');
      await needs5(t);
      await notNow(t);
      await t.until(async () => (await t.eval(ACTION)).label === 'Save', 'the page action to say Save', 8000);
      const ready = await t.eval(ACTION);
      t.expect(ready.opacity === '1' && !ready.dis && !ready.busy && ready.icon && ready.h === 32, 'Save before pressing (never a disabled look): ' + JSON.stringify(ready));
      await t.shot('action-ready-1440');
      // pressed with two blanks: each is marked on its field, the first gets the keyboard, nothing saves
      await t.click('button', 'Save');
      const marked = await t.eval(`({ bad: [...document.querySelectorAll('.nb-input[aria-invalid="true"]')].length, focus: __km.name(document.activeElement), saves: window.kmParts.saves, presses: window.kmParts.presses,
        errs: [...document.querySelectorAll('.nb-field-err')].map((e) => e.textContent.trim()) })`);
      t.expect(marked.bad === 2 && marked.focus === 'Website address' && marked.saves === 0 && marked.presses === 1 && marked.errs.join('|') === 'Fill this in.|Fill this in.', 'the blanks aren\'t marked: ' + JSON.stringify(marked));
      t.expect((await t.eval(ACTION)).opacity === '1', 'Save dims after the press');
      await t.shot('action-marked-1440');
      await t.fill('textbox', 'Website address', 'https://example.com');
      await t.fill('textbox', 'Tell who', 'Marc');
      await t.click('button', 'Save');
      const busy = await t.eval(ACTION);
      t.expect(busy.label === 'Saving…' && busy.busy === 'true' && busy.spin && busy.spinW === 12 && Math.abs(busy.spinMid) <= 0.5 && Math.abs(busy.labelMid) <= 0.5 && busy.opacity === '1',
        'busy: "Saving…", aria-busy, the 12 px ring dot on the line: ' + JSON.stringify(busy));
      t.expect(busy.color === 'rgb(138, 148, 160)' && busy.border === 'rgb(51, 59, 68)', 'busy look (--text-dim words, --line edge): ' + JSON.stringify(busy));
      await t.shot('action-busy-1440');
      // pressed again while busy: nothing
      await t.eval(`document.querySelector('.nb-hdr-action').click()`);
      await t.eval(`document.querySelector('.nb-hdr-action').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))`);
      t.expect(await t.eval('window.kmParts.presses') === 2, 'a busy action sent another press');
      await t.until(async () => (await t.eval(ACTION)).label === 'Save', 'back to Save', 5000);
      const back = await t.eval(ACTION);
      t.expect(!back.busy && !back.spin && back.icon && back.color === 'rgb(240, 166, 60)', 'after saving: ' + JSON.stringify(back));
      await t.see('Check site every hour saved.');
      // the API: hide it, give it back
      await t.eval(`document.querySelector('.nb-hdr').parentElement.api.setAction(null)`);
      t.expect(await t.eval(`document.querySelector('.nb-hdr-action').hidden`), 'setAction(null) doesn\'t hide it');
      await t.eval(`document.querySelector('.nb-hdr').parentElement.api.setAction({ label: 'Add credential' })`);
      const plain = await t.eval(ACTION);
      t.expect(!plain.hidden && plain.label === 'Add credential' && !plain.icon, 'setAction with no icon: ' + JSON.stringify(plain));
      // compact (1023) and phone: the ring dot takes the icon's place, the name says Saving…
      for (const [w, h, mobile] of [[1023, 800, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=action&kind=busy');
        await t.until(async () => (await t.eval(ACTION)).busy === 'true', 'busy at ' + w, 8000);
        const b = await t.eval(ACTION);
        // compact (always on a phone; at 1023 only if the full header doesn't fit): the ring dot alone, centered
        const compact = await t.eval(`!!document.querySelector('.nb-compact .nb-hdr')`);
        t.expect(b.spin && b.name === 'Saving…' && b.h === 32 && Math.abs(b.spinMid) <= 0.5 && (mobile ? b.inRow && compact : !b.inRow) && (compact ? b.w === 32 : b.labelMid !== null), w + ' busy: ' + JSON.stringify(b));
        if (compact) {
          const c = await t.eval(`(() => { const a = document.querySelector('.nb-hdr-action'), s = a.querySelector('.nb-hdr-action-busy'); const ar = a.getBoundingClientRect(), sr = s.getBoundingClientRect();
            return Math.round((ar.left + ar.width / 2 - (sr.left + sr.width / 2)) * 10) / 10; })()`);
          t.expect(Math.abs(c) <= 0.5, w + ': the ring dot isn\'t centered across: ' + c);
        }
        await t.shot('action-busy-' + w);
      }
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- table cells (pick B)
  {
    id: 'kit-table-two', group: 'parts', features: [], timeout: 240,
    title: 'Table, pick B: a column\'s second line (the name, its ID under it in 12 px mono); rows 56 px only when a column has one; sortable by the second line too; the phone list keeps the title and the second line',
    run: async (t) => {
      await fresh(t, 'part=people');
      await needs5(t);
      await notNow(t);
      const M = `(() => { const rows = [...document.querySelectorAll('.nb-table-t tbody tr')]; const r = (e) => e.getBoundingClientRect();
        const c0 = rows[0].querySelector('td'), t1 = c0.querySelector('.nb-cell-t'), t2 = c0.querySelector('.nb-cell-s'), th = document.querySelector('.nb-table-t th');
        const g = (e) => { const x = document.createRange(); x.selectNodeContents(e); return x.getClientRects()[0]; };
        return { hs: rows.map((x) => Math.round(r(x).height)), names: rows.map((x) => x.querySelector('.nb-cell-t').textContent), subs: rows.map((x) => x.querySelector('.nb-cell-s').textContent),
          sub: t2 && { font: getComputedStyle(t2).fontFamily.includes('Mono'), size: getComputedStyle(t2).fontSize, color: getComputedStyle(t2).color },
          top: Math.round((g(t1).top - r(c0).top) * 10) / 10, bottom: Math.round((r(c0).bottom - 1 - g(t2).bottom) * 10) / 10,
          left: Math.round((g(t1).left - r(th).left) * 10) / 10, left2: Math.round((g(t2).left - g(t1).left) * 10) / 10,
          sorts: [...document.querySelectorAll('.nb-table-t th [data-sort]')].map((b) => b.textContent),
          aria: th.getAttribute('aria-sort') };
      })()`;
      const a = await t.eval(M);
      t.expect(a.hs.every((h) => h === 56), 'rows aren\'t 56 px: ' + a.hs);
      t.expect(a.names.join() === 'Carol Example,Test Admin,Test User' && a.subs.join() === 'carol,admin,tester', 'the lines: ' + JSON.stringify(a));
      t.expect(a.sub && a.sub.font && a.sub.size === '12px' && a.sub.color === 'rgb(138, 148, 160)', 'the second line isn\'t 12 px mono --text-dim: ' + JSON.stringify(a.sub));
      t.expect(Math.abs(a.top - a.bottom) <= 1 && a.left === 0 && a.left2 === 0, 'the two lines aren\'t centered in the row or on the content\'s edge: ' + JSON.stringify(a));
      t.expect(a.sorts.join() === 'Name↑,ID', 'the header\'s sort buttons: ' + a.sorts);
      await t.shot('table-two-1440');
      // sort by the second line (Security could sort by ID before its move)
      await t.click('button', 'ID');
      const b = await t.eval(M);
      t.expect(b.subs.join() === 'admin,carol,tester' && b.aria === 'ascending' && b.sorts.join() === 'Name,ID↑', 'sorting by ID: ' + JSON.stringify(b));
      await t.click('button', /^ID/);
      t.expect((await t.eval(M)).subs.join() === 'tester,carol,admin', 'ID again isn\'t descending');
      await t.press('Tab');
      // a row still opens with Enter
      await t.eval(`document.querySelector('.nb-table-t tbody tr').focus()`);
      await t.press('Enter');
      t.expect(await t.eval('window.kmParts.opened') === 'tester', 'Enter didn\'t open the row');
      // a table without a second line keeps 40 px rows
      await fresh(t, 'part=table');
      const plain = await t.eval(`[...document.querySelectorAll('.nb-table-t tbody tr')].map((x) => Math.round(x.getBoundingClientRect().height))`);
      t.expect(plain.every((h) => h === 40), 'a table with no second line has rows of ' + plain);
      // 1023 and the phone list
      await t.viewport(1023, 800, false);
      await fresh(t, 'part=people');
      await t.shot('table-two-1023');
      await t.viewport(390, 844, true);
      await fresh(t, 'part=people');
      const p = await t.eval(`(() => { const li = [...document.querySelectorAll('.nb-table-li')]; const s = li[0].querySelector('.nb-table-t2 .nb-cell-s');
        return { t1: li.map((x) => x.querySelector('.nb-table-t1').textContent), t2: li.map((x) => x.querySelector('.nb-table-t2').textContent), mono: !!s && getComputedStyle(s).fontFamily.includes('Mono') }; })()`);
      t.expect(p.t1.join() === 'Test User,Carol Example,Test Admin' || p.t1.length === 3, 'phone titles: ' + p.t1);
      t.expect(p.t2.every((x) => / · /.test(x)) && p.mono, 'the phone list\'s second line has the ID (mono) and the groups: ' + JSON.stringify(p));
      await t.eval(`document.querySelector('.nb-table-sortrow .nb-btn').click()`);
      await t.sleep(300);
      const menu = await t.eval(`[...document.querySelectorAll('.nb-tmenu-i')].map((b) => b.textContent)`);
      t.expect(menu.join().includes('Name') && menu.join().includes('ID'), 'the phone sort menu has no ID: ' + menu);
      await t.press('Escape');
      await t.shot('table-two-390');
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-table-icon', group: 'parts', features: [], timeout: 180,
    title: 'Table, pick B: an icon per row only when rows are different kinds (Files: folder or file), 16 px, 12 px before the words, on the row\'s center line; rows stay 40 px; the phone list keeps it',
    run: async (t) => {
      await fresh(t, 'part=files');
      await needs5(t);
      await notNow(t);
      const I = `(() => { const r = (e) => e.getBoundingClientRect(); const rows = [...document.querySelectorAll('.nb-table-t tbody tr')], th = document.querySelector('.nb-table-t th');
        const g = (e) => { const x = document.createRange(); x.selectNodeContents(e); return x.getClientRects()[0]; };
        return rows.map((x) => { const td = x.querySelector('td'), im = td.querySelector('img.nb-cell-ic'), t = td.querySelector('.nb-cell-t'); const ir = r(im), tr = g(t), rr = r(x);
          return { h: Math.round(rr.height), w: Math.round(ir.width), left: Math.round((ir.left - r(th).left - parseFloat(getComputedStyle(th).paddingLeft)) * 10) / 10, gap: Math.round((tr.left - ir.right) * 10) / 10,
            mid: Math.round(((ir.top + ir.height / 2) - (rr.top + (rr.height - 1) / 2)) * 10) / 10, tmid: Math.round(((tr.top + tr.height / 2) - (ir.top + ir.height / 2)) * 10) / 10,
            alt: im.getAttribute('alt'), name: t.textContent, size: x.querySelectorAll('td')[1].textContent }; }); })()`;
      const rows = await t.eval(I);
      t.expect(rows.length === 4 && rows.every((x) => x.h === 40 && x.w === 16 && x.left === 0 && x.gap === 12 && Math.abs(x.mid) <= 0.5 && Math.abs(x.tmid) <= 1 && x.alt === ''), 'the icon cells: ' + JSON.stringify(rows));
      t.expect(rows.filter((x) => x.size === '—').length === 2, 'a folder\'s size isn\'t —: ' + JSON.stringify(rows.map((x) => x.size)));
      await t.shot('table-icon-1440');
      await t.viewport(390, 844, true);
      await fresh(t, 'part=files');
      const p = await t.eval(`[...document.querySelectorAll('.nb-table-li')].map((li) => { const im = li.querySelector('img.nb-cell-ic'), w = li.querySelector('.nb-table-w'); const a = im.getBoundingClientRect(), b = w.getBoundingClientRect();
        return { w: Math.round(a.width), gap: Math.round(b.left - a.right), mid: Math.round((a.top + a.height / 2 - (b.top + b.height / 2)) * 10) / 10, left: Math.round(a.left) }; })`);
      t.expect(p.length === 4 && p.every((x) => x.w === 16 && x.gap === 12 && Math.abs(x.mid) <= 1 && x.left === 16), 'phone list icons: ' + JSON.stringify(p));
      await t.shot('table-icon-390');
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- ui.when
  {
    id: 'kit-when', group: 'parts', features: [], timeout: 90,
    title: 'ui.when keeps the year when the time isn\'t in this year ("Jun 3, 2024, 09:05"); this year stays "Dec 27, 10:02"',
    run: async (t) => {
      await fresh(t, 'part=files');
      await needs5(t);
      const w = await t.eval(`(() => { const ui = document.body.ui, y = new Date().getFullYear();
        return { now: ui.when(new Date(y, 11, 27, 10, 2).getTime()), jan: ui.when(new Date(y, 0, 2, 8, 0).getTime()), old: ui.when(new Date(2024, 5, 3, 9, 5).getTime()),
          next: ui.when(new Date(y + 1, 0, 2, 8, 0).getTime()), y: y, bad: ui.when('nope') }; })()`);
      t.expect(w.now === 'Dec 27, 10:02' && w.jan === 'Jan 2, 08:00', 'this year: ' + JSON.stringify(w));
      t.expect(w.old === 'Jun 3, 2024, 09:05' && w.next === 'Jan 2, ' + (w.y + 1) + ', 08:00' && w.bad === '', 'another year: ' + JSON.stringify(w));
      const cells = await t.eval(`[...document.querySelectorAll('.nb-table-t tbody tr')].map((x) => x.querySelectorAll('td')[2].textContent)`);
      t.expect(cells.some((c) => c === 'Jun 3, 2024, 09:05') && cells.some((c) => new RegExp(', ' + (w.y - 1) + ', 16:40$').test(c)), 'the table\'s dates: ' + cells);
    },
  },

  // ---------------------------------------------------------------- the spot under the header (4)
  {
    id: 'kit-slot', group: 'parts', features: [], timeout: 240,
    title: 'The spot under the header (4): ui.topBanner puts a banner right under the header (under the tab row on phones), pushing the page down; one at a time, the newest wins, the one it replaced comes back when it\'s dismissed',
    run: async (t) => {
      await fresh(t, 'part=slot');
      await needs5(t);
      await notNow(t);
      const S = `(() => { const r = (e) => e.getBoundingClientRect(); const s = document.querySelector('.nb-slot'); const shown = s ? [...s.querySelectorAll(':scope > .nb-banner')].filter((b) => !b.hidden) : [];
        const under = document.querySelector('.nb-hdr-tabrow:not([hidden])') || document.querySelector('.nb-hdr');
        const b = shown[0]; const x = b && b.querySelector('.nb-banner-x'), t0 = b && b.querySelector('.nb-banner-t');
        const g = (e) => { const q = document.createRange(); q.selectNodeContents(e); return q.getClientRects()[0]; };
        return { n: shown.length, all: s ? s.querySelectorAll(':scope > .nb-banner').length : 0, text: b && b.textContent, top: b && Math.round(r(b).top - r(under).bottom), h: b && Math.round(r(b).height),
          page: Math.round(r(document.querySelector('.km-page')).top - (b ? r(b).bottom : r(under).bottom)), pos: b && getComputedStyle(b).position,
          xRight: x && Math.round(innerWidth - r(x.querySelector('img')).right), xName: x && x.getAttribute('aria-label'), xMid: x && Math.round((r(x).top + r(x).height / 2 - (r(b).top + r(b).height / 2)) * 10) / 10,
          textLeft: t0 && Math.round(g(t0).left), bold: b && b.querySelector('.nb-banner-t b') && getComputedStyle(b.querySelector('.nb-banner-t b')).fontWeight,
          role: b && b.getAttribute('role'), slotH: s ? Math.round(r(s).height) : 0 }; })()`;
      // Half-Light: the mockup's banner line, 24 px in (16 on a phone), 8 px above the page (HL-Design .hl-banner)
      const hl = await t.eval(`document.documentElement.getAttribute('data-theme') === 'half-light'`);
      const E = (w) => hl && w >= 760 ? 24 : 16, gap = hl ? 8 : 0;
      const none = await t.eval(S);
      t.expect(none.n === 0 && none.slotH === 0, 'an empty spot takes room: ' + JSON.stringify(none));
      await t.click('button', 'Kitchen Pi offline');
      const one = await t.eval(S);
      t.expect(one.n === 1 && one.top === 0 && one.page === gap && one.pos === 'static' && one.h >= 48 && one.role === 'status', 'the banner under the header: ' + JSON.stringify(one));
      await t.click('button', 'Missed call');
      const two = await t.eval(S);
      t.expect(two.n === 1 && two.all === 2 && /Missed video call from eyevea · 11:40/.test(two.text) && two.bold === '500', 'the newest wins, one shows: ' + JSON.stringify(two));
      t.expect(two.xName === 'Dismiss' && two.xRight === E(1440) && Math.abs(two.xMid) <= 0.5 && two.textLeft === E(1440), 'the ✕ and the words: ' + JSON.stringify(two));
      await t.shot('slot-missed-1440');
      await t.click('button', 'Call back');
      t.expect((await t.eval('window.kmParts.log')).includes('call back'), 'Call back didn\'t run');
      await t.click('button', 'Dismiss');
      const back = await t.eval(S);
      t.expect(back.n === 1 && back.all === 1 && /Kitchen Pi is offline/.test(back.text) && (await t.eval('window.kmParts.log')).includes('dismissed'), 'the one it replaced didn\'t come back: ' + JSON.stringify(back));
      await t.eval(`document.querySelector('.nb-slot .nb-banner').nbClose()`);
      t.expect((await t.eval(S)).slotH === 0, 'the spot keeps room after the last banner closed');
      // 1023 and phones: under the tab row
      for (const [w, h, mobile] of [[1023, 800, false], [390, 844, true]]) {
        await t.viewport(w, h, mobile);
        await fresh(t, 'part=slot&kind=missed');
        await notNow(t);
        const p = await t.eval(S);
        t.expect(p.n === 1 && p.top === 0 && p.page === gap && p.xRight === E(w), w + ': ' + JSON.stringify(p));
        await t.shot('slot-missed-' + w);
      }
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'kit-slot-alerts', group: 'parts', features: [], timeout: 180,
    title: 'The alerts ask ("Get alerts for calls and messages?") sits in the same spot; a missed call takes its place, and the ask comes back when the missed call is dismissed',
    run: async (t) => {
      await t.beforeLoad(`try { localStorage.removeItem('nb.alerts.welcomed'); localStorage.removeItem('nb.alerts.off'); } catch (e) {}`);
      await fresh(t, 'part=slot');
      await needs5(t);
      await t.find('button', 'Turn on', { timeout: 15000 });
      const inSlot = `(() => { const a = __km.one('button', 'Turn on'); const s = a && a.closest('.nb-slot'); const shown = s ? [...s.children].filter((x) => !x.hidden) : [];
        return { inSlot: !!s, shown: shown.length, top: s ? Math.round(s.getBoundingClientRect().top - document.querySelector('.nb-hdr').getBoundingClientRect().bottom) : null }; })()`;
      const a = await t.eval(inSlot);
      t.expect(a.inSlot && a.shown === 1 && a.top === 0, 'the alerts ask isn\'t in the spot under the header: ' + JSON.stringify(a));
      await t.click('button', 'Missed call');
      t.expect(!(await t.has('button', 'Turn on')) && await t.has('button', 'Call back'), 'the missed call didn\'t take the ask\'s place');
      await t.shot('slot-alerts-waiting');
      await t.click('button', 'Dismiss');
      await t.find('button', 'Turn on');
      t.expect((await t.eval(inSlot)).shown === 1, 'the ask didn\'t come back alone');
      await t.click('button', 'Not now');
      t.expect(await t.eval(`Math.round(document.querySelector('.nb-slot').getBoundingClientRect().height)`) === 0, 'the spot keeps room after Not now');
    },
  },

  // ---------------------------------------------------------------- one at a time
  {
    id: 'kit-one-open', group: 'parts', features: [], timeout: 240,
    title: 'One at a time: a popover closes when the You menu or an ⓘ on the page opens; an ⓘ or a confirm from inside a drawer sits on it, and Escape closes only the top one',
    run: async (t) => {
      await fresh(t, 'part=pop2');
      await needs5(t);
      await notNow(t);
      const open = `({ pop: !!document.querySelector('.nb-pop'), drawer: !!document.querySelector('.nb-drawer'), you: !!document.querySelector('.nb-you-menu'), info: !!document.querySelector('.nb-info-pop'),
        confirm: [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].some((d) => /Delete Carol/.test(d.textContent) && d.getClientRects().length) })`;
      await t.click('button', 'Camera settings');
      await t.find('dialog', 'Camera settings');
      await t.click('button', /^You:/, { force: true });
      let s = await t.eval(open);
      t.expect(s.you && !s.pop, 'the You menu opened over the popover: ' + JSON.stringify(s));
      await t.press('Escape');
      await t.click('button', 'Camera settings');
      await t.eval(`document.body.classList.contains('nb-details') || document.body.ui.details.set(true)`);
      await t.sleep(200);
      await t.click('button', 'About Runs', { force: true });
      s = await t.eval(open);
      t.expect(s.info && !s.pop, 'an ⓘ on the page opened over the popover: ' + JSON.stringify(s));
      await t.press('Escape');
      // inside a drawer: its field's ⓘ and its confirm sit on it
      await t.click('button', 'Edit user…');
      await t.find('dialog', 'Edit user');
      await t.click('button', 'About Name');
      s = await t.eval(open);
      t.expect(s.info && s.drawer, 'the drawer closed for its own ⓘ: ' + JSON.stringify(s));
      await t.press('Escape');
      s = await t.eval(open);
      t.expect(!s.info && s.drawer, 'Escape on the ⓘ closed the drawer too: ' + JSON.stringify(s));
      await t.click('button', 'Delete user…');
      await t.until(async () => (await t.eval(open)).confirm, 'the confirm', 5000);
      await t.press('Escape');
      s = await t.eval(open);
      t.expect(!s.confirm && s.drawer, 'Escape on the confirm closed the drawer too (Security\'s gap): ' + JSON.stringify(s));
      await t.press('Escape');
      t.expect(!(await t.eval(open)).drawer, 'Escape then doesn\'t close the drawer');
      await t.eval(`document.body.ui.details.set(false)`);
    },
  },

  // ---------------------------------------------------------------- the header's fit and the phone tab row
  {
    id: 'kit-fit-zero', group: 'parts', features: [], timeout: 240,
    title: 'Compact header: Automations\' header (four tabs and New automation) never squeezes its title to 0 px; it goes compact instead, at every width from 1440 down to 760',
    run: async (t) => {
      await fresh(t, 'part=state&kind=empty');
      await notNow(t);
      await automationsHeader(t);
      const H = `(() => { const tl = document.querySelector('.nb-hdr-title'), h = document.querySelector('.nb-hdr'); const tabs = [...document.querySelectorAll('.nb-hdr-tabs .nb-hdr-tab')];
        const a = document.querySelector('.nb-hdr-action').getBoundingClientRect(), last = tabs.length ? tabs[tabs.length - 1].getBoundingClientRect() : null;
        return { titleW: Math.round(tl.getBoundingClientRect().width), cut: tl.scrollWidth > tl.clientWidth, over: h.scrollWidth > h.clientWidth, compact: !!document.querySelector('.nb-compact .nb-hdr'),
          tabsUnder: last ? Math.round(last.right - a.left) : 0 }; })()`;
      const seen = [], bad = [];
      // down to 900 px; under that Automations' compact header doesn't fit either (a question for Alex, below)
      for (const w of [1440, 1300, 1200, 1100, 1060, 1024, 1000, 950, 900]) {
        await t.viewport(w, 900, false);
        await t.sleep(300);
        const x = await t.eval(H);
        seen.push(w + ':' + x.titleW + (x.compact ? 'c' : 'f'));
        if (!(x.titleW > 0 && !x.cut && !x.over && x.tabsUnder <= 0)) bad.push(w + ': ' + JSON.stringify(x));
        if (w === 1024) await t.shot('fit-automations-1024');
      }
      // where even the compact header doesn't fit: recorded, not checked
      const under = [];
      for (const w of [880, 860, 840, 820, 800, 780, 760]) {
        await t.viewport(w, 900, false);
        await t.sleep(300);
        const x = await t.eval(H);
        under.push(w + ':' + x.titleW + (x.cut ? ' cut' : ''));
        if (w === 800) await t.shot('fit-automations-800');
      }
      t.ctx.note = seen.join(' ') + ' | under 900: ' + under.join(' ');
      await t.viewport(1440, 900, false);
      t.expect(!bad.length, 'the title is squeezed or the tabs run under the action: ' + bad.join(' | '));
    },
  },
  {
    id: 'kit-tabs-row', group: 'parts', features: [], timeout: 300,
    title: 'Alex\'s pick A: when even the compact header would cut the title (Automations\' four tabs, 760 to about 820 px with v1.22\'s sizes), the tabs get their own row, as on phones, the action at its end as its icon; by fit, not by a width; back in the header as soon as it fits, with no flip-flop; Half-Light styles it',
    run: async (t) => {
      const M = `(() => { const tl = document.querySelector('.nb-hdr-title'), h = document.querySelector('.nb-hdr'), row = document.querySelector('.nb-hdr-tabrow'), a = document.querySelector('.nb-hdr-action');
        const R = (e) => e.getBoundingClientRect();
        return { cut: tl.scrollWidth > tl.clientWidth || h.scrollWidth > h.clientWidth, titleW: Math.round(R(tl).width), own: !row.hidden && row.querySelectorAll('.nb-hdr-tab').length === 4,
          inHeader: document.querySelectorAll('.nb-hdr .nb-hdr-tab').length, actInRow: !!a.closest('.nb-hdr-tabrow'), actW: Math.round(R(a).width), actRight: Math.round(innerWidth - R(a).right),
          compact: !!document.querySelector('.nb-compact .nb-hdr'), rowOver: row.hidden ? 0 : row.scrollWidth - row.clientWidth,
          rowBg: getComputedStyle(row).backgroundColor, theme: document.documentElement.getAttribute('data-theme'),
          // v1.23: in the header the first tab starts 20 px after ▸
          sepTab: (() => { const sep = h.querySelector('.nb-hdr-path > .nb-hdr-sep'), t0 = h.querySelector('.nb-hdr-tabs .nb-hdr-tab'); return sep && t0 && sep.getClientRects().length && t0.getClientRects().length ? Math.round((R(t0).left - R(sep).right) * 10) / 10 : null; })() }; })()`;
      const bad = [], seen = [];
      const at = async (w) => { await t.viewport(w, 900, false); await t.sleep(350); const x = await t.eval(M); await t.sleep(250); const y = await t.eval(M);
        seen.push(w + (x.own ? ' row' : ' hdr') + (x.cut ? ' CUT' : ''));
        if (x.own !== y.own) bad.push(w + ': flips between the header and the row');
        return y; };
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=state&kind=empty');
          await notNow(t);
          await theme(t, look);
          await fresh(t, 'part=state&kind=empty');
          await automationsHeader(t);
          // narrowing, then widening again, without a reload
          for (const w of [1440, 1024, 900, 860, 840, 820, 800, 780, 760, 780, 800, 820, 840, 860, 900, 1024, 1440]) {
            const x = await at(w);
            if (x.cut) bad.push(look + ' ' + w + ': the title is cut ' + JSON.stringify(x));
            if (x.own && !(x.actInRow && x.actW === 32 && x.actRight === 24 && x.compact && x.inHeader === 0 && x.rowOver <= 0)) bad.push(look + ' ' + w + ': the row isn\'t laid out as on phones ' + JSON.stringify(x));
            if (w >= 900 && x.own) bad.push(look + ' ' + w + ': the tabs left the header though the compact header fits');
            if (!x.own && !(x.sepTab !== null && Math.abs(x.sepTab - 20) <= 0.5)) bad.push(look + ' ' + w + ': the first tab isn\'t 20 px after ▸ (v1.23) ' + JSON.stringify(x));
          }
          // loaded straight at 800, 760 and 780 (the bell, You and the search box arrive after the first look): the row
          let x;
          for (const w of [800, 760, 780]) {
            await t.viewport(w, 900, false);
            await fresh(t, 'part=state&kind=empty');
            await automationsHeader(t);
            await t.sleep(600);
            x = await t.eval(M);
            if (!x.own || x.cut) bad.push(look + ' ' + w + ' on load: ' + JSON.stringify(x));
          }
          if (look === 'half-light' && x.rowBg !== 'rgba(0, 0, 0, 0)') bad.push('Half-Light: the tab row has a bar ' + x.rowBg);
          await t.shot('tabs-row-800-' + look);
          await t.viewport(820, 900, false);
          await t.sleep(400);
          await t.shot('tabs-row-820-' + look);
        }
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=state&kind=empty');
        await theme(t, 'graphite');
      }
      t.ctx.note = seen.join(', ');
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'kit-tabrow-scroll', group: 'parts', features: [], timeout: 300,
    title: 'The tab row (pick A at 760–840 px, and phones at 390 and 375) never scrolls up and down: a tab 1 px taller than the row put scrollbar arrows at its end on Linux and Windows. The chosen tab\'s 2 px amber line sits on the row\'s bottom edge (Graphite); both looks',
    run: async (t) => {
      // a classic scrollbar, as Linux and Windows draw one: it takes room, so
      // a scrollable row would show it
      const classic = `(() => { if (document.getElementById('km-classic')) return; const s = document.createElement('style'); s.id = 'km-classic';
        s.textContent = '.nb-hdr-tabrow::-webkit-scrollbar{width:12px;height:12px;background:#888}'; document.head.appendChild(s); })()`;
      const M = `(() => { const row = document.querySelector('.nb-hdr-tabrow'); if (!row || row.hidden) return { own: false };
        const cs = getComputedStyle(row), on = row.querySelector('.nb-hdr-tab[aria-current="page"]'), R = (e) => e.getBoundingClientRect();
        const ts = on && getComputedStyle(on);
        return { own: true, oy: cs.overflowY, sh: row.scrollHeight, ch: row.clientHeight, bar: row.offsetWidth - row.clientWidth,
          line: ts ? ts.borderBottomWidth + ' ' + ts.borderBottomColor : null, gap: on ? Math.round(R(row).bottom - R(on).bottom) : null,
          theme: document.documentElement.getAttribute('data-theme') || 'graphite' }; })()`;
      const bad = [], seen = [];
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=state&kind=empty');
          await notNow(t);
          await theme(t, look);
          for (const [w, phone] of [[760, false], [800, false], [820, false], [840, false], [390, true], [375, true]]) {
            await t.viewport(w, phone ? 812 : 900, phone);
            await fresh(t, 'part=state&kind=empty');
            await automationsHeader(t);
            await t.eval(classic);
            await t.sleep(400);
            const x = await t.eval(M);
            seen.push(`${look} ${w}: ${x.own ? `${x.sh}/${x.ch}` : 'no row'}`);
            if (!x.own) { if (phone || w <= 800) bad.push(`${look} ${w}: no tab row`); continue; }
            if (x.oy !== 'hidden' && x.sh > x.ch) bad.push(`${look} ${w}: the row scrolls up and down (${x.sh} px of content in ${x.ch})`);
            if (x.bar > 0) bad.push(`${look} ${w}: a vertical scrollbar (${x.bar} px)`);
            if (look === 'graphite' && !(x.gap === 0 && /^2px /.test(x.line || ''))) bad.push(`${look} ${w}: the chosen tab's line isn't 2 px on the row's edge ${JSON.stringify(x)}`);
            if (w === 800 || w === 390) await t.shot(`tabrow-scroll-${w}-${look}`);
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=state&kind=empty');
        await theme(t, 'graphite');
      }
      t.ctx.note = seen.join(', ');
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'kit-tabrow', group: 'parts', features: [], timeout: 180,
    title: 'Phone tab row: Automations\' four tabs and the action\'s icon fit at 390 and 375 px (they ran 2 and 17 px over), nothing cut, the action on the row\'s right edge',
    run: async (t) => {
      const bad = [];
      for (const w of [390, 375]) {
        await t.viewport(w, 812, true);
        await fresh(t, 'part=state&kind=empty');
        await automationsHeader(t);
        const r = await t.eval(`(() => { const row = document.querySelector('.nb-hdr-tabrow'), a = row.querySelector('.nb-hdr-action'); const tabs = [...row.querySelectorAll('.nb-hdr-tab')];
          const R = (e) => e.getBoundingClientRect();
          return { over: row.scrollWidth - row.clientWidth, right: Math.round(innerWidth - R(a).right), cut: tabs.filter((x) => x.scrollWidth > x.clientWidth || R(x).right > R(a).left).map((x) => x.textContent),
            n: tabs.length, pad: getComputedStyle(tabs[0]).paddingLeft }; })()`);
        if (!(r.n === 4 && r.over <= 0 && r.right === 8 && !r.cut.length)) bad.push(w + ': ' + JSON.stringify(r));
        await t.shot('tabrow-' + w);
      }
      t.expect(!bad.length, bad.join(' | '));
      // a row with room keeps its 12 px sides
      await t.viewport(390, 844, true);
      await fresh(t, 'part=state&kind=empty');
      t.expect(await t.eval(`getComputedStyle(document.querySelector('.nb-hdr-tabrow .nb-hdr-tab')).paddingLeft`) === '12px', 'three tabs lost their 12 px sides');
      await t.viewport(1440, 900, false);
    },
  },

  // ---------------------------------------------------------------- the load jump
  {
    id: 'kit-no-jump', group: 'parts', features: [], timeout: 240,
    title: 'Nothing jumps while a kit page loads: from the first frame the page\'s content shows, it stays where it ends up, the header and the alerts ask included (KM Parts\' table and Applications\' tiles)',
    run: async (t) => {
      // every frame: where the first piece of the page's own content is
      await t.beforeLoad(`window.__kmJump = []; (function f() {
        const c = document.querySelector('.km-page .nb-ph, .km-page .nb-pagetop, .apps-main .nb-ph');
        if (c && c.getClientRects().length) { window.__kmJump.push(Math.round(c.getBoundingClientRect().top)); (window.__kmJumpT = window.__kmJumpT || []).push(Math.round(performance.now())); }
        if (window.__kmJump.length < 600 && performance.now() < 12000) requestAnimationFrame(f); })();
        try { localStorage.removeItem('nb.alerts.welcomed'); } catch (e) {}`);
      const runs = [], bad = [];
      for (const [path, what] of [[PAGE + '?jump=1#part=table', 'KM Parts'], ['/app/index.html?jump=1', 'Applications']]) {
        await t.open(path, { settle: 4000 });
        await t.sleep(2500);
        const f = await t.eval('window.__kmJump || []'), ft = await t.eval('window.__kmJumpT || []');
        const moves = f.filter((y, i) => i && y !== f[i - 1]).length;
        // when the content first showed, and when it was last moved (where it stays): ms after navigation
        let last = 0; f.forEach((y, i) => { if (i && y !== f[i - 1]) last = i; });
        runs.push(what + ': ' + (f.length ? f[0] + '→' + f[f.length - 1] : 'none') + ' (' + moves + ' moves in ' + f.length + ' frames; first shown at ' + ft[0] + ' ms, in place from ' + ft[last] + ' ms)');
        if (!f.length) bad.push(what + ': no content found');
        else if (!(f[0] === f[f.length - 1] && moves === 0)) bad.push(what + ' jumped: ' + runs[runs.length - 1]);
      }
      t.ctx.note = runs.join('; ');
      t.expect(!bad.length, bad.join(' | '));
    },
  },

  // ---------------------------------------------------------------- both looks
  {
    id: 'kit-gaps-looks', group: 'parts', features: [], timeout: 600,
    title: 'The new looks (busy page action, two-line cell, icon cell, the spot under the header) in Graphite and Half-Light at 1440, 1023 and 390; Half-Light styles each one',
    run: async (t) => {
      const hl = {}, gr = {};
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await fresh(t, 'part=count');
          await theme(t, look);
          for (const [w, h, mobile] of [[1440, 900, false], [1023, 800, false], [390, 844, true]]) {
            await t.viewport(w, h, mobile);
            const tag = look + '-' + w, m = w === 1440 ? (look === 'half-light' ? hl : gr) : null;
            await fresh(t, 'part=action&kind=busy');
            await notNow(t);
            await t.until(async () => (await t.eval(ACTION)).busy === 'true', 'busy', 8000);
            await t.shot('gaps-action-busy-' + tag);
            if (m) m.action = await t.eval(`(() => { const a = document.querySelector('.nb-hdr-action'), s = a.querySelector('.nb-hdr-action-busy'); return { color: getComputedStyle(a).color, border: getComputedStyle(a).borderTopColor, ring: getComputedStyle(s).borderTopColor }; })()`);
            await fresh(t, 'part=people');
            await t.page.hover(4, h - 4);
            await t.sleep(300);
            await t.shot('gaps-table-two-' + tag);
            if (m) m.two = await t.eval(`(() => { const s = document.querySelector('.nb-cell-s, .nb-table-t2 .nb-cell-s'); return { color: getComputedStyle(s).color }; })()`);
            await fresh(t, 'part=files');
            await t.page.hover(4, h - 4);
            await t.sleep(300);
            await t.shot('gaps-table-icon-' + tag);
            if (m) m.icon = await t.eval(`(() => { const i = document.querySelector('img.nb-cell-ic'); // headless Chrome says it's a touch screen, so the at-rest rule is read from the stylesheet
              const rest = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch (e) { return []; } })
                .filter((r) => r.selectorText && /\.nb-cell-ic$/.test(r.selectorText.trim()) && r.style.opacity
                  && /half-light/.test(r.selectorText) === (document.documentElement.getAttribute('data-theme') === 'half-light')).map((r) => r.style.opacity);
              return { op: getComputedStyle(i).opacity, coarse: matchMedia('(hover: none), (any-pointer: coarse)').matches, rest: rest[0] }; })()`);
            await fresh(t, 'part=slot&kind=missed');
            await t.shot('gaps-slot-' + tag);
            if (m) m.slot = await t.eval(`(() => { const b = document.querySelector('.nb-slot .nb-banner:not([hidden])'), c = getComputedStyle(b); return { bg: c.backgroundColor, blur: c.backdropFilter, line: c.borderBottomColor }; })()`);
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await fresh(t, 'part=count');
        await theme(t, 'graphite');
      }
      t.expect(gr.action && gr.action.color === 'rgb(138, 148, 160)' && gr.action.border === 'rgb(51, 59, 68)' && gr.action.ring === 'rgb(138, 148, 160)', 'Graphite busy action: ' + JSON.stringify(gr.action));
      t.expect(gr.slot && gr.slot.bg === 'rgb(38, 44, 51)' && gr.slot.blur === 'none', 'Graphite slot banner (the banner look, --panel-2): ' + JSON.stringify(gr.slot));
      t.expect(gr.icon && gr.icon.op === '0.8' && gr.icon.rest === '0.8' && gr.two && gr.two.color === 'rgb(138, 148, 160)', 'Graphite cells: ' + JSON.stringify([gr.icon, gr.two]));
      // Half-Light: quiet busy words with a ring lit in the room's color (KM Parts' rose), the second line its faintest words,
      // icons light at rest, the slot's banner its quiet line (no panel)
      t.expect(hl.action && hl.action.color === 'rgb(180, 180, 182)' && hl.action.ring === 'rgb(217, 107, 160)', 'Half-Light busy action: ' + JSON.stringify(hl.action));
      t.expect(hl.two && hl.two.color === 'rgb(166, 166, 170)', 'Half-Light second line: ' + JSON.stringify(hl.two));
      // on a touch screen it's always full (nothing only on hover); the harness keeps touch on after the phone pictures
      t.expect(hl.icon && hl.icon.rest === '0.7' && hl.icon.op === (hl.icon.coarse ? '1' : '0.7'), 'Half-Light icon: ' + JSON.stringify(hl.icon));
      t.expect(hl.slot && hl.slot.bg === 'rgba(0, 0, 0, 0)' && hl.slot.line !== gr.slot.line, 'Half-Light slot banner (its quiet line): ' + JSON.stringify(hl.slot));
    },
  },
];
