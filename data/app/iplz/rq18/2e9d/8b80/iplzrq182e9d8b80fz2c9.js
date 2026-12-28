var me = document.body.ui = this;
var ME = document.getElementById(me.UUID);

// The one phone breakpoint (DESIGN.md §X.15): a window under 760 px is a
// phone. It is set here and nowhere else: scripts read document.body.ui.phone
// (a MediaQueryList) or .PHONE (760) instead of writing their own number, and
// wait for 'nb-ui-ready' if app.ui hasn't loaded yet. A media query can't read a
// CSS variable, so stylesheets write @media (max-width: 759px); the design
// check allows only 760 and 1024 there.
me.PHONE = 760;
me.phone = window.matchMedia('(max-width: ' + (me.PHONE - 1) + 'px)');

// The kit's version (kit v1, "Older peers"). An app on the kit can be
// published to a device whose Newbound is older, so its app.ui lacks what
// the app uses. The app checks this once, first thing in its uiReady, before
// it touches anything new, and says so in its own words instead of breaking:
//   me.uiReady = function(ui) {
//     if (!(ui.version >= 1)) { ME.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
//     ...
// 1: ui.theme, ui.route, ui.go, ui.you (DESIGN.md v1.13, the plumbing PR).
me.version = 1;

// --- Show details and the ⓘ (DESIGN.md §X.13) ---
// Show details is one setting for all of Newbound, saved per browser in
// localStorage 'nb-showdetails' ('1' on; off by default). app.ui applies it
// to every page as body.nb-details, so a page that has no header switch yet
// still follows it; app:header draws the switch. The old per-app keys
// ('nb-details:<app>') meant "help inline" and are dropped, not carried over.
// ui.details: on(), set(on), count() (ⓘ buttons on the page). The document
// gets 'nb-details' {on} when it changes (here or in another tab) and
// 'nb-info-change' {count} when ⓘ buttons come or go.
var DETAILS_KEY = 'nb-showdetails';
function detailsSaved() {
  try { return localStorage.getItem(DETAILS_KEY) === '1'; } catch (x) { return false; }
}
function applyDetails(on) {
  var was = document.body.classList.contains('nb-details');
  document.body.classList.toggle('nb-details', on);
  if (!on) closeInfo(false);
  if (was !== on) document.dispatchEvent(new CustomEvent('nb-details', { detail: { on: on } }));
}
me.details = {
  on: function() { return document.body.classList.contains('nb-details'); },
  set: function(on) {
    on = !!on;
    try { localStorage.setItem(DETAILS_KEY, on ? '1' : '0'); } catch (x) {}
    applyDetails(on);
  },
  count: function() { return infoOnPage().length; }
};
try {
  for (var dk = localStorage.length - 1; dk >= 0; dk--) {
    var dkey = localStorage.key(dk);
    if (dkey && dkey.indexOf('nb-details:') === 0) localStorage.removeItem(dkey);
  }
} catch (x) {}
applyDetails(detailsSaved());
window.addEventListener('storage', function(e) {
  if (e.key === DETAILS_KEY || e.key === null) applyDetails(detailsSaved());
});

// --- Themes (DESIGN.md §X.17) ---
// A theme is a look, never behavior: a control whose css sets tokens under
// :root[data-theme="<id>"]. Graphite (today's look, the tokens in app.tokens)
// is the default and adds nothing; Half-Light ships built in too. The theme
// belongs to the person: app.app.theme reads and app.app.set_theme writes
// their own runtime record, so it follows them to every device they sign in
// on. This browser only keeps a copy (localStorage 'nb-theme' = the id,
// 'nb-theme-css' = its css), which the publish template's theme lines put on
// the page in <head>, before the body draws; here the copy is checked against
// the person's record on every page and corrected. Nothing of this is in
// api.js, so a page that skips the kit keeps its own look.
// ui.theme: current() → id, list() → [{id, name, builtIn}], set(id, cb)
// (applies at once, saves the record, other tabs follow). The document gets
// 'nb-theme' {id} when it changes, here or in another tab.
var THEME_KEY = 'nb-theme', THEME_CSS_KEY = 'nb-theme-css', THEME_DEFAULT = 'graphite';
var THEMES = [
  { id: 'graphite', name: 'Graphite', builtIn: true, lib: 'app', ctl: 'graphite' },
  { id: 'half-light', name: 'Half-Light', builtIn: true, lib: 'app', ctl: 'half_light' }
];
function themeOf(id) {
  for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
  return null;
}
function themeNow() { return document.documentElement.getAttribute('data-theme') || THEME_DEFAULT; }
function themeApply(id, css) {
  var was = themeNow();
  document.documentElement.setAttribute('data-theme', id);
  var st = document.getElementById('nb-theme-css');
  if (css) {
    if (!st) { st = document.createElement('style'); st.id = 'nb-theme-css'; document.head.appendChild(st); }
    if (st.textContent !== css) st.textContent = css;
  }
  else if (st) st.parentNode.removeChild(st);
  if (was !== id) document.dispatchEvent(new CustomEvent('nb-theme', { detail: { id: id } }));
}
function themeCached() {
  try { return { id: localStorage.getItem(THEME_KEY) || THEME_DEFAULT, css: localStorage.getItem(THEME_CSS_KEY) || '' }; }
  catch (x) { return { id: THEME_DEFAULT, css: '' }; }
}
function themeCache(id, css) {
  try {
    // the css first: another tab applies on the id's change and reads both
    if (css) localStorage.setItem(THEME_CSS_KEY, css); else localStorage.removeItem(THEME_CSS_KEY);
    localStorage.setItem(THEME_KEY, id);
  } catch (x) {}
}
// The theme's css from its control; '' for Graphite, null for no such theme.
function themeCSS(id, cb) {
  var t = themeOf(id);
  if (!t) return cb(null);
  if (id === THEME_DEFAULT) return cb('');
  lookupID(t.lib, t.ctl, function(cid) {
    json('../app/read', 'lib=' + encodeURIComponent(t.lib) + '&id=' + encodeURIComponent(cid), function(r) {
      cb(r && r.status == 'ok' && r.data ? (r.data.css || '') : null);
    });
  });
}
function themeUse(id, css) { themeApply(id, css); themeCache(id, css); }
me.theme = {
  current: themeNow,
  list: function() {
    var out = THEMES.map(function(t) { return { id: t.id, name: t.name, builtIn: true }; });
    var cur = themeNow();
    if (!themeOf(cur)) out.push({ id: cur, name: cur, builtIn: false });
    return out;
  },
  set: function(id, cb) {
    cb = cb || function() {};
    if (id && typeof id == 'object') id = id.id;
    themeCSS(id, function(css) {
      if (css === null) return cb({ status: 'err', msg: 'There is no theme ' + id + ' on this device.' });
      themeUse(id, css);
      json('../app/set_theme', 'theme=' + encodeURIComponent(id), function(r) { cb(r); });
    });
  }
};
// A page whose head has no theme lines yet still gets the copy, then the
// person's record (anonymous callers and devices get none: keep the copy).
(function() {
  var c = themeCached();
  themeApply(c.id, c.id === THEME_DEFAULT ? '' : c.css);
  json('../app/theme', '', function(r) {
    if (!r || r.status != 'ok' || !r.data || !r.data.person) return;
    var id = r.data.theme;
    themeCSS(id, function(css) {
      if (css === null) { id = THEME_DEFAULT; css = ''; }
      var now = themeCached();
      if (id !== themeNow() || id !== now.id || css !== now.css) themeUse(id, css);
    });
  });
})();
window.addEventListener('storage', function(e) {
  if (e.key === THEME_KEY || e.key === THEME_CSS_KEY || e.key === null) {
    var c = themeCached();
    themeApply(c.id, c.id === THEME_DEFAULT ? '' : c.css);
  }
});

// --- Addresses after # (DESIGN.md §X.15) ---
// Every app on the kit opens from an address: #tab=runs, #settings, #q=backup,
// #help=themes, #automation=a40. ui.route(handler) calls handler with the
// address as an object ({tab:'runs'}, {settings:true}; values decoded) once
// now and again whenever it changes (back and forward too); it returns a
// function that stops it. The app writes the address with location.hash as
// the person moves around. ui.go(address) opens another app at an address:
// ui.go('peerchat#chat=marc'), ui.go('automations', {q: 'daily backup'});
// ui.go('#tab=vault') (or an object alone) stays in this app.
function parseAddress(h) {
  var out = {};
  String(h || '').replace(/^#/, '').split('&').forEach(function(p) {
    if (!p) return;
    var i = p.indexOf('='), k = i < 0 ? p : p.substring(0, i), v = i < 0 ? true : p.substring(i + 1);
    try { k = decodeURIComponent(k); if (v !== true) v = decodeURIComponent(v); } catch (x) { return; }
    if (k) out[k] = v;
  });
  return out;
}
function writeAddress(o) {
  return Object.keys(o || {}).filter(function(k) { return o[k] != null && o[k] !== false; }).map(function(k) {
    return encodeURIComponent(k) + (o[k] === true ? '' : '=' + encodeURIComponent(o[k]));
  }).join('&');
}
me.route = function(handler) {
  var run = function() { try { handler(parseAddress(location.hash)); } catch (x) { console.error(x); } };
  window.addEventListener('hashchange', run);
  run();
  return function() { window.removeEventListener('hashchange', run); };
};
me.go = function(address, params) {
  if (address && typeof address == 'object') { params = address; address = ''; }
  address = String(address || '');
  var i = address.indexOf('#'), app = i < 0 ? address : address.substring(0, i), hash = i < 0 ? '' : address.substring(i + 1);
  if (params) hash = (hash ? hash + '&' : '') + writeAddress(params);
  var here = location.pathname.split('/')[1] || '';
  if (!app || app === here) { location.hash = hash; return; }
  if (!/^[A-Za-z0-9_.-]+$/.test(app)) throw new Error('ui.go: not an app id: ' + app);
  location.href = '../' + app + '/index.html' + (hash ? '#' + hash : '');
};

// --- You: your button and menu (DESIGN.md §X.2, §X.17) ---
// The You button is Newbound's, like the bell: every signed-in person gets it
// at the far right of the header, after the line. ui.you.mount(box, cb) draws
// the line and the button at the end of `box` (the header's right side; a
// second call moves them back to the end, after a bell drawn later) and calls
// cb(button), or cb(null) when nobody is signed in. Its menu: your name and
// ADMIN or USER, the two built-in themes as a radio list (plus the current
// one when it came from elsewhere, until the menu closes), "Applies at
// once…", Show details on phones, and Sign out (app.app.logout). A popover
// under the button, 344 px; on phones a sheet from the bottom. Escape or a
// click outside closes it; one popover at a time. ui.you.open(), close().
var YOU = { who: null, waiting: null, boxes: [], menu: null, btn: null, rows: null };
var YOU_ICONS = '../app/asset/app/icons/ui/dark/';
// each theme's swatch: its ground, its panel and its accent (fixed colors of
// that theme, not this page's tokens)
var YOU_SWATCH = {
  'graphite': ['#171a1e', '#1f242a', '#f0a63c'], /* design-ok: Graphite's own colors in its swatch, not this page's */
  'half-light': ['#000000', '#1a1a1a', '#fb7e14'] /* design-ok: Half-Light's own colors in its swatch, not this page's */
};
function youWho(cb) {
  if (YOU.who) return cb(YOU.who);
  if (YOU.waiting) { YOU.waiting.push(cb); return; }
  YOU.waiting = [cb];
  json('../security/current_user', '', function(r) {
    var w = { person: false };
    var u = r && r.status == 'ok' && r.data && typeof r.data == 'object' ? r.data : r;
    // a signed-in person's record names them in "id"; the anonymous one in "username"
    var id = u && (u.id || u.username) ? String(u.id || u.username) : '';
    if (id && id !== 'anonymous' && id.length !== 36) {
      var name = u.displayname && u.displayname !== 'Anonymous' ? String(u.displayname) : id;
      var groups = Array.isArray(u.groups) ? u.groups : [];
      w = { person: true, user: id, name: name, admin: groups.indexOf('admin') > -1 };
    }
    YOU.who = w;
    var q = YOU.waiting; YOU.waiting = null;
    q.forEach(function(f) { f(w); });
  });
}
// a person's avatar color: one of the eight pairs, a hash of their id mod 8
// (the same hash Peerchat uses), DESIGN.md §X.7
var YOU_AV = ['var(--avatar-1)', 'var(--avatar-2)', 'var(--avatar-3)', 'var(--avatar-4)',
  'var(--avatar-5)', 'var(--avatar-6)', 'var(--avatar-7)', 'var(--avatar-8)'];
function youHue(id) {
  var h = 0; id = id || '';
  for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return YOU_AV[h % 8];
}
function youInitial(name) { return ((Array.from((name || '?').trim())[0]) || '?').toUpperCase(); }
me.you = {
  mount: function(box, cb) {
    cb = cb || function() {};
    if (!box) return cb(null);
    youWho(function(w) {
      if (!w.person) return cb(null);
      var b = null;
      for (var i = 0; i < YOU.boxes.length; i++) if (YOU.boxes[i].box === box) b = YOU.boxes[i];
      if (!b) {
        var sep = document.createElement('span');
        sep.className = 'nb-you-vsep';
        sep.setAttribute('aria-hidden', 'true');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nb-you';
        btn.setAttribute('aria-label', 'You: ' + w.name);
        btn.title = 'You: ' + w.name;
        btn.setAttribute('aria-haspopup', 'dialog');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<span class="nb-you-av" style="--av: ' + youHue(w.user) + '" aria-hidden="true"><span>' + escHTML(youInitial(w.name)) + '</span></span>';
        btn.addEventListener('click', function() { if (YOU.menu && YOU.btn === btn) youClose(true); else youOpen(btn); });
        b = { box: box, sep: sep, btn: btn };
        YOU.boxes.push(b);
      }
      box.appendChild(b.sep);
      box.appendChild(b.btn);
      cb(b.btn);
    });
  },
  open: function() { var b = YOU.boxes.filter(function(x) { return x.btn.isConnected; })[0]; if (b) youOpen(b.btn); },
  close: function() { youClose(false); }
};
function youRows() {
  var cur = me.theme.current();
  if (!YOU.rows) YOU.rows = me.theme.list();
  if (!YOU.rows.some(function(t) { return t.id === cur; })) YOU.rows.push({ id: cur, name: cur, builtIn: false });
  return YOU.rows.map(function(t) {
    var on = t.id === cur, sw = YOU_SWATCH[t.id];
    var meta = t.id === THEME_DEFAULT ? 'Default' : !t.builtIn ? 'from the Theme manager' : '';
    return '<button type="button" class="nb-you-row" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-theme-id="' + escHTML(t.id) + '">'
      + '<span class="nb-you-rd" aria-hidden="true"></span>'
      + '<span class="nb-you-sw' + (sw ? '' : ' nb-you-sw-none') + '" aria-hidden="true"' + (sw ? ' style="--sw-g:' + sw[0] + ';--sw-p:' + sw[1] + ';--sw-a:' + sw[2] + '"' : '') + '><i></i><b></b></span>'
      + '<span class="nb-you-t">' + escHTML(t.name) + '</span>'
      + (meta ? '<span class="nb-you-m">' + meta + '</span>' : '')
      + '</button>';
  }).join('');
}
function youDrawRows() {
  if (!YOU.menu) return;
  var list = YOU.menu.querySelector('.nb-you-list'), had = list.contains(document.activeElement);
  list.innerHTML = youRows();
  if (had) { var c = list.querySelector('[aria-checked="true"]'); if (c) c.focus(); }
}
function youOpen(btn) {
  youClose(false);
  if (window.NBAlerts && NBAlerts.closePanel) try { NBAlerts.closePanel(); } catch (x) {}
  closeInfo(false);
  var w = YOU.who;
  YOU.rows = null;
  var m = document.createElement('div');
  m.className = 'nb-you-menu';
  m.setAttribute('role', 'dialog');
  m.setAttribute('aria-labelledby', 'nb-you-name');
  m.tabIndex = -1;
  m.innerHTML = '<div class="nb-you-h"><div class="nb-you-who" id="nb-you-name"><span class="nb-you-n">' + escHTML(w.name) + '</span>'
    + '<small>' + (w.admin ? 'ADMIN' : 'USER') + '</small></div>'
    + '<button type="button" class="nb-you-x" aria-label="Close"><img src="' + YOU_ICONS + 'close.svg" alt=""></button></div>'
    + '<div class="nb-you-b">'
    + '<div class="nb-you-lbl"><span class="lbl" id="nb-you-theme">Theme</span>'
    + me.info({ name: 'Theme', text: 'Changes how Newbound looks for you: colors, light and the shared parts. Apps that draw their own screens keep their look.',
        details: [{ title: 'Saved as', value: 'runtime › theme_' + w.user }] })
    + '</div>'
    + '<div class="nb-you-list" role="radiogroup" aria-labelledby="nb-you-theme">' + youRows() + '</div>'
    + '<p class="nb-you-note">Applies at once, only for you, on every device you sign in on.</p>'
    + '<div class="nb-you-det"><button type="button" class="nb-you-sw2" role="switch" aria-checked="' + me.details.on() + '"><i aria-hidden="true"></i><span>Show details</span></button></div>'
    + '<div class="nb-you-out"><button type="button" class="nb-you-signout"><img src="' + YOU_ICONS + 'logout.svg" alt="">Sign out</button></div>'
    + '</div>';
  var scrim = document.createElement('div');
  scrim.className = 'nb-you-scrim';
  scrim.addEventListener('mousedown', function(e) { e.preventDefault(); });
  scrim.addEventListener('click', function() { youClose(true); });
  document.body.appendChild(scrim);
  document.body.appendChild(m);
  YOU.menu = m; YOU.btn = btn; YOU.scrim = scrim;
  btn.setAttribute('aria-expanded', 'true');
  btn.classList.add('nb-you-open');
  m.querySelector('.nb-you-x').addEventListener('click', function() { youClose(true); });
  m.querySelector('.nb-you-list').addEventListener('click', function(e) {
    var r = e.target.closest('.nb-you-row');
    if (r) youPick(r.getAttribute('data-theme-id'));
  });
  m.querySelector('.nb-you-list').addEventListener('keydown', function(e) {
    var rows = Array.prototype.slice.call(m.querySelectorAll('.nb-you-row'));
    var i = rows.indexOf(document.activeElement);
    if (i < 0) return;
    var j = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? (i + 1) % rows.length
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? (i - 1 + rows.length) % rows.length
      : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    youPick(rows[j].getAttribute('data-theme-id'));
  });
  var sw = m.querySelector('.nb-you-sw2');
  sw.addEventListener('click', function() { me.details.set(sw.getAttribute('aria-checked') !== 'true'); });
  m.querySelector('.nb-you-signout').addEventListener('click', youSignOut);
  youPlace();
  var c = m.querySelector('.nb-you-row[aria-checked="true"]');
  (c || m).focus();
}
function youPick(id) {
  if (!id || id === me.theme.current()) { youDrawRows(); return; }
  me.theme.set(id, function(r) {
    if (r && r.status != 'ok') me.announce(r.msg || 'Could not save the theme.', true);
  });
  youDrawRows();
}
function youClose(back) {
  if (!YOU.menu) return;
  var btn = YOU.btn;
  YOU.menu.remove();
  if (YOU.scrim) YOU.scrim.remove();
  YOU.menu = YOU.btn = YOU.scrim = null;
  YOU.rows = null;
  if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.classList.remove('nb-you-open'); if (back && btn.isConnected) btn.focus(); }
}
function youPlace() {
  if (!YOU.menu) return;
  var s = YOU.menu.style;
  if (me.phone.matches) { s.top = s.right = ''; return; }
  var a = YOU.btn.getBoundingClientRect();
  var bar = YOU.btn.closest('.nb-hdr, .titlebar');
  // 4 px under the header's line, right edges lined up (as the bell's panel)
  s.top = Math.round((bar ? bar.getBoundingClientRect().bottom : a.bottom) + 4) + 'px';
  s.right = Math.round(document.documentElement.clientWidth - a.right) + 'px';
}
function youSignOut() {
  var b = YOU.menu && YOU.menu.querySelector('.nb-you-signout');
  if (b) b.disabled = true;
  json('../app/logout', '', function(r) {
    if (!r || r.status != 'ok') {
      if (b) b.disabled = false;
      me.announce((r && r.msg) || 'Could not sign out. Try again.', true);
      return;
    }
    // this browser's "keep me signed in" goes too, and the page moves to the
    // new, anonymous session before it leaves
    document.cookie = 'obj_placeholder=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    var sid = r.data && r.data.sessionid;
    if (sid) { try { setCookie('sessionid', sid, 365); sessionid = sid; } catch (x) {} }
    location.href = '../app/login.html';
  });
}
document.addEventListener('pointerdown', function(e) {
  if (!YOU.menu || YOU.menu.contains(e.target) || (YOU.btn && YOU.btn.contains(e.target))) return;
  if (INFO && INFO.pop.contains(e.target)) return;     // the Theme ⓘ's popover
  youClose(false);
}, true);
document.addEventListener('keydown', function(e) {
  // Escape: the ⓘ popover closes first (its own handler), then the menu
  if (YOU.menu && e.key === 'Escape' && !INFO) { e.preventDefault(); youClose(true); }
});
document.addEventListener('nb-header-alerts', function(e) { if (e.detail && e.detail.open) youClose(false); });
document.addEventListener('nb-theme', function() { youDrawRows(); });
document.addEventListener('nb-details', function(e) {
  var sw = YOU.menu && YOU.menu.querySelector('.nb-you-sw2');
  if (sw) sw.setAttribute('aria-checked', e.detail && e.detail.on ? 'true' : 'false');
});
window.addEventListener('resize', youPlace);
me.phone.addEventListener('change', youPlace);

// The ⓘ: an app writes only the words and the details.
//   ui.info({name, text, more, details:[{title, value}]}) returns the button's
//   HTML; ui.infoButton(same) returns the element. Or write it by hand:
//   <button type="button" class="nb-info" aria-label="About Sound"
//     data-info='{"text":"…","more":"docs.html#sound","details":[{"title":"Setting key","value":"nb.alerts.sound"}]}'></button>
// text is 1–3 plain lines (a string, or an array of lines); more is the docs
// page that says the rest ("How it works"); details are technical details,
// each copied with its own Copy button. The name defaults to the aria-label
// without "About ". The button shows only with Show details on (CSS), one
// listener on the document opens its popover, so markup drawn later works too.
var INFO_ICONS = '../app/asset/app/icons/ui/dark/';
function escHTML(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
// ui.escHTML(text): text made safe to put in HTML. The snackbar, prompt and
// confirm take HTML, so escape anything a user or a peer wrote before
// passing it in: ui.snackbarMsg('Hello, ' + ui.escHTML(name)).
me.escHTML = escHTML;
me.info = function(o) {
  o = o || {};
  var data = { name: o.name, text: o.text, more: o.more, details: o.details };
  return '<button type="button" class="nb-info" aria-label="About ' + escHTML(o.name) + '" aria-haspopup="dialog" aria-expanded="false"'
    + (o.key ? ' data-k="' + escHTML(o.key) + '"' : '')
    + " data-info='" + escHTML(JSON.stringify(data)) + "'>"
    + '<img src="' + INFO_ICONS + 'info.svg" alt=""></button>';
};
me.infoButton = function(o) { return fromHTML(me.info(o)); };

var INFO = null;      // { pop, scrim, btn } while a popover is open
function infoData(btn) {
  var d = {};
  try { d = JSON.parse(btn.getAttribute('data-info') || '{}') || {}; } catch (x) {}
  if (!d.name) d.name = (btn.getAttribute('aria-label') || '').replace(/^About /, '');
  return d;
}
function closeInfo(back) {
  if (!INFO) return;
  var i = INFO;
  INFO = null;
  i.pop.remove();
  if (i.scrim) i.scrim.remove();
  i.btn.setAttribute('aria-expanded', 'false');
  if (back && i.btn.isConnected) i.btn.focus();
}
me.closeInfo = function() { closeInfo(false); };
function copyText(t) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t);
  // plain http: the old way
  return new Promise(function(ok, no) {
    var ta = document.createElement('textarea');
    ta.value = t;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var done = false;
    try { done = document.execCommand('copy'); } catch (x) {}
    ta.remove();
    if (done) ok(); else no();
  });
}
function placeInfo() {
  if (!INFO) return;
  var pop = INFO.pop, btn = INFO.btn;
  if (!btn.isConnected || !shown(btn)) { closeInfo(false); return; }
  if (me.phone.matches) { pop.style.left = pop.style.top = ''; return; }
  var r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  var vw = document.documentElement.clientWidth, vh = window.innerHeight;
  var x = Math.min(Math.max(8, r.left - 12), vw - w - 8);
  var y = r.bottom + 4;
  if (y + h > vh - 8 && r.top - h - 4 > 8) y = r.top - h - 4;
  pop.style.left = Math.round(x) + 'px';
  pop.style.top = Math.round(y) + 'px';
}
function openInfo(btn) {
  closeInfo(false);
  var d = infoData(btn);
  var pop = document.createElement('div');
  pop.className = 'nb-info-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'About ' + d.name);
  pop.tabIndex = -1;
  var lines = Array.isArray(d.text) ? d.text : d.text ? [d.text] : [];
  var h = '<div class="nb-info-b"><div class="nb-info-head"><div class="nb-info-name">' + escHTML(d.name) + '</div>'
    + '<button type="button" class="nb-info-x" aria-label="Close"><img src="' + INFO_ICONS + 'close.svg" alt=""></button></div>'
    + lines.map(function(l) { return '<p>' + escHTML(l) + '</p>'; }).join('')
    + (d.more ? '<a class="nb-info-more" href="' + escHTML(d.more) + '" target="_blank" rel="noopener">How it works</a>' : '')
    + '</div>';
  var rows = Array.isArray(d.details) ? d.details.filter(function(r) { return r && r.value != null && r.value !== ''; }) : [];
  if (rows.length) {
    h += '<dl class="nb-info-tech">' + rows.map(function(r, i) {
      return '<dt>' + escHTML(r.title) + '</dt><dd>' + escHTML(r.value) + '</dd>'
        + '<button type="button" class="nb-info-copy" data-i="' + i + '" aria-label="Copy ' + escHTML(String(r.title || '').toLowerCase()) + '" title="Copy">'
        + '<img src="' + INFO_ICONS + 'copy.svg" alt=""></button>';
    }).join('') + '</dl>';
  }
  pop.innerHTML = h;
  pop.querySelector('.nb-info-x').addEventListener('click', function() { closeInfo(true); });
  pop.querySelectorAll('.nb-info-copy').forEach(function(b) {
    b.addEventListener('click', function() {
      var im = b.querySelector('img');
      copyText(String(rows[+b.getAttribute('data-i')].value)).then(function() {
        im.src = INFO_ICONS + 'check.svg';
        me.announce('Copied');
        setTimeout(function() { im.src = INFO_ICONS + 'copy.svg'; }, 1500);
      }, function() { me.announce('Could not copy', true); });
    });
  });
  var scrim = null;
  if (me.phone.matches) {
    // phones: a full-width sheet from the bottom, --scrim behind it (§X.12)
    scrim = document.createElement('div');
    scrim.className = 'nb-info-scrim';
    document.body.appendChild(scrim);
  }
  document.body.appendChild(pop);
  INFO = { pop: pop, scrim: scrim, btn: btn };
  btn.setAttribute('aria-expanded', 'true');
  placeInfo();
  pop.focus();
}
document.addEventListener('click', function(e) {
  var btn = e.target.closest && e.target.closest('.nb-info');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  if (INFO && INFO.btn === btn) closeInfo(false); else openInfo(btn);
});
// Escape closes the popover first (before any panel it sits in) and puts
// focus back on the ⓘ. Tab past either end of it closes it too, and goes
// on from the ⓘ as if the popover weren't there.
window.addEventListener('keydown', function(e) {
  if (!INFO) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeInfo(true);
    return;
  }
  if (e.key !== 'Tab' || !INFO.pop.contains(document.activeElement)) return;
  // Tab moves through the popover here (a dialog it sits in would pull focus
  // back into itself); past either end it closes and goes on from the ⓘ.
  e.preventDefault();
  e.stopImmediatePropagation();
  var f = focusables(INFO.pop), a = document.activeElement, i = f.indexOf(a);
  var next = e.shiftKey ? (i > 0 ? f[i - 1] : null) : (i < f.length - 1 ? f[i + 1] : null);
  if (next) { next.focus(); return; }
  var btn = INFO.btn;
  closeInfo(true);
  if (!e.shiftKey) {
    var all = focusables(document.body), j = all.indexOf(btn);
    if (j > -1 && all[j + 1]) all[j + 1].focus();
  }
}, true);
document.addEventListener('pointerdown', function(e) {
  if (!INFO || INFO.pop.contains(e.target)) return;
  if (INFO.btn.contains(e.target)) return;      // the ⓘ toggles it itself
  closeInfo(false);
}, true);
// focus that lands anywhere else closes it
document.addEventListener('focusin', function(e) {
  if (INFO && !INFO.pop.contains(e.target) && e.target !== INFO.btn) closeInfo(false);
});
window.addEventListener('resize', function() { closeInfo(false); });
document.addEventListener('scroll', function() { placeInfo(); }, true);

// ⓘ buttons written by hand get their icon; the header hears how many are on
// the page, so it can dim its switch when there's nothing to explain. An ⓘ
// counts when what it sits next to is on screen (the ⓘ itself is hidden while
// Show details is off): one in a closed dialog doesn't, until it opens.
var infoCount = -1, infoTimer = 0;
function infoOnPage() {
  return Array.prototype.filter.call(document.querySelectorAll('.nb-info'), function(b) {
    var p = b.parentElement;
    return p && p.getClientRects().length > 0;
  });
}
function scanInfo() {
  infoTimer = 0;
  var all = document.querySelectorAll('.nb-info');
  all.forEach(function(b) {
    if (!b.firstElementChild) b.innerHTML = '<img src="' + INFO_ICONS + 'info.svg" alt="">';
    if (!b.hasAttribute('aria-expanded')) { b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'dialog'); }
    if (!b.getAttribute('type')) b.setAttribute('type', 'button');
  });
  if (INFO && !INFO.btn.isConnected) closeInfo(false);
  var n = infoOnPage().length;
  if (n !== infoCount) {
    infoCount = n;
    document.dispatchEvent(new CustomEvent('nb-info-change', { detail: { count: infoCount } }));
  }
}
new MutationObserver(function() {
  if (!infoTimer) infoTimer = setTimeout(scanInfo, 50);
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
scanInfo();
try { document.dispatchEvent(new CustomEvent('nb-ui-ready')); } catch (x) {}

// data-* attributes are strings; JSON-looking values parse (what jQuery's
// .data() did for the popup/tooltip payloads).
function readData(el, name) {
  var v = el.dataset[name];
  if (v == null) return null;
  if (v[0] == '{' || v[0] == '[') { try { return JSON.parse(v); } catch (x) {} }
  return v;
}

// Popup data carries selector as a string OR an element (prompt passes elements).
function resolveEl(sel) {
  return typeof sel === 'string' ? document.querySelector(sel) : sel;
}

function setStyles(el, styles) { for (var k in styles) el.style[k] = styles[k]; }

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (x) { return false; }
}

function animateTo(el, props, ms, cb) {
  var done = function() { setStyles(el, props); if (cb) cb(); };
  // The OS asks for reduced motion: go straight to the end state.
  if (reducedMotion()) { done(); return; }
  try {
    var from = {}, cs = getComputedStyle(el);
    for (var k in props) from[k] = cs[k];
    var anim = el.animate([from, props], { duration: ms, easing: 'ease' });
    anim.onfinish = done;
  } catch (x) { done(); }
}

function fadeIn(el, ms, cb) {
  el.style.opacity = '0';
  el.style.display = 'block';
  animateTo(el, { opacity: '1' }, ms, cb);
}

function fadeOut(el, ms, cb) {
  animateTo(el, { opacity: '0' }, ms, function() { el.style.display = 'none'; if (cb) cb(); });
}

function fromHTML(html) {
  var tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  return tempDiv.firstElementChild;
}

// Keyboard access for an element that can't be a <button> (a table row or
// cell): focusable, exposed as a button, and Enter or Space fires its click
// handler (WCAG 2.1.1, 4.1.2). Prefer a real <button> wherever one fits.
me.pressable = function(el, label) {
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  if (label) el.setAttribute('aria-label', label);
  el.addEventListener('keydown', function(e) {
    if (e.target !== el) return;
    if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); el.click(); }
  });
};

me.ready = function() {
  var el = ME.parentElement;
  me.snacks = [];
  // When the core UI is ready, it looks for a uiReady function on its parent control's API and calls it.
  // This is how ui_reference.js gets its 'ui' object.
  if (el.api && el.api.uiReady)
    el.api.uiReady(me);
};

document.addEventListener('click', function(event) {
  window.lastElementClicked = event.target;
  window.lastClick = event;
});

// msg takes HTML. Escape anything a user or a peer wrote: ui.escHTML(text).
me.snackbarMsg = function(msg, width) {
  var d = { "message": msg };
  if (width) d.width = width;
  me.snackbar(d);
};

// --- Status messages (WCAG 4.1.3) ---
// Two persistent, visually hidden live regions announce messages: polite for
// status, assertive for errors. They are created once and reused, so every
// message fires, and dialogs never make them inert (see inertOutside).
function liveRegion(kind) {
  var r = document.querySelector('.nb-live-' + kind);
  if (!r) {
    r = document.createElement('div');
    r.className = 'nb-live nb-sr-only nb-live-' + kind;
    r.setAttribute('role', kind == 'alert' ? 'alert' : 'status');
    r.setAttribute('aria-live', kind == 'alert' ? 'assertive' : 'polite');
    r.setAttribute('aria-atomic', 'true');
    document.body.appendChild(r);
  }
  return r;
}

// Say msg to assistive tech without showing anything.
me.announce = function(msg, assertive) {
  var r = liveRegion(assertive ? 'alert' : 'status');
  r.textContent = '';
  // a new text node after a beat, so the same message twice is heard twice
  setTimeout(function() { r.textContent = msg; }, 60);
};

// data: message (HTML), kind ('error' announces assertively), actionText +
// actionHandler (a real button), timeout, width. The bar stays while it is
// hovered or has focus (WCAG 2.2.1); with an action it stays at least 6 s.
// message takes HTML. Escape anything a user or a peer wrote:
// ui.escHTML(text). actionText is shown as text.
me.snackbar = function(data) {
  if (me.snacking) {
    me.snacks.push(data);
  } else {
    me.snacking = true;
    var bar = fromHTML('<div class="snackbar"><div class="snackbar-inner">' + data.message + '</div></div>');
    bar.style.fontFamily = 'var(--font-family)';
    var inner = bar.querySelector('.snackbar-inner');
    me.announce(inner.textContent.trim(), data.kind == 'error');

    if (data.actionHandler) {
      var action = document.createElement('button');
      action.type = 'button';
      action.className = 'snackbar-action';
      action.textContent = data.actionText;
      action.addEventListener('click', function(e) {
        this.style.display = 'none';
        data.actionHandler(e);
      });
      inner.appendChild(action);
    }
    if (data.width) inner.style.width = data.width;

    document.body.appendChild(bar);

    animateTo(bar, { bottom: '20px' }, 500);
    var timeout = data.timeout ? data.timeout : 3500;
    if (data.actionHandler) timeout = Math.max(timeout, 6000);

    var timer = null, held = 0, left = timeout, started = Date.now();
    function hide() {
      timer = null;
      animateTo(bar, { bottom: '-100px' }, 500, function() {
        bar.remove();
        me.snacking = false;
        if (me.snacks.length > 0)
          me.snackbar(me.snacks.shift());
      });
    }
    function hold() {
      if (held++ == 0 && timer) { clearTimeout(timer); timer = null; left -= Date.now() - started; }
    }
    function release() {
      if (held > 0 && --held == 0 && bar.isConnected) { started = Date.now(); timer = setTimeout(hide, Math.max(left, 1500)); }
    }
    bar.addEventListener('mouseenter', hold);
    bar.addEventListener('mouseleave', release);
    bar.addEventListener('focusin', hold);
    bar.addEventListener('focusout', function(e) { if (!bar.contains(e.relatedTarget)) release(); });
    timer = setTimeout(hide, timeout);
  }
};

// --- Field errors (WCAG 3.3.1, 1.4.1, 4.1.2) ---
// fieldError(input, msg, opts) shows msg as text under the field (or where
// opts.into / opts.after say), with an icon, marks the input aria-invalid and
// points its aria-describedby at the message, which is announced (role=alert).
// clearFieldError(input) undoes it. The snackbar is never the only place a
// form error shows.
var ERR_ICON = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="7" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

function describedBy(input, id, on) {
  var ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(function(x) { return x && x != id; });
  if (on) ids.push(id);
  if (ids.length) input.setAttribute('aria-describedby', ids.join(' '));
  else input.removeAttribute('aria-describedby');
}

me.fieldError = function(input, msg, opts) {
  opts = opts || {};
  if (!input.id) input.id = uid('field');
  var id = input.id + '-err';
  var err = document.getElementById(id);
  if (!err) {
    err = document.createElement('div');
    err.id = id;
    err.className = 'nb-field-err' + (opts.className ? ' ' + opts.className : '');
    err.setAttribute('role', 'alert');
    if (opts.into) resolveEl(opts.into).appendChild(err);
    else (opts.after ? resolveEl(opts.after) : input).insertAdjacentElement('afterend', err);
  }
  err.innerHTML = ERR_ICON;
  var t = document.createElement('span');
  t.textContent = msg;
  err.appendChild(t);
  err.hidden = false;
  input.setAttribute('aria-invalid', 'true');
  describedBy(input, id, true);
  if (opts.focus !== false && document.activeElement !== input) input.focus();
  return err;
};

me.clearFieldError = function(input) {
  if (!input) return;
  input.removeAttribute('aria-invalid');
  if (!input.id) return;
  var err = document.getElementById(input.id + '-err');
  if (err) { err.hidden = true; err.textContent = ''; }
  describedBy(input, input.id + '-err', false);
};

me.initSliders = function(el) {
  el.querySelectorAll('.plainslider').forEach(function(s) {
    function paint() {
      var value = (s.value - s.min) / (s.max - s.min) * 100;
      s.style.background = 'linear-gradient(to right, var(--primary-color) 0%, var(--primary-color) ' + value + '%, var(--border-color-light) ' + value + '%, var(--border-color-light) 100%)';
    }
    s.addEventListener('input', paint);
    paint();
  });
};


me.initNavbar = function(el) {
  var tabs = el.querySelectorAll('.navbar-tab');
  tabs.forEach(function(tab) {
    tab.addEventListener('click', function() {
      var which = this.dataset.id;
      tabs.forEach(function(t) { t.classList.remove('selected'); });
      el.querySelectorAll('.tab-content').forEach(function(t) { t.classList.remove('selected'); });
      this.classList.add('selected');
      el.querySelectorAll('.' + which).forEach(function(t) { t.classList.add('selected'); });
    });
  });
  // One tablist per tab bar in el.
  var bars = [];
  tabs.forEach(function(t) { if (bars.indexOf(t.parentElement) < 0) bars.push(t.parentElement); });
  bars.forEach(function(bar) {
    me.ariaTabs(bar, function(t) { return el.querySelector('.tab-content.' + t.dataset.id); });
  });
};

// Tabs as the ARIA tab pattern (WCAG 2.1.1, 4.1.2): the bar is a tablist,
// each .navbar-tab a tab (only the selected one in the tab order), its
// content a tabpanel; Left/Right/Home/End move and select. Selection itself
// stays with the page's own click handler: a key press clicks the tab.
// panelFor(tab) returns that tab's content element, or null.
me.ariaTabs = function(bar, panelFor) {
  var tabs = Array.prototype.slice.call(bar.querySelectorAll(':scope > .navbar-tab'));
  if (tabs.length == 0) return;
  bar.setAttribute('role', 'tablist');
  function sync(sel) {
    tabs.forEach(function(t) {
      var on = sel ? t === sel : t.classList.contains('selected');
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
  }
  tabs.forEach(function(t) {
    t.setAttribute('role', 'tab');
    if (!t.id) t.id = uid('tab');
    var p = panelFor ? panelFor(t) : null;
    if (p) {
      if (!p.id) p.id = uid('tabpanel');
      t.setAttribute('aria-controls', p.id);
      p.setAttribute('role', 'tabpanel');
      p.setAttribute('aria-labelledby', t.id);
    }
    t.addEventListener('click', function() { sync(t); });
    t.addEventListener('keydown', function(e) {
      var i = tabs.indexOf(t), n = tabs.length, j = -1;
      if (e.key == 'ArrowRight') j = (i + 1) % n;
      else if (e.key == 'ArrowLeft') j = (i - 1 + n) % n;
      else if (e.key == 'Home') j = 0;
      else if (e.key == 'End') j = n - 1;
      else if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); t.click(); return; }
      if (j < 0) return;
      e.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
  });
  sync();
};

me.initTooltips = function(el) {
  el.querySelectorAll('.tooltip').forEach(function(t) {
    t.addEventListener('mouseover', function() {
      if (!this.tooltip) {
        var data = readData(this, 'tooltip');
        if (!data || !data.message) return;

        var tip = fromHTML('<div class="tooltip-wrap">' + data.message + '</div>');
        document.body.appendChild(tip); // Append to body to avoid parent clipping issues
        this.tooltip = tip;

        var triggerRect = this.getBoundingClientRect();
        var tipRect = tip.getBoundingClientRect();
        var scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
        var scrollTop = window.pageYOffset || document.documentElement.scrollTop;

        // Position tooltip centered above the element
        var x = triggerRect.left + (triggerRect.width / 2) - (tipRect.width / 2);
        var y = triggerRect.top - tipRect.height - 8; // 8px spacing

        // Adjust if it goes off screen
        if (y < 0) { // If not enough space on top, show below
          y = triggerRect.top + triggerRect.height + 8;
        }
        if (x < 0) x = 5;
        if ((x + tipRect.width) > window.innerWidth) x = window.innerWidth - tipRect.width - 5;

        tip.style.top = (y + scrollTop) + 'px';
        tip.style.left = (x + scrollLeft) + 'px';
        tip.style.opacity = '0';
        animateTo(tip, { opacity: '1' }, 200);
      }
    });

    t.addEventListener('mouseout', function() {
      if (this.tooltip) {
        var tip = this.tooltip;
        this.tooltip = null;
        animateTo(tip, { opacity: '0' }, 200, function() { tip.remove(); });
      }
    });
  });
};

// --- Dialog and menu accessibility (WCAG 2.1.1, 2.1.2, 2.4.3, 4.1.2) ---
// A modal popup is announced as a dialog with a name, takes focus when it
// opens, keeps Tab inside (everything else is inert), closes on Escape the
// way its own close control does, and hands focus back to whatever opened it.
var FOCUSABLE = 'a[href], summary, iframe, button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';
var uidN = 0;
function uid(prefix) { return prefix + '-' + me.UUID + '-' + (++uidN); }

function shown(x) {
  return x.getClientRects().length > 0 && getComputedStyle(x).visibility != 'hidden';
}

function focusables(el) {
  return Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), function(x) {
    return shown(x) && !(x.closest && x.closest('[inert]'));
  });
}

function closersOf(el2, data) {
  var sel = data.closeselector ? data.closeselector : '.popupcard-close';
  return typeof sel === 'string' ? Array.prototype.slice.call(el2.querySelectorAll(sel)) : [sel];
}

// The dialog's name: data.label, an existing aria-label(ledby), else its title.
var TITLE_SELECTORS = ['[data-dialog-title]', '.peer-dlg-title', '.hud-dlg-title', '.usercard-title', '.appname',
  '.dialog-header .title', '.card-header .title', '.title', '.dialog-header', '.card-header'];
function nameDialog(el2, data) {
  if (data.label) { el2.setAttribute('aria-label', data.label); el2.removeAttribute('aria-labelledby'); return; }
  if (el2.hasAttribute('aria-labelledby') || el2.hasAttribute('aria-label')) return;
  for (var i = 0; i < TITLE_SELECTORS.length; i++) {
    var t = el2.querySelector(TITLE_SELECTORS[i]);
    if (t && t.textContent.trim()) {
      if (!t.id) t.id = uid('dlg-title');
      el2.setAttribute('aria-labelledby', t.id);
      return;
    }
  }
}

// Everything outside the dialog becomes inert, except data.keepLive
// elements a page keeps clickable above its backdrop (Settings' gear).
// Returns what was changed.
function inertOutside(el2, keep) {
  var live = [el2].concat(keep || []).filter(function(x) { return x && x.isConnected; });
  var path = [];
  live.forEach(function(x) {
    for (var n = x.parentElement; n && n !== document.documentElement; n = n.parentElement)
      if (path.indexOf(n) < 0) path.push(n);
  });
  var changed = [];
  path.forEach(function(p) {
    Array.prototype.forEach.call(p.children, function(c) {
      if (path.indexOf(c) >= 0 || live.indexOf(c) >= 0 || c.inert) return;
      if (c.tagName == 'SCRIPT' || c.tagName == 'STYLE' || c.tagName == 'LINK') return;
      if (c.classList.contains('nb-live')) return;   // announcements keep working
      c.inert = true;
      changed.push(c);
    });
  });
  return changed;
}

// Focus on open: data.focus, then [autofocus], the first field, a close
// control, the first focusable, and last the dialog itself.
function focusInto(el2, data) {
  if (!shown(el2) || el2.contains(document.activeElement)) return;
  var pick = data.focus ? resolveEl(data.focus) : null;
  if (!pick || !shown(pick)) pick = el2.querySelector('[autofocus]');
  var all = focusables(el2);
  if (!pick || !shown(pick)) pick = all.filter(function(x) {
    return x.matches('select, textarea, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="range"])');
  })[0];
  if (!pick) pick = closersOf(el2, data).filter(shown)[0];
  if (!pick) pick = all[0];
  if (!pick) { if (!el2.hasAttribute('tabindex')) el2.tabIndex = -1; pick = el2; }
  pick.focus({ preventScroll: true });
}

// Controls a page draws above its own backdrop (the titlebar's home link and
// gear) stay clickable with the mouse, as they were; Tab still stays inside.
function aboveBackdrop(el2) {
  var keep = [];
  document.querySelectorAll(FOCUSABLE).forEach(function(x) {
    if (el2.contains(x) || !shown(x)) return;
    var r = x.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx >= window.innerWidth || cy >= window.innerHeight) return;
    var h = document.elementFromPoint(cx, cy);
    if (h && (h === x || x.contains(h))) keep.push(x);
  });
  return keep;
}

function openModalA11y(el2, data) {
  if (!el2.hasAttribute('role') || data.role) el2.setAttribute('role', data.role || 'dialog');
  el2.setAttribute('aria-modal', 'true');
  nameDialog(el2, data);
  var keep = (data.keepLive || []).map(resolveEl).concat(data.bg ? aboveBackdrop(el2) : []);
  var st = { data: data, el: el2, opener: document.activeElement, inerted: inertOutside(el2, keep) };
  el2._nbModal = st;
  me.modals.push(st);
}

function closeModalA11y(el2) {
  var st = el2 && el2._nbModal;
  if (!st) return;
  el2._nbModal = null;
  var i = me.modals.indexOf(st);
  if (i >= 0) me.modals.splice(i, 1);
  st.inerted.forEach(function(x) { x.inert = false; });
  // Back to the opener, unless focus already moved somewhere live outside.
  var ae = document.activeElement;
  var lost = !ae || ae === document.body || el2.contains(ae);
  var to = st.data.returnFocus ? resolveEl(st.data.returnFocus) : st.opener;
  if (lost && to && to !== document.body && to.isConnected && shown(to) && !(to.closest && to.closest('[inert]')))
    to.focus({ preventScroll: true });
}

me.modals = [];
me.menu = null;   // the open non-modal popup (menus), if any

document.addEventListener('keydown', function(e) {
  if (e.isComposing || e.defaultPrevented) return;
  // An open menu takes Escape first (also when it sits inside a dialog).
  if (e.key == 'Escape' && me.menu) {
    var m = me.menu;
    if (shown(m.el)) {
      e.preventDefault();
      me.closePopup(m.data);
      if (m.trigger && m.trigger.isConnected) m.trigger.focus({ preventScroll: true });
      return;
    }
    me.menu = null;
  }
  var top = me.modals[me.modals.length - 1];
  if (!top) return;
  if (e.key == 'Escape' && !top.data.noEscape && !(e.target && e.target.tagName == 'SELECT')) {
    e.preventDefault();
    if (typeof top.data.escape == 'function') top.data.escape();
    else {
      var c = closersOf(top.el, top.data).filter(shown)[0];
      if (c) c.click(); else me.closePopup(top.data);
    }
  } else if (e.key == 'Tab') {
    // Wrap Tab inside the dialog (inert covers the rest; this keeps focus
    // off the browser chrome and works where inert is missing).
    var f = focusables(top.el);
    if (f.length == 0) { e.preventDefault(); return; }
    var first = f[0], last = f[f.length - 1];
    if (!top.el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

// Safety net: a page that hides or removes a modal itself, without
// closePopup(), must not leave everything else inert (inert blocks the
// mouse too).
setInterval(function() {
  me.modals.slice().forEach(function(st) {
    if (!st.el.isConnected || !shown(st.el)) closeModalA11y(st.el);
  });
}, 400);

me.initPopups = function(el) {
  el.querySelectorAll('.popupmenu').forEach(function(p) {
    var d0 = readData(p, 'popup');
    if (d0 && !d0.modal) {
      p.setAttribute('aria-haspopup', 'true');
      p.setAttribute('aria-expanded', 'false');
    }
    p.addEventListener('click', function(event) {
      var data = readData(this, 'popup');
      if (data) {
        data.clientX = event.clientX;
        data.clientY = event.clientY;
        data.trigger = this;
        // A keyboard click has no pointer position: open at the trigger.
        if (!event.clientX && !event.clientY) {
          var r = this.getBoundingClientRect();
          data.clientX = r.left + r.width / 2;
          data.clientY = data.modal ? r.top + r.height / 2 : r.bottom;
          data.byKeyboard = true;
        }
        me.popup(data);
      }
    });
  });
};

me.closePopup = function(data, cb) {
  var el2 = resolveEl(data.selector);
  if (data && data.modal) {
    // Already closing (a ✕ can be wired to close twice): nothing more to do.
    if (data.closed) return;
    // Mark closed first, so an open still animating won't attach re-centring after this
    data.closed = true;
    closeModalA11y(el2);
    // Stop re-centring before the close animation starts, so they don't fight it
    if (data.resizeObserver) { data.resizeObserver.disconnect(); data.resizeObserver = null; }
    if (data.reflow) { window.removeEventListener('resize', data.reflow); data.reflow = null; }
    animateTo(el2, {
      left: data.clientX + 'px',
      top: data.clientY + 'px',
      width: '0px',
      height: '0px',
      opacity: '0'
    }, 300, function() {
      el2.style.display = 'none';
      // Restore original dimensions for next time
      setStyles(el2, { width: '', height: '', opacity: '1' });
      if (cb) cb();
      if (data.close) data.close();
    });
  } else {
    el2.style.display = 'none';
    if (data.trigger) data.trigger.setAttribute('aria-expanded', 'false');
    if (me.menu && me.menu.data === data) me.menu = null;
    if (data.close) data.close();
  }

  if (data.bg) {
    var bg = data.bg;
    fadeOut(bg, 300, function() { bg.remove(); });
  }
}

me.popup = function(data, cb) {
  var el2 = resolveEl(data.selector);
  if (!el2) {
      console.error("Popup selector not found:", data.selector);
      return;
  }

  if (data.modal) {
    data.closed = false;
    var bg = data.bg = document.createElement('div');
    bg.className = 'greyedout';
    bg.style.display = 'none';
    // A dialog opened over another (a confirm over Edit user): its backdrop
    // and card stack above the open one, so the one below is dimmed too.
    var depth = me.modals.length;
    if (depth) bg.style.zIndex = String(14 + 2 * depth);
    document.body.appendChild(bg);
    fadeIn(bg, 300);
    openModalA11y(el2, data);

    // Correctly measure the dimensions of the hidden modal
    setStyles(el2, { position: 'absolute', visibility: 'hidden', display: 'block' });
    var w = el2.offsetWidth;
    var h = el2.offsetHeight;
    setStyles(el2, { position: '', visibility: '', display: '' }); // Reset styles

    // Set initial state for animation
    setStyles(el2, {
      display: 'block',
      position: 'fixed',
      zIndex: depth ? String(15 + 2 * depth) : '15',
      width: '0px',
      height: '0px',
      top: data.clientY + 'px',
      left: data.clientX + 'px',
      opacity: '0'
    });

    var x = Math.max(16, (window.innerWidth - w) / 2);
    var y = Math.max(16, (window.innerHeight - h) / 2);

    // Animate to final state, including height
    animateTo(el2, {
      left: x + 'px',
      top: y + 'px',
      width: w + 'px',
      height: h + 'px',
      opacity: '1'
    }, 400, function() {
      // After animation, remove fixed width/height so it can be responsive
      setStyles(el2, { width: '', height: '' });
      // Keep the card on screen and centred as it grows or the window resizes.
      // Skip when it was closed again before this open finished.
      if (!data.closed) {
        data.reflow = function() {
          el2.style.left = Math.max(16, (window.innerWidth - el2.offsetWidth) / 2) + 'px';
          el2.style.top = Math.max(16, (window.innerHeight - el2.offsetHeight) / 2) + 'px';
        };
        data.resizeObserver = new ResizeObserver(data.reflow);
        data.resizeObserver.observe(el2);
        window.addEventListener('resize', data.reflow);
        data.reflow();
        focusInto(el2, data);
      }
      if (cb) cb();
    });

  } else {
    // --- Non-Modal Popups (like context menus) ---
    // Position and display the popup off-screen to guarantee correct measurement
    setStyles(el2, {
      position: 'fixed',
      zIndex: '20',
      left: '-9999px',
      top: '-9999px',
      display: 'block',
      visibility: 'visible'
    });

    var popWidth = el2.offsetWidth;
    var popHeight = el2.offsetHeight;

    var x = data.clientX;
    var y = data.clientY;

    // Prevent menu from going off-screen
    if (x + popWidth > window.innerWidth) {
        x = window.innerWidth - popWidth - 10;
    }
    if (y + popHeight > window.innerHeight) {
        y = window.innerHeight - popHeight - 10;
    }

    // Now set the final on-screen position
    el2.style.left = x + 'px';
    el2.style.top = y + 'px';

    // Add a one-time click handler to the document to close the popup
    setTimeout(function() {
      document.addEventListener('click', function(e) {
        if (el2 !== e.target && !el2.contains(e.target)) {
          me.closePopup(data);
        }
      }, { once: true });
    }, 50);

    me.menu = { data: data, el: el2, trigger: data.trigger };
    if (data.trigger) data.trigger.setAttribute('aria-expanded', 'true');
    // Opened from the keyboard: move into the menu.
    if (data.byKeyboard) { var f0 = focusables(el2)[0]; if (f0) f0.focus({ preventScroll: true }); }

    if (cb) cb();
  }

  var sel = data.closeselector ? data.closeselector : '.popupcard-close';
  var closers = typeof sel === 'string' ? el2.querySelectorAll(sel) : [sel];
  closers.forEach(function(closer) {
    // onclick assignment replaces any prior handler (the .off().on() semantics)
    closer.onclick = function() { me.closePopup(data); };
  });
};

// d: title, text (the field's label), subtext (the hint), ok (the button),
// value, validate(value), error, cb(value).
// title, text, subtext and ok take HTML. Escape anything a user or a peer
// wrote: ui.escHTML(text). value and error are plain text: pass them as
// they are, the kit escapes value itself.
me.prompt = function(d) {
  var val = escHTML(d.value ? d.value : "");
  var sub = d.subtext ? d.subtext : "";
  var ok = d.ok ? d.ok : "ok";

  var el = fromHTML(`
    <div class="fixed-wrap">
      <div class="card modal mydialog">
        <div class="pad16 card-header dialog-header">
          <span class="title">${d.title}</span>
          <button type="button" class="popupcard-close close-prompt-dialog" aria-label="Close">
             <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div class="pad16">
          <label class="textinputlabel" for="prompt-input-${me.UUID}">${d.text}</label>
          <input class="textinput" type="text" id="prompt-input-${me.UUID}" value="${val}">
        </div>
        <div class="subtext card-description pad16" style="padding-top:0;">${sub}</div>
        <div class="card-button-wrap">
          <button type="button" class="continuebutton coloredbutton">${ok}</button>
        </div>
      </div>
    </div>
  `);

  document.body.appendChild(el);
  d.selector = el.querySelector('.card');
  d.closeselector = el.querySelector('.close-prompt-dialog');
  d.modal = true;
  d.close = function() { el.remove(); };
  d.clientX = window.innerWidth / 2;
  d.clientY = window.innerHeight / 2;

  me.popup(d, function() {
    var input = el.querySelector('input.textinput');
    input.select();
    input.focus();
  });

  el.querySelector('input.textinput').addEventListener('keydown', function(e) {
    if (e.key == 'Enter') { e.preventDefault(); el.querySelector('.continuebutton').click(); }
  });

  el.querySelector('.continuebutton').addEventListener('click', function() {
    var val = el.querySelector('input.textinput').value;
    if (d.validate) {
      if (d.validate(val)) {
        d.cb(val);
        me.closePopup(d);
      } else {
        // Say what is wrong, as text (d.error, else the hint), not by colour only.
        var sub = el.querySelector('.subtext');
        sub.style.color = "var(--error-color)";
        if (!sub.id) sub.id = uid('prompt-err');
        sub.setAttribute('role', 'alert');
        var why = d.error || sub.textContent || 'Check this value.';
        sub.textContent = '';
        setTimeout(function() { sub.textContent = why; }, 60);
        var inp = el.querySelector('input.textinput');
        inp.setAttribute('aria-invalid', 'true');
        describedBy(inp, sub.id, true);
        inp.focus();
      }
    } else {
      d.cb(val);
      me.closePopup(d);
    }
  });
};

// d: title, text, ok and cancel (the buttons), cb(confirmed).
// title, text, ok and cancel take HTML. Escape anything a user or a peer
// wrote: ui.escHTML(text).
me.confirm = function(d) {
    var text = d.text ? d.text : "";
    var ok = d.ok ? d.ok : "OK";
    var cancel = d.cancel ? d.cancel : "Cancel";

    var el = fromHTML(`
    <div class="fixed-wrap">
        <div class="card modal mydialog">
            <div class="pad16 card-header dialog-header">
                <span class="title">${d.title}</span>
                 <button type="button" class="popupcard-close close-prompt-dialog" aria-label="Close">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                 </button>
            </div>
            <div class="subtext card-description pad16">${text}</div>
            <div class="card-button-wrap">
                <button type="button" class="cancelbutton regularbutton">${cancel}</button>
                <button type="button" class="continuebutton coloredbutton">${ok}</button>
            </div>
        </div>
    </div>`);

    document.body.appendChild(el);
    d.selector = el.querySelector('.card');
    d.closeselector = '.close-prompt-dialog, .cancelbutton';
    d.modal = true;
    d.close = function() { el.remove(); };
    d.clientX = window.innerWidth / 2;
    d.clientY = window.innerHeight / 2;
    // A confirmation is an alertdialog described by its text; focus starts
    // on Cancel (the safe choice) and Escape means Cancel.
    d.role = 'alertdialog';
    var txt = el.querySelector('.subtext');
    txt.id = uid('dlg-text');
    d.selector.setAttribute('aria-describedby', txt.id);
    if (!d.focus) d.focus = el.querySelector('.cancelbutton');
    if (!d.escape) d.escape = function() { el.querySelector('.cancelbutton').click(); };

    me.popup(d);

    el.querySelector('.continuebutton').addEventListener('click', function() {
        if (d.cb) d.cb(true); // Confirm true
        me.closePopup(d);
    });

    el.querySelector('.cancelbutton').addEventListener('click', function() {
        if (d.cb) d.cb(false); // Confirm false
        me.closePopup(d);
    });
};


me.initProgress = function(el) {
  el.querySelectorAll('.progressbar').forEach(function(bar) {
    bar.innerHTML = '<div class="progressbar-inner"></div>';
    bar.dataset.percent = 0;
    bar.indeterminate = false;
    bar.setProgress = function(val) {
      var progbar = this.querySelector('.progressbar-inner');
      if (val == 'indeterminate') {
        this.indeterminate = true;
        progbar.style.transition = 'all 0.8s ease-in-out';
        progbar.style.animation = 'indeterminate-progress 2s infinite linear';
        if (!document.getElementById('indeterminate-keyframes')) {
          var st = document.createElement('style');
          st.id = 'indeterminate-keyframes';
          st.textContent = '@keyframes indeterminate-progress { 0% { left: -50%; width: 50%; } 100% { left: 100%; width: 50%; } }';
          document.head.appendChild(st);
        }
      } else {
        this.indeterminate = false;
        progbar.style.animation = 'none';
        progbar.style.transition = 'width 0.3s ease';
        progbar.style.width = val + '%';
        progbar.style.left = '0%';
        this.dataset.percent = val;
      }
    };
  });
};


if (typeof componentHandler == 'undefined') componentHandler = {
  upgradeAllRegistered: function() {}
};
