/* Scorecery private pools.
   A group is private when its admin turns on "Private group" (groups/<id>/private) or when
   it runs a pool that is always private (the Deadpool). A private group is left out of
   Find a group and the public lists on Home, and its pool pages open only for members
   and admins. Everyone else sees an invite-only screen in place of the pool.
   Every pool page opened for a group also asks search engines not to list it. */
(function(){
  if(window.__scPrivate) return; window.__scPrivate=1;
  var PRIVATE_POOLS={deathpool:1};
  var MASTER="SJr0tv9puDcNZLAcNy1ErOUGijg1";
  var gid=(new URLSearchParams(location.search)).get("group");
  // Search engines: a page opened for a group is never one to list.
  function noindex(){
    if(document.querySelector('meta[name="robots"]')) return;
    var m=document.createElement("meta"); m.name="robots"; m.content="noindex,nofollow";
    (document.head||document.documentElement).appendChild(m);
  }
  if(gid||/deathpool/i.test(location.pathname)) noindex();
  if(!gid) return;
  var cover=null;
  function block(signedIn){
    if(cover) return;
    var css="#scp-private{position:fixed;inset:0;z-index:99990;background:var(--bg,#f5f0e8);color:var(--text,#111);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:var(--font-sans)}"+
      "html[data-pool] #scp-private{top:62px}"+
      "#scp-private b{display:block;font-size:19px;font-weight:900;margin:10px 0 6px}#scp-private p{font-size:13px;font-weight:700;color:var(--muted,#777);max-width:320px;line-height:1.45;margin:0 auto 14px}"+
      "#scp-private a{display:inline-block;border:2px solid #111;border-radius:12px;padding:10px 18px;font-weight:900;color:#111;background:var(--gold,#e8c840);text-decoration:none;box-shadow:2px 2px 0 #111}";
    var s=document.createElement("style"); s.textContent=css; (document.head||document.documentElement).appendChild(s);
    cover=document.createElement("div"); cover.id="scp-private";
    cover.innerHTML='<div><div style="font-size:36px">&#128274;</div><b>This pool is invite only</b><p>'+(signedIn?'Ask the person who runs it for an invite to the group, then open it from your Home screen.':'Sign in on Scorecery Home with the account your group knows.')+'</p><a href="index.html">Go to Scorecery Home</a></div>';
    function put(){ if(document.body){ document.body.appendChild(cover); document.documentElement.style.overflow="hidden"; } else setTimeout(put,30); }
    put();
  }
  function unblock(){ if(cover){ cover.remove(); cover=null; document.documentElement.style.overflow=""; } }
  var tries=0;
  (function go(){
    if(typeof firebase==="undefined"||!firebase.apps||!firebase.apps.length||!firebase.database||!firebase.auth){ if(++tries<100) setTimeout(go,100); return; }
    var db=firebase.database();
    Promise.all([db.ref("groups/"+gid+"/private").once("value"), db.ref("groups/"+gid+"/pools").once("value")]).then(function(v){
      var pools=v[1].val()||[], priv=!!v[0].val()||pools.some(function(p){ return PRIVATE_POOLS[p]; });
      if(!priv) return;
      // Cover at once; open it only once we know who's here.
      block(false);
      firebase.auth().onAuthStateChanged(function(u){
        if(!u){ unblock(); block(false); return; }
        db.ref("groups/"+gid).once("value").then(function(sn){
          var g=sn.val()||{}, adm=g.adminUids||{}, pl=g.players||[];
          var isAdm=Array.isArray(adm)?adm.indexOf(u.uid)>=0:!!adm[u.uid];
          var ok=u.uid===MASTER||g.ownerUid===u.uid||g.createdByUid===u.uid||isAdm||pl.indexOf(u.uid)>=0;
          if(ok) unblock(); else { unblock(); block(true); }
        }).catch(function(){});
      });
    }).catch(function(){});
  })();
})();
