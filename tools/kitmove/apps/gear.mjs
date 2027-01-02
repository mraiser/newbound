// ⚙ in every app (DESIGN.md v1.17, kit ui.version 7): what Alex picked on
// 2026-12-30. Included in Applications' task list. Before the change ⚙ shows
// only in apps with settings of their own, so these fail on master, as a new
// feature should.
//
//   gear-everywhere    ⚙ in Applications, Security and an app with no settings, the same icon, every width and look
//   gear-kit-drawer    Security (no settings): ⚙ opens "Security settings" with This app, whose facts are
//                      Applications' Details drawer's; Alerts, Edit in Development, Turn off asks first; ✕, Escape, ⚙ close it
//   gear-turn-off      Turn off <App> after the question: the app is off, and the page is Applications
//   gear-non-admin     someone who isn't an admin: This app without Edit in Development, Turn off or Alerts
//   gear-dev           This app for Development has no Edit in Development
//   gear-apps-settings Applications' own settings end with This app, without Turn off
//   gear-looks         pictures: the kit's drawer in both looks at 1440, 1023, 390 and 375 px
//   gear-look-edges    ⚙ ▸ Look's Show edges (Alex, 2027-01-02), both looks: off at first; on, the page's quiet and
//                      icon buttons and fields all keep an edge at rest; kept after a reload; Back to defaults turns it off
//   gear-look-motion   ⚙ ▸ Look's Motion, Half-Light only (Graphite has nothing that moves): Like your device, On,
//                      Off; Off (or Like your device with Reduce motion) sets :root[data-nb-still] and stops
//                      every transition; On moves even with Reduce motion

const CORE = ['app', 'dev', 'security'];
export const gearGroups = {
  gear: { A: { apps: CORE }, setup: [['gear_app', 'A', 'kmgear', 'KM Gear']] },
  // turns an app off: a device of its own
  gearoff: { A: { apps: CORE }, setup: [['gear_app', 'A', 'kmgear', 'KM Gear']] },
};

const theme = (t, id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
async function open(t, path, opts = {}) {
  await t.open(path, { settle: 1500, ...opts });
  await t.until(() => t.eval(`!!document.querySelector('.nb-hdr .nb-hdr-gear')`), 'the header', 15000);
  if (await t.has('button', 'Not now')) { await t.click('button', 'Not now'); await t.sleep(300); }
}
// ⚙ as drawn: shown, its icon and its name
const GEAR = `(() => { const g = document.querySelector('.nb-hdr .nb-hdr-gear'); if (!g) return null;
  const i = g.querySelector('img'), b = g.getBoundingClientRect();
  return { shown: !g.hidden && b.width > 0 && getComputedStyle(g).visibility !== 'hidden', name: g.getAttribute('aria-label'),
    icon: i ? i.getAttribute('src').split('/').pop() : g.textContent.trim(), w: Math.round(b.width), iw: i ? Math.round(i.getBoundingClientRect().width) : 0 }; })()`;
// This app as shown: its facts, rows and buttons
const THIS = `(() => { const s = document.querySelector('.nb-this'); if (!s) return null;
  const vis = (e) => e && e.getClientRects().length > 0;
  const kv = {}; const dts = [...s.querySelectorAll('.nb-this-kv dt')];
  dts.forEach((dt) => { kv[dt.textContent.trim()] = dt.nextElementSibling.firstChild ? dt.nextElementSibling.firstChild.textContent.trim() : ''; });
  const ed = s.querySelector('a.nb-btn');
  return { kv, alerts: vis(s.querySelector('.nb-this-row')), buttons: [...s.querySelectorAll('button, a.nb-btn')].filter(vis).map((b) => b.getAttribute('aria-label') || b.textContent.trim()),
    edit: ed ? ed.getAttribute('href') : null, last: !s.nextElementSibling || !vis(s.nextElementSibling) }; })()`;
async function thisApp(t) {
  await t.until(() => t.eval(`!!document.querySelector('.nb-this .nb-this-kv')`), 'This app', 10000);
  return t.eval(THIS);
}
// Applications' Details drawer for an app: its version, author, ⓘ and Edit target
async function detailsOf(t, name) {
  await open(t, '/app/index.html');
  if (await t.has('button', 'Details for ' + name)) await t.click('button', 'Details for ' + name);
  else { await t.click('button', 'More for ' + name); await t.click('menuitem', 'Details'); }
  await t.find('dialog', name);
  const d = await t.eval(`(() => ({ version: document.querySelector('.appinfo-version').textContent.trim(),
    author: document.querySelector('.appinfo-author-name').textContent.trim() }))()`);
  await t.click('button', 'Close');
  return d;
}
async function infoFacts(t, about) {
  await t.eval(`document.body.ui.details.set(true)`);
  await t.sleep(200);
  await t.click('button', 'About ' + about, { force: true });
  await t.sleep(300);
  const f = await t.eval(`(() => { const p = document.querySelector('.nb-info-pop'); return p ? p.textContent.replace(/\\s+/g, ' ') : ''; })()`);
  await t.press('Escape');
  await t.eval(`document.body.ui.details.set(false)`);
  return f;
}

export const gearTasks = [
  {
    id: 'gear-everywhere', group: 'gear', features: [], timeout: 300,
    title: '⚙ is in every app (v1.17): Applications, Security and an app with no settings of its own, the kit\'s settings icon named Settings, at 1440, 1023, 390 and 375 px, in both looks',
    run: async (t) => {
      const bad = [], seen = [];
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await open(t, '/app/index.html');
          await theme(t, look);
          for (const [w, phone] of [[1440, false], [1023, false], [390, true], [375, true]]) {
            await t.viewport(w, phone ? 812 : 900, phone);
            for (const p of ['/app/index.html', '/security/index.html', '/kmgear/index.html']) {
              await open(t, p);
              const g = await t.eval(GEAR);
              seen.push(`${look} ${w} ${p.split('/')[1]}: ${g ? g.icon : 'none'}`);
              if (!g || !g.shown || g.name !== 'Settings' || g.icon !== 'settings.svg' || g.w !== 32 || g.iw !== 18)
                bad.push(`${look} ${w} ${p}: ⚙ ${JSON.stringify(g)}`);
            }
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await open(t, '/app/index.html');
        await theme(t, 'graphite');
      }
      t.ctx.note = seen.length + ' headers';
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'gear-kit-drawer', group: 'gear', features: [], timeout: 300,
    title: 'Security has no settings of its own: ⚙ opens "Security settings" with only This app, whose version, author and ⓘ are what Applications\' Details drawer shows; Alert settings opens at the bell; Edit in Development goes where Details\' does; Turn off asks first; ✕, Escape and ⚙ close it',
    run: async (t) => {
      const det = await detailsOf(t, 'Security');
      const detInfo = await (async () => { await open(t, '/app/index.html'); if (await t.has('button', 'Details for Security')) await t.click('button', 'Details for Security'); else { await t.click('button', 'More for Security'); await t.click('menuitem', 'Details'); } await t.find('dialog', 'Security');
        const f = await infoFacts(t, 'Security'); await t.click('button', 'Close'); return f; })();
      const apps = (await t.http('A', '/app/apps')).data;
      const rec = apps.find((a) => a.id === 'security');
      await open(t, '/security/index.html');
      await t.click('button', 'Settings', { settle: 800 });
      await t.find('dialog', 'Security settings');
      const x = await thisApp(t);
      t.expect(x.kv.Version === det.version && (x.kv.Author || '') === det.author, 'This app says ' + JSON.stringify(x.kv) + ', Details says ' + JSON.stringify(det));
      t.expect(x.edit === `../dev/index.html#/ctls/${encodeURIComponent(rec.ctldb)}/${encodeURIComponent(rec.ctlid)}`, 'Edit in Development goes to ' + x.edit);
      t.expect(x.buttons.includes('Alert settings') && x.buttons.includes('Turn off Security') && x.buttons.includes('Edit in Development'), 'buttons: ' + JSON.stringify(x.buttons));
      t.expect(await t.eval(`document.querySelectorAll('.nb-drawer .nb-drawer-b > *').length === 1`), 'the kit\'s drawer holds more than This app');
      await t.shot('security-settings');
      const info = await infoFacts(t, 'Security');
      for (const w of ['App ID', 'security', 'Libraries'].concat(rec.author ? ['Author ID'] : [])) t.expect(info.includes(w), 'This app\'s ⓘ lacks ' + w + ': ' + info);
      t.expect(info === detInfo, 'This app\'s ⓘ isn\'t Details\' ⓘ:\n' + info + '\n' + detInfo);
      // Turn off asks first; Cancel leaves it on
      await t.click('button', 'Turn off Security', { settle: 600 });
      await t.find('alertdialog', /Turn off Security\?/);
      await t.shot('turn-off-ask');
      await t.click('button', 'Cancel', { settle: 600 });
      await t.gone('alertdialog', /Turn off Security\?/);
      t.expect((await t.http('A', '/app/apps')).data.find((a) => a.id === 'security').active !== false, 'Cancel turned Security off');
      t.expect(await t.has('dialog', 'Security settings'), 'Cancel closed the drawer');
      // Alert settings: the bell's panel, on its settings page
      await t.click('button', 'Alert settings', { settle: 800 });
      await t.find('dialog', 'Alert settings');
      await t.shot('alert-settings');
      await t.press('Escape');
      // ✕, Escape and ⚙ close it
      await t.click('button', 'Settings', { settle: 600 });
      await t.find('dialog', 'Security settings');
      await t.press('Escape');
      await t.gone('dialog', 'Security settings');
      await t.click('button', 'Settings', { settle: 600 });
      await t.find('dialog', 'Security settings');
      await t.click('button', 'Close', { settle: 400 });
      await t.gone('dialog', 'Security settings');
      await t.click('button', 'Settings', { settle: 600 });
      await t.find('dialog', 'Security settings');
      await t.click('button', 'Settings', { settle: 400, force: true });
      await t.gone('dialog', 'Security settings');
    },
  },
  {
    id: 'gear-turn-off', group: 'gearoff', features: [], timeout: 180,
    title: 'Turn off <App> from This app: after the question the app is off on this device and the page is Applications',
    run: async (t) => {
      await open(t, '/kmgear/index.html');
      await t.click('button', 'Settings', { settle: 800 });
      await t.find('dialog', 'KM Gear settings');
      await thisApp(t);
      await t.click('button', 'Turn off KM Gear', { settle: 600 });
      await t.find('alertdialog', /Turn off KM Gear\?/);
      await t.click('button', 'Turn off', { settle: 2500 });
      await t.until(async () => (await t.eval('location.pathname')) === '/app/index.html', 'Applications', 15000);
      const rec = (await t.http('A', '/app/apps')).data.find((a) => a.id === 'kmgear');
      t.expect(rec && rec.active === false, 'KM Gear is still on: ' + JSON.stringify(rec));
    },
  },
  {
    id: 'gear-non-admin', group: 'gear', features: [], timeout: 180,
    title: 'Someone who isn\'t an admin: ⚙ opens This app with its version, without Edit in Development or Turn off (Alerts only for a session that gets alerts)',
    run: async (t) => {
      // No core page shows a non-admin a header (Security and Applications send
      // them away), so the page is told it's someone in testers only: the
      // kit's who-am-I (security.current_user) answers so; the session stays
      // the admin's, so app.apps answers as it does for anyone signed in
      await t.intercept([{ cmd: 'security.current_user', action: 'fulfill',
        body: { status: 'ok', data: { id: 'kmuser', displayname: 'KM User', groups: ['testers'] } } }]);
      try {
        await open(t, '/kmgear/index.html');
        t.expect(await t.has('button', /^You: KM User/), 'the page doesn\'t take KM User for who\'s signed in');
        await t.click('button', 'Settings', { settle: 800 });
        await t.find('dialog', 'KM Gear settings');
        const x = await thisApp(t);
        t.expect(x.kv.Version, 'no version: ' + JSON.stringify(x));
        t.expect(!x.buttons.some((b) => /Edit in Development|Turn off/.test(b)), 'buttons for a non-admin: ' + JSON.stringify(x.buttons));
        const gets = await t.eval(`!!(window.NBAlerts && NBAlerts.gets() === true)`);
        t.expect(x.alerts === gets, 'the Alerts row shows: ' + x.alerts + ', this session gets alerts: ' + gets);
        await t.shot('non-admin');
      } finally {
        await t.intercept([]);
      }
    },
  },
  {
    id: 'gear-dev', group: 'gear', features: [], timeout: 120,
    title: 'This app for Development itself has no Edit in Development (it would open where you are)',
    run: async (t) => {
      await open(t, '/kmgear/index.html');
      await t.eval(`(() => { const b = document.createElement('div'); b.id = 'km-dev-this'; document.body.appendChild(b); document.body.ui.thisApp(b, { id: 'dev' }); })()`);
      await t.until(() => t.eval(`!!document.querySelector('#km-dev-this .nb-this-kv')`), 'This app for Development', 10000);
      const b = await t.eval(`[...document.querySelectorAll('#km-dev-this button, #km-dev-this a.nb-btn')].map((x) => x.textContent.trim())`);
      t.expect(!b.includes('Edit in Development') && b.includes('Turn off Development'), 'buttons: ' + JSON.stringify(b));
    },
  },
  {
    id: 'gear-apps-settings', group: 'gear', features: [], timeout: 180,
    title: 'Applications\' own settings end with This app (its version and author, Edit in Development), without Turn off: Applications is where apps are turned back on',
    run: async (t) => {
      const det = await detailsOf(t, 'Applications');
      await open(t, '/app/index.html');
      await t.click('button', 'Settings', { settle: 800 });
      await t.find('dialog', /^(Device )?settings$/i);
      const x = await thisApp(t);
      t.expect(x.kv.Version === det.version, 'This app says ' + JSON.stringify(x.kv) + ', Details says ' + JSON.stringify(det));
      t.expect(x.buttons.includes('Edit in Development') && !x.buttons.some((b) => /^Turn off/.test(b)), 'buttons: ' + JSON.stringify(x.buttons));
      await t.eval(`document.querySelector('.nb-this').scrollIntoView()`);
      await t.shot('apps-settings');
    },
  },
  {
    id: 'gear-looks', group: 'gear', features: [], timeout: 300,
    title: 'The kit\'s settings drawer in Graphite and Half-Light at 1440, 1023, 390 and 375 px: This app fits, nothing cut',
    run: async (t) => {
      const bad = [];
      try {
        for (const look of ['graphite', 'half-light']) {
          await t.viewport(1440, 900, false);
          await open(t, '/security/index.html');
          await theme(t, look);
          for (const [w, phone] of [[1440, false], [1023, false], [390, true], [375, true]]) {
            await t.viewport(w, phone ? 812 : 900, phone);
            await open(t, '/security/index.html');
            await t.click('button', 'Settings', { settle: 800 });
            await thisApp(t);
            const over = await t.eval(`(() => { const s = document.querySelector('.nb-this'); return [...s.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map((e) => e.className).concat(s.scrollWidth > s.clientWidth + 1 ? ['section'] : []); })()`);
            if (over.length) bad.push(`${look} ${w}: cut ${JSON.stringify(over)}`);
            await t.shot(`security-settings-${look}-${w}`);
            await t.press('Escape');
          }
        }
      } finally {
        await t.viewport(1440, 900, false);
        await open(t, '/app/index.html');
        await theme(t, 'graphite');
      }
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'gear-look-edges', group: 'gear', features: [], timeout: 300,
    title: '⚙ ▸ Look: Show edges in both looks, off at first; on, the quiet and icon buttons keep an edge at rest; it stays after a reload; Back to defaults turns it off',
    run: async (t) => {
      const bad = [];
      try {
        for (const look of ['graphite', 'half-light']) {
          await open(t, '/security/index.html');
          await theme(t, look);
          await open(t, '/security/index.html');
          const r = {};
          r.off = await lookEdges(t);
          if (!r.off.sw) { bad.push(`${look}: no Show edges on the Look page: ${JSON.stringify(r.off)}`); continue; }
          await t.click('switch', 'Show edges');
          await t.sleep(400);
          r.on = await t.eval(EDGES);
          await t.shot(`look-edges-${look}`);
          await t.press('Escape');
          await open(t, '/security/index.html');
          r.kept = await lookEdges(t);
          await t.click('button', 'Back to defaults');
          await t.sleep(400);
          r.back = await t.eval(EDGES);
          await t.press('Escape');
          // headless Chrome has no mouse (any-hover: none), so Half-Light already shows its touch
          // screens' edges on buttons there: what Show edges adds is the rest (a field's line all round)
          const ok = !r.off.flag && !r.off.on && r.off.edged.length < r.off.seen
            && r.on.flag && r.on.edged.length === r.on.seen && r.on.seen >= 3
            && r.kept.flag && r.kept.on && !r.back.flag && !r.back.on && JSON.stringify(r.back.edged) === JSON.stringify(r.off.edged);
          if (!ok) bad.push(`${look}: ${JSON.stringify(r)}`);
        }
      } finally {
        await t.eval(`document.body.ui.look && document.body.ui.look.set('edges', null)`);
        await theme(t, 'graphite');
      }
      t.expect(!bad.length, bad.join(' | '));
    },
  },
  {
    id: 'gear-look-motion', group: 'gear', features: [], timeout: 300,
    title: '⚙ ▸ Look: Motion in Half-Light (Like your device, On, Off), none in Graphite; Off and Like your device with Reduce motion stop every transition; On moves even with Reduce motion',
    run: async (t) => {
      const bad = [];
      try {
        await open(t, '/security/index.html');
        await theme(t, 'graphite');
        await open(t, '/security/index.html');
        const g = await lookMotion(t);
        if (g.choices) bad.push('Graphite shows Motion: ' + JSON.stringify(g));
        await t.press('Escape');
        await theme(t, 'half-light');
        await open(t, '/security/index.html');
        const h = await lookMotion(t);
        if (JSON.stringify(h.choices) !== '["Like your device","On","Off"]' || h.pressed !== 'Like your device' || h.section !== 'Movement' || h.first !== 'Motion')
          bad.push('Half-Light\'s Motion (first under Movement, three choices, Like your device): ' + JSON.stringify(h));
        if (!h.choices) { t.expect(false, bad.join(' | ')); return; }
        const moving = await t.eval(STILL);
        // Motion's Off (the ceiling lamp has an Off too)
        await t.eval(`[...document.querySelectorAll('.nb-gseg[aria-label="Motion"] button')].find((b) => b.textContent === 'Off').click()`);
        await t.sleep(400);
        const off = await t.eval(STILL);
        await t.shot('look-motion-off');
        await t.press('Escape');
        await open(t, '/security/index.html');
        const kept = await t.eval(STILL);
        // Like your device: still while the system asks for less motion; On: moving anyway
        await t.eval(`document.body.ui.look.set('motion', 'auto')`);
        await t.media([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await t.sleep(300);
        const auto = await t.eval(STILL);
        await t.eval(`document.body.ui.look.set('motion', 'on')`);
        await t.sleep(300);
        const on = await t.eval(STILL);
        await t.media([]);
        const r = { moving, off, kept, auto, on };
        if (moving.flag || !moving.moves || !off.flag || off.moves || !kept.flag || kept.moves || !auto.flag || on.flag)
          bad.push('Motion: ' + JSON.stringify(r));
      } finally {
        await t.media([]);
        await t.eval(`document.body.ui.look && document.body.ui.look.set('motion', null)`);
        await theme(t, 'graphite');
      }
      t.expect(!bad.length, bad.join(' | '));
    },
  },
];

// ⚙ ▸ Look, opened; then whether Show edges is there and on, and the edges
const lookOpen = async (t) => {
  await t.click('button', 'Settings', { settle: 800 });
  await t.eval(`document.querySelector('.nb-gtabs [data-nb-gpage="look"]').click()`);
  await t.sleep(500);
};
// the page's quiet and icon buttons at rest (not the open ⚙, not pointed at): an edge is an inset
// box-shadow or a border that shows
const EDGES = `(() => { const R = document.documentElement, sw = [...document.querySelectorAll('[role=switch]')].find((s) => /Show edges/.test((s.closest('.nb-setrow') || s).textContent));
  const alpha = (c) => { const m = c.match(/[\\d.]+/g) || []; return c.startsWith('rgba') || c.includes('/') ? +m[3] : m.length ? 1 : 0; };
  const els = [...document.querySelectorAll('.nb-btn.quiet, .nb-ib, .nb-hdr-ib, .nb-hdr-bell, .nb-input')].filter((e) => e.getClientRects().length && e.getAttribute('aria-expanded') !== 'true' && !e.matches(':hover, :focus-visible') && !e.closest('[hidden]'));
  const edged = els.filter((e) => { const s = getComputedStyle(e); return /inset/.test(s.boxShadow) || (parseFloat(s.borderTopWidth) > 0 && alpha(s.borderTopColor) > 0); });
  return { sw: !!sw, on: !!sw && sw.getAttribute('aria-checked') === 'true', flag: R.hasAttribute('data-nb-edges'), seen: els.length, edged: edged.map((e) => e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 12) }; })()`;
async function lookEdges(t) { await lookOpen(t); return t.eval(EDGES); }
// Motion on the Look page: its section, whether it's first there, its choices and the pressed one
async function lookMotion(t) {
  await lookOpen(t);
  return t.eval(`(() => { const l = [...document.querySelectorAll('.nb-gfx-l')].find((e) => e.textContent.trim() === 'Motion'); if (!l) return { choices: null };
    const row = l.closest('.nb-gfx'), sec = row.closest('section'), seg = row.querySelector('.nb-gseg');
    return { section: sec.querySelector('.nb-gsec-h').textContent, first: sec.querySelector('.nb-gfx .nb-gfx-l, .nb-gfx [role=switch]').textContent.trim(),
      choices: [...seg.children].map((b) => b.textContent), pressed: (seg.querySelector('[aria-pressed=true]') || {}).textContent }; })()`);
}
// whether things move: the flag, and a button's transition (Half-Light's buttons fade their glass in)
const STILL = `(() => { const b = document.querySelector('.nb-btn, .nb-ib'), d = b ? getComputedStyle(b).transitionDuration : '';
  return { flag: document.documentElement.hasAttribute('data-nb-still'), still: document.body.ui.look ? document.body.ui.look.still() : null, moves: d.split(',').some((x) => parseFloat(x) > 0) }; })()`;

