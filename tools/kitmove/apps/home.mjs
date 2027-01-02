// Applications home (DESIGN.md §X.5, §X.25, v1.21): what Alex OK'd on
// 2026-12-31. Included in Applications' task list. Before the change there
// were two switches instead of sections, so these fail on master, as a new
// feature should.
//
//   home-sections      full width, 24 px from each edge; Your apps / Not active / Offered by your peers, counts, empty ones hidden
//   home-arrange       a real mouse drag moves a tile; the order is the person's (record, reload); Alt+→; Escape cancels; Sort A to Z
//   home-menu          ⋯, right-click and Shift+F10 open the same kit menu; its items in order; Move to start / end;
//                      Room color… only in Half-Light; Turn off / Turn on fit the app; a Not active row has no ⋯,
//                      and right-click and Shift+F10 open its menu at the row
//   home-icon          Change icon: a stock icon, Save, the tile, Details and Newbound search show it; Undo; your own picture
//                      becomes a 256 px PNG; another person still sees Newbound's
//   home-room          Half-Light: Room color… sets the app's --room on its own pages; Automatic gives it back
//   home-touch         touch: a long press opens the menu; hold, then drag, moves the tile
//   home-panels-over   ?, ⚙ and Details open over the apps: no tile moves
//   home-rows-pills    (kit 17, HL-Design's home) the heading is Your apps; 6 tiles a row at 1440 px; Not active as
//                      rows with Turn on and no ⋯; a tile's pill from its unread error alerts and from its moon ("Recording")
//   home-looks-*       pictures: the sections, the menu and Change icon in both looks at 1440, 1023 and 390 px

const CORE = ['app', 'dev', 'security'];
export const homeGroups = {
  home: { A: { apps: CORE } },
  homeicon: { A: { apps: CORE } },
  homeroom: { A: { apps: CORE } },
  hometouch: { A: { apps: CORE } },
  homepill: { A: { apps: [...CORE, 'peer'] } },
};
// a command by name, from the page (api.js's lookupID and json), as the bell does
const exec = (t, lib, ctl, cmd, args) => t.eval(`new Promise((ok) => lookupID(${JSON.stringify(lib)}, ${JSON.stringify(ctl)}, (cid) => json('../app/read', 'lib=${lib}&id=' + encodeURIComponent(cid), (r) => {
  const c = ((r && r.data && r.data.cmd) || []).find((x) => x.name === ${JSON.stringify(cmd)});
  if (!c) return ok({ status: 'err', msg: 'no command' });
  json('../app/exec', 'lib=${lib}&id=' + encodeURIComponent(c.id) + '&args=' + encodeURIComponent(${JSON.stringify(JSON.stringify(args || {}))}), ok);
})))`);

const setTheme = (t, id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
async function open(t, opts = {}) {
  await t.open('/app/index.html', { settle: 1500, ...opts });
  await t.find('button', 'Your apps', { timeout: 15000 });
  await t.eval(`[...document.querySelectorAll('.nb-banner button')].filter((b) => b.textContent.trim() === 'Not now').forEach((b) => b.click())`);
  await t.sleep(400);
}
const order = (t, sec = 'mine') => t.eval(`[...document.querySelectorAll('.apps-sec[data-sec="${sec}"] .applist > .appcard-wrap')].map((x) => x.getAttribute('data-id'))`);
const home = async (t, as = 'admin') => ((await t.http('A', '/app/home', as)).data || {});
const menuItems = (t) => t.eval(`[...document.querySelectorAll('[role=menuitem]')].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim())`);
const toast = (t) => t.eval(`(() => { const x = document.querySelector('.nb-toast'); return x ? x.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`);
const center = (t, sel) => t.eval(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; })()`);
// a real drag: the mouse pressed on one tile, moved in steps, let go on another
async function drag(t, from, to, { cancel = false } = {}) {
  const send = (type, x, y, buttons) => t.page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1 });
  await send('mousePressed', from.x, from.y, 1);
  for (let i = 1; i <= 12; i++) {
    await send('mouseMoved', from.x + (to.x - from.x) * i / 12, from.y + (to.y - from.y) * i / 12, 1);
    await t.sleep(30);
  }
  await t.sleep(250);
  if (cancel) { await t.press('Escape'); await t.sleep(200); }
  await send('mouseReleased', to.x, to.y, 0);
  await t.sleep(700);
}
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8Dwn4GBgYGJgYGBAQAfAwIB9sxv9QAAAABJRU5ErkJggg==';

export const homeTasks = [
  {
    id: 'home-sections', group: 'home', features: ['APPS-01', 'APPS-03', 'APPS-05'], timeout: 180,
    title: 'Applications home: full width, 24 px from each edge; Your apps with its count; empty sections hidden; Not active once an app is off',
    run: async (t) => {
      await open(t);
      const g = await t.eval(`(() => { const c = document.querySelector('.apps-col').getBoundingClientRect(), m = document.querySelector('.apps-main').getBoundingClientRect(), first = document.querySelector('.applist > .appcard-wrap').getBoundingClientRect(); return { left: Math.round(first.left - m.left), right: Math.round(m.right - c.right), width: Math.round(c.width), main: Math.round(m.width) }; })()`);
      t.expect(g.left === 24, 'the tiles don\'t start 24 px from the edge: ' + JSON.stringify(g));
      t.expect(g.width >= g.main - 16, 'the gallery isn\'t full width: ' + JSON.stringify(g));
      t.expect((await t.eval(`document.getElementById('apps-n-mine').textContent`)) === '3', 'Your apps doesn\'t count 3');
      t.expect(!(await t.has('button', 'Not active')) && !(await t.has('button', 'Offered by your peers')), 'an empty section shows');
      t.expect(!(await t.has('switch', /^(Show )?inactive$/i)) && !(await t.has('switch', /^(Show )?available$/i)), 'the old switches are still there');
      await t.shot('sections');
      // an app turned off moves to Not active
      await t.click('button', 'More for Security');
      await t.click('menuitem', 'Turn off', { settle: 2500 });
      await t.find('button', 'Not active', { timeout: 15000 });
      t.expect(JSON.stringify(await order(t, 'off')) === '["security"]', 'Security isn\'t under Not active: ' + JSON.stringify(await order(t, 'off')));
      await t.shot('not-active');
      // its row has no ⋯ (Alex, home-rowmenu B), and its Turn on is on the row
      t.expect(!(await t.has('button', 'More for Security')), 'Security\'s row shows ⋯');
      await t.click('button', 'Turn on Security', { settle: 2500 });
      await t.until(async () => !(await t.has('button', 'Not active')), 'Security is back', 15000);
    },
  },
  {
    id: 'home-arrange', group: 'home', features: ['APPS-55'], timeout: 240,
    title: 'Arrange: a real mouse drag moves a tile and saves the order for the person; Alt+→ moves it; Escape cancels a drag; Sort A to Z',
    run: async (t) => {
      await open(t);
      const before = await order(t);
      t.expect(JSON.stringify(before) === '["app","dev","security"]', 'first order: ' + JSON.stringify(before));
      await drag(t, await center(t, '[data-nb-app="security"]'), await center(t, '[data-nb-app="app"]'));
      t.expect(JSON.stringify(await order(t)) === '["security","app","dev"]', 'the drag left ' + JSON.stringify(await order(t)));
      t.expect((await t.eval('location.pathname')) === '/app/index.html', 'the drag opened an app');
      await t.until(async () => JSON.stringify(((await home(t)).order || {}).mine) === '["security","app","dev"]', 'the order is in the person\'s record', 5000);
      await t.find('button', 'Sort A to Z');
      await t.shot('dragged');
      await open(t);
      t.expect(JSON.stringify(await order(t)) === '["security","app","dev"]', 'the order didn\'t hold after a reload: ' + JSON.stringify(await order(t)));
      // Alt+→ on the tile's link
      await t.eval(`__km.one('link', 'Security').focus()`);
      await t.press('ArrowRight', 1);
      t.expect(JSON.stringify(await order(t)) === '["app","security","dev"]', 'Alt+→ left ' + JSON.stringify(await order(t)));
      // Escape mid-drag: back where it was
      await drag(t, await center(t, '[data-nb-app="dev"]'), await center(t, '[data-nb-app="app"]'), { cancel: true });
      t.expect(JSON.stringify(await order(t)) === '["app","security","dev"]', 'Escape didn\'t cancel the drag: ' + JSON.stringify(await order(t)));
      // Sort A to Z
      await t.click('button', 'Sort A to Z');
      t.expect(JSON.stringify(await order(t)) === '["app","dev","security"]', 'Sort A to Z left ' + JSON.stringify(await order(t)));
      await t.gone('button', 'Sort A to Z');
    },
  },
  {
    id: 'home-touch', group: 'hometouch', features: ['APPS-55', 'APPS-56'], timeout: 180,
    title: 'On a touch screen: a long press opens the tile\'s menu; hold, then drag, moves it',
    run: async (t) => {
      try {
        await t.viewport(390, 844, true);
        await open(t);
        const touch = async (type, p) => t.page.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
        const a = await center(t, '[data-nb-app="dev"]');
        await touch('touchStart', a);
        await t.sleep(700);
        await touch('touchEnd');
        await t.sleep(600);
        const items = await menuItems(t);
        t.expect(items.includes('Details') && items.includes('Change icon…'), 'a long press opened ' + JSON.stringify(items));
        t.expect((await t.eval('location.pathname')) === '/app/index.html', 'a long press opened the app');
        // (the picture comes last: taking one resets the emulated touch screen)
        await t.press('Escape');
        await t.sleep(300);
        const before = await order(t);
        const from = await center(t, '[data-nb-app="security"]'), to = await center(t, '[data-nb-app="app"]');
        await touch('touchStart', from);
        await t.sleep(600);
        for (let i = 1; i <= 12; i++) { await touch('touchMove', { x: from.x + (to.x - from.x) * i / 12, y: from.y + (to.y - from.y) * i / 12 }); await t.sleep(30); }
        await t.sleep(300);
        await touch('touchEnd');
        await t.sleep(800);
        const after = await order(t);
        t.expect(after[0] === 'security' && JSON.stringify(after) !== JSON.stringify(before), 'hold, then drag left ' + JSON.stringify(before) + ' → ' + JSON.stringify(after));
        t.expect(!(await menuItems(t)).length, 'a drag also opened the menu');
        await touch('touchStart', await center(t, '[data-nb-app="dev"]'));
        await t.sleep(700);
        await touch('touchEnd');
        await t.sleep(600);
        await t.shot('long-press-menu');
      } finally {
        await t.viewport(1440, 900, false);
      }
    },
  },
  {
    id: 'home-menu', group: 'home', features: ['APPS-56'], timeout: 240,
    title: 'A tile\'s menu: ⋯, right-click and Shift+F10 open the same kit menu; its items in order; Move to start and end; Room color… only in Half-Light; a Not active row has no ⋯ and its menu opens at the row',
    run: async (t) => {
      await open(t);
      // the person's look may already be Half-Light (KITMOVE_LOOK): Room color… is then in the menu
      const hl = (await t.eval(`document.documentElement.getAttribute('data-theme')`)) === 'half-light';
      await t.click('button', 'More for Development');
      const items = await menuItems(t);
      t.expect(JSON.stringify(items) === JSON.stringify(['Open', 'Details', 'Move to start', 'Move to end', 'Change icon…', ...(hl ? ['Room color…'] : []), 'Turn off']), 'the menu: ' + JSON.stringify(items));
      await t.shot('menu');
      await t.press('Escape');
      // right-click: the same menu
      const c = await center(t, '[data-nb-app="development"], [data-nb-app="dev"]');
      await t.page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: c.x, y: c.y, button: 'right', buttons: 2, clickCount: 1 });
      await t.page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: c.x, y: c.y, button: 'right', buttons: 0, clickCount: 1 });
      await t.sleep(500);
      t.expect(JSON.stringify(await menuItems(t)) === JSON.stringify(items), 'right-click opened ' + JSON.stringify(await menuItems(t)));
      t.expect((await t.eval('location.pathname')) === '/app/index.html', 'right-click opened the app');
      await t.press('Escape');
      // Shift+F10 on the tile
      await t.eval(`__km.one('link', 'Development').focus()`);
      await t.press('F10', 8);
      t.expect(JSON.stringify(await menuItems(t)) === JSON.stringify(items), 'Shift+F10 opened ' + JSON.stringify(await menuItems(t)));
      await t.press('Escape');
      // Move to end, Move to start
      await t.click('button', 'More for Applications');
      t.expect(!(await menuItems(t)).includes('Turn off'), 'Applications offers Turn off');
      await t.click('menuitem', 'Move to end');
      t.expect(JSON.stringify(await order(t)) === '["dev","security","app"]', 'Move to end left ' + JSON.stringify(await order(t)));
      await t.click('button', 'More for Applications');
      await t.click('menuitem', 'Move to start');
      t.expect(JSON.stringify(await order(t)) === '["app","dev","security"]', 'Move to start left ' + JSON.stringify(await order(t)));
      // a Not active row has no ⋯ (Alex, home-rowmenu B): right-click and
      // Shift+F10 open its menu at the row, and its Turn on is in it
      await t.click('button', 'More for Security');
      await t.click('menuitem', 'Turn off', { settle: 2500 });
      await t.find('button', 'Turn on Security', { timeout: 15000 });
      t.expect(!(await t.has('button', 'More for Security')), 'Security\'s row shows ⋯');
      const rowItems = ['Details', 'Change icon…', ...(hl ? ['Room color…'] : []), 'Turn on'];
      const rowSel = '#apps-list-off > .appcard-wrap[data-id=security]';
      const rc = await center(t, rowSel);
      await t.page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rc.x, y: rc.y, button: 'right', buttons: 2, clickCount: 1 });
      await t.page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rc.x, y: rc.y, button: 'right', buttons: 0, clickCount: 1 });
      await t.sleep(500);
      t.expect(JSON.stringify(await menuItems(t)) === JSON.stringify(rowItems), 'right-click on the row opened ' + JSON.stringify(await menuItems(t)));
      const at = await t.eval(`(() => { const r = document.querySelector(${JSON.stringify(rowSel)}).getBoundingClientRect(), m = document.querySelector('.nb-tmenu').getBoundingClientRect(); return { gap: Math.round(m.top - r.bottom), above: Math.round(r.top - m.bottom), left: Math.round(m.left - r.left), right: Math.round(r.right - m.right) }; })()`);
      // under the row (or above it, near the window's foot), inside its edges, ending at its end
      t.expect(((at.gap >= 0 && at.gap <= 12) || (at.above >= 0 && at.above <= 12)) && at.left >= 0 && at.right >= 0 && at.right <= 2, 'the row\'s menu isn\'t at the row: ' + JSON.stringify(at));
      await t.shot('row-menu', { keepFocus: true }); // Escape must reach the menu
      await t.press('Escape');
      t.expect(await t.eval(`document.activeElement === document.querySelector(${JSON.stringify(rowSel + ' .appcard-open')})`), 'Escape didn\'t go back to the row');
      t.expect(!(await t.eval(`document.querySelector(${JSON.stringify(rowSel + ' .appcard-open')}).hasAttribute('aria-haspopup')`)), 'the row\'s link says it opens a menu');
      await t.press('F10', 8);
      t.expect(JSON.stringify(await menuItems(t)) === JSON.stringify(rowItems), 'Shift+F10 on the row opened ' + JSON.stringify(await menuItems(t)));
      await t.click('menuitem', 'Turn on', { settle: 2500 });
      await t.until(async () => !(await t.has('button', 'Not active')), 'Turn on in the row\'s menu brings Security back', 15000);
      // Half-Light: Room color… after Change icon…
      await setTheme(t, 'half-light');
      try {
        await open(t);
        await t.click('button', 'More for Development');
        t.expect(JSON.stringify(await menuItems(t)) === JSON.stringify(['Open', 'Details', 'Move to start', 'Move to end', 'Change icon…', 'Room color…', 'Turn off']), 'the menu in Half-Light: ' + JSON.stringify(await menuItems(t)));
        await t.shot('menu-half-light');
        await t.press('Escape');
      } finally {
        await setTheme(t, 'graphite');
      }
    },
  },
  {
    id: 'home-icon', group: 'homeicon', features: ['APPS-57'], timeout: 240,
    title: 'Change icon: a stock icon shows on the tile, in Details and in Newbound search; Undo; your own picture is saved as a 256 px PNG; others still see Newbound\'s',
    run: async (t) => {
      await open(t);
      await t.click('button', 'More for Security');
      await t.click('menuitem', 'Change icon…');
      await t.find('heading', 'Change icon');
      await t.see('Only for you, wherever you sign in to this Newbound.');
      t.expect(await t.eval(`document.querySelector('.ai-save').disabled`), 'Save can be pressed before a pick');
      await t.click('button', 'Music');
      await t.shot('picker');
      await t.click('button', 'Save');
      await t.until(async () => /Security has your icon now\. Only you see it\./.test(await toast(t)), 'the toast', 5000);
      t.expect(((await home(t)).icons || {}).security === 's:music', 'the record: ' + JSON.stringify(await home(t)));
      const tile = await t.eval(`getComputedStyle(document.querySelector('[data-nb-app="security"] .appcard')).backgroundImage`);
      t.expect(/stock\/music\.svg/.test(tile), 'the tile shows ' + tile);
      t.expect(/stock\/music\.svg/.test(await t.eval(`document.querySelector('.appinfo-image').getAttribute('src')`)), 'Details doesn\'t show it');
      await t.see('Your own. Only you see it.');
      await t.shot('details-own');
      // Newbound search shows it too
      await t.press('Escape');
      await t.eval(`document.body.ui.find.open()`);
      await t.page.type('Secur');
      await t.sleep(800);
      const row = await t.eval(`[...document.querySelectorAll('.nb-find-it')].filter((x) => /Security/.test(x.textContent)).map((x) => (x.querySelector('img') || {}).src || '')[0] || ''`);
      t.expect(/stock\/music\.svg/.test(row), 'Newbound search shows ' + row);
      await t.press('Escape');
      // another person sees Newbound's
      t.expect(!((await home(t, 'tester')).icons || {}).security, 'another person has the icon too');
      // Undo, from a new change: back to the original, then Undo
      await t.click('button', 'More for Security');
      await t.click('menuitem', 'Change icon…');
      await t.click('button', 'Back to the original');
      await t.until(async () => /Security shows Newbound’s icon again\./.test(await toast(t)), 'the toast', 5000);
      t.expect(!((await home(t)).icons || {}).security, 'Back to the original left ' + JSON.stringify(await home(t)));
      await t.click('button', 'Undo');
      await t.until(async () => ((await home(t)).icons || {}).security === 's:music', 'Undo puts it back', 5000);
      // your own picture: any size, saved as a 256 px PNG
      await t.click('button', 'Change icon');
      await t.eval(`(() => { const b = atob(${JSON.stringify(PNG)}), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
        const dt = new DataTransfer(); dt.items.add(new File([a], 'dot.png', { type: 'image/png' })); const i = document.querySelector('.ai-file'); i.files = dt.files; i.dispatchEvent(new Event('change')); })()`);
      await t.until(() => t.eval(`!document.querySelector('.ai-save').disabled`), 'the file is picked', 5000);
      await t.click('button', 'Save');
      await t.until(async () => /^data:image\/png;base64,/.test(((await home(t)).icons || {}).security || ''), 'the picture is saved', 5000);
      const size = await t.eval(`new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth + 'x' + i.naturalHeight); i.src = document.body.ui.home.now().icons.security; })`);
      t.expect(size === '256x256', 'the picture is ' + size);
      // a file that isn't a picture
      await t.click('button', 'Change icon');
      await t.eval(`(() => { const dt = new DataTransfer(); dt.items.add(new File(['%PDF'], 'notes.pdf', { type: 'application/pdf' })); const i = document.querySelector('.ai-file'); i.files = dt.files; i.dispatchEvent(new Event('change')); })()`);
      await t.see('notes.pdf isn’t a picture. Pick a PNG, JPG, WebP or SVG.');
      await t.shot('picker-not-a-picture');
    },
  },
  {
    id: 'home-room', group: 'homeroom', features: ['APPS-58'], timeout: 240,
    title: 'Half-Light: Room color… sets the app\'s room on its own pages, for this person; Automatic gives it back',
    run: async (t) => {
      await open(t);
      await setTheme(t, 'half-light');
      try {
        await open(t);
        await t.click('button', 'More for Security');
        await t.click('menuitem', 'Room color…');
        await t.find('radio', '#e2725b');
        await t.shot('room-color');
        await t.click('radio', '#e2725b');
        await t.until(async () => ((await home(t)).rooms || {}).security === '#e2725b', 'the record', 5000);
        t.expect((await t.eval(`document.querySelector('[data-nb-app="security"]').style.getPropertyValue('--nb-tile-room')`)) === '#e2725b', 'the tile\'s --nb-tile-room');
        await t.open('/security/index.html', { settle: 2000 });
        t.expect((await t.eval(`document.body.ui.room.current()`)) === '#e2725b', 'Security\'s --room is ' + await t.eval(`document.body.ui.room.current()`));
        await t.shot('security-coral');
        await open(t);
        await t.click('button', 'More for Security');
        await t.click('menuitem', 'Room color…');
        await t.click('radio', /^Automatic/);
        await t.until(async () => !((await home(t)).rooms || {}).security, 'Automatic clears it', 5000);
        await t.open('/security/index.html', { settle: 2000 });
        t.expect((await t.eval(`document.body.ui.room.current()`)) !== '#e2725b', 'Automatic left the coral room');
      } finally {
        await setTheme(t, 'graphite');
      }
    },
  },
  {
    id: 'home-panels-over', group: 'home', features: ['APPS-59'], timeout: 180,
    title: 'On Applications home, ?, ⚙ and Details open over the apps: no tile moves',
    run: async (t) => {
      await open(t);
      const where = () => t.eval(`[...document.querySelectorAll('.applist > .appcard-wrap')].map((x) => { const b = x.getBoundingClientRect(); return Math.round(b.left) + ',' + Math.round(b.top) + ',' + Math.round(b.width); }).join(' ')`);
      const w0 = await where();
      for (const [open1, what] of [[async () => t.click('link', 'Help'), 'help'], [async () => t.click('button', 'Settings'), 'settings'], [async () => { await t.click('button', 'More for Development'); await t.click('menuitem', 'Details'); }, 'details']]) {
        await open1();
        await t.sleep(900);
        t.expect(!(await t.eval(`document.documentElement.classList.contains('nb-beside')`)), what + ' opened beside the page');
        t.expect((await where()) === w0, what + ' moved the tiles: ' + w0 + ' → ' + await where());
        await t.shot('over-' + what);
        await t.press('Escape');
        await t.sleep(400);
      }
    },
  },
  {
    id: 'home-rows-pills', group: 'homepill', features: ['APPS-01', 'APPS-03', 'APPS-62'], timeout: 240,
    title: 'HL-Design\'s home (kit 17): the heading is Your apps; tiles 200 px tall, 6 a row at 1440 px; Not active as rows with Turn on; a tile\'s pill from its unread error alerts and from its own moon',
    run: async (t) => {
      await t.viewport(1440, 900, false);
      await open(t);
      if (!(await t.has('heading', /^Your apps/))) throw new Error('no Your apps heading: Applications home before kit 17');
      t.expect(!(await t.has('heading', 'On this device')), 'the old heading is still there');
      const g = await t.eval(`(() => { const w = [...document.querySelectorAll('#apps-list-mine > .appcard-wrap')].map((e) => e.getBoundingClientRect()); const m = document.querySelector('#apps-list-mine').getBoundingClientRect(); return { n: w.length, h: Math.round(w[0].height), w: Math.round(w[0].width), gap: Math.round(w[1].left - w[0].right), cols: Math.round((m.width + 12) / (w[0].width + 12)) }; })()`);
      t.expect(g.h === 200 && g.gap === 12 && g.cols === 6 && g.w >= 200, 'the tiles aren\'t 200 px tall, 12 px apart, 6 a row: ' + JSON.stringify(g));
      // Not active: a row with its own Turn on
      await t.click('button', 'More for Security');
      await t.click('menuitem', 'Turn off', { settle: 2500 });
      await t.find('button', 'Turn on Security', { timeout: 15000 });
      const row = await t.eval(`(() => { const e = document.querySelector('#apps-list-off > .appcard-wrap[data-id=security]'); const b = e.getBoundingClientRect(); return { h: Math.round(b.height), row: e.classList.contains('nb-tile-row'), more: getComputedStyle(e.querySelector('.maximize-app-icon')).display }; })()`);
      t.expect(row.h === 64 && row.row && row.more === 'none', 'Security isn\'t a 64 px row without ⋯: ' + JSON.stringify(row));
      await t.shot('row');
      await t.click('button', 'Turn on Security', { settle: 2500 });
      await t.until(async () => !(await t.has('button', 'Not active')), 'Turn on on the row brings Security back', 15000);
      // the pill: two unread error alerts of Peers
      await open(t);
      t.expect(!(await t.eval(`!!document.querySelector('.appcard-pill')`)), 'a pill with nothing to say');
      const on = await exec(t, 'app', 'alerts', 'set_kind', { kind: 'peer.offline', on: true });
      t.expect(on && on.status === 'ok', 'set_kind: ' + JSON.stringify(on));
      for (const title of ['Studio Mac went offline', 'Kitchen Pi went offline']) {
        const r = await exec(t, 'app', 'alerts', 'notify', { alert: { kind: 'peer.offline', title, level: 'error' } });
        t.expect(r && r.status === 'ok', 'notify: ' + JSON.stringify(r));
      }
      const pill = (id) => t.eval(`(() => { const p = document.querySelector('.appcard-wrap[data-id=${id}] > .appcard-pill'); if (!p) return null; const b = p.getBoundingClientRect(), tb = p.parentNode.getBoundingClientRect(); return { kind: p.getAttribute('data-nb-pill'), text: p.textContent, below: Math.round(b.top - tb.bottom), mid: Math.round(b.left + b.width / 2 - (tb.left + tb.width / 2)) }; })()`);
      await t.until(async () => ((await pill('peer')) || {}).text === '2 alerts', 'the alerts change makes the Peers pill', 15000);
      const p = await pill('peer');
      t.expect(p.kind === 'warn' && p.below === 9 && Math.abs(p.mid) <= 1, 'the Peers pill: ' + JSON.stringify(p));
      // one that records: Security's moon, as a camera's would answer (the page's calls are answered here)
      await t.eval(`(() => { const real = window.json; window.json = function(cmd, vars, cb) {
        if (cmd === '../app/exec' && /lib=peer/.test(vars || '')) return real(cmd, vars, (r) => { if (r && r.status === 'ok' && Array.isArray(r.data)) r.data.push({ moon: 'security.rec', lib: 'security', cmd: 'moon', scope: 'peer' }); cb(r); });
        if (cmd === '../security/moon') return setTimeout(() => cb({ status: 'ok', data: { show: true, mark: 'rec' } }), 10);
        return real.apply(this, arguments); }; document.dispatchEvent(new Event('visibilitychange')); })()`);
      await t.until(async () => ((await pill('security')) || {}).text === 'Recording', 'Security\'s moon makes a Recording pill', 10000);
      t.expect((await pill('security')).kind === 'live' && (await t.eval(`!!document.querySelector('.appcard-wrap[data-id=security] > .appcard-pill .nb-dot.bad')`)), 'Recording has no red dot');
      await t.shot('pills');
      // read in the bell (Mark all read): the alerts pill goes
      await t.click('button', /^Alerts/);
      await t.click('button', 'Mark all read');
      await t.press('Escape');
      await t.until(async () => !(await pill('peer')), 'reading the alerts takes the pill away', 35000);
    },
  },
  ...['graphite', 'half-light'].map((look) => ({
    id: 'home-looks-' + look, group: 'home', features: [], timeout: 600,
    title: 'Pictures in ' + (look === 'graphite' ? 'Graphite' : 'Half-Light') + ': the sections, a tile\'s menu and Change icon at 1440, 1023 and 390 px',
    run: async (t) => {
      try {
        await t.viewport(1440, 900, false);
        await open(t);
        await setTheme(t, look);
        for (const [w, phone] of [[1440, false], [1023, false], [390, true]]) {
          await t.viewport(w, phone ? 844 : 900, phone);
          await open(t);
          await t.shot(`${w}-home`);
          await t.click('button', 'More for Development');
          await t.shot(`${w}-menu`);
          await t.click('menuitem', 'Change icon…');
          await t.find('heading', 'Change icon');
          await t.shot(`${w}-picker`, { full: phone });
        }
      } finally {
        await t.viewport(1440, 900, false);
        await open(t);
        await setTheme(t, 'graphite');
      }
    },
  })),
];
