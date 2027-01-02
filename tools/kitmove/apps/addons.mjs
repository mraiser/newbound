// Header add-ons (DESIGN.md §X.2, kit ui.version 8): a library declares a
// button in its _ASSETS/header.json; app.app.header_addons answers who sees
// it; app:header draws it after ?'s line, before the bell, and opens the
// library's control in the drawer beside the page. Included in Applications'
// task list. Before ui.version 8 there is no add-on, so these fail there, as
// a new feature should.
//
//   addons-order     the button in every app, in its place: ⚙ · ? │ add-on · bell · You, one line,
//                    for an admin and for someone without the bell, with add-ons and without
//   addons-drawer    the button opens its control beside the page, once; closing and opening keeps it;
//                    the button again, Escape, ?, the bell and You close it; nb-header-addon events
//   addons-phone     on a phone the drawer is the kit's sheet from the bottom, over a scrim
//   addons-context   ui.context(): the app, the header's title and opened item, the address and its
//                    params, this tab's trail of addresses, help's section, a page's own facts
//   addons-ask       an add-on marked askFromHelp: help's Ask row swaps to it, with ← Help back to
//                    the same section; ui.context().help keeps that section meanwhile

const CORE = ['app', 'dev', 'security'];
const BTN = 'KM Pane', PANE = 'KM pane';
export const addonsGroups = {
  addons: { A: { apps: CORE }, setup: [['addon_app', 'A', 'kmaddon', 'KM Addon']] },
};

async function open(t, path, opts = {}) {
  await t.open(path, { settle: 1500, ...opts });
  await t.until(() => t.eval(`!!document.querySelector('.nb-hdr .nb-hdr-gear')`), 'the header', 15000);
  if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); }
}
// the right side's Newbound-wide end as drawn, left to right: its parts and
// every line that shows
const ORDER = `(() => {
  const r = document.querySelector('.nb-hdr .nb-hdr-right');
  const name = (e) => e.matches('.nb-hdr-gear') ? 'settings' : e.matches('.nb-hdr-help') ? 'help' : e.matches('.nb-hdr-addon') ? 'addon'
    : e.matches('.nb-hdr-bell') ? 'bell' : e.matches('.nb-you') ? 'you' : /(^|\\s|-)vsep(\\s|$)/.test(e.className) ? 'line' : null;
  return [...r.querySelectorAll('*')].filter((e) => name(e) && e.getClientRects().length > 0)
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(name).join(' ');
})()`;
const expanded = (t) => t.eval(`(() => { const b = document.querySelector('.nb-hdr-addon'); return b ? b.getAttribute('aria-expanded') : null; })()`);
const mounts = (t) => t.eval('window.kmPaneMounts || 0');
// a non-admin's header: who's signed in says tester, and the bell's
// commands are refused, as they are for anyone not an admin
const NON_ADMIN = [
  { cmd: 'security.current_user', action: 'fulfill', body: { status: 'ok', data: { id: 'kmuser', displayname: 'KM User', groups: ['testers'] } } },
  { cmd: 'app.kinds', action: 'fail', msg: 'UNAUTHORIZED: not allowed' },
  { cmd: 'app.since', action: 'fail', msg: 'UNAUTHORIZED: not allowed' },
  { cmd: 'app.list', action: 'fail', msg: 'UNAUTHORIZED: not allowed' },
];
const NONE = { cmd: 'app.header_addons', action: 'fulfill', body: { status: 'ok', data: { list: [] } } };

async function order(t, path, want, what, bad) {
  await open(t, path);
  await t.until(async () => (await t.eval(ORDER)).endsWith(want), `${what}: ${want}`, 10000).catch(() => {});
  const got = await t.eval(ORDER);
  const lines = got.split(' ').filter((x) => x === 'line').length;
  if (!got.endsWith(want) || lines !== 1) bad.push(`${what} ${path}: ${got}`);
  return got;
}

export const addonsTasks = [
  {
    id: 'addons-order', group: 'addons', features: [], timeout: 300,
    title: 'The add-on is in every app, after ?\'s line and before the bell: one line before the first Newbound-wide piece, for an admin and for someone without the bell, with an add-on and without',
    run: async (t) => {
      const bad = [], seen = [];
      try {
        t.expect(await (async () => { await open(t, '/kmaddon/index.html'); return t.eval('document.body.ui.version'); })() >= 8, 'app.ui is older than 8');
        const list = await t.eval(`(() => { const h = document.querySelector('.nb-hdr').parentElement.api; return h && h.addons ? h.addons().map((a) => a.id + ' ' + a.label + ' ' + a.control) : null; })()`);
        t.expect(JSON.stringify(list) === JSON.stringify(['kmaddon.pane KM Pane kmaddon:pane']), 'header.api.addons(): ' + JSON.stringify(list));
        t.expect(await t.has('button', BTN), 'no KM Pane button');
        const ic = await t.eval(`(() => { const i = document.querySelector('.nb-hdr-addon .nb-hdr-addon-ic'), b = document.querySelector('.nb-hdr-addon').getBoundingClientRect();
          return { w: Math.round(b.width), h: Math.round(b.height), iw: Math.round(i.getBoundingClientRect().width), mask: getComputedStyle(i).webkitMaskImage || getComputedStyle(i).maskImage }; })()`);
        t.expect(ic.w === 32 && ic.h === 32 && ic.iw === 18 && /\/app\/asset\/kmaddon\/km-pane\.svg/.test(ic.mask), 'the button: ' + JSON.stringify(ic));
        for (const p of ['/kmaddon/index.html', '/app/index.html', '/security/index.html'])
          seen.push(await order(t, p, 'settings help line addon bell you', 'admin', bad));
        await t.shot('admin');
        await t.intercept([NONE]);
        seen.push(await order(t, '/kmaddon/index.html', 'settings help line bell you', 'admin, no add-on', bad));
        await t.intercept(NON_ADMIN);
        seen.push(await order(t, '/kmaddon/index.html', 'settings help line addon you', 'no bell', bad));
        t.expect(await t.has('button', /^You: KM User/), 'the page doesn\'t take KM User for who\'s signed in');
        await t.shot('no-bell');
        await t.intercept([...NON_ADMIN, NONE]);
        seen.push(await order(t, '/kmaddon/index.html', 'settings help line you', 'no bell, no add-on', bad));
        for (const [w, phone] of [[1023, false], [390, true]]) {
          await t.intercept([]);
          await t.viewport(w, phone ? 844 : 900, phone);
          seen.push(await order(t, '/kmaddon/index.html', 'settings help line addon bell you', `admin ${w}`, bad));
          await t.shot('admin-' + w);
        }
      } finally {
        await t.intercept([]);
        await t.viewport(1440, 900, false);
      }
      t.ctx.note = seen.join(' | ');
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'addons-drawer', group: 'addons', features: [], timeout: 300,
    title: 'The add-on opens its control beside the page, mounted once and kept between opens; the button again, Escape, ?, the bell and You close it, and opening it closes help',
    run: async (t) => {
      await open(t, '/kmaddon/index.html');
      await t.eval(`window.__kmAddonEv = [], document.addEventListener('nb-header-addon', (e) => __kmAddonEv.push(e.detail)), 0`);
      t.expect(await expanded(t) === 'false', 'the button says it is open before it is');
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      await t.see('KM pane body');
      await t.until(async () => (await mounts(t)) === 1, 'the pane mounted once', 8000);
      t.expect(await expanded(t) === 'true', 'the button does not say it is open');
      t.expect(await t.eval(`document.documentElement.classList.contains('nb-beside')`), 'the drawer is not beside the page');
      const room = await t.eval(`(() => { const d = __km.one('dialog', ${JSON.stringify(PANE)}).getBoundingClientRect(), c = document.querySelector('[data-region="center"]').getBoundingClientRect();
        return { centerRight: Math.round(c.right), drawerLeft: Math.round(d.left) }; })()`);
      t.expect(room.centerRight <= room.drawerLeft + 1, 'the page runs under the drawer: ' + JSON.stringify(room));
      await t.fill('textbox', 'Note', 'kept words');
      await t.shot('open');
      // the button again closes it; opening again shows the same pane, not a new one
      await t.click('button', BTN, { settle: 600 });
      await t.gone('dialog', PANE);
      t.expect(await expanded(t) === 'false', 'closed, the button still says open');
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      t.expect(await t.eval(`__km.one('textbox', 'Note').value`) === 'kept words', 'the pane lost what was typed');
      t.expect(await mounts(t) === 1, 'the pane was mounted again: ' + await mounts(t));
      // Escape closes it, focus back on the button
      await t.press('Escape');
      await t.gone('dialog', PANE);
      t.expect(await t.eval('__km.name(document.activeElement)') === BTN, 'Escape did not put focus back on the button');
      // ? and the add-on share the spot
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      await t.click('link', 'Help', { settle: 800 });
      await t.find('dialog', /help$/i);
      await t.gone('dialog', PANE);
      t.expect(await expanded(t) === 'false', 'help opened, the button still says open');
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      await t.gone('dialog', /help$/i);
      t.expect(await t.eval(`__km.one('link','Help').getAttribute('aria-expanded')`) === 'false', '? still says open');
      // the bell closes it
      await t.click('button', /^Alerts/, { settle: 800 });
      await t.gone('dialog', PANE);
      t.expect(await expanded(t) === 'false', 'the bell closed it, the button still says open');
      await t.press('Escape');
      // You closes it
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      await t.click('button', /^You: /, { settle: 800 });
      await t.gone('dialog', PANE);
      await t.press('Escape');
      t.expect(await mounts(t) === 1, 'the pane was mounted more than once: ' + await mounts(t));
      const ev = await t.eval('__kmAddonEv');
      const opens = ev.filter((e) => e.id === 'kmaddon.pane' && e.open).length, closes = ev.filter((e) => e.id === 'kmaddon.pane' && e.open === false).length;
      t.expect(opens === 5 && closes === 5, 'nb-header-addon events: ' + JSON.stringify(ev));
    },
  },
  {
    id: 'addons-phone', group: 'addons', features: [], timeout: 180,
    title: 'On a phone the add-on stays in the header and its drawer is the kit\'s sheet from the bottom, over a scrim',
    run: async (t) => {
      await t.viewport(390, 844, true);
      try {
        await open(t, '/kmaddon/index.html');
        await t.click('button', BTN, { settle: 800 });
        await t.find('dialog', PANE);
        const sheet = await t.eval(`(() => { const d = __km.one('dialog', ${JSON.stringify(PANE)}), b = d.getBoundingClientRect(), s = document.querySelector('.nb-pop-scrim');
          return { sheet: d.classList.contains('nb-sheet'), left: Math.round(b.left), width: Math.round(b.width), bottom: Math.round(b.bottom), vw: innerWidth, vh: innerHeight, scrim: !!s && !s.hidden }; })()`);
        // Half-Light's sheet floats 8 px in, every corner round
        const inset = (await t.eval(`document.documentElement.getAttribute('data-theme') === 'half-light'`)) ? 8 : 0;
        t.expect(sheet.sheet && sheet.left === inset && sheet.width === sheet.vw - 2 * inset && Math.abs(sheet.bottom - (sheet.vh - inset)) <= 1 && sheet.scrim, 'not a sheet from the bottom: ' + JSON.stringify(sheet));
        await t.see('KM pane body');
        await t.shot('sheet');
        await t.press('Escape');
        await t.gone('dialog', PANE);
      } finally {
        await t.viewport(1440, 900, false);
      }
    },
  },
  {
    id: 'addons-context', group: 'addons', features: [], timeout: 180,
    title: 'ui.context() says what\'s on screen: the app, the header\'s title and opened item, the address and its params, the last 10 addresses this tab went to, the help section, and facts the page adds',
    run: async (t) => {
      await open(t, '/kmaddon/index.html');
      t.expect(await t.eval('typeof document.body.ui.context') === 'function', 'no ui.context');
      await t.eval(`sessionStorage.removeItem('nb-trail'), 0`);
      for (let i = 1; i <= 12; i++) { await t.eval(`location.hash = 'q=step%20${i}&tab=t${i % 2}', 0`); await t.sleep(60); }
      await t.eval(`location.hash = 'q=step%203&tab=t1', 0`);
      await t.sleep(200);
      await t.eval(`(() => { const h = document.querySelector('.nb-hdr').parentElement.api; h.setPath([{ label: 'Daily backup' }, { label: 'Run 4' }]);
        document.body.ui.context.add('rows', () => 3); document.body.ui.context.add('broken', () => { throw new Error('x'); }); })()`);
      const c = await t.eval('document.body.ui.context()');
      const bad = [];
      if (c.app !== 'kmaddon') bad.push('app ' + c.app);
      if (c.title !== 'KM Addon') bad.push('title ' + c.title);
      if (c.address !== 'q=step%203&tab=t1') bad.push('address ' + c.address);
      if (JSON.stringify(c.params) !== JSON.stringify({ q: 'step 3', tab: 't1' })) bad.push('params ' + JSON.stringify(c.params));
      if (JSON.stringify(c.item) !== JSON.stringify([{ label: 'Daily backup' }, { label: 'Run 4' }])) bad.push('item ' + JSON.stringify(c.item));
      const tr = (c.trail || []).map((x) => x.app + '#' + x.address);
      // ten at most, each address once, the newest last
      if (tr.length !== 10 || new Set(tr).size !== 10 || tr[9] !== 'kmaddon#q=step%203&tab=t1' || tr.filter((x) => x === 'kmaddon#q=step%203&tab=t1').length !== 1
        || !c.trail.every((x) => typeof x.t === 'number')) bad.push('trail ' + JSON.stringify(tr));
      if (!('help' in c) || (c.help !== null && typeof c.help !== 'string')) bad.push('help ' + JSON.stringify(c.help));
      if (JSON.stringify(c.page) !== JSON.stringify({ rows: 3 })) bad.push('page ' + JSON.stringify(c.page));
      // another page in the same tab carries the trail on
      await open(t, '/app/index.html');
      const c2 = await t.eval('document.body.ui.context()');
      if (c2.app !== 'app' || c2.trail[c2.trail.length - 1].app !== 'app' || c2.trail.length !== 10) bad.push('trail after another page ' + JSON.stringify(c2.trail.map((x) => x.app + '#' + x.address)));
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'addons-ask', group: 'addons', features: [], timeout: 180,
    title: 'An add-on marked askFromHelp: help has its Ask button; it swaps the drawer to the add-on with ← Help, which goes back to the same section',
    run: async (t) => {
      await open(t, '/kmaddon/index.html');
      await t.eval(`window.__kmAddonEv = [], document.addEventListener('nb-header-addon', (e) => __kmAddonEv.push(e.detail)), 0`);
      const a = await t.eval(`document.querySelector('.nb-hdr').parentElement.api.addons().map((x) => [x.id, x.ask_from_help, x.ask_label])`);
      t.expect(JSON.stringify(a) === JSON.stringify([['kmaddon.pane', true, 'Ask KM']]), 'addons(): ' + JSON.stringify(a));
      await t.click('link', 'Help', { settle: 800 });
      await t.find('dialog', /help$/i);
      await t.see('Still stuck? Ask in your own words.');
      const before = await t.eval('location.hash');
      await t.shot('help-ask');
      await t.click('button', 'Ask KM', { settle: 800 });
      await t.find('dialog', PANE);
      await t.gone('dialog', /help$/i);
      await t.see('KM pane body');
      t.expect(await expanded(t) === 'true', 'the add-on button does not say it is open');
      const ctxHelp = await t.eval('document.body.ui.context().help');
      await t.shot('from-help');
      await t.click('button', 'Back to help', { settle: 800 });
      await t.find('dialog', /help$/i);
      await t.gone('dialog', PANE);
      const after = await t.eval('location.hash');
      t.expect(after === before, 'help came back elsewhere: ' + before + ' → ' + after);
      // opened by its own button, it has no ← Help
      await t.click('button', BTN, { settle: 800 });
      await t.find('dialog', PANE);
      t.expect(!(await t.has('button', 'Back to help')), '← Help shows without help');
      t.expect(await t.eval('document.body.ui.context().help') !== undefined, 'no help in ui.context()');
      await t.press('Escape');
      t.ctx.note = 'help ' + before + ', context.help while open ' + JSON.stringify(ctxHelp);
    },
  },
];
