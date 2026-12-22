/* admin.js — the admin side of every event pool page, in one place.
   Loaded in <head> after scpast.js. Edit here, not in the pages.

   What it does on each page:
   1. Admin by account. The site owner, a granted master, and the group's owner and admins
      skip the "Admin password" step: the page's Admin button opens admin mode at once.
      (scpast.js works out who's signed in; this reads scMe.admin.)
   2. One admin look. The admin screens share class names (adm-wrap, adm-sec-label,
      adm-game / adm-card, adm-btn, adm-input, adm-note, adm-row). Their style lives here,
      so a change below shows on every page. Taps are sized for a phone, and text boxes
      use 16px type so iPhone doesn't zoom in when you tap one.
   3. A header on each admin screen (pool name, what admin can change) and an
      "Admin mode · Exit" bar while admin is on, so nobody edits by accident.
   4. scAdmin helpers for writing admin screens the same way next time:
        scAdmin.section("Results", "Tap the winner of each game.", html)
        scAdmin.card("Game 1", html)
        scAdmin.buttons([["Duke","data-w=duke",true],["UNC","data-w=unc"]])
        scAdmin.note("Shown to players right away.")
*/
(function(){
  var me=function(){ return window.scMe||{}; };

  // ── 1. Admin by account ──────────────────────────────────────────────────────
  window.scIsAdmin=function(){ return !!me().admin; };
  // A one-time key the page's password check (scMasterOk) accepts only for an admin by account.
  window.scAdminToken="acct-"+Math.random().toString(36).slice(2)+Date.now().toString(36);
  var _prompt=window.prompt;
  window.prompt=function(msg){
    if(me().admin&&/admin password/i.test(String(msg||""))) return window.scAdminToken;
    return _prompt.apply(window,arguments);
  };

  // ── 2. One admin look ────────────────────────────────────────────────────────
  var CSS=
    ".adm-wrap{padding:10px 10px calc(80px + env(safe-area-inset-bottom,0px));min-height:60vh;max-width:720px;margin:0 auto}"+
    ".adm-wrap .sca-head{display:flex;align-items:flex-start;gap:10px;background:#fff8d6;border:2px solid var(--border,#111);border-radius:12px;padding:10px 12px;margin:2px 0 12px;box-shadow:3px 3px 0 var(--border,#111);color:#111}"+
    ".adm-wrap .sca-head b{display:block;font:900 15px/1.2 Nunito,system-ui,sans-serif}"+
    ".adm-wrap .sca-head span{display:block;font:700 12px/1.35 Nunito,system-ui,sans-serif;color:#57534e;margin-top:2px}"+
    ".adm-wrap .adm-sec-label{font-size:11px;font-weight:900;color:var(--muted,#64748b);letter-spacing:.1em;text-transform:uppercase;margin:18px 0 8px;padding-bottom:5px;border-bottom:2px solid var(--border2,#e5e7eb)}"+
    ".adm-wrap .adm-game,.adm-wrap .adm-card{background:var(--card,#fff);border:2px solid var(--border,#111);border-radius:10px;padding:10px 12px;margin-bottom:8px;box-shadow:3px 3px 0 var(--border,#111)}"+
    ".adm-wrap .adm-game-title,.adm-wrap .adm-title{font-size:11.5px;font-weight:900;color:var(--muted,#64748b);margin-bottom:8px;text-transform:uppercase;letter-spacing:.05em}"+
    ".adm-wrap .adm-btns{display:flex;gap:6px;flex-wrap:wrap}"+
    ".adm-wrap .adm-btn{min-height:36px;padding:6px 12px;border-radius:8px;font:800 12px Nunito,system-ui,sans-serif;border:2px solid var(--border,#111);background:var(--card,#fff);color:var(--text,#111);cursor:pointer;box-shadow:2px 2px 0 var(--border,#111)}"+
    ".adm-wrap .adm-btn.sel{background:var(--green,#16a34a);color:#fff}"+
    ".adm-wrap .adm-btn:active{transform:translate(1px,1px);box-shadow:1px 1px 0 var(--border,#111)}"+
    ".adm-wrap .adm-input,.adm-wrap input[type=text],.adm-wrap input[type=number],.adm-wrap input:not([type]),.adm-wrap select,.adm-wrap textarea{font-size:16px;min-height:38px;border-radius:8px}"+
    ".adm-wrap .adm-note{font-size:12px;font-weight:700;color:var(--muted,#64748b);background:var(--cream,#fdf8ee);border:1.5px solid var(--border2,#e5e7eb);border-radius:8px;padding:8px 10px;margin:6px 0 10px;line-height:1.4}"+
    ".adm-wrap .adm-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border2,#e5e7eb)}";
  function addCss(){
    if(document.getElementById("sca-css")) return;
    var s=document.createElement("style"); s.id="sca-css"; s.textContent=CSS;
    (document.head||document.documentElement).appendChild(s);   // after the page's own styles, so it wins
  }

  // ── 3. Header and the admin mode bar ─────────────────────────────────────────
  function poolName(){
    var t=String(document.title||"").replace(/\s*[·|–-]\s*Scorecery.*$/i,"").replace(/^Scorecery\s*[·|–-]\s*/i,"").trim();
    return t||"this pool";
  }
  function x(s){ return String(s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function header(){
    var w=document.querySelector(".adm-wrap"); if(!w||w.querySelector(".sca-head")) return;
    var d=document.createElement("div"); d.className="sca-head";
    d.innerHTML='<div style="font-size:20px">&#9889;</div><div><b>Admin &middot; '+x(poolName())+'</b>'+
      '<span>Changes save for this group as you make them. You can also change anyone&rsquo;s picks while admin mode is on.</span></div>';
    w.insertBefore(d,w.firstChild);
  }
  var last=null, bar=null;
  function exitAdmin(){
    var S=window.ST; if(!S) return;
    S.admin=false;
    if(last&&S.page!==last) S.page=last;
    if(typeof window.draw==="function") window.draw();
  }
  function tick(){
    var S=window.ST;
    if(!S||typeof S!=="object"||window.SC_PAST_YEAR) return;
    if(!S.admin){ if(S.page) last=S.page; if(bar) bar.style.display="none"; return; }
    header();
    if(!bar){
      bar=document.createElement("div"); bar.id="sc-admin-bar"; bar.setAttribute("role","status");
      bar.style.cssText="position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;display:flex;align-items:center;gap:8px;background:#f5c518;color:#111;border:2px solid #111;border-radius:999px;padding:6px 6px 6px 12px;font:900 12px/1.2 Nunito,system-ui,sans-serif;box-shadow:2px 2px 0 #111";
      bar.innerHTML='<span>&#9889; Admin mode</span><button type="button" style="font:900 12px Nunito,system-ui,sans-serif;border:0;border-radius:999px;background:#111;color:#fff;padding:7px 12px;cursor:pointer">Exit</button>';
      bar.querySelector("button").addEventListener("click",exitAdmin);
      (document.body||document.documentElement).appendChild(bar);
    }
    bar.style.display="flex";
  }
  function start(){
    addCss();
    setInterval(tick,500);
    try{ new MutationObserver(function(){ if(window.ST&&window.ST.admin) header(); }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();

  // ── 4. Helpers for admin screens ─────────────────────────────────────────────
  window.scAdmin={
    section:function(title,help,body){ return '<div class="adm-sec-label">'+title+'</div>'+(help?'<div class="adm-note">'+help+'</div>':'')+(body||""); },
    card:function(title,body){ return '<div class="adm-card">'+(title?'<div class="adm-title">'+title+'</div>':'')+(body||"")+'</div>'; },
    // items: [label, "attr=value attr2=value", selected]
    buttons:function(items){ return '<div class="adm-btns">'+items.map(function(it){
      var attrs=String(it[1]||"").split(/\s+/).filter(Boolean).map(function(a){ var i=a.indexOf("="); return i<0?a:a.slice(0,i)+'="'+x(a.slice(i+1))+'"'; }).join(" ");
      return '<button type="button" class="adm-btn'+(it[2]?' sel':'')+'" '+attrs+'>'+it[0]+'</button>'; }).join("")+'</div>'; },
    note:function(text){ return '<div class="adm-note">'+text+'</div>'; },
    wrap:function(body){ return '<div class="adm-wrap">'+(body||"")+'</div>'; }
  };
})();
