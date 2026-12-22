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
   3. One quiet line at the top of each admin screen: changes save as you make them.
      (The page's own Admin tab or button already shows that admin is on.)
      The page never scrolls sideways; wide pieces stay inside the screen.
   4. A Reminders card on each admin screen: "Remind who hasn't picked" and "Message
      everyone", sent as push alerts by the background job on its next pass.
   5. scAdmin helpers for writing admin screens the same way next time:
        scAdmin.section("Results", "Tap the winner of each game.", html)
        scAdmin.card("Game 1", html)
        scAdmin.buttons([["Duke","data-w=duke",true],["UNC","data-w=unc"]])
        scAdmin.note("Shown to players right away.")
        scAdmin.gameLine(game,{label:"Game",n:5,when:kickoff})   one-line game summary
      Long lists: give each item <details class="adm-game sca-item" data-sca-key="unique">
      (add data-empty="1" to an unused slot: only one shows, the rest sit behind "Add another")
      with <summary class="sca-sum">one line</summary>; it opens to edit and stays open
      or closed when the page redraws.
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
    // The page never scrolls sideways: anything too wide is kept inside the screen.
    "html{overflow-x:hidden;overflow-x:clip}body{max-width:100vw}"+
    // Spacing stays each page's own; colours, borders, type and tap sizes are shared.
    ".adm-wrap{max-width:100%;box-sizing:border-box;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px))}"+
    ".adm-wrap .sca-head{display:flex;align-items:center;gap:8px;margin:8px 10px 4px;font:800 12px/1.35 Nunito,system-ui,sans-serif;color:var(--muted,#64748b)}"+
    ".adm-wrap .adm-sec-label{font-size:11px;font-weight:900;color:var(--muted,#64748b);letter-spacing:.1em;text-transform:uppercase}"+
    ".adm-wrap .adm-game,.adm-wrap .adm-card{background:var(--card,#fff);border:2px solid var(--border,#111);border-radius:10px;box-shadow:3px 3px 0 var(--border,#111);box-sizing:border-box;max-width:100%}"+
    ".adm-wrap .adm-game-title,.adm-wrap .adm-title{font-size:11.5px;font-weight:900;color:var(--muted,#64748b);text-transform:uppercase;letter-spacing:.05em}"+
    ".adm-wrap .adm-btns{display:flex;gap:6px;flex-wrap:wrap}"+
    ".adm-wrap .adm-btn{min-height:36px;padding:6px 12px;border-radius:8px;font:800 12px Nunito,system-ui,sans-serif;border:2px solid var(--border,#111);background:var(--card,#fff);color:var(--text,#111);cursor:pointer;box-shadow:2px 2px 0 var(--border,#111);max-width:100%}"+
    ".adm-wrap .adm-btn.sel{background:var(--green-bg,#ecfdf3);border-color:var(--border,#111);color:var(--green,#16a34a)}"+
    ".adm-wrap .adm-btn:active{transform:translate(1px,1px);box-shadow:1px 1px 0 var(--border,#111)}"+
    ".adm-wrap .adm-input,.adm-wrap input[type=text],.adm-wrap input[type=number],.adm-wrap input[type=datetime-local],.adm-wrap input:not([type]),.adm-wrap select,.adm-wrap textarea{font-size:16px;min-height:38px;border-radius:8px;max-width:100%;box-sizing:border-box;min-width:0}"+
    ".adm-wrap .adm-note{font-size:12px;font-weight:700;color:var(--muted,#64748b);background:var(--cream,#fdf8ee);border:1.5px solid var(--border2,#e5e7eb);border-radius:8px;padding:8px 10px;margin:6px 0 10px;line-height:1.4}"+
    // One line per item that opens to edit (<details class="sca-item"><summary class="sca-sum">)
    "details.sca-item>summary.sca-sum{list-style:none;display:flex;align-items:center;gap:8px;cursor:pointer;min-height:30px;font:800 13px/1.3 Nunito,system-ui,sans-serif;color:var(--text,#111)}"+
    "details.sca-item>summary.sca-sum::-webkit-details-marker{display:none}"+
    "details.sca-item>summary.sca-sum::after{content:'\\203A';margin-left:auto;font-size:20px;line-height:1;color:var(--muted,#64748b);transition:transform .15s}"+
    "details.sca-item[open]>summary.sca-sum::after{transform:rotate(90deg)}"+
    "details.sca-item[open]>summary.sca-sum{margin-bottom:8px;padding-bottom:8px;border-bottom:1.5px dashed var(--border2,#e5e7eb)}"+
    ".sca-sum .sca-n{flex-shrink:0;font-size:11px;font-weight:900;color:var(--muted,#64748b);text-transform:uppercase;letter-spacing:.04em;min-width:52px}"+
    ".sca-sum .sca-t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
    ".sca-sum .sca-d{display:block;font-size:11.5px;font-weight:700;color:var(--muted,#64748b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"+
    ".sca-sum .sca-empty{color:var(--muted,#64748b);font-weight:700}";
  function addCss(){
    if(document.getElementById("sca-css")) return;
    var s=document.createElement("style"); s.id="sca-css"; s.textContent=CSS;
    (document.head||document.documentElement).appendChild(s);   // after the page's own styles, so it wins
  }

  // ── 3. Header and the admin mode bar ─────────────────────────────────────────
  function x(s){ return String(s).replace(/[&<>"]/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function header(){
    var w=document.querySelector(".adm-wrap"); if(!w||w.querySelector(".sca-head")) return;
    var d=document.createElement("div"); d.className="sca-head";
    d.textContent="Changes save for this group as you make them, and you can change anyone\u2019s picks here.";
    w.insertBefore(d,w.firstChild);
  }
  function tick(){ var S=window.ST; if(S&&typeof S==="object"&&S.admin&&!window.SC_PAST_YEAR){ header(); remCard(); } }
  // ── Reminders: a push alert to players missing picks, or a note to everyone ────
  // Writes groups/<gid>/data/pushQueue/<id>; the background job (notify.mjs) sends it on
  // its next pass and records the result in groups/<gid>/data/pushLog for this card.
  var POOL_BY_PAGE={"cws.html":"cws","masters.html":"masters","wimbledon.html":"wimbledon","usopen.html":"usopen","hrderby.html":"hrderby",
    "nbasummer.html":"nbasummer","worldcup.html":"wc","rwc-bracket-challenge.html":"rwc","nbadraft.html":"nbadraft","nhldraft.html":"nhldraft",
    "cfbpool.html":"cfb","nflpool.html":"nfl","eplpool.html":"epl","Bowl Season.html":"bowl","cfbpicks.html":"cfbpicks"};
  var CAN_TELL_MISSING={cws:1,masters:1,wimbledon:1,usopen:1,hrderby:1,nbasummer:1,wc:1,rwc:1,cfb:1,nfl:1,epl:1,bowl:1};
  var page=decodeURIComponent((location.pathname.split("/").pop()||""));
  var PID=POOL_BY_PAGE[page]||null;
  var gm2=location.search.match(/[?&]group=([^&]+)/), GROUP=gm2?decodeURIComponent(gm2[1]):null;
  var remState={queue:{}, log:{}, listening:false};
  function remListen(){
    if(remState.listening||!GROUP||typeof firebase==="undefined"||!firebase.apps||!firebase.apps.length) return;
    remState.listening=true;
    var db=firebase.database();
    db.ref("groups/"+GROUP+"/data/pushQueue").on("value",function(sn){ remState.queue=sn.val()||{}; remPaint(); });
    db.ref("groups/"+GROUP+"/data/pushLog").on("value",function(sn){ remState.log=sn.val()||{}; remPaint(); });
  }
  function ago(t){ var m=Math.round((Date.now()-t)/60e3); return m<1?"just now":m<60?m+" min ago":m<1440?Math.round(m/60)+" hr ago":Math.round(m/1440)+" days ago"; }
  function remStatus(){
    var q=Object.keys(remState.queue).map(function(k){ return remState.queue[k]; }).filter(function(r){ return r&&r.pid===PID; });
    if(q.length) return "&#9203; Sending on the next pass, within about 5 minutes.";
    var l=Object.keys(remState.log).map(function(k){ return remState.log[k]; }).filter(function(r){ return r&&r.pid===PID; })
      .sort(function(a,b){ return (b.sentAt||0)-(a.sentAt||0); })[0];
    if(!l) return "Alerts go to players who turned them on in Profile.";
    if(l.error) return "&#9888;&#65039; Last one wasn&rsquo;t sent: "+x(l.error)+".";
    var who=l.to==="missing"?(l.n?l.n+" player"+(l.n!==1?"s":"")+" still missing picks":"nobody: everyone had picked"):"everyone ("+(l.n||0)+")";
    return "&#10003; Last sent "+ago(l.sentAt||l.at)+" to "+who+(l.n&&l.reach!=null&&l.reach<l.n?" &middot; "+l.reach+" have alerts on":"")+".";
  }
  function remPaint(){ var s=document.getElementById("sca-rem-status"); if(s) s.innerHTML=remStatus(); }
  function remSend(kind){
    if(!GROUP||!PID||typeof firebase==="undefined") return;
    var text="";
    if(kind==="all"){
      text=window.prompt("Message to everyone in the group (140 characters):","");
      if(text==null) return; text=String(text).trim().slice(0,140);
      if(!text) return;
    } else {
      if(!window.confirm("Send a push reminder to everyone who still needs to make picks?")) return;
    }
    firebase.database().ref("groups/"+GROUP+"/data/pushQueue").push({pid:PID, to:kind, text:text, by:(me().uid||""), at:Date.now()})
      .then(function(){ remPaint(); }).catch(function(){ var s=document.getElementById("sca-rem-status"); if(s) s.textContent="Couldn't queue it. Only the group's admins can send reminders."; });
  }
  function remCard(){
    var w=document.querySelector(".adm-wrap"); if(!w||!PID||!GROUP||window.SC_PAST_YEAR) return;
    if(w.querySelector(".sca-rem")) return;
    remListen();
    var d=document.createElement("div"); d.className="adm-game sca-rem";
    d.style.cssText="margin:8px 10px 10px";
    d.innerHTML='<div class="adm-game-title">Reminders</div><div class="adm-btns">'+
      (CAN_TELL_MISSING[PID]?'<button type="button" class="adm-btn" data-sca-rem="missing">&#9200; Remind who hasn&rsquo;t picked</button>':'')+
      '<button type="button" class="adm-btn" data-sca-rem="all">&#128227; Message everyone</button></div>'+
      '<div id="sca-rem-status" style="font:700 12px/1.4 Nunito,system-ui,sans-serif;color:var(--muted,#64748b);margin-top:8px">'+remStatus()+'</div>';
    var h=w.querySelector(".sca-head");
    if(h&&h.nextSibling) w.insertBefore(d,h.nextSibling); else w.insertBefore(d,w.firstChild);
  }
  document.addEventListener("click",function(e){ var b=e.target&&e.target.closest?e.target.closest("[data-sca-rem]"):null; if(b) remSend(b.getAttribute("data-sca-rem")); },false);

  // Items stay open or closed when the page redraws (pages redraw on every live update).
  var openKeys={};
  document.addEventListener("toggle",function(e){
    var d=e.target; if(!d||!d.classList||!d.classList.contains("sca-item")) return;
    var k=d.getAttribute("data-sca-key"); if(k) openKeys[k]=d.open;
  },true);
  // Empty slots: show one, hide the rest behind "Add another" (data-empty="1" on the item).
  var shownSpare={};
  function spares(){
    var seen=[], ds=document.querySelectorAll("details.sca-item[data-empty]");
    for(var i=0;i<ds.length;i++){ var p=ds[i].parentNode; if(seen.indexOf(p)<0) seen.push(p); }
    seen.forEach(function(p){
      var list=[].filter.call(p.children,function(c){ return c.matches&&c.matches("details.sca-item[data-empty]"); });
      var key=(list[0]&&list[0].getAttribute("data-sca-key")||"").replace(/-[^-]*$/,""), n=1+(shownSpare[key]||0);
      list.forEach(function(d,i){ var keep=i<n||d.open; d.style.display=keep?"":"none"; });
      var more=p.querySelector(":scope > .sca-more");
      var hidden=list.filter(function(d){ return d.style.display==="none"; }).length;
      if(hidden&&!more){
        more=document.createElement("button"); more.type="button"; more.className="adm-btn sca-more";
        more.style.cssText="width:100%;margin:2px 0 10px";
        more.addEventListener("click",function(){ shownSpare[key]=(shownSpare[key]||0)+1; spares(); });
        var last=list.filter(function(d){ return d.style.display!=="none"; }).pop();
        if(last&&last.nextSibling) p.insertBefore(more,last.nextSibling); else p.appendChild(more);
      }
      if(more){ if(hidden){ var txt="+ Add another ("+hidden+" empty slot"+(hidden>1?"s":"")+" left)"; if(more.textContent!==txt) more.textContent=txt; /* only on change, or the observer loops */ var lv=list.filter(function(d){ return d.style.display!=="none"; }).pop(); if(lv&&lv.nextSibling!==more) p.insertBefore(more,lv.nextSibling); } else more.remove(); }
    });
  }
  function restore(){
    var ds=document.querySelectorAll("details.sca-item[data-sca-key]");
    for(var i=0;i<ds.length;i++){ var k=ds[i].getAttribute("data-sca-key"); if(k in openKeys&&ds[i].open!==openKeys[k]) ds[i].open=openKeys[k]; }
    spares();
  }
  function start(){
    addCss();
    setInterval(tick,500);
    try{ new MutationObserver(function(){ restore(); if(window.ST&&window.ST.admin&&!window.SC_PAST_YEAR){ header(); remCard(); } }).observe(document.body,{childList:true,subtree:true}); }catch(e){}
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
    wrap:function(body){ return '<div class="adm-wrap">'+(body||"")+'</div>'; },
    // A short date and time: "Thu Dec 18, 2:30 PM". Takes a time in ms or a date-time box value.
    when:function(v){
      if(!v) return "";
      var d=typeof v==="number"?new Date(v):new Date(String(v));
      if(isNaN(d)) return "";
      return d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})+", "+d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
    },
    // The one-line summary of a game for an editor: number, matchup, line, kickoff.
    //   g: {away, home, favSide, spread, nick}; opts: {label:"Game", n:5, when:"…", homeFirst:true, noLine:true}
    gameLine:function(g,opts){
      g=g||{}; opts=opts||{};
      var n='<span class="sca-n">'+x(opts.label||"Game")+' '+(opts.n||"")+'</span>';
      if(!g.away&&!g.home) return n+'<span class="sca-t sca-empty">Empty &middot; tap to add a game</span>';
      var m=opts.homeFirst?x(g.home||"?")+' v '+x(g.away||"?"):x(g.away||"?")+' @ '+x(g.home||"?");
      var bits=[];
      if(!opts.noLine) bits.push(g.favSide==="even"?"Pick &#39;em":(g.spread?x(g.favSide==="away"?g.away:g.home)+" &minus;"+x(g.spread):"no line yet"));
      var w=this.when(opts.when); bits.push(w?x(w):"no kickoff set");
      return n+'<span class="sca-t">'+(g.nick?'<span style="color:var(--gold-dark,#a16207)">'+x(g.nick)+'</span> &middot; ':'')+m+'<span class="sca-d">'+bits.join(" &middot; ")+'</span></span>';
    }
  };
})();
