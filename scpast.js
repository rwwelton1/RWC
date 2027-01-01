/* scpast.js — shared by the pool pages: past seasons and your own picks (admin: admin.js).
   Loaded in <head>, after Firebase. Edit here, not in the pages. */
// ── Past seasons ───────────────────────────────────────────────────────────────
// Every Final season is saved by the background job to <pool data>/past/<year>
// (listed in <pool data>/pastIndex). A pool page opened with ?past=<year> reads that
// copy. Here, for those pages:
//   • scSeasons(root) — the page passes where its data lives (groups/<gid>/data/<node>,
//     without /past). With ?past= it shows a bar at the bottom: the season, view-only,
//     and a way back to the current season or to another saved one. Without ?past= it
//     adds a "Past seasons" row under the page when this group has saved seasons.
//   • scPastGuard() — with ?past=, every save from the page is turned away with a note,
//     so a past season can't be changed and nothing from it leaks into the current one.
(function(){
  var m=location.search.match(/[?&]past=(\d{4})/), YEAR=m?m[1]:null;
  window.SC_PAST_YEAR=YEAR;
  function link(y){
    var q=location.search.replace(/([?&])past=\d{4}(&|$)/,function(_,a,b){ return b?a:""; }).replace(/[?&]$/,"");
    if(y) q+=(q?"&":"?")+"past="+y;
    return location.pathname+q+location.hash;
  }
  window.scSeasonLink=link;
  var warned=0;
  function note(t){
    var n=document.getElementById("sc-past-note");
    if(!n){ n=document.createElement("div"); n.id="sc-past-note"; n.setAttribute("role","status");
      n.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:10001;background:#111827;color:#fff;font:800 13px/1.3 var(--font-sans);padding:9px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:90vw;text-align:center";
      document.body.appendChild(n); }
    n.textContent=t; n.style.display="block"; clearTimeout(n._t); n._t=setTimeout(function(){ n.style.display="none"; },2600);
  }
  var guarded=false;
  window.scPastGuard=function(){
    if(!YEAR||guarded) return;
    if(typeof firebase==="undefined"||!firebase.database||!firebase.database.Reference) return;
    guarded=true;
    // Only say so when the player just tapped something; the page's own background
    // saves (standings, the hub summary) are turned away quietly.
    var tapAt=0; ["pointerdown","touchstart","keydown","click"].forEach(function(ev){ document.addEventListener(ev,function(){ tapAt=Date.now(); },true); });
    function no(args){
      if(Date.now()-tapAt<2000&&Date.now()-warned>3000){ warned=Date.now(); try{ note("Past seasons are view-only"); }catch(e){} }
      var cb=args.length&&typeof args[args.length-1]==="function"?args[args.length-1]:null;
      var err=new Error("view-only"); err.scPast=true;
      if(cb) setTimeout(function(){ try{ cb(err); }catch(e){} },0);
      var p=Promise.reject(err); p.catch(function(){}); return p;
    }
    var R=firebase.database.Reference.prototype;
    ["set","update","remove","setWithPriority","setPriority","transaction"].forEach(function(k){
      if(R[k]) R[k]=function(){ return no(arguments); };
    });
    var push=R.push;
    if(push) R.push=function(){ if(!arguments.length||arguments[0]===undefined) return push.apply(this,arguments); return no(arguments); };
    var OD=firebase.database.OnDisconnect&&firebase.database.OnDisconnect.prototype;
    if(OD) ["set","update","remove","setWithPriority","cancel"].forEach(function(k){ if(OD[k]) OD[k]=function(){ return Promise.resolve(); }; });
    window.addEventListener("unhandledrejection",function(e){ if(e.reason&&e.reason.scPast) e.preventDefault(); });
  };
  function label(idx,y){ return (idx&&idx[y]&&idx[y].label)||y; }
  function yearsOf(idx){ return Object.keys(idx||{}).filter(function(y){ return idx[y]&&idx[y].current===false; }).sort().reverse(); }
  var css=false;
  function addCss(){
    if(css) return; css=true;
    var s=document.createElement("style");
    s.textContent="#sc-past-bar{position:fixed;left:0;right:0;bottom:0;z-index:10000;display:flex;align-items:center;gap:8px;padding:9px 12px calc(9px + env(safe-area-inset-bottom,0px));background:#1e293b;color:#fff;font:800 13px/1.25 var(--font-sans);box-shadow:0 -2px 10px rgba(0,0,0,.2)}"+
      "#sc-past-bar b{flex:1;min-width:0}#sc-past-bar small{display:block;font-weight:700;opacity:.75;font-size:11px}"+
      "#sc-past-bar a,#sc-past-bar select{color:#1e293b;background:#fff;border:0;border-radius:8px;padding:7px 10px;font:900 12px var(--font-sans);text-decoration:none;white-space:nowrap}"+
      "html.sc-past body{padding-bottom:calc(64px + env(safe-area-inset-bottom,0px))!important}html.sc-past #sc-signin-note{display:none!important}"+
      "#sc-past-row{margin:18px auto calc(24px + env(safe-area-inset-bottom,0px));max-width:560px;padding:0 14px;font:800 12px/1.6 var(--font-sans);color:#64748b;text-align:center;box-sizing:border-box}"+
      // The years wrap onto as many lines as they need, so none run off the side of a phone.
      "#sc-past-row .scp-yrs{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:6px}"+
      "#sc-past-row a{color:var(--text,#111);background:var(--card,#fff);font:900 12px/1 var(--font-sans);white-space:nowrap;text-decoration:none;border:2px solid var(--border,#111);border-radius:999px;padding:6px 11px;box-shadow:2px 2px 0 var(--border,#111)}";
    document.head.appendChild(s);
  }
  function bar(idx){
    addCss(); document.documentElement.classList.add("sc-past");
    var b=document.getElementById("sc-past-bar");
    if(!b){ b=document.createElement("div"); b.id="sc-past-bar"; document.body.appendChild(b); }
    var ys=yearsOf(idx), h='<b>&#128337; '+label(idx,YEAR)+' season<small>Final &middot; view only</small></b>';
    if(ys.length>1){
      h+='<select aria-label="Season">'+ys.map(function(y){ return '<option value="'+y+'"'+(y===YEAR?' selected':'')+'>'+label(idx,y)+'</option>'; }).join("")+'</select>';
    }
    h+='<a href="'+link(null)+'">Current season</a>';
    b.innerHTML=h;
    var sel=b.querySelector("select"); if(sel) sel.addEventListener("change",function(){ location.href=link(sel.value); });
  }
  function row(idx){
    var ys=yearsOf(idx); if(!ys.length) return;
    addCss();
    var r=document.getElementById("sc-past-row");
    if(!r){ r=document.createElement("div"); r.id="sc-past-row"; document.body.appendChild(r); }
    r.innerHTML='<div>&#128337; Past seasons</div><div class="scp-yrs">'+ys.map(function(y){ return '<a href="'+link(y)+'">'+label(idx,y)+'</a>'; }).join("")+'</div>';
  }
  window.scSeasons=function(root){
    if(YEAR){ function show(){ if(document.body) bar(null); else setTimeout(show,50); } show(); }
    if(!root) return;
    var tries=0;
    (function go(){
      if(typeof firebase==="undefined"||!firebase.apps||!firebase.apps.length||!firebase.database){ if(++tries<100) setTimeout(go,100); return; }
      firebase.database().ref(root+"/pastIndex").once("value").then(function(sn){
        var idx=sn.val()||{};
        if(YEAR) bar(idx); else row(idx);
      }).catch(function(){});
    })();
  };
})();


// ── Your own picks ────────────────────────────────────────
// Event pages keep each player's picks under their account id (as is, or lowercased). Here:
//   • scOwnPicks(cfg) — once the player's sign-in is known: if they're in this group,
//     the page opens as them (cfg.select(uid)); saves to anyone else's picks or lock are
//     turned away with a note, unless the page is in admin mode. Older groups whose
//     players are names, not accounts, are left as they were. The database rules
//     enforce the same thing.
//       cfg.base()        the page's BASE
//       cfg.keyOf(rel)    the player key a save under BASE touches, or null
//       cfg.select(uid)   open the page as this player (default: ST.user, then draw())
//       cfg.isAdmin()     is the page in admin mode
//   • scMe — who's signed in: uid, member of this group, admin (the owner, a granted
//     master, or this group's owner or admins). admin.js uses it for admin by account.
(function(){
  var UIDRE=/^[A-Za-z0-9]{28}$/, ROOT_MASTER="SJr0tv9puDcNZLAcNy1ErOUGijg1";
  var gm=location.search.match(/[?&]group=([^&]+)/), GID=gm?decodeURIComponent(gm[1]):null;
  var me={uid:null, admin:false, member:false, ready:false}, waiters=[];
  window.scMe=me;   // admin.js reads me.admin for admin by account
  function done(){ me.ready=true; var w=waiters; waiters=[]; w.forEach(function(f){ try{ f(me); }catch(e){} }); }
  function start(){
    if(typeof firebase==="undefined"||!firebase.apps||!firebase.apps.length||!firebase.auth||!firebase.database){ setTimeout(start,100); return; }
    var settled=false;
    try{
      firebase.auth().onAuthStateChanged(function(u){
        if(settled) return; settled=true;
        if(!u){ done(); return; }
        me.uid=u.uid;
        var db=firebase.database(), jobs=[];
        jobs.push(db.ref("globalSettings/masters/"+u.uid).once("value").then(function(s){ return !!s.val(); }).catch(function(){ return false; }));
        if(GID) jobs.push(db.ref("groups/"+GID).once("value").then(function(s){
          var g=s.val()||{}, au=g.adminUids, pl=g.players||[];
          me.member=(Array.isArray(pl)?pl:Object.values(pl)).indexOf(u.uid)>=0;
          return g.ownerUid===u.uid||g.createdByUid===u.uid||(Array.isArray(au)?au.indexOf(u.uid)>=0:!!(au&&au[u.uid]));
        }).catch(function(){ return false; }));
        Promise.all(jobs).then(function(r){ me.admin=u.uid===ROOT_MASTER||r.some(Boolean); done(); });
      });
    }catch(e){ done(); }
  }
  start();
  window.scWhenMe=function(f){ if(me.ready) f(me); else waiters.push(f); };
  var cfg=null, warned=0, tapAt=0;
  ["pointerdown","touchstart","keydown","click"].forEach(function(ev){ document.addEventListener(ev,function(){ tapAt=Date.now(); },true); });
  function note(t){
    var n=document.getElementById("sc-own-note");
    if(!n){ n=document.createElement("div"); n.id="sc-own-note"; n.setAttribute("role","status");
      n.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:10001;background:#111827;color:#fff;font:800 13px/1.3 var(--font-sans);padding:9px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:90vw;text-align:center";
      document.body.appendChild(n); }
    n.textContent=t; n.style.display="block"; clearTimeout(n._t); n._t=setTimeout(function(){ n.style.display="none"; },2600);
  }
  function pathOf(ref){
    try{ var s=String(ref.toString()); var m=s.match(/^https?:\/\/[^\/]+\/?(.*)$/); return decodeURIComponent(((m?m[1]:s)||"").split("?")[0]).replace(/\/+$/,""); }catch(e){ return ""; }
  }
  // Would this save touch another player's picks? (key is an account id, not theirs)
  function foreign(path){
    if(!cfg||!me.uid) return false;
    if(cfg.isAdmin&&cfg.isAdmin()) return false;
    var base=String(cfg.base()||""); if(!base||path.indexOf(base+"/")!==0) return false;
    var k=cfg.keyOf(path.slice(base.length+1));
    return !!k&&UIDRE.test(k)&&k!==me.uid&&k!==me.uid.toLowerCase();
  }
  function turnedAway(args){
    if(Date.now()-tapAt<2000&&Date.now()-warned>3000){ warned=Date.now(); note("You can only change your own picks"); }
    var cb=args.length&&typeof args[args.length-1]==="function"?args[args.length-1]:null;
    var err=new Error("not your picks"); err.scOwn=true;
    if(cb) setTimeout(function(){ try{ cb(err); }catch(e){} },0);
    var p=Promise.reject(err); p.catch(function(){}); return p;
  }
  var patched=false;
  function patch(){
    if(patched||typeof firebase==="undefined"||!firebase.database||!firebase.database.Reference) return;
    patched=true;
    var R=firebase.database.Reference.prototype;
    ["set","setWithPriority","remove","transaction"].forEach(function(k){
      var orig=R[k]; if(!orig) return;
      R[k]=function(){ if(foreign(pathOf(this))) return turnedAway(arguments); return orig.apply(this,arguments); };
    });
    var upd=R.update;
    if(upd) R.update=function(v){
      var p=pathOf(this);
      if(v&&typeof v==="object"&&Object.keys(v).some(function(k){ return foreign((p?p+"/":"")+String(k).replace(/^\/+/,"")); })) return turnedAway(arguments);
      return upd.apply(this,arguments);
    };
    window.addEventListener("unhandledrejection",function(e){ if(e.reason&&e.reason.scOwn) e.preventDefault(); });
  }
  window.scOwnPicks=function(c){
    cfg=c; patch();
    window.scWhenMe(function(m){
      if(!m.uid||!m.member||window.SC_PAST_YEAR) return;
      try{
        if(c.select){ c.select(m.uid); return; }
        var S=window.ST; if(!S||S.user===m.uid) return;
        if(S.user&&m.admin) return;            // an admin who opened the page as someone else stays there
        S.user=m.uid; if("viewUser" in S) S.viewUser=null;
        if(typeof window.draw==="function") window.draw();
      }catch(e){}
    });
  };
})();

/* Opened from Profile (?from=profile): the page's Hub and Home links go back to
   Profile > History instead, so an old pool returns where you opened it. */
(function(){
  if(window.__scFromProfile||!/[?&]from=profile(&|$)/.test(location.search)) return; window.__scFromProfile=1;
  var BACK="index.html?go=profile&tab=hist";
  function home(a){ try{ var u=new URL(a.getAttribute("href"),location.href); return u.origin===location.origin&&/\/(index\.html)?$/.test(u.pathname)&&!/[?&]go=/.test(u.search); }catch(e){ return false; } }
  document.addEventListener("click",function(e){
    var a=e.target&&e.target.closest?e.target.closest("a[href]"):null;
    if(!a||a.id==="sc-signin-note"||!home(a)) return;
    a.setAttribute("href",BACK);
  },true);
})();
