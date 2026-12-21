var me = this;
var ME = document.getElementById(me.UUID);
// app.header: the shared header (DESIGN.md §X.2). The host passes what it has:
//   data-control='app:header:{"title":"Security","help":"https://…",
//     "tabs":[{"id":"all","label":"All"}],"active":"all",   or "path":[{"label":"Daily backup"}],
//     "action":{"label":"New automation","icon":"<svg…>"},
//     "search":{"placeholder":"Search"}, "settings":true, "details":true}'
// and listens on this element for nb-header-tab, nb-header-step, nb-header-title,
// nb-header-action, nb-header-search, nb-header-settings, nb-header-details and
// nb-header-alerts {open} (they bubble). ME.api: setTitle, setActive, setPath,
// setDetails, focusSearch, openAlerts(page).
// The bell is not passed: app.alerts (NBAlerts, mounted by ⌂) draws it, with
// its line and badge, at the end of the right side (NBAlerts.mountBell), shows
// it whenever this session gets alerts (admins), and owns its panel.
var D = ME.DATA || {};
var hdr = ME.querySelector('.nb-hdr');
var titleEl = ME.querySelector('.nb-hdr-title');
var sep = ME.querySelector('.nb-hdr-sep');
var tabsEl = ME.querySelector('.nb-hdr-tabs');
var stepsEl = ME.querySelector('.nb-hdr-steps');
var tabrow = ME.querySelector('.nb-hdr-tabrow');
var actionEl = ME.querySelector('.nb-hdr-action');
var searchBox = ME.querySelector('.nb-hdr-search');
var searchInput = ME.querySelector('.nb-hdr-search-input');
var searchIcon = ME.querySelector('.nb-hdr-searchicon');
var sw = ME.querySelector('.nb-hdr-sw');
var gear = ME.querySelector('.nb-hdr-gear');
var help = ME.querySelector('.nb-hdr-help');
var right = ME.querySelector('.nb-hdr-right');
var bell = null;    // app.alerts draws it (with its line and badge) at the end of the right side
// Phone or not is app.ui's call (its one 760 px breakpoint, DESIGN.md §X.15);
// until app.ui has loaded on this page, lay out as a wide window.
var phone = { matches: false };
var narrow = window.matchMedia('(max-width: 1023px)');
var tabs = Array.isArray(D.tabs) ? D.tabs : [];
var active = D.active || (tabs[0] && tabs[0].id);
var path = Array.isArray(D.path) ? D.path : [];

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
  // under 760 px the tabs get their own row under the header
  var own = hasTabs && phone.matches;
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
  // under 1024 px search is an icon that opens the field over the header
  if (D.search) {
    searchIcon.hidden = !narrow.matches;
    searchBox.hidden = narrow.matches && !hdr.classList.contains('nb-hdr-searching');
    if (!narrow.matches) hdr.classList.remove('nb-hdr-searching');
  }
}

me.api = {
  setTitle: function(t) { D.title = t; renderTitle(); },
  setActive: function(id) {
    active = id;
    ME.querySelectorAll('.nb-hdr-tab').forEach(function(b) {
      if (b.dataset.id === id) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  },
  setPath: function(steps) { path = Array.isArray(steps) ? steps : []; renderTitle(); renderPath(); layout(); },
  setDetails: function(on) { setDetails(!!on, false); },
  focusSearch: function() { openSearch(); },
  // page: "list" or "settings". False when this session gets no alerts.
  openAlerts: function(page) {
    if (!window.NBAlerts || !NBAlerts.panel || !bell || bell.hidden) return false;
    return NBAlerts.panel(bell, page === 'settings' ? 'settings' : 'list');
  }
};
ME.api = me.api;
// The runtime then sets the element's api to this control itself (me), so the
// calls live on me too: host.api.openAlerts("settings") works either way.
Object.keys(me.api).forEach(function(k) { me[k] = me.api[k]; });

// Show details (§X.13): one switch for the whole app. The choice is kept per
// app in this browser; body.nb-details is what an app's styles key on.
var detailsKey = 'nb-details:' + (D.detailsKey || D.title || '');
function setDetails(on, announce) {
  sw.setAttribute('aria-checked', on ? 'true' : 'false');
  document.body.classList.toggle('nb-details', on);
  try { localStorage.setItem(detailsKey, on ? '1' : '0'); } catch (e) {}
  if (announce) send('nb-header-details', { on: on });
}

function openSearch() {
  if (!D.search) return;
  if (narrow.matches) { hdr.classList.add('nb-hdr-searching'); layout(); }
  searchInput.focus();
}

renderTitle();
renderTabs();
renderPath();

if (D.action && D.action.label) {
  actionEl.hidden = false;
  actionEl.querySelector('.nb-hdr-action-label').textContent = D.action.label;
  if (D.action.icon) {
    var ic = actionEl.querySelector('.nb-hdr-action-ic');
    if (/^\s*</.test(D.action.icon)) ic.innerHTML = D.action.icon;
    else { var im = document.createElement('img'); im.src = D.action.icon; im.alt = ''; ic.appendChild(im); }
    actionEl.classList.add('nb-hdr-has-ic');
    actionEl.setAttribute('aria-label', D.action.label);
  }
  actionEl.addEventListener('click', function() { send('nb-header-action', {}); });
}

if (D.search) {
  var ph = (D.search && D.search.placeholder) || 'Search';
  searchInput.placeholder = ph;
  searchInput.setAttribute('aria-label', ph);
  searchInput.addEventListener('input', function() { send('nb-header-search', { value: searchInput.value }); });
  searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { searchInput.value = ''; send('nb-header-search', { value: '' }); searchInput.blur(); }
  });
  searchInput.addEventListener('blur', function() {
    if (!searchInput.value && hdr.classList.contains('nb-hdr-searching')) { hdr.classList.remove('nb-hdr-searching'); layout(); }
  });
  searchIcon.addEventListener('click', openSearch);
  document.addEventListener('keydown', function(e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    e.preventDefault();
    openSearch();
  });
}

if (D.details) {
  sw.hidden = false;
  var saved = null;
  try { saved = localStorage.getItem(detailsKey); } catch (e) {}
  setDetails(saved === '1', false);
  sw.addEventListener('click', function() { setDetails(sw.getAttribute('aria-checked') !== 'true', true); });
}

if (D.settings) {
  gear.hidden = false;
  gear.addEventListener('click', function() { send('nb-header-settings', {}); });
}

if (D.help) {
  help.hidden = false;
  help.href = D.help;
}

// ⌂ mounts app.alerts after this runs, so wait for it to say it's ready.
var bellHooked = false;
function hookBell() {
  if (bellHooked || !window.NBAlerts || !NBAlerts.mountBell) return;
  bellHooked = true;
  bell = NBAlerts.mountBell(right, { onToggle: function(open) { send('nb-header-alerts', { open: open }); } });
}
if (window.NBAlerts) hookBell();
else document.addEventListener('nb-alerts-ready', hookBell);

layout();
function hookPhone() {
  if (!document.body.ui || !document.body.ui.phone || phone === document.body.ui.phone) return;
  phone = document.body.ui.phone;
  phone.addEventListener('change', layout);
  layout();
}
if (document.body.ui && document.body.ui.phone) hookPhone();
else document.addEventListener('nb-ui-ready', hookPhone);
narrow.addEventListener('change', layout);
