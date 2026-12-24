/* Scorecery Store on pool pages: lets store.js (Home's Store sheet) run on any pool page,
   and draws the name pill at the top of the page the way Home does: your picture, your
   name on its name card in its font, and your Scoins.
   Load order on a pool page: scshop.js, then store.js. Home doesn't load this file.
   store.js expects a few of Home's helpers (SC, ME, myAvatar, ncName, saveUserEmoji,
   _udSave...). Each one is defined here only if the page doesn't already have it. */
(function(){
  if(window.__scShop) return; window.__scShop=1;
  var W=window;
  function esc(v){ return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function fdb(){ try{ return (typeof DB!=="undefined"&&DB)||firebase.database(); }catch(e){ return null; } }
  if(typeof W.SC==="undefined") W.SC={currentUser:null, homeGames:null};
  if(typeof W.USER_DIR==="undefined") W.USER_DIR={};
  if(typeof W.ME!=="function") W.ME=function(){ try{ var u=firebase.auth().currentUser; if(u&&u.uid) return u.uid; }catch(e){} return (SC.currentUser&&SC.currentUser.uid)||null; };
  if(typeof W.logoSrc!=="function") W.logoSrc=function(v){ v=String(v||""); return v.indexOf("/")>=0?encodeURI(v):"https://a.espncdn.com/i/teamlogos/ncaa/500/"+encodeURIComponent(v)+".png"; };
  function logoHtml(id){ return '<span class="pem pem-logo"><img src="'+esc(logoSrc(id))+'" alt="" loading="lazy"></span>'; }
  function mine(){ var u=ME(); return (u&&USER_DIR[u])||{}; }
  if(typeof W.myAvatar!=="function") W.myAvatar=function(){ var u=SC.currentUser||{}, e=mine(), lg=e.logo||u.logo; return lg?logoHtml(lg):'<span class="pem">'+esc(u.emoji||e.emoji||"\uD83C\uDFAF")+'</span>'; };
  if(typeof W.ncName!=="function") W.ncName=function(uid, html){ var e=USER_DIR[uid]; if(!e) return html;
    if(e.font) html='<span class="tf tf-'+String(e.font).replace(/[^a-z]/g,"")+'">'+html+'</span>';
    return e.card?'<span class="nc nc-'+String(e.card).replace(/[^a-z]/g,"")+'">'+html+'</span>':html; };
  if(typeof W.saveUserEmoji!=="function") W.saveUserEmoji=function(emoji){ var uid=ME(), d=fdb(); if(!uid) return;
    if(SC.currentUser) SC.currentUser.emoji=emoji; try{ localStorage.setItem("pp_emoji",emoji); }catch(e){}
    if(d) d.ref("users/"+uid+"/emoji").set(emoji).catch(function(){});
    USER_DIR[uid]=USER_DIR[uid]||{}; USER_DIR[uid].emoji=emoji; if(W._EM) W._EM[uid]=emoji; };
  // After the Store changes your picture, card or font: tell the page and redraw it.
  if(typeof W._udSave!=="function") W._udSave=function(){ var u=ME(), e=mine();
    try{ if(W.scId&&W.scId.set&&u) W.scId.set(u, e.logo||null); }catch(_){}
    pill(true); try{ if(typeof W.scheduleDraw==="function") W.scheduleDraw(); else if(typeof W.draw==="function") W.draw(); }catch(_){} };
  if(typeof W.isRootMaster!=="function") W.isRootMaster=function(){ return false; };

  // Your own account record, so the pill and the Store know your name, picture, card and font.
  var loadedFor="";
  function loadMe(){ var u=ME(), d=fdb(); if(!u||!d||loadedFor===u) return; loadedFor=u;
    d.ref("users/"+u).once("value").then(function(sn){ var v=sn.val()||{};
      SC.currentUser=Object.assign({}, SC.currentUser||{}, {uid:u, username:v.username||(SC.currentUser||{}).username||"", emoji:v.emoji||"\uD83C\uDFAF", logo:v.logo||null});
      var e=USER_DIR[u]=USER_DIR[u]||{}; e.username=e.username||v.username||""; e.emoji=v.emoji||e.emoji||"\uD83C\uDFAF"; e.logo=v.logo||null; e.card=v.card||null; e.font=v.font||null;
      pill(true); }).catch(function(){ loadedFor=""; }); }

  // The pill: each pool page draws its own name button; this fills it the way Home does.
  var SEL="#b-profile,#b-team-pick";
  function pillHtml(){ var u=ME(), cu=SC.currentUser||{}, e=mine(), nm=esc(e.username||cu.username||"");
    var bal=(typeof SCO!=="undefined"&&SCO.bal!=null)?scoFmt(SCO.bal):"&hellip;";
    return myAvatar()+'<span class="tb-nm">'+(u?ncName(u,nm):nm)+'</span><span class="tb-sco">'+(typeof SCO_ICON!=="undefined"?SCO_ICON:"")+'<b class="sc-pill-bal">'+bal+'</b></span>'; }
  function pill(force){ if(!ME()||W.PUBLIC_VIEW===true||!SC.currentUser) return;
    var h=pillHtml();
    document.querySelectorAll(SEL).forEach(function(b){ if(!force&&b.getAttribute("data-sc-pill")===h) return; b.setAttribute("data-sc-pill",h); b.classList.add("sc-pill"); b.innerHTML=h; }); }
  W.scPill=pill;
  var t=null; function soon(){ clearTimeout(t); t=setTimeout(function(){ pill(false); },40); }
  function start(){ try{ new MutationObserver(function(ms){ for(var i=0;i<ms.length;i++){ var n=ms[i].target; if(n&&n.closest&&n.closest(".sc-pill")) continue; soon(); return; } }).observe(document.body,{childList:true,subtree:true}); }catch(e){} }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);
  // Balance changes come through store.js's scoPaint; keep the pill's number in step.
  setInterval(function(){ try{ var u=ME(); if(!u) return; loadMe(); if(typeof scoWatch==="function"&&typeof DB!=="undefined"&&DB) scoWatch();
    var bal=(typeof SCO!=="undefined"&&SCO.bal!=null)?scoFmt(SCO.bal):null;
    if(bal!=null) document.querySelectorAll(".sc-pill-bal").forEach(function(b){ if(b.innerHTML!==bal) b.innerHTML=bal; });
  }catch(e){} },1000);
})();
