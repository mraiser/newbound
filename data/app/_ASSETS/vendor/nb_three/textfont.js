// textfont.js — 3D letters for scenestage's wrapped text (a `text` spec with
// text.wrap > 0: the name ring round a peer orb). Loads one typeface font
// (vendor/nb_three/fonts/noto_sans_regular.typeface.json: Noto Sans, SIL OFL
// 1.1, Latin + Greek + Cyrillic) on first use and builds per-letter extruded
// geometry, cached per (char, size) and shared by every stage on the page.
// Text with a glyph the font lacks (CJK, Arabic, emoji…) stays a flat label.
//
// The Font/createPath code is a small ESM port of three.js's MIT-licensed
// examples/jsm/loaders/FontLoader.js (Copyright 2010-2025 three.js authors).
// THREE is imported only inside vendor/nb_three/ (the boundary rule).

import * as THREE from "./three.module.js";

const FONT_URL = new URL("./fonts/noto_sans_regular.typeface.json", import.meta.url);

let _font = null;        // the parsed typeface JSON, once loaded
let _loading = null;     // the in-flight load promise
let _failed = false;     // a failed load: callers fall back to flat labels
const _geoms = new Map(); // "char@size" -> centred letter geometry

/** Resolves to true when the font is ready, false if it could not load. */
export function loadFont() {
  if (_font) return Promise.resolve(true);
  if (_failed) return Promise.resolve(false);
  if (!_loading) {
    _loading = fetch(FONT_URL, { credentials: "same-origin" })
      .then((r) => { if (!r.ok) throw new Error(`font ${r.status}`); return r.json(); })
      .then((json) => { _font = json; return true; })
      .catch(() => { _failed = true; return false; });
  }
  return _loading;
}

export function fontReady() { return !!_font; }
export function fontFailed() { return _failed; }

/** True when the font has a glyph for every character of `text`. */
export function canDraw(text) {
  if (!_font) return false;
  for (const ch of Array.from(String(text))) if (!_font.glyphs[ch]) return false;
  return true;
}

function advance(ch, size) {
  const g = _font.glyphs[ch] || _font.glyphs["?"];
  return (g.ha / _font.resolution) * size;
}

function glyphPath(ch, scale) {
  const glyph = _font.glyphs[ch] || _font.glyphs["?"];
  const path = new THREE.ShapePath();
  if (!glyph || !glyph.o) return path;
  const o = glyph._cachedOutline || (glyph._cachedOutline = glyph.o.split(" "));
  for (let i = 0; i < o.length;) {
    const a = o[i++];
    if (a === "m") path.moveTo(o[i++] * scale, o[i++] * scale);
    else if (a === "l") path.lineTo(o[i++] * scale, o[i++] * scale);
    else if (a === "q") {
      const cpx = o[i++] * scale, cpy = o[i++] * scale, x1 = o[i++] * scale, y1 = o[i++] * scale;
      path.quadraticCurveTo(x1, y1, cpx, cpy);
    } else if (a === "b") {
      const cpx = o[i++] * scale, cpy = o[i++] * scale, x1 = o[i++] * scale, y1 = o[i++] * scale,
        x2 = o[i++] * scale, y2 = o[i++] * scale;
      path.bezierCurveTo(x1, y1, x2, y2, cpx, cpy);
    }
  }
  return path;
}

/** One letter, extruded toward +z, centred on its glyph horizontally and on
    the capital height vertically. Groups: 0 = front/back, 1 = sides. */
function letterGeometry(ch, size, depth) {
  const key = `${ch}@${size.toFixed(4)}@${depth.toFixed(4)}`;
  let g = _geoms.get(key);
  if (g) return g;
  const shapes = glyphPath(ch, size / _font.resolution).toShapes();
  g = new THREE.ExtrudeGeometry(shapes, {
    depth, curveSegments: 6, bevelEnabled: true,
    bevelThickness: depth * 0.22, bevelSize: depth * 0.11, bevelSegments: 2,
  });
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -size * 0.36, 0);
  _geoms.set(key, g);
  return g;
}

/** Lay `text` round a level ring of `radius`, centred on +z (the side the
    stage turns toward the camera). Long text shrinks to fit `arcDeg`, then
    is cut with "…". `scale` multiplies the letter size (the text spec's
    size). Returns [{geometry, x, z, rotY}] — local to the ring's group. */
export function ringLetters(text, radius, { arcDeg = 130, scale = 1 } = {}) {
  if (!_font || !(radius > 0)) return [];
  const sizeMax = 0.35 * radius * scale, sizeMin = 0.22 * radius * scale;
  const track = (s) => 0.012 * s;
  const width = (s, t) => {
    const chars = Array.from(t);
    return chars.reduce((a, c) => a + advance(c, s), 0) + track(s) * Math.max(0, chars.length - 1);
  };
  const maxLen = (arcDeg * Math.PI / 180) * radius;
  let size = sizeMax, t = String(text);
  if (width(size, t) > maxLen) size = Math.max(sizeMin, size * maxLen / width(size, t));
  if (width(size, t) > maxLen * 1.001) {
    let chars = Array.from(t);
    while (chars.length > 2 && width(size, chars.join("") + "…") > maxLen) chars.pop();
    t = chars.join("") + "…";
  }
  const depth = 0.1 * radius * scale;
  const out = [];
  let s = -width(size, t) / 2;
  for (const ch of Array.from(t)) {
    const adv = advance(ch, size);
    const mid = s + adv / 2;
    s += adv + track(size);
    if (ch === " ") continue;
    const th = mid / radius;
    out.push({ geometry: letterGeometry(ch, size, depth),
      x: Math.sin(th) * radius, z: Math.cos(th) * radius, rotY: th });
  }
  return out;
}
