var me = this;
var ME = document.getElementById(me.UUID);

me.ready = function() {
  document.body.api.ui.initProgress(ME);

  var data = ME.DATA;
  // the picture this person sees (Change icon); an app a peer offers gets
  // Change icon once it's installed here
  if (data.remote) { ME.querySelector('.ai-iconrow').remove(); IC.row = null; ME.querySelector('.appinfo-image').src = icOwn(); }
  else icDrawRow();
  ME.querySelector('.appinfo-version').textContent = data.version == null ? '' : String(data.version);
  // an empty author is left out, never "()"
  var who = String(data.authorname || '').trim();
  ME.querySelector('.appinfo-author-name').textContent = who;
  ME.querySelector('.ai-author').hidden = !who;
  // The app's ID, its libraries and its author's ID are technical details:
  // an ⓘ next to the app's name, the drawer's title (§X.13).
  var ui = document.body.ui, head = ME.closest('.nb-drawer') && ME.closest('.nb-drawer').querySelector('.nb-drawer-h h2');
  if (ui && ui.infoButton && head) {
    var det = ui.appDetails(data);
    head.insertAdjacentElement('afterend', ui.infoButton({ name: data.name,
      text: 'This app’s ID, the libraries it’s made of and who made it.', details: det }));
  }
  // X-1: an Available app's record comes from a peer - its desc is text, never markup.
  ME.querySelector('.appinfo-desc').textContent = data.desc == null ? '' : String(data.desc);

  var show = function(sel) { ME.querySelector(sel).style.display = 'inline-flex'; };
  if (data.active) {
    show('.app-deactivate-button');
    show('.app-edit-button');
    show('.app-run-button');
  }
  else if (data.remote) {
    show('.app-install-button');
  }
  else {
    show('.app-edit-button');
    show('.app-activate-button');
    show('.app-uninstall-button');
  }

  installControl(ME.querySelector('.appinfo-api'), 'app', 'api', function(api) {}, ME.DATA);
};


// --- Change icon (DESIGN.md §X.5, Applications home; the Change icon mockup v2) ---
// The Icon row under the picture says whose icon you see, with Change icon
// on its right edge. The picker opens inside this drawer (‹ goes back to
// Details): the apps' own icons, the kit's stock icons, or a picture of your
// own (PNG, JPG, WebP or SVG, up to 1 MB, saved as a 256 px PNG, so nothing
// in it can run). Save says so in a toast with Undo; Back to the original
// sits in the picker's foot. Yours alone, on this Newbound (app.ui's
// ui.home, app.app.set_home); the app's own picture never changes.
var IC = { row: ME.querySelector('.ai-iconrow'), pick: null, file: null, view: null };
function icUi() { return document.body.ui; }
function icOwn() { return String(ME.DATA.img || '').replace('botmanager/asset/', 'app/asset/'); }
function icMine() { var h = icUi().home.now(); return (h.icons || {})[ME.DATA.id] || null; }
function icSrc(v) {
  if (!v || v === 'n:' + ME.DATA.id) return icOwn();
  if (v === 'file') return IC.file;
  var ui = icUi();
  var keep = ui.home.now();
  // a value not saved yet: what it would show
  if (/^data:/.test(v)) return v;
  if (/^s:/.test(v)) return '../app/asset/app/icons/stock/' + v.slice(2) + '.svg';
  var a = IC.apps && IC.apps[v.slice(2)];
  return a && a.img ? String(a.img).replace('botmanager/asset/', 'app/asset/') : icOwn();
}
function icDrawRow() {
  if (!IC.row) return;
  var mine = icMine();
  IC.row.querySelector('.ai-icon-help').textContent = mine ? 'Your own. Only you see it.' : 'Newbound’s. Pick your own if you like.';
  ME.querySelector('.appinfo-image').src = icUi().home.iconOf(ME.DATA.id, icOwn());
  ME.querySelector('.appinfo-image').classList.toggle('ai-own', /^data:/.test(icUi().home.iconOf(ME.DATA.id, '')));
}
function icEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function icDrawer() { return ME.drawer || (ME.closest('.nb-drawer') && { el: ME.closest('.nb-drawer') }); }

me.changeIcon = function() {
  var ui = icUi(), d = icDrawer();
  if (!d || IC.view) return;
  var el = d.el, h2 = el.querySelector('.nb-drawer-h h2'), head = el.querySelector('.nb-drawer-h');
  var mine = icMine();
  IC.pick = null;
  IC.file = null;
  var view = document.createElement('div');
  view.className = 'ai-pk';
  IC.view = view;
  // the header: ‹ back to Details, "Change icon", ✕
  var back = document.createElement('button');
  back.type = 'button';
  back.className = 'nb-ib ai-back';
  back.setAttribute('aria-label', 'Back to ' + ME.DATA.name);
  back.title = 'Back';
  back.innerHTML = '<img src="../app/asset/app/icons/ui/dark/arrow-left.svg" alt="">';
  head.insertBefore(back, h2);
  var title = h2.textContent;
  h2.textContent = 'Change icon';
  var info = head.querySelector('.nb-info');
  if (info) info.hidden = true;
  ME.hidden = true;
  var stock = ui.home.stock();
  view.innerHTML = '<div class="ai-ba"><div class="ai-one"><img class="ai-now" alt=""><p>Now</p></div><span class="ai-arr" aria-hidden="true">→</span>'
    + '<div class="ai-one"><div class="ai-empty"></div><img class="ai-new" alt="" hidden><p>New</p></div></div>'
    + '<p class="ai-where">Only for you, wherever you sign in to this Newbound. Others see Newbound’s icon. Shows in Applications, search and Alerts.</p>'
    + '<h3 class="nb-mlabel ai-psec">Newbound apps</h3><div class="ai-lib ai-lib-apps" role="group" aria-label="Newbound apps"></div>'
    + '<h3 class="nb-mlabel ai-psec">More icons</h3><div class="ai-lib" role="group" aria-label="More icons">'
    + stock.map(function(s) { return '<button type="button" data-pick="s:' + s.id + '" aria-pressed="false" aria-label="' + icEsc(s.name) + '" title="' + icEsc(s.name) + '"><img src="' + icEsc(s.src) + '" alt=""></button>'; }).join('')
    + '</div><h3 class="nb-mlabel ai-psec">Your own</h3><div class="ai-ownpk"><button type="button" class="nb-btn secondary ai-choose"><img src="../app/asset/app/icons/ui/dark/upload.svg" alt="">Choose a file…</button></div>'
    + '<input type="file" class="ai-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" hidden>'
    + '<p class="ai-hint" id="' + me.UUID + '-hint">PNG, JPG, WebP or SVG, up to 1 MB. Square works best.</p><p class="ai-perr" role="alert" hidden></p>';
  var body = el.querySelector('.nb-drawer-b');
  body.appendChild(view);
  view.querySelector('.ai-choose').setAttribute('aria-describedby', me.UUID + '-hint');
  // the foot: Back to the original (when yours), Cancel, Save
  var foot = document.createElement('div');
  foot.className = 'nb-foot ai-pkfoot';
  foot.innerHTML = (mine ? '<button type="button" class="nb-btn quiet ai-reset">Back to the original</button>' : '')
    + '<button type="button" class="nb-btn secondary ai-cancel">Cancel</button><button type="button" class="nb-btn main ai-save" disabled>Save</button>';
  el.appendChild(foot);
  view.querySelector('.ai-now').src = ui.home.iconOf(ME.DATA.id, icOwn());
  view.querySelector('.ai-now').classList.toggle('ai-own', /^data:/.test(view.querySelector('.ai-now').src));
  // the apps' own icons: installed here (active or not)
  ui.home.apps(function(apps) {
    IC.apps = apps;
    var box = view.querySelector('.ai-lib-apps');
    Object.keys(apps).map(function(k) { return apps[k]; }).filter(function(a) { return a.img; })
      .sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); })
      .forEach(function(a) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-pick', 'n:' + a.id);
        b.setAttribute('aria-pressed', 'false');
        var label = a.name + (a.id === ME.DATA.id ? ' (its own icon)' : '');
        b.setAttribute('aria-label', label);
        b.title = label;
        b.innerHTML = '<img src="' + icEsc(String(a.img).replace('botmanager/asset/', 'app/asset/')) + '" alt="">';
        box.appendChild(b);
      });
    mark();
  });
  function mark() {
    view.querySelectorAll('[data-pick]').forEach(function(b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pick') === IC.pick)); });
    var nw = view.querySelector('.ai-new'), empty = view.querySelector('.ai-empty');
    nw.hidden = !IC.pick;
    empty.hidden = !!IC.pick;
    if (IC.pick) { nw.src = icSrc(IC.pick); nw.classList.toggle('ai-own', IC.pick === 'file'); }
    var cur = mine || 'n:' + ME.DATA.id;
    foot.querySelector('.ai-save').disabled = !IC.pick || IC.pick === cur || (IC.pick === 'n:' + ME.DATA.id && !mine);
  }
  function perr(msg) { var p = view.querySelector('.ai-perr'); p.textContent = msg || ''; p.hidden = !msg; view.querySelector('.ai-hint').hidden = !!msg; }
  view.addEventListener('click', function(e) {
    var b = e.target.closest('[data-pick]');
    if (b) { IC.pick = b.getAttribute('data-pick'); perr(''); mark(); return; }
    if (e.target.closest('.ai-choose')) view.querySelector('.ai-file').click();
    if (e.target.closest('.ai-rmfile')) { IC.file = null; if (IC.pick === 'file') IC.pick = null; drawFile(); mark(); }
  });
  function drawFile(name, w, hgt, size) {
    var box = view.querySelector('.ai-ownpk');
    if (!IC.file) { box.innerHTML = '<button type="button" class="nb-btn secondary ai-choose"><img src="../app/asset/app/icons/ui/dark/upload.svg" alt="">Choose a file…</button>'; return; }
    box.innerHTML = '<button type="button" class="ai-fileb" data-pick="file" aria-pressed="false"><img src="' + IC.file + '" alt=""><span class="ai-fw">' + icEsc(name)
      + '<span class="ai-fs">' + w + ' × ' + hgt + ', ' + Math.max(1, Math.round(size / 1024)) + ' KB</span></span></button><button type="button" class="nb-btn quiet ai-rmfile">Remove</button>';
  }
  // a file: a picture under 1 MB, drawn into a 256 px square (cropped to the
  // middle) and kept as a PNG
  view.querySelector('.ai-file').addEventListener('change', function(e) {
    var f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) && !/\.(png|jpe?g|webp|svg)$/i.test(f.name)) { perr(f.name + ' isn’t a picture. Pick a PNG, JPG, WebP or SVG.'); return; }
    if (f.size > 1048576) { perr(f.name + ' is ' + (f.size / 1048576).toFixed(1) + ' MB. Pick one under 1 MB.'); return; }
    var url = URL.createObjectURL(f), im = new Image();
    im.onload = function() {
      var w = im.naturalWidth || 256, hh = im.naturalHeight || 256, s = Math.min(w, hh);
      var c = document.createElement('canvas');
      c.width = c.height = 256;
      try {
        c.getContext('2d').drawImage(im, (w - s) / 2, (hh - s) / 2, s, s, 0, 0, 256, 256);
        IC.file = c.toDataURL('image/png');
      } catch (x) { IC.file = null; }
      URL.revokeObjectURL(url);
      if (!IC.file) { perr('Couldn’t read ' + f.name + ' as a picture. Pick another one.'); return; }
      perr('');
      IC.pick = 'file';
      drawFile(f.name, w, hh, f.size);
      mark();
    };
    im.onerror = function() { URL.revokeObjectURL(url); perr('Couldn’t read ' + f.name + ' as a picture. Pick another one.'); };
    im.src = url;
  });
  function close() {
    view.remove();
    foot.remove();
    back.remove();
    h2.textContent = title;
    if (info) info.hidden = false;
    ME.hidden = false;
    IC.view = null;
    icDrawRow();
    var c = ME.querySelector('.ai-change');
    if (c) c.focus();
    el.removeEventListener('keydown', esc, true);
  }
  function save(v) {
    var was = mine;
    ui.home.save('icon', { app: ME.DATA.id, icon: v }, function(r) {
      if (r.status != 'ok') { perr('Couldn’t save it: ' + (r.msg || 'no reply')); return; }
      close();
      ui.toast(v ? ME.DATA.name + ' has your icon now. Only you see it.' : ME.DATA.name + ' shows Newbound’s icon again.', { action: 'Undo', onAction: function() {
        ui.home.save('icon', { app: ME.DATA.id, icon: was }, function() { icDrawRow(); });
      } });
    });
  }
  foot.querySelector('.ai-save').addEventListener('click', function() {
    if (!IC.pick) return;
    save(IC.pick === 'n:' + ME.DATA.id ? null : IC.pick === 'file' ? IC.file : IC.pick);
  });
  foot.querySelector('.ai-cancel').addEventListener('click', close);
  var rs = foot.querySelector('.ai-reset');
  if (rs) rs.addEventListener('click', function() { save(null); });
  back.addEventListener('click', close);
  // Escape goes back to Details first, not out of the drawer
  function esc(e) { if (e.key === 'Escape' && IC.view) { e.preventDefault(); e.stopPropagation(); close(); } }
  el.addEventListener('keydown', esc, true);
  var first = view.querySelector('[data-pick]') || back;
  back.focus();
};
if (IC.row) {
  IC.row.querySelector('.ai-change').addEventListener('click', function() { me.changeIcon(); });
  document.addEventListener('nb-home', function() { if (ME.isConnected) icDrawRow(); });
}

ME.querySelector('.app-run-button').addEventListener('click', function() {
  window.location.href = "../" + ME.DATA.id + "/index.html";
});

ME.querySelector('.app-edit-button').addEventListener('click', function() {
  // The app's control on its page in Development (ui.appEditHref, the same
  // place This app's Edit in Development goes).
  window.location.href = document.body.ui.appEditHref(ME.DATA);
});

// Install an Available app: fetch each of its libraries this device lacks
// from the peer that offered it (dev.install_lib, which also sets up the
// app). A library that is already here is never downloaded again - that
// would replace it (and unlink a repo-linked one) with the peer's copy -
// so for those only the app the library bundles is set up
// (dev.materialize_apps). Any failure stops the run and says why.
ME.querySelector('.app-install-button').addEventListener('click', function() {
  var progress = ME.querySelector('.installprogress');
  var info = ME.querySelector('.prog-info-text');
  function say(text, bad) {
    info.textContent = text;
    info.classList.toggle('ai-bad', !!bad);
  }
  function fail(msg) {
    progress.setProgress(0);
    say('Could not install ' + ME.DATA.name + ': ' + (msg || 'unknown error'), true);
    ME.querySelector('.appactions').style.display = '';
  }
  // A command that panics still answers status 'ok', with its error in
  // data: {status: 'err', msg}. Either form is a failure.
  function problem(result) {
    if (result.status != 'ok') return result.msg || 'unknown error';
    if (result.data && result.data.status == 'err') return result.data.msg || 'unknown error';
    return null;
  }
  say('Installing ' + ME.DATA.name);
  progress.setProgress('indeterminate');
  ME.querySelector('.appactions').style.display = 'none';
  ME.querySelector('.prog-info').style.display = 'block';
  json('../app/libs', null, function(result) {
    if (problem(result)) { fail(problem(result)); return; }
    var mylibs = result.data;
    var libs = ME.DATA.libraries.split(",").map(function(s) { return s.trim(); }).filter(Boolean);
    var peer = ME.DATA.peers && ME.DATA.peers[0];
    var n = libs.length;
    var done = 0;
    var restart = false;
    function popNext() {
      if (libs.length == 0) { finish(); return; }
      var lib = libs.pop();
      progress.setProgress((done++ * 100) / n);
      if (getByProperty(mylibs, 'id', lib)) {
        say('Setting up library ' + lib);
        json('../dev/materialize_apps', 'lib=' + encodeURIComponent(lib), function(result) {
          if (problem(result)) fail(problem(result));
          else popNext();
        });
      }
      else if (!peer) fail('no connected peer offers library ' + lib);
      else {
        say('Installing library ' + lib + ' v' + ME.DATA.version);
        json('../dev/install_lib', 'lib=' + encodeURIComponent(lib) + '&uuid=' + encodeURIComponent(peer), function(result) {
          if (problem(result)) fail(problem(result));
          else {
            if (result.data === true) restart = true;
            popNext();
          }
        });
      }
    }
    // Done only when the app now lists as local; otherwise its libraries
    // are here but none of them carries the app, and reloading would just
    // show it as Available again.
    function finish() {
      json('../app/apps', null, function(result) {
        if (problem(result)) { fail(problem(result)); return; }
        if (!getByProperty(result.data, 'id', ME.DATA.id)) {
          fail('its libraries are on this device, but none of them carries the app');
          return;
        }
        progress.setProgress(100);
        if (restart) say(ME.DATA.name + ' is installed. Restart Newbound to load its new code, then turn it on.');
        else window.location.href = window.location.href;
      });
    }
    popNext();
  });
});

// Turn on and Turn off say what went wrong on a line under the buttons.
function aiErr(msg) {
  var e = ME.querySelector('.ai-err');
  e.textContent = msg ? 'Couldn’t change ' + ME.DATA.name + ': ' + msg : '';
  e.hidden = !msg;
}

// Uninstall deletes the app from this device, so it asks first: an inline
// box where you type the app's ID (the same pattern as Reinstall in
// Settings; no browser confirm()). Its libraries stay.
var unBtn = ME.querySelector('.app-uninstall-button');
var unBox = ME.querySelector('.ai-un-confirm');
var unName = ME.querySelector('.ai-un-name');
var unGo = ME.querySelector('.ai-un-go');
var unCancel = ME.querySelector('.ai-un-cancel');
var unErr = ME.querySelector('.ai-un-err');
var unBusy = false;
var unUid = me.UUID + '-un';
unName.id = unUid + '-name';
unErr.id = unUid + '-err';
unBox.querySelector('.ai-un-msg').id = unUid + '-msg';
unBtn.setAttribute('aria-controls', unUid + '-box');
unBox.id = unUid + '-box';
unName.setAttribute('aria-labelledby', unUid + '-msg');
unName.setAttribute('aria-describedby', unUid + '-err');

function unMatch() { return unName.value === ME.DATA.id; }
function unUpdate() { unGo.disabled = unBusy || !unMatch(); unCancel.disabled = unBusy; unName.disabled = unBusy; }
function unError(msg) { unErr.textContent = msg || ''; unErr.hidden = !msg; }
function unOpen() {
  unBox.querySelectorAll('.ai-un-want').forEach(function(el) { el.textContent = ME.DATA.id; });
  if (unBox.hidden) { unName.value = ''; unError(''); }
  unBox.hidden = false;
  unBtn.setAttribute('aria-expanded', 'true');
  unUpdate();
  unName.focus();
}
function unClose() {
  if (unBusy) return;
  unBox.hidden = true;
  unName.value = '';
  unError('');
  unBtn.setAttribute('aria-expanded', 'false');
  unUpdate();
  unBtn.focus();
}
function unRun() {
  if (unBusy || !unMatch()) return;
  unBusy = true;
  unError('');
  unUpdate();
  json('../app/uninstall', 'app=' + encodeURIComponent(ME.DATA.id), function(result) {
    if (result && result.status == 'ok') {
      window.location.href = window.location.href;
      return;
    }
    unBusy = false;
    unUpdate();
    unError('Could not uninstall ' + ME.DATA.id + ': ' + ((result && result.msg) || 'unknown error'));
    unName.focus();
  });
}
unBtn.addEventListener('click', unOpen);
unName.addEventListener('input', function() { unError(''); unUpdate(); });
unCancel.addEventListener('click', unClose);
unGo.addEventListener('click', unRun);
// Enter in the field uninstalls only when the ID matches. Escape inside the
// box closes the box, not the Details drawer (the key stops here); a second
// Escape then closes Details as before.
unBox.addEventListener('keydown', function(e) {
  if (e.isComposing) return;
  if (e.key == 'Escape') { e.preventDefault(); e.stopPropagation(); unClose(); }
  else if (e.key == 'Enter' && e.target === unName) { e.preventDefault(); unRun(); }
});

ME.querySelector('.app-activate-button').addEventListener('click', function() {
  json('../app/settings', 'settings={}', function(result) {
    if (result.status != 'ok') aiErr(result.msg);
    else {
      let applist = result.data.apps;
      if (applist != '') applist += ',';
      applist += ME.DATA.id;
      var d = {
        apps: applist
      };
      json('../app/settings', 'settings=' + encodeURIComponent(JSON.stringify(d)), function(result) {
        if (result.status != 'ok') aiErr(result.msg);
        else {
          var loc = window.location.href;
          window.location.href = loc;
        }
      });
    }
  });
});

ME.querySelector('.app-deactivate-button').addEventListener('click', function() {
  // the same Turn off as This app's (ui.appTurnOff)
  document.body.ui.appTurnOff(ME.DATA.id, function(msg) {
    if (msg) aiErr(msg);
    else window.location.href = window.location.href;
  });
});
