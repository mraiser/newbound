// Development: a tour of every screen, taken before the Shelf / Workbench /
// Root rename and the kit move. Names are matched with the old and the
// agreed new words (Shelf → libraries, Bench → controls, Root → project), so
// the same tour runs before and after; what changed on each screen shows up
// in the report's screen diff, word by word.
// Read-only: it opens things and closes them, it never saves.

import { themeGroups, themeTasks } from './themes.mjs';

const CORE = ['app', 'dev', 'security'];
const { ownui, ...themeRules } = themeGroups;
export const groups = { main: { A: { apps: CORE } }, ...themeRules };

const W = {
  home: /^(shelf|librar(y|ies)|libs)$/i,
  heading: /^(the shelf|librar(y|ies)|libs)$/i,
  root: /(root|project)/i,
  devCard: /^dev \d+ (controls?|ctls?)/i,
  appCard: /^app \d+ (controls?|ctls?)/i,
};

async function open(t, hash = '') {
  await t.open('/dev/index.html' + hash, { settle: 2500 });
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
}

async function tryClick(t, role, name, shot) {
  if (!(await t.has(role, name))) { t.ctx.missing = (t.ctx.missing || []).concat(`${role} ${name}`); return false; }
  await t.click(role, name, { settle: 1200 });
  if (shot) await t.shot(shot, { full: true });
  return true;
}

export const tasks = [
  {
    id: 'gallery', group: 'main', features: ['DEV-tour'], timeout: 180,
    title: 'The library gallery, its plugins and the new-library form',
    run: async (t) => {
      await open(t);
      await t.find('heading', W.heading);
      await t.find('combobox', W.root);
      await t.find('button', W.devCard);
      await t.shot('gallery', { full: true });
      if (await tryClick(t, 'button', /^Plugins/, 'plugins')) await t.press('Escape');
      await open(t);
      if (await tryClick(t, 'button', 'New library', 'new-library')) await t.press('Escape');
      await open(t);
      await t.fill('textbox', /Find a library/i, 'sec');
      await t.shot('find');
    },
  },
  {
    id: 'library', group: 'main', features: ['DEV-tour'], timeout: 240,
    title: 'One library and each of its panels',
    run: async (t) => {
      await open(t);
      await t.click('button', W.devCard, { settle: 2000 });
      await t.shot('library-dev', { full: true });
      for (const p of ['meta', 'change library security', 'assets', 'rust settings', 'rebuild', 'archive']) {
        await open(t);
        await t.click('button', W.devCard, { settle: 2000 });
        await tryClick(t, 'button', new RegExp('^' + p + '$', 'i'), 'panel-' + p.replace(/ /g, '-'));
      }
    },
  },
  {
    id: 'control', group: 'main', features: ['DEV-tour'], timeout: 240,
    title: 'A control in the editor, and one command',
    run: async (t) => {
      await open(t);
      await t.click('button', W.appCard, { settle: 2000 });
      await t.shot('library-app', { full: true });
      // open the app.app control in the editor by its address, as a bookmark would
      const id = await t.eval(`(async()=>{const r=await fetch('/app/read?lib=app&id=controls').then(r=>r.json()); return (r.data.list.find(c=>c.name==='app')||{}).id})()`);
      await open(t, '#/bench/app/' + id);
      await t.sleep(2500);
      await t.shot('control', { full: true });
      t.expect(!(await t.has('heading', W.heading)), 'the control address shows the gallery');
    },
  },
  {
    id: 'header-tools', group: 'main', features: ['DEV-tour'], timeout: 240,
    title: 'Jump, Git, Deploy, Session and the user menu',
    run: async (t) => {
      await open(t);
      await t.fill('textbox', /^Jump to/i, 'apps');
      await t.sleep(1200);
      await t.shot('jump');
      await t.press('Escape');
      for (const [name, shot] of [[/git$/i, 'git'], [/deploy$/i, 'deploy'], [/session$/i, 'session'], [/^admin$/, 'user-menu']]) {
        await open(t);
        await tryClick(t, 'button', name, shot);
      }
    },
  },
  {
    id: 'phone', group: 'main', features: ['DEV-tour'], viewport: [390, 844, true], timeout: 180,
    title: 'Development at phone width',
    run: async (t) => {
      await open(t);
      await t.shot('gallery', { full: true });
      if (await t.has('button', W.devCard)) {
        await t.click('button', W.devCard, { settle: 2000 });
        await t.shot('library', { full: true });
      }
    },
  },
  // the theme rules every app on the kit keeps (themes.mjs)
  ...themeTasks('/dev/index.html', { notOnKit: "Development isn't on the kit yet (it moves in wave 3): its page loads neither app.ui nor the template's theme lines." }),
];
