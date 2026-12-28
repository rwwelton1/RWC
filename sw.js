/* Scorecery service worker — keeps the app files on the phone so pages open fast.
   Live data (Firebase, ESPN scores) always comes from the network. */
var V = "scorecery-v8";   // v8 (Dec 28, 2026): drops the old saved pages once
var STAMPS = "scorecery-stamps-v1";
var STATIC = "scorecery-static-v1";

self.addEventListener("install", function(e){ self.skipWaiting(); });
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k!==V && k!==STATIC && k!==STAMPS; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

function isStatic(url){
  return /^https:\/\/(www\.gstatic\.com\/firebasejs|fonts\.googleapis\.com|fonts\.gstatic\.com|a\.espncdn\.com\/i\/teamlogos)/.test(url)
      || /\.(png|jpg|jpeg|svg|webp|gif|woff2?)(\?|$)/i.test(url);
}

self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = req.url;
  // Never touch live data.
  if(/firebaseio\.com|firebasedatabase\.app|googleapis\.com\/identitytoolkit|securetoken|site\.api\.espn\.com|api\.github\.com/.test(url)) return;

  // Fonts, Firebase SDK, logos: from the phone first, refreshed in the background.
  if(isStatic(url)){
    e.respondWith(caches.open(STATIC).then(function(c){
      return c.match(req).then(function(hit){
        var net = fetch(req).then(function(res){ if(res && (res.ok || res.type==="opaque")) c.put(req, res.clone()); return res; }).catch(function(){ return hit; });
        return hit || net;
      });
    }));
    return;
  }

  // Shared app code (scorecery.js / scorecery.css): saved copy instantly, refreshed in the background.
  if(new URL(url).origin === self.location.origin && /\.(js|css)(\?|$)/.test(url) && !/sw\.js/.test(url)){
    e.respondWith(caches.open(V).then(function(c){
      return c.match(req).then(function(hit){
        var net = fetch(new Request(req.url,{cache:"no-cache"})).then(function(res){ if(res && res.ok) c.put(req, res.clone()); return res; });
        if(hit){ e.waitUntil(net.catch(function(){})); return hit; }
        return net.catch(function(){ return hit; });
      });
    }));
    return;
  }
  // Pages on this site: newest version first (so uploads show up right away), the saved
  // copy if the network is slow (2.5s) or offline.
  if(new URL(url).origin === self.location.origin && (req.mode === "navigate" || /\.html(\?|$)|\/$/.test(url))){
    // A link with a version (8bitbowl.html?v=pass154) is saved under that exact address, so a slow network never
    // swaps in an older version's saved copy; offline, any saved copy of the page is used.
    var base = url.split("?")[0].split("#")[0], key = /[?&]v=/.test(url) ? url.split("#")[0] : base;
    e.respondWith(caches.open(V).then(function(c){
      var net = fetch(new Request(req.url, {cache:"no-cache", credentials:"same-origin"})).then(function(res){
        if(res && res.ok && /html/i.test(res.headers.get("content-type")||"")){ c.put(key, res.clone()); if(key !== base) c.put(base, res.clone()); }
        return res;
      });
      var saved = function(){ return c.match(key).then(function(h){ return h || c.match(base); }); };
      var slow = new Promise(function(r){ setTimeout(r, 2500); }).then(function(){ return c.match(key); });
      return Promise.race([net.catch(saved), slow.then(function(hit){ return hit || net; })])
        .then(function(res){ if(res) { e.waitUntil(net.catch(function(){})); return res; } return net; })
        .catch(function(){ return saved().then(function(h){ return h || fetch(req); }); });
    }));
  }
});

// ── Notifications ──────────────────────────────────────────────────────────
// The sender (GitHub Action) pushes {title, body, url, tag}. Tapping opens that page.
self.addEventListener("push", function(e){
  var d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(_){ d = {title:"Scorecery", body: e.data ? e.data.text() : ""}; }
  // Red number on the app icon = picks you still owe (sent with every push).
  try{ if(d.badge!=null && self.navigator && self.navigator.setAppBadge){ d.badge>0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge(); } }catch(_){}
  e.waitUntil(self.registration.showNotification(d.title || "Scorecery", {
    body: d.body || "",
    icon: "/poolplay-icon.png",
    badge: "/poolplay-icon.png",
    tag: d.tag || undefined,
    data: { url: d.url || "/" }
  }));
});
self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({type:"window", includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){ var w=list[i]; if("focus" in w){ return w.navigate ? w.navigate(url).then(function(c){ return (c||w).focus(); }).catch(function(){ return w.focus(); }) : w.focus(); } }
    return self.clients.openWindow(url);
  }));
});
