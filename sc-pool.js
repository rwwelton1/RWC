/* sc-pool.js — what every Scorecery pool shares (NFL, Prem, Bowl Season, Deadpool).
   Each pool page sets <html data-pool="nfl|epl|bowl|dp"> and builds its own screens;
   these helpers return the shared pieces so the four stay alike:
   • the top bar's sub line (emblem tile, short name, season), Hub link and gear
   • the "Locks in" pill text
   • the empty card for a pool with nothing set up yet
   • the offline warning
   • the Group name card in Admin (rename, admins only)
   Styles live in sc-pool.css. */
(function(){
  if(window.scPool) return;
  var POOL=document.documentElement.getAttribute("data-pool")||"";
  var EMBLEM={
    nfl:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5C3 12 8 4.5 20.5 3.5 21 12 16 19.5 3.5 20.5z" fill="#8a4b22"/><path d="M8.5 15.5l7-7M10 11l3 3M12.5 8.5l3 3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>',
    epl:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fff" stroke="#111" stroke-width="2"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4z" fill="#111"/><path d="M12 3v4.5M20.6 9.2l-4.8 1.1M17.3 19.4l-3-4.7M6.7 19.4l3-4.7M3.4 9.2l4.8 1.1" stroke="#111" stroke-width="1.6" fill="none"/></svg>',
    bowl:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#e8c840" stroke="#111" stroke-width="2" stroke-linejoin="round"/><path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 13v4M8 21h8l-1-4H9z" fill="none" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>',
    dp:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V10a6 6 0 0 1 12 0v11z" fill="#d8d2c6" stroke="#111" stroke-width="2" stroke-linejoin="round"/><path d="M4 21h16M12 8.5v6M9.5 11h5" stroke="#111" stroke-width="2" stroke-linecap="round" fill="none"/></svg>'
  };
  var NAME={nfl:"NFL", epl:"Prem", bowl:"Bowls", dp:"Deadpool"};
  var LONG={nfl:"NFL", epl:"Premier League", bowl:"Bowl Season", dp:"Deadpool"};
  var GEAR='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

  // Season label from the calendar: football seasons are named by the autumn they start
  // (Jan 2027 is still the 2026 season); the Premier League runs Aug to May (2026-27).
  function season(kind){
    var d=new Date(), y=d.getFullYear(), m=d.getMonth();
    var start=m>=6?y:y-1;
    if(kind==="split") return start+"-"+String(start+1).slice(2);
    return String(start);
  }
  function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

  function emblem(p){ return '<span class="pool-em">'+(EMBLEM[p||POOL]||"")+'</span>'; }
  // Sub line under the wordmark: emblem tile, short name, season.
  function sub(seasonLabel){
    var s=seasonLabel!=null?seasonLabel:(POOL==="epl"||POOL==="bowl"?season("split"):season());
    return '<div class="app-sub">'+emblem()+'<span>'+esc(NAME[POOL]||"")+(s?' &middot; '+esc(s):'')+'</span></div>';
  }
  function hub(){ return '<a href="index.html" id="b-hub" class="sc-hub">&#8592; Hub</a>'; }
  function gear(open, attrs){
    return '<button type="button" class="sc-gear'+(open?' on':'')+'" aria-label="Admin" title="Admin" aria-pressed="'+(open?"true":"false")+'" '+(attrs||'id="b-admin"')+'>'+GEAR+'</button>';
  }
  // "Locks in 4D 21H" — the pill every pool uses for its next lock.
  function lockParts(ms){
    var s=Math.max(0,Math.floor(ms/1000)), d=Math.floor(s/86400), h=Math.floor(s%86400/3600), m=Math.floor(s%3600/60), sec=s%60;
    if(d>0) return d+"D "+h+"H";
    if(h>0) return h+"H "+m+"M";
    return m+"M "+(sec<10?"0":"")+sec+"S";
  }
  function lock(el, ms, label){
    if(!el) return;
    if(ms<=0){ el.className="sc-lock done"; el.innerHTML='Locked'; return; }
    el.className="sc-lock"+(ms<3600e3?" soon":"");
    el.innerHTML=esc(label||"Locks in")+' <b>'+lockParts(ms)+'</b>';
  }
  function lockHTML(ms, label){
    return '<span id="countdown-display" class="sc-lock'+(ms<3600e3?' soon':'')+'">'+esc(label||"Locks in")+' <b>'+lockParts(ms)+'</b></span>';
  }
  // One empty card for a pool that has nothing set up yet.
  function empty(opts){
    opts=opts||{};
    var what=opts.what||(POOL==="dp"?"draft":"games");
    var title=opts.title||(what==="draft"?"No draft yet":"No games yet");
    var body=opts.body||(what==="draft"
      ?"The board fills in once the commissioner sets draft day and the draft starts."
      :"The "+esc(LONG[POOL]||"")+" slate shows here once it is set up. Picks open as soon as games are added.");
    return '<div class="sc-empty">'+emblem()+'<b>'+esc(title)+'</b><p>'+body+'</p>'+
      (opts.admin?'<button type="button" class="btn btn-gold sc-empty-go" data-sc-empty-admin="1">'+esc(opts.adminLabel||"Open Admin")+'</button>':'')+'</div>';
  }
  function offline(retryId){
    return '<div class="sc-offline" role="alert"><span>&#9888; You appear to be offline. Picks on this phone have not been saved yet.</span>'+
      (retryId?'<button type="button" class="btn btn-ghost" id="'+retryId+'">Retry</button>':'')+'</div>';
  }
  // Your pick under a score card (NFL and Prem; Bowl Season draws its own the same way).
  function youLine(ev, aName, hName, isLive, aNum, hNum){
    try{
      if(typeof ST==="undefined"||!ST.user||typeof activeGames!=="function"||typeof _eventMatchesGame!=="function") return "";
      var wk=scoresWeekId(), games=(ST.games&&ST.games[wk])||{}, ids=activeGames(wk), gid=null, i;
      for(i=0;i<ids.length;i++){ if(games[ids[i]]&&_eventMatchesGame(ev,games[ids[i]])){ gid=ids[i]; break; } }
      if(!gid) return "";
      var p=(((ST.picks[wk]||{})[ST.user])||{})[gid];
      if(!p||!p.side) return '<div class="sc-you"><span style="color:var(--dim)">No pick made</span></div>';
      var nm=p.side==="away"?aName:p.side==="home"?hName:"Draw";
      var r=(ST.results[wk]||{})[gid]; if(r&&typeof r==="object") r=r.side||r.winner;
      var st="", cls="";
      if(r==="push") st="Push";
      else if(r){
        if(r===p.side){ var pts=POOL==="epl"?1+(r==="draw"&&typeof DRAW_BONUS!=="undefined"?Number(DRAW_BONUS)||0:0):(Number(p.conf)||1); st="\u2713 +"+pts; cls="ok"; }
        else { st="\u2717 0"; cls="no"; }
      } else if(isLive){
        if(POOL==="epl"){ var lead=aNum>hNum?"away":hNum>aNum?"home":"draw"; st=lead===p.side?"On track":"Off track"; cls=lead===p.side?"ok":"no"; }
        else if(typeof liveCoverSide==="function"){ var cv=liveCoverSide(wk,gid); if(cv){ st=cv===p.side?"Covering":"Not covering"; cls=cv===p.side?"ok":"no"; } }
      }
      return '<div class="sc-you"><span>You: '+esc(nm)+'</span>'+(st?'<span class="r '+cls+'">'+st+'</span>':'')+'</div>';
    }catch(e){ return ""; }
  }
  // "1 live · 6 to play · 5 final" over the Group grid.
  function statusLine(wk){
    try{
      var ids=activeGames(wk), res=ST.results[wk]||{}, live=0, up=0, fin=0;
      ids.forEach(function(g){ if(res[g]) fin++; else if(isGameLocked(wk,g)) live++; else up++; });
      if(!ids.length) return "";
      return '<div class="gp-status">'+(live?'<i></i>'+live+' live &middot; ':'')+up+' to play &middot; '+fin+' final</div>';
    }catch(e){ return ""; }
  }
  document.addEventListener("click",function(e){
    var b=e.target&&e.target.closest?e.target.closest("[data-sc-empty-admin]"):null; if(!b) return;
    var g=document.getElementById("b-admin")||document.querySelector("[data-gear]"); if(g) g.click();
  });

  // ── Group name: one card in each pool's Admin, for the group's admins only ──
  // The page calls initRename({db, gid, canEdit(), onSaved(name)}) once, then puts
  // nameCard(currentName) in its Admin screen. The name lives at groups/<gid>/name,
  // the same place Home reads it, so every card and list picks it up.
  var REN=null, NAME_MAX=40;
  function cleanName(s){ return String(s==null?"":s).replace(/\s+/g," ").trim(); }
  function nameCard(cur, o){
    o=o||{};
    return '<div class="'+(o.card||"adm-game")+'" data-sc-name-card="1">'+
      '<div class="adm-game-title">Group name</div>'+
      '<div class="'+(o.row||"adm-row")+'" style="margin-top:8px;margin-bottom:0;display:flex;gap:6px;align-items:center">'+
        '<input class="'+(o.input||"adm-input")+'" id="sc-group-name" maxlength="'+NAME_MAX+'" value="'+esc(cur||"")+'" placeholder="Group name" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Group name" style="flex:1;min-width:0">'+
        '<button type="button" class="'+(o.btn||"adm-btn sel")+'" id="sc-group-name-save" style="flex-shrink:0">Save</button>'+
      '</div>'+
      '<div style="font-size:11px;font-weight:700;color:var(--muted);margin-top:6px">Everyone in the group sees the new name on Home and in their lists.</div>'+
    '</div>';
  }
  function patchCaches(gid, nm){
    // Home paints from these before it refreshes, so fix them here to avoid showing the old name.
    try{
      var raw=sessionStorage.getItem("sc_groups_cache");
      if(raw){ var a=JSON.parse(raw); if(Array.isArray(a)){ a.forEach(function(g){ if(g&&g.id===gid) g.name=nm; }); sessionStorage.setItem("sc_groups_cache", JSON.stringify(a)); } }
    }catch(e){}
    try{
      for(var i=0;i<localStorage.length;i++){
        var k=localStorage.key(i); if(!k||k.indexOf("sc_groups_slim_")!==0) continue;
        var b=JSON.parse(localStorage.getItem(k)||"null");
        if(Array.isArray(b)){ var hit=false; b.forEach(function(g){ if(g&&g.id===gid){ g.name=nm; hit=true; } }); if(hit) localStorage.setItem(k, JSON.stringify(b)); }
      }
    }catch(e){}
  }
  function say(m){ try{ if(typeof toast==="function") toast(m); }catch(e){} }
  function saveName(){
    if(!REN) return;
    var inp=document.getElementById("sc-group-name"), btn=document.getElementById("sc-group-name-save");
    if(!inp) return;
    var nm=cleanName(inp.value);
    if(!REN.canEdit||!REN.canEdit()){ say("Only the group admin can do that"); return; }
    if(!nm){ say("Group name can't be empty"); inp.focus(); return; }
    if(nm.length>NAME_MAX) nm=nm.slice(0,NAME_MAX).trim();
    if(nm===cleanName(REN.name)){ say("That's already the name"); return; }
    if(!REN.db||!REN.gid){ say("Not connected"); return; }
    if(btn){ btn.disabled=true; btn.textContent="Saving\u2026"; }
    REN.db.ref("groups/"+REN.gid+"/name").set(nm, function(err){
      var b=document.getElementById("sc-group-name-save");
      if(b){ b.disabled=false; b.textContent="Save"; }
      if(err){ say("Couldn't save the name. Try again."); return; }
      REN.name=nm; patchCaches(REN.gid, nm);
      say("&#10003; Group name saved");
      try{ if(REN.onSaved) REN.onSaved(nm); }catch(e){}
    });
  }
  function initRename(o){ REN=o||null; }
  document.addEventListener("click",function(e){
    var b=e.target&&e.target.closest?e.target.closest("#sc-group-name-save"):null; if(b){ e.preventDefault(); saveName(); }
  });
  document.addEventListener("keydown",function(e){
    if(e.key==="Enter"&&e.target&&e.target.id==="sc-group-name"){ e.preventDefault(); saveName(); }
  });
  window.scPool={youLine:youLine, statusLine:statusLine, pool:POOL, name:NAME[POOL], longName:LONG[POOL], season:season, sub:sub, hub:hub, gear:gear, gearSvg:GEAR,
    emblem:emblem, lock:lock, lockHTML:lockHTML, lockParts:lockParts, empty:empty, offline:offline,
    nameCard:nameCard, initRename:initRename, setGroupName:function(n){ if(REN) REN.name=n; }};
})();
