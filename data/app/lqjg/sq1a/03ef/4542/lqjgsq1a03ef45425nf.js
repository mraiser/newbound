var me = this;
var ME = document.getElementById(me.UUID);

// The wrapper div a data-control mounts into stays in the DOM; erase it
// from layout so the anchor participates in the host header exactly where
// the old inline icon sat.
ME.style.display = 'contents';

// Hosts with their own header styling pass it in:
// data-control='app:home:{"cls":"fr-wordmark"}'
if (ME.DATA && ME.DATA.cls) {
  var home = ME.querySelector('.nb-home');
  if (home) home.classList.add(ME.DATA.cls);
}

// Everyone can read this control (like app:header and app:tokens), so it
// never sends anyone to the sign-in page: each page checks who may use it
// (app.ui's "needs" on a page on the kit, the page's own control otherwise).
// On a new device it makes the runtime library, where pages keep their saved
// settings (Applications' filters, Peers' moons), the first time an admin
// opens a page with it. Only when the library is missing: app.newlib resets
// the library's settings and lists each time it runs.
json('../app/read', 'lib=runtime&id=tasklists', function(result) {
  if (result && result.status != 'ok' && String(result.msg || '').indexOf('NO SUCH LIBRARY') == 0) {
    json('../app/newlib', 'lib=runtime&readers=[]&writers=[]', function() {});
  }
});
