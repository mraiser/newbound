var me = this;
var ME = document.getElementById(me.UUID);

me.ready = function() {
  var data = ME.DATA;
  var img = data.img.replace("botmanager/asset/", "app/asset/");
  loadImg(img);
  // The tile's keyboard target (WCAG 2.1.1): the title is a link when the
  // tile opens the app, else a button that opens its details, like a click
  // anywhere on the tile does. The name says the state the colour shows.
  var open = document.createElement(data.active ? 'a' : 'button');
  open.className = 'appcard-open';
  open.textContent = data.name;
  if (data.active) open.href = "../" + data.id + "/index.html";
  else {
    open.type = 'button';
    open.setAttribute('aria-label', data.name + (data.remote ? ', available on a connected peer' : ', inactive'));
  }
  ME.querySelector(".card-title").appendChild(open);
  ME.querySelector('.maximize-app-icon').setAttribute('aria-label', 'Details for ' + data.name);
  var card = ME.querySelector(".appcard");
  card.classList.add(data.active ? "active" : "inactive");
  card.classList.add(data.remote ? "remote" : "local");
  card.classList.add("appcard-id-" + data.id);
  me.updateFilters();
};

function loadImg(img) {
  var el = document.createElement('img');
  el.style.display = 'none';
  el.addEventListener('load', function() {
    ME.querySelector(".appcard").style.backgroundImage = "url(" + img + ")";
  });
  el.src = img;
  ME.appendChild(el);
}

// Shown, or out of the gallery (the grid closes the gap): an active app
// always; an inactive one with "Show inactive"; one a peer offers with
// "Show available". A hidden tile is out of the tab order too.
me.updateFilters = function() {
  var on = function(id) { var b = dget(id); return !!b && b.getAttribute('aria-checked') === 'true'; };
  var b = !!ME.DATA.active || (ME.DATA.remote ? on('appfilter-available') : on('appfilter-inactive'));
  ME.hidden = !b;
  ME.inert = !b;
};

ME.querySelector('.appcard').addEventListener('click', function(e) {
  // The title link navigates on its own (and keeps ctrl/middle-click).
  if (e.target.closest && e.target.closest('a.appcard-open')) return;
  if (!e.defaultPrevented) {
    if (!ME.DATA.active) ME.querySelector('.maximize-app-icon').click();
    else window.location.href = "../" + ME.DATA.id + "/index.html";
  }
});

// ⋯ (and a click on a tile that doesn't open an app) opens Details: a drawer
// on the right (§X.12), a sheet on phones. Focus goes back to ⋯ when it closes.
ME.querySelector('.maximize-app-icon').addEventListener('click', function(e) {
  e.preventDefault();
  var ui = document.body.ui;
  var body = document.createElement('div');
  body.className = 'appinfo';
  var d = ui.drawer({ title: ME.DATA.name, body: body, from: this });
  if (!d) return;
  d.el.classList.add('apps-details');
  installControl(body, 'app', 'appinfo', function(api) {}, ME.DATA);
});
