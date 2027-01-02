var me = this;
var ME = document.getElementById(me.UUID);

// A peer_model IS a 3D object (the scenegraph model, on scenehost). Its shape
// is the scene facet (sphere orb + its name, 3D letters wrapped round the
// orb's middle — data). Its behaviors are HERE,
// per-instance, on this control's own js facet — the host (scenehost) calls
// them as this control's own `me`, with full closure over this facet (no cage).
//   me.rig    — this instance's transform {pos, rot, scale}; the host syncs it
//   me.scene  — the scenehost api; me.scene.children = my sibling orbs
//   me.data   — the peer record the front-end passed to addControl
// The constellation's physics is the OLD peer.render: each orb computes the
// force ON ITSELF from its siblings and applies it to its own rig.

// Orb colour: hue by transport, saturation fading as the last contact recedes —
// the headsup panel's convention, computed per-orb here.
function hslHex(h, s, l){
  var c = (1 - Math.abs(2*l - 1)) * s, hp = h / 60;
  var x = c * (1 - Math.abs(hp % 2 - 1)), m = l - c/2;
  var r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; } else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; } else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; } else { r = c; b = x; }
  function hx(v){ var n = Math.round((v + m) * 255);
    return (n < 16 ? '0' : '') + Math.max(0, Math.min(255, n)).toString(16); }
  return '#' + hx(r) + hx(g) + hx(b);
}
function freshness(ageMs){
  if (!isFinite(ageMs) || ageMs < 0) return 0;
  if (ageMs <= 30000) return 1;
  if (ageMs >= 900000) return 0;
  return 1 - (ageMs - 30000) / (900000 - 30000);
}
function tint(){
  var p = me.data || {}, now = Date.now();
  // F6: prefer the page's shared verdict (document.body.peerstatus, published
  // by peer.peer) so orb and panel dots always agree on kind and freshness;
  // this control keeps its own saturation/lightness curve for brightness.
  var h = 210, s0 = 0, f = 0;                            // grey: disconnected
  var ps = document.body.peerstatus;
  var st = ps ? ps(p, now) : null;
  me.live = false;                                       // online now (Half-Light's light, below)
  if (st) {
    var hues = { tcp: [132, 0.46], udp: [212, 0.48], relay: [48, 0.60], down: [210, 0] };
    var hv = hues[st.kind] || hues.down;
    h = hv[0]; s0 = hv[1]; f = st.freshness;
    me.live = !!hues[st.kind] && st.kind != 'down';
  }
  else {
    me.live = !!(p.tcp || p.udp || p.relay || p.connected);
    if (p.tcp) { h = 132; s0 = 0.46; }                     // green
    else if (p.udp) { h = 212; s0 = 0.48; }                // blue
    else if (p.relay || p.connected) { h = 48; s0 = 0.60; } // yellow
    var age = p.last_contact ? Math.max(0, now - p.last_contact) : Infinity;
    f = freshness(age);
  }
  return hslHex(h, s0 * (0.16 + 0.84 * f), 0.54 - (1 - f) * 0.12);
}

// ── animate: once, at setup. Seed the rig (deterministic ring by id so a fresh
// constellation doesn't stack) and stamp the label. me.lines = connection
// link-spec ids this orb owns.
me.animate = function (ctx) {
  if (!me.data) me.data = {};
  var id = (me.data && me.data.id) || ctx.key;
  me.peerId = id;
  me.vx = 0; me.vy = 0; me.vz = 0;
  me.lines = {};
  // deterministic ring seed from the id's first bytes
  var h = 0; for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  var a = (h % 360) * Math.PI / 180;
  ctx.rig.pos.x = Math.cos(a) * 2.6;
  ctx.rig.pos.z = Math.sin(a) * 2.6;
  // a slight, deterministic Y deviation from the same id hash — each peer has
  // its own rest height (me.restY) so the constellation escapes the plane
  me.restY = 0.5 + ((((h >>> 8) % 1000) / 1000) - 0.5) * 0.9;   // 0.05 .. 0.95
  ctx.rig.pos.y = me.restY;
  ctx.setRig("tag", "text", me.data.displayname || me.data.name || id);
  // a material delta REPLACES the node's material (the stage does not merge
  // it over the token), so restate flat:true or the orb repools smooth-shaded
  me.color = tint();
  ctx.setRig("orb", "material", { color: me.color, flat: true });
  ctx.setRig("tag", "material", { color: me.color });   // the 3D name takes the orb's colour
};

// ── render: every frame. The force ON ME from my siblings, applied to my rig —
// plus connection springs for my links, and my tint/label upkeep.
me.render = function (ctx, dt) {
  if (!dt || dt <= 0) dt = 0.016;
  if (!me.data) me.data = {};
  var fx = 0, fy = 0, fz = 0;
  var siblings = ctx.host.children;
  var count = 0;
  // repulsion strength depends on MY connection to the local instance: a grey,
  // disconnected orb shoves off much harder — it clears out of the cluster
  // faster and, feeling no gravity, settles well beyond the connected peers.
  var connectedToLocal = !!(me.data.tcp || me.data.udp || me.data.relay || me.data.connected);
  var repulse = connectedToLocal ? 1.2 : 2.8;
  for (var k = 0; k < siblings.length; k++) {
    var s = siblings[k];
    if (s === ctx.me || !s.rig) continue;
    var dx = ctx.rig.pos.x - s.rig.pos.x, dy = ctx.rig.pos.y - s.rig.pos.y, dz = ctx.rig.pos.z - s.rig.pos.z;
    var d2 = Math.max(0.04, dx*dx + dy*dy + dz*dz), d = Math.sqrt(d2);
    var f = repulse / d2;                              // 1/d² repulsion
    fx += (dx/d)*f; fy += (dy/d)*f; fz += (dz/d)*f; count++;
    // a connection to this sibling? a weak spring toward it, and own the link
    var rid = s.me && s.me.peerId;
    if (rid && me.data.peers && me.data.peers[rid]) {
      var op = me.data.peers[rid];
      var sf = 0.05 * d;                                 // spring pull
      fx -= (dx/d)*sf; fy -= (dy/d)*sf; fz -= (dz/d)*sf;
      me._wantLink(ctx, s, op);
    }
  }
  // pull to centre — only peers CONNECTED TO THE LOCAL INSTANCE feel it. That
  // is the orb's OWN transport state (the same condition tint() uses for
  // green/blue/yellow vs grey): a live peer is held to the centre; a grey,
  // disconnected orb is not. Radial spring — stronger far away, zero at the
  // centre (origin laterally, this peer's rest height vertically), isotropic.
  if (connectedToLocal) {
    var cy = (typeof me.restY === "number") ? me.restY : 0.5;
    var gx = ctx.rig.pos.x, gy = ctx.rig.pos.y - cy, gz = ctx.rig.pos.z;
    var gd = Math.sqrt(gx*gx + gy*gy + gz*gz);
    if (gd > 1e-4) {
      // isotropic Hooke pull toward the centre: F = −k·(offset), k = 0.55
      fx -= gx * 0.55; fy -= gy * 0.55; fz -= gz * 0.55;
    }
  }
  me.vx = (me.vx + fx * dt) * 0.86;
  me.vy = (me.vy + fy * dt) * 0.86;
  me.vz = (me.vz + fz * dt) * 0.86;
  ctx.rig.pos.x += me.vx * dt;
  ctx.rig.pos.y += me.vy * dt;
  ctx.rig.pos.z += me.vz * dt;

  // tint by transport + staleness; spin the orb lazily
  if ((me._tintTick = (me._tintTick || 0) + dt) > 0.5) {
    me._tintTick = 0;
    var c = me.color = tint();
    ctx.setRig("orb", "material", { color: litColor(c), flat: true });
    ctx.setRig("tag", "material", { color: c });       // name ring follows the orb's colour
    var name = me.data.displayname || me.data.name || me.peerId;
    if (me._shownName !== name) { me._shownName = name; ctx.setRig("tag", "text", name); }
  }
  ctx.rig.rot.y += dt * 0.4;
  renderMoons(ctx, dt);
  renderLight(ctx, dt);
};

// ── Half-Light's light (HALF-LIGHT.md "The light": the open device is the
// lamp of its room). In the looks made from Half-Light the page sets
// hostData.lit = {floor: y}: every orb then has a soft light round it in its
// own colour (stronger while it's online), and the orb you point at or open
// lights a pool on the floor under it, as in the mockup (the "halo" and
// "pool" glow sprites of the scene facet, children of the orb: the rig moves
// the orb). hostData.open is the open peer's
// id. In Graphite hostData.lit is null and both stay hidden: nothing is drawn
// and nothing changes from frame to frame.
var lightView = { on: false, lv: 0, hover: false, shown: 0 };
function r3(v){ return Math.round(v * 1000) / 1000; }
// the orb you point at or open is brighter too (the mockup's ball × 1 + .28)
function litColor(c){
  var k = lightView.on ? 1 + 0.28 * lightView.lv : 1;
  if (k == 1) return c;
  var v = [0, 0, 0], m = /^#([0-9a-f]{6})$/i.exec(c || '');
  if (!m) return c;
  for (var i = 0; i < 3; i++) v[i] = Math.min(255, Math.round(parseInt(m[1].slice(i * 2, i * 2 + 2), 16) * k));
  return '#' + v.map(function(x){ return (x < 16 ? '0' : '') + x.toString(16); }).join('');
}
function renderLight(ctx, dt){
  var hd = ctx.host.hostData || {}, L = hd.lit;
  if (!L) {
    if (lightView.on) {
      lightView.on = false; lightView.lv = lightView.shown = 0;
      ctx.setRig('halo', 'visible', false); ctx.setRig('pool', 'visible', false);
      if (me.color) ctx.setRig('orb', 'material', { color: me.color, flat: true });
    }
    return;
  }
  if (!lightView.on) { lightView.on = true; ctx.setRig('halo', 'visible', true); }
  var want = hd.open && hd.open == me.peerId ? 1 : lightView.hover ? 0.6 : 0;
  lightView.lv += (want - lightView.lv) * (ctx.still ? 1 : 1 - Math.exp(-dt * 7));
  var lv = Math.abs(want - lightView.lv) < 0.002 ? want : lightView.lv;
  lightView.lv = lv;
  var c = me.color || tint();
  if (Math.abs(lv - lightView.shown) > 0.01 || (lv != lightView.shown && (lv == 0 || lv == 1))) {
    lightView.shown = lv;
    ctx.setRig('orb', 'material', { color: litColor(c), flat: true });
  }
  ctx.setRig('halo', 'draw', { glow: c, a: r3((me.live ? 0.16 : 0.03) + 0.5 * lv) });
  ctx.setRig('pool', 'visible', lv > 0);
  if (lv > 0) {
    ctx.setRig('pool', 'draw', { glow: c, a: r3(0.42 * lv), flat: true });
    ctx.setRig('pool', 'pos.y', (typeof L.floor == 'number' ? L.floor : 0) - ctx.rig.pos.y);   // on the floor under the orb
  }
}

// ── Moons (the peers-moons spec §5.2–5.3; DESIGN.md §X.6) ─────────────────
// Three slots under the orb (moon0..2 in the scene facet, camframe groups:
// their pos is right/up/toward-camera round the orb, so they orbit in the
// camera's frame and never cross the name ring). The page (peer.peer) sets
// me.moons = [{type:'kind'|'more'|'lock', …}] on every feed tick; render maps
// it onto the slots and sends draw/material deltas only when it changed.
var MOON_R = 0.16;                 // the mockup's unit: ico 0.18, icon 0.34, badge 0.18
var ORBIT_R = 0.66, ORBIT_H = 0.45, ORBIT_TILT = 0.21, ORBIT_W = 0.4, SPIN_W = 1.5, POP_MS = 380;
var STILL_AT = [{ x: -0.55, y: 0.56, z: 0.25 }, { x: 0.55, y: 0.56, z: 0.25 }, { x: 0, y: -0.64, z: 0.3 }];
var LOCK_ICON = ['M7 10h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v3'];
var moonView = { key: '', slots: [], clock: 0, born: [0, 0, 0], ids: ['', '', ''] };

var tokCache = {};
var tokWarned = {};
function tok(name){
  if (tokCache[name] !== undefined) return tokCache[name];
  var v = getComputedStyle(document.documentElement).getPropertyValue('--' + name).trim();
  return (tokCache[name] = v);
}
// a CSS colour (a token's computed value) → [r, g, b, a]
function colorParts(c){
  c = String(c || '').trim();
  var m = /^#([0-9a-f]{3,8})$/i.exec(c);
  if (m) {
    var h = m[1];
    if (h.length <= 4) h = h.split('').map(function(x){ return x + x; }).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(c);
  if (m) {
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return [p[0] || 0, p[1] || 0, p[2] || 0, p.length > 3 ? p[3] : 1];
  }
  return [0, 0, 0, 1];
}
function css(v){ return 'rgb(' + Math.round(v[0]) + ',' + Math.round(v[1]) + ',' + Math.round(v[2]) + ')'; } // design-ok: a colour computed from tokens (moon colour x 0.2, the tint over --canvas-3d), not a literal
function shade(c, k){ var v = colorParts(c); return css([v[0] * k, v[1] * k, v[2] * k]); }
// a translucent colour laid over an opaque one
function over(top, under){
  var t = colorParts(top), u = colorParts(under), a = t[3];
  return css([t[0] * a + u[0] * (1 - a), t[1] * a + u[1] * (1 - a), t[2] * a + u[2] * (1 - a)]);
}

// The look of one slot: moon colour, icon draw, badge draw (all from tokens).
function moonLook(s){
  var stone = tok('line');          // grey stone until --moon-stone is in the guide (spec Q5)
  if (s.type == 'lock') return { color: stone, icon: { icon: LOCK_ICON, ink: tok('text') }, badge: {} };
  if (s.type == 'more') return { color: stone, icon: { text: '+' + s.rows.length, ink: tok('text') }, badge: {} };
  var k = s.row.kind, e = s.row.entry || {};
  var col = /^moon-[a-z0-9-]+$/.test(k.color || '') ? tok(k.color) : '';
  if (!col) {
    if (!tokWarned[k.moon]) { tokWarned[k.moon] = 1; console.log('peer_model: moon ' + k.moon + ' has no colour token --' + k.color + '; drawn as stone'); }
    col = stone;
  }
  var look = { color: col, icon: { icon: k.icon, ink: tok('ground') }, badge: {} };
  var dark = shade(col, 0.2);
  if (e.mark == 'rec') look.badge = { dot: tok('danger'), bg: dark, ring: col, align: 'left' };
  else if (e.badge) {
    if (k.moon == 'app.alerts') {
      // §X.14's red count: --danger-text on --danger-tint (over the black canvas), --danger ring
      look.badge = { badge: e.badge, fg: tok('danger-text'), bg: over(tok('danger-tint'), tok('canvas-3d')), ring: tok('danger'), align: 'left' };
    }
    else if (e.mark == 'low') look.badge = { badge: e.badge, fg: tok('danger-text'), bg: dark, ring: tok('danger-text'), align: 'left' };
    else look.badge = { badge: e.badge, fg: col, bg: dark, ring: col, align: 'left' };
  }
  return look;
}
function slotId(s){
  return s.type == 'kind' ? s.row.kind.moon : s.type == 'more' ? 'more' : 'lock';
}

// every frame: place, spin and size the moons; re-skin only on change
function renderMoons(ctx, dt){
  var slots = Array.isArray(me.moons) ? me.moons.slice(0, 3) : [];
  var still = !!ctx.still;
  var looks = slots.map(moonLook);
  var key = JSON.stringify(looks);
  var now = performance.now();
  if (key != moonView.key) {
    moonView.key = key;
    for (var i = 0; i < 3; i++) {
      var m = 'moon' + i, L = looks[i];
      ctx.setRig(m, 'visible', !!L);
      if (!L) { moonView.ids[i] = ''; continue; }
      var id = slotId(slots[i]);
      if (moonView.ids[i] != id) { moonView.ids[i] = id; moonView.born[i] = now; }   // a new moon pops in
      ctx.setRig(m + 'b', 'material', { color: L.color, flat: true, glow: 0.22 });
      ctx.setRig(m + 'i', 'draw', L.icon);
      ctx.setRig(m + 'd', 'draw', L.badge);
    }
  }
  moonView.slots = slots;
  var host = ctx.host || {};
  var hov = host.moonHover, sel = host.moonSelected;
  // the orbit pauses while a moon is hovered or its popover is open
  if (!still && !hov && !sel) moonView.clock += dt;
  var t = moonView.clock;
  for (var j = 0; j < slots.length; j++) {
    var n = 'moon' + j, p;
    if (still) p = STILL_AT[j];
    else {
      var up = j < 2, h = up ? ORBIT_H : -ORBIT_H;
      var a = t * ORBIT_W + (up ? j * Math.PI : Math.PI / 2);
      var c = Math.cos(a) * ORBIT_R, sn = Math.sin(a) * ORBIT_R;
      p = { x: c, y: h - Math.sin(ORBIT_TILT) * sn, z: Math.cos(ORBIT_TILT) * sn };
    }
    ctx.setRig(n, 'pos.x', p.x); ctx.setRig(n, 'pos.y', p.y); ctx.setRig(n, 'pos.z', p.z);
    if (!still) ctx.setRig(n + 'b', 'rot.y', ((moonView.spin || 0) + j) % (Math.PI * 2));
    var pop = still ? 1 : Math.min(1, (now - moonView.born[j]) / POP_MS);
    var s = pop < 1 ? 0.6 + 0.4 * Math.sin(pop * Math.PI / 2) : 1;
    var isSel = sel && sel.peer == me.peerId && sel.slot == j;
    var isHov = hov && hov.key == ctx.key && hov.slot == j;
    s *= isSel ? 1.28 : isHov ? 1.15 : 1;
    ctx.setRig(n, 'scale.x', s); ctx.setRig(n, 'scale.y', s); ctx.setRig(n, 'scale.z', s);
  }
  if (!still) moonView.spin = ((moonView.spin || 0) + dt * SPIN_W) % (Math.PI * 2);
}

// which slot a node id belongs to (moon1, moon1b, moon1i, moon1d), else -1
function moonSlotOf(node){
  var m = /^moon([0-2])[bid]?$/.exec(node || '');
  return m ? +m[1] : -1;
}
me.hover = function (ctx, hit) {
  lightView.hover = !!(hit && hit.node);
  var slot = moonSlotOf(hit && hit.node);
  var host = ctx.host;
  if (slot >= 0 && moonView.slots[slot]) host.moonHover = { key: ctx.key, peer: me.peerId, slot: slot, moon: moonView.slots[slot] };
  else if (host.moonHover && host.moonHover.key == ctx.key) host.moonHover = null;
};

// own a connection link to a sibling (idempotent; the host owns link specs)
me._wantLink = function (ctx, sibling, transport) {
  var rid = sibling.me.peerId;
  if (me.lines[rid]) return;
  me.lines[rid] = true;
  var key = me.peerId < rid ? me.peerId + "|" + rid : rid + "|" + me.peerId;
  var tone = transport && transport.startsWith("tcp#") ? "good"
    : transport && transport.startsWith("udp#") ? "human" : "wire";
  ctx.host.addLink(key, ctx.key, sibling.key, tone);
};

// ── click: bring up MY heads-up panel (the front-end's channel, or default).
// A moon's tap opens its popover (the page's hostData.onMoon), not the panel.
me.click = function (ctx, hit) {
  var slot = moonSlotOf(hit && hit.node);
  if (slot >= 0 && moonView.slots[slot]) {
    var mc = ctx.host.hostData && ctx.host.hostData.onMoon;
    if (typeof mc === "function") mc(me.peerId, slot, moonView.slots[slot], ctx);
    return;
  }
  var cb = ctx.host.hostData && ctx.host.hostData.onFocus;
  if (typeof cb === "function") cb(me.peerId, me.data, ctx);
};

me.ready = function () {};
