var me = document.body.ui = this;
var ME = document.getElementById(me.UUID);

// The one phone breakpoint (DESIGN.md §X.15): a window under 760 px is a
// phone. It is set here and nowhere else: scripts read document.body.ui.phone
// (a MediaQueryList) or .PHONE (760) instead of writing their own number, and
// wait for 'nb-ui-ready' if app.ui hasn't loaded yet. A media query can't read a
// CSS variable, so stylesheets write @media (max-width: 759px); the design
// check allows only 760 there. A header goes compact when it doesn't fit,
// not at a width (ui.fit).
me.PHONE = 760;
me.phone = window.matchMedia('(max-width: ' + (me.PHONE - 1) + 'px)');

// The kit's version (kit v1, "Older peers"). An app on the kit can be
// published to a device whose Newbound is older, so its app.ui lacks what
// the app uses. The app checks this once, first thing in its uiReady, before
// it touches anything new, and says so in its own words instead of breaking:
//   me.uiReady = function(ui) {
//     if (!(ui.version >= 4)) { ME.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
//     ...
// 1: ui.theme, ui.route, ui.go, ui.you (DESIGN.md v1.13, the plumbing PR).
// 2: the parts: ui.state, ui.loading, ui.toast, ui.banner, ui.table,
// ui.pagefind, ui.confirmDelete, ui.connbar, ui.find, ui.system, ui.noAccess
// (the parts PR).
// 3: the page frame's regions (.nb-frame, ui.regions), the room color
// (--room, ui.room) and the keyboard and touch pass (the kit-finish PR).
// 4: fields, checkbox rows, switches, side lists, popovers, drawers and
// sheets, counts: ui.field, ui.check, ui.sw, ui.side, ui.pop, ui.drawer,
// ui.rowMenu (the kit-parts-2 PR).
// 5: the kit gaps PR: the page action an app changes after load (app:header's
// setAction and setBusy), a table cell's second line and a row's icon
// (ui.table's sub and icon), the spot under the header (ui.slot,
// ui.topBanner), ui.when's year, one floating piece at a time, the [hidden]
// rule, and uiReady once the header is in. An app checks the version it
// needs: >= 4 for the parts of 4, >= 5 for these.
// 6: help (§X.13): ui.help, the one help panel ? opens, with the app's own
// guide from its library; ui.md, the Markdown the guides are written in; a
// drawer beside the page (ui.drawer's beside).
// 7: ⚙ in every app (§X.2, §X.12 v1.17): ui.thisApp, the This app section
// that ends every app's settings drawer, and the helpers it shares with
// Applications' Details drawer (ui.appRecord, ui.appDetails, ui.appEditHref,
// ui.appTurnOff). app:header's ⚙ shows in every app; one with no settings
// of its own gets the kit's "<App> settings" drawer.
// 8: header add-ons: app:header shows the buttons a library declares in its
// _ASSETS/header.json (app.app.header_addons) after ?'s line, before the
// bell, each opening the library's control in the drawer beside the page
// (header.api.addons(), nb-header-addon {id, open}); ui.context(), what's on
// screen for such a helper, and ui.context.add(key, fn) for a page's facts.
// 9: Applications ▸ Themes (§X.17, v1.18): ui.theme.mine(), save(list, cb),
// css(theme, cb), base(id), tryOn(theme, cb) and tryOff(): the themes a
// person made, kept in their own record (app.app.set_look), cssWith(theme,
// baseCss) at once for a preview, trying(), and a theme on
// this tab only; the You menu's More themes… row.
// 10: a built-in theme's script (its control's js facet), started and
// stopped with its theme, also for a theme made from it, and its effects:
// ui.theme.effects(), ui.theme.effect(id, value), 'nb-theme-fx'.
// 11: Applications home (§X.5, §X.25): ui.home, the person's own order,
// folds, icons and room colors (app.app.home, set_home), with iconOf for
// every place an app's picture shows; ui.room.auto; ui.panelsOver.
// 12: a theme that needs a graphics card (Half-Light's lamp): a computer
// without one shows Graphite instead, per browser, and the person's theme
// stays theirs: ui.theme.picked(), device(), force(on), the script's
// fx.weak(why), 'nb-theme-device'. An app's tile as a kit part for a theme
// (.nb-tile, data-nb-app, data-nb-tile, .nb-tile-face/-name/-more/-badge;
// Applications draws them), ui.room.glyph (an app's icon without its tile),
// one app.apps for all the rooms a page asks about. Failures you've seen:
// data-nb-fail and ui.seen.
// 15: Made by others (§X.23, v1.19): ui.madeByOthers, the notice of what an
// app uses that we didn't write, read from its `notices` command; the row in
// This app; the section that ends ? › How it works; Device settings' list
// (ui.noticesAll). ui.notices, ui.hasNotices, ui.noticesLine.
// 16: the kit's base is look-neutral: app.ui's sheet is the shape and what
// both looks share, Half-Light the full look on it, and Graphite the flat
// look, app.graphite's css (its palette and a few rules), loaded after it
// (the style element 'nb-flat-css').
// 17: Show edges and Motion, the person's own (⚙ ▸ Look): ui.look, and
// :root[data-nb-edges] and :root[data-nb-still] for a look to draw.
me.version = 17;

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

// --- Show edges and Motion (⚙ ▸ Look, Half-Light step 2) ---
// Two settings of the person's, kept in this browser like the lamp
// (localStorage 'nb-look', {edges, motion}), for every app and both looks.
// Show edges (default off): buttons and fields keep their shape when you
// don't point at them, :root[data-nb-edges]; each look draws it (Graphite:
// a line round its quiet and icon buttons; Half-Light: its touch-screen
// edges). Motion: 'auto' (default, like your device: still when the system
// asks for less motion), 'on' or 'off'. When nothing is to move,
// :root[data-nb-still] is set, the one flag a look reads (Half-Light's
// lamp, candle, glimmer, passage, door and grow-in); a theme's script reads
// it as fx.motion() false. ui.look: get(id), set(id, value) (null: back to
// its default), still(), changed() (true while one isn't its default). The
// document gets 'nb-look' {id, value, still} when one changes (here, in
// another tab, or the system's setting while Motion is Like your device).
var LOOK_KEY = 'nb-look', LOOK_DEF = { edges: false, motion: 'auto' };
var LOOK_LESS = window.matchMedia('(prefers-reduced-motion: reduce)');
function lookAll() {
  var a = {};
  try { a = JSON.parse(localStorage.getItem(LOOK_KEY) || '{}') || {}; } catch (x) {}
  return {
    edges: typeof a.edges == 'boolean' ? a.edges : LOOK_DEF.edges,
    motion: ['auto', 'on', 'off'].indexOf(a.motion) > -1 ? a.motion : LOOK_DEF.motion
  };
}
function lookStill(a) { a = a || lookAll(); return a.motion === 'off' || (a.motion === 'auto' && LOOK_LESS.matches); }
function lookApply(id) {
  var R = document.documentElement, a = lookAll(), still = lookStill(a);
  var was = [R.hasAttribute('data-nb-edges'), R.hasAttribute('data-nb-still')];
  R.toggleAttribute('data-nb-edges', a.edges);
  R.toggleAttribute('data-nb-still', still);
  if (id || was[0] !== a.edges || was[1] !== still) {
    document.dispatchEvent(new CustomEvent('nb-look', { detail: { id: id || null, value: id ? a[id] : null, still: still } }));
  }
}
me.look = {
  get: function(id) { return lookAll()[id]; },
  set: function(id, v) {
    if (!(id in LOOK_DEF)) return false;
    var a = lookAll();
    if (v === null || v === undefined) v = LOOK_DEF[id];
    if (id === 'edges' && typeof v != 'boolean') return false;
    if (id === 'motion' && ['auto', 'on', 'off'].indexOf(v) < 0) return false;
    a[id] = v;
    var keep = {};
    for (var k in a) if (a[k] !== LOOK_DEF[k]) keep[k] = a[k];
    try { if (Object.keys(keep).length) localStorage.setItem(LOOK_KEY, JSON.stringify(keep)); else localStorage.removeItem(LOOK_KEY); } catch (x) {}
    lookApply(id);
    return true;
  },
  still: function() { return lookStill(); },
  changed: function() { var a = lookAll(); return Object.keys(LOOK_DEF).some(function(k) { return a[k] !== LOOK_DEF[k]; }); }
};
lookApply(null);
LOOK_LESS.addEventListener('change', function() { lookApply(null); });
window.addEventListener('storage', function(e) { if (e.key === LOOK_KEY || e.key === null) lookApply(null); });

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
// 'nb-theme' {id} when it changes, here or in another tab. A built-in theme
// may bring a script too (below: ui.theme.effects, ui.theme.effect).
var THEME_KEY = 'nb-theme', THEME_CSS_KEY = 'nb-theme-css', THEME_DEFAULT = 'graphite';
var THEMES = [
  { id: 'graphite', name: 'Graphite', builtIn: true, lib: 'app', ctl: 'graphite' },
  { id: 'half-light', name: 'Half-Light', builtIn: true, lib: 'app', ctl: 'half_light', gpu: true }
];
// The themes the person made on Applications ▸ Themes (§X.17, v1.18), from
// their own record (app.app.theme's "themes"; saved with app.app.set_look):
// {id, name, from, base, room, ver, saved, v}. A theme of yours is its base's
// css (graphite: none; half-light: app.half_light's) with the base's id
// changed to its own, and then its values v: token names and short values,
// written under :root[data-theme="<id>"]. So a copy keeps only what the
// person changed, and an update of its base still reaches it. Only colors
// and sizes get through (MINE_VAL): no rule, no url(), no @import.
// This browser keeps a copy of the list ('nb-themes-mine') so the You menu
// can name the theme in use before the record answers.
var MINE = [], MINE_KEY = 'nb-themes-mine';
var MINE_ID = /^[a-z0-9._:-]{1,64}$/, MINE_KEYNAME = /^[a-z0-9-]{1,32}$/, MINE_VAL = /^[A-Za-z0-9#.,%() \/-]{1,48}$/;
function mineClean(list) {
  var out = [], seen = {};
  (Array.isArray(list) ? list : []).forEach(function(t) {
    if (!t || typeof t != 'object' || !MINE_ID.test(String(t.id || '')) || t.id === 'graphite' || t.id === 'half-light' || seen[t.id]) return;
    if (t.base !== 'graphite' && t.base !== 'half-light') return;
    var v = {};
    Object.keys(t.v && typeof t.v == 'object' ? t.v : {}).forEach(function(k) {
      var x = String(t.v[k]);
      if (MINE_KEYNAME.test(k) && MINE_VAL.test(x) && !/url|expression/i.test(x)) v[k] = x;
    });
    seen[t.id] = 1;
    out.push({ id: t.id, name: String(t.name || t.id).slice(0, 64), from: String(t.from || '').slice(0, 64), base: t.base,
      room: !!t.room, ver: +t.ver || 1, saved: +t.saved || 0, v: v });
  });
  return out;
}
function mineSet(list) {
  MINE = mineClean(list);
  try { localStorage.setItem(MINE_KEY, JSON.stringify(MINE.map(function(t) { return { id: t.id, name: t.name, base: t.base, room: t.room, v: t.v }; }))); } catch (x) {}
}
try { MINE = mineClean(JSON.parse(localStorage.getItem(MINE_KEY) || '[]')); } catch (x) {}
function mineOf(id) {
  for (var i = 0; i < MINE.length; i++) if (MINE[i].id === id) return MINE[i];
  return null;
}
function themeOf(id) {
  for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
  return null;
}
// a theme of yours as css, from its base's css
function mineCSS(t, baseCss) {
  var css = String(baseCss || '').split('data-theme="' + t.base + '"').join('data-theme="' + t.id + '"');
  // tm- keys are the editor's own (what the person picked, before edges and
  // the rest are worked out): kept with the theme, never written as css
  var v = mineClean([t])[0], keys = v ? Object.keys(v.v).filter(function(k) { return k.indexOf('tm-') !== 0; }) : [];
  if (keys.length) css += '\n/* ' + String(v.name).replace(/\*\//g, '') + ', made from ' + v.base + ' */\n:root[data-theme="' + v.id + '"] {\n'
    + keys.map(function(k) { return '  --' + k + ': ' + v.v[k] + ';'; }).join('\n') + '\n}\n';
  return css;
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
  flatShow(flatFor(id));
  if (was !== id) document.dispatchEvent(new CustomEvent('nb-theme', { detail: { id: id } }));
}
// --- The flat look (kit 16, DESIGN.md §X.17) ---
// app.ui's sheet is the kit's base: the parts' shape and all that every look
// shares. Half-Light (app.half_light) is the full look on top of it. Graphite
// is the same parts flat: app.graphite's css, its palette and the few rules
// Half-Light draws its own way. It goes right after this sheet (the place in
// the cascade those rules had in it) whenever the look on the page isn't made
// from Half-Light: Graphite, a theme made from it, a weak computer's
// Graphite. It never comes with Half-Light, and Graphite never loads
// Half-Light's sheet or a script. This browser keeps a copy ('nb-flat-css'),
// so the page draws it in the same moment as this sheet; it's read again on
// each page, and without a copy yet the app's uiReady waits for it.
var FLAT_KEY = 'nb-flat-css', FLAT = { css: null, asked: false, done: false, wait: [] };
try { FLAT.css = localStorage.getItem(FLAT_KEY); } catch (x) {}
// a theme tried in this tab that isn't saved yet (the Themes editor's) has
// no base in ui.theme.base: tryOn keeps it here
var FLAT_BASE = {};
function flatFor(id) { return (me.theme.base(id) || FLAT_BASE[id] || THEME_DEFAULT) !== 'half-light'; }
function flatShow(on) {
  var st = document.getElementById('nb-flat-css');
  if (!on) { if (st) st.parentNode.removeChild(st); return; }
  if (!st) {
    st = document.createElement('style');
    st.id = 'nb-flat-css';
    var base = ME && ME.querySelector(':scope > style');
    if (base) base.parentNode.insertBefore(st, base.nextSibling);
    else document.head.appendChild(st);
  }
  if (FLAT.css != null && st.textContent !== FLAT.css) st.textContent = FLAT.css;
  flatRead();
}
function flatRead() {
  if (FLAT.asked) return;
  FLAT.asked = true;
  lookupID('app', 'graphite', function(cid) {
    json('../app/read', 'lib=app&id=' + encodeURIComponent(cid), function(r) {
      var css = r && r.status == 'ok' && r.data ? (r.data.css || '') : null;
      if (css !== null) {
        FLAT.css = css;
        try { localStorage.setItem(FLAT_KEY, css); } catch (x) {}
        var st = document.getElementById('nb-flat-css');
        if (st && st.textContent !== css) st.textContent = css;
      }
      FLAT.done = true;
      var q = FLAT.wait;
      FLAT.wait = [];
      q.forEach(function(f) { f(); });
    });
  });
}
// the app's uiReady: at once with a copy (or with Half-Light), else once read
function afterFlat(fn) {
  if (FLAT.css != null || FLAT.done || !document.getElementById('nb-flat-css')) fn();
  else FLAT.wait.push(fn);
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
  var m = id && typeof id == 'object' ? id : mineOf(id);
  if (m) return themeCSS(m.base, function(b) { cb(b === null ? null : mineCSS(m, b)); });
  var t = themeOf(id);
  if (!t) return cb(null);
  if (id === THEME_DEFAULT) return cb('');
  lookupID(t.lib, t.ctl, function(cid) {
    json('../app/read', 'lib=' + encodeURIComponent(t.lib) + '&id=' + encodeURIComponent(cid), function(r) {
      cb(r && r.status == 'ok' && r.data ? (r.data.css || '') : null);
    });
  });
}
// A theme that needs a graphics card (kit 12; THEMES' gpu): Half-Light, for
// its moving lamp. A computer without one shows Graphite instead, so it stays
// quick: found by the graphics driver's name (checked here, once per
// browser) or by the theme's script when its first frames come slowly
// (fx.weak). Per browser, in localStorage 'nb-theme-device' ({gl: the
// driver, weak, why, force}); force is the person's "show it here anyway"
// (Applications ▸ Themes). The person's theme stays theirs: their record and
// their other devices never change. This browser's copy ('nb-theme',
// 'nb-theme-css') is what this device shows, so the head lines draw Graphite
// before the body; 'nb-theme-pick' keeps the person's own for picked().
var DEV_KEY = 'nb-theme-device', PICK_KEY = 'nb-theme-pick', PICK = null;
var SOFT_GL = /swiftshader|llvmpipe|softpipe|software|basic render|offscreen/i;
try { PICK = localStorage.getItem(PICK_KEY) || null; } catch (x) {}
function devRead() {
  try { var d = JSON.parse(localStorage.getItem(DEV_KEY) || '{}'); return d && typeof d == 'object' ? d : {}; } catch (x) { return {}; }
}
function devSave(d) { try { localStorage.setItem(DEV_KEY, JSON.stringify(d)); } catch (x) {} }
function needsGpu(id) { var b = me.theme.base(id), t = b && themeOf(b); return !!(t && t.gpu); }
// the graphics driver's name, asked once per browser: a software one means
// there is no graphics card
function devCheck() {
  var d = devRead();
  if (d.gl != null || d.weak) return d;
  var r = '', g = null;
  try {
    g = document.createElement('canvas').getContext('webgl');
    if (g) {
      var x = g.getExtension('WEBGL_debug_renderer_info');
      r = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || '');
      var lose = g.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch (x) {}
  d.gl = r || 'none';
  if (!g || SOFT_GL.test(r)) { d.weak = true; d.why = 'it has no graphics card for the moving light'; }
  devSave(d);
  return d;
}
// the theme this device shows for the person's theme
function shownFor(id) {
  if (!needsGpu(id)) return id;
  var d = devCheck();
  return d.weak && !d.force ? THEME_DEFAULT : id;
}
function themeUse(id, css) {
  TRY = null;
  PICK = id;
  try { localStorage.setItem(PICK_KEY, id); } catch (x) {}
  var s = shownFor(id);
  if (s !== id) { id = s; css = ''; }
  themeApply(id, css);
  themeCache(id, css);
}
// what this device shows changed (force, or found weak): the person's theme
// again, through shownFor; a theme being tried stays on until it ends
function devReapply() {
  var p = me.theme.picked();
  themeCSS(p, function(css) {
    if (css === null) { p = THEME_DEFAULT; css = ''; }
    if (!TRY) themeUse(p, css);
    else { var s = shownFor(p); themeCache(s, s === p ? css : ''); }
    document.dispatchEvent(new CustomEvent('nb-theme-device', { detail: me.theme.device() }));
  });
}
// Try in this tab (§X.17, v1.18): a theme on this page only, nothing saved
// or kept for the next page; tryOff() puts the person's own theme back.
var TRY = null;
function themeSaved() { var c = themeCached(); return c.id; }
me.theme = {
  // the theme on the page: the one being tried, else the person's
  current: themeNow,
  // the person's own theme (kit 12): the one current() shows, except while
  // one is tried in this tab or when this device shows Graphite for it
  picked: function() { return PICK || themeSaved(); },
  // this device and the person's theme (kit 12): needs (their theme needs a
  // graphics card), weak (this computer has none, or drew it slowly), why
  // (in words), force (shown here anyway), shown (what this device shows)
  device: function() {
    var p = me.theme.picked(), d = devRead();
    return { needs: needsGpu(p), weak: !!d.weak, why: String(d.why || ''), force: !!d.force, shown: shownFor(p) };
  },
  // true: show a theme that needs a graphics card here anyway; false: let
  // this computer decide again (it checks its graphics card once more)
  force: function(on) {
    var d = devRead();
    if (on) d.force = true;
    else d = {};
    devSave(d);
    devReapply();
  },
  // the built-ins, and the theme in use when it is one of yours (the You
  // menu's rows); mine() lists all of yours
  list: function() {
    var out = THEMES.map(function(t) { return { id: t.id, name: t.name, builtIn: true }; });
    var cur = me.theme.picked(), m = mineOf(cur);
    if (!themeOf(cur)) out.push({ id: cur, name: m ? m.name : cur, builtIn: false, mine: !!m });
    return out;
  },
  mine: function() { return JSON.parse(JSON.stringify(MINE)); },
  // the person's whole list of their own themes, saved in their record;
  // the theme in use follows at once (gone from the list: back to Graphite)
  save: function(list, cb) {
    cb = cb || function() {};
    var clean = mineClean(list);
    json('../app/set_look', 'themes=' + encodeURIComponent(JSON.stringify(clean)), function(r) {
      if (!r || r.status != 'ok') return cb(r || { status: 'err', msg: 'No answer from this device.' });
      mineSet(r.data && r.data.themes);
      var id = (r.data && r.data.theme) || THEME_DEFAULT;
      themeCSS(id, function(css) {
        if (css === null) { id = THEME_DEFAULT; css = ''; }
        if (TRY) themeCache(id, css); else themeUse(id, css);
        document.dispatchEvent(new CustomEvent('nb-themes-mine', { detail: { themes: me.theme.mine() } }));
        cb(r);
      });
    });
  },
  // a theme's css: a built-in's id, one of yours, or a draft {id, base, v}
  css: function(t, cb) { themeCSS(t, function(c) { cb(c); }); },
  // the same at once, when the base's css is at hand (the editor's preview)
  cssWith: function(t, baseCss) { return mineCSS(t, baseCss); },
  // the built-in a theme is made from ('graphite', 'half-light'), or null
  base: function(id) { var m = mineOf(id); return themeOf(id) ? id : m ? m.base : null; },
  tryOn: function(t, cb) {
    cb = cb || function() {};
    var id = t && typeof t == 'object' ? t.id : t;
    if (t && typeof t == 'object' && (t.base === 'graphite' || t.base === 'half-light')) FLAT_BASE[id] = t.base;
    themeCSS(t, function(css) {
      if (css === null) return cb({ status: 'err', msg: 'There is no theme ' + id + ' on this device.' });
      TRY = id;
      themeApply(id, css);
      document.dispatchEvent(new CustomEvent('nb-theme-try', { detail: { id: id } }));
      cb({ status: 'ok' });
    });
  },
  tryOff: function() {
    if (!TRY) return;
    TRY = null;
    var c = themeCached();
    themeApply(c.id, c.id === THEME_DEFAULT ? '' : c.css);
    document.dispatchEvent(new CustomEvent('nb-theme-try', { detail: { id: null } }));
  },
  trying: function() { return TRY; },
  // the running theme script's effects (kit 10, below)
  effects: function() {
    var f = FX, l = f && f.api && Array.isArray(f.api.effects) ? f.api.effects : [];
    return l.filter(function(e) { return e && e.id; }).map(function(e) {
      var o = {};
      for (var k in e) o[k] = e[k];
      o.value = fxGet(f, e.id);
      o['default'] = e.value;
      return o;
    });
  },
  effect: function(id, value) {
    var f = FX, e = fxDef(f, id);
    if (!e) return false;
    var v = value === null ? null : fxCheck(e, value);
    if (v === undefined) return false;
    var a = fxAll(), t = a[f.id] && typeof a[f.id] == 'object' ? a[f.id] : (a[f.id] = {});
    if (v === null || v === e.value) delete t[id]; else t[id] = v;
    try { localStorage.setItem(FX_KEY, JSON.stringify(a)); } catch (x) {}
    v = fxGet(f, id);
    try { if (typeof f.api.change == 'function') f.api.change(id, v); }
    catch (x) { console.warn('Theme ' + f.id + ': ' + x); }
    fxTell(f.id, id, v);
    return true;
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
  var c = themeCached(), s = shownFor(c.id);
  themeApply(s, s === THEME_DEFAULT ? '' : c.css);
  json('../app/theme', '', function(r) {
    if (!r || r.status != 'ok' || !r.data || !r.data.person) return;
    if (Array.isArray(r.data.themes)) { mineSet(r.data.themes); document.dispatchEvent(new CustomEvent('nb-themes-mine', { detail: { themes: me.theme.mine() } })); }
    var id = r.data.theme;
    themeCSS(id, function(css) {
      if (css === null) { id = THEME_DEFAULT; css = ''; }
      var now = themeCached(), s = shownFor(id), sc = s === id ? css : '';
      if (id !== PICK || s !== themeNow() || s !== now.id || sc !== now.css) themeUse(id, css);
    });
  });
})();
window.addEventListener('storage', function(e) {
  if (e.key === MINE_KEY || e.key === null) { try { MINE = mineClean(JSON.parse(localStorage.getItem(MINE_KEY) || '[]')); } catch (x) {} }
  if (e.key === PICK_KEY || e.key === null) { try { PICK = localStorage.getItem(PICK_KEY) || null; } catch (x) {} }
  if (e.key === DEV_KEY || e.key === null) document.dispatchEvent(new CustomEvent('nb-theme-device', { detail: me.theme.device() }));
  if (e.key === FLAT_KEY || e.key === null) {
    try { var f = localStorage.getItem(FLAT_KEY); if (f != null) { FLAT.css = f; var fs = document.getElementById('nb-flat-css'); if (fs && fs.textContent !== f) fs.textContent = f; } } catch (x) {}
  }
  if ((e.key === THEME_KEY || e.key === THEME_CSS_KEY || e.key === null) && !TRY) {
    var c = themeCached();
    themeApply(c.id, c.id === THEME_DEFAULT ? '' : c.css);
  }
});

// --- A theme's script (kit 10) ---
// A built-in theme may bring a script, its control's js facet, for what a
// stylesheet can't do (Half-Light's lamp that moves and lights up). Only the
// built-in themes in THEMES have one, and it runs only as just read from
// their control on this device, never from this browser's copy: a theme's
// script runs with the page's full rights. A theme of yours made from one
// (ui.theme.base) runs its base's script, with effect values of its own. It
// runs while its theme is on the page (picked, or tried in this tab) and
// stops cleanly when the theme changes, here or in another tab. Like the theme's css it hangs on
// the kit's parts and classes only, so it works on any app on the kit and an
// app that skips the kit never sees it.
// The facet is the body of function(ui, fx) and returns
//   { start(), stop(), change(id, value),
//     effects: [{ id, name, type: 'switch' | 'choice' | 'range', value (the
//       default), options: [{ value, name }] (choice), min, max, step, unit
//       (range), help, group (the heading ⚙ ▸ Look shows it under), detail
//       (true: shown there only with Show details) }] }
// fx gives it what app.ui takes back when it stops: on(target, type, fn,
// opts) a listener, add(el) an element, frame(fn) an animation frame,
// later(fn, ms) a timeout; and get(id) an effect's value, motion() false
// when nothing is to move (ui.look.still(): Motion Off, or Like your device
// with the system's Reduce motion; 'nb-look' tells when it changes), live()
// false once stopped.
// Each effect's value is kept per browser (localStorage 'nb-theme-fx',
// {theme: {effect: value}}), since what a device can draw is the device's.
// ui.theme.effects() → the running theme's effects, each with its value now
// ([] for none); ui.theme.effect(id, value) sets one (null: back to its
// default). The document gets 'nb-theme-fx' {theme, id, value} when the
// script starts or stops (id null) or an effect changes.
var FX_KEY = 'nb-theme-fx', FX = null;
function fxAll() {
  try { var a = JSON.parse(localStorage.getItem(FX_KEY) || '{}'); return a && typeof a == 'object' ? a : {}; }
  catch (x) { return {}; }
}
function fxDef(f, id) {
  var l = f && f.api && Array.isArray(f.api.effects) ? f.api.effects : [];
  for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return l[i];
  return null;
}
// a value the effect takes, or undefined
function fxCheck(e, v) {
  if (!e || v === undefined || v === null) return undefined;
  if (e.type == 'switch') return typeof v == 'boolean' ? v : undefined;
  if (e.type == 'range') {
    v = Number(v);
    if (!isFinite(v)) return undefined;
    return Math.min(e.max == null ? v : e.max, Math.max(e.min == null ? v : e.min, v));
  }
  if (e.type == 'choice') return (e.options || []).some(function(o) { return o.value === v; }) ? v : undefined;
  return undefined;
}
function fxGet(f, id) {
  var e = fxDef(f, id);
  if (!e) return undefined;
  var v = fxCheck(e, (fxAll()[f.id] || {})[id]);
  return v === undefined ? e.value : v;
}
function fxTell(theme, id, value) {
  document.dispatchEvent(new CustomEvent('nb-theme-fx', { detail: { theme: theme, id: id, value: value } }));
}
function fxStop() {
  var f = FX;
  if (!f) return;
  FX = null;
  f.on = false;
  try { if (f.api && typeof f.api.stop == 'function') f.api.stop(); }
  catch (x) { console.warn('Theme ' + f.id + ': its script did not stop cleanly: ' + x); }
  Object.keys(f.rafs).forEach(function(k) { cancelAnimationFrame(+k); });
  Object.keys(f.timers).forEach(function(k) { clearTimeout(+k); });
  f.offs.forEach(function(o) { try { o(); } catch (x) {} });
  f.els.forEach(function(e) { if (e && e.parentNode) e.parentNode.removeChild(e); });
  fxTell(null, null, null);
}
function fxStart(id, js) {
  if (FX && FX.id === id && FX.js === js) return;
  fxStop();
  var base = me.theme.base(id);
  if (!js || !base || !themeOf(base) || base === THEME_DEFAULT || id !== themeNow()) return;
  var f = { id: id, js: js, on: true, api: null, offs: [], els: [], rafs: {}, timers: {} };
  var fx = {
    theme: id,
    base: base,
    on: function(t, type, fn, o) { t.addEventListener(type, fn, o); f.offs.push(function() { t.removeEventListener(type, fn, o); }); },
    add: function(el) { f.els.push(el); return el; },
    frame: function(fn) {
      if (!f.on) return 0;
      var k = requestAnimationFrame(function(t) { delete f.rafs[k]; if (f.on) fn(t); });
      f.rafs[k] = 1;
      return k;
    },
    later: function(fn, ms) {
      if (!f.on) return 0;
      var k = setTimeout(function() { delete f.timers[k]; if (f.on) fn(); }, ms);
      f.timers[k] = 1;
      return k;
    },
    get: function(e) { return fxGet(f, e); },
    motion: function() { return !me.look.still(); },
    live: function() { return f.on; },
    // the script finds this computer too slow for it (kit 12): Graphite here
    // from now on, unless the person shows it here anyway or tries it in this
    // tab. True when Graphite takes over (the script is stopped right after).
    weak: function(why) {
      var t = themeOf(base);
      if (!f.on || TRY || !t || !t.gpu) return false;
      var d = devRead();
      if (d.force) return false;
      d.weak = true;
      d.why = String(why || 'it drew the moving light slowly').slice(0, 120);
      devSave(d);
      setTimeout(devReapply, 0);
      return true;
    }
  };
  try { f.api = (new Function('ui', 'fx', '"use strict";\n' + js))(me, fx) || {}; }
  catch (x) { console.warn('Theme ' + id + ': its script did not load: ' + x); return; }
  FX = f;
  try { if (typeof f.api.start == 'function') f.api.start(); }
  catch (x) { console.warn('Theme ' + id + ': its script did not start: ' + x); fxStop(); return; }
  fxTell(id, null, null);
}
// The script of a theme's base, read from its control (a theme without one,
// or Graphite: '').
function themeJS(id, cb) {
  var b = me.theme.base(id), t = b && themeOf(b);
  if (!t || b === THEME_DEFAULT) return cb('');
  lookupID(t.lib, t.ctl, function(cid) {
    json('../app/read', 'lib=' + encodeURIComponent(t.lib) + '&id=' + encodeURIComponent(cid), function(r) {
      cb(r && r.status == 'ok' && r.data && typeof r.data.js == 'string' ? r.data.js : '');
    });
  });
}
// The script follows the theme on the page: picked here or in another tab,
// tried in this tab (ui.theme.tryOn) or back (tryOff), or a theme of yours
// whose base becomes known when your list arrives.
function fxSync() {
  var id = themeNow(), b = me.theme.base(id);
  if (FX && FX.id !== id) fxStop();
  if (!b || b === THEME_DEFAULT || (FX && FX.id === id)) return;
  themeJS(id, function(js) { if (themeNow() === id) fxStart(id, js); });
}
document.addEventListener('nb-theme', fxSync);
document.addEventListener('nb-themes-mine', fxSync);
fxSync();
// another tab changed an effect: the script here follows
window.addEventListener('storage', function(e) {
  if ((e.key === FX_KEY || e.key === null) && FX && FX.api && typeof FX.api.change == 'function') {
    var f = FX;
    me.theme.effects().forEach(function(x) {
      try { f.api.change(x.id, x.value); } catch (y) {}
    });
    fxTell(f.id, null, null);
  }
});

// --- Failures you've seen (kit 12) ---
// A failure on a page is an element with data-nb-fail="<key>": the app's own
// name for that one failure (a run's id, a lost connection's time), so the
// next failure of the same thing is new again; data-nb-past on it once the
// thing works again. The person's seen list (app.app.seen, app.app.set_seen:
// their own runtime record) is shared by every page and every browser they
// sign in on: app.ui marks each failure in it data-nb-seen. Opening a failure
// (a click or Enter inside it) is seeing it; an app marks it too where seeing
// happens elsewhere (the bell: reading or removing the alert). How a failure
// looks is the theme's: Graphite shows it as it always did, Half-Light
// flashes a new one and keeps a solid red edge on a seen one until it works.
// Without a person (signed out, a device) the list lives as long as the page.
// ui.seen: has(key) (once ready(fn) has called fn), mark(keys, cb) (a key
// or a list), unseen(root) → the
// keys of the new failures under root (for a "Mark all as seen"). The
// document gets 'nb-seen' {keys} when keys are added.
var SEEN = { keys: {}, person: false, loaded: false, waiting: null, timer: 0 };
// the list is read once, the first time a page has a failure or marks one
// (a page without failures asks nothing)
function seenLoad(cb) {
  if (SEEN.loaded) return cb();
  if (SEEN.waiting) return SEEN.waiting.push(cb);
  SEEN.waiting = [cb];
  json('../app/seen', '', function(r) {
    SEEN.loaded = true;
    if (r && r.status == 'ok' && r.data) {
      SEEN.person = !!r.data.person;
      seenAdd(Array.isArray(r.data.keys) ? r.data.keys : []);
    }
    var w = SEEN.waiting;
    SEEN.waiting = null;
    w.forEach(function(f) { f(); });
  });
}
function seenPaint() {
  SEEN.timer = 0;
  document.querySelectorAll('[data-nb-fail]').forEach(function(e) {
    var on = !!SEEN.keys[e.getAttribute('data-nb-fail')];
    if (on !== e.hasAttribute('data-nb-seen')) e.toggleAttribute('data-nb-seen', on);
  });
}
function seenSoon() { if (!SEEN.timer) SEEN.timer = setTimeout(function() { seenLoad(seenPaint); }, 30); }
function seenAdd(keys) {
  var fresh = [];
  keys.forEach(function(k) {
    k = String(k || '');
    if (k && k.length <= 200 && !/[\u0000-\u001f\u007f]/.test(k) && !SEEN.keys[k] && fresh.indexOf(k) < 0) fresh.push(k);
  });
  fresh.forEach(function(k) { SEEN.keys[k] = true; });
  return fresh;
}
me.seen = {
  has: function(k) { return !!SEEN.keys[String(k)]; },
  ready: function(fn) { seenLoad(fn); },
  mark: function(keys, cb) {
    cb = cb || function() {};
    if (!SEEN.loaded) return seenLoad(function() { me.seen.mark(keys, cb); });
    var fresh = seenAdd(Array.isArray(keys) ? keys : [keys]);
    if (!fresh.length) return cb({ status: 'ok', data: { added: 0 } });
    seenPaint();
    document.dispatchEvent(new CustomEvent('nb-seen', { detail: { keys: fresh } }));
    if (!SEEN.person) return cb({ status: 'ok', data: { added: fresh.length, person: false } });
    // at most 100 a call, as the command takes them
    var left = fresh.slice(), last = null;
    (function next() {
      if (!left.length) return cb(last);
      json('../app/set_seen', 'keys=' + encodeURIComponent(left.splice(0, 100).join('\n')), function(r) { last = r; next(); });
    })();
  },
  unseen: function(root) {
    var out = [];
    (root || document).querySelectorAll('[data-nb-fail]:not([data-nb-past])').forEach(function(e) {
      var k = e.getAttribute('data-nb-fail');
      if (k && !SEEN.keys[k] && out.indexOf(k) < 0) out.push(k);
    });
    return out;
  }
};
if (document.querySelector('[data-nb-fail]')) seenSoon();
// opening a failure is seeing it
document.addEventListener('click', function(e) {
  var f = e.target && e.target.closest && e.target.closest('[data-nb-fail]');
  if (f) me.seen.mark(f.getAttribute('data-nb-fail'));
}, true);
// failures drawn later get their mark as they come
new MutationObserver(function(l) {
  for (var i = 0; i < l.length; i++) {
    if (l[i].type === 'attributes' && l[i].attributeName === 'data-nb-fail') return seenSoon();
    for (var j = 0; j < l[i].addedNodes.length; j++) {
      var n = l[i].addedNodes[j];
      if (n.nodeType === 1 && (n.hasAttribute('data-nb-fail') || n.querySelector('[data-nb-fail]'))) return seenSoon();
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-nb-fail'] });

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

// --- What's on screen: ui.context() (ui.version 8) ---
// For a helper beside the page (a header add-on): what this page shows, as
// {app, title, address, params, item, trail, help, page}. app: this page's
// app (the first part of its path); title: the header's title; address: the
// part after # and params, it read as ui.route reads it; item: an opened
// item's steps in the header ([{label}], none when nothing is open); trail:
// the last 10 different addresses this tab went to, oldest first ({app,
// address, t}, kept in sessionStorage 'nb-trail' on load and on every
// change of #); help: the help section ? would open now (null: its first
// step). ui.context.add(key, fn) adds a page's own facts: fn()'s answer is
// under page[key] (one that throws is left out). Nothing leaves the page.
var CTX_ADD = {};
var TRAIL_KEY = 'nb-trail', TRAIL_MAX = 10;
function trailRead() {
  try { var t = JSON.parse(sessionStorage.getItem(TRAIL_KEY) || '[]'); return Array.isArray(t) ? t : []; } catch (x) { return []; }
}
function trailNote() {
  var app = location.pathname.split('/')[1] || '', address = location.hash.replace(/^#/, '');
  var t = trailRead().filter(function(e) { return e && !(e.app === app && e.address === address); });
  t.push({ app: app, address: address, t: Date.now() });
  try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify(t.slice(-TRAIL_MAX))); } catch (x) {}
}
trailNote();
window.addEventListener('hashchange', trailNote);
function ctxHeader() {
  var h = document.querySelector('.nb-hdr'), c = h && h.parentElement;
  return c && c.api && c.api.getTitle ? c.api : null;
}
me.context = function() {
  var h = ctxHeader(), page = {};
  Object.keys(CTX_ADD).forEach(function(k) { try { page[k] = CTX_ADD[k](); } catch (x) {} });
  return {
    app: location.pathname.split('/')[1] || '',
    title: h ? h.getTitle() : document.title,
    address: location.hash.replace(/^#/, ''),
    params: parseAddress(location.hash),
    item: h ? h.getPath() : [],
    trail: trailRead(),
    help: typeof HELP !== 'undefined' ? (HELP.drawer && HELP.sec) || (!HELP.drawer && HELP.from) || HELP.here || null : null,
    page: page
  };
};
me.context.add = function(key, fn) {
  if (!key) return;
  if (typeof fn === 'function') CTX_ADD[key] = fn; else delete CTX_ADD[key];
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
    // known: Security answered (it doesn't when it is turned off)
    var w = { person: false, known: !!(r && r.status == 'ok') };
    var u = r && r.status == 'ok' && r.data && typeof r.data == 'object' ? r.data : r;
    // a signed-in person's record names them in "id"; the anonymous one in "username"
    var id = u && (u.id || u.username) ? String(u.id || u.username) : '';
    if (id && id !== 'anonymous' && id.length !== 36) {
      var name = u.displayname && u.displayname !== 'Anonymous' ? String(u.displayname) : id;
      var groups = Array.isArray(u.groups) ? u.groups : [];
      w = { person: true, known: true, user: id, name: name, admin: groups.indexOf('admin') > -1, groups: groups };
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
// a theme of yours: its own walls, raised panels and accent where it changed
// them, else its base's
function youSwatchMine(id) {
  var m = mineOf(id), b = m && YOU_SWATCH[m.base];
  if (!b) return null;
  var hex = function(x, d) { return /^#[0-9a-f]{6}$/i.test(x || '') ? x : d; };
  return [hex(m.v.ground, b[0]), hex(m.v['panel-2'], b[1]), hex(m.room ? '' : m.v.accent, b[2])];
}
function youRows() {
  var cur = me.theme.picked(), here = TRY ? cur : themeNow();
  if (!YOU.rows) YOU.rows = me.theme.list();
  if (!YOU.rows.some(function(t) { return t.id === cur; })) YOU.rows.push({ id: cur, name: cur, builtIn: false });
  return YOU.rows.map(function(t) {
    var on = t.id === cur, sw = YOU_SWATCH[t.id] || youSwatchMine(t.id);
    var meta = t.id === THEME_DEFAULT ? 'Default' : on && here !== cur ? 'Graphite here' : !t.builtIn ? 'from Themes' : '';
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
  var list = YOU.menu.querySelector('.nb-you-rows'), had = list.contains(document.activeElement);
  list.innerHTML = youRows();
  if (had) { var c = list.querySelector('[aria-checked="true"]'); if (c) c.focus(); }
}
function youOpen(btn) {
  youClose(false);
  if (window.NBAlerts && NBAlerts.closePanel) try { NBAlerts.closePanel(); } catch (x) {}
  closeInfo(false);
  // one at a time, like the bell: a popover or drawer closes (it sits where the menu opens)
  if (typeof popClose == 'function') popClose(false);
  if (typeof tableMenuClose == 'function') tableMenuClose(false);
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
    + '<div class="nb-you-list"><div class="nb-you-rows" role="radiogroup" aria-labelledby="nb-you-theme">' + youRows() + '</div>'
    // More themes… (§X.17, v1.18) opens Applications ▸ Themes: only for
    // people who can open Applications (admins)
    + (w.admin ? '<a class="nb-you-row nb-you-more" href="../app/index.html#themes"><span class="nb-you-t">More themes…</span>'
      + '<img src="' + YOU_ICONS + 'chevron-right.svg" alt=""></a>' : '')
    + '</div>'
    + '<p class="nb-you-note">Applies at once, only for you, wherever you sign in to this Newbound.</p>'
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
    var more = e.target.closest('.nb-you-more');
    if (more) {
      // already on Applications: only its address changes, so close the menu
      if ((location.pathname.split('/')[1] || '') === 'app') { e.preventDefault(); youClose(false); me.go('#themes'); }
      return;
    }
    var r = e.target.closest('.nb-you-row[data-theme-id]');
    if (r) youPick(r.getAttribute('data-theme-id'));
  });
  m.querySelector('.nb-you-list').addEventListener('keydown', function(e) {
    var rows = Array.prototype.slice.call(m.querySelectorAll('.nb-you-row[data-theme-id]'));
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
  // a theme being tried in this tab ends: the pick is saved, even when it is
  // the theme the person already had
  var wasTry = !!TRY;
  if (wasTry && id) { TRY = null; document.dispatchEvent(new CustomEvent('nb-theme-try', { detail: { id: null } })); }
  if (!id || (!wasTry && id === me.theme.picked())) { youDrawRows(); return; }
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
    clearSavedLogin();
    var sid = r.data && r.data.sessionid;
    if (sid) { try { setSessionId(sid); } catch (x) {} }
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
  if (YOU.menu && e.key === 'Escape' && !INFO) { e.preventDefault(); youClose(true); return; }
  // Tab past either end closes it, as the ⓘ's popover and the bell's panel
  // do: Shift+Tab before the first control goes back to You, Tab after the
  // last goes on from You as if the menu weren't there (it isn't next to You
  // in the page, so the browser's own Tab would jump to the page's end)
  if (!YOU.menu || e.key !== 'Tab' || !YOU.menu.contains(document.activeElement)) return;
  var f = focusables(YOU.menu), i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i > 0 : (i < 0 || i < f.length - 1)) return;
  e.preventDefault();
  var btn = YOU.btn;
  youClose(true);
  if (e.shiftKey || !btn) return;
  var all = focusables(document.body), j = all.indexOf(btn);
  if (j > -1 && all[j + 1]) all[j + 1].focus();
});
document.addEventListener('nb-header-alerts', function(e) { if (e.detail && e.detail.open) youClose(false); });
document.addEventListener('nb-theme', function() { youDrawRows(); });
document.addEventListener('nb-theme-device', function() { youDrawRows(); });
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
  // one at a time: an ⓘ in the page closes a popover, the You menu and a ⋯
  // menu; an ⓘ inside one of them (a field's in a drawer, the theme's in the
  // You menu) sits on it
  if (POP && POP.kind === 'pop' && !POP.el.contains(btn)) popClose(false);
  if (YOU.menu && !YOU.menu.contains(btn)) youClose(false);
  if (TMENU && !TMENU.el.contains(btn)) tableMenuClose(false);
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
// --- The kit's parts (kit v1 "The parts"; DESIGN.md §X.18–§X.22) ---
// Apps write words, the kit draws (kit ground rule 4): every part below takes
// plain text and data and builds its own markup, so a theme restyles all of
// them at once. Nothing here is in api.js.
var KIT_ICONS = '../app/asset/app/icons/ui/dark/';
function kitIcon(name) { return '<img src="' + KIT_ICONS + name + '.svg" alt="">'; }
// a button with the §X.10 look: kind is main, secondary, quiet or danger
function kitButton(label, kind, onClick) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'nb-btn ' + (kind || 'secondary');
  b.textContent = label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
function kitTyping(t) {
  var tag = t && t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!(t && t.isContentEditable);
}
var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function two(n) { return (n < 10 ? '0' : '') + n; }
// a date as words, §X.22: "Dec 27, 10:02"; a time in another year keeps
// its year, "Jun 3, 2024, 09:05" (a file can be years old, a schedule can be
// next year)
function kitWhen(t) {
  var d = new Date(t);
  if (isNaN(d.getTime())) return '';
  var y = d.getFullYear() !== new Date().getFullYear() ? ', ' + d.getFullYear() : '';
  return MONTHS[d.getMonth()] + ' ' + d.getDate() + y + ', ' + two(d.getHours()) + ':' + two(d.getMinutes());
}
me.when = kitWhen;
// A command over a plain request, for routes the websocket doesn't carry
// (a peer's commands at ../peer/remote/<id>/…). ms: give up after that long.
function kitGet(url, cb, ms) {
  var done = false, ctl = window.AbortController ? new AbortController() : null;
  var to = setTimeout(function() { if (ctl) ctl.abort(); end(null); }, ms || 8000);
  function end(r) { if (done) return; done = true; clearTimeout(to); cb(r); }
  try {
    fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function(r) { return r.ok ? r.json() : null; }).then(end, function() { end(null); });
  } catch (x) { end(null); }
}

// Sign out (the You menu's, and No access's "Sign in as someone else"): this
// session becomes anonymous, this browser's "keep me signed in" goes, then
// the sign-in page.
function kitSignOut(cb) {
  json('../app/logout', '', function(r) {
    if (!r || r.status != 'ok') { if (cb) cb((r && r.msg) || 'Could not sign out. Try again.'); return; }
    clearSavedLogin();
    var sid = r.data && r.data.sessionid;
    if (sid) { try { setSessionId(sid); } catch (x) {} }
    location.href = '../app/login.html';
  });
}

// --- States (§X.19) ---
// ui.state(el, {kind, text, help, action, details, peer, app}) shows how a
// part of the page is doing, in the place its content would be: el's content
// is replaced by one line saying what's going on, one help line saying what
// to do and one button, on the content's left edge. ui.state(el, null) takes
// it away again.
//   kind     loading | slow | empty | nomatch | error | peer | noaccess
//   text     the line, in the app's words ("No automations yet.")
//   help     the help line
//   action   the one button, {label, onClick}: quiet for slow and nomatch,
//            secondary for the rest. slow and error default to Try again
//            (reloads the page, or calls retry); nomatch to Clear search
//            (clears the page's own search, ui.pagefind)
//   retry    what Try again does, when there's no action
//   details  [{title, value}]: an error's technical part (command, answer,
//            time), in an ⓘ beside the line, with Copy, when Show details is on
//   peer     for kind peer: the peer's name; the help line then says it
//            didn't answer ("It may be offline or asleep."), never blaming anyone
//   app      for kind noaccess: the app's name (default: the page title)
// Loading shows a 2 px ring dot and its words; nothing moves (§X.14).
var STATE_KINDS = ['loading', 'slow', 'empty', 'nomatch', 'error', 'peer', 'noaccess'];
me.state = function(el, o) {
  if (typeof el == 'string') el = document.querySelector(el);
  if (!el) return null;
  if (!o) {
    Array.prototype.slice.call(el.children).forEach(function(c) { if (c.classList.contains('nb-state')) c.remove(); });
    return null;
  }
  var kind = STATE_KINDS.indexOf(o.kind) < 0 ? 'empty' : o.kind;
  var st = document.createElement('div');
  st.className = 'nb-state nb-state-' + kind + (el.closest('.nb-side') ? ' nb-state-in-list' : '');
  var bad = kind === 'error' || kind === 'peer';
  st.setAttribute('role', bad ? 'alert' : 'status');
  if (kind === 'noaccess') { stateNoAccess(st, o); el.replaceChildren(st); return st; }
  var text = o.text || (kind === 'loading' ? 'Loading…'
    : kind === 'slow' ? 'Still loading. This is taking longer than usual.'
    : kind === 'error' ? 'Something went wrong.'
    : kind === 'peer' ? (o.peer ? 'Couldn’t reach ' + o.peer + '.' : 'A peer didn’t answer.')
    : kind === 'nomatch' ? 'Nothing matches.' : '');
  var help = o.help || (kind === 'peer' ? (o.peer || 'It') + ' didn’t answer. It may be offline or asleep.'
    : kind === 'error' ? 'Try again in a moment.' : '');
  var ln = document.createElement('div');
  ln.className = 'nb-state-ln' + (bad ? ' nb-state-err' : '');
  if (kind === 'loading' || kind === 'slow') ln.innerHTML = '<span class="nb-dot wait" aria-hidden="true"></span>';
  var t = document.createElement('span');
  t.textContent = text;
  ln.appendChild(t);
  if (bad && o.details && o.details.length)
    ln.insertAdjacentHTML('beforeend', me.info({ name: 'Technical details', text: 'What failed, for whoever helps you fix it.', details: o.details }));
  st.appendChild(ln);
  if (help) {
    var h = document.createElement('p');
    h.className = 'nb-state-help';
    h.textContent = help;
    st.appendChild(h);
  }
  var act = o.action;
  var retry = o.retry || function() { location.reload(); };
  if (!act && (kind === 'slow' || bad)) act = { label: 'Try again', onClick: retry };
  if (!act && kind === 'nomatch' && PAGEFIND) act = { label: 'Clear search', onClick: function() { PAGEFIND.clear(true); PAGEFIND.focus(); } };
  if (act && act.label) {
    var acts = document.createElement('div');
    acts.className = 'nb-state-acts';
    acts.appendChild(kitButton(act.label, act.kind || (kind === 'slow' || kind === 'nomatch' ? 'quiet' : 'secondary'), act.onClick));
    st.appendChild(acts);
  }
  el.replaceChildren(st);
  return st;
};
// No access (§X.19, APP-4): the page heading, the decided words with the
// person's and the app's names, and Sign in as someone else.
function stateNoAccess(st, o) {
  st.classList.add('nb-ph');
  st.innerHTML = '<h2>No access</h2><p class="nb-state-help"></p><div class="nb-state-acts"></div>';
  var p = st.querySelector('p');
  var app = o.app || (document.title || '').trim() || 'this app';
  youWho(function(w) {
    p.textContent = 'Your account' + (w.person ? ', ' + w.name + ',' : '') + ' doesn’t have permission to open ' + app
      + '. Ask your Newbound admin to give you access.';
  });
  var b = kitButton('Sign in as someone else', 'secondary', function() {
    b.disabled = true;
    kitSignOut(function(msg) { b.disabled = false; me.announce(msg, true); });
  });
  st.querySelector('.nb-state-acts').appendChild(b);
}

// ui.loading(el, text, {retry, slow}) waits: nothing shows for the first 0.4 s,
// so quick answers don't flash; then the loading state; after 10 s "Still
// loading" with Try again (retry, or a reload). Call done() when the answer
// is in (before drawing it, or before ui.state with what came back).
me.loading = function(el, text, o) {
  o = o || {};
  if (typeof el == 'string') el = document.querySelector(el);
  var over = false;
  var t1 = setTimeout(function() { if (!over) me.state(el, { kind: 'loading', text: text }); }, 400);
  var t2 = setTimeout(function() {
    if (!over) me.state(el, { kind: 'slow', text: o.slow, retry: o.retry });
  }, 10000);
  return {
    done: function() {
      if (over) return;
      over = true;
      clearTimeout(t1); clearTimeout(t2);
      if (el) Array.prototype.slice.call(el.children).forEach(function(c) {
        if (c.classList.contains('nb-state-loading') || c.classList.contains('nb-state-slow')) c.remove();
      });
    }
  };
};

// --- The page's own search (§X.4, §X.5) ---
// ui.pagefind(el, {placeholder, onInput, value}) puts the app's own search in
// el: on top of the side list, or at the right of the page heading (in a
// .nb-pagetop row it is 240 px). It looks only in this app; Newbound search
// is the header's. "/" puts the cursor in it; Escape empties it, then leaves
// it. onInput(value) on every change. Returns {input, value(), set(value,
// fire), clear(fire), focus()}. The app fills it from its address (#q=…).
var PAGEFIND = null;
me.pagefind = function(el, o) {
  o = o || {};
  if (typeof el == 'string') el = document.querySelector(el);
  var box = document.createElement('label');
  box.className = 'nb-pagefind';
  box.innerHTML = kitIcon('search') + '<input type="search" autocomplete="off" spellcheck="false" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd>';
  var input = box.querySelector('input');
  var ph = o.placeholder || 'Search';
  input.placeholder = ph;
  input.setAttribute('aria-label', ph);
  if (o.value) input.value = o.value;
  function fire() { if (o.onInput) o.onInput(input.value); }
  input.addEventListener('input', fire);
  input.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    if (input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; fire(); }
    else input.blur();
  });
  el.appendChild(box);
  var api = {
    input: input,
    value: function() { return input.value; },
    set: function(v, f) { input.value = v == null ? '' : String(v); if (f) fire(); },
    clear: function(f) { input.value = ''; if (f) fire(); },
    focus: function() { input.focus(); }
  };
  PAGEFIND = api;
  return api;
};
function pagefindHere() { return PAGEFIND && PAGEFIND.input.isConnected && PAGEFIND.input.getClientRects().length ? PAGEFIND : null; }

// --- Toasts (§X.21) ---
// ui.toast(text, {action, onAction}) confirms something the person just did,
// when the page doesn't already show it: "Daily backup saved." Past tense,
// one short sentence. At most one quiet button (Undo, View) and ✕. 4 s, 6 s
// with a button; pointing at it or moving the keyboard into it pauses the
// clock. One at a time: a new one replaces the old. Read out politely. Not
// for errors (the field, §X.11, or ui.state), decisions (a dialog) or news
// from the background (the bell). Returns {close()}.
var TOAST = null;
me.toast = function(text, o) {
  o = o || {};
  if (TOAST) TOAST.close();
  var el = document.createElement('div');
  el.className = 'nb-toast';
  var msg = document.createElement('span');
  msg.className = 'nb-toast-msg';
  msg.textContent = text;
  el.appendChild(msg);
  // from: where the keyboard was before it came into the toast; focus goes
  // back there when the toast closes with focus in it (Undo, ✕, Escape, time)
  var t = { el: el, timer: null, left: o.action ? 6000 : 4000, started: 0, held: 0, from: null };
  if (o.action) {
    el.appendChild(kitButton(o.action, 'quiet', function(e) {
      close();
      if (o.onAction) o.onAction(e);
    }));
  }
  var x = document.createElement('button');
  x.type = 'button';
  x.className = 'nb-ib nb-toast-x';
  x.setAttribute('aria-label', 'Close');
  x.innerHTML = kitIcon('close');
  x.addEventListener('click', function() { close(); });
  el.appendChild(x);
  function run() { t.started = Date.now(); t.timer = setTimeout(close, Math.max(t.left, 1500)); }
  function hold() { if (t.held++ === 0 && t.timer) { clearTimeout(t.timer); t.timer = null; t.left -= Date.now() - t.started; } }
  function release() { if (t.held > 0 && --t.held === 0 && el.isConnected) run(); }
  function close() {
    if (t.timer) clearTimeout(t.timer);
    t.timer = null;
    var back = el.contains(document.activeElement);
    el.remove();
    if (TOAST === api) TOAST = null;
    if (back) {
      var to = t.from;
      if (to && to.isConnected && shown(to) && !(to.closest && to.closest('[inert]'))) to.focus();
      else try { document.body.focus(); } catch (e) {}
    }
  }
  el.addEventListener('mouseenter', hold);
  el.addEventListener('mouseleave', release);
  el.addEventListener('focusin', function(e) {
    if (e.relatedTarget && !el.contains(e.relatedTarget)) t.from = e.relatedTarget;
    hold();
  });
  el.addEventListener('focusout', function(e) { if (!el.contains(e.relatedTarget)) release(); });
  el.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  document.body.appendChild(el);
  me.announce(text);
  run();
  var api = { close: function() { close(); } };
  TOAST = api;
  return api;
};

// --- Banners (§X.12) ---
// ui.banner(el, {text, title, dot, actions, dismiss, onDismiss}) puts a
// banner at the top of el, in the page under the header: it pushes the
// content down and never covers a control. title: words in 500 before the
// text ("Missed video call from eyevea · 11:40"); dot: a status dot (§X.14)
// before them; actions: [{label, kind, onClick}] at its right (quiet or
// secondary); dismiss: a ✕ at its end ("Dismiss"), which closes it and calls
// onDismiss. Returns {el, set(text, dot), actions(list), close()}.
function bannerMake(o, close) {
  var b = document.createElement('div');
  b.className = 'nb-banner';
  b.setAttribute('role', 'status');
  var dot = document.createElement('span');
  dot.className = 'nb-dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.hidden = !o.dot;
  if (o.dot) dot.classList.add(o.dot);
  var t = document.createElement('span');
  t.className = 'nb-banner-t';
  function words(text) {
    t.replaceChildren();
    if (o.title) {
      var s = document.createElement('b');
      s.textContent = o.title;
      t.appendChild(s);
      if (text) t.appendChild(document.createTextNode(' · ' + text));
    }
    else t.textContent = text || '';
  }
  words(o.text);
  b.appendChild(dot);
  b.appendChild(t);
  var acts = document.createElement('span');
  acts.className = 'nb-banner-acts';
  function fill(list) {
    acts.replaceChildren();
    (list || []).forEach(function(a) { acts.appendChild(kitButton(a.label, a.kind || 'secondary', a.onClick)); });
  }
  fill(o.actions);
  b.appendChild(acts);
  if (o.dismiss) {
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'nb-ib nb-banner-x';
    x.setAttribute('aria-label', 'Dismiss');
    x.title = 'Dismiss';
    x.innerHTML = kitIcon('close');
    x.addEventListener('click', function() { close(); if (o.onDismiss) o.onDismiss(); });
    b.appendChild(x);
  }
  return {
    el: b,
    set: function(text, dotKind) {
      words(text);
      dot.className = 'nb-dot' + (dotKind ? ' ' + dotKind : '');
      dot.hidden = !dotKind;
    },
    actions: fill
  };
}
me.banner = function(el, o) {
  o = o || {};
  if (typeof el == 'string') el = document.querySelector(el);
  var m = bannerMake(o, function() { m.el.remove(); });
  if (el) el.insertBefore(m.el, el.firstChild);
  return { el: m.el, set: m.set, actions: m.actions, close: function() { m.el.remove(); } };
};

// --- The spot under the header (§X.12, v1.15) ---
// app:header gives every page one spot right under itself (under its phone
// tab row and the connection bar) for banners: the app's own, one another
// app brings (Calls' missed call), and the alerts ask. One shows at a time:
// the newest. When it closes, the one it replaced comes back. Empty, it takes
// no room. A page with its own title bar mounts it with ui.slot.mount(after).
//   ui.topBanner({text, title, dot, actions, dismiss, onDismiss}): a banner
//     (ui.banner's options) in the spot. Returns {el, set, actions, close()}.
//   ui.slot.add(el): any element in the spot (app.alerts' ask). Returns
//     {el, close()}.
var SLOT = { el: null, items: [] };
function slotDraw() {
  var top = SLOT.items[SLOT.items.length - 1];
  SLOT.items.forEach(function(it) {
    if (SLOT.el && it.el.parentNode !== SLOT.el) SLOT.el.appendChild(it.el);
    it.el.hidden = it !== top;
  });
  if (SLOT.el) SLOT.el.hidden = !top;
}
me.slot = {
  mount: function(after) {
    if (!after) return null;
    if (!SLOT.el) {
      SLOT.el = document.createElement('div');
      SLOT.el.className = 'nb-slot';
    }
    if (after.nextElementSibling !== SLOT.el) after.insertAdjacentElement('afterend', SLOT.el);
    slotDraw();
    try { document.dispatchEvent(new CustomEvent('nb-slot')); } catch (x) {}
    return SLOT.el;
  },
  add: function(el) {
    var it = { el: el };
    SLOT.items.push(it);
    slotDraw();
    return {
      el: el,
      close: function() {
        var i = SLOT.items.indexOf(it);
        if (i < 0) return;
        var had = el.contains(document.activeElement);
        SLOT.items.splice(i, 1);
        el.remove();
        slotDraw();
        // the keyboard goes to the banner that came back
        var top = SLOT.items[SLOT.items.length - 1];
        if (had && top) {
          if (!top.el.hasAttribute('tabindex')) top.el.tabIndex = -1;
          top.el.focus();
        }
      }
    };
  },
  el: function() { return SLOT.el; }
};
me.topBanner = function(o) {
  o = o || {};
  var s = null;
  var m = bannerMake(o, function() { if (s) s.close(); });
  s = me.slot.add(m.el);
  m.el.nbClose = s.close;
  return { el: m.el, set: m.set, actions: m.actions, close: s.close };
};

// --- The connection bar (§X.19 "Lost connection") ---
// Newbound's, like the bell: app:header draws it under itself, and a page
// with its own title bar mounts it with ui.connbar.mount(bar). It listens to
// api.js's own 'nb-socket' event. A dropped websocket alone shows nothing:
// commands go over plain requests while it reconnects. Only when a plain
// request fails too does the bar say "Can't reach Newbound on this device.
// Trying again in 8 s." with Try now; the page stays readable under it. When
// it's back: "Back online." for 3 s, then 'nb-refresh' on document, for the
// page to load what it missed. ui.connbar.restarting() (after Restart now)
// says "Newbound is restarting. This takes about 20 seconds." instead.
var CONN = { bars: [], state: 'ok', timer: null, tick: null, wait: 0, down: false, since: 0 };
var CONN_PING = KIT_ICONS + 'check.svg';
var CONN_EVERY = 8;
function connPing(cb) {
  var done = false, ctl = window.AbortController ? new AbortController() : null;
  var to = setTimeout(function() { if (ctl) ctl.abort(); finish(false); }, 4000);
  function finish(ok) { if (done) return; done = true; clearTimeout(to); cb(ok); }
  try {
    fetch(CONN_PING + '?nb-ping=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function(r) { finish(r.status > 0 && r.status < 500); }, function() { finish(false); });
  } catch (x) { finish(false); }
}
function connShow(text, dot, tryNow) {
  CONN.bars.forEach(function(b) {
    b.bar.set(text, dot);
    b.bar.actions(tryNow ? [{ label: 'Try now', kind: 'secondary', onClick: function() { connCheck(true); } }] : []);
    b.bar.el.hidden = false;
  });
}
function connHide() { CONN.bars.forEach(function(b) { b.bar.el.hidden = true; }); }
function connLost() {
  CONN.state = 'lost';
  CONN.wait = CONN_EVERY;
  clearInterval(CONN.tick);
  var say = function() { connShow('Can’t reach Newbound on this device. Trying again in ' + CONN.wait + ' s.', 'wait', true); };
  say();
  CONN.tick = setInterval(function() {
    if (--CONN.wait <= 0) { CONN.wait = CONN_EVERY; connCheck(false); }
    if (CONN.state === 'lost') say();
  }, 1000);
}
function connBack() {
  clearInterval(CONN.tick);
  clearTimeout(CONN.timer);
  CONN.state = 'back';
  connShow('Back online.', 'ok', false);
  CONN.timer = setTimeout(function() {
    CONN.state = 'ok';
    connHide();
    try { document.dispatchEvent(new CustomEvent('nb-refresh')); } catch (x) {}
  }, 3000);
}
function connCheck(now) {
  connPing(function(ok) {
    if (CONN.state === 'restarting') {
      if (!ok) CONN.down = true;
      // back after it went down, or it never went down within 20 s
      else if (CONN.down || Date.now() - CONN.since > 20000) connBack();
      return;
    }
    if (ok) { if (CONN.state === 'lost') connBack(); }
    else if (CONN.state !== 'lost') connLost();
    else if (now) CONN.wait = CONN_EVERY;
  });
}
document.addEventListener('nb-socket', function(e) {
  var s = e.detail && e.detail.state;
  if (s === 'closed') {
    if (CONN.state === 'restarting') { CONN.down = true; return; }
    if (CONN.state !== 'ok' && CONN.state !== 'back') return;
    // a short reconnect isn't news: check with one plain request after 2 s
    clearTimeout(CONN.timer);
    CONN.timer = setTimeout(function() { connCheck(false); }, 2000);
  }
  else if (s === 'open') {
    if (CONN.state === 'restarting' && !CONN.down) return;
    if (CONN.state === 'lost' || CONN.state === 'restarting') connBack();
    else if (CONN.state === 'ok') clearTimeout(CONN.timer);
  }
});
me.connbar = {
  // under `after` (a header, or the header's tab row): returns the bar
  mount: function(after) {
    if (!after) return null;
    for (var i = 0; i < CONN.bars.length; i++) if (CONN.bars[i].after === after) return CONN.bars[i].bar.el;
    var bar = me.banner(null, {});
    bar.el.classList.add('nb-connbar');
    bar.el.hidden = true;
    after.insertAdjacentElement('afterend', bar.el);
    CONN.bars.push({ after: after, bar: bar });
    if (CONN.state === 'lost') connLost();
    return bar.el;
  },
  restarting: function() {
    clearInterval(CONN.tick);
    clearTimeout(CONN.timer);
    CONN.state = 'restarting';
    CONN.down = false;
    CONN.since = Date.now();
    connShow('Newbound is restarting. This takes about 20 seconds.', 'wait', false);
    CONN.tick = setInterval(function() { connCheck(false); }, 2000);
  },
  state: function() { return CONN.state; }
};

// --- Delete confirm (§X.12, bench §5.6) ---
// ui.confirmDelete(button, {name, onDelete, label}) swaps the danger button,
// in place, for "Type “<name>” to delete it.", a field, Delete and Cancel.
// Delete works only when the field holds the exact name; Enter does the same;
// Escape or Cancel puts the button back. onDelete(done) runs the delete: call
// done() when it worked, done(message) when it didn't (the message shows under
// the field and the box stays). A handler that takes no argument closes the box
// at once. In a drawer or popover, its footer (Cancel, Save) hides while the
// confirm is open, so there is one Cancel (v1.16); it comes back with it.
me.confirmDelete = function(btn, o) {
  o = o || {};
  if (typeof btn == 'string') btn = document.querySelector(btn);
  if (!btn || btn.nbConfirm) return null;
  var name = String(o.name || '');
  var id = uid('del');
  var box = document.createElement('div');
  box.className = 'nb-cdel';
  box.innerHTML = '<label class="nb-cdel-l" for="' + id + '"></label>'
    + '<div class="nb-cdel-row"><input class="nb-input" id="' + id + '" autocomplete="off" spellcheck="false"></div>'
    + '<p class="nb-cdel-err" id="' + id + '-err" hidden></p>';
  box.querySelector('label').textContent = 'Type “' + name + '” to delete it.';
  var input = box.querySelector('input');
  var err = box.querySelector('.nb-cdel-err');
  input.setAttribute('aria-describedby', id + '-err');
  var row = box.querySelector('.nb-cdel-row');
  var del = kitButton(o.label || 'Delete', 'danger', go);
  var cancel = kitButton('Cancel', 'quiet', function() { close(true); });
  row.appendChild(del);
  row.appendChild(cancel);
  var busy = false;
  function update() { del.disabled = busy || input.value !== name; input.disabled = cancel.disabled = busy; }
  function close(back) {
    if (busy) return;
    box.remove();
    btn.hidden = false;
    btn.nbConfirm = null;
    if (back) btn.focus();
  }
  function go() {
    if (busy || input.value !== name) return;
    busy = true;
    err.hidden = true;
    update();
    var f = o.onDelete || function() {};
    if (f.length === 0) { busy = false; close(false); f(); return; }
    f(function(problem) {
      busy = false;
      if (problem) { err.textContent = problem; err.hidden = false; input.setAttribute('aria-invalid', 'true'); update(); input.focus(); }
      else close(false);
    });
  }
  input.addEventListener('input', function() { err.hidden = true; input.removeAttribute('aria-invalid'); update(); });
  box.addEventListener('keydown', function(e) {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'Enter' && e.target === input) { e.preventDefault(); go(); }
  });
  btn.insertAdjacentElement('afterend', box);
  btn.hidden = true;
  btn.nbConfirm = box;
  update();
  input.focus();
  return { close: function() { close(false); } };
};

// --- Tables (§X.22) ---
// ui.table(el, {columns, rows, sort, select, actions, open, name, empty})
// draws a table in el: a 32 px header, 40 px rows, the first column on the
// content's left edge, words left and numbers right. On phones it is a list:
// the first column as the title, the others in one line under it.
//   columns  [{id, label, num, sort, width, text(row), value(row), pill(row),
//            date, mono, details}]: text gives a cell's words (default
//            row[id]); value what it sorts by; pill(row) → {dot, text} for a
//            status (dot: ok, run, bad, off, wait); date: row[id] is a time,
//            shown "Dec 27, 10:02"; details: only with Show details, in mono
//   rows     objects; row.id names a row (the option `key` names another field)
//   sort     {id, dir: 'asc' | 'desc'}: the first order; a person's choice is
//            kept per browser (under `name`)
//   select   {actions: [{label, danger, onClick(rows)}]}: a checkbox column
//            and, while rows are checked, a bar above: "3 selected" + actions.
//            A checkbox's target is its whole cell (on phones, its column of
//            the row), so a near miss checks it instead of opening the row
//   actions  [{label, danger, onClick(row)}] or function(row) → that list: the
//            row's ⋯ menu, shown when pointing or focused (always on touch)
//            sub: a second line under the cell's words (v1.15), {text(row),
//            label, mono, sort} or function(row): Security's ID under the
//            name, in mono. Rows grow to 56 px only when a column has one.
//            With label and sort the header gets a second sort button
//            ("Name · ID"), so the table can be sorted by it too
//   icon     function(row) → a kit icon's name ('folder') or an image's
//            address, 16 px before the first column's words. Only when rows
//            are different kinds (Files: folders and files), never the same
//            icon on every row
//   open     function(row): a row is a thing; a click or Enter opens it
//   empty    {text, help, action}: the state when there are no rows
// Up to 200 rows, then Show more. Returns {setRows(rows), state(o), selected(),
// draw()}: state(o) shows ui.state under the header instead of the rows
// (state(null) takes it away).
var TABLE_PAGE = 200;
// A column's width is its words plus the kit's 16 px gap (apps sized their
// columns for it). A look with a wider gap (--nb-table-gap) adds the
// difference, so the words keep their room and the column without a width
// gives it up. A width that isn't a plain length stays as the app wrote it.
function colWidth(w) {
  w = String(w);
  return /^\d+(\.\d+)?(px|%|r?em|ch|vw)$/.test(w) ? 'calc(' + w + ' + var(--nb-table-gap, 16px) - 16px)' : w;
}
me.table = function(el, o) {
  o = o || {};
  if (typeof el == 'string') el = document.querySelector(el);
  var cols = (o.columns || []).slice();
  var key = o.key || 'id';
  var store = 'nb-table-sort:' + (o.name || (location.pathname + '#' + (el.id || '')));
  var sort = o.sort ? { id: o.sort.id, dir: o.sort.dir === 'desc' ? 'desc' : 'asc' } : null;
  var savedSort = null;
  try { savedSort = JSON.parse(localStorage.getItem(store) || 'null'); } catch (x) {}
  var rows = (o.rows || []).slice();
  var picked = {};
  var shown = TABLE_PAGE;
  var stateOpts = null;
  var wrap = document.createElement('div');
  wrap.className = 'nb-table';
  el.replaceChildren(wrap);

  function idOf(r) { return String(r[key]); }
  function textOf(c, r) {
    if (c.pill) { var p = c.pill(r); return p ? p.text : ''; }
    if (c.text) return String(c.text(r) == null ? '' : c.text(r));
    var v = r[c.id];
    if (c.date) return v ? kitWhen(v) : '';
    return v == null ? '' : String(v);
  }
  function valueOf(c, r) { return c.value ? c.value(r) : (c.date || c.num) ? Number(r[c.id]) || 0 : textOf(c, r).toLowerCase(); }
  // a column's second line (sub): {text(row), label, mono, sort}, or a
  // function(row) for its words alone
  function subOf(c) { return !c || !c.sub ? null : typeof c.sub == 'function' ? { text: c.sub } : c.sub; }
  function subText(c, r) { var s = subOf(c); if (!s || !s.text) return ''; var v = s.text(r); return v == null ? '' : String(v); }
  // a sort id is a column's id, or "<id>:sub" for its second line
  function sortKey(id) {
    if (!id) return null;
    var sub = /:sub$/.test(id), cid = sub ? id.slice(0, -4) : id;
    var c = cols.filter(function(x) { return x.id === cid; })[0];
    if (!c || (sub ? !(subOf(c) && subOf(c).sort) : !c.sort)) return null;
    return { c: c, sub: sub };
  }
  function sortValue(k, r) { return k.sub ? subText(k.c, r).toLowerCase() : valueOf(k.c, r); }
  // the sort choices, in the header's order: a column, then its second line
  function sortChoices() {
    var out = [];
    cols.forEach(function(c) {
      if (c.sort) out.push({ id: c.id, label: c.label || '' });
      var s = subOf(c);
      if (s && s.sort && s.label) out.push({ id: c.id + ':sub', label: s.label });
    });
    return out;
  }
  function iconImg(ic) {
    if (!ic) return '';
    var src = /^[\w-]+$/.test(ic) ? KIT_ICONS + ic + '.svg' : ic;
    return '<img class="nb-cell-ic" src="' + escHTML(src) + '" alt="">';
  }
  function visibleCols() { return cols.filter(function(c) { return !c.details || me.details.on(); }); }
  function ordered() {
    var list = rows.slice();
    if (!sort) return list;
    var k = sortKey(sort.id);
    if (!k) return list;
    var m = sort.dir === 'desc' ? -1 : 1;
    list.sort(function(a, b) { var x = sortValue(k, a), y = sortValue(k, b); return (x < y ? -1 : x > y ? 1 : 0) * m; });
    return list;
  }
  function setSort(id) {
    if (sort && sort.id === id) sort.dir = sort.dir === 'asc' ? 'desc' : 'asc';
    else sort = { id: id, dir: 'asc' };
    try { localStorage.setItem(store, JSON.stringify(sort)); } catch (x) {}
    draw();
  }
  if (savedSort && savedSort.id && sortKey(savedSort.id)) sort = { id: savedSort.id, dir: savedSort.dir === 'desc' ? 'desc' : 'asc' };
  function itemsFor(r) { return typeof o.actions == 'function' ? o.actions(r) || [] : o.actions || []; }
  function pickedRows() { return rows.filter(function(r) { return picked[idOf(r)]; }); }
  // first: the row's first column, where its icon goes (o.icon(row): a kit
  // icon's name or an image's address; only when rows are different kinds)
  function cellHTML(c, r, first) {
    if (c.pill) {
      var p = c.pill(r);
      if (!p) return '';
      return '<span class="nb-pill"><span class="nb-dot ' + escHTML(p.dot || 'ok') + '" aria-hidden="true"></span>' + escHTML(p.text) + '</span>';
    }
    var t = textOf(c, r), s = subOf(c), ic = first && o.icon ? o.icon(r) : null;
    if (!s && !ic) return '<span title="' + escHTML(t) + '">' + escHTML(t) + '</span>';
    var h = '<div class="nb-cell">' + iconImg(ic) + '<div class="nb-cell-w"><div class="nb-cell-t" title="' + escHTML(t) + '">' + escHTML(t) + '</div>';
    if (s) { var st = subText(c, r); h += '<div class="nb-cell-s' + (s.mono ? ' nb-cell-mono' : '') + '" title="' + escHTML(st) + '">' + escHTML(st) + '</div>'; }
    return h + '</div></div>';
  }
  function bar() {
    if (!o.select) return null;
    var n = pickedRows().length;
    if (!n) return null;
    var b = document.createElement('div');
    b.className = 'nb-table-bar';
    b.setAttribute('role', 'status');
    var s = document.createElement('span');
    s.textContent = n + ' selected';
    b.appendChild(s);
    (o.select.actions || []).forEach(function(a, i) {
      var x = kitButton(a.label, a.danger ? 'danger' : 'secondary', function() { a.onClick(pickedRows()); });
      if (i === 0) x.classList.add('nb-table-first');
      b.appendChild(x);
    });
    b.appendChild(kitButton('Clear', 'quiet', function() { picked = {}; draw(); }));
    return b;
  }
  function draw() {
    var keep = wrap.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.nbFocus : null;
    wrap.replaceChildren();
    var b = bar();
    if (b) wrap.appendChild(b);
    var list = ordered();
    if (me.phone.matches) drawList(list); else drawTable(list);
    var under = wrap.querySelector('.nb-table-under');
    if (stateOpts) me.state(under, stateOpts);
    else if (!rows.length && o.empty) me.state(under, Object.assign({ kind: 'empty' }, o.empty));
    else if (list.length > shown) {
      var more = document.createElement('div');
      more.className = 'nb-table-more';
      more.appendChild(kitButton('Show more', 'secondary', function() { shown += TABLE_PAGE; draw(); }));
      wrap.appendChild(more);
    }
    if (keep) { var f = wrap.querySelector('[data-nb-focus="' + keep + '"]'); if (f) f.focus(); }
  }
  function drawTable(list) {
    var vc = visibleCols();
    var t = document.createElement('table');
    // rows grow to 56 px only when a column has a second line
    t.className = 'nb-table-t' + (vc.some(function(c) { return !!subOf(c); }) ? ' nb-table-two' : '');
    var head = '<thead><tr>';
    if (o.select) {
      var all = rows.length && pickedRows().length === rows.length, some = pickedRows().length > 0;
      head += '<th class="nb-table-ck"><label class="nb-table-ckl"><input type="checkbox" class="nb-check" aria-label="Select all"' + (all ? ' checked' : '') + ' data-nb-focus="all"></label></th>';
      t.dataset.mixed = some && !all ? '1' : '';
    }
    vc.forEach(function(c) {
      var on = sort && sort.id === c.id, s = subOf(c), subOn = sort && sort.id === c.id + ':sub';
      var arr = sort ? '<span class="nb-table-arr" aria-hidden="true">' + (sort.dir === 'asc' ? '↑' : '↓') + '</span>' : '';
      head += '<th class="' + (c.num ? 'nb-num' : '') + '"' + (c.width ? ' style="width:' + escHTML(colWidth(c.width)) + '"' : '')
        + (on || subOn ? ' aria-sort="' + (sort.dir === 'asc' ? 'ascending' : 'descending') + '"' : '') + '>'
        + (c.sort ? '<button type="button" data-sort="' + escHTML(c.id) + '" data-nb-focus="sort-' + escHTML(c.id) + '">' + escHTML(c.label || '')
          + (on ? arr : '') + '</button>'
          : escHTML(c.label || ''))
        // a second line you can sort by: its own word after the column's ("Name · ID")
        + (s && s.sort && s.label ? '<span class="nb-table-subsep" aria-hidden="true">·</span><button type="button" data-sort="' + escHTML(c.id) + ':sub" data-nb-focus="sort-'
          + escHTML(c.id) + '-sub">' + escHTML(s.label) + (subOn ? arr : '') + '</button>' : '')
        + '</th>';
    });
    if (o.actions) head += '<th class="nb-table-act"><span class="nb-sr-only">Actions</span></th>';
    head += '</tr></thead>';
    t.innerHTML = head + '<tbody></tbody>';
    if (o.select && t.dataset.mixed) t.querySelector('thead .nb-check').indeterminate = true;
    var tb = t.querySelector('tbody');
    if (!stateOpts) list.slice(0, shown).forEach(function(r) {
      var id = idOf(r), tr = document.createElement('tr');
      if (picked[id]) tr.className = 'nb-table-sel';
      if (o.open) { tr.tabIndex = 0; tr.dataset.nbFocus = 'row-' + id; }
      var h = '';
      if (o.select) h += '<td class="nb-table-ck"><label class="nb-table-ckl"><input type="checkbox" class="nb-check" aria-label="Select ' + escHTML(textOf(cols[0], r)) + '"' + (picked[id] ? ' checked' : '') + ' data-nb-focus="ck-' + escHTML(id) + '"></label></td>';
      vc.forEach(function(c, i) { h += '<td class="' + (c.num ? 'nb-num' : '') + (c.mono || c.details ? ' nb-mono' : '') + '">' + cellHTML(c, r, i === 0) + '</td>'; });
      if (o.actions) h += '<td class="nb-table-act"><button type="button" class="nb-ib" aria-label="More for ' + escHTML(textOf(cols[0], r)) + '" aria-haspopup="menu" data-nb-focus="more-' + escHTML(id) + '">' + kitIcon('more') + '</button></td>';
      tr.innerHTML = h;
      tr.nbRow = r;
      tb.appendChild(tr);
    });
    wrap.appendChild(t);
    var under = document.createElement('div');
    under.className = 'nb-table-under';
    wrap.appendChild(under);
  }
  function drawList(list) {
    var sortable = sortChoices();
    if (sortable.length) {
      var sr = document.createElement('div');
      sr.className = 'nb-table-sortrow';
      var cur = sortable.filter(function(c) { return sort && c.id === sort.id; })[0] || sortable[0];
      sr.innerHTML = '<span>Sorted by</span>';
      var sb = kitButton(cur.label + (sort && sort.id === cur.id ? ' ' + (sort.dir === 'asc' ? '↑' : '↓') : ''), 'quiet');
      sb.dataset.nbFocus = 'sortrow';
      sb.setAttribute('aria-haspopup', 'menu');
      sb.addEventListener('click', function() {
        tableMenu(sb, sortable.map(function(c) {
          return { label: c.label + (sort && sort.id === c.id ? ' ' + (sort.dir === 'asc' ? '↑' : '↓') : ''), onClick: function() { setSort(c.id); } };
        }));
      });
      sr.appendChild(sb);
      wrap.appendChild(sr);
    }
    var ul = document.createElement('div');
    ul.className = 'nb-table-list';
    ul.setAttribute('role', 'list');
    if (!stateOpts) list.slice(0, shown).forEach(function(r) {
      var id = idOf(r), li = document.createElement('div');
      li.className = 'nb-table-li' + (picked[id] ? ' nb-table-sel' : '');
      li.setAttribute('role', 'listitem');
      li.nbRow = r;
      var vc = visibleCols();
      var c0 = vc[0] || cols[0], s0 = subOf(c0);
      var rest = vc.slice(1).map(function(c) { return textOf(c, r); }).filter(function(x) { return x && x !== '—'; }).join(' · ');
      var h = '';
      if (o.select) h += '<label class="nb-table-ckl"><input type="checkbox" class="nb-check" aria-label="Select ' + escHTML(textOf(cols[0], r)) + '"' + (picked[id] ? ' checked' : '') + ' data-nb-focus="ck-' + escHTML(id) + '"></label>';
      if (o.icon) h += iconImg(o.icon(r));
      h += '<div class="nb-table-w"' + (o.open ? ' tabindex="0" role="button" data-nb-focus="row-' + escHTML(id) + '"' : '') + '><div class="nb-table-t1"></div><div class="nb-table-t2"></div></div>';
      if (o.actions) h += '<button type="button" class="nb-ib" aria-label="More for ' + escHTML(textOf(cols[0], r)) + '" aria-haspopup="menu" data-nb-focus="more-' + escHTML(id) + '">' + kitIcon('more') + '</button>';
      li.innerHTML = h;
      li.querySelector('.nb-table-t1').textContent = textOf(c0, r);
      // the second line: the first column's own second line first (the ID), then the rest
      var t2 = li.querySelector('.nb-table-t2'), st = s0 ? subText(c0, r) : '';
      if (st) {
        var sp = document.createElement('span');
        sp.className = 'nb-cell-s' + (s0.mono ? ' nb-cell-mono' : '');
        sp.textContent = st;
        t2.appendChild(sp);
        if (rest) t2.appendChild(document.createTextNode(' · ' + rest));
      }
      else t2.textContent = rest;
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    var under = document.createElement('div');
    under.className = 'nb-table-under';
    wrap.appendChild(under);
  }
  function rowOf(t) { var x = t.closest('tr, .nb-table-li'); return x && x.nbRow; }
  wrap.addEventListener('click', function(e) {
    var s = e.target.closest('[data-sort]');
    if (s) { setSort(s.getAttribute('data-sort')); return; }
    var ck = e.target.closest('.nb-check');
    if (ck) {
      var r = rowOf(ck);
      if (r) picked[idOf(r)] = ck.checked;
      else { var on = ck.checked; picked = {}; if (on) rows.forEach(function(x) { picked[idOf(x)] = true; }); }
      draw();
      return;
    }
    var more = e.target.closest('.nb-table-act .nb-ib, .nb-table-li > .nb-ib');
    if (more) {
      var row = rowOf(more);
      tableMenu(more, itemsFor(row).map(function(a) { return { label: a.label, danger: a.danger, onClick: function() { a.onClick(row); } }; }));
      return;
    }
    // a tap on a checkbox's cell (its label) checks it; it never opens the row
    if (e.target.closest('button, a, input, label, .nb-table-bar')) return;
    var rr = rowOf(e.target);
    if (rr && o.open) o.open(rr);
  });
  wrap.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' || !o.open) return;
    var t = e.target;
    if (t.tagName === 'TR' || t.classList.contains('nb-table-w')) { e.preventDefault(); o.open(rowOf(t)); }
  });
  function redraw() { if (wrap.isConnected) draw(); }
  me.phone.addEventListener('change', redraw);
  document.addEventListener('nb-details', redraw);
  draw();
  return {
    setRows: function(list) {
      rows = (list || []).slice();
      var ids = {};
      rows.forEach(function(r) { ids[idOf(r)] = 1; });
      Object.keys(picked).forEach(function(k) { if (!ids[k]) delete picked[k]; });
      stateOpts = null;
      draw();
    },
    state: function(s) { stateOpts = s || null; draw(); },
    selected: pickedRows,
    draw: draw
  };
};
// The ⋯ menu of a table row (and the phone list's sort menu): a small popover
// at the button's end, arrow keys move, Escape closes and goes back.
var TMENU = null;
function tableMenuClose(back) {
  if (!TMENU) return;
  var b = TMENU.btn;
  TMENU.el.remove();
  if (TMENU.scrim) TMENU.scrim.remove();
  b.setAttribute('aria-expanded', 'false');
  TMENU = null;
  if (back && b.isConnected) b.focus();
}
function tableMenu(btn, items) {
  var again = TMENU && TMENU.btn === btn;
  tableMenuClose(false);
  if (again || !items.length) return;
  // one at a time: a ⋯ menu in the page closes a popover, an ⓘ and the You
  // menu; one inside a popover or drawer sits on it
  if (POP && POP.kind === 'pop' && !POP.el.contains(btn)) popClose(false);
  if (INFO && !INFO.pop.contains(btn)) closeInfo(false);
  if (YOU.menu && !YOU.menu.contains(btn)) youClose(false);
  var m = document.createElement('div');
  m.className = 'nb-tmenu';
  m.setAttribute('role', 'menu');
  items.forEach(function(it) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    b.tabIndex = -1;
    b.className = 'nb-tmenu-i' + (it.danger ? ' nb-tmenu-danger' : '');
    b.textContent = it.label;
    b.addEventListener('click', function() { tableMenuClose(true); it.onClick(); });
    m.appendChild(b);
  });
  var scrim = null;
  if (me.phone.matches) {
    scrim = document.createElement('div');
    scrim.className = 'nb-tmenu-scrim';
    scrim.addEventListener('click', function() { tableMenuClose(true); });
    document.body.appendChild(scrim);
  }
  document.body.appendChild(m);
  if (!me.phone.matches) {
    var a = btn.getBoundingClientRect(), h = m.offsetHeight;
    var top = a.bottom + 4;
    if (top + h > window.innerHeight - 8) top = Math.max(8, a.top - h - 4);
    m.style.top = Math.round(top) + 'px';
    m.style.right = Math.round(document.documentElement.clientWidth - a.right) + 'px';
  }
  btn.setAttribute('aria-expanded', 'true');
  TMENU = { el: m, btn: btn, scrim: scrim };
  m.firstChild.focus();
  m.addEventListener('keydown', function(e) {
    var list = Array.prototype.slice.call(m.children), i = list.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tableMenuClose(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === 'Tab') tableMenuClose(false);
  });
}
document.addEventListener('pointerdown', function(e) {
  if (TMENU && !TMENU.el.contains(e.target) && !TMENU.btn.contains(e.target)) tableMenuClose(false);
}, true);
window.addEventListener('resize', function() { if (!me.phone.matches) tableMenuClose(false); });

// --- The header's fit (§X.2 v1.14) ---
// A header shows everything in full while that fits. When the full header
// doesn't fit, so the title would shorten, it goes compact: Newbound search
// becomes its icon, Show details keeps only its switch and the page action
// only its icon, so the title keeps its room (their names stay, as a tooltip
// and for screen readers). Each header decides from its own title, tabs and
// action, not from a width: a short header stays full in a narrow window. On
// phones (§X.15) a header is always compact. It goes back to full as soon as
// the full header fits again: the width the full header needs is remembered,
// and it isn't tried again below that, so it can't flip back and forth at the
// edge.
//   var f = ui.fit(el, { row, watch, measure })
// `el` takes the class nb-compact and gets 'nb-fit' {compact} when it
// changes; `row` is the header's flex row (el itself if not given); `watch`
// (elements, or a function returning them) are what must not be cut (the
// row's h1 if not given). `measure`, if given, returns how many px the full
// header is short instead (a header whose right side isn't in its row).
// `force`, if given, keeps it compact while it returns true (app:header
// while its tabs have their own row, v1.15).
// It checks again when the row's width changes, when what's in the row
// changes and once the fonts are in; f.check(true) checks again from the
// start (a new title, other tabs).
me.fit = function(el, o) {
  o = o || {};
  if (!el) return null;
  if (el.nbFit) return el.nbFit;
  var row = o.row || el;
  var need = 0;
  function cut() {
    if (o.measure) return Math.max(0, o.measure());
    var w = typeof o.watch == 'function' ? o.watch() : (o.watch || [row.querySelector('h1')]);
    var short = Math.max(0, row.scrollWidth - row.clientWidth);
    // a title squeezed to 0 px is cut too: count everything on screen, not
    // only what still has a width (Automations' four tabs at 1024)
    w.forEach(function(e) { if (e && e.getClientRects().length) short += Math.max(0, e.scrollWidth - e.clientWidth); });
    return short;
  }
  var compact = false;
  function set(on) {
    el.classList.toggle('nb-compact', on);
    if (compact === on) return;
    compact = on;
    el.dispatchEvent(new CustomEvent('nb-fit', { detail: { compact: on } }));
  }
  function check(fresh) {
    if (fresh) need = 0;
    if (me.phone.matches || (o.force && o.force())) { set(true); return; }
    var w = row.clientWidth;
    if (!w) return;
    if (compact && need && w < need) return;
    // measure the full header (nothing is painted in between)
    el.classList.remove('nb-compact');
    var short = cut();
    need = short > 0 ? w + short : 0;
    set(short > 0);
  }
  // the size observer runs before paint; the check doesn't change the row's
  // own size, so it can't loop
  if (window.ResizeObserver) new ResizeObserver(function() { check(false); }).observe(row);
  else window.addEventListener('resize', function() { check(false); });
  new MutationObserver(function() { check(true); })
    .observe(row, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  me.phone.addEventListener('change', function() { check(true); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function() { check(true); });
  el.nbFit = { check: check, compact: function() { return compact; } };
  check(true);
  return el.nbFit;
};

// --- Newbound search (§X.18) ---
// A launcher: it takes you to an app, a device or a page, or to the place
// where you do something. It never shows what's inside an app. The header
// draws its box ("Search Newbound", Ctrl K / ⌘K; its icon when the header is
// compact, ui.fit) with
// ui.find.mount(box, {before}); Ctrl K / ⌘K opens it from anywhere, also
// while typing; "/" goes to the page's own search (ui.pagefind), or opens this
// on a page without one. Everything is answered in the page from what this
// device's Newbound lists: app.apps (each app, whether it's on, its commands
// and their groups, and the kit metadata its library ships: pages, settings,
// own search, things to do), and for admins peer.peers and what each
// connected peer offers. What you type isn't sent anywhere; recent searches
// and opened places stay in this browser. Picking never runs a command: it
// opens an address (ui.go).
// ui.find.open(words), close(), mount(box, {before}); ui.find.provide(fn) adds
// a group for this page (Development's jump): fn(q, who) → [{label, items:
// [{title, sub, icon, go | pick}]}].
var FIND = { el: null, scrim: null, input: null, q: '', sel: 0, items: [], back: null, data: null, loading: 0, providers: [], boxes: [], keys: false };
var FIND_RECENT = 'nb-find-recent', FIND_USED = 'nb-find-used';
var MAC = /Mac|iPhone|iPad/.test(navigator.platform || '') || /Mac OS X/.test(navigator.userAgent || '');
function findKey() { return MAC ? '⌘K' : 'Ctrl K'; }
function findStore(k, v) {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null');
    localStorage.setItem(k, JSON.stringify(v));
  } catch (x) {}
  return null;
}
function findHere() { return (location.pathname.split('/')[1] || '').toLowerCase(); }
// What this device lists, fetched when the panel opens (stale answers are
// dropped): the person, the apps, and for admins the peers and their apps.
function findLoad(cb) {
  var n = ++FIND.loading;
  youWho(function(w) {
    json('../app/apps', '', function(r) {
      if (n !== FIND.loading) return;
      var d = { who: w, apps: r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [], peers: [], offered: {} };
      FIND.data = d;
      cb();
      if (!w.admin) return;
      json('../peer/peers', '', function(p) {
        if (n !== FIND.loading || !p || p.status != 'ok' || !Array.isArray(p.data)) return;
        d.peers = p.data;
        cb();
        // what each connected peer offers (Install), 800 ms each at most
        p.data.filter(function(x) { return x.connected; }).forEach(function(x) {
          kitGet('../peer/remote/' + encodeURIComponent(x.id) + '/app/apps', function(a) {
            if (n !== FIND.loading || !a || a.status != 'ok' || !Array.isArray(a.data)) return;
            a.data.forEach(function(app) { if (app && app.id && !d.offered[app.id]) d.offered[app.id] = { app: app, by: x.name || x.displayname || x.id }; });
            cb();
          }, 800);
        });
      });
    });
  });
}
// May this person use it? Admins may use everything. Anyone else: a command
// whose groups include theirs (or anonymous), and an app with such a command.
function findMay(groups, cmd) {
  if (!cmd) return false;
  var g = Array.isArray(cmd.include) ? cmd.include : String(cmd.groups || '').split(',');
  return g.some(function(x) { x = String(x).trim(); return x === 'anonymous' || groups.indexOf(x) > -1; });
}
function findAppOk(d, a) {
  if (d.who.admin) return true;
  var groups = d.who.groups || [];
  var c = a.commands || {};
  return Object.keys(c).some(function(k) {
    var g = Array.isArray(c[k].include) ? c[k].include : [];
    return g.some(function(x) { return groups.indexOf(x) > -1; });
  });
}
function findCmdOk(d, a, cmd) {
  if (d.who.admin) return true;
  var name = String(cmd || '').split('.').pop();
  var c = (a.commands || {})[name];
  return findMay(d.who.groups || [], c);
}
// exactly the words > starts with them > a word starts with them > contains them
function findScore(t, q) {
  t = String(t || '').toLowerCase();
  if (!q || !t) return 0;
  if (t === q) return 4;
  if (t.indexOf(q) === 0) return 3;
  if ((' ' + t.replace(/[^a-z0-9]+/g, ' ')).indexOf(' ' + q) > -1) return 2;
  return t.indexOf(q) > -1 ? 1 : 0;
}
function findRank(items, q) {
  return items.map(function(x) { x.sc = Math.max(findScore(x.title, q), findScore(x.match, q) * 0.9); return x; })
    .filter(function(x) { return x.sc > 0; })
    .sort(function(a, b) { return b.sc - a.sc || String(a.title).localeCompare(String(b.title)); });
}
function findAppItem(a, off) {
  var sub = off ? 'Offered by ' + off.by + ' · Install' : a.active ? 'App' : 'Not active · Turn on';
  return { title: a.name || a.id, sub: sub, img: a.img, go: a.id, match: a.id, app: a.id, kind: 'app' };
}
function findGroups() {
  var d = FIND.data, q = FIND.q.trim().toLowerCase(), out = [];
  if (!d) return out;
  var apps = d.apps.filter(function(a) { return a && a.id && findAppOk(d, a); });
  var on = apps.filter(function(a) { return a.active; });
  var byId = {};
  apps.forEach(function(a) { byId[a.id] = a; });
  if (!q) {
    var rec = findStore(FIND_RECENT) || [];
    if (rec.length) out.push({ label: 'Recent', clear: true, items: rec.slice(0, 8).map(function(r) {
      return r.q != null ? { title: r.q, sub: 'Search', ui: 'search', q: r.q } : { title: r.t, sub: r.s, img: r.img, ui: r.img ? null : 'chevron-right', go: r.go };
    }) });
    var used = findStore(FIND_USED) || {};
    var top = on.slice().sort(function(a, b) { return (used[b.id] || 0) - (used[a.id] || 0) || String(a.name).localeCompare(String(b.name)); });
    if (top.length) out.push({ label: 'Apps', items: top.slice(0, 5).map(function(a) { return findAppItem(a); }) });
    return out;
  }
  var appItems = apps.map(function(a) { return findAppItem(a); });
  if (d.who.admin) Object.keys(d.offered).forEach(function(id) {
    if (!byId[id]) appItems.push(findAppItem(d.offered[id].app, d.offered[id]));
  });
  var g = findRank(appItems, q);
  if (g.length) out.push({ label: 'Apps', items: g.slice(0, 5) });
  if (d.who.admin && d.peers.length) {
    var peersApp = byId.peer || byId.peers;
    var pg = findRank(d.peers.map(function(p) {
      var name = p.name || p.displayname || p.id;
      return { title: name, sub: p.connected ? 'Online' : 'Offline', img: peersApp && peersApp.img, ui: peersApp ? null : 'peer',
        go: (peersApp ? peersApp.id : 'peer') + '#peer=' + encodeURIComponent(p.id), match: p.id };
    }), q);
    if (pg.length) out.push({ label: 'Peers', items: pg.slice(0, 5) });
  }
  var acts = [], jumps = [];
  on.forEach(function(a) {
    var k = a.kit && typeof a.kit == 'object' ? a.kit : null;
    if (!k) return;
    (Array.isArray(k.actions) ? k.actions : []).forEach(function(x) {
      if (!x || !x.label || !findCmdOk(d, a, x.cmd)) return;
      acts.push({ title: x.label, sub: a.name, img: a.img, go: a.id + (x.at || ''), match: (x.words || '') + ' ' + (x.cmd || ''), code: x.cmd || '', app: a.id });
    });
    (Array.isArray(k.pages) ? k.pages : []).forEach(function(p) {
      if (!p || !p.label) return;
      jumps.push({ title: p.label, sub: a.name, ui: 'chevron-right', go: a.id + '#tab=' + encodeURIComponent(p.id), match: a.name, app: a.id });
    });
    if (k.settings) jumps.push({ title: a.name + ' settings', sub: a.name, ui: 'settings', go: a.id + '#settings', match: 'settings', app: a.id });
  });
  var ag = findRank(acts, q);
  if (ag.length) out.push({ label: 'Things to do', items: ag.slice(0, 5) });
  var jg = findRank(jumps, q);
  if (jg.length) out.push({ label: 'Jump to', items: jg.slice(0, 5) });
  FIND.providers.forEach(function(f) {
    try { (f(q, d.who) || []).forEach(function(grp) { if (grp && grp.items && grp.items.length) out.push({ label: grp.label, items: grp.items.slice(0, 5) }); }); } catch (x) { console.error(x); }
  });
  if (q.length >= 2) {
    var here = findHere(), words = FIND.q.trim();
    var si = on.filter(function(a) { return a.kit && a.kit.pagefind; }).sort(function(a, b) { return (b.id === here) - (a.id === here); })
      .map(function(a) {
        return { title: 'Search ' + a.name + ' for “' + words + '”', sub: 'Opens ' + a.name + ' with its own search filled in', img: a.img,
          go: a.id + '#q=' + encodeURIComponent(words), plain: true, app: a.id };
      });
    if (si.length) out.push({ label: 'Search in…', items: si.slice(0, 5), none: !out.length });
  }
  return out;
}
function findDraw() {
  if (!FIND.el) return;
  var res = FIND.el.querySelector('.nb-find-res'), q = FIND.q.trim();
  var G = findGroups(), h = '', n = 0;
  FIND.items = [];
  G.forEach(function(g) {
    if (g.none) h += '<div class="nb-find-none">No app, device, command or page matches “' + escHTML(q) + '”.<p>You can still look for it inside an app:</p></div>';
    h += '<div class="nb-find-gh" role="presentation"><span class="lbl">' + escHTML(g.label) + '</span>' + (g.clear ? '<button type="button" class="nb-btn quiet nb-find-clear">Clear</button>' : '') + '</div>';
    g.items.forEach(function(it) {
      FIND.items.push(it);
      var sel = n === FIND.sel;
      // an app's picture as this person sees it (Change icon, Applications home)
      var src = it.img ? homeIcon(it.app || (it.go && it.kind !== 'peer' ? String(it.go).split('#')[0] : ''), it.img) : '';
      var icon = src ? '<span class="nb-find-ic"><img src="' + escHTML(src) + '" alt=""></span>'
        : '<span class="nb-find-ic nb-find-ui">' + kitIcon(it.ui || 'search') + '</span>';
      var title = it.plain || !q ? escHTML(it.title) : findMark(it.title, q.toLowerCase());
      h += '<div class="nb-find-it' + (sel ? ' nb-find-sel' : '') + '" role="option" id="nb-find-' + n + '" data-i="' + n + '" aria-selected="' + sel + '">' + icon
        + '<span class="nb-find-w"><span class="nb-find-t">' + title + '</span><span class="nb-find-s">' + escHTML(it.sub || '') + '</span></span>'
        + (it.code ? '<span class="nb-find-code">' + escHTML(it.code) + '</span>' : '') + '</div>';
      n++;
    });
  });
  if (!FIND.data) h = '<div class="nb-find-line"><span class="nb-dot wait" aria-hidden="true"></span>Loading…</div>';
  else if (q && !G.length) h = '<div class="nb-find-none">Nothing matches “' + escHTML(q) + '”.<p>Try an app, a device, something to do, like “snapshot”, or a page, like “users”.</p></div>';
  else if (!q && !G.length) h = '<div class="nb-find-none">Type to find an app, a device, a page or something to do.</div>';
  res.innerHTML = h;
  if (FIND.sel >= FIND.items.length) FIND.sel = Math.max(0, FIND.items.length - 1);
  FIND.input.setAttribute('aria-activedescendant', FIND.items.length ? 'nb-find-' + FIND.sel : '');
  var s = res.querySelector('.nb-find-sel');
  if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  var c = res.querySelector('.nb-find-clear');
  if (c) c.addEventListener('click', function() { findStore(FIND_RECENT, []); findDraw(); FIND.input.focus(); });
}
function findMark(t, q) {
  var i = String(t).toLowerCase().indexOf(q);
  if (i < 0) return escHTML(t);
  return escHTML(t.slice(0, i)) + '<mark>' + escHTML(t.slice(i, i + q.length)) + '</mark>' + escHTML(t.slice(i + q.length));
}
function findSelect(i) {
  if (!FIND.items.length) return;
  FIND.sel = Math.max(0, Math.min(FIND.items.length - 1, i));
  FIND.el.querySelectorAll('.nb-find-it').forEach(function(x) {
    var on = +x.getAttribute('data-i') === FIND.sel;
    x.classList.toggle('nb-find-sel', on);
    x.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on && x.scrollIntoView) x.scrollIntoView({ block: 'nearest' });
  });
  FIND.input.setAttribute('aria-activedescendant', 'nb-find-' + FIND.sel);
}
function findPick(it) {
  if (!it) return;
  if (it.q != null) { FIND.q = it.q; FIND.input.value = it.q; FIND.sel = 0; findDraw(); return; }
  var q = FIND.q.trim();
  var rec = (findStore(FIND_RECENT) || []).filter(function(r) { return !(q && r.q === q) && !(r.go && r.go === it.go); });
  if (it.go) rec.unshift({ t: it.title, s: it.sub, img: it.img || null, go: it.go });
  if (q) rec.unshift({ q: q });
  findStore(FIND_RECENT, rec.slice(0, 8));
  if (it.app) { var used = findStore(FIND_USED) || {}; used[it.app] = (used[it.app] || 0) + 1; findStore(FIND_USED, used); }
  findClose(false);
  if (it.pick) { it.pick(); return; }
  if (it.go) me.go(it.go);
}
function findOpen(words) {
  if (FIND.el) { if (words != null) { FIND.q = words; FIND.input.value = words; findDraw(); } FIND.input.focus(); return; }
  tableMenuClose(false);
  youClose(false);
  closeInfo(false);
  // a popover closes; a drawer stays under the search, as part of the page
  if (POP && POP.kind === 'pop') popClose(false);
  if (window.NBAlerts && NBAlerts.closePanel) try { NBAlerts.closePanel(); } catch (x) {}
  FIND.back = document.activeElement;
  FIND.q = words || '';
  FIND.sel = 0;
  var scrim = document.createElement('div');
  scrim.className = 'nb-find-scrim';
  scrim.addEventListener('mousedown', function(e) { e.preventDefault(); });
  scrim.addEventListener('click', function() { findClose(true); });
  var el = document.createElement('div');
  el.className = 'nb-find-panel';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Search Newbound');
  el.innerHTML = '<div class="nb-find-in">' + kitIcon('search')
    + '<input type="text" role="combobox" aria-expanded="true" aria-controls="nb-find-res" aria-autocomplete="list" autocomplete="off" spellcheck="false"'
    + ' placeholder="Go to an app, a device, a page, or something to do…" aria-label="Search Newbound">'
    + '<kbd class="nb-find-esc" aria-hidden="true">Esc</kbd><button type="button" class="nb-btn quiet nb-find-cancel">Cancel</button></div>'
    + '<div class="nb-find-res" id="nb-find-res" role="listbox" aria-label="Results"></div>'
    + '<div class="nb-find-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd>move</span><span><kbd>Enter</kbd>open</span><span><kbd>Esc</kbd>close</span><span>This device only</span></div>';
  document.body.appendChild(scrim);
  document.body.appendChild(el);
  FIND.el = el;
  FIND.scrim = scrim;
  FIND.input = el.querySelector('input');
  FIND.input.value = FIND.q;
  el.querySelector('.nb-find-cancel').addEventListener('click', function() { findClose(true); });
  FIND.input.addEventListener('input', function() { FIND.q = FIND.input.value; FIND.sel = 0; findDraw(); });
  el.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); findClose(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); findSelect(FIND.sel + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); findSelect(FIND.sel - 1); }
    else if (e.key === 'Enter' && e.target === FIND.input) { e.preventDefault(); findPick(FIND.items[FIND.sel]); }
    else if (e.key === 'Tab') {
      // keep the keyboard in the panel: the field, then Clear and Cancel
      var f = Array.prototype.slice.call(el.querySelectorAll('input, button')).filter(function(x) { return x.getClientRects().length; });
      var i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  var res = el.querySelector('.nb-find-res');
  res.addEventListener('mousemove', function(e) {
    var it = e.target.closest('.nb-find-it');
    if (it && +it.getAttribute('data-i') !== FIND.sel) findSelect(+it.getAttribute('data-i'));
  });
  res.addEventListener('click', function(e) {
    var it = e.target.closest('.nb-find-it');
    if (it) findPick(FIND.items[+it.getAttribute('data-i')]);
  });
  FIND.boxes.forEach(function(b) { b.setAttribute('aria-expanded', 'true'); });
  findDraw();
  FIND.input.focus();
  findLoad(findDraw);
}
function findClose(back) {
  if (!FIND.el) return;
  FIND.loading++;
  FIND.el.remove();
  FIND.scrim.remove();
  FIND.el = FIND.scrim = FIND.input = null;
  FIND.boxes.forEach(function(b) { b.setAttribute('aria-expanded', 'false'); });
  var to = FIND.back;
  FIND.back = null;
  if (back && to && to.isConnected && to.focus) to.focus();
}
function findKeys() {
  if (FIND.keys) return;
  FIND.keys = true;
  document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (FIND.el) findClose(true); else findOpen();
      return;
    }
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || FIND.el || kitTyping(e.target)) return;
    if (me.modals && me.modals.length) return;
    e.preventDefault();
    var pf = pagefindHere();
    if (pf) pf.focus(); else findOpen();
  });
}
me.find = {
  // the header's box (its icon when the header is compact), before
  // `o.before` in `box`
  mount: function(box, o) {
    o = o || {};
    if (!box) return null;
    findKeys();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nb-find';
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-keyshortcuts', MAC ? 'Meta+K' : 'Control+K');
    b.setAttribute('aria-label', 'Search Newbound');
    b.title = 'Search Newbound (' + findKey() + ')';
    b.innerHTML = kitIcon('search') + '<span class="nb-find-label">Search Newbound</span><kbd aria-hidden="true">' + findKey() + '</kbd>';
    b.addEventListener('click', function() { findOpen(); });
    if (o.before && o.before.parentNode === box) box.insertBefore(b, o.before); else box.appendChild(b);
    FIND.boxes.push(b);
    return b;
  },
  open: function(words) { findKeys(); findOpen(words); },
  close: function() { findClose(true); },
  provide: function(fn) { if (typeof fn == 'function') FIND.providers.push(fn); }
};

// --- The pages outside any app (§X.20) and No access (§X.19) ---
// A slim header: ⌂ and a title, plus the bell (admins) and You when someone
// is signed in; no search, ⚙ or ?. app:home isn't used here: this bar draws
// its own ⌂.
// It is a header to app.alerts too (.nb-hdr in a box of its own), so the
// first-visit alerts ask is a banner under it, not the floating card.
function sysBar(title) {
  var box = document.createElement('div');
  box.className = 'nb-sysbar-box';
  var h = document.createElement('header');
  h.className = 'nb-sysbar nb-hdr';
  box.appendChild(h);
  h.innerHTML = '<a class="nb-sysbar-home" href="../app/index.html" aria-label="All apps" title="All apps">&#8962;</a>'
    + '<h1 class="nb-sysbar-title"></h1><div class="nb-sysbar-right"></div>';
  h.querySelector('h1').textContent = title;
  var right = h.querySelector('.nb-sysbar-right');
  youWho(function(w) {
    if (!w.person) return;
    function you() { me.you.mount(right); }
    if (w.admin && typeof installControl == 'function') {
      // the bell is app.alerts': only admins get alerts
      var a = document.createElement('span');
      a.hidden = true;
      h.appendChild(a);
      var hooked = false;
      var hook = function() {
        if (hooked || !window.NBAlerts || !NBAlerts.mountBell) return;
        hooked = true;
        NBAlerts.mountBell(right);
        you();
      };
      document.addEventListener('nb-alerts-ready', hook);
      try { installControl(a, 'app', 'alerts', function() { hook(); }); } catch (x) {}
      setTimeout(function() { if (!hooked) you(); }, 3000);
      you();
    }
    else you();
  });
  // the spot for banners (the alerts ask, a missed call) under it, as under app:header
  me.slot.mount(me.connbar.mount(h) || h);
  me.fit(h);
  return box;
}
// ui.system(el, {page, ref}): draws one of the system pages into el. page:
// notfound (or an app that isn't here, or is off: it checks), error (with
// ref, the reference the server also wrote to its log). The words never repeat
// the address or anything from the request: an app's name shows only when this
// device's app list (or a peer's) names it.
me.system = function(el, o) {
  o = o || {};
  if (typeof el == 'string') el = document.querySelector(el);
  var page = o.page === 'error' ? 'error' : 'notfound';
  var bar = sysBar('Newbound');
  var main = document.createElement('main');
  main.className = 'nb-sys';
  var col = document.createElement('div');
  col.className = 'nb-syscol nb-ph' + (page === 'error' ? ' nb-sys-error' : ''); // a theme draws the error page its own way
  main.appendChild(col);
  el.replaceChildren(bar, main);
  function say(title, head, help, acts, extra) {
    if (title) bar.querySelector('h1').textContent = title;
    col.innerHTML = '<h2></h2><p></p><div class="nb-sys-acts"></div>';
    col.querySelector('h2').textContent = head;
    col.querySelector('p').textContent = help;
    var a = col.querySelector('.nb-sys-acts');
    (acts || []).forEach(function(b) { a.appendChild(b); });
    if (extra) col.appendChild(extra);
    document.title = head;
  }
  function allApps(kind) { return kitButton('All apps', kind || 'secondary', function() { location.href = '../app/index.html'; }); }
  if (page === 'error') {
    var ref = document.createElement('p');
    ref.className = 'nb-sys-ref';
    var code = /^[0-9a-f]{4,16}$/.test(String(o.ref || '')) ? String(o.ref) : '';
    if (code) {
      ref.appendChild(document.createTextNode('Reference for help: '));
      var c = document.createElement('code');
      c.textContent = 'Error ' + code;
      ref.appendChild(c);
      ref.appendChild(document.createTextNode(', ' + kitWhen(Date.now())));
    }
    say('Newbound', 'Something went wrong', 'Newbound on this device hit a problem showing this page. Try again; if it keeps happening, restart Newbound.',
      [kitButton('Try again', 'secondary', function() { location.reload(); }), allApps('quiet')], code ? ref : null);
    return;
  }
  var notFound = function() { say('Newbound', 'Page not found', 'The address may be mistyped, or the page was removed.', [allApps()]); };
  // an app's address, but the app isn't here or is off: say so, by the name
  // this device (or a peer) gives it
  var seg = (location.pathname.split('/')[1] || '');
  if (!seg || !/^[A-Za-z0-9_.-]{1,64}$/.test(seg)) { notFound(); return; }
  var said = false;
  var wait = setTimeout(function() { if (!said) notFound(); }, 1500);
  youWho(function(w) {
    json('../app/apps', '', function(r) {
      said = true;
      clearTimeout(wait);
      var apps = r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [];
      var a = apps.filter(function(x) { return x && x.id === seg; })[0];
      if (a && !a.active) {
        var nm = a.name || a.id;
        if (w.admin) {
          var on = kitButton('Turn on', 'main', function() {
            on.disabled = true;
            sysTurnOn(a.id, function(err) {
              if (!err) { location.reload(); return; }
              on.disabled = false;
              var spot = col.querySelector('.nb-sys-err');
              if (!spot) { spot = document.createElement('div'); spot.className = 'nb-sys-err'; col.appendChild(spot); }
              me.state(spot, { kind: 'error', text: 'Couldn’t turn ' + nm + ' on.', help: err });
            });
          });
          say(nm, nm + ' is turned off', 'Its data is still here. Turn it on to use it.', [on, allApps('quiet')]);
        }
        else say(nm, nm + ' is turned off', 'Ask your Newbound admin to turn it on.', [allApps()]);
        return;
      }
      notFound();
      if (a || !w.admin) return;
      // an admin may install it from a peer that offers it
      json('../peer/peers', '', function(p) {
        var peers = p && p.status == 'ok' && Array.isArray(p.data) ? p.data.filter(function(x) { return x.connected; }) : [];
        var found = false;
        peers.forEach(function(x) {
          kitGet('../peer/remote/' + encodeURIComponent(x.id) + '/app/apps', function(ra) {
            var pa = ra && ra.status == 'ok' && Array.isArray(ra.data) ? ra.data.filter(function(y) { return y && y.id === seg; })[0] : null;
            if (!pa || found) return;
            found = true;
            var nm = pa.name || pa.id, by = x.name || x.displayname || 'A peer';
            var inst = kitButton('Install ' + nm, 'main', function() { sysInstall(pa, x.id, col, nm); });
            say(nm, nm + ' isn’t on this device', by + ' offers it. Installing takes about a minute.', [inst, allApps('quiet')]);
          }, 4000);
        });
      });
    });
  });
};
function sysTurnOn(id, cb) {
  json('../app/settings', 'settings={}', function(r) {
    if (!r || r.status != 'ok') { cb((r && r.msg) || 'No answer.'); return; }
    var list = String(r.data.apps || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    if (list.indexOf(id) < 0) list.push(id);
    json('../app/settings', 'settings=' + encodeURIComponent(JSON.stringify({ apps: list.join(',') })), function(r2) {
      cb(r2 && r2.status == 'ok' ? null : (r2 && r2.msg) || 'No answer.');
    });
  });
}
// The same steps as Applications' Install: each library this device lacks
// from the peer, the ones it has only set up.
function sysInstall(app, peer, col, nm) {
  var acts = col.querySelector('.nb-sys-acts');
  acts.querySelectorAll('button').forEach(function(b) { b.disabled = true; });
  var spot = document.createElement('div');
  col.appendChild(spot);
  var w = me.loading(spot, 'Installing ' + nm + '…', { slow: 'Still installing ' + nm + '. The first build can take a few minutes.' });
  function bad(r) { return !r || r.status != 'ok' ? (r && r.msg) || 'No answer.' : r.data && r.data.status == 'err' ? r.data.msg || 'It failed.' : null; }
  function fail(msg) { w.done(); me.state(spot, { kind: 'error', text: 'Couldn’t install ' + nm + '.', help: msg }); acts.querySelectorAll('button').forEach(function(b) { b.disabled = false; }); }
  json('../app/libs', '', function(r) {
    if (bad(r)) { fail(bad(r)); return; }
    var mine = (r.data || []).map(function(l) { return l.id; });
    var libs = String(app.libraries || app.id).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    var restart = false;
    (function next() {
      if (!libs.length) {
        w.done();
        if (restart) me.state(spot, { kind: 'empty', text: nm + ' is installed.', help: 'Restart Newbound to load its new code, then turn it on.' });
        else location.reload();
        return;
      }
      var lib = libs.pop();
      if (mine.indexOf(lib) > -1) json('../dev/materialize_apps', 'lib=' + encodeURIComponent(lib), function(x) { if (bad(x)) fail(bad(x)); else next(); });
      else json('../dev/install_lib', 'lib=' + encodeURIComponent(lib) + '&uuid=' + encodeURIComponent(peer), function(x) {
        if (bad(x)) fail(bad(x)); else { if (x.data === true) restart = true; next(); }
      });
    })();
  });
}
// ui.noAccess(app): the whole page becomes the No access page (§X.19, APP-4)
// for someone signed in who may not use this app: the slim header and the
// state, in place of the app (which stays hidden under it). The "needs" check
// below calls it instead of sending a signed-in person to the sign-in page.
me.noAccess = function(app) {
  if (document.querySelector('.nb-noaccess')) return;
  app = app || (document.title || '').trim() || 'this app';
  var page = document.createElement('div');
  page.className = 'nb-noaccess';
  var bar = sysBar(app);
  var main = document.createElement('main');
  main.className = 'nb-sys';
  var col = document.createElement('div');
  col.className = 'nb-noaccess-page';
  main.appendChild(col);
  page.appendChild(bar);
  page.appendChild(main);
  Array.prototype.slice.call(document.body.children).forEach(function(c) {
    if (c.tagName !== 'SCRIPT' && !c.classList.contains('nb-live')) { c.setAttribute('data-nb-hidden', ''); c.style.display = 'none'; }
  });
  document.body.appendChild(page);
  // Newbound search stays: it takes them to the apps they may use
  var right = bar.querySelector('.nb-sysbar-right');
  me.find.mount(right, { before: right.firstChild });
  me.state(col, { kind: 'noaccess', app: app });
  document.title = 'No access';
};
// Who may use this page (§X.19, APP-4): a page on the kit names the groups in
// its body's data-control, as "needs": ["admin"]. app.ui checks it once, on
// load: nobody signed in goes to the sign-in page (what api.js's
// require_groups did); someone signed in without one of the groups gets the
// No access page. It's how the page looks to people; the server still checks
// every command. app.ui, app:home, app:header and app:tokens are readable by
// everyone, so each page draws its full header for whoever it lets in. Until
// the check is done the app's uiReady waits, so a page someone can't use never
// starts.
var ACCESS = { done: true, ok: true, waiting: [] };
function whenAllowed(fn) {
  if (!ACCESS.done) ACCESS.waiting.push(fn);
  else if (ACCESS.ok) fn();
}
(function() {
  if (!document.documentElement.hasAttribute('data-theme')) return;
  var c = document.body && document.body.getAttribute('data-control');
  var needs = null;
  try { needs = c && c.trim().charAt(0) === '{' ? JSON.parse(c).needs : null; } catch (x) {}
  if (!Array.isArray(needs) || !needs.length) return;
  ACCESS.done = false;
  youWho(function(w) {
    // with Security turned off nobody can be checked: the page stays, as it did
    if (w.known && !w.person) { ACCESS.ok = false; location.href = '../app/login.html'; }
    else if (w.known && !needs.some(function(g) { return (w.groups || []).indexOf(g) > -1; })) { ACCESS.ok = false; me.noAccess(); }
    ACCESS.done = true;
    var q = ACCESS.waiting;
    ACCESS.waiting = [];
    if (ACCESS.ok) q.forEach(function(f) { f(); });
  });
})();

// --- The room (kit v1; a theme's hook) ---
// Every app is a room with its own color, --room, for a theme to use
// (Half-Light lights each app's room with it). Graphite doesn't use it: in
// Graphite nothing is set and nothing is asked. In any other theme app.ui
// sets --room on the page from the app's kit metadata (`kit.room` in its
// library's meta.json, passed on by app.apps), or else from the color of the
// app's own icon (the one ink of its glyph, icons.md), or else leaves the
// token's default, the neutral icon ink. A color is used only when it is
// #rrggbb. This browser keeps a copy per app (localStorage 'nb-rooms'), so the
// next page has it at once. ui.room: current() → this page's --room,
// of(app, cb) → cb(color or null) for an app (its id, or its app.apps
// record); glyph(src, cb) → cb(the app's icon without its tile, or null);
// the document gets 'nb-room' {color} when it changes.
var ROOM_KEY = 'nb-rooms', ROOM_HEX = /^#[0-9a-f]{6}$/i;
// the tile's own colors (outline, plate, paper) are not the glyph's ink
var ROOM_NOT_INK = ['#1f242a', '#3b4550', '#f6f4ee', '#d9d2c4'];
function roomCache(app, color) {
  var all = {};
  try { all = JSON.parse(localStorage.getItem(ROOM_KEY) || '{}') || {}; } catch (x) {}
  if (color === undefined) return ROOM_HEX.test(all[app] || '') ? all[app] : null;
  if (color) all[app] = color; else delete all[app];
  try { localStorage.setItem(ROOM_KEY, JSON.stringify(all)); } catch (x) {}
}
// the glyph's ink: the color its strokes and fills use most, outline and
// plate aside
function roomInk(svg) {
  var n = {}, best = null;
  String(svg || '').replace(/(?:fill|stroke|stop-color|color)\s*[:=]\s*["']?\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/gi, function(m, c) {
    c = c.toLowerCase();
    if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    if (ROOM_NOT_INK.indexOf(c) < 0) { n[c] = (n[c] || 0) + 1; if (!best || n[c] > n[best]) best = c; }
    return m;
  });
  return best;
}
function roomOfRecord(a, cb, auto) {
  if (!a) return cb(null);
  // the person's own pick (Room color…, Applications home), unless asked for the app's own
  if (!auto && a.id && typeof HOME != 'undefined' && ROOM_HEX.test(String(HOME.rooms[a.id] || ''))) return cb(String(HOME.rooms[a.id]).toLowerCase());
  var k = a.kit && typeof a.kit == 'object' ? a.kit : null;
  if (k && ROOM_HEX.test(String(k.room || ''))) return cb(String(k.room).toLowerCase());
  // only this device's own icons: a path on this server, an svg
  var img = String(a.img || '');
  if (!/^\/[A-Za-z0-9_\/.-]+\.svg$/.test(img) || img.indexOf('..') > -1) return cb(null);
  try {
    fetch(img, { credentials: 'same-origin' }).then(function(r) { return r.ok ? r.text() : ''; })
      .then(function(t) { cb(roomInk(t)); }, function() { cb(null); });
  } catch (x) { cb(null); }
}
var ROOM_APP = (location.pathname.split('/')[1] || '').toLowerCase();
function roomApply(color) {
  var s = document.documentElement.style, was = s.getPropertyValue('--room');
  if (color) s.setProperty('--room', color); else s.removeProperty('--room');
  if (was !== (color || '')) document.dispatchEvent(new CustomEvent('nb-room', { detail: { color: me.room.current() } }));
}
// one app.apps for every room asked about at once (a gallery of tiles asks
// for each), then asked again after a few seconds
var ROOM_LIST = null;
function roomList(cb) {
  if (ROOM_LIST && ROOM_LIST.t > Date.now() - 5000) { if (ROOM_LIST.r) cb(ROOM_LIST.r); else ROOM_LIST.w.push(cb); return; }
  var me2 = ROOM_LIST = { t: Date.now(), r: null, w: [cb] };
  json('../app/apps', '', function(r) { me2.r = r || {}; me2.w.forEach(function(f) { f(me2.r); }); me2.w = []; });
}
function roomFor(app, cb) {
  roomList(function(r) {
    var list = r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [];
    roomOfRecord(list.filter(function(x) { return x && x.id === app; })[0], function(c) {
      if (app) roomCache(app, c);
      cb(c);
    });
  });
}
function roomSync() {
  // Graphite: nothing set, nothing asked (the page is as it always was)
  if (themeNow() === THEME_DEFAULT || !ROOM_APP) { roomApply(null); appMark(false); return; }
  roomApply(roomCache(ROOM_APP));
  appMark(true);
  roomFor(ROOM_APP, function(c) { if (themeNow() !== THEME_DEFAULT) roomApply(c); });
}
// The page's app, for a theme (kit 14): in any theme but Graphite, <html>
// gets data-nb-app (the app's id, from the address) and --nb-app-glyph, the
// app's icon as this person sees it (ui.home.iconOf), when it's one of this
// device's own svg icons, without its tile (ui.room.glyph), as a url(). A
// theme may show it (Half-Light: before the app's name in the header, under
// its lamp). This browser keeps a copy per app ('nb-glyphs'), so from the
// second page on it's there before the header draws and nothing moves.
// Graphite: neither is set, nothing is asked.
var GLYPH_KEY = 'nb-glyphs';
function glyphCache(app, v) {
  var all = {};
  try { all = JSON.parse(localStorage.getItem(GLYPH_KEY) || '{}') || {}; } catch (x) {}
  if (v === undefined) return typeof all[app] == 'string' && /^url\("/.test(all[app]) ? all[app] : null;
  // a picture of your own can be big: those aren't kept, only asked again
  if (v && v.length < 65536) all[app] = v; else delete all[app];
  try { localStorage.setItem(GLYPH_KEY, JSON.stringify(all)); } catch (x) {}
}
function glyphApply(v) {
  var s = document.documentElement.style;
  if (v) s.setProperty('--nb-app-glyph', v); else s.removeProperty('--nb-app-glyph');
}
function appMark(on) {
  var R = document.documentElement;
  if (!on) { R.removeAttribute('data-nb-app'); glyphApply(null); return; }
  R.setAttribute('data-nb-app', ROOM_APP);
  glyphApply(glyphCache(ROOM_APP));
  roomList(function(r) {
    var list = r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [];
    var a = list.filter(function(x) { return x && x.id === ROOM_APP; })[0];
    var own = a && a.img ? String(a.img).replace('botmanager/asset/', 'app/asset/') : '';
    var src = homeIcon(ROOM_APP, own);
    var done = function(v) {
      if (themeNow() === THEME_DEFAULT) return;
      glyphCache(ROOM_APP, v);
      glyphApply(v);
    };
    // a stock icon is named from here (../app/asset/…): the path on this server
    if (/^\.\.\//.test(src)) { try { src = new URL(src, location.href).pathname; } catch (x) { src = ''; } }
    // only this device's own svg icons (a picture of your own isn't drawn there)
    if (!src) return done(null);
    roomGlyph(src, function(g) { done(g || null); });
  });
}
// An app's icon without its tile's outline and plate (icons.md: the tile is
// drawn in #3b4550 and #1f242a), for a theme that lights the tile itself:
// cb(a data: url, or null). Only this device's own svg icons, as for the room.
var GLYPHS = {};
function roomGlyph(src, cb) {
  var img = String(src || '');
  if (!/^\/[A-Za-z0-9_\/.-]+\.svg$/.test(img) || img.indexOf('..') > -1) return cb(null);
  if (GLYPHS[img] !== undefined) { if (Array.isArray(GLYPHS[img])) GLYPHS[img].push(cb); else cb(GLYPHS[img]); return; }
  GLYPHS[img] = [cb];
  var done = function(v) { var w = GLYPHS[img]; GLYPHS[img] = v; w.forEach(function(f) { f(v); }); };
  try {
    fetch(img, { credentials: 'same-origin' }).then(function(r) { return r.ok ? r.text() : ''; }).then(function(t) {
      if (!/^\s*<svg[\s>]/i.test(t)) return done(null);
      var g = t.replace(/<rect\b[^>]*(?:fill|stroke)\s*=\s*["'](?:#3b4550|#1f242a)["'][^>]*\/>/gi, '');
      done('url("data:image/svg+xml,' + encodeURIComponent(g) + '")');
    }, function() { done(null); });
  } catch (x) { done(null); }
}
me.room = {
  current: function() { return getComputedStyle(document.documentElement).getPropertyValue('--room').trim().toLowerCase(); },
  glyph: roomGlyph,
  // the app's own room color (its kit.room or its icon's ink), whatever the person picked
  auto: function(a, cb) { roomOfRecord(a, cb || function() {}, true); },
  of: function(app, cb) {
    cb = cb || function() {};
    if (app && typeof app == 'object') return roomOfRecord(app, cb);
    roomFor(String(app || ''), cb);
  }
};
document.addEventListener('nb-theme', roomSync);

// --- Your Applications home (DESIGN.md §X.5, Applications home) ---
// What a person arranged on Applications home, kept for them alone in their
// runtime record home_<username> (next to their theme): the order of each
// section, which sections are folded, the icon they see for an app and its
// room color. The app's own record never changes. ui.home:
//   get(cb)                  → cb({order, folds, icons, rooms}) (app.app.home)
//   save(part, value, cb)    app.app.set_home: 'order' {mine, off, peers},
//                            'folds' {mine, off, peers}, 'icon' {app, icon},
//                            'room' {app, color}
//   now()                    → the copy this page has
//   iconOf(app, own)         → the picture this person sees for an app: their
//                            pick (another app's icon, a stock icon of the
//                            kit, their own PNG), else `own`
//   stock()                  → the kit's stock icons [{id, name, src}]
// Everywhere an app's picture shows (Applications, Newbound search, Alerts)
// draws iconOf. A room color they picked wins over the app's own (ui.room).
// The document gets 'nb-home' {home} when it changes, here or in another tab.
// This browser keeps a copy ('nb-home') so it shows at once.
var HOME_KEY = 'nb-home', HOME_APPS = null, HOME_APPS_WAIT = null;
var HOME_STOCK = [['analytics', 'Analytics'], ['app-builder', 'App Builder'], ['automation', 'Automation'], ['backup', 'Backup'], ['browser', 'Browser'],
  ['calendar', 'Calendar'], ['camera', 'Camera'], ['cloud', 'Cloud'], ['database', 'Database'], ['files', 'Files'], ['gallery', 'Gallery'], ['games', 'Games'],
  ['library', 'Library'], ['mail', 'Mail'], ['maps', 'Maps'], ['messages', 'Messages'], ['music', 'Music'], ['notes', 'Notes'], ['packages', 'Packages'],
  ['raspberry-pi', 'Raspberry Pi'], ['robot', 'Robot'], ['sensors', 'Sensors'], ['smart-home', 'Smart Home'], ['swirl', 'Swirl'], ['terminal', 'Terminal'],
  ['video', 'Video'], ['wallet', 'Wallet'], ['workflow', 'Workflow']];
function homeClean(h) {
  var o = {};
  ['order', 'folds', 'icons', 'rooms'].forEach(function(k) { o[k] = h && h[k] && typeof h[k] == 'object' && !Array.isArray(h[k]) ? h[k] : {}; });
  return o;
}
var HOME = homeClean(null);
try { HOME = homeClean(JSON.parse(localStorage.getItem(HOME_KEY) || 'null')); } catch (x) {}
function homeStore() {
  try { localStorage.setItem(HOME_KEY, JSON.stringify(HOME)); }
  catch (x) {
    // too big for this browser (pictures of your own): keep all but those
    var lite = homeClean(HOME), icons = {};
    Object.keys(HOME.icons).forEach(function(a) { if (String(HOME.icons[a]).indexOf('data:') !== 0) icons[a] = HOME.icons[a]; });
    lite.icons = icons;
    try { localStorage.setItem(HOME_KEY, JSON.stringify(lite)); } catch (y) {}
  }
}
function homeSet(h, quiet) {
  var was = HOME.rooms;
  HOME = homeClean(h);
  homeStore();
  // room colors: this browser's copy per app ('nb-rooms') is what the page's
  // theme line sets before the body draws, so a pick goes in it at once, and
  // one taken back goes out (the app's own is found again)
  Object.keys(was).forEach(function(a) { if (!HOME.rooms[a]) roomCache(a, null); });
  Object.keys(HOME.rooms).forEach(function(a) { if (ROOM_HEX.test(HOME.rooms[a])) roomCache(a, HOME.rooms[a].toLowerCase()); });
  if (!quiet) {
    roomSync();
    document.dispatchEvent(new CustomEvent('nb-home', { detail: { home: me.home.now() } }));
  }
}
// the apps' own pictures, for an icon picked from another app
function homeApps(cb) {
  if (HOME_APPS) return cb(HOME_APPS);
  if (HOME_APPS_WAIT) { HOME_APPS_WAIT.push(cb); return; }
  HOME_APPS_WAIT = [cb];
  json('../app/apps', '', function(r) {
    HOME_APPS = {};
    (r && r.status == 'ok' && Array.isArray(r.data) ? r.data : []).forEach(function(a) { if (a && a.id) HOME_APPS[a.id] = a; });
    var q = HOME_APPS_WAIT; HOME_APPS_WAIT = null;
    q.forEach(function(f) { f(HOME_APPS); });
  });
}
function homeIcon(app, own) {
  var v = app && HOME.icons[app];
  if (!v) return own;
  v = String(v);
  if (/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(v)) return v;
  if (/^s:[a-z0-9-]+$/.test(v)) return '../app/asset/app/icons/stock/' + v.slice(2) + '.svg';
  if (/^n:[A-Za-z0-9_.-]+$/.test(v)) {
    var a = HOME_APPS && HOME_APPS[v.slice(2)];
    if (a && a.img) return String(a.img).replace('botmanager/asset/', 'app/asset/');
    // not known yet: ask once, then say the home changed so pictures redraw
    if (!HOME_APPS) homeApps(function() { document.dispatchEvent(new CustomEvent('nb-home', { detail: { home: me.home.now() } })); });
  }
  return own;
}
me.home = {
  now: function() { return JSON.parse(JSON.stringify(HOME)); },
  get: function(cb) {
    cb = cb || function() {};
    json('../app/home', '', function(r) {
      if (r && r.status == 'ok' && r.data && r.data.person) homeSet(r.data);
      cb(me.home.now());
    });
  },
  save: function(part, value, cb) {
    cb = cb || function() {};
    json('../app/set_home', 'part=' + encodeURIComponent(part) + '&value=' + encodeURIComponent(JSON.stringify(value == null ? null : value)), function(r) {
      if (r && r.status == 'ok' && r.data) homeSet(r.data);
      cb(r || { status: 'err', msg: 'No answer from this device.' });
    });
  },
  iconOf: homeIcon,
  stock: function() { return HOME_STOCK.map(function(s) { return { id: s[0], name: s[1], src: '../app/asset/app/icons/stock/' + s[0] + '.svg' }; }); },
  apps: homeApps
};
// a page that has the copy and someone signed in: the record, once
if (Object.keys(HOME.icons).some(function(a) { return /^n:/.test(String(HOME.icons[a])); })) homeApps(function() {});
json('../app/home', '', function(r) { if (r && r.status == 'ok' && r.data && r.data.person) homeSet(r.data, JSON.stringify(homeClean(r.data)) === JSON.stringify(HOME)); });
window.addEventListener('storage', function(e) {
  if (e.key !== HOME_KEY && e.key !== null) return;
  try { HOME = homeClean(JSON.parse(localStorage.getItem(HOME_KEY) || 'null')); } catch (x) {}
  roomSync();
  document.dispatchEvent(new CustomEvent('nb-home', { detail: { home: me.home.now() } }));
});
roomSync();

// --- The page frame's regions (kit v1; three parts, later) ---
// A page on the kit puts its content in a frame with three named regions, so
// a later "three parts" feature (a left side, the page, a right side) arrives
// without moving any app again:
//   <div class="nb-frame"><main data-region="center">…the page…</main></div>
// app.ui adds the two sides, <aside data-region="left" hidden> before the
// center and <aside data-region="right" hidden> after it. Today they stay
// empty and hidden and take no space, and the frame draws no box of its own
// (display: contents), so the center is the page exactly as it was. Apps put
// nothing in the sides: they are the kit's. ui.regions() → {left, center,
// right} (the page's first frame), or null on a page without one.
function regionsOf(f) {
  if (!f) return null;
  var kids = Array.prototype.slice.call(f.children);
  var center = kids.filter(function(c) { return c.getAttribute('data-region') === 'center'; })[0]
    || kids.filter(function(c) { return !c.hasAttribute('data-region') && c.tagName !== 'SCRIPT'; })[0] || null;
  function side(name, before) {
    var s = kids.filter(function(c) { return c.getAttribute('data-region') === name; })[0];
    if (!s) {
      s = document.createElement('aside');
      s.className = 'nb-region';
      s.setAttribute('data-region', name);
      s.hidden = true;
      if (before) f.insertBefore(s, center || f.firstChild); else f.appendChild(s);
    }
    return s;
  }
  if (center && !center.hasAttribute('data-region')) center.setAttribute('data-region', 'center');
  return { left: side('left', true), center: center, right: side('right', false) };
}
me.regions = function() { return regionsOf(document.querySelector('.nb-frame')); };
document.querySelectorAll('.nb-frame').forEach(regionsOf);

// --- Fields, checkbox rows, switches, side lists, popovers, drawers (kit v1) ---
// The parts the kit still needed before wave 1 (kit-parts-2). The look is
// DESIGN.md §X.4, §X.11, §X.12 and §X.14 and the Design System page's Field,
// Checkbox, Switch, SideList, Popover, Drawer and Badge cards; the class names
// are final (docs/kit.md). Apps pass words and data; the kit draws.

// A field: the label above, the control, the rule under it (§X.11).
//   var f = ui.field({ label, type, value, placeholder, help, info, options,
//                      rows, name, autocomplete, required, disabled })
// type is 'text' (the default), 'password', 'number', 'email', 'select' or
// 'textarea'; options ([{value, label}] or strings) for a select. help is the
// rule the value must follow or what a change does, always shown and linked
// with aria-describedby; info is what its ⓘ says (ui.info's {text, more,
// details}), shown with Show details. Returns the .nb-field; f.input is the
// control. Errors: ui.fieldError(f.input, msg), ui.clearFieldError(f.input).
me.field = function(o) {
  o = o || {};
  var id = uid('field'), f = document.createElement('div');
  f.className = 'nb-field';
  var lab = document.createElement('label');
  lab.className = 'nb-label';
  lab.htmlFor = id;
  lab.textContent = o.label || '';
  if (o.info) {
    var row = document.createElement('div');
    row.className = 'nb-lrow';
    row.appendChild(lab);
    row.appendChild(me.infoButton(Object.assign({ name: o.label }, o.info)));
    f.appendChild(row);
  } else f.appendChild(lab);
  var type = o.type || 'text', input;
  if (type === 'select') {
    input = document.createElement('select');
    (o.options || []).forEach(function(x) {
      var op = document.createElement('option');
      op.value = typeof x === 'object' ? x.value : x;
      op.textContent = typeof x === 'object' ? (x.label != null ? x.label : x.value) : x;
      input.appendChild(op);
    });
  } else if (type === 'textarea') {
    input = document.createElement('textarea');
    input.rows = o.rows || 3;
  } else {
    input = document.createElement('input');
    input.type = type;
  }
  input.id = id;
  input.className = 'nb-input';
  if (o.name) input.name = o.name;
  if (o.placeholder) input.placeholder = o.placeholder;
  if (o.autocomplete) input.autocomplete = o.autocomplete;
  if (o.required) input.required = true;
  if (o.disabled) input.disabled = true;
  if (o.value != null) input.value = o.value;
  f.appendChild(input);
  if (o.help) {
    var h = document.createElement('p');
    h.className = 'nb-help';
    h.id = id + '-help';
    h.textContent = o.help;
    f.appendChild(h);
    describedBy(input, h.id, true);
  }
  f.input = input;
  return f;
};

// A checkbox with its words (§X.11): one <label> around the native box, so a
// click on the words checks it too.
//   var c = ui.check({ label, checked, help, name, value, disabled })
// Returns the label (.nb-check-l), or the label and its help line in a
// fragment-like holder when help is given; c.input is the checkbox.
// A group: <fieldset class="nb-checks"><legend>…</legend> + rows.
me.check = function(o) {
  o = o || {};
  var l = document.createElement('label');
  l.className = 'nb-check-l';
  var c = document.createElement('input');
  c.type = 'checkbox';
  c.className = 'nb-check';
  if (o.name) c.name = o.name;
  if (o.value != null) c.value = o.value;
  if (o.checked) c.checked = true;
  if (o.disabled) c.disabled = true;
  var t = document.createElement('span');
  t.textContent = o.label || '';
  l.appendChild(c);
  l.appendChild(t);
  l.input = c;
  if (!o.help) return l;
  var box = document.createElement('div');
  box.className = 'nb-check-w';
  var h = document.createElement('p');
  h.className = 'nb-help';
  h.id = uid('check') + '-help';
  h.textContent = o.help;
  box.appendChild(l);
  box.appendChild(h);
  describedBy(c, h.id, true);
  box.input = c;
  return box;
};

// A switch (§X.11): it acts at once, no Save. Its words say what it turns on
// and never change; the knob shows the state.
//   var s = ui.sw({ label, on, row, name, disabled, reason, onChange })
// On its own: the switch, then its words (label). row: true draws a settings
// row instead (.nb-setrow: the words start the row, the switch ends it). With
// no words (a table cell), name is its aria-label. disabled shows the reason
// (always say why) under it. onChange(on, fail) runs on each flip; call
// fail(message) if saving failed: it flips back and says why under it.
// Returns the button, or the row (with a reason: both in a .nb-sw-w); s.sw
// is the button, s.swSet(on) sets it without onChange, s.swOn() reads it.
me.sw = function(o) {
  o = o || {};
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'nb-sw';
  b.setAttribute('role', 'switch');
  b.innerHTML = '<i aria-hidden="true"></i>';
  var out = b;
  if (o.row) {
    out = document.createElement('div');
    out.className = 'nb-setrow';
    var t = document.createElement('span');
    t.className = 'nb-setrow-t';
    t.id = uid('sw');
    t.textContent = o.label || '';
    out.appendChild(t);
    out.appendChild(b);
    b.setAttribute('aria-labelledby', t.id);
  } else if (o.label) {
    var w = document.createElement('span');
    w.textContent = o.label;
    b.appendChild(w);
  } else if (o.name) b.setAttribute('aria-label', o.name);
  var err = null;
  function line(cls, text, role) {
    var p = document.createElement('p');
    p.className = cls;
    p.id = uid('sw') + '-line';
    if (role) p.setAttribute('role', role);
    p.textContent = text;
    out.insertAdjacentElement('afterend', p);
    describedBy(b, p.id, true);
    return p;
  }
  function set(on) { b.setAttribute('aria-checked', on ? 'true' : 'false'); }
  set(!!o.on);
  if (o.disabled) b.setAttribute('aria-disabled', 'true');
  b.addEventListener('click', function() {
    if (b.getAttribute('aria-disabled') === 'true') return;
    var on = b.getAttribute('aria-checked') !== 'true';
    set(on);
    if (err) { describedBy(b, err.id, false); err.remove(); err = null; }
    if (o.onChange) o.onChange(on, function(msg) {
      set(!on);
      if (msg) err = line('nb-sw-err', msg, 'alert');
    });
  });
  var ret = out;
  if (o.disabled && o.reason) {
    // the reason, right under it (§X.11: a disabled switch says why)
    ret = document.createElement('div');
    ret.className = 'nb-sw-w';
    ret.appendChild(out);
    line('nb-help', o.reason);
  }
  ret.sw = b;
  ret.swSet = set;
  ret.swOn = function() { return b.getAttribute('aria-checked') === 'true'; };
  return ret;
};

// A side list (§X.4): rows you pick, under small labels, with the app's own
// search on top when the list can grow long.
//   var s = ui.side(el, { label, find, sections, selected, onSelect, actions })
// label names the list for screen readers; find, if given, is ui.pagefind's
// options for its search (s.find is it). sections: [{label, rows: [{id,
// title, time, meta, dot}]}] (a section's label may be left out). dot is one
// of the five (ok, run, bad, off, wait). selected is a row's id. onSelect(row)
// runs on a click, Enter or Space; actions(row) returns the ⋯ menu's items
// ([{label, danger, onClick}]); with them each row gets a ⋯ that replaces its
// time when you point at the row or the keyboard is in it, and always on a
// touch screen. s.set(sections), s.select(id), s.list (the rows' box).
// On phones (under 760 px) the list takes the whole width: it's the app's
// first page.
me.side = function(el, o) {
  o = o || {};
  var nav = document.createElement('nav');
  nav.className = 'nb-side';
  if (o.label) nav.setAttribute('aria-label', o.label);
  var api = { el: nav, find: null, selected: o.selected == null ? null : String(o.selected) };
  if (o.find) {
    var fw = document.createElement('div');
    fw.className = 'nb-side-find';
    nav.appendChild(fw);
    api.find = me.pagefind(fw, o.find);
  }
  var list = document.createElement('div');
  list.className = 'nb-side-list';
  nav.appendChild(list);
  api.list = list;
  var rows = {};
  function draw(sections) {
    rows = {};
    list.replaceChildren();
    (sections || []).forEach(function(s) {
      if (s.label) {
        var h = document.createElement('h3');
        h.className = 'nb-mlabel';
        h.textContent = s.label;
        list.appendChild(h);
      }
      var ul = document.createElement('ul');
      ul.className = 'nb-side-rows';
      (s.rows || []).forEach(function(r) {
        var li = document.createElement('li');
        li.className = 'nb-row' + (o.actions ? ' nb-row-acts' : '') + (String(r.id) === api.selected ? ' on' : '');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'nb-row-b';
        if (String(r.id) === api.selected) b.setAttribute('aria-current', 'true');
        b.innerHTML = (r.dot ? '<span class="nb-dot ' + escHTML(r.dot) + '" aria-hidden="true"></span>' : '')
          + '<span class="nb-row-t">' + escHTML(r.title) + '</span>'
          + (r.meta ? '<span class="nb-row-m">' + escHTML(r.meta) + '</span>' : '')
          + (r.time ? '<span class="nb-row-tm">' + escHTML(r.time) + '</span>' : '');
        b.addEventListener('click', function() { api.select(r.id); if (o.onSelect) o.onSelect(r); });
        li.appendChild(b);
        if (o.actions) {
          var m = document.createElement('button');
          m.type = 'button';
          m.className = 'nb-ib nb-row-more';
          m.setAttribute('aria-label', 'More for ' + r.title);
          m.setAttribute('aria-haspopup', 'menu');
          m.setAttribute('aria-expanded', 'false');
          m.innerHTML = kitIcon('more');
          m.addEventListener('click', function() { tableMenu(m, o.actions(r) || []); });
          li.appendChild(m);
        }
        rows[String(r.id)] = li;
        ul.appendChild(li);
      });
      list.appendChild(ul);
    });
  }
  api.set = function(sections) { draw(sections); };
  api.select = function(id) {
    api.selected = id == null ? null : String(id);
    Object.keys(rows).forEach(function(k) {
      var on = k === api.selected;
      rows[k].classList.toggle('on', on);
      var b = rows[k].querySelector('.nb-row-b');
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  };
  draw(o.sections);
  el.appendChild(nav);
  return api;
};

// A row's ⋯ menu for an app's own rows and cards (the table's and the side
// list's): ui.rowMenu(button, [{label, danger, onClick}]). It opens at the
// button's end (a sheet on phones), arrow keys move, Escape closes and goes
// back to the button; a click on the button again closes it.
me.rowMenu = function(btn, items) {
  if (!btn.hasAttribute('aria-haspopup')) btn.setAttribute('aria-haspopup', 'menu');
  tableMenu(btn, items || []);
};

// Popovers and drawers (§X.12). Up to ~4 fields or one choice: a popover
// under the button you clicked. A longer form or a whole record: a drawer on
// the right, full height below the header, the page beside it still usable.
// On phones both open as a sheet from the bottom (.nb-sheet), with the scrim
// behind. Only one is open at a time; Escape or ✕ closes it and focus goes
// back to what opened it. One floating piece at a time (kit gaps): opening a
// popover closes the You menu, an ⓘ, a ⋯ menu, the bell's panel and
// Newbound search; the You menu and the bell's panel close a popover or
// drawer; an ⓘ or a ⋯ menu in the page closes a popover (a drawer stays: the
// page beside it still works). What opens from inside a popover or drawer (a
// field's ⓘ, a row's ⋯, a ui.confirm) sits on it, and Escape closes only the
// top one. A flow inside a drawer (a new credential, a log) opens in place.
//   var p = ui.pop(button, { title, body, foot, onClose })
//   var d = ui.drawer({ title, body, foot, from, onClose })
// title is sentence case. body is an element (or text, one paragraph). foot
// is the footer's buttons, right-aligned in the order given (Cancel, then the
// main one): [{label, kind: 'main' | 'secondary' | 'quiet' | 'danger',
// onClick(close)}]; one with no onClick just closes. Settings that apply at
// once have no foot. A popover with no foot also closes on a click outside
// it; the same button again closes it. Returns { el, body, close() }.
// Tab: from the last control on goes on from the button as if the popover
// were next to it (a popover closes, a drawer stays open); Shift+Tab from the
// first goes back to the button.
var POP = null;
var POP_ICONS = '../app/asset/app/icons/ui/dark/';
// --beside-edge: where a beside drawer's edge is, from the right of the
// window, for a page's own fixed pieces outside the frame (Peers' plates).
// Measured, so a theme's float (Half-Light's 12 px margin) counts without the
// theme knowing; again when the window or the theme changes.
function besideEdge() {
  var d = document.documentElement;
  if (!POP || !POP.o.beside || POP.kind !== 'drawer') { d.style.removeProperty('--beside-edge'); return; }
  // the drawer's own width (a look may draw it narrower than --drawer-width)
  // and its float from the window's edge
  var m = parseFloat(getComputedStyle(POP.el).marginRight) || 0;
  d.style.setProperty('--beside-edge', Math.round(POP.el.offsetWidth + m) + 'px');
}
window.addEventListener('resize', function() { if (POP && POP.o.beside) besideEdge(); });
// a drawer opened before the header was drawn (help from the address, #help)
// goes under it once it is
document.addEventListener('nb-header-ready', function() { if (POP && POP.kind === 'drawer') { popPlace(); if (POP.o.beside) besideEdge(); } });
document.addEventListener('nb-theme', function() { if (POP && POP.o.beside) besideEdge(); });
function popClose(back) {
  if (!POP) return;
  var p = POP;
  POP = null;
  p.el.remove();
  if (p.scrim) p.scrim.remove();
  if (p.o.beside) { document.documentElement.classList.remove('nb-beside'); besideEdge(); }
  if (p.btn && p.btn.getAttribute('aria-haspopup')) p.btn.setAttribute('aria-expanded', 'false');
  if (back && p.from && p.from.isConnected) p.from.focus();
  if (p.o.onClose) p.o.onClose();
}
function popPlace() {
  if (!POP) return;
  var el = POP.el, s = el.style, sheet = me.phone.matches;
  el.classList.toggle('nb-sheet', sheet);
  if (POP.scrim) POP.scrim.hidden = !sheet;
  if (sheet) { s.top = s.left = ''; return; }
  if (POP.kind === 'drawer') {
    var bar = document.querySelector('.nb-hdr, .nb-sysbar, .titlebar'), b = bar ? bar.getBoundingClientRect().bottom : 0;
    s.top = Math.round(Math.max(0, b)) + 'px';
    // opened before the page is drawn (help from the address, #help): the
    // header has no height yet, so place it again once it has (5 s at most)
    if (bar && b <= 0 && !POP.waited) {
      var p = POP;
      p.waited = true;
      (function again(n) {
        requestAnimationFrame(function() {
          if (POP !== p) return;
          if (bar.getBoundingClientRect().bottom > 0 || n > 300) { popPlace(); if (p.o.beside) besideEdge(); } else again(n + 1);
        });
      })(0);
    }
    return;
  }
  // under the button, its left edge on the button's; above it when there's
  // no room under, and never off the screen
  var a = POP.btn.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  var vw = document.documentElement.clientWidth, vh = window.innerHeight;
  var top = a.bottom + 4;
  if (top + h > vh - 8 && a.top - h - 4 >= 8) top = a.top - h - 4;
  var left = Math.min(Math.max(8, a.left), vw - w - 8);
  s.top = Math.round(Math.max(8, top)) + 'px';
  s.left = Math.round(Math.max(8, left)) + 'px';
}
// ui.panelsOver (Applications home, §X.5): a page that sets it gets every
// panel over it, never beside it, so nothing on it reflows (help, header
// add-ons)
me.panelsOver = false;
function popOpen(kind, btn, o) {
  o = o || {};
  if (o.beside && me.panelsOver) { o = Object.assign({}, o); o.beside = false; }
  var again = POP && POP.kind === kind && btn && POP.btn === btn;
  popClose(false);
  if (again) return null;
  youClose(false);
  closeInfo(false);
  tableMenuClose(false);
  if (FIND.el) findClose(false);
  if (window.NBAlerts && NBAlerts.closePanel) try { NBAlerts.closePanel(); } catch (x) {}
  var el = document.createElement('div');
  el.className = kind === 'drawer' ? 'nb-drawer' : 'nb-pop';
  el.setAttribute('role', 'dialog');
  var hid = uid('pop');
  el.setAttribute('aria-labelledby', hid);
  var pre = kind === 'drawer' ? 'nb-drawer' : 'nb-pop';
  el.innerHTML = '<div class="' + pre + '-h"><h2 id="' + hid + '"></h2>'
    + '<button type="button" class="nb-ib" aria-label="Close"><img src="' + POP_ICONS + 'close.svg" alt=""></button></div>'
    + '<div class="' + pre + '-b"></div>';
  el.querySelector('h2').textContent = o.title || '';
  var body = el.querySelector('.' + pre + '-b');
  if (o.body instanceof Node) body.appendChild(o.body);
  else if (o.body != null) { var p = document.createElement('p'); p.textContent = o.body; body.appendChild(p); }
  var handle = { el: el, body: body, close: function() { if (POP && POP.el === el) popClose(true); } };
  if (o.foot && o.foot.length) {
    var ft = document.createElement('div');
    ft.className = 'nb-foot';
    o.foot.forEach(function(x) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nb-btn ' + (x.kind || 'secondary');
      b.textContent = x.label;
      b.addEventListener('click', function() { if (x.onClick) x.onClick(handle.close); else handle.close(); });
      ft.appendChild(b);
    });
    el.appendChild(ft);
  }
  var scrim = document.createElement('div');
  scrim.className = 'nb-pop-scrim';
  scrim.hidden = true;
  scrim.addEventListener('mousedown', function(e) { e.preventDefault(); });
  scrim.addEventListener('click', function() { popClose(true); });
  document.body.appendChild(scrim);
  document.body.appendChild(el);
  var from = btn || o.from || (document.activeElement !== document.body ? document.activeElement : null);
  POP = { kind: kind, el: el, btn: btn, from: from, scrim: scrim, o: o, foot: !!(o.foot && o.foot.length) };
  // beside (ui.version 6): the page frame makes room for the drawer, so
  // nothing on the page is under it (help's Show me)
  if (o.beside && kind === 'drawer') { document.documentElement.classList.add('nb-beside'); besideEdge(); }
  if (btn) { btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'true'); }
  el.querySelector('.' + pre + '-h .nb-ib').addEventListener('click', handle.close);
  popPlace();
  // an app's settings (they end with This app) get ⚙'s pages, also when
  // their body was in a drawer before
  if (kind === 'drawer') setTimeout(function() { gearWith(el); }, 0);
  var f = focusables(body);
  (f[0] || el.querySelector('.' + pre + '-h .nb-ib')).focus();
  return handle;
}
me.pop = function(btn, o) { return popOpen('pop', btn, o); };
me.drawer = function(o) { return popOpen('drawer', null, o); };
me.closePop = function() { popClose(true); };
document.addEventListener('keydown', function(e) {
  if (!POP) return;
  // Escape closes only the top one: an ⓘ, a ⋯ menu, Newbound search or a
  // dialog (ui.confirm) opened over the popover or drawer closes first
  if (e.key === 'Escape' && !INFO && !TMENU && !FIND.el && !(me.modals && me.modals.length)) { e.preventDefault(); popClose(true); return; }
  if (e.key !== 'Tab' || !POP.el.contains(document.activeElement)) return;
  var f = focusables(POP.el), i = f.indexOf(document.activeElement);
  if (e.shiftKey ? i > 0 : (i < 0 || i < f.length - 1)) return;
  e.preventDefault();
  var from = POP.from, keep = POP.kind === 'drawer';
  if (!keep) popClose(false);
  if (!from || !from.isConnected) return;
  if (e.shiftKey) { from.focus(); return; }
  var all = focusables(document.body).filter(function(x) { return !(POP && POP.el.contains(x)); });
  var j = all.indexOf(from);
  if (j > -1 && all[j + 1]) all[j + 1].focus(); else from.focus();
});
document.addEventListener('pointerdown', function(e) {
  if (!POP || POP.kind !== 'pop' || POP.foot || POP.el.contains(e.target) || (POP.btn && POP.btn.contains(e.target))) return;
  if (INFO && INFO.pop.contains(e.target)) return;
  if (TMENU && TMENU.el.contains(e.target)) return;
  popClose(false);
}, true);
window.addEventListener('resize', popPlace);
me.phone.addEventListener('change', popPlace);
document.addEventListener('nb-header-alerts', function(e) { if (e.detail && e.detail.open) popClose(false); });


// --- Help: ? (DESIGN.md §X.13), ui.version 6 ---
// One help panel for all of Newbound. ? in the header (app:header with
// "help": true) opens it: a kit drawer beside the page with the app's own
// guide, read from its library (data/<lib>/_ASSETS/help/guide.md and
// how-it-works.md, copies of docs/apps/<app>/), so it works offline and
// matches the version on this device. It opens at the section for what's on
// screen: the app says which with ui.help.here(section); otherwise the first
// step of "How to use it". Its address is #help (#help=<section>), so back,
// forward and Newbound search reach it.
//   ui.help.mount({btn})   the header's ? (app:header calls it)
//   ui.help.open(section)  ui.help.close()  ui.help.toggle()  ui.help.isOpen()
//   ui.help.here(section)  the section for what's on screen now (a heading's
//                          words or its id: "Turn an app on or off" or
//                          "turn-an-app-on-or-off")
//   ui.md(text, {link})    the Markdown the guides are written in, as DOM
// The panel: search over every active app's guide on this device; Guide and
// How it works; Contents; the section; Show me on a step whose bold words
// name a button, link, tab or switch on the page (a ring on it, and on a
// phone the sheet steps aside); Related (the section's links to other help);
// feature IDs (APPS-01) only with Show details. An app with no guide yet
// shows its own description, and says so.
var HELP = { mounted: false, btn: null, app: '', drawer: null, top: null, foot: null, here: null, sec: null, tab: 'guide', toc: false, q: '', apps: null, docs: {}, idx: null, ring: null, away: null, routing: false, onOpen: null, from: null };
var HELP_DIRS = { applications: 'app', development: 'dev', peers: 'peer', security: 'security' };
function helpHere() { return (location.pathname.split('/')[1] || '').toLowerCase(); }
function helpSlug(t) {
  return String(t || '').toLowerCase().replace(/[`*_]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function helpText(url, cb) {
  var done = false, ctl = window.AbortController ? new AbortController() : null;
  var to = setTimeout(function() { if (ctl) ctl.abort(); end(null); }, 8000);
  function end(t) { if (done) return; done = true; clearTimeout(to); cb(t); }
  try {
    fetch(url, { credentials: 'same-origin', signal: ctl ? ctl.signal : undefined })
      .then(function(r) { return r.ok ? r.text() : null; })
      .then(function(t) { end(t && t.trim() ? t : null); }, function() { end(null); });
  } catch (x) { end(null); }
}
// the apps on this device (app.apps answers anyone), once per page
function helpApps(cb) {
  if (HELP.apps) return cb(HELP.apps);
  json('../app/apps', '', function(r) {
    HELP.apps = r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [];
    cb(HELP.apps);
  });
}
function helpAppOf(id, cb) {
  helpApps(function(list) { cb(list.filter(function(a) { return a && String(a.id).toLowerCase() === id; })[0] || null); });
}
function helpLib(a) { return (a && (a.ctldb || (String(a.libraries || '').split(',')[0]) || a.id)) || ''; }
// a guide, split into its sections: {title, sections: [{id, level, title, lines, kids}]}
function helpParse(text) {
  var doc = { title: '', sections: [] }, cur = null, lines = String(text).replace(/\r\n?/g, '\n').split('\n'), fence = false;
  lines.forEach(function(ln) {
    if (/^\s*```/.test(ln)) fence = !fence;
    var m = !fence && /^(#{1,3})\s+(.*)$/.exec(ln);
    if (m && m[1].length === 1 && !doc.title) { doc.title = m[2].trim(); cur = { id: 'top', level: 1, title: doc.title, lines: [], kids: [] }; doc.sections.push(cur); return; }
    if (m && m[1].length > 1) {
      var t = m[2].trim(), id = helpSlug(t) || 'section', n = 2;
      while (doc.sections.some(function(s) { return s.id === id; })) id = helpSlug(t) + '-' + (n++);
      cur = { id: id, level: m[1].length, title: t.replace(/[`*]/g, ''), lines: [], kids: [] };
      if (cur.level === 3) {
        for (var i = doc.sections.length - 1; i >= 0; i--) if (doc.sections[i].level === 2) { doc.sections[i].kids.push(cur); cur.parent = doc.sections[i]; break; }
      }
      doc.sections.push(cur);
      return;
    }
    if (!cur) { cur = { id: 'top', level: 1, title: '', lines: [], kids: [] }; doc.sections.push(cur); }
    cur.lines.push(ln);
  });
  return doc;
}
function helpDoc(lib, kind, cb) {
  var k = lib + '/' + kind;
  if (k in HELP.docs) return cb(HELP.docs[k]);
  if (!/^[A-Za-z0-9_.-]+$/.test(lib)) return cb(null);
  helpText('../app/asset/' + lib + '/help/' + kind + '.md', function(t) {
    HELP.docs[k] = t ? helpParse(t) : null;
    cb(HELP.docs[k]);
  });
}
function helpFind(doc, s) {
  if (!doc || !s) return null;
  var id = helpSlug(s);
  return doc.sections.filter(function(x) { return x.id === id; })[0] || null;
}
// where ? opens when the app hasn't said: the first step of "How to use it"
function helpDefault(doc) {
  var how = doc.sections.filter(function(s) { return s.level === 2 && /^how to use it$/i.test(s.title); })[0];
  if (how && how.kids.length) return how.kids[0];
  return doc.sections.filter(function(s) { return s.id !== 'top' || s.lines.some(function(l) { return l.trim(); }); })[0] || doc.sections[0];
}

// --- Markdown (only what the guides use), built as DOM: no HTML from the text ---
var MD_FID = /^[A-Z][A-Z0-9]*-L?\d+[a-z]?$/;
function mdInline(s, box, o) {
  var re = /(`+)([\s\S]*?)\1|\*\*([\s\S]+?)\*\*|(^|[^\w*])\*([^*\s](?:[\s\S]*?[^*\s])?)\*(?!\w)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, last = 0, m;
  function text(t) { if (t) box.appendChild(document.createTextNode(t)); }
  while ((m = re.exec(s))) {
    var at = m.index;
    if (m[5] != null) at += m[4].length;
    text(s.substring(last, at));
    var el;
    if (m[1]) {
      el = document.createElement('code');
      el.textContent = m[2];
      if (MD_FID.test(m[2].trim())) el.className = 'nb-help-fid';
    } else if (m[3] != null) { el = document.createElement('strong'); mdInline(m[3], el, o); }
    else if (m[5] != null) { el = document.createElement('em'); mdInline(m[5], el, o); }
    else {
      el = (o && o.link && o.link(m[7], m[6])) || null;
      if (!el) { el = document.createElement('span'); mdInline(m[6], el, o); }
      else if (!el.childNodes.length) mdInline(m[6], el, o);
    }
    box.appendChild(el);
    last = re.lastIndex;
  }
  text(s.substring(last));
  return box;
}
function mdCells(ln) {
  return ln.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(function(c) { return c.trim().replace(/\\\|/g, '|'); });
}
me.md = function(text, o) {
  o = o || {};
  var out = document.createDocumentFragment(), lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), i = 0;
  function blank(l) { return !l || !l.trim(); }
  function isList(l) { return /^\s*([-*+]|\d+[.)])\s+/.test(l); }
  function isTable(k) { return /^\s*\|/.test(lines[k] || '') && /^\s*\|?\s*:?-{2,}/.test(lines[k + 1] || ''); }
  function special(l, k) { return /^\s*```/.test(l) || /^\s*!\[[^\]]*\]\([^)\s]+\)\s*$/.test(l) || /^#{1,6}\s/.test(l) || isList(l) || /^\s*>/.test(l) || /^\s*(---|\*\*\*)\s*$/.test(l) || isTable(k); }
  function list(indent) {
    var m0 = /^(\s*)([-*+]|\d+[.)])\s+/.exec(lines[i]), ol = /\d/.test(m0[2]);
    var el = document.createElement(ol ? 'ol' : 'ul');
    if (ol && parseInt(m0[2], 10) !== 1) el.start = parseInt(m0[2], 10);
    var li = null, buf = [];
    function flush() { if (li && buf.length) { mdInline(buf.join(' '), li, o); buf = []; } }
    while (i < lines.length) {
      var l = lines[i], m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l);
      if (m && m[1].length === indent && /\d/.test(m[2]) === ol) { flush(); li = document.createElement('li'); el.appendChild(li); buf = [m[3]]; i++; continue; }
      if (m && m[1].length > indent && li) { flush(); li.appendChild(list(m[1].length)); continue; }
      if (!blank(l) && li && !m && /^\s+/.test(l) && !special(l.trim(), i)) { buf.push(l.trim()); i++; continue; }
      if (blank(l) && li && isList(lines[i + 1] || '') && /^(\s*)/.exec(lines[i + 1])[1].length >= indent) { i++; continue; }
      break;
    }
    flush();
    return el;
  }
  while (i < lines.length) {
    var l = lines[i];
    if (blank(l)) { i++; continue; }
    if (/^\s*```/.test(l)) {
      var pre = document.createElement('pre'), code = document.createElement('code'), body = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++;
      code.textContent = body.join('\n');
      pre.appendChild(code);
      out.appendChild(pre);
      continue;
    }
    var h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) { var hx = document.createElement('h' + Math.min(6, h[1].length)); mdInline(h[2].trim(), hx, o); out.appendChild(hx); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.appendChild(document.createElement('hr')); i++; continue; }
    // a line that is only ![words](file): a picture or a video (o.media draws it)
    var mm = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(l);
    if (mm) {
      var media = (o.media && o.media(mm[2], mm[1])) || null;
      if (!media) { media = document.createElement('p'); media.textContent = mm[1]; }
      out.appendChild(media);
      i++;
      continue;
    }
    if (isTable(i)) {
      var tw = document.createElement('div'), t = document.createElement('table'), th = document.createElement('thead'), tb = document.createElement('tbody'), tr = document.createElement('tr');
      tw.className = 'nb-help-tw';
      mdCells(l).forEach(function(c) { var x = document.createElement('th'); mdInline(c, x, o); tr.appendChild(x); });
      th.appendChild(tr);
      i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        var r = document.createElement('tr');
        mdCells(lines[i++]).forEach(function(c) { var x = document.createElement('td'); mdInline(c, x, o); r.appendChild(x); });
        tb.appendChild(r);
      }
      t.appendChild(th); t.appendChild(tb); tw.appendChild(t);
      out.appendChild(tw);
      continue;
    }
    if (isList(l)) { out.appendChild(list(/^(\s*)/.exec(l)[1].length)); continue; }
    if (/^\s*>/.test(l)) {
      var q = [], bq = document.createElement('blockquote');
      while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
      bq.appendChild(me.md(q.join('\n'), o));
      out.appendChild(bq);
      continue;
    }
    var p = [];
    while (i < lines.length && !blank(lines[i]) && !(p.length && special(lines[i], i))) p.push(lines[i++].trim());
    var pe = document.createElement('p');
    mdInline(p.join(' '), pe, o);
    out.appendChild(pe);
  }
  return out;
};

// --- the panel ---
function helpTab() { return HELP.tab === 'how' ? 'how-it-works' : 'guide'; }
function helpEl(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
// the address: #help, #help=<section>, next to what the app keeps there
function helpAddress(sec) {
  var a = parseAddress(location.hash);
  if (sec === false) delete a.help; else a.help = sec || true;
  var h = writeAddress(a);
  try { history.replaceState(history.state, '', location.pathname + location.search + (h ? '#' + h : '')); } catch (x) {}
}
// a link in a guide: another section, the other tab, another app's guide; a
// page that isn't in Newbound (the reference, kit.md) stays words only
function helpLink(url, label) {
  var m, a;
  if (/^https?:\/\//i.test(url)) {
    a = helpEl('a', 'nb-help-out');
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  var to = null;
  if ((m = /^#(.+)$/.exec(url))) to = { tab: HELP.tab, sec: m[1] };
  else if ((m = /^(?:\.\/)?(guide|how-it-works)\.md(?:#(.*))?$/.exec(url))) to = { tab: m[1] === 'guide' ? 'guide' : 'how', sec: m[2] || null };
  else if ((m = /^\.\.\/([a-z0-9_-]+)\/(guide|how-it-works)\.md(?:#(.*))?$/.exec(url))) to = { app: HELP_DIRS[m[1]] || m[1], tab: m[2] === 'guide' ? 'guide' : 'how', sec: m[3] || null };
  if (!to) return null;
  a = helpEl('a', 'nb-help-link');
  a.href = to.app ? '../' + to.app + '/index.html#help' + (to.sec ? '=' + encodeURIComponent(to.sec) : '') : '#help' + (to.sec ? '=' + encodeURIComponent(to.sec) : '');
  a.addEventListener('click', function(e) {
    if (to.app && to.app !== HELP.app) return;    // another app's help: its page, at #help=…
    e.preventDefault();
    HELP.tab = to.tab; HELP.sec = to.sec ? helpSlug(to.sec) : null; HELP.toc = false;
    helpDraw(true);
  });
  a._helpTo = to;
  return a;
}
// Pictures and videos in a guide: ![words](videos/read-a-run.mp4) on a line of
// its own, the file beside the guide in the library (_ASSETS/help/…), so it
// plays offline. A video's captions are the .vtt of the same name, shown by
// default and read out as its transcript.
function helpTime(s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + two(s % 60); }
function helpCues(vtt) {
  var out = [], blocks = String(vtt || '').replace(/\r\n?/g, '\n').split(/\n\n+/);
  blocks.forEach(function(b) {
    var ls = b.split('\n'), k = 0;
    while (k < ls.length && ls[k].indexOf('-->') < 0) k++;
    if (k >= ls.length) return;
    var t = /^\s*(?:(\d+):)?(\d+):(\d+)/.exec(ls[k]);
    var at = t ? (parseInt(t[1] || '0', 10) * 3600 + parseInt(t[2], 10) * 60 + parseInt(t[3], 10)) : 0;
    var words = ls.slice(k + 1).join(' ').replace(/<[^>]*>/g, '').trim();
    if (words) out.push({ at: at, text: words });
  });
  return out;
}
function helpMedia(url, words) {
  var m = /^(?:\.\/)?((?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+)\.(mp4|webm|png|jpe?g|webp|svg)$/i.exec(url);
  if (!m || !HELP.lib) return null;
  var base = '../app/asset/' + HELP.lib + '/help/' + m[1], kind = m[2].toLowerCase();
  if (kind !== 'mp4' && kind !== 'webm') {
    var pic = helpEl('img', 'nb-help-pic');
    pic.src = base + '.' + kind;
    pic.alt = words || '';
    pic.loading = 'lazy';
    return pic;
  }
  var fig = helpEl('figure', 'nb-help-video'), v = document.createElement('video');
  v.controls = true;
  v.preload = 'metadata';
  v.setAttribute('playsinline', '');
  v.src = base + '.' + kind;
  v.setAttribute('aria-label', words || 'Video');
  var tr = document.createElement('track');
  tr.kind = 'captions'; tr.srclang = 'en'; tr.label = 'English'; tr.src = base + '.vtt'; tr.default = true;
  v.appendChild(tr);
  fig.appendChild(v);
  var cap = helpEl('figcaption'), title = helpEl('span', 'nb-help-vt', words || ''), meta = helpEl('span', 'nb-help-vm');
  cap.appendChild(title); cap.appendChild(meta);
  var tbtn = kitButton('Transcript', 'quiet', function() {
    var open = tbtn.getAttribute('aria-expanded') === 'true';
    tbtn.setAttribute('aria-expanded', String(!open));
    trn.hidden = open;
  });
  tbtn.setAttribute('aria-expanded', 'false');
  tbtn.hidden = true;
  cap.appendChild(tbtn);
  fig.appendChild(cap);
  var trn = helpEl('div', 'nb-help-trn');
  trn.hidden = true;
  fig.appendChild(trn);
  var len = '';
  v.addEventListener('loadedmetadata', function() { if (isFinite(v.duration)) { len = helpTime(v.duration); meta.textContent = len + (tbtn.hidden ? '' : ' · Captions'); } });
  helpText(base + '.vtt', function(vtt) {
    var cues = vtt ? helpCues(vtt) : [];
    if (!cues.length) return;
    tbtn.hidden = false;
    if (len) meta.textContent = len + ' · Captions';
    cues.forEach(function(c) {
      var p = helpEl('p'), b = helpEl('button', 'nb-help-at', helpTime(c.at));
      b.type = 'button';
      b.setAttribute('aria-label', 'Play from ' + helpTime(c.at));
      b.addEventListener('click', function() { try { v.currentTime = c.at; v.play(); } catch (x) {} });
      p.appendChild(b);
      p.appendChild(document.createTextNode(c.text));
      trn.appendChild(p);
    });
  });
  return fig;
}

// what a step's bold words could be on the page: a visible control with that name
function helpControl(name) {
  name = String(name || '').trim().toLowerCase().replace(/…$/, '');
  if (!name || name.length > 40) return null;
  var els = document.querySelectorAll('button, a[href], [role="tab"], [role="switch"], [role="button"], summary, .nb-hdr-tab');
  for (var i = 0; i < els.length; i++) {
    var e = els[i];
    if (e.closest('.nb-drawer, .nb-pop, .nb-help-bar') || !e.getClientRects().length) continue;
    var cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    var n = (e.getAttribute('aria-label') || e.textContent || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/…$/, '');
    if (n === name) return e;
  }
  return null;
}
// the ring sits on the control, wherever the page scrolls it
function helpPlaceRing() {
  if (!HELP.ring || !HELP.target) return;
  if (!HELP.target.isConnected) { helpUnring(); return; }
  var r = HELP.target.getBoundingClientRect(), ring = HELP.ring[0], tip = HELP.ring[1], vw = document.documentElement.clientWidth;
  ring.style.left = Math.round(r.left - 6) + 'px'; ring.style.top = Math.round(r.top - 6) + 'px';
  ring.style.width = Math.round(r.width + 12) + 'px'; ring.style.height = Math.round(r.height + 12) + 'px';
  tip.style.left = Math.round(Math.max(8, Math.min(r.left - 6, vw - tip.offsetWidth - 8))) + 'px';
  tip.style.top = Math.round(r.bottom + 12) + 'px';
}
function helpUnring() {
  HELP.target = null;
  if (HELP.ring) { HELP.ring.forEach(function(x) { x.remove(); }); HELP.ring = null; }
  if (HELP.away) { HELP.away.remove(); HELP.away = null; if (HELP.drawer) HELP.drawer.el.classList.remove('nb-help-aside'); if (POP && POP.scrim && POP.el === (HELP.drawer && HELP.drawer.el)) POP.scrim.hidden = !me.phone.matches; }
  document.querySelectorAll('.nb-help-show[aria-pressed="true"]').forEach(function(b) { b.setAttribute('aria-pressed', 'false'); b.textContent = 'Show me'; });
}
function helpRing(target, label, btn) {
  helpUnring();
  if (!target || !target.isConnected) return;
  try { target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) {}
  var ring = helpEl('div', 'nb-help-ring'), tip = helpEl('div', 'nb-help-tip', label);
  ring.setAttribute('aria-hidden', 'true');
  tip.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ring); document.body.appendChild(tip);
  HELP.ring = [ring, tip];
  HELP.target = target;
  helpPlaceRing();
  if (btn) { btn.setAttribute('aria-pressed', 'true'); btn.textContent = 'Showing'; }
  // on a phone the sheet covers the page: it steps aside, with a bar back
  if (me.phone.matches && HELP.drawer) {
    HELP.drawer.el.classList.add('nb-help-aside');
    if (POP && POP.scrim) POP.scrim.hidden = true;
    var bar = helpEl('div', 'nb-help-bar');
    bar.setAttribute('role', 'status');
    bar.appendChild(helpEl('span', null, 'Showing: ' + label));
    var back = kitButton('Back to help', 'secondary', function() { helpUnring(); var b = HELP.drawer && HELP.drawer.el.querySelector('.nb-help-show'); if (b) b.focus(); });
    bar.appendChild(back);
    document.body.appendChild(bar);
    HELP.away = bar;
    back.focus();
  }
}
// Show me: a step (a list item) whose bold words name a control on the page
// (not the app's own name: "Open **Applications**" while you're in it)
function helpShowMe(box, own) {
  box.querySelectorAll('li').forEach(function(li) {
    if (li.querySelector(':scope > .nb-help-show')) return;
    var strongs = li.querySelectorAll(':scope > strong'), target = null, label = '';
    for (var i = 0; i < strongs.length && !target; i++) {
      label = strongs[i].textContent;
      if (own && label.trim().toLowerCase() === own) continue;
      target = helpControl(label);
    }
    if (!target) return;
    var b = kitButton('Show me', 'secondary', function() {
      if (b.getAttribute('aria-pressed') === 'true') { helpUnring(); return; }
      helpRing(helpControl(label) || target, label, b);
    });
    b.classList.add('nb-help-show');
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', 'Show me ' + label);
    li.appendChild(b);
  });
}
function helpSection(doc, s, box) {
  var sec = helpEl('section', 'nb-help-sec');
  sec.setAttribute('aria-labelledby', uid('help-h'));
  var h = helpEl('h3', null);
  h.id = sec.getAttribute('aria-labelledby');
  mdInline(s.title, h, {});
  sec.appendChild(h);
  var links = [];
  var body = me.md(s.lines.join('\n'), { media: helpMedia, link: function(url, label) { var a = helpLink(url, label); if (a && a._helpTo) links.push({ url: url, label: label, to: a._helpTo }); return a; } });
  sec.appendChild(body);
  // a part with its own steps under it lists them
  if (s.kids.length) {
    var ul = helpEl('ul', 'nb-help-kids');
    s.kids.forEach(function(k) {
      var li = helpEl('li'), a = helpEl('a', 'nb-help-link', k.title);
      a.href = '#help=' + k.id;
      a.addEventListener('click', function(e) { e.preventDefault(); HELP.sec = k.id; helpDraw(true); });
      li.appendChild(a); ul.appendChild(li);
    });
    sec.appendChild(ul);
  }
  box.appendChild(sec);
  helpShowMe(sec, String(doc.title || '').trim().toLowerCase());
  // Related: where this section's links go, once each
  var seen = {}, rel = links.filter(function(x) { if (seen[x.url]) return false; seen[x.url] = 1; return true; });
  if (rel.length) {
    var rb = helpEl('div', 'nb-help-rel');
    rb.appendChild(helpEl('div', 'nb-mlabel', 'Related'));
    rel.forEach(function(x) {
      var to = x.to, a = helpLink(x.url, x.label), other = to.app && to.app !== HELP.app;
      var app = other && (HELP.apps || []).filter(function(p) { return String(p.id).toLowerCase() === to.app; })[0];
      a.className = 'nb-help-relrow';
      a.appendChild(helpEl('span', 'nb-help-relt', x.label.replace(/[`*]/g, '')));
      a.appendChild(helpEl('span', 'nb-help-relwhere', other ? 'Help · ' + ((app && app.name) || to.app) : (to.tab === 'how' ? 'How it works' : 'This guide')));
      rb.appendChild(a);
    });
    box.appendChild(rb);
  }
}
function helpDrawDoc(doc, box, moved) {
  var here = helpFind(doc, HELP.here) || helpDefault(doc), s = helpFind(doc, HELP.sec) || here;
  // How it works opens at its top: the page's own first words, then its parts
  if (HELP.tab === 'how') s = helpFind(doc, HELP.sec) || doc.sections.filter(function(x) { return x.id !== 'top' || x.lines.some(function(l) { return l.trim(); }); })[0] || doc.sections[0];
  HELP.shown = s && s.id;   // the section on screen (Ask …: ui.context().help)
  var where = helpEl('div', 'nb-help-where');
  var toc = kitButton('Contents', 'quiet', function() { HELP.toc = !HELP.toc; helpDraw(); });
  toc.setAttribute('aria-expanded', String(HELP.toc));
  toc.insertAdjacentHTML('beforeend', kitIcon(HELP.toc ? 'chevron-up' : 'chevron-down'));
  where.appendChild(toc);
  if (HELP.tab === 'guide' && s === here) where.appendChild(helpEl('span', 'nb-help-hereis', 'For this page'));
  else if (HELP.tab === 'guide') where.appendChild(kitButton('Back to this page', 'quiet', function() { HELP.sec = null; HELP.toc = false; helpDraw(true); }));
  box.appendChild(where);
  if (HELP.toc) {
    var nav = helpEl('nav', 'nb-help-toc');
    nav.setAttribute('aria-label', 'Contents');
    doc.sections.forEach(function(x) {
      if (x.id === 'top' && !x.lines.some(function(l) { return l.trim(); })) return;
      var b = helpEl('button', 'nb-help-tocrow' + (x.level === 3 ? ' sub' : ''), x.id === 'top' ? doc.title : x.title);
      b.type = 'button';
      if (x === s) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', function() { HELP.sec = x.id; HELP.toc = false; helpDraw(true); });
      nav.appendChild(b);
    });
    box.appendChild(nav);
  }
  helpSection(doc, s, box);
  // How it works ends with Made by others (§X.23)
  if (HELP.tab === 'how' && s === doc.sections[doc.sections.length - 1]) helpMbo(box, HELP.rec);
  if (moved !== false) helpAddress(HELP.tab === 'guide' && s === here ? true : s.id);
}
// Made by others in help: one line per thing, and the whole notice
function helpMbo(box, a) {
  if (!me.hasNotices(a)) return;
  var name = a.name || a.id, sec = helpEl('section', 'nb-help-mbo');
  sec.appendChild(helpEl('h3', null, 'Made by others'));
  box.appendChild(sec);
  me.notices(a.id, function(d) {
    if (!d || !d.items.length) { sec.remove(); return; }
    sec.appendChild(helpEl('p', null, name + ' uses ' + mboCount(d.items.length) + ' we didn’t write (third-party ' + (d.term == 'services' ? 'services' : 'software') + ').'));
    var ul = helpEl('ul');
    d.items.forEach(function(it) {
      var li = helpEl('li');
      li.innerHTML = '<b>' + escHTML(it.name) + '</b> (' + escHTML(it.license) + '). ' + escHTML(it.summary) + (mboOut(it) ? ' Connects out: ' + escHTML(mboLc(it.out)) + '.' : ' Connects to nothing.');
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    var b = kitButton('Read the whole notice', 'secondary', function() { me.madeByOthers({ app: a.id, name: name, from: HELP.btn }); });
    sec.appendChild(b);
  });
}
function helpNoGuide(box, a) {
  var d = helpEl('div', 'nb-help-none');
  if (a && a.desc) d.appendChild(helpEl('p', null, a.desc));
  d.appendChild(helpEl('p', 'nb-help', (a && a.name ? a.name + '’s' : 'This app’s') + ' guide isn’t in this version yet, so there’s nothing more to show here.'));
  box.appendChild(d);
  helpMbo(box, a);
}
// search: every active app's guide on this device, this app first
function helpIndex(cb) {
  if (HELP.idx) return cb(HELP.idx);
  helpApps(function(list) {
    var apps = list.filter(function(a) { return a && a.active !== false && a.id; }), left = apps.length, idx = [];
    if (!left) { HELP.idx = idx; return cb(idx); }
    apps.forEach(function(a) {
      helpDoc(helpLib(a), 'guide', function(doc) {
        if (doc) doc.sections.forEach(function(s) {
          if (s.id === 'top' && !s.lines.length) return;
          idx.push({ app: String(a.id).toLowerCase(), name: a.name || a.id, sec: s.id, title: s.id === 'top' ? doc.title : s.title, text: helpPlain(s.lines) });
        });
        if (--left === 0) { HELP.idx = idx; cb(idx); }
      });
    });
  });
}
// a section's words for search: no Markdown marks, no feature IDs
function helpPlain(lines) {
  return lines.map(function(l) {
    return l.replace(/^\s*([-*+]|\d+[.)])\s+/, '').replace(/^\s*>\s?/, '').replace(/^\s*\|?\s*:?-{2,}.*$/, '');
  }).join(' ')
    .replace(/`[A-Z][A-Z0-9]*-L?\d+[a-z]?`\s*/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s*\|\s*/g, ' · ').replace(/^ · | · $/g, '')
    .replace(/\s+/g, ' ').trim();
}
function helpMark(el, t, q) {
  var i = t.toLowerCase().indexOf(q);
  if (i < 0 || !q) { el.textContent = t; return el; }
  el.appendChild(document.createTextNode(t.substring(0, i)));
  el.appendChild(helpEl('mark', null, t.substring(i, i + q.length)));
  el.appendChild(document.createTextNode(t.substring(i + q.length)));
  return el;
}
function helpResults(box) {
  var q = HELP.q.trim().toLowerCase();
  box.appendChild(helpEl('div', 'nb-help-wait', 'Looking…'));
  helpIndex(function(idx) {
    if (!HELP.drawer || HELP.q.trim().toLowerCase() !== q) return;
    box.textContent = '';
    var hits = idx.filter(function(e) { return e.title.toLowerCase().indexOf(q) > -1 || e.text.toLowerCase().indexOf(q) > -1; });
    hits.sort(function(a, b) { return (b.title.toLowerCase().indexOf(q) > -1) - (a.title.toLowerCase().indexOf(q) > -1); });
    if (!hits.length) {
      var n = helpEl('div', 'nb-help-none');
      n.appendChild(helpEl('p', null, 'No help matches “' + HELP.q.trim() + '”.'));
      n.appendChild(helpEl('p', 'nb-help', 'Try a word you see on the screen.'));
      box.appendChild(n);
      return;
    }
    var order = [], by = {};
    hits.forEach(function(e) { if (!by[e.app]) { by[e.app] = []; order.push(e.app); } if (by[e.app].length < 5) by[e.app].push(e); });
    order.sort(function(a, b) { return (b === HELP.app) - (a === HELP.app); });
    order.forEach(function(app) {
      box.appendChild(helpEl('div', 'nb-mlabel nb-help-grp', by[app][0].name + (app === HELP.app ? ' · this app' : '')));
      by[app].forEach(function(e) {
        var a = helpEl('a', 'nb-help-hit');
        a.href = app === HELP.app ? '#help=' + e.sec : '../' + app + '/index.html#help=' + e.sec;
        a.appendChild(helpMark(helpEl('span', 'nb-help-hit-t'), e.title, q));
        var i = e.text.toLowerCase().indexOf(q), from = i < 0 ? 0 : Math.max(0, i - 40);
        if (from) { var sp = e.text.indexOf(' ', from); if (sp > -1 && sp < i) from = sp + 1; }
        var snip = (from ? '…' : '') + e.text.substring(from, from + 110) + (from + 110 < e.text.length ? '…' : '');
        a.appendChild(helpMark(helpEl('span', 'nb-help-hit-s'), snip, q));
        if (app === HELP.app) a.addEventListener('click', function(ev) { ev.preventDefault(); HELP.q = ''; HELP.tab = 'guide'; HELP.sec = e.sec; helpDraw(true); });
        box.appendChild(a);
      });
    });
  });
}
function helpDraw(moved) {
  if (!HELP.drawer) return;
  helpUnring();
  var el = HELP.drawer.el, body = HELP.drawer.body, top = HELP.top;
  body.textContent = '';
  body.scrollTop = 0;
  helpAppOf(HELP.app, function(a) {
    var name = (a && a.name) || HELP.app;
    el.querySelector('h2').textContent = name + ' help';
    HELP.lib = helpLib(a) || HELP.app;
    HELP.rec = a;
    helpDoc(HELP.lib, 'guide', function(doc) {
      if (!HELP.drawer || HELP.drawer.body !== body) return;
      top.hidden = !doc;
      if (!doc) { helpNoGuide(body, a); helpFoot(a, false); return; }
      helpDoc(helpLib(a) || HELP.app, 'how-it-works', function(how) {
        if (!HELP.drawer || HELP.drawer.body !== body) return;
        HELP.tabsEl.hidden = !!HELP.q || !how;
        HELP.tabsEl.querySelectorAll('[role="tab"]').forEach(function(t) {
          var on = t.dataset.tab === HELP.tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
        });
        if (HELP.q.trim()) helpResults(body);
        else helpDrawDoc(HELP.tab === 'how' && how ? how : doc, body, moved);
        helpFoot(a, true);
      });
    });
  });
}
function helpFoot(a, has) {
  var f = HELP.foot;
  f.textContent = '';
  f.appendChild(helpEl('span', 'nb-dot'));
  f.appendChild(helpEl('span', null, has ? 'On this device, works offline' : 'On this device'));
  if (a && a.version != null && a.version !== '') f.appendChild(helpEl('span', 'nb-help-ver', (a.name || a.id) + ' ' + a.version));
}
function helpOpen(sec) {
  if (HELP.drawer) { if (sec !== undefined) { HELP.sec = sec ? helpSlug(sec) : null; HELP.tab = 'guide'; HELP.q = ''; if (HELP.input) HELP.input.value = ''; helpDraw(); } return; }
  if (HELP.onOpen) { try { HELP.onOpen(); } catch (x) {} }
  HELP.app = helpHere();
  HELP.sec = sec ? helpSlug(sec) : null;
  HELP.tab = 'guide'; HELP.toc = false; HELP.q = '';
  var d = me.drawer({ title: 'Help', body: helpEl('div', 'nb-help-body'), from: HELP.btn, beside: true, onClose: function() {
    if (HELP.drawer !== d) return;
    HELP.drawer = null;
    helpUnring();
    if (HELP.btn) HELP.btn.setAttribute('aria-expanded', 'false');
    helpAddress(false);
  } });
  if (!d) return;
  HELP.drawer = d;
  d.el.classList.add('nb-helppanel');
  // a look may draw help narrower than its other drawers: the page's room
  // beside it is measured again now that it is help
  besideEdge();
  // the search and the tabs stay put while the section scrolls
  var top = helpEl('div', 'nb-help-top'), find = helpEl('label', 'nb-help-find'), input = helpEl('input');
  find.insertAdjacentHTML('beforeend', kitIcon('search'));
  input.type = 'search';
  input.placeholder = 'Search all help on this device';
  input.setAttribute('aria-label', 'Search help');
  input.autocomplete = 'off';
  find.appendChild(input);
  var t = null;
  input.addEventListener('input', function() {
    clearTimeout(t);
    t = setTimeout(function() { HELP.q = input.value; helpDraw(false); }, 120);
  });
  input.addEventListener('keydown', function(e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; HELP.q = ''; helpDraw(false); } });
  top.appendChild(find);
  var tabs = helpEl('div', 'nb-help-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Help');
  [['guide', 'Guide'], ['how', 'How it works']].forEach(function(x) {
    var b = helpEl('button', 'nb-help-tab', x[1]);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.tab = x[0];
    b.addEventListener('click', function() { HELP.tab = x[0]; HELP.sec = null; HELP.toc = false; helpDraw(true); });
    b.addEventListener('keydown', function(e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var o = tabs.querySelector('[data-tab="' + (x[0] === 'guide' ? 'how' : 'guide') + '"]');
      o.click(); o.focus();
    });
    tabs.appendChild(b);
  });
  top.appendChild(tabs);
  d.el.insertBefore(top, d.body);
  var foot = helpEl('div', 'nb-help-foot');
  d.el.appendChild(foot);
  HELP.top = top; HELP.tabsEl = tabs; HELP.input = input; HELP.foot = foot;
  HELP.from = null;
  helpAskRow(d);
  if (HELP.btn) HELP.btn.setAttribute('aria-expanded', 'true');
  helpDraw(true);
  input.focus();
}
function helpClose() { if (HELP.drawer) HELP.drawer.close(); }
// Ask … (ui.version 8): a header add-on marked "askFromHelp" in its
// header.json (app.app.header_addons) gets a row above help's footer. It
// swaps the drawer to the add-on, which gets ← Help back to this section;
// ui.context().help says that section while the add-on is open.
function helpAddons(cb) {
  var w = window.NBHeaderAddons;
  if (w && w.list) return cb(w.list);
  if (w) { w.waiting.push(cb); return; }
  var once = function(e) { document.removeEventListener('nb-header-addons', once); cb((e.detail && e.detail.list) || []); };
  document.addEventListener('nb-header-addons', once);
}
function helpHeader() { var h = document.querySelector('.nb-hdr'); h = h && h.parentElement; return h && h.api && h.api.openAddon ? h.api : null; }
function helpAskRow(d) {
  helpAddons(function(list) {
    var a = (list || []).filter(function(x) { return x && x.ask_from_help; })[0];
    if (!a || HELP.drawer !== d || !helpHeader() || d.el.querySelector('.nb-help-ask')) return;
    var row = helpEl('div', 'nb-help-ask');
    row.appendChild(helpEl('span', null, 'Still stuck? Ask in your own words.'));
    var b = kitButton(a.ask_label || ('Ask ' + a.label), 'secondary', function() {
      var sec = HELP.sec, tab = HELP.tab, hdr = helpHeader();
      HELP.from = sec || HELP.shown || HELP.here || null;
      if (!hdr) return;
      hdr.openAddon(a.id, { back: { label: 'Help', title: 'Back to help', onClick: function() {
        helpOpen(sec);
        if (tab === 'how' && HELP.drawer) { HELP.tab = 'how'; HELP.sec = sec; helpDraw(true); }
      } } });
    });
    var ic = document.createElement('span');
    ic.className = 'nb-help-ask-ic';
    ic.setAttribute('aria-hidden', 'true');
    ic.style.webkitMaskImage = ic.style.maskImage = 'url(' + JSON.stringify(String(a.icon_url)) + ')';
    b.insertBefore(ic, b.firstChild);
    row.appendChild(b);
    d.el.insertBefore(row, HELP.foot);
  });
}
document.addEventListener('nb-header-addon', function(e) { if (e.detail && !e.detail.open) HELP.from = null; });
me.help = {
  mount: function(o) {
    o = o || {};
    if (o.btn) { HELP.btn = o.btn; HELP.btn.setAttribute('aria-expanded', String(!!HELP.drawer)); }
    // a page's own panel that isn't a kit piece (Peers' HUD) closes first,
    // whichever way help opens: ?, the key or #help
    if (o.onOpen) HELP.onOpen = o.onOpen;
    if (HELP.mounted) return;
    HELP.mounted = true;
    me.route(function(a) {
      if (a.help) { var s = a.help === true ? null : a.help; if (!HELP.drawer) helpOpen(s); else if (s && helpSlug(s) !== HELP.sec) helpOpen(s); }
      else if (HELP.drawer) helpClose();
    });
    // ? opens and closes it when nothing is being typed (/ stays the page's
    // own search, or Newbound search, §X.18)
    document.addEventListener('keydown', function(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || kitTyping(e.target)) return;
      if (e.key === '?') { e.preventDefault(); me.help.toggle(); }
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape' && HELP.away) { e.preventDefault(); e.stopImmediatePropagation(); helpUnring(); } }, true);
    document.addEventListener('pointerdown', function(e) { if (HELP.ring && !HELP.away && !(e.target.closest && e.target.closest('.nb-help-show'))) helpUnring(); }, true);
    window.addEventListener('resize', helpPlaceRing);
    document.addEventListener('scroll', helpPlaceRing, true);
  },
  open: function(sec) { helpOpen(sec == null ? null : sec); },
  close: helpClose,
  toggle: function() { if (HELP.drawer) helpClose(); else helpOpen(null); },
  isOpen: function() { return !!HELP.drawer; },
  here: function(sec) {
    HELP.here = sec ? helpSlug(sec) : null;
    if (HELP.drawer && !HELP.sec && HELP.tab === 'guide' && !HELP.q) helpDraw(true);
  }
};

// --- This app (§X.12, v1.17): the end of every app's settings drawer ---
// ui.thisApp(box, {id, name}) appends the section to `box` and returns it:
// Version and Author (an ⓘ with the app ID, its libraries and the author's
// device ID, under Show details), Alerts (opens the bell's Alert settings at
// this app's kinds), Edit in Development (admins; not in Development itself)
// and Turn off <App> (admins; asks first, then goes to Applications). The
// facts are the record app.apps gives Applications' Details drawer (app.appinfo),
// which uses the same helpers: ui.appRecord, ui.appDetails, ui.appEditHref,
// ui.appTurnOff. `id` is the app (default: this page's), `name` its name
// (default: the record's). The kit's own "<App> settings" drawer (app:header's
// ⚙ in an app with no settings of its own) holds only this.
function appIdHere() { return (location.pathname.split('/')[1] || '').trim(); }
me.appRecord = function(id, cb) {
  json('../app/apps', null, function(r) {
    var list = r && r.status == 'ok' && Array.isArray(r.data) ? r.data : [];
    var rec = null;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id == id && !list[i].remote) { rec = list[i]; break; }
    cb(rec);
  });
};
// the technical details an app's ⓘ holds (Applications' Details drawer too)
me.appDetails = function(rec) {
  var det = [{ title: 'App ID', value: String(rec.id) }, { title: 'Libraries', value: String(rec.libraries || '') }];
  if (rec.author) det.push({ title: 'Author ID', value: String(rec.author) });
  return det;
};
// the app's control on its page in Development
me.appEditHref = function(rec) {
  return '../dev/index.html#/ctls/' + encodeURIComponent(rec.ctldb) + '/' + encodeURIComponent(rec.ctlid);
};
// Turn an app off on this device (admins: app.settings' apps list);
// cb(null) when it worked, cb(message) when it didn't
me.appTurnOff = function(id, cb) {
  json('../app/settings', 'settings={}', function(r) {
    if (!r || r.status != 'ok') return cb((r && r.msg) || 'unknown error');
    var a = String(r.data.apps || '').split(',').filter(function(x) { return x && x != id; });
    json('../app/settings', 'settings=' + encodeURIComponent(JSON.stringify({ apps: a.join(',') })), function(r2) {
      cb(r2 && r2.status == 'ok' ? null : ((r2 && r2.msg) || 'unknown error'));
    });
  });
};
var THIS_ICONS = '../app/asset/app/icons/ui/dark/';
me.thisApp = function(box, o) {
  o = o || {};
  var id = o.id || appIdHere();
  var sec = document.createElement('section');
  sec.className = 'nb-this';
  sec.setAttribute('data-nb-app', id);
  var hid = uid('this');
  sec.setAttribute('aria-labelledby', hid);
  sec.innerHTML = '<h3 class="nb-mlabel" id="' + hid + '">This app</h3><p class="nb-help nb-this-wait">Loading…</p>';
  if (box) box.appendChild(sec);
  me.appRecord(id, function(rec) {
    youWho(function(who) { thisAppDraw(sec, rec, o, id, !!(who && who.admin)); });
  });
  // the drawer it ends gets ⚙'s pages (below), once it's in one
  setTimeout(function() { gearWith(sec.closest('.nb-drawer, [role="dialog"]')); }, 0);
  return sec;
};
function thisAppDraw(sec, rec, o, id, admin) {
  var w = sec.querySelector('.nb-this-wait');
  if (w) w.remove();
  if (!rec) {
    var p = document.createElement('p');
    p.className = 'nb-help';
    p.textContent = 'This device doesn’t list this app.';
    sec.appendChild(p);
    return;
  }
  var name = o.name || rec.name || id;
  var kv = document.createElement('dl');
  kv.className = 'nb-this-kv';
  var row = function(k, v, extra) {
    var dt = document.createElement('dt'); dt.textContent = k;
    var dd = document.createElement('dd'); dd.textContent = v;
    if (extra) dd.appendChild(extra);
    kv.appendChild(dt); kv.appendChild(dd);
  };
  // the ⓘ (app ID, libraries, author ID) next to the author; an app with no
  // author's name (Details leaves the row out too) has it next to its version
  var who = String(rec.authorname || '').trim();
  var info = me.infoButton({ name: name, text: 'This app’s ID, the libraries it’s made of and who made it.', details: me.appDetails(rec) });
  row('Version', rec.version == null ? '' : String(rec.version), who ? null : info);
  if (who) row('Author', who, info);
  sec.appendChild(kv);
  // Made by others (§X.23): what the app uses that we didn't write, and Show
  if (me.hasNotices(rec)) {
    var mb = document.createElement('div');
    mb.className = 'nb-this-row nb-this-mbo';
    mb.hidden = true;
    mb.innerHTML = '<div class="nb-this-rt"><div class="nb-this-t">Made by others</div><p class="nb-help"></p></div>';
    var mbb = kitButton('Show', 'secondary', function() {
      me.madeByOthers({ app: id, name: name, from: document.querySelector('.nb-hdr-gear') || mbb });
    });
    mb.appendChild(mbb);
    sec.appendChild(mb);
    me.notices(id, function(d) {
      if (!d || !d.items.length) return;
      mb.querySelector('.nb-help').textContent = me.noticesLine(d, name);
      mb.hidden = false;
    });
  }
  // Alerts: only a session that gets alerts (admins) has Alert settings
  var al = document.createElement('div');
  al.className = 'nb-this-row';
  al.hidden = true;
  al.innerHTML = '<div class="nb-this-rt"><div class="nb-this-t">Alerts</div><p class="nb-help"></p></div>';
  var ab = kitButton('Alert settings', 'secondary', function() {
    var A = window.NBAlerts;
    if (A && A.settings) A.settings(document.querySelector('.nb-hdr-gear') || ab, id);
  });
  al.appendChild(ab);
  sec.appendChild(al);
  var showAlerts = function(n) {
    var A = window.NBAlerts, g = A && A.gets ? A.gets() : null;
    if (g === null && n > 0) return setTimeout(function() { showAlerts(n - 1); }, 200);
    if (g !== true) return;
    var mine = (A.kinds ? A.kinds() : []).filter(function(k) { return k.app == id; });
    al.querySelector('.nb-help').textContent = mine.length ? 'Which ' + name + ' alerts reach you, and how.'
      : name + ' sends no alerts. Alert settings has how alerts reach you.';
    al.hidden = false;
  };
  showAlerts(25);
  if (!admin) return;
  var acts = document.createElement('div');
  acts.className = 'nb-this-acts';
  var dev = id == 'dev';
  if (!dev && rec.ctldb && rec.ctlid) {
    var ed = document.createElement('a');
    ed.className = 'nb-btn secondary';
    ed.href = me.appEditHref(rec);
    ed.textContent = 'Edit in Development';
    acts.appendChild(ed);
  }
  // Applications can't turn itself off: it is where you turn apps back on
  var off = id != 'app' && rec.active !== false;
  var err = document.createElement('p');
  err.className = 'nb-help nb-err';
  err.setAttribute('role', 'alert');
  err.hidden = true;
  if (off) {
    var tb = kitButton('Turn off ' + name, 'danger', function() {
      me.confirm({ title: 'Turn off ' + escHTML(name) + '?', text: escHTML(name) + ' stops on this device until you turn it back on in Applications.',
        ok: 'Turn off', cancel: 'Cancel', cb: function(yes) {
          if (!yes) return;
          tb.disabled = true;
          err.hidden = true;
          me.appTurnOff(id, function(msg) {
            if (!msg) { location.href = '../app/index.html'; return; }
            tb.disabled = false;
            err.textContent = 'Couldn’t turn off ' + name + ': ' + msg;
            err.hidden = false;
          });
        } });
    });
    acts.appendChild(tb);
  }
  if (!acts.children.length) return;
  sec.appendChild(acts);
  if (off) {
    var note = document.createElement('p');
    note.className = 'nb-help';
    note.textContent = 'Turn off stops ' + name + ' on this device. Turn it back on in Applications.';
    sec.appendChild(note);
  }
  sec.appendChild(err);
}

// --- Made by others (§X.23, v1.19), ui.version 15 ---
// What an app uses that we didn't write. An app that has a `notices` command
// (app.apps lists its commands) answers {device, before, line, items}, each
// item {id, name, tech, license, out, outy, summary, what, why, how, spy,
// license_text, safe, notes[]} (Call notes is the first). The kit draws it:
//   ui.madeByOthers({ app, name, mode, from, install, also })
//     the notice in the kit's drawer. mode 'about' (default): "Made by others
//     · <App>", every item. mode 'before': "Before you install X", the items
//     Install would bring (data.before), and the footer Cancel · install.label
//     (install.onClick runs after the drawer closes). also: one last line
//     (HTML), such as where the text of a call goes. The first line says
//     "third-party software", or "services" when the data's term says so.
//   ui.madeByOthers({ all: true, from })
//     every item every app on this device uses, what connects out first,
//     each with the apps that use it (Device settings' list).
//   ui.notices(app, cb): cb(data) or cb(null); ui.noticesAll(cb): cb({items, apps})
//   ui.hasNotices(rec): an app.apps record has the command
var MBO_Q = [['what', 'What it is'], ['why', 'Why it’s here'], ['how', 'How it works'], ['spy', 'Can it spy or connect out?'],
             ['license_text', 'License'], ['safe', 'What we do to keep it safe'], ['notes', 'Honest footnotes']];
me.hasNotices = function(rec) { return !!(rec && rec.commands && rec.commands.notices && !rec.remote && rec.active !== false); };
me.notices = function(app, cb) {
  kitGet('../' + encodeURIComponent(app) + '/notices', function(r) {
    cb(r && r.status == 'ok' && r.data && Array.isArray(r.data.items) ? r.data : null);
  });
};
me.noticesAll = function(cb) {
  json('../app/apps', '', function(r) {
    var apps = (r && r.status == 'ok' && Array.isArray(r.data) ? r.data : []).filter(me.hasNotices);
    var left = apps.length, byId = {}, order = [], device = 'device', terms = {};
    if (!left) return cb({ items: [], apps: [], device: device });
    apps.forEach(function(a) {
      me.notices(a.id, function(d) {
        if (d) {
          if (d.device) device = d.device;
          if (d.items.length) terms[d.term == 'services' ? 'services' : 'software'] = 1;
          d.items.forEach(function(it) {
            // one thing used by several apps (FFmpeg in Calls and Camera) is one row
            var k = it.id + '\u0000' + it.name;
            if (!byId[k]) { byId[k] = Object.assign({ by: [] }, it); order.push(k); }
            byId[k].by.push(a.name || a.id);
          });
        }
        if (--left) return;
        var items = order.map(function(k) { return byId[k]; });
        items.sort(function(x, y) { return (mboOut(y) ? 1 : 0) - (mboOut(x) ? 1 : 0); });
        cb({ items: items, apps: apps.filter(function(a) { return items.some(function(i) { return i.by.indexOf(a.name || a.id) > -1; }); }), device: device,
             term: terms.services && terms.software ? 'both' : terms.services ? 'services' : 'software' });
      });
    });
  });
};
// a thing that can connect out (now or once something is turned on): its out isn't "No"
function mboOut(it) { return !!(it && it.out && !/^no$/i.test(String(it.out).trim())); }
me.noticesOut = mboOut;
function mboCount(n) { return (['', 'one thing', 'two things', 'three things', 'four things', 'five things'][n] || n + ' things'); }
function mboLc(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
// "Three things Call notes uses. Connects out: at install (GitHub); at download (Hugging Face)."
me.noticesLine = function(d, name) {
  var n = d.items.length, c = mboCount(n), out = d.items.filter(mboOut);
  return c.charAt(0).toUpperCase() + c.slice(1) + ' ' + name + ' uses. '
    + (out.length ? 'Connects out: ' + out.map(function(i) { return mboLc(i.out); }).join('; ') + '.' : 'Nothing connects out.');
};
function mboItem(it, open, by) {
  var d = document.createElement('details');
  d.className = 'nb-mbo-item';
  d.dataset.id = it.id;
  if (open) d.open = true;
  var s = '<summary><span class="nb-mbo-top"><span class="nb-mbo-name">' + escHTML(it.name) + '</span><span class="nb-mbo-tech">' + escHTML(it.tech || '')
    + '</span><span class="nb-mbo-sp"></span><span class="nb-pill" title="License">' + escHTML(it.license || '') + '</span>' + kitIcon('chevron-down').replace('<img ', '<img class="nb-mbo-chev" ')
    + '</span><span class="nb-mbo-sum">' + escHTML(it.summary || '') + '</span>'
    + (by ? '<span class="nb-mbo-by">Used by ' + escHTML(by.join(', ')) + '</span>' : '') + '</summary><dl class="nb-mbo-qa">';
  MBO_Q.forEach(function(q) {
    var v = it[q[0]];
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
    s += '<dt class="nb-mlabel">' + escHTML(q[1]) + '</dt><dd>' + (Array.isArray(v) ? '<ul>' + v.map(function(l) { return '<li>' + escHTML(l) + '</li>'; }).join('') + '</ul>' : escHTML(v)) + '</dd>';
  });
  d.innerHTML = s + '</dl>';
  return d;
}
// the notice's body: the first line, At a glance (two things or more), each
// thing folded with the first one open, and the last line
function mboBody(box, items, o) {
  var n = items.length, lead = document.createElement('p');
  lead.className = 'nb-mbo-lead';
  var what = '<b>' + mboCount(n) + ' we didn’t write</b> (third-party ' + (o.term == 'services' ? 'services' : o.term == 'both' ? 'software and services' : 'software') + ')';
  lead.innerHTML = (o.lead ? o.lead(what) : escHTML(o.name || 'This app') + ' uses ' + what + '.') + ' '
    + (n > 1 ? 'Here’s what each one is, why it’s here, and what it can and can’t do.' : 'Here’s what it is, why it’s here, and what it can and can’t do.');
  box.appendChild(lead);
  if (n > 1) {
    var g = document.createElement('div');
    g.className = 'nb-mbo-glance';
    box.appendChild(g);
    var cols = [{ id: 'name', label: 'What', width: o.all ? '28%' : '34%' }];
    if (o.all) cols.push({ id: 'by', label: 'Used by', width: '24%', text: function(r) { return r.by.join(', '); } });
    cols.push({ id: 'license', label: 'License', width: o.all ? '18%' : '26%' }, { id: 'out', label: 'Connects out' });
    me.table(g, { name: 'nb-made-by-others' + (o.all ? '-all' : ''), columns: cols, rows: items.map(function(it, i) {
      return { id: String(i), name: it.name, license: it.license, out: it.out, by: it.by || [] }; }) });
  }
  var list = document.createElement('div');
  list.className = 'nb-mbo-items';
  items.forEach(function(it, i) { list.appendChild(mboItem(it, !o.all && i == 0, o.all ? it.by : null)); });
  box.appendChild(list);
  if (o.also) {
    var a = document.createElement('p');
    a.className = 'nb-mbo-also';
    a.innerHTML = o.also;
    box.appendChild(a);
  }
}
me.madeByOthers = function(o) {
  o = o || {};
  var box = document.createElement('div');
  box.className = 'nb-mbo';
  box.innerHTML = '<p class="nb-help">Loading…</p>';
  var before = o.mode == 'before';
  var title = o.all ? 'Made by others \u00b7 This ' + 'device' : before ? (o.title || 'Before you install') : 'Made by others \u00b7 ' + (o.name || 'This app');
  var d = me.drawer({ title: title, body: box, from: o.from,
    foot: before ? [{ label: 'Cancel', kind: 'quiet' }, { label: (o.install && o.install.label) || 'Install', kind: 'main',
      onClick: function(close) { close(); if (o.install && o.install.onClick) o.install.onClick(); } }] : null });
  if (!d) return null;
  d.el.classList.add('nb-mbo-drawer');
  var show = function(items, device) {
    box.innerHTML = '';
    if (!items.length) { box.innerHTML = '<p class="nb-help">Nothing made by others is used here.</p>'; return; }
    mboBody(box, items, { name: o.name, all: o.all, also: o.also, term: o.term || o.dataTerm,
      lead: o.all ? function(w) { return 'The apps on this ' + escHTML(device || 'device') + ' use ' + w + '. What connects out comes first.'; }
          : before ? function(w) { return 'Install puts ' + w + ' to work on this ' + escHTML(device || 'device') + '.'; } : null });
  };
  var fail = function() { box.innerHTML = '<p class="nb-help nb-err" role="alert">Couldn’t load the list. Try again later.</p>'; };
  if (o.all) me.noticesAll(function(r) { o.dataTerm = r.term; show(r.items, r.device); });
  else if (o.data) { o.dataTerm = o.data.term; show(pick(o.data), o.data.device); }
  else me.notices(o.app, function(r) { if (r) { o.dataTerm = r.term; show(pick(r), r.device); } else fail(); });
  function pick(r) {
    if (!before) return r.items;
    var want = r.before || [];
    return r.items.filter(function(i) { return want.indexOf(i.id) > -1; });
  }
  return d;
};
// --- ⚙'s pages: Settings, Look, Design (DESIGN.md §X.12; Half-Light step 2) ---
// Every app's settings drawer ends with This app (ui.thisApp), so the kit
// finds the drawer by it and, with no change to any app, puts above the
// app's own settings what HL-Design's ⚙ has:
//   Settings | Look | Design   three buttons under the title. Settings is
//                              the app's drawer as it was; Look and Design
//                              are pages of the kit's, titled so.
//   Room color                 first on Settings, in a look made from
//                              Half-Light (Graphite has no rooms): Automatic
//                              (the app's own: its kit.room or its icon's
//                              ink) and ten ready-made colors, then Any
//                              color, a hue slider (the light evens out how
//                              bright a room is; no native color picker,
//                              §X.11). The person's own pick, saved in their
//                              home record (ui.home.save 'room', as
//                              Applications' Room color…), so it follows them.
//   Look                       the theme (the You menu's list) and the
//                              running theme's effects (ui.theme.effects():
//                              a switch, a choice or a slider each, under its
//                              `group`; one with `detail` only with Show
//                              details), and Back to defaults.
//   Design                     where things go on the page (three parts):
//                              it comes with the layout features, and says so.
// The drawer is ui.drawer's (.nb-drawer) or the app's own dialog
// ([role="dialog"], Peers'); its first child is its title row. Each drawer
// opens on Settings. ui.room.colors() → the ready-made colors [{name, color}].
var GEAR_COLORS = [['Blue', '#3f8cff'], ['Sky', '#35b8f0'], ['Teal', '#1fc4ae'], ['Green', '#3fbf4a'], ['Lime', '#a3cf1a'], ['Gold', '#e8c02e'], ['Rose', '#f0699c'], ['Violet', '#a06bff'], ['Indigo', '#6470ff'], ['Pearl', '#d9dde4']]; /* design-ok: HL-Design's room colors (no orange and no red: those mean something) */
var GEAR_PAGES = [['set', 'Settings'], ['look', 'Look'], ['design', 'Design']];
me.room.colors = function() { return GEAR_COLORS.map(function(c) { return { name: c[0], color: c[1] }; }); };
function gearFlat() { return me.theme.base(themeNow()) === THEME_DEFAULT; }
function gearWith(c) {
  if (!c || !c.isConnected || c.nbGear) return;
  var th = c.querySelector('.nb-this'), head = c.firstElementChild;
  if (!th || !head) return;
  var h2 = head.querySelector('h2');
  var G = c.nbGear = { el: c, app: th.getAttribute('data-nb-app') || appIdHere(), h2: h2, title: h2 ? h2.textContent : '', page: 'set' };
  head.classList.add('nb-ghead');
  var tabs = G.tabs = document.createElement('div');
  tabs.className = 'nb-gtabs';
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Settings pages');
  tabs.innerHTML = GEAR_PAGES.map(function(p) {
    return '<button type="button" data-nb-gpage="' + p[0] + '" aria-pressed="' + (p[0] === 'set') + '">' + p[1] + '</button>';
  }).join('');
  head.insertAdjacentElement('afterend', tabs);
  G.room = gearRoom(G);
  tabs.insertAdjacentElement('afterend', G.room);
  // Look and Design scroll as the drawer's body does
  var body = c.querySelector(':scope > .nb-drawer-b');
  G.pages = {};
  ['look', 'design'].forEach(function(p) {
    var d = document.createElement('div');
    d.className = (body ? 'nb-drawer-b ' : '') + 'nb-gpage nb-gpage-' + p;
    if (body) body.parentNode.insertBefore(d, c.querySelector(':scope > .nb-drawer-b ~ :not(.nb-gpage)'));
    // This app ends the settings: in a dialog that holds it directly, the pages go before it
    else c.insertBefore(d, th.parentNode === c ? th : null);
    G.pages[p] = d;
  });
  c.setAttribute('data-nb-gpage', 'set');
  tabs.addEventListener('click', function(e) {
    var b = e.target.closest('[data-nb-gpage]');
    if (b) gearPage(G, b.getAttribute('data-nb-gpage'));
  });
  tabs.addEventListener('keydown', function(e) {
    var l = Array.prototype.slice.call(tabs.children), i = l.indexOf(document.activeElement);
    var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : null;
    if (i < 0 || j === null) return;
    e.preventDefault();
    l[(j + l.length) % l.length].focus();
  });
}
function gearPage(G, p) {
  // a sheet on a phone is as tall as what it holds: it doesn't shrink while
  // you page, so the tabs stay under your finger
  if (G.el.classList.contains('nb-sheet')) G.el.style.minHeight = G.el.offsetHeight + 'px';
  G.page = p;
  G.el.setAttribute('data-nb-gpage', p);
  Array.prototype.forEach.call(G.tabs.children, function(b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-nb-gpage') === p)); });
  if (G.h2) G.h2.textContent = p === 'set' ? G.title : p === 'look' ? 'Look' : 'Design';
  if (p === 'look') gearLook(G);
  if (p === 'design') gearDesign(G);
  var s = p === 'set' ? G.el.querySelector(':scope > .nb-drawer-b') : G.pages[p];
  if (s) s.scrollTop = 0;
}
// the drawers open now, for a theme or effect that changed
function gearAll(fn) {
  document.querySelectorAll('[data-nb-gpage]').forEach(function(c) { if (c.nbGear) fn(c.nbGear); });
}

// Room color: Automatic, the ten, Any color (a radio group; arrows move and pick)
function gearRoom(G) {
  var r = document.createElement('div');
  r.className = 'nb-groom';
  var lid = uid('room');
  r.innerHTML = '<span class="nb-groom-l" id="' + lid + '">Room color</span>'
    + '<div class="nb-groom-c" role="radiogroup" aria-labelledby="' + lid + '">'
    + '<button type="button" role="radio" class="nb-groom-a" data-nb-room="">Automatic</button>'
    + GEAR_COLORS.map(function(c) { return '<button type="button" role="radio" data-nb-room="' + c[1] + '" aria-label="' + c[0] + '" title="' + c[0] + '" style="--nb-groom:' + c[1] + '"></button>'; }).join('')
    + '<button type="button" class="nb-groom-any" aria-expanded="false" aria-label="Any color" title="Any color"></button></div>'
    + '<div class="nb-groom-hue" hidden><input type="range" min="0" max="359" step="1" aria-label="Any color: its hue"></div>';
  G.auto = '';
  me.appRecord(G.app, function(rec) {
    me.room.auto(rec, function(c) { G.auto = c || ''; gearRoomSync(G); });
  });
  var c = r.querySelector('.nb-groom-c'), any = r.querySelector('.nb-groom-any'), hue = r.querySelector('.nb-groom-hue'), hi = hue.querySelector('input');
  c.addEventListener('click', function(e) {
    var b = e.target.closest('[data-nb-room]');
    if (b) gearRoomPick(G, b.getAttribute('data-nb-room'));
  });
  c.addEventListener('keydown', function(e) {
    var b = e.target.closest('[data-nb-room]'), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!b || !d) return;
    e.preventDefault();
    var l = Array.prototype.slice.call(c.querySelectorAll('[data-nb-room]')), n = l[(l.indexOf(b) + d + l.length) % l.length];
    gearRoomPick(G, n.getAttribute('data-nb-room'));
    n.focus();
  });
  // Any color: a hue slider opens under the colors; the room follows while
  // you slide, and is saved once you let go
  any.addEventListener('click', function() {
    var open = hue.hidden;
    hue.hidden = !open;
    any.setAttribute('aria-expanded', String(open));
    if (open) { hi.value = gearHue(String(HOME.rooms[G.app] || G.auto || '')); hi.focus(); }
  });
  hi.addEventListener('input', function() {
    var h = gearHex(+hi.value);
    any.style.setProperty('--nb-groom', h);
    if (ROOM_APP === G.app) roomApply(h);
  });
  hi.addEventListener('change', function() { gearRoomPick(G, gearHex(+hi.value)); });
  gearRoomSync(G, r);
  return r;
}
function gearRoomSync(G, r) {
  r = r || G.room;
  if (!r) return;
  r.hidden = gearFlat();
  var u = String(HOME.rooms[G.app] || '').toLowerCase(), known = !u;
  r.querySelectorAll('[data-nb-room]').forEach(function(b) {
    var v = b.getAttribute('data-nb-room'), on = v === u;
    if (on) known = true;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on || (!u && !v) ? 0 : -1;
  });
  var a = r.querySelector('.nb-groom-a');
  if (G.auto) a.style.setProperty('--nb-groom', G.auto); else a.style.removeProperty('--nb-groom');
  var any = r.querySelector('.nb-groom-any');
  any.classList.toggle('on', !known);
  // a color of your own shows in Any color's dot; the group's stop for the
  // keyboard stays Automatic
  if (!known) { a.tabIndex = 0; any.style.setProperty('--nb-groom', u); } else any.style.removeProperty('--nb-groom');
}
// Any color's slider: a hue, at the brightness of the ready-made colors
function gearHex(h) {
  var s = .8, l = .6, k = function(n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l);
  var f = function(n) { var v = l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); };
  return '#' + f(0) + f(8) + f(4);
}
function gearHue(hex) {
  if (!ROOM_HEX.test(hex)) return 210;
  var c = [1, 3, 5].map(function(i) { return parseInt(hex.substr(i, 2), 16) / 255; });
  var mx = Math.max.apply(null, c), mn = Math.min.apply(null, c), d = mx - mn;
  if (!d) return 0;
  var h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}
function gearRoomPick(G, color) {
  color = color ? String(color).toLowerCase() : null;
  var was = String(HOME.rooms[G.app] || '').toLowerCase() || null;
  if (color === was) return;
  // shown at once; put back if it can't be saved
  var h = homeClean(HOME);
  if (color) h.rooms[G.app] = color; else delete h.rooms[G.app];
  homeSet(h);
  me.home.save('room', { app: G.app, color: color }, function(r) {
    if (r && r.status == 'ok') return;
    var b = homeClean(HOME);
    if (was) b.rooms[G.app] = was; else delete b.rooms[G.app];
    homeSet(b);
    me.toast('Couldn’t save the room color: ' + ((r && r.msg) || 'no answer from this device.'));
  });
}
document.addEventListener('nb-home', function() { gearAll(function(G) { gearRoomSync(G); }); });

// Look: the theme, then its effects
function gearLook(G) {
  var box = G.pages.look;
  box.innerHTML = '';
  var sec = function(name) {
    var s = document.createElement('section');
    s.className = 'nb-gsec';
    var h = document.createElement('h3');
    h.className = 'nb-gsec-h';
    h.textContent = name;
    s.appendChild(h);
    box.appendChild(s);
    return s;
  };
  var note = function(s, text) {
    var p = document.createElement('p');
    p.className = 'nb-help';
    p.textContent = text;
    s.appendChild(p);
    return p;
  };
  // the theme: the You menu's list, picked the You menu's way
  var ts = sec('Theme'), cur = me.theme.picked();
  var list = me.theme.list();
  if (!list.some(function(t) { return t.id === cur; })) list.push({ id: cur, name: cur });
  ts.appendChild(gearSeg('Theme', list.map(function(t) { return { value: t.id, name: t.name }; }), cur, function(v) { youPick(v); }));
  note(ts, themeNow() !== cur ? 'This computer shows Graphite: it has no graphics card for ' + ((themeOf(me.theme.base(cur)) || {}).name || cur) + '.'
    : 'Applies at once, only for you, wherever you sign in to this Newbound.');
  youWho(function(w) {
    if (!w || !w.admin || !ts.isConnected) return;
    var a = document.createElement('a');
    a.className = 'nb-btn quiet nb-gmore';
    a.href = '../app/index.html#themes';
    a.textContent = 'Colors and your own themes…';
    a.addEventListener('click', function(e) { if (appIdHere() === 'app') { e.preventDefault(); popClose(false); me.go('#themes'); } });
    ts.appendChild(a);
  });
  // Easier to read: Show edges, in every look (ui.look)
  sec('Easier to read').appendChild(gearEffect({ id: 'edges', name: 'Show edges', type: 'switch', value: me.look.get('edges'),
    help: 'Buttons and fields keep their shape, also when you don’t point at them.' }, me.look.set));
  var fx = me.theme.effects();
  if (!fx.length) {
    note(sec(gearFlat() ? 'Light and movement' : 'Effects'), gearFlat() ? 'Graphite is the flat look: no lamp, no glass and nothing that moves.' : 'This theme has nothing more to set.');
  } else {
    var groups = {}, order = [];
    fx.forEach(function(e) {
      var g = e.group || 'Effects';
      if (!groups[g]) { groups[g] = sec(g); order.push(g); }
      var row = gearEffect(e);
      if (e.detail) row.classList.add('nb-gdet');
      groups[g].appendChild(row);
    });
    // Motion: first under Movement, in a look whose script moves things
    // (HL-Design's Look page); a flat look has nothing that moves
    var mv = groups.Movement || sec('Movement');
    mv.insertBefore(gearEffect({ id: 'motion', name: 'Motion', type: 'choice', value: me.look.get('motion'),
      options: [{ value: 'auto', name: 'Like your device' }, { value: 'on', name: 'On' }, { value: 'off', name: 'Off' }],
      help: 'Off: nothing moves, the lamp and its flame, doors and panels opening. Like your device: the same when your system asks for less motion.' }, me.look.set),
      mv.querySelector('.nb-gsec-h').nextSibling);
  }
  // Back to defaults: there while any setting here isn't its default
  var back = kitButton('Back to defaults', 'secondary', function() {
    me.theme.effects().forEach(function(e) { me.theme.effect(e.id, null); });
    Object.keys(LOOK_DEF).forEach(function(k) { me.look.set(k, null); });
    gearLook(G);
    var t = G.tabs.querySelector('[data-nb-gpage="look"]');
    if (t) t.focus();
  });
  back.classList.add('nb-gback');
  box.appendChild(back);
  gearBack(G);
}
function gearBack(G) {
  var b = G.pages.look.querySelector('.nb-gback');
  if (b) b.hidden = !me.look.changed() && !me.theme.effects().some(function(e) { return JSON.stringify(e.value) !== JSON.stringify(e['default']); });
}
// one effect: a switch, a choice or a slider, with its help under it; set
// (id, value) saves it (a theme's effect unless given: ui.look's)
function gearEffect(e, set) {
  set = set || me.theme.effect;
  var w = document.createElement('div');
  w.className = 'nb-gfx';
  if (e.type === 'switch') {
    w.appendChild(me.sw({ row: true, label: e.name, on: !!e.value, onChange: function(on) { set(e.id, on); } }));
  } else if (e.type === 'choice') {
    var l = document.createElement('div');
    l.className = 'nb-gfx-l';
    l.textContent = e.name;
    w.appendChild(l);
    w.appendChild(gearSeg(e.name, e.options || [], e.value, function(v) { set(e.id, v); }));
  } else if (e.type === 'range') {
    var id = uid('fx');
    var top = document.createElement('div');
    top.className = 'nb-gfx-l';
    top.innerHTML = '<label for="' + id + '"></label><output></output>';
    top.querySelector('label').textContent = e.name;
    var out = top.querySelector('output');
    var r = document.createElement('input');
    r.type = 'range';
    r.className = 'nb-grange';
    r.id = id;
    if (e.min != null) r.min = e.min;
    if (e.max != null) r.max = e.max;
    if (e.step != null) r.step = e.step;
    r.value = e.value;
    var show = function() {
      var v = +r.value, lo = +r.min || 0, hi = +r.max || 100;
      out.textContent = v + (e.unit ? (e.unit === '%' ? '%' : ' ' + e.unit) : '');
      r.setAttribute('aria-valuetext', out.textContent);
      r.style.setProperty('--nb-range', hi > lo ? ((v - lo) / (hi - lo)) : 0);
    };
    show();
    r.addEventListener('input', function() { show(); set(e.id, +r.value); });
    w.appendChild(top);
    w.appendChild(r);
  }
  var help = [e.help, e.note].filter(function(x) { return x; }).join(' ');
  if (help) {
    var p = document.createElement('p');
    p.className = 'nb-help';
    p.textContent = help;
    w.appendChild(p);
  }
  return w;
}
// a row of choices, one pressed (HL-Design's .tw-seg)
function gearSeg(name, opts, value, pick) {
  var s = document.createElement('div');
  s.className = 'nb-gseg';
  s.setAttribute('role', 'group');
  s.setAttribute('aria-label', name);
  opts.forEach(function(o) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = o.name;
    b.setAttribute('aria-pressed', String(o.value === value));
    b.addEventListener('click', function() {
      Array.prototype.forEach.call(s.children, function(x) { x.setAttribute('aria-pressed', String(x === b)); });
      pick(o.value);
    });
    s.appendChild(b);
  });
  return s;
}
// the Look page follows a theme picked elsewhere (the You menu, another tab)
// and its script starting; not while you move one of its sliders
document.addEventListener('nb-theme', function() { gearAll(function(G) { gearRoomSync(G); if (G.page === 'look') gearLook(G); }); });
// Show edges and Motion (ui.look), here or in another tab
document.addEventListener('nb-look', function() {
  gearAll(function(G) { if (G.page === 'look') { if (G.pages.look.contains(document.activeElement)) gearBack(G); else gearLook(G); } });
});
document.addEventListener('nb-theme-fx', function(e) {
  if (e.detail && e.detail.id) { gearAll(function(G) { if (G.page === 'look') gearBack(G); }); return; }
  gearAll(function(G) { if (G.page === 'look' && !G.pages.look.contains(document.activeElement)) gearLook(G); });
});

// Design: where things go on the page, later
function gearDesign(G) {
  var box = G.pages.design;
  if (box.firstChild) return;
  box.innerHTML = '<section class="nb-gsec"><h3 class="nb-gsec-h">Three parts</h3>'
    + '<p class="nb-help">A side on the left, the page and a side on the right, how wide each is, and where an app’s pages go. It comes in a later version of Newbound.</p></section>';
}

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

// uiReady waits for the header (kit gaps): on a page with app:header the app
// draws its page once the header is in, and the alerts ask under it decided,
// so nothing jumps while the page loads and a click aimed at the page can't
// land in the header. 3 s at most: then it starts anyway. A page without
// app:header starts at once.
var HEADER_WAIT = 3000;
function afterHeader(fn) {
  if (!document.querySelector('[data-control^="app:header"]') && !document.querySelector('.nb-hdr')) { fn(); return; }
  var done = false, to = setTimeout(go, HEADER_WAIT);
  function go() { if (done) return; done = true; clearTimeout(to); fn(); }
  function alertsIn() {
    if (window.__nbAlertsNone) go();
    else if (window.NBAlerts) { if (NBAlerts.settled) NBAlerts.settled(go); else go(); }
    else {
      document.addEventListener('nb-alerts-ready', alertsIn, { once: true });
      document.addEventListener('nb-alerts-none', go, { once: true });
    }
  }
  if (window.NBHeaderReady) alertsIn();
  else document.addEventListener('nb-header-ready', alertsIn, { once: true });
}
me.ready = function() {
  var el = ME.parentElement;
  me.snacks = [];
  // When the core UI is ready, it looks for a uiReady function on its parent control's API and calls it.
  // This is how ui_reference.js gets its 'ui' object.
  // on a page on the kit that names who may use it, only once they may (above),
  // and once the header is in (above)
  if (el.api && el.api.uiReady)
    whenAllowed(function() { afterHeader(function() { afterFlat(function() { el.api.uiReady(me); }); }); });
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
    else if (!opts.after && input.closest && input.closest('.nb-field')) input.closest('.nb-field').appendChild(err);   // under its rule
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
