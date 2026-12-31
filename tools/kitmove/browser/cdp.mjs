// A small Chrome DevTools Protocol driver: headless Chrome, real mouse and
// keyboard input, network recording, request interception and screenshots.
// Node 22's global WebSocket and fetch only; nothing installed.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findChrome() {
  const env = process.env.KITMOVE_CHROME || process.env.CHROME;
  const list = [env, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean);
  for (const p of list) if (existsSync(p)) return p;
  // then PATH, for systems without /usr/bin browsers (NixOS, Homebrew)
  const exe = process.platform === 'win32' ? '.exe' : '';
  for (const d of (process.env.PATH || '').split(delimiter).filter(Boolean))
    for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'])
      if (existsSync(join(d, n + exe))) return join(d, n + exe);
  throw new Error('No Chrome found. Set KITMOVE_CHROME to its path.');
}

export class Browser {
  static async launch({ width = 1440, height = 900 } = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'kitmove-chrome-'));
    const args = ['--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--disable-component-update', '--disable-sync', '--metrics-recording-only',
      '--hide-scrollbars', '--mute-audio', '--font-render-hinting=none', '--disable-features=Translate,OptimizationHints',
      '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', '--lang=en-US',
      `--window-size=${width},${height}`, '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'];
    const proc = spawn(findChrome(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    proc.stderr.on('data', (d) => { err += d; });
    const portFile = join(dir, 'DevToolsActivePort');
    for (let i = 0; i < 300 && !existsSync(portFile); i++) await sleep(50);
    if (!existsSync(portFile)) { proc.kill('SIGKILL'); throw new Error('Chrome did not start: ' + err.slice(-2000)); }
    const [port, path] = readFileSync(portFile, 'utf8').trim().split('\n');
    const b = new Browser();
    b.proc = proc; b.dir = dir;
    await b.connect(`ws://127.0.0.1:${port}${path}`);
    return b;
  }

  connect(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.waiting = new Map();
    this.handlers = new Map(); // sessionId -> Set(fn)
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.waiting.has(m.id)) {
        const { res, rej, method } = this.waiting.get(m.id);
        this.waiting.delete(m.id);
        if (m.error) rej(new Error(`${method}: ${m.error.message}`)); else res(m.result);
      } else if (m.method) {
        const hs = this.handlers.get(m.sessionId || '') || new Set();
        for (const h of hs) { try { h(m.method, m.params); } catch (e) { console.error('handler', e); } }
      }
    };
    return new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    this.ws.send(JSON.stringify(msg));
    return new Promise((res, rej) => this.waiting.set(id, { res, rej, method }));
  }

  on(sessionId, fn) {
    if (!this.handlers.has(sessionId)) this.handlers.set(sessionId, new Set());
    this.handlers.get(sessionId).add(fn);
    return () => this.handlers.get(sessionId).delete(fn);
  }

  async newPage({ width = 1440, height = 900, mobile = false } = {}) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const p = new Page(this, sessionId, targetId);
    await p.init({ width, height, mobile });
    return p;
  }

  async close() {
    try { await this.send('Browser.close'); } catch (e) { /* already gone */ }
    await sleep(200);
    try { this.proc.kill('SIGKILL'); } catch (e) { /* gone */ }
    try { rmSync(this.dir, { recursive: true, force: true }); } catch (e) { /* busy */ }
  }
}

export class Page {
  constructor(browser, sessionId, targetId) {
    this.b = browser; this.s = sessionId; this.targetId = targetId;
    this.events = [];          // console errors, exceptions, dialogs
    this.calls = null;         // recording, when on
    this.rules = [];           // interception rules
    this.requests = new Map(); // requestId -> request, for the recorder
  }

  send(method, params) { return this.b.send(method, params, this.s); }

  async setIds(ids) {
    this.ids = ids || {};
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__kmIds = ${JSON.stringify(this.ids)};` });
  }

  async init({ width, height, mobile }) {
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable', { maxPostDataSize: 65536 });
    await this.setViewport(width, height, mobile);
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(new URL('./inpage.js', import.meta.url), 'utf8') });
    // This browser draws in software (SwiftShader), like a computer without a
    // graphics card, where app.ui (kit 12) shows Graphite for Half-Light. So
    // every task sees the theme it picks, as a person can ("Show it here
    // anyway" on Applications ▸ Themes), with the still lamp, as always;
    // theme-weak-device clears this to test the Graphite side.
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (localStorage.getItem('nb-theme-device') === null) localStorage.setItem('nb-theme-device', '{"gl":"kitmove","force":true,"kitmove":1}'); } catch (e) {}` });
    // KITMOVE_LOOK=half-light runs a whole suite in that look (runner.mjs
    // open() picks it for the person): its pictures stay the same run to run
    // with the still lamp (above) and a new failure's flash off.
    if (process.env.KITMOVE_LOOK) await this.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (localStorage.getItem('nb-theme-fx') === null) localStorage.setItem('nb-theme-fx', '{"half-light":{"flash":false,"lamp":"still"}}'); } catch (e) {}` });
    this.b.on(this.s, (method, p) => this.onEvent(method, p));
  }

  async setViewport(width, height, mobile = false) {
    this.viewport = { width, height, mobile };
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await this.send('Emulation.setTouchEmulationEnabled', mobile ? { enabled: true, maxTouchPoints: 5 } : { enabled: false });
  }

  onEvent(method, p) {
    if (method === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails;
      this.events.push({ kind: 'exception', text: (d.exception && d.exception.description) || d.text, url: d.url, line: d.lineNumber });
    } else if (method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      this.events.push({ kind: 'console.' + p.type, text: p.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    } else if (method === 'Page.javascriptDialogOpening') {
      this.events.push({ kind: 'dialog', type: p.type, text: p.message });
      const accept = this.dialogAnswer ? this.dialogAnswer(p) : true;
      this.send('Page.handleJavaScriptDialog', { accept, promptText: '' }).catch(() => {});
    } else if (method === 'Network.requestWillBeSent') {
      this.requests.set(p.requestId, p.request);
      if (this.calls) this.calls.push({ t: Date.now(), type: 'http', method: p.request.method, url: p.request.url, body: p.request.postData || null, id: p.requestId });
    } else if (method === 'Network.responseReceived') {
      if (this.calls) {
        const c = this.calls.find((x) => x.id === p.requestId);
        if (c) { c.status = p.response.status; c.mime = p.response.mimeType; }
      }
    } else if (method === 'Network.loadingFailed') {
      if (this.calls) {
        const c = this.calls.find((x) => x.id === p.requestId);
        if (c) c.failed = p.errorText;
      }
    } else if (method === 'Network.webSocketFrameSent' || method === 'Network.webSocketFrameReceived') {
      if (this.calls) this.calls.push({ t: Date.now(), type: method.endsWith('Sent') ? 'ws-out' : 'ws-in', data: p.response.payloadData });
    } else if (method === 'Fetch.requestPaused') {
      this.onPaused(p);
    }
  }

  // ---- recording
  startRecording() { this.calls = []; }
  stopRecording() { const c = this.calls || []; this.calls = null; return c; }

  // ---- interception. rules = [{cmd: 'lib.cmd' (or 'lib.*'), action: 'fulfill'|'fail'|'hang'|'delay', body, seq, ms, msg}]
  // Applied twice: in the page (commands sent over the WebSocket) and in
  // DevTools' Fetch (commands sent over HTTP). Survives reloads.
  async intercept(rules) {
    this.rules = (rules || []).map((r) => {
      const [lib, cmd] = r.cmd.split('.');
      return { ...r, lib, cmd2: cmd, match: new RegExp('/' + lib + '/' + (cmd === '*' ? '[\\w-]+' : cmd) + '(\\?|$)') };
    });
    const inpage = this.rules.map((r) => ({ lib: r.lib, cmd: r.cmd2, action: r.action, body: r.body, seq: r.seq, ms: r.ms, msg: r.msg }));
    const src = `window.__kmRules = ${JSON.stringify(inpage)};`;
    if (this.rulesScript) await this.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: this.rulesScript }).catch(() => {});
    this.rulesScript = (await this.send('Page.addScriptToEvaluateOnNewDocument', { source: src })).identifier;
    await this.send('Runtime.evaluate', { expression: src }).catch(() => {});
    if (this.rules.length && !this.fetchOn) { await this.send('Fetch.enable', { patterns: [{ urlPattern: '*', requestStage: 'Request' }] }); this.fetchOn = true; }
  }

  async faked() {
    try { return await this.eval('window.__kmFaked || []'); } catch (e) { return []; }
  }

  async onPaused(p) {
    let url = p.request.url;
    // send_<cmd>() over HTTP: app/exec?lib=..&id=<command record id>
    const ex = /\/app\/exec(\?|$)/.test(url) && this.ids;
    if (ex) {
      const q = new URLSearchParams((url.split('?')[1] || '') + '&' + (p.request.postData || ''));
      const n = this.ids[q.get('id')];
      if (n) { const [lib, , cmd] = n.split('.'); url = url.replace(/\/app\/exec.*/, '/' + lib + '/' + cmd); }
    }
    const rule = this.rules.find((r) => r.match.test(url));
    try {
      if (!rule) return await this.send('Fetch.continueRequest', { requestId: p.requestId });
      if (this.calls) this.calls.push({ t: Date.now(), type: 'faked-http', url, action: rule.action });
      if (rule.action === 'delay') { await sleep(rule.ms || 30000); return await this.send('Fetch.continueRequest', { requestId: p.requestId }); }
      if (rule.action === 'hang') return;
      let body = rule.action === 'fail' ? { status: 'err', msg: rule.msg || 'Simulated failure (kitmove)' } : (rule.body || { status: 'ok' });
      if (Array.isArray(rule.seq)) { rule.n = (rule.n || 0) + 1; body = rule.seq[Math.min(rule.n - 1, rule.seq.length - 1)]; }
      body = JSON.stringify(body);
      return await this.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(body).toString('base64') });
    } catch (e) { /* the page may have navigated away */ }
  }

  // ---- navigation
  async setCookie(url, name, value) {
    await this.send('Network.setCookie', { url, name, value, path: '/' });
  }

  async clearCookies() { await this.send('Network.clearBrowserCookies'); }

  async goto(url, { settle = 800, timeout = 30000 } = {}) {
    const loaded = new Promise((res) => {
      const off = this.b.on(this.s, (m) => { if (m === 'Page.loadEventFired') { off(); res(); } });
      setTimeout(() => { off(); res(); }, timeout);
    });
    await this.send('Page.navigate', { url });
    await loaded;
    await this.idle(settle);
  }

  async reload(opts) { await this.goto(await this.eval('location.href'), opts); }

  // Wait until no request has been in flight for `quiet` ms (max `max`).
  async idle(quiet = 600, max = 15000) {
    const end = Date.now() + max;
    let last = Date.now();
    let n = this.requests.size;
    while (Date.now() < end) {
      await sleep(100);
      if (this.requests.size !== n) { n = this.requests.size; last = Date.now(); }
      if (Date.now() - last >= quiet) return;
    }
  }

  async eval(expr, { timeout = 15000 } = {}) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout });
    if (r.exceptionDetails) throw new Error('eval: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
    return r.result.value;
  }

  // ---- input (real events, so overlays, inert and disabled behave as for a person)
  async mouse(x, y, { button = 'left', clickCount = 1 } = {}) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, clickCount });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, clickCount });
  }

  async hover(x, y) { await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); }

  async key(key, { modifiers = 0, code, text } = {}) {
    const named = { Enter: [13, '\r'], Escape: [27, ''], Tab: [9, ''], Backspace: [8, ''], ArrowDown: [40, ''], ArrowUp: [38, ''], ' ': [32, ' '] };
    const [kc, tx] = named[key] || [key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0, key.length === 1 ? key : ''];
    const base = { key, code: code || (key.length === 1 ? 'Key' + key.toUpperCase() : key), windowsVirtualKeyCode: kc, modifiers };
    await this.send('Input.dispatchKeyEvent', { type: (text ?? tx) ? 'keyDown' : 'rawKeyDown', ...base, text: text ?? tx });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  async type(text) { await this.send('Input.insertText', { text }); }

  async screenshot(path, { full = false } = {}) {
    let clip;
    if (full) {
      const m = await this.send('Page.getLayoutMetrics');
      const c = m.cssContentSize || m.contentSize;
      clip = { x: 0, y: 0, width: Math.ceil(c.width), height: Math.min(Math.ceil(c.height), 8000), scale: 1 };
    }
    const r = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full, ...(clip ? { clip } : {}) });
    writeFileSync(path, Buffer.from(r.data, 'base64'));
    return path;
  }

  async close() { try { await this.b.send('Target.closeTarget', { targetId: this.targetId }); } catch (e) { /* gone */ } }
}

export { sleep };
