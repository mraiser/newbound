var me = this;
var ME = document.getElementById(me.UUID);
// app.header: the shared header (DESIGN.md §X.2). The host passes what it has:
//   data-control='app:header:{"title":"Security","help":true,
//     "tabs":[{"id":"all","label":"All"}],"active":"all",   or "path":[{"label":"Daily backup"}],
//     "action":{"label":"New automation","icon":"<svg…>"}, "settings":true}'
// ("settings": true when the app has settings of its own; ⚙ shows either way)
// and listens on this element for nb-header-tab, nb-header-step, nb-header-title,
// nb-header-action, nb-header-settings, nb-header-details and
// nb-header-alerts {open} and nb-header-addon {id, open} (they bubble).
// ME.api: setTitle, setActive, setPath, setDetails, focusSearch,
// openAlerts(page), setAction(action), setBusy(words), openAddon(id, o), and
// to read: getTitle(), getPath() (an opened item's steps, [{label}]) and addons().
// openAddon(id, {back: {label, title, onClick}}) opens an add-on's drawer from
// elsewhere on the page (help's Ask button), with a back button before its title.
// The page action (v1.15) never looks disabled: an app changes it after load
// with setAction({label, icon}) (null hides it), and setBusy('Saving…') shows
// those words and the loading ring dot until setBusy(false); while busy a
// press does nothing. An action that needs input marks the blank fields when
// pressed (§X.11).
// Under the header (and its phone tab row and the connection bar) is the
// spot for banners, app.ui's ui.slot (ui.topBanner): nothing to pass.
// Newbound search (§X.18) isn't passed either: app.ui (ui.find) draws its box
// before Show details, with Ctrl K / ⌘K. An app's own
// search is on its page (ui.pagefind), not here; the old "search" key is
// ignored. focusSearch() opens Newbound search.
// The connection bar (§X.19) is app.ui's too (ui.connbar): drawn under the
// header and its phone tab row, shown only when this device can't be reached.
// Show details (§X.13) is in every app, so there's nothing to pass for it:
// the switch sets the one Newbound-wide setting (app.ui's ui.details) and is
// dimmed, "Nothing to explain on this page", while the page has no ⓘ.
// The bell is not passed: app.alerts (NBAlerts, mounted by ⌂) draws it, with
// its line and badge, at the end of the right side (NBAlerts.mountBell), shows
// it whenever this session gets alerts (admins), and owns its panel.
// Nor is You: app.ui (ui.you) draws it after the bell, for every signed-in
// person, with its own line when there is no bell.
// Header add-ons (ui.version 8) aren't passed either: a library declares
// buttons in its _ASSETS/header.json and app.app.header_addons says which
// this person gets. They come after ?'s line, before the bell:
// … ⚙ · ? │ add-ons · bell · You. Their group carries the one line while it
// shows. Each opens the library's control in the drawer beside the page
// (ui.drawer, where help opens too: one closes the other); the control is
// mounted on the first open and kept, with what's in it, for the next.
var D = ME.DATA || {};
var hdr = ME.querySelector('.nb-hdr');
var titleEl = ME.querySelector('.nb-hdr-title');
var sep = ME.querySelector('.nb-hdr-sep');
var tabsEl = ME.querySelector('.nb-hdr-tabs');
var stepsEl = ME.querySelector('.nb-hdr-steps');
var tabrow = ME.querySelector('.nb-hdr-tabrow');
var actionEl = ME.querySelector('.nb-hdr-action');
var sw = ME.querySelector('.nb-hdr-sw');
var gear = ME.querySelector('.nb-hdr-gear');
var help = ME.querySelector('.nb-hdr-help');
var right = ME.querySelector('.nb-hdr-right');
// header add-ons: their group, with its line, after ? (shown when it has any)
var addonsEl = document.createElement('div');
addonsEl.className = 'nb-hdr-addons';
addonsEl.hidden = true;
addonsEl.innerHTML = '<span class="nb-hdr-addons-vsep" aria-hidden="true"></span>';
right.appendChild(addonsEl);
var addons = [];    // {a: the entry, btn, box: its control's element once opened, d: the open drawer}
var bell = null;    // app.alerts draws it (with its line and badge) at the end of the right side
// ‹, in ⌂'s place while an item is open on a phone (v1.16): back one step
var backEl = document.createElement('button');
backEl.type = 'button';
backEl.className = 'nb-hdr-ib nb-hdr-back';
backEl.hidden = true;
backEl.innerHTML = '<img src="../app/asset/app/icons/ui/dark/arrow-left.svg" alt="">';
ME.querySelector('.nb-hdr-path').insertAdjacentElement('beforebegin', backEl);
backEl.addEventListener('click', function() {
  // the step before the last one, or the title (the app's list)
  if (path.length > 1) {
    var s = path[path.length - 2];
    if (s.href) { location.href = s.href; return; }
    send('nb-header-step', { index: path.length - 2 });
  }
  else {
    if (D.titleHref) { location.href = D.titleHref; return; }
    send('nb-header-title', {});
  }
});
// Phone or not is app.ui's call (its one 760 px breakpoint, DESIGN.md §X.15);
// until app.ui has loaded on this page, lay out as a wide window.
var phone = { matches: false };
// Compact or not is app.ui's call too (ui.fit, §X.2 v1.14): this header goes
// compact when its full layout doesn't fit, so the title would shorten, and
// back as soon as it fits. Until app.ui has loaded, it is full.
function compact() { return ME.classList.contains('nb-compact'); }
var tabs = Array.isArray(D.tabs) ? D.tabs : [];
var active = D.active || (tabs[0] && tabs[0].id);
var path = Array.isArray(D.path) ? D.path : [];
// the tabs in their own row in a wide window (v1.15, Alex's pick A, fitTabs below)
var tabsOwn = false, tabsNeed = 0;

function send(name, detail) {
  ME.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail || {} }));
}

function renderTitle() {
  titleEl.textContent = '';
  var before = path.length > 0 || tabs.length > 0;
  titleEl.classList.toggle('nb-hdr-before', before);
  // With an opened item the title is a grey step back (§X.2).
  if (D.titleHref || path.length > 0) {
    var a = document.createElement('a');
    a.href = D.titleHref || '#';
    a.textContent = D.title || '';
    a.addEventListener('click', function(e) {
      if (!D.titleHref) e.preventDefault();
      send('nb-header-title', {});
    });
    titleEl.appendChild(a);
  }
  else titleEl.textContent = D.title || '';
  if (D.title) document.title = D.title;
}

function renderTabs() {
  tabsEl.textContent = '';
  tabs.forEach(function(t) {
    var b = document.createElement(t.href ? 'a' : 'button');
    if (t.href) b.href = t.href; else b.type = 'button';
    b.className = 'nb-hdr-tab';
    b.textContent = t.label;
    b.dataset.id = t.id;
    if (t.id === active) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', function(e) {
      if (!t.href) e.preventDefault();
      me.api.setActive(t.id);
      send('nb-header-tab', { id: t.id });
    });
    tabsEl.appendChild(b);
  });
}

function renderPath() {
  stepsEl.textContent = '';
  path.forEach(function(s, i) {
    if (i > 0) {
      var x = document.createElement('span');
      x.className = 'nb-hdr-sep';
      x.setAttribute('aria-hidden', 'true');
      x.textContent = '▸';
      stepsEl.appendChild(x);
    }
    var last = i === path.length - 1, el;
    if (last) {
      el = document.createElement('span');
      el.setAttribute('aria-current', 'page');
    }
    else {
      el = document.createElement('a');
      el.href = s.href || '#';
      el.addEventListener('click', function(e) {
        if (!s.href) e.preventDefault();
        send('nb-header-step', { index: i });
      });
    }
    el.textContent = s.label;
    stepsEl.appendChild(el);
  });
}

function layout() {
  var hasTabs = tabs.length > 0 && path.length === 0;
  var hasPath = path.length > 0;
  // under 760 px the tabs get their own row under the header, and wider
  // when even the compact header would cut the title (fitTabs)
  var own = hasTabs && (phone.matches || tabsOwn);
  if (own && tabsEl.parentNode !== tabrow) {
    while (tabsEl.firstChild) tabrow.appendChild(tabsEl.firstChild);
  }
  if (!own && tabrow.firstChild) {
    while (tabrow.firstChild) tabsEl.appendChild(tabrow.firstChild);
  }
  tabrow.hidden = !own;
  tabsEl.hidden = !hasTabs || own;
  stepsEl.hidden = !hasPath;
  sep.hidden = !(hasPath || (hasTabs && !own));
  // on phones an opened item shows only its last step, whole where it fits
  // (v1.16): "⌂ My share", not "Fi… ▸ My s…". The title stays the page's
  // heading for screen readers, out of the tab order while it can't be seen
  var last = hasPath && phone.matches;
  hdr.classList.toggle('nb-hdr-last', last);
  var back = titleEl.querySelector('a');
  if (back) { if (last) back.tabIndex = -1; else back.removeAttribute('tabindex'); }
  // and ⌂ makes way for ‹, named for where it goes ("Back to Files")
  backEl.hidden = !last;
  if (last) {
    var to = 'Back to ' + (path.length > 1 ? path[path.length - 2].label : (D.title || 'the list'));
    backEl.setAttribute('aria-label', to);
    backEl.title = to;
  }
  // on phones, with the tabs in their own row, the page action sits at that
  // row's right end, as its icon (§X.2)
  var inRow = own && !actionEl.hidden;
  if (inRow && actionEl.parentNode !== tabrow) tabrow.appendChild(actionEl);
  if (!inRow && actionEl.parentNode !== right) right.insertBefore(actionEl, right.firstChild);
  // compact, Show details keeps only its switch and the action only its icon
  // (v1.14): their names stay, as a tooltip and for screen readers
  if (compact()) { sw.title = sw.classList.contains('nb-hdr-sw-dim') ? why.textContent : 'Show details'; }
  else if (!sw.classList.contains('nb-hdr-sw-dim')) sw.removeAttribute('title');
  if (actionEl.classList.contains('nb-hdr-has-ic') && (compact() || inRow)) actionEl.title = actionEl.getAttribute('aria-label') || '';
  else actionEl.removeAttribute('title');
  fitRow();
}
// Alex's pick A (v1.15): when even the compact header would cut the title
// (Automations' four tabs between 760 and about 840 px), the tabs get their
// own row under the header, as on phones, with the page action at its end
// as its icon, and the header stays compact. By fit, not by a width: the
// width the compact header needs with its tabs is remembered, and they come
// back into the header as soon as that fits.
function fitTabs() {
  var hasTabs = tabs.length > 0 && path.length === 0;
  if (!hasTabs || phone.matches) { if (tabsOwn) { tabsOwn = false; tabsNeed = 0; layout(); } return; }
  var w = hdr.clientWidth;
  if (!w) return;
  if (tabsOwn) {
    if (w < tabsNeed) return;
    tabsOwn = false;      // try them in the header again (it is still compact)
    layout();
  }
  if (!compact()) return;
  var short = Math.max(0, hdr.scrollWidth - hdr.clientWidth) + Math.max(0, titleEl.scrollWidth - titleEl.clientWidth);
  if (short > 0) { tabsOwn = true; tabsNeed = w + short; layout(); }
}
if (window.ResizeObserver) new ResizeObserver(function() { fitTabs(); }).observe(hdr);
// and when what's in it changes (the bell, You and the search box come
// after the first look) or the fonts are in; moving the tabs is a change
// too, but then it's already decided, so it can't loop
new MutationObserver(function() { fitTabs(); })
  .observe(hdr, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function() { fitTabs(); });
// The phone tab row (v1.15): when the tabs and the action's icon don't fit
// (Automations' four tabs at 390 px), the tabs' sides go from 12 to 8 px.
function fitRow() {
  tabrow.classList.remove('nb-hdr-tabrow-tight');
  if (!tabrow.hidden && tabrow.scrollWidth > tabrow.clientWidth) tabrow.classList.add('nb-hdr-tabrow-tight');
}
if (window.ResizeObserver) new ResizeObserver(function() { fitRow(); }).observe(tabrow);

me.api = {
  setTitle: function(t) { D.title = t; renderTitle(); layout(); },
  setActive: function(id) {
    active = id;
    ME.querySelectorAll('.nb-hdr-tab').forEach(function(b) {
      if (b.dataset.id === id) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  },
  setPath: function(steps) { path = Array.isArray(steps) ? steps : []; renderTitle(); renderPath(); layout(); fitTabs(); },
  setDetails: function(on) { setDetails(!!on); },
  focusSearch: function() { if (document.body.ui && document.body.ui.find) document.body.ui.find.open(); },
  // the page action, after load (v1.15): {label, icon}, or null for none
  setAction: function(a) { act = a && a.label ? { label: String(a.label), icon: a.icon || '' } : null; D.action = act; busy = null; drawAction(); },
  // busy: setBusy('Saving…') (true says "Saving…"), setBusy(false) to end it
  setBusy: function(words) { busy = act && words ? (words === true ? 'Saving…' : String(words)) : null; drawAction(); },
  // page: "list" or "settings". False when this session gets no alerts.
  openAlerts: function(page) {
    if (!window.NBAlerts || !NBAlerts.panel || !bell || bell.hidden) return false;
    return NBAlerts.panel(bell, page === 'settings' ? 'settings' : 'list');
  },
  // to read (ui.context): the title, and an opened item's steps
  getTitle: function() { return D.title || ''; },
  getPath: function() { return path.map(function(s) { return { label: s.label }; }); },
  // the header add-ons shown: {id, lib, label, title, icon_url, control, open}
  addons: function() {
    return addons.map(function(x) {
      return { id: x.a.id, lib: x.a.lib, label: x.a.label, title: x.a.title, icon_url: x.a.icon_url, control: x.a.control, open: !!x.d,
        ask_from_help: !!x.a.ask_from_help, ask_label: x.a.ask_label || '' };
    });
  },
  // open one from elsewhere (help's Ask button): false when this header hasn't it
  openAddon: function(id, o) {
    var x = addons.filter(function(y) { return y.a.id === id; })[0];
    if (!x) return false;
    if (x.d) x.d.close();
    addonToggle(x, o);
    return !!x.d;
  }
};
ME.api = me.api;
// The runtime then sets the element's api to this control itself (me), so the
// calls live on me too: host.api.openAlerts("settings") works either way.
Object.keys(me.api).forEach(function(k) { me[k] = me.api[k]; });

// Show details (§X.13): one setting for all of Newbound, kept per browser as
// 'nb-showdetails' by app.ui (ui.details), which sets body.nb-details on every
// page. This switch shows it and changes it; 'nb-details' tells us when it
// changed anywhere (another tab too), and we pass that on as nb-header-details.
function details() { return document.body.ui && document.body.ui.details; }
function setDetails(on) {
  if (details()) details().set(on);
  else {
    // app.ui not loaded yet: the same setting, written the same way
    try { localStorage.setItem('nb-showdetails', on ? '1' : '0'); } catch (e) {}
    document.body.classList.toggle('nb-details', on);
    showDetails();
  }
}
function showDetails() {
  sw.setAttribute('aria-checked', document.body.classList.contains('nb-details') ? 'true' : 'false');
}
// Dimmed on a page with nothing to explain (no ⓘ). It still works: the
// setting is Newbound's, and other apps follow it.
var why = document.createElement('span');
why.className = 'nb-sr-only';
why.id = me.UUID + '-sw-why';
why.textContent = 'Nothing to explain on this page';
ME.appendChild(why);
function dim(count) {
  var none = !count;
  sw.classList.toggle('nb-hdr-sw-dim', none);
  if (none) { sw.setAttribute('aria-describedby', why.id); sw.title = why.textContent; }
  else { sw.removeAttribute('aria-describedby'); if (compact()) sw.title = 'Show details'; else sw.removeAttribute('title'); }
}

renderTitle();
renderTabs();
renderPath();

// The page action (§X.2, §X.10): one main button. It never looks disabled
// (v1.15). Busy: its words ("Saving…") and the loading ring dot in its
// icon's place, aria-busy; a press then does nothing.
var act = D.action && D.action.label ? D.action : null, busy = null;
function drawAction() {
  var lbl = actionEl.querySelector('.nb-hdr-action-label'), ic = actionEl.querySelector('.nb-hdr-action-ic');
  ic.replaceChildren();
  actionEl.classList.remove('nb-hdr-has-ic', 'nb-hdr-busy');
  actionEl.removeAttribute('aria-label');
  actionEl.removeAttribute('aria-busy');
  actionEl.hidden = !act;
  if (act) {
    var words = busy || act.label;
    lbl.textContent = words;
    if (busy) {
      var ring = document.createElement('span');
      ring.className = 'nb-hdr-action-busy';
      ic.appendChild(ring);
      actionEl.classList.add('nb-hdr-busy');
      actionEl.setAttribute('aria-busy', 'true');
    }
    else if (act.icon) {
      if (/^\s*</.test(act.icon)) ic.innerHTML = act.icon;
      else { var im = document.createElement('img'); im.src = act.icon; im.alt = ''; ic.appendChild(im); }
    }
    if (busy || act.icon) {
      actionEl.classList.add('nb-hdr-has-ic');
      actionEl.setAttribute('aria-label', words);
    }
  }
  layout();
}
actionEl.addEventListener('click', function() { if (act && !busy) send('nb-header-action', {}); });
drawAction();

sw.addEventListener('click', function() { setDetails(sw.getAttribute('aria-checked') !== 'true'); });
document.addEventListener('nb-details', function(e) {
  showDetails();
  send('nb-header-details', { on: !!(e.detail && e.detail.on) });
});
document.addEventListener('nb-info-change', function(e) { dim(e.detail && e.detail.count); });
function hookDetails() {
  if (details()) dim(details().count());
  else {
    try { document.body.classList.toggle('nb-details', localStorage.getItem('nb-showdetails') === '1'); } catch (e) {}
    dim(document.querySelectorAll('.nb-info').length);
  }
  showDetails();
}
hookDetails();
document.addEventListener('nb-ui-ready', hookDetails);

// ⚙ (§X.2, v1.17): in every app, always in this spot, on phones too. An app
// with settings of its own ("settings": true) gets nb-header-settings and
// opens them (they end with app.ui's ui.thisApp); for any other the kit
// opens "<App> settings" itself, a drawer holding only This app, and ⚙
// again closes it.
gear.hidden = false;
var kitSettings = null;
gear.addEventListener('click', function() {
  if (D.settings) { send('nb-header-settings', {}); return; }
  if (kitSettings) { kitSettings.close(); return; }
  var ui = document.body.ui;
  if (!ui || !ui.drawer || !ui.thisApp) return;
  var body = document.createElement('div');
  ui.thisApp(body, {});
  var d = ui.drawer({ title: (D.title || document.title || '') + ' settings', body: body, from: gear,
    onClose: function() { if (kitSettings === d) kitSettings = null; gear.setAttribute('aria-expanded', 'false'); } });
  if (!d) return;
  kitSettings = d;
  gear.setAttribute('aria-expanded', 'true');
});
if (!D.settings) gear.setAttribute('aria-haspopup', 'dialog');

// ? (§X.13): "help": true (or an address, "#help") opens the kit's help
// panel (app.ui's ui.help, ui.version 6) with the app's own guide, and
// closes it; #help is its address. A URL is still a plain link, for an app
// that has no guide in its library yet.
if (D.help) {
  help.hidden = false;
  if (D.help === true || String(D.help).charAt(0) === '#') {
    help.href = '#help';
    help.removeAttribute('target');
    help.removeAttribute('rel');
    help.setAttribute('aria-expanded', 'false');
    help.addEventListener('click', function(e) {
      var ui = document.body.ui;
      if (!ui || !ui.help) return;     // an older app.ui: #help stays the page's own address
      e.preventDefault();
      ui.help.toggle();
    });
    var hookHelp = function() {
      var ui = document.body.ui;
      if (ui && ui.help) ui.help.mount({ btn: help });
    };
    if (document.body.ui && document.body.ui.help) hookHelp();
    else document.addEventListener('nb-ui-ready', hookHelp);
  } else help.href = D.help;
}

// ⌂ mounts app.alerts after this runs, so wait for it to say it's ready.
var bellHooked = false;
function hookBell() {
  if (bellHooked || !window.NBAlerts || !NBAlerts.mountBell) return;
  bellHooked = true;
  bell = NBAlerts.mountBell(right, { onToggle: function(open) { send('nb-header-alerts', { open: open }); } });
  mountYou();     // You stays last, after the bell
}

// You (§X.2, §X.17): app.ui draws the button and its menu at the very end of
// the right side, after its own line, for every signed-in person; with the
// bell there the bell's line is the one line. Nothing to pass. On phones Show
// details moves into the You menu, so the header's switch hides then.
function mountYou() {
  var ui = document.body.ui;
  if (!ui || !ui.you) return;
  ui.you.mount(right, function(btn) { hdr.classList.toggle('nb-hdr-has-you', !!btn); });
}
if (document.body.ui && document.body.ui.you) mountYou();
else document.addEventListener('nb-ui-ready', mountYou);

// Newbound search (§X.18), before Show details; the connection bar (§X.19),
// under the header and its phone tab row. Both are app.ui's.
var kitHooked = false;
function hookKit() {
  var ui = document.body.ui;
  if (kitHooked || !ui || !ui.find || !ui.connbar) return;
  kitHooked = true;
  ui.find.mount(right, { before: sw });
  var bar = ui.connbar.mount(tabrow);
  // the spot for banners, under the connection bar (v1.15)
  if (ui.slot) ui.slot.mount(bar || tabrow);
  // the title, an opened item's last step and the tabs must not be cut
  if (ui.fit) {
    ME.addEventListener('nb-fit', function() { layout(); fitTabs(); });
    // compact while the tabs have their own row (A), as on phones
    ui.fit(ME, { row: hdr, watch: function() { return [titleEl, stepsEl.lastElementChild]; }, force: function() { return tabsOwn; } });
  }
}
hookKit();
document.addEventListener('nb-ui-ready', hookKit);
if (window.NBAlerts) hookBell();
else document.addEventListener('nb-alerts-ready', hookBell);

layout();
function hookPhone() {
  if (!document.body.ui || !document.body.ui.phone || phone === document.body.ui.phone) return;
  phone = document.body.ui.phone;
  phone.addEventListener('change', function() { layout(); fitTabs(); });
  layout();
  fitTabs();
}
if (document.body.ui && document.body.ui.phone) hookPhone();
else document.addEventListener('nb-ui-ready', hookPhone);

// The header is in: app.ui starts the app's page now (uiReady), under it.
window.NBHeaderReady = true;
try { document.dispatchEvent(new CustomEvent('nb-header-ready')); } catch (x) {}

// Header add-ons (ui.version 8): asked once per page (every header on it
// shares the answer), then one 32 px button each in their group.
function addonsAsk(cb) {
  var w = window.NBHeaderAddons || (window.NBHeaderAddons = { list: null, waiting: [] });
  if (w.list) return cb(w.list);
  w.waiting.push(cb);
  if (w.waiting.length > 1) return;
  var done = function(list) { w.list = list; var q = w.waiting; w.waiting = []; q.forEach(function(f) { f(list); }); };
  if (typeof json !== 'function') return done([]);
  json('../app/header_addons', '', function(r) {
    var l = r && r.status == 'ok' && r.data && Array.isArray(r.data.list) ? r.data.list : [];
    done(l.filter(function(a) { return a && a.id && a.label && a.icon_url && /^[a-z0-9_-]+:[a-z0-9_-]+$/.test(a.control || ''); }));
    try { document.dispatchEvent(new CustomEvent('nb-header-addons', { detail: { list: w.list } })); } catch (x) {}
  });
}
function addonDraw(a) {
  if (addons.some(function(x) { return x.a.id === a.id; })) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'nb-hdr-ib nb-hdr-addon';
  b.dataset.addon = a.id;
  b.setAttribute('aria-label', a.label);
  b.title = a.label;
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', 'false');
  // the library's own icon as a mask, so it takes this look's colors
  var ic = document.createElement('span'), u = 'url(' + JSON.stringify(String(a.icon_url)) + ')';
  ic.className = 'nb-hdr-addon-ic';
  ic.setAttribute('aria-hidden', 'true');
  ic.style.webkitMaskImage = u;
  ic.style.maskImage = u;
  b.appendChild(ic);
  var x = { a: a, btn: b, box: null, d: null };
  b.addEventListener('click', function() { addonToggle(x); });
  addons.push(x);
  addonsEl.appendChild(b);
}
// Open: the drawer beside the page (a sheet on phones), its control mounted
// the first time and kept after. Again, Escape, ✕, ?, ⚙'s drawer, the bell
// or You close it (one floating piece at a time). o.back: a back button
// before the title (← Help when help opened it).
function addonToggle(x, o) {
  if (x.d) { x.d.close(); return; }
  var ui = document.body.ui;
  if (!ui || !ui.drawer) return;
  var first = !x.box;
  if (first) { x.box = document.createElement('div'); x.box.className = 'nb-hdr-addon-body'; }
  var d = ui.drawer({ title: x.a.title || x.a.label, body: x.box, from: x.btn, beside: true, onClose: function() {
    if (x.d !== d) return;
    x.d = null;
    x.btn.setAttribute('aria-expanded', 'false');
    send('nb-header-addon', { id: x.a.id, open: false });
  } });
  if (!d) return;
  x.d = d;
  d.el.setAttribute('data-addon', x.a.id);
  x.btn.setAttribute('aria-expanded', 'true');
  if (o && o.back) {
    var hd = d.el.querySelector('.nb-drawer-h'), bk = document.createElement('button'), ln = document.createElement('span');
    bk.type = 'button';
    bk.className = 'nb-btn quiet nb-hdr-addon-back';
    bk.innerHTML = '<img src="../app/asset/app/icons/ui/dark/arrow-left.svg" alt="">';
    bk.appendChild(document.createTextNode(o.back.label || 'Back'));
    if (o.back.title) { bk.setAttribute('aria-label', o.back.title); bk.title = o.back.title; }
    bk.addEventListener('click', function() { if (o.back.onClick) o.back.onClick(); });
    ln.className = 'nb-hdr-addons-vsep';
    ln.setAttribute('aria-hidden', 'true');
    hd.insertBefore(ln, hd.firstChild);
    hd.insertBefore(bk, ln);
  }
  if (first && typeof installControl === 'function') {
    var c = x.a.control.split(':');
    installControl(x.box, c[0], c[1]);
  }
  send('nb-header-addon', { id: x.a.id, open: true });
}
addonsAsk(function(list) {
  list.slice(0, 4).forEach(addonDraw);
  addonsEl.hidden = !addons.length;
});
