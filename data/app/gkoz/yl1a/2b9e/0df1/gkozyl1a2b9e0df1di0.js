/* Half-Light's script (DESIGN.md §X.17; HL-Design/guide/HALF-LIGHT.md v1.1,
   "The light"). What a stylesheet can't do: the ceiling lamp that lights the
   wall and breathes like a candle. app.ui runs it while Half-Light is on and
   takes everything back when the theme changes (ui.theme, kit 10): every
   listener, element, frame and timer goes through fx.

   Like the theme's css it hangs on the kit only: the page's room color
   (--room, ui.room), app:header's parts, the page frame. It works on any app
   on the kit, also one it has never seen, and never touches an app's own
   markup. Written for Newbound from HL-Design's mockup (core/light.js); no
   library, no third-party code.

   The light is one small shader (WebGL) that adds up what each lamp throws
   on the wall behind the page: true distance falloff in linear light, with a
   pinch of noise so nothing bands. It draws only when something changes, and
   about 30 times a second for the flame. A computer that draws it slowly
   (no graphics card: about 10 frames a second in the mockup) shows Graphite
   instead, so it stays quick (kit 12: app.ui checks the graphics driver's
   name; this script measures the first frames and tells fx.weak). The
   person's theme stays Half-Light, on their other devices too. Shown here
   anyway (the person's pick on Applications ▸ Themes, or tried in a tab),
   such a computer gets the still picture, the stylesheet's lamp, which costs
   nothing. "Reduce motion" stops the flame and every fade. */

var R = document.documentElement;
var GAIN = .085;              /* what "Brightness 100%" means (the mockup's) */
var WALL_TOP = '#000000', WALL_BOTTOM = '#0b0b0b';   /* design-ok: Half-Light's walls, top and bottom (HALF-LIGHT.md, Numbers); the shader needs the values */
var ROOM_DEFAULT = '#c9bcae'; /* design-ok: Half-Light's neutral room, as in its css (--room's fallback) */
var SLOW_KEY = 'nb-hl-slow';  /* this browser draws the lamp slowly: still */

/* Each effect, as the Themes page's editor will show it. The values are the
   locked defaults (HALF-LIGHT.md v1.1 and its tokens). */
/* group: the heading ⚙ ▸ Look shows it under (HL-Design's Light and Movement);
   detail: a finer one, shown there only with Show details */
var EFFECTS = [
  { id: 'lamp', group: 'Light', name: 'Ceiling lamp', type: 'choice', value: 'auto',
    options: [{ value: 'auto', name: 'Moving where this computer can' }, { value: 'moving', name: 'Moving' },
              { value: 'still', name: 'Still' }, { value: 'off', name: 'Off' }],
    help: 'The lamp over every page. A computer without a graphics card shows Graphite instead; shown there anyway, the lamp stands still.' },
  { id: 'brightness', group: 'Light', name: 'Brightness', type: 'range', value: 50, min: 20, max: 70, step: 5, unit: '%' },
  { id: 'flame', group: 'Light', name: 'Flame', type: 'choice', value: 'candle',
    options: [{ value: 'candle', name: 'Candle' }, { value: 'steady', name: 'Steady' }],
    help: 'A candle moves a little. "Reduce motion" keeps it steady.' },
  { id: 'shape', group: 'Light', name: 'Shape', type: 'choice', value: 'down',
    options: [{ value: 'pool', name: 'Pool' }, { value: 'down', name: 'Downlight' }, { value: 'cove', name: 'Along the ceiling' }] },
  { id: 'reach', group: 'Light', detail: true, name: 'Reach', type: 'range', value: 460, min: 120, max: 800, step: 20, unit: 'px',
    help: 'How far the light gets before it is gone.' },
  { id: 'spot', group: 'Light', detail: true, name: 'Bright spot', type: 'range', value: 90, min: 30, max: 150, step: 5, unit: 'px' },
  { id: 'height', group: 'Light', detail: true, name: 'Lamp above the page', type: 'range', value: 24, min: 0, max: 120, step: 4, unit: 'px' },
  { id: 'hall', group: 'Light', name: 'Light in Applications', type: 'range', value: 30, min: 0, max: 100, step: 5, unit: '%',
    help: 'Applications is the hall: its own light stays low, so the apps\u2019 lamps show.' },
  { id: 'smoothing', group: 'Light', detail: true, name: 'Smoothing', type: 'range', value: 25, min: 0, max: 80, step: 1,
    help: 'A pinch of noise so the light never shows bands.' },
  { id: 'flash', group: 'Movement', name: 'A new failure flashes', type: 'switch', value: true,
    help: 'Until you\u2019ve seen it. Off: it keeps its red edge, still.' }
];
var lampEffect = EFFECTS[0];

/* ---------- color: linear light, one luminance for every room ---------- */
function lin(v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }
function hexl(h) { return [1, 3, 5].map(function(i) { return lin(parseInt(h.substr(i, 2), 16)); }); }
function lum(c) { return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
/* the room's color at luminance 1: a yellow room and a blue one are equally bright */
function lightOf(hex) { var c = hexl(hex), l = Math.max(.0001, lum(c)); return c.map(function(x) { return x / l; }); }
function mix(a, b, t) { return a.map(function(x, i) { return x + (b[i] - x) * t; }); }
/* Applications is the hall: its lamp is warm and neutral, so the apps' own
   lamps stand out (the mockup's hall, not Applications' blue) */
var HALL_ROOM = '#d2af88'; /* design-ok: HL-Design's hall light */
function lampHex() { return hall() ? HALL_ROOM : roomHex(); }
function roomHex() {
  var c = (ui.room && ui.room.current ? ui.room.current() : '') || '';
  return /^#[0-9a-f]{6}$/i.test(c) ? c : ROOM_DEFAULT;
}
function hall() { return (location.pathname.split('/')[1] || '').toLowerCase() === 'app'; }
/* an offered app has no lamp of its own yet: a plain cool white (the mockup's) */
var OFFERED_ROOM = '#8897a2'; /* design-ok: HL-Design's light for an offered app */

/* ---------- the shader ---------- */
var FS = 'precision highp float;uniform vec2 R;uniform float D,NS,CR,Z1,Z2,SH;uniform vec3 G1,G2;uniform vec4 P[8];uniform vec4 Q[8];uniform float SM;uniform vec4 T[24];uniform vec3 U[24];' +
  'float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}' +
  'float fall(float d2,float z){float q=z*z/(d2+z*z);return q*sqrt(q);}' +
  'void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/D;vec3 g=mix(G1,G2,p.y*D/R.y);vec3 e=vec3(0.);' +
  'for(int i=0;i<8;i++){float I=P[i].w;if(I<=0.)continue;float s=P[i].z;vec2 v=p-P[i].xy;float b=Q[i].w;' +
  'if(SH>1.5)v.x*=mix(1.,.34,b);float d2=dot(v,v);float an=v.y/sqrt(d2+900.*s*s);' +
  'float w=SH>.5&&SH<1.5?mix(1.,smoothstep(.34,1.02,an)*1.5,b):1.;' +
  'e+=Q[i].rgb*I*(CR*fall(d2,Z1*s)+fall(d2,Z2*s)*w);}' +
  'if(SM>.5)for(int i=0;i<24;i++){if(T[i].w<=0.)continue;vec2 v=p-T[i].xy;e+=U[i]*T[i].w*fall(dot(v,v),T[i].z);}' +
  'float L=dot(e,vec3(.2126,.7152,.0722));e*=1.2*L/(L+.011);' +
  'vec3 c=g+1.-exp(-e);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));' +
  'vec2 u=gl_FragCoord.xy;vec3 n=SM>.5?vec3(h(u)+h(u+71.7)-1.)/1.5:vec3(fract(52.9829189*fract(dot(u,vec2(.06711056,.00583715))))-.5);' +
  'gl_FragColor=vec4(c+n*NS/255.,1.);}';

var L = {
  cv: null, g: null, u: null, on: false, mode: '', raf: 0, last: 0, lastDraw: 0,
  room: { f: [1, 1, 1], t: [1, 1, 1], c: [1, 1, 1], t0: 0, d: 0 },
  I: { f: 0, t: 0, c: 0, t0: 0, d: 0 },          /* the lamp's brightness, fading */
  times: [], checked: false,
  tiles: null                                     /* the app tiles' lamps (Applications) */
};

function softwareGL(g) {
  var r = '';
  try {
    var x = g.getExtension('WEBGL_debug_renderer_info');
    r = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || '');
  } catch (e) {}
  return /swiftshader|llvmpipe|softpipe|software|basic render|offscreen/i.test(r);
}
function glInit(cv) {
  var g = null;
  try { g = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) {}
  if (!g) return null;
  function sh(t, s) { var o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return g.getShaderParameter(o, g.COMPILE_STATUS) ? o : null; }
  var v = sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'), f = sh(g.FRAGMENT_SHADER, FS);
  if (!v || !f) return null;
  var p = g.createProgram();
  g.attachShader(p, v); g.attachShader(p, f); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
  g.useProgram(p);
  var b = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, b);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
  L.u = {};
  ['R', 'D', 'NS', 'CR', 'Z1', 'Z2', 'SH', 'G1', 'G2', 'P', 'Q', 'SM', 'T', 'U'].forEach(function(n) { L.u[n] = g.getUniformLocation(p, n); });
  return g;
}

/* ---------- which lamp: moving, still or off ---------- */
function slowHere() { try { return !!localStorage.getItem(SLOW_KEY); } catch (e) { return false; } }
function wanted() {
  var m = fx.get('lamp');
  if (m === 'auto') return slowHere() ? 'still' : 'moving';
  return m;
}
function setMode(m) {
  /* the html attribute tells the css which lamp is up: none (the still
     picture), "lit" (the canvas covers it) or "off" */
  if (m === 'moving' && !L.cv) {
    var cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;opacity:0;transition:opacity .6s ease-out';
    var g = glInit(cv);
    if (!g || (softwareGL(g) && fx.get('lamp') === 'auto')) {
      /* no WebGL, or (on Auto) no graphics card worth the name: Graphite on
         this computer (app.ui stops this script), or, shown here anyway, the
         still picture. Moving, picked by hand, still draws it */
      if (fx.weak) fx.weak('it has no graphics card for the moving light');
      lampEffect.note = 'This computer shows it still: it has no graphics card for the moving light.';
      m = 'still';
    } else {
      L.cv = fx.add(cv); L.g = g;
      fx.on(cv, 'webglcontextlost', function(e) { e.preventDefault(); L.g = null; });
      fx.on(cv, 'webglcontextrestored', function() { L.g = glInit(cv); kick(); });
      document.body.appendChild(cv);
    }
  }
  if (m !== 'moving' && L.cv) { L.cv.remove(); L.cv = null; L.g = null; }
  L.mode = m;
  if (m === 'still') R.removeAttribute('data-nb-lamp');
  else R.setAttribute('data-nb-lamp', m === 'off' ? 'off' : 'lit');
  quietWords();
  if (m === 'moving') {
    L.I.c = 0; aim(0); L.room.c = L.room.t = L.room.f = lightOf(lampHex());
    L.times = []; L.checked = false;
    draw(performance.now());              /* the first frame at once: compiles and warms the shader */
    fx.frame(function() { if (L.cv) L.cv.style.opacity = '1'; });
    aim(fx.motion() ? 600 : 0);
  }
  plateSync();
}

/* ---------- where the lamp hangs ---------- */
function roomSize() { return Math.max(.5, Math.min(1, innerWidth / 1000)); }
function spot() {
  var h = fx.get('height');
  if (hall()) return [innerWidth < ui.PHONE ? 110 : 210, -h];
  /* over the app's icon before its name (kit 14), as HL-Design hangs it */
  var p = document.querySelector('.nb-hdr .nb-hdr-path');
  if (p && document.documentElement.hasAttribute('data-nb-app')) {
    var pb = p.getBoundingClientRect(), ib = getComputedStyle(p, '::before');
    if (pb.width && ib.display !== 'none' && parseFloat(ib.width) > 0) return [Math.max(0, Math.min(innerWidth, pb.left + parseFloat(ib.width) / 2)), -h];
  }
  /* else over the page's own corner: app:header's ⌂ and title, top left */
  var e = document.querySelector('.nb-hdr .nb-home, .nb-hdr .nb-hdr-title');
  var b = e && e.getBoundingClientRect();
  return [b && b.width ? Math.max(0, Math.min(innerWidth, b.left + Math.min(b.width, 48) / 2)) : 60, -h];
}
function target() {
  return GAIN * fx.get('brightness') / 100 * (hall() ? fx.get('hall') / 100 : 1);
}
function aim(ms) {
  var o = L.I;
  o.f = o.c; o.t = target(); o.t0 = performance.now(); o.d = fx.motion() ? ms : 0;
  kick();
}
function recolor(ms) {
  var o = L.room;
  o.f = o.c; o.t = lightOf(lampHex()); o.t0 = performance.now(); o.d = fx.motion() ? ms : 0;
  kick();
}

/* ---------- drawing ---------- */
function ease(t) { return t * t * (3 - 2 * t); }
function step(o, now) { var t = o.d ? Math.max(0, Math.min(1, (now - o.t0) / o.d)) : 1; return [ease(t), t < 1]; }
function flame(now) {
  if (fx.get('flame') !== 'candle' || !fx.motion()) return 1;
  var s = now / 1000;
  return 1 + .10 * (Math.sin(s * 2.1) + Math.sin(s * 3.7 + 1) * .6 + Math.sin(s * 7.3) * .25);
}
function kick() { if (!L.raf && L.mode === 'moving') L.raf = fx.frame(frame); }
function frame(now) {
  L.raf = 0;
  if (L.mode !== 'moving' || !L.g) return;
  var a = step(L.I, now), b = step(L.room, now), d = step(GL.dim, now);
  L.I.c = L.I.f + (L.I.t - L.I.f) * a[0];
  L.room.c = mix(L.room.f, L.room.t, b[0]);
  GL.dim.c = GL.dim.f + (GL.dim.t - GL.dim.f) * d[0];
  var busy = a[1] || b[1] || d[1] || (L.tiles && L.tiles.step(now));
  var candle = fx.get('flame') === 'candle' && fx.motion();
  /* the flame alone needs no more than 30 frames a second */
  if (busy || !candle || now - L.lastDraw >= 32) draw(now);
  if (busy || candle) kick();
}
function draw(now) {
  var g = L.g, cv = L.cv;
  if (!g || !cv) return;
  var D = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * D), h = Math.round(innerHeight * D);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  g.viewport(0, 0, w, h);
  var u = L.u, q = spot(), P = new Float32Array(32), Q = new Float32Array(32);
  P.set([q[0], q[1], roomSize(), Math.max(0, L.I.c) * flame(now) * GL.dim.c], 0);
  Q.set([L.room.c[0], L.room.c[1], L.room.c[2], 1], 0);
  TL.halls().forEach(function(t, i) { P.set([t.x, t.y, t.s, t.I * GL.dim.c], (i + 1) * 4); Q.set([t.col[0], t.col[1], t.col[2], 0], (i + 1) * 4); });
  g.uniform2f(u.R, w, h);
  g.uniform1f(u.D, D);
  g.uniform1f(u.NS, fx.get('smoothing') / 10);
  g.uniform1f(u.CR, 1);
  g.uniform1f(u.Z1, fx.get('spot'));
  g.uniform1f(u.Z2, fx.get('reach'));
  g.uniform1f(u.SH, { pool: 0, down: 1, cove: 2 }[fx.get('shape')] || 0);
  g.uniform3fv(u.G1, hexl(WALL_TOP));
  g.uniform3fv(u.G2, hexl(WALL_BOTTOM));
  g.uniform4fv(u.P, P);
  g.uniform4fv(u.Q, Q);
  var t = L.tiles && L.tiles.lamps();
  g.uniform1f(u.SM, t ? 1 : 0);
  if (t) { for (var k = 3; k < t.p.length; k += 4) t.p[k] *= GL.dim.c; g.uniform4fv(u.T, t.p); g.uniform3fv(u.U, t.q); }
  g.drawArrays(g.TRIANGLES, 0, 3);
  plateCopy(D);
  /* how fast this computer draws: if the first frames come slowly, the
     still picture from now on (for this browser; Auto only) */
  if (!L.checked && !document.hidden) {
    if (L.lastDraw && now - L.lastDraw < 400) L.times.push(now - L.lastDraw);
    if (L.times.length >= 24) {
      L.checked = true;
      var s = L.times.slice().sort(function(x, y) { return x - y; }), med = s[s.length >> 1];
      if (med > 55 && fx.get('lamp') === 'auto') {
        /* Graphite on this computer from now on (app.ui stops this script);
           shown here anyway: the still picture */
        if (fx.weak) fx.weak('its moving light came at ' + Math.round(1000 / med) + ' frames a second');
        try { localStorage.setItem(SLOW_KEY, 'slow: ' + Math.round(1000 / med) + ' frames a second'); } catch (e) {}
        lampEffect.note = 'This computer draws it still: the moving light came at ' + Math.round(1000 / med) + ' frames a second.';
        setMode('still');
      }
    }
  }
  L.lastDraw = now;
}

/* ---------- app tiles: each app's own lamp, its sign and its door ----------
   On the kit's tile (.nb-tile, kit 12; Applications' gallery): an app's lamp
   comes on when you point at its tile or reach it with the keyboard, and
   lights the wall around it in the app's own color; the name lights up like
   a sign over a door, with one flicker; the icon grows and breathes. The
   door is the stylesheet's. Touch screens can't point: there the stylesheet
   shows every tile as if pointed at, but the lamps stay off (as in the
   mockup), so the page doesn't fill with every app's color at once. An app
   that's off or offered lights up too; its door stays shut (the
   stylesheet's). An icon that keeps its box doesn't grow or breathe. A tile
   drawn as a row (.nb-tile-row, kit 17: Applications' Not active and Offered
   by your peers) gets its color and its icon without the outline, but no
   lamp: it doesn't light up when you point at it. */
var touch = window.matchMedia('(hover: none)');
var TL = {
  m: new Map(),          /* tile → {v, t, k, col, last} */
  hot: null, warm: true, last: 0, mo: null, anims: new Set(), kept: new Map(), tries: 0,
  step: function(now) {
    var dt = TL.last ? Math.min(.05, (now - TL.last) / 1000) : .016, run = false;
    TL.last = now;
    TL.m.forEach(function(o, el) {
      if (!el.isConnected) { TL.m.delete(el); return; }
      o.t = el === TL.hot ? 1 : 0;
      var d = o.t - o.v;
      if (!fx.motion()) o.v = o.t;
      else if (Math.abs(d) > .004) { o.v += d * (1 - Math.exp(-dt * 3.2 / ((o.t > o.v ? 180 : 520) / 1000))); run = true; }
      else o.v = o.t;
    });
    return run;
  },
  /* where an app's lamp sits: behind its icon, as the icon sits when pointed at */
  at: function(el) {
    var f = el.querySelector('.nb-tile-face') || el, b = f.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height * .47, Math.min(b.width, b.height) / 192];
  },
  /* the wall's light around a pointed tile (in the ceiling lamps' list) */
  halls: function() {
    var out = [];
    TL.m.forEach(function(o, el) {
      if (o.v <= .004 || out.length >= 7) return;
      var q = TL.at(el);
      if (q[1] < -300 || q[1] > innerHeight + 300) return;
      out.push({ x: q[0], y: q[1], s: .40 * q[2], I: GAIN * Math.min(50, fx.get('brightness')) / 100 * o.v, col: o.col });
    });
    return out;
  },
  /* the lamp right behind the icon (the shader's small lamps) */
  lamps: function() {
    var p = new Float32Array(96), q = new Float32Array(72), n = 0;
    if (TL.warm) { TL.warm = false; p.set([-999, -999, 64, 1e-6], 0); q.set([1, 1, 1], 0); return { p: p, q: q }; }
    TL.m.forEach(function(o, el) {
      if (o.v <= .004 || n >= 24) return;
      var a = TL.at(el);
      p.set([a[0], a[1], 64 * a[2], 1.15 * o.v * .039 * .75], n * 4);
      q.set(o.col, n * 3);
      n++;
    });
    return n ? { p: p, q: q } : null;
  }
};
L.tiles = TL;
/* the color Applications gives a tile (--nb-tile-room: the person's pick, else
   the app's own), if it gives one */
function tileRoom(el) {
  var c = getComputedStyle(el).getPropertyValue('--nb-tile-room').trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(c) ? c : null;
}
function tileScan() {
  var more = false;
  document.querySelectorAll('.nb-tile[data-nb-app]').forEach(function(el) {
    var o = TL.m.get(el);
    if (!o) { o = { v: 0, t: 0, col: lightOf(roomHex()) }; TL.m.set(el, o); }
    var k = TL.kept.get(el);
    if (!k) { k = {}; TL.kept.set(el, k); }
    /* the app's own color for its lamp, its glass and its sign: --room on the
       tile, which the stylesheet's colors follow. Applications' --nb-tile-room
       first, else the kit's room for the app (ui.room) */
    var put = function(c) {
      if (!fx.live() || !c) return;
      if (k.room === undefined) k.room = el.style.getPropertyValue('--room');
      if (el.style.getPropertyValue('--room') !== c) el.style.setProperty('--room', c);
      o.col = lightOf(c);
      kick();
    };
    var c = el.getAttribute('data-nb-tile') === 'offered' ? OFFERED_ROOM : tileRoom(el);
    if (c) put(c);
    else if (!k.asked) {
      k.asked = true;
      /* an app with no color of its own gets the neutral room, not the hall's */
      ui.room.of(el.getAttribute('data-nb-app'), function(c) { put(c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : ROOM_DEFAULT); });
    }
    /* the icon without its tile's outline: the tile shows when you point.
       The picture this person sees is --nb-tile-icon (else the face's) */
    var f = el.querySelector('.nb-tile-face');
    if (!f) return;
    var src = getComputedStyle(el).getPropertyValue('--nb-tile-icon').trim() || f.style.backgroundImage;
    var m = /^url\(\s*"?(.*?)"?\s*\)$/.exec(src || '');
    if (!m) { more = true; return; }
    if (k.src === src && (k.failed || f.style.backgroundImage === k.out)) return;
    k.src = src; k.failed = false;
    if (f.style.backgroundImage !== k.out) k.orig = f.style.backgroundImage;
    var path = null;
    try { var u = new URL(m[1], location.href); if (u.origin === location.origin) path = u.pathname; } catch (e) {}
    if (!path) { k.failed = true; return; }
    ui.room.glyph(path, function(g) {
      if (!fx.live() || k.src !== src) return;
      boxed(el, f, k, !g);
      if (!g) { k.failed = true; return; }
      f.style.backgroundImage = g;
      k.out = g;
    });
  });
  /* a tile's icon arrives when its picture has loaded */
  if (more && TL.tries++ < 40) fx.later(tileScan, 250);
}
/* an icon that keeps its box (one the glyph cleaner can't take out, such as
   Newbound's default) keeps its size: grown, it would be a big boxed picture */
function boxed(el, f, k, on) {
  if (k.size === undefined) k.size = f.style.backgroundSize;
  k.boxed = on;
  if (el.classList.contains('nb-tile-row')) return; // a row draws its icon 40 px, whatever it is
  if (on) f.style.backgroundSize = '84px'; // design-ok: the icon's size at rest, 84 px in a 200 px tile
  else f.style.backgroundSize = k.size;
}
function tileOf(t) { var e = t && t.closest && t.closest('.nb-tile[data-nb-app]:not(.nb-tile-row)'); return e && TL.m.has(e) ? e : null; }
function tileHot(el) {
  if (el === TL.hot) return;
  var was = TL.hot;
  TL.hot = el;
  if (was) { TL.anims.forEach(function(a) { if (a.el === was) { a.cancel(); TL.anims.delete(a); } }); }
  if (el && fx.motion()) {
    /* the sign catches with one flicker; the icon breathes while you point */
    var nm = el.querySelector('.nb-tile-name'), f = el.querySelector('.nb-tile-face');
    if (nm && nm.animate) {
      var a = nm.animate([{ filter: 'brightness(.55)' }, { offset: .12, filter: 'brightness(1.35)' }, { offset: .2, filter: 'brightness(.6)' },
        { offset: .34, filter: 'brightness(1.25)' }, { offset: .42, filter: 'brightness(.85)' }, { filter: 'none' }], { duration: 620 });
      a.el = el; TL.anims.add(a);
      a.onfinish = function() { TL.anims.delete(a); };
    }
    if (f && f.animate && !(TL.kept.get(el) || {}).boxed) {
      var p = f.animate([{ backgroundSize: '139px' }, { backgroundSize: '151px' }, { backgroundSize: '139px' }],
        { duration: 1100, delay: 300, iterations: Infinity, easing: 'cubic-bezier(.45,0,.55,1)' });
      p.el = el; TL.anims.add(p);
    }
  }
  kick();
}
function tileStart() {
  tileScan();
  /* tiles come after this starts (a gallery draws when its list arrives) */
  TL.mo = new MutationObserver(function(l) {
    for (var i = 0; i < l.length; i++) {
      if (l[i].type === 'attributes') { TL.tries = 0; fx.later(tileScan, 60); return; }
      for (var j = 0; j < l[i].addedNodes.length; j++) {
        var n = l[i].addedNodes[j];
        if (n.nodeType === 1 && (n.matches('.nb-tile') || n.querySelector('.nb-tile'))) { TL.tries = 0; fx.later(tileScan, 60); return; }
      }
    }
  });
  /* a tile is one when it says which app it is */
  TL.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-nb-app'] });
  fx.on(document, 'pointerover', function(e) { if (e.pointerType !== 'touch') tileHot(tileOf(e.target)); });
  fx.on(document.documentElement, 'pointerleave', function() { tileHot(null); });
  fx.on(document, 'focusin', function(e) { var t = tileOf(e.target); if (t && e.target.matches(':focus-visible')) tileHot(t); });
  fx.on(document, 'focusout', function(e) { if (tileOf(e.target) && !document.querySelector('.nb-tile:hover')) tileHot(null); });
  fx.on(window, 'scroll', function() { if (TL.m.size) kick(); }, { passive: true });
  fx.on(touch, 'change', function() { kick(); });
  /* the person changed a tile's color or picture (Applications home) */
  fx.on(document, 'nb-home', function() { TL.tries = 0; fx.later(tileScan, 60); });
}
function tileStop() {
  if (TL.mo) TL.mo.disconnect();
  TL.anims.forEach(function(a) { a.cancel(); });
  TL.anims.clear();
  /* every tile as the app drew it */
  TL.kept.forEach(function(k, el) {
    if (k.room !== undefined) { if (k.room) el.style.setProperty('--room', k.room); else el.style.removeProperty('--room'); }
    var f = el.querySelector('.nb-tile-face');
    if (f && k.out && f.style.backgroundImage === k.out) f.style.backgroundImage = k.orig || '';
    if (f && k.size !== undefined) f.style.backgroundSize = k.size;
  });
  TL.kept.clear(); TL.m.clear(); TL.hot = null;
}

/* ---------- failures: a new one flashes until you've seen it ----------
   The kit marks a failure data-nb-fail, and data-nb-seen once it's in the
   person's seen list (ui.seen, kit 12). A new one flashes once every 1.6
   seconds, all of them in step, and holds still while you point at it; the
   stylesheet keeps a solid red edge on one you've seen, until it works again
   (data-nb-past). Never faster: more than three flashes a second can harm
   people. "Reduce motion": no flash, the solid edge only. */
var FL = { m: new Map(), mo: null, timer: 0 };
function flashKeys() {
  var cs = getComputedStyle(R), t = cs.getPropertyValue('--danger-text').trim() || '#ff9a90', d = cs.getPropertyValue('--danger').trim() || '#c4574d';
  var edge = function(a, b, c) {
    return 'inset 0 0 0 1px color-mix(in srgb, ' + t + ' ' + a + '%, transparent), inset 0 0 18px -4px color-mix(in srgb, ' + d + ' ' + b + '%, transparent), 0 0 14px -4px color-mix(in srgb, ' + d + ' ' + c + '%, transparent)';
  };
  return [{ boxShadow: edge(30, 20, 0) }, { offset: .15, boxShadow: edge(95, 90, 75) }, { offset: .6, boxShadow: edge(30, 20, 0) }, { boxShadow: edge(30, 20, 0) }];
}
function flashScan() {
  FL.timer = 0;
  var want = new Set(fx.get('flash') && fx.motion() ? document.querySelectorAll('[data-nb-fail]:not([data-nb-seen]):not([data-nb-past])') : []);
  FL.m.forEach(function(a, el) { if (!want.has(el) || !el.isConnected) { a.cancel(); FL.m.delete(el); } });
  var k = null;
  want.forEach(function(el) {
    if (FL.m.has(el) || !el.animate) return;
    /* a table row shows it on its cells */
    var on = el.tagName === 'TR' ? el.cells[0] : el;
    if (!on) return;
    var a = on.animate(k || (k = flashKeys()), { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });
    a.startTime = 0;                          /* all in step */
    FL.m.set(el, a);
    if (el.matches(':hover')) a.pause();
  });
}
function flashSoon() { if (!FL.timer) FL.timer = fx.later(flashScan, 40); }
function flashStart() {
  FL.mo = new MutationObserver(function(l) {
    for (var i = 0; i < l.length; i++) {
      if (l[i].type === 'attributes') return flashSoon();
      for (var j = 0; j < l[i].addedNodes.length; j++) {
        var n = l[i].addedNodes[j];
        if (n.nodeType === 1 && (n.hasAttribute('data-nb-fail') || n.querySelector('[data-nb-fail]'))) return flashSoon();
      }
      if (l[i].removedNodes.length && FL.m.size) return flashSoon();
    }
  });
  FL.mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-nb-fail', 'data-nb-seen', 'data-nb-past'] });
  /* pointing holds the flash still, at its brightest; leaving lets it go on in step */
  fx.on(document, 'pointerover', function(e) {
    FL.m.forEach(function(a, el) {
      var inside = el.contains(e.target);
      if (inside && a.playState === 'running') { a.pause(); a.currentTime = 240; }
      else if (!inside && a.playState === 'paused') { a.play(); a.startTime = 0; }
    });
  });
  flashScan();
}
function flashStop() {
  if (FL.mo) FL.mo.disconnect();
  FL.m.forEach(function(a) { a.cancel(); });
  FL.m.clear();
}

/* ---------- loading: the light behind the door breathes ----------
   HL-Design's loading door (.hl-door.wait): the light in the doorway goes
   from dim to bright and back, 2.2 s each way. The stylesheet draws the door
   (a state's ::before, its glow on the same box); only the doorway's light
   breathes, so the glow's strength is kept as the light dims. "Reduce
   motion": the door stands still, lit. */
var DR = { m: new Map(), mo: null, timer: 0 };
function doorScan() {
  DR.timer = 0;
  var want = new Set();
  if (fx.motion()) document.querySelectorAll('.nb-state:not(.nb-state-in-list)').forEach(function(el) {
    if (el.querySelector(':scope > .nb-state-ln > .nb-dot.wait')) want.add(el);
  });
  DR.m.forEach(function(a, el) { if (!want.has(el) || !el.isConnected) { a.cancel(); DR.m.delete(el); } });
  want.forEach(function(el) {
    if (DR.m.has(el) || !el.animate) return;
    var edge = '0 0 0 1.2px color-mix(in srgb, color-mix(in srgb, var(--accent) 40%, #fff) 70%, transparent), 0 0 34px 2px color-mix(in srgb, var(--accent) ';
    try {
      DR.m.set(el, el.animate([
        { filter: 'brightness(.55)', boxShadow: edge + '82%, transparent)' },
        { filter: 'brightness(1.1)', boxShadow: edge + '41%, transparent)' }
      ], { duration: 2200, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', pseudoElement: '::before' }));
    } catch (x) {}
  });
}
function doorSoon() { if (!DR.timer) DR.timer = fx.later(doorScan, 40); }
function doorStart() {
  DR.mo = new MutationObserver(function() { doorSoon(); });
  DR.mo.observe(document.body || R, { childList: true, subtree: true });
  fx.on(window.matchMedia('(prefers-reduced-motion: reduce)'), 'change', doorScan);
  doorScan();
}
function doorStop() {
  if (DR.mo) DR.mo.disconnect();
  DR.m.forEach(function(a) { a.cancel(); });
  DR.m.clear();
}

/* ---------- name tags: a bare icon says its name ----------
   HL-Design's name tags (HALF-LIGHT.md, Name tags): when you point at a
   kit icon button, reach it with the keyboard or hold a finger on it, its
   name (its aria-label) shows in a small tag under it, over it in a table.
   Not while its menu is open. The mockup's timing: 420 ms, at once when
   another tag was just showing; a finger holds 480 ms and the tag stays
   1.6 s. */
var TG = { el: null, on: null, t: 0 };
function tagOf(t) {
  var b = t && t.closest && t.closest('.nb-ib');
  if (!b || (b.textContent || '').trim().length > 2) return null;
  return b;
}
function tagOff() {
  if (TG.t) { clearTimeout(TG.t); TG.t = 0; }
  if (TG.el) { TG.el.remove(); TG.el = null; }
  TG.on = null;
}
function tagShow(b) {
  tagOff();
  var w = b.getAttribute('aria-label') || '';
  if (!w || !b.isConnected || b.getAttribute('aria-expanded') === 'true') return;
  var el = fx.add(document.createElement('div'));
  el.className = 'nb-tag';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = w;
  document.body.appendChild(el);
  TG.el = el; TG.on = b;
  var r = b.getBoundingClientRect(), W = el.offsetWidth, H = el.offsetHeight;
  var x = Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2)), y = r.bottom + 6;
  if (y + H > innerHeight - 8 || b.closest('.nb-table-t')) y = r.top - H - 6;
  if (y < 8) y = r.bottom + 6;
  el.style.left = Math.round(x) + 'px';
  el.style.top = Math.round(y) + 'px';
  if (fx.motion()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
}
function tagStart() {
  fx.on(document, 'pointerover', function(e) {
    if (e.pointerType !== 'mouse') return;
    var b = tagOf(e.target);
    if (b === TG.on) return;
    var was = !!TG.el;
    tagOff();
    if (b) TG.t = fx.later(function() { tagShow(b); }, was ? 0 : 420);
  });
  fx.on(document, 'pointerdown', function(e) {
    tagOff();
    if (e.pointerType !== 'touch') return;
    var b = tagOf(e.target);
    if (b) TG.t = fx.later(function() { tagShow(b); TG.t = fx.later(tagOff, 1600); }, 480);
  }, true);
  fx.on(document, 'pointerup', function(e) { if (e.pointerType === 'touch' && !TG.el && TG.t) { clearTimeout(TG.t); TG.t = 0; } }, true);
  fx.on(document, 'focusin', function(e) { var b = tagOf(e.target); if (b && b.matches(':focus-visible')) tagShow(b); else tagOff(); });
  fx.on(document, 'focusout', tagOff);
  fx.on(document, 'keydown', function(e) { if (e.key === 'Escape') tagOff(); }, true);
  fx.on(document, 'scroll', tagOff, true);
}

/* ---------- quiet words stay readable under a brighter lamp ----------
   Brighter than the start (50%), the wall right under the lamp gets light
   enough that quiet words (--text-dim, 4.5:1 at 50%) would drop under 4.5:1
   there: they step up with the lamp (the mockup's rule, measured on real
   pixels: 4.5:1 or more at 70%). An app's own lamp stays at the start's
   brightness, so its sign's words keep theirs. */
function quietWords() {
  var b = fx.get('brightness'), lit = L.mode === 'moving' && b > 50;
  if (!lit) { R.style.removeProperty('--text-dim'); return; }
  var g = Math.min(214, Math.round(180 + (b - 50) * 0.8));
  R.style.setProperty('--text-dim', 'rgb(' + g + ' ' + g + ' ' + (g + 2) + ')'); // design-ok: Half-Light's quiet words, a gray stepped up with the lamp
}

/* ---------- glass: the kit's floating panels as the mockup's sheets ----------
   What the stylesheet can't do for the glass (HL-Design core/play.js artOf
   and plates, core/screens.js dims, core/rooms.css .gp and .toast):
   - the rim of light is worked out for each panel's own size, as the mockup
     draws it: its lines of equal light run at 76.5°, so a tall drawer is lit
     down its right side and a wide menu at two corners. The stylesheet reads
     it as --hl-rim, on the panel itself;
   - behind a popover, drawer, ⓘ or ⋯ menu hangs a copy of the wall and its
     light, so through the glass you see the room, not the page: 5% of the
     page shows through, none on a phone (HALF-LIGHT.md, Numbers: Panels);
   - while a popover, drawer, help, the bell's panel or Newbound search is
     open, every lamp dims 35% (the same), in 220 ms, and comes back in 420;
   - a panel grows in from its corner in 220 ms, a menu in 154; a toast
     rises 8 px as it comes. "Reduce motion": nothing moves. */
var GL = { on: false, ro: null, mo: null, moved: null, plates: new Map(), dim: { f: 1, t: 1, c: 1, t0: 0, d: 0 } };
var GLASS = '.nb-pop, .nb-drawer, .nb-info-pop, .nb-tmenu';
var PLATED = '.nb-pop, .nb-drawer:not(.nb-helppanel), .nb-info-pop, .nb-tmenu';
var DIMMED = '.nb-pop, .nb-drawer, .nba-pop, .nb-find-panel';
var PANEL_MS = 220, EASE_OUT = 'cubic-bezier(.22,.8,.24,1)';   /* the mockup's "Opens in" and its ease */
function rimOf(w, h, r) {
  /* the mockup's gradient runs from (0, .62h/w) to (1, .38h/w) in the
     panel's own units; as css, its four stops sit this far from the bottom
     left corner */
  r = Math.min(r, w / 2, h / 2);
  var e = Math.min(.42, Math.max(.10, r * 1.1 / w)), wd = w + .0576 * h * h / w, c = .24 * h - .1488 * h * h / w, k = Math.sqrt(1.0576);
  var at = function(t) { return ((t * wd + c) / k).toFixed(1) + 'px'; };
  return 'linear-gradient(76.5deg, rgb(255 255 255 / .93) ' + at(0) + ', rgb(255 255 255 / .3) ' + at(e) +   // design-ok: the mockup's rim of light
    ', rgb(255 255 255 / .225) ' + at(1 - e) + ', rgb(255 255 255 / .84) ' + at(1) + ')';   // design-ok: the mockup's rim of light
}
function rimPaint(el) {
  var w = el.offsetWidth, h = el.offsetHeight;
  if (w && h) el.style.setProperty('--hl-rim', rimOf(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0));
}
function plateOpacity() { return ui.phone && ui.phone.matches ? 1 : .95; }
/* where each plate hangs, and what it shows: a copy of the lamp's canvas
   (made in draw), or the still picture, as the page's own background */
function plateSync() {
  if (!GL.on) return;
  var bs = null;
  GL.plates.forEach(function(p, el) {
    if (!el.isConnected) { p.remove(); GL.plates.delete(el); return; }
    var s = p.style, c = p.firstChild, x = el.offsetLeft, y = el.offsetTop, cs = getComputedStyle(el);
    s.left = x + 'px'; s.top = y + 'px'; s.width = el.offsetWidth + 'px'; s.height = el.offsetHeight + 'px';
    s.borderRadius = cs.borderRadius;
    s.zIndex = String((parseInt(cs.zIndex, 10) || 9994) - 1);
    s.opacity = String(plateOpacity());
    if (L.cv) {
      if (!c) { c = p.appendChild(document.createElement('canvas')); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; }
      s.background = '';
    } else {
      if (c) c.remove();
      bs = bs || getComputedStyle(document.body);
      s.backgroundColor = bs.backgroundColor === 'rgba(0, 0, 0, 0)' ? getComputedStyle(R).backgroundColor : bs.backgroundColor;   // design-ok: the page's own wall, read back (transparent: the html's)
      s.backgroundImage = bs.backgroundImage;
      s.backgroundRepeat = 'no-repeat';
      s.backgroundSize = innerWidth + 'px ' + innerHeight + 'px';
      s.backgroundPosition = (-x) + 'px ' + (-y) + 'px';
    }
  });
  if (L.cv && GL.plates.size) kick();
}
function plateCopy(D) {
  GL.plates.forEach(function(p, el) {
    var c = p.firstChild;
    if (!c || !c.getContext || !el.isConnected) return;
    var W = Math.round(el.offsetWidth * D), H = Math.round(el.offsetHeight * D);
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    c.getContext('2d').drawImage(L.cv, Math.round(el.offsetLeft * D), Math.round(el.offsetTop * D), W, H, 0, 0, W, H);
  });
}
function plateAdd(el, fade) {
  if (GL.plates.has(el)) return;
  var p = fx.add(document.createElement('div'));
  p.setAttribute('aria-hidden', 'true');
  p.style.cssText = 'position:fixed;margin:0;overflow:hidden;pointer-events:none';
  el.parentNode.insertBefore(p, el);
  GL.plates.set(el, p);
  GL.moved.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
  plateSync();
  if (fade && fx.motion() && p.animate) p.animate([{ opacity: 0 }, { opacity: plateOpacity() }], { duration: PANEL_MS, easing: 'ease' });
}
function dimSync() {
  var on = [].some.call(document.querySelectorAll(DIMMED), function(e) { return e.getClientRects().length > 0; });
  var o = GL.dim, t = on ? .65 : 1;
  if (o.t === t) return;
  o.f = o.c; o.t = t; o.t0 = performance.now(); o.d = fx.motion() ? (on ? PANEL_MS : 420) : 0;
  kick();
}
function glassCame(el, moving) {
  if (el.matches('.nb-toast')) {
    if (moving && el.animate) el.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 208, easing: 'ease' });
    return;
  }
  if (!el.matches(GLASS)) return;
  rimPaint(el);
  GL.ro.observe(el);
  if (el.matches(PLATED)) plateAdd(el, moving);
  if (moving && el.animate) {
    var menu = el.matches('.nb-tmenu');
    el.animate([{ opacity: 0, scale: '.94', translate: '0 -6px' }, { opacity: 1, scale: '1', translate: '0 0' }],
      { duration: menu ? Math.round(PANEL_MS * .7) : PANEL_MS, easing: EASE_OUT });
  }
}
function glassStart() {
  GL.on = true;
  GL.ro = new ResizeObserver(function(l) { l.forEach(function(r) { rimPaint(r.target); }); plateSync(); });
  GL.moved = new MutationObserver(function() { plateSync(); });
  GL.mo = new MutationObserver(function(l) {
    var look = false;
    l.forEach(function(r) {
      if (r.type === 'attributes') { if (r.target.matches && r.target.matches(DIMMED)) look = true; return; }
      r.addedNodes.forEach(function(n) {
        if (n.nodeType !== 1) return;
        glassCame(n, fx.motion());
        if (n.matches(DIMMED) || n.querySelector(DIMMED)) look = true;
      });
      r.removedNodes.forEach(function(n) {
        if (n.nodeType !== 1) return;
        var p = GL.plates.get(n);
        if (p) { p.remove(); GL.plates.delete(n); }
        if (n.matches(DIMMED) || n.querySelector(DIMMED)) look = true;
      });
    });
    if (look) dimSync();
  });
  GL.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  /* what's already open when Half-Light comes on */
  document.querySelectorAll(GLASS).forEach(function(el) { glassCame(el, false); });
  fx.on(window, 'resize', function() { fx.later(plateSync, 0); });
  fx.on(document, 'nb-header-ready', function() { fx.later(plateSync, 0); });
  fx.on(document, 'nb-room', function() { fx.later(plateSync, 0); });
  dimSync();
}
function glassStop() {
  GL.on = false;
  [GL.ro, GL.mo, GL.moved].forEach(function(o) { if (o) o.disconnect(); });
  GL.plates.forEach(function(p) { p.remove(); });
  GL.plates.clear();
  document.querySelectorAll(GLASS).forEach(function(el) { el.style.removeProperty('--hl-rim'); });
  GL.dim.f = GL.dim.t = GL.dim.c = 1;
}

/* ---------- the room changes ---------- */
function sync() { var m = wanted(); if (m !== L.mode) setMode(m); else { quietWords(); aim(300); kick(); } }

return {
  effects: EFFECTS,
  start: function() {
    lampEffect.note = slowHere() ? 'This computer draws it still.' : '';
    /* the stylesheet's still lamp is warm in the hall too */
    if (hall()) R.setAttribute('data-nb-hall', '');
    setMode(wanted());
    tileStart();
    flashStart();
    glassStart();
    doorStart();
    tagStart();
    fx.on(window, 'resize', function() { kick(); });
    fx.on(document, 'nb-room', function() { recolor(400); });
    fx.on(document, 'nb-ui-ready', function() { kick(); });
    /* the header may draw after this starts: the lamp moves to its corner */
    fx.later(function() { kick(); }, 400);
    fx.on(window.matchMedia('(prefers-reduced-motion: reduce)'), 'change', function() { aim(0); kick(); });
    fx.on(document, 'visibilitychange', function() { if (!document.hidden) { L.lastDraw = 0; kick(); } });
    /* the light under the pointer follows it across a button or the side list's search (HL-Design's glass) */
    fx.on(document, 'pointermove', function(e) {
      var b = e.pointerType !== 'touch' && e.target && e.target.closest && e.target.closest('.nb-btn, .nb-ib, .nb-side-find .nb-pagefind');
      if (!b) return;
      var r = b.getBoundingClientRect();
      b.style.setProperty('--nb-px', Math.round(e.clientX - r.left) + 'px');
      b.style.setProperty('--nb-py', Math.round(e.clientY - r.top) + 'px');
    }, { passive: true });
  },
  stop: function() {
    tagOff();
    tileStop();
    flashStop();
    glassStop();
    doorStop();
    R.removeAttribute('data-nb-lamp');
    R.removeAttribute('data-nb-hall');
    R.style.removeProperty('--text-dim');
    L.cv = null; L.g = null; L.raf = 0;
  },
  change: function(id) {
    if (id === 'flash') { flashScan(); return; }
    if (id === 'lamp') {
      /* a choice made by hand forgets what Auto found */
      if (fx.get('lamp') !== 'auto') try { localStorage.removeItem(SLOW_KEY); } catch (e) {}
      lampEffect.note = '';
    }
    sync();
  }
};
