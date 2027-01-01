var me = this;
var ME = document.getElementById(me.UUID);
// F7: the panel root carries the css scope — .hudpanel hides every .adminonly
// until the remote current_user check earns .isadmin. The host element is
// REUSED across mounts (installControl swaps innerHTML only), so a previous
// peer's verdict must not linger: drop isadmin until this mount earns it.
ME.classList.add('hudpanel');
ME.classList.remove('isadmin');

function animateTo(el, props, ms, cb) {
  var done = function() { for (var k in props) el.style[k] = props[k]; if (cb) cb(); };
  try {
    var anim = el.animate([props], { duration: ms, easing: 'ease' });
    anim.onfinish = done;
  } catch (x) { done(); }
}

function kit(){ return document.body.api && document.body.api.ui; }

// Add control's parts (.add-control-b) move into the kit's popover while it
// is open and back to .add-control-park when it closes, so a lookup under
// ME alone finds nothing while it's open: look in the open popover first.
function addRoot(){ return (me.addPop && me.addPop.body && me.addPop.body.querySelector('.add-control-b')) || ME; }
function addPart(sel){ return addRoot().querySelector(sel); }

// A question before an act (the old confirm()): the kit's dialog, its text
// escaped (peer names are peer-reported, F3). yes() runs only on OK.
function ask(title, text, ok, yes){
  var ui = kit();
  if (!ui || !ui.confirm) { if (confirm(text)) yes(); return; }
  ui.confirm({ title: ui.escHTML(title), text: ui.escHTML(text), ok: ui.escHTML(ok), cb: function(go){ if (go) yes(); } });
}

// Stay connected is the kit's switch (§X.11), a button with aria-checked;
// .checked and a change event keep the code below as it was for a checkbox.
(function(){
  var sw = ME.querySelector('#keepalive');
  if (!sw || 'checked' in sw) return;
  Object.defineProperty(sw, 'checked', {
    get: function(){ return sw.getAttribute('aria-checked') == 'true'; },
    set: function(v){ sw.setAttribute('aria-checked', v ? 'true' : 'false'); }
  });
  sw.addEventListener('click', function(){
    sw.checked = !sw.checked;
    sw.dispatchEvent(new Event('change'));
  });
})();

me.refresh = function(){
  installControl('#headsupdisplay', 'peer', 'headsup', function(api){}, ME.DATA);
};

me.ready = function(){
  // liveness sentinel: a re-mount swaps the panel's innerHTML, so a stale
  // me.update / crate poll sees a different node here and stops
  me.check = ME.querySelector('.hud_uuid');
  me.update();
  // D9: initNavbar(ME) is gone — the kit's handler selects tab content BY
  // CLASS over the WHOLE subtree (removes 'selected' from every
  // .tab-content in el, adds it to every .<data-id>), so with the panel
  // it reached the tiles' own tab contents. The panel binds its own two
  // tabs below and never touches anything under .hudapps.
  initCrates();
  pollCipher();

  // ⋯ (§X.12): the kit's menu at the button's end. Add control is for
  // admins on the peer (.isadmin), and goes dark when the dashboard
  // couldn't be read (F11).
  ME.querySelector('.morebutton').addEventListener('click', function(){
    var btn = this, ui = kit();
    if (!ui || !ui.rowMenu) return;
    var items = [{ label: 'Refresh', onClick: function(){ me.refresh(); } }];
    if (ME.classList.contains('isadmin') && !me.addControlOff) items.push({ label: 'Add control…', onClick: function(){ openAddControl(btn); } });
    ui.rowMenu(btn, items);
  });

  // D9 + 1b: the panel's own tab switcher and tab memory. The tabs carry
  // ids no tile would use (hudtab-info/hudtab-dash), the switcher toggles
  // only the panel's two DIRECT tab contents (:scope >), and the pick is
  // remembered per peer ON THE HOST element — every refresh swaps the
  // mount's innerHTML but the host div stays, so buildControls can put
  // the user back on the tab they chose. Arrow keys move between them.
  var hudtabs = [].slice.call(ME.querySelectorAll('.hudtabs [role=tab]'));
  function pickTab(t, focus){
    var which = t.dataset.id;
    hudtabs.forEach(function(x){
      x.setAttribute('aria-selected', x === t ? 'true' : 'false');
      x.tabIndex = x === t ? 0 : -1;
    });
    ME.querySelectorAll(':scope > .tab-content').forEach(function(c){
      c.classList.toggle('selected', c.classList.contains(which));
    });
    if (focus) t.focus();
  }
  hudtabs.forEach(function(t){
    t.addEventListener('click', function(){
      pickTab(t);
      ME.lastTab = t.dataset.id;
      ME.lastTabPeer = ME.DATA.id;
    });
    t.addEventListener('keydown', function(e){
      var i = hudtabs.indexOf(t), n = -1;
      if (e.key == 'ArrowRight' || e.key == 'ArrowLeft') n = (i + 1) % hudtabs.length;
      else if (e.key == 'Home') n = 0;
      else if (e.key == 'End') n = hudtabs.length - 1;
      if (n < 0) return;
      e.preventDefault();
      hudtabs[n].click();
      hudtabs[n].focus();
    });
  });

  var uuid = ME.DATA.id;
  // this device's own list may not have landed yet (a panel opened from
  // its address, #peer=, races peer.peer's first read): read it first
  function withLocal(cb){
    if (document.body.locallibraries) { cb(); return; }
    json('../app/libs', null, function(r){
      if (r && r.status == 'ok' && r.data) document.body.locallibraries = r.data;
      cb();
    });
  }
  withLocal(function(){ json('../peer/remote/'+uuid+'/app/libs', null, function(result){
    if (result.data && document.body.locallibraries) {
      var el = ME.querySelector('.upgradelist');
      // U2: a chip's final form depends on whether THIS machine holds a
      // package for the lib — collect the version-gap pairs, resolve each
      // against peer.peer's shared reader (document.body.peerPackage), then
      // render. When the reader isn't published (the panel mounted outside
      // the peer page) every lib stays "unknown, allow": the panel is
      // usable on its own, exactly as before.
      var pairs = [];
      for (var i in result.data) {
        var theirlib = result.data[i];
        var mylib = getByProperty(document.body.locallibraries, 'id', theirlib.id);
        if (mylib) {
          // F12: the old author gate (if (true) //...) stays off on purpose —
          // a mismatch marks the chip below instead of hiding it.
          if (mylib.version > theirlib.version) pairs.push({ mylib: mylib, theirlib: theirlib });
        }
      }
      var rows = new Array(pairs.length);
      var waitPkg = pairs.length;
      var mk = document.body.peerUpdateRow;
      function render(){
        if (!rows.length) return;
        ME.querySelector('.availableupgrades').classList.remove('hideme');
        ME.querySelector('.hudup-n').textContent = rows.length;
        rows.forEach(function(r){ el.appendChild(r); });
        countUpdates();
      }
      if (waitPkg > 0) pairs.forEach(function(pr, idx){
        function built(pkg, known){
          rows[idx] = mk ? mk(pr, pkg, { peerName: ME.DATA.name || 'this peer', onChange: countUpdates, unknownPkg: !known })
                         : plainRow(pr);
          if (--waitPkg == 0) render();
        }
        if (document.body.peerPackage) document.body.peerPackage(pr.mylib.id, function(pkg){ built(pkg, true); });
        else built(null, false);
      });
    }
  }); });

  json('../peer/remote/'+ME.DATA.id+'/security/current_user', null, function(result){
    if (result.status == "ok") {
      ME.querySelector('.rp-key').textContent = result.data.groups;
      // F7: one class on the panel root shows EVERY .adminonly element
      // (menu items and the Platform block), not just the first one found.
      if (result.data.groups.indexOf('admin') != -1) ME.classList.add('isadmin');
    }
    // 7.4: 'unknown' is plainer than 'n/a' and matches the — convention
    else ME.querySelector('.rp-key').textContent = 'unknown';
  });

  json('../security/users', null, function(result){
    // A peer that is not (or is no longer) a local user has no record here,
    // and an unauthorized call carries no data at all. Neither is a reason to
    // throw: the exception used to abort this callback and leave the rest of
    // the panel's fields unfilled.
    var u = (result.data || {})[ME.DATA.id];
    var g = u && u.groups && u.groups[0] ? u.groups : 'anonymous';
    ME.querySelector('.rp-lock').textContent = g;
  });

  json('../peer/remote/'+ME.DATA.id+'/app/read', "lib=runtime&id=controls_shared", function(result){
    if (result.status == 'ok'){
      me.data = result.data;
      buildControls();
    }
    else if (result.msg == 'NOT FOUND'){
      // 6b (Marc): 'NOT FOUND' is the default state — this peer has never
      // shared a control — not an error. Render it through buildControls
      // like any other empty list, so both empty cases show the same note
      // and open on the same tab. F11: Add Control stays enabled.
      me.data = { "list": [] };
      buildControls();
    }
    else {
      // F16: failures show the shared wording (errText), as text (F3).
      ME.querySelector('.hudapps').textContent = errText(result);
      me.data = { "list": [] };
      // F11: a failed read makes adding unsafe (a write would replace a
      // list we never saw), so the menu item goes dark with the reason.
      disableAddControl(errText(result));
      // D5: same reason — no edit can be checked against a list we can't read
      var eb = ME.querySelector('.hudeditbutton');
      eb.disabled = true;
      eb.title = 'Editing is unavailable: ' + errText(result);
    }
  });
  // The Add Control list. Tiles declare themselves with a `tile` facet and
  // the peer derives its list from its store (peer.peer.tiles). A peer on an
  // older Peers app has no such command: fall back to the runtime record
  // controls_available it still keeps (also when nothing answers in 8 s).
  // Both answers have the same shape: {"lib:ctl": {title, type, big, ...}}.
  var availableDone = false;
  function availableFallback(){
    if (availableDone) return;
    availableDone = true;
    json('../peer/remote/'+ME.DATA.id+'/app/read', "lib=runtime&id=controls_available", gotAvailable);
  }
  json('../peer/remote/'+ME.DATA.id+'/peer/tiles', null, function(result){
    if (availableDone) return;
    if (result && result.status == 'ok' && result.data && typeof result.data == 'object' && result.data.status != 'err') {
      availableDone = true;
      gotAvailable(result);
    }
    else availableFallback();
  });
  setTimeout(availableFallback, 8000);

  function gotAvailable(result){
    var el = addPart('.add-control-available');
    if (result.status != 'ok'){
      // F16: the shared wording (errText), as text (F3)
      el.textContent = errText(result);
    }
    else {
      me.available = result.data;
      // F3: control titles come from the remote peer — build the rows with
      // DOM calls and textContent, never innerHTML.
      var tbl = document.createElement('table');
      tbl.className = 'tablelist';
      for (i in result.data) {
        var rdi = result.data[i];
        if (rdi.title) {
          var tr = document.createElement('tr');
          var td = document.createElement('td');
          td.className = 'add-ctl-item';
          td.dataset.id = i;
          td.dataset.type = rdi.type;
          // D6: the title on the left, the "Added" mark on the right (shown
          // by markAdded when the type is already on the dashboard). The ✓
          // is the kit's check icon — text glyphs render as boxes in some
          // fonts (the edit bar's arrows did).
          var row = document.createElement('div');
          row.className = 'add-ctl-row';
          var name = document.createElement('span');
          name.className = 'add-ctl-title';
          name.textContent = rdi.title;
          // a tile facet may say what the tile shows: hover text (F3: attribute, not markup)
          if (rdi.desc) name.title = String(rdi.desc);
          var added = document.createElement('span');
          added.className = 'add-ctl-added';
          added.textContent = 'Added';
          var ok = document.createElement('img');
          ok.src = '../app/asset/app/icons/ui/dark/check.svg';
          ok.alt = '';
          added.appendChild(ok);
          row.appendChild(name);
          row.appendChild(added);
          td.appendChild(row);
          tr.appendChild(td);
          tbl.appendChild(tr);
        }
      }
      if (tbl.rows.length == 0) el.textContent = 'No controls on this device can go on a dashboard.';
      else { el.innerHTML = ''; el.appendChild(tbl); }
      markAdded(me.data && me.data.list);
      el.querySelectorAll('.add-ctl-item').forEach(function(item){
        document.body.api.ui.pressable(item);
        item.addEventListener('click', function(){
          // D6: a control already on the dashboard can't be picked
          if (this.classList.contains('added')) return;
          var d = me.available[this.dataset.id];
          // F11: never write over a list we haven't just seen — a stale or
          // empty me.data would replace the peer's real dashboard. Re-read
          // controls_shared NOW and push onto the fresh list. 'NOT FOUND'
          // means the peer has never shared a control (start empty); any
          // other failure writes nothing and says why in the popup.
          var errEl = addPart('.add-control-error');
          errEl.textContent = '';
          json('../peer/remote/'+ME.DATA.id+'/app/read', "lib=runtime&id=controls_shared", function(rr){
            var fresh;
            if (rr.status == 'ok') fresh = rr.data && rr.data.list ? rr.data : { "list": [] };
            else if (rr.msg == 'NOT FOUND') fresh = { "list": [] };
            else { errEl.textContent = errText(rr); return; }
            // D6: the fresh list decides — if the type is already there
            // (added meanwhile, or the marks were stale), write nothing,
            // say so, and show the peer's real dashboard. Lists that
            // already hold duplicates are left alone; D5's ✕ removes them.
            if (fresh.list.some(function(c){ return c && c.type == d.type; })) {
              me.data = fresh;
              buildControls();
              errEl.textContent = (d.title || d.type) + ' is already on the dashboard.';
              return;
            }
            fresh.list.push(d);
            json('../peer/remote/'+ME.DATA.id+'/app/write', "lib=runtime&id=controls_shared&readers=[]&writers=[]&data="+encodeURIComponent(JSON.stringify(fresh)), function(result){
              if (result.status != 'ok') { errEl.textContent = errText(result); return; }
              me.data = fresh;
              me.refresh();
              closeAddControl();
            });
          });
        });
      });
    }
  }
};

function buildControls(){
  // 1b: the old lookup was document-wide (document.querySelector), so it
  // could click a navbar-tab2 belonging to some other control on the page.
  // Scope it to the panel. And only jump to Dashboard when the user hasn't
  // picked a tab for THIS peer: the host element survives re-mounts (see
  // the F7 note at the top), so the pick recorded on it by the navbar
  // listener in me.ready outlives a refresh — Refresh no longer yanks an
  // Info reader back to Dashboard.
  var want = (ME.lastTabPeer == ME.DATA.id && ME.lastTab) ? ME.lastTab : 'hudtab-dash';
  // D9: a host element from before the rename may still carry tab1/tab2 —
  // map the old stored ids onto the new ones.
  if (want == 'tab1') want = 'hudtab-info';
  if (want == 'tab2') want = 'hudtab-dash';
  var tab = ME.querySelector('.hudtabs [role=tab][data-id="' + want + '"]');
  if (tab) tab.click();

  var data = me.data;
  var wrap = ME.querySelector('.hudapps');
  wrap.innerHTML = '';

  // 6b (Marc): an empty dashboard is the default state, not an error — say
  // so instead of leaving the tab blank. The peer's name is peer-reported:
  // textContent, never innerHTML (F3). The hint only helps someone who can
  // use the menu, so it carries .adminonly and F7's .isadmin rule decides
  // whether it shows.
  var list = data && data.list ? data.list : [];
  markAdded(list);
  if (list.length == 0){
    var note = document.createElement('div');
    note.className = 'hudapps-empty';
    note.textContent = (ME.DATA.name || 'This peer') + " hasn't shared any controls yet.";
    var hint = document.createElement('div');
    hint.className = 'adminonly';
    hint.textContent = 'Add one with ⋯ → Add control.';
    note.appendChild(hint);
    wrap.appendChild(note);
    return;
  }

  for (var i in data.list){
    var ctl = data.list[i];
    var id = ctl.type;
    var j = id.indexOf(':');
    var db = j == -1 ? 'newboundpowerstrip' : id.substring(0,j);
    id = j == -1 ? id : id.substring(j+1);
    j = db.indexOf(':');
    var d = j != -1 && db.substring(j+1,1) == '{' ? JSON.parse(db.substring(j+1)) : ctl;
    db = j == -1 ? db : db.substring(0,j);
    var claz = !ctl.big ? 'iconmode' : 'big';

    // D5: the tile's slot (el) sits in a wrapper that is the flex item and
    // the positioned box for the edit overlay — installControl replaces
    // el's children, so the overlay can't live inside el. The wrapper
    // records the tile's index and type, which edit writes check against
    // the fresh list.
    var tw = document.createElement('div');
    tw.className = 'hudtilewrap ' + claz;
    tw.dataset.index = i;
    tw.dataset.type = ctl.type;
    var el = document.createElement('div');
    // D4: .hudtile carries the dashboard layout (css); big/iconmode stay
    // for any control that reads its slot's mode.
    el.className = 'inline hudtile ' + claz;
    tw.appendChild(el);
    wrap.appendChild(tw);
    d.peer = ME.DATA.id;
    installControl(el, db, id, function(api){}, d);
  }
  decorateTiles();
}

// D6: a control already on the dashboard is greyed in Add Control, marked
// "Added", not clickable (the click handler checks .added) and
// aria-disabled. Matched by type; a list with duplicates just marks once.
function markAdded(list){
  var on = {};
  (list || []).forEach(function(c){ if (c && c.type) on[c.type] = true; });
  addRoot().querySelectorAll('.add-control-available .add-ctl-item').forEach(function(td){
    var added = on[td.dataset.type] === true;
    td.classList.toggle('added', added);
    td.setAttribute('aria-disabled', added ? 'true' : 'false');
    if (added) td.title = 'Already on the dashboard';
    else td.removeAttribute('title');
  });
}

// D6: the list re-checks each time it opens — the dashboard may have
// changed since the panel loaded (another viewer, another tab). Mark from
// what we have at once, then from a fresh read; a failed read keeps the
// marks we had (the write path re-reads and refuses anyway).
function openAddControl(from){
  var ui = kit();
  if (!ui || !ui.pop) return;
  var body = ME.querySelector('.add-control-b');
  ME.querySelector('.add-control-error').textContent = '';
  markAdded(me.data && me.data.list);
  me.addPop = ui.pop(from, { title: 'Add control', body: body, onClose: function(){
    me.addPop = null;
    ME.querySelector('.add-control-park').appendChild(body);
  } });
  json('../peer/remote/'+ME.DATA.id+'/app/read', "lib=runtime&id=controls_shared", function(rr){
    if (rr.status == 'ok') markAdded(rr.data && rr.data.list);
    else if (rr.msg == 'NOT FOUND') markAdded([]);
  });
}
function closeAddControl(){ if (me.addPop) me.addPop.close(); }

// D5: edit mode. Each tile gets an overlay (it swallows clicks, so a tile's
// own buttons — Reboot — can't be pressed while editing) with a bar of
// real buttons: ← → ✕. ✕ asks first, inline in the same bar. Titles and
// the peer name are peer-reported: textContent and setAttribute only (F3).
// Phase 3 review: ← → ✕ as text glyphs rendered as empty boxes in some
// fonts, so the move bar uses the kit's icons (an icon name instead of
// text), drawn like the panel header's ✕ — a 32px round button, 20px glyph.
function tileButton(text, label, cls, fn, icon){
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'hudtile-btn' + (cls ? ' ' + cls : '');
  if (icon) {
    b.classList.add('nb-ib', 'hudtile-icon');
    var img = document.createElement('img');
    img.src = '../app/asset/app/icons/ui/dark/' + icon + '.svg';
    img.alt = '';
    b.appendChild(img);
  }
  else b.textContent = text;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', function(e){ e.stopPropagation(); fn(); });
  return b;
}

function tileTitle(idx, type){
  var it = me.data && me.data.list ? me.data.list[idx] : null;
  return it && it.title ? String(it.title) : String(type);
}

function showMoveBar(bar, idx, type, n){
  var title = tileTitle(idx, type);
  bar.textContent = '';
  var left = tileButton('', 'Move ' + title + ' earlier', '', function(){
    editWrite(idx, type, function(l){ l.splice(idx - 1, 0, l.splice(idx, 1)[0]); });
  }, 'arrow-left');
  left.disabled = idx == 0;
  var right = tileButton('', 'Move ' + title + ' later', 'hudtile-mirror', function(){
    editWrite(idx, type, function(l){ l.splice(idx + 1, 0, l.splice(idx, 1)[0]); });
  }, 'arrow-left');
  right.disabled = idx == n - 1;
  var gap = document.createElement('span');
  gap.className = 'hudtile-gap';
  var x = tileButton('', 'Remove ' + title, 'hudtile-x', function(){ showConfirm(bar, idx, type, n); }, 'close');
  bar.appendChild(left);
  bar.appendChild(right);
  bar.appendChild(gap);
  bar.appendChild(x);
}

function showConfirm(bar, idx, type, n){
  var title = tileTitle(idx, type);
  bar.textContent = '';
  var q = document.createElement('span');
  q.className = 'hudtile-q';
  q.textContent = 'Remove ' + title + ' from ' + (ME.DATA.name || 'this peer') + "'s dashboard?";
  bar.appendChild(q);
  bar.appendChild(tileButton('Remove', 'Remove ' + title, 'hudtile-remove', function(){
    editWrite(idx, type, function(l){ l.splice(idx, 1); });
  }));
  var cancel = tileButton('Cancel', 'Keep ' + title, '', function(){ showMoveBar(bar, idx, type, n); });
  bar.appendChild(cancel);
  cancel.focus();
}

function decorateTiles(){
  ME.querySelectorAll('.hudapps .hudtile-edit').forEach(function(o){ o.remove(); });
  if (!me.editing) return;
  var tiles = ME.querySelectorAll('.hudapps > .hudtilewrap');
  tiles.forEach(function(tw){
    var ov = document.createElement('div');
    ov.className = 'hudtile-edit';
    var bar = document.createElement('div');
    bar.className = 'hudtile-bar';
    ov.appendChild(bar);
    tw.appendChild(ov);
    showMoveBar(bar, Number(tw.dataset.index), tw.dataset.type, tiles.length);
  });
}

// D5 (the F11 rule): never write a list we haven't just seen. Re-read
// controls_shared, check the tile is still the one the user pointed at
// (index AND type), apply the change to the FRESH list, write it back.
// A moved-under-us list writes nothing and rebuilds; a failed read or
// write says why beside Edit and leaves the dashboard as it was.
function editWrite(idx, type, mutate){
  var msg = ME.querySelector('.hudedit-msg');
  msg.textContent = '';
  ME.querySelectorAll('.hudapps .hudtile-edit button, .hudeditbutton').forEach(function(b){ b.disabled = true; });
  function settle(){
    ME.querySelector('.hudeditbutton').disabled = false;
    decorateTiles();
  }
  json('../peer/remote/'+ME.DATA.id+'/app/read', "lib=runtime&id=controls_shared", function(rr){
    var fresh;
    if (rr.status == 'ok') fresh = rr.data && rr.data.list ? rr.data : { "list": [] };
    else if (rr.msg == 'NOT FOUND') fresh = { "list": [] };
    else { msg.textContent = errText(rr); settle(); return; }
    var it = fresh.list[idx];
    if (!it || it.type != type) {
      me.data = fresh;
      ME.querySelector('.hudeditbutton').disabled = false;
      buildControls();
      msg.textContent = 'The dashboard changed. Refreshed it; try again.';
      return;
    }
    mutate(fresh.list);
    json('../peer/remote/'+ME.DATA.id+'/app/write', "lib=runtime&id=controls_shared&readers=[]&writers=[]&data="+encodeURIComponent(JSON.stringify(fresh)), function(result){
      if (result.status != 'ok') { msg.textContent = errText(result); settle(); return; }
      me.data = fresh;
      ME.querySelector('.hudeditbutton').disabled = false;
      buildControls();
    });
  });
}

ME.querySelector('.hudeditbutton').addEventListener('click', function(){
  me.editing = !me.editing;
  this.textContent = me.editing ? 'Done' : 'Edit';
  this.setAttribute('aria-pressed', me.editing ? 'true' : 'false');
  ME.querySelector('.hudedit-msg').textContent = '';
  decorateTiles();
});

// F10: me.install/updateNext are gone — the panel's updates run through the
// shared document.body.peerupdater (see the .updateall handler below).

ME.querySelector('.closehud').addEventListener('click', function(){
  var el = document.getElementById("headsupdisplay");
  // Keyboard focus was in the panel: hand it back to this peer's list row.
  if (el.contains(document.activeElement) && window.CSS && CSS.escape) {
    var row = document.querySelector('.peerlistrow[data-peer="' + CSS.escape(ME.DATA.id) + '"]');
    if (row) row.focus({ preventScroll: true });
  }
  animateTo(el, {width:'0px'}, 300, function(){ el.style.display = 'none'; el.innerHTML = ''; });
  var par = ME.parentElement;
  if (par && par.api && par.api.focus) par.api.focus(null);
});

// F5/F8/F11: the words for a refused or failed call. Session 1's helper lives
// in peer.peer (published as document.body.peerErrorText); fall back to the
// same wording when the panel is mounted outside the peer page.
function errText(result){
  var f = document.body.peerErrorText;
  if (f) return f(result);
  var msg = result && result.msg ? String(result.msg) : '';
  if (msg == 'UNAUTHORIZED' || msg.indexOf('UNAUTHORIZED') == 0) return 'Unauthorized';
  return 'Error: ' + (msg ? msg : 'no reply');
}

// F11: the Add Control menu item opens its popup through its data-popup
// attribute (initPopups reads it at click time), so removing the attribute
// IS the disable; the title carries the reason.
function disableAddControl(reason){
  me.addControlOff = reason;
}

// F8: Stay connected saves through security/setuser on THIS instance — it is
// our setting for that peer. The record's other fields come fresh from
// security/users (never from ME.DATA) so nothing else gets overwritten; while
// the save is in flight me.update leaves the box alone; a failure reverts the
// box and says why; success re-reads what the server actually holds.
ME.querySelector('#keepalive').addEventListener('change', function(){
  var box = this;
  var want = box.checked;
  var status = ME.querySelector('.keepalive-status');
  status.textContent = '';
  me.keepaliveSaving = true;
  function fail(result){
    box.checked = !want;
    status.textContent = errText(result);
    me.keepaliveSaving = false;
  }
  json('../security/users', null, function(result){
    var u = result.status == 'ok' && result.data ? result.data[ME.DATA.id] : null;
    if (!u) { fail(result.status == 'ok' ? {msg:'no local user record for this peer'} : result); return; }
    var params = 'id=' + encodeURIComponent(ME.DATA.id)
      + '&displayname=' + encodeURIComponent(u.displayname || '')
      + '&password=' + encodeURIComponent(u.password || '')
      + '&groups=' + encodeURIComponent(JSON.stringify(u.groups || []))
      + '&keepalive=' + want
      + '&address=' + (u.address ? encodeURIComponent(u.address) : 'null')
      + '&port=' + (u.port ? encodeURIComponent(u.port) : 'null');
    json('../security/setuser', params, function(r){
      if (r.status != 'ok') { fail(r); return; }
      json('../security/users', null, function(rr){
        var u2 = rr.status == 'ok' && rr.data ? rr.data[ME.DATA.id] : null;
        if (u2) box.checked = (u2.keepalive === true || u2.keepalive === 'true');
        me.keepaliveSaving = false;
      });
    });
  });
});

// An address as the host part of a URL, or null when a browser can't open
// it. IPv6 goes in brackets (http://[fd7a::1]:port); an IPv4-mapped IPv6
// (::ffff:192.168.1.5) is its IPv4; link-local IPv6 (fe80::/10, or any
// address carrying a %zone) has no URL form a browser accepts.
function urlHost(addr){
  var s = String(addr || '').trim();
  if (s.charAt(0) == '[' && s.charAt(s.length - 1) == ']') s = s.slice(1, -1);
  if (!s) return null;
  if (s.indexOf(':') == -1) return s;
  var mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(s);
  if (mapped) return mapped[1];
  if (s.indexOf('%') != -1 || /^fe[89ab][0-9a-f]:/i.test(s)) return null;
  return '[' + s + ']';
}

// P-2: the Public Key row. The key and how it was obtained ride the peer
// record (peer.peer.peers): publickey, key_source (offline | vouched | tofu |
// verified; absent on keys saved before sources were recorded), key_voucher,
// key_conflict ("<voucher uuid> <key>" when a trusted peer reports a
// different key). Everything is peer- or store-reported: textContent only (F3).
function peerName(id){
  var d = document.getElementById('peer_' + id);
  return d && d.DATA && d.DATA.name ? d.DATA.name : (id || 'a trusted peer');
}

function renderKey(){
  var fp = ME.querySelector('.hudkey-fpkey');
  if (!fp) return;
  // the Peer ID row above the key: the full UUID (the only place it is shown)
  ME.querySelector('.hud_uuid').textContent = (ME.DATA || {}).id || '—';
  var d = ME.DATA || {};
  // Scoped to the Public Key row: the Encryption row above it reuses the
  // badge and note styles, and an unscoped lookup found those first.
  var badge = ME.querySelector('.hudkey > .hudkey-badge');
  var note = ME.querySelector('.hudkey-note:not(.hudcipher-note)');
  var key = d.publickey ? String(d.publickey) : '';
  var src = d.key_source ? String(d.key_source) : '';
  var text, cls = '', n = '', bad = false;
  if (!key) {
    fp.textContent = '—';
    fp.title = '';
    text = 'No key yet';
    cls = 'warn';
    n = 'No key is on record for this peer. Unless a peer you already trust reports one, the first device that answers as this ID will be trusted.';
  }
  else {
    fp.textContent = key.substring(0, 8) + ' ' + key.substring(8, 16) + ' … ' + key.substring(key.length - 8);
    fp.title = key;
    if (src == 'verified') { text = 'Verified'; cls = 'good'; }
    else if (src == 'offline') { text = 'Entered by hand'; cls = 'good'; }
    else if (src == 'vouched') { text = 'Vouched by ' + peerName(d.key_voucher); }
    else {
      text = 'Unverified';
      cls = 'warn';
      n = (src == 'tofu'
        ? 'This key was accepted from the device itself on first contact.'
        : 'How this key was obtained was not recorded.')
        + ' Compare it with the key shown on that device (hover the key for the full value), then mark it verified.';
    }
  }
  if (key && d.key_conflict) {
    text = 'Key conflict';
    cls = 'bad';
    bad = true;
    n = peerName(String(d.key_conflict).split(' ')[0]) + ' reports a different key for this peer. Check the key on the device itself, then mark this one verified or forget it.';
  }
  badge.textContent = text;
  badge.className = 'hudkey-badge' + (cls ? ' ' + cls : '');
  note.textContent = n;
  note.classList.toggle('hideme', !n);
  note.classList.toggle('bad', bad);
  ME.querySelector('.hudkey-verify').classList.toggle('hideme', !key || ((src == 'verified' || src == 'offline') && !bad));
  ME.querySelector('.hudkey-forget').classList.toggle('hideme', !key);
  ME.querySelector('.hudcopy-key').classList.toggle('hideme', !key);
  keyEdge();
}

// Forget key, first in its row (Mark verified hidden), keeps its words on the
// content's edge, as the kit's quiet buttons do: it moves left by its own
// side, the padding and border the current look gives it (Graphite's 14 + 1,
// Half-Light's own), read from the page, not one look's numbers. Where the
// look draws a button's edge at rest (Half-Light on a touch screen, or with
// More contrast), that edge lines up with the content instead: no move.
function keyEdge(){
  var f = ME.querySelector('.hudkey-forget');
  if (!f) return;
  var first = !f.classList.contains('hideme') && ME.querySelector('.hudkey-verify').classList.contains('hideme');
  if (!first) { f.style.marginLeft = ''; return; }
  if (f.matches(':hover, :focus-visible, :active')) return;  // its glass shows: measure it at rest
  var c = getComputedStyle(f);
  var clear = function(col){ return !col || col == 'transparent' || /,\s*0\)$|\/\s*0\)$/.test(col); };
  var bw = parseFloat(c.borderLeftWidth) || 0;
  var shows = c.boxShadow != 'none' || !clear(c.backgroundColor) || (bw > 0 && !clear(c.borderLeftColor));
  f.style.marginLeft = shows ? '' : -((parseFloat(c.paddingLeft) || 0) + bw) + 'px';
}
// the look can change under an open panel: measure again. The host element
// is reused across mounts, so the last mount's listeners go first.
(function(){
  if (ME.keyEdgeOff) ME.keyEdgeOff();
  var again = function(){ requestAnimationFrame(keyEdge); setTimeout(keyEdge, 400); };
  var evs = ['nb-theme', 'nb-theme-try', 'nb-theme-device'];
  var mqs = window.matchMedia ? ['(any-hover: none)', '(prefers-contrast: more)'].map(function(q){ return matchMedia(q); }) : [];
  evs.forEach(function(e){ document.addEventListener(e, again); });
  mqs.forEach(function(m){ if (m.addEventListener) m.addEventListener('change', again); });
  ME.keyEdgeOff = function(){
    evs.forEach(function(e){ document.removeEventListener(e, again); });
    mqs.forEach(function(m){ if (m.removeEventListener) m.removeEventListener('change', again); });
  };
})();

// The copy buttons beside the peer ID and the public key put the FULL value
// (ME.DATA[data-copy], not the shortened text on screen) on the clipboard.
// navigator.clipboard needs a secure context, and this app is usually served
// over plain http on a LAN address, so a hidden textarea + execCommand is the
// fallback. The glyph turns into a check for a moment on success; a failure
// says so beside the key buttons.
function copyText(text, done){
  function fallback(){
    var ok = false;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { ok = document.execCommand('copy'); } catch (x) { ok = false; }
    ta.remove();
    done(ok);
  }
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function(){ done(true); }, fallback);
  else fallback();
}

ME.querySelectorAll('.hudcopy').forEach(function(btn){
  var label = btn.getAttribute('aria-label');
  btn.addEventListener('click', function(){
    var text = ME.DATA && ME.DATA[btn.dataset.copy] ? String(ME.DATA[btn.dataset.copy]) : '';
    if (!text) return;
    var status = ME.querySelector('.hudkey-status');
    status.textContent = '';
    copyText(text, function(ok){
      btn.focus();
      if (!ok) { status.textContent = 'Could not copy the ' + btn.dataset.what + '.'; return; }
      var img = btn.querySelector('img');
      img.src = '../app/asset/app/icons/ui/dark/check.svg';
      btn.title = 'Copied';
      btn.setAttribute('aria-label', 'Copied the ' + btn.dataset.what);
      clearTimeout(btn.copyTimer);
      btn.copyTimer = setTimeout(function(){
        img.src = '../app/asset/app/icons/ui/dark/copy.svg';
        btn.title = label;
        btn.setAttribute('aria-label', label);
      }, 1500);
    });
  });
});

// Both acts change THIS instance's record for the peer (peer.peer.peer_key).
// verify sends the key the user was looking at, so a key that changed
// meanwhile is refused instead of being blessed unseen.
function keyAct(action, btn){
  var status = ME.querySelector('.hudkey-status');
  status.textContent = '';
  var id = ME.DATA.id;
  var key = action == 'verify' ? (ME.DATA.publickey || '') : '';
  btn.disabled = true;
  json('../peer/peer_key', 'uuid=' + encodeURIComponent(id) + '&action=' + action + '&publickey=' + encodeURIComponent(key), function(r){
    btn.disabled = false;
    if (!r || r.status != 'ok') { status.textContent = errText(r); return; }
    var div = document.getElementById('peer_' + id);
    var rec = div && div.DATA ? div.DATA : ME.DATA;
    ['publickey', 'key_source', 'key_voucher'].forEach(function(k){
      if (r[k] !== undefined) rec[k] = r[k]; else delete rec[k];
    });
    delete rec.key_conflict;
    if (ME.DATA.id == id) { ME.DATA = rec; renderKey(); }
  });
}

ME.querySelector('.hudkey-verify').addEventListener('click', function(){
  var btn = this;
  ask('Mark this key verified?', 'Do this only after comparing it with the key shown on ' + (ME.DATA.name || 'that device') + ' itself.', 'Mark verified', function(){ keyAct('verify', btn); });
});

ME.querySelector('.hudkey-forget').addEventListener('click', function(){
  var btn = this;
  ask('Forget the key for ' + (ME.DATA.name || 'this peer') + '?', 'Its connections close, and the next contact is trusted as a first contact unless a peer you already trust reports its key.', 'Forget key', function(){ keyAct('forget', btn); });
});

// The Encryption row: the cipher on each live connection to this peer, from
// THIS instance's peer.service.connection_status (admin-only; reached by
// command id through app/exec, since it lives on the service control).
// tx/rx say whether each direction left the legacy cipher; kex names the key
// exchange behind the keys. One badge per live connection, the one traffic
// prefers (TCP, then UDP, then relay) first. Values are store-reported:
// textContent only (F3).
var CIPHER_CMD = 'ullvoq1a23895946et9a';

function cipherLevel(c){
  var tx = String(c.tx || '').indexOf('aead') == 0;
  var rx = String(c.rx || '').indexOf('aead') == 0;
  if (tx && rx && c.kex == 'x25519+mlkem1024') return { level: 3, text: 'Post-quantum · X25519 + ML-KEM-1024', cls: 'good',
    title: 'ChaCha20-Poly1305 with keys from a hybrid X25519 + ML-KEM-1024 exchange (aead3).' };
  if (tx && rx) return { level: 2, text: 'Classical · X25519', cls: '',
    title: 'ChaCha20-Poly1305 with keys from an X25519 exchange (aead2). Recorded traffic could be read by a future quantum computer.' };
  if (tx || rx || c.exchange_pending) return { level: 1, text: 'Upgrading…', cls: '',
    title: 'The key exchange for this connection is in progress.' };
  return { level: 0, text: 'Legacy · static key', cls: 'warn',
    title: 'AES-256 under a static X25519 key, with no message authentication.' };
}

function renderCipher(result){
  var box = ME.querySelector('.hud_cipher');
  var note = ME.querySelector('.hudcipher-note');
  if (!box || !note) return;
  box.textContent = '';
  box.title = '';
  var n = '';
  if (!result || result.status != 'ok' || !Array.isArray(result.data)) {
    box.textContent = 'unknown';
    box.title = errText(result);
  }
  else {
    var order = { TCP: 0, UDP: 1, RELAY: 2 };
    var cons = result.data.filter(function(c){ return c && c.alive !== false; });
    cons.sort(function(a, b){
      var x = order[a.mode] === undefined ? 9 : order[a.mode];
      var y = order[b.mode] === undefined ? 9 : order[b.mode];
      return x - y;
    });
    if (cons.length == 0) box.textContent = '—';
    cons.forEach(function(c, i){
      var lv = cipherLevel(c);
      var b = document.createElement('span');
      b.className = 'hudkey-badge' + (lv.cls ? ' ' + lv.cls : '');
      b.textContent = (cons.length > 1 && c.mode ? c.mode + ': ' : '') + lv.text;
      b.title = lv.title;
      box.appendChild(b);
      if (i == 0 && lv.level == 0)
        n = 'This connection uses the legacy cipher. It upgrades by itself once ' + (ME.DATA.name || 'this peer') + ' runs a Newbound that offers the newer key exchange.';
    });
    var floor = cons.length > 0 && cons[0].min_cipher ? String(cons[0].min_cipher) : '';
    if (floor && floor != 'legacy') {
      var m = document.createElement('span');
      m.className = 'hudcipher-min';
      m.textContent = 'minimum ' + floor;
      m.title = 'This instance refuses anything below ' + floor + ' for this peer (min_cipher).';
      box.appendChild(m);
    }
  }
  note.textContent = n;
  note.classList.toggle('hideme', !n);
}

// Re-read every 5 s while this mount is live (the me.update sentinel); a
// re-mount starts its own poll.
function pollCipher(){
  var mark = me.check;
  var id = ME.DATA.id;
  json('../app/exec', 'lib=peer&id=' + CIPHER_CMD + '&args=' + encodeURIComponent(JSON.stringify({ uuid: id })), function(result){
    if (mark != ME.querySelector('.hud_uuid')) return;
    renderCipher(result);
    setTimeout(pollCipher, 5000);
  });
}

me.update = function(){
  if (me.check == ME.querySelector('.hud_uuid')) {
    ME.DATA = document.getElementById('peer_'+ME.DATA.id).DATA;
    // F14: BOTH name slots — the headline and the one inside the
    // "libraries on <name> can be updated" sentence.
    ME.querySelectorAll('.rp-name').forEach(function(el){ el.textContent = ME.DATA.name; });
    // F13: a peer that dialled in has an empty saved address — fall back to
    // the IP the server saw on the wire (remote_address; TCP/UDP only).
    // 7.4: an absent value reads as an em dash, never a bare label
    ME.querySelector('.hud_ipaddr').textContent = ME.DATA.address || ME.DATA.remote_address || '—';
    ME.querySelector('.hud_port').textContent = ME.DATA.p2p_port || '—';
    ME.querySelector('.hud_http_port').textContent = ME.DATA.http_port || '—';
    // F8: keepalive is stored as a string — "false" must not read as ticked;
    // and while a save is in flight, the save owns the box, not this refresh.
    if (!me.keepaliveSaving) {
      var ka = ME.DATA.keepalive;
      ME.querySelector('#keepalive').checked = (ka === true || ka === 'true');
    }

    // F3: addresses are peer-reported — build the chips with DOM calls and
    // textContent, never innerHTML (the href is set as a plain attribute).
    var alist = ME.querySelector('.hud_address_list');
    alist.innerHTML = '';
    // F13: the live connection's IP joins the list when it isn't already there
    var addrs = (ME.DATA.addresses || []).slice();
    if (ME.DATA.remote_address && addrs.indexOf(ME.DATA.remote_address) == -1) addrs.push(ME.DATA.remote_address);
    for (var i in addrs) {
      var host = urlHost(addrs[i]);
      var a;
      if (host) {
        a = document.createElement('a');
        a.target = '_blank';
        a.href = 'http://' + host + ':' + ME.DATA.http_port + '?session_id=' + ME.DATA.session_id;
      }
      else {
        // link-local IPv6 needs the network interface (fe80::1%en0), and
        // browsers can't open such a URL: show the address, don't link it
        a = document.createElement('span');
        a.classList.add('chip-nolink');
        a.title = "Link-local address: browsers can't open it.";
      }
      a.classList.add('chip');
      a.textContent = addrs[i];
      alist.appendChild(a);
      alist.appendChild(document.createTextNode(' '));
    }

    // 7.5: the bare ⋯ says what it opens, and a dim +N beside the IP says
    // the peer reported more than the one address shown.
    ME.querySelector('.addressexpandbutton').title = 'Show all addresses (' + addrs.length + ')';
    var cnt = ME.querySelector('.hud_addr_count');
    if (cnt) {
      if (addrs.length > 1) { cnt.textContent = '+' + (addrs.length - 1); cnt.classList.remove('hideme'); }
      else { cnt.textContent = ''; cnt.classList.add('hideme'); }
    }

    // F15: all three dots share the orb's colour verdict (document.body.peerstatus
    // from peer.peer): the first `dots` are lit, the rest keep a faint outline in
    // the same colour; down fills all three grey. Hover says kind + last check.
    var ps = document.body.peerstatus;
    var st = ps ? ps(ME.DATA, Date.now()) : null;
    var pill = ME.querySelector('.hudconn');
    var dot = ME.querySelector('.hudconn-dot');
    var words = { tcp: 'Direct', udp: 'Direct · UDP', relay: 'Relay', down: 'Offline' };
    var txt, kind;
    if (st) {
      kind = st.waiting ? 'wait' : st.kind == 'down' ? 'off' : (st.dots >= 2 ? 'ok' : 'wait');
      txt = st.waiting ? st.label : words[st.kind];
      if (st.kind != 'down' && ME.DATA.latency) txt += ' · ' + ME.DATA.latency + ' ms';
      if (st.kind == 'down' || st.waiting) txt += ' · ' + st.detail;
      // the orb's own hue stays the scene's (Marc's); the pill says it in words
      pill.title = (st.label || '') + ' · ' + st.detail;
    }
    else {
      var on = ME.DATA.tcp || ME.DATA.udp || ME.DATA.connected;
      kind = on ? 'ok' : 'off';
      txt = on ? 'Connected' : 'Offline';
    }
    dot.className = 'nb-dot hudconn-dot ' + kind;
    ME.querySelector('.hudconn-text').textContent = txt;

    renderKey();

    setTimeout(me.update, 3000);
  }
};

// ── Moons (peers-moons spec §7.3): one row per moon kind, in Peers' order,
// with its state in words. A value row is a button that opens the same
// content as the moon's popover, inline — the keyboard and screen-reader
// route to every moon (the canvas has none). Rows come from peer.peer's
// document.body.peermoons; nothing here asks a peer itself.
var moonOpenRow = null;   // the moon id expanded inline, kept across refreshes
var moonKey = '';
function moonStateWords(r){
  var pm = document.body.peermoons, peer = ME.DATA.name || 'this peer';
  switch (r.state) {
    case 'show': return pm.words(r.kind, r.entry, ME.DATA.id).short;
    case 'none': return 'Nothing now';
    case 'blocked': return 'Not shared with ' + pm.me();
    case 'absent': return 'Not installed there';
    case 'offline': return "Offline, can't ask";
    case 'off': return 'Off in Peers settings';
    case 'notgroup': return 'Not in ' + (r.group || 'the Alerts group');
    case 'error': return "Couldn't ask this time";
    default: return 'Asking…';
  }
}
function renderMoonRows(){
  var pm = document.body.peermoons;
  var box = ME.querySelector('.hudmoons');
  if (!box) return;
  var rows = pm ? pm.rows(ME.DATA.id) : [];
  box.hidden = !rows.length;
  // Flat calls the moons Activity, the word its table uses
  var mh = box.querySelector('.hudmoons-h');
  if (mh) mh.textContent = pm && pm.view && pm.view() == 'flat' ? 'Activity' : 'Moons';
  var key = JSON.stringify(rows.map(function(r){ return [r.kind.moon, r.state, r.entry, r.group]; })) + '|' + moonOpenRow;
  if (key == moonKey) return;
  moonKey = key;
  var list = box.querySelector('.hudmoons-list');
  var had = document.activeElement && list.contains(document.activeElement) ? document.activeElement.dataset.moon : null;
  list.innerHTML = '';
  rows.forEach(function(r){
    var li = document.createElement('li');
    li.className = 'hudmoon';
    var words = moonStateWords(r);
    var row;
    if (r.state == 'show' || r.state == 'blocked') {
      row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('aria-expanded', moonOpenRow == r.kind.moon ? 'true' : 'false');
      row.addEventListener('click', function(){
        moonOpenRow = moonOpenRow == r.kind.moon ? null : r.kind.moon;
        if (moonOpenRow) pm.askNow(ME.DATA.id);
        renderMoonRows();
      });
    }
    else row = document.createElement('div');
    row.className = 'hudmoon-row';
    row.dataset.moon = r.kind.moon;
    row.appendChild(pm.icon(r.kind, r.state == 'blocked' ? 'lock' : r.state == 'show' ? null : 'off'));
    var name = document.createElement('span');
    name.className = 'hudmoon-name';
    name.textContent = r.kind.name;
    row.appendChild(name);
    var val = document.createElement('span');
    val.className = 'hudmoon-val' + (r.state == 'show' ? ' hudmoon-on' : '');
    val.textContent = words;
    row.appendChild(val);
    row.setAttribute('aria-label', r.kind.name + ': ' + words);
    li.appendChild(row);
    if (moonOpenRow == r.kind.moon && (r.state == 'show' || r.state == 'blocked')) {
      var s = r.state == 'blocked' ? { type: 'lock', rows: rows.filter(function(x){ return x.state == 'blocked'; }) } : { type: 'kind', row: r };
      var c = pm.content(ME.DATA.id, s);
      var more = document.createElement('div');
      more.className = 'hudmoon-more';
      var h = document.createElement('div');
      h.className = 'hudmoon-title';
      var t = document.createElement('span');
      t.textContent = c.title;
      h.appendChild(t);
      if (c.kind) { var ib = pm.info(c.kind, ME.DATA.id); if (ib) h.appendChild(ib); }
      more.appendChild(h);
      more.appendChild(c.body);
      li.appendChild(more);
    }
    list.appendChild(li);
  });
  if (had) { var again = list.querySelector('[data-moon="' + CSS.escape(had) + '"]'); if (again) again.focus(); }
}
(function moonLoop(){
  // stops once the panel is gone or re-mounted (me.check, set in ready)
  if (!ME.isConnected || (me.check && me.check != ME.querySelector('.hud_uuid'))) return;
  if (me.check) renderMoonRows();
  setTimeout(moonLoop, 1000);
})();

ME.querySelector('.addressexpandbutton').addEventListener('click', function(){
  this.classList.add('hideme');
  this.setAttribute('aria-expanded', 'true');
  var hide = ME.querySelector('.closeaddressbutton');
  hide.classList.remove('hideme');
  ME.querySelector('.addressexpand').classList.remove('hideme');
  hide.focus();
});

ME.querySelector('.closeaddressbutton').addEventListener('click', function(){
  this.classList.add('hideme');
  var show = ME.querySelector('.addressexpandbutton');
  show.classList.remove('hideme');
  show.setAttribute('aria-expanded', 'false');
  ME.querySelector('.addressexpand').classList.add('hideme');
  show.focus();
});

ME.querySelector('.cancelupdateall').addEventListener('click', function(){
  ME.querySelector('.availableupgrades').classList.add('hideme');
});

// The panel mounted outside the peer page has no peerUpdateRow: a plain
// ticked row, as before (no publisher check, no package check).
function plainRow(pr){
  var li = document.createElement('li');
  li.className = 'pu-row';
  var lab = document.createElement('label');
  lab.className = 'nb-check-l pu-l';
  var box = document.createElement('input');
  box.type = 'checkbox';
  box.className = 'nb-check clickupdate';
  box.checked = true;
  box.dataset.lib = pr.mylib.id;
  box.dataset.version = pr.mylib.version;
  box.addEventListener('change', countUpdates);
  var w = document.createElement('span');
  w.className = 'pu-words';
  w.textContent = pr.mylib.id + ' v' + pr.theirlib.version + ' → v' + pr.mylib.version;
  lab.appendChild(box); lab.appendChild(w); li.appendChild(lab);
  var more = document.createElement('div');
  more.className = 'pu-more';
  li.appendChild(more);
  return li;
}

// The button counts what it will do: "Update 2" (Alex, Dec 29). The line
// beside it says what's left out, or what's waiting for an answer.
function countUpdates(){
  var n = 0, left = [], asking = null, included = null;
  ME.querySelectorAll('.upgradelist .pu-row').forEach(function(row){
    if (row.dataset.done == '1') return;
    var b = row.querySelector('.clickupdate');
    if (!b || b.disabled) return;
    if (b.checked && row.classList.contains('authwarn') && row.puWords) included = row.puWords().mine;
    if (b.checked) n++;
    else if (row.classList.contains('pu-asking')) asking = b.dataset.lib;
    else if (row.classList.contains('authwarn')) left.push(b.dataset.lib);
  });
  var btn = ME.querySelector('.updateall');
  if (btn && !(document.body.peerupdater && document.body.peerupdater.running(ME.DATA.id))) btn.textContent = 'Update ' + n;
  var note = ME.querySelector('.hudup-note');
  if (!note) return;
  if (asking) note.textContent = 'Answer above to include ' + asking + '.';
  else if (left.length) note.textContent = left.join(', ') + (left.length == 1 ? ' is' : ' are') + ' left out until you tick ' + (left.length == 1 ? 'it' : 'them') + '.';
  else if (included != null) note.textContent = 'Included: ' + (ME.DATA.name || 'this peer') + ' will get ' + (included || 'your') + ' copy.';
  else note.textContent = '';
}

// F10: the panel's chain runs through the shared updater in peer.peer
// (document.body.peerupdater): a failure marks its own chip with Retry and
// the rest still install; the recompile result shows instead of a silent
// fade-out; the section stays visible with one summary line, and the
// Update All / Cancel buttons come back when the run ends.
function upgradeSummary(text){
  var el = ME.querySelector('.upgradesummary');
  if (!el) {
    el = document.createElement('p');
    el.className = 'upgradesummary';
    el.setAttribute('role', 'status');
    ME.querySelector('.availableupgrades').insertBefore(el, ME.querySelector('.updatebuttons'));
  }
  el.textContent = text;   // F3: summaries carry peer-reported error text
}
ME.querySelector('.updateall').addEventListener('click', function(){
  var up = document.body.peerupdater;
  if (!up || up.running(ME.DATA.id)) return;
  var items = [];
  var left = [];    // unticked libraries, named in the summary
  var nopkg = 0;    // U2: libraries this device has no package for — never sent
  ME.querySelectorAll('.upgradelist .pu-row').forEach(function(chip){
    var el = chip.querySelector('.clickupdate');
    if (!el || chip.dataset.done == '1') return;
    if (chip.classList.contains('nopkg')) { nopkg++; return; }
    if (!el.checked) { left.push(el.dataset.lib); return; }
    items.push({ lib: el.dataset.lib, version: el.dataset.version, chipEl: chip });
  });
  if (items.length == 0) {
    var t = ['Nothing ticked'];
    if (left.length) t.push('Left out: ' + left.join(', '));
    if (nopkg > 0) t.push(nopkg + ' not packaged on this device');
    upgradeSummary(t.join('. ') + '.');
    return;
  }
  var btn = this, cancel = ME.querySelector('.cancelupdateall');
  btn.textContent = 'Updating…';
  btn.disabled = true;
  cancel.hidden = true;
  up.run(ME.DATA.id, items, {
    onStart: function(it){ if (it.recompile) upgradeSummary('Recompiling Rust…'); },
    onDone: function(it){},
    onError: function(it, text){},
    onFinish: function(summary){
      upgradeSummary(summary.text);
      btn.disabled = false;
      cancel.hidden = false;
      countUpdates();
    }
  }, left, nopkg);
});

// --- Platform crate versions on the remote peer (crate-update feature) ---
// A rebuild makes the peer slow enough that calls to it fail or never answer
// (the websocket path then never calls back). None of that ends the watch:
// only an answered status that is not 'running' does. A panel opened (or a
// page reloaded) while the peer is silent keeps asking until it answers, and
// picks a running update up from there.
function crateAlive(){ return me.check == ME.querySelector('.hud_uuid'); }
function crateUnauthorized(r){ return !!r && /unauthori[sz]ed/i.test(String(r.msg || '')); }
function crateStatusText(r){
  var s = r.state + ' — step ' + (r.step||0) + '/' + (r.steps||4) + ' ' + (r.label||'');
  if (r.state == 'done') s += ' — verdict: ' + r.verdict;
  return s;
}
function crateAgo(ms){
  var s = Math.round(ms / 1000);
  return s < 90 ? s + ' s' : Math.round(s / 60) + ' min';
}

// One status request in flight at a time (given up on after 20 s), so a slow
// peer is not sent a pile of them. cb runs only for an answer.
function crateStatus(cb){
  var now = Date.now();
  if (me.crateAsked && now - me.crateAsked < 20000) return;
  me.crateAsked = now;
  json('../peer/remote/'+ME.DATA.id+'/dev/update_crates_status', null, function(r){
    if (me.crateAsked == now) me.crateAsked = 0;
    if (crateAlive()) cb(r || {});
  });
}

function loadCrateVersions(){
  var uuid = ME.DATA.id;
  me.cratesPending = true;
  json('../peer/remote/'+uuid+'/dev/crate_versions', null, function(r){
    if (!crateAlive()) return;
    var line = ME.querySelector('.hud_crates');
    if (!line) return;
    if (!r || r.status != 'ok') {
      // 7c: .hudcrates marks each of the flattened Platform grid items now.
      // Only a refusal removes them; a peer that can't answer right now
      // keeps its rows and is asked again when it does (probeRemoteCrates).
      if (crateUnauthorized(r)) { me.cratesPending = false; ME.querySelectorAll('.hudcrates').forEach(function(hc){ hc.remove(); }); }
      else line.textContent = 'No answer yet';
      return;
    }
    me.cratesPending = false;
    me.remotecrates = r;
    var s = 'flowlang ' + r.flowlang + ' / ndata ' + r.ndata + (r.mismatch ? ' (its manifests disagree)' : '');
    line.textContent = s;
    json('../dev/crate_versions', null, function(mine){
      if (!crateAlive() || mine.status != 'ok') return;
      ME.querySelector('.hud_flowlang').value = mine.flowlang;
      ME.querySelector('.hud_ndata').value = mine.ndata;
      if (mine.flowlang != r.flowlang || mine.ndata != r.ndata) {
        var mp = document.createElement('span');
        mp.className = 'nb-pill hud-localcrates';
        mp.textContent = 'Yours: flowlang ' + mine.flowlang + ' / ndata ' + mine.ndata;
        line.appendChild(mp);
      }
    });
  });
}

// Ask for the run's status until the peer answers once (every 5 s, for up to
// 10 minutes). A running update goes on to pollRemoteCrates; a finished one
// that still waits for its restart shows its result and the Restart button.
function probeRemoteCrates(){
  if (me.crateProbe) clearInterval(me.crateProbe);
  var tries = 0;
  function stop(){ clearInterval(me.crateProbe); me.crateProbe = null; }
  function look(){
    if (!crateAlive() || tries++ > 120) { stop(); return; }
    crateStatus(function(r){
      if (r.status != 'ok') { if (crateUnauthorized(r)) stop(); return; }
      stop();
      var d = ME.querySelector('.hudcratestatus');
      if (!d) return;
      // update_crates_status is admin-only on the peer, so an answer is the
      // admin verdict the failed current_user call could not give
      ME.classList.add('isadmin');
      if (me.cratesPending) loadCrateVersions();
      if (r.state == 'running') {
        d.textContent = crateStatusText(r);
        pollRemoteCrates();
      }
      else if (r.hotswap_paused && (r.state == 'done' || r.state == 'failed' || r.state == 'stalled')) {
        d.classList.remove('hideme');
        d.textContent = crateStatusText(r);
        if (r.state == 'done' && r.verdict == 'restart') ME.querySelector('.hudcraterestart').classList.remove('hideme');
      }
    });
  }
  me.crateProbe = setInterval(look, 5000);
  look();
}

function initCrates(){
  me.crateAsked = 0;
  if (me.cratePoll) { clearInterval(me.cratePoll); me.cratePoll = null; }
  loadCrateVersions();
  probeRemoteCrates();
}

function pollRemoteCrates(){
  var d = ME.querySelector('.hudcratestatus');
  if (!d) return;
  d.classList.remove('hideme');
  if (me.crateProbe) { clearInterval(me.crateProbe); me.crateProbe = null; }
  if (me.cratePoll) clearInterval(me.cratePoll);
  var last = '', heard = Date.now();
  me.cratePoll = setInterval(function(){
    // same liveness idiom as me.update: a torn-down panel stops polling
    if (!crateAlive()) { clearInterval(me.cratePoll); return; }
    // A failed or missing answer is not the run's end: say so and keep asking.
    if (Date.now() - heard > 15000) {
      d.textContent = 'No answer from ' + (ME.DATA.name || 'this peer') + ' for ' + crateAgo(Date.now() - heard)
        + '. It is probably busy building; still checking.' + (last ? ' Last heard: ' + last : '');
    }
    crateStatus(function(r){
      if (r.status != 'ok' || !r.state) return;
      heard = Date.now();
      last = crateStatusText(r);
      d.textContent = last;
      if (r.state != 'running') {
        clearInterval(me.cratePoll);
        me.cratePoll = null;
        if (r.state == 'done' && r.verdict == 'restart') ME.querySelector('.hudcraterestart').classList.remove('hideme');
        if (r.state == 'done') loadCrateVersions();
      }
    });
  }, 3000);
}

ME.querySelector('.hudcrateupdate').addEventListener('click', function(){
  var uuid = ME.DATA.id;
  var fl = ME.querySelector('.hud_flowlang').value.trim();
  var nd = ME.querySelector('.hud_ndata').value.trim();
  var ui = kit();
  [ME.querySelector('.hud_flowlang'), ME.querySelector('.hud_ndata')].forEach(function(f){
    if (ui && ui.clearFieldError) ui.clearFieldError(f);
    if (!f.value.trim() && ui && ui.fieldError) ui.fieldError(f, 'Fill this in.');
  });
  if (!fl || !nd) return;
  ask('Update crates on ' + ME.DATA.name + '?', 'Pin flowlang ' + fl + ' / ndata ' + nd + ' and rebuild its whole platform. This takes several minutes.', 'Update crates', function(){
    var answered = false;
    var d = ME.querySelector('.hudcratestatus');
    d.classList.remove('hideme');
    d.textContent = 'Asked. Waiting for the answer…';
    json('../peer/remote/'+uuid+'/dev/update_crates', 'flowlang='+encodeURIComponent(fl)+'&ndata='+encodeURIComponent(nd), function(r){
      answered = true;
      if (!crateAlive()) return;
      r = r || {};
      d.textContent = r.msg || (r.status == 'ok' ? 'Started.' : 'No answer. Checking whether it started…');
      if (r.status == 'ok') pollRemoteCrates();
      else if (!r.msg) probeRemoteCrates();
    });
    // the start's own answer can be lost to the slowdown it causes
    setTimeout(function(){ if (!answered && crateAlive() && !me.cratePoll) probeRemoteCrates(); }, 15000);
  });
});

ME.querySelector('.hudcratehardreset').addEventListener('click', function(){
  var uuid = ME.DATA.id;
  ask('Hard reset ' + ME.DATA.name + '?', 'This re-clones Newbound from GitHub over that device (platform sources and core store), rebuilds everything and restarts it. Its own libraries are untouched. It takes several minutes.', 'Hard reset', function(){
    var answered = false;
    var d = ME.querySelector('.hudcratestatus');
    d.classList.remove('hideme');
    d.textContent = 'Asked. Waiting for the answer…';
    json('../peer/remote/'+uuid+'/dev/hard_reset', 'url=', function(r){
      answered = true;
      if (!crateAlive()) return;
      r = r || {};
      d.textContent = r.msg || (r.status == 'ok' ? 'Started.' : 'No answer. Checking whether it started…');
      if (r.status == 'ok') pollRemoteCrates();
      else if (!r.msg) probeRemoteCrates();
    });
    setTimeout(function(){ if (!answered && crateAlive() && !me.cratePoll) probeRemoteCrates(); }, 15000);
  });
});

ME.querySelector('.hudcraterestart').addEventListener('click', function(){
  var uuid = ME.DATA.id;
  ask('Restart Newbound on ' + ME.DATA.name + '?', 'It’s back in about 20 seconds.', 'Restart', function(){
    json('../peer/remote/'+uuid+'/dev/restart_instance', null, function(r){
      var d = ME.querySelector('.hudcratestatus');
      d.classList.remove('hideme');
      d.textContent = r.msg || 'Restart asked for.';
      ME.querySelector('.hudcraterestart').classList.add('hideme');
    });
  });
});
