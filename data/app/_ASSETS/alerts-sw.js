// Newbound Alerts' service worker (app.alerts). It does one job: a click on
// an alert's system notification brings a Newbound tab forward at the
// alert's page, or opens one. It handles no fetches and stores nothing.
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });

self.addEventListener('notificationclick', function(e){
  var n = e.notification, d = n.data || {};
  n.close();
  var origin = self.location.origin;
  // Only this Newbound's own pages.
  var url = typeof d.url == 'string' && d.url.indexOf(origin + '/') == 0 ? d.url : '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    var tabs = list.filter(function(c){ return c.url.indexOf(origin + '/') == 0; });
    if (tabs.length) {
      var t = tabs.filter(function(c){ return c.focused; })[0] || tabs[0];
      if (url) t.postMessage({ nb_open: url });
      return t.focus();
    }
    return self.clients.openWindow(url || (origin + '/app/index.html'));
  }));
});
