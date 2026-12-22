/* scpast.js — past seasons, shared by the pool pages. Loaded in <head>, after Firebase.
   Edit here, not in the pages. */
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
      n.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom,0px));z-index:10001;background:#111827;color:#fff;font:800 13px/1.3 Nunito,system-ui,sans-serif;padding:9px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:90vw;text-align:center";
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
    s.textContent="#sc-past-bar{position:fixed;left:0;right:0;bottom:0;z-index:10000;display:flex;align-items:center;gap:8px;padding:9px 12px calc(9px + env(safe-area-inset-bottom,0px));background:#1e293b;color:#fff;font:800 13px/1.25 Nunito,system-ui,sans-serif;box-shadow:0 -2px 10px rgba(0,0,0,.2)}"+
      "#sc-past-bar b{flex:1;min-width:0}#sc-past-bar small{display:block;font-weight:700;opacity:.75;font-size:11px}"+
      "#sc-past-bar a,#sc-past-bar select{color:#1e293b;background:#fff;border:0;border-radius:8px;padding:7px 10px;font:900 12px Nunito,system-ui,sans-serif;text-decoration:none;white-space:nowrap}"+
      "html.sc-past body{padding-bottom:calc(64px + env(safe-area-inset-bottom,0px))!important}html.sc-past #sc-signin-note{display:none!important}"+
      "#sc-past-row{margin:18px auto calc(24px + env(safe-area-inset-bottom,0px));max-width:560px;padding:0 14px;font:800 12px/1.6 Nunito,system-ui,sans-serif;color:#64748b;text-align:center}"+
      "#sc-past-row a{color:inherit;font-weight:900;margin:0 6px;white-space:nowrap}";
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
    r.innerHTML='&#128337; Past seasons:'+ys.map(function(y){ return '<a href="'+link(y)+'">'+label(idx,y)+'</a>'; }).join("");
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
