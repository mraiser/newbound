var me = this;
var ME = document.getElementById(me.UUID);
if (ME) ME.style.display = 'none';
// No backup values in var() (DESIGN.md §X.15): this piece shows on other apps'
// pages, so it checks the tokens are there and loads app.tokens if they aren't.
if (!getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()) {
  var nbTokens = document.createElement('div');
  nbTokens.hidden = true;
  document.body.appendChild(nbTokens);
  installControl(nbTokens, 'app', 'tokens', function(){});
}
// app.https: the "open securely" card. Browsers keep camera, mic and alerts
// off on a plain-http address from another device. When this Newbound has a
// secure address, a page that needs them (Calls) calls NBSecure.offer() and
// the card offers it. Before leaving, it checks that this network can reach
// the secure name; if a router blocks it, a help screen shows instead of
// "This site can't be reached". Mounted by ⌂ (app.home), next to app.alerts.
(function(){
if (window.NBSecure) return;
try { if (window.top !== window) return; } catch (e) { return; }

var ZONE_HELP = 'd.newboundnetwork.com';
var P = {
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  router: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01M11 16.5h.01M8 9a5.5 5.5 0 0 1 8 0M5.5 6.5a9 9 0 0 1 13 0"/>',
  retry: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>'
};
function ic(n){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>'; }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

function plainFromElsewhere() {
  if (location.protocol == 'https:') return false;
  var h = location.hostname;
  return !(h == 'localhost' || h == '127.0.0.1' || h == '[::1]' || h == '::1');
}
var CARD = null, INFO = null, ROUTER = 'fritz', COPIED = false;
function store(k, v) { try { if (v === undefined) return localStorage.getItem('nbs.' + k); localStorage.setItem('nbs.' + k, v); } catch (e) { return null; } }

function lookup(cb) {
  if (typeof invokeCommand != 'function') return cb(null);
  invokeCommand('app', 'https', 'secure_url', { host: location.hostname }, function(r) { cb(r && r.status == 'ok' ? r.data : null); });
}
function target() { return INFO.url + location.pathname + location.search + location.hash; }

function root() {
  var el = document.getElementById('nbs-root');
  if (!el) { el = document.createElement('div'); el.id = 'nbs-root'; document.body.appendChild(el); }
  return el;
}
function card(h, p, btns, foot) {
  return '<div class="nbs-card" role="status"><div class="nbs-top"><div class="nbs-badge">' + ic('lock') + '</div><div class="nbs-text"><div class="nbs-h">' + h + '</div><div class="nbs-p">' + p + '</div></div>'
    + '<button type="button" class="nbs-x" data-nbs="close" aria-label="Close">' + ic('close') + '</button></div>'
    + '<div class="nbs-btns">' + btns + '</div>' + (foot ? '<div class="nbs-foot">' + ic('info') + '<span>' + foot + '</span></div>' : '') + '</div>';
}
var ROUTERS = {
  fritz:   ['FRITZ!Box', ['Open <b>fritz.box</b> and log in.', 'Go to <b>Home Network → Network → Network Settings</b>.', 'Under <b>DNS Rebind Protection</b>, add <code>' + ZONE_HELP + '</code> on its own line.', 'Press <b>Apply</b>.']],
  openwrt: ['OpenWrt', ['Open the router page and log in.', 'Go to <b>Network → DHCP and DNS → Filter</b>.', 'Add <code>' + ZONE_HELP + '</code> to <b>Domain whitelist</b>.', 'Press <b>Save &amp; Apply</b>.']],
  pihole:  ['Pi-hole', ['Open the Pi-hole page and log in.', 'Go to <b>Settings → All settings → Miscellaneous</b>.', 'In <b>misc.dnsmasq_lines</b>, add <code>rebind-domain-ok=/' + ZONE_HELP + '/</code>', 'Press <b>Save &amp; Apply</b>.']],
  pfsense: ['pfSense / OPNsense', ['Open the firewall page and log in.', 'Go to <b>Services → DNS Resolver</b> (Unbound).', 'In <b>Custom options</b>, add <code>private-domain: "' + ZONE_HELP + '"</code>', 'Save and apply.']],
  other:   ['Other routers', ['Look in the router’s page for <b>DNS rebind protection</b> (sometimes under DNS, LAN or Security).', 'Add <code>' + ZONE_HELP + '</code> as an allowed domain, or ask whoever looks after the network.', 'If there’s no such setting, the router isn’t the problem: press <b>Try again</b>.']]
};
function help() {
  var r = ROUTERS[ROUTER];
  return '<div class="nbs-help" role="dialog" aria-label="Router help"><div class="nbs-help-in"><div class="nbs-rh-ic">' + ic('router') + '</div>'
    + '<h1>This network can’t reach the secure address</h1>'
    + '<p class="nbs-lead">Most often the router is blocking it. Many routers block names that point to devices at home, to guard against a rare kind of attack, and Newbound’s secure address is one of those names. Allow it once and every Newbound device on this network works.</p>'
    + '<div class="nbs-dom"><code>' + ZONE_HELP + '</code><button type="button" class="nbs-btn" data-nbs="copydom">' + (COPIED ? ic('check') + 'Copied' : ic('copy') + 'Copy') + '</button></div>'
    + '<div class="nbs-tabs" role="tablist">' + Object.keys(ROUTERS).map(function(k){ return '<button type="button" role="tab" aria-selected="' + (k == ROUTER) + '" data-nbs-r="' + k + '">' + ROUTERS[k][0] + '</button>'; }).join('') + '</div>'
    + '<ol class="nbs-steps">' + r[1].map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>'
    + '<div class="nbs-why">' + ic('info') + '<span>Until then, the plain address keeps working for everything except camera, mic and alerts. On mobile data, the router at home doesn’t matter.</span></div>'
    + '<div class="nbs-hbtns"><button type="button" class="nbs-btn" data-nbs="keep">Keep the plain address</button><button type="button" class="nbs-btn nbs-primary" data-nbs="go">' + ic('retry') + 'Try again</button></div></div></div>';
}
function paint() {
  var h = '';
  if (CARD == 'offer') h = card('Use the secure address for calls', 'On this plain address the browser keeps the camera and mic off. This Newbound has a secure address that turns them on.',
      '<button type="button" class="nbs-btn" data-nbs="close">Not now</button><button type="button" class="nbs-btn nbs-primary" data-nbs="go">' + ic('lock') + 'Open securely</button>',
      'Same Newbound, same calls. You log in once more there.');
  else if (CARD == 'checking') h = card('Opening the secure address…', 'Checking that this network can reach it.',
      '<span class="nbs-wait"><span class="nbs-spin"></span>A second or two</span><button type="button" class="nbs-btn" data-nbs="close">Cancel</button>');
  else if (CARD == 'none') h = card('Calls needs a secure address here', 'On this plain address the browser keeps the camera and mic off. The owner of this Newbound can turn on a secure address in Settings.',
      '<button type="button" class="nbs-btn" data-nbs="close">OK</button>', 'On the computer Newbound runs on, calls work as they are.');
  else if (CARD == 'help') h = help();
  root().innerHTML = h;
}

// Can this browser reach the secure name? An opaque no-cors answer is enough:
// it only arrives once DNS, TCP and TLS all worked.
function reachable(cb) {
  var done = false, t = setTimeout(function(){ if (!done) { done = true; cb(false); } }, 5000);
  fetch(INFO.url + '/app/index.html?nbs=' + Date.now(), { mode: 'no-cors', cache: 'no-store', credentials: 'omit' })
    .then(function(){ if (!done) { done = true; clearTimeout(t); cb(true); } }, function(){ if (!done) { done = true; clearTimeout(t); cb(false); } });
}
function go() {
  CARD = 'checking'; paint();
  reachable(function(ok) {
    if (CARD != 'checking' && CARD != 'help') return;     // cancelled
    if (ok) { location.href = target(); return; }
    CARD = 'help'; COPIED = false; paint();
  });
}

document.addEventListener('click', function(e) {
  var t = e.target.closest('[data-nbs], [data-nbs-r]'); if (!t || !t.closest('#nbs-root')) return;
  var r = t.getAttribute('data-nbs-r');
  if (r) { ROUTER = r; return paint(); }
  var a = t.getAttribute('data-nbs');
  if (a == 'close') { store('dismissed', String(Date.now())); CARD = null; paint(); }
  else if (a == 'go') go();
  else if (a == 'keep') { CARD = null; paint(); }
  else if (a == 'copydom') {
    var done = function(){ COPIED = true; paint(); setTimeout(function(){ COPIED = false; if (CARD == 'help') paint(); }, 1400); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ZONE_HELP).then(done, done);
    else { var x = document.createElement('textarea'); x.value = ZONE_HELP; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); } catch (er) {} x.remove(); done(); }
  }
});

window.NBSecure = {
  // Does this page need the secure address for camera, mic and alerts?
  needed: plainFromElsewhere,
  // The secure address for this page, or null: cb({on, url, expired, turned_on}).
  info: function(cb) { if (!plainFromElsewhere()) return cb(null); lookup(function(d){ INFO = d; cb(d); }); },
  // Show the card. Without {force:true} it stays away after "Not now" in this
  // browser; a call button passes force, because that's when it matters.
  offer: function(opts) {
    opts = opts || {};
    if (!plainFromElsewhere()) return false;
    if (!opts.force && store('dismissed')) return false;
    lookup(function(d) {
      INFO = d;
      if (!d) return;
      if (d.on && d.url) CARD = 'offer';
      else if (!d.expired) CARD = 'none';
      else return;                                  // expired: don't send anyone to a red warning
      paint();
    });
    return true;
  },
  open: function(){ lookup(function(d){ INFO = d; if (d && d.on && d.url) go(); }); }
};
})();
