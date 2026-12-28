var me = this;
var ME = document.getElementById(me.UUID);
// app.system: the pages outside any app (DESIGN.md §X.20). html/404.html and
// html/500.html put this control on their body with {"page": "notfound"} or
// {"page": "error", "ref": "<the reference the server wrote to its log>"}.
// app.ui draws the page (ui.system): a slim header (⌂ and a title, the bell
// and You when someone is signed in) and the state's shape in the 860 px
// column. No web links, and nothing from the address or the request is shown.
me.uiReady = function(ui) {
  if (!(ui.version >= 2)) return;
  var d = ME.DATA || {};
  ui.system(ME.querySelector('.nb-system') || ME, { page: d.page, ref: d.ref });
};
