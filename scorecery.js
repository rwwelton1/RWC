/* scorecery.js — shared by every Scorecery page. Loaded in <head>. Edit here, not in the pages. */

// The default profile picture: everyone shows a school logo bought in the Store, or this.
// (Emoji badges are no longer used as profile pictures.)
window.SC_DEF_PIC="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3CclipPath id='c'%3E%3Ccircle cx='32' cy='32' r='29'/%3E%3C/clipPath%3E%3Ccircle cx='32' cy='32' r='29' fill='%23e8c840'/%3E%3Cg clip-path='url(%23c)' fill='%23111'%3E%3Ccircle cx='32' cy='25' r='10.5'/%3E%3Cellipse cx='32' cy='58' rx='21' ry='17'/%3E%3C/g%3E%3Ccircle cx='32' cy='32' r='29' fill='none' stroke='%23111' stroke-width='3.5'/%3E%3C/svg%3E";
window.scDefPic=function(){ return '<span class="pem pem-logo pem-def"><img src="'+window.SC_DEF_PIC+'" alt=""></span>'; };

(function(){
  var KEY="sc_theme", mq=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;
  function want(){ var m="auto"; try{ m=localStorage.getItem(KEY)||"auto"; }catch(e){} return m==="dark"||(m==="auto"&&mq&&mq.matches); }
  // Store themes that bring their own light or dark look (everything else follows Auto/Light/Dark).
  var DARK_SKINS={bcast07:1,scoreboard:1,arcade:1}, LIGHT_SKINS={gridiron:1,hardwood:1,ballpark:1,rink:1,boxscore:1};
  function curSkin(){ try{ return localStorage.getItem("sc_skin")||""; }catch(e){ return ""; } }
  function apply(){
    var sk=curSkin(), on=DARK_SKINS[sk]?true:LIGHT_SKINS[sk]?false:want(); document.documentElement.classList.toggle("sc-dark",on);
    var tc=document.querySelector('meta[name="theme-color"]'); if(tc) tc.setAttribute("content",on?"#14161a":"#f5f0e8");
  }
  apply();
  if(mq&&mq.addEventListener) mq.addEventListener("change",apply);
  window.addEventListener("storage",function(e){ if(e.key===KEY) apply(); });
  // Store themes: recolour accents and the logo (html[data-skin], styles in scorecery.css).
  function skin(){ try{ var v=localStorage.getItem("sc_skin")||""; if(v) document.documentElement.setAttribute("data-skin",v); else document.documentElement.removeAttribute("data-skin"); }catch(e){} apply(); }
  skin(); window.addEventListener("storage",function(e){ if(e.key==="sc_skin") skin(); });
  window.scSkin=function(v){ if(v===undefined){ try{ return localStorage.getItem("sc_skin")||""; }catch(e){ return ""; } } try{ if(v) localStorage.setItem("sc_skin",v); else localStorage.removeItem("sc_skin"); }catch(e){} skin(); };
  // Team-style fonts sold in the Store. The stylesheet is tiny; each font only downloads when a name uses it.
  try{ var fl=document.createElement("link"); fl.rel="stylesheet"; fl.href="https://fonts.googleapis.com/css2?family=Yellowtail&family=Graduate&family=Alfa+Slab+One&family=Rye&family=UnifrakturMaguntia&family=Black+Ops+One&family=Kaushan+Script&family=Permanent+Marker&family=Press+Start+2P&family=Teko:wght@600&family=Bebas+Neue&family=Bungee&family=Pacifico&family=Righteous&family=Special+Elite&family=Faster+One&family=Pirata+One&family=Monoton&family=VT323&family=Oswald:wght@600;700&display=swap"; (document.head||document.documentElement).appendChild(fl); }catch(e){}
  window.scTheme=function(v){ if(v===undefined){ try{ return localStorage.getItem(KEY)||"auto"; }catch(e){ return "auto"; } } try{ localStorage.setItem(KEY,v); }catch(e){} apply(); };
})();


// iPhone home-screen layer: room for the notch and Dynamic Island under the top bar, and an
// optional larger text size (Profile → Settings → Text size), applied to every shared page.
(function(){
  var de=document.documentElement;
  if(!/8bitbowl/i.test(location.pathname)) de.classList.add("sc-inset");   // 8-Bit Bowl handles its own screen edges
  function size(){ var v=""; try{ v=localStorage.getItem("sc_text")||""; }catch(e){} if(v) de.setAttribute("data-text",v); else de.removeAttribute("data-text"); }
  size();
  window.addEventListener("storage",function(e){ if(e.key==="sc_text") size(); });
  window.scTextSize=function(v){ if(v===undefined){ try{ return localStorage.getItem("sc_text")||""; }catch(e){ return ""; } } try{ if(v) localStorage.setItem("sc_text",v); else localStorage.removeItem("sc_text"); }catch(e){} size(); };
})();


// Background helper (sw.js): keeps app files on the phone; checks for updates whenever you come back.
(function(){
  if(!("serviceWorker" in navigator) || location.protocol!=="https:") return;
  window.addEventListener("load",function(){
    navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(function(r){
      document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") r.update().catch(function(){}); });
    }).catch(function(){});
  });
})();


/* Safety net: if this page ever comes up blank (an old saved copy, or a tab the phone
   froze in the background), reload it once instead of leaving an empty screen. */
(function(){
  function check(){
    setTimeout(function(){
      var r=document.getElementById("root")||document.getElementById("app");
      if(document.querySelector(".boot-wrap,.boot-dots,.is-snap")) return;   // still starting up — not blank
      var empty=!document.body||(!document.body.innerText.trim()&&!document.querySelector("img,canvas,svg,iframe"))||(r&&!r.innerHTML.trim());
      if(!empty) return;
      try{ var k="sc_blank_"+location.pathname, last=+sessionStorage.getItem(k)||0; if(Date.now()-last<60000) return; sessionStorage.setItem(k,Date.now()); }catch(_){ return; }
      location.reload();
    },6000);
  }
  addEventListener("load",check);
  addEventListener("pageshow",function(e){ if(e.persisted) check(); });
  document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") check(); });
})();
/* A newer copy of this page arrived in the background. If it lands in the first
   moments after opening (before you've touched anything), swap to it quietly;
   otherwise it's simply used next time. No banner. */
(function(){
  if(!("serviceWorker" in navigator)) return;
  var t0=Date.now(), touched=false;
  ["pointerdown","keydown","scroll"].forEach(function(ev){ addEventListener(ev,function(){ touched=true; },{once:true,passive:true}); });
  navigator.serviceWorker.addEventListener("message",function(e){
    var d=e.data||{}; if(d.type!=="sc-update") return;
    var here=location.href.split("?")[0].split("#")[0]; if(d.url&&d.url!==here) return;
    if(touched||Date.now()-t0>4000) return;
    try{ var k="sc_upd_"+here, last=+sessionStorage.getItem(k)||0; if(Date.now()-last<60000) return; sessionStorage.setItem(k,Date.now()); }catch(_){ return; }
    location.reload();
  });
})();


/* Shared app shell: tab icons, bottom bar, swipe between tabs, smooth tab changes,
   background caching. Works on any page that uses .page-bar/.ptab. */
(function(){
  if(!document.documentElement.classList.contains("sc-shell")) return;
  var IC={
    stand:'<path d="M5 20V10M12 20V4M19 20v-7"/>',
    picks:'<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
    bracket:'<path d="M3 5h5v5H3zM3 14h5v5H3zM16 9.5h5v5h-5zM8 7.5h4v9H8M12 12h4"/>',
    group:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
    scores:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M7 10v4M17 10v4"/>',
    admin:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    football:'<path d="M3.5 20.5C3 12 8 4.5 20.5 3.5 21 12 16 19.5 3.5 20.5z"/><path d="M8.5 15.5l7-7"/>',
    soccer:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4z"/><path d="M12 3v4.5M20.6 9.2l-4.8 1.1M17.3 19.4l-3-4.7M6.7 19.4l3-4.7M3.4 9.2l4.8 1.1"/>',
    chat:'<path d="M4 5h16v11H8l-4 4z"/>',
    teams:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    field:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',
    search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    rules:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 12h6M10 16h6"/>',
    obit:'<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M4 21h16M12 9v6M9.5 11.5h5"/>',
    dot:'<circle cx="12" cy="12" r="4"/>'
  };
  function pick(t){
    t=(t||"").toLowerCase();
    if(/stand|leader|board|rank|pool/.test(t)) return IC.stand;
    if(/bracket/.test(t)) return IC.bracket;
    // A pool shows its own ball on Picks; every pool shares the same gear for Admin.
    var pool=document.documentElement.getAttribute("data-pool");
    if(/pick|ballot|lineup|roster|entry|my /.test(t)) return pool==="nfl"||pool==="bowl"?IC.football:pool==="epl"?IC.soccer:IC.picks;
    if(/group|everyone|league|compare/.test(t)) return IC.group;
    if(/score|live|result|game/.test(t)) return IC.scores;
    if(/admin|setting/.test(t)) return document.documentElement.hasAttribute("data-pool")?IC.gear:IC.admin;
    if(/chat|talk/.test(t)) return IC.chat;
    if(/team/.test(t)) return IC.teams;
    if(/field|player|golfer|draft/.test(t)) return IC.field;
    if(/obit|memorial/.test(t)) return IC.obit;
    if(/search|find/.test(t)) return IC.search;
    if(/rule|how to|about/.test(t)) return IC.rules;
    return IC.dot;
  }
  function decorate(){
    var bar=document.querySelector(".page-bar"); if(!bar) return;
    document.body.classList.add("sc-has-bar");
    bar.querySelectorAll(".ptab").forEach(function(b){
      if(b.querySelector("svg")) return;
      var lbl=(b.textContent||"").trim(), inner=b.innerHTML;
      // A leading emoji would sit under the new icon; drop it from plain-text labels.
      if(!b.children.length) inner=lbl.replace(/^[^A-Za-z0-9]+/,"")||lbl;
      b.innerHTML='<svg class="sc-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+pick(lbl)+'</svg><span>'+inner+'</span>';
    });
  }
  var mo=new MutationObserver(function(){ mo.disconnect(); try{ decorate(); }finally{ mo.observe(document.body,{childList:true,subtree:true}); } });
  function start(){ decorate(); mo.observe(document.body,{childList:true,subtree:true}); }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);

  function tabs(){ return Array.prototype.slice.call(document.querySelectorAll(".page-bar .ptab")); }
  function idxOf(el){ return tabs().indexOf(el); }
  // Smooth tab changes on pages that don't animate their own (Safari 18+, Chrome 111+).
  var passing=false;
  document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target.closest(".page-bar .ptab"):null;
    if(!t||passing||t.classList.contains("active")) return;
    try{ if(navigator.vibrate) navigator.vibrate(6); }catch(_){}
    if(!document.startViewTransition||window.PFX||matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.stopPropagation(); e.preventDefault();
    var cur=tabs().filter(function(b){ return b.classList.contains("active"); })[0];
    var fwd=idxOf(t)>idxOf(cur);
    document.documentElement.classList.remove("sc-fwd","sc-back"); document.documentElement.classList.add(fwd?"sc-fwd":"sc-back");
    var vt=document.startViewTransition(function(){ passing=true; try{ t.click(); } finally{ passing=false; } });
    vt.finished.then(function(){ document.documentElement.classList.remove("sc-fwd","sc-back"); });
  },true);
  // Swipe left/right to change tabs.
  var sx=0,sy=0,st=0,ok=false,hint=null;
  function sideScroller(el){
    while(el&&el!==document.body){
      if(el.matches&&el.matches(".page-bar,input,textarea,select,[contenteditable],.no-swipe")) return true;
      if(el.scrollWidth>el.clientWidth+4){ var ox=getComputedStyle(el).overflowX; if(ox==="auto"||ox==="scroll") return true; }
      el=el.parentNode;
    }
    return false;
  }
  document.addEventListener("touchstart",function(e){
    if(e.touches.length!==1||!document.querySelector(".page-bar .ptab")){ ok=false; return; }
    var t=e.touches[0]; sx=t.clientX; sy=t.clientY; st=Date.now();
    ok=!sideScroller(e.target)&&sx>18&&sx<innerWidth-18&&!document.querySelector(".modal-ov,.bx-confetti");
  },{passive:true});
  document.addEventListener("touchmove",function(e){
    if(!ok) return; var t=e.touches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dy)>Math.abs(dx)*0.8&&Math.abs(dy)>12){ ok=false; if(hint) hint.style.opacity=0; return; }
    if(Math.abs(dx)>30){
      if(!hint){ hint=document.createElement("div"); hint.className="sc-swipe"; document.body.appendChild(hint); }
      hint.innerHTML=dx<0?"&rsaquo;":"&lsaquo;"; hint.style.left=dx<0?"auto":"8px"; hint.style.right=dx<0?"8px":"auto";
      hint.style.opacity=Math.min(1,(Math.abs(dx)-30)/60);
    }
  },{passive:true});
  document.addEventListener("touchend",function(e){
    if(hint) hint.style.opacity=0; if(!ok) return; ok=false;
    var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)<80||Math.abs(dy)>Math.abs(dx)*0.6||Date.now()-st>700) return;
    var ts=tabs(), i=-1; ts.forEach(function(b,k){ if(b.classList.contains("active")) i=k; });
    var n=ts[i+(dx<0?1:-1)]; if(n) n.click();
  },{passive:true});
  window.addEventListener("pageshow",function(){ var r=document.getElementById("root"); if(r) r.style.opacity=""; });
})();

// Deep links from notifications: ?week=<id>&game=<id> opens Picks on that week and
// highlights the game; ?tab=<page> opens that tab (e.g. bracket).
(function(){
  var q=new URLSearchParams(location.search), wk=q.get("week"), gm=q.get("game"), tab=q.get("tab");
  if(!wk&&!gm&&!tab) return;
  var t0=Date.now();
  var iv=setInterval(function(){
    if(Date.now()-t0>12000){ clearInterval(iv); return; }
    if(typeof ST==="undefined"||!ST._weekInit||typeof draw!=="function") return;
    clearInterval(iv);
    try{
      if(wk&&(ST.weekIds||[]).indexOf(wk)>=0){ ST.curWeek=wk; if(ST._subscribePicksForWeek&&!(ST.picks||{})[wk]) ST._subscribePicksForWeek(wk); }
      ST.page=tab||"picks"; draw();
    }catch(e){ return; }
    if(!gm) return;
    var t1=Date.now(), iv2=setInterval(function(){
      var el=document.querySelector('[data-gid="'+gm.replace(/"/g,"")+'"]');
      if(!el){ if(Date.now()-t1>5000) clearInterval(iv2); return; }
      clearInterval(iv2);
      // The game's card = the biggest box around it that holds no other game.
      var card=el, sel='[data-gid]:not([data-gid="'+gm.replace(/"/g,"")+'"])';
      while(card.parentElement&&card.parentElement!==document.body&&!card.parentElement.querySelector(sel)&&card.parentElement.id!=="root") card=card.parentElement;
      try{ card.scrollIntoView({behavior:"smooth",block:"center"}); }catch(_){ card.scrollIntoView(); }
      card.classList.add("sc-hilite"); setTimeout(function(){ card.classList.remove("sc-hilite"); },3200);
    },250);
  },250);
})();

// Bottom bars and the iPhone keyboard: hide the bar while you type, then nudge the page
// when the keyboard closes so the bar doesn't stay stranded mid-screen.
(function(){
  function typing(){ var a=document.activeElement; return !!(a&&(/^(TEXTAREA|SELECT)$/.test(a.tagName)||(a.tagName==="INPUT"&&!/^(checkbox|radio|button|submit|reset|range|color|file|image)$/i.test(a.type||"")))||(a&&a.isContentEditable)); }
  var de=document.documentElement;
  // Only hide the bar when a keyboard is really up: a box can have focus with no keyboard
  // (autofocus, or after the keyboard is dismissed), and the bar must stay then.
  var VV=window.visualViewport;
  function kbUp(){ return VV?(window.innerHeight-VV.height>120):true; }
  function settle(){
    var t=typing()&&kbUp(); de.classList.toggle("sc-typing",t);
    if(!t){ try{ window.scrollTo(window.pageXOffset, window.pageYOffset); }catch(_){} }
  }
  document.addEventListener("focusin",function(){ if(typing()){ setTimeout(settle,350); setTimeout(settle,800); } });
  document.addEventListener("focusout",function(){ setTimeout(settle,90); });
  if(VV) VV.addEventListener("resize",function(){ settle(); });
  document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="visible") setTimeout(settle,50); });
  window.addEventListener("pageshow",function(){ setTimeout(settle,50); });
})();

// Prophescore inside the hub: a hard swipe past its first or last tab moves to the
// hub's neighbouring tab, so you can swipe out of it like any other tab.
(function(){
  var embedded=false; try{ embedded=window.self!==window.top; }catch(_){ embedded=true; }
  if(!embedded) return;
  var sx=0,sy=0,st=0,ok=false;
  function side(el){ while(el&&el!==document.body){ if(el.matches&&el.matches("input,textarea,select,[contenteditable],.no-swipe")) return true; if(el.scrollWidth>el.clientWidth+4){ var ox=getComputedStyle(el).overflowX; if(ox==="auto"||ox==="scroll") return true; } el=el.parentNode; } return false; }
  document.addEventListener("touchstart",function(e){ if(e.touches.length!==1){ ok=false; return; } var t=e.touches[0]; sx=t.clientX; sy=t.clientY; st=Date.now(); ok=!side(e.target); },{passive:true});
  document.addEventListener("touchend",function(e){
    if(!ok) return; ok=false;
    try{ if(typeof PE!=="undefined"&&PE.ui&&PE.ui.view==="games") return; }catch(_){}   // Games: sideways swipe changes the week
    var t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)<90||Math.abs(dy)>Math.abs(dx)*0.5||Date.now()-st>600) return;
    var ts=[].slice.call(document.querySelectorAll(".page-bar .ptab")), i=-1;
    ts.forEach(function(b,k){ if(b.classList.contains("active")) i=k; });
    var atEdge=!ts.length||(dx>0&&i<=0)||(dx<0&&i>=ts.length-1);
    if(atEdge) try{ parent.postMessage({sc:"swipe",dir:dx<0?"next":"prev"},"*"); }catch(_){}
  },{passive:true});
})();

// Coming back to the app: make sure the page is actually painted. Cancels any page
// animation left half-done, forces a repaint, and after a long time away reloads (the
// saved snapshot shows instantly, so it doesn't feel like a reload).
(function(){
  var de=document.documentElement;
  var standalone=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  if(standalone) de.classList.add("sc-standalone");
  function skipVT(e){ try{ var vt=(e&&e.viewTransition)||document.activeViewTransition; if(vt&&vt.skipTransition) vt.skipTransition(); }catch(_){} }
  // Page-to-page animation: never start one in the installed app or when hidden.
  window.addEventListener("pageswap",function(e){ if(standalone||document.visibilityState!=="visible") skipVT(e); });
  window.addEventListener("pagereveal",function(e){ if(standalone||document.visibilityState!=="visible") skipVT(e); });
  var hiddenAt=0;
  function revive(){
    skipVT();
    de.classList.remove("sc-fwd","sc-back");
    var r=document.getElementById("root"); if(r){ r.style.opacity=""; r.style.transform=""; }
    de.classList.add("sc-repaint"); void document.body.offsetHeight;
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ de.classList.remove("sc-repaint"); }); });
    setTimeout(function(){
      var r2=document.getElementById("root")||document.body, cs=getComputedStyle(r2);
      var blank=!r2.children.length||r2.getBoundingClientRect().height<40||cs.opacity==="0"||cs.visibility==="hidden";
      if(blank) location.reload();
    },900);
  }
  document.addEventListener("visibilitychange",function(){
    if(document.visibilityState==="hidden"){ hiddenAt=Date.now(); skipVT(); return; }
    var away=hiddenAt?Date.now()-hiddenAt:0; hiddenAt=0;
    // Long time away: start fresh, unless you're mid-typing something.
    var a=document.activeElement, typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.value;
    // Installed app away 20s+: reload rather than trust the old screen to repaint (iPhone
    // sometimes brings it back black). Pages paint instantly from their saved copy.
    var top=true; try{ top=window.self===window.top; }catch(_){ top=false; }
    if(standalone&&top&&away>20e3&&!typing){ location.reload(); return; }
    revive();
  });
  window.addEventListener("pageshow",function(e){ if(e.persisted) revive(); });
  window.addEventListener("focus",function(){ if(standalone) revive(); });
})();

// Instant open: show the last saved copy of the page while it loads.
// The big pools save their own copy; this covers the pages that showed a blank
// "Loading…" screen. The saved copy can't be tapped (the moving bar at the top says it's
// still loading) and is replaced the moment the page draws itself. Also labels any saved
// copy with how old it is.
(function(){
  var OWN=/\/(cws|pscbb|pscfb|psepl|psnfl|psnhl|rwc-bracket-challenge)\.html$/i.test(location.pathname);
  var K="snap:"+location.pathname+location.search, MAX=6*3600e3;
  function box(){ return document.getElementById("root")||document.getElementById("app"); }
  function ago(t){ var m=Math.max(0,Math.round((Date.now()-t)/60e3)); return "Saved "+(m<1?"just now":m<60?m+" min ago":Math.round(m/60)+" hr ago")+" · updating"; }
  function loading(r){ var t=(r.textContent||"").trim(); return !t||!!r.querySelector(".boot-wrap,.boot-dots,.load")||(t.length<40&&/loading/i.test(t)); }
  function start(){
    var r=box(); if(!r) return;
    if(window.__SNAPKEY){   // the page keeps its own saved copy: just label it
      if(r.classList.contains("is-snap")){ try{ var o=JSON.parse(localStorage.getItem(window.__SNAPKEY)||"null"); if(o&&o.t) r.setAttribute("data-snap-ago",ago(o.t)); }catch(e){} }
      var mo0=new MutationObserver(function(){ if(!r.classList.contains("is-snap")){ r.removeAttribute("data-snap-ago"); mo0.disconnect(); } });
      mo0.observe(r,{attributes:true,attributeFilter:["class"]});
      return;
    }
    if(!OWN) return;
    try{
      var v=JSON.parse(localStorage.getItem(K)||"null");
      if(v&&v.h&&Date.now()-v.t<MAX&&loading(r)){
        r.innerHTML=v.h; r.classList.add("is-snap"); r.setAttribute("data-snap-ago",ago(v.t));
        var mo=new MutationObserver(function(){ r.classList.remove("is-snap"); r.removeAttribute("data-snap-ago"); mo.disconnect(); });
        mo.observe(r,{childList:true});
      }
    }catch(e){}
    function save(){
      try{
        if(r.classList.contains("is-snap")||loading(r)) return;
        var h=r.innerHTML; if(h.length>300000) return;
        localStorage.setItem(K,JSON.stringify({t:Date.now(),h:h}));
        var idx=JSON.parse(localStorage.getItem("snap:idx")||"[]").filter(function(k){ return k!==K; });
        idx.unshift(K); idx.slice(8).forEach(function(k){ localStorage.removeItem(k); });
        localStorage.setItem("snap:idx",JSON.stringify(idx.slice(0,8)));
      }catch(e){}
    }
    window.addEventListener("pagehide",save);
    document.addEventListener("visibilitychange",function(){ if(document.visibilityState==="hidden") save(); });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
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
