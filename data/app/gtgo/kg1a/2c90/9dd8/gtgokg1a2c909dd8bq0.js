var me = this;
var ME = document.getElementById(me.UUID);

// app.themes: Applications ▸ Themes (DESIGN.md §X.17, v1.18), the one page
// where themes live: the gallery (Graphite, Half-Light, then the person's
// own), a theme's drawer (Use it, Try in this tab, Edit a copy, pictures of
// other apps, Remove for your own), the editor as a step (Applications ▸
// Themes ▸ <name>: the preview on the left, the controls on the right),
// Move your look (Export, Import) and which apps follow your theme.
// Applications mounts it and passes its header: me.attach({header}), then
// me.show(address) for #themes, #themes&theme=<id>, #themes&edit=<id>[&copy]
// and me.hide() when the address leaves Themes. Everything is the kit's:
// ui.theme (the person's record, app.app.theme / set_theme / set_look),
// ui.drawer, ui.toast, ui.topBanner, ui.confirmDelete, ui.table, ui.info.
// A theme is a look, never behavior: the editor writes only token values
// (colors and sizes) and app.ui turns them into css.

var UI = null, HDR = null;
var ROOT = ME.querySelector('.tm');
var S = { on: false, view: null, drawer: null, d: null, apps: null, rooms: {}, who: null, base: {}, banner: null, impErr: '' };
var NAMES = { automation: 'Automations', applications: 'Applications', security: 'Security', files: 'Files' };
var PREVIEW_APPS = ['automation', 'applications', 'security', 'files'];
var BUILT = {
  'graphite': { name: 'Graphite', desc: 'Today’s look: calm graphite panels, amber for what you can press. The default.' },
  'half-light': { name: 'Half-Light', desc: 'Words and light at rest, glass when you point. Each app lights up in its own color.' }
};
var PLUS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
var ICONS = '../app/asset/app/icons/ui/dark/';

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function q(sel, el) { return (el || ROOT).querySelector(sel); }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

// ---------- colors: the contrast check and the editor's sliders ----------
function h2r(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function r2h(r) { return '#' + r.map(function(v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
function mix(a, b, t) { var x = h2r(a), y = h2r(b); return r2h([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
function rgba(h, a) { var r = h2r(h); return 'rgba(' + r[0] + ',' + r[1] + ',' + r[2] + ',' + a + ')'; } /* design-ok: the editor writes a theme's own token values */
function lum(h) { return h2r(h).map(function(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function(s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
function h2hsl(h) {
  var r = h2r(h).map(function(v) { return v / 255; });
  var mx = Math.max.apply(0, r), mn = Math.min.apply(0, r), l = (mx + mn) / 2, s = 0, hu = 0, d = mx - mn;
  if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hu = mx === r[0] ? (r[1] - r[2]) / d + (r[1] < r[2] ? 6 : 0) : mx === r[1] ? (r[2] - r[0]) / d + 2 : (r[0] - r[1]) / d + 4; hu *= 60; }
  return [Math.round(hu), Math.round(s * 100), Math.round(l * 100)];
}
function hsl2h(a) {
  var h = a[0] / 360, s = a[1] / 100, l = a[2] / 100;
  function f(p, q2, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q2 - p) * 6 * t; if (t < 1 / 2) return q2; if (t < 2 / 3) return p + (q2 - p) * (2 / 3 - t) * 6; return p; }
  if (!s) return r2h([l * 255, l * 255, l * 255]);
  var q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q2;
  return r2h([f(p, q2, h + 1 / 3) * 255, f(p, q2, h) * 255, f(p, q2, h - 1 / 3) * 255]);
}
// a computed color ("rgb(…)", "rgba(…)", "color(srgb …)") laid over a
// background, as #rrggbb
function parseCol(c) {
  c = String(c || '').trim();
  var m = c.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) return [+m[1], +m[2], +m[3], m[4] == null ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : +m[4])];
  m = c.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : +m[4])];
  return null;
}
function over(c, bg) {
  var x = parseCol(c), b = h2r(bg);
  if (!x) return bg;
  return r2h([x[0] * x[3] + b[0] * (1 - x[3]), x[1] * x[3] + b[1] * (1 - x[3]), x[2] * x[3] + b[2] * (1 - x[3])]);
}

// ---------- the person, their apps and the apps' colors ----------
function who(cb) {
  if (S.who) return cb(S.who);
  json('../security/current_user', '', function(r) {
    var u = r && r.status == 'ok' && r.data && typeof r.data == 'object' ? r.data : {};
    S.who = { user: String(u.id || u.username || 'you'), name: u.displayname && u.displayname !== 'Anonymous' ? String(u.displayname) : String(u.id || u.username || 'You') };
    cb(S.who);
  });
}
function apps(cb) {
  if (S.apps) return cb(S.apps);
  json('../app/apps', '', function(r) {
    S.apps = (r && r.status == 'ok' && Array.isArray(r.data) ? r.data : []).filter(function(a) { return a && a.id; });
    S.apps.sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); });
    var left = S.apps.length;
    if (!left) return cb(S.apps);
    // each app's own color, for themes that light each app in its own (room)
    S.apps.forEach(function(a) {
      UI.room.of(a, function(c) { if (c) S.rooms[a.id] = c; if (--left === 0) cb(S.apps); });
    });
  });
}
function roomFor(app) { return S.rooms[{ automation: 'automations', applications: 'app', security: 'security', files: 'files' }[app] || app] || ''; }

// ---------- a theme ----------
function mineList() { return UI.theme.mine(); }
function themeOf(id) {
  if (BUILT[id]) return { id: id, name: BUILT[id].name, base: id, builtIn: true, v: {}, room: id === 'half-light', from: '' };
  return mineList().filter(function(t) { return t.id === id; })[0] || null;
}
// the person's own theme: kit 12's picked() (also while this computer shows
// Graphite for it, or another theme is tried in this tab)
function savedId() {
  if (UI.theme.picked) return UI.theme.picked();
  var t = UI.theme.trying && UI.theme.trying();
  return t ? (localStorageGet('nb-theme') || 'graphite') : UI.theme.current();
}
function localStorageGet(k) { try { return localStorage.getItem(k); } catch (x) { return null; } }
function byWords(t) { return t.builtIn ? 'Built in' + (t.id === 'graphite' ? ' · Default' : '') : 'Made by you, from ' + (t.from || BUILT[t.base].name); }
// the base's css, once
function baseCss(base, cb) {
  if (S.base[base] != null) return cb(S.base[base]);
  UI.theme.css(base, function(c) { S.base[base] = c || ''; cb(S.base[base]); });
}
function cssOf(t, cb) {
  if (t.builtIn) return baseCss(t.id, cb);
  baseCss(t.base, function(b) { cb(UI.theme.cssWith(t, b)); });
}

// ---------- a real page, drawn small (a preview) ----------
// A same-origin frame with no scripts, holding this page's own stylesheets
// (the kit's tokens and parts), the theme's css and a page made of the kit's
// parts: the header (a copy of this page's), a page heading, a table, a
// switch, buttons. So the preview is the kit in that theme, not a picture.
var KIT = null;
function kitHead() {
  if (KIT) return KIT;
  var h = '<base href="' + esc(location.href) + '">';
  document.querySelectorAll('link[rel="stylesheet"]').forEach(function(l) { h += '<link rel="stylesheet" href="' + esc(l.href) + '">'; });
  document.querySelectorAll('style').forEach(function(s) {
    if (s.id === 'nb-theme-css' || s.closest('.tm-pv')) return;
    h += '<style>' + s.textContent.replace(/<\/style/gi, '<\\/style') + '</style>';
  });
  KIT = h;
  return h;
}
var PAGES = {};
function hdrHTML(app, tabs, action) {
  var src = document.querySelector('.apps-hdr .nb-hdr');
  if (!src) return '';
  var h = src.cloneNode(true);
  h.querySelectorAll('script, style').forEach(function(x) { x.remove(); });
  // the header as on a computer, whatever this page's width (on a phone the
  // real one shows ‹ and only the last step)
  h.classList.remove('nb-hdr-last');
  var back = h.querySelector('.nb-hdr-back');
  if (back) back.hidden = true;
  h.querySelectorAll('[id]').forEach(function(x) { x.removeAttribute('id'); });
  var t = h.querySelector('.nb-hdr-title');
  if (t) { t.textContent = NAMES[app]; t.classList.toggle('nb-hdr-before', !!tabs); }
  var sep = h.querySelector('.nb-hdr-sep'), nav = h.querySelector('.nb-hdr-tabs'), steps = h.querySelector('.nb-hdr-steps');
  if (steps) steps.hidden = true;
  if (sep) sep.hidden = !tabs;
  if (nav) {
    nav.hidden = !tabs;
    nav.innerHTML = (tabs || []).map(function(x, i) { return '<button type="button" class="nb-hdr-tab"' + (i ? '' : ' aria-current="page"') + '>' + esc(x) + '</button>'; }).join('');
  }
  var a = h.querySelector('.nb-hdr-action');
  if (a) {
    a.hidden = !action;
    var al = a.querySelector('.nb-hdr-action-label'), ai = a.querySelector('.nb-hdr-action-ic');
    if (al) al.textContent = action || '';
    if (ai) ai.innerHTML = action ? PLUS : '';
    a.classList.toggle('nb-hdr-has-ic', !!action);
  }
  return h.outerHTML;
}
// the kit's table, drawn by the kit (ui.table) off screen, as html
// The kit draws a table (and a side list) as a list on phones: a preview
// is a computer's page, so the kit is asked as if this were one.
function asComputer(fn) {
  var ph = UI.phone, no = function() {};
  UI.phone = { matches: false, media: ph.media, addEventListener: no, removeEventListener: no, addListener: no, removeListener: no };
  try { fn(); } catch (x) {}
  UI.phone = ph;
}
function tableHTML(columns, rows) {
  var box = el('div', 'tm-offscreen');
  document.body.appendChild(box);
  asComputer(function() { UI.table(box, { columns: columns, rows: rows }); });
  var h = box.innerHTML;
  box.remove();
  return h;
}
function pageHTML(app) {
  if (PAGES[app]) return PAGES[app];
  var h = '';
  if (app === 'automation') {
    var sw = UI.sw({ label: 'Active', on: true });
    h = hdrHTML(app, ['All', 'Runs', 'Vault'], 'New automation')
      + '<div class="tmx-body"><div class="nb-ph"><h2>All automations</h2><p>Things this device does on its own, on a schedule or when something happens.</p></div>'
      + tableHTML([{ id: 'n', label: 'Name' }, { id: 'w', label: 'Last run' }, { id: 's', label: 'Status', pill: function(r) { return r.p; } }],
        [{ id: 1, n: 'Daily backup', w: 'Dec 30, 02:00', p: { dot: 'ok', text: 'OK' } }, { id: 2, n: 'Camera cleanup', w: 'Dec 30, 09:41', p: { dot: 'run', text: 'Running' } },
         { id: 3, n: 'Check website', w: 'Dec 30, 09:30', p: { dot: 'bad', text: 'Failed' } }, { id: 4, n: 'Weekly report', w: 'Dec 28, 18:00', p: { dot: 'off', text: 'Skipped' } },
         { id: 5, n: 'Disk alert', w: 'Not yet', p: { dot: 'wait', text: 'Queued' } }])
      + '<div class="tmx-row"><button type="button" class="nb-btn secondary">Show runs</button>' + sw.outerHTML
      + '<input class="nb-input tmx-in" value="Every day at 02:00" aria-label="When"><button type="button" class="nb-btn main">Save</button></div></div>';
  }
  else if (app === 'security') {
    h = hdrHTML(app, ['Users', 'Groups'], 'New user')
      + '<div class="tmx-body"><div class="nb-ph"><h2>Users</h2><p>People and devices that can sign in here, and what they may do.</p></div>'
      + tableHTML([{ id: 'n', label: 'Name' }, { id: 'g', label: 'Groups' }, { id: 's', label: 'Status', pill: function(r) { return r.p; } }],
        [{ id: 1, n: 'Alex', g: 'admin', p: { dot: 'ok', text: 'Online' } }, { id: 2, n: 'Sam', g: 'user', p: { dot: 'off', text: 'Offline' } },
         { id: 3, n: 'Marc’s Mac', g: 'peer', p: { dot: 'ok', text: 'Online' } }, { id: 4, n: 'Eyevea', g: 'peer', p: { dot: 'ok', text: 'Online' } }])
      + '</div>';
  }
  else if (app === 'files') {
    var side = el('div');
    document.body.appendChild(side);
    side.className = 'tm-offscreen';
    asComputer(function() { UI.side(side, { label: 'Shares', sections: [{ label: 'Shares', rows: [{ id: 'p', title: 'Photos', time: '2.1 GB' }, { id: 'd', title: 'Documents', time: '380 MB' }, { id: 'm', title: 'Music', time: '14 GB' }] }], selected: 'p' }); });
    var sh = side.innerHTML;
    side.remove();
    h = hdrHTML(app, ['Browse', 'Shared'], 'Upload')
      + '<div class="tmx-split">' + sh + '<div class="tmx-body"><div class="nb-ph"><h2>Photos</h2><p>Shared with you by Alex.</p></div>'
      + tableHTML([{ id: 'n', label: 'Name' }, { id: 's', label: 'Size', num: true }],
        [{ id: 1, n: 'Beach.jpg', s: '4.2 MB' }, { id: 2, n: 'Birthday', s: '1.1 GB' }, { id: 3, n: 'Snow.png', s: '2.8 MB' }])
      + '</div></div>';
  }
  else {
    var tiles = (S.apps || []).filter(function(a) { return a.active !== false && a.img; }).slice(0, 10).map(function(a) {
      return '<div class="tmx-tile"><img src="' + esc(a.img) + '" alt="">' + esc(a.name) + '</div>';
    }).join('');
    h = hdrHTML(app, null, null)
      + '<div class="tmx-body"><div class="nb-ph"><h2>On this device</h2><p>Apps installed here. Click one to open it.</p></div><div class="tmx-tiles">' + tiles + '</div></div>';
  }
  PAGES[app] = h;
  return h;
}
// mini(box, theme id, css, app, width, {W, H}): the page at W × H, scaled to
// width; returns the frame (its document is ready when 'load' fires)
function mini(box, id, css, app, w, o) {
  o = o || {};
  var W = o.W || 960, H = o.H || 600, s = w / W;
  var room = roomFor(app);
  var doc = '<!DOCTYPE html><html lang="en" data-theme="' + esc(id) + '"' + (room ? ' style="--room:' + esc(room) + '"' : '') + '><head>' + kitHead()
    + '<style id="nb-theme-css">' + String(css || '').replace(/<\/style/gi, '') + '</style></head><body class="tmx' + (UI.details.on() ? ' nb-details' : '') + '"><div class="tmx-page">' + pageHTML(app) + '</div></body></html>';
  box.innerHTML = '';
  // a card's or a shot's box is as wide as its column (o.fluid); the frame
  // is scaled to it
  if (!o.fluid) box.style.width = Math.round(w) + 'px';
  box.style.height = Math.round(H * s) + 'px';
  var f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin');
  f.setAttribute('tabindex', '-1');
  f.setAttribute('aria-hidden', 'true');
  f.title = '';
  f.className = 'tm-frame';
  f.style.width = W + 'px';
  f.style.height = H + 'px';
  f.style.transform = 'scale(' + s.toFixed(4) + ')';
  f.srcdoc = doc;
  box.appendChild(f);
  return f;
}
// a preview frame's own theme css, changed in place (the editor's sliders)
function frameCss(f, css) {
  var d = f && f.contentDocument, st = d && d.getElementById('nb-theme-css');
  if (st) st.textContent = css;
}

// what a theme's colors resolve to on a page, read from a preview frame:
// {ground, panel, panel2, text, textDim, accent, onAccent, line} as #rrggbb
// (see-through ones laid over what's behind them), and per app the accent
// when the theme takes each app's own color
function readCols(f, rooms) {
  var d = f && f.contentDocument;
  if (!d || !d.body) return null;
  var w = d.defaultView, p = d.createElement('i');
  d.body.appendChild(p);
  var get = function(tok) { p.style.color = 'var(--' + tok + ')'; return w.getComputedStyle(p).color; };
  var ground = over(get('ground'), '#000000'); /* design-ok: what a see-through wall lies on, to measure contrast */
  var panel = over(get('panel'), ground), panel2 = over(get('panel-2'), panel);
  var c = { ground: ground, panel: panel, panel2: panel2, text: over(get('text'), panel), textDim: over(get('text-dim'), panel),
    line: over(get('line'), panel), accent: over(get('accent'), panel), onAccent: over(get('on-accent'), panel), byApp: [] };
  var root = d.documentElement, had = root.style.getPropertyValue('--room');
  (rooms || []).forEach(function(r) {
    root.style.setProperty('--room', r.color);
    c.byApp.push({ name: r.name, accent: over(get('accent'), panel), onAccent: over(get('on-accent'), panel) });
  });
  if (had) root.style.setProperty('--room', had); else root.style.removeProperty('--room');
  p.remove();
  return c;
}
function roomsList() {
  return (S.apps || []).filter(function(a) { return S.rooms[a.id]; }).map(function(a) { return { name: a.name, color: S.rooms[a.id] }; })
    .concat([{ name: 'An app with no color of its own', color: '' }]);
}
// the contrast check (§X.16): words need 4.5:1 against what's behind them
var PAIRS = [['Words on the wall', 'text', 'ground'], ['Words on panels', 'text', 'panel'], ['Quiet words on the wall', 'textDim', 'ground'],
  ['Quiet words on panels', 'textDim', 'panel'], ['Quiet words on raised panels', 'textDim', 'panel2'],
  ['What you can press', 'accent', 'panel'], ['Words on the main button', 'onAccent', 'accent']];
function contrast(c, room) {
  return PAIRS.map(function(p) {
    var r, lowest = '';
    if ((p[1] === 'accent' || p[1] === 'onAccent') && room && c.byApp.length) {
      r = 99;
      c.byApp.forEach(function(a) {
        var x = p[1] === 'accent' ? ratio(a.accent, c.panel) : ratio(a.onAccent, a.accent);
        if (x < r) { r = x; lowest = a.name; }
      });
    }
    else r = ratio(c[p[1]], c[p[2]]);
    return { name: p[0], key: p[1], bg: p[2], r: r, ok: r >= 4.5, lowest: lowest };
  });
}

// ---------- mounting ----------
me.attach = function(o) {
  UI = document.body.ui;
  HDR = o && o.header;
  document.addEventListener('nb-theme-try', function(e) { if (!(e.detail && e.detail.id)) tryBanner(null); });
  document.addEventListener('nb-themes-mine', function() { if (S.on && S.view === 'gallery') drawGallery(); });
  document.addEventListener('nb-theme', function() { if (S.on && S.view === 'gallery') drawCards(); });
  document.addEventListener('nb-theme-device', function() {
    if (!S.on || S.view !== 'gallery') return;
    drawCards(); drawDevice();
    if (S.drawer) { var x = themeOf(S.drawer.id); if (x) drawDrawer(x, S.drawer.tm); }
  });
  document.addEventListener('nb-details', function() { PAGES = {}; });
  var rw = 0, rt = 0;
  window.addEventListener('resize', function() {
    if (S.on && S.view === 'editor') fitPreview();
    // the cards' previews are drawn for their width: again when it changes
    clearTimeout(rt);
    rt = setTimeout(function() {
      var w = window.innerWidth;
      if (S.on && S.view === 'gallery' && Math.abs(w - rw) > 40) { rw = w; drawCards(); }
    }, 250);
  });
};
// the address (§X.15): {themes, theme, edit, copy}
me.show = function(a) {
  if (!UI) me.attach({});
  S.on = true;
  ME.hidden = false;
  who(function() { apps(function() {
    if (!S.on) return;
    if (a.edit) openEditor(String(a.edit), !!a.copy);
    else {
      if (S.view !== 'gallery') drawGallery();
      if (a.theme) openDrawer(String(a.theme));
      else if (S.drawer) S.drawer.close();
    }
  }); });
};
me.hide = function() {
  if (!S.on) return;
  S.on = false;
  if (S.drawer) S.drawer.close();
  if (UI && UI.theme.trying && UI.theme.trying()) UI.theme.tryOff();
  tryBanner(null);
  S.view = null;
  S.d = null;
  ROOT.innerHTML = '';
  ME.hidden = true;
  if (HDR) { HDR.setPath([]); HDR.setAction(null); }
};
me.isOpen = function() { return S.on; };
// the page action (New theme) comes here from Applications
me.action = function() { if (S.view === 'gallery') go({ themes: true, edit: savedId(), copy: true }); };
me.headerStep = function(i) { if (S.view === 'editor' && i === 0) leaveEditor(); };
function go(o) { UI.go(o); }

// ---------- the gallery ----------
function drawGallery() {
  S.view = 'gallery';
  S.d = null;
  if (HDR) { HDR.setPath([{ label: 'Themes' }]); HDR.setAction({ label: 'New theme', icon: PLUS }); }
  ROOT.className = 'tm tm-gal';
  ROOT.innerHTML = '<div class="tm-col">'
    + '<div class="nb-ph"><h2>Themes</h2><p>How Newbound looks for you, wherever you sign in to this Newbound. Each person picks their own.</p></div>'
    + '<h3 class="nb-mlabel tm-l">On this device</h3><div class="tm-cards" role="list"></div><div class="tm-here tm-dev" hidden></div>'
    + '<div class="tm-sec"><h3 class="nb-mlabel">Move your look</h3>' + UI.info({ name: 'Move your look',
        text: 'Your look stays on this Newbound. To use it on another Newbound, export it here and import it there. The file holds your theme and the themes you made. Your app icons aren’t in it.',
        details: [{ title: 'File', value: '.nbtheme: JSON, colors and sizes only' }, { title: 'Saved as', value: 'runtime › theme_' + S.who.user }] }) + '</div>'
    + '<div class="tm-rows">'
    + '<div class="nb-setrow"><span class="nb-setrow-t">Export</span><span class="tm-ds">Your theme and the themes you made, in one file.</span><button type="button" class="nb-btn secondary tm-export">Export…</button></div>'
    + '<div class="nb-setrow"><span class="nb-setrow-t">Import</span><span class="tm-ds">A look you exported on another Newbound.</span><button type="button" class="nb-btn secondary tm-import" aria-describedby="tm-imperr">Import…</button></div>'
    + '</div><p class="nb-help nb-err tm-imperr" id="tm-imperr" role="alert"' + (S.impErr ? '' : ' hidden') + '>' + esc(S.impErr) + '</p>'
    + '<input type="file" class="tm-file" accept=".nbtheme,application/json" hidden>'
    + '<div class="tm-sec"><h3 class="nb-mlabel">Which apps follow your theme</h3><span class="tm-cnt"></span></div><div class="tm-cover"></div>'
    + '<p class="tm-note">An app that draws its own screens keeps its look. That’s by design: a theme never changes what an app does.</p>'
    + '</div>';
  q('.tm-export').addEventListener('click', exportLook);
  q('.tm-import').addEventListener('click', function() { q('.tm-file').click(); });
  q('.tm-file').addEventListener('change', function(e) { var f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) importLook(f); });
  drawCards();
  drawDevice();
  drawCoverage();
}
// This computer has no graphics card for the person's theme (Half-Light's
// moving lamp; kit 12, ui.theme.device()): one plain line, and Why? opens
// the theme's drawer, which says why and can show it here anyway.
function drawDevice() {
  var box = q('.tm-dev');
  if (!box) return;
  var d = UI.theme.device ? UI.theme.device() : null, t = d && themeOf(savedId());
  box.hidden = !(d && d.needs && d.weak && t);
  if (box.hidden) { box.innerHTML = ''; return; }
  box.innerHTML = '<p class="tm-note">' + (d.force ? 'This computer shows ' + esc(t.name) + ' anyway. It may be slow here.' : 'This computer shows Graphite so it stays quick.') + '</p>'
    + '<button type="button" class="nb-btn quiet tm-why">Why?</button>';
  q('.tm-why', box).addEventListener('click', function() { go({ themes: true, theme: t.id }); });
}
// In a drawer: a theme that needs a graphics card, on a computer without one
function hereRow(t, using) {
  var d = UI.theme.device ? UI.theme.device() : null;
  if (!d || !d.weak || t.base !== 'half-light') return '';
  var why = d.why || 'it has no graphics card for the moving light';
  if (!using) return '<div class="tm-here"><p class="tm-note">This computer would show Graphite instead, so it stays quick: ' + esc(why) + '.</p></div>';
  return d.force
    ? '<div class="tm-here"><p class="tm-note">Shown on this computer anyway, though ' + esc(why) + '. Its lamp stands still here.</p><button type="button" class="nb-btn secondary tm-unforce">Show Graphite here</button></div>'
    : '<div class="tm-here"><p class="tm-note">This computer shows Graphite instead, so it stays quick: ' + esc(why) + '. Your other devices still show ' + esc(t.name) + '.</p><button type="button" class="nb-btn secondary tm-force">Show it here anyway</button></div>';
}
function drawCards() {
  var box = q('.tm-cards');
  if (!box) return;
  var cur = savedId(), tr = UI.theme.trying && UI.theme.trying();
  var list = [themeOf('graphite'), themeOf('half-light')].concat(mineList());
  box.innerHTML = '';
  list.forEach(function(t) {
    var c = el('div', 'tm-card' + (cur === t.id ? ' on' : ''));
    c.setAttribute('role', 'listitem');
    var b = el('div', 'tm-cardb');
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    b.setAttribute('aria-haspopup', 'dialog');
    b.dataset.id = t.id;
    var pill = tr === t.id ? '<span class="nb-pill"><span class="nb-dot run" aria-hidden="true"></span>Trying</span>'
      : cur === t.id ? '<span class="nb-pill"><span class="nb-dot" aria-hidden="true"></span>In use</span>' : '';
    b.setAttribute('aria-label', t.name + ', ' + byWords(t) + (cur === t.id ? ', in use' : ''));
    b.innerHTML = '<div class="tm-pv" inert></div><div class="tm-meta"><div class="tm-tx"><div class="tm-nm">' + esc(t.name) + '</div><div class="tm-by">' + esc(byWords(t)) + '</div></div>' + pill + '</div>';
    c.appendChild(b);
    box.appendChild(c);
    b.addEventListener('click', function() { go({ themes: true, theme: t.id }); });
    b.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } });
    var pv = b.querySelector('.tm-pv');
    cssOf(t, function(css) { mini(pv, t.id, css, 'automation', pv.getBoundingClientRect().width || 300, { fluid: true }); });
  });
}
// Which apps follow your theme: an app on the kit carries the theme lines in
// its page's <head> (the publish template's), so the theme reaches it
function drawCoverage() {
  var box = q('.tm-cover');
  if (!box) return;
  var list = (S.apps || []).filter(function(a) { return a.active !== false; });
  var rows = list.map(function(a) { return { id: a.id, name: a.name, img: a.img, follows: null }; });
  var tbl = UI.table(box, {
    name: 'app-themes-cover',
    columns: [{ id: 'name', label: 'App' },
      { id: 'follows', label: 'Your theme', pill: function(r) {
        return r.follows == null ? { dot: 'wait', text: 'Checking…' } : r.follows ? { dot: 'ok', text: r.id === 'peer' ? 'Follows it, except the 3D scene' : 'Follows it' } : { dot: 'off', text: 'Keeps its own look' };
      }, value: function(r) { return r.follows ? 1 : 0; } }],
    icon: function(r) { return r.img || null; },
    rows: rows
  });
  var n = 0;
  var cnt = function() { var c = q('.tm-cnt'); if (c) c.textContent = n + ' of ' + rows.length; };
  cnt();
  rows.forEach(function(r) {
    fetch('../' + encodeURIComponent(r.id) + '/index.html', { credentials: 'same-origin' }).then(function(x) { return x.ok ? x.text() : ''; }, function() { return ''; })
      .then(function(t) {
        r.follows = /nb-theme/.test(t);
        if (r.follows) n++;
        if (tbl && tbl.setRows) tbl.setRows(rows);
        cnt();
      });
  });
}

// ---------- a theme's drawer ----------
function openDrawer(id) {
  var t = themeOf(id);
  if (!t) { UI.toast('That theme isn’t on this device any more.'); go({ themes: true }); return; }
  if (S.drawer && S.drawer.id === id) return;
  if (S.drawer) { S.drawer.keep = true; S.drawer.close(); }
  var body = el('div', 'tm-dr');
  var from = q('.tm-cardb[data-id="' + id.replace(/"/g, '') + '"]');
  var d = UI.drawer({ title: t.name, body: body, from: from, onClose: function() {
    if (S.drawer === d) S.drawer = null;
    if (!d.keep && S.on && S.view === 'gallery' && UI.route) { var h = location.hash; if (/[#&]theme=/.test(h)) history.replaceState(null, '', location.pathname + location.search + '#themes'); }
  } });
  if (!d) return;
  d.id = id;
  d.tm = body;
  S.drawer = d;
  var head = d.el.querySelector('.nb-drawer-h h2');
  if (head && UI.infoButton) head.insertAdjacentElement('afterend', UI.infoButton({ name: t.name,
    text: t.builtIn ? 'A theme built into Newbound. It changes only how things look.' : 'Your own theme, kept only for you on this Newbound.',
    details: [{ title: 'Theme', value: t.id }, { title: 'Made from', value: t.base }].concat(t.builtIn ? [{ title: 'Control', value: 'app.' + t.id.replace('-', '_') }] : [{ title: 'Saved in', value: 'runtime › theme_' + S.who.user }]) }));
  drawDrawer(t, body);
}
function drawDrawer(t, body) {
  var cur = savedId(), tr = UI.theme.trying && UI.theme.trying(), using = cur === t.id;
  body.innerHTML = '<div class="tm-big" inert></div>'
    + '<div class="tm-facts"><span class="nb-pill">' + (t.builtIn ? 'Built in' : 'Made by you') + '</span><span class="nb-pill tm-mode">…</span>'
    + (t.builtIn ? '' : '<span class="nb-pill">From ' + esc(t.from || BUILT[t.base].name) + '</span>') + '</div>'
    + '<p class="tm-desc">' + esc(t.builtIn ? BUILT[t.id].desc : 'Your own theme, made from ' + (t.from || BUILT[t.base].name) + '.') + '</p>'
    + '<div class="tm-safe"><img src="' + ICONS + 'lock.svg" alt=""><span>Colors and shapes only. A theme can’t load anything, run code or change what an app does.</span></div>'
    + '<div class="tm-safe tm-cc1"><span class="nb-pill"><span class="nb-dot wait" aria-hidden="true"></span>Checking contrast…</span></div>'
    + '<div class="tm-acts">'
    + (using ? '<span class="nb-pill"><span class="nb-dot" aria-hidden="true"></span>In use by you</span>' : '<button type="button" class="nb-btn main tm-use">Use it</button>')
    + (using ? '' : tr === t.id ? '<button type="button" class="nb-btn secondary tm-stoptry">Stop trying</button>' : '<button type="button" class="nb-btn secondary tm-try">Try in this tab</button>')
    + '<button type="button" class="nb-btn quiet tm-edit">' + (t.builtIn ? 'Edit a copy' : 'Edit') + '</button>'
    + '</div><p class="tm-note">Changes only your theme. Others on this device keep theirs.</p>' + hereRow(t, using)
    + '<h3 class="nb-mlabel tm-sp">Other apps in ' + esc(t.name) + '</h3><div class="tm-shots"></div>'
    + '<p class="tm-note">Drawn here from the kit’s own parts, as each page looks in this theme.</p>'
    + (t.builtIn ? '' : '<div class="tm-acts tm-rm"><button type="button" class="nb-btn danger tm-remove"><img src="' + ICONS + 'delete.svg" alt="">Remove ' + esc(t.name) + '</button></div>');
  var on = function(sel, fn) { var b = q(sel, body); if (b) b.addEventListener('click', fn); };
  on('.tm-use', function() { useTheme(t); });
  on('.tm-try', function() { tryTheme(t); });
  on('.tm-stoptry', function() { UI.theme.tryOff(); });
  on('.tm-force', function() { UI.theme.force(true); });
  on('.tm-unforce', function() { UI.theme.force(false); });
  on('.tm-edit', function() { if (S.drawer) S.drawer.close(); go({ themes: true, edit: t.id, copy: t.builtIn ? true : null }); });
  var rm = q('.tm-remove', body);
  if (rm) rm.addEventListener('click', function() {
    UI.confirmDelete(rm, { name: t.name, label: 'Remove', onDelete: function(done) { removeTheme(t, done); } });
  });
  cssOf(t, function(css) {
    var big = q('.tm-big', body);
    var f = mini(big, t.id, css, 'automation', big.getBoundingClientRect().width || 386, { fluid: true });
    f.addEventListener('load', function() {
      var c = readCols(f, roomsList()), m = q('.tm-mode', body), cc = q('.tm-cc1', body);
      if (!c) return;
      if (m) m.textContent = lum(c.ground) < 0.2 ? 'Dark' : 'Light';
      var res = contrast(c, t.room), low = res.reduce(function(a, x) { return x.r < a.r ? x : a; }), pass = res.every(function(x) { return x.ok; });
      if (cc) cc.innerHTML = '<span class="nb-pill"><span class="nb-dot' + (pass ? '' : ' bad') + '" aria-hidden="true"></span>' + (pass ? 'Passes the contrast check' : 'Fails the contrast check') + '</span>'
        + '<span class="tm-low">lowest ' + low.r.toFixed(1) + ':1</span>';
    });
    var shots = q('.tm-shots', body);
    ['applications', 'security', 'files'].forEach(function(a) {
      var fig = el('figure', 'tm-shot', '<div class="tm-pv" inert></div><figcaption>' + esc(NAMES[a]) + '</figcaption>');
      shots.appendChild(fig);
      var pv = fig.querySelector('.tm-pv'); mini(pv, t.id, css, a, pv.getBoundingClientRect().width || 180, { fluid: true });
    });
  });
}
function useTheme(t) {
  var prev = savedId();
  UI.theme.set(t.id, function(r) {
    if (r && r.status != 'ok') { UI.toast('Couldn’t save your theme: ' + (r.msg || 'no reply')); return; }
    tryBanner(null);
    UI.toast(t.name + ' is your theme now.', { action: 'Undo', onAction: function() { UI.theme.set(prev); } });
    if (S.drawer && S.drawer.id === t.id) drawDrawer(t, S.drawer.tm);
    drawCards();
  });
}
function tryTheme(t) {
  UI.theme.tryOn(t.id, function(r) {
    if (r.status != 'ok') { UI.toast(r.msg); return; }
    tryBanner(t);
    if (S.drawer && S.drawer.id === t.id) drawDrawer(t, S.drawer.tm);
    drawCards();
  });
}
function tryBanner(t) {
  if (S.banner) { var b = S.banner; S.banner = null; b.close(); }
  if (!t) { if (S.on && S.view === 'gallery') { drawCards(); if (S.drawer) { var x = themeOf(S.drawer.id); if (x) drawDrawer(x, S.drawer.tm); } } return; }
  S.banner = UI.topBanner({ text: 'Trying ' + t.name + ' in this tab only. Nothing is saved.', actions: [
    { label: 'Stop trying', kind: 'quiet', onClick: function() { UI.theme.tryOff(); } },
    { label: 'Use ' + t.name, kind: 'secondary', onClick: function() { useTheme(t); } }] });
}
function removeTheme(t, done) {
  var list = mineList().filter(function(x) { return x.id !== t.id; });
  UI.theme.save(list, function(r) {
    if (!r || r.status != 'ok') { done('Couldn’t remove it: ' + ((r && r.msg) || 'no reply')); return; }
    done();
    if (S.drawer) S.drawer.close();
    if (UI.theme.trying && UI.theme.trying() === t.id) UI.theme.tryOff();
    UI.toast(t.name + ' removed.');
    go({ themes: true });
  });
}

// ---------- Move your look: Export and Import ----------
function exportLook() {
  S.impErr = '';
  var e = q('.tm-imperr'); if (e) e.hidden = true;
  var file = { kind: 'newbound-look', version: 1, exported: new Date().toISOString(), theme: savedId(), themes: mineList() };
  var name = String(S.who.user || 'my').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-look.nbtheme';
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function() { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  UI.toast('Exported your look as ' + name + '.');
}
var VAL = /^[A-Za-z0-9#.,%() \/-]{1,48}$/, KEY = /^[a-z0-9-]{1,32}$/, TID = /^[a-z0-9._:-]{1,64}$/;
function importErr(msg) {
  S.impErr = msg;
  var e = q('.tm-imperr');
  if (e) { e.textContent = msg; e.hidden = !msg; }
}
function importLook(file) {
  importErr('');
  if (file.size > 262144) return importErr('That file is too big to be a Newbound look. Nothing changed.');
  var r = new FileReader();
  r.onload = function() {
    var o = null;
    try { o = JSON.parse(String(r.result)); } catch (x) {}
    if (!o || o.kind !== 'newbound-look' || !Array.isArray(o.themes)) return importErr('That file isn’t a Newbound look. Nothing changed.');
    var bad = o.themes.some(function(t) {
      if (!t || !TID.test(String(t.id || '')) || (t.base !== 'graphite' && t.base !== 'half-light')) return true;
      var v = t.v && typeof t.v == 'object' ? t.v : {};
      return Object.keys(v).some(function(k) { return !KEY.test(k) || !VAL.test(String(v[k])) || /url|expression/i.test(String(v[k])); });
    });
    if (bad || o.themes.length > 50) return importErr('Its themes hold more than colors and sizes, so nothing was imported.');
    var before = { theme: savedId(), themes: mineList() };
    var incoming = o.themes.filter(function(t) { return t.id !== 'graphite' && t.id !== 'half-light'; });
    var ids = incoming.map(function(t) { return t.id; });
    var list = before.themes.filter(function(t) { return ids.indexOf(t.id) < 0; }).concat(incoming);
    if (list.length > 50) return importErr('That would make more than 50 themes of yours. Remove some first. Nothing changed.');
    UI.theme.save(list, function(res) {
      if (!res || res.status != 'ok') return importErr('Couldn’t import it: ' + ((res && res.msg) || 'no reply') + ' Nothing changed.');
      var want = String(o.theme || 'graphite'), known = want === 'graphite' || want === 'half-light' || ids.indexOf(want) > -1;
      var finish = function() {
        var t = themeOf(savedId());
        UI.toast('Imported your look: ' + (t ? t.name : 'Graphite') + '.', { action: 'Undo', onAction: function() {
          UI.theme.save(before.themes, function() { UI.theme.set(before.theme); });
        } });
        drawGallery();
      };
      if (known) UI.theme.set(want, finish); else finish();
    });
  };
  r.onerror = function() { importErr('Couldn’t read that file. Nothing changed.'); };
  r.readAsText(file);
}

// ---------- the editor: a step, Applications ▸ Themes ▸ <name> ----------
// A draft: the base it is made from, what the person picked (raw colors,
// corners, edges, shadows; only what they changed is kept), and the name.
// Built-ins are edited as copies: saving makes a theme of yours, and the
// built-in never changes (§X.17, v1.20).
var CROWS = [['ground', 'Walls', 'ground'], ['panel', 'Panels', 'panel'], ['panel2', 'Raised panels', 'panel-2'], ['line', 'Lines', 'line'],
  ['text', 'Words', 'text'], ['textDim', 'Quiet words', 'text-dim'], ['accent', 'What you can press', 'accent']];
// Half-Light's lamp and glass sliders join these groups when its effects
// come (the Half-Light effects work): {key, label, min, max, unit}. An empty
// group isn't drawn.
var LIGHT = [], GLASS = [];
function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'theme'; }
function newDraft(src, copy) {
  var own = !src.builtIn && !copy;
  var v = src.v || {};
  var d = { id: own ? src.id : null, name: own ? src.name : (src.builtIn ? 'My ' + src.name : src.name + ' copy'), from: own ? src.from : src.name,
    base: src.base, room: !!src.room, ver: own ? (src.ver || 1) : 1, saved: own, picked: {}, s: {}, dirty: false };
  CROWS.forEach(function(c) { if (/^#[0-9a-f]{6}$/i.test(v['tm-' + c[0]] || '')) d.picked[c[0]] = v['tm-' + c[0]].toLowerCase(); });
  ['edges', 'shadow', 'rc', 'rk'].forEach(function(k) { if (v['tm-' + k] != null && !isNaN(parseFloat(v['tm-' + k]))) d.s[k] = parseFloat(v['tm-' + k]); });
  return d;
}
// the base's own values, read once from a frame in that base
function baseVals(base, cb) {
  var key = 'vals:' + base;
  if (S.base[key]) return cb(S.base[key]);
  baseCss(base, function(css) {
    var box = el('div', 'tm-offscreen');
    document.body.appendChild(box);
    var f = mini(box, base, css, 'automation', 96, { W: 96, H: 64 });
    f.addEventListener('load', function() {
      var c = readCols(f, []), w = f.contentWindow, root = f.contentDocument.documentElement, cs = w.getComputedStyle(root);
      var tok = function(n) { return cs.getPropertyValue('--' + n).trim(); };
      var vals = { cols: c, line: tok('line'), lineSoft: tok('line-soft'), rc: parseFloat(tok('radius-control')) || 8, rk: parseFloat(tok('radius-card')) || 10,
        shadow: tok('shadow-popover') === 'none' ? 0 : 100 };
      box.remove();
      S.base[key] = vals;
      cb(vals);
    });
  });
}
function edgeOf(val, e, panel, text) {
  var x = parseCol(val);
  if (/^#[0-9a-f]{6}$/i.test(val)) return e <= 1 ? mix(panel, val, e) : mix(val, text, Math.min(0.5, (e - 1) * 0.35));
  if (x) return 'rgb(' + Math.round(x[0]) + ' ' + Math.round(x[1]) + ' ' + Math.round(x[2]) + ' / ' + Math.min(1, x[3] * e).toFixed(3) + ')'; /* design-ok: a see-through line, more or less so (the Edges slider) */
  return null;
}
// the draft as a theme of yours: {id, name, from, base, room, ver, saved, v}
function draftTheme(d, id) {
  var B = S.base['vals:' + d.base], b = B.cols, p = d.picked, v = {};
  var col = function(k) { return p[k] || b[k]; };
  Object.keys(p).forEach(function(k) { v['tm-' + k] = p[k]; });
  Object.keys(d.s).forEach(function(k) { v['tm-' + k] = String(d.s[k]); });
  if (p.ground) { v.ground = p.ground; if (d.base === 'graphite') v.scrim = rgba(p.ground, 0.7); } /* design-ok: the theme's --scrim, its walls at 70 % as Graphite's */
  if (p.panel) { v.panel = p.panel; v.glass = rgba(p.panel, 0.62); } /* design-ok: the theme's --glass, its panels at 62 % as Graphite's */
  if (p.panel2) { v['panel-2'] = p.panel2; v['panel-3'] = mix(p.panel2, col('text'), 0.06); }
  if (p.text) v.text = p.text;
  if (p.textDim) v['text-dim'] = p.textDim;
  var e = d.s.edges == null ? 1 : d.s.edges / 100;
  if (p.line || e !== 1) {
    var ln = p.line || B.line, soft = p.line ? mix(col('panel'), p.line, 0.6) : B.lineSoft;
    var a = edgeOf(ln, e, col('panel'), col('text')), s2 = edgeOf(soft, e, col('panel'), col('text'));
    if (a) v.line = a;
    if (s2) v['line-soft'] = s2;
  }
  if (d.room) {
    if (d.base !== 'half-light') {
      v.accent = 'var(--room)';
      v['accent-dim'] = 'color-mix(in srgb, var(--room) 72%, #000)';
      v['accent-tint'] = 'color-mix(in srgb, var(--room) 14%, transparent)';
      v['on-accent'] = '#0c0c0d'; /* design-ok: words on an app's own color, Half-Light's dark ink */
    }
  }
  else if (p.accent || d.base === 'half-light') {
    var ac = col('accent');
    v.accent = ac;
    v['accent-dim'] = mix(ac, '#000000', 0.3); /* design-ok: the accent, darker, as Graphite's own accent-dim is */
    v['accent-tint'] = rgba(ac, 0.1); /* design-ok: the theme's --accent-tint, as Graphite's */
    v['on-accent'] = ratio('#1a1408', ac) >= ratio('#ffffff', ac) ? '#1a1408' : '#ffffff'; /* design-ok: dark or white words, whichever reads better on the accent */
  }
  if (d.s.rc != null) v['radius-control'] = Math.round(d.s.rc) + 'px';
  if (d.s.rk != null) v['radius-card'] = Math.round(d.s.rk) + 'px';
  if (d.s.shadow != null) {
    var sh = Math.max(0, d.s.shadow) / 100;
    v['shadow-popover'] = sh ? '0 12px 32px rgba(0,0,0,' + Math.min(0.9, 0.6 * sh).toFixed(2) + ')' : 'none'; /* design-ok: the theme's --shadow-popover, Graphite's made stronger or weaker */
    v['shadow-drawer'] = sh ? '-18px 0 40px rgba(0,0,0,' + Math.min(0.9, 0.55 * sh).toFixed(2) + ')' : 'none'; /* design-ok: the theme's --shadow-drawer, Graphite's made stronger or weaker */
  }
  return { id: id || 'tm-draft', name: d.name, from: d.from, base: d.base, room: d.room, ver: d.ver, saved: Date.now(), v: v };
}
function openEditor(id, copy) {
  var src = themeOf(id);
  if (!src) { UI.toast('That theme isn’t on this device any more.'); go({ themes: true }); return; }
  if (S.drawer) { S.drawer.keep = true; S.drawer.close(); }
  if (S.view === 'editor' && S.d && S.d.srcId === id && S.d.copy === !!copy) return;
  var d = newDraft(src, copy || src.builtIn);
  d.srcId = id; d.copy = !!copy;
  S.view = 'editor';
  S.d = d;
  ROOT.className = 'tm tm-edw';
  ROOT.innerHTML = '';
  var wait = UI.loading(ROOT, 'Opening the editor…');
  if (HDR) { HDR.setAction(null); HDR.setPath([{ label: 'Themes', href: '#themes' }, { label: d.name }]); }
  baseVals(d.base, function() { baseCss(d.base, function() { wait.done(); if (S.d === d) drawEditor(); }); });
}
function leaveEditor() { S.d = null; go({ themes: true }); }
function drawEditor() {
  var d = S.d, B = S.base['vals:' + d.base];
  d.s0 = { rc: B.rc, rk: B.rk, edges: 100, shadow: B.shadow };
  ROOT.innerHTML = '<div class="tm-ed">'
    + '<div class="tm-pvcol"><div class="tm-pvbar"><label class="nb-label" for="tm-pva">Show it on</label><select class="nb-input" id="tm-pva">'
    + PREVIEW_APPS.map(function(a) { return '<option value="' + a + '">' + NAMES[a] + '</option>'; }).join('') + '</select></div>'
    + '<div class="tm-pvbox" inert></div><div class="tm-cc" aria-live="polite"></div></div>'
    + '<div class="tm-ctl"><div class="tm-ctlb">'
    + '<div class="nb-field"><label class="nb-label" for="tm-name">Theme name</label><input class="nb-input" id="tm-name" maxlength="64" autocomplete="off" aria-describedby="tm-from"></div>'
    + '<p class="tm-from" id="tm-from"></p>'
    + grp('start', 'Start from', '<div class="nb-field"><label class="nb-label" for="tm-sf">Start again from</label><select class="nb-input" id="tm-sf">'
        + [themeOf('graphite'), themeOf('half-light')].concat(mineList()).map(function(t) { return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>'; }).join('')
        + '</select></div><p class="tm-note">Your changes here start over from that theme. The name stays.</p>', false)
    + grp('colors', 'Colors', '<div class="tm-crows"></div>', true)
    + (LIGHT.length ? grp('light', 'Light', '', false) : '') + (GLASS.length ? grp('glass', 'Glass', '', false) : '')
    + grp('shape', 'Shape', slider('rc', 'Corners on controls', 0, 16, ' px') + slider('rk', 'Corners on panels', 0, 24, ' px'), false)
    + grp('edges', 'Edges and shadows', slider('edges', 'Edges', 0, 200, ' %') + slider('shadow', 'Shadows', 0, 200, ' %'), false)
    + '</div><div class="tm-why"><span class="tm-whyt" id="tm-why"></span></div>'
    + '<div class="nb-foot"><button type="button" class="nb-btn secondary tm-cancel">Cancel</button><button type="button" class="nb-btn main tm-save" aria-describedby="tm-why"></button></div>'
    + '</div></div>';
  var name = q('#tm-name');
  name.value = d.name;
  name.addEventListener('input', function() { d.name = name.value; d.dirty = true; if (HDR) HDR.setPath([{ label: 'Themes', href: '#themes' }, { label: d.name.trim() || 'Untitled' }]); upd(); });
  q('#tm-pva').addEventListener('change', function() { drawPreview(); });
  q('#tm-sf').value = d.srcId;
  q('#tm-sf').addEventListener('change', function(e) {
    var t = themeOf(e.target.value);
    if (!t) return;
    var keep = { id: d.id, name: d.name, saved: d.saved, ver: d.ver, srcId: d.srcId, copy: d.copy };
    var nd = newDraft(t, true);
    nd.id = keep.id; nd.name = keep.name; nd.saved = keep.saved; nd.ver = keep.ver; nd.srcId = keep.srcId; nd.copy = keep.copy; nd.dirty = true;
    nd.from = d.saved ? d.from : t.name;
    S.d = nd;
    baseVals(nd.base, function() { baseCss(nd.base, function() { drawEditor(); q('#tm-sf').value = t.id; }); });
  });
  ROOT.querySelectorAll('.tm-gh').forEach(function(b) {
    b.addEventListener('click', function() {
      var g = b.parentNode, open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      g.classList.toggle('closed', !open);
      b.querySelector('img').src = ICONS + (open ? 'chevron-up.svg' : 'chevron-down.svg');
    });
  });
  ROOT.querySelectorAll('input[type=range][data-sl]').forEach(function(r) {
    var k = r.dataset.sl;
    r.value = d.s[k] != null ? d.s[k] : d.s0[k];
    slOut(r);
    r.addEventListener('input', function() { d.s[k] = +r.value; d.dirty = true; slOut(r); upd(); });
  });
  q('.tm-cancel').addEventListener('click', leaveEditor);
  q('.tm-save').addEventListener('click', saveDraft);
  drawRows();
  drawPreview();
}
function grp(key, label, body, open) {
  return '<div class="tm-grp' + (open ? '' : ' closed') + '"><button type="button" class="tm-gh" aria-expanded="' + !!open + '" aria-controls="tm-g-' + key + '"><span class="nb-mlabel">' + esc(label) + '</span>'
    + '<img src="' + ICONS + (open ? 'chevron-up.svg' : 'chevron-down.svg') + '" alt=""></button><div class="tm-gb" id="tm-g-' + key + '">' + body + '</div></div>';
}
var UNITS = {};
function slider(key, label, min, max, unit, cls) {
  UNITS[key] = unit || '';
  return '<div class="tm-sl"><label for="tm-sl-' + esc(key) + '">' + esc(label) + '</label><output for="tm-sl-' + esc(key) + '" id="tm-o-' + esc(key) + '"></output>'
    + '<input type="range" id="tm-sl-' + esc(key) + '" class="' + (cls || '') + '" data-sl="' + esc(key) + '" min="' + min + '" max="' + max + '" step="1"></div>';
}
function slOut(r) {
  var o = q('#tm-o-' + r.dataset.sl.replace(/\./g, '\\.'));
  if (o) o.textContent = r.value + (UNITS[r.dataset.sl] || '');
  r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min) * 100).toFixed(1) + '%');
}
// the color rows: a swatch, the name and the value; a row opens Hue,
// Saturation and Lightness under it
function drawRows() {
  var d = S.d, B = S.base['vals:' + d.base], box = q('.tm-crows');
  if (!box) return;
  var open = d.openRow;
  box.innerHTML = '';
  CROWS.forEach(function(c) {
    if (c[0] === 'accent') {
      var sw = UI.sw({ label: 'Each app’s own color', on: d.room, row: true, onChange: function(on) { d.room = on; d.dirty = true; drawRows(); upd(); } });
      box.appendChild(sw);
      if (d.room) return;
    }
    var val = d.picked[c[0]] || B.cols[c[0]];
    var row = el('button', 'tm-crow');
    row.type = 'button';
    row.setAttribute('aria-expanded', open === c[0] ? 'true' : 'false');
    row.dataset.k = c[0];
    row.innerHTML = '<span class="tm-sw" style="background:' + esc(val) + '"></span><span class="tm-ct">' + esc(c[1]) + '</span><span class="tm-hex">' + esc(val) + '</span>';
    row.addEventListener('click', function() { d.openRow = d.openRow === c[0] ? null : c[0]; drawRows(); var r = q('.tm-crow[data-k="' + c[0] + '"]'); if (r) r.focus(); });
    box.appendChild(row);
    if (open === c[0]) {
      var hsl = h2hsl(val), ed = el('div', 'tm-cedit');
      ed.innerHTML = slider('c.0', 'Hue', 0, 360, '°', 'tm-hue') + slider('c.1', 'Saturation', 0, 100, ' %') + slider('c.2', 'Lightness', 0, 100, ' %');
      box.appendChild(ed);
      ed.querySelectorAll('input[type=range]').forEach(function(r, i) {
        r.value = hsl[i];
        slOut(r);
        r.addEventListener('input', function() {
          var h = h2hsl(d.picked[c[0]] || B.cols[c[0]]);
          h[i] = +r.value;
          // keep the other two where the sliders are (rounding would drift them)
          ed.querySelectorAll('input[type=range]').forEach(function(o, j) { h[j] = +o.value; });
          d.picked[c[0]] = hsl2h(h);
          d.dirty = true;
          slOut(r);
          row.querySelector('.tm-sw').style.background = d.picked[c[0]];
          row.querySelector('.tm-hex').textContent = d.picked[c[0]];
          upd();
        });
      });
    }
  });
}
var PVW = 1200, PVH = 720;
function drawPreview() {
  var d = S.d, box = q('.tm-pvbox');
  if (!box || !d) return;
  var app = q('#tm-pva').value, w = Math.max(200, q('.tm-pvcol').clientWidth - 50);
  var f = mini(box, 'tm-draft', UI.theme.cssWith(draftTheme(d), S.base[d.base]), app, w, { W: PVW, H: PVH });
  S.frame = f;
  f.addEventListener('load', function() { upd(true); });
}
function fitPreview() {
  var box = q('.tm-pvbox'), f = S.frame;
  if (!box || !f) return;
  var w = Math.max(200, q('.tm-pvcol').clientWidth - 50), s = w / PVW;
  box.style.width = Math.round(w) + 'px';
  box.style.height = Math.round(PVH * s) + 'px';
  f.style.transform = 'scale(' + s.toFixed(4) + ')';
  var cc = q('.tm-cc'); if (cc) cc.style.width = Math.round(w + 2) + 'px';
}
// after each change: the preview's css, the contrast check, Save and its why
var UPD = 0;
function upd(now) {
  if (!now) { if (UPD) return; UPD = setTimeout(function() { UPD = 0; upd(true); }, 30); return; }
  var d = S.d;
  if (!d || !S.frame) return;
  frameCss(S.frame, UI.theme.cssWith(draftTheme(d), S.base[d.base]));
  fitPreview();
  var c = readCols(S.frame, roomsList());
  if (!c) return;
  var res = contrast(c, d.room), bad = res.filter(function(x) { return !x.ok; });
  d.bad = bad;
  d.cols = c;
  var cc = q('.tm-cc');
  cc.innerHTML = '<div class="tm-cch"><h3 class="nb-mlabel">Contrast</h3>' + UI.info({ name: 'Contrast check',
      text: 'Words need 4.5:1 against what’s behind them (WCAG 2.2 AA). Save waits until every pair passes, so a theme people can’t read is never saved.',
      details: [{ title: 'Rule', value: 'WCAG 2.2 1.4.3, 4.5:1' }] }) + '<span class="tm-ccn">' + (res.length - bad.length) + ' of ' + res.length + ' pass</span></div>'
    + res.map(function(x) { return '<div class="tm-ccr"><span class="tm-pr">' + esc(x.name + (x.lowest ? ' (lowest: ' + x.lowest + ')' : '')) + '</span><span class="tm-v">' + x.r.toFixed(1) + ':1</span>'
      + '<span class="nb-pill"><span class="nb-dot' + (x.ok ? '' : ' bad') + '" aria-hidden="true"></span>' + (x.ok ? 'OK' : 'Failed') + '</span></div>'; }).join('')
    + (bad.length ? '<div class="tm-fix"><span class="nb-help nb-err">' + esc(bad[0].name) + ' is ' + bad[0].r.toFixed(1) + ':1. Words need 4.5:1.</span><button type="button" class="nb-btn secondary tm-fixb">Fix contrast</button></div>' : '');
  var fb = q('.tm-fixb');
  if (fb) fb.addEventListener('click', fixContrast);
  var named = d.name.trim().length > 0;
  var save = q('.tm-save'), why = q('#tm-why');
  save.textContent = d.saved ? 'Save' : 'Save as new theme';
  save.disabled = !!bad.length || !named;
  why.className = 'tm-whyt' + (bad.length || !named ? ' tm-err' : '');
  why.textContent = !named ? 'Give it a name first.'
    : bad.length ? 'Fix contrast first: ' + bad.length + (bad.length > 1 ? ' pairs are' : ' pair is') + ' under 4.5:1.'
    : 'Saved only for you, in your own record on this Newbound.';
  var from = q('#tm-from');
  if (from) from.textContent = d.saved ? 'Made from ' + d.from + '.' : 'A copy of ' + d.from + '. ' + d.from + ' itself never changes.';
}
// Fix contrast: move only the failing colors (words, quiet words, what you
// can press) brighter on a dark theme, darker on a light one, until they pass
function fixContrast() {
  var d = S.d, c = d.cols, before = JSON.parse(JSON.stringify(d.picked)), moved = [];
  if (!c) return;
  var dark = lum(c.ground) < 0.2;
  (d.bad || []).forEach(function(x) {
    if (x.key === 'onAccent' || (x.key === 'accent' && d.room) || moved.indexOf(x.key) > -1) return;
    var key = x.key, hsl = h2hsl(d.picked[key] || c[key]);
    var bgs = PAIRS.filter(function(p) { return p[1] === key; }).map(function(p) { return c[p[2]]; });
    for (var i = 0; i < 100; i++) {
      var hex = hsl2h(hsl);
      if (bgs.every(function(b) { return ratio(hex, b) >= 4.6; })) break;
      hsl[2] = Math.max(0, Math.min(100, hsl[2] + (dark ? 1 : -1)));
    }
    d.picked[key] = hsl2h(hsl);
    moved.push(key);
  });
  d.dirty = true;
  drawRows();
  upd(true);
  var nm = moved.map(function(k) { return CROWS.filter(function(r) { return r[0] === k; })[0][1].toLowerCase(); });
  UI.toast(nm.length ? 'Contrast fixed: ' + nm.join(' and ') + ' ' + (nm.length > 1 ? 'are' : 'is') + ' ' + (dark ? 'brighter' : 'darker') + ' now.'
    : 'Nothing here can be moved: turn off Each app’s own color, or change the colors behind it.',
    nm.length ? { action: 'Undo', onAction: function() { if (S.d === d) { d.picked = before; drawRows(); upd(true); } } } : {});
}
function saveDraft() {
  var d = S.d;
  if (!d || (d.bad && d.bad.length) || !d.name.trim()) return;
  var list = mineList();
  var id = d.id || (function() {
    var base = slug(d.name), x;
    do { x = base + '-' + Math.random().toString(36).slice(2, 6); } while (list.some(function(t) { return t.id === x; }));
    return x;
  })();
  var t = draftTheme(d, id);
  t.name = d.name.trim();
  if (d.saved) t.ver = (d.ver || 1) + 1;
  var i = list.map(function(x) { return x.id; }).indexOf(id);
  if (i > -1) list[i] = t; else list.push(t);
  var btn = q('.tm-save');
  btn.disabled = true;
  btn.textContent = 'Saving…';
  UI.theme.save(list, function(r) {
    if (!r || r.status != 'ok') {
      btn.disabled = false;
      upd(true);
      var why = q('#tm-why');
      if (why) { why.className = 'tm-whyt tm-err'; why.textContent = 'Couldn’t save it: ' + ((r && r.msg) || 'no reply'); }
      return;
    }
    S.d = null;
    UI.toast(t.name + ' saved.', { action: 'View', onAction: function() { go({ themes: true, theme: id }); } });
    go({ themes: true });
  });
}

me.ready = function() { UI = document.body.ui; };
