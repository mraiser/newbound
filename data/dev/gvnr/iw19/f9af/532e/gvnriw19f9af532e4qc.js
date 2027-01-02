// toast — transient status messages. Frame mounts one instance and passes its
// api ({show}) to every other control that needs to speak. It is the kit's
// toast (DESIGN.md §X.21, app.ui's ui.toast): bottom center, one at a time,
// read out politely. Development's page always loads app.ui; a message sent
// before app.ui is ready waits for 'nb-ui-ready'. It has no strip of its own:
// a .nb-toast here would also restyle the kit's toast.

var me = this;

me.show = function (message) {
  var text = String(message);
  var ui = document.body.ui;
  if (ui && ui.toast) { ui.toast(text); return; }
  document.addEventListener("nb-ui-ready", function () { document.body.ui.toast(text); }, { once: true });
};
