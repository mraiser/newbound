var me = this;
var ME = document.getElementById(me.UUID);

// The login check rides app.ui: the page names who may use it ("needs":
// ["admin"] in index.html), and app.ui sends nobody to the sign-in page and
// someone without the group to the No access page (APP-4).

me.uiReady = function(ui) {
  // kit v1: an older Newbound's app.ui lacks the parts this page uses
  if (!(ui.version >= 4)) { ME.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
  me.ui = ui;
  // Applications home: every panel (⚙, ?, the bell, Details) opens over the apps
  ui.panelsOver = true;
  ME.querySelector('.wrap').style.display = 'flex'; // a column: the header, then the scrolling page
  // Settings' own "Show help" became Show details (§X.13): its old key goes,
  // like the kit's old per-app keys
  try { window.localStorage.removeItem('app-settings-showhelp'); } catch (e) {}
  // After the connection bar's "Back online." (app:header, §X.19) the page
  // loads again, for whatever it missed.
  document.addEventListener('nb-refresh', function() { location.reload(); });
  // ⚙ in the header opens Settings, and closes it when it's open
  ME.addEventListener('nb-header-settings', function() { me.toggleSettings(); });
  // the page's address (§X.15): #settings opens Settings. ? and #help are
  // the kit's help panel (ui.help), with Applications' guide.
  ui.route(function(a) {
    if (a.themes) me.openThemes(a); else me.closeThemes();
    if (a.settings) { if (!me.ssDrawer) { if (me.list) me.openSettings(); else me.settingsWanted = true; } }
    else if (me.ssDrawer && !a['settings-alerts']) me.closeSettings();
  });
  // Themes is a step under Applications: the title (and ‹ on phones) goes
  // back to the gallery, the page action is Themes' (New theme)
  ME.addEventListener('nb-header-title', function() { if (me.themes && me.themes.isOpen()) ui.go({}); });
  ME.addEventListener('nb-header-action', function() { if (me.themes && me.themes.isOpen()) me.themes.action(); });
  ME.addEventListener('nb-header-step', function(e) { if (me.themes && me.themes.isOpen()) me.themes.headerStep(e.detail && e.detail.index); });
  me.loadApps();
};

// --- Applications ▸ Themes (DESIGN.md §X.17, v1.18) ---
// #themes (and #themes&theme=<id>, #themes&edit=<id>) shows app.themes in
// place of the gallery, a step under Applications; leaving it shows the
// gallery again. The control is mounted once, on the first visit.
me.themes = null;
me.openThemes = function(a) {
  var box = ME.querySelector('.apps-themes'), col = ME.querySelector('.apps-col'), main = ME.querySelector('.apps-main');
  col.hidden = true;
  box.hidden = false;
  main.classList.toggle('apps-ed', !!a.edit);
  if (me.themes) { me.themes.show(a); return; }
  if (me.themesWaiting) { me.themesWaiting = a; return; }
  me.themesWaiting = a;
  installControl(box, 'app', 'themes', function(api) {
    me.themes = api;
    api.attach({ header: ME.querySelector('.apps-hdr').api });
    me.themesWaiting = null;
    if (parseAddress(location.hash).themes) api.show(parseAddress(location.hash)); else me.closeThemes();
  }, {});
};
me.closeThemes = function() {
  var box = ME.querySelector('.apps-themes');
  if (!box || box.hidden) return;
  if (me.themes) me.themes.hide();
  box.hidden = true;
  ME.querySelector('.apps-col').hidden = false;
  ME.querySelector('.apps-main').classList.remove('apps-ed');
};
function parseAddress(h) {
  var o = {};
  String(h || '').replace(/^#/, '').split('&').forEach(function(p) {
    if (!p) return;
    var i = p.indexOf('='), k = i < 0 ? p : p.substring(0, i);
    try { o[decodeURIComponent(k)] = i < 0 ? true : decodeURIComponent(p.substring(i + 1)); } catch (x) {}
  });
  return o;
}


// --- Applications home (DESIGN.md §X.5, Applications home) ---
// Full width, 24 px from each edge, in three sections: Your apps (installed
// here and on), Not active (installed here, off) and Offered by your peers
// (on a connected peer, not here). Each folds with a click on its label and
// shows its count; an empty one doesn't show. Your apps is the page's
// heading (HL-Design half-light.html); its tiles fill each row, 200 px tall,
// with room under each for its status pill (statusPills). The other two draw
// their apps as rows: icon, name, a second line and Turn on or Install. Tiles move within their
// section: drag (on touch: hold, then drag), Alt+arrow keys, Esc cancels,
// Sort A to Z puts the section back in order. A tile's ⋯, a right-click, a
// long press, Shift+F10 or the menu key open its menu (the kit's card menu):
// Open, Details, Move to start, Move to end, Change icon…, Room color…
// (Half-Light only), then Turn on, Turn off or Install. The order, the folds,
// your icons and your room colors are yours alone, on this Newbound, in your
// runtime record (app.ui's ui.home: app.app.home, set_home). Panels (⚙, ?,
// the bell, Details) open over the tiles, never beside them (ui.panelsOver).
var SECS = ['mine', 'off', 'peers'];
me.tiles = {};      // app id → its tile (.appcard-wrap)
function secOf(o) { return o.remote ? 'peers' : o.active ? 'mine' : 'off'; }
function secEl(sec) { return ME.querySelector('.apps-sec[data-sec="' + sec + '"]'); }
// a section's head: its fold button, count and Sort A to Z (Your apps': the page heading's)
function headOf(sec) { return sec === 'mine' ? ME.querySelector('.apps-top') : secEl(sec); }
function gridOf(sec) { return secEl(sec).querySelector('.applist'); }
function idsIn(sec) { return [].map.call(gridOf(sec).children, function(c) { return c.getAttribute('data-id'); }); }
function nameOf(id) { var o = me.tiles[id] && me.tiles[id].DATA; return o ? String(o.name || id) : id; }
function azIds(sec) { return idsIn(sec).slice().sort(function(a, b) { return nameOf(a).localeCompare(nameOf(b)); }); }

me.loadApps = function() {
  var ui = me.ui, spot = ME.querySelector('.apps-state');
  var wait = ui.loading(spot, 'Loading apps…');
  ui.panelsOver = true;
  ui.home.get(function() {
    send_apps(function(result) {
      wait.done();
      if (result.status != 'ok' && String(result.msg || '').indexOf("UNAUTHORIZED") != -1) {
        window.location.href = '../app/login.html';
        return;
      }
      if (result.status != "ok") {
        ui.state(spot, { kind: 'error', text: 'Couldn’t load your apps.',
          help: 'Something went wrong on this device. Try again; if it keeps happening, the details help.',
          details: [{ title: 'Command', value: 'app.apps' }, { title: 'Answer', value: String(result.msg || 'no reply') },
                    { title: 'Time', value: ui.when ? ui.when(Date.now()) : new Date().toString() }] });
        return;
      }
      me.list = result.data;
      me.list.sort((a, b) => (a.name > b.name) ? 1 : -1);
      me.list.forEach(addTile);
      drawSections();
      statusPills();
      if (me.settingsWanted) { me.settingsWanted = false; me.openSettings(); }
      json('../peer/peers', null, function(result) {
        for (var i in result.data) {
          var p = result.data[i];
          if (p.id) me.peerNames[p.id] = p.name || p.displayname || p.id;
          if (p.connected) addRemoteApps(p);
        }
      });
    });
  });
};

// A tile in its section, at its place in the person's order (new apps go
// after the ones they placed, by name).
function addTile(o) {
  var el = document.createElement('div');
  el.className = 'appcard-wrap appcard_' + o.id + (o.remote ? ' appcard-wrap-remote' : '');
  // Not active and Offered by your peers draw their apps as rows, with a
  // second line: the app's subtitle, or which peers offer it
  o.row = secOf(o) !== 'mine';
  if (o.row) o.sub = o.remote ? fromWords(o) : String(o.subtitle || '');
  el.setAttribute('role', 'listitem');
  el.setAttribute('data-id', o.id);
  me.tiles[o.id] = el;
  var sec = secOf(o), grid = gridOf(sec), order = ((me.ui.home.now().order || {})[sec]) || [];
  var at = order.indexOf(o.id), before = null;
  if (at > -1) {
    for (var i = at + 1; i < order.length && !before; i++) if (me.tiles[order[i]] && me.tiles[order[i]].parentNode === grid) before = me.tiles[order[i]];
    if (!before) before = [].filter.call(grid.children, function(c) { return order.indexOf(c.getAttribute('data-id')) < 0; })[0] || null;
  }
  else before = [].filter.call(grid.children, function(c) { var id = c.getAttribute('data-id'); return order.indexOf(id) < 0 && nameOf(id).localeCompare(String(o.name || o.id)) > 0; })[0] || null;
  grid.insertBefore(el, before);
  installControl(el, "app", "appcard", function(api) { drawRoom(o.id); drawPill(o.id); }, o);
}
// "From Workshop Pi", "From Kitchen Pi + 1": the peers that offer an app
me.peerNames = {};
function fromWords(o) {
  var p = o.peers || [], n = p.length ? String(me.peerNames[p[0]] || p[0]) : '';
  return n ? 'From ' + n + (p.length > 1 ? ' + ' + (p.length - 1) : '') : '';
}

function addRemoteApps(p) {
  send_apps(function(result) {
    for (var j in result.data) {
      var papp = result.data[j];
      if (!me.tiles[papp.id]) {
        papp.active = false;
        papp.remote = true;
        papp.peers = [p.id];
        me.list.push(papp);
        addTile(papp);
      } else {
        var el = me.tiles[papp.id];
        if (el.DATA && el.DATA.remote) {
          if (!el.DATA.peers) el.DATA.peers = [];
          el.DATA.peers.push(p.id);
          el.DATA.sub = fromWords(el.DATA);
          var sub = el.querySelector('.appcard-sub');
          if (sub) sub.textContent = el.DATA.sub;
        }
      }
    }
    drawSections();
  }, p.id);
}

// counts, folds, the empty ones out, Sort A to Z only when the order isn't
function drawSections() {
  var home = me.ui.home.now();
  SECS.forEach(function(sec) {
    var s = secEl(sec), h = headOf(sec), n = gridOf(sec).children.length, folded = !!(home.folds || {})[sec];
    s.hidden = !n;
    var cnt = h.querySelector('.apps-n');
    if (cnt) cnt.textContent = n;
    var b = h.querySelector('.apps-fold');
    b.setAttribute('aria-expanded', folded ? 'false' : 'true');
    h.classList.toggle('apps-folded', folded);
    gridOf(sec).hidden = folded;
    var ids = idsIn(sec);
    h.querySelector('.apps-az').hidden = folded || n < 2 || JSON.stringify(ids) === JSON.stringify(azIds(sec));
  });
}
SECS.forEach(function(sec) {
  var s = headOf(sec);
  s.querySelector('.apps-fold').addEventListener('click', function() {
    var folds = me.ui.home.now().folds || {};
    folds[sec] = !folds[sec];
    // at once on the page; saved for the person
    s.classList.toggle('apps-folded', folds[sec]);
    gridOf(sec).hidden = folds[sec];
    this.setAttribute('aria-expanded', folds[sec] ? 'false' : 'true');
    me.ui.home.save('folds', folds, function(r) { if (r.status != 'ok') me.ui.toast('Couldn’t save that: ' + (r.msg || 'no reply')); drawSections(); });
  });
  s.querySelector('.apps-az').addEventListener('click', function() {
    var ids = azIds(sec);
    ids.forEach(function(id) { gridOf(sec).appendChild(me.tiles[id]); });
    saveOrder(sec, (nameOf(ids[0]) ? 'Sorted A to Z.' : ''));
    var f = s.querySelector('.apps-fold'); if (f) f.focus();
  });
});
function saveOrder(sec, words) {
  var order = me.ui.home.now().order || {};
  order[sec] = idsIn(sec);
  drawSections();
  me.ui.home.save('order', order, function(r) {
    if (r.status != 'ok') me.ui.toast('Couldn’t save the order: ' + (r.msg || 'no reply'));
    else if (words) me.ui.announce(words);
  });
}
// After a tile moves: its new place, read out
function placeWords(id) {
  var el = me.tiles[id], g = el.parentNode;
  return nameOf(id) + ', place ' + ([].indexOf.call(g.children, el) + 1) + ' of ' + g.children.length;
}
function moveTile(id, where) {
  var el = me.tiles[id], g = el.parentNode, sec = el.closest('.apps-sec').getAttribute('data-sec');
  if (where === 'start') g.insertBefore(el, g.firstElementChild);
  else if (where === 'end') g.appendChild(el);
  else if (where === 'left' && el.previousElementSibling) g.insertBefore(el, el.previousElementSibling);
  else if (where === 'right' && el.nextElementSibling) g.insertBefore(el, el.nextElementSibling.nextElementSibling);
  else return;
  saveOrder(sec, placeWords(id));
}

// ---------- drag to move, within a section ----------
// Mouse: move 6 px. Touch: hold 350 ms, then drag. Esc cancels. The browser's
// own link and picture dragging is off, so the tile moves, not a link.
var DR = null;
ME.addEventListener('dragstart', function(e) { if (e.target.closest && e.target.closest('.appcard-wrap')) e.preventDefault(); });
ME.addEventListener('pointerdown', function(e) {
  var c = e.target.closest && e.target.closest('.applist > .appcard-wrap');
  if (!c || e.button > 0 || e.target.closest('.maximize-app-icon, .appcard-act')) return;
  if (e.pointerType === 'mouse') e.preventDefault();   // no text selection, no native drag
  DR = { c: c, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
  if (DR.touch) DR.timer = setTimeout(function() { if (DR && !DR.on) lift(); }, 350);
});
function lift() {
  var c = DR.c, r = c.getBoundingClientRect(), g = c.cloneNode(true);
  g.classList.add('apps-ghost');
  g.removeAttribute('data-id');
  g.removeAttribute('id');
  g.setAttribute('aria-hidden', 'true');
  g.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
  document.body.appendChild(g);
  c.classList.add('apps-slot');
  DR.on = true; DR.g = g; DR.ox = DR.x - r.left; DR.oy = DR.y - r.top; DR.gx = r.left; DR.gy = r.top;
  DR.grid = c.parentNode; DR.sec = c.closest('.apps-sec').getAttribute('data-sec');
  DR.start = [].indexOf.call(DR.grid.children, c);
  document.body.classList.add('apps-dragging');
  if (navigator.vibrate && DR.touch) try { navigator.vibrate(8); } catch (x) {}
  requestAnimationFrame(frame);
}
// the place under the pointer: the tile there, with half a gap of slack
function place(D) {
  var kids = [].slice.call(D.grid.children), to = -1;
  for (var i = 0; i < kids.length; i++) {
    var q = kids[i].getBoundingClientRect();
    if (D.px >= q.left - 12 && D.px <= q.right + 12 && D.py >= q.top - 12 && D.py <= q.bottom + 12) { to = i; break; }
  }
  var from = kids.indexOf(D.c);
  if (to < 0 || to === from) return;
  var old = snap(D.grid);
  D.grid.insertBefore(D.c, to > from ? kids[to].nextSibling : kids[to]);
  glide(D.grid, old);
}
function snap(grid) { var m = new Map(); [].forEach.call(grid.children, function(k) { m.set(k, k.getBoundingClientRect()); }); return m; }
// the others glide to their new places
function glide(grid, old) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  [].forEach.call(grid.children, function(k) {
    if (DR && k === DR.c) return;
    var a = old.get(k), b = k.getBoundingClientRect();
    if (a && k.animate && (Math.abs(a.left - b.left) > .5 || Math.abs(a.top - b.top) > .5))
      k.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });
  });
}
function frame() {
  if (!DR || !DR.on) return;
  DR.gx += (DR.px - DR.ox - DR.gx) * .55;
  DR.gy += (DR.py - DR.oy - DR.gy) * .55;
  DR.g.style.transform = 'translate3d(' + (DR.gx - parseFloat(DR.g.style.left)).toFixed(1) + 'px,' + (DR.gy - parseFloat(DR.g.style.top)).toFixed(1) + 'px,0) scale(1.05)';
  place(DR);
  // near the page's top or bottom edge: scroll it
  var main = ME.querySelector('.apps-main'), b = main.getBoundingClientRect();
  if (DR.py < b.top + 48) main.scrollTop -= 8; else if (DR.py > b.bottom - 48) main.scrollTop += 8;
  requestAnimationFrame(frame);
}
document.addEventListener('pointermove', function(e) {
  if (!DR) return;
  DR.px = e.clientX; DR.py = e.clientY;
  var dx = e.clientX - DR.x, dy = e.clientY - DR.y;
  if (!DR.on) {
    if (DR.touch) { if (Math.hypot(dx, dy) > 8) { clearTimeout(DR.timer); DR = null; } return; }
    if (Math.hypot(dx, dy) < 6) return;
    lift();
  }
  if (Math.hypot(dx, dy) > 8) DR.moved = true;
  e.preventDefault();
}, { passive: false });
document.addEventListener('touchmove', function(e) { if (DR && DR.on) e.preventDefault(); }, { passive: false });
function drop(cancel) {
  if (!DR) return;
  clearTimeout(DR.timer);
  var d = DR;
  DR = null;
  if (!d.on) return;
  if (cancel) { var old = snap(d.grid); d.grid.removeChild(d.c); d.grid.insertBefore(d.c, d.grid.children[d.start] || null); glide(d.grid, old); }
  d.g.remove();
  d.c.classList.remove('apps-slot');
  document.body.classList.remove('apps-dragging');
  // the click that ends a drag doesn't open the app
  d.c.setAttribute('data-dragged', '1');
  setTimeout(function() { d.c.removeAttribute('data-dragged'); }, 60);
  // a hold let go without moving (touch): a long press, the tile's menu
  // (after the tap's own click, which would close it again)
  if (!cancel && d.touch && !d.moved) { setTimeout(function() { d.c.dispatchEvent(new CustomEvent('apps-tile-menu', { bubbles: true })); }, 120); return; }
  if (!cancel && [].indexOf.call(d.grid.children, d.c) !== d.start) saveOrder(d.sec, placeWords(d.c.getAttribute('data-id')));
  else if (cancel) me.ui.announce(nameOf(d.c.getAttribute('data-id')) + ' stays where it was.');
}
document.addEventListener('pointerup', function() { drop(false); });
document.addEventListener('pointercancel', function() { drop(true); });
ME.addEventListener('click', function(e) {
  var c = e.target.closest && e.target.closest('.appcard-wrap[data-dragged]');
  if (c) { e.preventDefault(); e.stopPropagation(); }
}, true);
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && DR && DR.on) { e.preventDefault(); e.stopPropagation(); drop(true); return; }
  // Alt+← → moves the tile the keyboard is on
  if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  var c = document.activeElement && document.activeElement.closest && document.activeElement.closest('.applist > .appcard-wrap');
  if (!c || !ME.contains(c)) return;
  e.preventDefault();
  var id = c.getAttribute('data-id'), f = document.activeElement;
  moveTile(id, e.key === 'ArrowLeft' ? 'left' : 'right');
  if (f && f.focus) f.focus();
}, true);

// ---------- a tile's menu ----------
// The kit's card menu (ui.rowMenu), from ⋯ or as a shortcut: right-click,
// a long press, Shift+F10, the menu key (app.appcard sends apps-tile-menu).
// A row (Not active, Offered by your peers) has no ⋯: its menu opens under
// the row, at its end, and Escape goes back to its name's link.
function halfLight() {
  var t = me.ui.theme, id = t.current();
  return (t.base ? t.base(id) : id) === 'half-light';
}
ME.addEventListener('apps-tile-menu', function(e) {
  var el = e.target.closest('.appcard-wrap'), o = el && el.DATA, btn = el && el.querySelector('.maximize-app-icon');
  if (btn && o && o.row) btn = el.querySelector('.appcard-open') || btn;
  if (!o || !btn) return;
  var items = [];
  if (o.active) items.push({ label: 'Open', onClick: function() { location.href = '../' + o.id + '/index.html'; } });
  items.push({ label: 'Details', onClick: function() { if (el.api && el.api.details) el.api.details(); } });
  if (el.parentNode.children.length > 1) {
    items.push({ label: 'Move to start', onClick: function() { moveTile(o.id, 'start'); } });
    items.push({ label: 'Move to end', onClick: function() { moveTile(o.id, 'end'); } });
  }
  if (!o.remote) items.push({ label: 'Change icon…', onClick: function() { if (el.api && el.api.details) el.api.details({ changeIcon: true }); } });
  if (!o.remote && halfLight()) items.push({ label: 'Room color…', onClick: function() { roomColor(o, btn); } });
  if (o.remote) items.push({ label: 'Install', onClick: function() { if (el.api && el.api.details) el.api.details({ install: true }); } });
  else if (o.active) { if (o.id !== 'app') items.push({ label: 'Turn off', onClick: function() { turnOff(o); } }); }
  else items.push({ label: 'Turn on', onClick: function() { turnOn(o); } });
  var had = btn.hasAttribute('aria-haspopup');
  me.ui.rowMenu(btn, items);
  if (!o.row) return;
  // a row's link opens the app's Details, not a menu
  if (!had) btn.removeAttribute('aria-haspopup');
  // the kit puts the menu at the end of the narrow link; a row's end is its
  // right edge (on phones the menu is a sheet and keeps its place)
  var m = document.querySelector('.nb-tmenu');
  if (m && m.style.top) {
    var r = el.getBoundingClientRect(), h = m.offsetHeight, top = r.bottom + 4;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
    m.style.top = Math.round(top) + 'px';
    m.style.right = Math.round(document.documentElement.clientWidth - r.right) + 'px';
  }
});
// a row's Turn on or Install (app.appcard sends apps-tile-act): Install goes
// through Details, as the menu's does (what it installs, Made by others)
ME.addEventListener('apps-tile-act', function(e) {
  var el = e.target.closest('.appcard-wrap'), o = el && el.DATA, b = el && el.querySelector('.appcard-act');
  if (!o) return;
  if (o.remote) { if (el.api && el.api.details) el.api.details({ install: true }); return; }
  if (b) { b.disabled = true; b.textContent = 'Turning on…'; }
  turnOn(o, function() { if (b) { b.disabled = false; b.textContent = 'Turn on'; } });
});
function turnOff(o) {
  me.ui.appTurnOff(o.id, function(msg) {
    if (msg) me.ui.toast('Couldn’t turn ' + o.name + ' off: ' + msg);
    else window.location.reload();
  });
}
function turnOn(o, failed) {
  failed = failed || function() {};
  json('../app/settings', 'settings={}', function(result) {
    if (result.status != 'ok') { me.ui.toast('Couldn’t turn ' + o.name + ' on: ' + (result.msg || 'no reply')); failed(); return; }
    var apps = result.data.apps ? result.data.apps + ',' + o.id : o.id;
    json('../app/settings', 'settings=' + encodeURIComponent(JSON.stringify({ apps: apps })), function(r) {
      if (r.status != 'ok') { me.ui.toast('Couldn’t turn ' + o.name + ' on: ' + (r.msg || 'no reply')); failed(); }
      else window.location.reload();
    });
  });
}
// Room color… (Half-Light): twelve colors and Automatic, the app's own
var ROOM_COLORS = ['#56a3d9', '#6fb0e8', '#a78bda', '#d96ba0', '#e2725b', '#e5533d', '#f4c430', '#83bc00', '#38ef7d', '#4b8c2a', '#c9bcae', '#d8dee6']; /* design-ok: the colors a person may pick for an app's room (the icon kit's app inks) */
function roomColor(o, btn) {
  var ui = me.ui, mine = (ui.home.now().rooms || {})[o.id] || '';
  var body = document.createElement('div');
  body.className = 'apps-room';
  body.innerHTML = '<p class="apps-room-l">' + escT(o.name) + ' lights up in it, only for you. Graphite has no rooms.</p><div class="apps-room-grid" role="radiogroup" aria-label="' + escT(o.name) + '’s room color"></div>'
    + '<button type="button" class="nb-btn quiet apps-room-auto" role="radio" aria-checked="' + !mine + '"><span class="apps-room-sw apps-room-a"></span><span>Automatic, from its icon</span></button>';
  var grid = body.querySelector('.apps-room-grid');
  ROOM_COLORS.forEach(function(c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'apps-room-sw';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(mine === c));
    b.setAttribute('aria-label', c);
    b.title = c;
    b.style.setProperty('--sw', c);
    grid.appendChild(b);
  });
  ui.room.auto(o, function(c) { var a = body.querySelector('.apps-room-a'); if (a) a.style.setProperty('--sw', c || 'var(--room)'); });
  var p = ui.pop(btn, { title: 'Room color', body: body });
  if (!p) return;
  var pick = function(c) {
    ui.home.save('room', { app: o.id, color: c }, function(r) {
      if (r.status != 'ok') { ui.toast('Couldn’t save the color: ' + (r.msg || 'no reply')); return; }
      p.close();
      drawRoom(o.id);
      ui.toast(c ? o.name + '’s room is in your color now.' : o.name + '’s room has its own color again.', { action: 'Undo', onAction: function() { ui.home.save('room', { app: o.id, color: mine || null }, function() { drawRoom(o.id); }); } });
    });
  };
  body.addEventListener('click', function(e) {
    var b = e.target.closest('button');
    if (!b) return;
    pick(b.classList.contains('apps-room-auto') ? null : b.getAttribute('aria-label'));
  });
}
// a tile's room color (Half-Light lights each tile in it): yours, else its own
function drawRoom(id) {
  var el = me.tiles[id];
  if (!el || !el.DATA) return;
  me.ui.room.of(el.DATA, function(c) { if (c) el.style.setProperty('--nb-tile-room', c); else el.style.removeProperty('--nb-tile-room'); });
}

// ---------- a tile's status pill (HL-Design half-light.html: "2 failed runs", "Recording") ----------
// Under a tile in Your apps, one pill at most, from what this device already
// knows, read by this page (nothing new on the server):
// - needs you (data-nb-pill="warn"): the app's unread error alerts (app.alerts
//   list, the bell's own "read"): one says what it is ("An automation
//   failed"), several say how many. It goes when they're read, in the bell.
// - doing something now (data-nb-pill="live"): the app's own moon on this
//   device (data/<lib>/_ASSETS/moons.json, scope peer, which Peers shows on
//   this device's orb for other devices): "Recording" while Camera's says so
//   (mark "rec"). Asked every 30 s while the page shows, and when alerts change.
// "needs you" wins over "doing something".
me.pills = {};   // app id → {kind, text}
function cmdsOf(lib, ctl, cb) {
  var key = lib + '.' + ctl, c = cmdsOf.known || (cmdsOf.known = {});
  if (c[key]) return cb(c[key]);
  lookupID(lib, ctl, function(cid) {
    json('../app/read', 'lib=' + lib + '&id=' + encodeURIComponent(cid), function(r) {
      var ids = {};
      if (r && r.status == 'ok' && r.data && r.data.cmd) r.data.cmd.forEach(function(x) { ids[x.name] = x.id; });
      c[key] = ids;
      cb(ids);
    });
  });
}
function execCmd(lib, ctl, name, cb) {
  cmdsOf(lib, ctl, function(ids) {
    if (!ids[name]) return cb({ status: 'err', msg: 'no command ' + lib + '.' + ctl + '.' + name });
    json('../app/exec', 'lib=' + lib + '&id=' + encodeURIComponent(ids[name]) + '&args=' + encodeURIComponent('{}'), cb);
  });
}
function statusPills() {
  var warn = {}, live = {}, waiting = 2;
  var done = function() {
    if (--waiting) return;
    var was = me.pills;
    me.pills = {};
    Object.keys(me.tiles).forEach(function(id) {
      if (warn[id]) me.pills[id] = { kind: 'warn', text: warn[id].n > 1 ? warn[id].n + ' alerts' : warn[id].what || '1 alert' };
      else if (live[id]) me.pills[id] = { kind: 'live', text: live[id] };
      if (JSON.stringify(was[id] || null) !== JSON.stringify(me.pills[id] || null)) drawPill(id);
    });
  };
  execCmd('app', 'alerts', 'list', function(r) {
    var rows = (r && r.status == 'ok' && r.data && r.data.rows) || [];
    rows.forEach(function(a) {
      if (a.read || a.level != 'error' || !a.app) return;
      var w = warn[a.app] || (warn[a.app] = { n: 0, what: a.what });
      w.n++;
    });
    done();
  });
  execCmd('peer', 'moons', 'kinds', function(r) {
    var kinds = ((r && r.status == 'ok' && r.data) || []).filter(function(k) {
      var t = me.tiles[k.lib];
      return k.scope == 'peer' && k.lib != 'app' && t && t.DATA && t.DATA.active && !t.DATA.remote && /^[a-z0-9_]+$/.test(k.cmd || '');
    });
    var left = kinds.length;
    if (!left) return done();
    kinds.forEach(function(k) {
      json('../' + k.lib + '/' + k.cmd, null, function(m) {
        var d = m && m.status == 'ok' && m.data;
        if (d && d.show && d.mark == 'rec') live[k.lib] = 'Recording';
        if (!--left) done();
      });
    });
  });
}
function drawPill(id) {
  var el = me.tiles[id], p = me.pills[id];
  if (!el) return;
  var pill = el.querySelector(':scope > .appcard-pill');
  if (!p || (el.DATA && el.DATA.row)) { if (pill) pill.remove(); return; }
  if (!pill) { pill = document.createElement('span'); pill.className = 'appcard-pill nb-tile-pill'; el.appendChild(pill); }
  pill.setAttribute('data-nb-pill', p.kind);
  pill.title = p.text;
  pill.innerHTML = (p.kind == 'live' ? '<span class="nb-dot bad" aria-hidden="true"></span>' : '') + '<span class="appcard-pill-w"></span>';
  pill.lastChild.textContent = p.text;
}
(function() {
  var timer = 0;
  var again = function() { clearTimeout(timer); if (document.hidden || !me.list) return; statusPills(); timer = setTimeout(again, 30000); };
  document.addEventListener('visibilitychange', again);
  if (typeof subscribe_event == 'function') try { subscribe_event('app', 'ALERTS_CHANGED', function() { if (me.list) statusPills(); }); } catch (x) {}
  setTimeout(again, 30000);
})();
function escT(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
document.addEventListener('nb-home', function() { Object.keys(me.tiles).forEach(drawRoom); });

// --- Settings (§X.12): a drawer under the header ---
// Its body, footer and restart overlay are parked in the page and move into
// the kit's drawer while it's open, so every handler below stays put. Each
// open starts from the config as it is now (Cancel, ✕ and Escape discard
// edits); the loaders that run on each open register with onSettingsOpen.
var SS = ME.querySelector('.ss-body');
var SF = ME.querySelector('.ss-foot');
var SO = ME.querySelector('.ss-overlay');
var PARK = ME.querySelector('.apps-park');
function sq(sel) { return SS.querySelector(sel) || SF.querySelector(sel) || SO.querySelector(sel); }
var settingsOpeners = [];
function onSettingsOpen(fn) { settingsOpeners.push(fn); }
function gearButton() { return ME.querySelector('.nb-hdr-gear'); }
// the address says Settings is open (§X.15), without a history step of its own
function settingsHash(on) {
  var h = on ? '#settings' : '';
  if (location.hash != h && (on || location.hash == '#settings')) history.replaceState(null, '', location.pathname + location.search + h);
}
me.ssDrawer = null;
me.openSettings = function() {
  if (me.ssDrawer || !me.ui) return;
  var d = me.ui.drawer({ title: 'Device settings', body: SS, from: gearButton(), onClose: function() {
    if (me.ssDrawer === d) me.ssDrawer = null;
    PARK.appendChild(SS);
    PARK.appendChild(SF);
    PARK.appendChild(SO);
    settingsHash(false);
    var then = me.afterSettings;           // "Open alert settings" waits for Settings to go
    me.afterSettings = null;
    if (then) then();
  } });
  if (!d) return;
  me.ssDrawer = d;
  d.el.classList.add('apps-ss');
  d.el.appendChild(SF);
  d.el.appendChild(SO);
  // Escape closes Settings like ✕ (edits discarded), but not while the
  // restart overlay shows, and not from a <select>: there Escape belongs to
  // its list (a page can't tell an open list from a closed one).
  d.el.addEventListener('keydown', function(e) {
    if (e.key != 'Escape') return;
    if (SO.classList.contains('ss-show') || (e.target && e.target.tagName == 'SELECT')) e.stopPropagation();
  });
  settingsHash(true);
  settingsOpeners.forEach(function(fn) { fn(); });
  // This app (§X.12, v1.17) ends the drawer: Applications' version and author
  // (it can't turn itself off: it is where apps are turned back on)
  if (me.ui.thisApp && !SS.querySelector('.nb-this')) me.ui.thisApp(SS, { id: 'app' });
};
me.closeSettings = function() { if (me.ssDrawer) me.ssDrawer.close(); };

// --- Settings → Made by others (§X.23, v1.19) ---
// What the apps on this device use that we didn't write: how many, what
// connects out, and the whole list (the kit's notice, kit ui.version 15).
onSettingsOpen(function() {
  var sec = SS.querySelector('.ss-mbo');
  if (!sec || !me.ui || !me.ui.noticesAll) return;
  me.ui.noticesAll(function(r) {
    if (!r.items.length) { sec.hidden = true; return; }
    var n = r.items.length, out = r.items.filter(me.ui.noticesOut || function(i) { return i.outy; }).length;
    var names = r.apps.map(function(a) { return a.name || a.id; });
    var said = names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
    sec.querySelector('.ss-mbo-line').textContent = n + (n == 1 ? ' thing' : ' things') + ' on this device, used by ' + said + '. '
      + (out ? out + ' of them can connect out.' : 'None of them connects out.');
    sec.hidden = false;
  });
});
SS.querySelector('.ss-mbo-open').addEventListener('click', function() {
  me.ui.madeByOthers({ all: true, from: gearButton() });
});
me.toggleSettings = function() { if (me.ssDrawer) me.closeSettings(); else me.openSettings(); };
me.ssIsOpen = function() { return !!me.ssDrawer; };
SF.querySelector('.ss-cancel').addEventListener('click', function() { me.closeSettings(); });
// For you (§X.17, v1.18): the Themes row opens Applications ▸ Themes
SS.querySelector('.ss-themes-open').addEventListener('click', function() {
  me.closeSettings();
  me.ui.go({ themes: true });
});

// "Who can open this device": the radios map to http_address.
function bindChoice() {
  var r = SS.querySelector('input[name=ss-bind]:checked');
  return r ? r.value : '0.0.0.0';
}
me.httpAddress = function() {
  var v = bindChoice();
  return v == 'custom' ? dget('ipaddr').value.trim() : v;
};
function setBind(addr) {
  var v = (addr == '127.0.0.1' || addr == '0.0.0.0') ? addr : 'custom';
  SS.querySelector('input[name=ss-bind][value="' + v + '"]').checked = true;
  dget('ipaddr').value = v == 'custom' ? (addr || '') : '';
}

// The LAN IPv4 other devices would use: the page's own hostname when it was
// opened from elsewhere, else the first private IPv4 (not docker's 172.17.0.1),
// else the first non-loopback IPv4.
// Is this hostname the computer the page runs on? (location.hostname gives
// IPv6 in brackets.) A plain function of the hostname, so it can be tested.
me.isLocalHost = function(hostname) {
  var h = String(hostname || '').toLowerCase();
  return h == 'localhost' || h == '127.0.0.1' || h == '::1' || h == '[::1]';
};
// The hostname this page was opened through. One seam for the warnings and the
// restart flow; a test may replace it to act as "another device".
me.pageHost = function() { return location.hostname; };

me.lanAddress = function(addresses, hostname) {
  var h = hostname || '';
  if (h && !me.isLocalHost(h)) return h;
  var v4 = (addresses || []).filter(function(a) {
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(a) && a.indexOf('127.') != 0 && a.indexOf('169.254.') != 0;
  });
  var priv = v4.filter(function(a) {
    if (a == '172.17.0.1') return false;
    if (a.indexOf('192.168.') == 0 || a.indexOf('10.') == 0) return true;
    var m = /^172\.(\d+)\./.exec(a);
    return m && +m[1] >= 16 && +m[1] <= 31;
  });
  return priv[0] || v4[0] || null;
};

function refreshSettings() {
  var choice = bindChoice();
  SS.querySelector('.ss-custom-ip').classList.toggle('ss-show', choice == 'custom');
  var addr = me.httpAddress();
  var st = me.settingsState();
  // An invalid port or address is never shown as a URL: the line reads — until both are valid.
  var ok = st.v.port && st.v.ip;
  var p = +st.cur.http_port === 0 ? '<port chosen at start>' : st.cur.http_port;
  var local = SS.querySelector('.ss-addr-local');
  var lan = SS.querySelector('.ss-addr-lan');
  local.textContent = !ok ? '—' : (choice == 'custom' ? 'http://' + addr + ':' : 'http://localhost:') + p;
  var other = null;  // null: only this computer can open it
  if (choice == '0.0.0.0') other = me.lanIP || '<this computer\'s IP>';
  else if (choice == 'custom') other = addr;
  lan.textContent = other === null ? 'Not reachable' : (ok ? 'http://' + other + ':' + p : '—');
  lan.classList.toggle('ss-dim', other === null);
  ssUpdate();
}
SS.querySelectorAll('input[name=ss-bind]').forEach(function(r) {
  r.addEventListener('change', function() {
    refreshSettings();
    if (r.value == 'custom' && r.checked) dget('ipaddr').focus();
  });
});
['ipaddr', 'portnum'].forEach(function(id) { dget(id).addEventListener('input', refreshSettings); });

// Start page options: active apps, built as elements. A saved start page that
// isn't active still gets an option, so an untouched save never changes it.
function fillStartPage(dbval, apps) {
  var active = apps ? String(apps).split(',').map(function(s) { return s.trim(); }) : null;
  var names = {};
  for (var i in me.list) if (!me.list[i].remote) names[me.list[i].id] = me.list[i].name;
  var select = dget('defaultbot');
  select.options.length = 0;
  var found = false;
  var add = function(id, label) {
    var opt = document.createElement('option');
    opt.value = id;
    opt.textContent = label;
    select.appendChild(opt);
  };
  for (var j in me.list) {
    var rdi = me.list[j];
    if (rdi.remote) continue;
    if (active ? active.indexOf(rdi.id) != -1 : rdi.active) {
      add(rdi.id, rdi.name);
      if (rdi.id == dbval) found = true;
    }
  }
  if (dbval && !found) add(dbval, (names[dbval] || dbval) + ' (inactive)');
  select.value = dbval;
}

// --- Settings dialog: change tracking, validation, footer, saving ---
me.saved = null;    // the four values as loaded on open; null until the read answers
me.ssBusy = false;  // a save is in flight
me.restartPending = false;  // saved, but the restart that should follow failed (P2)

me.isIPv4 = function(s) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every(function(n) { return +n <= 255; });
};

// The four keys the dialog saves, as the form has them now.
function ssCurrent() {
  var port = dget('portnum').value.trim();
  return {
    machineid: dget('devicename').value.trim(),
    default_app: dget('defaultbot').value,
    http_address: me.httpAddress(),
    http_port: /^\d+$/.test(port) ? String(parseInt(port, 10)) : port
  };
}

// What the form says right now: validity, what changed, and which warnings apply.
me.settingsState = function() {
  var c = ssCurrent();
  var s = me.saved || c;
  var custom = bindChoice() == 'custom';
  var v = {
    name: c.machineid.length > 0,
    port: /^\d+$/.test(c.http_port) && +c.http_port <= 65535,
    ip: !custom || me.isIPv4(c.http_address)
  };
  var d = {
    name: c.machineid !== s.machineid,
    app: c.default_app !== s.default_app,
    bind: c.http_address !== s.http_address,
    port: c.http_port !== s.http_port
  };
  var n = (d.name ? 1 : 0) + (d.app ? 1 : 0) + (d.bind ? 1 : 0) + (d.port ? 1 : 0);
  // A saved address/port whose restart failed still needs one (P2).
  var restart = d.bind || d.port || me.restartPending;
  return {
    cur: c, custom: custom, v: v, valid: v.name && v.port && v.ip, dirty: d, n: n, restart: restart,
    pending: me.restartPending && n == 0,
    warnRemote: c.http_address == '127.0.0.1' && !me.isLocalHost(me.pageHost()),
    warnPort0: v.port && +c.http_port === 0 && restart
  };
};

function ssUpdate() {
  var st = me.settingsState();
  var q = sq;
  var loaded = !!me.saved;
  var ipBad = loaded && st.custom && st.cur.http_address !== '' && !st.v.ip;
  ssBad(dget('devicename'), loaded && !st.v.name, 'Give the device a name.');
  ssBad(dget('portnum'), loaded && !st.v.port, 'Use a number from 0 to 65535.');
  ssBad(dget('ipaddr'), ipBad, "That doesn't look like an IP address.", dget('ss-ip-help'));
  q('.ss-f-name').classList.toggle('ss-dirty', st.dirty.name);
  q('.ss-f-app').classList.toggle('ss-dirty', st.dirty.app);
  q('.ss-f-bind').classList.toggle('ss-dirty', st.dirty.bind);
  q('.ss-f-port').classList.toggle('ss-dirty', st.dirty.port);
  q('.ss-net-tag').classList.toggle('ss-on', st.restart);
  q('.ss-warn-remote').classList.toggle('ss-show', loaded && st.warnRemote);
  q('.ss-warn-port0').classList.toggle('ss-show', loaded && st.warnPort0);
  var status = q('.ss-foot-status');
  status.textContent = st.pending ? 'Saved · restart still needed' :
    st.n == 0 ? 'No changes' : (st.n == 1 ? '1 change' : st.n + ' changes') + (st.restart ? ' · restart needed' : '');
  status.classList.toggle('ss-restart', st.restart);
  status.classList.toggle('ss-pending', st.pending);
  var save = q('.ss-save'), only = q('.ss-save-only');
  save.textContent = st.pending ? 'Restart now' : st.restart ? 'Save and restart' : 'Save';
  save.disabled = me.ssBusy || !loaded || (!st.pending && (st.n == 0 || !st.valid));
  only.hidden = st.pending || !st.restart;
  only.disabled = me.ssBusy || !loaded || !st.valid;
  progHold();
  return st;
}

// While a saved restart is still pending (P2), a finished checklist is hidden:
// its own ending ("no restart is needed", or a second Restart now) could
// contradict the footer. A running checklist always shows.
function progHold() {
  var hold = !!me.restartPending;
  SS.querySelectorAll('.ss-prog').forEach(function(p) {
    p.classList.toggle('ss-hold', hold && p.dataset.state != 'running');
  });
}

// An invalid field: the kit's error under it (§X.11): the red edge, the
// message linked with aria-describedby, aria-invalid. Shown once, not on
// every keystroke, so a screen reader says it once.
function ssBad(input, bad, msg, after) {
  var ui = document.body.ui;
  if (!ui || !ui.fieldError) return;
  if (!bad) { if (input.getAttribute('aria-invalid') == 'true') ui.clearFieldError(input); return; }
  var e = dget(input.id + '-err');
  if (input.getAttribute('aria-invalid') == 'true' && e && !e.hidden) return;
  ui.fieldError(input, msg, after ? { after: after, focus: false } : { focus: false });
}

function ssFootErr(msg) {
  var e = SF.querySelector('.ss-foot-err');
  e.textContent = msg || '';
  e.classList.toggle('ss-show', !!msg);
}
function ssSetBusy(b) { me.ssBusy = b; ssUpdate(); }
// A confirmation at the bottom (§X.21): past tense, one short sentence.
function ssToast(msg) { if (me.ui && me.ui.toast) me.ui.toast(msg); }
function ssClose() { me.closeSettings(); }

// Save sends only the four keys. With restart, a saved config is followed by
// restart_instance; an ERROR: reply stays inline and the dialog stays open.
function ssSave(restart) {
  var st = ssUpdate();
  if (me.ssBusy || !me.saved || !st.valid || st.n == 0) return;
  var o = st.cur;
  ssFootErr('');
  ssSetBusy(true);
  send_settings(o, function(result) {
    if (!result || result.status != 'ok') {
      ssSetBusy(false);
      ssFootErr((result && result.msg) || "Couldn't save the settings.");
      return;
    }
    // The config is on disk now: these are the saved values.
    me.saved = o;
    if (!restart) {
      ssSetBusy(false);
      ssClose();
      ssToast(st.restart ? 'Settings saved. Network changes apply on the next restart.' : 'Settings saved.');
      return;
    }
    me.restartNow(function(msg) {
      me.restartPending = true;
      ssFootErr('Saved, but the restart failed: ' + msg);
    });
  });
}

// Restart now: the one restart path (a restart still pending after a save, and
// a finished engine run). Only restart_instance, then the restart flow onto the
// saved address and port - where the device will answer after it starts.
// onErr(msg) gets an ERROR: reply; nothing else changes then.
me.restartNow = function(onErr) {
  if (!me.saved) return;
  ssFootErr('');
  ssSetBusy(true);
  json('../dev/restart_instance', null, function(r) {
    var msg = r && r.msg ? String(r.msg) : '';
    if (!r || r.status != 'ok' || msg.indexOf('OK') != 0) {
      onErr(msg || 'no reply');
      ssSetBusy(false);
      return;
    }
    me.restartPending = false;
    me.restartFlow(me.saved.http_address, me.saved.http_port);
  });
};
SF.querySelector('.ss-save').addEventListener('click', function() {
  var st = me.settingsState();
  if (st.pending) me.restartNow(function(msg) { ssFootErr('The restart failed: ' + msg); });
  else ssSave(st.restart);
});
SF.querySelector('.ss-save-only').addEventListener('click', function() { ssSave(false); });
dget('devicename').addEventListener('input', refreshSettings);
dget('defaultbot').addEventListener('change', refreshSettings);
dget('portnum').addEventListener('change', refreshSettings);

// Where this page finds the device after a restart. The host stays the page's
// own unless a specific address replaces it; the port is the new one.
// why lists the reasons this page can't follow (then nothing polls).
me.restartTarget = function(address, port, page) {
  page = page || { protocol: location.protocol, hostname: me.pageHost(), port: location.port };
  var host = page.hostname;
  if (address && address != '0.0.0.0' && address != '127.0.0.1' && address != host) host = address;
  var p = String(port);
  var cur = page.port || (page.protocol == 'https:' ? '443' : '80');
  var why = [];
  if (address == '127.0.0.1' && !me.isLocalHost(page.hostname)) why.push(SS.querySelector('.ss-warn-remote').textContent);
  if (+p === 0) why.push(SS.querySelector('.ss-warn-port0').textContent);
  var hostPart = host.indexOf(':') != -1 && host.charAt(0) != '[' ? '[' + host + ']' : host;
  return { origin: page.protocol + '//' + hostPart + ':' + p, same: host == page.hostname && p == cur, why: why };
};

// The overlay after an OK from restart_instance: reload in place, move to the
// new origin, or explain why this page can't follow.
me.restartFlow = function(address, port) {
  var t = me.restartTarget(address, port);
  var ov = SO;
  var m2 = ov.querySelector('.ss-ov-msg2'), m3 = ov.querySelector('.ss-ov-msg3');
  m2.textContent = '';
  m3.textContent = '';
  ov.classList.remove('ss-stopped');
  ov.classList.add('ss-show');
  clearTimeout(me.restartTimer);
  if (t.why.length) {
    m2.textContent = t.why.join(' ');
    ov.classList.add('ss-stopped');
  } else if (t.same) {
    m2.textContent = 'This page reloads by itself when the device is back.';
    // the connection bar says so too, instead of "Can't reach Newbound"
    if (me.ui && me.ui.connbar) me.ui.connbar.restarting();
    me.restartTimer = setTimeout(function tick() {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', '../app/deviceid', true);
      xhr.timeout = 2000;
      xhr.onload = function() {
        if (xhr.status >= 200 && xhr.status < 400) location.reload();
        else me.restartTimer = setTimeout(tick, 2000);
      };
      xhr.onerror = xhr.ontimeout = function() { me.restartTimer = setTimeout(tick, 2000); };
      xhr.send();
    }, 4000);
  } else {
    var url = t.origin + location.pathname;
    var a = document.createElement('a');
    a.href = url;
    a.textContent = url;
    m2.appendChild(document.createTextNode('Newbound is moving to '));
    m2.appendChild(a);
    var started = Date.now();
    me.restartTimer = setTimeout(function tick() {
      if (Date.now() - started > 90000) {
        m3.textContent = "Couldn't reach the new address. Try the link above.";
        ov.classList.add('ss-stopped');
        return;
      }
      var ctl = window.AbortController ? new AbortController() : null;
      var to = ctl ? setTimeout(function() { ctl.abort(); }, 2000) : null;
      fetch(t.origin + '/app/deviceid', { mode: 'no-cors', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function() { clearTimeout(to); location.href = url; },
              function() { clearTimeout(to); me.restartTimer = setTimeout(tick, 2000); });
    }, 4000);
  }
  return t;
};

onSettingsOpen(function() {
  // Cancel and ✕ discard edits: every open starts from the config as it is now.
  me.saved = null;
  me.ssBusy = false;
  ssFootErr('');
  SO.classList.remove('ss-show', 'ss-stopped');
  ssUpdate();
  send_settings({}, function(result) {
    if (result && result.data) {
      dget("devicename").value = result.data.machineid || '';
      setBind(result.data.http_address);
      dget("portnum").value = parseInt(result.data.http_port);
      fillStartPage(result.data.default_app, result.data.apps);
      me.saved = ssCurrent();
      refreshSettings();
    } else {
      ssFootErr("Couldn't read the settings: " + ((result && result.msg) || 'no reply'));
    }
  });
  json('../peer/info', null, function(r) {
    var d = r && r.data ? r.data : r;
    me.lanIP = me.lanAddress(d && d.addresses, location.hostname);
    refreshSettings();
  });
});

// --- Advanced: engine versions and reinstall ---
// update_crates and hard_reset start detached runners that both report through
// update_crates_status. One renderer turns that status into a checklist: a
// missing kind is an update, a missing steps count is the kind's own (4 or 6).
me.ENGINE_STEPS = {
  update: ['Build Newbound with the new versions', 'Regenerate app code', 'Recompile add-on libraries', 'Final build'],
  hardreset: ['Download Newbound from GitHub', 'Replace platform code and core data', 'Build the new copy',
              'Regenerate app code', 'Recompile add-on libraries', 'Final build']
};
me.engine = null;      // {fl, nd} as crate_versions reported them
me.runActive = false;  // a run is starting or running: one at a time
me.runSeen = null;     // time of the last status record seen: an old record is not a new run
me.isVersion = function(v) { return /^\d[0-9A-Za-z.-]*$/.test(v); };
function eq(sel) { return SS.querySelector(sel); }
function engineErr(sel, msg) {
  var el = eq(sel);
  el.textContent = msg || '';
  el.classList.toggle('ss-show', !!msg);
}

// Enables what may run now: Update only for a real, allowed version change,
// Reinstall now only on the saved device name, nothing while a run is going.
function engineUpdate() {
  var fl = dget('flowlangver').value.trim(), nd = dget('ndataver').value.trim();
  var e = me.engine || { fl: fl, nd: nd };
  var changed = fl !== e.fl || nd !== e.nd;
  var err = '';
  if (!me.isVersion(fl) || !me.isVersion(nd)) err = 'Versions look like 0.3.41: digits and dots.';
  else if (nd !== e.nd && fl === e.fl) err = "ndata can't change on its own. New ndata versions ship with a flowlang release, so change flowlang too.";
  engineErr('.ss-ver-err', changed ? err : '');
  eq('.ss-ver-help').style.display = changed ? 'none' : '';
  dget('flowlangver').disabled = dget('ndataver').disabled = me.runActive;
  eq('.ss-upd').disabled = me.runActive || !me.engine || !changed || !!err;
  eq('.ss-hr').disabled = me.runActive;
  eq('.ss-hr-go').disabled = me.runActive || !me.saved || eq('.ss-hr-name').value !== me.saved.machineid;
  if (me.runActive) {
    eq('.ss-upd-confirm').classList.remove('ss-show');
    eq('.ss-hr-confirm').classList.remove('ss-show');
  }
}

function setLog(prog, open) {
  prog.querySelector('.ss-log').classList.toggle('ss-show', open);
  prog.querySelector('.ss-loglink').textContent = open ? 'Hide build log' : 'Show build log';
}
SS.querySelectorAll('.ss-prog').forEach(function(prog) {
  prog.querySelector('.ss-loglink').addEventListener('click', function() {
    setLog(prog, !prog.querySelector('.ss-log').classList.contains('ss-show'));
  });
});

// The checklist for one status record. Steps before `step` are done, `step`
// runs (or failed, with the server's label under it), later ones wait.
// Every server string goes in as text.
me.renderRun = function(r) {
  var kind = r.kind == 'hardreset' ? 'hardreset' : 'update';
  var prog = eq('.ss-prog-' + kind);
  eq('.ss-prog-' + (kind == 'update' ? 'hardreset' : 'update')).classList.remove('ss-show');
  var state = r.state;
  prog.dataset.state = state || '';
  var failed = state == 'failed' || state == 'stalled';
  if (state != 'running' && state != 'done' && !failed) {
    prog.classList.remove('ss-show');
    me.runActive = false;
    engineUpdate();
    return;
  }
  var labels = me.ENGINE_STEPS[kind].slice();
  var total = +r.steps > 0 ? +r.steps : labels.length;
  while (labels.length < total) labels.push('Step ' + (labels.length + 1));
  labels = labels.slice(0, total);
  var step = +r.step || 0;
  var ul = prog.querySelector('.ss-steps');
  ul.textContent = '';
  var labelShown = false;
  labels.forEach(function(text, i) {
    var n = i + 1;
    var li = document.createElement('li');
    li.className = state == 'done' || n < step ? 'ss-done' : n == step ? (failed ? 'ss-fail' : 'ss-run') : '';
    var dot = document.createElement('span');
    dot.className = 'nb-dot' + (li.className == 'ss-done' ? '' : li.className == 'ss-fail' ? ' bad' : li.className == 'ss-run' ? ' run' : ' wait');
    dot.setAttribute('aria-hidden', 'true');
    var tx = document.createElement('span');
    tx.textContent = text;
    li.appendChild(dot);
    li.appendChild(tx);
    if (failed && n == step && r.label) {
      var lb = document.createElement('div');
      lb.className = 'ss-step-label';
      lb.textContent = r.label;
      li.appendChild(lb);
      labelShown = true;
    }
    ul.appendChild(li);
  });

  var msg = prog.querySelector('.ss-prog-msg');
  msg.textContent = '';
  msg.className = 'ss-prog-msg';
  if (state == 'running') {
    msg.textContent = (step < 1 ? 'Starting. ' : '') + 'This takes several minutes. You can close Settings; progress continues.';
  } else if (failed) {
    msg.classList.add('ss-bad');
    msg.textContent = (state == 'stalled' ? 'The run stopped without reporting' : 'Stopped') +
      (step ? ' at step ' + step + ' of ' + total : '') + '.' + (!labelShown && r.label ? ' ' + r.label : '');
  } else if (r.verdict == 'no-restart') {
    msg.classList.add('ss-ok');
    msg.textContent = "Done. The program didn't change, so no restart is needed.";
  } else {
    msg.classList.add('ss-ok');
    msg.appendChild(document.createTextNode(r.verdict != 'restart' ? 'Done. Restart to be sure the new code runs.' :
      kind == 'hardreset' ? 'Reinstalled. Restart to finish.' : 'Built. Restart to switch to the new versions.'));
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'nb-btn secondary ss-restart-now';
    b.textContent = 'Restart now';
    var berr = document.createElement('div');
    berr.className = 'ss-prog-err';
    b.addEventListener('click', function() {
      if (me.ssBusy) return;
      b.disabled = true;
      berr.textContent = '';
      me.restartNow(function(m) { b.disabled = false; berr.textContent = 'The restart failed: ' + m; });
    });
    msg.appendChild(b);
    msg.appendChild(berr);
  }

  var lines = String(r.log_tail || '').replace(/\s+$/, '').split('\n').slice(-12).join('\n');
  prog.querySelector('.ss-log').textContent = lines;
  prog.querySelector('.ss-loglink').hidden = !lines;
  if (!lines) setLog(prog, false);
  else if (failed) setLog(prog, true);

  prog.classList.add('ss-show');
  me.runActive = state == 'running';
  if (state == 'done') loadEngine();
  engineUpdate();
  progHold();
};

// Follows the run every 3 s while it runs. Right after a start the runner may
// not have written yet: a finished record with the time seen before the start
// is the previous run, so it is skipped (up to 10 polls).
function pollRun(fresh) {
  clearInterval(me.runPoll);
  var skips = 0;
  me.runPoll = setInterval(function() {
    json('../dev/update_crates_status', null, function(r) {
      if (!r || !r.state) return;
      if (fresh && r.state != 'running' && r.time == me.runSeen && skips++ < 10) return;
      fresh = false;
      me.runSeen = r.time;
      me.renderRun(r);
      if (r.state != 'running') { clearInterval(me.runPoll); me.runPoll = null; }
    });
  }, 3000);
}

function startRun(kind, url, args, errSel) {
  if (me.runActive) return;
  me.runActive = true;
  engineErr(errSel, '');
  engineUpdate();
  json(url, args, function(r) {
    if (!r || r.status != 'ok') {
      me.runActive = false;
      engineErr(errSel, (r && r.msg) || 'No reply from the server.');
      engineUpdate();
      return;
    }
    setLog(eq('.ss-prog-' + kind), false);
    me.renderRun({ state: 'running', step: 0, kind: kind });
    pollRun(true);
  });
}

function loadEngine() {
  json('../dev/crate_versions', null, function(r) {
    var section = eq('.crate-section');
    if (r && r.status == 'ok') {
      section.style.display = '';
      me.engine = { fl: String(r.flowlang), nd: String(r.ndata) };
      if (!me.runActive) {
        dget('flowlangver').value = me.engine.fl;
        dget('ndataver').value = me.engine.nd;
      }
      section.querySelector('.ss-sum-meta').textContent = 'flowlang ' + me.engine.fl + ' · ndata ' + me.engine.nd;
    } else {
      section.style.display = 'none';
      me.engine = null;
    }
    engineUpdate();
  });
}

['flowlangver', 'ndataver'].forEach(function(id) {
  dget(id).addEventListener('input', function() {
    eq('.ss-upd-confirm').classList.remove('ss-show');
    engineErr('.ss-upd-err', '');
    engineUpdate();
  });
});
eq('.ss-upd').addEventListener('click', function() {
  engineErr('.ss-upd-err', '');
  eq('.ss-upd-what').textContent = 'flowlang ' + dget('flowlangver').value.trim() + ' · ndata ' + dget('ndataver').value.trim();
  eq('.ss-upd-confirm').classList.add('ss-show');
});
eq('.ss-upd-cancel').addEventListener('click', function() { eq('.ss-upd-confirm').classList.remove('ss-show'); });
eq('.ss-upd-go').addEventListener('click', function() {
  eq('.ss-upd-confirm').classList.remove('ss-show');
  var fl = dget('flowlangver').value.trim(), nd = dget('ndataver').value.trim();
  startRun('update', '../dev/update_crates', 'flowlang=' + encodeURIComponent(fl) + '&ndata=' + encodeURIComponent(nd), '.ss-upd-err');
});

function hrReset() {
  eq('.ss-hr-confirm').classList.remove('ss-show');
  eq('.ss-hr-name').value = '';
}
eq('.ss-hr').addEventListener('click', function() {
  engineErr('.ss-hr-err', '');
  eq('.ss-hr-want').textContent = me.saved ? me.saved.machineid : '';
  eq('.ss-hr-name').value = '';
  eq('.ss-hr-confirm').classList.add('ss-show');
  engineUpdate();
  eq('.ss-hr-name').focus();
});
eq('.ss-hr-name').addEventListener('input', engineUpdate);
eq('.ss-hr-cancel').addEventListener('click', function() { hrReset(); engineUpdate(); });
eq('.ss-hr-go').addEventListener('click', function() {
  if (!me.saved || eq('.ss-hr-name').value !== me.saved.machineid) return;
  hrReset();
  startRun('hardreset', '../dev/hard_reset', 'url=', '.ss-hr-err');
});

onSettingsOpen(function() {
  eq('.ss-upd-confirm').classList.remove('ss-show');
  hrReset();
  engineErr('.ss-upd-err', '');
  engineErr('.ss-hr-err', '');
  loadEngine();
  if (me.runActive) return;  // a run started or followed from this page keeps its checklist
  // On open, only a run that is going right now shows its checklist. A done or
  // failed one is hidden at once, not when the status read answers, and stays
  // hidden until the user starts a run (E12).
  clearInterval(me.runPoll);
  me.runPoll = null;
  SS.querySelectorAll('.ss-prog').forEach(function(prog) {
    prog.classList.remove('ss-show');
    setLog(prog, false);  // a log a failed run opened doesn't stay open for the next one
  });
  engineUpdate();
  json('../dev/update_crates_status', null, function(r) {
    me.runSeen = r ? r.time : null;
    if (r && r.state == 'running') { me.renderRun(r); pollRun(false); }
  });
});

// --- Settings → Alerts ---
// Alert settings live in the bell's panel (app.alerts, window.NBAlerts): one
// home. Here is one line that opens it, on the page's bell if it has one, else
// under this page's ⚙. ../app/index.html#settings-alerts (the alerts card's
// "How to unblock", older links) opens it the same way.
(function() {
var AL = SS.querySelector('.ss-alerts');
if (!AL) return;
function N() { return window.NBAlerts; }
me.renderAlerts = function() { var A = N(); AL.hidden = !A || !A.settings || A.gets() === false; };
// Settings closes first (its close animation ends in d.close), then the panel opens.
me.openAlertSettings = function() {
  if (me.ssIsOpen()) { me.afterSettings = me.openAlertSettings; ssClose(); return; }
  var A = N();
  if (A && A.settings) A.settings(gearButton());
};
AL.querySelector('.ss-al-open').addEventListener('click', function() { me.openAlertSettings(); });
onSettingsOpen(function() { me.renderAlerts(); });
function fromHash() {
  if (location.hash != '#settings-alerts') return;
  history.replaceState(null, '', location.pathname + location.search);
  // app.alerts answers once it knows this session gets alerts (admins)
  var go = function(n) {
    var A = N(), g = A && A.gets ? A.gets() : null;
    if (g === null && n > 0) return setTimeout(function() { go(n - 1); }, 200);
    if (g === true) me.openAlertSettings();
  };
  go(25);
}
window.addEventListener('hashchange', fromHash);
setTimeout(fromHash, 300);
})();

// --- Settings → Starting up ---
// dev.dev.autostart: "Start with this computer" for this Newbound folder
// (Linux: a systemd user unit, never root). One row like Alerts: words and a
// status on the left, one button on the right; Settings' one main button is
// Save, so these are secondary (§X.10). It applies at once, never on Save.
// Asked once on Applications too (a banner), per browser.
(function() {
var ST = SS.querySelector('.ss-start');
if (!ST) return;
var A = null, busy = false, confirmOff = false, err = '';
function sq(s) { return ST.querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function call(action, cb) {
  invokeCommand('dev', 'dev', 'autostart', { action: action }, function(r) { cb(r && r.status == 'ok' && r.data ? r.data : null, r); });
}
function atBoot() { return !!(A && A.linger); }
me.autostartLabel = function() { return A && A.supported && !A.linger && A.enabled ? 'Start when you sign in' : 'Start with this computer'; };
// Turn on / Turn off say what they turn on in their accessible name: Secure
// address in the same dialog has its own Turn on.
var NAMED = { on: 'Turn on: start with this computer', confirmoff: 'Turn off: start with this computer', off: 'Turn off: start with this computer' };
function btn(label, kind, act, dis) { return '<button type="button" class="nb-btn ' + kind + '" data-st="' + act + '"' + (NAMED[act] ? ' aria-label="' + NAMED[act] + '"' : '') + (dis ? ' disabled' : '') + '>' + esc(label) + '</button>'; }
me.renderStart = function() {
  if (!A) { ST.hidden = true; return; }
  ST.hidden = false;
  var dot = 'off', word = 'Off', line = '', lc = '', b = '', extra = '';
  if (!A.supported) {
    word = 'Not available here';
    line = { notyet: 'Not on this computer yet. It comes to Linux and the Raspberry Pi first.',
      container: 'This Newbound runs in a container. The container decides when it starts: use its restart setting.',
      nosystemd: 'This computer has no systemd, the start-up helper Newbound knows. Start Newbound with your own tools.',
      nousermgr: 'Newbound can’t reach your systemd user manager from here.' }[A.why] || 'Not available on this computer.';
    if (A.why == 'container') extra = '<div class="ss-st-code">docker run --restart unless-stopped …</div>';
  } else if (busy) {
    dot = 'run'; word = 'Turning on…'; line = 'Setting it up.';
    b = btn('Turning on…', 'secondary', '', true);
  } else if (!A.enabled) {
    line = 'Newbound runs only while someone starts it. After a restart or power cut it stays off.';
    b = btn('Turn on', 'secondary', 'on');
  } else {
    dot = ''; word = 'On';
    line = atBoot() ? 'Starts when this computer starts, and again if it stops by itself.'
      : 'Starts when you sign in, not before. After a power cut it waits for someone to sign in. To start before that, an administrator allows it once:';
    if (!atBoot()) { lc = 'ss-st-warn'; extra = '<div class="ss-st-code">sudo loginctl enable-linger ' + esc(A.user) + '</div><div class="ss-al-btns ss-st-again">' + btn('Check again', 'secondary', 'status') + '</div>'; }
    if (!A.managed) {
      dot = 'wait'; word = 'On from the next start'; lc = 'ss-st-warn';
      line = 'This copy was started by hand. The computer takes over from its next start. Restart now to hand it over.' + (atBoot() ? '' : ' ' + line);
      b = btn('Turn off', 'quiet', 'confirmoff') + btn('Restart now', 'secondary', 'handover');
    } else b = btn('Turn off', 'secondary', 'confirmoff');
    if (confirmOff) {
      b = ''; line = ''; lc = '';
      extra = '<div class="ss-st-confirm" role="group" aria-label="Turn off?"><span>Newbound keeps running now. Next time this computer starts, it won’t start by itself.</span>'
        + '<div class="ss-al-btns">' + btn('Keep it on', 'quiet', 'keep') + btn('Turn off', 'danger', 'off') + '</div></div>';
    }
  }
  if (err) { line = err; lc = 'ss-st-err'; }
  var info = me.ui && me.ui.info && A.supported ? me.ui.info({ name: me.autostartLabel(),
    text: ['Your computer’s own start-up helper starts Newbound for you, as you, never as an administrator.',
      atBoot() ? 'It starts before anyone signs in, so it’s back after a power cut.' : 'It starts when you sign in. After a power cut it waits for someone to sign in.',
      'Turn off removes the start-up file. Nothing is left behind.'],
    details: [{ title: 'Start-up file', value: A.file }, { title: 'Runs as', value: A.user + ', no admin' },
      { title: 'Before sign-in', value: A.linger ? 'yes: linger is on' : 'no: linger is off' }, { title: 'Log', value: A.log }, { title: 'Check it outside Newbound', value: A.check }] }) : '';
  sq('.ss-st-row').innerHTML = '<div class="ss-st-left"><div class="ss-st-name">' + esc(me.autostartLabel()) + info + '</div>'
    + '<div class="ss-st-stat"><span class="nb-dot' + (dot ? ' ' + dot : '') + '" aria-hidden="true"></span>' + esc(word) + '</div></div>'
    + (b ? '<div class="ss-al-btns">' + b + '</div>' : '');
  var l = sq('.ss-st-line');
  l.textContent = line;
  l.hidden = !line;
  l.className = 'nb-help ss-st-line' + (lc ? ' ' + lc : '');
  sq('.ss-st-extra').innerHTML = extra;
};
me.loadStart = function(cb) { call('status', function(a) { A = a; me.renderStart(); if (cb) cb(a); }); };
// on: turn it on; cb(error or '')
me.startOn = function(cb) {
  busy = true; err = ''; me.renderStart();
  call('on', function(a, r) {
    busy = false;
    if (a) A = a;
    err = a ? (a.error ? 'Couldn’t turn on. ' + a.error : '') : 'Couldn’t turn on: ' + ((r && r.msg) || 'no answer');
    me.renderStart();
    if (cb) cb(err);
  });
};
ST.addEventListener('click', function(e) {
  var t = e.target.closest('[data-st]');
  if (!t || t.disabled) return;
  var act = t.getAttribute('data-st');
  if (act == 'on') return me.startOn();
  if (act == 'confirmoff') { confirmOff = true; me.renderStart(); var k = sq('[data-st=keep]'); if (k) k.focus(); return; }
  if (act == 'keep') { confirmOff = false; me.renderStart(); return; }
  if (act == 'status') { err = ''; return me.loadStart(); }
  if (act == 'off') {
    confirmOff = false;
    return call('off', function(a, r) {
      if (a) A = a;
      err = a ? (a.error ? 'Couldn’t turn off. ' + a.error : '') : 'Couldn’t turn off: ' + ((r && r.msg) || 'no answer');
      me.renderStart();
      if (!err) ssToast('Newbound won’t start with this computer anymore.');
    });
  }
  if (act == 'handover') {
    t.disabled = true;
    return call('handover', function(a, r) {
      if (a && a.handing_over && me.saved) { me.closeSettings(); me.restartFlow(me.saved.http_address, me.saved.http_port); return; }
      if (a) A = a;
      err = 'Couldn’t hand over. ' + ((a && a.error) || (r && r.msg) || 'no answer');
      me.renderStart();
    });
  }
});
onSettingsOpen(function() { confirmOff = false; err = ''; me.loadStart(); });

// Asked once, on Applications: a banner under the header (§X.12), for an
// admin on a computer where it works and isn't on yet. Not now or ✕ remember
// it in this browser.
var ASKED = 'nb-autostart-asked';
function asked() { try { return localStorage.getItem(ASKED) == '1'; } catch (x) { return true; } }
function remember() { try { localStorage.setItem(ASKED, '1'); } catch (x) {} }
function offer(n) {
  if (asked()) return;
  if (!me.ui || !me.ui.topBanner) { if (n > 0) setTimeout(function() { offer(n - 1); }, 250); return; }
  call('status', function(a) {
    if (!a || !a.supported || a.enabled || asked()) return;
    A = a;
    // One ask at a time: while another banner or the alerts ask is up, this
    // one waits for a later visit (not remembered, so it comes back).
    var spot = me.ui.slot && me.ui.slot.el && me.ui.slot.el();
    if ((spot && !spot.hidden) || document.querySelector('.nba-card, .nba-banner-box')) return;
    var bn = me.ui.topBanner({ title: 'Start Newbound with this computer?',
      text: 'Then your apps and peers come back by themselves after a restart' + (a.linger ? ' or power cut.' : '.'),
      dismiss: true, onDismiss: remember,
      actions: [{ label: 'Not now', kind: 'quiet', onClick: function() { remember(); bn.close(); } },
        { label: 'Turn on', kind: 'main', onClick: function() {
          remember(); bn.close();
          me.startOn(function(e) {
            if (e) ssToast(e);
            else ssToast(A && A.linger ? 'Newbound now starts with this computer.' : 'Newbound now starts when you sign in.');
          });
        } }] });
    var on = bn.el.querySelector('.nb-btn.main');
    if (on) on.setAttribute('aria-label', NAMED.on);
  });
}
// after the alerts ask has had its turn to show
setTimeout(function() { offer(40); }, 2500);
})();

// --- Settings → Secure address ---
// app.https: a free certificate per device, so other devices get camera, mic
// and alerts. The section shows only when this Newbound was built with HTTPS.
(function() {
var SA = SS.querySelector('.ss-secure');
if (!SA) return;
var V = null, timer = null, copied = null, qrOpen = null;
var IC = {
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  qr: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h2.5v2.5M14 20.5h1"/>'
};
// QR code for a short text (byte mode, error correction M, versions 1–10).
// Returns { size, dark(x, y) } or null if the text is too long.
function nbQR(text) {
  var bytes = [];
  var u = unescape(encodeURIComponent(text));
  for (var i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));
  var ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // per block, level M
  var BLK = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  function raw(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
  function dataCw(v) { return Math.floor(raw(v) / 8) - ECC[v] * BLK[v]; }
  var ver = 0;
  for (var v = 1; v <= 10; v++) { var cb = v < 10 ? 8 : 16; if (4 + cb + 8 * bytes.length <= dataCw(v) * 8) { ver = v; break; } }
  if (!ver) return null;

  // bit stream: mode 0100, count, bytes, terminator, padding
  var bits = [];
  function put(val, n) { for (var i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach(function (b) { put(b, 8); });
  var cap = dataCw(ver) * 8;
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (var p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
  var data = [];
  for (i = 0; i < bits.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; data.push(x); }

  // Reed–Solomon over GF(256), polynomial 0x11D
  function mul(a, b) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((b >>> i) & 1) * a; } return z & 0xFF; }
  function divisor(d) { var r = []; for (var i = 0; i < d - 1; i++) r.push(0); r.push(1); var root = 1;
    for (i = 0; i < d; i++) { for (var j = 0; j < r.length; j++) { r[j] = mul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; }
  function remainder(dat, div) { var r = div.map(function () { return 0; });
    dat.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= mul(c, f); }); }); return r; }

  // split into blocks, add ECC, interleave
  var nb = BLK[ver], ec = ECC[ver], rawCw = Math.floor(raw(ver) / 8);
  var nShort = nb - rawCw % nb, shortLen = Math.floor(rawCw / nb), div = divisor(ec);
  var blocks = [], k = 0;
  for (i = 0; i < nb; i++) {
    var dl = shortLen - ec + (i < nShort ? 0 : 1);
    var d = data.slice(k, k + dl); k += dl;
    var e = remainder(d, div);
    if (i < nShort) d.push(-1);                    // placeholder so columns line up
    blocks.push(d.concat(e));
  }
  var cw = [];
  for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (b) { if (b[i] !== -1) cw.push(b[i]); });

  // the grid
  var size = ver * 4 + 17, M = [], F = [];
  for (i = 0; i < size; i++) { M.push(new Array(size).fill(false)); F.push(new Array(size).fill(false)); }
  function set(x, y, d) { M[y][x] = d; F[y][x] = true; }
  for (i = 0; i < size; i++) { set(6, i, i % 2 == 0); set(i, 6, i % 2 == 0); }
  function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
    var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy;
    if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, dist != 2 && dist != 4); } }
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  var al = [];
  if (ver > 1) { var n = Math.floor(ver / 7) + 2, step = Math.floor((ver * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
    for (var pos = size - 7; al.length < n - 1; pos -= step) al.unshift(pos); al.unshift(6); }
  al.forEach(function (ax, a) { al.forEach(function (ay, b) {
    if ((a == 0 && b == 0) || (a == 0 && b == al.length - 1) || (a == al.length - 1 && b == 0)) return;
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) != 1); }); });
  function format(mask) {
    var f = (0 << 3) | mask, r = f;                 // level M = 00
    for (var i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    var b = ((f << 10) | r) ^ 0x5412;
    function bit(i) { return ((b >>> i) & 1) != 0; }
    for (i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  }
  format(0);                                       // reserve the format areas
  if (ver >= 7) { var r = ver; for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
    var vb = (ver << 12) | r; for (i = 0; i < 18; i++) { var bt = ((vb >>> i) & 1) != 0, a1 = size - 11 + i % 3, b1 = Math.floor(i / 3); set(a1, b1, bt); set(b1, a1, bt); } }

  // place the codewords: zig-zag in column pairs from the bottom right
  var bi = 0;
  for (var right = size - 1; right >= 1; right -= 2) {
    if (right == 6) right = 5;
    for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
      var xx = right - j, up = ((right + 1) & 2) == 0, yy = up ? size - 1 - vert : vert;
      if (!F[yy][xx] && bi < cw.length * 8) { M[yy][xx] = ((cw[bi >>> 3] >>> (7 - (bi & 7))) & 1) != 0; bi++; }
    }
  }

  function masked(m) {
    var G = M.map(function (row) { return row.slice(); });
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      if (F[y][x]) continue;
      var inv = [(x + y) % 2, y % 2, x % 3, (x + y) % 3, (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
        x * y % 2 + x * y % 3, (x * y % 2 + x * y % 3) % 2, ((x + y) % 2 + x * y % 3) % 2][m] == 0;
      if (inv) G[y][x] = !G[y][x];
    }
    return G;
  }
  // light penalty (runs, 2x2 blocks, balance) to pick a readable mask
  function penalty(G) {
    var s = 0, dark = 0;
    for (var y = 0; y < size; y++) { var run = 1, runc = 1;
      for (var x = 0; x < size; x++) {
        if (G[y][x]) dark++;
        if (x > 0) { if (G[y][x] == G[y][x - 1]) { run++; if (run == 5) s += 3; else if (run > 5) s++; } else run = 1;
                     if (G[x][y] == G[x - 1][y]) { runc++; if (runc == 5) s += 3; else if (runc > 5) s++; } else runc = 1; }
        if (x > 0 && y > 0 && G[y][x] == G[y][x - 1] && G[y][x] == G[y - 1][x] && G[y][x] == G[y - 1][x - 1]) s += 3;
      } }
    return s + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  }
  var best = null, bestS = Infinity, bestM = 0;
  for (var m = 0; m < 8; m++) {
    format(m); var G = masked(m); var sc = penalty(G);
    if (sc < bestS) { bestS = sc; best = G; bestM = m; }
  }
  format(bestM); best = masked(bestM);
  return { size: size, version: ver, dark: function (x, y) { return best[y][x]; } };
}

// An SVG for it, with the standard 4-module quiet zone.
function nbQRsvg(text, px) {
  var q = nbQR(text); if (!q) return '';
  var n = q.size + 8, d = '';
  for (var y = 0; y < q.size; y++) for (var x = 0; x < q.size; x++) if (q.dark(x, y)) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  return '<svg viewBox="0 0 ' + n + ' ' + n + '" width="' + (px || 160) + '" height="' + (px || 160) + '" shape-rendering="crispEdges" role="img" aria-label="QR code">'
    + '<rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}
function ic(n) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>'; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function q(s) { return SA.querySelector(s); }
function day(t) { return new Date(t * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
function when(t) {
  var m = Math.round((t * 1000 - Date.now()) / 60000);
  if (m <= 1) return 'in a moment';
  if (m < 90) return 'in ' + m + ' minutes';
  if (m < 36 * 60) return 'in ' + Math.round(m / 60) + ' hours';
  return 'on ' + day(t);
}
function call(cmd, cb) {
  invokeCommand('app', 'https', cmd, {}, function(r) { cb(r && r.status == 'ok' && r.data ? r.data : null); });
}
function load(cb) { call('status', function(v) { V = v; me.renderSecure(); if (cb) cb(); }); }
function watch() {
  clearTimeout(timer);
  if (V && V.status == 'working' && me.ssIsOpen()) timer = setTimeout(function() { load(watch); }, 1000);
}
function secureHost(ip) {
  var m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip || '');
  if (!m || !V || !V.code) return null;
  var a = +m[1], b = +m[2];
  if (!(a == 10 || (a == 172 && b >= 16 && b < 32) || (a == 192 && b == 168) || (a == 100 && b >= 64 && b < 128))) return null;
  return ip.replace(/\./g, '-') + '.' + V.code + '.' + V.zone;
}

me.renderSecure = function() {
  if (!V || !V.built_in) { SA.hidden = true; return; }
  SA.hidden = false;
  var st = V.status, local = bindChoice() == '127.0.0.1';
  var T = {
    off: ['<b>Off</b> · plain http only', V.not_after && V.not_after * 1000 > Date.now() ? 'Certificate kept until ' + day(V.not_after) : 'No certificate yet'],
    working: ['<b>Turning on…</b>', 'Takes about half a minute'],
    on: ['<b>On</b> · renews by itself', 'Certificate good until ' + day(V.not_after)],
    failed: ['<b>Couldn’t get a certificate</b>', V.next_try ? 'Tries again by itself ' + when(V.next_try) : 'Press Try now to try again'],
    expired: ['<b>Certificate expired</b> ' + Math.max(1, Math.round((Date.now() / 1000 - V.not_after) / 86400)) + ' days ago', 'Renews as soon as this device is online']
  }[st] || ['', ''];
  // Settings' one main button is Save, so these are secondary (§X.10)
  var btn = st == 'off' ? '<button type="button" class="nb-btn secondary" data-sa="enable"' + (local ? ' disabled' : '') + '>Turn on</button>'
    : st == 'on' ? '<button type="button" class="nb-btn secondary" data-sa="disable">Turn off</button>'
    : (st == 'failed' || st == 'expired') ? '<button type="button" class="nb-btn secondary" data-sa="renew">Try now</button>' : '';
  // one of the five dots (§X.14): a ring while it's turning on, nothing moves
  var dot = '<span class="nb-dot' + ({ working: ' run', on: '', failed: ' bad', expired: ' bad' }[st] || ' off') + '" aria-hidden="true"></span>';
  q('.ss-sa-state').className = 'ss-al-state ss-sa-state ss-sa-' + st + (st == 'on' ? ' ss-al-on' : '');
  q('.ss-sa-state').innerHTML = '<div class="ss-al-left"><span class="ss-al-dotbox">' + dot + '</span><div><div class="ss-al-words">' + T[0] + '</div>'
    + '<div class="ss-al-where">' + esc(T[1]) + '</div></div></div>' + (btn ? '<div class="ss-al-btns">' + btn + '</div>' : '');

  var box = '';
  if ((st == 'off' || st == 'on') && local) box = 'Only this computer can open Newbound now, so ' + (st == 'on' ? 'other devices can’t use the secure address yet' : 'there’s nothing to secure') + '. Pick <b>Any device on the network</b> above first.';
  else if (st == 'off') box = 'Turning it on gets a free certificate from <b>Let’s Encrypt</b> and a name from <b>Newbound’s name server</b>. The name server learns this device’s code and which of its addresses get looked up. No calls, files or messages ever go through it.'
    + '<div class="ss-sa-tos">Turning it on accepts Let’s Encrypt’s <a href="https://letsencrypt.org/repository/" target="_blank" rel="noopener">Subscriber Agreement</a>.</div>';
  else if (st == 'failed') box = {
      net: '<b>This device couldn’t reach the internet.</b> A certificate needs it once, then again about every two months to renew. Everything else in Newbound works offline as before.',
      limit: '<b>Let’s Encrypt has given out its weekly share of certificates to new Newbound devices.</b> Nothing is wrong here; it tries again tomorrow by itself. Devices that already have one keep renewing.',
      nbdns: '<b>Newbound’s name server didn’t answer or isn’t set up yet.</b> It tries again by itself.' + (V.error && me.ui ? me.ui.info({ name: 'Technical details', text: 'What failed, for whoever helps you fix it.', details: [{ title: 'Answer', value: String(V.error) }] }) : '')
    }[V.error_kind] || ('<b>Something went wrong.</b> It tries again by itself.<br><span class="ss-sa-code">' + esc(V.error || '') + '</span>');
  else if (st == 'expired') box = 'This device hasn’t been online to renew. Until it is, the secure addresses below show a browser warning. Plain http and localhost keep working.';
  q('.ss-sa-box').innerHTML = box;
  q('.ss-sa-box').className = 'ss-al-box ss-sa-box';

  var steps = ['Made this device’s keys', 'Asked Let’s Encrypt for a certificate', 'Proved the name to Newbound’s name server', 'Loaded the certificate'];
  q('.ss-sa-steps').innerHTML = st != 'working' ? '' : steps.map(function(s, i) {
    var cls = i < V.step ? ' ss-sa-done' : i == V.step ? ' ss-sa-now' : '';
    var mark = i < V.step ? ic('check') : '<span class="nb-dot ' + (i == V.step ? 'run' : 'wait') + '" aria-hidden="true"></span>';
    return '<div class="ss-sa-step' + cls + '"><span class="ss-sa-mark">' + mark + '</span>' + s + '</div>';
  }).join('');

  var rows = [];
  (V.addresses || []).forEach(function(a) { rows.push({ name: 'This network', ip: a.ip }); });
  var here = location.hostname;
  if (secureHost(here) && !rows.some(function(r) { return r.ip == here; })) rows.push({ name: 'The address you’re using', ip: here });
  var show = (st == 'on' || st == 'expired') && rows.length;
  q('.ss-sa-addrs').hidden = !show;
  q('.ss-sa-list').innerHTML = !show ? '' : rows.map(function(r, i) {
    var h = secureHost(r.ip), url = 'https://' + h + ':' + V.port;
    return '<div class="ss-sa-row"><div class="ss-sa-top"><span class="ss-sa-net">' + esc(r.name) + '<span>' + esc(r.ip) + '</span></span>'
      + (copied === i ? '<span class="ss-sa-copied">Copied</span>' : '')
      + '<button type="button" class="nb-ib ss-sa-ib" data-sa-copy="' + esc(url) + '" data-i="' + i + '" title="Copy" aria-label="Copy the secure address for ' + esc(r.ip) + '">' + ic('copy') + '</button>'
      + '<button type="button" class="nb-ib ss-sa-ib' + (qrOpen === i ? ' ss-sa-on' : '') + '" data-sa-qr="' + i + '" title="Show a QR code" aria-expanded="' + (qrOpen === i) + '" aria-label="QR code for the secure address for ' + esc(r.ip) + '">' + ic('qr') + '</button>'
      + '<a class="nb-ib ss-sa-ib" href="' + esc(url) + '/app/index.html" target="_blank" rel="noopener" title="Open" aria-label="Open the secure address for ' + esc(r.ip) + '">' + ic('open') + '</a></div>'
      + '<div class="ss-sa-url">https://<wbr><b>' + esc(r.ip.replace(/\./g, '-')) + '</b>.<wbr>' + esc(V.code) + '.<wbr>' + esc(V.zone) + '<wbr>:' + V.port + '</div>'
      + (qrOpen === i ? '<div class="ss-sa-qr">' + nbQRsvg(url + '/app/index.html', 128) + '<p>Scan it with the phone’s camera. The phone has to be on the same network as this device.</p></div>' : '') + '</div>';
  }).join('');
  // what the addresses are, and the device code, in the ⓘ (§X.13)
  q('.ss-sa-info').innerHTML = !show || !me.ui ? '' : me.ui.info({ name: 'Secure addresses',
    text: ['One address per network this device is on. If an address changes, its secure address follows by itself.',
           'The “open securely” card uses them, so nobody has to type one.',
           'The device code is made from this device’s peer key, so only this device can get certificates for its addresses.'],
    details: V.code ? [{ title: 'Device code', value: String(V.code) }] : [] });
};

SA.addEventListener('click', function(e) {
  var c = e.target.closest('[data-sa-copy]');
  if (c) {
    var i = +c.getAttribute('data-i'), url = c.getAttribute('data-sa-copy');
    var done = function() { copied = i; me.renderSecure(); setTimeout(function() { copied = null; me.renderSecure(); }, 1400); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, done);
    else { var t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (x) {} t.remove(); done(); }
    return;
  }
  var qb = e.target.closest('[data-sa-qr]');
  if (qb) { var n = +qb.getAttribute('data-sa-qr'); qrOpen = qrOpen === n ? null : n; return me.renderSecure(); }
  var b = e.target.closest('[data-sa]'); if (!b) return;
  var a = b.getAttribute('data-sa');
  b.disabled = true;
  if (a == 'renew') { V.status = 'working'; V.step = 0; me.renderSecure(); call('renew', function() { load(watch); }); setTimeout(function() { load(watch); }, 400); return; }
  call(a, function(v) { if (v) V = v; me.renderSecure(); watch(); });
});
SS.querySelectorAll('input[name=ss-bind]').forEach(function(r) { r.addEventListener('change', function() { me.renderSecure(); }); });
onSettingsOpen(function() { copied = null; qrOpen = null; load(watch); });
})();
