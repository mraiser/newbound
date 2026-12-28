var me = this;
var ME = document.getElementById(me.UUID);

me.ready = function() {
  document.body.api.ui.initProgress(ME);

  var data = ME.DATA;
  var url = getComputedStyle(document.querySelector(".appcard-id-" + data.id)).backgroundImage;
  url = url.substring(5, url.length - 2);
  ME.querySelector('.appinfo-image').src = url;
  ME.querySelector('.appinfo-version').textContent = data.version == null ? '' : String(data.version);
  // an empty author is left out, never "()"
  var who = String(data.authorname || '').trim();
  ME.querySelector('.appinfo-author-name').textContent = who;
  ME.querySelector('.ai-author').hidden = !who;
  // The app's ID, its libraries and its author's ID are technical details:
  // an ⓘ next to the app's name, the drawer's title (§X.13).
  var ui = document.body.ui, head = ME.closest('.nb-drawer') && ME.closest('.nb-drawer').querySelector('.nb-drawer-h h2');
  if (ui && ui.infoButton && head) {
    var det = [{ title: 'App ID', value: String(data.id) }, { title: 'Libraries', value: String(data.libraries || '') }];
    if (data.author) det.push({ title: 'Author ID', value: String(data.author) });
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

ME.querySelector('.app-run-button').addEventListener('click', function() {
  window.location.href = "../" + ME.DATA.id + "/index.html";
});

ME.querySelector('.app-edit-button').addEventListener('click', function() {
  // The app's control in the Development workbench (editcontrol.html is gone).
  window.location.href = "../dev/index.html#/bench/" + encodeURIComponent(ME.DATA.ctldb) + "/" + encodeURIComponent(ME.DATA.ctlid);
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
  json('../app/settings', 'settings={}', function(result) {
    if (result.status != 'ok') aiErr(result.msg);
    else {
      var applist = result.data.apps;
      var a = applist.split(",");
      var x = a.indexOf(ME.DATA.id);
      if (x != -1) {
        a.splice(x, 1);
        applist = '';
        for (var i in a) {
          if (applist != '') applist += ',';
          applist += a[i];
        }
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
    }
  });
});
