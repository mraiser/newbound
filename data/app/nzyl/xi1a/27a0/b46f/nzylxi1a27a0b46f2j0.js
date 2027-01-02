var me = this;
var ME = document.getElementById(me.UUID);
if (ME) ME.style.display = 'none';
// No backup values in var() (DESIGN.md §X.15): this piece shows on other apps'
// pages, so it checks the tokens are there and loads app.tokens if they aren't.
if (!getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()) {
  var nbTokens = document.createElement('div');
  nbTokens.hidden = true;
  document.body.appendChild(nbTokens);
  installControl(nbTokens, 'app', 'tokens', function(){});
}
// app.alerts: mounted by ⌂ (app.home), so it runs on every Newbound page that
// has ⌂. It shows the alerts apps raise (fire_event("app","NOTIFY",{alert})):
// a pop-up on every open page, one sound per browser, and a system
// notification when Newbound is in the background or no open tab can play
// sound yet. It asks for permission once (the welcome card) and again only
// when an app that rings arrives while alerts are off. window.NBAlerts is
// its API for other pages (Calls, Applications) and for the bell
// (app:header): NBAlerts.bell(button) shows it in admin sessions and keeps
// its badge; NBAlerts.panel(button, page) opens its panel: page "list"
// (the kept alerts: read, remove with Undo, filter by app) or "settings"
// (Alert settings: this browser's notifications and sound, and a switch per
// kind). The panel is the one home of alert settings; NBAlerts.settings(at)
// opens it on a bell if the page has one, else under the given button.
(function(){
if (window.__nbAlerts) return;                 // one per page, however many ⌂
window.__nbAlerts = true;
// no alerts on this page: say so, so app.ui doesn't wait for an ask (kit gaps)
function none(){ window.__nbAlertsNone = true; try { document.dispatchEvent(new CustomEvent('nb-alerts-none')); } catch (e) {} }
if (/^\/peer\/remote\//.test(location.pathname)) return none();     // another device's pages
try { if (window.top !== window) return none(); } catch (e) { return none(); }

var POLL_MS = 10000, FADE_MS = 8000, PRESENCE_MS = 5000, MAX_SHOWN = 3;
var TAB = Math.random().toString(36).slice(2, 10);
var KINDS = [], SEQ = -1, SEEN = {}, DEAD = false, IDS = null;
var TOASTS = [], CARD = null, CARD_FROM = null, ROOT = null;
var CLAIMS = {}, PEERS = {}, LEADER = false, SOUNDER = false, SOUND_HELD = false;
var AC = null, UNREAD = 0, TITLE = null, SWREG = null, CHAN = null, LISTENERS = [];
// The bell: GETS says whether this session gets alerts (true once a command
// answers, false when one is refused: only admins get them; null until then).
// The badge counts kept rows (record-only too) newer than "opened", the seq
// this browser last opened a bell at. "seen" (what pop-ups showed) is apart:
// another tab's pop-up mustn't clear the badge.
var GETS = null, SEEN0 = store('seen'), BELLS = [], ROWS = [], LIST_SEQ = -1, NEW = 0, LIST_T = null, LIST_N = 0, POLLS = 0, PANEL = null;

var P = {
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15Z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  belloff: '<path d="M6 16v-5a6 6 0 0 1 9.5-4.9M18 11v5l1.5 2H8"/><path d="M10 20.5a2 2 0 0 0 4 0M3 3l18 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  phone: '<path d="M7 3h3l1.5 4.5-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2L21 14v3a2.5 2.5 0 0 1-2.5 2.5A15.5 15.5 0 0 1 4.5 5.5 2.5 2.5 0 0 1 7 3Z"/>'
};
function ic(n){ return '<svg class="nba-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function pad(n){ return n < 10 ? '0'+n : ''+n; }
function clock(t){ var d = new Date(t || Date.now()); return pad(d.getHours())+':'+pad(d.getMinutes()); }
function when(t){ if (!t || Date.now() - t < 60000) return 'now'; var d = new Date(t); return pad(d.getHours())+':'+pad(d.getMinutes()); }
function ok(r){ return r && r.status == 'ok'; }
// Only a page on this Newbound (the server already clears other urls; this is a second lock).
function sameSite(u){
  if (!u || typeof u != 'string') return '';
  try { var x = new URL(u, location.href); return (x.protocol == 'http:' || x.protocol == 'https:') && x.origin == location.origin ? u : ''; } catch (e) { return ''; }
}
function authErr(r){ return r && /permission|not allowed|unauthori|forbidden|login/i.test(r.msg || ''); }

// Per browser: off (Turn off here), sound, volume, welcomed (time), asked.<kind>, seen (seq).
function store(k, v){
  try {
    if (v === undefined) return localStorage.getItem('nb.alerts.'+k);
    if (v === null) localStorage.removeItem('nb.alerts.'+k); else localStorage.setItem('nb.alerts.'+k, String(v));
  } catch (e) { return null; }
}

// app.alerts commands, by id (looked up once).
function cmd(name, args, cb){
  cb = cb || function(){};
  var go = function(){
    var id = IDS && IDS[name];
    if (!id) return cb({ status: 'err', msg: 'no command app.alerts.'+name });
    json('../app/exec', 'lib=app&id='+encodeURIComponent(id)+'&args='+encodeURIComponent(JSON.stringify(args || {})), cb);
  };
  if (IDS) return go();
  lookupID('app', 'alerts', function(cid){
    json('../app/read', 'lib=app&id='+encodeURIComponent(cid), function(r){
      if (!ok(r) || !r.data || !r.data.cmd) return cb(r && r.status ? r : { status: 'err', msg: 'app.alerts not found' });
      IDS = {}; r.data.cmd.forEach(function(c){ IDS[c.name] = c.id; });
      go();
    });
  });
}

// ---------------------------------------------------------------- state
function supported(){ return !!(window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator); }
function state(){
  if (!supported()) return 'na';
  var p = Notification.permission;
  if (p == 'denied') return 'blocked';
  if (p == 'granted' && store('off') != '1') return 'on';
  return 'off';
}
function sound(){ var s = store('sound'); return s == 'soft' || s == 'none' ? s : 'chime'; }
function volume(){ var v = parseInt(store('volume'), 10); return isNaN(v) ? 70 : Math.max(0, Math.min(100, v)); }
function kind(k){ for (var i = 0; i < KINDS.length; i++) if (KINDS[i].kind == k) return KINDS[i]; return null; }
function browser(){
  var u = navigator.userAgent;
  if (/Edg\//.test(u)) return 'edge';
  if (/Firefox\//.test(u)) return 'firefox';
  if (/Safari\//.test(u) && !/Chrom(e|ium)\//.test(u)) return 'safari';
  return 'chrome';
}
function changed(){ LISTENERS.forEach(function(f){ try { f(); } catch (e) {} }); }

// ---------------------------------------------------------------- sound
// Browsers keep a page silent until it is clicked. The first click on the
// page resumes its AudioContext; from then on this tab may hold the
// "nb-alerts-sounder" lock, and the tab that holds it plays the sounds.
function audio(){
  if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { AC = new C(); } catch (e) { return null; } }
  return AC;
}
function unlock(){
  var a = audio(); if (!a) return;
  var p = a.state == 'running' ? Promise.resolve() : a.resume();
  p.then(function(){ if (a.state == 'running') sounder(); }, function(){});
}
function sounder(){
  if (SOUNDER || !(navigator.locks && navigator.locks.request)) { if (!navigator.locks) SOUNDER = true; return; }
  SOUNDER = 'waiting';
  navigator.locks.request('nb-alerts-sounder', function(){ SOUNDER = true; presence(); return new Promise(function(){}); }).catch(function(){ SOUNDER = false; });
}
function chime(kindOf, vol){
  var a = audio(); if (!a || a.state != 'running' || kindOf == 'none') return;
  var v = (vol == null ? volume() : vol) / 100 * 0.25, t0 = a.currentTime;
  var notes = kindOf == 'soft' ? [[440, 0]] : [[880, 0], [1320, 0.12]];
  notes.forEach(function(n){
    var o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = n[0];
    g.gain.setValueAtTime(0.0001, t0 + n[1]);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t0 + n[1] + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + (kindOf == 'soft' ? 0.5 : 0.35));
    o.connect(g); g.connect(a.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + 0.55);
  });
}
// Does any Newbound tab in this browser hold the sounder lock?
function checkSound(){
  if (!(navigator.locks && navigator.locks.query)) { SOUND_HELD = SOUNDER === true; return; }
  navigator.locks.query().then(function(s){ SOUND_HELD = (s.held || []).some(function(l){ return l.name == 'nb-alerts-sounder'; }); }, function(){});
}

// ---------------------------------------------------------------- tabs of this browser
// Every tab says, every few seconds and on change, whether it is visible and
// which items it shows itself (claims). Each tab keeps the others' word, so
// all of them make the same choice about an alert.
function presence(){
  if (!CHAN) return;
  try { CHAN.postMessage({ t: 'here', tab: TAB, visible: !document.hidden, claims: Object.keys(CLAIMS) }); } catch (e) {}
}
function others(){ var now = Date.now(), out = []; for (var k in PEERS) { if (now - PEERS[k].at > PRESENCE_MS * 2.5) delete PEERS[k]; else out.push(PEERS[k]); } return out; }
function anyVisible(){ return !document.hidden || others().some(function(p){ return p.visible; }); }
function claimedVisible(tag){
  if (!tag) return false;
  if (CLAIMS[tag] && !document.hidden) return true;
  return others().some(function(p){ return p.visible && p.claims.indexOf(tag) != -1; });
}

// ---------------------------------------------------------------- system notifications
function worker(cb){
  if (!supported()) return cb && cb(null);
  if (SWREG) return cb && cb(SWREG);
  navigator.serviceWorker.register('../app/asset/app/alerts-sw.js').then(function(r){
    var done = function(){ SWREG = r; if (cb) cb(r); };
    if (r.active) return done();
    var w = r.installing || r.waiting;
    if (!w) return done();
    w.addEventListener('statechange', function(){ if (w.state == 'activated') done(); });
  }, function(){ if (cb) cb(null); });
}
function systemNote(row, cb){
  worker(function(r){
    if (!r || !r.showNotification) return cb && cb(false);
    var url = row.url ? new URL(row.url, location.href).href : '';
    r.showNotification(row.title, {
      body: row.body || '', tag: 'nb-'+(row.tag || row.seq), icon: row.img || undefined,
      silent: sound() == 'none', data: { url: url, seq: row.seq }
    }).then(function(){ if (cb) cb(true); }, function(){ if (cb) cb(false); });
  });
}
// The worker asks this page to open a notification's page.
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function(e){
  var d = e.data || {};
  if (d.nb_open && typeof d.nb_open == 'string' && d.nb_open.indexOf(location.origin + '/') == 0) location.href = d.nb_open;
});

// ---------------------------------------------------------------- an alert arrives
function arrive(row){
  if (!row || !row.seq || SEEN[row.seq]) return;
  SEEN[row.seq] = true;
  if (row.seq > SEQ) SEQ = row.seq;
  if (parseInt(store('seen'), 10) < row.seq || store('seen') == null) store('seen', row.seq);
  var mine = row.tag && CLAIMS[row.tag] && !document.hidden;
  var claimed = claimedVisible(row.tag);
  // The system notification: when no Newbound tab is visible, or no tab can
  // play sound yet (so the computer's own notification sound plays).
  var note = state() == 'on' && !claimed && (!anyVisible() || (!SOUND_HELD && sound() != 'none'));
  if (!mine) toast(row);
  if (SOUNDER === true && !note && !claimed) chime(sound());
  if (note && LEADER) systemNote(row);
  if (document.hidden && !note) { UNREAD++; title(); }
}
function title(){
  if (TITLE == null) TITLE = document.title.replace(/^\(\d+\) /, '');
  document.title = (UNREAD && document.hidden ? '('+UNREAD+') ' : '') + TITLE;
  if (!UNREAD) TITLE = null;
}

// ---------------------------------------------------------------- the pop-ups
function root(){
  if (!ROOT) { ROOT = document.createElement('div'); ROOT.className = 'nba-root'; document.body.appendChild(ROOT); }
  return ROOT;
}
function toast(row){
  var t = { id: 't'+row.seq, row: row, enter: true };
  TOASTS.push(t);
  if (row.level != 'error' && !row.groups) t.timer = setTimeout(function(){ fade(t); }, FADE_MS);
  render();
}
function fade(t){
  var el = ROOT && ROOT.querySelector('[data-nba-id="'+t.id+'"]');
  if (el && el.matches(':hover')) { t.timer = setTimeout(function(){ fade(t); }, 2000); return; }
  drop(t.id);
}
function drop(id){ TOASTS = TOASTS.filter(function(t){ if (t.id == id) clearTimeout(t.timer); return t.id != id; }); render(); }
function appIcon(row){
  return row.img ? '<span class="nba-app"><img src="'+esc(face(row.img))+'" alt=""></span>' : '<span class="nba-app nba-app-g">'+ic('bell')+'</span>';
}
function render(){
  var shown = TOASTS.slice(-MAX_SHOWN), more = TOASTS.length - shown.length, h = '';
  if (!drawBanner() && CARD) h += card();
  h += '<div class="nba-toasts" aria-live="polite">' + (more ? '<div class="nba-more">+'+more+' more</div>' : '')
    + shown.map(function(t){
      var r = t.row, err = r.level == 'error';
      var inner = r.groups
        ? '<div class="nba-title">While you were away</div><div class="nba-list">' + r.groups.map(function(g){
            var u = sameSite(g.url); return '<a href="'+esc(u || '#')+'" data-nba-go="'+esc(u)+'"><span class="nba-n">'+esc(g.count)+'</span><span>'+esc(g.app_name)+' · '+esc(g.what)+'</span></a>'; }).join('') + '</div>'
        : '<div class="nba-title">'+esc(r.title)+'</div>' + (r.body ? '<div class="nba-body">'+esc(r.body)+'</div>' : '')
          + (err && r.url ? '<div class="nba-acts"><button type="button" class="nba-btn nba-sm" data-nba-go="'+esc(r.url)+'">Open</button></div>' : '');
      return '<div class="nba-toast'+(err ? ' nba-err' : '')+(r.test ? ' nba-test' : '')+(t.enter ? ' nba-enter' : '')+'" data-nba-id="'+t.id+'"'+(r.url && !r.groups ? ' data-nba-go="'+esc(r.url)+'"' : '')+' role="'+(err ? 'alert' : 'status')+'">'
        + appIcon(r) + '<div class="nba-text"><div class="nba-meta"><span>'+esc(r.groups ? 'Newbound' : r.app_name)+'</span><span class="nba-when">· '+esc(r.groups ? 'since '+clock(r.since_at) : when(r.at))+'</span></div>' + inner + '</div>'
        + '<button type="button" class="nba-icon" data-nba-x="'+t.id+'" title="Dismiss" aria-label="Dismiss">'+ic('close')+'</button></div>';
    }).join('') + '</div>';
  TOASTS.forEach(function(t){ t.enter = false; });
  if (!h.replace(/<div class="nba-toasts" aria-live="polite"><\/div>/, '') && !ROOT) return;
  root().innerHTML = h;
}

// ---------------------------------------------------------------- asking
// The ask is a banner in the page (DESIGN.md §X.12): right under the shared
// header (app:header), pushing the content down, so it never covers a
// control and Tab never lands on something hidden. At least 48 px,
// --panel-2, a --line under it, 16 px sides, one 13 px line, then a quiet
// and a secondary button. It shows only while this browser hasn't been asked
// (and once more when an app that rings arrives). A page not on app:header
// yet keeps the floating card below until its rollout.
// Since v1.15 the ask sits in the header's spot for banners (app.ui's
// ui.slot), with the other banners: one shows at a time, the newest, and the
// ask comes back when a newer one (a missed call) is dismissed.
var BANNER = null, BANNER_SLOT = null;
function headerBox(){ var h = document.querySelector('.nb-hdr'); return h && h.parentElement; }
function slotUi(){ var u = document.body.ui; return u && u.slot && u.slot.el && u.slot.el() ? u : null; }
// the spot arrived after the ask was drawn: the ask moves into it
document.addEventListener('nb-slot', function(){ if (CARD) render(); });
function drawBanner(){
  var box = CARD && headerBox();
  var had = !!(BANNER && BANNER.contains(document.activeElement));
  if (!box) {
    if (BANNER_SLOT) { BANNER_SLOT.close(); BANNER_SLOT = null; }
    if (BANNER) { BANNER.remove(); BANNER = null; }
    return false;
  }
  if (!BANNER) { BANNER = document.createElement('div'); BANNER.className = 'nba-banner-box'; }
  var u = slotUi();
  if (u) { if (!BANNER_SLOT) BANNER_SLOT = u.slot.add(BANNER); }
  else if (box.nextElementSibling !== BANNER) box.insertAdjacentElement('afterend', BANNER);
  BANNER.innerHTML = banner();
  // the answer replaces the buttons: keep the keyboard in the banner
  // (while the browser asks there are none: the banner itself holds it)
  if (had) (BANNER.querySelector('button') || BANNER.firstChild).focus();
  return true;
}
function banner(){
  var k = CARD_FROM && CARD_FROM.kind, line, acts = '';
  var btn = function(a, kind, t){ return '<button type="button" class="nba-bb nba-b'+kind+'" data-nba="'+a+'">'+t+'</button>'; };
  if (CARD == 'wait') line = '<span class="nba-spin" aria-hidden="true"></span>Your browser is asking. Choose Allow.';
  else if (CARD == 'ok') { line = 'Alerts are on. Choose which apps alert you in Alert settings.'; acts = btn('test', 'q', 'Send a test') + btn('close', 's', 'Done'); }
  else if (CARD == 'bad') { line = 'Your browser blocked alerts, so Newbound won’t ask again. Calls and messages still pop up on open pages.'; acts = btn('howto', 'q', 'How to unblock') + btn('close', 's', 'OK'); }
  else {
    line = (k ? esc(k.app_name)+' is installed. Let it ring you, even when Newbound is behind other windows?'
              : 'Get alerts for calls and messages? Newbound can ring you even when it’s behind other windows.')
      + info('Alerts', 'Alerts reach you while a Newbound tab is open in this browser. With the browser closed, nothing can alert you.', [], 'b:info');
    acts = btn('notnow', 'q', 'Not now') + btn('turnon', 's', 'Turn on');
  }
  return '<div class="nba-banner" role="region" aria-label="Alerts" tabindex="-1"><span class="nba-bt" role="status">'+line+'</span>'
    + (acts ? '<span class="nba-bacts">'+acts+'</span>' : '') + '</div>';
}
function card(){
  var top = function(icon, h, p){ return '<div class="nba-top"><div class="nba-badge">'+ic(icon)+'</div><div class="nba-ctext"><div class="nba-h">'+h+'</div><div class="nba-p">'+p+'</div></div></div>'; };
  var foot = '<div class="nba-foot">'+ic('info')+'<span>Works while a Newbound tab is open. Change it in Alert settings.</span></div>';
  if (CARD == 'first' || CARD == 'install' || CARD == 'wait') {
    var from = CARD == 'wait' ? CARD_FROM : CARD, k = CARD_FROM && CARD_FROM.kind;
    var head = from && from.kind
      ? top('phone', esc(k.app_name)+' is installed. Let it ring you?', 'Alerts are off, so '+esc(k.what.toLowerCase())+' only show while you’re looking at Newbound. Turn them on and '+esc(k.app_name)+' rings even when Newbound is behind other windows.')
      : top('bell', 'Get alerts for calls and messages', 'Newbound can ring and show a notification when someone calls or messages you, even when it’s behind other windows.');
    return '<div class="nba-card" role="dialog" aria-label="Turn on alerts">' + head + '<div class="nba-btns">'
      + (CARD == 'wait' ? '<span class="nba-wait"><span class="nba-spin"></span>Your browser is asking. Choose Allow.</span>'
                        : '<button type="button" class="nba-btn" data-nba="notnow">Not now</button><button type="button" class="nba-btn nba-primary" data-nba="turnon">'+ic('bell')+'Turn on</button>')
      + '</div>' + foot + '</div>';
  }
  if (CARD == 'ok') return '<div class="nba-card nba-ok" role="status">' + top('check', 'Alerts are on', 'Calls ring and messages pop up, even with Newbound behind other windows. Choose which apps alert you in Alert settings.')
    + '<div class="nba-btns"><button type="button" class="nba-btn" data-nba="close">Done</button><button type="button" class="nba-btn" data-nba="test">'+ic('bell')+'Send a test</button></div></div>';
  if (CARD == 'bad') return '<div class="nba-card nba-bad" role="status">' + top('belloff', 'Your browser blocked alerts', 'Newbound won’t ask again. Calls and messages still pop up on open Newbound pages. You can unblock it any time.')
    + '<div class="nba-btns"><button type="button" class="nba-btn" data-nba="close">OK</button><button type="button" class="nba-btn" data-nba="howto">How to unblock</button></div></div>';
  return '';
}
// Ask the browser. Call only from a click: browsers allow the permission
// prompt, and sound, only right after one.
function ask(from, cb){
  unlock();
  if (!supported()) return cb && cb('na');
  store('off', null);
  if (Notification.permission != 'default') {
    if (CARD) { CARD = Notification.permission == 'granted' ? 'ok' : 'bad'; render(); }
    if (Notification.permission == 'granted') { worker(); chime(sound()); }
    changed(); return cb && cb(state());
  }
  CARD_FROM = from || null;
  if (CARD) { CARD = 'wait'; render(); }
  var settled = false;
  var done = function(p){
    if (settled) return;     // Chrome both calls back and resolves
    settled = true;
    if (p == 'granted') worker();
    if (CARD) { CARD = p == 'granted' ? 'ok' : p == 'denied' ? 'bad' : (CARD_FROM && CARD_FROM.kind ? 'install' : 'first'); render(); }
    if (p == 'granted') chime(sound());
    changed();
    if (cb) cb(state());
  };
  try { var q = Notification.requestPermission(done); if (q && q.then) q.then(done, function(){ done(Notification.permission); }); }
  catch (e) { done(Notification.permission); }
}
var asked = false;
function maybeAsk(){
  if (DEAD || CARD || state() != 'off' || Notification.permission != 'default') return;
  var welcomed = parseInt(store('welcomed'), 10);
  if (isNaN(welcomed)) { CARD = 'first'; CARD_FROM = null; return render(); }
  // An app that rings arrived after the last ask: ask once more, for it.
  for (var i = 0; i < KINDS.length; i++) {
    var k = KINDS[i];
    if (k.rings && k.on && k.since > welcomed && store('asked.'+k.kind) == null) { CARD = 'install'; CARD_FROM = { kind: k }; return render(); }
  }
}
function test(opts){
  unlock();
  var row = { seq: 0, title: 'Test alert', body: 'If you can see this and heard the sound, you’re all set.', app_name: 'Newbound', at: Date.now(), test: true, tag: 'test' };
  chime(sound());
  if (state() == 'on') systemNote({ title: 'Test alert', body: 'If you can see this, alerts work.', tag: 'test', seq: 'test' });
  if (opts && opts.quiet) return;     // Settings shows its own "Test sent"
  TOASTS.push({ id: 'test'+Date.now(), row: row, enter: true });
  var t = TOASTS[TOASTS.length - 1]; t.timer = setTimeout(function(){ fade(t); }, FADE_MS);
  render();
}

// ---------------------------------------------------------------- clicks
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
document.addEventListener('click', function(e){
  if (!(ROOT && ROOT.contains(e.target)) && !(BANNER && BANNER.contains(e.target))) return;
  var x = e.target.closest('[data-nba-x]');
  if (x) { e.preventDefault(); return drop(x.getAttribute('data-nba-x')); }
  var b = e.target.closest('[data-nba]');
  if (b) {
    e.preventDefault();
    var a = b.getAttribute('data-nba');
    if (a == 'notnow') { remember(); CARD = null; render(); }
    else if (a == 'turnon') { remember(); ask(CARD_FROM); }
    else if (a == 'close') { CARD = null; render(); }
    else if (a == 'test') { CARD = null; test(); }
    // Alert settings, page 2 of the bell's panel: here if the page has a
    // bell, else on Applications (it opens the panel from #settings-alerts)
    else if (a == 'howto') { CARD = null; render(); if (!settingsAt(null)) location.href = '../app/index.html#settings-alerts'; }
    return;
  }
  var go = e.target.closest('[data-nba-go]');
  if (go) {
    e.preventDefault();
    var url = go.getAttribute('data-nba-go'), t = go.closest('[data-nba-id]');
    if (t) drop(t.getAttribute('data-nba-id'));
    if ((url = sameSite(url))) location.href = url;
  }
});
function remember(){
  if (CARD_FROM && CARD_FROM.kind) store('asked.'+CARD_FROM.kind.kind, Date.now());
  else store('welcomed', Date.now());
  // Kinds already here count as asked about.
  KINDS.forEach(function(k){ if (k.rings && store('asked.'+k.kind) == null) store('asked.'+k.kind, Date.now()); });
}

// ---------------------------------------------------------------- keeping up with the server
// Events when the websocket is up; a poll too, which also fills any gap
// after the socket was down.
function poll(){
  if (DEAD) return;
  cmd('since', { seq: Math.max(SEQ, 0) }, function(r){
    if (!ok(r)) { if (authErr(r)) stop(); return; }
    var d = r.data || {};
    gets(true);
    // the bell's safety net: a missed ALERTS_CHANGED (removals keep the seq):
    // every poll while the websocket is down, else once a minute
    if (BELLS.length && (d.seq != LIST_SEQ || !sockUp() || ++POLLS % 6 == 0)) list();
    if (SEQ < 0 || d.seq < SEQ) { SEQ = d.seq; return; }   // first poll (or the server's list was reset): start from now
    (d.rows || []).forEach(arrive);
  });
}
// api.js keeps the page's websocket in SOCK while it's open
function sockUp(){ try { return !!(window.SOCK && window.SOCK.readyState == 1); } catch (e) { return true; } }
function stop(){ DEAD = true; clearInterval(window.__nbAlertsPoll); gets(false); }
// Settled: whether this page shows the ask is known (kit gaps). app.ui starts
// a page on app:header only then (3 s at most), so the ask can't push the
// page down under a click.
var SETTLED = false, SETTLERS = [];
function settle(){
  if (SETTLED) return;
  SETTLED = true;
  var q = SETTLERS; SETTLERS = [];
  q.forEach(function(f){ try { f(); } catch (e) {} });
}
function canAsk(){ return supported() && state() == 'off' && Notification.permission == 'default'; }
function start(){
  if (!canAsk()) settle();      // no ask possible: nothing to wait for
  cmd('kinds', {}, function(r){
    if (!ok(r)) { if (authErr(r)) stop(); settle(); return; }
    KINDS = r.data || [];
    gets(true);
    changed();
    away(function(){ maybeAsk(); settle(); });
  });
  // the page's app.ui came after the ask: the ask moves into the spot
  document.addEventListener('nb-ui-ready', function(){ if (CARD) render(); });
  subscribe_event('app', 'ALERT', function(row){ if (SEQ >= 0) arrive(row); });
  subscribe_event('app', 'ALERTS_CHANGED', function(){ if (BELLS.length && GETS) list(); });
  window.addEventListener('storage', function(e){ if (e.key == 'nb.alerts.opened') count(); });
  document.addEventListener('nb-socket', function(e){ if (e.detail && e.detail.state == 'open') poll(); });
  window.__nbAlertsPoll = setInterval(poll, POLL_MS);
  if (navigator.locks && navigator.locks.request)
    navigator.locks.request('nb-alerts-leader', function(){ LEADER = true; return new Promise(function(){}); }).catch(function(){});
  else LEADER = true;
  try { CHAN = new BroadcastChannel('nb-alerts'); CHAN.onmessage = function(e){ var d = e.data || {}; if (d.t == 'here' && d.tab) PEERS[d.tab] = { visible: !!d.visible, claims: d.claims || [], at: Date.now() }; }; } catch (e) {}
  presence(); setInterval(function(){ presence(); checkSound(); }, PRESENCE_MS); checkSound();
  document.addEventListener('visibilitychange', function(){ presence(); if (!document.hidden) { UNREAD = 0; title(); } });
  if (state() == 'on') worker();
}
// While you were away: what came while no tab of this browser was open.
// Where a bell is on the page, the bell's badge says it instead.
function away(cb){
  var seen = parseInt(store('seen'), 10);
  cmd('away', { seq: isNaN(seen) ? 0 : seen }, function(r){
    if (ok(r) && r.data) {
      var d = r.data;
      if (SEQ < 0) SEQ = d.seq;
      var last = parseInt(store('awayshown'), 10);
      if (d.groups && d.groups.length && !(last >= d.seq) && !hasBell()) {
        store('awayshown', d.seq);
        var first = d.groups.reduce(function(m, g){ return Math.min(m, g.at || m); }, Date.now());
        toast({ seq: 'away', groups: d.groups, level: 'info', since_at: first });
      }
      store('seen', d.seq);
    }
    if (cb) cb();
  });
}

// ---------------------------------------------------------------- the bell
// mountBell(box) draws it at the end of a bar's right side (app:header,
// Peers' plate): the line, the button and its badge. This keeps them shown or
// hidden, the badge counted, and the panel.
function hasBell(){ return !!document.querySelector('[data-nb-bell]'); }
function gets(on){
  if (GETS === on) return;
  GETS = on;
  paint();
  if (on && BELLS.length) list();
}
function opened(){ var v = parseInt(store('opened'), 10); return isNaN(v) ? 0 : v; }
function list(){
  clearTimeout(LIST_T);
  LIST_T = setTimeout(function(){     // one fetch for a burst of changes
    var n = ++LIST_N;      // answers can cross: only the last asked counts
    cmd('list', {}, function(r){
      if (n != LIST_N) return;
      if (!ok(r)) { if (authErr(r)) stop(); return; }
      var d = r.data || {};
      // what this page read or removed and the server hasn't echoed yet stays so
      var was = JSON.stringify(ROWS);
      ROWS = (d.rows || []).filter(function(x){ return !DROPPED[x.seq]; });
      ROWS.forEach(function(x){ if (READS[x.seq]) x.read = true; if (x.app) NAMES[x.app] = { name: x.app_name || x.app, img: x.img || '' }; });
      LIST_SEQ = d.seq;
      gets(true);
      if (PANEL && PANEL.page == 'list') markOpened(); else count();    // what arrives while the list is open is seen
      if (JSON.stringify(ROWS) != was) draw();  // a redraw mid-click would eat the click
    });
  }, 150);
}
function count(){
  var o = opened();
  NEW = kept().filter(function(r){ return r.seq > o; }).length;
  paint();
}
function paint(){
  var show = GETS === true;
  BELLS.forEach(function(b){
    b.btn.hidden = !show;
    if (b.sep) b.sep.hidden = !show;
    var label = NEW ? 'Alerts, '+NEW+' new' : 'Alerts';
    b.btn.setAttribute('aria-label', label);
    b.btn.title = label;
    var badge = b.btn.querySelector('[data-nb-badge]');
    if (badge) { badge.hidden = !NEW; badge.textContent = NEW > 9 ? '9+' : NEW ? String(NEW) : ''; }
    b.btn.classList.toggle('nb-hdr-has-badge', !!NEW);
  });
  if (!show && PANEL) closePanel(false);
}
// Opening a bell clears its badge in every tab of this browser; what it
// showed won't come back as "While you were away" either.
function markOpened(){
  var s = Math.max(LIST_SEQ, SEQ, opened());
  if (s > opened()) store('opened', s);
  var seen = parseInt(store('seen'), 10);
  if (isNaN(seen) || seen < s) store('seen', s);
  count();
}
function bellOf(btn){ for (var i = 0; i < BELLS.length; i++) if (BELLS[i].btn == btn) return BELLS[i]; return null; }
function attach(btn, opts){
  if (!btn || bellOf(btn)) return;
  opts = opts || {};
  // A browser that never opened a bell starts from what its pop-ups showed.
  if (store('opened') == null) { var s0 = parseInt(SEEN0, 10); store('opened', isNaN(s0) ? 0 : s0); }
  var b = { btn: btn, sep: opts.sep || null, under: opts.under || null, onToggle: opts.onToggle || null };
  BELLS.push(b);
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');
  btn.addEventListener('click', function(e){
    e.preventDefault();
    if (PANEL && PANEL.anchor == btn) closePanel(true);
    else openPanel(btn, 'list');
  });
  paint();
  if (GETS) list();
}
// The bell's markup, appended to `box`: a 1 × 20 px line, then the button
// with its badge, hidden until this session is known to get alerts.
// opts.under: the bar its panel opens under, right edges lined up (Peers'
// plate); by default the header (or an old title bar) and the button's
// right edge. opts.onToggle(open). Returns the button.
function mount(box, opts){
  if (!box) return null;
  opts = opts || {};
  for (var i = 0; i < BELLS.length; i++) if (BELLS[i].btn.parentNode == box) return BELLS[i].btn;
  var sep = document.createElement('span');
  sep.className = 'nb-hdr-vsep';
  sep.setAttribute('aria-hidden', 'true');
  sep.hidden = true;
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nb-hdr-bell';
  btn.setAttribute('data-nb-bell', '');
  btn.setAttribute('aria-label', 'Alerts');
  btn.title = 'Alerts';
  btn.hidden = true;
  btn.innerHTML = img(IMG.bell) + '<span class="nb-hdr-badge" data-nb-badge hidden></span>';
  box.appendChild(sep);
  box.appendChild(btn);
  attach(btn, { sep: sep, under: opts.under, onToggle: opts.onToggle });
  if (CARD) render();     // a header just arrived: the ask moves into it as a banner
  return btn;
}

// The panel (§X.12): a popover under the bell, right edges lined up, 380 px
// wide and min(560px, 100% − 64px) high on both pages; on phones a sheet
// from the bottom over a scrim. One open at a time. Page 1 is the list of
// kept alerts (app.alerts list); page 2 is Alert settings (⚙ there, ← back).
// Read is per device (stored on the row). Removing waits 6 s for Undo, then
// calls remove; leaving the page sends it at once.
// Phone or not is app.ui's call (its one 760 px breakpoint, DESIGN.md §X.15);
// until app.ui has loaded on this page, place the panel as on a wide window.
var PHONE = { matches: false };
var ICONS = '../app/asset/app/icons/';
var IMG = { close: ICONS+'ui/dark/close.svg', settings: ICONS+'ui/dark/settings.svg', check: ICONS+'ui/dark/check.svg', back: ICONS+'ui/dark/arrow-left.svg', bell: ICONS+'ui/dark/bell.svg', app: ICONS+'application.svg',
  play: ICONS+'ui/dark/play.svg', info: ICONS+'ui/dark/info.svg' };
var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
var FILTER = 'all', UNDO = null, NAMES = {}, READS = {}, DROPPED = {}, KEYED = false, TICK = null, SCRIM = null, CUR = null;
function img(src){ return '<img src="'+esc(src)+'" alt="">'; }
// an app's picture as this person sees it (Change icon, Applications home: app.ui's ui.home)
function appImg(app, src){ var u = document.body.ui; return u && u.home && app ? u.home.iconOf(app, src) : src; }
// In a look made from Half-Light an app's icon is drawn without its tile, as
// HL-Design draws it (and as app.ui's header does, kit 14): the glyph from
// app.ui's ui.room.glyph, once this page has it. Graphite (the flat sheet is
// on the page) asks nothing and keeps the icon as it is.
var GLYPHS = {}, GLYPH_REDRAW = null;
function face(src){
  var u = document.body.ui;
  if (!src || !u || !u.room || !u.room.glyph || document.getElementById('nb-flat-css')) return src;
  if (GLYPHS[src] === undefined) {
    GLYPHS[src] = null;
    u.room.glyph(src, function(v){
      var m = v && /^url\("(.*)"\)$/.exec(v);
      GLYPHS[src] = m ? m[1] : '';
      if (m && !GLYPH_REDRAW) GLYPH_REDRAW = setTimeout(function(){ GLYPH_REDRAW = null; redrawIcons(); }, 0);
    });
  }
  return GLYPHS[src] || src;
}
function redrawIcons(){ try { if (PANEL && PANEL.el && PANEL.el.isConnected) draw(); } catch (x) {} if (TOASTS.length) render(); }
// a look changed in this tab (Themes, a weak device's Graphite): the icons follow
document.addEventListener('nb-theme', function(){ setTimeout(redrawIcons, 0); });
document.addEventListener('nb-home', function(){ try { draw(); } catch (x) {} });
// Half-Light's glass on the bell's buttons has a light under the pointer
// (HL-Design's glass): it follows the pointer across the button. Graphite
// draws no light, so it asks nothing.
document.addEventListener('pointermove', function(e){
  if (e.pointerType == 'touch' || document.getElementById('nb-flat-css')) return;
  var b = e.target && e.target.closest && e.target.closest('.nba-q, .nba-ib, .nba-bb, .nba-btn, .nba-icon');
  if (!b) return;
  var r = b.getBoundingClientRect();
  b.style.setProperty('--nb-px', Math.round(e.clientX - r.left) + 'px');
  b.style.setProperty('--nb-py', Math.round(e.clientY - r.top) + 'px');
}, { passive: true });
function gone(seq){ return !!(DROPPED[seq] || (UNDO && UNDO.seqs.indexOf(seq) != -1)); }
function kept(){ return ROWS.filter(function(r){ return !gone(r.seq); }); }
function shown(){ return kept().filter(function(r){ return FILTER == 'all' || r.app == FILTER; }); }
function rowOf(seq){ for (var i = 0; i < ROWS.length; i++) if (ROWS[i].seq == seq) return ROWS[i]; return null; }
function sameDay(a, b){ return a.getFullYear() == b.getFullYear() && a.getMonth() == b.getMonth() && a.getDate() == b.getDate(); }
function today(t){ return sameDay(new Date(t || 0), new Date()); }
// "now", "12 min ago", "3 h ago" today; "Dec 19" before (local time)
function ago(t){
  var d = new Date(t || 0), now = new Date(), s = (now - d) / 1000;
  if (sameDay(d, now)) return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60)+' min ago' : Math.floor(s / 3600)+' h ago';
  return MONTHS[d.getMonth()]+' '+d.getDate()+(d.getFullYear() != now.getFullYear() ? ', '+d.getFullYear() : '');
}
// what a screen reader says for a row: the app first (sighted people see its icon)
function label(r){ return [r.app_name, r.title, r.body, ago(r.at), r.read ? '' : 'Not read'].filter(function(x){ return x; }).join('. '); }
// The apps that have alerts, A–Z by name (the chosen one stays while it's empty).
function apps(){
  var m = {}, out = [];
  kept().forEach(function(r){ if (r.app && !m[r.app]) { m[r.app] = 1; out.push(r.app); } });
  if (FILTER != 'all' && !m[FILTER] && NAMES[FILTER]) out.push(FILTER);
  return out.sort(function(a, b){ return NAMES[a].name.localeCompare(NAMES[b].name); });
}
// A command that must reach the server even when the page is going away.
function send(name, args, cb){
  if (cb === true && IDS && IDS[name] && window.fetch) {
    try {
      var sid = typeof getSessionId == 'function' ? getSessionId() : '';
      fetch('../app/exec', { method: 'POST', keepalive: true, credentials: 'same-origin',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'lib=app&id='+encodeURIComponent(IDS[name])+'&args='+encodeURIComponent(JSON.stringify(args))+(sid ? '&sessionid='+encodeURIComponent(sid) : '') });
      return;
    } catch (e) {}
  }
  cmd(name, args, typeof cb == 'function' ? cb : null);
}

function titleRow(){
  if (PANEL.page == 'settings')
    return '<div class="nba-pop-h nba-pop-h2">'
      + '<button type="button" class="nba-ib" data-nba-a="back" data-k="p:back" aria-label="Back to alerts" title="Back to alerts">'+img(IMG.back)+'</button>'
      + '<h2 class="nba-pop-t" id="nba-pop-t">Alert settings</h2>'
      + '<button type="button" class="nba-ib" data-nba-a="close" data-k="p:close" aria-label="Close" title="Close">'+img(IMG.close)+'</button></div>';
  var unread = shown().some(function(r){ return !r.read; });
  return '<div class="nba-pop-h"><h2 class="nba-pop-t" id="nba-pop-t">Alerts</h2>'
    + '<button type="button" class="nba-q nba-mark" data-nba-a="markall" data-k="p:markall"'+(unread ? '' : ' disabled')+'>Mark all read</button>'
    + '<button type="button" class="nba-ib nba-gear" data-nba-a="settings" data-k="p:settings" aria-label="Alert settings" title="Alert settings">'+img(IMG.settings)+'<span class="nba-gl" aria-hidden="true">\u2699</span></button>'
    + '<button type="button" class="nba-ib" data-nba-a="close" data-k="p:close" aria-label="Close" title="Close">'+img(IMG.close)+'</button></div>';
}
function filterRow(){
  var list = apps();
  if (!list.length) return '';
  var chip = function(k, inner, name){
    return '<button type="button" class="nba-chip'+(FILTER == k ? ' on' : '')+'" data-nba-a="filter" data-app="'+esc(k)+'" data-k="f:'+esc(k)+'" aria-pressed="'+(FILTER == k)+'" aria-label="'+esc(name)+'" title="'+esc(name)+'">'+inner+'</button>';
  };
  return '<div class="nba-bar"><div class="nba-chips" role="group" aria-label="Show alerts from">'
    + chip('all', 'All', 'All apps')
    + list.map(function(a){ return chip(a, img(face(appImg(a, NAMES[a].img || IMG.app))), NAMES[a].name); }).join('')
    + '</div><button type="button" class="nba-q nba-clear" data-nba-a="clear" data-k="p:clear"'+(shown().length ? '' : ' disabled')+'>'+(FILTER == 'all' ? 'Clear all' : 'Clear these')+'</button></div>';
}
function listBody(){
  if (!kept().length)
    return '<div class="nba-empty">'+img(IMG.bell)+'<div class="nba-eh">No alerts</div><div class="nba-help">When something needs you, it shows up here. Choose which apps can alert you in Alert settings, above.</div></div>';
  var list = shown();
  if (!list.length)
    return '<div class="nba-empty"><div class="nba-eh">No '+esc(NAMES[FILTER] ? NAMES[FILTER].name : FILTER)+' alerts</div><div class="nba-help">Pick All to see the rest.</div></div>';
  var groups = [['today', 'Today', list.filter(function(r){ return today(r.at); })], ['earlier', 'Earlier', list.filter(function(r){ return !today(r.at); })]];
  // One Tab stop for the list (the row the keyboard was last on, else the
  // first); ↑ ↓ Home End move between rows, Tab reaches that row's ✓ ✕.
  var order = groups[0][2].concat(groups[1][2]), cur = order[0].seq;
  for (var i = 0; i < order.length; i++) if (order[i].seq == CUR) cur = CUR;
  var ti = function(r){ return r.seq == cur ? '' : ' tabindex="-1"'; };
  return '<div class="nba-scroll">' + groups.filter(function(g){ return g[2].length; }).map(function(g){
    return '<div class="nba-g" id="nba-g-'+g[0]+'">'+g[1]+'</div><div role="list" aria-labelledby="nba-g-'+g[0]+'">' + g[2].map(function(r){
      return '<div class="nba-row'+(r.read ? ' read' : '')+'" role="listitem" tabindex="'+(r.seq == cur ? 0 : -1)+'" data-nba-seq="'+r.seq+'" data-k="row:'+r.seq+'" aria-label="'+esc(label(r))+'"'+failAttr(r)+'>'
        + img(face(appImg(r.app, r.img || IMG.app)))
        + '<div class="nba-txt"><div class="nba-l1"><span class="nba-t">'+esc(r.title)+'</span><span class="nba-tm" data-at="'+(r.at || 0)+'">'+esc(ago(r.at))+'</span></div>'
        + '<div class="nba-l2"><span class="nba-b">'+esc(r.body)+'</span><span class="nba-dot"></span></div></div>'
        + '<div class="nba-racts">'
        + (r.read ? '' : '<button type="button" class="nba-ib nba-sm nba-rd" data-nba-a="read" data-seq="'+r.seq+'" data-k="read:'+r.seq+'"'+ti(r)+' aria-label="Mark read" title="Mark read">'+img(IMG.check)+'</button>')
        + '<button type="button" class="nba-ib nba-sm" data-nba-a="rm" data-seq="'+r.seq+'" data-k="rm:'+r.seq+'"'+ti(r)+' aria-label="Remove" title="Remove">'+img(IMG.close)+'</button></div></div>';
    }).join('') + '</div>';
  }).join('') + '</div>';
}
function undoStrip(){
  return UNDO ? '<div class="nba-undo" role="status"><span>'+esc(UNDO.text)+'</span><button type="button" class="nba-q nba-undo-b" data-nba-a="undo" data-k="p:undo">Undo</button></div>' : '';
}

// Page 2, Alert settings. This browser: notifications (the browser's
// permission plus "Turn off here") and the sound; these live in localStorage.
// Alert me about: one switch per kind, for every browser on this device
// (app.alerts set_kind; a kind that's off reaches neither pop-ups nor the
// list). Fix-it steps and what a change does are always on screen; help and
// the setting keys sit in ⓘ buttons, shown with Show details (DESIGN.md
// §X.13, app.ui draws their popovers).
var BNAMES = { chrome: 'Chrome', edge: 'Edge', firefox: 'Firefox', safari: 'Safari' };
var TESTED = false, UTAB = null, SET_HTML = '';
function steps(b, host){
  return {
    chrome: ['Click the icon at the left end of the address bar (next to <b>'+host+'</b>).', 'Set <b>Notifications</b> to <b>Allow</b>.', 'Reload the page, then press <b>Check again</b>.'],
    edge: ['Click the lock at the left end of the address bar.', 'Choose <b>Permissions for this site</b> and set <b>Notifications</b> to <b>Allow</b>.', 'Reload the page, then press <b>Check again</b>.'],
    firefox: ['Click the icon with a line through it at the left end of the address bar.', 'Next to <b>Send notifications</b>, click <b>×</b> to clear “Blocked”.', 'Reload the page and switch <b>Notifications</b> on; Firefox asks again.'],
    safari: ['Open <b>Safari → Settings → Websites</b>.', 'Click <b>Notifications</b>, find <b>'+host.split(':')[0]+'</b> and set it to <b>Allow</b>.', 'Come back here and press <b>Check again</b>.']
  }[b];
}
// An ⓘ (DESIGN.md §X.13): name, 1–3 plain lines, technical details with
// Copy. Written by hand so it doesn't wait for app.ui; app.ui opens it.
function info(name, text, details, k){
  return '<button type="button" class="nb-info" aria-label="About '+esc(name)+'" aria-haspopup="dialog" aria-expanded="false" data-k="'+esc(k)+'"'
    + ' data-info="'+esc(JSON.stringify({ name: name, text: text, details: details }))+'">'+img(IMG.info)+'</button>';
}
function sw(on, attrs, label){
  return '<button type="button" class="nba-sw" role="switch" aria-checked="'+(on ? 'true' : 'false')+'" aria-label="'+esc(label)+'" '+attrs+'><i aria-hidden="true"></i></button>';
}
function settingsBody(){
  var st = state(), b = browser(), host = esc(location.host), on = st == 'on';
  var granted = window.Notification && Notification.permission == 'granted';
  var box = '', good = false;
  if (on && TESTED) { good = true;
    box = '<b>Test sent.</b> You should hear a chime and see a notification in a corner of your screen. Nothing? Turn off Do Not Disturb (Focus on a Mac) and check that '+BNAMES[b]+' may show notifications in your computer’s settings.'
      + ' Windows: Settings → System → Notifications. Mac: System Settings → Notifications. Linux: Settings → Notifications.'; }
  else if (st == 'off') box = '<b>Off here:</b> no notifications from this browser. Open Newbound pages still pop up alerts, and this list still fills.'
      + (granted ? ' Your browser still allows Newbound; switch Notifications on and it shows them again.' : '');
  else if (st == 'blocked') {
    var t = UTAB || b;
    box = '<b>Blocked by '+BNAMES[b]+'.</b> Newbound can’t ask again; you unblock it in the browser.'
      + '<div class="nba-tabs" role="tablist" aria-label="Your browser">' + Object.keys(BNAMES).map(function(k){
          return '<button type="button" role="tab" id="nba-tab-'+k+'" aria-controls="nba-steps" aria-selected="'+(k == t)+'" data-nba-a="tab" data-b="'+k+'" data-k="tab:'+k+'">'+BNAMES[k]+'</button>'; }).join('') + '</div>'
      + '<div id="nba-steps" role="tabpanel" aria-labelledby="nba-tab-'+t+'"><b>To unblock in '+BNAMES[t]+'</b><ol>' + steps(t, host).map(function(x){ return '<li>'+x+'</li>'; }).join('') + '</ol></div>';
  }
  else if (st == 'na') box = '<b>Not available on this address.</b> Browsers allow notifications only on <b>localhost</b> or <b>https</b>, and this page is plain http. Two ways to get them: open Newbound on the computer it runs on (localhost), or open this device’s <b>Secure address</b>, if it has one (Applications ⚙ → Secure address). Here, calls and messages still pop up while the page is open, with sound once you’ve clicked it.';
  var act = on ? '<button type="button" class="nba-q nba-test" data-nba-a="test" data-k="s:test">Test</button>'
    : st == 'blocked' ? '<button type="button" class="nba-q nba-test" data-nba-a="recheck" data-k="s:recheck">Check again</button>' : '';
  var snd = sound(), vol = volume(), mute = snd == 'none' ? ' disabled' : '';
  var opt = function(v, t){ return '<option value="'+v+'"'+(snd == v ? ' selected' : '')+'>'+t+'</option>'; };
  var kinds = KINDS.length ? '<div role="group" aria-labelledby="nba-g-kinds">' + KINDS.map(function(k){
      return '<label class="nba-kind'+(k.on ? '' : ' nba-off')+'" title="'+esc(k.app_name)+'">'+img(face(appImg(k.app, k.img || IMG.app)))+'<span class="nba-kw">'+esc(k.what)+'</span>'
        + sw(k.on, 'data-nba-a="kind" data-kind="'+esc(k.kind)+'" data-k="k:'+esc(k.kind)+'"', k.app_name+': '+k.what) + '</label>';
    }).join('') + '</div>'
    : '<div class="nba-help nba-shelp">No installed app sends alerts yet.</div>';
  return '<div class="nba-g">This browser</div>'
    + '<div class="nba-srow"><div class="nba-st"><span class="nba-sn">Notifications'
    +   info('Notifications', ['A pop-up and a sound from this browser when an app alerts you, even behind other windows.',
          'Browsers allow them only on localhost or https. A machine with no screen, like a Raspberry Pi, gets them through its Secure address.'],
          [{ title: 'Setting key', value: 'nb.alerts.off' }, { title: 'This address', value: location.host }], 's:info-notif')
    + '</span><span class="nba-where">'+BNAMES[b]+' · '+host+'</span></div>' + act
    + sw(on, 'data-nba-a="notif" data-k="s:notif"'+(st == 'blocked' || st == 'na' ? ' disabled' : '')+(box ? ' aria-describedby="nba-sbox"' : ''), 'Notifications in this browser') + '</div>'
    + (box ? '<div class="nba-box'+(good ? ' nba-good' : '')+'" id="nba-sbox" role="status">'+box+'</div>' : '')
    + '<div class="nba-srow nba-one"><span class="nba-sn">Sound'
    +   info('Sound', 'Browsers keep a page silent until you click it once; until then, the notification’s own sound covers it.',
          [{ title: 'Setting key, sound', value: 'nb.alerts.sound' }, { title: 'Setting key, volume', value: 'nb.alerts.volume' }], 's:info-sound')
    + '</span><div class="nba-sound'+(mute ? ' nba-mute' : '')+'">'
    +   '<select class="nba-in" data-nba-in="sound" data-k="s:snd" aria-label="Alert sound">'+opt('chime', 'Chime')+opt('soft', 'Soft')+opt('none', 'No sound')+'</select>'
    +   '<svg class="nba-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>' // design-ok: HL-Design's select ⌄ (1.8 px at 12 px), a field's arrow, not an icon
    +   '<input type="range" min="0" max="100" step="5" value="'+vol+'" data-nba-in="volume" data-k="s:vol" aria-label="Alert volume" aria-valuetext="'+vol+'%" style="--nba-p:'+(vol / 100)+'"'+mute+'>'
    +   '<output aria-hidden="true">'+vol+'%</output>'
    +   '<button type="button" class="nba-ib nba-sm nba-play" data-nba-a="play" data-k="s:play" aria-label="Play the sound" title="Play it"'+mute+'>'+img(IMG.play)+'</button></div></div>'
    + '<div class="nba-help nba-shelp">Both are for this browser only. Calls ring at this volume.</div>'
    + '<div class="nba-g" id="nba-g-kinds">Alert me about</div>'
    + '<div class="nba-help nba-shelp">Every browser on this device. Off: no pop-up, and nothing in the list.</div>'
    + kinds
    + '<div class="nba-note">'+img(IMG.info)+'<span>Alerts reach you while a Newbound tab is open in this browser. With the browser closed, nothing can alert you.</span></div>';
}
// Opening page 2 starts it fresh, with the kinds as the server has them now
// (another browser may have switched one).
function toSettings(){
  TESTED = false; UTAB = null;
  cmd('kinds', {}, function(r){
    if (!ok(r)) return;
    var was = JSON.stringify(KINDS);
    KINDS = r.data || [];
    if (JSON.stringify(KINDS) != was) changed();
  });
}
function flipKind(k){
  var x = kind(k); if (!x) return;
  var on = !x.on;
  x.on = on; changed();
  cmd('set_kind', { kind: k, on: on }, function(r){ if (!ok(r)) { x.on = !on; changed(); } });
}
// Draws the open page, keeping the scroll and where the keyboard was.
function draw(want){
  if (!PANEL) return;
  var el = PANEL.el, a = document.activeElement, inside = a && a != el && el.contains(a);
  var key = want || (inside ? a.getAttribute('data-k') : null);
  var order = [].map.call(el.querySelectorAll('.nba-row'), function(x){ return +x.getAttribute('data-nba-seq'); });
  var sc = el.querySelector('.nba-scroll'), top = sc ? sc.scrollTop : 0;
  var ch = el.querySelector('.nba-chips'), left = ch ? ch.scrollLeft : 0;
  if (!kept().length) FILTER = 'all';
  var same = PANEL.drawn == PANEL.page;      // a page change starts at the top
  if (PANEL.page == 'settings') {
    var h = titleRow() + '<div class="nba-scroll nba-set">' + settingsBody() + '</div>';
    if (same && h == SET_HTML && !want) return;      // nothing changed: keep the DOM (a drag, an open select)
    SET_HTML = h;
  }
  el.setAttribute('data-page', PANEL.page);
  PANEL.drawn = PANEL.page;
  el.innerHTML = PANEL.page == 'settings' ? h : titleRow() + filterRow() + listBody() + undoStrip();
  if ((sc = el.querySelector('.nba-scroll')) && same) sc.scrollTop = top;
  if ((ch = el.querySelector('.nba-chips'))) { ch.scrollLeft = left; over(ch); }
  if (inside || want) refocus(key, order);
}
// the chips fade at the right while more of them are hidden there
function over(ch){
  if (!ch.__nba) { ch.__nba = true; ch.addEventListener('scroll', function(){ over(ch); }, { passive: true }); }
  ch.classList.toggle('nba-over', ch.scrollLeft + ch.clientWidth < ch.scrollWidth - 1);
}
function usable(x){ return x && !x.disabled && x.offsetParent !== null ? x : null; }
function refocus(key, order){
  var el = PANEL.el, q = function(k){ return usable(el.querySelector('[data-k="'+k+'"]')); };
  var t = key && q(key);
  if (!t && KEYED) {
    var m = /^(row|read|rm):(\d+)$/.exec(key || '');
    if (m && m[1] == 'read') t = q('row:'+m[2]);            // the ✓ went with the dot
    if (!t && m) {                                          // the row went: its neighbour
      var i = order.indexOf(+m[2]);
      for (var j = i + 1; !t && i != -1 && j < order.length; j++) t = q('row:'+order[j]);
      for (j = i - 1; !t && j >= 0; j--) t = q('row:'+order[j]);
    }
    t = t || q('p:undo') || usable(el.querySelector('.nba-row')) || q('p:close');
  }
  // page 2: a control that went (Test, Check again) or got disabled (the
  // switch, once the browser blocks) hands the focus to the one that's there now
  if (!t && key && PANEL.page == 'settings') t = q('s:notif') || q('s:recheck') || q('s:test') || q('p:back');
  (t || el).focus({ preventScroll: !t || !/^row:/.test(t.getAttribute('data-k') || '') });
}
function start1(){
  var el = PANEL.el, t = PANEL.page == 'settings' ? el.querySelector('[data-k="p:back"]') : (el.querySelector('.nba-row') || el.querySelector('[data-k="p:close"]'));
  (t || el).focus();
}

// An error alert not read yet is a failure (kit 12, data-nb-fail): its key is
// the alert itself. Reading, opening or removing it is seeing it (ui.seen),
// so the person's other pages and browsers stop showing it as new.
function failKey(r){ return 'alert/' + r.kind + '/' + r.seq; }
function failAttr(r){ return r.level == 'error' && !r.read ? ' data-nb-fail="'+esc(failKey(r))+'"' : ''; }
function seeRows(seqs){
  var ui = document.body.ui, k = seqs.map(rowOf).filter(function(r){ return r && r.level == 'error'; }).map(failKey);
  if (k.length && ui && ui.seen) ui.seen.mark(k);
}
// what the buttons do
function markRead(seqs){
  seqs = seqs.filter(function(s){ var r = rowOf(s); return r && !r.read; });
  if (!seqs.length) return;
  seeRows(seqs);
  seqs.forEach(function(s){ READS[s] = true; rowOf(s).read = true; });
  send('read', { seqs: seqs });
  draw();
}
function openRow(seq){
  var r = rowOf(seq); if (!r) return;
  var url = sameSite(r.url);
  if (!url) return markRead([seq]);
  if (!r.read) { seeRows([seq]); READS[seq] = true; r.read = true; send('read', { seqs: [seq] }, true); }
  closePanel(false);
  location.href = url;
}
function removeRows(seqs, text, want){
  if (!seqs.length) return;
  seeRows(seqs);
  commit();                                    // a second removal sends the first now
  UNDO = { seqs: seqs, text: text, t: setTimeout(function(){ commit(); }, 6000) };
  count();
  draw(want);
}
function commit(leaving){
  if (!UNDO) return;
  var u = UNDO;
  UNDO = null;
  clearTimeout(u.t);
  u.seqs.forEach(function(s){ DROPPED[s] = true; });
  send('remove', { seqs: u.seqs, app: null }, leaving ? true : function(r){
    if (ok(r)) return;
    u.seqs.forEach(function(s){ delete DROPPED[s]; });   // not removed: show them again
    count(); draw();
  });
  count();
  draw();
}
function undo(){
  if (!UNDO) return;
  var first = UNDO.seqs[0];
  clearTimeout(UNDO.t);
  UNDO = null;
  count();
  draw(KEYED ? 'row:'+first : null);
}
window.addEventListener('pagehide', function(){ commit(true); });

function act(b){
  var a = b.getAttribute('data-nba-a'), seq = +b.getAttribute('data-seq');
  if (a == 'close') return closePanel(true);
  if (a == 'settings' || a == 'back') {
    PANEL.page = a == 'back' ? 'list' : 'settings';
    if (a == 'back') markOpened(); else toSettings();
    draw(); return focusPage(a == 'back' ? 'p:settings' : 'p:back');
  }
  // page 2
  if (a == 'notif') {
    if (state() == 'on') { TESTED = false; store('off', '1'); changed(); }
    else if (state() == 'off') ask(null, function(){ draw(); });     // from the click: the browser may ask
    return draw();
  }
  if (a == 'test') { TESTED = true; test({ quiet: true }); return draw(); }
  if (a == 'recheck') { changed(); return draw(); }
  if (a == 'tab') { UTAB = b.getAttribute('data-b'); return draw(); }
  if (a == 'play') { unlock(); return chime(sound()); }
  if (a == 'kind') return flipKind(b.getAttribute('data-kind'));
  if (a == 'filter') { FILTER = b.getAttribute('data-app') || 'all'; return draw(); }
  if (a == 'markall') return markRead(shown().map(function(r){ return r.seq; }));
  if (a == 'clear') { var s = shown().map(function(r){ return r.seq; }); return removeRows(s, 'Cleared '+s.length+' alert'+(s.length == 1 ? '' : 's'), KEYED ? 'p:undo' : null); }
  if (a == 'undo') return undo();
  if (a == 'read') return markRead([seq]);
  if (a == 'rm') return removeRows([seq], 'Removed 1 alert');
}
function focusPage(k){ var t = PANEL && PANEL.el.querySelector('[data-k="'+k+'"]'); if (t) t.focus(); }
function onClick(e){
  var b = e.target.closest('[data-nba-a]');
  if (b) { e.preventDefault(); if (!b.disabled) act(b); return; }
  var row = e.target.closest('.nba-row');
  if (row) openRow(+row.getAttribute('data-nba-seq'));
}
// Sound and volume, this browser. The volume is saved as it moves but the
// page redraws only when it's let go, so the drag isn't cut short.
function onInput(e){
  var t = e.target, w = t.getAttribute && t.getAttribute('data-nba-in');
  if (w != 'volume') return;
  store('volume', Math.round(Math.max(0, Math.min(100, +t.value))));
  t.setAttribute('aria-valuetext', t.value+'%');
  t.style.setProperty('--nba-p', t.value / 100); // how far the slider's track is filled (Half-Light draws it)
  if (t.nextElementSibling) t.nextElementSibling.textContent = t.value+'%';
}
function onChange(e){
  var t = e.target, w = t.getAttribute && t.getAttribute('data-nba-in');
  if (!w) return;
  if (w == 'sound') store('sound', t.value == 'soft' || t.value == 'none' ? t.value : 'chime');
  else onInput(e);
  changed();
  unlock(); chime(sound());
}
// The rows' Tab stop follows the keyboard.
function setCur(row){
  CUR = +row.getAttribute('data-nba-seq');
  [].forEach.call(PANEL.el.querySelectorAll('.nba-row'), function(x){
    var t = x == row ? 0 : -1;
    x.tabIndex = t;
    [].forEach.call(x.querySelectorAll('button'), function(y){ if (t) y.tabIndex = -1; else y.removeAttribute('tabindex'); });
  });
}
function focusables(root){
  return [].filter.call(root.querySelectorAll('a[href],button,input,select,textarea,[tabindex]'), function(x){
    return x.tabIndex >= 0 && !x.disabled && x.offsetParent !== null;
  });
}
// The panel sits at the end of the page but belongs right after its button:
// Tab past its end goes on to what follows the button (and closes it),
// Shift+Tab before its start goes back to the button (it stays open).
function tabOut(e){
  var el = PANEL.el, f = focusables(el), a = document.activeElement;
  if (e.shiftKey && (a == el || a == f[0])) { e.preventDefault(); PANEL.anchor.focus(); return true; }
  if (!e.shiftKey && f.length && a == f[f.length - 1]) {
    e.preventDefault();
    var anchor = PANEL.anchor, page = focusables(document.body).filter(function(x){ return !el.contains(x); });
    var next = page[page.indexOf(anchor) + 1];
    closePanel(!next);
    if (next) next.focus();
    return true;
  }
  return false;
}
function onKey(e){
  if (e.key == 'Tab' && tabOut(e)) return;
  var row = e.target.classList && e.target.classList.contains('nba-row') ? e.target : null;
  if (!row) return;
  var seq = +row.getAttribute('data-nba-seq');
  if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); openRow(seq); }
  else if (e.key == 'Delete' || e.key == 'Backspace') { e.preventDefault(); removeRows([seq], 'Removed 1 alert'); }
  else if (e.key == 'ArrowDown' || e.key == 'ArrowUp' || e.key == 'Home' || e.key == 'End') {
    var all = [].slice.call(PANEL.el.querySelectorAll('.nba-row'));
    var i = e.key == 'Home' ? 0 : e.key == 'End' ? all.length - 1 : all.indexOf(row) + (e.key == 'ArrowDown' ? 1 : -1);
    if (all[i]) { e.preventDefault(); all[i].focus(); }
  }
}
document.addEventListener('keydown', function(){ KEYED = true; }, true);
document.addEventListener('pointerdown', function(){ KEYED = false; }, true);
function tick(){
  if (!PANEL) return;
  [].forEach.call(PANEL.el.querySelectorAll('.nba-tm[data-at]'), function(x){
    var r = rowOf(+x.closest('.nba-row').getAttribute('data-nba-seq'));
    x.textContent = ago(+x.getAttribute('data-at'));
    if (r) x.closest('.nba-row').setAttribute('aria-label', label(r));
  });
}

function openPanel(btn, page){
  if (GETS !== true || !btn) return false;
  page = page == 'settings' ? 'settings' : 'list';
  if (PANEL && PANEL.anchor != btn) closePanel(false);
  var fresh = !PANEL, turned = PANEL && PANEL.page != page;
  if (fresh) {
    var el = document.createElement('div');
    el.className = 'nba-pop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-labelledby', 'nba-pop-t');
    el.tabIndex = -1;
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    el.addEventListener('input', onInput);
    el.addEventListener('change', onChange);
    // a row shows ✓ ✕ where the keyboard is, not where a click put the focus
    el.addEventListener('focusin', function(e){ var r = e.target.closest('.nba-row'); if (r) { r.classList.toggle('nba-kf', KEYED || e.target.matches(':focus-visible')); if (r.tabIndex != 0) setCur(r); } });
    el.addEventListener('focusout', function(e){ var r = e.target.closest('.nba-row'); if (r && !r.contains(e.relatedTarget)) r.classList.remove('nba-kf'); });
    if (SCRIM) SCRIM.remove();
    SCRIM = document.createElement('div');
    SCRIM.className = 'nba-scrim';
    SCRIM.addEventListener('mousedown', function(e){ e.preventDefault(); });   // keeps the focus on the bell
    document.body.appendChild(SCRIM);
    document.body.appendChild(el);
    PANEL = { el: el, anchor: btn, page: page, drawn: null };
    place();
    var b = bellOf(btn);
    if (b) btn.setAttribute('aria-expanded', 'true');     // another anchor (Applications' ⚙) isn't the panel's button
    if (b && b.onToggle) try { b.onToggle(true); } catch (e) {}
    TICK = setInterval(tick, 30000);
  }
  PANEL.page = page;
  if (page == 'list') markOpened();             // the badge clears when the list is seen
  else if (fresh || turned) toSettings();
  draw();
  if (fresh || turned) start1();
  return true;
}
// Alert settings on the page's bell if it has one, else under `at`.
// This app's Alerts row opens Alert settings at that app's first kind: it
// comes into view and gets the focus (none: the page opens as usual)
var WANT_APP = null;
function wantApp(){
  if (!WANT_APP || !PANEL || PANEL.page != 'settings') return null;
  var k = KINDS.filter(function(x){ return x.app == WANT_APP; })[0];
  var t = k && PANEL.el.querySelector('[data-k="k:'+k.kind.replace(/"/g, '')+'"]');
  if (t) t.scrollIntoView({ block: 'center' });
  return t || null;
}
function wantFocus(){ var t = wantApp(); if (t) t.focus(); WANT_APP = null; }
function settingsAt(at){
  for (var i = 0; i < BELLS.length; i++) { var x = BELLS[i].btn; if (x.isConnected && !x.hidden && x.offsetParent !== null) return openPanel(x, 'settings'); }
  return at ? openPanel(at, 'settings') : false;
}
function closePanel(refocus){
  if (!PANEL) return;
  var p = PANEL;
  PANEL = null;
  CUR = null;
  clearInterval(TICK);
  p.el.remove();
  // the scrim stays (clear) for the rest of the tap, so it doesn't land on the page
  if (SCRIM) { var s = SCRIM; SCRIM = null; s.classList.add('nba-scrim-off'); setTimeout(function(){ s.remove(); }, 400); }
  var b = bellOf(p.anchor);
  if (b) p.anchor.setAttribute('aria-expanded', 'false');
  if (b && b.onToggle) try { b.onToggle(false); } catch (e) {}
  if (refocus && !p.anchor.hidden) p.anchor.focus();
}
function place(){
  if (!PANEL) return;
  var s = PANEL.el.style;
  // a whole number of px, so lines stay sharp: 80 % on phones, else the CSS's min()
  if (PHONE.matches) { s.top = s.right = ''; s.height = Math.round(window.innerHeight * .8) + 'px'; }
  else {
    s.height = '';
    var b = bellOf(PANEL.anchor), under = b && b.under;
    // a bell on a plate (Peers): 4 px under the plate, right edges lined up
    var a = (under || PANEL.anchor).getBoundingClientRect();
    var bar = under || PANEL.anchor.closest('.nb-hdr, .titlebar');
    // 4 px under the header's line (an old title bar's too: Applications' ⚙), else under the button
    s.top = Math.round((bar ? bar.getBoundingClientRect().bottom : a.bottom) + 4) + 'px';
    s.right = Math.round(document.documentElement.clientWidth - a.right) + 'px';
  }
  var ch = PANEL.el.querySelector('.nba-chips'); if (ch) over(ch);
}
window.addEventListener('resize', place);
function hookPhone(){
  var ui = document.body.ui;
  if (!ui || !ui.phone || PHONE === ui.phone) return;
  PHONE = ui.phone;
  PHONE.addEventListener('change', place);
  place();
}
if (document.body.ui && document.body.ui.phone) hookPhone();
else document.addEventListener('nb-ui-ready', hookPhone);
document.addEventListener('keydown', function(e){
  if (PANEL && e.key == 'Escape') { e.preventDefault(); closePanel(true); }
  // Tab on the open panel's button goes into the panel
  if (PANEL && e.key == 'Tab' && !e.shiftKey && document.activeElement == PANEL.anchor) {
    var f = focusables(PANEL.el);
    if (f.length) { e.preventDefault(); f[0].focus(); }
  }
}, true);
document.addEventListener('pointerdown', function(e){
  if (!PANEL || PANEL.el.contains(e.target)) return;
  if (PANEL.anchor.contains(e.target) && bellOf(PANEL.anchor)) return;   // the bell toggles it itself
  if (e.target.closest && e.target.closest('.nb-info-pop, .nb-info-scrim')) return;   // an ⓘ's popover (app.ui) over the panel
  // focus goes back to the bell unless the click lands on something focusable
  closePanel(!(e.target.closest && e.target.closest('a[href],button,input,select,textarea,[tabindex]')));
}, true);

// ---------------------------------------------------------------- the API
window.NBAlerts = {
  state: state,
  supported: supported,
  browser: browser,
  enabled: function(k){ var x = kind(k); return !!(x && x.on); },
  kinds: function(){ return KINDS.slice(); },
  setKind: function(k, on, cb){ cmd('set_kind', { kind: k, on: !!on }, function(r){ if (ok(r)) { var x = kind(k); if (x) x.on = !!on; changed(); } if (cb) cb(r); }); },
  sound: sound,
  setSound: function(s){ store('sound', s == 'soft' || s == 'none' ? s : 'chime'); changed(); },
  volume: function(){ return volume() / 100; },
  setVolume: function(v){ store('volume', Math.round(Math.max(0, Math.min(100, v)))); changed(); },
  preview: function(){ unlock(); chime(sound()); },
  ask: function(cb){ ask(null, cb); },
  turnOff: function(){ store('off', '1'); changed(); },
  test: test,
  claim: function(tag){ if (tag) { CLAIMS[tag] = true; presence(); } },
  unclaim: function(tag){ delete CLAIMS[tag]; presence(); },
  canSound: function(){ return SOUND_HELD || SOUNDER === true; },
  onChange: function(f){ LISTENERS.push(f); },
  gets: function(){ return GETS; },                        // true, false, or null (not known yet)
  unseen: function(){ return NEW; },
  bell: attach,                                             // bell(button, {sep, under, onToggle(open)})
  mountBell: mount,                                         // mountBell(box, {under, onToggle(open)}): draws line + bell + badge, returns the button
  panel: function(btn, page){ return openPanel(btn, page); },
  settings: function(at, app){ WANT_APP = app || null; var r = settingsAt(at); wantFocus(); return r; },   // Alert settings: on the bell, else under `at`; at `app`'s kinds (This app)
  closePanel: function(){ closePanel(true); },
  settled: function(cb){ if (SETTLED) cb(); else SETTLERS.push(cb); }    // cb once this page's ask is decided (kit gaps)
};
try { document.dispatchEvent(new CustomEvent('nb-alerts-ready')); } catch (e) {}
document.addEventListener('visibilitychange', function(){ if (!document.hidden) changed(); });
LISTENERS.push(function(){ if (PANEL && PANEL.page == 'settings') draw(); });

start();
})();
