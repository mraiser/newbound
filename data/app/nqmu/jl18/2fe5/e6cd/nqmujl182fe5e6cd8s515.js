var me = this;
var ME = document.getElementById(me.UUID);

me.ready = function(){
  me.build(ME.querySelector(".api-outer"), ME.DATA);
};

// The app's commands, for developers (Details shows them with Show details):
// one row each, the command and what it takes in mono, then who may use it
// and what it does in --text-dim.
me.build = function(el, app){
  var num = 0;
  var ul = document.createElement('ul');
  ul.className = 'api-list';

  if (app.commands) {

    var list = [];
    for (var x in app.commands) list.push(x);

    function compare(a,b) {
      if (a.toLowerCase() < b.toLowerCase())
        return -1;
      if (a.toLowerCase() > b.toLowerCase())
        return 1;
      return 0;
    }

    list.sort(compare);

    for (var i in list) {
      var x = list[i];
      var comm = app.commands[x];
      var row = document.createElement('li');

      // X-1: command names and descs may come from a peer - text, never markup.
      var sig = document.createElement('div');
      sig.className = 'api-sig';
      var name = document.createElement('code');
      name.className = 'api-name';
      name.textContent = x;
      sig.appendChild(name);
      var n = comm.parameters.length;
      while (n-->0) if (comm.parameters[n].startsWith('nn_')) comm.parameters.pop(n);
      if (comm.parameters.length) {
        var parms = document.createElement('code');
        parms.className = 'api-params';
        commaList(parms, comm.parameters, null);
        sig.appendChild(parms);
      }
      row.appendChild(sig);

      var meta = document.createElement('div');
      meta.className = 'api-meta';
      if (comm.include && comm.include.length>0) commaList(meta, comm.include, 'include');
      if (comm.exclude && comm.exclude.length>0) commaList(meta, comm.exclude, 'exclude');
      if (comm.desc) {
        var d = document.createElement('span');
        d.className = 'api-desc';
        d.textContent = String(comm.desc);
        meta.appendChild(d);
      }
      if (meta.childNodes.length) row.appendChild(meta);

      ul.appendChild(row);
      num++;
    }

  }

  if (num == 0) {
    var none = document.createElement('p');
    none.className = 'api-none';
    none.textContent = 'There are no commands for this app.';
    el.appendChild(none);
  }
  else el.appendChild(ul);
};

function commaList(el, list, type){
  var s = document.createElement('span');
  if (type) s.className = 'api-who';
  s.textContent = (type ? type + ': ' : '') + list.join(', ');
  el.appendChild(s);
}
