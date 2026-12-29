var me = this;
var ME = document.getElementById(me.UUID);

// Security on the kit (DESIGN.md Part X, docs/kit.md). index.html keeps
// "require_groups": ["admin"]: this control is readable by admins only, so for
// anyone else app.ui never loads here to draw No access, and api.js sends them
// to the sign-in page, as before.

// A user saved with no groups loads back from its .properties file as one
// empty-string group; treat that as no groups everywhere.
function cleanGroups(list) {
  return (list || []).filter(function(g) { return g != null && g !== ''; });
}

var RULE = 'Lowercase letters, digits and _ only.';
var ON_TEXT = 'Sign-in is required, and each user reaches only what their groups allow.';
// A warning: ⚠ and words, always on screen (§X.7, §X.11)
var OFF_TEXT = '⚠ Anyone who can reach this device can use every app and command without signing in. Users can only be managed while security is on.';

function setPower(b) {
  me.power = b;
  ME.querySelector('.sec-power-title').textContent = b ? 'Security is on' : 'Security is off';
  var d = ME.querySelector('.sec-power-desc');
  d.textContent = b ? ON_TEXT : OFF_TEXT;
  d.classList.toggle('sec-warn', !b);
  ME.querySelector('.sec-users').hidden = !b;
  if (!b) closeUser();
}

me.newgroups = [];

me.uiReady = function(ui) {
  // kit v1: an older Newbound's app.ui lacks the parts this page uses
  if (!(ui.version >= 4)) { ME.textContent = 'This app needs a newer Newbound on this device. Update Newbound in Peers.'; return; }
  me.ui = ui;
  ME.querySelector('.wrap').style.display = 'flex'; // a column: the header, then the scrolling page
  // After the connection bar's "Back online." (app:header, §X.19) the page
  // loads again, for whatever it missed.
  document.addEventListener('nb-refresh', function() { location.reload(); });
  // ? opens Security's help on the right (#help)
  ME.addEventListener('click', function(e) {
    var h = e.target.closest && e.target.closest('.nb-hdr a[aria-label="Help"]');
    if (!h) return;
    e.preventDefault();
    me.toggleHelp();
  });
  ui.route(function(a) {
    if (a.help) { if (!me.helpDrawer) me.openHelp(); }
    else if (me.helpDrawer) me.helpDrawer.close();
  });
  drawPage(ui);
  drawUserForm(ui);
  me.loadSettings();
  // Who is signed in, so the drawer can say when a change is to your own account.
  json('../security/current_user', null, function(result) {
    if (result.status == 'ok' && result.data) me.myid = result.data.id;
  });
  me.loadGroups();
};

// Help (?): the guide will show on the right, inside Newbound and offline
// (§X.13). Until each app's guide ships with its library, the panel says so.
me.helpDrawer = null;
me.openHelp = function() {
  if (me.helpDrawer || !me.ui) return;
  if (me.userDrawer) closeUser();
  var body = document.createElement('p');
  body.textContent = 'Product and technical documentation will show here. It’s a work in progress.';
  var d = me.ui.drawer({ title: 'Security help', body: body, from: ME.querySelector('.nb-hdr a[aria-label="Help"]'), onClose: function() {
    if (me.helpDrawer === d) me.helpDrawer = null;
    if (location.hash == '#help') history.replaceState(null, '', location.pathname + location.search);
  } });
  if (!d) return;
  me.helpDrawer = d;
  if (location.hash != '#help') history.replaceState(null, '', location.pathname + location.search + '#help');
};
me.toggleHelp = function() { if (me.helpDrawer) me.helpDrawer.close(); else me.openHelp(); };

// --- The page: the switch, Users with its filter and Add user, two tables ---

function addButton(label, onClick) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'nb-ib';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.innerHTML = '<img src="../app/asset/app/icons/ui/dark/add.svg" alt="">';
  b.addEventListener('click', onClick);
  return b;
}
// A field with a + button after its box: the box and the button share a row,
// the rule stays under the box.
function withButton(f, b) {
  var row = document.createElement('div');
  row.className = 'sec-inputrow';
  f.insertBefore(row, f.input);
  row.appendChild(f.input);
  row.appendChild(b);
  return f;
}

function drawPage(ui) {
  // The switch: no words of its own (the title next to it changes), so its name is "Security".
  var sw = ui.sw({ name: 'Security', onChange: function(on, fail) { me.setSecurity(on, fail); } });
  sw.setAttribute('aria-describedby', 'sec-power-desc');
  me.powerSw = sw;
  ME.querySelector('.sec-power-sw').appendChild(sw);
  // The words next to it work it too, as its label did.
  ME.querySelector('.sec-power-text').addEventListener('click', function() { sw.click(); });

  // ⓘ by Users: what a group is (Show details, §X.13)
  ME.querySelector('.sec-users-title').appendChild(ui.infoButton({ name: 'Groups',
    text: ['A group is a name that apps and commands can list. Whoever is in it can use them. You choose groups for a user or a device by opening it.',
           'admin, update, status and anonymous are built in. The rest are yours, and last as long as someone is in them.'] }));
  var dev = ME.querySelector('#sec-h-devices');
  dev.insertBefore(ui.infoButton({ name: 'Connected devices',
    text: 'Each one has its own ID, made when Newbound first ran there. The name can change, the ID stays.' }), dev.querySelector('.sec-section-count'));

  var ctl = ME.querySelector('.sec-ctl');
  me.filterF = ui.field({ label: 'Filter by group', type: 'select', options: [{ value: '', label: 'All groups' }] });
  me.filterF.classList.add('sec-filter');
  me.filterF.input.addEventListener('change', applyFilter);
  ctl.appendChild(me.filterF);
  me.addF = withButton(ui.field({ label: 'Add user', help: RULE, autocomplete: 'off' }), addButton('Add user', addUser));
  me.addF.classList.add('sec-adduser');
  me.addF.input.spellcheck = false;
  me.addF.input.addEventListener('keydown', function(e) { if (e.key == 'Enter') addUser(); });
  // Typing again clears the error.
  me.addF.input.addEventListener('input', function() { ui.clearFieldError(this); });
  ctl.appendChild(me.addF);

  me.tables = {};
  ['people', 'devices'].forEach(function(which) {
    var el = ME.querySelector('.sec-table[data-list="' + which + '"]');
    me.tables[which] = ui.table(el, {
      name: 'security-' + which,
      columns: [
        { id: 'displayname', label: 'Name', sort: true, width: '32%' },
        { id: 'id', label: which == 'people' ? 'ID' : 'Device ID', sort: true, mono: true, width: '34%' },
        { id: 'groups', label: 'Groups', text: function(r) { return r.groups.length ? r.groups.join(', ') : 'no groups'; } }
      ],
      sort: { id: 'displayname', dir: 'asc' },
      open: function(r) { openUser(r.id); }
    });
    // A row opens with Space too, as a button does (the table takes Enter).
    el.addEventListener('keydown', function(e) {
      if (e.key != ' ') return;
      var t = e.target;
      if (t.tagName != 'TR' && !(t.classList && t.classList.contains('nb-table-w'))) return;
      var r = t.closest('tr, .nb-table-li');
      if (!r || !r.nbRow) return;
      e.preventDefault();
      openUser(r.nbRow.id);
    });
  });
}

// The setting: Security on or off for the whole device (config.security).
me.loadSettings = function() {
  var ui = me.ui, spot = ME.querySelector('.sec-state');
  var wait = ui.loading(spot, 'Loading Security…');
  json('../app/settings', null, function(result) {
    wait.done();
    if (result.status != 'ok') {
      ui.state(spot, { kind: 'error', text: 'Couldn’t read this device’s settings.',
        help: 'Your session may have ended. Try again, or sign in again.',
        details: failDetails('app.settings', result) });
      return;
    }
    ui.state(spot, null);
    me.settings = result.data;
    var b = !!result.data.security;
    me.powerSw.swSet(b);
    ME.querySelector('.sec-power').hidden = false;
    setPower(b);
    if (b) me.buildUsers();
  });
};

me.setSecurity = function(b, fail) {
  var ui = me.ui;
  var data = me.settings;
  var was = data.security;
  data.security = b;
  json('../app/settings', "settings=" + encodeURIComponent(JSON.stringify(data)), function(result) {
    if (result.status != 'ok') {
      data.security = was;
      fail(String(result.msg || 'Couldn’t change Security.'));
      return;
    }
    setPower(b);
    ui.announce(b ? 'Security is on' : 'Security is off');
    if (b) me.buildUsers();
  });
};

function failDetails(cmd, result) {
  return [{ title: 'Command', value: cmd }, { title: 'Answer', value: String((result && result.msg) || 'no reply') },
          { title: 'Time', value: me.ui.when ? me.ui.when(Date.now()) : new Date().toString() }];
}

// The users part can't be read: the kit's error state in its place, with Try again.
function listFailed(cmd, result) {
  var spot = ME.querySelector('.sec-list-state');
  ME.querySelector('.sec-lists').hidden = true;
  me.ui.state(spot, { kind: 'error', text: 'The list didn’t load.',
    help: 'Your session may have ended. Try again, or sign in again.',
    retry: function() { me.ui.state(spot, null); me.loadGroups(function() { me.buildUsers(); }); },
    details: failDetails(cmd, result) });
}

me.loadGroups = function(cb) {
  send_groups(function(result) {
    if (result.status != 'ok') listFailed('security.groups', result);
    else {
      me.groups = cleanGroups(result.data);
      me.groups.sort();
      var sel = me.filterF.input;
      var val = sel.value;
      sel.replaceChildren();
      [''].concat(me.groups).forEach(function(g) {
        var o = document.createElement('option');
        o.value = g;
        o.textContent = g || 'All groups';
        sel.appendChild(o);
      });
      sel.value = me.groups.indexOf(val) != -1 ? val : '';
      if (cb) cb();
    }
  });
};

// Device accounts (other Newbound peers) have a 36-character UUID as their ID.
function isDevice(id) { return id.length == 36; }

// What the built-in groups allow. Any other group reaches whatever commands and
// apps list it among their groups.
var GROUPDESC = {
  admin: 'Full access to everything on this device.',
  update: 'Can download library updates from this device.',
  anonymous: 'What everyone can reach, even without signing in.',
  status: 'Can see counts in Peers: alerts waiting, recording, jobs, free disk. Never what they are.'
};
// Always listed in the drawer, in this order, whether or not anyone has them.
var BUILTIN = ['admin', 'update', 'status', 'anonymous'];
var CUSTOMDESC = 'Reaches the commands and apps that list this group.';

function inFilter(id) {
  var val = me.filterF.input.value;
  var g = me.users[id].groups;
  return val == '' || g.indexOf(val) != -1 || (g.length == 0 && val == 'anonymous');
}

function renderList(which, ids, total) {
  var t = me.tables[which];
  t.setRows(ids.map(function(id) { var u = me.users[id]; return { id: id, displayname: u.displayname, groups: u.groups }; }));
  if (!ids.length) {
    var msg = total ? 'None in this group.'
      : which == 'people' ? 'No people yet. Add one above.' : 'No devices yet. Pair one in the Peers app.';
    t.state({ kind: 'empty', text: msg });
  }
  ME.querySelector('.sec-section-count[data-count="' + which + '"]').textContent = ids.length == total ? total : ids.length + ' of ' + total;
}

function applyFilter() {
  var ids = Object.keys(me.users || {});
  ids.sort(function(a, b) {
    var x = String(me.users[a].displayname).toLowerCase(), y = String(me.users[b].displayname).toLowerCase();
    return x < y ? -1 : x > y ? 1 : a < b ? -1 : 1;
  });
  var people = ids.filter(function(id) { return !isDevice(id); });
  var devices = ids.filter(isDevice);
  renderList('people', people.filter(inFilter), people.length);
  renderList('devices', devices.filter(inFilter), devices.length);
}

me.buildUsers = function(cb) {
  var spot = ME.querySelector('.sec-list-state');
  var first = !me.users;
  var wait = first ? me.ui.loading(spot, 'Reading the list…') : null;
  if (first) ME.querySelector('.sec-lists').hidden = true;
  send_users(function(result) {
    if (wait) wait.done();
    if (result.status != 'ok') listFailed('security.users', result);
    else {
      me.ui.state(spot, null);
      ME.querySelector('.sec-lists').hidden = false;
      me.users = result.data;
      for (var id in me.users) me.users[id].groups = cleanGroups(me.users[id].groups);
      applyFilter();
      if (cb) cb();
    }
  });
};

// --- Edit user / Edit device: the kit's drawer (§X.12) ---

var UF = ME.querySelector('.sec-user');
var PARK = ME.querySelector('.sec-park');
me.userDrawer = null;

function drawUserForm(ui) {
  me.nameF = ui.field({ label: 'Display name', autocomplete: 'off' });
  UF.querySelector('.sec-u-name').appendChild(me.nameF);
  // Passwords never reach the browser. The box starts empty (empty = keep the
  // current one, the rule under it); where the current one can be read is in
  // its ⓘ (Show details, §X.13), set for each user as the drawer opens.
  me.pwF = ui.field({ label: 'New password', type: 'password', autocomplete: 'new-password',
    help: 'Leave it empty to keep the current password.',
    info: { text: 'The current password is never shown here. It is kept on this device, in the user’s file in the Newbound folder.' } });
  UF.querySelector('.sec-u-pw').appendChild(me.pwF);
  me.groupF = withButton(ui.field({ label: 'New group', help: RULE, autocomplete: 'off' }), addButton('Add group', addGroup));
  me.groupF.input.spellcheck = false;
  me.groupF.input.addEventListener('keydown', function(e) { if (e.key == 'Enter') addGroup(); });
  me.groupF.input.addEventListener('input', function() { ui.clearFieldError(this); });
  UF.querySelector('.sec-u-newgroup').appendChild(me.groupF);
}

function closeUser() { if (me.userDrawer) me.userDrawer.close(); }

// Escape on "Remove admin access?" answers that question only: the kit's
// drawer would also take that Escape and close Edit user with its edits.
window.addEventListener('keydown', function(e) {
  if (e.key != 'Escape' || !me.userDrawer) return;
  var c = document.querySelector('[role=alertdialog]');
  if (!c || !c.getClientRects().length) return;
  var no = [].filter.call(c.querySelectorAll('button'), function(b) { return b.textContent.trim() == 'Cancel'; })[0];
  if (!no) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  no.click();
}, true);

function openUser(id) {
  var ui = me.ui;
  var user = me.users[id];
  if (!user) return;
  if (me.userDrawer) closeUser();
  me.selecteduser = id;
  var dev = isDevice(id);
  UF.classList.toggle('sec-device', dev);
  UF.querySelector('.sec-uid').textContent = id;
  me.nameF.input.value = user.displayname;
  me.pwF.input.value = '';
  var info = me.pwF.querySelector('.nb-info');
  if (info) info.setAttribute('data-info', JSON.stringify({
    name: 'New password',
    text: 'The current password is never shown here. It is kept on this device, in the user’s file in the Newbound folder.',
    details: [{ title: 'Password file', value: 'users/' + id + '.properties' }]
  }));
  me.groupF.input.value = '';
  ui.clearFieldError(me.groupF.input);
  saveError(null);
  deleteReset();
  // A group made here lasts only until the drawer closes, unless Save writes it.
  me.newgroups = [];
  buildGroupList(user.groups);

  var from = ME.querySelector('[data-nb-focus="row-' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  var d = ui.drawer({
    title: dev ? 'Edit device' : 'Edit user',
    body: UF,
    from: from,
    foot: [{ label: 'Cancel', kind: 'quiet' }, { label: 'Save', kind: 'main', onClick: function() { saveUser(); } }],
    onClose: function() {
      if (me.userDrawer === d) { me.userDrawer = null; me.newgroups = []; }
      PARK.appendChild(UF);
    }
  });
  if (!d) return;
  me.userDrawer = d;
  d.el.classList.add('sec-drawer');
}

// The built-in groups first, then every other group in use (A-Z), then any
// group just added here. Each with what it allows under it.
function buildGroupList(checked) {
  var all = BUILTIN.slice();
  var add = function(g) { if (all.indexOf(g) == -1) all.push(g); };
  me.groups.filter(function(g) { return me.newgroups.indexOf(g) == -1; }).sort().forEach(add);
  checked.slice().sort().forEach(add);
  me.newgroups.forEach(add);
  var list = UF.querySelector('.sec-grouplist');
  list.replaceChildren();
  all.forEach(function(group) {
    var isnew = me.newgroups.indexOf(group) != -1;
    var c = me.ui.check({ label: group, value: group, checked: checked.indexOf(group) != -1,
      help: isnew ? 'New. Kept when you save.' : (GROUPDESC[group] || CUSTOMDESC) });
    c.input.classList.add('groupcheckbox');
    if (isnew) c.classList.add('sec-new');
    list.appendChild(c);
  });
}

function checkedGroups() {
  var groups = [];
  UF.querySelectorAll('.groupcheckbox').forEach(function(box) {
    if (box.checked) groups.push(box.value);
  });
  return groups;
}

var validchars = 'abcdefghijklmnopqrstuvwxyz_0123456789';

function validateName(s) {
  var i = s.length;
  if (i == 0) return false;
  while (i-->0) if (validchars.indexOf(s.charAt(i)) == -1) return false;
  return true;
}

// Nothing here is refused, only warned about (decided 2026-12-26): your own
// account, the user named admin and the last admin can all be deleted or lose
// the admin group. The same warning is in deleteuser's description, for
// callers that have no dialog.

// The people in the admin group. Devices don't count: nobody signs in as one.
function adminPeople() {
  return Object.keys(me.users || {}).filter(function(id) {
    return !isDevice(id) && me.users[id].groups.indexOf('admin') != -1;
  });
}
function isLastAdmin(id) {
  var a = adminPeople();
  return a.length == 1 && a[0] == id;
}
var LASTADMIN = "After this, nobody can sign in to manage this device. Getting an admin back needs access to this machine's files.";

// After a change to the signed-in account: go to the sign-in page when this
// session is no longer that user, otherwise carry on.
function leaveIfSignedOut(cb) {
  json('../security/current_user', null, function(result) {
    if (result.status != 'ok' || !result.data || result.data.id != me.myid) window.location.href = '../app/login.html';
    else if (cb) cb();
  });
}

// A save that fails says why in the drawer, which stays open (§X.19: errors
// show where they happened, never as a toast).
function saveError(msg) {
  var p = UF.querySelector('.sec-save-err');
  p.textContent = msg ? '⚠ ' + msg : '';
  p.hidden = !msg;
  if (msg && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' });
}

function saveUser() {
  var id = me.selecteduser;
  var user = me.users[id];
  var groups = checkedGroups();
  var displayname = me.nameF.input.value;
  // Empty = keep the current password (setuser's rule).
  var password = me.pwF.input.value;
  me.pwF.input.value = '';
  var losing = user.groups.indexOf('admin') != -1 && groups.indexOf('admin') == -1;
  var self = losing && id == me.myid;
  var last = losing && isLastAdmin(id);
  var save = function() {
    saveError(null);
    // keepalive, address, port: null leaves a peer's stored values unchanged.
    // The page's copy of the user isn't touched here: a save that works reads
    // the list again, and one that fails leaves what is stored on screen.
    send_setuser(id, displayname, password, groups, null, null, null, function(result) {
      if (result.status != 'ok') { saveError(String(result.msg || 'Couldn’t save.')); return; }
      // Group changes apply to live sessions at once: without admin this
      // session can't read the user list any more.
      if (self) { window.location.href = '../app/login.html'; return; }
      closeUser();
      me.ui.toast('Saved.');
      me.loadGroups(function() { me.buildUsers(); });
    });
  };
  if (!self && !last) save();
  else {
    var esc = me.ui.escHTML;
    var text = self ? "You're taking admin away from the account you're signed in with. You won't be able to open Security with it again."
                    : 'This takes admin away from ' + esc(id) + ', the last user in the admin group.';
    if (last) text += (self ? ' It is the last user in the admin group. ' : ' ') + LASTADMIN;
    me.ui.confirm({
      title: 'Remove admin access?',
      text: text,
      ok: 'Remove',
      cb: function(yes) { if (yes) save(); }
    });
  }
}

// Delete (§X.12): an inline type-the-name confirm, in the drawer. What it
// removes, and the warnings for your own account and the last admin, show
// above it while it's open.
var DELBTN = UF.querySelector('.sec-delete');
var DELTEXT = UF.querySelector('.sec-del-text');
function deleteReset() {
  if (DELBTN.nbConfirm) { DELBTN.nbConfirm.remove(); DELBTN.nbConfirm = null; }
  DELBTN.hidden = false;
  DELTEXT.hidden = true;
}
// The kit puts the button back on Cancel or Escape: the words go with the box.
new MutationObserver(function() { if (!DELBTN.hidden) DELTEXT.hidden = true; })
  .observe(DELBTN, { attributes: true, attributeFilter: ['hidden'] });

DELBTN.addEventListener('click', function() {
  var id = me.selecteduser;
  var dev = isDevice(id);
  var user = me.users[id] || {};
  var who = user.displayname && user.displayname != id ? user.displayname + ' (' + id + ')' : id;
  var text = dev ? 'This removes the device ' + who + ' and the access its groups gave it here.'
                 : 'This removes ' + who + '. They can no longer sign in, and they are signed out everywhere.';
  if (id == me.myid) text += " This is the account you're signed in with: you'll be signed out too.";
  if (isLastAdmin(id)) text += ' It is the last user in the admin group. ' + LASTADMIN;
  DELTEXT.textContent = text + " It can't be undone.";
  DELTEXT.hidden = false;
  // A person types their ID; a device its name, since its ID is 36 characters.
  var word = dev && user.displayname ? user.displayname : id;
  me.ui.confirmDelete(DELBTN, { name: word, onDelete: function(done) { deleteUser(id, done); } });
});

function deleteUser(id, done) {
  send_deleteuser(id, function(result) {
    if (result.status != 'ok') { done(String(result.msg || 'Couldn’t delete.')); return; }
    var refresh = function() { me.loadGroups(function() { me.buildUsers(); }); };
    // "OK", "Not found" (already gone), or a text starting "ERROR:".
    if (/^ERROR/.test(result.msg || '')) { done(result.msg); refresh(); return; }
    done();
    closeUser();
    // Deleting your own account ended this session: leave before the list
    // is asked for again, or every call fails.
    if (id == me.myid) { leaveIfSignedOut(refresh); return; }
    me.ui.toast(id + ' was deleted.');
    refresh();
  });
}

function addUser() {
  var input = me.addF.input;
  var name = input.value;
  var b = validateName(name);
  // Errors show under the field and are announced (WCAG 3.3.1, 4.1.3).
  var ui = me.ui;
  if (!b) ui.fieldError(input, 'User names use lowercase letters, digits and _ only.');
  else {
    if (me.users[name]) {
      ui.fieldError(input, 'That user already exists.');
    }
    else {
      ui.clearFieldError(input);
      // An empty password makes setuser give the new account a random one; the
      // drawer that opens next is where a real one is set.
      send_setuser(name, name, '', [], null, null, null, function(result) {
        // A failure keeps the name in the box, so it can be tried again.
        if (result.status != 'ok') { ui.fieldError(input, String(result.msg || 'Couldn’t add the user.')); return; }
        input.value = '';
        me.filterF.input.value = '';
        me.buildUsers(function() {
          openUser(name);
          ui.toast(name + ' was added, with a random password. Set a new one here.');
        });
      });
    }
  }
}

function addGroup() {
  var input = me.groupF.input;
  var name = input.value;
  var b = validateName(name);
  var ui = me.ui;
  if (!b) ui.fieldError(input, 'Group names use lowercase letters, digits and _ only.');
  else {
    if (me.groups.indexOf(name) != -1 || me.newgroups.indexOf(name) != -1) {
      ui.fieldError(input, 'That group already exists.');
    }
    else {
      ui.clearFieldError(input);
      var checked = checkedGroups();
      // Only in this drawer until Save writes it to a user: opening the drawer
      // empties me.newgroups, so closing without saving drops it.
      me.newgroups.push(name);
      checked.push(name);
      buildGroupList(checked);
      input.value = '';
      var last = UF.querySelector('.sec-grouplist').lastElementChild;
      if (last && last.scrollIntoView) last.scrollIntoView({ block: 'nearest' });
    }
  }
}
