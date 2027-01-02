var me = this;
var ME = document.getElementById(me.UUID);

// The 3D constellation is the SCENE FACET on peer.peer, run IN THIS PAGE
// by the stock-mountable bench 'player' control (the app.scenegraph
// idiom, one generation later — no iframe, one document, one debugger).
// This control keeps everything else: the peer data feed, the force
// layout, the dialogs, and the headsup panel. The bridge is the player's
// direct api: setState in (peers/connections/positions), onstate out
// (focus — tap toggles — opens/closes headsup).

me.peers = [];

// F4: app.scenehost.addControl is async — the key lands in byId/children only
// after its awaits — so overlapping syncPeers calls (waitReady and the
// send_info callback both fire it) would add the same peer twice. me.adding
// marks the in-flight adds, keyed by peer id.
me.adding = {};

// F6 + F15: ONE source of truth for a peer's link state, shared by the orb's
// tint (peer.peer_model) and the panel's dots (peer.headsup) so sphere and
// dots always read as the same colour. Hues are tint()'s, frozen at full
// strength (hsl 132/212/48, s .46/.48/.60, l .54) as one hex per kind.
var STATUS_COLORS = { tcp: '#54c069', udp: '#5186c2', relay: '#d0b443', down: '#9e9e9e' };
var STATUS_LABELS = { tcp: 'TCP', udp: 'UDP', relay: 'Relay', down: 'Disconnected' };
document.body.peerstatus = function(p, now){
  p = p || {};
  if (!now) now = Date.now();
  var kind = p.tcp ? 'tcp' : p.udp ? 'udp' : (p.relay || p.connected) ? 'relay' : 'down';
  var age = p.last_contact ? Math.max(0, now - p.last_contact) : Infinity;
  var f = 0;
  if (isFinite(age)) {
    if (age <= 30000) f = 1;
    else if (age < 900000) f = 1 - (age - 30000) / (900000 - 30000);
  }
  var dots = kind == 'down' ? 0 : age <= 30000 ? 3 : age <= 300000 ? 2 : 1;
  // FC5: added by code or address, knocking, never connected yet (a peer
  // that ever connected has a latency from peer info). label and detail are
  // the words the list AND the panel say, so one state has one name.
  var waiting = kind == 'down' && peerHasKnock(p) && !p.latency;
  var label = waiting ? 'Waiting for first connection' : STATUS_LABELS[kind];
  var detail = waiting
    ? ((p.knock_state && p.knock_state.since_ms >= 600000) ? 'trying every few minutes' : 'trying every 30 s')
    : 'last check ' + (!isFinite(age) ? 'unknown'
      : age < 60000 ? Math.round(age / 1000) + ' s ago'
      : age < 3600000 ? Math.round(age / 60000) + ' min ago'
      : Math.round(age / 3600000) + ' h ago');
  return { kind: kind, color: STATUS_COLORS[kind], freshness: f, dots: dots, waiting: waiting, label: label, detail: detail };
};

// The kit (DESIGN.md Part X, docs/kit.md): the page needs app.ui's version 5
// (drawers, popovers, switches, toasts, the spot under a title bar, uiReady
// once the header is decided). On an older Newbound it says so instead of
// breaking: Peers can arrive on a device through Update all.
var UI = null;
function tooOld(){
  if (ME.querySelector('.peers-old')) return;
  var w = ME.querySelector('.wrap');
  if (w) w.hidden = true;
  var d = document.createElement('div');
  d.className = 'peers-old';
  d.setAttribute('role', 'alert');
  d.innerHTML = '<h1>Peers</h1><p>This app needs a newer Newbound on this device. Update Newbound in Peers on another device.</p>'
    + '<p><a href="../app/index.html">All apps</a></p>';
  ME.appendChild(d);
}
me.uiReady = function(ui){
  UI = me.ui = ui;
  if (!(ui.version >= 5)) { tooOld(); return; }
  var old = ME.querySelector('.peers-old');
  if (old) old.remove();
  ME.querySelector('.wrap').hidden = false;
  kitPlates(ui);
  peersTabs(ME.querySelector('.addusernavbar'));
  litFollow();
  startPeers();
};

// The plates (§X.6) are the shared header (app:header): it draws ⌂, the
// title, Newbound search, Show details, ⚙, ?, the bell and You and fits them
// as in every app. Here ⌂ and the title go on the left plate with the online
// pill after them; the connection bar and the spot for banners the header
// puts under itself move under the plates (.peers-under, above the scene and
// the peer panel); ⚙ opens Peers settings (the moons) and ? the kit's help.
function gearEl(){ return ME.querySelector('.peers-hdr .nb-hdr-gear'); }
function kitPlates(ui){
  var ctl = ME.querySelector('.peers-hdr');
  var under = ME.querySelector('.peers-under');
  function pull(){
    [].slice.call(ctl.children).forEach(function(c){
      if (c.classList.contains('nb-connbar') || c.classList.contains('nb-slot')) under.appendChild(c);
    });
  }
  new MutationObserver(pull).observe(ctl, { childList: true });
  var done = false;
  function plates(){
    var hdr = ctl.querySelector('.nb-hdr');
    if (done || !hdr) return;
    done = true;
    var left = document.createElement('div');
    left.className = 'peers-plate-l';
    hdr.insertBefore(left, hdr.firstChild);
    // ⌂ (and ‹ in its place on phones), then the title
    [].slice.call(hdr.children).forEach(function(c){ if (c !== left && !c.classList.contains('nb-hdr-right')) left.appendChild(c); });
    var pill = ME.querySelector('.peers-online');
    if (pill) hdr.querySelector('.nb-hdr-path').appendChild(pill);
    var g = gearEl();
    if (g) { g.setAttribute('aria-haspopup', 'dialog'); g.setAttribute('aria-expanded', moonSetOpen() ? 'true' : 'false'); }
    hookHelp(hdr.querySelector('.nb-hdr-help'));
    pull();
    // the view may have started before the header was in
    if (me.view) markTab(me.view == 'flat' ? 'flat' : '3d');
    hdrSize();
  }
  plates();
  if (!done) document.addEventListener('nb-header-ready', plates);
  // the 3D | Flat tabs (above: onViewTab)
  ME.addEventListener('nb-header-tab', onViewTab);
  // ⚙ opens Peers settings, and closes it when it's open
  ME.addEventListener('nb-header-settings', function(){ if (moonSetOpen()) closeMoonSettings(); else openMoonSettings(); });
}

// ? (§X.2): the header's ? opens the kit's help panel (app.ui's ui.help,
// ui.version 6) with the Peers guide from this library; opening it, by ?,
// the key or #help, closes a peer's panel and the moon settings first, one
// floating piece at a time.
function hookHelp(btn){
  if (!btn) return;
  if (UI.help) {
    UI.help.mount({ btn: btn, onOpen: function(){ closeMoonSettings(false); closePanel(); } });
    return;
  }
  btn.addEventListener('click', function(e){ e.preventDefault(); openHelp(this); });
}
// An app.ui older than version 6 has no ui.help: a short panel and the
// online guide, as before.
function openHelp(from){
  if (!UI) return;
  closeMoonSettings(false);
  closePanel();
  var b = document.createElement('div');
  b.className = 'peers-help-b';
  var p1 = document.createElement('p');
  p1.textContent = 'Peers shows the devices this Newbound is connected to. Click an orb to open its panel; Add device connects a new one; Update all brings your peers up to date.';
  var p2 = document.createElement('p');
  p2.textContent = 'Help inside Newbound is a work in progress. Until it’s here, the guide is online:';
  var a = document.createElement('a');
  a.href = 'https://github.com/mraiser/newbound/blob/master/docs/apps/peers/guide.md';
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'Peers guide';
  var p3 = document.createElement('p');
  p3.appendChild(a);
  b.appendChild(p1); b.appendChild(p2); b.appendChild(p3);
  UI.drawer({ title: 'Peers help', body: b, from: from });
}

// Tabs inside a drawer (Alex's Dec 20 answer: a 40 px row under the drawer's
// head, the header's tab style). Arrow keys move between them; each tab's
// .click() still selects it, as the old navbar's did.
function peersTabs(bar){
  if (!bar || bar.peersTabs) return;
  bar.peersTabs = true;
  var tabs = [].slice.call(bar.querySelectorAll('[role=tab]'));
  var root = bar.parentElement;
  function pick(t, focus){
    tabs.forEach(function(x){
      var on = x === t;
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      x.tabIndex = on ? 0 : -1;
      var panel = root.querySelector(':scope > .tab-content.' + x.dataset.id);
      if (panel) panel.hidden = !on;
    });
    if (focus) t.focus();
  }
  tabs.forEach(function(t){
    t.addEventListener('click', function(){ pick(t); });
    t.addEventListener('keydown', function(e){
      var i = tabs.indexOf(t), n = -1;
      if (e.key == 'ArrowRight') n = (i + 1) % tabs.length;
      else if (e.key == 'ArrowLeft') n = (i + tabs.length - 1) % tabs.length;
      else if (e.key == 'Home') n = 0;
      else if (e.key == 'End') n = tabs.length - 1;
      if (n < 0) return;
      e.preventDefault();
      pick(tabs[n], true);
    });
  });
  pick(tabs.filter(function(t){ return t.getAttribute('aria-selected') == 'true'; })[0] || tabs[0]);
}

// The dialogs' bodies (.peers-park) move into the kit's drawer or popover
// while open and back when it closes, so every handler stays put.
// a drawer on the right takes the peer panel's place
function closePanel(){
  var hud = document.getElementById('headsupdisplay');
  if (hud && getComputedStyle(hud).display != 'none') onSceneFocus(null);
}
function parkBack(el){ ME.querySelector('.peers-park').appendChild(el); }
function openAddDrawer(from){
  if (!UI) return;
  if (me.addDrawer) return;
  closeMoonSettings(false);
  closePanel();
  var card = ME.querySelector('.addusercard');
  me.addDrawer = UI.drawer({ title: 'Add connection', body: card, from: from, onClose: function(){
    me.addDrawer = null;
    parkBack(card);
    codeOnClose();
  } });
}
function closeAddDrawer(){ if (me.addDrawer) me.addDrawer.close(); }
function openUpdatePop(from){
  if (!UI) return;
  closeMoonSettings(false);
  var card = ME.querySelector('.updateallpeerscard');
  me.updatePop = UI.pop(from, { title: 'Update peers', body: card, onClose: function(){
    me.updatePop = null;
    parkBack(card);
  } });
}

function peerList(){
  var out = [];
  for (var i in me.peers) out.push(me.peers[i]);
  return out;
}

// The legacy data-bus contract, kept: headsup (and anything else) reads a
// peer's live record from document.getElementById('peer_'+id).DATA. The divs
// are hidden stubs now — the 3D that used to hang off them lives in the
// scene facet.
function upsertPeerDiv(p){
  var d = document.getElementById('peer_' + p.id);
  if (!d) {
    d = document.createElement('div');
    d.id = 'peer_' + p.id;
    d.style.display = 'none';
    ME.appendChild(d);
  }
  d.DATA = p;
}

function syncPeerData(){
  // Each orb drives its own physics now. The feed's job is just to keep each
  // orb's data record fresh (display name, transport, last-contact) so its
  // tint and label stay honest — and to add/remove instances as peers arrive
  // and leave (syncPeers).
  var list = peerList();
  for (var i in list) {
    var p = list[i];
    var inst = me.host && me.host.byId && me.host.byId(p.id);
    if (inst) {
      inst.me.data = p;
      // the orb's moons ride beside its record, never on it (headsup reads the record)
      inst.me.moons = MOONS.kinds ? moonSlots(p) : [];
    }
  }
}

// The panel is a HEADS-UP DISPLAY: it floats OVER a full-bleed canvas and
// never reflows the world it hovers on. Narrowing the viewer to make room
// was tried and rejected for exactly that reason — a HUD that pushes the
// scene aside is a sidebar. The cost is real and stated (DEVIATIONS 22):
// the panel is position:fixed over the right edge and mostly opaque, so an
// orb underneath it cannot be tapped until you drag the view to bring that
// orb clear. Tap-to-close and switching peers work on any orb you can see.

function animateWidth(el, target, ms, cb){
  try {
    var anim = el.animate([{ width: target + 'px' }], { duration: ms, easing: 'ease' });
    anim.onfinish = function(){ el.style.width = target + 'px'; if (cb) cb(); }
  } catch (x) {
    el.style.width = target + 'px';
    if (cb) cb();
  }
}

// 7b: the panel's width is the viewer's own setting. One stored width
// per browser profile (localStorage, try/catch — private mode throws),
// clamped to [360, 90vw]; the open animation goes to it (420 at first), and
// the #hudresizer strip on the panel's left edge drags it live. Pointer
// capture keeps the drag's moves on the strip, so text never selects
// and the scene behind never sees a tap.
var HUD_MIN = 360, HUD_W_KEY = 'peer.headsup.width';
function hudMax(){ return Math.floor(window.innerWidth * 0.9); }
function hudWidth(){
  // the kit drawer's 420 px (--drawer-width) until you drag it (Alex's Dec 20 answer A)
  var w = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--drawer-width'), 10) || 420;
  try {
    var s = localStorage.getItem(HUD_W_KEY);
    if (s) w = parseInt(s, 10) || w;
  } catch (x) {}
  return Math.max(HUD_MIN, Math.min(hudMax(), w));
}
function placeResizer(w){
  var el = document.getElementById('headsupdisplay');
  var r = document.getElementById('hudresizer');
  if (!r || !el || getComputedStyle(el).display == 'none') return;
  r.style.right = (w - 3) + 'px';
  r.style.display = 'block';
}
function hideResizer(){
  var r = document.getElementById('hudresizer');
  if (r) r.style.display = 'none';
}
(function(){
  var r = document.getElementById('hudresizer');
  if (!r) return;
  var dragging = false;
  r.addEventListener('pointerdown', function(ev){
    if (ev.button !== 0) return;
    var el = document.getElementById('headsupdisplay');
    if (!el || getComputedStyle(el).display == 'none') return;
    dragging = true;
    r.classList.add('dragging');
    if (r.setPointerCapture) try { r.setPointerCapture(ev.pointerId); } catch (x) {}
    document.body.style.userSelect = 'none';
    ev.preventDefault();
  });
  r.addEventListener('pointermove', function(ev){
    if (!dragging) return;
    var el = document.getElementById('headsupdisplay');
    var w = Math.round(el.getBoundingClientRect().right - ev.clientX);
    w = Math.max(HUD_MIN, Math.min(hudMax(), w));
    el.style.width = w + 'px';
    placeResizer(w);
    ev.preventDefault();
  });
  function endDrag(){
    if (!dragging) return;
    dragging = false;
    r.classList.remove('dragging');
    document.body.style.userSelect = '';
    var el = document.getElementById('headsupdisplay');
    try { localStorage.setItem(HUD_W_KEY, String(el.offsetWidth)); } catch (x) {}
  }
  r.addEventListener('pointerup', endDrag);
  r.addEventListener('pointercancel', endDrag);
  // the css max-width (90%) clips the panel when the window shrinks —
  // keep the style width and the strip honest with it
  window.addEventListener('resize', function(){
    var el = document.getElementById('headsupdisplay');
    if (!el || getComputedStyle(el).display == 'none' || el.offsetWidth < 40) return;
    var w = Math.max(HUD_MIN, Math.min(hudMax(), el.offsetWidth));
    el.style.width = w + 'px';
    placeResizer(w);
  });
})();

// CAMERA FOCUS: tapping an orb flies the camera in to it from the orb's
// outside (the rest of the network behind it) and a little above it
// (VIEW_PHI: 15 degrees over the orb's level, never from underneath). The
// camera is the viewer's the whole time: a drag or the wheel ends the fly-in
// and from then on orbit / pan / zoom work as usual, while the orbit target
// keeps riding along with the orb (orbs never stop drifting) so the orb
// stays put on screen. The headsup panel covers the right edge: the stage's
// view inset keeps the picture's centre in the part still visible. Closing
// the panel by any path flies back out to the whole network. The camera is
// driven through the stage's public getPose / flyTo / setViewInset only.
var FOCUS_DIST = 5;                         // how close the fly-in brings the camera
var VIEW_PHI = (90 - 15) * Math.PI / 180;   // fly-in angle, from straight up
var camFocus = null;   // { id, raf, last, free, held, at, back } while a peer is focused
(function(){
  // the viewer's own drag or wheel on the canvas ends the fly-in
  var v = ME.querySelector('.viewer');
  if (!v) return;
  function takeOver(ev){
    if (camFocus && ev.target && ev.target.tagName == 'CANVAS') camFocus.free = true;
  }
  v.addEventListener('pointermove', function(ev){ if (ev.buttons) takeOver(ev); }, true);
  v.addEventListener('wheel', takeOver, { capture: true, passive: true });
})();
function focusStage(){
  var st = me.host && me.host.stage;
  return st && !st.headless && st.flyTo && st.getPose ? st : null;
}
// px of the canvas's right edge the headsup panel covers (0 when closed,
// or when it is so wide there is no picture left worth centring)
function hudInset(st){
  var hud = document.getElementById('headsupdisplay');
  var cv = st.canvas || ME.querySelector('.viewer canvas');
  var cw = cv ? cv.clientWidth : 0;
  var hw = hud && getComputedStyle(hud).display != 'none' ? hud.offsetWidth : 0;
  return cw > 0 && hw < cw * 0.7 ? hw : 0;
}
function focusCamera(id){
  var st0 = focusStage();
  if (!st0) return;
  if (camFocus) {   // switching peers: fly in again to the new one
    camFocus.id = id; camFocus.free = false; camFocus.held = false; camFocus.at = null;
    return;
  }
  // remember how far the camera is from 0,0,0 now: closing restores it
  var c0 = camPos(st0.getPose());
  camFocus = { id: id, raf: 0, last: performance.now(), free: false, held: false, at: null,
               back: Math.sqrt(c0.x * c0.x + c0.y * c0.y + c0.z * c0.z),
               phi0: st0.getPose().phi };
  function step(now){
    if (!camFocus) return;
    var st = focusStage();
    if (!st || !ME.isConnected) { camFocus = null; return; }
    var dt = Math.min(0.1, (now - camFocus.last) / 1000);
    camFocus.last = now;
    if (st.setViewInset) st.setViewInset(hudInset(st));
    var inst = me.host.byId && me.host.byId(camFocus.id);
    if (inst && inst.rig) {
      var p = inst.rig.pos, pose = st.getPose(), t = pose.target;
      var k = 1 - Math.exp(-dt * 6);   // frame-rate independent ease
      var to = {};
      if (camFocus.held && camFocus.at) {
        // centred once: carry the target along with the orb's drift, so a
        // pan the viewer makes from here stays where they put it
        to.target = { x: t.x + p.x - camFocus.at.x, y: t.y + p.y - camFocus.at.y,
                      z: t.z + p.z - camFocus.at.z };
      } else {
        to.target = { x: t.x + (p.x - t.x) * k, y: t.y + (p.y - t.y) * k, z: t.z + (p.z - t.z) * k };
        var gx = p.x - t.x, gy = p.y - t.y, gz = p.z - t.z;
        if (gx * gx + gy * gy + gz * gz < 0.0004) camFocus.held = true;
      }
      if (!camFocus.free) {
        // the fly-in: swing round to the orb's outside (seen from above, the
        // camera sits on the line from the origin out through the orb) and
        // settle at VIEW_PHI and FOCUS_DIST
        var th = pose.theta;
        if (p.x * p.x + p.z * p.z > 0.0025) th = Math.atan2(p.x, p.z);
        var dth = th - pose.theta;
        dth = Math.atan2(Math.sin(dth), Math.cos(dth));   // shortest way round
        to.theta = pose.theta + dth * k;
        to.phi = pose.phi + (VIEW_PHI - pose.phi) * k;
        to.dist = pose.dist + (FOCUS_DIST - pose.dist) * k;
      }
      st.flyTo(to, 0);
      camFocus.at = { x: p.x, y: p.y, z: p.z };
    }
    camFocus.raf = requestAnimationFrame(step);
  }
  camFocus.raf = requestAnimationFrame(step);
}
function releaseCamera(){
  litOpen(null);   // the panel closed, by any path: its orb's light goes down
  if (!camFocus) return;
  cancelAnimationFrame(camFocus.raf);
  var f = camFocus;
  camFocus = null;
  var back = f.back;
  var st = focusStage();
  if (!st) return;
  // Pull straight back along the line the camera is on (origin -> camera)
  // until it is as far from 0,0,0 as it was before the peer was selected,
  // looking at the origin again.
  var here = st.getPose();
  var c = camPos(here);
  var cl = Math.sqrt(c.x * c.x + c.y * c.y + c.z * c.z);
  var th = here.theta, ph = here.phi;
  if (cl > 0.05) {
    th = Math.atan2(c.x, c.z);
    ph = Math.max(0.1, Math.min(Math.PI - 0.1, Math.acos(c.y / cl)));
  }
  // ... but never lower than the overview the viewer had before the tap: an
  // orbit underneath the orb doesn't leave the whole network seen from below
  if (f.phi0 > 0) ph = Math.min(ph, f.phi0);
  var dth = th - here.theta;
  dth = Math.atan2(Math.sin(dth), Math.cos(dth));   // shortest way round
  st.flyTo({ target: { x: 0, y: 0, z: 0 }, dist: back > 0.05 ? back : here.dist,
             theta: here.theta + dth, phi: ph }, 500);
  // the panel slides shut: let the picture's centre follow it back
  if (!st.setViewInset) return;
  var t0 = performance.now();
  (function follow(){
    if (camFocus) return;   // a new peer was tapped: its loop owns the inset
    var s = focusStage();
    if (!s) return;
    var done = performance.now() - t0 > 600;
    s.setViewInset(done ? 0 : hudInset(s));
    if (!done) requestAnimationFrame(follow);
  })();
}
// where the camera is, from an orbit pose (target + dist along theta/phi)
function camPos(p){
  var s = Math.sin(p.phi);
  return { x: p.target.x + p.dist * s * Math.sin(p.theta),
           y: p.target.y + p.dist * Math.cos(p.phi),
           z: p.target.z + p.dist * s * Math.cos(p.theta) };
}

// focus flows back from the scene (tap toggles): open/close the headsup panel
function onSceneFocus(value){
  var el = document.getElementById('headsupdisplay');
  // one floating piece at a time (docs/kit.md): a peer's panel closes the
  // kit's popover or drawer (Add connection, Update peers, help)
  if (value && UI && UI.closePop) UI.closePop();
  litOpen(value || null);
  if (!value) {
    stopHudWatch();
    hideResizer();
    releaseCamera();
    animateWidth(el, 0, 300, function(){ el.style.display = 'none'; });
    return;
  }
  var p = null;
  var list = peerList();
  for (var i in list) if (list[i].id == value) p = list[i];
  if (!p) return;
  closeMoonSettings(false);
  moonAskNow(value);
  focusCamera(value);
  el.style.width = '0px';
  el.style.display = 'block';
  // 7b: the open animation goes to the viewer's stored width, not 680
  var w = hudWidth();
  animateWidth(el, w, 300, function(){ placeResizer(w); });
  installControl(el, 'peer', 'headsup', function(api){}, p);
  watchHud();
}

// headsup closes itself from its own close icon without telling anyone —
// while focus is set, watch the panel's visibility and clear focus when it
// vanishes by ANY path (icon, popup machinery, whatever), so the scene's
// selection halo always tracks the HUD. The width is only a verdict when the
// panel is at rest: mid-open it is legitimately narrow, and a watcher that
// read it then would close the panel it was hired to follow.
var hudWatch = null;
function watchHud(){
  if (hudWatch) return;
  hudWatch = setInterval(function(){
    var el = document.getElementById('headsupdisplay');
    if (!el || !el.isConnected) { stopHudWatch(); return; }
    if (el.getAnimations && el.getAnimations().length > 0) return;
    if (getComputedStyle(el).display == 'none' || el.offsetWidth < 40) {
      hideResizer();   // 7b: headsup's own ✕ closes without telling anyone too
      stopHudWatch();
      releaseCamera(); // the panel's own ✕ also gives the camera back
    }
  }, 150);
}
function stopHudWatch(){
  if (hudWatch) { clearInterval(hudWatch); hudWatch = null; }
}

// F18a: without WebGL the page was black apart from the local device box —
// no way to reach a peer. Detect it (own context probe, scenehost's own
// headless verdict, or a host that never becomes ready within 5 s) and show
// a plain peer list in place of the canvas. ?view=list forces the list even
// with WebGL — the test switch, also handy on slow machines.
me.listMode = false;

// §X.6: the floor grid in Newbound dark green (--grid-3d) on the black canvas.
// Half-Light (and a look made from it) draws the mockup's floor instead: a
// larger grid, 1 unit a square, well under the orbs (y -1.35), brightest
// round the middle and fading into the dark by 15.5 units, so it has no
// edge. Graphite keeps the lit 10 x 10 square.
function peersGrid(){
  var c = getComputedStyle(document.documentElement).getPropertyValue('--grid-3d').trim();
  if (me.lit) return { color: c, center: c, opacity: 0.665, fade: 15.5, size: 26, divisions: 26, y: LIT_FLOOR };
  return { color: c, center: c, opacity: 0.42 };
}

// ── Half-Light's light (HALF-LIGHT.md "The light", X.6) ──────────────────────
// A theme restyles the kit's parts only (docs/themes.md): it can't reach a
// 3D scene or Peers' own plates and card. So Peers asks which look is on:
// Half-Light, or a look made from it (ui.theme.base; a draft tried in a tab
// has no base yet, and then the kit's own verdict counts: no flat sheet).
// In those looks the floor fades into the dark, each orb has a soft light
// round it and the one you point at or open lights the floor under it
// (peer_model), the header floats on a soft shade with no plates, and the
// This device card is the room's glass (.peers-lit in the css), and help
// opens over the map, the page and the header staying where they are
// (HALF-LIGHT.md: "On Atlas and Peers the help opens over the map"; the
// kit's ui.panelsOver, in 3D). Graphite and the looks made from it stay exactly as
// before, help beside the page. Followed live: a look
// switched here or in another tab changes the scene without a reload.
var LIT_FLOOR = -1.35;
me.lit = false;
function litLook(){
  var id = document.documentElement.getAttribute('data-theme') || 'graphite';
  var b = UI && UI.theme && UI.theme.base ? UI.theme.base(id) : null;
  if (b) return b == 'half-light';
  return id != 'graphite' && !document.getElementById('nb-flat-css');
}
function litApply(){
  var on = litLook();
  ME.classList.toggle('peers-lit', on);
  litPanels();
  if (on == me.lit) return;
  me.lit = on;
  var h = me.host;
  if (!h) return;
  if (h.hostData) h.hostData.lit = on ? { floor: LIT_FLOOR } : null;
  if (h.stage && h.stage.setEnv) h.stage.setEnv({ grid: peersGrid() });
  litCamera(500);
}
// Where the camera starts (Alex's pick, peers-camera B): in Half-Light the
// mockup's 20.6 degrees over the floor, so there's a horizon and the floor
// runs into the dark behind the orbs; in Graphite the stage's own start
// (about 30 degrees), as before. Only the height changes: the same distance
// and the same side. "Never lower than the overview" (releaseCamera) follows
// it by itself. A look switched while the camera is still at the other
// look's start moves it to this one's; a camera the viewer moved, or one
// flown in to a peer, stays where it is.
var LIT_PHI = (90 - 20.6) * Math.PI / 180;   // from straight up
me.homePhi = null;                            // the stage's own start
function litCamera(ms){
  var st = focusStage();
  if (!st || camFocus || me.homePhi == null) return;
  var want = me.lit ? LIT_PHI : me.homePhi, was = me.lit ? me.homePhi : LIT_PHI;
  var phi = st.getPose().phi;
  if (Math.abs(phi - want) < 1e-3 || Math.abs(phi - was) > 1e-3) return;
  st.flyTo({ phi: want }, ms);
}
// help over the map: the 3D view only (Flat is a page, and help goes beside it)
function litPanels(){ if (UI) UI.panelsOver = !!ME.classList.contains('peers-lit') && !ME.classList.contains('peers-isflat'); }
// the open peer's orb is the lamp (peer_model reads hostData.open)
function litOpen(id){ if (me.host && me.host.hostData) me.host.hostData.open = id; }
function litFollow(){
  litApply();
  ['nb-theme', 'nb-theme-try', 'nb-theme-device'].forEach(function(ev){ document.addEventListener(ev, litApply); });
}

function probeWebGL(){
  try {
    var c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (x) { return false; }
}

// FC5: whether a peer has a first-connection knock list (an array, or the
// JSON text a saved record brings back).
function peerHasKnock(p){
  var k = p && p.knock;
  if (Array.isArray(k)) return k.length > 0;
  return typeof k == 'string' && k.trim().length > 2;
}

// ── 3D or Flat (the header's tabs) ──────────────────────────────────────────
// Peers shows the devices two ways: 3D (the orbs) and Flat (a table, the
// kit's ui.table, §X.22), with the same panel and the same actions. The
// header's 3D | Flat tabs switch; Peers settings → View shows the same
// choice. It's kept in this browser (localStorage peer.view: auto, 3d or
// flat), because whether 3D runs well depends on the device you look from,
// not on the person or the device you look at. Auto: Flat without WebGL or
// on a small ARM Linux board (a Raspberry Pi, a Radxa), else 3D; and when 3D
// draws under 24 frames a second in its first seconds, it asks once (Use
// Flat / Keep 3D). While Flat shows, the 3D scene isn't mounted (switching
// disposes it), so nothing draws. ?view=list still opens Flat for that visit.
// me.listMode is "Flat shows", the name the rest of the page already knows.
var VIEW_KEY = 'peer.view', VIEW_ASKED = 'peer.view.asked', VIEW_TOLD = 'peer.view.told';
var SLOW_FPS = 24, SLOW_MS = 3000;
var VIEW_WORDS = { '3d': '3D', flat: 'Flat' };
me.view = null;
me.listMode = false;
me.sceneGen = 0;
function lsGet(k){ try { return localStorage.getItem(k); } catch (x) { return null; } }
function lsSet(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (x) {} }
function viewPref(){ var v = lsGet(VIEW_KEY); return v == '3d' || v == 'flat' ? v : 'auto'; }
function setViewPref(v){ lsSet(VIEW_KEY, v == '3d' || v == 'flat' ? v : null); renderViewSetting(); }
// a small ARM Linux board: 3D is slow there
function armBoard(){ var u = navigator.userAgent || ''; return /Linux (aarch64|armv7l|armv8l|arm)/i.test(u) && !/Android/i.test(u); }
function autoView(){ return (!probeWebGL() || armBoard()) ? 'flat' : '3d'; }
function forcedFlat(){ return new URLSearchParams(location.search).get('view') == 'list'; }
function wantedView(){
  if (forcedFlat() || !probeWebGL()) return 'flat';
  var p = viewPref();
  return p == 'auto' ? autoView() : p;
}
// the header's own api (app:header's ME.api) marks the tab
function hdrApi(){
  var e = ME.querySelector('.peers-hdr .nb-hdr');
  while (e && e !== ME && !e.api) e = e.parentElement;
  return e && e.api;
}
function markTab(v){ var a = hdrApi(); if (a && a.setActive) a.setActive(v); }

function setView(v){
  if (v == '3d') show3d(); else showFlat();
  markTab(v == 'flat' ? 'flat' : '3d');
  renderViewSetting();
  // help opens at the part for what's on screen (ui.help.here)
  if (UI && UI.help && UI.help.here) UI.help.here(v == 'flat' ? '3D or Flat' : null);
}
// the header, the banner spot and the This device card sit on the plates in
// 3D; in Flat the header is a bar again and the spot and the card are in the
// page, above the table
function flatPlaces(on){
  ME.classList.toggle('peers-isflat', on);
  litPanels();
  var wrap = ME.querySelector('.wrap'), flat = ME.querySelector('.peers-flat');
  var under = ME.querySelector('.peers-under'), card = ME.querySelector('.thisdev');
  if (on) { flat.parentNode.insertBefore(under, flat); ME.querySelector('.peers-flat-card').appendChild(card); }
  else { wrap.appendChild(under); wrap.appendChild(card); }
  hdrSize();
}
// the peer panel starts under the header bar in Flat
function hdrSize(){
  var w = ME.querySelector('.wrap');
  var h = ME.classList.contains('peers-isflat') && w ? Math.round(w.getBoundingClientRect().height) : 0;
  ME.style.setProperty('--peers-top', h + 'px');
}
if (window.ResizeObserver) new ResizeObserver(hdrSize).observe(ME.querySelector('.wrap'));

function showFlat(){
  if (me.view == 'flat') return;
  closePanel();
  stopScene();
  me.view = 'flat';
  me.listMode = true;
  hideNoGL();
  ME.querySelector('.viewer').hidden = true;
  ME.querySelector('.peers-flat').hidden = false;
  flatPlaces(true);
  flatInit();
  renderPeerList();
  startPoll();
  startMoons();
}
function show3d(){
  if (me.view == '3d') return;
  if (!probeWebGL()) { showNoGL(); return; }
  closePanel();
  me.view = '3d';
  me.listMode = false;
  hideNoGL();
  ME.querySelector('.peers-flat').hidden = true;
  ME.querySelector('.viewer').hidden = false;
  flatPlaces(false);
  mountScene();
}
// the 3D tab where this browser can't draw 3D: a state, with Use Flat
function showNoGL(){
  closePanel();
  stopScene();
  me.view = 'nogl';
  me.listMode = false;
  ME.querySelector('.viewer').hidden = true;
  ME.querySelector('.peers-flat').hidden = true;
  flatPlaces(true);
  var el = ME.querySelector('.peers-nogl');
  el.hidden = false;
  if (UI && UI.state) UI.state(el, { kind: 'error', text: 'This browser can’t draw 3D.', help: 'Try another browser, or stay in Flat: it has everything 3D has.',
    action: { label: 'Use Flat', onClick: function(){ setView('flat'); } } });
}
function hideNoGL(){ var el = ME.querySelector('.peers-nogl'); if (el) { el.hidden = true; el.replaceChildren(); } }

// The 3D constellation is hosted by app:scenehost. This control is the
// front-end: it hosts the canvas + the other UI and ADDs a peer_model
// instance per peer (the host's call). Each orb's own render behavior drives
// its physics (force on itself from its siblings); each orb's click opens
// its headsup. No declarative each-mount, no host-side sim. The host gets
// 5 s to become ready; its own GL-less verdict (api.headless) also means the
// orbs can't draw, and Flat shows instead. A mount that a switch to Flat
// overtook disposes itself once it's ready.
function mountScene(){
  var gen = ++me.sceneGen;
  clearTimeout(me.hostTimer);
  me.hostTimer = setTimeout(function(){ if (gen == me.sceneGen && me.view == '3d') fallFlat(); }, 5000);
  installControl(ME.querySelector('.viewer'), 'app', 'scenehost', function(api){
    if (gen != me.sceneGen || me.view != '3d') { disposeHost(api); return; }
    me.host = api;
    api.waitReady(function(){
      if (gen != me.sceneGen || me.view != '3d') { disposeHost(api); return; }
      clearTimeout(me.hostTimer);
      if (api.headless) { fallFlat(); return; }
      api.hostData = { onFocus: onSceneFocus, onMoon: onSceneMoon, lit: me.lit ? { floor: LIT_FLOOR } : null, open: null };
      // the look changed while the scene was loading: its floor follows
      if (me.gridLit != me.lit && api.stage && api.stage.setEnv) api.stage.setEnv({ grid: peersGrid() });
      // the camera's start for this look (Half-Light starts lower)
      var st = focusStage();
      me.homePhi = st ? st.getPose().phi : null;
      if (st && me.lit) st.flyTo({ phi: LIT_PHI }, 0);
      api.setState('onSceneHover', onSceneHover);
      syncPeers();
      startFeed();
      measureScene(gen);
    });
  }, { env: { grid: (me.gridLit = me.lit, peersGrid()) } });
}
function disposeHost(h){
  if (!h) return;
  if (h.dispose) { try { h.dispose(); } catch (x) {} }
  else if (h.waitReady) h.waitReady(function(){ if (h.dispose) try { h.dispose(); } catch (x) {} });
}
function stopScene(){
  me.sceneGen++;
  clearTimeout(me.hostTimer);
  if (me.feed) { clearInterval(me.feed); me.feed = null; }
  if (camFocus) { cancelAnimationFrame(camFocus.raf); camFocus = null; }
  me.adding = {};
  var h = me.host;
  me.host = null;
  disposeHost(h);
  ME.querySelector('.viewer').replaceChildren();
}
// the scene couldn't start here: Flat for this visit (the pick stays), and
// say why, even when 3D was picked
function fallFlat(){
  setView('flat');
  tellAutoFlat(true);
}

// Auto, 3D: count the frames for 3 s (after the first half second); under
// 24 a second, ask once in the spot under the header. The answer is kept.
function measureScene(gen){
  if (viewPref() != 'auto' || lsGet(VIEW_ASKED) == '1' || forcedFlat()) return;
  var start = performance.now(), t0 = 0, frames = 0, hid = false;
  function f(now){
    if (gen != me.sceneGen || me.view != '3d') return;
    if (document.hidden) hid = true;
    if (now - start < 500) { requestAnimationFrame(f); return; }
    if (!t0) t0 = now;
    frames++;
    if (now - t0 < SLOW_MS) { requestAnimationFrame(f); return; }
    var fps = Math.round(frames * 1000 / (now - t0));
    if (!hid && fps < SLOW_FPS) askSlow(fps);
  }
  requestAnimationFrame(f);
}
function askSlow(fps){
  if (!UI || !UI.topBanner || me.slowBanner) return;
  var b = me.slowBanner = UI.topBanner({ title: '3D is slow on this device', text: fps + (fps == 1 ? ' frame' : ' frames') + ' a second', dot: 'wait', actions: [
    { label: 'Use Flat', kind: 'secondary', onClick: function(){
      lsSet(VIEW_ASKED, '1'); b.close(); me.slowBanner = null;
      setViewPref('flat'); setView('flat');
      if (UI.toast) UI.toast('Peers opens in Flat from now on.', { action: 'Undo', onAction: function(){ setViewPref('auto'); lsSet(VIEW_ASKED, null); setView('3d'); } });
    } },
    { label: 'Keep 3D', kind: 'quiet', onClick: function(){
      lsSet(VIEW_ASKED, '1'); b.close(); me.slowBanner = null;
      setViewPref('3d');
      if (UI.toast) UI.toast('Peers stays in 3D and won’t ask again.');
    } }
  ] });
}
// Auto chose Flat: say why once, in the spot under the header (✕ keeps it away)
function tellAutoFlat(always){
  if (!UI || !UI.topBanner || me.toldBanner || forcedFlat()) return;
  if (!always && (viewPref() != 'auto' || lsGet(VIEW_TOLD) == '1')) return;
  var gl = probeWebGL();
  var b = me.toldBanner = UI.topBanner({
    text: gl ? 'Showing Flat: 3D is slow on this device.' : 'Showing Flat: this browser can’t draw 3D.',
    actions: gl ? [{ label: 'Try 3D', kind: 'quiet', onClick: function(){ b.close(); me.toldBanner = null; lsSet(VIEW_TOLD, '1'); setViewPref('3d'); setView('3d'); } }] : [],
    dismiss: true,
    onDismiss: function(){ me.toldBanner = null; lsSet(VIEW_TOLD, '1'); }
  });
}

// the tabs: the pick is kept, with Undo
function onViewTab(e){
  var v = e.detail && e.detail.id;
  if (v != '3d' && v != 'flat') return;
  if (v == me.view || (v == '3d' && me.view == 'nogl')) return;
  if (v == '3d' && !probeWebGL()) { showNoGL(); markTab('3d'); return; }
  var before = viewPref();
  if (me.slowBanner) { me.slowBanner.close(); me.slowBanner = null; lsSet(VIEW_ASKED, '1'); }
  if (me.toldBanner) { me.toldBanner.close(); me.toldBanner = null; }
  setViewPref(v);
  setView(v);
  if (UI && UI.toast) UI.toast('Peers opens in ' + VIEW_WORDS[v] + ' from now on.', { action: 'Undo', onAction: function(){ setViewPref(before); setView(wantedView()); } });
}

// Peers settings → View: the same choice as the tabs
function renderViewSetting(){
  var sel = ME.querySelector('.peers-view');
  if (!sel) return;
  var p = viewPref();
  sel.value = p;
  var rule = ME.querySelector('#peers-view-rule');
  if (!rule) return;
  if (p != 'auto') rule.textContent = 'The 3D and Flat tabs change this too. Kept in this browser.';
  else if (!probeWebGL()) rule.textContent = 'Auto opens Flat here: this browser can’t draw 3D.';
  else if (armBoard()) rule.textContent = 'Auto opens Flat here: 3D is slow on this device.';
  else rule.textContent = 'Auto opens 3D here. If 3D is slow, Peers asks once.';
}
(function(){
  var sel = ME.querySelector('.peers-view');
  if (sel) sel.addEventListener('change', function(){ setViewPref(sel.value); setView(wantedView()); });
})();

// ── Flat: the table (ui.table) ──────────────────────────────────────────────
// One row per peer: Name (the ID under it with Show details; the first
// column names the row), Status (the five dots, with words), Connection in
// the panel's words, Activity (each
// moon in words; in 3D they're the moons round its orb), Latency and Last
// check. A row opens the same panel an orb does; its ⋯ holds the quick
// actions (Chat and Open in Atlas only when that app is here; Hard reset
// stays in the panel). The page's own search and the group filter sit right
// of the This device card.
var FLAT = { table: null, find: null, q: '', group: '', det: null, users: {} };
var CONN_WORDS = { tcp: 'Direct', udp: 'Direct · UDP', relay: 'Relay' };
function detailsOn(){ return !!(UI && UI.details && UI.details.on && UI.details.on()); }
function flatInit(){
  if (FLAT.table || !UI || !UI.table) return;
  var findEl = ME.querySelector('.peers-flat-find');
  if (UI.pagefind) FLAT.find = UI.pagefind(findEl, { placeholder: 'Find a peer', onInput: function(v){ FLAT.q = String(v || '').trim().toLowerCase(); renderPeerList(); } });
  var sel = ME.querySelector('.peers-flat-group');
  sel.addEventListener('change', function(){ FLAT.group = sel.value; renderPeerList(); });
  flatTable();
  document.addEventListener('nb-details', function(){ if (me.listMode && FLAT.det != detailsOn()) { flatTable(); renderPeerList(); } });
  flatUsers();
}
function flatTable(){
  FLAT.det = detailsOn();
  FLAT.key = null;
  FLAT.table = UI.table(ME.querySelector('.peers-flat-table'), {
    name: 'peer.flat',
    sort: { id: 'status', dir: 'asc' },
    columns: [
      { id: 'name', label: 'Name', sort: true, text: function(r){ return r.name; }, sub: FLAT.det ? { text: function(r){ return r.id; }, label: 'ID', mono: true, sort: true } : null },
      { id: 'status', label: 'Status', sort: true, width: '224px', pill: function(r){ return { dot: r.dot, text: r.state }; }, value: function(r){ return r.rank; } },
      { id: 'conn', label: 'Connection', width: '128px', text: function(r){ return r.conn; } },
      { id: 'activity', label: 'Activity', text: function(r){ return r.activity; } },
      { id: 'lat', label: 'Latency', num: true, sort: true, width: '96px', text: function(r){ return r.lat == null ? '—' : r.lat + ' ms'; }, value: function(r){ return r.lat == null ? 1e9 : r.lat; } },
      { id: 'last', label: 'Last check', width: '176px', text: function(r){ return r.last; } }
    ],
    rows: [],
    open: function(r){ flatOpen(r.id); },
    actions: flatActions,
    empty: { text: 'No peers yet.', help: 'Add one with Add device on the This device card.' }
  });
  if (!me.peersLoaded) FLAT.table.state({ kind: 'loading', text: 'Looking for your peers…' });
}
// this device's record of each peer: its groups (the filter) and Stay connected
function flatUsers(cb){
  json('../security/users', null, function(r){
    if (r.status == 'ok' && r.data) FLAT.users = r.data;
    flatGroups();
    if (me.listMode) renderPeerList();
    if (cb) cb();
  });
}
function userOf(id){ return FLAT.users[id] || {}; }
function keepOn(id){ var k = userOf(id).keepalive; return k === true || k === 'true'; }
function flatGroups(){
  var sel = ME.querySelector('.peers-flat-group');
  if (!sel) return;
  var seen = {};
  peerList().forEach(function(p){ (userOf(p.id).groups || []).forEach(function(g){ if (g != 'anonymous') seen[g] = 1; }); });
  var gs = Object.keys(seen).sort();
  var key = gs.join('|');
  if (sel.dataset.k == key) return;
  sel.dataset.k = key;
  var v = sel.value;
  sel.replaceChildren();
  var all = document.createElement('option');
  all.value = '';
  all.textContent = 'All groups';
  sel.appendChild(all);
  gs.forEach(function(g){ var o = document.createElement('option'); o.value = g; o.textContent = g; sel.appendChild(o); });
  sel.value = gs.indexOf(v) >= 0 ? v : '';
  FLAT.group = sel.value;
}
function flatActivity(p){
  if (!MOONS.kinds) return '';
  var rows = moonRows(p), said = [];
  rows.filter(function(r){ return r.state == 'show'; }).forEach(function(r){ said.push(moonWords(r.kind, r.entry || {}, p.name || '').short); });
  if (moonLocked(rows).length) said.push('Not shared');
  return said.join(' · ');
}
function flatRows(){
  var now = Date.now(), out = [], det = detailsOn();
  peerList().forEach(function(p){
    if (me.info && p.id == me.info.uuid) return;
    var st = document.body.peerstatus(p, now);
    var down = st.kind == 'down';
    var r = {
      id: p.id,
      name: p.name || p.displayname || p.id,
      // a device never connected yet says it as the panel does (one state, one name)
      state: st.waiting ? st.label : down ? 'Offline' : 'Online',
      dot: st.waiting ? 'wait' : down ? 'off' : 'ok',
      rank: st.waiting ? 1 : down ? 2 : 0,
      online: !down,
      conn: down ? '—' : (CONN_WORDS[st.kind] || '—'),
      lat: !down && p.latency ? Math.round(Number(p.latency)) : null,
      last: st.waiting ? st.detail : String(st.detail || '').replace(/^last check /, ''),
      activity: flatActivity(p) || '—'
    };
    if (FLAT.q && r.name.toLowerCase().indexOf(FLAT.q) < 0 && !(det && p.id.toLowerCase().indexOf(FLAT.q) >= 0)) return;
    if (FLAT.group && (userOf(p.id).groups || []).indexOf(FLAT.group) < 0) return;
    out.push(r);
  });
  out.sort(function(a, b){ var x = a.name.toLowerCase(), y = b.name.toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; });
  return out;
}
// the poll, an UPDATE event or the moons redraw it; the table keeps focus
function renderPeerList(){
  if (!me.listMode || !FLAT.table) return;
  if (!me.peersLoaded) return;
  flatGroups();
  var rows = flatRows();
  var any = peerList().some(function(p){ return !(me.info && p.id == me.info.uuid); });
  // the moons tick every 2 s: draw only when something on screen changed
  var nomatch = !rows.length && any && (FLAT.q || FLAT.group);
  var key = (nomatch ? 'nomatch' : JSON.stringify(rows)) + '|' + FLAT.det;
  if (key == FLAT.key) return;
  FLAT.key = key;
  if (nomatch) FLAT.table.state({ kind: 'nomatch', text: 'No peer matches.' });
  else FLAT.table.setRows(rows);
}
// a row opens the peer's panel; the open peer's row closes it again
function flatOpen(id){
  var el = document.getElementById('headsupdisplay');
  var open = el && getComputedStyle(el).display != 'none' && el.offsetWidth >= 40;
  if (open && me.listFocus == id) { me.listFocus = null; onSceneFocus(null); }
  else { me.listFocus = id; onSceneFocus(id); }
}
function hasLib(name){
  var l = document.body.locallibraries;
  if (!l) return false;
  if (Array.isArray(l)) return l.some(function(x){ return x == name || (x && (x.id == name || x.name == name)); });
  return !!l[name];
}
function flatAsk(title, text, ok, yes){
  if (!UI || !UI.confirm) { if (confirm(text)) yes(); return; }
  UI.confirm({ title: UI.escHTML(title), text: UI.escHTML(text), ok: UI.escHTML(ok), cb: function(go){ if (go) yes(); } });
}
function flatSaid(r, fallback){ if (UI && UI.toast) UI.toast(r && r.status == 'ok' ? fallback : 'Didn’t work: ' + String((r && r.msg) || 'no reply')); }
function flatActions(r){
  var items = [];
  if (r.online) {
    if (hasLib('peerchat')) items.push({ label: 'Chat', onClick: function(){ location.href = '../peerchat/index.html#' + r.id; } });
    if (hasLib('atlas')) items.push({ label: 'Open in Atlas', onClick: function(){ location.href = '../atlas/index.html#focus=' + encodeURIComponent('peer~' + r.id); } });
    items.push({ label: 'Update crates…', onClick: function(){ updateCrates(r); } });
    items.push({ label: 'Restart instance…', onClick: function(){ restartPeer(r); } });
  }
  items.push({ label: keepOn(r.id) ? 'Turn off Stay connected' : 'Turn on Stay connected', onClick: function(){ toggleKeep(r); } });
  return items;
}
// the panel's Update crates, with this device's versions (the panel's own
// starting values): it asks first, then rebuilds that device's platform
function updateCrates(r){
  json('../dev/crate_versions', null, function(mine){
    if (mine.status != 'ok') { flatSaid(mine); return; }
    flatAsk('Update crates on ' + r.name + '?', 'Pin flowlang ' + mine.flowlang + ' / ndata ' + mine.ndata + ' (yours) and rebuild its whole platform. This takes several minutes. Its panel shows how it goes.', 'Update crates', function(){
      json('../peer/remote/' + r.id + '/dev/update_crates', 'flowlang=' + encodeURIComponent(mine.flowlang) + '&ndata=' + encodeURIComponent(mine.ndata), function(x){
        flatSaid(x, 'Updating crates on ' + r.name + '…');
      });
    });
  });
}
function restartPeer(r){
  flatAsk('Restart Newbound on ' + r.name + '?', 'It’s back in about 20 seconds.', 'Restart', function(){
    json('../peer/remote/' + r.id + '/dev/restart_instance', null, function(x){ flatSaid(x, 'Restarting ' + r.name + '…'); });
  });
}
// Stay connected is this device's setting for that peer, saved the panel's
// way: the record's other fields fresh from security/users, never guessed
function toggleKeep(r){
  json('../security/users', null, function(res){
    var u = res.status == 'ok' && res.data ? res.data[r.id] : null;
    if (!u) { flatSaid({ msg: res.status == 'ok' ? 'no local record for this peer' : res.msg }); return; }
    var want = !(u.keepalive === true || u.keepalive === 'true');
    var params = 'id=' + encodeURIComponent(r.id)
      + '&displayname=' + encodeURIComponent(u.displayname || '')
      + '&password=' + encodeURIComponent(u.password || '')
      + '&groups=' + encodeURIComponent(JSON.stringify(u.groups || []))
      + '&keepalive=' + want
      + '&address=' + (u.address ? encodeURIComponent(u.address) : 'null')
      + '&port=' + (u.port ? encodeURIComponent(u.port) : 'null');
    json('../security/setuser', params, function(x){
      flatSaid(x, want ? 'Newbound keeps ' + r.name + ' connected.' : 'Newbound stops keeping ' + r.name + ' connected.');
      flatUsers();
    });
  });
}

// an app.ui so old it never calls uiReady: say so after 8 s, never an empty page
me.ready = function(){
  setTimeout(function(){ if (!UI) tooOld(); }, 8000);
};

// The page starts in uiReady: app.ui calls it only once it's decided this
// person may use Peers (its "needs" check), so someone who can't never
// starts the feed (docs/kit.md).
function startPeers(){
  if (me.started) return;
  me.started = true;
  // 3D or Flat (above): the tab this browser picked, or what Auto picks. In
  // Flat the 3D scene is never mounted.
  var start = wantedView();
  setView(start);
  if (start == 'flat' && !forcedFlat()) tellAutoFlat();

  subscribe_event("peer", "UPDATE", function(data){
    var found = false;
    for (var i in me.peers) {
      if (me.peers[i].id == data.id) { me.peers[i] = data; found = true; }
    }
    if (!found) me.peers.push(data);
    upsertPeerDiv(data);
    syncPeers();
    wakeFeed();
    if (me.listMode) renderPeerList();
  });

  send_peers(function(result){
    me.peers = [];
    for (var i in result.data) {
      me.peers.push(result.data[i]);
      upsertPeerDiv(result.data[i]);
    }
    me.peersLoaded = true;
    send_info(null, null, null, function(result){
      me.info = result.data;
      ME.querySelector('.localpeername').textContent = result.data.name;
      ME.querySelector('.localpeerid').textContent = result.data.uuid;
      ME.querySelector('.localpeerport').textContent = result.data.p2p_port;
      ME.querySelector('.localhttpport').textContent = result.data.http_port;
      showAddresses(result.data.addresses || []);
      updateOnline();

      json('../app/libs', null, function(result) {
        document.body.locallibraries = result.data;
      });

      json('../security/groups', null, function(result){
        if (result.status != 'ok') {
          if (UI) UI.toast('Couldn’t read the groups: ' + String(result.msg || 'no reply'));
        }
        else {
          me.groups = result.data;
          result.data.sort();
          var newhtml = '';
          for (var i in result.data) {
            newhtml += '<option>'+result.data[i]+'</option>';
          }
          // FC5: the CODE and MANUAL tabs each have a group select
          ME.querySelectorAll('.groupselect').forEach(function(sel){
            sel.innerHTML = newhtml;
            sel.value = 'anonymous';
          });
        }
      });

      syncPeers();
      startFeed();
      if (me.listMode) renderPeerList();
      deepLink();
    });
  });
};

// A link to one peer, peer/index.html#peer=<uuid> (Peerchat's "Open in
// Peers"), opens that peer's panel once the peers are loaded and its orb (or
// list row) is there. The hash is dropped so a reload shows the whole view.
function deepLink(){
  var m = /^#(?:peer=)?([0-9a-fA-F-]{36})$/.exec(location.hash);
  if (!m) return;
  var id = m[1];
  try { history.replaceState(null, '', location.pathname + location.search); } catch (x) {}
  var tries = 0;
  (function go(){
    var known = peerList().some(function(p){ return p.id == id; });
    var ready = me.listMode || (me.host && me.host.byId && me.host.byId(id));
    if (known && ready) { if (me.listMode) me.listFocus = id; onSceneFocus(id); return; }
    if (++tries < 80) setTimeout(go, 100);
  })();
}

// Add a peer_model instance per connected peer; remove the ones that left.
// The host's call — each orb then drives itself (physics, tint, label, click).
function syncPeers(){
  updateOnline();
  if (!me.host) return;
  var want = {};
  var list = peerList();
  for (var i in list) {
    var p = list[i];
    // no self-orb: your own position carries no information
    if (me.info && p.id == me.info.uuid) continue;
    want[p.id] = p;
    // F4: skip a peer whose orb exists OR whose add is still in flight
    if (!me.adding[p.id] && (!me.host.byId || !me.host.byId(p.id))) addPeerOrb(p);
  }
  for (var k = me.host.children.length - 1; k >= 0; k--) {
    var inst = me.host.children[k];
    // F4: an in-flight add is not a leftover — its settle handler decides
    if (!want[inst.key] && !me.adding[inst.key]) me.host.removeControl(inst.key);
  }
}

// F4: one guarded add per peer. The flag clears when the host's promise
// settles (success or failure); a peer that left while its add was in
// flight is removed straight away.
function addPeerOrb(p){
  var id = p.id;
  me.adding[id] = true;
  function settled(added){
    delete me.adding[id];
    if (!added) return;
    var gone = !getByProperty(peerList(), 'id', id) || (me.info && id == me.info.uuid);
    if (gone && me.host.byId && me.host.byId(id)) me.host.removeControl(id);
  }
  try {
    var pr = me.host.addControl('peer', 'peer_model', p, id);
    if (pr && pr.then) pr.then(function(){ settled(true); }, function(){ settled(false); });
    else settled(true);
  } catch (x) {
    settled(false);
  }
}

// The feed loop: layout + push every FEED_MS (10Hz). The constellation's
// position ease is {ms:100, curve:linear} — matched to THIS interval so
// waypoints chain into continuous motion (change one, change both; an
// ease shorter than the interval reads as spurts, longer causes snaps).
// SETTLE-AND-SLEEP: molecules come to rest — when kinetic energy stays
// under epsilon the loop stops entirely (true stillness, zero traffic);
// any UPDATE event wakes it. Starts once BOTH the player and the local
// info are ready.
var FEED_MS = 500;   // slow data-sync cadence — orbs drive their own physics
function feedTick(){
  syncPeers();
  syncPeerData();
  // orbs drive their own physics, so the feed's only settle is "nothing to do"
  // — keep a slow cadence to catch tints advancing as last-contact recedes.
}
function startFeed(){
  // F18a: in list mode there is no scene to feed — the list renders off the
  // 10 s poll instead, so headless orb instances are never added.
  if (me.feed || !me.host || !me.info || me.listMode) return;
  feedTick();
  if (!me.feed) me.feed = setInterval(feedTick, FEED_MS);
  startPoll();
  startMoons();
}

// F6: me.peers only changed on UPDATE events, so a quiet-but-connected peer's
// last_contact never advanced and its orb faded to grey. Re-read the peer list
// every 10 s — upsertPeerDiv refreshes the hidden data divs (headsup reads
// them) and the feed loop's syncPeerData pushes the records into the orbs.
// Never faster than 10 s; the timer stops itself once the control is gone.
var POLL_MS = 10000;
function startPoll(){
  if (me.poll) return;
  me.poll = setInterval(function(){
    if (!ME.isConnected) { clearInterval(me.poll); me.poll = null; return; }
    send_peers(function(result){
      if (result.status != 'ok' || !result.data) return;
      me.peers = [];
      for (var i in result.data) {
        me.peers.push(result.data[i]);
        upsertPeerDiv(result.data[i]);
      }
      // Flat: the groups and Stay connected come fresh with each poll
      if (me.listMode) flatUsers();
    });
  }, POLL_MS);
}

function wakeFeed(){
  startFeed();
}

// ── Moons (the peers-moons spec §3.3–3.4, §5.2, §6) ─────────────────────────
// Small moons orbit each orb, one per app on THIS device that declares one
// (data/<lib>/_ASSETS/moons.json, listed by peer.moons.kinds). A "peer" moon
// is that device's own state, asked through this device's server
// (peer.moons.ask: one request per online peer every 30 s, empty parameters
// to the far side, whose own Security decides); a "local" moon (Chats) is
// this device's own data about that peer (../<lib>/<cmd>, every 10 s with
// the peer poll). The numbers live only here, in memory (me.moonState) —
// never in a record, localStorage, a log line or an event. The settings
// (order, what's off, the Alerts group) are one record on this device:
// runtime/peers_moons, admin only.
var MOON_ASK_MS = 30000, MOON_FLIGHT = 2, MOON_TICK_MS = 2000, MOON_LOCAL_MS = 10000;
var MOONS = {
  kinds: null,      // [{moon, lib, name, what, cmd, scope, color, icon, open?}]
  ids: null,        // peer.moons command ids, looked up once
  set: null,        // the peers_moons record as read (normalised by moonSettings)
  local: {},        // moon id -> {by_peer} (last good local reply)
  peers: {},        // peer id -> {at, due, online, states: {moon id: state}}
  flight: 0,
  timer: 0,
  localAt: 0
};
me.moonState = MOONS;

function moonOK(r){ return r && r.status == 'ok'; }

// peer.moons.<name> through app.exec, by command id (looked up once)
function moonCmd(name, args, cb){
  var go = function(){
    var id = MOONS.ids && MOONS.ids[name];
    if (!id) return cb({ status: 'err', msg: 'no command peer.moons.' + name });
    json('../app/exec', 'lib=peer&id=' + encodeURIComponent(id) + '&args=' + encodeURIComponent(JSON.stringify(args || {})), cb);
  };
  if (MOONS.ids) return go();
  json('../app/read', 'lib=peer&id=controls', function(r){
    var ctl = moonOK(r) && r.data && (r.data.list || []).filter(function(c){ return c.name == 'moons'; })[0];
    if (!ctl) return cb({ status: 'err', msg: 'peer.moons not found' });
    json('../app/read', 'lib=peer&id=' + encodeURIComponent(ctl.id), function(r2){
      if (!moonOK(r2) || !r2.data || !r2.data.cmd) return cb({ status: 'err', msg: 'peer.moons not found' });
      MOONS.ids = {};
      r2.data.cmd.forEach(function(c){ MOONS.ids[c.name] = c.id; });
      go();
    });
  });
}

// The settings, with the defaults filled in: every installed kind, saved
// order first, a kind installed since at the bottom (on), Alerts first when
// nothing is saved; the Alerts group defaults to admin (Q3).
function moonSettings(){
  var s = MOONS.set || {};
  var kinds = (MOONS.kinds || []).map(function(k){ return k.moon; });
  var order = [];
  (Array.isArray(s.order) ? s.order : []).forEach(function(id){ if (kinds.indexOf(id) >= 0 && order.indexOf(id) < 0) order.push(id); });
  var fresh = kinds.filter(function(id){ return order.indexOf(id) < 0; });
  if (!Array.isArray(s.order)) fresh.sort(function(a, b){ return (a == 'app.alerts' ? 0 : 1) - (b == 'app.alerts' ? 0 : 1); });
  order = order.concat(fresh);
  var off = (Array.isArray(s.off) ? s.off : []).filter(function(id){ return kinds.indexOf(id) >= 0; });
  var group = typeof s.alerts_group == 'string' && s.alerts_group ? s.alerts_group : 'admin';
  return { order: order, off: off, alerts_group: group, v: 1 };
}
function saveMoonSettings(next, cb){
  MOONS.set = next;
  json('../app/write', 'lib=runtime&id=peers_moons&data=' + encodeURIComponent(JSON.stringify(next))
    + '&readers=' + encodeURIComponent('[]') + '&writers=' + encodeURIComponent('[]'), function(r){
    if (cb) cb(r);
  });
  syncPeerData();
  if (me.listMode) renderPeerList();
}
function moonKind(id){
  var ks = MOONS.kinds || [];
  for (var i = 0; i < ks.length; i++) if (ks[i].moon == id) return ks[i];
  return null;
}

function moonPeer(id){
  var list = peerList();
  for (var i = 0; i < list.length; i++) if (list[i].id == id) return list[i];
  return null;
}
function moonOnline(p){ return !!p && document.body.peerstatus(p).kind != 'down'; }
function moonInGroup(p, g){
  var gs = p && p.groups;
  if (typeof gs == 'string') { try { gs = JSON.parse(gs); } catch (x) { gs = gs.split(','); } }
  return Array.isArray(gs) && gs.indexOf(g) >= 0;
}

// One row per installed kind, in priority order, with its state for peer p:
// show / none / blocked / absent / offline / error / pending / off / notgroup.
function moonRows(p){
  var s = moonSettings(), rows = [];
  var pm = MOONS.peers[p.id] || {};
  var online = moonOnline(p);
  s.order.forEach(function(id){
    var k = moonKind(id);
    if (!k) return;
    var row = { kind: k, state: 'none', entry: null };
    if (s.off.indexOf(id) >= 0) row.state = 'off';
    else if (id == 'app.alerts' && !moonInGroup(p, s.alerts_group)) { row.state = 'notgroup'; row.group = s.alerts_group; }
    else if (k.scope == 'local') {
      var by = MOONS.local[id] && MOONS.local[id].by_peer;
      var e = by && by[p.id];
      if (e && e.show === true) { row.state = 'show'; row.entry = moonClamp(e); }
    }
    else if (!online) row.state = 'offline';
    else {
      var st = pm.states && pm.states[id];
      if (!st) row.state = 'pending';
      else if (st.state == 'error' && st.kept) { row.state = 'show'; row.entry = st.kept; }
      else { row.state = st.state; if (st.state == 'show') row.entry = st; }
    }
    rows.push(row);
  });
  return rows;
}

// The page's own clamp for local replies (peer replies are clamped by ask).
function moonClamp(e){
  var o = { show: true };
  if (typeof e.n == 'number' && e.n >= 0 && isFinite(e.n)) o.n = Math.floor(e.n);
  if (e.badge != null) {
    var b = String(e.badge).replace(/[\u0000-\u001f]/g, '').trim();
    if (/^\d+$/.test(b) && +b > 9) b = '9+';
    b = Array.from(b).slice(0, 4).join('');
    if (b) o.badge = b;
  }
  o.mark = e.mark == 'rec' || e.mark == 'low' ? e.mark : null;
  if (Array.isArray(e.lines)) o.lines = e.lines.slice(0, 5).map(function(l){
    return { n: Math.max(0, Math.floor(+l.n || 0)), what: Array.from(String(l.what || '')).slice(0, 40).join('') };
  });
  return o;
}

// Refused kinds that earn the lock. Alerts is left out: a peer that doesn't
// let this device see its alerts (admin or status) gets no Alerts moon at all.
function moonLocked(rows){
  return rows.filter(function(r){ return r.state == 'blocked' && r.kind.moon != 'app.alerts'; });
}

// The fold (§5.2): up to 3 slots — values first (priority order), then one
// "+N" for the values that didn't fit, then one lock for every refused kind.
function moonSlots(p){
  var rows = moonRows(p);
  var vals = rows.filter(function(r){ return r.state == 'show'; });
  var blocked = moonLocked(rows);
  var room = blocked.length ? 2 : 3;
  var slots = [];
  if (vals.length > room) {
    vals.slice(0, room - 1).forEach(function(r){ slots.push({ type: 'kind', row: r }); });
    slots.push({ type: 'more', rows: vals.slice(room - 1) });
  }
  else vals.forEach(function(r){ slots.push({ type: 'kind', row: r }); });
  if (blocked.length) slots.push({ type: 'lock', rows: blocked });
  return slots;
}

// Asking: one peer.moons.ask per online peer per round, at most MOON_FLIGHT
// in flight, never a peer still in its last round, nothing while hidden.
function moonAsk(id){
  var pm = MOONS.peers[id] || (MOONS.peers[id] = { at: 0, states: {} });
  pm.flying = true; pm.due = false; MOONS.flight++;
  moonCmd('ask', { uuid: id }, function(r){
    pm.flying = false; MOONS.flight = Math.max(0, MOONS.flight - 1);
    pm.at = Date.now();
    if (moonOK(r) && r.data && typeof r.data == 'object') {
      var next = {};
      Object.keys(r.data).forEach(function(mid){
        var st = r.data[mid] || {}, old = pm.states[mid];
        // an error keeps the last good value for one more round, then nothing
        if (st.state == 'error') next[mid] = { state: 'error', kept: old && old.state == 'show' ? old : null };
        else next[mid] = st;
      });
      pm.states = next;
    }
    syncPeerData();
    if (me.listMode) renderPeerList();
    moonPump();
  });
}
function moonPump(){
  if (document.hidden || !MOONS.kinds) return;
  var now = Date.now();
  var list = peerList();
  for (var i = 0; i < list.length && MOONS.flight < MOON_FLIGHT; i++) {
    var p = list[i];
    if (me.info && p.id == me.info.uuid) continue;
    var pm = MOONS.peers[p.id] || (MOONS.peers[p.id] = { at: 0, states: {} });
    var online = moonOnline(p);
    if (online && !pm.online) pm.due = true;        // just came online: at once
    pm.online = online;
    if (!online || pm.flying) continue;
    if (pm.due || now - pm.at >= MOON_ASK_MS) moonAsk(p.id);
  }
}
// "at once": the panel opened, a popover opened
function moonAskNow(id){
  var pm = MOONS.peers[id] || (MOONS.peers[id] = { at: 0, states: {} });
  pm.due = true;
  moonPump();
}
me.moonAskNow = moonAskNow;

function moonLocal(){
  if (document.hidden || !MOONS.kinds) return;
  MOONS.localAt = Date.now();
  MOONS.kinds.forEach(function(k){
    if (k.scope != 'local') return;
    json('../' + encodeURIComponent(k.lib) + '/' + encodeURIComponent(k.cmd), null, function(r){
      // FLAT providers answer {status, data: {by_peer}}; a failure keeps the last good answer
      var d = moonOK(r) && r.data;
      if (d && d.by_peer && typeof d.by_peer == 'object') { MOONS.local[k.moon] = { by_peer: d.by_peer }; syncPeerData(); if (me.listMode) renderPeerList(); }
    });
  });
}

function moonTick(){
  if (!ME.isConnected) { clearInterval(MOONS.timer); MOONS.timer = 0; return; }
  if (document.hidden) return;
  if (Date.now() - MOONS.localAt >= MOON_LOCAL_MS) moonLocal();
  moonPump();
}

function startMoons(){
  if (MOONS.started) return;
  MOONS.started = true;
  moonCmd('kinds', {}, function(r){
    MOONS.kinds = moonOK(r) && Array.isArray(r.data) ? r.data : [];
    json('../app/read', 'lib=runtime&id=peers_moons', function(r2){
      if (moonOK(r2) && r2.data && typeof r2.data == 'object') MOONS.set = r2.data;
      moonLocal();
      moonPump();
      syncPeerData();
      if (me.listMode) renderPeerList();
      if (me.onMoonsReady) me.onMoonsReady();
    });
  });
  MOONS.timer = setInterval(moonTick, MOON_TICK_MS);
  document.addEventListener('visibilitychange', function(){ if (!document.hidden && ME.isConnected) moonTick(); });
}

// ── Moon words, tooltip and popover (spec §7.1–7.2) ───────────────────────
// Every sentence is built HERE from the numbers; nothing a peer sent is ever
// HTML (textContent only), and every length was already clamped.
function moonPlural(n, one, many){ return n + ' ' + (n == 1 ? one : many); }
function moonCount(e){
  if (e && typeof e.n == 'number') return e.n;
  var b = e && e.badge ? parseInt(e.badge, 10) : NaN;
  return isFinite(b) ? b : null;
}
function moonAmount(badge){
  var m = /^([\d.]+)\s*([KMGT])$/i.exec(String(badge || ''));
  return m ? m[1] + ' ' + m[2].toUpperCase() + 'B' : String(badge || '');
}
// {title, short}: "3 alerts on Marc-desktop" / "3 alerts"
function moonWords(k, e, peer){
  e = e || {};
  var n = moonCount(e), id = k.moon;
  if (id == 'app.alerts') return { title: moonPlural(n || 0, 'alert', 'alerts') + ' on ' + peer, short: moonPlural(n || 0, 'alert', 'alerts') };
  if (id == 'peerchat.chats') return { title: moonPlural(n || 0, 'unread chat', 'unread chats') + ' from ' + peer, short: moonPlural(n || 0, 'unread chat', 'unread chats') };
  if (id == 'fillmore.jobs') return { title: moonPlural(n || 0, 'Fillmore job', 'Fillmore jobs') + ' on ' + peer, short: moonPlural(n || 0, 'job', 'jobs') + ' waiting or running' };
  if (e.mark == 'rec') return { title: peer + "'s " + k.name.toLowerCase() + ' is recording', short: 'Recording' };
  if (id == 'files.disk') {
    var a = moonAmount(e.badge);
    return { title: a + ' free on ' + peer + (e.mark == 'low' ? ', getting low' : ''), short: a + ' free' + (e.mark == 'low' ? ', getting low' : '') };
  }
  var v = e.badge || (n != null ? String(n) : '');
  return { title: k.name + ' on ' + peer + (v ? ': ' + v : ''), short: v || 'Something to show' };
}
function moonPeerName(id){ var p = moonPeer(id); return (p && (p.name || p.displayname)) || 'this peer'; }
function moonMeName(){ return (me.info && me.info.name) || 'this device'; }
// the mockup's tipText: "Alerts · 3", "Camera · recording", "Not shared · 2", "+2 more · Fillmore, Files"
function moonTip(s){
  if (s.type == 'lock') return 'Not shared · ' + s.rows.length;
  if (s.type == 'more') return '+' + s.rows.length + ' more · ' + s.rows.map(function(r){ return r.kind.name; }).join(', ');
  var e = s.row.entry || {};
  return s.row.kind.name + ' · ' + (e.mark == 'rec' ? 'recording' : e.badge || moonCount(e) || '');
}

function moonEl(tag, cls, text){
  var el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
// a small moon: its colour (token) with its icon in --ground ink, or stone
function moonBadgeIcon(k, stone){
  var w = moonEl('span', 'moon-ic' + (stone ? ' moon-ic-stone' : ''));
  w.setAttribute('aria-hidden', 'true');
  if (!stone && /^moon-[a-z0-9-]+$/.test(k.color || '')) w.style.background = 'var(--' + k.color + ')';
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  var paths = stone == 'lock' ? ['M7 10h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v3']
    : stone == 'more' ? ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'] : (k.icon || []);
  paths.forEach(function(d){ var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
  w.appendChild(svg);
  return w;
}
function moonOpenUrl(k, peerId){
  return k.open ? k.open.split('{peer}').join(encodeURIComponent(peerId)) : '';
}
function moonInfo(k, peerId){
  var ui = document.body.ui;
  if (!ui || !ui.infoButton) return null;
  var peer = moonPeerName(peerId);
  return ui.infoButton({
    name: k.name,
    text: [k.what, k.scope == 'peer' ? 'Asked of ' + peer + ' every 30 s; nothing is kept.' : 'From this device; ' + peer + " isn't asked."],
    details: [{ title: 'Moon', value: k.moon }, { title: 'Command', value: k.lib + '/' + k.cmd }]
  });
}

// The popover's content for one slot (or one panel row): {title, kind?, body}.
// Shared by the canvas popover and the panel's inline rows.
function moonContent(peerId, s){
  var peer = moonPeerName(peerId), meName = moonMeName();
  var body = moonEl('div', 'moon-body');
  if (s.type == 'lock') {
    var names = s.rows.map(function(r){ return r.kind.name; });
    var p1 = moonEl('p');
    p1.appendChild(moonEl('em', null, peer));
    p1.appendChild(document.createTextNode(' keeps ' + moonPlural(names.length, 'thing', 'things') + ' private from '));
    p1.appendChild(moonEl('em', null, meName));
    p1.appendChild(document.createTextNode(': ' + names.join(', ') + '.'));
    var p2 = moonEl('p');
    p2.appendChild(document.createTextNode('Its owner decides this in Security on '));
    p2.appendChild(moonEl('em', null, peer));
    p2.appendChild(document.createTextNode(', by adding '));
    p2.appendChild(moonEl('em', null, meName));
    p2.appendChild(document.createTextNode(' to the '));
    p2.appendChild(moonEl('em', null, 'status'));
    p2.appendChild(document.createTextNode(' group. Nothing to fix here.'));
    body.appendChild(p1); body.appendChild(p2);
    return { title: 'Not shared', icon: moonBadgeIcon({}, 'lock'), body: body };
  }
  if (s.type == 'more') {
    var ul = moonEl('ul', 'moon-lines');
    s.rows.forEach(function(r){
      var li = moonEl('li', 'moon-morerow');
      li.appendChild(moonBadgeIcon(r.kind));
      li.appendChild(moonEl('span', 'moon-morename', r.kind.name));
      li.appendChild(moonEl('span', 'moon-moreval', moonWords(r.kind, r.entry, peer).short));
      ul.appendChild(li);
    });
    body.appendChild(ul);
    var hint = moonEl('p', 'moon-hint', 'Drag these higher in Peers settings to show them instead.');
    body.appendChild(hint);
    var link = moonEl('button', 'moon-link', 'Open Peers settings');
    link.type = 'button';
    link.addEventListener('click', function(){ closeMoonPop(false); if (me.openMoonSettings) me.openMoonSettings(); });
    body.appendChild(link);
    return { title: moonPlural(s.rows.length, 'more moon', 'more moons'), icon: moonBadgeIcon({}, 'more'), body: body };
  }
  var k = s.row.kind, e = s.row.entry || {};
  var w = moonWords(k, e, peer);
  if (Array.isArray(e.lines) && e.lines.length) {
    var lines = moonEl('ul', 'moon-lines');
    e.lines.forEach(function(l){
      var li = moonEl('li');
      li.appendChild(moonEl('span', 'moon-n', String(l.n)));
      li.appendChild(document.createTextNode(' · '));
      li.appendChild(moonEl('span', null, l.what));
      lines.appendChild(li);
    });
    body.appendChild(lines);
  }
  var url = moonOpenUrl(k, peerId);
  if (url) {
    var a = moonEl('a', 'moon-open', 'Open ' + k.name);
    a.href = url;
    body.appendChild(a);
  }
  return { title: w.title, icon: moonBadgeIcon(k), kind: k, body: body };
}

// The canvas popover: a real dialog next to the moon (a bottom sheet under
// 760 px). Focus moves in; Escape, ✕ or a click outside close it and put
// focus back where it was.
var moonPop = null;   // {el, scrim, back, peer, slot, id}
function closeMoonPop(restore){
  if (!moonPop) return;
  var mp = moonPop;
  moonPop = null;
  mp.el.hidden = true;
  mp.scrim.hidden = true;
  if (me.host) me.host.moonSelected = null;
  if (document.body.ui && document.body.ui.closeInfo) document.body.ui.closeInfo();
  if (restore !== false && mp.back && mp.back.isConnected && mp.back.focus) mp.back.focus();
}
me.closeMoonPop = closeMoonPop;
function placeMoonPop(){
  if (!moonPop) return;
  var el = moonPop.el;
  var phone = document.body.ui && document.body.ui.phone ? document.body.ui.phone.matches : window.innerWidth < 760;
  el.classList.toggle('moonpop-sheet', phone);
  moonPop.scrim.hidden = !phone;
  if (phone) { el.style.left = ''; el.style.top = ''; return; }
  var st = me.host && me.host.stage;
  var at = st && st.screenOf ? st.screenOf(moonPop.peer + ':moon' + moonPop.slot) : null;
  var cv = st && st.canvas ? st.canvas.getBoundingClientRect() : { left: 0, top: 0 };
  var x = at ? cv.left + at.x : window.innerWidth / 2, y = at ? cv.top + at.y : window.innerHeight / 2;
  var w = el.offsetWidth, h = el.offsetHeight;
  // open on the moon's outer side, away from its orb, so the orb stays in view
  var orb = st && st.screenOf ? st.screenOf(moonPop.peer + ':orb') : null;
  var outLeft = orb && at && at.x < orb.x;
  var left = outLeft ? x - 28 - w : x + 28;
  if (left + w > window.innerWidth - 8) left = x - 28 - w;
  if (left < 8) left = x + 28;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  var top = Math.max(64, Math.min(y - 24, window.innerHeight - h - 8));
  el.style.left = Math.round(left) + 'px';
  el.style.top = Math.round(top) + 'px';
}
function openMoonPop(peerId, slot, s){
  var el = ME.querySelector('.moonpop'), scrim = ME.querySelector('.moonscrim');
  if (!el) return;
  var back = moonPop ? moonPop.back : document.activeElement;
  closeMoonPop(false);
  var c = moonContent(peerId, s);
  var head = el.querySelector('.moonpop-head');
  var ic = head.querySelector('.moonpop-ic');
  ic.innerHTML = '';
  ic.appendChild(c.icon);
  // the ⓘ runs on after the title's last word, 6 px after it (§X.13)
  var ttl = head.querySelector('.moonpop-title');
  ttl.textContent = c.title;
  el.setAttribute('aria-label', c.title);   // the dialog reads as its title
  var ib = c.kind ? moonInfo(c.kind, peerId) : null;
  if (ib) {
    // the last word and its ⓘ never part across a line (§X.11)
    var cut = c.title.lastIndexOf(' ');
    ttl.textContent = cut > 0 ? c.title.slice(0, cut + 1) : '';
    var tail = moonEl('span', 'moonpop-tail', cut > 0 ? c.title.slice(cut + 1) : c.title);
    tail.appendChild(ib);
    ttl.appendChild(tail);
  }
  var body = el.querySelector('.moonpop-body');
  body.innerHTML = '';
  body.appendChild(c.body);
  moonPop = { el: el, scrim: scrim, back: back, peer: peerId, slot: slot, id: s.type == 'kind' ? s.row.kind.moon : s.type };
  if (me.host) me.host.moonSelected = { peer: peerId, slot: slot };
  el.hidden = false;
  placeMoonPop();
  // the popover stays next to its moon while the camera or the orb moves
  (function follow(){ if (moonPop && moonPop.el === el) { placeMoonPop(); requestAnimationFrame(follow); } })();
  el.querySelector('.moonpop-x').focus();
  hideMoonTip();
  moonAskNow(peerId);
}
// hostData.onMoon: a tap on a moon
function onSceneMoon(peerId, slot, s){
  if (moonPop && moonPop.peer == peerId && moonPop.slot == slot) { closeMoonPop(); return; }
  openMoonPop(peerId, slot, s);
}
(function(){
  var el = ME.querySelector('.moonpop');
  if (!el) return;
  el.querySelector('.moonpop-x').addEventListener('click', function(){ closeMoonPop(); });
  ME.querySelector('.moonscrim').addEventListener('click', function(){ closeMoonPop(); });
  el.addEventListener('keydown', function(e){
    if (e.key == 'Escape') { e.stopPropagation(); closeMoonPop(); }
  });
  document.addEventListener('keydown', function(e){
    if (e.key == 'Escape' && moonPop && !document.querySelector('.nb-info-pop')) closeMoonPop();
  });
  document.addEventListener('pointerdown', function(e){
    if (!moonPop) return;
    var t = e.target;
    if (moonPop.el.contains(t) || (t.closest && t.closest('.nb-info-pop'))) return;
    // a tap on the canvas may be another moon: its onMoon reopens the popover
    closeMoonPop(false);
  }, true);
  window.addEventListener('resize', placeMoonPop);
})();

// The hover tooltip at the pointer (host.state.onSceneHover); hover never opens anything.
var moonPointer = { x: 0, y: 0 };
(function(){
  var v = ME.querySelector('.viewer');
  if (v) v.addEventListener('pointermove', function(e){ moonPointer.x = e.clientX; moonPointer.y = e.clientY; placeMoonTip(); }, true);
})();
function hideMoonTip(){ var t = ME.querySelector('.moontip'); if (t) t.hidden = true; }
function placeMoonTip(){
  var t = ME.querySelector('.moontip');
  if (!t || t.hidden) return;
  // below and right of the pointer: the moon's badge sits above-right of it
  var x = Math.min(moonPointer.x + 16, window.innerWidth - t.offsetWidth - 8);
  var y = moonPointer.y + 20;
  if (y + t.offsetHeight > window.innerHeight - 8) y = moonPointer.y - t.offsetHeight - 12;
  t.style.left = Math.round(x) + 'px';
  t.style.top = Math.round(y) + 'px';
}
function onSceneHover(key, node){
  var hv = me.host && me.host.moonHover;
  var t = ME.querySelector('.moontip');
  if (!t) return;
  if (!hv || hv.key != key || moonPop) { t.hidden = true; return; }
  t.textContent = moonTip(hv.moon);
  t.hidden = false;
  placeMoonTip();
}

// ── ⚙ Peers settings (spec §6): a drawer in the panel's right-hand slot
// (420 px; a bottom sheet over --scrim under 760 px) with one section,
// Moons. One drawer at a time: opening it closes the peer panel, tapping an
// orb closes it. Every change saves at once (no Save button).
var moonSetEl = ME.querySelector('.moonset');
var moonSetBack = null;
function moonSetOpen(){ return moonSetEl && !moonSetEl.hidden; }
function openMoonSettings(){
  if (!moonSetEl) return;
  closeMoonPop(false);
  if (UI && UI.closePop) UI.closePop();
  var hud = document.getElementById('headsupdisplay');
  if (hud && getComputedStyle(hud).display != 'none') onSceneFocus(null);
  moonSetBack = document.activeElement;
  moonSetEl.hidden = false;
  ME.querySelector('.moonset-scrim').hidden = !(document.body.ui && document.body.ui.phone && document.body.ui.phone.matches);
  if (gearEl()) gearEl().setAttribute('aria-expanded', 'true');
  renderMoonSettings();
  // This app (§X.12, v1.17) ends the drawer, as in every app
  if (UI && UI.thisApp && !moonSetEl.querySelector('.nb-this')) UI.thisApp(moonSetEl, { id: 'peer' });
  moonSetEl.querySelector('.moonset-x').focus();
}
function closeMoonSettings(restore){
  if (!moonSetOpen()) return;
  moonSetEl.hidden = true;
  ME.querySelector('.moonset-scrim').hidden = true;
  if (gearEl()) gearEl().setAttribute('aria-expanded', 'false');
  closeMoonMenu();
  if (restore !== false) {
    var g = gearEl();
    (moonSetBack && moonSetBack.isConnected && moonSetBack !== document.body ? moonSetBack : g).focus();
  }
}
me.openMoonSettings = openMoonSettings;
me.closeMoonSettings = closeMoonSettings;

function moonMove(id, by, focusWhat){
  var s = moonSettings();
  var i = s.order.indexOf(id), j = i + by;
  if (i < 0 || j < 0 || j >= s.order.length) return;
  s.order.splice(i, 1);
  s.order.splice(j, 0, id);
  saveMoonSettings(s);
  renderMoonSettings(id, focusWhat || 'grip');
  var k = moonKind(id);
  if (document.body.ui && document.body.ui.announce && k) document.body.ui.announce(k.name + ', ' + (j + 1) + ' of ' + s.order.length);
}
function moonToggle(id){
  var s = moonSettings();
  var i = s.off.indexOf(id);
  if (i >= 0) s.off.splice(i, 1); else s.off.push(id);
  saveMoonSettings(s);
  renderMoonSettings(id, 'switch');
}

var moonMenu = null;
function closeMoonMenu(){ if (moonMenu) { moonMenu.remove(); moonMenu = null; } }
function openMoonMenu(btn, id){
  closeMoonMenu();
  var s = moonSettings(), i = s.order.indexOf(id);
  var m = moonEl('div', 'moonset-menu');
  m.setAttribute('role', 'menu');
  [['Move up', -1, i > 0], ['Move down', 1, i < s.order.length - 1]].forEach(function(x){
    var b = moonEl('button', 'moonset-mi', x[0]);
    b.type = 'button';
    b.setAttribute('role', 'menuitem');
    if (!x[2]) b.setAttribute('aria-disabled', 'true');
    b.addEventListener('click', function(){ if (!x[2]) return; closeMoonMenu(); moonMove(id, x[1], 'more'); });
    m.appendChild(b);
  });
  m.addEventListener('keydown', function(e){
    var items = Array.prototype.slice.call(m.querySelectorAll('.moonset-mi'));
    var at = items.indexOf(document.activeElement);
    if (e.key == 'Escape') { e.stopPropagation(); closeMoonMenu(); btn.focus(); }
    else if (e.key == 'ArrowDown' || e.key == 'ArrowUp') { e.preventDefault(); items[(at + (e.key == 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
  });
  btn.parentElement.appendChild(m);
  moonMenu = m;
  m.querySelector('.moonset-mi').focus();
}

function renderMoonSettings(focusId, focusWhat){
  if (!moonSetEl) return;
  var s = moonSettings();
  var list = moonSetEl.querySelector('.moonset-list');
  list.innerHTML = '';
  s.order.forEach(function(id, idx){
    var k = moonKind(id);
    if (!k) return;
    var on = s.off.indexOf(id) < 0;
    var li = moonEl('li', 'moonset-row');
    li.dataset.moon = id;
    var grip = moonEl('button', 'moonset-grip');
    grip.type = 'button';
    grip.setAttribute('aria-label', 'Move ' + k.name + ', ' + (idx + 1) + ' of ' + s.order.length + '. Up and down arrows move it.');
    grip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/></svg>';
    grip.addEventListener('keydown', function(e){
      if (e.key == 'ArrowUp') { e.preventDefault(); moonMove(id, -1); }
      else if (e.key == 'ArrowDown') { e.preventDefault(); moonMove(id, 1); }
    });
    grip.addEventListener('pointerdown', function(e){ moonDragStart(e, li, id); });
    li.appendChild(grip);
    li.appendChild(moonBadgeIcon(k));
    var txt = moonEl('div', 'moonset-txt');
    txt.appendChild(moonEl('div', 'moonset-name', k.name));
    txt.appendChild(moonEl('div', 'moonset-what', k.what));
    li.appendChild(txt);
    var sw = moonEl('button', 'moonset-sw');
    sw.type = 'button';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    sw.setAttribute('aria-label', 'Show ' + k.name);
    sw.innerHTML = '<i aria-hidden="true"></i><span class="moonset-swl">Show</span>';
    sw.addEventListener('click', function(){ moonToggle(id); });
    li.appendChild(sw);
    var more = moonEl('button', 'moonset-more');
    more.type = 'button';
    more.setAttribute('aria-label', 'More for ' + k.name);
    more.setAttribute('aria-haspopup', 'menu');
    more.innerHTML = '<img src="../app/asset/app/icons/ui/dark/more.svg" alt="">';
    more.addEventListener('click', function(){ if (moonMenu && moonMenu.parentElement === li) { closeMoonMenu(); more.focus(); } else openMoonMenu(more, id); });
    li.appendChild(more);
    list.appendChild(li);
  });
  // "Show alerts for peers in" — this device's own Security groups
  var sel = moonSetEl.querySelector('.moonset-group');
  var groups = (me.groups || []).filter(function(g){ return g != 'anonymous'; });
  if (groups.indexOf(s.alerts_group) < 0) groups.push(s.alerts_group);
  if (sel.dataset.k != groups.join('|') + '#' + s.alerts_group) {
    sel.innerHTML = '';
    groups.forEach(function(g){ var o = moonEl('option', null, g); o.value = g; sel.appendChild(o); });
    sel.value = s.alerts_group;
    sel.dataset.k = groups.join('|') + '#' + s.alerts_group;
  }
  moonSetEl.querySelector('.moonset-alerts').hidden = !moonKind('app.alerts');
  if (focusId) {
    var row = list.querySelector('[data-moon="' + CSS.escape(focusId) + '"]');
    var f = row && row.querySelector(focusWhat == 'switch' ? '.moonset-sw' : focusWhat == 'more' ? '.moonset-more' : '.moonset-grip');
    if (f) f.focus();
  }
}

// drag by the grip: the row follows the pointer; the order saves on release
function moonDragStart(e, li, id){
  if (e.button !== 0) return;
  e.preventDefault();
  var list = li.parentElement;
  li.classList.add('moonset-dragging');
  // listen on the window: moving the row in the DOM drops any pointer capture
  function move(ev){
    var rows = Array.prototype.slice.call(list.children);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i].getBoundingClientRect();
      if (rows[i] !== li && ev.clientY > r.top && ev.clientY < r.bottom) {
        if (ev.clientY < r.top + r.height / 2) list.insertBefore(li, rows[i]);
        else list.insertBefore(li, rows[i].nextSibling);
        break;
      }
    }
  }
  function up(){
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    li.classList.remove('moonset-dragging');
    var s = moonSettings();
    var order = Array.prototype.map.call(list.children, function(x){ return x.dataset.moon; });
    if (order.join('|') != s.order.join('|')) { s.order = order; saveMoonSettings(s); }
    renderMoonSettings(id, 'grip');
  }
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

(function(){
  if (!moonSetEl) return;
  moonSetEl.querySelector('.moonset-x').addEventListener('click', function(){ closeMoonSettings(); });
  ME.querySelector('.moonset-scrim').addEventListener('click', function(){ closeMoonSettings(); });
  moonSetEl.addEventListener('keydown', function(e){
    if (e.key == 'Escape' && !moonMenu && !document.querySelector('.nb-info-pop')) { e.stopPropagation(); closeMoonSettings(); }
  });
  moonSetEl.querySelector('.moonset-group').addEventListener('change', function(){
    var s = moonSettings();
    s.alerts_group = this.value;
    saveMoonSettings(s);
  });
  document.addEventListener('pointerdown', function(e){
    if (moonMenu && !moonMenu.contains(e.target) && !(e.target.closest && e.target.closest('.moonset-more'))) closeMoonMenu();
  }, true);
})();

// list view (and the no-WebGL fallback): the moons as text chips, the same
// fold minus the cap — every value, then one lock for every refused kind
function moonChips(p){
  var rows = moonRows(p);
  var box = moonEl('span', 'pl-moons');
  var said = [];
  rows.filter(function(r){ return r.state == 'show'; }).forEach(function(r){
    var e = r.entry || {}, v;
    if (e.mark == 'rec') v = 'rec';
    else if (r.kind.moon == 'files.disk') v = moonAmount(e.badge) + (e.mark == 'low' ? ' low' : '');
    else v = e.badge || String(moonCount(e) || '');
    var chip = moonEl('span', 'pl-moon' + (e.mark == 'low' ? ' pl-moon-low' : ''));
    chip.appendChild(moonBadgeIcon(r.kind));
    chip.appendChild(moonEl('span', null, r.kind.name + ' ' + v));
    box.appendChild(chip);
    said.push(r.kind.name + ' ' + v);
  });
  var blocked = moonLocked(rows);
  if (blocked.length) {
    var lock = moonEl('span', 'pl-moon');
    lock.appendChild(moonBadgeIcon({}, 'lock'));
    lock.appendChild(moonEl('span', null, 'Not shared'));
    lock.title = 'Not shared: ' + blocked.map(function(r){ return r.kind.name; }).join(', ');
    box.appendChild(lock);
    said.push('Not shared: ' + blocked.map(function(r){ return r.kind.name; }).join(', '));
  }
  return { el: box, text: said.join(' · ') };
}

// For the panel (peer.headsup) and anything else on the page.
document.body.peermoons = {
  rows: function(id){ var p = moonPeer(id); return p ? moonRows(p) : []; },
  slots: function(id){ var p = moonPeer(id); return p ? moonSlots(p) : []; },
  kinds: function(){ return MOONS.kinds || []; },
  settings: moonSettings,
  save: saveMoonSettings,
  askNow: moonAskNow,
  words: function(k, e, peerId){ return moonWords(k, e, moonPeerName(peerId)); },
  content: function(peerId, s){ return moonContent(peerId, s); },
  info: moonInfo,
  icon: moonBadgeIcon,
  me: moonMeName,
  view: function(){ return me.view; }
};

ME.querySelector('.updateallpeersbutton').addEventListener('click', function(){
  if (me.updatePop) { me.updatePop.close(); return; }
  var btn = this;
  // local crate versions first: the rows' crate-diff rows compare against them.
  // The list is built before the popover opens, so the kit places it by its
  // real height (above the button when there's no room under it).
  json('../dev/crate_versions', null, function(r){
    me.localcrates = r;
    buildUpdateDialog();
    openUpdatePop(btn);
  });
});

function buildUpdateDialog(){
  // F3: peer display names are untrusted — every row is built with DOM calls
  // and textContent. One row per connected peer: its checkbox ("Update B"),
  // then its libraries, each with its own checkbox (Alex, Dec 29: A + B).
  var el = ME.querySelector('.peerupdatelist');
  el.innerHTML = '';
  var all = document.createElement('label');
  all.className = 'nb-check-l pu-all';
  all.innerHTML = '<input type="checkbox" class="nb-check toggleallupdates"><span>Select all</span>';
  el.appendChild(all);
  var list = document.createElement('div');
  list.className = 'updateablepeers';
  el.appendChild(list);
  var foot = document.createElement('div');
  foot.className = 'nb-foot pu-foot';
  foot.innerHTML = '<button type="button" class="nb-btn secondary close-update-peers">Cancel</button><button type="button" id="updateallpeersnow" class="nb-btn main">Update 0 peers</button>';
  el.appendChild(foot);
  foot.querySelector('.close-update-peers').addEventListener('click', function(){ if (me.updatePop) me.updatePop.close(); });
  foot.querySelector('#updateallpeersnow').addEventListener('click', runSelectedPeers);
  // F10: rows still checking — when the last one resolves and none is left,
  // the dialog says so (checkDone) instead of sitting there as an empty list.
  me.upPending = 0;
  for (var i in me.peers) {
    var p = me.peers[i];
    if (p.connected) {
      var uuid = p.id;
      var row = document.createElement('div');
      row.className = 'uprow r_' + uuid;
      row.dataset.peer = uuid;
      var head = document.createElement('label');
      head.className = 'nb-check-l pu-peer';
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'nb-check libupdate';
      box.setAttribute('aria-label', 'Update ' + p.name);   // untrusted: attribute only
      var nm = document.createElement('span');
      nm.className = 'pu-peername';
      nm.textContent = p.name;
      head.appendChild(box);
      head.appendChild(nm);
      row.appendChild(head);
      if (UI && UI.infoButton) row.appendChild(UI.infoButton({ name: p.name, details: [{ title: 'Device ID', value: String(uuid) }] }));
      var st = document.createElement('div');
      st.className = 'rowstatus';
      st.textContent = 'Checking…';
      row.appendChild(st);
      box.addEventListener('change', countUpdate);
      list.appendChild(row);
      me.upPending++;
      checkForUpdates(p);
    }
  }
  // Wire Select all BEFORE checkDone: with no connected peer it swaps the
  // list for "All connected peers are up to date", and the box is gone.
  el.querySelector('.toggleallupdates').addEventListener('click', function(){
    var b = this.checked;
    el.querySelectorAll('.libupdate').forEach(function(box){ if (!box.disabled) box.checked = b; });
    countUpdate();
  });
  countUpdate();
  if (me.upPending == 0) { me.upPending = 1; checkDone(); }
}

// Ticking a library of a peer ticks the peer too: you meant to update it.
function libTicked(li){
  var box = li && li.querySelector('.clickupdate');
  var row = li && li.closest('.uprow');
  if (box && box.checked && row) { var pb = row.querySelector('.libupdate'); if (pb && !pb.disabled) pb.checked = true; }
  countUpdate();
}

// The dialog's button counts the peers it will update: a ticked peer with at
// least one ticked library (or its platform row) that isn't done yet.
function countUpdate(){
  var btn = ME.querySelector('#updateallpeersnow') || document.querySelector('#updateallpeersnow');
  if (!btn) return;
  var n = 0;
  document.querySelectorAll('.updateallpeerscard .uprow').forEach(function(row){
    var b = row.querySelector('.libupdate');
    if (!b || !b.checked || b.disabled) return;
    if (row.querySelector('.pu-row:not([data-done="1"]) .clickupdate:checked:not(:disabled)')) n++;
  });
  if (!btn.disabled) btn.textContent = 'Update ' + n + (n == 1 ? ' peer' : ' peers');
}

// ---- One update, in words (shared with the panel, peer.headsup) ----
// Who published a copy: a library's meta carries its publisher's device ID
// (author), name (authorname) and key (authorkey). People and devices by
// name; a device that isn't this one or a peer shows its ID's first 8
// characters. The IDs and keys go in the ⓘ (Show details). F3: textContent.
function devName(uuid){
  if (!uuid) return '';
  if (me.info && uuid == me.info.uuid) return me.info.name || 'this device';
  var p = getByProperty(me.peers, 'id', uuid);
  if (p && p.name) return p.name;
  return String(uuid).slice(0, 8);
}
function samePublisher(mylib, theirlib){
  var a1 = mylib.author, k1 = mylib.authorkey, a2 = theirlib.author, k2 = theirlib.authorkey;
  // F12: only when both copies say who published them can they differ
  if (!(a1 && k1 && a2 && k2)) return true;
  return a1 == a2 && k1 == k2;
}
function whose(lib){ return lib.authorname ? lib.authorname + '’s' : ''; }
function puEl(tag, cls, text){
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
// "B has Alex’s copy, from eyevea. Yours is Marc’s, from marc-laptop.
// Updating replaces B’s copy with Marc’s." Names bold.
function publisherWords(box, peerName, mylib, theirlib){
  function put(t, bold){ box.appendChild(bold ? puEl('b', null, t) : document.createTextNode(t)); }
  var tw = whose(theirlib), mw = whose(mylib);
  put(peerName + ' has ');
  if (tw) { put(tw, true); put(' copy, from ' + devName(theirlib.author) + '. '); }
  else put('the copy from ' + devName(theirlib.author) + '. ');
  if (mw) { put('Yours is '); put(mw, true); put(', from ' + devName(mylib.author) + '. '); }
  else put('Yours is from ' + devName(mylib.author) + '. ');
  put('Updating replaces ' + peerName + '’s copy with ' + (mw || 'yours') + '.');
}
// pr: {mylib, theirlib}; pkg: this device's package ({version}) or null
// (nothing to send); opts: {peerName, onChange, unknownPkg}. A row (li.chip)
// whose input.clickupdate carries data-lib and data-version.
function peerUpdateRow(pr, pkg, opts){
  opts = opts || {};
  var peerName = opts.peerName || 'this peer';
  var lib = pr.mylib.id, their = pr.theirlib.version;
  var ver = pkg && pkg.version > their ? pkg.version : pr.mylib.version;
  var nopkg = !opts.unknownPkg && !(pkg && pkg.version > their);
  var diff = !samePublisher(pr.mylib, pr.theirlib);
  var li = puEl('li', 'pu-row' + (diff ? ' authwarn' : '') + (nopkg ? ' nopkg' : ''));
  li.id = 'U_' + lib;
  var lab = puEl('label', 'nb-check-l pu-l');
  var box = puEl('input', 'nb-check clickupdate');
  box.type = 'checkbox';
  box.dataset.lib = lib;
  box.dataset.version = ver;
  box.checked = !diff && !nopkg;
  box.disabled = nopkg;
  lab.appendChild(box);
  var words = puEl('span', 'pu-words');
  if (diff) words.appendChild(puEl('span', 'pu-name', '⚠ ' + lib + ' · different publisher'));
  else words.appendChild(puEl('span', 'pu-name', lib));
  words.appendChild(puEl('span', 'pu-v', ' v' + their + ' → v' + ver));
  lab.appendChild(words);
  li.appendChild(lab);
  var more = puEl('div', 'pu-more');
  li.appendChild(more);
  if (nopkg) {
    // U2: no package here, nothing to send — the reason stays on screen
    more.appendChild(puEl('p', 'nb-help pu-why', 'Not packaged on this device. Publish ' + lib + ' v' + pr.mylib.version + ' here, or update ' + peerName + ' from git.'));
  }
  else if (diff) {
    var why = puEl('p', 'pu-why');
    publisherWords(why, peerName, pr.mylib, pr.theirlib);
    if (UI && UI.infoButton) why.appendChild(UI.infoButton({ name: 'this publisher',
      text: 'Who published each copy: a person, the device they published from, and that device’s publisher key.',
      details: [
        { title: peerName + '’s copy', value: [pr.theirlib.authorname || '—', devName(pr.theirlib.author), pr.theirlib.author].join(' · ') },
        { title: 'Your copy', value: [pr.mylib.authorname || '—', devName(pr.mylib.author), pr.mylib.author].join(' · ') },
        { title: peerName + '’s copy, key', value: String(pr.theirlib.authorkey) },
        { title: 'Your copy, key', value: String(pr.mylib.authorkey) }] }));
    more.appendChild(why);
    li.dataset.included = '0';
    var ask = null;
    function closeAsk(){ if (ask) { ask.remove(); ask = null; } li.classList.remove('pu-asking'); }
    box.addEventListener('change', function(){
      if (box.checked && li.dataset.asked != '1') {
        // ticking asks once, in place, before it's included
        box.checked = false;
        if (ask) return;
        li.classList.add('pu-asking');
        ask = puEl('div', 'pu-ask');
        ask.setAttribute('role', 'group');
        var q = puEl('p', 'pu-q', 'Replace ' + peerName + '’s ' + lib + ' (' + (whose(pr.theirlib) || 'from ' + devName(pr.theirlib.author)) + ') with '
          + (whose(pr.mylib) || 'yours') + ' v' + ver + '?');
        q.id = 'pu-q-' + lib + '-' + Math.random().toString(36).slice(2, 8);
        ask.setAttribute('aria-labelledby', q.id);
        var yes = puEl('button', 'nb-btn main', 'Yes, include it');
        var no = puEl('button', 'nb-btn secondary', 'Keep it out');
        yes.type = no.type = 'button';
        var acts = puEl('div', 'pu-acts');
        acts.appendChild(yes); acts.appendChild(no);
        ask.appendChild(q); ask.appendChild(acts);
        more.appendChild(ask);
        yes.addEventListener('click', function(){
          li.dataset.asked = '1';
          li.dataset.included = '1';
          box.checked = true;
          closeAsk();
          box.focus();
          if (opts.onChange) opts.onChange(li);
        });
        no.addEventListener('click', function(){ closeAsk(); box.checked = false; box.focus(); if (opts.onChange) opts.onChange(); });
        yes.focus();
        if (opts.onChange) opts.onChange();
        return;
      }
      li.dataset.included = box.checked ? '1' : '0';
      if (opts.onChange) opts.onChange(li);
    });
  }
  if (!diff || nopkg) box.addEventListener('change', function(){ if (opts.onChange) opts.onChange(li); });
  li.puLib = lib;
  li.puWords = function(){ return { lib: lib, included: box.checked, diff: diff, mine: whose(pr.mylib) }; };
  return li;
}
document.body.peerUpdateRow = peerUpdateRow;
document.body.peerSamePublisher = samePublisher;

// The platform's engine (flowlang/ndata) as one more row, ticked.
function peerCratesRow(theirs, mine){
  var li = puEl('li', 'pu-row clickcrates');
  li.dataset.flowlang = mine.flowlang;
  li.dataset.ndata = mine.ndata;
  var lab = puEl('label', 'nb-check-l pu-l');
  var box = puEl('input', 'nb-check clickupdate pu-crates');
  box.type = 'checkbox';
  box.checked = true;
  lab.appendChild(box);
  var words = puEl('span', 'pu-words');
  words.appendChild(puEl('span', 'pu-name', 'Platform'));
  words.appendChild(puEl('span', 'pu-v', ' flowlang ' + theirs.flowlang + ' → ' + mine.flowlang + ', ndata ' + theirs.ndata + ' → ' + mine.ndata));
  lab.appendChild(words);
  li.appendChild(lab);
  li.appendChild(puEl('div', 'pu-more'));
  box.addEventListener('change', function(){ libTicked(li); });
  return li;
}

// F5: the words for a refused or failed peer call — shared with the F10
// update-flow rewrite (session 2), so keep it a tiny helper. 'Unauthorized'
// is Alex's exact word for a refusal.
function peerErrorText(result){
  // U1: a caught panic arrives WRAPPED — status:ok with {status:'err', msg}
  // inside data (Boolean/JSONObject commands) or msg (String commands) —
  // unwrap it so callers show the real words, never '[object Object]'.
  if (result) {
    if (result.data && typeof result.data == 'object' && result.data.status == 'err') return peerErrorText(result.data);
    if (result.msg && typeof result.msg == 'object' && result.msg.status == 'err') return peerErrorText(result.msg);
  }
  // the peer proxy suffixes the refused command ('UNAUTHORIZED: libs'), so
  // any UNAUTHORIZED-prefixed msg is the same refusal
  var msg = result && result.msg ? String(result.msg) : '';
  if (msg == 'UNAUTHORIZED' || msg.indexOf('UNAUTHORIZED') == 0) return 'Unauthorized';
  return 'Error: ' + (msg ? msg : 'no reply');
}
// Session 2 (F8/F11): headsup shows the same words — published the way
// peerstatus is, so both controls keep one vocabulary.
document.body.peerErrorText = peerErrorText;

// U1: the honest read of a peer command reply. A Boolean/String/JSONObject
// command's caught panic arrives as {status:'ok'} with {status:'err', msg}
// in result[field] ('data' or 'msg'), so status alone lies. null = the call
// really succeeded; otherwise the failure text, in peerErrorText's words.
function peerReplyError(result, field){
  if (!result || result.status != 'ok') return peerErrorText(result);
  var v = result[field];
  if (v && typeof v == 'object' && v.status == 'err') return peerErrorText(v);
  return null;
}
document.body.peerReplyError = peerReplyError;

// U2: what can this machine actually SEND? An update makes the peer call
// back here for runtime/dev/libraries/<lib>.json (dev.lib_info) and the
// matching zip. Publish writes those; for a version that arrived through
// git, lib_info builds them from data/<lib> on first ask (built_from:
// 'local'). A library never published anywhere still has no package, so the
// chips must check. One lib_info per lib, cached for the page's life;
// cb(null) = no package here (the read failed, or version/hash is missing).
var pkgCache = {}, pkgWaiting = {};
function peerPackage(lib, cb){
  if (lib in pkgCache) { cb(pkgCache[lib]); return; }
  if (pkgWaiting[lib]) { pkgWaiting[lib].push(cb); return; }
  pkgWaiting[lib] = [cb];
  json('../dev/lib_info', 'lib=' + encodeURIComponent(lib), function(r){
    var pkg = null;
    if (peerReplyError(r, 'data') == null && r.data && r.data.version != null && r.data.hash != null) {
      pkg = { version: r.data.version, hash: r.data.hash };
    }
    pkgCache[lib] = pkg;
    var q = pkgWaiting[lib];
    delete pkgWaiting[lib];
    q.forEach(function(f){ try { f(pkg); } catch (x) { console.error(x); } });
  });
}
document.body.peerPackage = peerPackage;

// F10: ONE updater behind both update flows — the Update Peers dialog's rows
// and the panel's "can be updated" list. Installs run in the order the chips
// are shown (shift, never pop) and the chip of the library ACTUALLY being
// installed is the one marked. A failure turns its own chip red (textContent),
// grows a Retry link, and never stops the rest. Installs are BATCHED: each
// library is fetched and generated on the peer first (dev.fetch_lib), then
// one dev.activate_libs compiles every crate root once and the chips get
// their ✓ or their crate's error. After the libraries, a crates
// item replaces the recompile (the crate runner rebuilds+recompiles itself);
// otherwise one compile_rust runs when any install answered data:true, and
// its failure is an error, not a silent success. One run per peer at a time —
// a second start for a running peer is ignored (run() answers false).
var updaterRuns = {};
document.body.peerupdater = {
  running: function(peerId){ return !!updaterRuns[peerId]; },
  run: function(peerId, items, hooks, skipped, nopkg){
    if (updaterRuns[peerId]) return false;
    updaterRuns[peerId] = true;
    hooks = hooks || {};
    var lp = document.querySelector('.localpeerid');
    var myuuid = me.info ? me.info.uuid : (lp ? lp.textContent : '');
    var libs = [], cratesItem = null;
    (items || []).forEach(function(it){
      if (it && it.crates) cratesItem = it;
      else if (it && it.lib) libs.push(it);
    });
    // skipped: the libraries left out (unticked), as names or a count
    var sum = { updated: 0, failed: 0, skipped: skipped || 0, nopkg: nopkg > 0 ? nopkg : 0, crates: null, recompile: null, recompile_msg: '' };
    var needRecompile = false;
    // Batched update: every library is first downloaded, installed and its
    // Rust generated on the peer (dev.fetch_lib, no compile); then ONE
    // dev.activate_libs compiles each crate root once, so libraries of the
    // same update that use each other, or share a crate, build together. A
    // chip gets its ✓ only after its crate compiled. A peer whose dev library
    // predates fetch_lib is driven the old way (legacy: install_lib per
    // library, each compiling on its own).
    var fetched = [], batched = false, legacy = false;

    function call(h, a, b){ try { if (hooks[h]) hooks[h](a, b); } catch (x) { console.error(x); } }
    function chipStart(it){
      var c = it.chipEl;
      if (!c || !c.isConnected) return;
      c.classList.remove('pu-err');
      c.classList.add('pu-busy');
      var box = c.querySelector('.clickupdate');
      if (box) box.disabled = true;
      chipStatus(c, 'Updating…');
    }
    function chipStatus(c, text){
      var st = c.querySelector('.pu-st');
      if (!st) { st = document.createElement('span'); st.className = 'pu-st'; c.querySelector('.pu-l').appendChild(st); }
      st.textContent = text;
      return st;
    }
    function chipDone(it){
      var c = it.chipEl;
      if (!c || !c.isConnected) return;
      c.dataset.done = '1';
      c.classList.remove('pu-busy');
      c.classList.add('pu-done');
      chipStatus(c, 'Updated');
      var ask = c.querySelector('.pu-ask');
      if (ask) ask.remove();
    }
    function chipError(it, text){
      var c = it.chipEl;
      if (!c || !c.isConnected) return;
      // the error on its own line under the row, readable red, with Retry
      c.classList.remove('pu-busy');
      c.classList.add('chiperrored', 'pu-err');
      chipStatus(c, 'Failed');
      var line = document.createElement('p');
      line.className = 'chiperrline nb-help nb-err';
      var sp = document.createElement('span');
      sp.className = 'chiperr';
      sp.textContent = text;   // F3: error text is untrusted — never HTML
      var r = document.createElement('button');
      r.type = 'button';
      r.className = 'nb-btn quiet chipretry';
      r.textContent = 'Retry';
      line.appendChild(sp); line.appendChild(r);
      c.querySelector('.pu-more').appendChild(line);
      r.addEventListener('click', function(ev){
        ev.stopPropagation();
        // 3b: while this peer's run is still going, run() would refuse — do
        // nothing rather than wipe the error off a row that can't restart.
        if (document.body.peerupdater.running(peerId)) return;
        line.remove();
        c.classList.remove('chiperrored', 'pu-err');
        var again = it.crates ? { crates: it.crates, chipEl: c } : { lib: it.lib, version: it.version, chipEl: c };
        document.body.peerupdater.run(peerId, [again], hooks, sum.skipped, sum.nopkg);
      });
    }
    function buildText(s){
      var parts = [];
      var left = Array.isArray(s.skipped) ? s.skipped : [];
      var nleft = Array.isArray(s.skipped) ? s.skipped.length : (s.skipped > 0 ? s.skipped : 0);
      // never "All updated" past one left out or failed (Alex, Dec 29)
      if (s.updated > 0 || s.failed > 0) parts.push(s.updated + ' updated' + (s.failed > 0 ? ', ' + s.failed + ' failed' : ''));
      if (nleft > 0) parts.push(left.length ? 'Left out: ' + left.join(', ') : nleft + ' left out');
      if (s.nopkg > 0) parts.push(s.nopkg + ' not packaged on this device');
      if (s.crates == 'launched') parts.push('Platform update started: open the peer’s panel for progress and the restart');
      else if (s.crates == 'failed') parts.push('Platform update failed');
      if (s.recompile == 'ok') parts.push('Rust recompiled');
      else if (s.recompile == 'failed') parts.push('Recompile failed: ' + s.recompile_msg);
      if (s.restart) parts.push('Restart the peer to load the new code');
      if (!parts.length) parts.push('Nothing to update');
      return parts.join('. ') + '.';
    }
    function finish(){
      sum.text = buildText(sum);
      delete updaterRuns[peerId];
      call('onFinish', sum);
    }
    function nextLib(){
      if (libs.length == 0) { afterLibs(); return; }
      var it = libs.shift();
      call('onStart', it);
      chipStart(it);
      if (legacy) { installOne(it); return; }
      json('../peer/remote/'+peerId+'/dev/fetch_lib', 'uuid='+encodeURIComponent(myuuid)+'&lib='+encodeURIComponent(it.lib), function(result){
        var err = peerReplyError(result, 'data');
        if (err == null && result.data && typeof result.data == 'object' && result.data.lib) {
          // installed and generated on the peer; compiled later, with the rest
          batched = true;
          fetched.push(it);
          nextLib();
          return;
        }
        var raw = (err != null ? err : '') + ' ' + (result && typeof result.msg == 'string' ? result.msg : '');
        if (!batched && /unknown command|no such command|not found/i.test(raw)) {
          // the peer's dev library has no fetch_lib yet: the old one-by-one path
          legacy = true;
          installOne(it);
          return;
        }
        sum.failed++;
        var text = err != null ? err : 'Error: unexpected reply';
        chipError(it, text);
        call('onError', it, text);
        nextLib();
      });
    }
    function installOne(it){
      json('../peer/remote/'+peerId+'/dev/install_lib', 'uuid='+encodeURIComponent(myuuid)+'&lib='+encodeURIComponent(it.lib), function(result){
        // U1: a failed install arrives as status:ok with {status:err, msg} in
        // data — an update happened only when the peer answered a real boolean.
        var err = peerReplyError(result, 'data');
        if (err == null && typeof result.data == 'boolean') {
          sum.updated++;
          if (result.data === true) needRecompile = true;
          chipDone(it);
          call('onDone', it);
        }
        else {
          sum.failed++;
          var text = err != null ? err : 'Error: unexpected reply';
          chipError(it, text);
          call('onError', it, text);
        }
        nextLib();
      });
    }
    // Every library is on the peer and generated: compile each crate root
    // once (dev.activate_libs), then settle the chips by their crate's result.
    function afterLibs(){
      if (fetched.length == 0) { afterActivate(); return; }
      var step = { recompile: true };
      call('onStart', step);
      var names = fetched.map(function(it){ return it.lib; });
      json('../peer/remote/'+peerId+'/dev/activate_libs', 'libs='+encodeURIComponent(JSON.stringify(names)), function(result){
        var err = peerReplyError(result, 'data');
        var d = result ? result.data : null;
        if (err == null && !(d && typeof d == 'object' && Array.isArray(d.roots))) err = 'Error: unexpected reply';
        var bad = {};
        if (err == null) {
          d.roots.forEach(function(r){
            if (r.status != 'ok') (r.libs || []).forEach(function(l){ bad[l] = 'Error: ' + r.msg; });
          });
          (d.skipped || []).forEach(function(s){ bad[s.lib] = 'Error: ' + s.msg; });
          if (d.restart) sum.restart = true;
        }
        var anyBad = false;
        fetched.forEach(function(it){
          var text = err != null ? err : bad[it.lib];
          if (text) { anyBad = true; sum.failed++; chipError(it, text); call('onError', it, text); }
          else { sum.updated++; chipDone(it); call('onDone', it); }
        });
        fetched = [];
        if (err != null) {
          sum.recompile = 'failed';
          sum.recompile_msg = err.replace(/^Error: /, '');
          call('onError', step, sum.recompile_msg);
        }
        else {
          if (!anyBad) sum.recompile = 'ok';
          call('onDone', step);
        }
        afterActivate();
      });
    }
    function afterActivate(){
      if (cratesItem) {
        var it = cratesItem;
        call('onStart', it);
        chipStart(it);
        var p = 'flowlang='+encodeURIComponent(it.crates.flowlang)+'&ndata='+encodeURIComponent(it.crates.ndata);
        json('../peer/remote/'+peerId+'/dev/update_crates', p, function(result){
          // U1: update_crates is FLAT today (errors arrive unwrapped) — the
          // helper reads that too, and guards a wrapped error in data for safety.
          var cerr = peerReplyError(result, 'data');
          if (cerr == null) { sum.crates = 'launched'; chipDone(it); call('onDone', it); }
          else { sum.crates = 'failed'; chipError(it, cerr); call('onError', it, cerr); }
          finish();
        });
      }
      else if (needRecompile) {
        var it = { recompile: true };
        call('onStart', it);
        json('../peer/remote/'+peerId+'/dev/compile_rust', null, function(result){
          // U1: compile_rust (String) wraps its failure in msg — success is a
          // real string reply only. recompile_msg carries the unwrapped text.
          var rerr = peerReplyError(result, 'msg');
          if (rerr == null && result && typeof result.msg == 'string') { sum.recompile = 'ok'; call('onDone', it); }
          else {
            sum.recompile = 'failed';
            sum.recompile_msg = rerr != null ? rerr.replace(/^Error: /, '') : 'unexpected reply';
            call('onError', it, sum.recompile_msg);
          }
          finish();
        });
      }
      else finish();
    }
    nextLib();
    return true;
  }
};

// F5: end a row in its error state — dim red text, checkbox disabled.
function rowError(uuid, text){
  var el = ME.querySelector('.r_'+uuid);
  if (!el) return;
  var status = el.querySelector('.rowstatus');
  status.innerHTML = '';
  var sp = document.createElement('p');
  sp.className = 'rowerror nb-help nb-err';
  sp.textContent = 'Couldn’t check: ' + String(text).replace(/^Error: /, '');   // F3: untrusted — never HTML
  status.appendChild(sp);
  var box = el.querySelector('.libupdate');
  if (box) { box.checked = false; box.disabled = true; }
  countUpdate();
}

// F10: one check resolved. When every row has resolved and none remains
// (every connected peer's chips came back empty), say so — the old code
// removed the rows and left a silent empty table.
function checkDone(){
  me.upPending--;
  if (me.upPending > 0) return;
  var list = ME.querySelector('.peerupdatelist') || document.querySelector('.peerupdatelist');
  if (list && !list.querySelector('.uprow')) {
    list.innerHTML = '';
    list.appendChild(puEl('p', 'pu-uptodate', 'All connected peers are up to date.'));
  }
  countUpdate();
}

function checkForUpdates(peer) {
  var uuid = peer.id;
  // F5: the local library list may not have landed yet — fetch it first,
  // then compare. Never drop the row silently.
  if (document.body.locallibraries) compareWithPeer();
  else json('../app/libs', null, function(r){
    if (r.status == 'ok' && r.data) document.body.locallibraries = r.data;
    compareWithPeer();
  });

  function compareWithPeer(){
    json('../peer/remote/'+uuid+'/app/libs', null, function(result){
      // F5: a refusal ({status:err, msg:UNAUTHORIZED}) or any other error
      // resolves the row instead of leaving it on pending... forever.
      if (result.status != 'ok' || !result.data) { rowError(uuid, peerErrorText(result)); checkDone(); return; }
      if (!document.body.locallibraries) { rowError(uuid, 'Error: local library list unavailable'); checkDone(); return; }
      // U2: a chip's final form depends on whether THIS machine holds a
      // package for the lib (peerPackage, async) — collect the version-gap
      // pairs first, build each chip when its verdict lands, then render.
      var pairs = [];
      for (var i in result.data) {
        var theirlib = result.data[i];
        var mylib = getByProperty(document.body.locallibraries, 'id', theirlib.id);
        if (mylib) {
          // F12: the old author gate (if (true) //...) stays off on purpose —
          // a mismatch marks the chip below (applyAuthorWarn) instead of
          // hiding it.
          if (mylib.version > theirlib.version) pairs.push({ mylib: mylib, theirlib: theirlib });
        }
      }
      // F3: library ids and versions come from the remote peer — rows are
      // built with DOM calls and textContent (peerUpdateRow), never innerHTML.
      var chips = new Array(pairs.length);
      var waitPkg = pairs.length;
      if (waitPkg == 0) withChips();
      else pairs.forEach(function(pr, idx){
        peerPackage(pr.mylib.id, function(pkg){
          chips[idx] = peerUpdateRow(pr, pkg, { peerName: peer.name, onChange: libTicked });
          if (--waitPkg == 0) withChips();
        });
      });
      function withChips(){
      // crate pins ride the same row: a peer lagging the local flowlang/ndata
      // versions gets a distinct chip (clickcrates, NOT clickupdate - the lib
      // installer must never treat it as a library). A refused crate_versions
      // just leaves the chip out (F5 keeps that).
      json('../peer/remote/'+uuid+'/dev/crate_versions', null, function(cr){
        var lc = me.localcrates;
        if (cr && cr.status == 'ok' && lc && lc.status == 'ok' && (cr.flowlang != lc.flowlang || cr.ndata != lc.ndata)) {
          chips.push(peerCratesRow(cr, lc));
        }
        var el = ME.querySelector('.r_'+uuid) || document.querySelector('.updateallpeerscard .r_'+uuid);
        if (!el) { checkDone(); return; }
        if (chips.length == 0) el.remove();
        else {
          var status = el.querySelector('.rowstatus');
          status.innerHTML = '';
          var ul = document.createElement('ul');
          ul.className = 'pu-list';
          chips.forEach(function(c){ ul.appendChild(c); });
          status.appendChild(ul);
        }
        checkDone();
      });
      }   // withChips
    });
  }
}

// F10: both flows run through document.body.peerupdater. The button goes
// dark while any selected row runs (a second click, or a second start for a
// peer already running, is ignored); rows never vanish — each keeps its
// chips and shows one summary line that stays until the dialog closes.
function runSelectedPeers(){
  var btn = this;
  if (btn.disabled) return;
  var up = document.body.peerupdater;
  var pending = 0;
  function rowNote(row, text){
    var n = row.querySelector('.rowsummary');
    if (!n) {
      n = document.createElement('p');
      n.className = 'rowsummary';
      n.setAttribute('role', 'status');
      row.querySelector('.rowstatus').appendChild(n);
    }
    n.textContent = text;   // F3: summaries carry peer-reported error text
  }
  document.querySelectorAll('.updateallpeerscard .libupdate').forEach(function(el){
    if (!el.checked || el.disabled) return;
    var row = el.closest('.uprow');
    var peer = row.dataset.peer;
    var items = [];
    var left = [];    // unticked libraries, named in the summary
    var nopkg = 0;    // U2: libraries this device has no package for — never sent
    row.querySelectorAll('.pu-row').forEach(function(chip){
      if (chip.dataset.done == '1') return;
      var box = chip.querySelector('.clickupdate');
      if (chip.classList.contains('nopkg')) { nopkg++; return; }
      if (chip.classList.contains('clickcrates')) {
        if (box && box.checked) items.push({ crates: { flowlang: chip.dataset.flowlang, ndata: chip.dataset.ndata }, chipEl: chip });
        return;
      }
      if (!box || !box.checked) { left.push(box ? box.dataset.lib : '?'); return; }
      items.push({ lib: box.dataset.lib, version: box.dataset.version, chipEl: chip });
    });
    // crates last: the updater runs them after the libraries
    items.sort(function(a, b){ return (a.crates ? 1 : 0) - (b.crates ? 1 : 0); });
    if (items.length == 0) {
      // a row with nothing ticked runs nothing — say so, send the peer nothing
      var t = ['Nothing to update'];
      if (left.length) t.push('Left out: ' + left.join(', '));
      if (nopkg > 0) t.push(nopkg + ' not packaged on this device');
      rowNote(row, t.join('. ') + '.');
      return;
    }
    pending++;
    var started = up.run(peer, items, {
      onStart: function(it){
        if (it.recompile) rowNote(row, 'Recompiling Rust…');
        else if (it.crates) rowNote(row, 'Updating the platform to flowlang ' + it.crates.flowlang + ', ndata ' + it.crates.ndata + '…');
      },
      onDone: function(it){},
      onError: function(it, text){},
      onFinish: function(summary){
        rowNote(row, summary.text);
        pending--;
        if (pending <= 0) { btn.disabled = false; countUpdate(); }
      }
    }, left, nopkg);
    if (!started) pending--;
  });
  if (pending > 0) { btn.disabled = true; btn.textContent = 'Updating…'; }
}

ME.querySelector('.addpeerbutton').addEventListener('click', function(){
  openAddDrawer(me.codeFrom || this);
  me.codeFrom = null;
  // FC5: the CODE tab renders this device's code on every open, and opens
  // first when asked (My connection code) or when no LAN device is found.
  codeOnOpen();
  var wantCode = me.codeTabWanted || (me.codeState && me.codeState.kind != 'done');
  me.codeTabWanted = false;
  if (wantCode) ME.querySelector('.autab3').click();
  json('../peer/discovery', null, function(result){
    me.discovery = result.data;
    // F3: discovery names come from unauthenticated LAN packets — build the
    // rows with DOM calls and textContent, never innerHTML.
    // F17: our own UUID is never a connection you can add, so it never
    // lists. Loopback entries are other Newbound instances on THIS
    // machine, not LAN devices — keep them, chip them 'this machine',
    // and sort them after the real LAN devices.
    function isLocalAddr(a){
      a = String(a || '');
      return a == '::1' || a == 'localhost' || a.indexOf('127.') == 0 || a.indexOf('::1:') == 0;
    }
    var tbl = document.createElement('div');
    tbl.className = 'lanlist';
    var now = new Date().getTime();
    var found = [];
    for (var sip in result.data) {
      var rds = result.data[sip];
      if (now - rds.time < 30000 && !getByProperty(me.peers, "id", rds.uuid)
          && !(me.info && rds.uuid == me.info.uuid)) {
        found.push({ sip: sip, rds: rds, local: isLocalAddr(rds.address) || isLocalAddr(sip) });
      }
    }
    found.sort(function(a, b){ return (a.local ? 1 : 0) - (b.local ? 1 : 0); });
    for (var fi = 0; fi < found.length; fi++) {
      var fsip = found[fi].sip;
      var frds = found[fi].rds;
      // one 40 px row per device (§X.4): the name (it ellipsizes; the pill
      // never shrinks), its address in mono under it. F3: textContent only.
      var tr = document.createElement('button');
      tr.type = 'button';
      tr.className = 'clickme lanrow';
      tr.dataset.sip = fsip;
      tr.title = frds.name + ' · ' + fsip;
      var nwrap = document.createElement('span');
      nwrap.className = 'lannamewrap';
      var nspan = document.createElement('span');
      nspan.className = 'lanname';
      nspan.textContent = frds.name;
      nwrap.appendChild(nspan);
      if (found[fi].local) {
        var mch = document.createElement('span');
        mch.className = 'nb-pill lanlocalchip';
        mch.textContent = 'This computer';
        nwrap.appendChild(mch);
      }
      tr.appendChild(nwrap);
      var sm = document.createElement('span');
      sm.className = 'lanaddr';
      sm.textContent = fsip;
      tr.appendChild(sm);
      if (UI && UI.info) {
        var inf = UI.infoButton({ name: frds.name, text: 'A Newbound device this one heard on the network in the last 30 seconds.', details: [{ title: 'Device ID', value: String(frds.uuid) }, { title: 'Address', value: fsip }] });
        inf.addEventListener('click', function(e){ e.stopPropagation(); });
        nwrap.appendChild(inf);
      }
      tbl.appendChild(tr);
    }
    var disc = ME.querySelector('.discovered');
    var nrows = tbl.children.length;
    if (!wantCode) ME.querySelector(nrows == 0 ? '.autab3' : '.autab1').click();
    disc.innerHTML = '';
    if (nrows == 0) {
      if (UI && UI.state) UI.state(disc, { kind: 'empty', text: 'No new devices on this network.', help: 'Newbound devices on the same network show here by themselves. Use Code or Manual for one that isn’t.' });
      else disc.textContent = 'No new devices on this network.';
    }
    else disc.appendChild(tbl);
    disc.querySelectorAll('.clickme').forEach(function(rowEl){
      var rd = me.discovery[rowEl.dataset.sip];
      rowEl.setAttribute('aria-label', rd.name + ', ' + rd.address);
      rowEl.addEventListener('click', function(){
        var sip = this.dataset.sip;
        var rds = me.discovery[sip];
        ME.querySelector('.autab2').click();
        ME.querySelector('.addusername').value = rds.name;
        ME.querySelector('.adduseruuid').value = rds.uuid;
        ME.querySelector('.adduseripaddr').value = rds.address;
        ME.querySelector('.adduserport').value = rds.p2pport;
        // the picked row is now hidden with the LAN tab: keep focus in the
        // dialog, on the form it just filled (WCAG 2.4.3)
        ME.querySelector('.addusername').focus();
      });
    });
  });
});

ME.querySelector('.adduseruuid').addEventListener('input', function(){ document.body.api.ui.clearFieldError(this); });

// P-2: where a new peer's public key comes from, best source first:
// (1) the key typed or pasted here (offline exchange), (2) a peer we already
// trust that knows the device (peer_key lookup; maintenance keeps asking in
// the background), (3) the device itself on first contact. Only then do we
// dial. A typed key that cannot be saved is said out loud, not dropped.
function keyThenConnect(uuid, key, connectParams, cb){
  var q = 'uuid=' + encodeURIComponent(uuid) + '&action=' + (key ? 'set' : 'lookup') + '&publickey=' + encodeURIComponent(key || '');
  json('../peer/peer_key', q, function(r){
    if (key && (!r || r.status != 'ok')) {
      peersSay('The connection was added, but its public key couldn’t be saved (' + peerErrorText(r)
        + '). The first device that answers as this ID will be trusted. Check its key on the peer’s Info tab.');
    }
    // FC3: peer/connect knocks on the peer (and keeps knocking, if it's a
    // Stay connected peer) - peer/udp_connect isn't reachable over HTTP.
    json('../peer/connect', connectParams, function(r){
      var err = peerReplyError(r, 'data');
      if (err) peersSay('The connection was added, but connecting failed (' + err + '). It keeps trying if Keep connected is on.');
      if (cb) cb(r);
    });
  });
}

// A problem after Add connection closed (the old alert()): a banner in the
// spot under the plates (§X.12), with a red dot, until it's dismissed.
function peersSay(text){
  if (UI && UI.topBanner) UI.topBanner({ title: 'Add connection', text: text, dot: 'bad', dismiss: true });
  else alert(text);
}

function addUserKeyWarn(){
  var k = ME.querySelector('.adduserkey');
  ME.querySelector('.adduserkeywarn').hidden = k.value.trim() != '';
}

ME.querySelector('.adduserkey').addEventListener('input', function(){
  document.body.api.ui.clearFieldError(this);
  addUserKeyWarn();
});

// FC4: the connection code another device needs to reach this one:
// newbound://peer?v=1&d= + base64url(raw DEFLATE(JSON)), the same shape as
// the nebula app's phone join code. The JSON is {v, name, uuid, publickey,
// port, lan, public, net}: public holds this device's address as the
// internet sees it ({ip, udp_port} from peer/public_address), lan its
// private addresses. The older plain JSON {name, uuid, publickey, address,
// port} is still read.
var PEER_CODE_PREFIX = 'newbound://peer?v=1&d=';
var PEER_CODE_MAX_TARGETS = 8;
var PEER_CODE_BAD = "That doesn't look like connection info copied from another device.";

function codeB64url(bytes){
  var s = '';
  for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function codeFromB64url(s){
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var bin = atob(s), u = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function codeIsIPv4(s){
  return typeof s == 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every(function(n){ return +n <= 255; });
}
function codeIsIP(s){
  return codeIsIPv4(s) || (typeof s == 'string' && s.indexOf(':') != -1 && /^[0-9a-fA-F:.]+$/.test(s));
}
function codeIsPrivateIPv4(s){
  return /^10\./.test(s) || /^192\.168\./.test(s) || /^172\.(1[6-9]|2\d|3[01])\./.test(s);
}
function codePort(p){
  var n = Number(p);
  return (typeof p == 'number' || (typeof p == 'string' && /^\d+$/.test(p))) && n >= 1 && n <= 65535 ? n : 0;
}

// Asks this device's public address (peer/public_address); cb(data) or
// cb(null) when the lookup failed or isn't allowed.
function publicAddress(refresh, cb){
  json('../peer/public_address', 'refresh=' + (refresh ? 'true' : 'false'), function(r){
    var ok = r && r.status == 'ok' && r.data && typeof r.data == 'object' && r.data.status != 'err';
    cb(ok ? r.data : null);
  });
}

// cb(err, code, about): about = {net, hasPublic, hasKey, lookupFailed, off, error, seenBy}.
function makeConnectionCode(cb){
  if (!me.info) return cb('Not ready yet.');
  publicAddress(!me.codeLooked, function(pa){
    me.codeLooked = true;
    var lan = (me.info.addresses || []).filter(function(a){ return codeIsIPv4(a) && codeIsPrivateIPv4(a); }).slice(0, 3);
    var pub = [];
    ((pa && pa.mappings) || []).forEach(function(m){
      if (pub.length < 2 && !pub.some(function(p){ return p.ip == m.ip && p.udp_port == m.udp_port; }))
        pub.push({ ip: m.ip, udp_port: m.udp_port });
    });
    var o = { v: 1, name: me.info.name, uuid: me.info.uuid, publickey: me.info.publickey || '',
              port: me.info.p2p_port, lan: lan, public: pub, net: pa ? pa.net : 'unknown' };
    // off: config.properties has stun_servers=off; error: peer.public_address
    // couldn't ask yet (the P2P UDP socket isn't running).
    var about = { net: o.net, hasPublic: pub.length > 0, hasKey: !!o.publickey, lookupFailed: !pa,
                  off: !!pa && pa.net == 'off', error: !!pa && !!pa.error,
                  // the servers that answered: they surely got the question
                  seenBy: ((pa && pa.mappings) || []).map(function(m){ return m.server; }).filter(Boolean) };
    var text = JSON.stringify(o);
    if (typeof CompressionStream == 'undefined') return cb(null, text, about);
    var st = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    new Response(st).arrayBuffer().then(function(b){
      cb(null, PEER_CODE_PREFIX + codeB64url(new Uint8Array(b)), about);
    }, function(){ cb(null, text, about); });
  });
}

// cb(err, code): code = {name, uuid, publickey, port, address, targets,
// hasPublic, net}. targets lists public {ip, udp_port} entries first, then
// public IPs, then private IPs (what peer/connect takes).
function readConnectionCode(text, cb){
  var t = String(text || '').trim();
  function check(o){
    if (!o || typeof o != 'object' || Array.isArray(o) || typeof o.uuid != 'string') return cb(PEER_CODE_BAD);
    if (o.v !== undefined && !(o.v === 1)) return cb(Number(o.v) > 1 ? 'This code was made by a newer Newbound. Update this device first.' : PEER_CODE_BAD);
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(o.uuid)) return cb("The device ID in that code isn't valid.");
    var key = typeof o.publickey == 'string' ? o.publickey.replace(/\s+/g, '') : '';
    if (key && !/^[0-9a-fA-F]{64}$/.test(key)) return cb("The public key in that code isn't valid.");
    var port = 0;
    if (o.port !== undefined && o.port !== '') { port = codePort(o.port); if (!port) return cb("The port in that code isn't valid."); }
    var pub = Array.isArray(o.public) ? o.public : [], lan = Array.isArray(o.lan) ? o.lan : [];
    var extra = typeof o.address == 'string' && o.address ? [o.address] : [];
    if (pub.length + lan.length + extra.length > PEER_CODE_MAX_TARGETS) return cb('That code lists too many addresses.');
    var maps = [], ips = [], priv = [];
    for (var i = 0; i < pub.length; i++) {
      var m = pub[i];
      if (!m || typeof m != 'object' || !codeIsIP(m.ip) || !codePort(m.udp_port)) return cb('An address in that code isn\'t valid.');
      maps.push({ ip: m.ip, udp_port: codePort(m.udp_port) });
      if (ips.indexOf(m.ip) == -1) ips.push(m.ip);
    }
    lan.concat(extra).forEach(function(a){
      if (!codeIsIP(a)) return;
      if (codeIsIPv4(a) && codeIsPrivateIPv4(a)) { if (priv.indexOf(a) == -1) priv.push(a); }
      else if (ips.indexOf(a) == -1) ips.push(a);
    });
    if ((lan.length || extra.length) && !ips.length && !priv.length && !maps.length) return cb('An address in that code isn\'t valid.');
    var name = typeof o.name == 'string' ? o.name.trim().slice(0, 64) : '';
    cb(null, { name: name, uuid: o.uuid, publickey: key, port: port,
               address: ips[0] || priv[0] || '', targets: maps.concat(ips, priv),
               hasPublic: maps.length > 0, net: typeof o.net == 'string' ? o.net : '' });
  }
  if (t.indexOf('newbound://peer?') == 0) {
    var v = /[?&]v=(\d+)/.exec(t), d = /[?&]d=([A-Za-z0-9_-]+)/.exec(t);
    if (v && +v[1] > 1) return cb('This code was made by a newer Newbound. Update this device first.');
    if (!v || !d) return cb(PEER_CODE_BAD);
    if (typeof DecompressionStream == 'undefined') return cb("This browser can't read connection codes. Use a current Chrome, Edge, Firefox or Safari.");
    var bytes;
    try { bytes = codeFromB64url(d[1]); } catch (x) { return cb(PEER_CODE_BAD); }
    var st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    new Response(st).text().then(function(s){
      var o = null; try { o = JSON.parse(s); } catch (x) {}
      check(o);
    }, function(){ cb(PEER_CODE_BAD); });
    return;
  }
  var o = null; try { o = JSON.parse(t); } catch (x) {}
  check(o);
}
document.body.peerCode = { make: makeConnectionCode, read: readConnectionCode };

// The other device's connection code (or older connection info) fills the
// form; nothing is saved until Add Connection, so every field can still be
// corrected. Its addresses are kept for peer/connect.
ME.querySelector('.adduserpaste').addEventListener('input', function(){
  var ui = document.body.api.ui;
  var el = this;
  ui.clearFieldError(el);
  var t = el.value.trim();
  var token = me.pasteToken = (me.pasteToken || 0) + 1;
  me.pastedCode = null;
  if (!t) return;
  readConnectionCode(t, function(err, c){
    if (token != me.pasteToken) return;
    if (err) { ui.fieldError(el, err, { after: el }); return; }
    me.pastedCode = c;
    function put(sel, v){
      if (typeof v == 'string' || typeof v == 'number') ME.querySelector(sel).value = String(v);
    }
    put('.addusername', c.name);
    put('.adduseruuid', c.uuid);
    put('.adduserkey', c.publickey);
    put('.adduseripaddr', c.address);
    if (c.port) put('.adduserport', c.port);
    ui.clearFieldError(ME.querySelector('.adduseruuid'));
    ui.clearFieldError(ME.querySelector('.adduserkey'));
    addUserKeyWarn();
  });
});

// FC5: "My connection code" (the Local Device corner's first button) opens
// Add Connection on its CODE tab.
ME.querySelector('.copyinfobutton').addEventListener('click', function(){
  me.codeTabWanted = true;
  me.codeFrom = this;
  ME.querySelector('.addpeerbutton').click();
});

// FC5: the CODE tab of Add Connection (approved mockup 2026-12-16).
// Your code: a QR and the text of makeConnectionCode, with Copy. Their code:
// readConnectionCode fills a summary, the device name and the group; Connect
// adds the device (security/setuser, peer/peer_key) and knocks
// (peer/connect). Then the tab shows one state in place of the form:
// Waiting (tries from the peer's knock_state) -> Connected (closes itself
// after 3 s), or after 5 minutes Not connected yet (Remove / Keep trying).
var CODE_WAIT_MS = 300000;
var codeTab = ME.querySelector('.codetab');
var codeFoot = ME.querySelector('.codefoot');
var codePrimary = codeFoot.querySelector('.codeconnect');
var codeRemove = codeFoot.querySelector('.coderemove');
me.codeState = null;   // null = the form; else {kind, uuid, name, keep, started, lastKnock}

function codeEl(sel){ return codeTab.querySelector(sel); }
function codeText(el, t){ el.textContent = t; return el; }

function loadQR(cb){
  if (window.QRCode && window.QRCode.Model) return cb();
  var s = document.createElement('script');
  s.src = '../app/asset/peer/vendor/qrcode.js';
  s.onload = function(){ cb(); };
  s.onerror = function(){ cb("The QR encoder didn't load."); };
  document.head.appendChild(s);
}
// The QR as SVG, drawn the way the nebula app draws its join code: white
// plate, black modules, a quiet zone of 4.
function codeQRSVG(text){
  var L = QRCode.CorrectLevel.L;
  var m = new QRCode.Model(QRCode.typeNumberFor(text, L), L);
  m.addData(text); m.make();
  var n = m.getModuleCount(), q = 4, d = '';
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m.isDark(r, c)) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
  var size = n + 2 * q;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges">'
    + '<rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
}

function renderMyCode(){
  var st = codeEl('.codestatus'), box = codeEl('.codebox'), qr = codeEl('.codeqr');
  st.removeAttribute('data-net');
  codeText(codeEl('.codestatustext'), 'Looking up your public address…');
  codeText(codeEl('.codehint'), '');
  makeConnectionCode(function(err, text, about){
    if (err) { codeText(codeEl('.codestatustext'), err); return; }
    me.myCode = text;
    codeText(box, text);   // the code is ours, but textContent all the same
    loadQR(function(qerr){
      if (qerr) { qr.classList.add('codeqr-empty'); qr.textContent = ''; return; }
      qr.classList.remove('codeqr-empty');
      qr.innerHTML = codeQRSVG(text);   // built here from our own code, no outside text
    });
    var net = about.hasPublic ? (about.net == 'strict' ? 'strict' : 'normal') : 'none';
    st.setAttribute('data-net', net);
    codeText(codeEl('.codestatustext'), {
      normal: 'Ready. Includes your public address.',
      strict: '⚠ Your network is strict.',
      none: 'No public address in this code.'
    }[net]);
    codeText(codeEl('.codehint'), {
      normal: 'Send it any way you like: a message, an email, or show the QR. It has no password in it.',
      strict: 'Connecting still works if the other side’s network isn’t strict. If both are, connect through a device you both already use.',
      none: (about.off
        ? 'Looking up your public address is turned off on this device (the stun_servers=off line in config.properties).'
        : about.error
          ? 'Couldn’t look it up: this device’s P2P connection isn’t running yet. Close this and open it again in a few seconds.'
          : 'Couldn’t look it up (offline?).') + ' This code only works on the same local network.'
    }[net]);
    codeStunLine(about);
  });
}

// Made by others (§X.23): one line under the code says who was asked for this
// device's internet address, and About these servers opens the notice
// (peer.notices, the kit's ui.madeByOthers). Only servers that answered are
// named (offline, nothing was sent); no line when none did.
function codeStunOwner(s){
  var h = String(s).replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase();
  return /google\.com$/.test(h) ? 'Google' : /cloudflare\.com$/.test(h) ? 'Cloudflare' : /nextcloud\.com$/.test(h) ? 'Nextcloud' : h;
}
function codeStunLine(about){
  var p = codeEl('.codestun'), ui = document.body.api && document.body.api.ui;
  p.hidden = !about.seenBy.length || !(ui && ui.madeByOthers);
  if (p.hidden) return;
  var who = [];
  about.seenBy.forEach(function(s){ var o = codeStunOwner(s); if (who.indexOf(o) == -1) who.push(o); });
  var list = who.length < 3 ? who.join(' and ') : who.slice(0, -1).join(', ') + ' and ' + who[who.length - 1];
  codeText(codeEl('.codestuntext'), 'To make it, Newbound asked public servers run by ' + list + ' for this device’s internet address. They saw that address and nothing else.');
}
ME.querySelector('.codestunabout').addEventListener('click', function(e){
  e.preventDefault();
  var ui = document.body.api && document.body.api.ui;
  if (ui && ui.madeByOthers) ui.madeByOthers({ app: 'peer', name: 'Peers', from: this });
});

ME.querySelector('.codecopy').addEventListener('click', function(){
  var btn = this, text = me.myCode;
  if (!text) return;
  function done(ok){
    btn.textContent = ok ? 'Copied' : 'Could not copy';
    setTimeout(function(){ btn.textContent = 'Copy code'; }, 2000);
  }
  function fallback(){
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (x) {}
    ta.remove();
    done(ok);
  }
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function(){ done(true); }, fallback);
  else fallback();
});

function codeSummaryLine(ok, text){
  var line = document.createElement('div');
  var mark = document.createElement('span');
  mark.className = ok ? 'codeok' : 'codewarn';
  mark.textContent = ok ? '✓ ' : '! ';
  line.appendChild(mark);
  line.appendChild(document.createTextNode(text));
  return line;
}

function resetTheirCode(){
  var ta = codeEl('.codepaste');
  ta.value = '';
  document.body.api.ui.clearFieldError(ta);
  codeEl('.codesummary').classList.add('hideme');
  codeEl('.codename-field').classList.add('hideme');
  me.codePasted = null;
  codePrimary.disabled = true;
}

codeEl('.codepaste').addEventListener('input', function(){
  var ui = document.body.api.ui, ta = this, t = ta.value.trim();
  ui.clearFieldError(ta);
  var token = me.codeToken = (me.codeToken || 0) + 1;
  me.codePasted = null;
  codePrimary.disabled = true;
  codeEl('.codesummary').classList.add('hideme');
  codeEl('.codename-field').classList.add('hideme');
  if (!t) return;
  readConnectionCode(t, function(err, c){
    if (token != me.codeToken) return;
    if (!err && me.info && c.uuid == me.info.uuid) err = "That's this device's own code. Paste the code the other device sent you.";
    if (err) { ui.fieldError(ta, err, { after: ta }); return; }
    me.codePasted = c;
    var sum = codeEl('.codesummary');
    sum.textContent = '';
    var first = codeSummaryLine(true, '');
    var nm = document.createElement('b');
    nm.textContent = c.name || 'Unnamed device';
    first.appendChild(nm);
    var id = document.createElement('span');
    id.className = 'codeid';
    id.textContent = ' ' + c.uuid.slice(0, 8) + '…' + c.uuid.slice(-7);
    first.appendChild(id);
    sum.appendChild(first);
    sum.appendChild(codeSummaryLine(!!c.publickey, c.publickey ? 'public key included' : 'no public key: the first device that answers as this ID will be trusted'));
    sum.appendChild(codeSummaryLine(c.hasPublic, c.hasPublic ? 'public address included' : 'no public address: works on the same local network only'));
    sum.classList.remove('hideme');
    codeEl('.codename').value = c.name || '';
    codeEl('.codename-field').classList.remove('hideme');
    codePrimary.disabled = false;
  });
});

function showCodeState(kind){
  var s = me.codeState;
  var box = codeEl('.codestate'), title = codeEl('.codestate-title'), text = codeEl('.codestate-text'), ic = codeEl('.codestate-ic');
  codeEl('.codeform').classList.toggle('hideme', !!kind);
  box.classList.toggle('hideme', !kind);
  codeRemove.classList.add('hideme');
  if (!kind) { codePrimary.textContent = 'Connect'; codePrimary.disabled = !me.codePasted; return; }
  s.kind = kind;
  box.setAttribute('data-state', kind);
  text.textContent = '';
  function p(t, cls){ var e = document.createElement('p'); e.textContent = t; if (cls) e.className = cls; text.appendChild(e); return e; }
  codePrimary.disabled = false;
  if (kind == 'wait') {
    ic.textContent = '';
    title.textContent = 'Waiting for ' + s.name;
    p(s.keep ? 'They need to add your code too. This device knocks every 30 seconds until they do.'
             : 'They need to add your code too. This device knocks every 30 seconds for 5 minutes.');
    p("You can close this window; it keeps trying.");
    s.triesEl = p('', 'codetries');
    codePrimary.textContent = 'Close';
  } else if (kind == 'done') {
    ic.textContent = '✓';
    title.textContent = 'Connected to ' + s.name;
    p(s.direct ? 'Direct connection, no helper in between.' : 'Connected through another device you both use.');
    codePrimary.textContent = 'Done';
  } else {
    ic.textContent = '!';
    title.textContent = 'Not connected yet';
    p('Your networks haven’t let the connection through so far. It keeps trying in the background, every few minutes.');
    var w = p('What can help:');
    w.style.marginTop = '8px';
    var ul = document.createElement('ul');
    ['Check that ' + s.name + ' has added your code and is switched on.',
     'If you both already use another device, add it on both sides: Newbound then connects through it automatically.',
     'Try from a different network, such as a phone hotspot.'].forEach(function(t){
      var li = document.createElement('li'); li.textContent = t; ul.appendChild(li);
    });
    text.appendChild(ul);
    codePrimary.textContent = 'Keep trying';
    codeRemove.classList.remove('hideme');
  }
}

function codeKnock(){
  var s = me.codeState;
  s.lastKnock = Date.now();
  json('../peer/connect', 'uuid=' + encodeURIComponent(s.uuid) + '&targets=' + encodeURIComponent(JSON.stringify(s.targets)), function(r){
    var err = peerReplyError(r, 'data');
    if (err && s.triesEl) s.triesEl.textContent = 'Last try failed: ' + err;
  });
}

function codePoll(){
  var s = me.codeState;
  if (!s || (s.kind != 'wait' && s.kind != 'no')) return;
  json('../peer/peers', null, function(r){
    if (me.codeState !== s) return;
    var list = r && r.status == 'ok' && r.data ? r.data : [];
    var p = getByProperty(list, 'id', s.uuid);
    if (p && (p.tcp || p.udp || p.relay)) {
      s.direct = !!(p.tcp || p.udp);
      showCodeState('done');
      setTimeout(function(){
        if (me.codeState === s && s.kind == 'done') { closeCodeDialog(); }
      }, 3000);
      return;
    }
    var now = Date.now();
    if (s.kind == 'wait' && s.triesEl && p && p.knock_state && p.knock_state.tries > 0) {
      var ks = p.knock_state, ago = ks.last_ms_ago >= 0 ? Math.round(ks.last_ms_ago / 1000) : -1;
      s.triesEl.textContent = ks.tries + (ks.tries == 1 ? ' try' : ' tries') + (ago >= 0 ? ' · last one ' + ago + ' s ago' : '');
    }
    // Keep Connection Alive off: maintenance won't knock, so the page does,
    // every 30 s, for these 5 minutes.
    if (s.kind == 'wait' && !s.keep && now - s.lastKnock >= 30000) codeKnock();
    if (s.kind == 'wait' && now - s.started >= CODE_WAIT_MS) showCodeState('no');
  });
}
setInterval(codePoll, 2000);

function closeCodeDialog(){
  codeOnClose();
  closeAddDrawer();
}
// the drawer closed (its ✕, Escape, or one of ours): a finished state goes
// back to the form
function codeOnClose(){
  var s = me.codeState;
  if (s && (s.kind == 'done' || s.kind == 'removed')) { me.codeState = null; showCodeState(null); resetTheirCode(); }
}

codePrimary.addEventListener('click', function(){
  var s = me.codeState;
  if (s && s.kind == 'wait') { closeCodeDialog(); return; }
  if (s && s.kind == 'done') { closeCodeDialog(); return; }
  if (s && s.kind == 'no') { s.started = Date.now(); showCodeState('wait'); codeKnock(); return; }
  var c = me.codePasted;
  if (!c) return;
  var name = codeEl('.codename').value.trim() || c.name || c.uuid;
  var keep = ME.querySelector('#codekeepalive').checked;
  var params = 'id=' + encodeURIComponent(c.uuid)
    + '&displayname=' + encodeURIComponent(name)
    + '&password=' + encodeURIComponent(guid())
    + '&groups=' + encodeURIComponent(JSON.stringify([codeEl('.codegroup').value]))
    + '&keepalive=' + keep
    + '&address=' + encodeURIComponent(c.address || '')
    + '&port=' + encodeURIComponent(c.port || '');
  codePrimary.disabled = true;
  json('../security/setuser', params, function(r){
    var err = peerReplyError(r, 'data');
    if (err) { codePrimary.disabled = false; document.body.api.ui.fieldError(codeEl('.codepaste'), 'Could not add the device (' + err + ').', { after: codeEl('.codepaste') }); return; }
    me.codeState = { uuid: c.uuid, name: name, keep: keep, targets: c.targets.slice(0, 8), started: Date.now(), lastKnock: Date.now() };
    showCodeState('wait');
    var cp = 'uuid=' + encodeURIComponent(c.uuid) + '&targets=' + encodeURIComponent(JSON.stringify(me.codeState.targets));
    keyThenConnect(c.uuid, c.publickey, cp, function(){});
  });
});

codeRemove.addEventListener('click', function(){
  var s = me.codeState;
  if (!s) return;
  json('../security/deleteuser', 'id=' + encodeURIComponent(s.uuid), function(r){
    var err = peerReplyError(r, 'data');
    if (err) { document.body.api.ui.fieldError(codeEl('.codepaste'), 'Couldn’t remove ' + s.name + ' (' + err + ').', { after: codeEl('.codepaste') }); return; }
    s.kind = 'removed';
    closeCodeDialog();
  });
});

// Called when Add Connection opens: a finished state goes back to the form,
// a running one (Waiting, Not connected yet) stays on screen.
function codeOnOpen(){
  var s = me.codeState;
  if (s && s.kind == 'done') { me.codeState = null; s = null; resetTheirCode(); }
  showCodeState(s ? s.kind : null);
  renderMyCode();
}

ME.querySelector('#addconnection').addEventListener('click', function(){
  var el_uuid = ME.querySelector('.adduseruuid');
  var ui = document.body.api.ui;
  ui.clearFieldError(el_uuid);
  var uuid = el_uuid.value;
  // P-2: the optional offline-exchanged key; spaces from a grouped paste are dropped
  var el_key = ME.querySelector('.adduserkey');
  ui.clearFieldError(el_key);
  var pubkey = el_key.value.replace(/\s+/g, '');
  const regexExp = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/gi;
  // Errors show as text under the field and are announced (WCAG 3.3.1, 4.1.3).
  if (!regexExp.test(uuid)) {
    ui.fieldError(el_uuid, 'That isn’t a device ID. It has 36 characters in the form 8-4-4-4-12.', { after: el_uuid.parentElement });
  }
  else if (pubkey && !/^[0-9a-fA-F]{64}$/.test(pubkey)) {
    ui.fieldError(el_key, 'A public key is 64 hex digits. Leave the field empty if you do not have it.', { after: el_key.parentElement });
  }
  else if (uuid == me.info.uuid) {
    ui.fieldError(el_uuid, "That is this device's own ID. You can't connect to yourself.", { after: el_uuid.parentElement });
  }
  else {
    closeAddDrawer();
    var rando = guid();
    var display = ME.querySelector('.addusername').value;
    var keepalive = ME.querySelector('#useraddkeepalive').checked;
    // the Manual tab's own group (the first .addusergroup is the Code tab's)
    var group = JSON.stringify([ME.querySelector('#au-group').value]);
    var address = ME.querySelector('.adduseripaddr').value;
    var port = ME.querySelector('.adduserport').value;
    var params = "id="+encodeURIComponent(uuid)
      + "&displayname="+encodeURIComponent(display)
      + "&password="+encodeURIComponent(rando)
      + "&groups="+encodeURIComponent(group)
      + "&keepalive="+keepalive
      + "&address="+encodeURIComponent(address)
      + "&port="+encodeURIComponent(port);
    json('../security/setuser', params, function(result){
      // FC4: knock on every address the pasted code carries (its public
      // mapping first), plus a typed address.
      var targets = (me.pastedCode && me.pastedCode.uuid == uuid) ? me.pastedCode.targets.slice() : [];
      if (address && targets.indexOf(address) == -1) targets.push(address);
      var params = "uuid="+encodeURIComponent(uuid)
        + "&targets="+encodeURIComponent(JSON.stringify(targets.slice(0, 8)));
      keyThenConnect(uuid, pubkey, params, function(result){

      });
    });
  }
});

// §X.6: the online count, a pill after the Peers title ("3 of 6 online").
// Online = linked by TCP, UDP or a relay; your own device isn't counted.
function updateOnline(){
  var pill = ME.querySelector('.peers-online');
  if (!pill) return;
  var list = peerList(), n = 0, on = 0;
  for (var i in list) {
    var p = list[i];
    if (me.info && p.id == me.info.uuid) continue;
    n++;
    if (p.tcp || p.udp || p.relay || p.connected) on++;
  }
  pill.hidden = n == 0;
  pill.classList.toggle('none', on == 0);
  // on phones the word "online" goes (the pill's name keeps it)
  var t = pill.querySelector('.peers-online-text');
  t.textContent = on + ' of ' + n;
  var w = document.createElement('span');
  w.className = 'peers-online-w';
  w.textContent = ' online';
  t.appendChild(w);
  pill.setAttribute('aria-label', on + ' of ' + n + ' online');
}

// §X.6: "Home network" is the LAN address; "Nebula" shows only when this
// device is on a running Nebula network (asked from the Nebula app, when it
// is installed). Docker, link-local and other IPv6 addresses aren't shown.
function showAddresses(addrs){
  function row(cls, value){
    var t = ME.querySelector('.' + cls + '-t'), d = ME.querySelector('.' + cls);
    t.hidden = d.hidden = !value;
    d.textContent = value || '';
  }
  function lan(nebula){
    var v4 = addrs.filter(function(a){ return /^\d+\.\d+\.\d+\.\d+$/.test(a) && nebula.indexOf(a) < 0; });
    function first(re){ for (var i in v4) if (re.test(v4[i])) return v4[i]; return null; }
    // 192.168/16 and 10/8 first; 172.16/12 without Docker's 172.17/16
    return first(/^192\.168\./) || first(/^10\./) || first(/^172\.(1[68-9]|2\d|3[01])\./);
  }
  row('thisdev-home', lan([]));
  json('../nebula/info', null, function(r){
    if (!r || r.status != 'ok' || !r.data || !r.data.networks) return;
    var ips = [];
    r.data.networks.forEach(function(n){
      var ip = n && n.running && n.config && n.config.ip_address;
      if (ip) ips.push(String(ip).split('/')[0]);
    });
    if (!ips.length) return;
    row('thisdev-nebula', ips[0]);
    row('thisdev-home', lan(ips));
  });
}

// Show details (§X.13): the one Newbound-wide setting ('nb-showdetails',
// app.ui's ui.details, which sets body.nb-details). Here the card gains its
// titles and the buttons their words (§X.6, no ⓘ on the card).
(function(){
  var card = ME.querySelector('.thisdev');
  if (!card) return;
  function show(){ card.classList.toggle('det', document.body.classList.contains('nb-details')); }
  document.addEventListener('nb-details', show);
  document.addEventListener('nb-ui-ready', show);
  show();
})();

// Copy the device ID (the button next to it)
(function(){
  var b = ME.querySelector('.thisdev-copy');
  if (!b) return;
  b.addEventListener('click', function(){
    var id = ME.querySelector('.localpeerid').textContent;
    function said(t){ if (UI && UI.toast) UI.toast(t); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(id).then(function(){ said('Device ID copied.'); }, function(){ said('Copy didn’t work. Select the ID and copy it.'); });
    }
    else said('Copy didn’t work. Select the ID and copy it.');
  });
})();
