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
    ".scs-p.r1{background:var(--gold-bg,#fffbe8);box-shadow:2px 2px 0 var(--gold-dark,#b89a00)}"+
    ".scs-p.me{outline:2.5px solid var(--blue,#2563eb);outline-offset:1px}"+
    ".scs-md{font-size:19px;line-height:1}"+
    ".scs-nm{max-width:100%;font-size:12.5px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
    ".scs-nm *{max-width:100%}"+
    ".scs-pt{font-size:17px;font-weight:900;line-height:1.1}"+
    ".scs-pt small{font-size:10px;font-weight:800;color:var(--muted,#777);margin-left:2px}"+
    ".scs-gap{font-size:10.5px;font-weight:800;color:var(--muted,#777);white-space:nowrap}"+
    ".scs-p.r1 .scs-gap{color:var(--gold-dark,#b89a00)}"+
    ".scs-hide{display:none!important}"+
    "tr.scs-flash>td{animation:scsFlash 1.4s ease-out}"+
    "@keyframes scsFlash{0%{box-shadow:inset 0 0 0 999px rgba(232,200,64,.45)}100%{box-shadow:inset 0 0 0 999px rgba(232,200,64,0)}}";
  function addCss(){ if(document.getElementById("scs-css")) return; var s=document.createElement("style"); s.id="scs-css"; s.textContent=css; (document.head||document.documentElement).appendChild(s); }
  function num(v){ var n=parseFloat(v); return isNaN(n)?null:n; }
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
    var rows=Array.prototype.slice.call(t.querySelectorAll("tbody tr[data-rank]"));
    var top=rows.filter(function(r){ return Number(r.getAttribute("data-rank"))<=3; }).sort(function(a,b){ return a.getAttribute("data-rank")-b.getAttribute("data-rank"); });
    var old=wrap.previousElementSibling; if(old&&old.classList.contains("scs-pod")) old.remove();
    // Nothing scored yet, or a pool of one: the table says it all.
    if(rows.length<2||!top.length) return;
    var lead=num(top[0].getAttribute("data-total"))||0;
    if(!lead&&!top.some(function(r){ return num(r.getAttribute("data-total")); })) return;
    var MED=["","&#129351;","&#129352;","&#129353;"];
    var h=top.map(function(r){
      var rk=Number(r.getAttribute("data-rank")), tot=num(r.getAttribute("data-total"))||0;
      var nameTd=r.children[1], nm=nameTd?nameTd.innerHTML:"";
      var me=/gold-bg/.test(r.getAttribute("style")||"");
      var gap;
      if(rk===1){ var sec=rows.filter(function(q){ return Number(q.getAttribute("data-rank"))===2; })[0], st=sec?num(sec.getAttribute("data-total")):null;
        gap=st==null?"Leader":(lead-st>0?"Leads by "+fmt(lead-st):"Tied"); }
      else gap=lead-tot>0?fmt(lead-tot)+" back":"Tied";
      return '<button type="button" class="scs-p r'+rk+(me?' me':'')+'" data-scs-row="'+rk+'"><span class="scs-md">'+MED[rk]+'</span><span class="scs-nm">'+nm+'</span><span class="scs-pt">'+fmt(tot)+'<small>pts</small></span><span class="scs-gap">'+gap+'</span></button>';
    }).join("");
    var d=document.createElement("div"); d.className="scs-pod"; d.innerHTML=h;
    Array.prototype.forEach.call(d.querySelectorAll("[data-stats-uid]"),function(e){ e.removeAttribute("data-stats-uid"); });
    wrap.parentNode.insertBefore(d, wrap);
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
  var queued=false;
  var mo=new MutationObserver(function(){ if(queued) return; queued=true; Promise.resolve().then(function(){ queued=false; try{ pass(); }catch(e){} }); });
  function start(){ addCss(); pass(); mo.observe(document.body,{childList:true,subtree:true}); }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);
})();
