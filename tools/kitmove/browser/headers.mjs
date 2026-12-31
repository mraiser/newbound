// Every app's header, side by side (headers.py starts the sandbox).
//   node headers.mjs --state state.json --apps app,peer,… --widths 1440,1023,390
//                    --themes graphite,half-light --out DIR
// For each look and width it opens each app's page, describes the right side
// of its header (each part's box, font, color and icon) and takes a picture
// of the header. It then compares each part with the same part in the other
// apps whose header is in the same state (full or compact): Applications'
// is the reference. Writes headers.json (what was seen, and every
// difference) and <look>/<app>-<width>.png. Exits 1 on a difference.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Browser } from './cdp.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const state = JSON.parse(readFileSync(args.state, 'utf8'));
const inst = Object.values(state.instances)[0];
const apps = String(args.apps).split(',').filter(Boolean);
const widths = String(args.widths || '1440,1023,390').split(',').map(Number);
const looks = String(args.themes || 'graphite,half-light').split(',').filter(Boolean);
const out = args.out;
const REF = args.ref || 'app';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The parts of the right side, from the page action to You (DESIGN.md §X.2).
// The page's own parts are found by the same classes in every app.
const PROBE = `(() => {
  const hdr = document.querySelector('.nb-hdr');
  if (!hdr) return { kit: false };
  const right = hdr.querySelector('.nb-hdr-right');
  const hb = hdr.getBoundingClientRect();
  // the middle of the header's inside (its bottom line, or Peers' plates
  // having none, doesn't move it)
  const mid = hb.top + hdr.clientTop + hdr.clientHeight / 2;
  const shown = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const SEL = { action: '.nb-hdr-action', find: '.nb-find', details: '.nb-hdr-sw', settings: '.nb-hdr-gear',
    help: '.nb-hdr-help', addons: '.nb-hdr-addon', bell: '.nb-hdr-bell', you: '.nb-you' };
  const look = (e) => {
    const cs = getComputedStyle(e);
    return { font: cs.fontFamily.split(',')[0].replace(/["']/g, '') + ' ' + cs.fontWeight + ' ' + cs.fontSize,
      lineHeight: cs.lineHeight, color: cs.color, background: cs.backgroundColor,
      border: cs.borderTopWidth + ' ' + cs.borderTopStyle + ' ' + cs.borderTopColor, radius: cs.borderTopLeftRadius,
      padding: cs.padding };
  };
  const icon = (e) => {
    const img = e.querySelector('img');
    if (img && shown(img)) {
      const b = img.getBoundingClientRect(), cs = getComputedStyle(img);
      return { img: (img.getAttribute('src') || '').split('/').slice(-3).join('/'), w: Math.round(b.width), h: Math.round(b.height),
        opacity: cs.opacity, filter: cs.filter };
    }
    const svg = e.querySelector('svg');
    if (svg && shown(svg)) { const b = svg.getBoundingClientRect(); return { svg: true, w: Math.round(b.width), h: Math.round(b.height) }; }
    // a header add-on's icon: its library's svg as a mask
    const mask = e.querySelector('.nb-hdr-addon-ic');
    if (mask && shown(mask)) {
      const b = mask.getBoundingClientRect(), cs = getComputedStyle(mask);
      return { mask: (cs.webkitMaskImage || cs.maskImage || '').replace(/["')]/g, '').split('/').slice(-2).join('/'), w: Math.round(b.width), h: Math.round(b.height), color: cs.backgroundColor };
    }
    let t = '';
    for (const n of e.childNodes) if (n.nodeType === 3) t += n.textContent;
    t = t.trim();
    return t ? { text: t } : null;
  };
  const parts = {};
  const order = [];
  for (const [name, sel] of Object.entries(SEL)) {
    const e = (right && right.querySelector(sel)) || hdr.querySelector(sel);
    if (!shown(e)) continue;
    const b = e.getBoundingClientRect();
    const p = { label: e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30), w: Math.round(b.width), h: Math.round(b.height),
      dy: Math.round((b.top + b.height / 2 - mid) * 2) / 2, ...look(e), icon: icon(e) };
    // the words and keys inside a part keep their own look
    const inner = { label: '.nb-find-label, .nb-hdr-sw-label, .nb-hdr-action-label', kbd: 'kbd', knob: '.nb-hdr-sw i' };
    for (const [k, s] of Object.entries(inner)) {
      const x = e.querySelector(s);
      if (shown(x)) { const xb = x.getBoundingClientRect(); p[k] = { w: Math.round(xb.width), h: Math.round(xb.height), ...look(x) }; }
    }
    parts[name] = p;
    order.push([b.left, name]);
  }
  order.sort((a, b) => a[0] - b[0]);
  const ctl = hdr.parentElement;
  return { kit: true, compact: !!(ctl && ctl.classList.contains('nb-compact')) || hdr.classList.contains('nb-compact'),
    height: Math.round(hb.height), title: (hdr.querySelector('.nb-hdr-title') || {}).textContent || '',
    order: order.map((x) => x[1]), parts };
})()`;

// Allowed to differ between apps: the page action's words (so its width),
// and nothing else.
const SKIP = { action: ['label', 'w'], settings: [], help: [], find: [], details: [], addons: [], bell: ['label'], you: [] };
// Rules every app keeps, whatever the others do.
function rules(app, r) {
  const bad = [];
  const g = r.parts.settings;
  // ⚙ is in every app (v1.17)
  if (!g) bad.push('⚙ is missing');
  if (g) {
    if (!g.icon || !g.icon.img || !/(^|\/)ui\/[^/]+\/settings\.svg$/.test(g.icon.img)) bad.push(`⚙ is ${JSON.stringify(g.icon)}, not the kit's settings.svg icon`);
    if (g.label !== 'Settings') bad.push(`⚙ is named “${g.label}”, not “Settings”`);
  }
  // header add-ons (ui.version 8) after ?'s line, before the bell
  const want = ['action', 'find', 'details', 'settings', 'help', 'addons', 'bell', 'you'];
  const ord = r.order.filter((x) => want.includes(x));
  const sorted = [...ord].sort((a, b) => want.indexOf(a) - want.indexOf(b));
  if (ord.join() !== sorted.join()) bad.push(`the right side's order is ${ord.join(' · ')}`);
  return bad.map((d) => ({ app, part: d.startsWith('⚙') ? 'settings' : 'order', diff: d }));
}

function compare(app, r, ref, refApp) {
  const diffs = [];
  for (const [name, p] of Object.entries(r.parts)) {
    const q = ref.parts[name];
    if (!q) continue;
    const walk = (a, b, path) => {
      for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
        if (path === '' && (SKIP[name] || []).includes(k)) continue;
        const x = a ? a[k] : undefined, y = b ? b[k] : undefined;
        if (x && typeof x === 'object' && y && typeof y === 'object') walk(x, y, path + k + '.');
        else if (JSON.stringify(x) !== JSON.stringify(y)) diffs.push({ app, part: name, diff: `${path}${k}: ${JSON.stringify(x)} (${refApp}: ${JSON.stringify(y)})` });
      }
    };
    walk(p, q, '');
  }
  return diffs;
}

const browser = await Browser.launch({ width: 1440, height: 900 });
const seen = {};
const diffs = [];
try {
  const page = await browser.newPage({ width: 1440, height: 900 });
  // the session cookie is named by the instance's port (sessionid_<port>);
  // a server from before that names it sessionid
  await page.setCookie(inst.url, 'sessionid_' + new URL(inst.url).port, inst.sessions.admin);
  await page.setCookie(inst.url, 'sessionid', inst.sessions.admin);
  for (const look of looks) {
    mkdirSync(join(out, look), { recursive: true });
    // the look is the person's (app.set_theme); set it once from Applications
    await page.goto(`${inst.url}/app/index.html`, { settle: 800 });
    await page.eval(`new Promise((ok) => { const go = () => document.body.ui.theme.set(${JSON.stringify(look)}, ok);
      if (document.body.ui && document.body.ui.theme) go(); else document.addEventListener('nb-ui-ready', go); setTimeout(ok, 8000); })`);
    seen[look] = {};
    for (const w of widths) {
      const mobile = w < 760;
      await page.setViewport(w, 900, mobile);
      seen[look][w] = {};
      for (const app of apps) {
        await page.goto(`${inst.url}/${app}/index.html`, { settle: 1200 });
        // the header, the bell and You arrive after the first draw, then the fit
        for (let i = 0; i < 60; i++) {
          const ok = await page.eval(`!!(document.fonts && document.fonts.status === 'loaded') && (!document.querySelector('.nb-hdr') || !!document.querySelector('.nb-hdr .nb-you'))`).catch(() => false);
          if (ok) break;
          await sleep(250);
        }
        await sleep(700);
        let r;
        try { r = await page.eval(PROBE); } catch (e) { r = { kit: false, error: String(e) }; }
        r.theme = await page.eval(`document.documentElement.getAttribute('data-theme') || 'graphite'`).catch(() => null);
        seen[look][w][app] = r;
        await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: 64, scale: 1 } })
          .then((s) => writeFileSync(join(out, look, `${app}-${w}.png`), Buffer.from(s.data, 'base64')));
      }
      // compare within each state (full or compact), against Applications where it's in that state
      const kit = apps.filter((a) => seen[look][w][a] && seen[look][w][a].kit);
      for (const st of [false, true]) {
        const group = kit.filter((a) => seen[look][w][a].compact === st);
        if (!group.length) continue;
        const refApp = group.includes(REF) ? REF : group[0];
        for (const a of group) {
          for (const d of rules(a, seen[look][w][a])) diffs.push({ look, width: w, ...d });
          if (a !== refApp) for (const d of compare(a, seen[look][w][a], seen[look][w][refApp], refApp)) diffs.push({ look, width: w, compact: st, ...d });
        }
      }
    }
  }
  // back to the default look for this person
  await page.setViewport(1440, 900, false);
  await page.goto(`${inst.url}/app/index.html`, { settle: 800 });
  await page.eval(`new Promise((ok) => { document.body.ui.theme.set('graphite', ok); setTimeout(ok, 8000); })`).catch(() => {});
} finally {
  await browser.close();
}
const own = apps.filter((a) => Object.values(seen).some((ws) => Object.values(ws).some((as) => as[a] && !as[a].kit)));
writeFileSync(join(out, 'headers.json'), JSON.stringify({ apps, widths, looks, ownHeader: own, diffs, seen }, null, 1));
for (const d of diffs) console.log(`DIFF ${d.look} ${d.width} ${d.app} ${d.part}: ${d.diff}`);
console.log(`${diffs.length ? 'FAIL' : 'PASS'}: ${diffs.length} difference(s); own header, not compared: ${own.join(', ') || 'none'}`);
process.exit(diffs.length ? 1 : 0);
