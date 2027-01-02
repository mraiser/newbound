// Helpers the kit-move tools put into every page they open, as window.__km.
// Tests find things the way a person does: by role and visible name
// ("the Inactive switch", "the Save button"), never by class names, so the
// same test runs before and after an app moves onto the kit.
(function () {
  if (window.__km) return;

  // ---- command interception. Pages send most commands over the WebSocket
  // ("cmd {bot, cmd, params, pid}"), which DevTools' Fetch can't touch, so
  // the socket is wrapped here. Rules come from the runner (window.__kmRules,
  // set before any page script runs): {lib, cmd, action: fulfill|fail|hang|delay, body, ms}.
  const RealWS = window.WebSocket;
  // kept in sessionStorage: a faked call is often followed by a reload
  try { window.__kmFaked = JSON.parse(sessionStorage.getItem('__kmFaked') || '[]'); } catch (e) { window.__kmFaked = []; }
  const keepFaked = () => { try { sessionStorage.setItem('__kmFaked', JSON.stringify(window.__kmFaked)); } catch (e) { /* storage off */ } };
  const ruleFor = (lib, cmd) => (window.__kmRules || []).find((r) => r.lib === lib && (r.cmd === cmd || r.cmd === '*'));
  class KmWebSocket extends RealWS {
    send(data) {
      if (typeof data === 'string' && data.startsWith('cmd ')) {
        let w = null;
        try { w = JSON.parse(data.slice(4)); } catch (e) { /* not ours */ }
        // send_<cmd>() goes through app/exec with the command's record id
        let lib = w && w.bot, cmd = w && w.cmd;
        if (w && cmd === 'exec' && w.params && window.__kmIds && window.__kmIds[w.params.id]) {
          const n = window.__kmIds[w.params.id].split('.');
          lib = n[0]; cmd = n[2];
        }
        const rule = w && ruleFor(lib, cmd);
        if (rule) {
          const params = Object.assign({}, w.params || {});
          delete params.sessionid;
          window.__kmFaked.push({ t: Date.now(), lib, cmd, params, action: rule.action });
          keepFaked();
          const answer = (body) => setTimeout(() => {
            const ev = new MessageEvent('message', { data: JSON.stringify(Object.assign({}, body, { pid: w.pid })) });
            if (this.onmessage) this.onmessage(ev); else this.dispatchEvent(ev);
          }, rule.ms && rule.action !== 'delay' ? rule.ms : 30);
          if (rule.action === 'hang') return;
          if (rule.action === 'delay') { setTimeout(() => super.send(data), rule.ms || 30000); return; }
          if (rule.action === 'fail') return answer({ status: 'err', msg: rule.msg || 'Simulated failure (kitmove)' });
          let body = rule.body;
          if (Array.isArray(rule.seq)) { rule.n = (rule.n || 0) + 1; body = rule.seq[Math.min(rule.n - 1, rule.seq.length - 1)]; }
          return answer(body || { status: 'ok' });
        }
      }
      return super.send(data);
    }
  }
  window.WebSocket = KmWebSocket;
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function visibleSelf(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('[inert]') || el.closest('[hidden]')) return false;
    let p = el;
    while (p && p.nodeType === 1) {
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      p = p.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
  }
  function visible(el) {
    if (visibleSelf(el)) return true;
    // A visually hidden checkbox or switch whose label is what you see and click.
    if (el && el.tagName === 'INPUT' && el.isConnected && !el.closest('[inert]') && !el.closest('[hidden]')) {
      const lab = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
      if (lab && visibleSelf(lab)) return true;
      const wrap = el.closest('label');
      if (wrap && visibleSelf(wrap)) return true;
      // a styled switch: the input's next sibling is what's drawn
      const sib = el.nextElementSibling;
      if (sib && visibleSelf(sib)) return true;
    }
    return false;
  }

  function role(el) {
    const r = el.getAttribute('role');
    if (r) return r;
    const t = el.tagName.toLowerCase();
    if (t === 'button') return 'button';
    if (t === 'a' && el.hasAttribute('href')) return 'link';
    if (t === 'select') return 'combobox';
    if (t === 'textarea') return 'textbox';
    if (t === 'dialog') return 'dialog';
    if (/^h[1-6]$/.test(t)) return 'heading';
    if (t === 'input') {
      const ty = (el.type || 'text').toLowerCase();
      if (ty === 'checkbox') return 'checkbox';
      if (ty === 'radio') return 'radio';
      if (ty === 'button' || ty === 'submit' || ty === 'reset') return 'button';
      if (ty === 'range') return 'slider';
      if (ty === 'hidden') return '';
      return 'textbox';
    }
    return '';
  }

  // Text a person can see inside el (hidden helper text left out), as it is in
  // the markup (no text-transform).
  function seenText(el) {
    let out = '';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const p = w.currentNode.parentElement;
      if (!p) continue;
      const s = getComputedStyle(p);
      if (s.display === 'none' || s.visibility === 'hidden' || p.closest('[hidden]')) continue;
      let hidden = false, q = p;
      while (q && q !== el) { if (getComputedStyle(q).display === 'none') { hidden = true; break; } q = q.parentElement; }
      if (!hidden) out += ' ' + w.currentNode.textContent;
    }
    return norm(out);
  }

  function name(el) {
    if (el.getAttribute('aria-label')) return norm(el.getAttribute('aria-label'));
    const lb = el.getAttribute('aria-labelledby');
    if (lb) return norm(lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' '));
    if (el.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lab && seenText(lab)) return seenText(lab);
    }
    const wrap = el.closest('label');
    if (wrap && wrap !== el && seenText(wrap)) return seenText(wrap);
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && el.value) return norm(el.value);
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      // textContent, not innerText: a name doesn't change with text-transform.
      const t = seenText(el);
      if (t) return t.slice(0, 120);
      const img = el.querySelector('img[alt],svg[aria-label]');
      if (img) return norm(img.getAttribute('alt') || img.getAttribute('aria-label'));
    }
    return norm(el.getAttribute('title') || el.getAttribute('placeholder') || '');
  }

  const ROLE_SEL = 'button,a[href],input,select,textarea,[role],h1,h2,h3,h4,h5,h6,dialog,label';

  function all(roleWanted, nameWanted, opts = {}) {
    const root = opts.within || document;
    const out = [];
    for (const el of root.querySelectorAll(ROLE_SEL)) {
      const r = role(el);
      if (roleWanted && r !== roleWanted && !(roleWanted === 'switch' && r === 'checkbox' && el.getAttribute('role') === 'switch')) continue;
      if (!opts.hidden && !visible(el)) continue;
      if (nameWanted != null) {
        const n = name(el);
        const ok = nameWanted instanceof RegExp ? nameWanted.test(n) : (opts.exact === false ? n.toLowerCase().includes(String(nameWanted).toLowerCase()) : n === nameWanted);
        if (!ok) continue;
      }
      out.push(el);
    }
    return out;
  }

  function byText(text, opts = {}) {
    const root = opts.within || document.body;
    const want = norm(text).toLowerCase();
    let best = [];
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    while (walk.nextNode()) {
      const el = walk.currentNode;
      if (!visible(el)) continue;
      const t = norm(el.innerText || '').toLowerCase();
      if (t && (opts.exact ? t === want : t.includes(want))) best.push(el);
    }
    // the innermost matches
    return best.filter((el) => !best.some((o) => o !== el && el.contains(o)));
  }

  function point(el) {
    el.scrollIntoView({ block: 'center', inline: 'center' });
    let target = el;
    const r0 = el.getBoundingClientRect();
    if (el.tagName === 'INPUT' && !visibleSelf(el)) {
      const lab = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
      const alt = (lab && visibleSelf(lab)) ? lab : (el.nextElementSibling && visibleSelf(el.nextElementSibling) ? el.nextElementSibling : el.closest('label'));
      if (alt) { alt.scrollIntoView({ block: 'center' }); target = alt; }
    }
    // an inline element that wraps (a link over two lines): the middle of its
    // box can be the text between its pieces, so aim at its first piece
    const rs = target.getClientRects();
    const r = rs.length > 1 ? rs[0] : target.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    const covered = top && top !== target && !target.contains(top) && !(top.closest && top.closest('label') && top.closest('label').control === el) && !(target.contains && top.contains(target));
    return { x, y, covered: covered ? describeEl(top) : null };
  }

  const UUIDISH = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  function describeEl(el) {
    if (!el) return '';
    // ids made from a control's random UUID change every run: leave them out
    return el.tagName.toLowerCase() + (el.id && !UUIDISH.test(el.id) ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  }

  function state(el) {
    const s = {};
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') s.disabled = true;
    if (el.type === 'checkbox' || el.type === 'radio' || el.getAttribute('role') === 'switch') s.checked = !!(el.checked || el.getAttribute('aria-checked') === 'true');
    if (el.getAttribute('aria-expanded')) s.expanded = el.getAttribute('aria-expanded') === 'true';
    if (el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-current')) s.current = true;
    return s;
  }

  // What a person can see and do in the current state: every visible named
  // control, heading and dialog. Compared before and after a move.
  function inventory() {
    const out = [];
    for (const el of document.querySelectorAll(ROLE_SEL)) {
      const r = role(el);
      if (!r || r === 'presentation' || r === 'none' || el.tagName === 'LABEL') continue;
      if (!visible(el)) continue;
      out.push({ role: r, name: name(el), ...state(el) });
    }
    return out;
  }

  // ---- look checks
  function parseColor(c) {
    const m = /rgba?\(([^)]+)\)/.exec(c || '');
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  function lum({ r, g, b }) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  }
  function blend(top, under) {
    const a = top.a;
    return { r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 };
  }
  function background(el) {
    const layers = [];
    let p = el;
    while (p && p.nodeType === 1) {
      const s = getComputedStyle(p);
      if (s.backgroundImage && s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return { unknown: 'image behind ' + describeEl(p) };
      if (/gradient/.test(s.backgroundImage)) return { unknown: 'gradient behind ' + describeEl(p) };
      if (s.backdropFilter && s.backdropFilter !== 'none') return { unknown: 'backdrop filter on ' + describeEl(p) };
      const c = parseColor(s.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
      p = p.parentElement;
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg);
    return bg;
  }
  function contrast() {
    const out = [];
    const seen = new Set();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (!norm(n.textContent)) continue;
      const el = n.parentElement;
      if (!el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      const s = getComputedStyle(el);
      const fg = parseColor(s.color);
      if (!fg) continue;
      const bg = background(el);
      const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700;
      const large = size >= 24 || (bold && size >= 18.66);
      const need = large ? 3 : 4.5;
      const text = norm(el.innerText || n.textContent).slice(0, 60);
      if (bg.unknown) { out.push({ text, unknown: bg.unknown }); continue; }
      const f = blend({ ...fg, a: fg.a * (parseFloat(s.opacity) || 1) }, bg);
      const L1 = lum(f), L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      const disabled = !!el.closest(':disabled,[aria-disabled="true"]');
      if (ratio < need) out.push({ text, ratio: Math.round(ratio * 100) / 100, need, where: describeEl(el), disabled });
    }
    return out;
  }
  // Text cut off by its box, and controls overlapping their neighbours.
  function layout() {
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue;
      const s = getComputedStyle(el);
      const rr = el.getBoundingClientRect();
      const srOnly = rr.width <= 2 || rr.height <= 2 || (s.clip && s.clip !== 'auto') || (s.clipPath && s.clipPath !== 'none');
      if (!srOnly && el.children.length === 0 && norm(el.textContent) && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis' || s.overflowX === 'hidden')) {
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) out.push({ kind: 'cut-off', text: norm(el.textContent).slice(0, 60), where: describeEl(el) });
      }
    }
    const ctl = [...document.querySelectorAll('button,a[href],input,select,textarea,[role=button],[role=switch]')].filter(visible);
    // each control as drawn: its box cut to what its clipping parents show,
    // so a title cut to "Develo…" ends where its heading does, not under the
    // button after it
    const drawn = (el) => {
      const b = el.getBoundingClientRect();
      let r = { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        const c = p.getBoundingClientRect();
        r = { left: Math.max(r.left, c.left), right: Math.min(r.right, c.right), top: Math.max(r.top, c.top), bottom: Math.min(r.bottom, c.bottom) };
      }
      return r;
    };
    const rs = ctl.map(drawn);
    for (let i = 0; i < ctl.length; i++) {
      const a = rs[i];
      for (let j = i + 1; j < ctl.length; j++) {
        if (ctl[i].contains(ctl[j]) || ctl[j].contains(ctl[i])) continue;
        const b = rs[j];
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 2) out.push({ kind: 'overlap', a: name(ctl[i]) || describeEl(ctl[i]), b: name(ctl[j]) || describeEl(ctl[j]) });
      }
    }
    const w = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > w + 1) out.push({ kind: 'page wider than the window', width: document.documentElement.scrollWidth, window: w });
    return out;
  }

  // Before a picture: device ids differ every run, so show a fixed one;
  // optionally hide 3D canvases, whose animation never stands still.
  function steady(opts = {}) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const re = new RegExp(UUIDISH.source, 'gi');
    while (w.nextNode()) if (UUIDISH.test(w.currentNode.textContent)) w.currentNode.textContent = w.currentNode.textContent.replace(re, '00000000-0000-0000-0000-000000000000');
    if (opts.hideCanvas) for (const c of document.querySelectorAll('canvas')) c.style.visibility = 'hidden';
    return true;
  }
  window.__km = { steady, seenText, visible, role, name, all, byText, point, inventory, contrast, layout, state, describeEl,
    one(roleWanted, nameWanted, opts) { const a = all(roleWanted, nameWanted, opts); return a[0] || null; } };
})();
