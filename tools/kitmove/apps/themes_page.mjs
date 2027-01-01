// Applications ▸ Themes (DESIGN.md §X.17, v1.18; the page as built, v1.20
// text): the page where themes live, Alex's picks of 2026-12-31. Included in
// Applications' task list. Before the page existed none of this was there, so
// these fail on master, as a new feature should.
//
//   themes-page        #themes: the heading, the cards (Graphite, Half-Light), the header's step, New theme,
//                      Move your look, Which apps follow your theme
//   themes-drawer      a theme's drawer: Built in, the contrast check, Use it (toast with Undo), Try, Edit a copy
//   themes-try         Try in this tab: the banner, nothing saved (record, this browser), Stop trying, leaving ends it
//   themes-editor      Edit a copy of Half-Light: the step, the sliders, Save waits for contrast, Fix contrast,
//                      Save makes a theme of yours; Half-Light itself never changes
//   themes-own         your own theme: Edit (not a copy), Use it, the You menu's third row "from Themes",
//                      Remove with the typed name puts you back on Graphite
//   themes-move        Export and Import: a good file applies at once with Undo; a file that isn't a look,
//                      and one that loads from outside, are refused and nothing changes
//   themes-you         the You menu: the v1.18 line, More themes… opens Themes; ⚙'s For you row opens it too
//   themes-not-admin   someone who isn't an admin: no More themes…, and Applications (Themes too) says No access
//   themes-record      app.app.set_look: only colors and sizes, the person's own record, set_theme keeps the list
//   themes-looks-*     pictures: the page, a drawer and the editor in both looks at 1440, 1023 and 390 px
//   theme-weak-device  a computer without a graphics card (kit 12): Half-Light's person sees Graphite here, found by
//                      the driver's name (app.ui) or by Half-Light's script (fx.weak); their record keeps Half-Light;
//                      Themes says so in one line; Show it here anyway, and back; trying it in a tab still shows it

const CORE = ['app', 'dev', 'security'];
export const themesPageGroups = {
  // KM Plain: a published app on the kit that anyone signed in may open (the
  // core pages send someone who isn't an admin away)
  themespage: { A: { apps: CORE }, setup: [['gear_app', 'A', 'kmplain', 'KM Plain']] },
  themesown: { A: { apps: CORE } },
  themesmove: { A: { apps: CORE } },
  themesrecord: { A: { apps: CORE } },
  themesweak: { A: { apps: CORE } },
};

const UIJS = 'document.body.ui';
const setTheme = (t, id) => t.eval(`new Promise((ok) => ${UIJS}.theme.set(${JSON.stringify(id)}, ok))`);
async function open(t, hash = '#themes', opts = {}) {
  await t.open('/app/index.html' + hash, { settle: 1500, ...opts });
  await t.until(() => t.eval(`!!document.querySelector('.nb-hdr .nb-hdr-gear')`), 'the header', 15000);
  // the first-visit banners (alerts, Start with this computer): put away, even under an open drawer
  await t.eval(`[...document.querySelectorAll('.nb-banner button')].filter((b) => b.textContent.trim() === 'Not now').forEach((b) => b.click())`);
  await t.sleep(300);
  if (hash.indexOf('edit=') > -1) await t.find('textbox', 'Theme name', { timeout: 15000 });
  else if (hash.indexOf('#themes') === 0) await t.find('heading', 'Themes', { timeout: 15000 });
}
async function record(t, as = 'admin') { return (await t.http('A', '/app/theme', as)).data || {}; }
const cur = (t) => t.eval(`document.documentElement.getAttribute('data-theme')`);
const toast = (t) => t.eval(`(() => { const x = document.querySelector('.nb-toast'); return x ? x.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`);
const steps = (t) => t.eval(`(() => { const h = document.querySelector('.nb-hdr'); return [...h.querySelectorAll('.nb-hdr-title, .nb-hdr-steps a, .nb-hdr-steps span[aria-current]')].map((e) => e.textContent.trim()).filter(Boolean); })()`);
const contrastPass = (t) => t.eval(`(() => { const n = document.querySelector('.tm-ccn'); return n ? n.textContent : ''; })()`);
// a file chosen in the hidden file field (Import…)
async function importFile(t, text) {
  await t.eval(`(() => { const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(text)}], 'look.nbtheme', { type: 'application/json' }));
    const i = document.querySelector('.tm-file'); i.files = dt.files; i.dispatchEvent(new Event('change')); })()`);
  await t.sleep(1500);
}
async function makeTheme(t, name) {
  await open(t, '#themes&edit=half-light&copy');
  await t.find('textbox', 'Theme name');
  await t.fill('textbox', 'Theme name', name);
  await t.until(() => t.eval(`!document.querySelector('.tm-save').disabled`), 'Save can be pressed', 8000);
  await t.click('button', 'Save as new theme');
  await t.until(() => t.eval(`location.hash === '#themes'`), 'back on Themes', 8000);
  const r = await record(t);
  const mine = (r.themes || []).find((x) => x.name === name);
  t.expect(mine, `saving made no theme “${name}” in the person's record: ${JSON.stringify(r)}`);
  return mine;
}

export const themesPageTasks = [
  {
    id: 'themes-page', group: 'themespage', features: [], timeout: 180,
    title: 'Applications ▸ Themes: the heading, the two built-ins as cards, the step in the header, New theme, Move your look, which apps follow your theme',
    run: async (t) => {
      await open(t, '#themes');
      await t.find('heading', 'Themes');
      await t.see('How Newbound looks for you, wherever you sign in to this Newbound. Each person picks their own.');
      await t.find('button', /^Graphite, Built in · Default/);
      await t.find('button', /^Half-Light, Built in/);
      const s = await steps(t);
      t.expect(JSON.stringify(s) === JSON.stringify(['Applications', 'Themes']), 'the header says ' + JSON.stringify(s) + ', not Applications ▸ Themes');
      await t.find('button', 'New theme');
      await t.find('heading', 'Move your look');
      await t.find('button', 'Export…');
      await t.find('button', 'Import…');
      await t.find('heading', 'Which apps follow your theme');
      await t.until(() => t.eval(`/\\d+ of \\d+/.test((document.querySelector('.tm-cnt') || {}).textContent || '')`), 'the count', 10000);
      const n = await t.eval(`document.querySelector('.tm-cnt').textContent`);
      t.ctx.note = 'follow: ' + n;
      // the cards are real pages in their theme, drawn small (frames, no scripts)
      const frames = await t.eval(`[...document.querySelectorAll('.tm-cardb .tm-frame')].map((f) => [f.getAttribute('sandbox'), f.contentDocument && f.contentDocument.documentElement.getAttribute('data-theme')])`);
      t.expect(frames.length === 2 && frames.every((f) => f[0] === 'allow-same-origin'), 'the cards\' pictures aren\'t script-free frames: ' + JSON.stringify(frames));
      t.expect(frames[0][1] === 'graphite' && frames[1][1] === 'half-light', 'the cards show the wrong themes: ' + JSON.stringify(frames));
      await t.shot('page');
      // the title goes back to the gallery of apps
      await t.click('link', 'Applications');
      await t.until(() => t.eval(`location.hash === ''`), 'back on Applications', 5000);
      await t.find('heading', /^(On this device|Your apps)/);
    },
  },
  {
    id: 'themes-drawer', group: 'themespage', features: [], timeout: 180,
    title: 'A theme\'s drawer: what it is, the contrast check, Use it with Undo, Try in this tab, Edit a copy',
    run: async (t) => {
      await open(t, '#themes');
      await t.click('button', /^Half-Light, Built in/);
      await t.find('dialog', 'Half-Light');
      await t.see('Colors and shapes only. A theme can’t load anything, run code or change what an app does.');
      await t.until(() => t.eval(`/Passes the contrast check|Fails the contrast check/.test(document.querySelector('.tm-cc1').textContent)`), 'the contrast check', 10000);
      const cc = await t.eval(`document.querySelector('.tm-cc1').textContent`);
      t.expect(/Passes/.test(cc), 'Half-Light fails its own contrast check: ' + cc);
      await t.find('button', 'Try in this tab');
      await t.find('button', 'Edit a copy');
      t.expect(!(await t.has('button', /^Remove/)), 'a built-in theme offers Remove');
      await t.shot('drawer');
      await t.click('button', 'Use it');
      await t.until(async () => (await record(t)).theme === 'half-light', 'the record says half-light', 5000);
      // the toast comes with the save's answer: after the look's first frame, which a
      // headless browser draws in software (up to a second with Half-Light's glass)
      await t.until(async () => /Half-Light is your theme now\./.test(await toast(t)), 'the toast after Use it', 5000);
      t.expect((await cur(t)) === 'half-light', 'the page isn\'t in Half-Light');
      await t.click('button', 'Undo');
      await t.until(async () => (await record(t)).theme === 'graphite', 'Undo goes back to Graphite', 5000);
    },
  },
  {
    id: 'themes-try', group: 'themespage', features: [], timeout: 180,
    title: 'Try in this tab: a banner says so, nothing is saved, Stop trying and leaving Themes end it',
    run: async (t) => {
      await open(t, '#themes&theme=half-light');
      await t.find('dialog', 'Half-Light');
      const before = await record(t);
      await t.click('button', 'Try in this tab');
      await t.see('Trying Half-Light in this tab only. Nothing is saved.');
      t.expect((await cur(t)) === 'half-light', 'the tab isn\'t in Half-Light while trying it');
      t.expect((await record(t)).theme === before.theme, 'trying a theme saved it in the person\'s record');
      t.expect((await t.eval(`localStorage.getItem('nb-theme') || 'graphite'`)) === before.theme, 'trying a theme changed this browser\'s copy of the person\'s theme');
      await t.shot('trying');
      // the banner's own Stop trying (the drawer, beside the page, has one too)
      await t.click('button', 'Close');
      await t.click('button', 'Stop trying');
      await t.notSee('Trying Half-Light in this tab only. Nothing is saved.');
      t.expect((await cur(t)) === before.theme, 'Stop trying left the tab in ' + await cur(t));
      // leaving Themes ends a try too
      await t.click('button', /^Half-Light, Built in/);
      await t.click('button', 'Try in this tab');
      await t.eval(`${UIJS}.go({})`);
      await t.sleep(800);
      t.expect((await cur(t)) === before.theme, 'leaving Themes kept the tried theme on');
    },
  },
  {
    id: 'themes-editor', group: 'themesown', features: [], timeout: 240,
    title: 'Edit a copy of Half-Light: a step, sliders, Save waits for contrast, Fix contrast, Save makes a theme of yours; Half-Light never changes',
    run: async (t) => {
      await open(t, '#themes&theme=half-light');
      const hl0 = await t.eval(`new Promise((ok) => ${UIJS}.theme.css('half-light', ok))`);
      await t.click('button', 'Edit a copy');
      await t.find('textbox', 'Theme name');
      const s = await steps(t);
      t.expect(JSON.stringify(s) === JSON.stringify(['Applications', 'Themes', 'My Half-Light']), 'the header says ' + JSON.stringify(s));
      t.expect(!(await t.has('button', 'New theme')), 'the page action stays in the editor');
      await t.see('A copy of Half-Light. Half-Light itself never changes.');
      await t.until(async () => /7 of 7 pass/.test(await contrastPass(t)), 'the contrast check', 10000);
      await t.shot('editor');
      // words too dark to read: Save waits and says why
      await t.click('button', /^Words/);
      await t.eval(`(() => { const r = document.querySelectorAll('.tm-cedit input[type=range]')[2]; r.value = 12; r.dispatchEvent(new Event('input')); })()`);
      await t.until(async () => !/7 of 7/.test(await contrastPass(t)), 'the check sees it', 5000);
      t.expect(await t.eval(`document.querySelector('.tm-save').disabled`), 'Save can be pressed while words fail contrast');
      await t.see('Fix contrast first:');
      await t.shot('editor-failing');
      await t.click('button', 'Fix contrast');
      await t.until(async () => /7 of 7 pass/.test(await contrastPass(t)), 'Fix contrast fixes it', 5000);
      t.expect(/Contrast fixed:/.test(await toast(t)), 'no toast after Fix contrast: ' + await toast(t));
      // a corner slider: the preview follows at once
      await t.click('button', /^Shape/);
      await t.eval(`(() => { const r = document.querySelector('#tm-sl-rc'); r.value = 4; r.dispatchEvent(new Event('input')); })()`);
      await t.sleep(300);
      const rc = await t.eval(`getComputedStyle(document.querySelector('.tm-pvbox iframe').contentDocument.documentElement).getPropertyValue('--radius-control').trim()`);
      t.expect(rc === '4px', 'the preview\'s corners didn\'t follow the slider: ' + rc);
      await t.fill('textbox', 'Theme name', 'Harbor');
      await t.click('button', 'Save as new theme');
      await t.until(() => t.eval(`location.hash === '#themes'`), 'back on Themes', 8000);
      await t.find('button', /^Harbor, Made by you, from Half-Light/);
      const r = await record(t);
      const h = (r.themes || []).find((x) => x.name === 'Harbor');
      t.expect(h && h.base === 'half-light' && h.v['radius-control'] === '4px' && h.v.text, 'the record lacks Harbor or its values: ' + JSON.stringify(r));
      const bad = Object.values(h.v).filter((v) => !/^[A-Za-z0-9#.,%() \/-]+$/.test(v) || /url/i.test(v));
      t.expect(!bad.length, 'Harbor holds more than colors and sizes: ' + bad.join(', '));
      const hl1 = await t.eval(`new Promise((ok) => ${UIJS}.theme.css('half-light', ok))`);
      t.expect(hl0 === hl1, 'saving a copy changed Half-Light itself');
      t.ctx.note = 'Harbor: ' + Object.keys(h.v).join(', ');
    },
  },
  {
    id: 'themes-own', group: 'themesown', features: [], timeout: 240,
    title: 'A theme of yours: Edit (no copy), Use it, the You menu\'s third row "from Themes", Remove after its typed name puts you back on Graphite',
    run: async (t) => {
      const mine = await makeTheme(t, 'Ember');
      await open(t, '#themes&theme=' + mine.id);
      await t.find('dialog', 'Ember');
      await t.find('button', 'Edit');
      t.expect(!(await t.has('button', 'Edit a copy')), 'your own theme offers Edit a copy');
      await t.click('button', 'Use it');
      await t.until(async () => (await record(t)).theme === mine.id, 'Ember is in use', 5000);
      t.expect((await cur(t)) === mine.id, 'the page isn\'t in Ember');
      // css under its own id, its base's id changed to it
      const css = await t.eval(`(document.getElementById('nb-theme-css') || {}).textContent || ''`);
      t.expect(css.indexOf('data-theme="' + mine.id + '"') > -1 && css.indexOf('data-theme="half-light"') < 0, 'Ember\'s css isn\'t under its own id');
      await t.click('button', 'Close');
      await t.click('button', /^You: /);
      await t.find('radio', /^Ember/);
      await t.see('from Themes');
      await t.shot('you-menu-own');
      await t.press('Escape');
      // Remove: the typed name, then back on Graphite
      await open(t, '#themes&theme=' + mine.id);
      await t.click('button', 'Remove Ember');
      await t.fill('textbox', /Type/, 'Ember');
      await t.click('button', 'Remove', { exact: true });
      await t.until(async () => (await record(t)).theme === 'graphite', 'back on Graphite', 8000);
      t.expect(!((await record(t)).themes || []).some((x) => x.id === mine.id), 'Ember is still in the record');
      t.expect(/Ember removed\./.test(await toast(t)), 'no toast after Remove: ' + await toast(t));
      t.expect((await cur(t)) === 'graphite', 'the page isn\'t back in Graphite');
    },
  },
  {
    id: 'themes-move', group: 'themesmove', features: [], timeout: 240,
    title: 'Move your look: Export saves a .nbtheme file; Import applies a good one at once with Undo, refuses one that isn\'t a look or loads from outside',
    run: async (t) => {
      const mine = await makeTheme(t, 'Linen');
      await open(t, '#themes');
      // Export: the file the button would save
      const file = await t.eval(`new Promise((ok) => { const U = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then(ok); URL.createObjectURL = U; return U.call(URL, b); };
        [...document.querySelectorAll('button')].find((b) => b.textContent === 'Export…').click(); })`);
      const o = JSON.parse(file);
      t.expect(o.kind === 'newbound-look' && o.themes.length === 1 && o.themes[0].id === mine.id, 'the exported file isn\'t this person\'s look: ' + file.slice(0, 300));
      t.expect(/Exported your look as admin-look\.nbtheme\./.test(await toast(t)), 'no toast after Export: ' + await toast(t));
      // a file that isn't a look
      const r0 = await record(t);
      await importFile(t, 'hello');
      await t.see('That file isn’t a Newbound look. Nothing changed.');
      // a look that loads from outside
      await importFile(t, JSON.stringify({ kind: 'newbound-look', version: 1, theme: 'x', themes: [{ id: 'x', name: 'X', base: 'graphite', v: { ground: 'url(http://example.com/a.png)' } }] }));
      await t.see('Its themes hold more than colors and sizes, so nothing was imported.');
      t.expect(JSON.stringify(await record(t)) === JSON.stringify(r0), 'a refused file changed the person\'s record');
      await t.shot('import-refused');
      // a good one: applies at once, Undo puts it back
      const other = { kind: 'newbound-look', version: 1, theme: 'ember-1', themes: [{ id: 'ember-1', name: 'Ember', from: 'Half-Light', base: 'half-light', room: false, v: { accent: '#e2725b', 'tm-accent': '#e2725b' } }] };
      await importFile(t, JSON.stringify(other));
      await t.until(async () => (await record(t)).theme === 'ember-1', 'Ember is in use', 5000);
      t.expect(/Imported your look: Ember\./.test(await toast(t)), 'no toast after Import: ' + await toast(t));
      t.expect(((await record(t)).themes || []).length === 2, 'Import didn\'t add Ember next to Linen');
      await t.click('button', 'Undo');
      await t.until(async () => (await record(t)).theme === r0.theme && ((await record(t)).themes || []).length === 1, 'Undo puts the look back', 8000);
    },
  },
  {
    id: 'themes-you', group: 'themespage', features: [], timeout: 180,
    title: 'The You menu: the v1.18 line and More themes…, which opens Themes; ⚙\'s For you row opens Themes too',
    run: async (t) => {
      await t.open('/security/index.html', { settle: 1500 });
      await t.click('button', /^You: /);
      await t.see('Applies at once, only for you, wherever you sign in to this Newbound.');
      await t.find('link', 'More themes…');
      t.expect(!(await t.eval(`!!document.querySelector('.nb-you-rows .nb-you-more')`)), 'More themes… is inside the theme radios');
      await t.shot('you-menu');
      await t.click('link', 'More themes…');
      await t.until(() => t.eval(`location.pathname === '/app/index.html' && location.hash === '#themes'`), 'Applications ▸ Themes', 10000);
      await t.find('heading', 'Themes');
      // from Applications itself, the menu closes and the page moves to Themes
      await open(t, '');
      await t.click('button', /^You: /);
      await t.click('link', 'More themes…');
      await t.find('heading', 'Themes');
      t.expect(!(await t.eval(`!!document.querySelector('.nb-you-menu')`)), 'the You menu stayed open');
      // ⚙ → For you → Open Themes
      await open(t, '');
      await t.click('button', 'Settings');
      await t.find('heading', 'For you');
      await t.click('button', 'Open Themes');
      await t.until(() => t.eval(`location.hash === '#themes'`), 'Themes', 8000);
      await t.find('heading', 'Themes');
    },
  },
  {
    id: 'themes-not-admin', group: 'themespage', features: [], timeout: 120,
    title: 'Someone who isn\'t an admin: no More themes… in the You menu; Applications (Themes too) says No access',
    run: async (t) => {
      // No core page shows someone who isn't an admin a header (Security and
      // Applications send them away), so KM Plain is told it's someone in
      // testers only (as gear-non-admin does): the kit's who-am-I answers so
      await t.intercept([{ cmd: 'security.current_user', action: 'fulfill',
        body: { status: 'ok', data: { id: 'kmuser', displayname: 'KM User', groups: ['testers'] } } }]);
      try {
        await t.open('/kmplain/index.html', { settle: 2000 });
        await t.click('button', /^You: KM User/);
        await t.see('Applies at once, only for you, wherever you sign in to this Newbound.');
        t.expect(!(await t.has('link', 'More themes…')), 'More themes… shows for someone who can\'t open Applications');
        await t.shot('you-menu-not-admin');
        await t.press('Escape');
      } finally {
        await t.intercept([]);
      }
      await t.open('/app/index.html#themes', { as: 'tester', settle: 2000 });
      t.expect(!(await t.has('heading', 'Themes')), 'someone who isn\'t an admin sees Applications ▸ Themes');
    },
  },
  {
    id: 'themes-record', group: 'themesrecord', features: [], timeout: 120,
    title: 'app.app.set_look: colors and sizes only, at most 50, the person\'s own record; set_theme keeps the list; signed out is refused',
    run: async (t) => {
      const q = (j) => '/app/set_look?themes=' + encodeURIComponent(JSON.stringify(j));
      const ok = { id: 'sea-1', name: 'Sea', from: 'Graphite', base: 'graphite', v: { ground: '#0f1a24', 'radius-card': '12px', 'tm-ground': '#0f1a24' } };
      let r = await t.http('A', q([ok]));
      t.expect(r.status === 'ok' && r.data.themes.length === 1, 'set_look refused a plain theme: ' + JSON.stringify(r));
      for (const [bad, why] of [
        [[{ ...ok, v: { ground: 'url(x)' } }], 'url()'],
        [[{ ...ok, v: { ground: 'red;}body{color:red' } }], 'a rule'],
        [[{ ...ok, id: 'graphite' }], 'a built-in id'],
        [[{ ...ok, base: 'other' }], 'another base'],
        [Array.from({ length: 51 }, (x, i) => ({ ...ok, id: 'x' + i })), '51 themes'],
      ]) {
        r = await t.http('A', q(bad));
        t.expect(r.status === 'err', 'set_look took ' + why + ': ' + JSON.stringify(r).slice(0, 200));
      }
      r = await t.http('A', '/app/set_look?themes=nope');
      t.expect(r.status === 'err', 'set_look took something that isn\'t a list');
      r = await t.http('A', q([ok]), null);
      t.expect(r.status === 'err', 'set_look took a theme from someone signed out');
      // set_theme keeps the list; the tester's record is the tester's own
      await t.http('A', '/app/set_theme?theme=sea-1');
      r = await record(t);
      t.expect(r.theme === 'sea-1' && r.themes.length === 1, 'set_theme lost the list: ' + JSON.stringify(r));
      r = await record(t, 'tester');
      t.expect(!(r.themes || []).length, 'another person sees the admin\'s themes: ' + JSON.stringify(r));
      r = await t.http('A', q([{ ...ok, id: 'mine-1', name: 'Mine' }]), 'tester');
      t.expect(r.status === 'ok', 'someone who isn\'t an admin can\'t keep their own theme: ' + JSON.stringify(r));
      t.expect(((await record(t)).themes || [])[0].id === 'sea-1', 'the tester\'s save changed the admin\'s list');
      // removing the theme in use goes back to Graphite
      r = await t.http('A', q([]));
      t.expect(r.data && r.data.theme === 'graphite', 'removing the theme in use didn\'t go back to graphite: ' + JSON.stringify(r));
    },
  },
  ...['graphite', 'half-light'].map((look) => ({
    id: 'themes-looks-' + look, group: 'themesown', features: [], timeout: 600,
    title: 'Pictures in ' + (look === 'graphite' ? 'Graphite' : 'Half-Light') + ': Themes, a drawer and the editor at 1440, 1023 and 390 px',
    run: async (t) => {
      try {
        await t.viewport(1440, 900, false);
        await open(t, '#themes');
        await setTheme(t, look);
        for (const [w, phone] of [[1440, false], [1023, false], [390, true]]) {
          await t.viewport(w, phone ? 844 : 900, phone);
          await open(t, '#themes');
          await t.sleep(800);
          await t.shot(`${w}-page`);
          await open(t, '#themes&theme=half-light');
          await t.find('dialog', 'Half-Light');
          await t.sleep(800);
          await t.shot(`${w}-drawer`);
          await open(t, '#themes&edit=graphite&copy');
          await t.sleep(800);
          await t.shot(`${w}-editor`, { full: phone });
        }
      } finally {
        await t.viewport(1440, 900, false);
        await open(t, '#themes');
        await setTheme(t, 'graphite');
      }
    },
  })),
  {
    id: 'theme-weak-device', group: 'themesweak', features: ['APPS-60'], timeout: 240,
    title: 'A computer without a graphics card shows Graphite for Half-Light (kit 12): per device, the person\'s theme stays theirs, Themes says so in one line, Show it here anyway',
    run: async (t) => {
      // this browser's verdict (kitmove's own is set by its browser: a graphics card, and shown anyway)
      const dev = (v) => t.eval(`localStorage.setItem('nb-theme-device', ${JSON.stringify(JSON.stringify(v))})`);
      const device = () => t.eval(`${UIJS}.theme.device()`);
      const LINE = 'This computer shows Graphite so it stays quick.';
      // a new page each time (open() to the same address with another # stays on the same page)
      let n = 0;
      const fresh = async (hash = '#themes') => {
        await t.open('/app/index.html?km=' + (++n) + hash, { settle: 1500 });
        await t.until(() => t.eval(`!!document.querySelector('.nb-hdr .nb-hdr-gear')`), 'the header', 15000);
        await t.eval(`[...document.querySelectorAll('.nb-banner button')].filter((b) => b.textContent.trim() === 'Not now').forEach((b) => b.click())`);
        await t.sleep(300);
      };
      try {
        await open(t, '#themes');
        await setTheme(t, 'half-light');
        t.expect((await record(t)).theme === 'half-light', 'the record doesn\'t say half-light');
        // 1. found by the graphics driver's name: kitmove's browser draws in software (SwiftShader)
        await dev({});
        await fresh('#themes');
        const d = await device();
        t.expect(d && d.needs && d.weak && !d.force && d.shown === 'graphite' && /no graphics card/.test(d.why), 'this computer: ' + JSON.stringify(d));
        t.expect((await cur(t)) === 'graphite', 'a computer without a graphics card shows ' + await cur(t));
        t.expect((await t.eval(`localStorage.getItem('nb-theme')`)) === 'graphite', 'the head lines would draw Half-Light first: this browser\'s copy says ' + await t.eval(`localStorage.getItem('nb-theme')`));
        t.expect((await record(t)).theme === 'half-light', 'this computer changed the person\'s own theme: ' + JSON.stringify(await record(t)));
        t.expect((await t.eval(`${UIJS}.theme.picked()`)) === 'half-light', 'picked() isn\'t the person\'s Half-Light');
        t.expect((await t.eval(`document.querySelectorAll('canvas').length + ${UIJS}.theme.effects().length`)) === 0, 'Half-Light\'s lamp runs under Graphite');
        await t.see(LINE);
        await t.find('button', /^Half-Light, Built in, in use/);
        await t.shot('gallery');
        // Why? opens Half-Light's drawer: why, and Show it here anyway
        await t.click('button', 'Why?');
        await t.find('dialog', 'Half-Light');
        await t.see('This computer shows Graphite instead, so it stays quick: it has no graphics card for the moving light. Your other devices still show Half-Light.');
        await t.shot('drawer');
        await t.click('button', 'Show it here anyway');
        await t.until(async () => (await cur(t)) === 'half-light', 'Half-Light on the page', 8000);
        await t.see('Shown on this computer anyway, though it has no graphics card for the moving light. Its lamp stands still here.');
        await t.until(() => t.eval(`${UIJS}.theme.effects().length > 0`), 'Half-Light\'s script running', 8000);
        await t.sleep(600);
        const lamp = await t.eval(`[document.documentElement.getAttribute('data-nb-lamp'), document.querySelectorAll('canvas').length]`);
        t.expect(lamp[0] === null && lamp[1] === 0, 'shown anyway, the lamp isn\'t the still picture: ' + JSON.stringify(lamp));
        // kept for this browser
        await fresh('#themes');
        t.expect((await cur(t)) === 'half-light', 'Show it here anyway didn\'t last: ' + await cur(t));
        await t.see('This computer shows Half-Light anyway. It may be slow here.');
        await t.shot('forced');
        // Show Graphite here: this computer decides again
        await t.click('button', 'Why?');
        await t.find('dialog', 'Half-Light');
        await t.click('button', 'Show Graphite here');
        await t.until(async () => (await cur(t)) === 'graphite', 'Graphite again', 8000);
        t.expect((await record(t)).theme === 'half-light', 'Show Graphite here changed the person\'s own theme');
        // 2. found by Half-Light's own script (fx.weak): app.ui thinks there is a graphics card
        await dev({ gl: 'kitmove: a graphics card, as far as app.ui can tell' });
        await fresh('#themes');
        await t.until(async () => (await cur(t)) === 'graphite', 'Half-Light\'s script hands this computer to Graphite', 10000);
        const d2 = await device();
        t.expect(d2.weak && !d2.force && /no graphics card/.test(d2.why), 'after the script: ' + JSON.stringify(d2));
        await t.see(LINE);
        t.expect((await record(t)).theme === 'half-light', 'the script changed the person\'s own theme');
        // 3. trying Half-Light in a tab still shows it here
        await setTheme(t, 'graphite');
        await fresh('#themes&theme=half-light');
        await t.find('dialog', 'Half-Light');
        await t.see('This computer would show Graphite instead, so it stays quick: it has no graphics card for the moving light.');
        await t.click('button', 'Try in this tab');
        await t.until(async () => (await cur(t)) === 'half-light', 'trying shows Half-Light', 8000);
        t.expect(!(await device()).force, 'trying it forced it on this computer');
        // 4. someone whose theme is Graphite: nothing to say
        await t.eval(`${UIJS}.theme.tryOff()`);
        await fresh('#themes');
        await t.notSee(LINE);
      } finally {
        await dev({ gl: 'kitmove', force: true, kitmove: 1 });
        await setTheme(t, 'graphite');
      }
    },
  },
];
