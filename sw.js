/* Scorecery service worker — keeps the app files on the phone so pages open fast.
   Live data (Firebase, ESPN scores) always comes from the network. */
var V = "scorecery-v1";
var STATIC = "scorecery-static-v1";

self.addEventListener("install", function(e){ self.skipWaiting(); });
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k!==V && k!==STATIC; }).map(function(k){ return caches.delete(k); }));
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

  // Pages on this site: the network if it answers quickly, otherwise the saved copy.
  if(new URL(url).origin === self.location.origin && (req.mode === "navigate" || /\.html(\?|$)|\/$/.test(url))){
    e.respondWith(caches.open(V).then(function(c){
      var key = url.split("?")[0];
      var net = fetch(req).then(function(res){ if(res && res.ok) c.put(key, res.clone()); return res; });
      var timeout = new Promise(function(resolve){ setTimeout(resolve, 2500); });
      return Promise.race([net, timeout.then(function(){ return c.match(key); })]).then(function(r){
        return r || net;
      }).catch(function(){ return c.match(key).then(function(hit){ return hit || net; }); });
    }));
  }
});
