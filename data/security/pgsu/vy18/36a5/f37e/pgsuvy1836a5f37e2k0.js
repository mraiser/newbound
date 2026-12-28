var me = this;
var ME = document.getElementById(me.UUID);

// A user saved with no groups loads back from its .properties file as one
// empty-string group; treat that as no groups everywhere.
function cleanGroups(list) {
  return (list || []).filter(function(g) { return g != null && g !== ''; });
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function setPower(b) {
  ME.querySelector('.sec-main').classList.toggle('sec-on', b);
  ME.querySelector('.sec-power-title').textContent = b ? 'Security is on' : 'Security is off';
  ME.querySelector('.sec-power-desc').textContent = b
    ? 'Sign-in is required, and each user reaches only what their groups allow.'
    : 'Anyone who can reach this device can use every app and command without signing in. Users can only be managed while security is on.';
}

me.newgroups = [];

me.uiReady = function(ui) {
  me.ui = ui;
  ME.querySelector('.wrap').style.display = 'flex';

  json('../app/settings', null, function(result) {
    if (result.status != 'ok') alert(JSON.stringify(result.msg));
    else {
      var b = result.data.security;
      var sw = ME.querySelector('#security-power-switch');
      sw.checked = b;
      setPower(b);
      sw.addEventListener('change', function() {
        b = this.checked;
        result.data.security = b;
        json('../app/settings', "settings=" + encodeURIComponent(JSON.stringify(result.data)), function(result) {
          if (result.status != 'ok') alert(result.msg);
          else {
            setPower(b);
            me.ui.announce(b ? 'Security is on' : 'Security is off');
            if (b) me.buildUsers();
          }
        });
      });
      if (b) me.buildUsers();
    }
  });

  // Who is signed in, so the dialogs can say when a change is to your own account.
  json('../security/current_user', null, function(result) {
    if (result.status == 'ok' && result.data) me.myid = result.data.id;
  });

  ME.querySelector('#userfilterselect').addEventListener('change', applyFilter);
  me.loadGroups();
};

me.loadGroups = function(cb) {
  send_groups(function(result) {
    if (result.status != 'ok') alert(result.msg);
    else {
      me.groups = cleanGroups(result.data);
      me.groups.sort();
      var sel = ME.querySelector('#userfilterselect');
      var val = sel.value;
      var newhtml = '<option value="">All groups</option>';
      for (var i in me.groups) {
        newhtml += '<option value="' + esc(me.groups[i]) + '">' + esc(me.groups[i]) + '</option>';
      }
      sel.innerHTML = newhtml;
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
// Always listed in the dialog, in this order, whether or not anyone has them.
var BUILTIN = ['admin', 'update', 'status', 'anonymous'];
var CUSTOMDESC = 'Reaches the commands and apps that list this group.';

function inFilter(id) {
  var val = ME.querySelector('#userfilterselect').value;
  var g = me.users[id].groups;
  return val == '' || g.indexOf(val) != -1 || (g.length == 0 && val == 'anonymous');
}

function rowHtml(id) {
  var user = me.users[id];
  var groups = user.groups.length ? esc(user.groups.join(', ')) : '<span class="ut-none">no groups</span>';
  var dev = isDevice(id);
  return '<div tabindex="0" role="button" data-id="' + esc(id) + '" class="userrow">'
    + '<img class="ut-icon" src="../app/asset/app/icons/ui/dark/' + (dev ? 'peer' : 'user') + '.svg" alt="">'
    + '<div><div class="ut-name">' + esc(user.displayname) + '</div><div class="ut-id">' + esc(id) + '</div></div>'
    + '<div class="ut-groups">' + groups + '</div></div>';
}

function renderList(which, ids, total) {
  var html = '';
  for (var i in ids) html += rowHtml(ids[i]);
  if (!ids.length) {
    var msg = total ? 'None in this group.'
      : which == 'people' ? 'No people yet. Add one above.' : 'No devices yet. Pair one in the Peers app.';
    html = '<div class="sec-empty-list">' + msg + '</div>';
  }
  ME.querySelector('.ut-rows[data-list="' + which + '"]').innerHTML = html;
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
  ME.querySelectorAll('.userlist .userrow').forEach(function(row) {
    row.addEventListener('keydown', function(e) {
      if (e.key == 'Enter' || e.key == ' ') { e.preventDefault(); this.click(); }
    });
    row.addEventListener('click', openUser);
  });
}

function openUser(e) {
  var id = this.dataset.id;
  me.selecteduser = id;
  var user = me.users[id];
  var dev = isDevice(id);
  ME.querySelector('.usercard').classList.toggle('sec-device', dev);
  ME.querySelector('.usercard-title').textContent = dev ? 'Edit device' : 'Edit user';
  ME.querySelector('.usercard-header-text').textContent = id;
  ME.querySelector('.usercard-displayname').value = user.displayname;
  // Passwords never reach the browser. The box starts empty (empty = keep the
  // current one, the rule under it); where the current one can be read is in
  // its ⓘ (Show details, DESIGN.md §X.13).
  ME.querySelector('.usercard-password').value = '';
  ME.querySelector('.usercard-pwinfo').setAttribute('data-info', JSON.stringify({
    name: 'New password',
    text: 'The current password is never shown here. It is kept on this device, in the user\'s file in the Newbound folder.',
    details: [{ title: 'Password file', value: 'users/' + id + '.properties' }]
  }));
  ME.querySelector('.usercard-newgroupname').value = '';
  document.body.api.ui.clearFieldError(ME.querySelector('.usercard-newgroupname'));
  me.newgroups = [];

  buildGroupList(user.groups);

  document.body.api.ui.popup({
    modal: true,
    clientY: e.clientY,
    clientX: e.clientX,
    closeselector: '.usercard-cancel',
    selector: '.usercard'
  });
}

me.buildUsers = function(cb) {
  send_users(function(result) {
    if (result.status != 'ok') alert(result.msg);
    else {
      me.users = result.data;
      for (var id in me.users) me.users[id].groups = cleanGroups(me.users[id].groups);
      applyFilter();
      if (cb) cb();
    }
  });
};

// The built-in groups first, then every other group in use (A-Z), then any
// group just added here.
function buildGroupList(checked) {
  var all = BUILTIN.slice();
  var add = function(g) { if (all.indexOf(g) == -1) all.push(g); };
  me.groups.filter(function(g) { return me.newgroups.indexOf(g) == -1; }).sort().forEach(add);
  checked.slice().sort().forEach(add);
  me.newgroups.forEach(add);
  var html = '';
  for (var i in all) {
    var group = all[i];
    var isnew = me.newgroups.indexOf(group) != -1;
    var desc = isnew ? 'New. Kept when you save.' : (GROUPDESC[group] || CUSTOMDESC);
    html += '<label class="plaincheckbox sec-gopt"><input data-id="' + esc(group) + '" class="groupcheckbox" type="checkbox"' + (checked.indexOf(group) != -1 ? ' checked' : '') + '>'
      + '<span class="sec-gname">' + esc(group) + '</span>'
      + '<span class="sec-gdesc' + (isnew ? ' sec-new' : '') + '">' + esc(desc) + '</span></label>';
  }
  ME.querySelector('.usercard-grouplist').innerHTML = html;
}

function checkedGroups() {
  var groups = [];
  ME.querySelectorAll('.groupcheckbox').forEach(function(box) {
    if (box.checked) groups.push(box.dataset.id);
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

ME.querySelector('.usercard-save').addEventListener('click', function() {
  var id = me.selecteduser;
  var user = me.users[id];
  var groups = checkedGroups();
  var displayname = ME.querySelector('.usercard-displayname').value;
  // Empty = keep the current password (setuser's rule).
  var password = ME.querySelector('.usercard-password').value;
  ME.querySelector('.usercard-password').value = '';
  var losing = user.groups.indexOf('admin') != -1 && groups.indexOf('admin') == -1;
  var self = losing && id == me.myid;
  var last = losing && isLastAdmin(id);
  var save = function() {
    // keepalive, address, port: null leaves a peer's stored values unchanged.
    // The page's copy of the user isn't touched here: a save that works reads
    // the list again, and one that fails leaves what is stored on screen.
    send_setuser(id, displayname, password, groups, null, null, null, function(result) {
      if (result.status != 'ok') alert(result.msg);
      // Group changes apply to live sessions at once: without admin this
      // session can't read the user list any more.
      else if (self) window.location.href = '../app/login.html';
      else me.loadGroups(function() { me.buildUsers(); });
    });
  };
  if (!self && !last) save();
  else {
    var text = self ? "You're taking admin away from the account you're signed in with. You won't be able to open Security with it again."
                    : 'This takes admin away from ' + esc(id) + ', the last user in the admin group.';
    if (last) text += (self ? ' It is the last user in the admin group. ' : ' ') + LASTADMIN;
    document.body.api.ui.confirm({
      title: 'Remove admin access?',
      text: text,
      ok: 'Remove',
      cb: function(yes) { if (yes) save(); }
    });
  }
});

ME.querySelector('.usercard-delete').addEventListener('click', function() {
  var id = me.selecteduser;
  // Deleting can't be undone: ask first (WCAG 3.3.4). Names are untrusted.
  var dev = ME.querySelector('.usercard').classList.contains('sec-device');
  var user = me.users[id] || {};
  var who = user.displayname && user.displayname != id ? esc(user.displayname) + ' (' + esc(id) + ')' : esc(id);
  var text = dev ? 'This removes the device ' + who + ' and the access its groups gave it here.'
                 : 'This removes ' + who + '. They can no longer sign in, and they are signed out everywhere.';
  if (id == me.myid) text += " This is the account you're signed in with: you'll be signed out too.";
  if (isLastAdmin(id)) text += ' It is the last user in the admin group. ' + LASTADMIN;
  document.body.api.ui.confirm({
    title: dev ? 'Delete device?' : 'Delete user?',
    text: text + " It can't be undone.",
    ok: 'Delete',
    cb: function(yes) { if (yes) deleteUser(id); }
  });
});

function deleteUser(id) {
  send_deleteuser(id, function(result) {
    if (result.status != 'ok') alert(result.msg);
    else {
      // "OK", "Not found" (already gone), or a text starting "ERROR:".
      if (/^ERROR/.test(result.msg || '')) document.body.api.ui.snackbar({ message: result.msg, kind: 'error' });
      var closebtn = ME.querySelector('.usercard-closebutton');
      if (closebtn) closebtn.click();
      var refresh = function() { me.loadGroups(function() { me.buildUsers(); }); };
      // Deleting your own account ended this session: leave before the list
      // is asked for again, or every call fails.
      if (id == me.myid) leaveIfSignedOut(refresh);
      else refresh();
    }
  });
}

function addUser() {
  var input = ME.querySelector('.newusername');
  var name = input.value;
  var b = validateName(name);
  // Errors show under the field and are announced (WCAG 3.3.1, 4.1.3).
  var ui = document.body.api.ui;
  var where = { into: ME.querySelector('.sec-users-head'), className: 'sec-head-err' };
  if (!b) ui.fieldError(input, 'User names use lowercase letters, digits and _ only.', where);
  else {
    if (me.users[name]) {
      ui.fieldError(input, 'That user already exists.', where);
    }
    else {
      ui.clearFieldError(input);
      // An empty password makes setuser give the new account a random one; the
      // dialog that opens next is where a real one is set.
      send_setuser(name, name, '', [], null, null, null, function(result) {
        // A failure keeps the name in the box, so it can be tried again.
        if (result.status != 'ok') { alert(result.msg); return; }
        input.value = '';
        ME.querySelector('#userfilterselect').value = '';
        me.buildUsers(function() {
          var row = ME.querySelector('.userrow[data-id="' + name + '"]');
          if (row) row.click();
        });
      });
    }
  }
}
ME.querySelector('.adduserbutton').addEventListener('click', addUser);
ME.querySelector('.newusername').addEventListener('keydown', function(e) {
  if (e.key == 'Enter') addUser();
});
// Typing again clears the error.
['.newusername', '.usercard-newgroupname'].forEach(function(s) {
  ME.querySelector(s).addEventListener('input', function() { document.body.api.ui.clearFieldError(this); });
});

function addGroup() {
  var input = ME.querySelector('.usercard-newgroupname');
  var name = input.value;
  var b = validateName(name);
  var ui = document.body.api.ui;
  var where = { after: input.parentElement };
  if (!b) ui.fieldError(input, 'Group names use lowercase letters, digits and _ only.', where);
  else {
    if (me.groups.indexOf(name) != -1 || me.newgroups.indexOf(name) != -1) {
      ui.fieldError(input, 'That group already exists.', where);
    }
    else {
      ui.clearFieldError(input);
      var checked = checkedGroups();
      // Only in this dialog until Save writes it to a user: opening a dialog
      // empties me.newgroups, so closing without saving drops it.
      me.newgroups.push(name);
      checked.push(name);
      buildGroupList(checked);
      input.value = '';
      var list = ME.querySelector('.usercard-grouplist');
      list.scrollTop = list.scrollHeight;
    }
  }
}
ME.querySelector('.addgroupbutton').addEventListener('click', addGroup);
ME.querySelector('.usercard-newgroupname').addEventListener('keydown', function(e) {
  if (e.key == 'Enter') addGroup();
});
