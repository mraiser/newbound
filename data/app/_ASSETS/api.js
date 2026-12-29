var CACHEMILLIS = 5000;
var CTLCACHE = {};
var DATACACHE = {};
var alljsapis = {};
var allmetas = {};
var CMDS = {};
var PENDING = {};
var SOCK = null;

function guid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random()*16|0, v = c == 'x' ? r : (r&0x3|0x8);
    return v.toString(16);
  });
}

function D$(lib, ctl, name, cb) {
  lookupID(lib, ctl, function(id) {
    if (id) {
      ctl = getByProperty(CTLCACHE[lib].list, 'id', id);
      if (ctl) {
        if (ctl.data) {
          var data = getByProperty(ctl.data.data, "name", name);
          if (!data) cb(null);
          else {
            json('read', 'lib='+encodeURIComponent(lib)+'&id='+encodeURIComponent(data.id), function(result) {
              if (result.status != 'ok') cb(null);
              else cb(result.data);
            });
          }
        }
        else {
          json('read', 'lib='+encodeURIComponent(lib)+'&id='+encodeURIComponent(id), function(result) {
            if (result.status != 'ok') cb(null);
            else {
              ctl.data = result.data;
              D$(lib, id, name, cb);
            }
          });
        }
      }
      else cb(null);
    }
  });
}

function lookupID(lib, name, cb) {
  var now = new Date().getTime();

  var x = CTLCACHE[lib];
  if (!x) x = CTLCACHE[lib] = { when: 0, waiting: {} };
  if (now - x.when > CACHEMILLIS) {
    if (x.fetching) setTimeout(function(){ lookupID(lib, name, cb) }, 100);
    else {
      x.fetching = true;
      json('../app/read', 'lib='+encodeURIComponent(lib)+'&id=controls', function(result) {
        if (result.status != 'ok') { x.fetching = false; cb(name); }
        else {
          x.when = now;
          x.fetching = false;
          x.list = result.data.list;
          lookupID(lib, name, cb);
        }
      });
    }
  }
  else {
    var y = getByProperty(x.list, 'name', name);
    cb(y ? y.id : name);
  }
}

// Cross-control command calls go through here by name; relative paths
// throughout, so tunneled pages stay in-tunnel.
function invokeCommand(lib, ctl, cmd, args, cb) {
  lookupID(lib, ctl, function(id) {
    json('../app/read', 'lib='+encodeURIComponent(lib)+'&id='+encodeURIComponent(id), function(result) {
      if (result.status != 'ok') { cb(result); return; }
      var entry = getByProperty(result.data.cmd, 'name', cmd);
      if (!entry) { cb({ status: 'err', msg: 'no command '+cmd+' on '+lib+'.'+ctl }); return; }
      json('../app/exec', 'lib='+encodeURIComponent(lib)+'&id='+encodeURIComponent(entry.id)
        +'&args='+encodeURIComponent(JSON.stringify(args)), cb);
    });
  });
}

function fetchNextData(lib, data, whendone) {
  if (DATACACHE[lib] && DATACACHE[lib][data.id] && DATACACHE[lib][data.id].data) {
    whendone(JSON.parse(JSON.stringify(DATACACHE[lib][data.id].data)));
  }
  else {
    if (!DATACACHE[lib]) DATACACHE[lib] = {};
    if (DATACACHE[lib][data.id]) {
      DATACACHE[lib][data.id].list.push({lib:lib, data:data, xxx:whendone});
    }
    else {
      DATACACHE[lib][data.id] = { list:[] };

      json('../app/read', 'lib='+lib+'&id='+data.id, function(result) {
        DATACACHE[lib][data.id].data = result;

        for (var i in DATACACHE[lib][data.id].list) {
          DATACACHE[lib][data.id].list[i].xxx(JSON.parse(JSON.stringify(result)));
        }

        whendone(result);
      });
    }
  }
}

function handlenextdata(el, dat, lib, finish) {
  if (dat.length == 0) finish();
  else {
    var data = dat.shift();
    fetchNextData(lib, data, function(result) {
      el.dataset[data.name] = JSON.stringify(result.data);
      handlenextdata(el, dat, lib, finish);
    });
  }
}

function build(el, apijs, html, css, js) {
  var newhtml = '<style scoped>'+css+'</style>';
  newhtml += html;
  newhtml += '<'+'script>document.getElementById("'+el.id+'").api = new function() { this.UUID = "'+el.id+'";\n'+apijs+'\n'+js+'\n };<'+'/script>';
  return newhtml;
}

function getjsapi(lib, id, cb) {
  if (alljsapis[lib] && alljsapis[lib][id])
    if (Array.isArray(alljsapis[lib][id])) alljsapis[lib][id].push(cb);
    else cb(lib, id, alljsapis[lib][id]);
  else {
    if (!alljsapis[lib]) alljsapis[lib] = {};
    if (!alljsapis[lib][id]) alljsapis[lib][id] = [cb];
    send_buildjsapi(lib, id, function(result) {
      var n = alljsapis[lib][id].length;
      for (var i=0; i<n; i++) alljsapis[lib][id][i](lib, id, result);
      alljsapis[lib][id] = result;
    });
  }
}

// ── THE PLUGIN PASS ─────────────────────────────────────────────────────────
// The registry (runtime/dev/plugins.json, read once per page through
// dev.plugins.list_plugins) names PLUGINS and the controls they TARGET.
// After any control finishes activating, entries targeting it install —
// into el.querySelector(selector), or into a hidden div appended to the
// control when the entry has no selector (a headless payload riding the
// target's lifecycle). Hosts carry no plugin knowledge; the mechanism
// lives here, in the platform's one mounter. Plugins are controls, so
// they get their own pass (grafts on grafts work); the nesting cap stops
// a cyclic registry.
var NB_PLUGINS = null;
function pluginRegistry(cb) {
  if (NB_PLUGINS) {
    if (Array.isArray(NB_PLUGINS)) NB_PLUGINS.push(cb);
    else cb(NB_PLUGINS);
    return;
  }
  NB_PLUGINS = [cb];
  invokeCommand('dev', 'plugins', 'list_plugins', {}, function(result) {
    var reg = (result && result.status == 'ok' && result.data) ? result.data : {};
    var waiting = NB_PLUGINS;
    NB_PLUGINS = reg;
    for (var i = 0; i < waiting.length; i++) waiting[i](reg);
  });
}

function installPlugins(el) {
  if (!el || !el.meta || !el.meta.name || !el.nblib) return;
  var depth = 0;
  var up = el;
  while (up) {
    if (up.getAttribute && up.getAttribute('data-nb-plugin')) depth++;
    up = up.parentElement;
  }
  if (depth > 4) return;
  pluginRegistry(function(reg) {
    for (var key in reg) {
      var p = reg[key];
      if (!p || p.target_lib != el.nblib || p.target_ctl != el.meta.name) continue;
      var slot;
      if (p.selector) {
        slot = el.querySelector(p.selector);
        if (!slot || slot.getAttribute('data-nb-plugin')) continue;
      }
      else {
        slot = document.createElement('div');
        slot.hidden = true;
        el.appendChild(slot);
      }
      slot.setAttribute('data-nb-plugin', key);
      installControl(slot, p.plugin_lib, p.plugin_ctl, null,
        { lib: el.nblib, name: el.meta.name, id: el.meta.id });
    }
  });
}

function installControl(el, lib, id, cb, data) {
  // legacy callers pass a selector string where the element goes
  if (typeof el === 'string') el = document.querySelector(el);

  var oldhtml = Array.from(el.children);

  // A data-control attribute is the mount DECLARATION — the record the
  // store, siblings, and selectors read. It is never rewritten here: a
  // declared element keeps its declared value verbatim; only a bare
  // programmatic mount gets one recorded ({lib,id}, never props — props
  // can hold functions and cycles that don't survive stringify).
  if (!data) {
    var d2 = el.dataset.control ? el.dataset.control : null;
    if (d2 && d2[0] == '{') { try { d2 = JSON.parse(d2); } catch (x) { d2 = null; } }
    else d2 = null;
    data = d2 ? d2 : { lib:lib, id:id };
  }
  el.ctl = data;

  if (!el.dataset.control) el.dataset.control = JSON.stringify({ lib:lib, id:id });
  el.DATA = data;

  lookupID(lib, id, function(id2) {
    if (id2 != null) id = id2;

    function handlejsapi(lib, id, result) {
      console.log("JSAPI "+lib+"/"+id+": "+JSON.stringify(result));
      var apijs = (result.data && result.data.js) || '';

      function getctlmeta(lib, id, cb) {
        if (allmetas[lib] && allmetas[lib][id]) {
          if (Array.isArray(allmetas[lib][id])) allmetas[lib][id].push(cb);
          else cb(lib, id, allmetas[lib][id]);
        }
        else {
          if (!allmetas[lib]) allmetas[lib] = {};
          if (!allmetas[lib][id]) allmetas[lib][id] = [cb];
          json('../app/read', 'lib='+encodeURIComponent(lib)+'&id='+encodeURIComponent(id), function(result) {
            var n = allmetas[lib][id].length;
            for (var i=0; i<n; i++) allmetas[lib][id][i](lib, id, Object.assign({}, result));
            // A failed read is never cached: the next mount asks again.
            if (result.status == 'ok') allmetas[lib][id] = result;
            else delete allmetas[lib][id];
          });
        }
      }

      function handlectlmeta(lib, id, result) {
        el.meta = result.data;
        el.nblib = lib;
        if (!el.id) el.id = guid();

        if (cb) {
          el.cb = cb;
        }

        // A control may lack any facet (a js-only control has no html):
        // an absent key must read as empty, not as the text "undefined".
        var html = (result.data && result.data.html) || '';
        var css = (result.data && result.data.css) || '';
        var js = (result.data && result.data.js) || '';
        var dat = (result.data && result.data.data) || [];

        var newhtml = build(el, apijs, html, css, js);

        var finish = buildFinish(el, newhtml, oldhtml, cb);
        if (dat != null && dat.length>0) handlenextdata(el, dat.slice(), lib, finish);
        else finish();
      }
      getctlmeta(lib, id, handlectlmeta);
    }

    getjsapi(lib, id, handlejsapi);
  });
}

function buildFinish(el, newhtml, oldhtml, cb) {
  function finish() {
    // Clear element
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }

    try {
      // Insert new HTML
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = newhtml;

      // Move all children from tempDiv to el
      while (tempDiv.firstChild) {
        el.appendChild(tempDiv.firstChild);
      }

      // innerHTML-parsed scripts are inert by spec; re-create each one in
      // place so the control's js actually executes.
      var scripts = el.querySelectorAll('script');
      for (var i = 0; i < scripts.length; i++) {
        var inert = scripts[i];
        var s = document.createElement('script');
        for (var j = 0; j < inert.attributes.length; j++) {
          s.setAttribute(inert.attributes[j].name, inert.attributes[j].value);
        }
        s.text = inert.textContent;
        inert.parentNode.replaceChild(s, inert);
      }

      // Trigger custom event for 'create'
      const event = new CustomEvent('create');
      el.dispatchEvent(event);
    }
    catch (x) {
      console.log(x);
      console.log(newhtml);
    }

    activateControls(el, function(api) {
      if (api) {
        api.oldhtml = oldhtml;
        if (cb) cb(api);
      }
    });
  }
  return finish;
}

function activateControl(el, cb) {
  var c = el.dataset.control || null;
  if (c && (c[0] == '{' || c[0] == '[')) { try { c = JSON.parse(c); } catch (x) {} }
  if (c && c.lib) {
    if (c.require_groups) {
      json('../security/current_user', null, function(result) {
        for (group in c.require_groups) {
          if (result.data.groups.indexOf(c.require_groups[group]) == -1) {
            window.location.href='../app/login.html';
          }
        }
      });
    }
    installControl(el, c.lib, c.id, cb);
  }
  else if (c) {
    var i = c.indexOf(':');
    var j = c.indexOf(':', i+1);
    var data = j != -1 ? c.substring(j+1) : null;
    var sa = c.split(":");
    data = sa.length<3 ? null : sa[2][0] == '{' || sa[2][0] == '[' ? JSON.parse(data) : data;
    installControl(el, sa[0], sa[1], cb, data);
  }
}

function activateControls(element, cb) {
  var all = [];
  var done = [];

  function finish() {
    setTimeout(function() {
      if (cb) cb(element.api);
      if (element.api && element.api.ready) element.api.ready(element);
      installPlugins(element);
    }, 0);
  }

  var controls = element.querySelectorAll('.data-control');
  controls.forEach(function(el) {
    try {
      all.push(el);
      activateControl(el, function(api) {
        done.push(true);
        if (done.length == all.length) finish();
      });
    }
    catch (x) { console.log(x); }
  });

  if (all.length == 0) finish();
}

function send_buildjsapi(lib, id, cb) {
  var xhr = new XMLHttpRequest();
  xhr.open('GET', "../app/jsapi/js/"+encodeURIComponent(lib)+"/"+encodeURIComponent(id)+".js", true);

  xhr.onload = function() {
    if (xhr.status >= 200 && xhr.status < 400) {
      var js = xhr.responseText;
      // Check if js is already a JSON object
      try {
        var jsonResponse = JSON.parse(js);
        if (jsonResponse.status) {
          cb(jsonResponse);
          return;
        }
      } catch (e) {
        // Not JSON, continue with normal processing
      }

      var result = {};
      result.data = {};
      result.data.js = js;
      cb(result);
    } else {
      console.log('Error: ' + xhr.status);
      var result = {};
      result.data = {};
      result.data.js = '';
      cb(result);
    }
  };

  xhr.onerror = function() {
    console.log('Network error occurred');
    var result = {};
    result.data = {};
    result.data.js = '';
    cb(result);
  };

  xhr.send();
}

function msg(m, color, div) {
  if (!div) div = 'msgdiv';
  var msgDiv = document.getElementById(div);
  if (msgDiv) {
    msgDiv.style.color = color;
    msgDiv.innerHTML = m;
  }
}

function error(m, div) {
  msg('ERROR: '+m, 'red', div);
}

function info(m, div) {
  msg(m, '#333', div);
}

function getByProperty(array, id, val) {
  if (array) {
    var i = array.length;
    while (i-->0) if (array[i][id] == val) return array[i];
  }
  return null;
}

var lettersandnumberonly ='abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890';

function lettersAndNumbersOnly(s) {
    var out = "";
    var i = s.length;
    while (i-->0) {
        var ss = s.substring(i,i+1);
        if (lettersandnumberonly.indexOf(ss) != -1) {
            out = ss+out;
        }
    }

    return out;
}

// The websocket went away with requests still unanswered. Each one is
// settled exactly once: reads (safe to repeat) go again over XHR, anything
// else gets the error, since the server may already have run it.
function wsDropped(o) {
  var cmds = CMDS, pend = PENDING;
  CMDS = {};
  PENDING = {};
  for (var i in cmds) {
    if (pend[i]) json(pend[i].cmd, pend[i].vars, cmds[i]);
    else if (cmds[i]) cmds[i](o);
  }
}

// The websocket comes back by itself: after a drop (a server restart, a
// laptop waking up, a network change) the page reconnects with backoff
// (1 s, doubling up to 30 s), sends its event subscriptions again and
// fires a 'nb-socket' event on document ({detail: {state: 'open',
// reconnected: true}}) so pages can catch up on what they missed. Until
// then, commands go over HTTP. Only the first connection makes commands
// wait for it (document.nbws_connecting).
var WS_RETRY = 0, WS_TIMER = null, WS_LEAVING = false, WS_OPENED = false;
try { window.addEventListener('pagehide', function() { WS_LEAVING = true; }); } catch (x) {}

function wsRetry() {
  if (WS_TIMER || WS_LEAVING) return;
  var ms = Math.min(30000, 1000 * Math.pow(2, WS_RETRY++)) + Math.floor(Math.random() * 250);
  WS_TIMER = setTimeout(function() { WS_TIMER = null; try { startWebSocket(); } catch (x) { wsRetry(); } }, ms);
}

function wsResubscribe() {
  for (var app in SUBSCRIPTIONS) for (var event in SUBSCRIPTIONS[app])
    if (SUBSCRIPTIONS[app][event].length) wsSub(app, event);
}

function startWebSocket() {
  if (!SOCK) {
    var url = document.URL;
    url = url.substring(4);
    var ii = url.indexOf('#');
    if (ii != -1) url = url.substring(0,ii);
    url = 'ws'+url;
    var connection = new WebSocket(url, ['newbound']);
    var again = WS_OPENED;
    if (!again) document.nbws_connecting = true;
    console.log(again ? "Reopening websocket" : "Opening websocket");

    connection.onopen = function() {
        SOCK = connection;
        WS_OPENED = true;
        WS_RETRY = 0;
        document.nbws_connecting = false;
        wsResubscribe();
        try { document.dispatchEvent(new CustomEvent('nb-socket', { detail: { state: 'open', reconnected: again } })); } catch (x) {}
    };

    var lost = function(what, error) {
        if (connection.nbLost) return;     // onerror is followed by onclose: settle once
        connection.nbLost = true;
        if (SOCK === connection) SOCK = null;
        document.nbws_connecting = false;
        console.log('Websocket '+what+':');
        console.log(error);
        wsDropped({ "status": "err", "msg": "Websocket "+what, "error": error });
        try { document.dispatchEvent(new CustomEvent('nb-socket', { detail: { state: 'closed' } })); } catch (x) {}
        wsRetry();
    };
    connection.onerror = function(error) { lost('error', error); };
    connection.onclose = function(error) { lost('closed', error); };

    connection.onmessage = function(e) {
      var o = JSON.parse(e.data);
      var pid = o.pid;
      var div = o.guid ? document.getElementById(o.guid) : null;
      if (CMDS[pid]) {
        var cb = CMDS[pid];
        if (cb) {
          delete CMDS[pid];
          delete PENDING[pid];
          cb(o);
        }
      }
      else if (o.app && o.event && SUBSCRIPTIONS[o.app] && SUBSCRIPTIONS[o.app][o.event])
        for (var i in SUBSCRIPTIONS[o.app][o.event])
          SUBSCRIPTIONS[o.app][o.event][i](o.data);
      else if (div && div.api && div.api.wscb) div.api.wscb(o);
      else if (typeof WSCB != 'undefined') WSCB(o);
      else console.log("Received unexpected websocket data: "+e.data);
    };
  }
}

//FIXME - Doesn't work without websocket or for local tempfiles
function tempfile(peer, stream, cb) {
    var pid = guid();
    CMDS[pid] = cb;

    var wrap = {
      "pid": pid,
      "peer": peer,
      "stream": stream
    };
    SOCK.send("tempfile "+JSON.stringify(wrap));
}

var SUBSCRIPTIONS = {};
function subscribe_event(app, event, cb) {
  if (!SUBSCRIPTIONS[app]) SUBSCRIPTIONS[app] = {};
  if (!SUBSCRIPTIONS[app][event]) SUBSCRIPTIONS[app][event] = [];
  SUBSCRIPTIONS[app][event].push(cb);
  // Sent now if the socket is open; otherwise when it opens (wsResubscribe).
  if (SUBSCRIPTIONS[app][event].length == 1 && SOCK && SOCK.readyState == 1) wsSub(app, event);
}

function wsSub(app, event) {
  // The cookie, read at send time (as json() does): only an admin session may
  // subscribe, and a login moves the session to a fresh id.
  var d = { app: app, event: event, sessionid: getSessionId() }
  try { SOCK.send("sub "+JSON.stringify(d)); } catch (x) {}
}

function json(cmd, vars, cb) {
  if (SOCK && SOCK.readyState == 1 && cmd.indexOf('http') != 0) {
    console.log('Sending json command via websocket: '+cmd+'?'+vars);
    var pid = guid();
    CMDS[pid] = cb;
    if (cb && cmd == '../app/read') PENDING[pid] = { cmd: cmd, vars: vars };

    // The cookie, read at send time: a login (here or in another tab) moves
    // the session to a fresh id, and the id captured at page load goes stale.
    var params = {
      "sessionid": getSessionId()
    };

    if (vars) {
      var list = vars.split('&');
      for (var i in list) {
        var pair = list[i].split('=');
        params[pair[0]] = decodeURIComponent(pair[1]);
      }
    }

    var wrap = {
      "pid": pid
    };

    var bot = document.URL.substring(0, document.URL.lastIndexOf('/'));
    bot = bot.substring(bot.lastIndexOf('/')+1);

    if (cmd.indexOf('../') == 0) {
      cmd = cmd.substring(3);
      var i = cmd.indexOf('/');
      bot = cmd.substring(0,i);
      cmd = cmd.substring(i+1);

      if (bot == 'peer' && cmd.indexOf('remote/') == 0) {
        cmd = cmd.substring(7);
        i = cmd.indexOf('/');
        wrap.peer = cmd.substring(0,i);
        cmd = cmd.substring(i+1);
        i = cmd.indexOf('/');
        bot = cmd.substring(0,i);
        cmd = cmd.substring(i+1);
      }
    }

    wrap.bot = bot;
    wrap.cmd = cmd;
    wrap.params = params;

    SOCK.send("cmd "+JSON.stringify(wrap));
  }
  else {
    if (document.nbws_connecting) {
      console.log('Waiting for websocket to connect...');
      setTimeout(function() {
        json(cmd, vars, cb);
      }, 10);
    }
    else {
        if (vars) vars = '&'+vars;
        else vars = '';
        vars = '?sessionid=' + sessionid + vars;

        var xhr = new XMLHttpRequest();
        xhr.open('GET', cmd+vars, true);

        xhr.onload = function() {
          if (xhr.status >= 200 && xhr.status < 400) {
            var result;
            try {
              result = JSON.parse(xhr.responseText);
            } catch (e) {
              result = { status: 'err', msg: 'Invalid JSON response' };
            }
            if (cb) cb(result);
          } else {
            console.log("Error");
            console.log(xhr);
            var result = { status: 'err', msg: xhr.responseText };
            if (cb) cb(result);
          }
        };

        xhr.onerror = function() {
          console.log("Network error");
          var result = { status: 'err', msg: 'Network error' };
          if (cb) cb(result);
        };

        xhr.send();
      }
  }
}

function setCookie(c_name, value, exdays) {
  var exdate = new Date();
  exdate.setDate(exdate.getDate() + exdays);
  var c_value = encodeURIComponent(value) + '; path=/' + ((exdays==null) ? '' : '; expires=' + exdate.toUTCString());
  document.cookie = c_name + '=' + c_value;
}

function getCookie(c_name) {
  var cookies = document.cookie.split(';');
  for (var i=0; i < cookies.length; i++) {
    var name = cookies[i].substring(0, cookies[i].indexOf('=')).trim();
    var value = cookies[i].substring(cookies[i].indexOf('=')+1);
    if (name == c_name) {
      return decodeURIComponent(value);
    }
  }
  return null;
}

// The session cookie has one name per instance, sessionid_<the server's http
// port>, so two instances on one host keep separate cookies (browsers do not
// separate cookies by port). The server puts the name in front of this file
// when it serves it (NB_SESSION_COOKIE) - the page cannot work it out, since
// behind a proxy location.port is not the server's port. A server from before
// the per-port name sends no name, and the old shared one is used.
// Everything that reads or stores the session id goes through these.
function sessionCookieName() {
  return typeof NB_SESSION_COOKIE == 'string' && NB_SESSION_COOKIE ? NB_SESSION_COOKIE : 'sessionid';
}

// The session id now: the cookie, read at call time (a login, here or in
// another tab, moves the session to a fresh id), else the id from page load.
function getSessionId() {
  return getCookie(sessionCookieName()) || sessionid;
}

// Stores a new session id (after a websocket login or sign out, where no
// Set-Cookie carries it) the way the server does: Path=/, a year, SameSite=Lax.
function setSessionId(id) {
  if (typeof id != 'string' || !/^[A-Za-z0-9_-]{16,128}$/.test(id)) return;
  var exdate = new Date();
  exdate.setDate(exdate.getDate() + 365);
  document.cookie = sessionCookieName() + '=' + id + '; path=/; expires=' + exdate.toUTCString() + '; SameSite=Lax' + (location.protocol == 'https:' ? '; Secure' : '');
  sessionid = id;
}

// "Keep me signed in" (the login page) has one cookie per instance too, or a
// second instance's login page would try this one's name and password.
function savedLoginCookieName() {
  return 'obj_placeholder' + sessionCookieName().substring('sessionid'.length);
}

function clearSavedLogin() {
  document.cookie = savedLoginCookieName() + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
}

function dget(id) {
  return document.getElementById(id);
}

function getQueryParameter(parameterName) {
  var queryString = window.location.search.substring(1);
  var parameterName = parameterName + "=";
  if (queryString.length > 0) {
    begin = queryString.indexOf(parameterName);
    if (begin != -1) {
      begin += parameterName.length;
      end = queryString.indexOf("&", begin);
      if (end == -1) {
        end = queryString.length;
      }
      return decodeURIComponent(queryString.substring(begin, end));
    }
  }
  return "null";
}

var sessionid = getQueryParameter("sessionid");
if (sessionid == 'null') sessionid = getCookie(sessionCookieName());
else {
  // ?sessionid= in the address (the desktop launch link) signs this browser in
  var launchid = sessionid;
  sessionid = getCookie(sessionCookieName());
  setSessionId(launchid);
}

function padZero(i) {
  return (i<10 ? "0" : "")+i;
}

function parseDate(date) {
  var now = new Date();
  var a1 = date.getHours()+":"+padZero(date.getMinutes());
  if (now.getYear() == date.getYear() && now.getMonth() == date.getMonth() && now.getDate() == date.getDate())
    return a1;

  var a0 = (date.getMonth()+1)+"/"+date.getDate()+"/"+(""+date.getFullYear()).substring(2);
  return a0+' '+a1;
}

if (typeof NEWBOUND_AJAX == 'undefined') try { startWebSocket(); } catch (x) {}
