// Security: what a person does on the page, as tasks the suite clicks
// through. Each task names the ledger features it proves
// (ledgers/security.json). Tasks find things by role and visible name, never
// by class, so they run unchanged before and after the move onto the kit.
// A task that changes the device gets a group of its own (fresh sandboxes).
//
// Every sandbox has two people: `admin` ("Test Admin", group admin) and
// `tester` ("Test User", group testers).

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { themeGroups, themeTasks } from './themes.mjs';

const CORE = ['app', 'dev', 'security'];
const P = { apps: CORE, peer: true };
const { ownui, ...themeRules } = themeGroups;

export const groups = {
  main: { A: { apps: CORE } },
  // each of these changes the device, so it gets a device of its own
  filter: { A: { apps: CORE } },
  adduser: { A: { apps: CORE } },
  edit: { A: { apps: CORE } },
  delete: { A: { apps: CORE } },
  deleteself: { A: { apps: CORE } },
  adminloss: { A: { apps: CORE } },
  power: { A: { apps: CORE } },
  savefail: { A: { apps: CORE } },
  // A and B paired: B is a connected device on A
  devices: { A: P, B: P, pair: [['A', 'B']] },
  // the theme rules (themes.mjs); the own-UI app is Applications' task
  ...themeRules,
};

const PAGE = '/security/index.html';
// the select's label wraps it, so its name also carries the options
const FILTER = /^Filter by group/;
const ON = 'Sign-in is required, and each user reaches only what their groups allow.';
const OFF = 'Anyone who can reach this device can use every app and command without signing in.';

async function home(t, opts = {}) {
  await t.open(PAGE, { settle: 1200, ...opts });
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
  await t.find('switch', 'Security');
}

// A user row is a button named by what it shows: display name, ID, groups.
const row = (name, id) => new RegExp('^' + name + ' ' + id + '\\b');
const rowNames = (t) => t.eval(`__km.all('button').map(b=>__km.name(b)).filter(n=>/ (admin|tester|carol|kmnog)\\b|[0-9a-f]{8}-/.test(n))`);
const count = (t, which) => t.eval(`(document.querySelector('[data-count="${which}"]')||{}).textContent`);
const file = (t, on, rel) => { const p = join(t.instance(on).dir, rel); return existsSync(p) ? readFileSync(p, 'utf8') : null; };
const pwLine = (txt) => (txt || '').split('\n').find((l) => l.startsWith('password=')) || '';

async function openUser(t, name, id) {
  await t.click('button', row(name, id), { settle: 800 });
  await t.find('dialog', /Edit (user|device)/, { exact: false });
}

export const tasks = [
  // ---------------------------------------------------------------- the page
  {
    id: 'page', group: 'main', features: ['SEC-01', 'SEC-04', 'SEC-05', 'SEC-07'],
    title: 'Security is on with its sentence; People and Connected devices, each with a count; rows A to Z',
    run: async (t) => {
      await home(t);
      t.expect((await t.state('switch', 'Security')).checked === true, 'the switch is off on a device with security on');
      await t.see('Security is on');
      await t.see(ON);
      await t.see('People');
      await t.see('Connected devices');
      t.expect((await count(t, 'people')) === '2', 'People count: ' + (await count(t, 'people')));
      t.expect((await count(t, 'devices')) === '0', 'Connected devices count: ' + (await count(t, 'devices')));
      await t.see('No devices yet. Pair one in the Peers app.');
      const names = await rowNames(t);
      t.expect(JSON.stringify(names) === JSON.stringify(['Test Admin admin admin', 'Test User tester testers']), 'rows: ' + JSON.stringify(names));
      await t.find('combobox', FILTER);
      await t.find('textbox', 'Add user');
      await t.find('button', 'Add user');
      await t.shot('page', { full: true });
    },
  },
  {
    id: 'open-user', group: 'main', features: ['SEC-L06', 'SEC-10', 'SEC-11', 'SEC-L02', 'SEC-L03', 'SEC-L05'],
    title: 'A row opens Edit user: name, ID, groups (built-in first), an empty New password; ✕ and Escape close without saving',
    run: async (t) => {
      await home(t);
      await openUser(t, 'Test User', 'tester');
      await t.find('dialog', 'Edit user', { exact: false });
      await t.see('tester');
      const v = await t.eval(`(()=>{const d=__km.one('dialog',/Edit user/); return [...d.querySelectorAll('input[type=text]')].filter(__km.visible).map(i=>i.value)})()`);
      t.expect(v[0] === 'Test User', 'display name box: ' + JSON.stringify(v));
      await t.find('textbox', 'New password');
      t.expect((await t.eval(`__km.one('textbox','New password').value`)) === '', 'New password is not empty');
      await t.see('Leave it empty to keep the current password.');
      // SEC-10: the user list carries no passwords
      const users = await t.http('A', '/security/users');
      t.expect(users.status === 'ok' && !JSON.stringify(users.data).includes('password'), 'security.users sends passwords: ' + JSON.stringify(users).slice(0, 200));
      // SEC-11 + SEC-L02: built-in groups first, each explained, then the others
      const boxes = await t.eval(`__km.all('checkbox').filter(b=>b.closest('[role=dialog]')).map(b=>__km.name(b)+(b.checked?' ✓':''))`);
      const order = boxes.map((b) => b.split(' ')[0]);
      t.expect(JSON.stringify(order.slice(0, 4)) === JSON.stringify(['admin', 'update', 'status', 'anonymous']), 'group order: ' + JSON.stringify(boxes));
      t.expect(boxes.some((b) => /^testers .*✓$/.test(b)), 'testers is not ticked: ' + JSON.stringify(boxes));
      for (const d of ['Full access to everything on this device.', 'Can download library updates from this device.',
        'What everyone can reach, even without signing in.', 'Reaches the commands and apps that list this group.']) await t.see(d);
      await t.shot('edit-user', { full: true });
      // SEC-L03: the ⓘ names the password file
      t.ctx.note = 'groups: ' + boxes.join(', ');
      t.expect(!(await t.has('button', 'About New password')), 'the ⓘ shows with Show details off');
      await t.press('Escape');
      await t.gone('dialog', /Edit user/);
      await t.click('switch', 'Show details', { settle: 600 });
      await openUser(t, 'Test User', 'tester');
      await t.click('button', 'About New password', { settle: 600 });
      await t.shot('password-info');
      const info = await t.eval(`document.body.innerText.includes('never shown')`);
      t.expect(info, 'the ⓘ does not say the password is never shown');
      await t.press('Escape');
      // SEC-L05: ✕ leaves without saving
      await t.fill('textbox', /^Display name$/, 'Changed');
      await t.click('button', 'Close', { settle: 600 });
      await t.gone('dialog', /Edit user/);
      await t.find('button', row('Test User', 'tester'));
      const after = await t.http('A', '/security/users');
      t.expect(after.data.tester.displayname === 'Test User', '✕ saved the name: ' + after.data.tester.displayname);
      // Escape too
      await openUser(t, 'Test User', 'tester');
      await t.press('Escape');
      await t.gone('dialog', /Edit user/);
    },
  },
  {
    id: 'keyboard', group: 'main', features: ['SEC-L01', 'SEC-08', 'SEC-L07'],
    title: 'A row opens with Enter and with Space; Enter in Add user checks the name',
    run: async (t) => {
      await home(t);
      await t.eval(`__km.one('button', /^Test User tester/).focus()`);
      await t.press('Enter');
      await t.find('dialog', /Edit user/);
      await t.press('Escape');
      await t.gone('dialog', /Edit user/);
      await t.eval(`__km.one('button', /^Test User tester/).focus()`);
      await t.press(' ');
      await t.find('dialog', /Edit user/);
      await t.press('Escape');
      await t.gone('dialog', /Edit user/);
      // Enter adds; a bad name only shows the rule (nothing is added)
      await t.fill('textbox', 'Add user', 'Bob');
      await t.press('Enter');
      await t.see('User names use lowercase letters, digits and _ only.');
      t.expect(await t.has('alert', /User names use/), 'the error is not announced (no role=alert)');
      await t.shot('bad-name');
      await t.page.type('b');
      await t.notSee('User names use lowercase letters, digits and _ only.');
      const users = await t.http('A', '/security/users');
      t.expect(Object.keys(users.data).length === 2, 'a bad name was added: ' + Object.keys(users.data));
    },
  },
  {
    id: 'signed-out', group: 'main', features: ['SEC-17'],
    title: 'Without a session, Security sends you to sign in',
    run: async (t) => {
      await t.open(PAGE, { as: null });
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'redirect to the sign-in page', 10000);
    },
  },
  {
    id: 'non-admin', group: 'main', features: [],
    title: 'A signed-in user who is not an admin (recorded as it is today)',
    run: async (t) => {
      await t.open(PAGE, { as: 'tester', settle: 1500 });
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await t.sleep(800);
      t.ctx.note = 'lands on ' + (await t.eval('location.pathname')) + '; dialogs: ' + JSON.stringify(t.dialogs().map((d) => d.message || d.text || d));
      await t.shot('non-admin', { full: true });
    },
  },

  // ---------------------------------------------------------------- changes
  {
    id: 'filter', group: 'filter', features: ['SEC-06', 'SEC-07', 'SEC-05'],
    title: 'Filter by group: counts read "1 of 3"; anonymous also shows users with no groups; an empty part says so',
    run: async (t) => {
      // nobody has no groups yet: anonymous leaves People empty
      await home(t);
      await t.choose(FILTER, 'anonymous');
      await t.see('None in this group.');
      t.expect((await count(t, 'people')) === '0 of 2', 'People with anonymous: ' + (await count(t, 'people')));
      await t.shot('filter-none');
      // a person with no groups, made the way the page's Add user makes one
      const r = await t.http('A', '/security/setuser?id=kmnog&displayname=No%20Groups&password=&groups=%5B%5D');
      t.expect(r.status === 'ok', 'setup: ' + JSON.stringify(r));
      await home(t);
      await t.find('button', /^No Groups kmnog no groups$/);
      t.expect((await count(t, 'people')) === '3', 'People count ' + (await count(t, 'people')));
      await t.choose(FILTER, 'admin');
      await t.until(async () => (await count(t, 'people')) === '1 of 3', 'People reads 1 of 3: ' + (await count(t, 'people')));
      t.expect(JSON.stringify(await rowNames(t)) === JSON.stringify(['Test Admin admin admin']), 'admin filter rows: ' + JSON.stringify(await rowNames(t)));
      await t.shot('filter-admin');
      await t.choose(FILTER, 'anonymous');
      await t.until(async () => (await count(t, 'people')) === '1 of 3', 'anonymous: ' + (await count(t, 'people')));
      t.expect(JSON.stringify(await rowNames(t)) === JSON.stringify(['No Groups kmnog no groups']), 'anonymous rows: ' + JSON.stringify(await rowNames(t)));
      await t.choose(FILTER, 'All groups');
      await t.until(async () => (await count(t, 'people')) === '3', 'All groups');
    },
  },
  {
    id: 'add-user', group: 'adduser', features: ['SEC-08', 'SEC-09', 'SEC-L07'],
    title: 'Add user: the name rule, a name that exists, then a new user with a random password and its dialog open',
    run: async (t) => {
      await home(t);
      await t.fill('textbox', 'Add user', 'Carol');
      await t.click('button', 'Add user');
      await t.see('User names use lowercase letters, digits and _ only.');
      await t.fill('textbox', 'Add user', 'tester');
      await t.click('button', 'Add user');
      await t.see('That user already exists.');
      await t.shot('exists');
      await t.fill('textbox', 'Add user', 'carol');
      await t.notSee('That user already exists.');
      await t.click('button', 'Add user', { settle: 1500 });
      await t.find('dialog', /Edit user/);
      await t.see('carol');
      await t.shot('new-user', { full: true });
      const f = file(t, 'A', 'users/carol.properties');
      t.expect(f && pwLine(f).length > 'password='.length + 8, 'users/carol.properties has no random password');
      await t.press('Escape');
      await t.find('button', /^carol carol no groups$/);
    },
  },
  {
    id: 'edit-save', group: 'edit', features: ['SEC-12', 'SEC-14', 'SEC-10'],
    title: 'New group: the rule, added and ticked, exists already; Save applies name and groups; an empty password keeps it, a new one replaces it',
    run: async (t) => {
      const pw0 = pwLine(file(t, 'A', 'users/tester.properties'));
      await home(t);
      await openUser(t, 'Test User', 'tester');
      await t.fill('textbox', /^Display name$/, 'Tess');
      await t.fill('textbox', 'New group', 'Team');
      await t.click('button', 'Add group');
      await t.see('Group names use lowercase letters, digits and _ only.');
      await t.fill('textbox', 'New group', 'team');
      await t.press('Enter');
      await t.see('New. Kept when you save.');
      t.expect((await t.state('checkbox', /^team/)).checked, 'the new group is not ticked');
      await t.fill('textbox', 'New group', 'team');
      await t.click('button', 'Add group');
      await t.see('That group already exists.');
      await t.shot('new-group', { full: true });
      await t.click('button', 'Save', { settle: 1500 });
      await t.gone('dialog', /Edit user/);
      await t.find('button', /^Tess tester (team, testers|testers, team)$/);
      t.expect(pwLine(file(t, 'A', 'users/tester.properties')) === pw0, 'an empty New password changed the stored password');
      const groups = await t.http('A', '/security/groups');
      t.expect((groups.data || []).includes('team'), 'team is not a group now: ' + JSON.stringify(groups.data));
      await t.shot('saved');
      // a new password replaces the stored one
      await openUser(t, 'Tess', 'tester');
      await t.fill('textbox', 'New password', 'kitmove-new-password');
      await t.click('button', 'Save', { settle: 1500 });
      await t.gone('dialog', /Edit user/);
      t.expect(pwLine(file(t, 'A', 'users/tester.properties')) !== pw0, 'a new password was not stored');
    },
  },
  {
    id: 'new-group-dropped', group: 'main', features: ['SEC-12', 'SEC-L05'],
    title: 'A group made with New group and not saved goes when the dialog closes (Escape or ✕): the next dialog doesn\'t list it, and New group takes the name again',
    run: async (t) => {
      await home(t);
      for (const close of ['Escape', 'Close']) {
        await openUser(t, 'Test User', 'tester');
        await t.fill('textbox', 'New group', 'kmtemp');
        await t.press('Enter');
        await t.see('New. Kept when you save.');
        if (close === 'Escape') await t.press('Escape');
        else await t.click('button', 'Close', { settle: 600 });
        await t.gone('dialog', /Edit user/);
        await openUser(t, 'Test Admin', 'admin');
        const boxes = await t.eval(`__km.all('checkbox').filter(b=>b.closest('[role=dialog]')).map(b=>__km.name(b)+(b.checked?' ✓':''))`);
        t.expect(!boxes.some((b) => /^kmtemp\b/.test(b)), 'after ' + close + ' the unsaved group is still listed: ' + JSON.stringify(boxes));
        await t.fill('textbox', 'New group', 'kmtemp');
        await t.click('button', 'Add group');
        t.expect((await t.eval(`__km.byText('That group already exists.').length`)) === 0, 'after ' + close + ' New group says the unsaved group exists');
        t.expect((await t.state('checkbox', /^kmtemp/)).checked, 'the group made again is not ticked');
        await t.press('Escape');
        await t.gone('dialog', /Edit user/);
      }
      const g = await t.http('A', '/security/groups');
      t.expect(!(g.data || []).includes('kmtemp'), 'an unsaved group reached the device: ' + JSON.stringify(g.data));
    },
  },
  {
    id: 'save-fails', group: 'savefail', features: ['SEC-L04', 'SEC-14', 'SEC-09'],
    title: 'A refused Save shows the reason in a browser alert and the page keeps what is stored; a failed Add user says so too, keeps the name and opens nothing',
    run: async (t) => {
      await home(t);
      await openUser(t, 'Test User', 'tester');
      // A real refusal: setuser takes no display name with a control character.
      await t.eval(`(()=>{const el=__km.one('textbox',/^Display name$/); el.value='Tess\\tTab'; el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await t.click('button', 'Save', { settle: 1500 });
      await t.sleep(500);
      const d1 = t.dialogs().map((d) => d.text);
      t.expect(d1.some((x) => /Display name not accepted/.test(x || '')), 'a refused Save shows no message: ' + JSON.stringify(d1));
      const u = await t.http('A', '/security/users');
      t.expect(u.data.tester.displayname === 'Test User', 'the refused name was stored: ' + JSON.stringify(u.data.tester.displayname));
      await t.find('button', row('Test User', 'tester'));
      await openUser(t, 'Test User', 'tester');
      const v = await t.eval(`__km.one('textbox',/^Display name$/).value`);
      t.expect(v === 'Test User', 'the dialog shows the refused name, not the stored one: ' + JSON.stringify(v));
      await t.press('Escape');
      await t.gone('dialog', /Edit user/);
      t.ctx.note = 'dialogs: ' + JSON.stringify(d1);
      // Add user: no name the page accepts is refused, so the failure is faked.
      await t.intercept([{ cmd: 'security.setuser', action: 'fail', msg: 'Simulated failure' }]);
      await home(t);
      await t.fill('textbox', 'Add user', 'dave');
      await t.click('button', 'Add user', { settle: 1500 });
      await t.sleep(500);
      const d2 = t.dialogs().map((d) => d.text);
      t.expect(d2.some((x) => /Simulated failure/.test(x || '')), 'a failed Add user shows no message: ' + JSON.stringify(d2));
      t.expect(!(await t.has('dialog', /Edit user/)), 'Edit user opened for a user that was not added');
      t.expect((await t.eval(`__km.one('textbox','Add user').value`)) === 'dave', 'the typed name is gone after a failed Add user');
      await t.intercept([]);
      t.expect(!(await t.http('A', '/security/users')).data.dave, 'dave was added although the call failed');
    },
  },
  {
    id: 'delete', group: 'delete', features: ['SEC-15', 'SEC-21'],
    title: 'Delete asks first and says it can\'t be undone; Cancel keeps the user; Delete signs them out everywhere',
    run: async (t) => {
      const before = await t.http('A', '/security/current_user', 'tester');
      t.expect(before.data && before.data.id === 'tester', 'setup: tester is not signed in: ' + JSON.stringify(before));
      await home(t);
      await openUser(t, 'Test User', 'tester');
      await t.click('button', 'Delete', { settle: 800 });
      await t.find('alertdialog', 'Delete user?');
      await t.see("They can no longer sign in, and they are signed out everywhere. It can't be undone.");
      await t.shot('confirm', { full: true });
      await t.click('button', 'Cancel', { settle: 800 });
      await t.gone('alertdialog', 'Delete user?');
      t.expect((await t.http('A', '/security/users')).data.tester, 'Cancel deleted the user');
      // Cancel goes back to the open Edit user dialog
      await t.find('dialog', /Edit user/);
      await t.click('button', 'Delete', { settle: 800 });
      await t.find('alertdialog', 'Delete user?');
      const go = await t.eval(`__km.all('button').filter(b=>b.closest('[role=alertdialog]') && __km.name(b)==='Delete').length`);
      await t.eval(`__km.all('button').filter(b=>b.closest('[role=alertdialog]') && __km.name(b)==='Delete').pop().click()`);
      await t.until(async () => !(await t.has('button', /^Test User tester/)), 'the row goes', 10000);
      t.expect(!file(t, 'A', 'users/tester.properties'), 'users/tester.properties is still there');
      const after = await t.http('A', '/security/current_user', 'tester');
      t.expect(!(after.data && after.data.id === 'tester'), 'the deleted user is still signed in: ' + JSON.stringify(after));
      t.ctx.note = 'Delete buttons in the confirm: ' + go;
    },
  },
  {
    id: 'delete-self', group: 'deleteself', features: ['SEC-16', 'SEC-21'],
    title: 'Deleting your own account, the last admin: the confirm says both, nothing is refused, you land on sign-in',
    run: async (t) => {
      await home(t);
      await openUser(t, 'Test Admin', 'admin');
      await t.click('button', 'Delete', { settle: 800 });
      await t.find('alertdialog', 'Delete user?');
      await t.see("This is the account you're signed in with: you'll be signed out too.");
      await t.see('It is the last user in the admin group.');
      await t.shot('confirm-self', { full: true });
      await t.eval(`__km.all('button').filter(b=>b.closest('[role=alertdialog]') && __km.name(b)==='Delete').pop().click()`);
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'lands on the sign-in page', 15000);
      t.expect(!file(t, 'A', 'users/admin.properties'), 'admin was not deleted');
    },
  },
  {
    id: 'admin-loss', group: 'adminloss', features: ['SEC-20'],
    title: 'Taking admin away from yourself, the last admin: Remove admin access? with both warnings; Cancel changes nothing',
    run: async (t) => {
      await home(t);
      await openUser(t, 'Test Admin', 'admin');
      await t.click('checkbox', /^admin/);
      await t.click('button', 'Save', { settle: 800 });
      await t.find('alertdialog', 'Remove admin access?');
      await t.see("You're taking admin away from the account you're signed in with.");
      await t.see('It is the last user in the admin group.');
      await t.shot('remove-admin', { full: true });
      await t.click('button', 'Cancel', { settle: 800 });
      const u = await t.http('A', '/security/users');
      t.expect((u.data.admin.groups || []).includes('admin'), 'Cancel took admin away: ' + JSON.stringify(u.data.admin));
      await home(t);
      await openUser(t, 'Test Admin', 'admin');
      await t.click('checkbox', /^admin/);
      await t.click('button', 'Save', { settle: 800 });
      await t.click('button', 'Remove', { settle: 800 });
      await t.until(() => t.eval(`/login/.test(location.pathname)`), 'lands on the sign-in page', 15000);
      t.expect(!/groups=.*\badmin\b/.test(file(t, 'A', 'users/admin.properties') || ''), 'admin still has admin');
    },
  },
  {
    id: 'power', group: 'power', features: ['SEC-02', 'SEC-03'],
    title: 'The switch turns security off and on at once; off hides the users and lets anyone in',
    run: async (t) => {
      await home(t);
      const anon0 = await t.http('A', '/app/settings', null);
      t.expect(anon0.status !== 'ok', 'anonymous gets the settings with security on');
      await t.click('switch', 'Security', { settle: 1500 });
      await t.see('Security is off');
      await t.see(OFF);
      t.expect(!(await t.has('button', /^Test Admin admin/)), 'the users show with security off');
      t.expect(!(await t.has('combobox', FILTER)), 'Filter by group shows with security off');
      await t.shot('off', { full: true });
      const anon1 = await t.http('A', '/app/settings', null);
      t.expect(anon1.status === 'ok', 'anonymous is refused with security off: ' + JSON.stringify(anon1).slice(0, 200));
      await t.click('switch', 'Security', { settle: 1500 });
      await t.see('Security is on');
      await t.find('button', /^Test Admin admin/);
      const anon2 = await t.http('A', '/app/settings', null);
      t.expect(anon2.status !== 'ok', 'anonymous still gets the settings after turning it on');
    },
  },
  {
    id: 'devices', group: 'devices', features: ['SEC-04', 'SEC-13'], timeout: 180,
    title: 'A paired device is listed under Connected devices and opens as Edit device: no password, the Peers note',
    run: async (t) => {
      await home(t);
      t.expect((await count(t, 'devices')) === '1', 'Connected devices: ' + (await count(t, 'devices')));
      const dev = (await rowNames(t)).find((n) => /[0-9a-f]{8}-/.test(n));
      t.expect(dev && /^B [0-9a-f-]{36} admin$/.test(dev), 'device row: ' + dev);
      await t.click('button', /^B [0-9a-f]{8}-/, { settle: 800 });
      await t.find('dialog', /Edit device/);
      t.expect(!(await t.has('textbox', 'New password')), 'a device has a password field');
      await t.see('Pairing and connection settings for this device are in the Peers app.');
      await t.shot('edit-device', { full: true });
    },
  },

  // ---------------------------------------------------------------- states
  {
    id: 'states', group: 'main', features: ['SEC-L04'],
    title: 'Pictures of every state: loading, failed (today: a browser alert), full, phone width',
    run: async (t) => {
      await t.intercept([{ cmd: 'security.users', action: 'hang' }]);
      await t.open(PAGE, { settle: 1500 });
      await t.shot('loading');
      await t.intercept([{ cmd: 'security.users', action: 'fail', msg: 'Simulated failure' }]);
      await t.open(PAGE, { settle: 1500 });
      await t.shot('failed');
      const d = t.dialogs();
      t.expect(d.some((x) => JSON.stringify(x).includes('Simulated failure')), 'a failed list shows no message: ' + JSON.stringify(d));
      t.ctx.note = 'dialogs: ' + JSON.stringify(d);
      await t.intercept([]);
      await home(t);
      await t.shot('full', { full: true });
      await t.viewport(390, 844, true);
      await home(t);
      await t.shot('phone', { full: true });
      await openUser(t, 'Test User', 'tester');
      await t.shot('phone-edit-user', { full: true });
    },
  },
  // the theme rules every app on the kit keeps (themes.mjs)
  ...themeTasks(PAGE),
];
