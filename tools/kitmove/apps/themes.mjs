// Theme rules every app on the kit must keep, from Marc's answers on themes
// (2026-12-27). Each app's task list includes these with its own page:
//
//   import { themeGroups, themeTasks } from './themes.mjs';
//   ...themeTasks('/app/index.html')
//
// They look for the theme switch as app.ui's `ui.theme` (shaped like
// `ui.details`; it came with the kit's theme plumbing, 2026-12-28):
//   ui.theme.current() → id, ui.theme.set(id), ui.theme.list() → [{id, name, builtIn}]
// If the switch lands with another shape, change THEME_API here, once.
//
// What they hold the switch to:
// - The theme follows the person, not the browser: it is a runtime record per
//   user, made only when someone picks a theme. The same person signing in
//   from a fresh browser gets their theme; another person doesn't.
// - Peers are users too and get no theme record; the user records in
//   security don't change at all.
// - The theme is set in <head> before the body draws (no flash): the lines
//   are in each kit app's own page, never in api.js or the publish template
//   (publishing doesn't change for themes; guards.py checks the files).
// - An app that skips the kit (its own UI, but still loading api.js) looks
//   exactly the same with a theme on, and gets no theme at all.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const CORE = ['app', 'dev', 'security'];
const P = { apps: CORE, peer: true };

export const themeGroups = {
  // A and B paired, so A has a peer user (B) next to its people
  themeperson: { A: P, B: P, pair: [['A', 'B']] },
  // an app with its own UI that skips the kit
  ownui: { A: { apps: CORE }, setup: [['own_ui_app', 'A', 'kmown', 'KM Own UI']] },
};

const THEME_API = `((document.body && document.body.ui && document.body.ui.theme) || window.NBTheme || null)`;

async function hasSwitch(t) {
  return t.eval(`!!${THEME_API}`);
}

async function pickOther(t) {
  if (!(await hasSwitch(t))) throw new Error('no theme switch on the page');
  // list() gives [{id, name, builtIn}] (kit v1); plain names are still accepted
  const name = await t.eval(`(()=>{const th=${THEME_API}; const cur=th.current(); const o=th.list().map(x=>typeof x==='string'?x:x.id).find(x=>x!==cur); if(o) th.set(o); return o||null;})()`);
  if (!name) throw new Error('the theme switch offers only one theme');
  await t.sleep(600);
  return name;
}

async function dismissBanner(t) {
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
}

// Every file under dir, with a hash of its content.
function tree(dir) {
  const out = {};
  const walk = (d) => {
    let names = [];
    try { names = readdirSync(d); } catch (e) { return; }
    for (const n of names) {
      const p = join(d, n);
      let st;
      try { st = statSync(p); } catch (e) { continue; }
      if (st.isDirectory()) walk(p);
      else if (st.isFile() && st.size < 2_000_000) out[p] = createHash('sha256').update(readFileSync(p)).digest('hex');
    }
  };
  walk(dir);
  return out;
}

const changed = (a, b) => Object.keys(b).filter((k) => a[k] !== b[k]);

// Records the theme on <html> at the moment <body> first appears.
const FIRST_FRAME = `(() => {
  window.__kmFirstFrame = null;
  const grab = () => { if (window.__kmFirstFrame === null && document.body) window.__kmFirstFrame = document.documentElement.getAttribute('data-theme') || ''; };
  new MutationObserver(grab).observe(document, { childList: true, subtree: true });
})();`;

// ownUi: include the own-UI check (it doesn't depend on the app, so one app runs it)
// notOnKit: why the app can't pass yet (it hasn't moved onto the kit): the
// tasks are marked expected-fail with it, and the mark goes in the app's move
export function themeTasks(page, { ownUi = false, notOnKit = null } = {}) {
  const tasks = [
    {
      id: 'theme-tabs', group: 'main', features: [],
      title: 'Changing the theme in one tab changes it in the others',
      run: async (t) => {
        await t.open(page);
        await dismissBanner(t);
        const t2 = await t.tab();
        await t2.open(page);
        if (!(await hasSwitch(t))) throw new Error('no theme switch on the page');
        const before = await t2.eval(`getComputedStyle(document.body).backgroundColor`);
        // this group's later tasks take pictures: put the person's theme back after
        const was = await t.eval(`${THEME_API}.current()`);
        try {
          await pickOther(t);
          await t2.until(async () => (await t2.eval(`getComputedStyle(document.body).backgroundColor`)) !== before, 'the other tab follows', 5000);
        } finally {
          await t.eval(`new Promise((ok) => ${THEME_API}.set(${JSON.stringify(was)}, ok))`);
          await t2.until(async () => (await t2.eval(`getComputedStyle(document.body).backgroundColor`)) === before, 'the other tab follows back', 5000);
        }
      },
    },
    {
      id: 'theme-follows-person', group: 'themeperson', features: [], timeout: 180, needs: ['A', 'B'],
      title: 'The theme follows the person to a fresh browser; peers and user records are left alone',
      run: async (t) => {
        // a whole-suite run in another look (KITMOVE_LOOK) puts every person in that look, the
        // second person (tester) too, who must never have picked one here: this one is Graphite's
        if (process.env.KITMOVE_LOOK && process.env.KITMOVE_LOOK !== 'graphite') { t.ctx.note = 'not in a ' + process.env.KITMOVE_LOOK + ' run'; return; }
        const dir = t.instance('A').dir;
        const users0 = tree(join(dir, 'users'));
        // "a runtime record": a record in the store (the runtime library, most
        // likely), or a file under runtime/; look in both
        const records = () => ({ ...tree(join(dir, 'data')), ...tree(join(dir, 'runtime')) });
        const runtime0 = records();
        const peerUsers = readdirSync(join(dir, 'users')).map((f) => f.replace(/\.properties$/, '')).filter((u) => !['admin', 'tester'].includes(u));
        t.ctx.note = 'peer users on A: ' + (peerUsers.join(', ') || 'none');
        t.expect(peerUsers.length, 'setup: A has no peer user, so the peer check would prove nothing');

        // admin picks a theme in this browser
        await t.open(page);
        await dismissBanner(t);
        const picked = await pickOther(t);

        // the same person, signing in from a fresh browser profile: the theme
        // comes from their record, not from this browser
        const current = `(()=>{const th=${THEME_API}; return th ? th.current() : document.documentElement.getAttribute('data-theme');})()`;
        const p2 = await t.profile();
        await p2.open(page, { as: 'admin#fresh' });
        let there;
        try {
          await p2.until(async () => (there = await p2.eval(current)) === picked, 'theme in a fresh browser', 5000);
        } catch (e) {
          throw new Error(`a fresh browser signed in as the same person shows “${there}”, not “${picked}”: the theme is kept per browser, not per person`);
        }
        // from the next page on it's known before the body draws: no flash.
        // (The very first page in a new browser can't know it yet, unless the
        // server writes it into the page.)
        await p2.beforeLoad(FIRST_FRAME);
        await p2.open(page, { as: 'admin#fresh' });
        const first = await p2.eval('window.__kmFirstFrame');
        t.expect(first === picked, `the theme wasn't set before the body drew (data-theme at first frame: “${first}”): it flashes`);
        await p2.shot('fresh-profile');

        // another person in a fresh browser doesn't get it
        const p3 = await t.profile();
        await p3.open(page, { as: 'tester#fresh' });
        await p3.sleep(1500);
        const other = await p3.eval(current);
        t.expect(other !== picked, `another person got the theme “${picked}” too: it isn't kept per person`);

        // the security user records are unchanged (peers included)
        const users1 = tree(join(dir, 'users'));
        const touched = changed(users0, users1).concat(Object.keys(users0).filter((k) => !(k in users1)));
        t.expect(!touched.length, 'picking a theme changed user records in security: ' + touched.map((p) => p.slice(dir.length)).join(', '));

        // a runtime record was made for the person, and none for a peer
        const runtime1 = records();
        const fresh = changed(runtime0, runtime1).filter((p) => /theme/i.test(p) || /theme/i.test(readFileSync(p, 'utf8')));
        t.expect(fresh.length, 'picking a theme made no record that mentions a theme (looked in data/ and runtime/)');
        const forPeer = fresh.filter((p) => peerUsers.some((u) => p.includes(u) || readFileSync(p, 'utf8').includes(u)));
        t.expect(!forPeer.length, 'a theme record names a peer: ' + forPeer.map((p) => p.slice(dir.length)).join(', '));
        // made only when someone picks: the tester never did
        const forTester = fresh.filter((p) => /tester/.test(p) || /"tester"|=tester\b/.test(readFileSync(p, 'utf8')));
        t.expect(!forTester.length, 'a theme record was made for someone who never picked one: ' + forTester.map((p) => p.slice(dir.length)).join(', '));
        t.ctx.note += '; theme records: ' + fresh.map((p) => p.slice(dir.length)).join(', ');
      },
    },
    {
      id: 'theme-skips-own-ui', group: 'ownui', features: [], timeout: 180,
      title: 'An app that skips the kit looks the same with a theme on',
      run: async (t) => {
        const LOOK = `JSON.stringify(['html','body','.own','.own h1','.own-btn'].map(s=>{const e=document.querySelector(s); if(!e) return s+': missing'; const c=getComputedStyle(e); return [s,c.backgroundColor,c.color,c.fontFamily,c.fontSize,c.borderTopColor,c.borderRadius,c.padding].join(' | ');}))`;
        await t.open('/kmown/index.html', { settle: 1500 });
        await t.find('heading', 'Own UI');
        const api = await t.eval(`[...document.scripts].some(s => /\\/api\\.js(\\?|$)/.test(s.src))`);
        t.expect(api, 'setup: the own-UI page doesn\'t load api.js, so it proves nothing');
        const kit = await t.eval(`!!document.querySelector('[data-control*="header"], .nb-header, header')`);
        t.expect(!kit, 'setup: the own-UI page draws a kit header');
        const look0 = await t.eval(LOOK);
        await t.shot('default');
        t.ctx.note = 'own-UI page loads api.js and draws itself; checked before any theme';

        // pick a theme where the switch is (Applications), then come back
        await t.open('/app/index.html');
        await dismissBanner(t);
        const picked = await pickOther(t);
        await t.open('/kmown/index.html', { settle: 1500 });
        await t.find('heading', 'Own UI');
        const theme = await t.eval(`document.documentElement.getAttribute('data-theme')`);
        const look1 = await t.eval(LOOK);
        await t.shot('themed');
        t.expect(look0 === look1, `with the theme “${picked}” on, the own-UI page looks different (data-theme=“${theme}”):\n${look0}\n${look1}`);
        // publishing adds no theme lines, so a page that skips the kit gets no theme
        t.expect(theme === null, `the own-UI page has data-theme “${theme}”: publishing put theme lines on a page that skips the kit`);
        t.ctx.note += `; with “${picked}” on, data-theme=“${theme}” and the look is unchanged`;
      },
    },
  ];
  if (notOnKit) for (const x of tasks) x.expectFail = notOnKit;
  return ownUi ? tasks : tasks.filter((x) => x.id !== 'theme-skips-own-ui');
}
