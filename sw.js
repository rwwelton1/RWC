/* Scorecery service worker — keeps the app files on the phone so pages open fast.
   Live data (Firebase, ESPN scores) always comes from the network. */
var V = "scorecery-v6";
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
  // Pages on this site: show the saved copy instantly, refresh it in the background,
  // and tell the page when a newer version has arrived (it offers a quick refresh).
  if(new URL(url).origin === self.location.origin && (req.mode === "navigate" || /\.html(\?|$)|\/$/.test(url))){
    var key = url.split("?")[0].split("#")[0];
    e.respondWith(Promise.all([caches.open(V), caches.open(STAMPS)]).then(function(cs){
      var c=cs[0], st=cs[1];
      return c.match(key).then(function(hit){
        // Only ever serve a real page from the cache.
        if(hit && !/html/i.test(hit.headers.get("content-type")||"")){ c.delete(key); hit=null; }
        // A navigation request can't be re-issued with options, so ask for the URL afresh.
        var net = fetch(new Request(req.url, {cache:"no-cache", credentials:"same-origin"})).then(function(res){
          if(res && res.ok && /html/i.test(res.headers.get("content-type")||"")){
            var fresh = res.clone();
            res.clone().text().then(function(body){
              var stamp = body.length + ":" + body.slice(-400);
              return st.match(key).then(function(old){
                return (old ? old.text() : Promise.resolve("")).then(function(prev){
                  c.put(key, fresh);
                  st.put(key, new Response(stamp, {headers:{"content-type":"text/plain"}}));
                  if(hit && prev && prev !== stamp){
                    self.clients.matchAll({type:"window"}).then(function(cl){ cl.forEach(function(w){ w.postMessage({type:"sc-update", url:key}); }); });
                  }
                });
              });
            });
          }
          return res;
        });
        if(hit){ e.waitUntil(net.catch(function(){})); return hit; }
        return net.catch(function(){ return hit || fetch(req); });
      });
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
