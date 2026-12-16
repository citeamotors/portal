/* Citea Motors team portal: shows phone notifications (new website leads, team messages)
   and opens the right page when one is tapped. It does not cache or change any page. */
self.addEventListener("install", function(){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener("push", function(e){
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {body: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.title || "Citea Motors", {
    body: d.body || "", tag: d.tag || undefined, renotify: !!d.tag, icon: "icon-192.png",
    data: {url: d.url || "./"}
  }));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(function(ws){
    for (var i = 0; i < ws.length; i++){
      var w = ws[i], p = new URL(w.url).pathname;
      if (p === "/" || p === "/index.html"){ return w.focus().then(function(f){ return f && f.navigate ? f.navigate(url) : f; }); }
    }
    return self.clients.openWindow(url);
  }));
});
