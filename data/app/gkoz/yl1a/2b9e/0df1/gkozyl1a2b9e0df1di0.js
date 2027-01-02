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
   every frame for the flame (30 a second on a computer that draws it in
   software). It also plays the passage from one page to the next and the
   glimmer on arriving (below). A computer that draws it slowly
   (no graphics card: about 10 frames a second in the mockup) shows Graphite
   instead, so it stays quick (kit 12: app.ui checks the graphics driver's
   name; this script measures the first frames and tells fx.weak). The
   person's theme stays Half-Light, on their other devices too. Shown here
   anyway (the person's pick on Applications ▸ Themes, or tried in a tab),
   such a computer gets the still picture, the stylesheet's lamp, which costs
   nothing. What moves follows one rule (still(), below): the passage, the
   candle, the glimmer, the loading door and a panel growing in all hold
   still with the lamp Still or Off, on a slow computer shown it anyway, and
   with Reduce motion. "Reduce motion" also stops every fade. */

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
    help: 'The lamp over every page. Still or Off, nothing else in Half-Light moves either. A computer without a graphics card shows Graphite instead; shown there anyway, the lamp stands still.' },
  { id: 'brightness', group: 'Light', name: 'Brightness', type: 'range', value: 50, min: 20, max: 70, step: 5, unit: '%' },
  { id: 'flame', group: 'Light', name: 'Flame', type: 'choice', value: 'candle',
    options: [{ value: 'candle', name: 'Candle' }, { value: 'steady', name: 'Steady' }],
    help: 'A candle moves a little. It holds steady when the lamp stands still or motion is off.' },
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
  cv: null, g: null, u: null, on: false, mode: '', raf: 0, last: 0, lastDraw: 0, soft: false,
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
      L.cv = fx.add(cv); L.g = g; L.soft = softwareGL(g);
      /* Moving, picked by hand on a computer without a graphics card: say so */
      if (L.soft && fx.get('lamp') === 'moving') lampEffect.note = 'This computer draws the moving lamp slowly, so it may feel sluggish here. \u201cMoving where this computer can\u201d keeps it still.';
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
  stillSync();
}

/* ---------- still: one rule for everything that moves ----------
   Half-Light's movement (the passage between pages, the candle, the glimmer,
   the loading door's breathing, a panel, drawer or menu growing in) plays
   only while the lamp moves: not with the lamp Still or Off, not on a slow
   computer shown Half-Light anyway (its lamp stands still), and not when the
   person asks for less motion (fx.motion(): Reduce motion, and ⚙'s Motion
   once app.ui has it). The html carries it as data-nb-moving, for the
   stylesheet's part (the bell's panel grows in there). */
function still() { return L.mode !== 'moving' || !fx.motion(); }
function stillSync() {
  if (still()) R.removeAttribute('data-nb-moving');
  else R.setAttribute('data-nb-moving', '');
  if (DR.mo) doorScan();
}

/* ---------- where the lamp hangs ---------- */
function roomSize() { return Math.max(.5, Math.min(1, innerWidth / 1000)); }
/* the room's lamp as it is now: where, how big, how bright, its color, its shape (1: the ceiling's) */
function ceiling() { var q = spot(); return { x: q[0], y: q[1], s: roomSize(), I: Math.max(0, L.I.c), col: L.room.c, b: 1 }; }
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
/* the candle (HL-Design core/light.js): every lamp on the wall breathes with
   it, the ceiling's and the apps' own. Its clock is the wall clock, not the
   page's, so it goes on in step from one page to the next (a passage hands
   the light over without a jump) */
function flame(now) {
  if (fx.get('flame') !== 'candle' || still()) return 1;
  var s = (performance.timeOrigin + now - passLag(now)) / 1000;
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
  var busy = a[1] || b[1] || d[1] || (L.tiles && L.tiles.step(now)) || passStep(now);
  var candle = fx.get('flame') === 'candle' && !still();
  /* every frame, as the mockup draws it (at 30 a second the flame moves in
     steps twice as big); a computer drawing it in software keeps to 30 */
  if (busy || !candle || !L.soft || now - L.lastDraw >= 32) draw(now);
  if (busy || candle) kick();
}
function draw(now) {
  var g = L.g, cv = L.cv;
  if (!g || !cv) return;
  var D = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * D), h = Math.round(innerHeight * D);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  g.viewport(0, 0, w, h);
  var u = L.u, P = new Float32Array(32), Q = new Float32Array(32), cn = flame(now), n = 0;
  var put = function(l) {
    if (n >= 8 || !(l.I > 0)) return;
    P.set([l.x, l.y, l.s, l.I * cn * GL.dim.c], n * 4); Q.set([l.col[0], l.col[1], l.col[2], l.b], n * 4); n++;
  };
  /* the room's lamp; during a passage it comes from the tile (or goes to it) */
  var room = ceiling();
  put(PS.room ? passRoom(room, now) : room);
  TL.halls().forEach(function(t) { put({ x: t.x, y: t.y, s: t.s, I: t.I, col: t.col, b: 0 }); });
  PS.x.forEach(function(l) { if (!l.small) put(l.c); });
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
  var t = passSmall(L.tiles && L.tiles.lamps());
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
      o.t = el === TL.hot ? 1 : GLIM.on && el.getAttribute('data-nb-tile') === 'on' ? .5 : 0;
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
      out.push({ x: q[0], y: q[1], s: .40 * q[2], I: GAIN * Math.min(50, fx.get('brightness')) / 100 * o.v, col: o.col, app: el.getAttribute('data-nb-app'), z: 64 * q[2], v: o.v });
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
   motion", and all that keeps Half-Light still (still(), above): the door
   stands still, lit. */
var DR = { m: new Map(), mo: null, timer: 0 };
function doorScan() {
  DR.timer = 0;
  var want = new Set();
  if (!still()) document.querySelectorAll('.nb-state:not(.nb-state-in-list)').forEach(function(el) {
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
     rises 8 px as it comes. Kept still as everything else (still(), above). */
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
  if (fade && p.animate) p.animate([{ opacity: 0 }, { opacity: plateOpacity() }], { duration: PANEL_MS, easing: 'ease' });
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
        glassCame(n, !still());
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

/* ---------- the passage: an app's light grows into its room, and folds back into its tile ----------
   HL-Design's passage() and glimmer() (half-light.html, go()). There the
   whole of Newbound is one page; here every app is a page of its own, so the
   passage spans two: a cross-document view transition, which the stylesheet
   opts into (Reduce motion off; Graphite never does). The page you leave
   (pageswap) names what leaves with you, its content and the app's icon, and
   writes down where the tile, the icon and the lamps were (sessionStorage,
   for a few seconds). The browser holds that picture until the page you
   arrive on has drawn its header (or, going back, the app's tile) and this
   script runs there; then it plays the mockup's passage, with its timings:
   - opening an app from Applications: the tiles fade, the app's content
     opens from the tile's door in a soft circle, the tile's light glides up
     into the room's lamp while the hall's goes out, the icon flies to the
     header and the header's words slide in;
   - going back: the app's content folds into its tile's door, its light
     glides down into the tile and goes out, the hall's lamp comes up, the
     tiles fade in and the icon flies home;
   - any other page: the same as opening, from the header's icon.
   Then the shapes you can press show themselves once (the glimmer). When
   Half-Light holds still (still(), above) it all stays out: the page just
   changes. */
var PASS_KEY = 'nb-hl-pass', PASS_T = 720, PASS_WAIT = 900;
var EASE = {
  out: function(t) { return 1 - Math.pow(1 - t, 3.2); },
  io: function(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; },
  soft: ease
};
var PS = { room: null, x: [], undo: [], lag: 0, lag0: 0, rv: null, vt: null };

/* the lamps of a passage (the mockup's light()): each goes from what it is
   to what it's given, only the values given change */
function passAdd(c, small) {
  var l = { c: { x: c.x, y: c.y, s: c.s, I: c.I, b: c.b || 0, col: c.col }, small: !!small };
  l.f = l.c; l.t = l.c; l.t0 = 0; l.d = 0;
  PS.x.push(l);
  return l;
}
function passLamp(l, to, ms, e) {
  l.f = Object.assign({}, l.c); l.t = Object.assign({}, l.c, to); l.t0 = performance.now(); l.d = fx.motion() ? ms : 0; l.e = EASE[e] || ease;
  kick();
  return l;
}
function passStep(now) {
  var run = passReveal(now) || !!PS.room;
  PS.x = PS.x.filter(function(l) {
    var k = l.d ? Math.max(0, Math.min(1, (now - l.t0) / l.d)) : 1, e = l.e ? l.e(k) : 1;
    if (k < 1) run = true;
    ['x', 'y', 's', 'I', 'b'].forEach(function(p) { l.c[p] = l.f[p] + (l.t[p] - l.f[p]) * e; });
    l.c.col = mix(l.f.col, l.t.col, e);
    return k < 1 || l.c.I > .0005 || l.keep;
  });
  return run;
}
/* the room's lamp during a passage: from where it came to where it is now */
function passRoom(to, now) {
  var r = PS.room, k = r.d ? Math.max(0, Math.min(1, (now - r.t0) / r.d)) : 1, e = r.e(k), o = { col: mix(r.f.col, to.col, e) };
  ['x', 'y', 's', 'I', 'b'].forEach(function(p) { o[p] = (r.f[p] || 0) + ((to[p] || 0) - (r.f[p] || 0)) * e; });
  if (k >= 1) PS.room = null;
  return o;
}
/* the small lamps right behind a tile's icon, going out */
function passSmall(t) {
  var s = PS.x.filter(function(l) { return l.small && l.c.I > 0; });
  if (!s.length) return t;
  if (!t) t = { p: new Float32Array(96), q: new Float32Array(72) };
  var n = 0;
  while (n < 24 && t.p[n * 4 + 3] > 0) n++;
  s.forEach(function(l) { if (n < 24) { t.p.set([l.c.x, l.c.y, l.c.s, l.c.I], n * 4); t.q.set(l.c.col, n * 3); n++; } });
  return t;
}
/* the flame goes on from the old page's picture, and catches up with the clock on the way */
function passLag(now) {
  if (!PS.lag) return 0;
  var k = Math.min(1, (now - PS.lag0) / PASS_T);
  if (k >= 1) { PS.lag = 0; return 0; }
  return PS.lag * (1 - ease(k));
}

function libOf(path) { return (String(path).split('/')[1] || '').toLowerCase(); }
function tileFor(lib) { return /^[a-z0-9_-]+$/.test(lib || '') ? document.querySelector('.nb-tile[data-nb-app="' + lib + '"]:not(.nb-tile-row)') : null; }
/* what's under the header: the kit's page frame (its main region) */
function passBody() {
  var m = document.querySelector('.nb-frame > main');
  return m && m.getBoundingClientRect().width ? m : null;
}
/* what opens in the circle: the content, or where the header sits inside it
   (Peers), each part of it beside the header */
function passParts() {
  var hd = document.querySelector('.nb-hdr'), out = [];
  (function walk(el) {
    if (el === L.cv || el.hasAttribute('data-nb-pass') || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName) || (hd && (el === hd || hd.contains(el)))) return;
    var r = el.getBoundingClientRect();
    if (!(hd && el.contains(hd)) && r.width && r.height) { out.push(el); return; }
    [].forEach.call(el.children, walk);
  })(passBody() || document.body);
  return out;
}
/* a background's layer that is a picture, and its size there */
function layers(v) {
  var out = [], d = 0, cur = '';
  String(v).split('').forEach(function(c) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += c; });
  out.push(cur.trim());
  return out;
}
function len(v, of) { v = String(v || ''); return /%$/.test(v) ? parseFloat(v) / 100 * of : parseFloat(v) || of; }
function picOf(cs, w, h) {
  var imgs = layers(cs.backgroundImage), i = -1;
  imgs.forEach(function(x, k) { if (i < 0 && /^url\(/.test(x)) i = k; });
  if (i < 0) return null;
  var size = layers(cs.backgroundSize), pos = layers(cs.backgroundPosition);
  var sz = (size[i] || size[0] || '100%').split(' '), ps = (pos[i] || pos[0] || '50% 50%').split(' ');
  var sw = len(sz[0], w), sh = sz[1] && sz[1] !== 'auto' ? len(sz[1], h) : sw;
  var px = /%$/.test(ps[0]) ? (w - sw) * parseFloat(ps[0]) / 100 : parseFloat(ps[0]) || 0;
  var py = /%$/.test(ps[1] || '50%') ? (h - sh) * parseFloat(ps[1] || '50') / 100 : parseFloat(ps[1]) || 0;
  return { img: imgs[i], i: i, all: imgs, box: [px, py, sw, sh] };
}
/* where the glyph is inside a picture, as fractions of it: a tile's
   picture and the header's differ in how much room they leave round the
   glyph, so the icon flies glyph to glyph. The glyph is its ink: the most
   common color that isn't a backing, so a tile's thin outline or a square
   as dark as the wall (an app's icon may bring either; neither shows much
   on Half-Light's wall) doesn't count */
var GLYPH = {}, GLYPH_ASKED = {};
function glyphBox(img, cb) {
  var m = /^url\(\s*"?(.*?)"?\s*\)$/.exec(img || ''), u = m && m[1];
  if (!u) return cb([0, 0, 1, 1]);
  if (GLYPH[u]) return cb(GLYPH[u]);
  var im = new Image(), done = false, fin = function(b) { if (done) return; done = true; GLYPH[u] = b; cb(b); };
  im.onload = function() {
    try {
      var n = 128, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      c.width = c.height = n;
      x.drawImage(im, 0, 0, n, n);
      var d = x.getImageData(0, 0, n, n).data, count = {}, rep = {};
      for (var p = 0; p < n * n * 4; p += 4) if (d[p + 3] > 140) {
        var key = (d[p] >> 4) + ',' + (d[p + 1] >> 4) + ',' + (d[p + 2] >> 4);
        count[key] = (count[key] || 0) + 1;
        if (!rep[key]) rep[key] = [d[p], d[p + 1], d[p + 2]];
      }
      /* the glyph's color: the most common one that isn't a backing (under a third of the picture or more) */
      var ink = Object.keys(count).filter(function(k) { return count[k] < n * n / 3; }).sort(function(a, b) { return count[b] - count[a]; })[0];
      var g = ink && rep[ink], x0 = n, y0 = n, x1 = -1, y1 = -1;
      if (g) for (var y = 0; y < n; y++) for (var i = 0; i < n; i++) {
        var q = (y * n + i) * 4;
        if (d[q + 3] <= 140 || Math.abs(d[q] - g[0]) + Math.abs(d[q + 1] - g[1]) + Math.abs(d[q + 2] - g[2]) > 90) continue;
        if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
      fin(x1 < 0 ? [0, 0, 1, 1] : [x0 / n, y0 / n, (x1 + 1) / n, (y1 + 1) / n]);
    } catch (e) { fin([0, 0, 1, 1]); }
  };
  im.onerror = function() { fin([0, 0, 1, 1]); };
  fx.later(function() { fin([0, 0, 1, 1]); }, 300);
  im.src = u;
}
function urlOf(img) { var m = /^url\(\s*"?(.*?)"?\s*\)$/.exec(img || ''); return m ? m[1] : ''; }
/* a picture's box and where its glyph is in it → the glyph's box */
function glyphIn(r, g) { return [r[0] + g[0] * r[2], r[1] + g[1] * r[3], (g[2] - g[0]) * r[2], (g[3] - g[1]) * r[3]]; }
/* the app's icon on its tile: the face's picture */
function faceIcon(tile) {
  var f = tile && tile.querySelector('.nb-tile-face');
  if (!f) return null;
  /* the picture the face draws (this script's glyph of it); while the face
     holds none, the picture this person sees (Applications' --nb-tile-icon) */
  var b = f.getBoundingClientRect(), cs = getComputedStyle(f), mine = getComputedStyle(tile).getPropertyValue('--nb-tile-icon').trim();
  var p = picOf(cs, b.width, b.height) || (/^url\(/.test(mine) ? picOf({ backgroundImage: mine, backgroundSize: cs.backgroundSize, backgroundPosition: cs.backgroundPosition }, b.width, b.height) : null);
  if (!p || !b.width) return null;
  return { img: p.img, r: [b.left + p.box[0], b.top + p.box[1], p.box[2], p.box[3]], face: f, p: p };
}
/* the app's icon in the header, before its name (kit 14) */
function hdrIcon() {
  var p = document.querySelector('.nb-hdr .nb-hdr-path');
  if (!p || !R.hasAttribute('data-nb-app')) return null;
  var cs = getComputedStyle(p, '::before'), w = parseFloat(cs.width), h = parseFloat(cs.height);
  if (cs.display === 'none' || !(w > 0)) return null;
  var pic = picOf(cs, w, h);
  if (!pic) return null;
  var pb = p.getBoundingClientRect(), x = pb.left + (parseFloat(getComputedStyle(p).paddingLeft) || 0) + (parseFloat(cs.marginLeft) || 0), y = pb.top + (pb.height - h) / 2;
  return { img: pic.img, r: [x + pic.box[0], y + pic.box[1], pic.box[2], pic.box[3]] };
}
function doorOf(tile) {
  var f = tile.querySelector('.nb-tile-face') || tile, b = f.getBoundingClientRect();
  return [b.left + b.width / 2, b.bottom - 18]; /* the door: 34 px high, on the face's floor */
}
/* what the wall shows now: the room's lamp, the tiles' own */
function wallNow() {
  var h = TL.halls();
  return {
    room: ceiling(), halls: h.map(function(x) { return { app: x.app, x: x.x, y: x.y, s: x.s, I: x.I, col: x.col, b: 0 }; }),
    small: h.map(function(x) { return { app: x.app, x: x.x, y: x.y, s: x.z, I: 1.15 * x.v * .039 * .75, col: x.col }; })
  };
}
function passName(el, n) {
  var was = el.style.viewTransitionName;
  el.style.viewTransitionName = n;
  PS.undo.push(function() { el.style.viewTransitionName = was; });
}
function passUndo() { var u = PS.undo; PS.undo = []; u.forEach(function(f) { try { f(); } catch (e) {} }); }
/* a copy of an icon's picture, fixed where it is drawn */
function iconCopy(ic) {
  var f = fx.add(document.createElement('div'));
  f.setAttribute('aria-hidden', 'true');
  f.setAttribute('data-nb-pass', '');
  f.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483000;margin:0;left:' + ic.r[0] + 'px;top:' + ic.r[1] + 'px;width:' + ic.r[2] + 'px;height:' + ic.r[3] + 'px;background:' + ic.img + ' 0 0 / 100% 100% no-repeat';
  document.body.appendChild(f);
  return f;
}
/* the icon on its tile hides while its copy flies (the rest of the face stays) */
function faceHide(ic) {
  var f = ic.face, was = f.style.backgroundImage, l = ic.p.all.slice();
  l[ic.p.i] = 'none';
  f.style.backgroundImage = l.join(', ');
  return function() { if (f.style.backgroundImage === l.join(', ')) f.style.backgroundImage = was; };
}

/* leaving: what goes with you, and where everything was */
function passLeave(e) {
  var vt = e.viewTransition;
  if (!vt) return;
  if (still() || !L.g) { vt.skipTransition(); return; }
  var to = null;
  try { to = new URL(e.activation.entry.url, location.href); } catch (x) {}
  if (!to || to.origin !== location.origin) return;
  var lib = libOf(to.pathname), here = libOf(location.pathname), tile = hall() && lib !== 'app' ? tileFor(lib) : null;
  var kind = tile ? 'open' : lib === 'app' && here !== 'app' ? 'home' : 'move';
  var d = { to: to.pathname, t: performance.timeOrigin + performance.now(), kind: kind, app: kind === 'home' ? here : lib,
            W: innerWidth, H: innerHeight, wall: wallNow() };
  var body = passBody();
  if (body) { var b = body.getBoundingClientRect(); d.body = [b.left, b.top, b.width, b.height]; passName(body, 'nb-body'); }
  var ic = tile ? faceIcon(tile) : hdrIcon();
  if (ic) {
    d.icon = ic.r;
    d.img = ic.img;
    if (kind !== 'home') {
      var f = iconCopy(ic);
      passName(f, 'nb-icon');
      PS.undo.push(function() { f.remove(); });
      if (ic.face) PS.undo.push(faceHide(ic));
    }
  }
  if (tile) d.door = doorOf(tile);
  try { sessionStorage.setItem(PASS_KEY, JSON.stringify(d)); } catch (x) {}
}

/* arriving: hold on to the old picture until the page has what the passage needs */
function passArrive(vt) {
  vt = vt || document.activeViewTransition;
  /* already on it: this script started before the browser's pagereveal */
  if (vt && vt === PS.vt) return true;
  var d = null;
  try { d = JSON.parse(sessionStorage.getItem(PASS_KEY)); sessionStorage.removeItem(PASS_KEY); } catch (x) {}
  if (!vt) return false;
  PS.vt = vt;
  var ok = d && d.to === location.pathname && performance.timeOrigin + performance.now() - d.t < 5000 && d.W === innerWidth && d.H === innerHeight;
  if (!ok || still() || !L.g) { vt.skipTransition(); return false; }
  var t0 = performance.now(), seen = 0;
  (function wait() {
    if (!fx.live() || (document.activeViewTransition && document.activeViewTransition !== vt)) return;
    var now = performance.now(), ready;
    if (d.kind === 'home') {
      ready = !!tileFor(d.app);
    } else {
      var p = document.querySelector('.nb-hdr .nb-hdr-path');
      if (p && !p.getBoundingClientRect().width) p = null; /* in the page, not yet laid out */
      if (p && !seen) seen = now;
      ready = p && (!d.icon || hdrIcon() || now - seen > 250);
    }
    if (ready) { vt.ready.then(function() { if (fx.live()) passPlay(d); }, function() {}); return; }
    if (now > PASS_WAIT && now - t0 > 150) { vt.skipTransition(); glimmer(160); return; }
    fx.frame(wait);
  })();
  return true;
}
/* the browser's cubic-bezier() easing, for what's drawn frame by frame */
function bezier(x1, y1, x2, y2) {
  var f = function(a, b, u) { return 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u; };
  return function(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    var lo = 0, hi = 1, u = t;
    for (var i = 0; i < 24; i++) { u = (lo + hi) / 2; if (f(x1, x2, u) < t) lo = u; else hi = u; }
    return f(y1, y2, u);
  };
}
/* one frame of the new content's way in; the styles it set go back at the end */
var REVEAL = ['opacity', 'mask-image', 'mask-repeat', 'mask-size', 'mask-position'];
function passReveal(now) {
  var v = PS.rv;
  if (!v) return false;
  var k = Math.max(0, Math.min(1, (now - v.t0 - v.delay) / v.d)), e = v.e(k), done = k >= 1 || !fx.live();
  var put = function(el, p, x) {
    if (!v.kept.has(el)) { var o = {}; REVEAL.forEach(function(n) { o[n] = [el.style.getPropertyValue(n), el.style.getPropertyPriority(n)]; }); v.kept.set(el, o); }
    el.style.setProperty(p, x);
  };
  /* where each part is first, then the styles (no layout between them) */
  if (!done) passParts().map(function(el) { return [el, el.getBoundingClientRect()]; }).forEach(function(q) {
    var el = q[0], b = q[1];
    if (v.fade) { put(el, 'opacity', String(e)); return; }
    var r = v.r0 + (v.r1 - v.r0) * e, x = v.at[0] - b.left, y = v.at[1] - b.top;
    put(el, 'mask-image', 'radial-gradient(closest-side, #000 42%, rgb(0 0 0 / .55) 72%, transparent)'); // design-ok: a mask's stops (how much shows), not a color: the mockup's soft circle
    put(el, 'mask-repeat', 'no-repeat');
    put(el, 'mask-size', 2 * r + 'px ' + 2 * r + 'px');
    put(el, 'mask-position', (x - r) + 'px ' + (y - r) + 'px');
  });
  if (done) {
    v.kept.forEach(function(o, el) { REVEAL.forEach(function(n) { el.style.setProperty(n, o[n][0], o[n][1]); }); });
    PS.rv = null;
    return false;
  }
  return true;
}
function maskAt(x, y, r, o) {
  var k = { maskImage: 'radial-gradient(closest-side, #000 42%, rgb(0 0 0 / .55) 72%, transparent)', maskRepeat: 'no-repeat', // design-ok: a mask's stops, not a color
            maskSize: 2 * r + 'px ' + 2 * r + 'px', maskPosition: (x - r) + 'px ' + (y - r) + 'px' };
  if (o != null) k.opacity = o;
  return k;
}
function passPlay(d) {
  var T = PASS_T, W = innerWidth, H = innerHeight, OUT = 'cubic-bezier(.22,.8,.24,1)', now = performance.now();
  var an = function(pe, k, o) { return R.animate(k, Object.assign({ pseudoElement: pe }, o)); };
  var far = function(c) { return Math.hypot(Math.max(c[0], W - c[0]), Math.max(c[1], H - c[1])) * 1.9; };
  /* the stylesheet held the old picture: from here this plays it */
  document.getAnimations().forEach(function(a) { var p = a.effect && a.effect.pseudoElement; if (p && p.indexOf('::view-transition') === 0) a.cancel(); });
  /* the old header and wall go at once (the wall's light goes on here, from where it was) */
  an('::view-transition-old(root)', [{ opacity: 0 }, { opacity: 0 }], { duration: T * 1.25, fill: 'forwards' });

  /* the lamps */
  var w = d.wall || {}, hot = (w.halls || []).filter(function(h) { return h.app === d.app; })[0], old = w.room;
  L.I.f = L.I.t = L.I.c = target(); L.I.d = 0;
  L.room.f = L.room.t = L.room.c = lightOf(lampHex()); L.room.d = 0;
  if (L.cv) { L.cv.style.transition = 'none'; L.cv.style.opacity = '1'; }
  PS.lag = Math.max(0, performance.timeOrigin + now - d.t); PS.lag0 = now;
  var dim = function(l, ms) { passLamp(passAdd(l, l.small), { I: 0 }, ms, 'soft'); };
  var door = d.door, tile = null;
  if (d.kind === 'home') {
    tile = tileFor(d.app);
    door = tile && tile.getBoundingClientRect().bottom > 0 && tile.getBoundingClientRect().top < H ? doorOf(tile) : null;
    PS.room = { f: Object.assign(ceiling(), { I: 0 }), t0: now, d: T, e: EASE.soft };
    if (old) {
      var g = door || [W / 2, H * .4];
      var l = passLamp(passAdd(old), { x: g[0], y: g[1], s: .3, b: 0, I: GAIN * 1.5 * fx.get('brightness') / 100 }, T * .72, 'io');
      fx.later(function() { passLamp(l, { I: 0 }, 520 * 1.6, 'soft'); }, T * .72);
    }
  } else {
    PS.room = { f: hot || Object.assign(ceiling(), { I: 0 }), t0: now, d: T, e: EASE.out };
    if (old) dim(old, Math.min(T, 360));
    (w.halls || []).forEach(function(h) { if (h !== hot) dim(h, Math.min(T, 360)); });
    (w.small || []).forEach(function(s) { s.small = true; dim(s, 200); });
  }
  kick();
  draw(now);

  /* the old content: it fades (going back: folds into the tile's door) */
  if (d.body) {
    if (d.kind === 'home' && door) {
      var c = [door[0] - d.body[0], door[1] - d.body[1]], r = far(door);
      an('::view-transition-old(nb-body)', [maskAt(c[0], c[1], r * .62, 1), maskAt(c[0], c[1], 40, 0)], { duration: T * .55, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' });
    } else {
      an('::view-transition-old(nb-body)', [{ opacity: 1 }, { opacity: 0 }], { duration: T * .34, easing: 'ease-out', fill: 'forwards' });
    }
  }
  /* the new content: it opens from the door (or the icon) in a soft circle;
     going back, the tiles fade in. Each frame, so content that arrives on
     the way (most apps draw after their header) opens with it */
  if (d.kind === 'home') PS.rv = { t0: now, delay: T * .34, d: T * .6, e: bezier(0, 0, .58, 1), fade: true };
  else {
    var at = door || (d.icon ? [d.icon[0] + d.icon[2] / 2, d.icon[1] + d.icon[3] / 2] : [W / 2, H * .4]);
    PS.rv = { t0: now, delay: T * .1, d: T, e: bezier(.45, .1, .35, 1), at: at, r0: 30, r1: far(at) };
  }
  PS.rv.kept = new Map();
  passReveal(now);
  if (d.kind !== 'home') {
    /* the header's words slide in */
    var pt = document.querySelector('.nb-hdr .nb-hdr-path');
    if (pt) [].forEach.call(pt.children, function(k) {
      k.animate([{ opacity: 0, transform: 'translateX(-6px)' }, { opacity: 1, transform: 'none' }], { duration: T * .5, delay: T * .38, easing: OUT, fill: 'backwards' });
    });
  }
  /* the icon flies: from its tile to the header, from the header back to its tile, or header to header */
  var fly = { duration: T * .72, easing: 'cubic-bezier(.4,.05,.2,1)' };
  if (d.kind === 'home') {
    if (d.icon && tile) {
      /* the glyph the header showed flies to where the tile draws its own.
         Applications gives a tile its picture a moment after the tile, so
         where it lands is looked at on every frame; the tile's picture
         waits meanwhile (the stylesheet, data-nb-landing) */
      var f = iconCopy({ img: d.img, r: d.icon }), e = bezier(.4, .05, .2, 1), t0 = now, g0 = null;
      tile.setAttribute('data-nb-landing', '');
      glyphBox(d.img, function(g) { g0 = g; });
      var end = function() { f.remove(); tile.removeAttribute('data-nb-landing'); };
      PS.undo.push(end);
      (function step() {
        if (!fx.live() || !f.isConnected) return end();
        var k = Math.min(1, (performance.now() - t0) / fly.duration), p = e(k), to = faceIcon(tile), g1 = to && GLYPH[urlOf(to.img)];
        if (to && !g1 && !GLYPH_ASKED[urlOf(to.img)]) { GLYPH_ASKED[urlOf(to.img)] = 1; glyphBox(to.img, function() {}); }
        /* until the tile says its picture: the middle of its face, as big as a glyph there at rest */
        var fb = (tile.querySelector('.nb-tile-face') || tile).getBoundingClientRect(), z = fb.width * .26;
        var a0 = g0 ? glyphIn(d.icon, g0) : d.icon, gg = g0 || [0, 0, 1, 1];
        var a1 = to && g1 ? glyphIn(to.r, g1) : [fb.left + (fb.width - z) / 2, fb.top + (fb.height - z) / 2, z, z];
        var r = [0, 1, 2, 3].map(function(i) { return a0[i] + (a1[i] - a0[i]) * p; });
        var w = r[2] / Math.max(.01, gg[2] - gg[0]), h = r[3] / Math.max(.01, gg[3] - gg[1]);
        f.style.left = (r[0] - gg[0] * w) + 'px'; f.style.top = (r[1] - gg[1] * h) + 'px';
        f.style.width = w + 'px'; f.style.height = h + 'px';
        if (k >= 1) return end();
        fx.frame(step);
      })();
    }
  } else if (d.icon) {
    var h = hdrIcon();
    if (h) {
      /* the old page's picture, from its glyph to the header's glyph */
      var b0 = d.icon, t1 = now;
      R.setAttribute('data-nb-passing', '');
      an('::view-transition-old(nb-icon)', [{ opacity: 0 }, { opacity: 0 }], { duration: T * .53, delay: fly.duration, fill: 'forwards' });
      glyphBox(d.img, function(g0) {
        glyphBox(h.img, function(g1) {
          if (!fx.live()) return;
          var h1 = glyphIn(h.r, g1), k = h1[2] / Math.max(1, (g0[2] - g0[0]) * b0[2]);
          var a = an('::view-transition-group(nb-icon)', [{ transform: 'translate(' + b0[0] + 'px,' + b0[1] + 'px)', transformOrigin: '0 0' },
            { transform: 'translate(' + (h1[0] - g0[0] * b0[2] * k) + 'px,' + (h1[1] - g0[1] * b0[3] * k) + 'px) scale(' + k + ')', transformOrigin: '0 0' }],
            Object.assign({ fill: 'forwards' }, fly));
          a.startTime = document.timeline.currentTime - (performance.now() - t1);
          a.finished.then(function() { R.removeAttribute('data-nb-passing'); }, function() { R.removeAttribute('data-nb-passing'); });
        });
      });
    } else {
      an('::view-transition-old(nb-icon)', [{ opacity: 1 }, { opacity: 0 }], { duration: T * .34, easing: 'ease-out', fill: 'forwards' });
    }
  }
  glimmer(T + 120);
}

/* ---------- the glimmer: arriving on a page, what you can press shows its shape once ----------
   HL-Design's glimmer(): the shapes that show only when you point at them
   (a button's glass, a tile's pane, sign and door) show themselves for a
   moment (1.3 s) when you arrive on a page, the first time in this tab,
   and the tiles' lamps come on halfway, as in the mockup. They look as they
   do on a touch screen, which can't point: the stylesheet's own touch rules
   (its (hover: none) and (any-hover: none) blocks), copied here under
   data-nb-shown, so one set of rules says what "shown" looks like. Not on a
   touch screen (it shows them always), nor while Half-Light holds still
   (still(), above). */
var GLIM = { on: false, sheet: null, t: 0, key: 'nb-hl-seen' };
function glimmerSheet() {
  if (GLIM.sheet) return;
  var src = document.getElementById('nb-theme-css'), css = [];
  var rules = [];
  try { rules = src && src.sheet ? src.sheet.cssRules : []; } catch (e) {}
  var touchy = /^\(\s*(any-)?hover\s*:\s*none\s*\)$/;
  [].forEach.call(rules, function(m) {
    if (!m.media || !touchy.test(String(m.conditionText || m.media.mediaText).trim())) return;
    [].forEach.call(m.cssRules, function(r) {
      if (!r.selectorText || !r.style) return;
      var sel = layers(r.selectorText).map(function(x) { return x.replace(/^(:root\[[^\]]+\])/, '$1[data-nb-shown]'); });
      if (sel.every(function(x) { return x.indexOf('[data-nb-shown]') > 0; })) css.push(sel.join(', ') + ' { ' + r.style.cssText + ' }');
    });
  });
  var st = fx.add(document.createElement('style'));
  st.textContent = css.join('\n');
  (src && src.parentNode ? src.parentNode : document.head).insertBefore(st, src ? src.nextSibling : null);
  GLIM.sheet = st;
}
function glimmer(wait) {
  if (still() || touch.matches || window.matchMedia('(any-hover: none)').matches) return;
  var seen = {};
  try { seen = JSON.parse(sessionStorage.getItem(GLIM.key) || '{}') || {}; } catch (e) {}
  var k = location.pathname;
  if (seen[k]) return;
  seen[k] = 1;
  try { sessionStorage.setItem(GLIM.key, JSON.stringify(seen)); } catch (e) {}
  glimmerSheet();
  fx.later(function() {
    GLIM.on = true; R.setAttribute('data-nb-shown', ''); kick();
    fx.later(function() { GLIM.on = false; R.removeAttribute('data-nb-shown'); kick(); }, 1300);
  }, wait == null ? 160 : wait);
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
    fx.on(window.matchMedia('(prefers-reduced-motion: reduce)'), 'change', function() { stillSync(); aim(0); kick(); });
    /* ⚙'s Motion (app.ui's ui.look), here or in another tab */
    fx.on(document, 'nb-look', function() { stillSync(); aim(0); kick(); });
    fx.on(document, 'visibilitychange', function() { if (!document.hidden) { L.lastDraw = 0; kick(); } });
    /* the light under the pointer follows it across a button or the side list's search (HL-Design's glass) */
    fx.on(document, 'pointermove', function(e) {
      var b = e.pointerType !== 'touch' && e.target && e.target.closest && e.target.closest('.nb-btn, .nb-ib, .nb-side-find .nb-pagefind');
      if (!b) return;
      var r = b.getBoundingClientRect();
      b.style.setProperty('--nb-px', Math.round(e.clientX - r.left) + 'px');
      b.style.setProperty('--nb-py', Math.round(e.clientY - r.top) + 'px');
    }, { passive: true });
    /* the passage (above): leaving, arriving, and a page back from the browser's cache */
    fx.on(window, 'pageswap', passLeave);
    fx.on(window, 'pagereveal', function(e) { passUndo(); if (e.viewTransition) passArrive(e.viewTransition); });
    fx.on(window, 'pageshow', function(e) { if (e.persisted) passUndo(); });
    if (!passArrive()) glimmer(900);
  },
  stop: function() {
    tagOff();
    passUndo();
    R.removeAttribute('data-nb-shown'); GLIM.on = false; GLIM.sheet = null;
    PS.room = null; PS.x = []; PS.lag = 0; PS.vt = null;
    R.removeAttribute('data-nb-passing');
    tileStop();
    flashStop();
    glassStop();
    doorStop();
    R.removeAttribute('data-nb-lamp');
    R.removeAttribute('data-nb-moving');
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
