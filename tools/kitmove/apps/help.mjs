// The help panel (DESIGN.md §X.13, app.ui's ui.help, ui.version 6): ? in the
// header opens the app's own guide from its library, beside the page, at the
// section for what's on screen. Run on Applications, the first app with the
// kit's help; every app on the kit gets the same panel.
// Before the kit's help (ui.version 5 and older), ? opened a "work in
// progress" drawer, so these tasks fail there by design (a new feature).

const PANEL = 'Applications help';

// Applications, with the first-visit alerts banner put away (this browser
// remembers it), then the address: a page that is already open goes there
async function home(t, hash = '') {
  await t.open('/app/index.html', { settle: 1200 });
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
  if (hash) { await t.eval(`location.hash = ${JSON.stringify(hash)}, 0`); await t.sleep(600); }
}
// the panel's section heading (h3 inside the drawer)
const sectionTitle = (t) => t.eval(`(() => { const d = __km.one('dialog', ${JSON.stringify(PANEL)}); const h = d && d.querySelector('section h3'); return h ? h.textContent.trim() : null; })()`);
const address = (t) => t.eval('location.hash');

// Nothing on the page is under the panel: the center region ends at its
// left edge, and no visible control of the page reaches past it (the frame
// itself draws no box, so its own margin proves nothing).
export const UNDER = (panel) => `(() => {
  const d = __km.one('dialog', ${JSON.stringify(panel)}).getBoundingClientRect(), c = document.querySelector('[data-region="center"]');
  const under = [...c.querySelectorAll('button, a[href], input, select, [role="switch"], h1, h2, h3')].filter(__km.visible).filter((e) => e.getBoundingClientRect().right > d.left + 1).map(__km.name);
  return { centerRight: Math.round(c.getBoundingClientRect().right), drawerLeft: Math.round(d.left), under };
})()`;

export const helpGroups = {
  help: { A: { apps: ['app', 'dev', 'security'] } },
};

export const helpTasks = [
  {
    id: 'help-panel', group: 'help', features: ['APPS-45'],
    title: '? opens Applications\' guide beside the page at the part for this page, and closes it again (?, ✕, Escape, the ? key); #help and #help=<section> open it',
    run: async (t) => {
      await home(t);
      t.expect(await t.eval('document.body.ui.version') >= 6, 'app.ui is older than 6: ' + await t.eval('document.body.ui.version'));
      t.expect(await t.eval(`__km.one('link','Help').getAttribute('aria-expanded')`) === 'false', '? says it is open before it is');
      // Applications home opens every panel over the apps (v1.21, ui.panelsOver);
      // the kit's beside rule, for every other page, is tested with it off
      await t.eval(`document.body.ui.panelsOver = false`);
      await t.click('link', 'Help');
      await t.find('dialog', PANEL);
      await t.until(async () => (await sectionTitle(t)) === 'Open an app', 'the panel opens at "Open an app": ' + await sectionTitle(t), 8000);
      await t.see('For this page');
      t.expect(await t.eval(`location.pathname`) === '/app/index.html', 'the help left the page');
      t.expect(await address(t) === '#help', 'the address is not #help: ' + await address(t));
      t.expect(await t.eval(`__km.one('link','Help').getAttribute('aria-expanded')`) === 'true', '? does not say it is open');
      await t.see('On this device, works offline');
      await t.shot('open');
      // for Alex: the same drawer over the page, as other drawers sit (§X.12), to compare
      await t.eval(`document.documentElement.classList.remove('nb-beside'), 0`);
      await t.shot('over');
      await t.eval(`document.documentElement.classList.add('nb-beside'), 0`);
      // the page beside it makes room: nothing of the page is under the panel
      const room = await t.eval(UNDER(PANEL));
      t.expect(room.centerRight <= room.drawerLeft + 1 && !room.under.length, 'the page runs under the panel: ' + JSON.stringify(room));
      // Escape closes it, focus back on ?
      await t.press('Escape');
      await t.gone('dialog', PANEL);
      t.expect(await address(t) === '', 'closing left the address at ' + await address(t));
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Help', 'Escape did not put focus back on ?');
      // ? opens and closes it
      await t.click('link', 'Help');
      await t.find('dialog', PANEL);
      await t.click('link', 'Help');
      await t.gone('dialog', PANEL);
      // the ? key, when nothing is being typed
      await t.page.key('?', { text: '?' });
      await t.find('dialog', PANEL);
      await t.click('button', 'Close');
      await t.gone('dialog', PANEL);
      // its addresses
      await t.open('/app/index.html#help', { settle: 1200 });
      await t.find('dialog', PANEL);
      await t.open('/app/index.html#help=turn-an-app-on-or-off', { settle: 1200 });
      await t.find('dialog', PANEL);
      await t.until(async () => (await sectionTitle(t)) === 'Turn an app on or off', 'the address #help=turn-an-app-on-or-off: ' + await sectionTitle(t), 8000);
      await t.find('button', 'Back to this page');
      await t.shot('address');
    },
  },
  {
    id: 'help-reading', group: 'help', features: ['APPS-45'],
    title: 'The guide: Contents, a section, back to this page, How it works, feature IDs only with Show details, tables',
    run: async (t) => {
      await home(t, '#help');
      await t.find('dialog', PANEL);
      await t.click('button', 'Contents');
      t.expect(await t.eval(`__km.one('button','Contents').getAttribute('aria-expanded')`) === 'true', 'Contents did not open');
      await t.shot('contents');
      await t.click('button', 'Uninstall an app');
      await t.until(async () => (await sectionTitle(t)) === 'Uninstall an app', 'Contents went to ' + await sectionTitle(t), 8000);
      t.expect(await address(t) === '#help=uninstall-an-app', 'the address follows the section: ' + await address(t));
      await t.click('button', 'Back to this page');
      await t.until(async () => (await sectionTitle(t)) === 'Open an app', 'back to this page went to ' + await sectionTitle(t), 8000);
      // the Features list: its IDs show only with Show details
      await t.click('button', 'Contents');
      await t.click('button', 'Features');
      await t.see('shows every app installed on this device');
      const ids = () => t.eval(`[...__km.one('dialog', ${JSON.stringify(PANEL)}).querySelectorAll('code')].filter(c => /^APPS-\\d+$/.test(c.textContent)).map(c => getComputedStyle(c).display !== 'none')`);
      const off = await ids();
      t.expect(off.length > 30 && off.every((v) => !v), 'feature IDs show without Show details: ' + off.filter(Boolean).length + ' of ' + off.length);
      await t.click('switch', 'Show details');
      const on = await ids();
      t.expect(on.length && on.every(Boolean), 'feature IDs hidden with Show details on');
      await t.shot('features-details');
      await t.click('switch', 'Show details');
      // a table in the guide: If something goes wrong
      await t.click('button', 'Contents');
      await t.click('button', 'If something goes wrong');
      t.expect(await t.eval(`__km.one('dialog', ${JSON.stringify(PANEL)}).querySelectorAll('table tbody tr').length`) >= 5, 'the troubleshooting table is missing rows');
      // How it works
      await t.click('tab', 'How it works');
      await t.until(async () => (await t.eval(`__km.one('tab','How it works').getAttribute('aria-selected')`)) === 'true', 'How it works is not selected');
      await t.see('An app is installed when');
      await t.shot('how-it-works');
      await t.eval(`__km.one('tab','How it works').focus(), 0`);    // the picture took the keyboard away
      await t.press('ArrowLeft');
      await t.until(async () => (await t.eval(`__km.one('tab','Guide').getAttribute('aria-selected')`)) === 'true', 'ArrowLeft did not go back to Guide');
    },
  },
  {
    id: 'help-search', group: 'help', features: ['APPS-45'],
    title: 'Search: every app\'s guide on this device, this app first; a result in this app opens its section; no match says so; Escape clears it first',
    run: async (t) => {
      await home(t, '#help');
      await t.find('dialog', PANEL);
      // the panel opens with the keyboard in its search
      t.expect(await t.eval('__km.name(document.activeElement)') === 'Search help', 'the search does not have the keyboard: ' + await t.eval('__km.name(document.activeElement)'));
      await t.page.type('person');
      await t.see('Security', { timeout: 8000 });
      await t.until(() => t.eval(`!!__km.byText('Add a person').length`), 'Security\'s "Add a person" in the results', 8000);
      await t.shot('search-other-app');
      // this app first
      await t.fill('textbox', 'Search help', 'uninstall');
      await t.see('Applications · this app', { timeout: 8000 });
      const groups = await t.eval(`[...__km.one('dialog', ${JSON.stringify(PANEL)}).querySelectorAll('.nb-mlabel')].map(x => x.textContent)`);
      t.expect(groups[0] === 'Applications · this app', 'this app is not first: ' + JSON.stringify(groups));
      await t.shot('search');
      await t.clickText('Uninstall an app');
      await t.until(async () => (await sectionTitle(t)) === 'Uninstall an app', 'the result opened ' + await sectionTitle(t), 8000);
      // no match
      await t.fill('textbox', 'Search help', 'zzqx');
      await t.see('No help matches');
      // Escape clears the search first, then closes
      await t.click('textbox', 'Search help');
      await t.press('Escape');
      await t.find('dialog', PANEL);
      t.expect(await t.eval(`__km.one('textbox','Search help').value`) === '', 'Escape did not clear the search');
      await t.press('Escape');
      await t.gone('dialog', PANEL);
    },
  },
  {
    id: 'help-show-me', group: 'help', features: ['APPS-45'],
    title: 'Show me: a step that names a control on the page rings it, beside the panel; a click elsewhere puts the ring away; no Show me for what isn\'t on screen',
    run: async (t) => {
      await home(t, '#help=your-apps-not-active-offered-by-your-peers');
      await t.find('dialog', PANEL);
      await t.find('button', 'Show me Your apps');
      // sections with nothing in them aren't on the page: their steps have no Show me
      t.expect(!(await t.has('button', 'Show me Not active')), 'Show me for Not active, which is empty');
      await t.click('button', 'Show me Your apps');
      const ring = await t.eval(`(() => { const r = document.querySelector('.nb-help-ring'), s = __km.one('button', 'Your apps'); if (!r || !s) return null; const a = r.getBoundingClientRect(), b = s.getBoundingClientRect(); return { around: a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom, covered: __km.point(s).covered || null }; })()`);
      t.expect(ring && ring.around, 'no ring around Your apps: ' + JSON.stringify(ring));
      t.expect(!ring.covered, 'Your apps is under something: ' + ring.covered);
      t.expect(await t.eval(`__km.one('button','Show me Your apps').getAttribute('aria-pressed')`) === 'true', 'Show me is not pressed');
      await t.shot('ring');
      // a click elsewhere: on the page's empty space (before kit 16 its heading, On this device)
      if (await t.has('heading', 'On this device')) await t.click('heading', 'On this device');
      else { const b = await t.eval(`(() => { const r = document.querySelector('.apps-main').getBoundingClientRect(); return { x: r.right - 40, y: r.bottom - 40 }; })()`); await t.page.mouse(b.x, b.y); await t.sleep(400); }
      t.expect(!(await t.eval('!!document.querySelector(".nb-help-ring")')), 'the ring stayed after a click elsewhere');
      // Install isn't on this page: its step has no Show me
      await home(t, '#help=install-an-app-from-a-peer');
      await t.find('dialog', PANEL);
      t.expect(!(await t.has('button', 'Show me Install')), 'Show me for Install, which is not on the page');
      // nor for the app's own name ("Open **Applications**" while you're in it)
      await home(t, '#help=open-an-app');
      await t.find('dialog', PANEL);
      t.expect(!(await t.has('button', 'Show me Applications')), 'Show me for Applications, inside Applications');
    },
  },
  {
    id: 'help-phone', group: 'help', features: ['APPS-45'],
    title: 'On a phone the panel is a sheet from the bottom; Show me steps it aside with a bar back to help',
    run: async (t) => {
      await t.viewport(390, 844, true);
      try {
        await home(t, '#help=your-apps-not-active-offered-by-your-peers');
        await t.find('dialog', PANEL);
        const sheet = await t.eval(`(() => { const d = __km.one('dialog', ${JSON.stringify(PANEL)}).getBoundingClientRect(); return { left: Math.round(d.left), width: Math.round(d.width), bottom: Math.round(d.bottom), vw: innerWidth, vh: innerHeight }; })()`);
        // Half-Light's sheet floats 8 px in, every corner round
        const inset = (await t.eval(`document.documentElement.getAttribute('data-theme') === 'half-light'`)) ? 8 : 0;
        t.expect(sheet.left === inset && sheet.width === sheet.vw - 2 * inset && Math.abs(sheet.bottom - (sheet.vh - inset)) <= 1, 'not a sheet from the bottom: ' + JSON.stringify(sheet));
        await t.shot('sheet');
        await t.click('button', 'Show me Your apps');
        await t.gone('dialog', PANEL);
        await t.find('button', 'Back to help');
        t.expect(await t.eval('!!document.querySelector(".nb-help-ring")'), 'no ring on the phone');
        await t.shot('showing');
        await t.click('button', 'Back to help');
        await t.find('dialog', PANEL);
      } finally {
        await t.viewport(1440, 900, false);
      }
    },
  },
  {
    id: 'help-half-light', group: 'help', features: ['APPS-45'],
    title: 'Half-Light: the panel is glass floating 12 px in, and the page still makes room for it',
    run: async (t) => {
      const theme = (id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
      await home(t);
      await theme('half-light');
      try {
        await home(t);
        await t.eval(`document.body.ui.panelsOver = false`);
        await t.click('link', 'Help');
        await t.find('dialog', PANEL);
        const g = await t.eval(`(() => { const d = __km.one('dialog', ${JSON.stringify(PANEL)}), r = d.getBoundingClientRect(), c = getComputedStyle(d); return { theme: document.documentElement.getAttribute('data-theme'), gap: Math.round(innerWidth - r.right), blur: c.backdropFilter }; })()`);
        t.expect(g.theme === 'half-light' && g.gap === 12 && /blur/.test(g.blur || ''), 'not Half-Light\'s floating glass: ' + JSON.stringify(g));
        const room = await t.eval(UNDER(PANEL));
        t.expect(room.centerRight <= room.drawerLeft + 1 && !room.under.length, 'the page runs under the floating panel: ' + JSON.stringify(room));
        await t.shot('half-light');
      } finally {
        await theme('graphite');
      }
    },
  },
  {
    id: 'help-no-guide', group: 'help', features: ['APPS-45'],
    title: 'An app whose guide isn\'t in its library: the panel shows its own description and says so, with no search or tabs',
    run: async (t) => {
      await t.beforeLoad(`(() => { const f = window.fetch; window.fetch = function(u, o) { if (String(u).indexOf('/help/') > -1) return Promise.resolve(new Response('', { status: 404 })); return f.apply(this, arguments); }; })();`);
      await home(t, '#help');
      await t.find('dialog', PANEL);
      await t.see('View the list of apps installed on this system');
      await t.see('guide isn’t in this version yet');
      t.expect(!(await t.has('textbox', 'Search help')), 'a search with no guide');
      t.expect(!(await t.has('tab', 'Guide')), 'tabs with no guide');
      await t.shot('no-guide');
    },
  },
  {
    id: 'help-video', group: 'help', features: ['APPS-45'],
    title: 'A video in a guide plays in the panel, offline, from the library: captions shown, a transcript to read, a line of it plays from there; a picture shows too',
    run: async (t) => {
      // the clip and its captions go into this sandbox's Applications library,
      // as a guide's video would; the guide gets one line pointing at them
      const fx = (n) => new URL('../fixtures/help/' + n, import.meta.url).pathname;
      const put = async (name, file) => {
        const r = await t.http('A', '/app/exec?lib=dev&id=turtow19f96bdd725q566e&args=' + encodeURIComponent(JSON.stringify({ lib: 'app', name, content: '', tempfile: file })));
        t.expect(r && r.status === 'ok', 'could not put ' + name + ' in the library: ' + JSON.stringify(r).slice(0, 200));
      };
      await put('help/videos/show-inactive.mp4', fx('show-inactive.mp4'));
      await put('help/videos/show-inactive.vtt', fx('show-inactive.vtt'));
      await put('help/pictures/ring.png', fx('ring.png'));
      await t.beforeLoad(`(() => { const f = window.fetch; window.fetch = function(u, o) {
        if (String(u).indexOf('/app/help/guide.md') < 0) return f.apply(this, arguments);
        return f.apply(this, arguments).then((r) => r.text()).then((g) => new Response(g.replace('A section with nothing in it doesn\\'t show.',
          'A section with nothing in it doesn\\'t show.\\n\\n![Show inactive, on Applications](videos/show-inactive.mp4)\\n\\n![Show me ringing Show inactive](pictures/ring.png)'), { status: 200 })); }; })();`);
      await home(t, '#help=your-apps-not-active-offered-by-your-peers');
      await t.find('dialog', PANEL);
      await t.until(() => t.eval(`!!document.querySelector('video[aria-label="Show inactive, on Applications"]')`), 'the video in the section', 8000);
      // served from the library: the right type, and ranges for seeking
      const http = await t.eval(`fetch('../app/asset/app/help/videos/show-inactive.mp4', { headers: { Range: 'bytes=0-99' } }).then((r) => ({ status: r.status, type: r.headers.get('content-type'), range: r.headers.get('content-range') }))`);
      t.expect(/^video\/mp4/.test(http.type || ''), 'the video is served as ' + JSON.stringify(http));
      const meta = await t.until(() => t.eval(`(() => { const v = document.querySelector('.nb-help-video video'); return v && v.readyState >= 1 ? { d: v.duration, cues: v.textTracks[0] && v.textTracks[0].cues ? v.textTracks[0].cues.length : 0, mode: v.textTracks[0] && v.textTracks[0].mode } : null; })()`), 'the video loads', 10000);
      t.expect(meta.d > 6 && meta.d < 8 && meta.mode === 'showing', 'the video or its captions: ' + JSON.stringify(meta));
      await t.until(() => t.eval(`(() => { const v = document.querySelector('.nb-help-video video'); return v.textTracks[0].cues && v.textTracks[0].cues.length === 3; })()`), 'three captions', 8000);
      await t.see('0:06 · Captions');
      await t.until(() => t.eval(`!!document.querySelector('.nb-help-pic') && document.querySelector('.nb-help-pic').naturalWidth > 0`), 'the picture shows', 8000);
      await t.shot('video', { full: true });
      // the transcript, and playing from one of its lines
      await t.click('button', 'Transcript');
      await t.see('Show inactive adds the apps that are turned off.');
      await t.click('button', 'Play from 0:02');
      const playing = await t.until(() => t.eval(`(() => { const v = document.querySelector('.nb-help-video video'); return !v.paused && v.currentTime > 2.4 ? { t: v.currentTime, cue: [...v.textTracks[0].activeCues].map((c) => c.text).join(' ') } : null; })()`), 'the video plays from 0:02', 8000);
      t.expect(/Show inactive/.test(playing.cue) || /question mark/.test(playing.cue), 'the caption on screen: ' + JSON.stringify(playing));
      await t.shot('video-playing', { full: true });
      // closing the panel stops it (the video goes with the panel)
      await t.press('Escape');
      await t.gone('dialog', PANEL);
      t.expect(!(await t.eval('!!document.querySelector("video")')), 'a video stayed on the page after the panel closed');
    },
  },
];
