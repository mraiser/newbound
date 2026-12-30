// Development: a tour of every screen, taken before the Shelf / Workbench /
// Root rename and the kit move. Names are matched with the old and the
// agreed new words (Shelf → libraries, Bench → controls, Root → project), so
// the same tour runs before and after; what changed on each screen shows up
// in the report's screen diff, word by word.
// Read-only: it opens things and closes them, it never saves.

import { themeGroups, themeTasks } from './themes.mjs';

const CORE = ['app', 'dev', 'security'];
const { ownui, ...themeRules } = themeGroups;
// `create` makes a library and a control, so it starts on fresh sandboxes.
export const groups = { main: { A: { apps: CORE } }, create: { A: { apps: CORE } }, ...themeRules };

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

// Jump to anything: the bar's own field before the kit move, Newbound
// search after it (DESIGN.md §X.18, Development's exception).
async function jump(t, words) {
  if (await t.has('textbox', /^Jump to/i)) { await t.fill('textbox', /^Jump to/i, words); return 'bar'; }
  await t.click('button', 'Search Newbound');
  await t.fill('combobox', 'Search Newbound', words);
  return 'find';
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
      await jump(t, 'apps');
      await t.sleep(1200);
      await t.shot('jump');
      await t.press('Escape');
      for (const [name, shot] of [[/git$/i, 'git'], [/deploy$/i, 'deploy'], [/session$/i, 'session'], [/^(admin|You: .*)$/, 'user-menu']]) {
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
  // ── feature checks (the tour above only takes pictures) ──────────
  {
    id: 'find-library', group: 'main', features: ['DEV-05', 'DEV-06'], timeout: 120,
    title: 'Find a library: cards with their counts, a filter, and the no-match line',
    run: async (t) => {
      await open(t);
      for (const card of [W.devCard, W.appCard, /^security \d+ (controls?|ctls?)/i]) await t.find('button', card);
      await t.fill('textbox', /Find a library/i, 'zzqq');
      await t.see('No libraries match');
      t.expect(!(await t.has('button', W.devCard)), 'a card that does not match is still shown');
      await t.fill('textbox', /Find a library/i, 'secur');
      await t.find('button', /^security \d+ (controls?|ctls?)/i);
      await t.notSee('No libraries match');
      t.expect(!(await t.has('button', W.devCard)), 'dev is shown for “secur”');
    },
  },
  {
    id: 'jump-and-address', group: 'main', features: ['DEV-03', 'DEV-04'], timeout: 150,
    title: 'Jump to anything opens a library; an address opens a control on its command',
    run: async (t) => {
      await open(t);
      if (await jump(t, 'securi') === 'bar') {
        await t.find('option', /security/i);
        await t.press('Enter');
      } else {
        // in Newbound search the Security app comes first; the library is
        // in Development's own group, "Libraries and controls"
        await t.click('option', /^securi\s*ty\s*Library$/i, { timeout: 10000 });   // the match is marked: “securi|ty”
      }
      await t.until(() => t.eval(`/^#\\/(shelf|libs?|librar(y|ies))\\/security$/.test(location.hash)`), 'Enter on the first match opens the security library');
      await t.find('button', 'New control');
      // an address with /cmd/<name> opens that control's commands tab and the command
      const id = await t.eval(`(async()=>{const r=await fetch('/app/read?lib=security&id=controls').then(r=>r.json()); return (r.data.list.find(c=>c.name==='security')||{}).id})()`);
      await open(t, '#/bench/security/' + id + '/cmd/current_user');
      await t.find('button', /^Save current_user/, { timeout: 15000 });
      await t.find('button', '‹ commands');
      await open(t, '#/bench/security/' + id + '/facet/css');
      await t.until(() => t.eval(`(()=>{const s=[...document.querySelectorAll('[role=tab][aria-selected=true]')].map(e=>e.textContent.trim()); return s.some(x=>/^css/.test(x));})()`), 'the css tab is selected');
    },
  },
  {
    id: 'new-library-control', group: 'create', features: ['DEV-07', 'DEV-09'], timeout: 180,
    title: 'New library and New control: the name rules, a taken name, then both open',
    run: async (t) => {
      await open(t);
      await t.click('button', 'New library');
      for (const [name, says] of [['Bad Name', 'lowercase letters, digits and _ only'], ['9lives', 'lowercase letters, digits and _ only'], ['app', 'app already exists']]) {
        await t.fill('textbox', 'New library name', name);
        await t.press('Enter');
        await t.see(says);
      }
      await t.fill('textbox', 'New library name', 'kmnew');
      await t.press('Enter');
      await t.find('button', 'New control', { timeout: 15000 });
      await t.see('kmnew');
      await t.click('button', 'New control');
      await t.fill('textbox', 'New control name', 'Bad');
      await t.press('Enter');
      await t.see('lowercase letters, digits and _ only');
      await t.fill('textbox', 'New control name', 'first');
      await t.press('Enter');
      await t.until(() => t.eval(`/^#\\/(bench|ctls?|controls?)\\/kmnew\\//.test(location.hash)`), 'the new control opens in the editor');
      await t.shot('new-control', { full: true });
      // a second control of the same name is refused
      await open(t, '#/shelf/kmnew');
      await t.click('button', 'New control');
      await t.fill('textbox', 'New control name', 'first');
      await t.press('Enter');
      await t.see('kmnew already has a control named first');
      const r = await t.http('A', '/app/read?lib=kmnew&id=controls');
      t.expect(r.status === 'ok' && r.data.list.length === 1 && r.data.list[0].name === 'first', 'kmnew should hold one control, “first”: ' + JSON.stringify(r).slice(0, 300));
    },
  },
  // the theme rules every app on the kit keeps (themes.mjs)
  ...themeTasks('/dev/index.html'),
];
