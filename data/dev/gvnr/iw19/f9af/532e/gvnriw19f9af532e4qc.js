// toast — transient status messages. Frame mounts one instance and passes its
// api ({show}) to every other control that needs to speak. On the kit it is
// the kit's toast (DESIGN.md §X.21, app.ui's ui.toast): bottom center, one at
// a time, read out politely; its own strip only where app.ui isn't there.

var me = this;
var ME = document.getElementById(me.UUID);

var toastEl = ME.querySelector(".nb-toast");
var toastTimer = null;

me.show = function (message) {
  var ui = document.body.ui;
  if (ui && ui.toast) { ui.toast(String(message)); return; }
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
};
