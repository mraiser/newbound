// Runs an app's browser tasks against running sandboxes.
//
//   node runner.mjs --state state.json --app applications --out DIR [--only id,id] [--theme-css file] [--spec file.mjs]
//
// state.json (written by kitmove.py) names the instances: {"instances": {"A": {url, sessions}, ...}}.
// Each task in apps/<app>.mjs runs in a fresh browser profile, its traffic is
// recorded, and it passes or fails on its own. Output in DIR:
//   results.json          one entry per task: status, error, features, events
//   calls/<task>.json     raw traffic (kitmove.py normalizes and diffs it)
//   shots/<task>/<state>.png + .json (what's on screen: controls, look checks)
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Browser, sleep } from './cdp.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return a;
}, []));
// --spec: an app's tasks from another repo (kitmove.py passes it from appcfg)
const specPath = args.spec ? resolve(String(args.spec)) : resolve(new URL('.', import.meta.url).pathname, '..', 'apps', args.app + '.mjs');
const spec0 = await import(pathToFileURL(specPath).href);
if (args.list) {
  // For kitmove.py: the tasks and the instances each group needs.
  process.stdout.write(JSON.stringify({ groups: spec0.groups || { main: { A: {} } },
    tasks: spec0.tasks.map((x) => ({ id: x.id, group: x.group || 'main', features: x.features || [], expectFail: x.expectFail || null, title: x.title || '' })) }));
  process.exit(0);
}
const state = JSON.parse(readFileSync(args.state, 'utf8'));
// An instance's session cookie is named by its own port (sessionid_<port>),
// whatever address the browser reaches it at.
const sessionCookie = (url) => 'sessionid_' + new URL(url).port;
const OUT = resolve(args.out);
const only = args.only ? String(args.only).split(',') : null;
const themeCss = args['theme-css'] && existsSync(args['theme-css']) ? readFileSync(args['theme-css'], 'utf8') : null;
// e.g. "data-theme=half-light;data-hl=colors": attributes the theme needs on <html>
const LOOK = process.env.KITMOVE_LOOK || '';
const themeAttrs = String(args['theme-attrs'] || process.env.KITMOVE_THEME_ATTRS || '').split(';').filter(Boolean).map((kv) => kv.split('='));
mkdirSync(join(OUT, 'calls'), { recursive: true });
mkdirSync(join(OUT, 'shots'), { recursive: true });

const spec = spec0;

class Fail extends Error {}

function T(browser, page, task, ctx) {
  const inst = (k) => {
    const i = state.instances[k];
    if (!i) throw new Fail(`this task needs instance ${k}, which isn't running`);
    return i;
  };
  // KITMOVE_LOOK: the people this task has already put in that look ("A:admin");
  // after that a task's own theme.set stands (kit-room-first-frame, themes-try).
  // Kept per task, not per browser: the same person in a second browser
  // (t.profile(), 'admin#fresh') must find the look they picked, not LOOK again.
  const looked = ctx.looked || (ctx.looked = new Set());
  const t = {
    page, env: state, otherAddress: state.other_address, ctx, task: task.id,
    instance: inst,
    sleep,
    async open(path = '/app/index.html', { on = 'A', as = 'admin', settle = 900 } = {}) {
      const i = inst(on);
      t.current = on;
      // as: 'admin' = the task's sign-in; 'admin#fresh' = a second sign-in of the same person
      if (as) {
        const [user, fresh] = as.split('#');
        const sid = fresh ? (i.fresh_sessions || {})[user] : i.sessions[user];
        if (!sid) throw new Fail(`no ${fresh ? 'second ' : ''}sign-in for ${user} on ${on}`);
        await page.setCookie(i.url, sessionCookie(i.url), sid);
      }
      await page.goto(i.url + path, { settle });
      // KITMOVE_LOOK: every page in that look, the way a person gets it (their
      // theme record, then this browser's copy in the head lines): picked
      // here through the kit when the page shows another, then loaded again.
      // Once per person per task: a task that picks a look itself keeps it.
      // A published page (KM Parts) starts its kit late: wait for it, or a look
      // a failed task left behind would stay on the page.
      const who = on + ':' + String(as || '').split('#')[0];
      if (LOOK && !looked.has(who)) {
        looked.add(who);
        const ready = `!!(document.body && document.body.ui && document.body.ui.theme)`;
        for (let end = Date.now() + 5000; Date.now() < end && !(await page.eval(ready)); ) await sleep(100);
        if (await page.eval(`${ready} && document.body.ui.theme.picked() !== ${JSON.stringify(LOOK)}`)) {
          await page.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(LOOK)}, ok))`);
          // load again the address the task opened: a page may have tidied it
          // once read (Peers drops #peer=<id> so a reload shows the whole view)
          await page.eval(`history.replaceState(history.state, '', ${JSON.stringify(i.url + path)})`);
          await page.reload({ settle });
        }
      }
      if (themeCss) {
        await page.eval(`(()=>{const s=document.createElement('style');s.id='kitmove-theme';s.textContent=${JSON.stringify(themeCss)};document.head.appendChild(s);
          for (const [k, v] of ${JSON.stringify(themeAttrs)}) document.documentElement.setAttribute(k, v);})()`);
        await sleep(300);
      }
    },
    async signOut(on = 'A') { await page.clearCookies(); },
    async has(role, name, opts = {}) {
      return page.eval(`!!__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)})`);
    },
    async find(role, name, { timeout = 10000, ...opts } = {}) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await t.has(role, name, opts)) return true;
        await sleep(150);
      }
      const seen = await page.eval(`__km.inventory().filter(x=>!${JSON.stringify(role)}||x.role==${JSON.stringify(role)}).map(x=>x.role+' “'+x.name+'”').slice(0,40).join(', ')`);
      throw new Fail(`no ${role || 'element'} named “${name}” on screen. Visible: ${seen}`);
    },
    async gone(role, name, { timeout = 10000, ...opts } = {}) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (!(await t.has(role, name, opts))) return true;
        await sleep(150);
      }
      throw new Fail(`${role} “${name}” is still on screen`);
    },
    async click(role, name, opts = {}) {
      await t.find(role, name, opts);
      // wait until it stops moving (tiles grow in, dialogs animate open)
      let last = '';
      for (let i = 0; i < 20; i++) {
        const r = await page.eval(`(()=>{const el=__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)}); if(!el) return ''; const b=el.getBoundingClientRect(); return [b.x,b.y,b.width,b.height].map(Math.round).join(',');})()`);
        if (r && r === last) break;
        last = r;
        await sleep(120);
      }
      const pt = await page.eval(`(()=>{const el=__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)}); return __km.point(el);})()`);
      if (pt.covered && !opts.force) throw new Fail(`${role} “${name}” is covered by ${pt.covered}`);
      await page.mouse(pt.x, pt.y);
      await page.idle(opts.settle ?? 500);
    },
    async clickText(text, opts = {}) {
      const end = Date.now() + (opts.timeout || 10000);
      while (Date.now() < end) {
        const pt = await page.eval(`(()=>{const el=__km.byText(${JSON.stringify(text)}, ${JSON.stringify({ exact: !!opts.exact })})[0]; return el ? __km.point(el) : null;})()`);
        if (pt) { await page.mouse(pt.x, pt.y); await page.idle(opts.settle ?? 500); return; }
        await sleep(150);
      }
      throw new Fail(`no text “${text}” on screen`);
    },
    async hover(role, name, opts = {}) {
      await t.find(role, name, opts);
      const pt = await page.eval(`__km.point(__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)}))`);
      await page.hover(pt.x, pt.y);
      await sleep(400);
    },
    async press(key, modifiers = 0) { await page.key(key, { modifiers }); await page.idle(300); },
    async fill(role, name, text, opts = {}) {
      await t.click(role, name, opts);
      await page.eval(`(()=>{const el=__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)}); el.focus(); el.select && el.select();})()`);
      await page.key('Backspace');
      if (text) await page.type(text);
      await page.idle(300);
    },
    async choose(name, optionText) {
      await t.find('combobox', name);
      const ok = await page.eval(`(()=>{const el=__km.one('combobox', ${ser(name)}); const o=[...el.options].find(o=>o.text.trim()==${JSON.stringify(optionText)}||o.value==${JSON.stringify(optionText)}); if(!o) return [...el.options].map(o=>o.text).join(', '); el.value=o.value; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); return true;})()`);
      if (ok !== true) throw new Fail(`“${name}” has no option “${optionText}”; options: ${ok}`);
      await page.idle(300);
    },
    async see(text, { timeout = 10000, within } = {}) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await page.eval(`__km.byText(${JSON.stringify(text)}).length > 0`)) return true;
        await sleep(150);
      }
      throw new Fail(`“${text}” is not on screen`);
    },
    async notSee(text, { timeout = 3000 } = {}) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (!(await page.eval(`__km.byText(${JSON.stringify(text)}).length > 0`))) return true;
        await sleep(150);
      }
      throw new Fail(`“${text}” is on screen and shouldn't be`);
    },
    async state(role, name, opts = {}) {
      await t.find(role, name, opts);
      return page.eval(`__km.state(__km.one(${JSON.stringify(role)}, ${ser(name)}, ${JSON.stringify(opts)}))`);
    },
    eval: (e) => page.eval(e),
    expect(cond, msg) { if (!cond) throw new Fail(msg); },
    async until(fn, what, timeout = 15000) {
      const end = Date.now() + timeout;
      let last;
      while (Date.now() < end) { last = await fn(); if (last) return last; await sleep(250); }
      throw new Fail(`timed out: ${what}`);
    },
    // GET a command route on an instance as a user (admin by default).
    async http(on, path, as = 'admin') {
      const i = inst(on);
      const r = await fetch(i.url + path, { headers: as ? { cookie: sessionCookie(i.url) + '=' + i.sessions[as] } : {} });
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (e) { return { status: 'http ' + r.status, text: txt.slice(0, 300) }; }
    },
    // Task rules come first, so a task may answer a blocked command itself.
    intercept: (rules) => page.intercept([...(rules || []), ...SAFETY]),
    viewport: (w, h, mobile) => page.setViewport(w, h, mobile),
    // the system's settings the page reads (prefers-reduced-motion…): [{ name, value }], [] for none
    media: (features) => page.send('Emulation.setEmulatedMedia', { features }),
    onDialog(fn) { page.dialogAnswer = fn; },
    dialogs() { return page.events.filter((e) => e.kind === 'dialog'); },
    // A picture of the current state, what's on screen, and the look checks.
    // keepFocus: a picture of the keyboard's ring (the focus isn't taken away first).
    async shot(id, { full = false, hideCanvas = task.hideCanvas || false, keepFocus = false } = {}) {
      const dir = join(OUT, 'shots', task.id);
      mkdirSync(dir, { recursive: true });
      await sleep(350);
      await page.eval(`__km.steady(${JSON.stringify({ hideCanvas })})`);
      if (!keepFocus) await page.eval('document.activeElement && document.activeElement.blur && document.activeElement.blur(), 0');
      await page.screenshot(join(dir, id + '.png'), { full });
      const info = await page.eval(`({inventory: __km.inventory(), contrast: __km.contrast(), layout: __km.layout(), width: innerWidth, height: innerHeight})`);
      writeFileSync(join(dir, id + '.json'), JSON.stringify(info, null, 1));
      ctx.shots.push({ task: task.id, id, file: `shots/${task.id}/${id}.png` });
    },
    // Run a script in every page this tab opens, before the page's own scripts.
    async beforeLoad(source) { await page.send('Page.addScriptToEvaluateOnNewDocument', { source }); },
    // A new browser profile: no cookies, no localStorage, nothing shared with this one.
    async profile() {
      const { browserContextId } = await browser.send('Target.createBrowserContext', { disposeOnDetach: true });
      const p2 = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
      const { sessionId } = await browser.send('Target.attachToTarget', { targetId: p2.targetId, flatten: true });
      const { Page } = await import('./cdp.mjs');
      const pg = new Page(browser, sessionId, p2.targetId);
      await pg.init({ width: 1440, height: 900, mobile: false });
      await pg.setIds(state.cmd_ids);
      await pg.intercept(SAFETY);
      ctx.profiles.push(browserContextId);
      return T(browser, pg, task, ctx);
    },
    // Open a second tab on the same profile (several tabs open at once).
    async tab() {
      const p2 = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId: ctx.contextId });
      const { sessionId } = await browser.send('Target.attachToTarget', { targetId: p2.targetId, flatten: true });
      const { Page } = await import('./cdp.mjs');
      const pg = new Page(browser, sessionId, p2.targetId);
      await pg.init({ width: 1440, height: 900, mobile: false });
      await pg.setIds(state.cmd_ids);
      await pg.intercept(SAFETY);
      return T(browser, pg, task, ctx);
    },
  };
  return t;
}

function ser(v) {
  if (v instanceof RegExp) return `new RegExp(${JSON.stringify(v.source)}, ${JSON.stringify(v.flags)})`;
  return JSON.stringify(v);
}

// Commands that must never really run in a test: they rebuild, reinstall or
// restart the machine's Newbound (restart_instance may call systemctl), or
// reach the outside world. A task that needs their answer fakes it.
const SAFETY = [
  { cmd: 'dev.hard_reset', action: 'fail', msg: 'blocked by kitmove: never run in tests' },
  { cmd: 'dev.update_crates', action: 'fail', msg: 'blocked by kitmove: never run in tests' },
  { cmd: 'dev.restart_instance', action: 'fail', msg: 'blocked by kitmove: never run in tests' },
  { cmd: 'peer.reboot', action: 'fail', msg: 'blocked by kitmove: never run in tests' },
  // writes this computer's start-up file and asks systemd to start it
  { cmd: 'dev.autostart', action: 'fail', msg: 'blocked by kitmove: never run in tests' },
];

const browser = await Browser.launch();
const results = [];
const tasks = spec.tasks.filter((x) => !only || only.includes(x.id));
for (const task of tasks) {
  const missing = (task.needs || []).filter((k) => !state.instances[k]);
  if (missing.length) {
    results.push({ id: task.id, features: task.features || [], status: 'skipped', error: 'needs instance ' + missing.join(', ') });
    continue;
  }
  const { browserContextId } = await browser.send('Target.createBrowserContext', { disposeOnDetach: true });
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const { Page } = await import('./cdp.mjs');
  const page = new Page(browser, sessionId, targetId);
  const vp = task.viewport || [1440, 900, false];
  await page.init({ width: vp[0], height: vp[1], mobile: vp[2] });
  await page.setIds(state.cmd_ids);
  await page.intercept(SAFETY);
  const ctx = { shots: [], contextId: browserContextId, profiles: [],
    // pull the plug on an instance: a peer going offline mid-task
    kill: (k) => { const i = state.instances[k]; if (i && i.pid) { try { process.kill(i.pid, 'SIGKILL'); } catch (e) { /* gone */ } } } };
  const t = T(browser, page, task, ctx);
  const t0 = Date.now();
  page.startRecording();
  let status = 'pass', error = null;
  try {
    await Promise.race([task.run(t), new Promise((_, rej) => setTimeout(() => rej(new Fail('task took longer than ' + (task.timeout || 120) + ' s')), (task.timeout || 120) * 1000))]);
  } catch (e) {
    status = task.expectFail ? 'expected-fail' : 'fail';
    error = e instanceof Fail ? e.message : (e.stack || String(e));
    try {
      mkdirSync(join(OUT, 'shots', task.id), { recursive: true });
      await page.screenshot(join(OUT, 'shots', task.id, 'FAILED.png'));
    } catch (x) { /* page gone */ }
  }
  if (status === 'pass' && task.expectFail) status = 'unexpected-pass';
  const faked = await page.faked();
  const calls = page.stopRecording().concat(faked.map((f) => ({ t: f.t, type: 'faked-ws', lib: f.lib, cmd: f.cmd, params: f.params, action: f.action })));
  writeFileSync(join(OUT, 'calls', task.id + '.json'), JSON.stringify(calls, null, 1));
  const uncaught = page.events.filter((e) => e.kind === 'exception');
  results.push({ id: task.id, title: task.title || '', features: task.features || [], status, error, ms: Date.now() - t0,
    events: page.events, uncaught: uncaught.length, shots: ctx.shots, expectFail: task.expectFail || null,
    note: ctx.note || null, missing: ctx.missing || null });
  process.stdout.write(`${status.padEnd(15)} ${task.id}${error ? '  — ' + error.split('\n')[0].slice(0, 200) : ''}\n`);
  for (const id of [browserContextId, ...ctx.profiles]) {
    try { await browser.send('Target.disposeBrowserContext', { browserContextId: id }); } catch (e) { /* gone */ }
  }
}
writeFileSync(join(OUT, 'results.json'), JSON.stringify(results, null, 1));
await browser.close();
const bad = results.filter((r) => r.status === 'fail' || r.status === 'unexpected-pass').length;
process.exit(bad ? 1 : 0);
