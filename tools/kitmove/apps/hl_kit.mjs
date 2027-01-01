// The kit pieces Half-Light needed (kit 13 and 14). Included in Applications'
// task list. Before them there was nothing to find, so these fail on #184,
// as a new feature should.
//
//   kit-choices    Applications' "Who can open this device" is the kit's choices: a native radio group, arrow keys
//                  pick; Graphite draws boxes (the amber edge on the picked one), Half-Light words with a dot (no box)
//   kit-page       .nb-page: --ground in Graphite, see-through in Half-Light
//   kit-app-glyph  the page's app for a theme (kit 14): nothing in Graphite; in Half-Light <html> has data-nb-app and
//                  --nb-app-glyph, the header shows the icon before the name, the name doesn't move once it's in;
//                  not on phones
//   kit-flat       Graphite stays light (kit 16): no theme script, no theme sheet, the flat look's sheet right after
//                  app.ui's (from kit 16 on), nothing with a filter, backdrop-filter, blend mode or animation at
//                  rest; the kit's CSS bytes, first paint and frame times go in its note, to compare before/after

const CORE = ['app', 'dev', 'security'];
export const hlKitGroups = {
  hlkit: { A: { apps: CORE } },
};
const UIJS = 'document.body.ui';
const setTheme = (t, id) => t.eval(`new Promise((ok) => ${UIJS}.theme.set(${JSON.stringify(id)}, ok))`);
const notNow = (t) => t.eval(`[...document.querySelectorAll('.nb-banner button')].filter((b) => b.textContent.trim() === 'Not now').forEach((b) => b.click())`);
let n = 0;
// a new page each time (open() to the same address with another # stays on the same page)
async function fresh(t, path, hash = '') {
  await t.open(path + '?km=' + (++n) + hash, { settle: 1500 });
  await notNow(t);
  await t.sleep(400);
}
const box = (t) => t.eval(`(() => {
  const b = document.querySelectorAll('.nb-choices .nb-choice-box'), s = (e) => getComputedStyle(e);
  return [...b].map((e) => ({ border: s(e).borderTopWidth + ' ' + s(e).borderTopColor, bg: s(e).backgroundColor,
    picked: e.previousElementSibling.checked, dot: s(e.querySelector('.nb-choice-dot')).borderTopColor }));
})()`);

export const hlKitTasks = [
  {
    id: 'kit-choices', group: 'hlkit', features: ['APPS-20'], timeout: 180,
    title: 'Choices (kit 13): Who can open this device is a native radio group on the kit\'s .nb-choices; Graphite boxes, Half-Light words with a dot',
    run: async (t) => {
      try {
        await fresh(t, '/app/index.html', '#settings');
        await t.find('radio', /^Only this computer/, { timeout: 15000 });
        await t.find('radio', /^Any device on the network/);
        await t.find('radio', /^One specific address/);
        const parts = await t.eval(`(() => { const g = document.querySelector('[role=radiogroup][aria-labelledby=ss-bind-label]'); return g ? [g.classList.contains('nb-choices'), g.querySelectorAll('label.nb-choice input[type=radio]').length, document.querySelectorAll('.ss-choice, .ss-choice-box').length] : null; })()`);
        t.expect(parts && parts[0] && parts[1] === 3 && parts[2] === 0, 'not the kit\'s choices: ' + JSON.stringify(parts));
        // Graphite: a box per choice; the picked one's edge is the accent
        const g = await box(t);
        const picked = g.filter((x) => x.picked);
        t.expect(g.length === 3 && picked.length === 1, 'one picked of three: ' + JSON.stringify(g));
        t.expect(g.every((x) => x.border.startsWith('1px')) && g.every((x) => x.bg !== 'rgba(0, 0, 0, 0)'), 'Graphite\'s boxes: ' + JSON.stringify(g));
        t.expect(picked[0].border !== g.filter((x) => !x.picked)[0].border, 'the picked box has no edge of its own: ' + JSON.stringify(g));
        await t.shot('graphite');
        // keys: the native radio group (arrow keys move and pick)
        const was = await t.eval(`document.querySelector('input[name=ss-bind]:checked').value`);
        await t.eval(`document.querySelector('input[name=ss-bind]:checked').focus()`);
        await t.press('ArrowDown');
        const now = await t.eval(`document.querySelector('input[name=ss-bind]:checked').value`);
        t.expect(now !== was, 'ArrowDown didn\'t pick the next choice: ' + was + ' → ' + now);
        const ring = await t.eval(`getComputedStyle(document.querySelector('input[name=ss-bind]:checked + .nb-choice-box')).outlineStyle`);
        t.expect(ring === 'solid', 'no keyboard ring round the picked box: ' + ring);
        await t.press('ArrowUp');
        // Half-Light: no box, the words with a dot
        await setTheme(t, 'half-light');
        await fresh(t, '/app/index.html', '#settings');
        await t.find('radio', /^Only this computer/, { timeout: 15000 });
        const h = await box(t);
        t.expect(h.every((x) => x.bg === 'rgba(0, 0, 0, 0)' && /rgba\(0, 0, 0, 0\)$/.test(x.border)), 'Half-Light still draws boxes: ' + JSON.stringify(h));
        await t.shot('half-light');
      } finally {
        await setTheme(t, 'graphite');
      }
    },
  },
  {
    id: 'kit-page', group: 'hlkit', features: ['APPS-47'], timeout: 120,
    title: 'An app\'s whole page (kit 13): .nb-page is --ground in Graphite and see-through in Half-Light',
    run: async (t) => {
      const bg = () => t.eval(`(() => { const d = document.createElement('div'); d.className = 'nb-page'; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return [c, getComputedStyle(document.documentElement).getPropertyValue('--ground').trim()]; })()`);
      try {
        await fresh(t, '/security/index.html');
        const [g, ground] = await bg();
        t.expect(g !== 'rgba(0, 0, 0, 0)', 'Graphite: .nb-page isn\'t painted: ' + g);
        const hex = await t.eval(`(() => { const d = document.createElement('div'); d.style.background = ${JSON.stringify('var(--ground)')}; document.body.appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; })()`);
        t.expect(g === hex, 'Graphite: .nb-page isn\'t --ground (' + ground + '): ' + g + ' vs ' + hex);
        await setTheme(t, 'half-light');
        await fresh(t, '/security/index.html');
        const [h] = await bg();
        t.expect(h === 'rgba(0, 0, 0, 0)', 'Half-Light: .nb-page isn\'t see-through: ' + h);
      } finally {
        await setTheme(t, 'graphite');
      }
    },
  },
  {
    id: 'kit-app-glyph', group: 'hlkit', features: ['APPS-58'], timeout: 180,
    title: 'The page\'s app for a theme (kit 14): nothing in Graphite; Half-Light shows the app\'s icon before its name in HL-Design\'s 34 px box, the name doesn\'t move, phones too',
    run: async (t) => {
      const state = () => t.eval(`(() => { const R = document.documentElement, p = document.querySelector('.nb-hdr .nb-hdr-path'), b = p && getComputedStyle(p, '::before');
        return { app: R.getAttribute('data-nb-app'), glyph: R.style.getPropertyValue('--nb-app-glyph').slice(0, 30), before: b ? [b.display, b.width, b.backgroundImage.slice(0, 30), b.content] : null,
          title: Math.round(document.querySelector('.nb-hdr .nb-hdr-title').getBoundingClientRect().left) }; })()`);
      try {
        await fresh(t, '/security/index.html');
        await t.until(() => t.eval(`!!document.querySelector('.nb-hdr .nb-hdr-title')`), 'the header', 15000);
        const g = await state();
        t.expect(g.app === null && g.glyph === '', 'Graphite marks the page: ' + JSON.stringify(g));
        t.expect(g.before && /^(none|normal)$/.test(g.before[3]), 'Graphite draws something before the name: ' + JSON.stringify(g));
        await setTheme(t, 'half-light');
        await fresh(t, '/security/index.html');
        await t.until(async () => (await state()).glyph !== '', 'the icon', 10000);
        const h = await state();
        t.expect(h.app === 'security' && /^url\("data:image\/svg\+xml/.test(h.glyph), 'Half-Light: ' + JSON.stringify(h));
        t.expect(h.before[0] !== 'none' && h.before[3] === '""' && h.before[1] === '34px' && h.before[2].startsWith('url('), 'no icon before the name: ' + JSON.stringify(h));
        t.expect(h.title > g.title, 'the name didn\'t make room for the icon: ' + g.title + ' → ' + h.title);
        // the second page: the copy is there before the header draws, so the name never moves
        await fresh(t, '/security/index.html');
        const first = await state();
        t.expect(first.glyph !== '' && first.title === h.title, 'the second page waited for the icon: ' + JSON.stringify(first));
        await t.shot('half-light');
        // phones: the icon stays, as HL-Design's header (hl2-header round 2); only beside ‹ does it go
        await t.viewport(390, 844, true);
        await fresh(t, '/security/index.html');
        const p = await state();
        t.expect(p.before[0] !== 'none' && p.before[1] === '34px', 'a phone hides the icon: ' + JSON.stringify(p));
        await t.shot('half-light-390');
      } finally {
        await t.viewport(1440, 900, false);
        await setTheme(t, 'graphite');
      }
    },
  },
  {
    id: 'kit-flat', group: 'hlkit', features: [], timeout: 240,
    title: 'Graphite stays light (kit 16): no theme script or sheet, the flat sheet after app.ui\'s, no filter, blend or animation at rest; bytes and timing noted',
    run: async (t) => {
      // a whole-suite run in another look (KITMOVE_LOOK) picks that look on every page: this one is Graphite's
      if (process.env.KITMOVE_LOOK && process.env.KITMOVE_LOOK !== 'graphite') { t.ctx.note = 'not in a ' + process.env.KITMOVE_LOOK + ' run'; return; }
      const seen = {};
      for (const [name, path] of [['applications', '/app/index.html'], ['security', '/security/index.html'], ['development', '/dev/index.html']]) {
        await fresh(t, path);
        await t.sleep(600);
        const m = await t.eval(`new Promise((done) => {
          const ui = ${UIJS}, html = document.documentElement;
          const own = (s) => { const c = s.parentElement && s.parentElement.getAttribute('data-control') || ''; return s.id || c.split(':').slice(0, 2).join(':'); };
          const sheets = {};
          for (const s of document.querySelectorAll('style')) { const k = own(s); if (/^(app:ui|app:header|app:alerts|nb-flat-css|nb-theme-css)$/.test(k)) sheets[k] = (sheets[k] || 0) + new Blob([s.textContent]).size; }
          const uiStyle = [...document.querySelectorAll('style')].find((s) => own(s) === 'app:ui');
          const flat = document.getElementById('nb-flat-css');
          const light = { filter: 0, backdrop: 0, blend: 0, animation: [] };
          for (const el of document.querySelectorAll('*')) {
            const cs = getComputedStyle(el);
            if (cs.filter !== 'none') light.filter++;
            if (cs.backdropFilter !== 'none' && cs.backdropFilter) light.backdrop++;
            if (cs.mixBlendMode !== 'normal') light.blend++;
            if (cs.animationName !== 'none') light.animation.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ':' + cs.animationName);
          }
          const paint = performance.getEntriesByType('paint').map((p) => p.name + ' ' + Math.round(p.startTime)).join(', ');
          // frame times over 2 s, at rest
          const f = []; let last = performance.now(); const end = last + 2000;
          (function tick(now) { f.push(now - last); last = now; if (now < end) requestAnimationFrame(tick); else {
            f.sort((a, b) => a - b);
            done({ theme: html.getAttribute('data-theme'), version: ui.version, fx: ui.theme.effects ? ui.theme.effects().length : 0,
              script: html.hasAttribute('data-nb-lamp'),
              sheets, flatAfterUi: !!(flat && uiStyle && uiStyle.nextElementSibling === flat), flatHasPalette: !!(flat && /--ground/.test(flat.textContent)),
              light, paint, frames: { n: f.length, median: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1) } });
          } })(last);
        })`, { timeout: 20000 });
        seen[name] = m;
        t.expect(m.theme === 'graphite', name + ': not Graphite: ' + m.theme);
        t.expect(m.fx === 0 && !m.script, name + ': a theme script runs in Graphite');
        t.expect(!m.sheets['nb-theme-css'], name + ': a theme sheet is loaded in Graphite');
        if (m.version >= 16) t.expect(m.flatAfterUi && m.flatHasPalette, name + ': the flat sheet isn\'t right after app.ui\'s: ' + JSON.stringify(m.sheets));
        t.expect(m.light.filter === 0 && m.light.backdrop === 0 && m.light.blend === 0 && m.light.animation.length === 0,
          name + ': light or motion at rest in Graphite: ' + JSON.stringify(m.light));
      }
      t.ctx.note = JSON.stringify(seen);
    },
  },
];
