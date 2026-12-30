/* Scorecery standings: shared touches for the season pools' Standings tab
   (NFL, CFB, CFB Picks, EPL, Bowl Season).
   • A podium above the table with the top three, their points and how far back they are.
   • The "Poss season" column hides once it can't change anything (the season is over,
     so every player's possible total equals their points).
   • The "← Hub" button keeps a solid background, so it reads on any header colour.
   It reads the table each page already draws (rows carry data-rank, data-total and
   data-possible), so the pages keep their own scoring. */
(function(){
  if(window.__scStand) return; window.__scStand=1;
  var css=
    "#b-hub{background:var(--card,#fff)!important;color:var(--text,#111)!important;border:1.5px solid var(--border,#111)!important;font-weight:800!important;opacity:1!important}"+
    ".scs-pod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;padding:9px 10px 10px;background:var(--cream,#fdf8ee);border-bottom:1px solid var(--border2,#ddd)}"+
    ".scs-p{position:relative;min-width:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 6px 7px;border:2px solid var(--border,#111);border-radius:12px;background:var(--card,#fff);box-shadow:2px 2px 0 var(--border,#111);cursor:pointer;font-family:inherit;color:var(--text,#111)}"+
    ".scs-p.r1{background:var(--card,#fff);border-color:var(--gold-dark,#b89a00);box-shadow:inset 0 -3px 0 var(--gold,#e8c840)}"+
    ".scs-p.me{outline:2.5px solid var(--blue,#2563eb);outline-offset:1px}"+
    ".scs-md{font-size:19px;line-height:1}"+
    ".scs-nm{max-width:100%;font-size:12.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
    ".scs-nm *{max-width:100%}"+
    ".scs-pt{font-size:17px;font-weight:900;line-height:1.1}"+
    ".scs-pt small{font-size:10px;font-weight:800;color:var(--muted,#777);margin-left:2px}"+
    ".scs-gap{font-size:10.5px;font-weight:800;color:var(--muted,#777);white-space:nowrap}"+
    ".scs-p.r1 .scs-gap{color:var(--gold-dark,#b89a00)}"+
    ".scs-you{display:flex;align-items:center;gap:10px;margin:10px 10px 0;padding:8px 10px;border:1.5px solid var(--line,#d6cdbd);border-radius:12px;background:var(--card,#fff);box-shadow:inset 4px 0 0 var(--you,#1d4ed8),var(--shadow-sm,0 1px 0 rgba(17,17,17,.12))}"+
    ".scs-you .yr{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:52px;height:44px;border:0;border-radius:8px;background:var(--you,#1d4ed8);color:var(--on-you,#fff)}"+
    ".scs-you .yr b{font:400 16px/20px var(--font-display,monospace);-webkit-font-smoothing:none}"+
    ".scs-you .yr small{font:700 9px/10px var(--font-cond,sans-serif);letter-spacing:.06em;text-transform:uppercase;color:inherit;opacity:.85}"+
    ".scs-you .ym{min-width:0}"+
    ".scs-you .yp{font:400 16px/24px var(--font-display,monospace);-webkit-font-smoothing:none}"+
    ".scs-you .yp small{font:700 11px var(--font-sans,sans-serif);margin-left:4px}"+
    ".scs-you .yg{font:600 12px/16px var(--font-sans,sans-serif);color:var(--muted,#6b6560)}"+
    ".scs-you .yt{margin-left:auto;flex:none;font:700 10px/12px var(--font-cond,sans-serif);text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#6b6560);text-align:right}"+
    ".scs-hide{display:none!important}"+
    "tr.scs-flash>td{animation:scsFlash 1.4s ease-out}"+
    "@keyframes scsFlash{0%{box-shadow:inset 0 0 0 999px rgba(232,200,64,.45)}100%{box-shadow:inset 0 0 0 999px rgba(232,200,64,0)}}";
  function addCss(){ if(document.getElementById("scs-css")) return; var s=document.createElement("style"); s.id="scs-css"; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  function num(v){ var n=parseFloat(v); return isNaN(n)?null:n; }
  var MED=["","&#129351;","&#129352;","&#129353;"];
  // Shared builders, also used directly by pools that draw a list rather than a table
  // (Bowl Season's leaderboard, Deadpool's standings).
  // rows: [{rank, total, name (html), me, attr}] sorted by rank.
  function podiumHTML(rows){
    var top=rows.filter(function(r){ return r.rank<=3; }).slice(0,3);
    if(rows.length<2||!top.length) return "";
    var lead=top[0].total||0;
    if(!lead&&!top.some(function(r){ return r.total; })) return "";
    var sec=rows.filter(function(r){ return r.rank===2; })[0];
    return '<div class="scs-pod">'+top.map(function(r){
      var gap;
      if(r.rank===1) gap=!sec?"Leader":(lead-sec.total>0?"Leads by "+fmt(lead-sec.total):"Tied");
      else gap=lead-r.total>0?fmt(lead-r.total)+" back":"Tied";
      return '<button type="button" class="scs-p r'+r.rank+(r.me?' me':'')+'" '+(r.attr||'data-scs-row="'+r.rank+'"')+'><span class="scs-md">'+MED[r.rank]+'</span><span class="scs-nm">'+r.name+'</span><span class="scs-pt">'+fmt(r.total)+'<small>pts</small></span><span class="scs-gap">'+gap+'</span></button>';
    }).join("")+'</div>';
  }
  // The You strip: your rank, points and the gap to the spot above, on every pool.
  function youHTML(rows, extra){
    var me=rows.filter(function(r){ return r.me; })[0]; if(!me||rows.length<2) return "";
    if(!rows.some(function(r){ return r.total; })) return "";
    var above=rows.filter(function(r){ return r.total>me.total; }).pop(), gap;
    if(!above){ var nx=rows.filter(function(r){ return r.total<me.total; })[0]; gap=nx?"Leads by "+fmt(me.total-nx.total):"Tied for the lead"; }
    else gap=fmt(above.total-me.total)+" back of #"+above.rank;
    if(me.possible!=null&&me.possible>me.total) gap+=" &middot; "+fmt(me.possible)+" possible";
    var tied=rows.filter(function(r){ return r.rank===me.rank; }).length>1;
    return '<div class="scs-you"><div class="yr"><small>'+(tied?"Tied":"You")+'</small><b>#'+me.rank+'</b><small>of '+rows.length+'</small></div>'+
      '<div class="ym"><div class="yp">'+fmt(me.total)+'<small>pts</small></div><div class="yg">'+gap+'</div></div>'+(extra?'<div class="yt">'+extra+'</div>':'')+'</div>';
  }
  function fmt(n){ return (Math.round(n*10)/10).toString(); }

  // The standings table is the one with a Pts header that sorts by total.
  function tables(){ return Array.prototype.slice.call(document.querySelectorAll("table.gp-table")).filter(function(t){ return t.querySelector("th[data-sort-total]"); }); }

  function hidePoss(t){
    var th=t.querySelector("th[data-sort-possible]"); if(!th) return;
    var rows=Array.prototype.slice.call(t.querySelectorAll("tbody tr[data-total]"));
    if(!rows.length) return;
    var same=rows.every(function(r){ var a=num(r.getAttribute("data-total")), b=num(r.getAttribute("data-possible")); return a!=null&&b!=null&&a===b; });
    var idx=Array.prototype.indexOf.call(th.parentNode.children, th);
    th.classList.toggle("scs-hide", same);
    rows.forEach(function(r){ var td=r.children[idx]; if(td) td.classList.toggle("scs-hide", same); });
  }

  function podium(t){
    var wrap=t.closest(".gp-wrap"); if(!wrap||!wrap.parentNode) return;
    var trs=Array.prototype.slice.call(t.querySelectorAll("tbody tr[data-rank]"));
    var old=wrap.previousElementSibling; if(old&&old.classList.contains("scs-pod")) { old.remove(); old=wrap.previousElementSibling; }
    if(old&&old.classList.contains("scs-you")) old.remove();
    var rows=trs.map(function(r){ var nameTd=r.children[1];
      return {rank:Number(r.getAttribute("data-rank")), total:num(r.getAttribute("data-total"))||0, possible:num(r.getAttribute("data-possible")),
        name:nameTd?nameTd.innerHTML:"", me:/gold-bg|you-bg/.test(r.getAttribute("style")||"")}; }).sort(function(a,b){ return a.rank-b.rank; });
    // The You strip belongs to the shared pool skeleton (pages with <html data-pool>).
    var h=(document.documentElement.hasAttribute("data-pool")?youHTML(rows):"")+podiumHTML(rows); if(!h) return;
    var d=document.createElement("div"); d.innerHTML=h;
    Array.prototype.forEach.call(d.querySelectorAll("[data-stats-uid]"),function(e){ e.removeAttribute("data-stats-uid"); });
    while(d.firstChild) wrap.parentNode.insertBefore(d.firstChild, wrap);
  }

  function pass(){
    tables().forEach(function(t){
      var sig=t.querySelectorAll("tbody tr").length+"|"+(t.querySelector("tbody tr")||{}).outerHTML;
      if(t.__scs===sig) return; t.__scs=sig;
      try{ hidePoss(t); }catch(e){}
      try{ podium(t); }catch(e){}
    });
  }
  document.addEventListener("click",function(e){
    var b=e.target&&e.target.closest?e.target.closest("[data-scs-row]"):null; if(!b) return;
    var t=tables()[0]; if(!t) return;
    var r=t.querySelector('tbody tr[data-rank="'+b.getAttribute("data-scs-row")+'"]'); if(!r) return;
    // Open that player's stats the way tapping their row does; otherwise show the row.
    var st=r.querySelector("[data-stats-uid]"); if(st){ st.click(); return; }
    try{ r.scrollIntoView({block:"center",behavior:"smooth"}); }catch(_){}
    r.classList.remove("scs-flash"); void r.offsetWidth; r.classList.add("scs-flash");
  });
  window.scStand={podiumHTML:podiumHTML, youHTML:youHTML};
  var queued=false;
  var mo=new MutationObserver(function(){ if(queued) return; queued=true; Promise.resolve().then(function(){ queued=false; try{ pass(); }catch(e){} }); });
  function start(){ addCss(); pass(); mo.observe(document.body,{childList:true,subtree:true}); }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);
})();
