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
// `plugmove` registers a plugin, so it starts on fresh sandboxes too.
export const groups = { main: { A: { apps: CORE } }, create: { A: { apps: CORE } }, plugmove: { A: { apps: CORE } }, ...themeRules };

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
  // ── the Shelf / Workbench / Root rename: what migrates (fail before it) ──
  {
    id: 'rename-addresses', group: 'main', features: ['DEV-01', 'DEV-04'], timeout: 150,
    title: 'Old addresses still work: #/shelf… and #/bench/… open the same place under the new address',
    run: async (t) => {
      await open(t, '#/shelf/security');
      await t.until(() => t.eval(`location.hash === '#/libs/security'`), '#/shelf/security moves to #/libs/security');
      await t.find('button', 'New control');
      const id = await t.eval(`(async()=>{const r=await fetch('/app/read?lib=security&id=controls').then(r=>r.json()); return (r.data.list.find(c=>c.name==='security')||{}).id})()`);
      await open(t, '#/bench/security/' + id + '/cmd/current_user');
      await t.until(() => t.eval(`location.hash === '#/ctls/security/${id}/cmd/current_user'`), 'the old control address moves to #/ctls/…');
      await t.find('button', /^Save current_user/, { timeout: 15000 });
      await open(t, '#/shelf');
      await t.until(() => t.eval(`location.hash === '#/libs'`), '#/shelf moves to #/libs');
      await t.find('heading', 'Libraries');
    },
  },
  {
    id: 'rename-keys', group: 'main', features: ['DEV-28', 'DEV-42'], timeout: 150,
    title: "This browser's settings move from the old bench.* keys to the new ones, once",
    run: async (t) => {
      const id = await (async () => { await open(t); return t.eval(`(async()=>{const r=await fetch('/app/read?lib=app&id=controls').then(r=>r.json()); return (r.data.list.find(c=>c.name==='app')||{}).id})()`); })();
      const cell = JSON.stringify([{ kind: 'divider', n: 1 }]);
      await t.eval(`(()=>{localStorage.setItem('bench.session', ${JSON.stringify(cell)}); localStorage.setItem('bench.session.height', '333');
        localStorage.setItem('bench.preview.w', '512'); localStorage.setItem('bench.preview.mode', 'static');
        localStorage.setItem('bench.history.app.${id}', '[]'); return true})()`);
      await open(t, '#/bench/app/' + id);
      await t.sleep(2500);
      await t.click('button', /session$/i, { settle: 1200 });
      const got = await t.eval(`JSON.stringify(Object.fromEntries(['bench.session','bench.session.height','bench.preview.w','bench.preview.mode','bench.history.app.${id}','dev.session','dev.session.height','ctls.preview.w','ctls.preview.mode','ctls.history.app.${id}'].map(k=>[k, localStorage.getItem(k)])))`);
      const k = JSON.parse(got);
      t.ctx.note = got;
      t.expect(k['dev.session'] === cell && k['dev.session.height'] === '333', 'the notebook and its height move to dev.session…: ' + got);
      t.expect(k['ctls.preview.w'] === '512' && k['ctls.preview.mode'] === 'static' && k[`ctls.history.app.${id}`] === '[]', 'the preview settings and stash move to ctls.…: ' + got);
      t.expect(['bench.session', 'bench.session.height', 'bench.preview.w', 'bench.preview.mode', `bench.history.app.${id}`].every((x) => k[x] === null), 'the old keys are gone: ' + got);
    },
  },
  {
    id: 'rename-plugin', group: 'plugmove', features: ['DEV-17', 'DEV-L57'], timeout: 200,
    title: 'A plugin registered for the old control name moves to the new one, and still mounts',
    run: async (t) => {
      // the commands as the page calls them (api.js invokeCommand), signed in as admin
      await open(t);
      const call = async (ctl, cmd, args, what) => {
        const r = await t.eval(`new Promise((res) => invokeCommand('dev', '${ctl}', '${cmd}', ${JSON.stringify(args)}, res))`);
        t.expect(r && r.status === 'ok', what + ': ' + JSON.stringify(r).slice(0, 300));
        return r;
      };
      await call('code', 'add_library', { lib: 'kmplug' }, 'add_library kmplug');
      await call('code', 'create_control', { lib: 'kmplug', name: 'main', desc: '', author: '' }, 'create_control kmplug.main');
      await call('code', 'patch_control_facet', { lib: 'kmplug', ctl: 'main', facet: 'html', old_snippet: '', base: '', label: 'kitmove', author: '',
        new_snippet: '<span id="kmplug-here">KM plugin here</span>' }, 'kmplug.main html');
      // as a device registered it before the rename: the old control name and slot
      await call('code', 'set_plugin', { name: 'km-describe', target_lib: 'dev', target_ctl: 'workbench', plugin_lib: 'kmplug', plugin_ctl: 'main',
        selector: '.wb-plugins', author: '' }, 'set_plugin (old names)');
      await open(t);
      const id = await t.eval(`(async()=>{const r=await fetch('/app/read?lib=app&id=controls').then(r=>r.json()); return (r.data.list.find(c=>c.name==='app')||{}).id})()`);
      await open(t, '#/bench/app/' + id);
      await t.until(() => t.eval(`!!document.getElementById('kmplug-here')`), 'the plugin mounts on the control page', 15000);
      const reg = await call('plugins', 'list_plugins', {}, 'list_plugins');
      const e = (reg && reg.data && reg.data['km-describe']) || {};
      t.ctx.note = JSON.stringify(e);
      t.expect(e.target_ctl === 'ctls' && e.selector === '.ctls-plugins', 'the registration moves to ctls / .ctls-plugins: ' + JSON.stringify(e));
      await open(t, '#/ctls/app/' + id);
      await t.until(() => t.eval(`!!document.getElementById('kmplug-here')`), 'after a reload the page itself mounts it', 15000);
      await t.shot('plugin-moved');
    },
  },
  {
    id: 'remove-plugin', group: 'plugmove', features: ['DEV-17'], timeout: 200,
    title: 'Plugins: Remove asks you to type the name, like the kit\'s other deletes; Escape keeps it; the name removes it',
    run: async (t) => {
      await open(t);
      const call = async (ctl, cmd, args, what) => {
        const r = await t.eval(`new Promise((res) => invokeCommand('dev', '${ctl}', '${cmd}', ${JSON.stringify(args)}, res))`);
        t.expect(r && r.status === 'ok', what + ': ' + JSON.stringify(r).slice(0, 300));
        return r;
      };
      await call('code', 'add_library', { lib: 'kmrm' }, 'add_library kmrm');
      await call('code', 'create_control', { lib: 'kmrm', name: 'main', desc: '', author: '' }, 'create_control kmrm.main');
      await call('code', 'set_plugin', { name: 'km-rm', target_lib: 'dev', target_ctl: 'ctls', plugin_lib: 'kmrm', plugin_ctl: 'main',
        selector: '.ctls-plugins', author: '' }, 'set_plugin km-rm');
      await open(t);
      await t.click('button', /^Plugins/, { settle: 1200 });
      await t.click('button', 'Remove km-rm');
      const C = `(() => { const b = document.querySelector('.libs-plug-row .nb-cdel'); if (!b) return null;
        const del = [...b.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Remove');
        return { words: b.querySelector('.nb-cdel-l').textContent, off: !!(del && del.disabled), focus: document.activeElement === b.querySelector('input'),
          edit: [...b.closest('.libs-plug-row').querySelectorAll('.libs-plug-actions > .nb-btn')].filter((x) => x.getClientRects().length).length }; })()`;
      const c = await t.eval(C);
      t.expect(c && c.words === 'Type “km-rm” to delete it.' && c.off && c.focus && c.edit === 0, 'the type-the-name confirm: ' + JSON.stringify(c));
      await t.fill('textbox', 'Type “km-rm” to delete it.', 'km-r');
      t.expect((await t.eval(C)).off, 'Remove works before the whole name is typed');
      await t.shot('remove-confirm', { keepFocus: true });  // Escape goes to the box, where the focus is
      await t.press('Escape');
      t.expect(await t.eval(`!document.querySelector('.libs-plug-row .nb-cdel') && !!document.querySelector('[aria-label="Remove km-rm"]:not([hidden])')`), 'Escape doesn\'t put Remove back');
      let reg = await call('plugins', 'list_plugins', {}, 'list_plugins');
      t.expect(reg.data && reg.data['km-rm'], 'Escape removed it');
      await t.click('button', 'Remove km-rm');
      await t.fill('textbox', 'Type “km-rm” to delete it.', 'km-rm');
      await t.click('button', 'Remove', { exact: true });
      await t.until(async () => { const r = await t.eval(`new Promise((res) => invokeCommand('dev', 'plugins', 'list_plugins', {}, res))`); return r && r.data && !r.data['km-rm']; }, 'the registration is removed');
      await t.until(() => t.eval(`!document.querySelector('[aria-label="Remove km-rm"]')`), 'the row goes');
    },
  },
  // the theme rules every app on the kit keeps (themes.mjs)
  ...themeTasks('/dev/index.html'),
];
