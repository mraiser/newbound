var me = this;
var ME = document.getElementById(me.UUID);

// One tile on Applications home (DESIGN.md §X.5). Its picture is the one
// this person sees (app.ui's ui.home.iconOf: their own pick, else the app's).
// Kit hooks for a theme: .nb-tile (the tile), .nb-tile-face (its face),
// .nb-tile-name (its name), .nb-tile-more (⋯), .nb-tile-badge (the offered
// badge), data-nb-app (the app's id), data-nb-tile (on, off or offered), --nb-tile-icon (its
// picture) and --nb-tile-room (its room color, set by Applications).
// In Not active and Offered by your peers the tile is a row (data.row, kit
// 16): .nb-tile-row, with .nb-tile-sub (its second line, data.sub) and
// .nb-tile-act (Turn on or Install, which asks Applications: apps-tile-act).
// Under a tile in Your apps, Applications puts its status pill (.nb-tile-pill).
// A click opens the app (an inactive or offered one: its Details); ⋯, a
// right-click, a long press, Shift+F10 or the menu key ask Applications for
// its menu (the event apps-tile-menu, which bubbles). api.details(o) opens
// Details: {changeIcon} goes straight to Change icon, {install} starts Install.
me.ready = function() {
  var data = ME.DATA;
  ME.classList.add('nb-tile');
  ME.setAttribute('data-nb-app', data.id);
  ME.setAttribute('data-nb-tile', data.active ? 'on' : data.remote ? 'offered' : 'off');
  var card = ME.querySelector(".appcard");
  card.classList.add('nb-tile-face');
  ME.querySelector('.card-title').classList.add('nb-tile-name');
  drawImg();
  document.addEventListener('nb-home', drawImg);
  // The tile's keyboard target (WCAG 2.1.1): the title is a link when the
  // tile opens the app, else a button that opens its details, like a click
  // anywhere on the tile does. The name says the state the colour shows.
  var open = document.createElement(data.active ? 'a' : 'button');
  open.className = 'appcard-open';
  open.textContent = data.name;
  open.draggable = false;
  if (data.active) open.href = "../" + data.id + "/index.html";
  else {
    open.type = 'button';
    open.setAttribute('aria-label', data.name + (data.remote ? ', available on a connected peer' : ', inactive'));
  }
  ME.querySelector(".card-title").appendChild(open);
  var more = ME.querySelector('.maximize-app-icon');
  more.setAttribute('aria-label', 'More for ' + data.name);
  more.title = 'More';
  more.setAttribute('aria-haspopup', 'menu');
  card.classList.add(data.active ? "active" : "inactive");
  card.classList.add(data.remote ? "remote" : "local");
  card.classList.add("appcard-id-" + data.id);
  if (data.row) {
    ME.classList.add('nb-tile-row');
    var sub = document.createElement('span');
    sub.className = 'appcard-sub nb-tile-sub';
    sub.textContent = data.sub || '';
    card.appendChild(sub);
    var act = document.createElement('button');
    act.type = 'button';
    act.className = 'nb-btn secondary appcard-act nb-tile-act';
    act.textContent = data.remote ? 'Install' : 'Turn on';
    act.setAttribute('aria-label', act.textContent + ' ' + data.name);
    act.addEventListener('click', function(e) {
      e.preventDefault();
      e.stopPropagation();
      ME.dispatchEvent(new CustomEvent('apps-tile-act', { bubbles: true }));
    });
    card.appendChild(act);
  }
};

// The picture this person sees: theirs (Change icon) or the app's own
function ownImg() { return String(ME.DATA.img || '').replace("botmanager/asset/", "app/asset/"); }
function drawImg() {
  var ui = document.body.ui, own = ownImg();
  var img = ui && ui.home && !ME.DATA.remote ? ui.home.iconOf(ME.DATA.id, own) : own;
  var card = ME.querySelector(".appcard");
  card.classList.toggle('appcard-own', /^data:/.test(img));
  if (card.getAttribute('data-src') === img) return;
  card.setAttribute('data-src', img);
  var el = new Image();
  el.addEventListener('load', function() {
    if (card.getAttribute('data-src') !== img) return;
    card.style.backgroundImage = 'url("' + img + '")';
    ME.style.setProperty('--nb-tile-icon', 'url("' + img + '")');
  });
  el.src = img;
}
me.picture = function() { var ui = document.body.ui; return ui && ui.home && !ME.DATA.remote ? ui.home.iconOf(ME.DATA.id, ownImg()) : ownImg(); };

function menu() { ME.dispatchEvent(new CustomEvent('apps-tile-menu', { bubbles: true })); }

ME.querySelector('.appcard').addEventListener('click', function(e) {
  // The title link navigates on its own (and keeps ctrl/middle-click).
  if (e.target.closest && e.target.closest('a.appcard-open')) return;
  if (e.target.closest && e.target.closest('.maximize-app-icon')) return;
  if (!e.defaultPrevented) {
    if (!ME.DATA.active) me.details();
    else window.location.href = "../" + ME.DATA.id + "/index.html";
  }
});
// ⋯ opens the tile's menu (the kit's card menu); right-click, a long press
// (a touch screen's context menu), Shift+F10 and the menu key are shortcuts
ME.querySelector('.maximize-app-icon').addEventListener('click', function(e) {
  e.preventDefault();
  e.stopPropagation();
  menu();
});
ME.addEventListener('contextmenu', function(e) {
  if (ME.closest('.apps-ghost')) return;
  e.preventDefault();
  // a touch hold is Applications' to judge: a drag, or let go still, the menu
  if (document.body.classList.contains('apps-dragging') || ME.classList.contains('apps-slot')) return;
  if (e.pointerType === 'touch' || (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents)) return;
  menu();
});
ME.addEventListener('keydown', function(e) {
  if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); menu(); }
});

// Details: a drawer on the right (§X.12), a sheet on phones, over the tiles.
// Focus goes back to ⋯ when it closes.
me.details = function(o) {
  o = o || {};
  var ui = document.body.ui;
  var body = document.createElement('div');
  body.className = 'appinfo';
  var d = ui.drawer({ title: ME.DATA.name, body: body, from: ME.querySelector('.maximize-app-icon') });
  if (!d) return;
  d.el.classList.add('apps-details');
  body.drawer = d;
  installControl(body, 'app', 'appinfo', function(api) {
    if (o.changeIcon && api.changeIcon) setTimeout(function() { api.changeIcon(); }, 0);
    if (o.install) { var b = body.querySelector('.app-install-button'); if (b) b.click(); }
  }, ME.DATA);
};
