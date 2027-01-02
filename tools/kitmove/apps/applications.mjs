// Applications: what a person does on the page, as tasks the suite clicks
// through. Each task names the ledger features it proves (ledgers/applications.json).
// Tasks find things by role and visible name, never by class, so they run
// unchanged before and after the move onto the kit. A task whose group isn't
// "main" gets fresh sandboxes of its own, so what it changes can't leak.

import { groups as peerGroups, tasks as peerTasks } from './peers.mjs';
import { themeGroups, themeTasks } from './themes.mjs';
import { partsGroups, partsTasks } from './parts.mjs';
import { gapsTasks } from './gaps.mjs';
import { alignTasks } from './gaps_align.mjs';
import { helpGroups, helpTasks } from './help.mjs';
import { v16Tasks } from './v16.mjs';
import { v16AlignTasks } from './v16_align.mjs';
import { gearGroups, gearTasks } from './gear.mjs';
import { addonsGroups, addonsTasks } from './addons.mjs';
import { themesPageGroups, themesPageTasks } from './themes_page.mjs';
import { homeGroups, homeTasks } from './home.mjs';
import { hlKitGroups, hlKitTasks } from './hl_kit.mjs';
import { hlMotionGroups, hlMotionTasks } from './hl_motion.mjs';

const CORE = ['app', 'dev', 'security'];

export const groups = {
  main: { A: { apps: CORE } },
  // each of these changes the device, so it gets a device of its own
  deactivate: { A: { apps: CORE } },
  uninstall: { A: { apps: CORE } },
  filters: { A: { apps: CORE } },
  settings: { A: { apps: CORE } },
  restart: { A: { apps: CORE } },
  newdevice: { A: { apps: CORE } },
  signout: { A: { apps: CORE } },
  lan: { A: { apps: CORE, config: { http_address: '0.0.0.0' } } },
  // the multi-peer scenarios (install, a peer going offline, updates)
  ...peerGroups,
  // the theme rules (themes.mjs)
  ...themeGroups,
  // the kit's parts (parts.mjs)
  ...partsGroups,
  // the help panel (help.mjs)
  ...helpGroups,
  // ⚙ in every app, v1.17 (gear.mjs)
  ...gearGroups,
  // header add-ons, ui.version 8 (addons.mjs)
  ...addonsGroups,
  // Applications ▸ Themes, v1.18 (themes_page.mjs)
  ...themesPageGroups,
  // Applications home, v1.21 (home.mjs)
  ...homeGroups,
  // the kit pieces Half-Light needed, kit 13 and 14 (hl_kit.mjs)
  ...hlKitGroups,
  ...hlMotionGroups,
};

// Open Applications and put away the first-visit alerts banner, which
// otherwise covers the Inactive and Available switches.
async function home(t, opts = {}) {
  await t.open('/app/index.html', opts);
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
}

// Names that changed in the move onto the kit (DESIGN.md §X.9, the
// Applications rollout design): each task takes both, so it runs unchanged
// before and after.
const SETTINGS = /^(Device )?settings$/i;          // the dialog, then the drawer
const RUN = /^(Run|Open)$/;
const EDIT = /^Edit( in Development)?$/;
const OFF = /^(deactivate|Turn off)$/;
const ON = /^(activate|Turn on)$/;
const INACTIVE = /^(Show )?inactive$/i;
const AVAILABLE = /^(Show )?available$/i;

// Show details (the header's switch, §X.13): on the kit, explanations and
// technical details are in ⓘ buttons it shows. Before the move the page had
// no such switch; then this does nothing.
async function details(t, on) {
  if (!(await t.has('switch', 'Show details'))) return false;
  if ((await t.state('switch', 'Show details')).checked !== on) await t.click('switch', 'Show details');
  return true;
}

// Details for an app. Since v1.21 a tile's ⋯ opens its menu (the kit's card
// menu), with Details in it; before, ⋯ opened Details straight away.
async function openDetails(t, name) {
  if (await t.has('button', 'Details for ' + name)) { await t.click('button', 'Details for ' + name); return; }
  await t.click('button', 'More for ' + name);
  await t.click('menuitem', 'Details');
}
// The inactive tiles: before v1.21 behind the Show inactive switch; since,
// always in the Not active section (opened if it was folded)
async function showInactive(t) {
  if (await t.has('switch', INACTIVE)) { if (!(await t.state('switch', INACTIVE)).checked) await t.click('switch', INACTIVE); return; }
  if (await t.has('button', 'Not active') && (await t.eval(`__km.one('button','Not active').getAttribute('aria-expanded')`)) === 'false') await t.click('button', 'Not active');
}
const sections = (t) => t.has('button', 'Your apps');

async function openSettings(t) {
  await t.click('button', 'Settings');
  await t.find('dialog', SETTINGS);
  await t.find('textbox', 'Device name');
  await t.sleep(400);
}

// the tiles' links: every link but the header's ⌂ (All apps) and ? (Help)
const NOT_TILES = `n=>n!=='All apps'&&n!=='Help'`;
const tileNames = (t) => t.eval(`__km.all('link').map(a=>__km.name(a)).filter(${NOT_TILES})`);

export const tasks = [
  // ---------------------------------------------------------------- the grid
  {
    id: 'grid', group: 'main', features: ['APPS-01', 'APPS-41'],
    title: 'The grid shows every active app, sorted by name, each tile reachable from the keyboard',
    run: async (t) => {
      await t.open('/app/index.html');
      await t.shot('first-visit');
      await t.click('button', 'Not now');
      const names = await tileNames(t);
      t.expect(JSON.stringify(names) === JSON.stringify(['Applications', 'Development', 'Security']), 'tiles are ' + JSON.stringify(names));
      for (const n of names) await t.find('button', new RegExp('^(Details|More) for ' + n + '$'));
      const hrefs = await t.eval(`__km.all('link').filter(a=>(${NOT_TILES})(__km.name(a))).map(a=>a.getAttribute('href'))`);
      t.expect(hrefs.every((h) => /^\.\.\/\w+\/index\.html$/.test(h)), 'tile links: ' + hrefs);
      // keyboard: Tab walks the header, the switches, then each tile
      const order = [];
      await t.eval('document.activeElement && document.activeElement.blur(), document.body.focus()');
      for (let i = 0; i < 20; i++) {
        await t.press('Tab');
        order.push(await t.eval(`(()=>{const e=document.activeElement; return e ? (__km.role(e)+':'+__km.name(e)) : ''})()`));
      }
      t.expect(order.includes('link:Applications') && order.includes('link:Security'), 'Tab never reaches the tiles: ' + order.join(' | '));
      t.expect(order.indexOf('link:Applications') < order.indexOf('link:Development'), 'tile tab order: ' + order.join(' | '));
      await t.shot('grid');
      // Enter on a focused tile opens its app
      await t.eval(`__km.one('link','Security').focus()`);
      await t.press('Enter');
      await t.until(() => t.eval(`location.pathname.startsWith('/security/')`), 'Enter on the Security tile opens Security');
    },
  },
  {
    id: 'open-app', group: 'main', features: ['APPS-02', 'APPS-37'],
    title: 'A tile opens its app; ⌂ goes back to Applications',
    run: async (t) => {
      await home(t);
      await t.click('link', 'Security');
      await t.until(() => t.eval(`location.pathname.startsWith('/security/')`), 'Security opens');
      await t.sleep(800);
      if (await t.has('link', 'All apps')) {
        await t.click('link', 'All apps');
        await t.until(() => t.eval(`location.pathname === '/app/index.html'`), '⌂ goes back to Applications');
      } else {
        throw new Error('Security has no ⌂ (All apps) link');
      }
    },
  },
  {
    id: 'signed-out', group: 'main', features: ['APPS-36'],
    title: 'Without a session, Applications sends you to sign in',
    run: async (t) => {
      await t.open('/app/index.html', { as: null });
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'redirect to the sign-in page', 10000);
      await t.shot('sign-in');
    },
  },
  {
    id: 'details', group: 'main', features: ['APPS-06', 'APPS-07', 'APPS-08', 'APPS-10'],
    title: 'Details: what the app is, its commands, and Open / Edit in Development / Turn off',
    run: async (t) => {
      await home(t);
      // on the kit the commands and the technical facts show with Show details
      const kit = await details(t, true);
      await openDetails(t, 'Development');
      await t.find('dialog', 'Development');
      await t.find('button', RUN);
      await t.find('button', EDIT);
      await t.find('button', OFF);
      t.expect(!(await t.has('button', 'Install')), 'an installed app offers Install');
      t.expect(!(await t.has('button', 'Update')), 'the dead Update button is showing');
      // the commands: names, who may use them, what they take
      const rows = await t.eval(`[...document.querySelectorAll('table tr, .api-list li')].filter(r=>__km.visible(r)).length`);
      t.expect(rows > 5, 'the commands list has ' + rows + ' rows');
      for (const w of ['Version', 'Author']) await t.see(w);
      await t.shot('details-active', { full: true });
      if (kit) {
        // the app's ID and its libraries are in the ⓘ next to its name
        await t.click('button', 'About Development');
        await t.see('App ID');
        await t.see('Libraries');
        await t.see('dev');
        await t.shot('details-info');
        await t.press('Escape');
      } else {
        await t.see('dev');                     // the app's ID
        await t.see('Libraries');
      }
      await t.click('button', 'Close');
      await t.gone('dialog', 'Development');
      if (kit) await details(t, false);
      // ⋮ again, then Edit opens the app's control in Development
      await openDetails(t, 'Development');
      await t.click('button', EDIT);
      await t.until(() => t.eval(`location.pathname.startsWith('/dev/')`), 'Edit opens Development', 15000);
      const url = await t.eval('location.href');
      t.expect(/dev/.test(url), 'Edit went to ' + url);
    },
  },
  {
    id: 'details-run', group: 'main', features: ['APPS-08'],
    title: 'Run in Details opens the app',
    run: async (t) => {
      await home(t);
      await openDetails(t, 'Security');
      await t.click('button', RUN);
      await t.until(() => t.eval(`location.pathname.startsWith('/security/')`), 'Run opens Security');
    },
  },

  // ---------------------------------------------------------------- switches
  {
    id: 'filters-remembered', group: 'filters', features: ['APPS-05'],
    title: 'What you show is remembered for you, in every browser: the Inactive and Available switches (before v1.21), a folded section (since)',
    run: async (t) => {
      await home(t);
      if (await sections(t)) {
        // v1.21: a section folds with a click on its name; yours, in every browser
        t.expect((await t.eval(`__km.one('button','Your apps').getAttribute('aria-expanded')`)) === 'true', 'Your apps starts folded');
        await t.click('button', 'Your apps');
        await t.until(() => t.eval(`__km.one('button','Your apps').getAttribute('aria-expanded') === 'false'`), 'Your apps folds');
        t.expect(!(await t.has('link', 'Security')), 'a folded section still shows its tiles');
        await t.sleep(800);
        await home(t);
        t.expect((await t.eval(`__km.one('button','Your apps').getAttribute('aria-expanded')`)) === 'false', 'the fold was not remembered after a reload');
        const t2 = await t.tab();
        await t2.open('/app/index.html');
        await t2.sleep(1500);
        t.expect((await t2.eval(`__km.one('button','Your apps').getAttribute('aria-expanded')`)) === 'false', 'the fold is not there in another tab');
        await t.shot('folded');
        await t.click('button', 'Your apps');
        await t.find('link', 'Security');
        // an empty section doesn't show
        t.expect(!(await t.has('button', 'Not active')) && !(await t.has('button', 'Offered by your peers')), 'an empty section shows');
        return;
      }
      t.expect((await t.state('switch', INACTIVE)).checked === false, 'Inactive starts on');
      await t.click('switch', INACTIVE);
      await t.until(async () => (await t.state('switch', INACTIVE)).checked, 'Inactive turns on');
      await t.sleep(800);
      await home(t);
      t.expect((await t.state('switch', INACTIVE)).checked === true, 'Inactive was not remembered after a reload');
      // another browser: a new profile, same device
      const t2 = await t.tab();
      await t2.open('/app/index.html');
      await t2.sleep(600);
      const st = await t2.eval(`__km.state(__km.one('switch',/^(Show )?inactive$/i))`);
      t.expect(st && st.checked === true, 'Inactive is not on in another tab');
      await t.click('switch', INACTIVE);
      await t.click('switch', AVAILABLE);
      await t.sleep(800);
      await home(t);
      t.expect((await t.state('switch', INACTIVE)).checked === false && (await t.state('switch', AVAILABLE)).checked === true, 'switches not remembered');
    },
  },
  {
    id: 'deactivate-activate', group: 'deactivate', features: ['APPS-03', 'APPS-09', 'APPS-11', 'APPS-06'],
    title: 'deactivate and activate apply at once; Inactive shows the app in gray, its tile opens Details',
    run: async (t) => {
      await home(t);
      await openDetails(t, 'Security');
      await t.click('button', OFF, { settle: 1500 });
      await t.until(async () => !(await t.has('link', 'Security')), 'Security leaves the grid', 15000);
      if (!(await sections(t))) t.expect(!(await t.has('button', /^Security/)), 'an inactive tile shows with Inactive off');
      await showInactive(t);
      await t.find('button', 'Security, inactive');
      await t.shot('inactive-on');
      // a tile grays whole; since kit 17 a Not active row grays its icon (the face's ::before) and keeps its name and Turn on
      const gray = await t.eval(`(()=>{const b=__km.one('button','Security, inactive'); const card=b.closest('[class*=appcard]')||b; const c=card.closest('.appcard')||card; const f=getComputedStyle(c).filter; return f && f !== 'none' ? f : getComputedStyle(c,'::before').filter;})()`);
      t.expect(/grayscale|saturate/.test(gray || ''), 'an inactive tile is not gray (filter: ' + gray + ')');
      await t.click('button', 'Security, inactive');
      await t.find('dialog', 'Security');
      await t.find('button', EDIT);
      await t.find('button', ON);
      await t.find('button', 'Uninstall…');
      t.expect(!(await t.has('button', RUN)), 'an inactive app offers Run');
      await t.shot('details-inactive');
      await t.click('button', ON, { settle: 1500 });
      await t.until(() => t.has('link', 'Security'), 'Security is back in the grid', 15000);
    },
  },
  {
    id: 'uninstall', group: 'uninstall', features: ['APPS-12', 'APPS-44'],
    title: 'Uninstall asks for the app ID, removes the app, keeps its libraries',
    run: async (t) => {
      await home(t);
      await openDetails(t, 'Security');
      await t.click('button', OFF, { settle: 1500 });
      await t.until(async () => !(await t.has('link', 'Security')), 'Security leaves the grid', 15000);
      await showInactive(t);
      await t.click('button', 'Security, inactive');
      await t.click('button', 'Uninstall…');
      const GO = /^Uninstall(?!…)/;
      await t.find('button', GO);
      t.expect((await t.state('button', GO)).disabled, 'Uninstall can be pressed before the ID is typed');
      const box = await t.eval(`(()=>{const d=__km.one('dialog','Security'); const i=[...d.querySelectorAll('input')].find(__km.visible); return i ? __km.name(i) : null})()`);
      await t.eval(`(()=>{const d=__km.one('dialog','Security'); const i=[...d.querySelectorAll('input')].find(__km.visible); i.focus();})()`);
      await t.page.type('securit');
      t.expect((await t.state('button', GO)).disabled, 'Uninstall enabled with a wrong ID');
      await t.press('Enter');
      t.expect(await t.has('button', GO), 'Enter with a wrong ID uninstalled');
      await t.page.type('y');
      t.expect(!(await t.state('button', GO)).disabled, 'Uninstall stays disabled with the right ID');
      await t.shot('uninstall-confirm');
      await t.click('button', GO, { settle: 2000 });
      await t.until(async () => {
        const apps = await t.http('A', '/app/apps');
        return apps.data && !apps.data.some((a) => a.id === 'security');
      }, 'security is gone from app.apps', 15000);
      const libs = await t.http('A', '/app/libs');
      t.expect(JSON.stringify(libs).includes('"security"'), 'uninstall removed the security library too');
      t.ctx.note = 'confirm field name: ' + box;
    },
  },

  // ---------------------------------------------------------------- settings
  {
    id: 'settings-open-close', group: 'main', features: ['APPS-16', 'APPS-43'],
    title: 'The gear opens Settings; the gear, ✕, Cancel and Escape close it without saving',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.shot('settings', { full: true });
      await t.click('button', 'Close');
      await t.gone('dialog', SETTINGS);
      await openSettings(t);
      await t.press('Escape');
      await t.gone('dialog', SETTINGS);
      await openSettings(t);
      await t.click('button', 'Cancel');
      await t.gone('dialog', SETTINGS);
      await openSettings(t);
      await t.click('button', 'Settings', { force: true });
      await t.gone('dialog', SETTINGS);
      // an unsaved edit is gone after closing
      await openSettings(t);
      await t.fill('textbox', 'Device name', 'Changed');
      await t.press('Escape');
      await t.gone('dialog', SETTINGS);
      await openSettings(t);
      const v = await t.eval(`__km.one('textbox','Device name').value`);
      t.expect(v === 'A', 'an unsaved name survived closing: ' + v);
    },
  },
  {
    id: 'settings-help', group: 'main', features: ['APPS-17'],
    title: 'Explanations: Show help (before), Show details and the ⓘ (on the kit); each browser remembers it',
    run: async (t) => {
      const HELP = 'How this device shows up to your other Newbound devices';
      await home(t);
      await openSettings(t);
      await t.notSee(HELP);
      if (await t.has('checkbox', 'Show help')) {
        await t.click('checkbox', 'Show help');
        await t.see(HELP);
        await t.shot('help-on', { full: true });
        await t.press('Escape');
        await home(t);
        await openSettings(t);
        await t.see(HELP);
        const t2 = await t.tab(); // same browser profile: remembered here
        await t2.open('/app/index.html');
        await t2.click('button', 'Settings');
        await t2.find('textbox', 'Device name');
        await t2.see(HELP);
        return;
      }
      // on the kit: Show details shows an ⓘ by the setting; it holds the
      // explanation and the setting's key (§X.13)
      t.expect(!(await t.has('button', 'About Device name')), 'an ⓘ shows with Show details off');
      await details(t, true);
      await t.click('button', 'About Device name');
      await t.see(HELP);
      await t.see('machineid');
      await t.shot('help-on', { full: true });
      await t.press('Escape');
      await t.press('Escape');
      await home(t);
      await openSettings(t);
      await t.find('button', 'About Device name');
      const t2 = await t.tab(); // same browser profile: Show details is remembered here
      await t2.open('/app/index.html');
      await t2.click('button', 'Settings');
      await t2.find('textbox', 'Device name');
      await t2.find('button', 'About Device name');
      await details(t, false);
    },
  },
  {
    id: 'settings-validate', group: 'main', features: ['APPS-18', 'APPS-20', 'APPS-21', 'APPS-22', 'APPS-24'],
    title: 'Name, address and port are checked as you type; the footer counts changes',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.see('No changes');
      t.expect((await t.state('button', 'Save')).disabled, 'Save can be pressed with no changes');
      await t.fill('textbox', 'Device name', '');
      await t.see('Give the device a name.');
      t.expect((await t.state('button', 'Save')).disabled, 'Save can be pressed with an empty name');
      await t.shot('empty-name');
      await t.fill('textbox', 'Device name', 'Kitchen');
      await t.see('1 change');
      t.expect(!(await t.state('button', 'Save')).disabled, 'Save is disabled after a good change');
      // who can open this device
      await t.click('radio', /^One specific address/);
      await t.find('textbox', 'Specific IP address');
      await t.fill('textbox', 'Specific IP address', 'not-an-ip');
      t.expect((await t.state('button', /^Save/)).disabled, 'Save can be pressed with a bad address');
      await t.fill('textbox', 'Specific IP address', '127.0.0.1');
      await t.see('http://127.0.0.1:');
      await t.click('radio', /^Any device on the network/);
      await t.see('From other devices');
      // port
      await t.fill('textbox', 'Port', '70000');
      t.expect((await t.state('button', /^Save/)).disabled, 'Save can be pressed with port 70000');
      await t.shot('bad-port', { full: true });
      await t.fill('textbox', 'Port', '0');
      await t.see('<port chosen at start>');
      await t.see('Save and restart');
      await t.find('button', 'Save only');
      await t.shot('restart-needed', { full: true });
    },
  },
  {
    id: 'settings-start-page', group: 'main', features: ['APPS-19'],
    title: 'Start page lists the active apps',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      const opts = await t.eval(`[...__km.one('combobox','Start page').options].map(o=>o.text.trim())`);
      for (const n of ['Applications', 'Development', 'Security']) t.expect(opts.includes(n), 'Start page lacks ' + n + ': ' + opts);
    },
  },
  {
    id: 'settings-save', group: 'settings', features: ['APPS-24', 'APPS-19'],
    title: 'Save writes the name and start page; no restart is needed for them',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.fill('textbox', 'Device name', 'Kitchen');
      await t.choose('Start page', 'Security');
      await t.see('2 changes');
      await t.click('button', 'Save', { settle: 1500 });
      await t.gone('dialog', SETTINGS, { timeout: 15000 });
      const s = await t.http('A', '/app/settings?settings=%7B%7D');
      t.expect(s.data && s.data.machineid === 'Kitchen' && s.data.default_app === 'security', 'settings not saved: ' + JSON.stringify(s.data || s).slice(0, 300));
      // going to the device's address without an app opens the start page
      await t.open('/');
      await t.until(() => t.eval(`location.pathname.startsWith('/security/')`), '/ opens the start page (Security)', 10000);
    },
  },
  {
    id: 'settings-restart', group: 'restart', features: ['APPS-25', 'APPS-26', 'APPS-24'],
    title: 'Save and restart waits for the device and reloads; a failed restart offers Restart now',
    run: async (t) => {
      // the settings write and the restart are answered by the test, never run
      await home(t);
      await openSettings(t);
      await t.fill('textbox', 'Port', '0');
      await t.see('Save and restart');
      // 1) the restart fails: the footer says so, the button becomes Restart now
      await t.intercept([
        { cmd: 'app.settings', action: 'fulfill', body: { status: 'ok', data: {} } },
        { cmd: 'dev.restart_instance', action: 'fulfill', body: { status: 'err', msg: 'no permission to restart' } },
      ]);
      await t.click('button', 'Save and restart', { settle: 1200 });
      await t.find('button', 'Restart now', { timeout: 8000 });
      await t.see('restart');
      await t.shot('restart-failed', { full: true });
      // 2) the restart works, but port 0 can't be followed: the page says where to look
      await t.intercept([
        { cmd: 'app.settings', action: 'fulfill', body: { status: 'ok', data: {} } },
        { cmd: 'dev.restart_instance', action: 'fulfill', body: { status: 'ok', msg: 'OK restarting' } },
      ]);
      await t.click('button', 'Restart now', { settle: 300 });
      await t.see('Restarting Newbound', { timeout: 8000 });
      await t.see('config.properties');
      await t.shot('restarting-port-0');
      // 3) same address after the restart: the page waits for the device, then reloads by itself.
      // This time the save is real (this group's device is its own); only the restart is faked.
      await t.intercept([{ cmd: 'dev.restart_instance', action: 'fulfill', body: { status: 'ok', msg: 'OK restarting' } }]);
      await home(t);
      await openSettings(t);
      await t.click('radio', /^Any device on the network/);
      await t.see('Save and restart');
      await t.eval('window.__kmMark = 1');
      await t.click('button', 'Save and restart', { settle: 300 });
      await t.see('reloads by itself', { timeout: 8000 });
      await t.shot('restarting');
      await t.until(() => t.eval('window.__kmMark !== 1'), 'the page reloads when the device answers', 20000);
    },
  },
  {
    id: 'settings-other-device', group: 'lan', features: ['APPS-23', 'APPS-22'],
    title: 'From another device, choosing Only this computer warns you',
    run: async (t) => {
      const i = t.instance('A');
      const url = i.url.replace('127.0.0.1', t.otherAddress);
      await t.page.setCookie(url, 'sessionid_' + new URL(url).port, i.sessions.admin);
      await t.page.goto(url + '/app/index.html');
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await openSettings(t);
      await t.click('radio', /^Only this computer/);
      await t.see("won't be able to open", { timeout: 5000 }).catch(async () => t.see('this device', { timeout: 100 }));
      await t.shot('other-device-warning', { full: true });
    },
  },
  {
    id: 'settings-engine', group: 'main', features: ['APPS-32', 'APPS-33'],
    title: 'Platform engine: versions, Update and rebuild asks first, then a checklist and a log',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.clickText('Advanced');
      const fl = await t.eval(`__km.one('textbox','flowlang') && __km.one('textbox','flowlang').value`);
      t.expect(/^\d+\.\d+\.\d+$/.test(fl || ''), 'flowlang version not shown: ' + fl);
      await t.fill('textbox', 'flowlang', '9.9.9');
      await t.click('button', 'Update and rebuild');
      await t.find('button', 'Start rebuild');
      await t.find('button', 'Not now');
      await t.shot('rebuild-confirm', { full: true });
      // the rebuild itself never runs: the test answers for it
      const step = (i, state) => ({ status: 'ok', state, kind: 'update', step: i, steps: 4, time: 1000 + i, log_tail: 'build line ' + i, verdict: state === 'done' ? 'restart' : '' });
      await t.intercept([
        { cmd: 'dev.update_crates', action: 'fulfill', body: { status: 'ok', data: { started: true } } },
        { cmd: 'dev.update_crates_status', action: 'fulfill', seq: [step(1, 'running'), step(2, 'running'), step(3, 'done')] },
      ]);
      await t.click('button', 'Start rebuild', { settle: 1500 });
      await t.until(() => t.has('button', 'Show build log'), 'a build log link', 15000);
      await t.shot('rebuild-running', { full: true });
    },
  },
  {
    id: 'settings-reinstall', group: 'main', features: ['APPS-34'],
    title: 'Reinstall now can be pressed only after typing the device name',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.clickText('Advanced');
      await t.click('button', 'Reinstall…');
      await t.find('button', 'Reinstall now');
      t.expect((await t.state('button', 'Reinstall now')).disabled, 'Reinstall now enabled before typing the name');
      await t.fill('textbox', 'Type the device name to confirm', 'B');
      t.expect((await t.state('button', 'Reinstall now')).disabled, 'Reinstall now enabled with the wrong name');
      await t.fill('textbox', 'Type the device name to confirm', 'A');
      t.expect(!(await t.state('button', 'Reinstall now')).disabled, 'Reinstall now disabled with the right name');
      await t.shot('reinstall-confirm', { full: true });
      await t.click('button', 'Cancel');
    },
  },

  {
    id: 'secure-address', group: 'main', features: ['APPS-38'],
    title: 'Settings › Secure address: each state, Copy, QR code, Turn on / off (the service is answered by the test)',
    run: async (t) => {
      // This build has no HTTPS feature and the sandbox has no internet, so
      // app.https answers come from the test. Nothing reaches Let's Encrypt.
      const V = (st, extra = {}) => ({ status: 'ok', data: Object.assign({ built_in: true, status: st, code: 'k3x9q2',
        zone: 'd.example.test', port: 5443, not_after: Math.floor(Date.now() / 1000) + 60 * 86400, addresses: [{ ip: '192.168.1.20' }] }, extra) });
      const on = [{ cmd: 'app.status', action: 'fulfill', body: V('on') }, { cmd: 'app.disable', action: 'fulfill', body: { status: 'ok' } }];
      await t.intercept(on);
      await home(t);
      await openSettings(t);
      await t.see('renews by itself');
      await t.find('button', 'Turn off');
      await t.find('button', 'Copy the secure address for 192.168.1.20');
      await t.click('button', /^QR code for the secure address/);
      await t.see('Scan it with the phone');
      await t.shot('secure-on', { full: true });
      // off, opened only from this computer: Turn on can't be pressed
      await t.intercept([{ cmd: 'app.status', action: 'fulfill', body: V('off', { not_after: 0 }) }]);
      await home(t);
      await openSettings(t);
      await t.find('button', 'Turn on');
      t.expect((await t.state('button', 'Turn on')).disabled, 'Turn on can be pressed while only this computer can open Newbound');
      await t.click('radio', /^Any device on the network/);
      t.expect(!(await t.state('button', 'Turn on')).disabled, 'Turn on stays disabled after choosing Any device');
      await t.see("Let’s Encrypt");
      await t.shot('secure-off', { full: true });
      // failed: no internet
      await t.intercept([{ cmd: 'app.status', action: 'fulfill', body: V('failed', { error_kind: 'net' }) }]);
      await home(t);
      await openSettings(t);
      await t.see('couldn’t reach the internet');
      await t.find('button', 'Try now');
      await t.shot('secure-failed', { full: true });
    },
  },
  {
    id: 'start-with-computer', group: 'main', features: ['APPS-46'],
    title: 'Settings › Start with this computer: off, Turn on, by hand until the next start, sign-in only, Turn off asks first, not available; the ask under the header shows once (the start-up command is answered by the test)',
    run: async (t) => {
      // dev.autostart writes this computer's start-up file: every answer
      // here comes from the test, nothing reaches the machine's systemd.
      const base = { supported: true, enabled: false, managed: false, linger: true, user: 'tester',
        unit: 'newbound-0a1b2c3d.service', file: '/home/tester/.config/systemd/user/newbound-0a1b2c3d.service',
        folder: '/srv/newbound', log: 'journalctl --user -u newbound-0a1b2c3d.service',
        check: 'systemctl --user status newbound-0a1b2c3d.service' };
      const A = (extra = {}) => ({ status: 'ok', data: Object.assign({}, base, extra) });
      const answer = (extra) => t.intercept([{ cmd: 'dev.autostart', action: 'fulfill', body: A(extra) }]);
      const ON = 'Turn on: start with this computer', OFF_ = 'Turn off: start with this computer';
      // off
      await answer({});
      await t.beforeLoad(`try{localStorage.setItem('nb-autostart-asked','1')}catch(e){}`);
      await home(t);
      await openSettings(t);
      await t.see('Start with this computer');
      await t.see('Newbound runs only while someone starts it.');
      await t.find('button', ON);
      await t.shot('start-off', { full: true });
      // Turn on: started by hand, so it's on from the next start; Restart now hands over
      await answer({ enabled: true });
      await t.click('button', ON);
      await t.see('On from the next start');
      await t.see('Restart now to hand it over');
      await t.find('button', OFF_);
      await t.shot('start-by-hand', { full: true });
      // Turn off asks first; Keep it on puts the question away
      await t.click('button', OFF_);
      await t.see('it won’t start by itself');
      await t.find('button', 'Keep it on');
      await t.shot('start-confirm-off', { full: true });
      await t.click('button', 'Keep it on');
      await t.notSee('it won’t start by itself');
      // Turn off for real
      await t.click('button', OFF_);
      await answer({ enabled: false });
      await t.click('button', OFF_);
      await t.see('won’t start with this computer anymore');
      await t.find('button', ON);
      // on, started by the computer, but only when someone signs in
      await answer({ enabled: true, managed: true, linger: false });
      await home(t);
      await openSettings(t);
      await t.see('Start when you sign in');
      await t.see('sudo loginctl enable-linger tester');
      await t.find('button', 'Check again');
      await t.shot('start-sign-in', { full: true });
      // not available: in a container
      await answer({ supported: false, why: 'container' });
      await home(t);
      await openSettings(t);
      await t.see('The container decides when it starts');
      t.expect(!(await t.has('button', ON)), 'Turn on offered where it isn’t available');
      await t.press('Escape');
    },
  },
  {
    id: 'start-ask', group: 'main', features: ['APPS-46'],
    title: 'The start-up ask under the header: waits for the alerts ask, shows once, Not now puts it away for this browser',
    run: async (t) => {
      await t.intercept([{ cmd: 'dev.autostart', action: 'fulfill', body: { status: 'ok', data: { supported: true, enabled: false, managed: false, linger: true, user: 'tester' } } }]);
      const ASK = 'Start Newbound with this computer?';
      // the first visit belongs to the alerts ask (home() answers it Not now)
      await home(t);
      await t.sleep(3500);
      await home(t);
      await t.see(ASK, { timeout: 10000 });
      await t.find('button', 'Turn on: start with this computer');
      await t.shot('start-ask', { full: true });
      await t.click('button', 'Not now');
      await t.notSee(ASK);
      await t.open('/app/index.html');
      await t.sleep(3500);
      t.expect(!(await t.has(null, ASK)), 'the start-up ask came back after Not now');
    },
  },
  // ---------------------------------------------------------------- alerts
  {
    id: 'alert-banner', group: 'main', features: ['APPS-40'],
    title: 'The alerts banner: Not now puts it away for this browser',
    run: async (t) => {
      // a floating card on a page without app:header, a banner in the page under it (§X.12)
      const ask = async () => (await t.has('dialog', 'Turn on alerts')) || (await t.has('region', 'Alerts'));
      await t.open('/app/index.html');
      await t.until(ask, 'the alerts ask shows', 8000);
      await t.find('button', 'Turn on');
      await t.shot('alert-ask');
      await t.click('button', 'Not now');
      await t.until(async () => !(await ask()), 'Not now puts the ask away', 8000);
      await t.open('/app/index.html');
      await t.sleep(800);
      t.expect(!(await ask()), 'the banner came back after Not now');
    },
  },
  {
    id: 'alert-settings', group: 'main', features: ['APPS-27', 'APPS-30', 'APPS-31'],
    title: 'Alert settings from Settings and from #settings-alerts',
    run: async (t) => {
      await home(t);
      await openSettings(t);
      await t.click('button', 'Open alert settings', { settle: 1200 });
      await t.gone('dialog', SETTINGS);
      await t.find('dialog', /Alert/i, { exact: false });
      await t.find('switch', 'Notifications in this browser');
      await t.find('combobox', 'Alert sound');
      await t.find('slider', 'Alert volume');
      await t.find('button', 'Play the sound');
      await t.shot('alert-settings', { full: true });
      // APPS-29 (one switch per kind of alert) needs an app that declares
      // kinds; the core has none, so the list is empty here.
      t.ctx.note = 'Alert me about: ' + ((await t.has(null, /Alert me about/)) ? 'shown' : 'not shown (no app declares alert kinds)');
      await t.press('Escape');
      await t.open('/app/index.html#settings-alerts', { settle: 1500 });
      await t.find('dialog', /Alert/i, { exact: false });
    },
  },
  {
    id: 'alert-blocked', group: 'main', features: ['APPS-28'],
    title: 'Blocked notifications: the steps to unblock them, per browser',
    run: async (t) => {
      await t.page.b.send('Browser.setPermission', { permission: { name: 'notifications' }, setting: 'denied', origin: t.instance('A').url, browserContextId: t.ctx.contextId });
      await home(t);
      await t.open('/app/index.html#settings-alerts', { settle: 1500 });
      await t.see('Chrome');
      for (const b of ['Edge', 'Firefox', 'Safari']) await t.see(b);
      await t.shot('alerts-blocked', { full: true });
    },
  },

  // ---------------------------------------------------------------- help (help.mjs)
  ...helpTasks,

  // ---------------------------------------------------------------- You (kit v1, DESIGN.md §X.17)
  {
    id: 'you-menu', group: 'main', features: [],
    title: 'You: the menu opens from the title bar with your name, the two themes and Sign out; Escape closes it; on a phone it is a sheet with Show details',
    run: async (t) => {
      await home(t);
      await t.click('button', 'You: Test Admin');
      await t.find('dialog', /^Test Admin/);
      const rows = await t.eval(`__km.all('radio').map(r=>__km.name(r)+':'+r.getAttribute('aria-checked'))`);
      t.expect(JSON.stringify(rows) === JSON.stringify(['Graphite Default:true', 'Half-Light:false']), 'theme rows: ' + JSON.stringify(rows));
      await t.find('button', 'Sign out');
      // (the header has its own Show details on a wide window; the menu doesn't)
      t.expect(!(await t.eval(`[...__km.one('dialog',/^Test Admin/).querySelectorAll('[role=switch]')].some(__km.visible)`)), 'Show details is in the menu on a wide window');
      await t.shot('open');
      await t.press('Escape');
      await t.gone('dialog', /^Test Admin/);
      t.expect(await t.eval(`__km.name(document.activeElement)`) === 'You: Test Admin', 'Escape puts focus back on You');
      await t.viewport(390, 844, true);
      await home(t);
      await t.click('button', 'You: Test Admin');
      await t.find('dialog', /^Test Admin/);
      await t.find('switch', 'Show details');
      await t.shot('phone');
      await t.viewport(1440, 900, false);
    },
  },
  {
    id: 'sign-out', group: 'signout', features: [],
    title: 'Sign out in the You menu ends the session: the sign-in page, and the old session is nobody',
    run: async (t) => {
      await home(t);
      // a "keep me signed in" cookie (a stand-in value): Sign out must clear it
      await t.eval(`document.cookie = savedLoginCookieName() + '=' + btoa('["nobody","stand-in"]') + '; path=/'`);
      await t.click('button', 'You: Test Admin');
      await t.click('button', 'Sign out');
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'the sign-in page after Sign out', 10000);
      t.expect(!(await t.eval(`document.cookie.indexOf(savedLoginCookieName() + '=')>-1`)), 'the keep-me-signed-in cookie is still set');
      const who = await t.http('A', '/security/current_user');
      t.expect(who.status !== 'ok' || !(who.data || {}).id, 'the old session is still someone: ' + JSON.stringify(who).slice(0, 200));
      await t.shot('signed-out');
    },
  },

  // ---------------------------------------------------------------- other people
  {
    id: 'non-admin', group: 'main', features: [],
    title: 'A signed-in user who is not an admin: the No access page (before the parts PR: sent to the sign-in page)',
    run: async (t) => {
      await t.open('/app/index.html', { as: 'tester', settle: 1500 });
      t.ctx.note = 'lands on ' + (await t.eval('location.pathname'));
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await t.sleep(800);
      await t.shot('grid');
      if (await t.has('button', 'Settings')) {
        await t.click('button', 'Settings');
        await t.sleep(1200);
        await t.shot('settings', { full: true });
      }
    },
  },
  {
    id: 'new-device', group: 'newdevice', features: ['APPS-42'],
    title: 'On a new device the page creates the runtime library its saved settings need',
    run: async (t) => {
      const before = await t.http('A', '/app/libs');
      await home(t);
      await t.sleep(600);
      const after = await t.http('A', '/app/libs');
      t.expect(JSON.stringify(after).includes('"runtime"'), 'no runtime library after opening Applications');
      t.ctx.note = 'runtime existed before: ' + JSON.stringify(before).includes('"runtime"');
    },
  },

  // ---------------------------------------------------------------- edge cases
  {
    id: 'every-app-opens', group: 'main', features: [],
    title: 'Every active app\'s page still opens without an error (apps not on the kit included)',
    run: async (t) => {
      const apps = (await t.http('A', '/app/apps')).data.filter((a) => a.active);
      const bad = [];
      for (const a of apps) {
        const before = t.page.events.filter((e) => e.kind === 'exception').length;
        await t.open('/' + a.id + '/index.html', { settle: 2000 });
        const errs = t.page.events.filter((e) => e.kind === 'exception').slice(before);
        const blank = await t.eval(`__km.inventory().length === 0`);
        if (errs.length || blank) bad.push(a.id + ': ' + (errs.map((e) => (e.text || '').split('\n')[0]).join('; ') || 'nothing on screen'));
        await t.shot(a.id);
      }
      t.ctx.note = apps.map((a) => a.id).join(', ');
      if (bad.length) throw new Error(bad.join(' | '));
    },
  },
  // the theme rules every app on the kit keeps (themes.mjs); Applications also
  // runs the one for apps that skip the kit
  ...themeTasks('/app/index.html', { ownUi: true }),
  // ---------------------------------------------------------------- states
  {
    id: 'states', group: 'main', features: [],
    title: 'Pictures of every state: loading, failed, full, phone width',
    run: async (t) => {
      // loading: the app list never answers
      await t.intercept([{ cmd: 'app.apps', action: 'hang' }]);
      await t.open('/app/index.html', { settle: 1200 });
      await t.shot('loading');
      // failed: the app list answers with an error
      await t.intercept([{ cmd: 'app.apps', action: 'fail', msg: 'Simulated failure' }]);
      await t.open('/app/index.html', { settle: 1200 });
      await t.shot('failed');
      t.ctx.note = 'dialogs: ' + JSON.stringify(t.dialogs());
      await t.intercept([]);
      await home(t);
      await t.shot('full');
      await t.viewport(390, 844, true);
      await home(t);
      await t.shot('phone');
      await openSettings(t);
      await t.shot('phone-settings', { full: true });
      await t.press('Escape');
      await t.gone('dialog', SETTINGS);
      await t.sleep(600);
      await openDetails(t, 'Development');
      await t.sleep(800);
      await t.shot('phone-details', { full: true });
    },
  },

  // ---------------------------------------------------------------- peers
  // Install from a peer, a peer going offline, and updates live in peers.mjs:
  // they run here too, because Applications is where installs start.
  ...peerTasks,

  // ---------------------------------------------------------------- the kit's parts
  // States, tables, toasts, the delete confirm, banners, the page's own
  // search, the header's narrow rules, the connection bar, Newbound search,
  // the system pages and No access live in parts.mjs; Applications is the app
  // on the kit, so they run here.
  ...partsTasks,
  // the kit gaps PR (ui.version 5): gaps.mjs, on the same KM Parts page
  ...gapsTasks,
  ...alignTasks,
  // DESIGN.md v1.16 (one Cancel while deleting, the phone path): v16.mjs
  ...gearTasks,
  // header add-ons, ui.version 8: addons.mjs
  ...addonsTasks,
  ...v16Tasks,
  ...v16AlignTasks,
  // Applications ▸ Themes, v1.18: themes_page.mjs
  ...themesPageTasks,
  // Applications home, v1.21: home.mjs
  ...homeTasks,
  // the kit pieces Half-Light needed, kit 13 and 14: hl_kit.mjs
  ...hlKitTasks,
  // Half-Light's one still rule (Half-Light step 2, motion): hl_motion.mjs
  ...hlMotionTasks,
];
