// Half-Light's one "still" rule (Half-Light step 2, motion). Included in
// Applications' task list.
//
//   hl-still  Everything in Half-Light that moves follows one rule: the passage between pages, the candle on the
//             lamps, the glimmer on arriving, the loading door's breathing and a panel growing in (the kit's
//             popover and the bell's panel). All five move with the lamp Moving. All five hold still with the lamp
//             Still, with it Off, on a slow computer shown Half-Light anyway, and with Reduce motion. <html> has
//             data-nb-moving only while they may move. Each case opens Security from its tile on Applications,
//             then looks at all five on the page it arrives on
//
// This browser draws in software, so "Moving" is picked by hand (Auto keeps the lamp still here), and a slow
// computer is the one Half-Light found slow itself (its 'nb-hl-slow' note, with Auto), so the case is the same on a
// computer with a graphics card. Headless Chrome can't point (any-hover: none), where the glimmer never plays: the
// task makes it a computer with a mouse.

const CORE = ['app', 'dev', 'security'];
export const hlMotionGroups = {
  hlmotion: { A: { apps: CORE } },
};
const UIJS = 'document.body.ui';
const setTheme = (t, id) => t.eval(`new Promise((ok) => ${UIJS}.theme.set(${JSON.stringify(id)}, ok))`);
const notNow = (t) => t.eval(`[...document.querySelectorAll('.nb-banner button')].filter((b) => b.textContent.trim() === 'Not now').forEach((b) => b.click())`);
let n = 0;

// on every page: what the passage, the glimmer and the candle did
const PROBE = `(() => {
  const c = window.__hlm = { key: false, vt: false, played: 0, passing: 0, shown: 0, P: [], rec: 0, k: 0, an: {} };
  try { c.key = !!sessionStorage.getItem('nb-hl-pass'); } catch (e) {}
  /* a computer with a mouse: headless Chrome says it can't point (any-hover: none), where the glimmer never plays */
  const mm = window.matchMedia.bind(window);
  window.matchMedia = (q) => mm(/^\\(\\s*(any-)?hover\\s*:\\s*none\\s*\\)$/.test(String(q).trim()) ? 'not all' : q);
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    c.vt = true;
    e.viewTransition.ready.then(() => { c.played = 1; }, () => {});
  });
  /* the passage let go: Half-Light's script skips the transition (the page came too late for it) */
  if (window.ViewTransition) {
    const sk = ViewTransition.prototype.skipTransition;
    ViewTransition.prototype.skipTransition = function() { if (!c.gaveUp) c.gaveUp = Math.round(performance.now()); return sk.call(this); };
  }
  /* the passage plays: Half-Light's script animates the view transition's pictures */
  const an = Element.prototype.animate;
  Element.prototype.animate = function(k, o) {
    if (o && typeof o === 'object' && String(o.pseudoElement || '').startsWith('::view-transition')) c.passing = 1;
    /* what the task puts on the page (a loading door, a popover) and moves */
    if (this.id && this.id.startsWith('hlm-')) (c.an[this.id] = c.an[this.id] || []).push((o && o.pseudoElement) || '');
    return an.call(this, k, o);
  };
  const look = () => { const r = document.documentElement; if (r && r.hasAttribute('data-nb-shown')) c.shown = 1; };
  new MutationObserver(look).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-nb-shown'] });
  const u4 = WebGLRenderingContext.prototype.uniform4fv;
  WebGLRenderingContext.prototype.uniform4fv = function(loc, v) {
    /* the lamps' uniform (P, then Q, 32 values each), every draw: the room's lamp's brightness */
    if (c.rec && v && v.length === 32 && (c.k = c.k + 1) % 2) c.P.push(v[3]);
    return u4.call(this, loc, v);
  };
})();`;

const CASES = [
  { id: 'moving', lamp: 'moving', moves: true },
  { id: 'lamp-still', lamp: 'still' },
  { id: 'lamp-off', lamp: 'off' },
  { id: 'slow-computer', lamp: 'auto', slow: true },
  { id: 'reduce-motion', lamp: 'moving', reduce: true },
];

async function media(t, reduce) {
  await t.page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }] });
}

// one case: Applications with that lamp, then Security from its tile
async function trial(t, c) {
  await media(t, !!c.reduce);
  await t.eval(`(() => {
    localStorage.setItem('nb-theme-fx', JSON.stringify({ 'half-light': { lamp: ${JSON.stringify(c.lamp)}, flash: false } }));
    ${c.slow ? `localStorage.setItem('nb-hl-slow', 'kitmove: found slow');` : `localStorage.removeItem('nb-hl-slow');`}
    sessionStorage.removeItem('nb-hl-seen'); sessionStorage.removeItem('nb-hl-pass');
  })()`);
  await t.open('/app/index.html?km=' + (++n), { settle: 1500 });
  await notNow(t);
  await t.until(() => t.eval(`document.documentElement.dataset.theme === 'half-light' && !!document.querySelector('.nb-tile[data-nb-app="security"] .nb-tile-face')`),
    'Half-Light and the Security tile on Applications', 20000);
  await t.sleep(1200);
  const home = await t.eval(`({ moving: document.documentElement.hasAttribute('data-nb-moving'), lamp: document.documentElement.getAttribute('data-nb-lamp') })`);
  const at = await t.eval(`(() => { const f = document.querySelector('.nb-tile[data-nb-app="security"] .nb-tile-face'); f.scrollIntoView({ block: 'center' });
    const b = f.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  await t.page.hover(at[0], at[1]);
  await t.sleep(300);
  await t.page.mouse(at[0], at[1]);
  await t.until(async () => { try { return await t.eval(`location.pathname.startsWith('/security/') && document.readyState === 'complete' && !!window.__hlm`); } catch (e) { return false; } },
    'Security opened from its tile', 20000);
  // the passage and the glimmer have played (or not) by now
  await t.sleep(3000);
  await t.eval(`(__hlm.P = [], __hlm.k = 0, __hlm.rec = 1)`);
  await t.sleep(1500);
  await t.eval(`(__hlm.rec = 0)`);
  const r = await t.eval(`(() => {
    const c = __hlm, P = c.P.filter((x) => x > 0), R = document.documentElement;
    const main = document.querySelector('.nb-frame > main') || document.body;
    const door = document.createElement('div'); door.className = 'nb-state'; door.id = 'hlm-door';
    door.innerHTML = '<div class="nb-state-ln"><span class="nb-dot wait"></span> Loading</div>';
    main.appendChild(door);
    const pop = document.createElement('div'); pop.className = 'nb-pop'; pop.id = 'hlm-pop'; pop.textContent = 'A popover';
    pop.style.cssText = 'position:fixed;left:40px;top:120px;width:240px;height:120px';
    document.body.appendChild(pop);
    const bell = document.createElement('div'); bell.className = 'nba-pop'; bell.id = 'hlm-bell'; bell.hidden = true;
    document.body.appendChild(bell);
    return { theme: R.dataset.theme, path: location.pathname, moving: R.hasAttribute('data-nb-moving'), lamp: R.getAttribute('data-nb-lamp'),
      key: c.key, vt: c.vt, played: c.played, gaveUp: c.gaveUp || 0, passing: c.passing, shown: c.shown,
      frames: P.length, spread: P.length ? +((Math.max(...P) - Math.min(...P)) / Math.max(...P)).toFixed(3) : 0,
      bell: getComputedStyle(bell).animationName, touch: matchMedia('(hover: none)').matches || matchMedia('(any-hover: none)').matches };
  })()`);
  await t.sleep(300);
  const anim = await t.eval(`(() => {
    const an = __hlm.an, out = { door: (an['hlm-door'] || []).filter((p) => p === '::before').length, pop: (an['hlm-pop'] || []).length };
    ['hlm-door', 'hlm-pop', 'hlm-bell'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); });
    return out;
  })()`);
  return { ...r, ...anim, home };
}

// what each of the five did, in words
function verdict(r) {
  return {
    // the passage: the page you leave hands it over, the page you arrive on takes the view transition and plays it.
    // Software Chrome starts the script later than the passage waits (0.9 s): it takes it and lets it go
    passage: r.key && r.vt && r.passing ? 'moves' : r.key && r.vt && r.gaveUp ? 'moves, too late to play' : !r.key && !r.vt && !r.passing ? 'still'
      : 'part ' + JSON.stringify({ key: r.key, vt: r.vt, played: r.played, passing: r.passing }),
    candle: r.frames >= 8 && r.spread > 0.02 ? 'moves' : r.spread < 0.005 ? 'still' : 'part ' + JSON.stringify({ frames: r.frames, spread: r.spread }),
    glimmer: r.shown ? 'moves' : 'still',
    door: r.door ? 'moves' : 'still',
    'grow-in': r.pop && r.bell === 'nba-grow' ? 'moves' : !r.pop && r.bell === 'none' ? 'still' : 'part ' + JSON.stringify({ pop: r.pop, bell: r.bell }),
  };
}

export const hlMotionTasks = [
  {
    id: 'hl-still', group: 'hlmotion', features: ['APPS-60'], timeout: 420,
    title: 'Half-Light\'s one still rule: the passage, the candle, the glimmer, the loading door and a panel growing in move with the lamp Moving, and hold still with it Still or Off, on a slow computer shown it anyway, and with Reduce motion',
    run: async (t) => {
      const seen = {};
      try {
        await t.open('/app/index.html?km=' + (++n), { settle: 1500 });
        await notNow(t);
        await setTheme(t, 'half-light');
        // Security once first, so its files are in the browser's cache as they are for a person
        await t.open('/security/index.html?km=' + (++n), { settle: 1500 });
        await t.beforeLoad(PROBE);
        const bad = [];
        for (const c of CASES) {
          const r = await trial(t, c);
          const v = verdict(r);
          seen[c.id] = { ...v, html: r.moving ? 'data-nb-moving' : '-', raw: { key: r.key, vt: r.vt, played: r.played, gaveUp: r.gaveUp, passing: r.passing, shown: r.shown, frames: r.frames, spread: r.spread, door: r.door, pop: r.pop, bell: r.bell, touch: r.touch } };
          t.expect(r.theme === 'half-light' && r.path.startsWith('/security/'), c.id + ': not Security in Half-Light: ' + JSON.stringify(r));
          const want = c.moves ? 'moves' : 'still';
          for (const [k, x] of Object.entries(v)) if (x.split(',')[0] !== want) bad.push(`${c.id}: the ${k} ${x === 'moves' || x === 'still' ? x : 'is ' + x}, not ${want === 'moves' ? 'moving' : 'still'}`);
          if (r.moving !== !!c.moves || r.home.moving !== !!c.moves) bad.push(`${c.id}: <html> data-nb-moving is ${r.home.moving}/${r.moving} (Applications/Security), not ${!!c.moves}`);
        }
        t.ctx.note = JSON.stringify(seen);
        t.expect(!bad.length, bad.join('; '));
      } finally {
        await t.page.send('Emulation.setEmulatedMedia', { features: [] }).catch(() => {});
        await t.eval(`(() => { localStorage.setItem('nb-theme-fx', JSON.stringify({ 'half-light': { lamp: 'still', flash: false } })); localStorage.removeItem('nb-hl-slow'); })()`).catch(() => {});
        await setTheme(t, 'graphite').catch(() => {});
      }
    },
  },
];
