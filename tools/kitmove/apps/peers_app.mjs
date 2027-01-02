// Peers: what a person does on the page, as tasks the suite clicks through.
// Each task names the ledger features it proves (ledgers/peers.json). Tasks
// find things by role and visible name (old and new words both), never by
// class, so they run unchanged before and after the move onto the kit.
// The 3D view is Marc's and isn't tested here: pictures hide the canvas, and
// a peer's panel opens through its address (#peer=<id>), the way Peerchat's
// "Open in Peers" does, or from the list view.
//
// Every sandbox has two people: `admin` ("Test Admin", group admin) and
// `tester` ("Test User", group testers). Peers' multi-peer update tasks
// (peers.mjs) run here too.

import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { themeGroups, themeTasks } from './themes.mjs';
import { groups as peerGroups, tasks as peerTasks, seeRe } from './peers.mjs';

const CORE = ['app', 'dev', 'security'];
const P = { apps: CORE, peer: true };
const { ownui, ...themeRules } = themeGroups;
const { install, offline, mixed, kitold, ...updateGroups } = peerGroups;

export const groups = {
  // A and B paired; C on the same network, not added
  view: { A: P, B: P, C: P, pair: [['A', 'B']], setup: [['runtime_lib', 'B']] },
  // A and C, not added: A adds C by hand
  add: { A: P, C: P },
  // A and B paired; these change A's record of B
  keys: { A: P, B: P, pair: [['A', 'B']] },
  stay: { A: P, B: P, pair: [['A', 'B']] },
  // B is behind A on two libraries: one A published (same publisher), one
  // Alex published on B that Marc published again on A (different publisher)
  upd: { A: P, B: P, pair: [['A', 'B']], setup: [['meta_identity', 'B', 'Alex'], ['meta_identity', 'A', 'Marc'],
    ['publish_app', 'A', 'kmtest', 'KM Test'], ['install_from', 'B', 'kmtest', 'A'], ['republish', 'A', 'kmtest'],
    ['publish_app', 'B', 'kmshared', 'KM Shared'], ['install_from', 'A', 'kmshared', 'B'], ['republish', 'A', 'kmshared']] },
  ...updateGroups,
  ...themeRules,
};

const PAGE = '/peer/index.html';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ADD = /^(Add device|Add connection)$/;
const CLOSE = /^Close$/;

async function home(t, opts = {}) {
  await t.open(PAGE, { settle: 2500, ...opts });
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
  await t.find('button', ADD);
}
// The spot under the header shows only its newest banner, and the alerts ask
// can land on top of the one a task waits for: read the whole spot, then
// clear that ask so the banner is on screen.
async function inSlot(t, re, timeout = 15000) {
  await t.until(async () => re.test(await t.eval(`(document.querySelector('.nb-slot')||{}).textContent||''`)), 'the banner spot says ' + re, timeout);
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now', { settle: 500 });
  await seeRe(t, re);
}
const uuidOf = async (t, on) => (await t.http(on, '/peer/info')).data.uuid;
const text = (t) => t.eval('document.body.innerText');
const file = (t, on, rel) => { const p = join(t.instance(on).dir, rel); return existsSync(p) ? readFileSync(p, 'utf8') : null; };
const libVersion = async (t, on, lib) => {
  const x = ((await t.http(on, '/app/libs')).data || []).find((l) => l && l.id === lib);
  return x ? x.version : null;
};

// a peer's panel, through its address (the 3D view isn't clicked)
async function panel(t, on = 'B', opts = {}) {
  const id = await uuidOf(t, on);
  if (opts.details !== undefined) await t.beforeLoad(`try{localStorage.setItem('nb-showdetails','${opts.details ? 1 : 0}')}catch(e){}`);
  // a new query each time, so the page loads (a changed #hash alone wouldn't)
  await t.open(PAGE + '?k=' + Date.now() + '#peer=' + id, { settle: 3000, ...opts });
  if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
  await t.find('tab', 'Info', { timeout: 20000 });
  // a peer with no tiles opens on Dashboard: start on Info
  if (!opts.dash) await t.click('tab', 'Info', { settle: 800 });
  return id;
}
async function details(t, on) {
  const s = await t.state('switch', 'Show details');
  if (!!s.checked !== on) await t.click('switch', 'Show details', { settle: 600 });
}
// what the page shows: the needs-a-newer-Newbound message, or the page itself
const pageState = (t) => async () => t.eval(`(()=>{const a=[...document.querySelectorAll('[role=alert]')].find(e=>/needs a newer Newbound/.test(e.textContent)&&e.getClientRects().length); if(a) return 'message'; return __km.one('button', /^(Add device|Add connection)$/) ? 'works' : null;})()`);
const onKit = (t) => t.eval(`!!document.querySelector('.nb-frame')`);
// a question before an act: the browser's own confirm (answered yes by the
// runner) before the move, a kit dialog after it
async function asked(t, re, yes, shot) {
  await t.sleep(400);
  if ((await t.has('dialog', re)) || (await t.has('alertdialog', re))) {
    if (shot) await t.shot(shot);
    await t.click('button', yes, { settle: 1500 });
    return;
  }
  const d = t.dialogs().pop();
  t.expect(d && re.test(d.text), 'nothing asked first');
  await t.sleep(1500);
}
// a tab in Add connection: tabs before the move were plain divs
async function addTab(t, name) {
  if (await t.has('tab', name)) await t.click('tab', name, { settle: 600 });
  else await t.clickText(typeof name === 'string' ? name : name.source.replace(/[\^$()]/g, '').split('|')[0], { exact: true });
}

const ALL = [
  // ---------------------------------------------------------------- the view
  {
    id: 'view', group: 'view', features: ['PEERS-07', 'PEERS-L01', 'PEERS-L05'], hideCanvas: true, timeout: 180,
    title: 'Peers, the online count, This device (name, ID, ports) and its three buttons',
    run: async (t) => {
      await home(t);
      await t.find('heading', 'Peers');
      await seeRe(t, /1 of 1 online/, 20000);
      const me = (await t.http('A', '/peer/info')).data;
      const all = await text(t);
      for (const v of [me.name, me.uuid, String(me.p2p_port), String(me.http_port)]) t.expect(all.includes(v), 'This device lacks ' + v);
      await t.find('button', 'My code');
      await t.find('button', 'Update all');
      await t.find('button', 'Copy device ID');
      await t.shot('view');
    },
  },
  {
    id: 'list', group: 'view', features: ['PEERS-04', 'PEERS-02', 'PEERS-05', 'PEERS-03'], timeout: 180,
    title: '?view=list: B with how it\'s connected and when it last answered; clicking it opens its panel',
    run: async (t) => {
      await t.open(PAGE + '?view=list', { settle: 2500 });
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await seeRe(t, /\bB\b[\s\S]*(TCP|UDP|Relay|Direct)/, 20000);
      await t.shot('list', { full: true });
      await t.clickText('B', { exact: true, settle: 2000 });
      await t.find('tab', 'Info', { timeout: 15000 });
    },
  },
  {
    id: 'panel', group: 'view', features: ['PEERS-03', 'PEERS-15', 'PEERS-16', 'PEERS-17', 'PEERS-18', 'PEERS-L10'], hideCanvas: true, timeout: 180,
    title: 'B\'s panel from its address: address, encryption, the groups each way, ID and key with Copy; Close closes it',
    run: async (t) => {
      const id = await panel(t, 'B', { details: true });
      await seeRe(t, /Post-quantum/, 20000);
      const all = await text(t);
      t.expect(/127\.0\.0\.1/.test(all), 'no address');
      t.expect(all.includes(id), 'no peer ID with Show details on');
      t.expect(/(They give you|admin)/.test(all), 'no groups');
      await t.find('button', /Copy the full peer ID/);
      await t.find('button', /Copy the full public key/);
      await seeRe(t, /Entered by hand/);
      await t.shot('panel');
      await panel(t, 'B', { details: false });
      await t.shot('panel-details-off');
      await t.click('button', CLOSE, { settle: 1500 });
      await t.gone('tab', 'Info');
    },
  },
  {
    id: 'details', group: 'view', features: ['PEERS-L02'], hideCanvas: true, timeout: 180,
    title: 'Show details adds This device\'s titles and its buttons\' words',
    run: async (t) => {
      await home(t);
      await details(t, false);
      t.expect(!/^This device$/mi.test(await text(t)), '“This device” shows with Show details off');
      await details(t, true);
      await seeRe(t, /^This device$/mi);
      await seeRe(t, /Ports/);
      await t.shot('details-on');
      await details(t, false);
    },
  },
  {
    id: 'up-to-date', group: 'view', features: ['PEERS-32', 'PEERS-28'], hideCanvas: true, timeout: 180,
    title: 'Update all with nothing to update says every peer is up to date',
    run: async (t) => {
      await home(t);
      await t.click('button', 'Update all', { settle: 3000 });
      await t.find('dialog', /^Update peers$/i);
      await seeRe(t, /All connected peers are up to date/, 30000);
      await t.shot('up-to-date');
      await t.press('Escape');
    },
  },
  {
    id: 'lan', group: 'view', features: ['PEERS-09', 'PEERS-10'], hideCanvas: true, timeout: 180,
    title: 'Add device → on this network lists C (not B); clicking C fills in its details',
    run: async (t) => {
      await home(t);
      await t.click('button', ADD, { settle: 1500 });
      await addTab(t, /^(LAN|On this network)$/);
      await seeRe(t, /\bC\b/, 30000);
      const all = await text(t);
      t.ctx.note = all.slice(0, 200);
      await t.shot('lan');
      await t.clickText('C', { exact: true, settle: 1000 });
      const name = await t.eval(`(__km.one('textbox', /^Device name$/i)||{}).value`);
      t.expect(name === 'C', 'Device name not filled: ' + name);
      const uuid = await t.eval(`(__km.one('textbox', /^Device (UUID|ID)$/i)||{}).value`);
      t.expect(uuid === (await uuidOf(t, 'C')), 'Device ID not filled: ' + uuid);
      await t.shot('lan-picked');
    },
  },
  {
    id: 'code', group: 'view', features: ['PEERS-L09', 'PEERS-08'], hideCanvas: true, timeout: 180,
    title: 'My code opens your connection code with Copy code; their code that isn\'t one is refused',
    run: async (t) => {
      await home(t);
      await t.click('button', 'My code', { settle: 1500 });
      await t.find('button', 'Copy code');
      await seeRe(t, /newbound:\/\/peer\?/);
      await t.fill('textbox', /^Their code$/i, 'hello');
      await seeRe(t, /look like connection info|newer Newbound/i);
      await t.shot('code');
    },
  },
  {
    id: 'settings', group: 'view', features: ['PEERS-L06'], hideCanvas: true, timeout: 180,
    title: '⚙ opens Peers settings: the moons in order with their switches, and the Alerts group; Escape closes it',
    run: async (t) => {
      await home(t);
      // ⚙ is the shared header's, named Settings as in every app (before:
      // the plate's own, named Peers settings)
      await t.click('button', (await t.has('button', 'Settings')) ? 'Settings' : 'Peers settings', { settle: 1000 });
      await t.find('dialog', 'Peers settings');
      await seeRe(t, /Moons/);
      // v1.17: it ends with This app (the kit's ui.thisApp), on a kit that has it
      if (await t.eval(`!!(document.body.ui && document.body.ui.thisApp)`)) {
        await t.until(() => t.eval(`!!document.querySelector('.moonset .nb-this .nb-this-kv')`), 'This app in Peers settings', 10000);
        t.expect(await t.eval(`(() => { const s = document.querySelector('.moonset .nb-this'); return s && !s.nextElementSibling && /Version/.test(s.textContent); })()`), 'Peers settings doesn\'t end with This app');
      }
      await t.find('combobox', /^Show alerts for peers in/);
      await t.shot('settings', { keepFocus: true });
      await t.press('Escape');
      await t.gone('dialog', 'Peers settings');
    },
  },
  {
    id: 'dashboard', group: 'view', features: ['PEERS-23', 'PEERS-24', 'PEERS-27'], hideCanvas: true, timeout: 180,
    title: 'Dashboard: a peer with no tiles says so; ⋯ → Refresh reloads the panel',
    run: async (t) => {
      await panel(t, 'B', { dash: true });
      await t.click('tab', 'Dashboard', { settle: 1500 });
      await seeRe(t, /B hasn’t shared any controls yet|B hasn't shared any controls yet/, 20000);
      await t.shot('dashboard');
      await t.click('button', 'More actions', { settle: 800 });
      await t.shot('more-menu');
      await t.clickText('Refresh', { exact: true, settle: 2500 });
      await t.find('tab', 'Info');
    },
  },
  {
    id: 'add-control', group: 'view', features: ['PEERS-25'], hideCanvas: true, timeout: 180,
    title: 'Dashboard: ⋯ → Add control… → Reboot Device puts the tile on B\'s dashboard',
    run: async (t) => {
      await panel(t, 'B', { dash: true });
      await t.click('tab', 'Dashboard', { settle: 1500 });
      await t.click('button', 'More actions', { settle: 800 });
      await t.click('menuitem', /^Add control/, { settle: 1500 });
      await t.click('button', /^Reboot Device/, { settle: 2500 });
      await t.gone('button', /^Reboot Device/, { timeout: 15000 });
      const shared = await t.http('B', '/app/read?lib=runtime&id=controls_shared');
      const list = (shared.data && shared.data.list) || [];
      t.expect(list.some((c) => c && c.type === 'peer:reboot'), 'B\'s dashboard list has no Reboot Device: ' + JSON.stringify(shared).slice(0, 200));
      await t.shot('added');
      // leave B's dashboard empty again for the other tasks in this group
      await t.http('B', '/app/write?lib=runtime&id=controls_shared&readers=%5B%5D&writers=%5B%5D&data=' + encodeURIComponent('{"list":[]}'));
    },
  },
  {
    id: 'platform', group: 'view', features: ['PEERS-22'], hideCanvas: true, timeout: 180,
    title: 'An admin on the peer sees Platform: the engine versions, Update crates and Hard reset (not pressed)',
    run: async (t) => {
      await panel(t, 'B', { details: true });
      await seeRe(t, /flowlang 0\.\d+\.\d+/, 20000);
      await t.find('button', /^Update crates$/i);
      await t.find('button', /^Hard reset…?$/i);
      await t.shot('platform');
    },
  },
  {
    id: 'copy-id', group: 'view', features: ['PEERS-L04'], hideCanvas: true, timeout: 120,
    title: 'Copy device ID says what happened',
    run: async (t) => {
      await home(t);
      await t.click('button', 'Copy device ID', { settle: 400 });
      await seeRe(t, /Device ID copied|Copy didn’t work/);
    },
  },
  {
    id: 'help', group: 'view', features: ['PEERS-L15', 'PEERS-33'], hideCanvas: true, timeout: 180,
    title: '? opens Peers\' guide (the kit\'s help panel); ?, the ? key, Escape and #help work; it closes a peer\'s panel first',
    run: async (t) => {
      await home(t);
      // ? is the shared header's: a link to #help that opens the kit's panel
      // (an older page's was a button, or a link to the online guide)
      const role = (await t.has('button', 'Help')) ? 'button' : 'link';
      if (role === 'link') {
        const href = await t.eval(`__km.one('link','Help').getAttribute('href')`);
        if (href !== '#help') {
          t.expect(/peers/.test(href), 'help goes to ' + href);
          return;
        }
      }
      await t.click(role, 'Help', { settle: 800 });
      const kit = await t.eval(`!!(document.body.ui && document.body.ui.help)`);
      if (!kit) { await t.find('dialog', /Peers help/); t.ctx.note = 'the online-guide panel (app.ui older than 6)'; await t.shot('help'); return; }
      await t.find('dialog', 'Peers help');
      await t.see('Read the view');
      await t.see('On this device, works offline');
      // open: a plate behind ?, or in Half-Light ? lit in the room's color with no plate (HL-Design), unlike the header's other icons at rest
      const help = await t.eval(`(()=>{const b=__km.one('${role}','Help'),c=getComputedStyle(b),o=[...document.querySelectorAll('.nb-hdr-right .nb-hdr-ib')].find((x)=>x!==b&&x.getAttribute('aria-expanded')!=='true'&&!x.matches(':hover'))||b;return {open:b.getAttribute('aria-expanded')==='true',bg:c.backgroundColor,color:c.color,other:getComputedStyle(o).color,hl:document.documentElement.getAttribute('data-theme')==='half-light'}})()`);
      t.expect(help.open && (help.bg !== 'rgba(0, 0, 0, 0)' || (help.hl && help.color !== help.other)), '? doesn\'t show it is open: ' + JSON.stringify(help));
      // the right plate keeps 12 px from the panel, so ? can close it again
      const clear = `(()=>{const p=(document.querySelector('.peers-hdr .nb-hdr-right')||document.querySelector('.toprightcorner')).getBoundingClientRect(),d=__km.one('dialog','Peers help').getBoundingClientRect();return {gap:Math.round(d.left-p.right),theme:document.documentElement.getAttribute('data-theme')||'graphite'}})()`;
      // in Half-Light's lit 3D page help opens over the map instead (below)
      const overMap = `(()=>{const lit=!!document.querySelector('.peers-lit:not(.peers-isflat)');if(!lit)return null;const p=document.querySelector('.peers-hdr .nb-hdr-right').getBoundingClientRect(),h=document.querySelector('.peers-hdr .nb-hdr').getBoundingClientRect(),d=__km.one('dialog','Peers help').getBoundingClientRect();return {edge:Math.round(innerWidth-p.right),under:Math.round(d.top-h.bottom),beside:document.documentElement.classList.contains('nb-beside')}})()`;
      const placed = async (label) => {
        const g = await t.eval(clear), over = await t.eval(overMap);
        if (over) t.expect(g.theme === 'half-light' && over.edge === 24 && over.under >= 0 && !over.beside, label + 'help doesn\'t open over the map, under the header, the header staying 24 px in: ' + JSON.stringify(over));
        else t.expect(g.gap === 12 && (!label || g.theme === 'half-light'), label + 'the right plate isn\'t 12 px from the help panel: ' + JSON.stringify(g));
      };
      await placed('');
      await t.shot('help');
      await t.click(role, 'Help');
      await t.gone('dialog', 'Peers help');
      await t.click(role, 'Help', { settle: 800 });
      await t.press('Escape');
      await t.gone('dialog', 'Peers help');
      // the ? key, when nothing is being typed (opened, the panel's search has
      // the focus, so ? types there)
      const blur = `document.activeElement && document.activeElement.blur && document.activeElement.blur()`;
      await t.eval(blur);
      await t.page.key('?', { text: '?' });
      await t.find('dialog', 'Peers help');
      t.expect(await t.eval(`document.activeElement && document.activeElement.matches('input')`), 'the search doesn\'t have the focus');
      await t.eval(blur);
      await t.page.key('?', { text: '?' });
      await t.gone('dialog', 'Peers help');
      // Half-Light: the panel floats 12 px in. Before Peers' Half-Light look
      // (hl2-peers) the page made room for it and the plate kept 12 px from
      // it; since, help opens over the map (HALF-LIGHT.md): the page makes no
      // room, the header's right side stays 24 px from the window's edge, and
      // the panel starts under the header, so ? can still close it.
      const theme = (id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
      await theme('half-light');
      try {
        await t.click(role, 'Help', { settle: 800 });
        await t.find('dialog', 'Peers help');
        await placed('Half-Light: ');
        await t.shot('help-half-light');
        await t.press('Escape');
        await t.gone('dialog', 'Peers help');
      } finally {
        await theme('graphite');
      }
      // a peer's panel (which covers the right plate, as before the move)
      // closes when help opens: here by the ? key
      await panel(t, 'B');
      const hud = `(()=>{const e=document.getElementById('headsupdisplay');return !!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().width>40})()`;
      t.expect(await t.eval(hud), 'the peer\'s panel didn\'t open');
      await t.eval(blur);
      await t.page.key('?', { text: '?' });
      await t.find('dialog', 'Peers help');
      await t.sleep(600);
      t.expect(!(await t.eval(hud)), 'the peer\'s panel stayed open under help');
      await t.shot('help-over-peer');
      await t.press('Escape');
      await t.open(PAGE + '?k=' + Date.now() + '#help', { settle: 2500 });
      await t.find('dialog', 'Peers help');
    },
  },
  {
    id: 'camera', group: 'view', features: [], timeout: 180,
    title: 'Where the 3D view starts: Graphite as before (the stage\'s own start, about 30° over the floor), Half-Light the mockup\'s 20.6° (Alex\'s pick, peers-camera B); a look switched live moves it while nobody has moved it',
    run: async (t) => {
      // the camera's height over the floor, from the scene's own stage (the
      // one thing this task reads off the 3D view: its pictures show the canvas)
      const cam = `(()=>{let st=null;const look=(v)=>{if(!v||typeof v!=='object')return null;if(v.screenOf&&v.getPose)return v;if(v.stage&&v.stage.getPose)return v.stage;if(v.host&&v.host.stage&&v.host.stage.getPose)return v.host.stage;return null};for(const e of document.querySelectorAll('*')){for(const k of Object.keys(e)){st=look(e[k]);if(st)break}if(st)break}if(!st)return null;const p=st.getPose();return {phi:p.phi,elev:+(90-p.phi*180/Math.PI).toFixed(2)}})()`;
      // the person's look: Half-Light or a look made from it (as the page asks the kit)
      const lit = `(()=>{const id=document.documentElement.getAttribute('data-theme')||'graphite',th=document.body.ui&&document.body.ui.theme,b=th&&th.base?th.base(id):null;return b?b==='half-light':id==='half-light'})()`;
      const theme = (id) => t.eval(`new Promise((ok) => document.body.ui.theme.set(${JSON.stringify(id)}, ok))`);
      const starts = async (hl, label) => {
        const c = await t.eval(cam);
        if (hl) t.expect(c && Math.abs(c.elev - 20.6) < 0.05, label + 'Half-Light\'s view doesn\'t start at 20.6° over the floor: ' + JSON.stringify(c));
        else t.expect(c && Math.abs(c.phi - 1.05) < 1e-3, label + 'Graphite\'s view doesn\'t start where it did (phi 1.05, 29.84° over the floor): ' + JSON.stringify(c));
      };
      const drawn = async (why) => { await t.until(async () => !!(await t.eval(cam)), why, 15000); await t.sleep(800); };
      await home(t);
      await drawn('the 3D view draws here');
      const was = await t.eval(`document.documentElement.getAttribute('data-theme')||'graphite'`);
      const hl0 = await t.eval(lit);
      await starts(hl0, '');
      await t.shot(hl0 ? 'camera-half-light' : 'camera-graphite');
      // the other look, switched live and then loaded
      try {
        await theme(hl0 ? 'graphite' : 'half-light');
        await t.sleep(1200);
        await starts(!hl0, 'switched live: ');
        await home(t);
        await drawn('the 3D view draws in the other look');
        await starts(!hl0, '');
        await t.shot(hl0 ? 'camera-graphite' : 'camera-half-light');
      } finally {
        await theme(was);
      }
      await t.sleep(1200);
      await starts(hl0, 'switched back: ');
    },
  },
  {
    id: 'keyboard', group: 'view', features: ['PEERS-09'], hideCanvas: true, timeout: 120,
    title: 'Add device opens from the keyboard; Escape closes it',
    run: async (t) => {
      await home(t);
      await t.eval(`__km.one('button', /^(Add device|Add connection)$/).focus()`);
      await t.press('Enter');
      await seeRe(t, /Manual/i, 5000);
      await t.press('Escape');
      await t.until(async () => !/Manual/i.test(await text(t)), 'Escape closes Add device', 5000);
    },
  },
  {
    id: 'phone', group: 'view', features: ['PEERS-03', 'PEERS-09'], hideCanvas: true, viewport: [390, 844, true], timeout: 180,
    title: 'At 390 px: the view, a peer\'s panel and Add device fit the screen',
    run: async (t) => {
      await home(t);
      await t.shot('phone-view');
      const wide = await t.eval('document.documentElement.scrollWidth');
      t.expect(wide <= 392, 'the page is wider than the phone: ' + wide);
      await t.click('button', ADD, { settle: 1500 });
      await t.shot('phone-add');
      await t.press('Escape');
      await panel(t, 'B');
      await t.shot('phone-panel');
    },
  },
  {
    id: 'non-admin', group: 'view', features: [], hideCanvas: true, timeout: 120,
    title: 'Someone who isn\'t an admin sees no peers: the sign-in page or No access',
    run: async (t) => {
      await t.open(PAGE, { as: 'tester', settle: 2500 });
      const all = await text(t);
      t.expect(!all.includes(await uuidOf(t, 'A')), 'a non-admin sees this device\'s ID');
      t.expect(/No access|Sign in|Log in|username|password/i.test(all) || /login/.test(await t.eval('location.pathname')), 'no sign-in or No access: ' + all.slice(0, 200));
      await t.shot('non-admin');
    },
  },
  {
    id: 'signed-out', group: 'view', features: [], hideCanvas: true, timeout: 120,
    title: 'Signed out: the sign-in page',
    run: async (t) => {
      await t.open(PAGE, { as: null, settle: 2500 });
      const all = await text(t);
      t.expect(!all.includes(await uuidOf(t, 'A')), 'a visitor sees this device\'s ID');
      t.expect(/login/.test(await t.eval('location.pathname')) || /Sign in|Log in|password/i.test(all), 'not the sign-in page: ' + all.slice(0, 200));
    },
  },

  // ---------------------------------------------------------------- an older Newbound
  // Peers arrives on other devices through Update all, so it can land on a
  // device whose app.ui is older than the kit it needs (docs/kit.md).
  {
    id: 'old-newbound', group: 'view', features: [], timeout: 120,
    title: 'On an older Newbound (kit v4), Peers says it needs a newer one instead of breaking',
    run: async (t) => {
      await t.beforeLoad(`(()=>{Object.defineProperty(HTMLBodyElement.prototype,'ui',{configurable:true,get(){return this.__kmui},set(v){Object.defineProperty(v,'version',{configurable:true,get(){return 4},set(){}});this.__kmui=v;}});})()`);
      await t.open(PAGE, { settle: 2500 });
      const st = await t.until(pageState(t), 'the page draws', 15000);
      t.ctx.note = st;
      t.expect(st === 'message' || !(await onKit(t)), 'the page is on the kit, yet it started on an older Newbound');
      if (st === 'message') await t.find('link', 'All apps');
      await t.shot('old-newbound');
    },
  },
  {
    id: 'no-ui-ready', group: 'view', features: [], timeout: 120,
    title: 'If app.ui never calls uiReady, Peers says it needs a newer Newbound within 10 seconds, never an empty page',
    run: async (t) => {
      await t.beforeLoad(`(()=>{Object.defineProperty(HTMLBodyElement.prototype,'ui',{configurable:true,get(){return this.__kmui},set(v){Object.defineProperty(v,'ready',{configurable:true,get(){return function(){}},set(){}});this.__kmui=v;}});})()`);
      await t.open(PAGE, { settle: 1500 });
      const st = await t.until(pageState(t), 'something on the page', 12000).catch(() => 'empty');
      t.ctx.note = st;
      t.expect(st === 'message' || !(await onKit(t)), 'the page is on the kit, yet it started without uiReady: ' + st);
      await t.shot('no-ui-ready');
    },
  },

  // ---------------------------------------------------------------- adding by hand
  {
    id: 'manual', group: 'add', features: ['PEERS-11', 'PEERS-12', 'PEERS-13', 'PEERS-14'], hideCanvas: true, timeout: 240,
    title: 'Manual: pasted info fills every field, a bad ID is refused, no key warns, and Add saves C in the group picked there',
    run: async (t) => {
      await home(t);
      await t.click('button', ADD, { settle: 1500 });
      await addTab(t, /^(Manual)$/);
      const c = (await t.http('C', '/peer/info')).data;
      await t.fill('textbox', /^Connection info/i, 'hello');
      await seeRe(t, /look like connection info/i);
      // PEERS-13: no key, a warning
      await t.fill('textbox', /^Device name$/i, 'C');
      await t.fill('textbox', /^Device (UUID|ID)$/i, 'not-an-id');
      await t.click('button', /^Add (Connection|connection)$/, { settle: 800 });
      await seeRe(t, /36 characters|8-4-4-4-12|isn’t a device ID|not a valid/i);
      await t.shot('manual-bad-id');
      await t.fill('textbox', /^Device (UUID|ID)$/i, c.uuid);
      await seeRe(t, /first device that answers as this ID will be trusted/);
      await t.fill('textbox', /^(IP Address|Address)/i, '127.0.0.1');
      await t.fill('textbox', /^Port/i, String(c.p2p_port || ''));
      await t.choose(/^(Select group|Group)$/i, 'admin');
      await t.shot('manual-filled');
      await t.click('button', /^Add (Connection|connection)$/, { settle: 2000 });
      await t.until(async () => file(t, 'A', 'users/' + c.uuid + '.properties'), 'C is saved as a user on A', 20000);
      const f = file(t, 'A', 'users/' + c.uuid + '.properties');
      t.expect(/groups=.*admin/.test(f) && /keepalive=true/.test(f), 'C\'s record: ' + f.split('\n').filter((l) => !l.startsWith('password')).join(' | '));
    },
  },
  // ---------------------------------------------------------------- #110 still holds
  {
    id: 'up-to-date-alone', group: 'add', features: ['PEERS-32'], hideCanvas: true, timeout: 120,
    title: 'Update all with no peer connected says so, with no error (#110)',
    run: async (t) => {
      await home(t);
      const before = t.page.events.filter((e) => e.kind === 'exception').length;
      await t.click('button', 'Update all', { settle: 3000 });
      await seeRe(t, /All connected peers are up to date/, 20000);
      const errs = t.page.events.filter((e) => e.kind === 'exception').slice(before).map((e) => (e.text || '').split('\n')[0]);
      t.expect(!errs.length, 'Update all threw: ' + errs.join(' | '));
      await t.shot('up-to-date-alone');
    },
  },
  {
    id: 'waiting-peer', group: 'add', features: ['PEERS-L09', 'PEERS-04'], hideCanvas: true, timeout: 180,
    title: 'A device added but never connected says "Waiting for first connection" in the list and in its panel (#110)',
    run: async (t) => {
      const id = '0badc0de-0000-4000-8000-000000000001';
      const q = (o) => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
      await t.http('A', '/security/setuser?' + q({ id, displayname: 'Ghost', password: 'x' + Date.now(), groups: '["admin"]', keepalive: 'true', address: '10.77.0.250', port: '6999' }));
      await t.http('A', '/peer/connect?' + q({ uuid: id, targets: '["10.77.0.250"]' }));
      await t.open(PAGE + '?view=list', { settle: 3000 });
      if (await t.has('button', 'Not now')) await t.click('button', 'Not now');
      await seeRe(t, /Ghost[\s\S]*Waiting for first connection/, 30000);
      await t.shot('waiting-list', { full: true });
      await t.clickText('Ghost', { exact: true, settle: 2500 });
      await t.find('tab', 'Info', { timeout: 15000 });
      await seeRe(t, /Waiting for first connection/, 15000);
      const panelSays = await t.eval(`(document.getElementById('headsupdisplay')||document.body).innerText`);
      t.expect(/Waiting for first connection/.test(panelSays) && !/\bDisconnected\b/.test(panelSays), 'the panel names the state differently: ' + panelSays.slice(0, 200));
      await t.shot('waiting-panel');
    },
  },

  // ---------------------------------------------------------------- the key
  {
    id: 'keys', group: 'keys', features: ['PEERS-19', 'PEERS-18'], hideCanvas: true, timeout: 240,
    title: 'Forget key asks first and says No key yet; the key B sends next is Unverified; Mark verified asks first and says Verified',
    run: async (t) => {
      const id = await panel(t, 'B', { details: true });
      await seeRe(t, /Entered by hand/, 15000);
      await t.click('button', 'Forget key', { settle: 800 });
      await asked(t, /Forget the key/i, /^(OK|Forget key|Forget|Yes)$/, 'forget-ask');
      await seeRe(t, /No key yet/, 15000);
      await t.shot('key-forgotten');
      // B reconnects (Stay connected) and its key is taken on first contact
      await seeRe(t, /Unverified/, 90000);
      await t.click('button', 'Mark verified', { settle: 800 });
      await asked(t, /verified/i, /^(OK|Mark verified|Yes)$/, 'verify-ask');
      await seeRe(t, /\bVerified\b/, 15000);
      await t.shot('key-verified');
      t.ctx.note = id;
    },
  },
  {
    id: 'stay', group: 'stay', features: ['PEERS-20'], hideCanvas: true, timeout: 180,
    title: 'Stay connected off saves keepalive=false in B\'s record on A',
    run: async (t) => {
      const id = await panel(t, 'B');
      const role = (await t.has('switch', 'Stay connected')) ? 'switch' : 'checkbox';
      t.expect((await t.state(role, 'Stay connected')).checked === true, 'Stay connected starts off');
      await t.click(role, 'Stay connected', { settle: 1500 });
      await t.until(async () => /keepalive=false/.test(file(t, 'A', 'users/' + id + '.properties') || ''), 'keepalive=false saved', 15000);
    },
  },
  // ---------------------------------------------------------------- updates in the panel
  {
    id: 'update-choose', group: 'upd', features: ['PEERS-21', 'PEERS-30', 'PEERS-31', 'PEERS-L16'], hideCanvas: true, timeout: 300,
    title: 'B\'s panel: every update has a checkbox; the different-publisher one starts unticked, says whose copy is where, asks once, and the button counts',
    run: async (t) => {
      await panel(t, 'B');
      await seeRe(t, /kmtest/, 30000);
      await seeRe(t, /kmshared/, 30000);
      const rows = await t.eval(`__km.all('checkbox').map(b=>({n:__km.name(b), c:b.checked})).filter(x=>/kmtest|kmshared/.test(x.n))`);
      t.ctx.note = JSON.stringify(rows);
      const same = rows.find((r) => /kmtest/.test(r.n)), other = rows.find((r) => /kmshared/.test(r.n));
      const problems = [];
      if (!same) problems.push('kmtest has no checkbox');
      else if (!same.c) problems.push('kmtest (same publisher) starts unticked');
      if (!other) problems.push('kmshared has no checkbox');
      else if (other.c) problems.push('kmshared (different publisher) starts ticked');
      const all = await text(t);
      if (!/different publisher/i.test(all)) problems.push('no “different publisher”');
      if (/different author/i.test(all)) problems.push('“different author” still shows');
      if (!/B has Alex’s copy/.test(all) || !/Marc’s/.test(all)) problems.push('it doesn\'t say whose copy is where');
      if (!(await t.has('button', /^Update 1$/))) problems.push('the button doesn\'t count what it does (Update 1)');
      if (/All updated|everything is up to date/i.test(all)) problems.push('claims all updated');
      await t.shot('updates');
      if (problems.length) throw new Error(problems.join('; '));
      // ticking asks once, in place; Keep it out leaves it unticked
      await t.click('checkbox', /kmshared/, { settle: 600 });
      await seeRe(t, /Replace B’s kmshared \(Alex’s\) with Marc’s v\d+\?/);
      await t.shot('updates-ask');
      await t.click('button', 'Keep it out', { settle: 600 });
      t.expect(!(await t.state('checkbox', /kmshared/)).checked, 'Keep it out ticked it');
      // an Update with one left out: only kmtest goes, and the summary says one was left
      await t.click('button', /^Update 1$/, { settle: 2000 });
      await t.until(async () => (await libVersion(t, 'B', 'kmtest')) === (await libVersion(t, 'A', 'kmtest')), 'B gets kmtest', 120000);
      await seeRe(t, /1 left out|left out: kmshared|kmshared.*left out/i, 30000);
      const after = await text(t);
      t.expect(!/All updated/i.test(after), 'the summary claims All updated with one left out');
      t.expect((await libVersion(t, 'B', 'kmshared')) < (await libVersion(t, 'A', 'kmshared')), 'kmshared went though it was left out');
      await t.shot('updates-after');
    },
  },

  // ---------------------------------------------------------------- 3D or Flat
  {
    id: 'flat-table', group: 'view', features: ['PEERS-04', 'PEERS-36', 'PEERS-03'], timeout: 240,
    title: 'Flat: the table (Name, Status, Connection, Activity, Latency, Last check), sorting, Find a peer, no match, the ID with Show details; a row opens its panel, which calls the moons Activity',
    run: async (t) => {
      await t.beforeLoad(`try{localStorage.setItem('peer.view','flat');localStorage.setItem('nb-showdetails','0')}catch(e){}`);
      await home(t);
      for (const h of [/^Name/, /^Status/, /^Latency/]) await t.find('button', h);
      await seeRe(t, /\bB\b[\s\S]*Online[\s\S]*(Direct|Relay)/, 20000);
      t.expect(await t.eval(`!document.querySelector('canvas')`), 'Flat mounted the 3D scene');
      await t.shot('flat', { full: true });
      await t.click('button', /^Name/, { settle: 500 });
      t.expect(/Name/.test(await t.eval(`(document.querySelector('th[aria-sort]')||{}).innerText||''`)), 'Name didn\'t sort');
      await t.fill('textbox', 'Find a peer', 'zzz');
      await seeRe(t, /No peer matches/);
      await t.shot('flat-nomatch');
      await t.fill('textbox', 'Find a peer', '');
      await seeRe(t, /\bB\b[\s\S]*Online/);
      await details(t, true);
      const bid = await uuidOf(t, 'B');
      await seeRe(t, new RegExp(bid));
      await t.shot('flat-details', { full: true });
      await details(t, false);
      await t.clickText('B', { exact: true, settle: 2000 });
      await t.find('tab', 'Info', { timeout: 15000 });
      const p = await t.eval(`(document.getElementById('headsupdisplay')||document.body).innerText`);
      t.expect(!/\bmoons\b/i.test(p), 'the panel says Moons in Flat');
      await t.shot('flat-panel');
    },
  },
  {
    id: 'flat-switch', group: 'view', features: ['PEERS-34', 'PEERS-38', 'PEERS-39'], timeout: 300,
    title: '3D and Flat: the tabs switch and the pick is kept, with Undo; Peers settings → View is the same choice; nothing draws in Flat',
    run: async (t) => {
      const canvas = () => t.eval(`!!document.querySelector('.viewer canvas')`);
      await home(t);
      await t.until(canvas, 'Auto opens 3D here', 15000);
      await t.click('button', 'Flat', { settle: 1500 });
      await seeRe(t, /Peers opens in Flat from now on/);
      t.expect(!(await canvas()), 'the 3D scene is still there in Flat');
      const frames = await t.eval(`new Promise(r=>{let n=0;const o=window.requestAnimationFrame;window.requestAnimationFrame=function(f){n++;return o.call(window,f)};setTimeout(()=>{window.requestAnimationFrame=o;r(n)},1500)})`);
      t.expect(frames === 0, frames + ' animation frames asked for in Flat');
      await home(t);
      await t.find('textbox', 'Find a peer');
      t.expect(!(await canvas()), 'a reload didn\'t keep Flat');
      await t.click('button', '3D', { settle: 1500 });
      await t.until(canvas, '3D comes back', 15000);
      await t.click('button', 'Undo', { settle: 1500 });
      t.expect(!(await canvas()), 'Undo didn\'t go back to Flat');
      await t.click('button', 'Settings', { settle: 800 });
      await t.choose('Open Peers in', '3D');
      await t.until(canvas, 'View → 3D opens 3D', 15000);
      await t.shot('flat-view-setting');
      await t.choose('Open Peers in', 'Auto');
      await seeRe(t, /Auto opens 3D here/);
    },
  },
  {
    id: 'flat-auto', group: 'view', features: ['PEERS-35', 'PEERS-04'], timeout: 180, slowAsk: true,
    title: 'Auto without WebGL: Flat, saying why once; the 3D tab says this browser can\'t draw 3D, with Use Flat',
    run: async (t) => {
      await t.beforeLoad(`(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return /webgl/i.test(String(k))?null:g.call(this,k,...a)}})()`);
      await home(t);
      await inSlot(t, /Showing Flat: this browser can’t draw 3D\./, 15000);
      t.expect(!(await t.eval(`!!document.querySelector('.viewer canvas')`)), '3D mounted without WebGL');
      await t.shot('flat-nowebgl');
      await t.click('button', '3D', { settle: 800 });
      await seeRe(t, /This browser can’t draw 3D\./);
      await t.shot('flat-nowebgl-3d');
      await t.click('button', 'Use Flat', { settle: 800 });
      await t.find('textbox', 'Find a peer');
    },
  },
  {
    id: 'flat-slow', group: 'view', features: ['PEERS-35'], timeout: 240, slowAsk: true,
    title: 'Auto, 3D drawing under 24 frames a second: it asks once (Use Flat / Keep 3D); Keep 3D stays and doesn\'t ask again',
    run: async (t) => {
      // every frame comes 100 ms late (a timer, so the page itself isn't
      // blocked and the scene starts in time): about 9 frames a second
      await t.beforeLoad(`(()=>{const o=window.requestAnimationFrame,oc=window.cancelAnimationFrame,m={};let n=0;window.requestAnimationFrame=function(f){const id=++n;m[id]=-setTimeout(()=>{m[id]=o.call(window,f)},100);return id};window.cancelAnimationFrame=function(id){const v=m[id];if(v<0)clearTimeout(-v);else if(v)oc.call(window,v);delete m[id]}})()`);
      await home(t);
      await inSlot(t, /3D is slow on this device[\s\S]*frames? a second/, 30000);
      await t.shot('flat-slow-ask');
      await t.click('button', 'Keep 3D', { settle: 800 });
      await seeRe(t, /won’t ask again/);
      t.expect(await t.eval(`!!document.querySelector('.viewer canvas')`), 'Keep 3D left 3D');
      await home(t);
      await t.sleep(9000);
      t.expect(!(await t.has('button', 'Use Flat')), 'it asked again');
    },
  },
  {
    id: 'flat-menu', group: 'stay', features: ['PEERS-37', 'PEERS-20'], timeout: 240,
    title: 'Flat: a row\'s ⋯ has the quick actions (not Hard reset); Stay connected turns off and on from it, and the record follows',
    run: async (t) => {
      await t.beforeLoad(`try{localStorage.setItem('peer.view','flat')}catch(e){}`);
      await home(t);
      await seeRe(t, /\bB\b[\s\S]*Online/, 20000);
      const bid = await uuidOf(t, 'B');
      const more = async () => {
        await t.eval(`(()=>{const r=[...document.querySelectorAll('tbody tr')].find(r=>r.cells[0]&&/^B\\b/.test(r.cells[0].innerText.trim()));if(r)r.focus();})()`);
        await t.click('button', 'More for B', { settle: 500 });
      };
      await more();
      for (const n of [/^Update crates…$/, /^Restart instance…$/, /Stay connected$/]) await t.find('menuitem', n);
      t.expect(!(await t.has('menuitem', /Hard reset/)), 'Hard reset is in the menu');
      await t.shot('flat-menu');
      const keep = async () => { const u = ((await t.http('A', '/security/users')).data || {})[bid]; return !!u && (u.keepalive === true || u.keepalive === 'true'); };
      const was = await keep();
      await t.click('menuitem', was ? 'Turn off Stay connected' : 'Turn on Stay connected', { settle: 1500 });
      await t.until(async () => (await keep()) === !was, 'the record follows', 15000);
      await more();
      await t.click('menuitem', was ? 'Turn on Stay connected' : 'Turn off Stay connected', { settle: 1500 });
      await t.until(async () => (await keep()) === was, 'the record goes back', 15000);
    },
  },
  ...peerTasks.filter((x) => ['update-different-author', 'publish-update-all'].includes(x.id)),
  ...themeTasks(PAGE),
];

// Flat (PEERS-35): Auto asks once when 3D is slow. Headless Chrome draws 3D in
// software, so every task but the ones about that ask starts as "already
// asked" (a key the page before Flat ignores), and its pictures don't depend
// on the GPU.
export const tasks = ALL.map((x) => (x.slowAsk ? x : { ...x, run: async (t) => {
  await t.beforeLoad(`try{localStorage.setItem('peer.view.asked','1')}catch(e){}`);
  return x.run(t);
} }));
