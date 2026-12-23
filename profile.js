/* Scorecery Profile: the Profile tab (your card, stats, history, trophies, settings),
   the Account sheet with its badge picker, and the notifications switch.
   Loaded by index.html in its head, before the main script. Everything here is a plain
   function or a self-contained block, so it only touches the main script's globals
   (SC, DB, ME, x, ncName, myAvatar, SCO...) when the Profile tab is drawn or tapped.
   Change the ?v= on its script tag in index.html whenever this file changes. */

// ── Profile card numbers: advanced stats + past pools, from the same numbers as the trophy case ──
function meExtras(sportMap, wins, podiums, entered){
  var fielded=0, tophalf=0, last=0;
  var past=[], active=0, fins=[], silver=0, bronze=0, sports={}, best=null, most=null;
  Object.keys(sportMap||{}).forEach(function(sid){
    var sm=sportMap[sid], pool=sm.pool||{};
    silver+=sm.seconds||0; bronze+=sm.thirds||0;
    if(sm.entries){ sports[pool.sport||pool.name||sid]=1;
      var sc=(sm.wins||0)*3+(sm.seconds||0)*2+(sm.thirds||0);
      if(sc>0&&(!best||sc>best.sc)) best={sc:sc,pool:pool};
      if(!most||sm.entries>most.n) most={n:sm.entries,pool:pool}; }
    (sm.groups||[]).forEach(function(e){
      if(e.active){ active++; return; }
      if(e.finish==null&&!e.year) return;
      past.push({icon:pool.icon||"&#127942;", pool:pool.shortName||pool.name||sid, t:e.tournament||pool.name, g:e.name||"", f:e.finish, n:Number(e.field)||0, y:e.year||"", pid:e.pid||pool.id||sid, gid:e.gid||""});
      if(e.finish&&e.finish<99){ fins.push(Number(e.finish));
        if(e.field){ fielded++; if(Number(e.finish)<=Math.ceil(e.field/2)) tophalf++; if(Number(e.finish)>=e.field&&e.field>1) last++; } }
    });
  });
  var pct=function(a,b){ return b?Math.round(a/b*100)+"%":"—"; };
  var avg=fins.length?(fins.reduce(function(a,b){return a+b;},0)/fins.length).toFixed(1):"—";
  var tiles=[
    ["Win rate",pct(wins,entered),wins+" of "+entered],
    ["Podium rate",pct(podiums,entered),podiums+" podiums"],
    ["Avg finish",avg==="—"?avg:"#"+avg,fins.length+" ranked"],
    ["Medals","&#129351;"+wins+" &#129352;"+silver+" &#129353;"+bronze,"gold &middot; silver &middot; bronze"],
    ["Best at",best?best.pool.icon+" "+x(best.pool.shortName||best.pool.name):"—","most medals"],
    ["Most played",most?most.pool.icon+" "+x(most.pool.shortName||most.pool.name):"—",most?most.n+" entries":""],
    ["Top half",fielded?pct(tophalf,fielded):"—",tophalf+" of "+fielded+" finishes"],
    ["Best / worst",fins.length?"#"+Math.min.apply(null,fins)+" / #"+Math.max.apply(null,fins):"—","finishing spots"],
    ["Last place","&#129348; "+last,last===1?"wooden spoon":"wooden spoons"],
    ["Sports",String(Object.keys(sports).length),"played"],
    ["Active now",String(active),"pools in progress"],
    ["Finished",String(fins.length),"pools with a final place"]
  ];
  var tileHtml=function(t){ return '<div class="me-tile"><small>'+t[0]+'</small><b>'+t[1]+'</b><span>'+t[2]+'</span></div>'; };
  var a=document.getElementById("me-adv");
  if(a) a.innerHTML=tiles.map(tileHtml).join('');
  var hl=document.getElementById("me-hl");
  if(hl) hl.innerHTML=[tiles[0],tiles[2],tiles[3],tiles[4]].map(tileHtml).join('');
  past.sort(function(p,q){ return (Number(q.y)||0)-(Number(p.y)||0) || (Number(p.f)||99)-(Number(q.f)||99); });
  var el=document.getElementById("me-past"), rc=document.getElementById("me-recent");
  if(!past.length){ var em='<div class="me-load">No finished pools yet. They&rsquo;ll collect here once a season wraps.</div>'; if(el) el.innerHTML=em; if(rc) rc.innerHTML=em; return; }
  var row=function(r){
    var f=Number(r.f)||0, md=(f===1?'&#129351;':f===2?'&#129352;':f===3?'&#129353;':(f&&f<99?'<i>#'+f+'</i>':'<i>&ndash;</i>'))+(f&&f<99&&r.n?'<small class="me-of">of '+r.n+'</small>':'');
    var _pa=_pastLink(r.pid, r.gid, r.y); if(_pa) _pa+=' data-past-from="profile"';
    return '<div class="me-row"'+_pa+(_pa?' style="cursor:pointer"':'')+'><span class="me-ic">'+r.icon+'</span><div class="me-rm"><b>'+x(r.t)+'</b><span>'+x(r.g)+(r.y?' &middot; '+x(String(r.y)):'')+'</span></div><span class="me-md">'+md+'</span></div>';
  };
  if(rc) rc.innerHTML=past.slice(0,3).map(row).join('');
  if(el){
    // History groups by year
    var yrs={}, order=[]; past.forEach(function(r){ var k=r.y||"Earlier"; if(!yrs[k]){ yrs[k]=[]; order.push(k); } yrs[k].push(r); });
    // Each year is a dropdown. The newest starts open; what you open or close stays that way.
    if(!SC._meYrOpen){ SC._meYrOpen={}; SC._meYrOpen[String(order[0])]=true; }
    el.innerHTML=order.map(function(k){ var ks=x(String(k));
      return '<details class="me-yrd" data-yr="'+ks+'"'+(SC._meYrOpen[String(k)]?' open':'')+'><summary class="me-yr">'+ks+'<small>'+yrs[k].length+' pool'+(yrs[k].length!==1?'s':'')+'</small></summary>'+yrs[k].map(row).join('')+'</details>'; }).join('');
    el.querySelectorAll("details.me-yrd").forEach(function(d){ d.addEventListener("toggle",function(){ SC._meYrOpen[d.getAttribute("data-yr")]=d.open; }); });
  }
}

// ── Account sheet and its badge picker ──
// Badge picker inside the profile modal. Built from the Hub's own BADGE_LIST and
// .badge-icon-wrap styling, so it matches the Trophy Case exactly and picks up
// new badges without another list to maintain.
function _pmRenderBadges(){
  var grid = document.getElementById("pm-badges");
  if(!grid) return;
  var earned = SC._cachedBadges;
  // The cache is normally warm from sign-in, but the modal can be opened before
  // that lands — fetch rather than showing an empty grid and implying none.
  if(earned === undefined || earned === null){
    grid.innerHTML = '<div class="pm-badge-note">Loading your badges&hellip;</div>';
    var _uid = ME();
    if(DB && _uid){
      DB.ref("users/"+_uid+"/badges").once("value").then(function(sn){
        SC._cachedBadges = sn.val() || {};
        _pmRenderBadges();
      }).catch(function(){ SC._cachedBadges = {}; _pmRenderBadges(); });
    } else {
      SC._cachedBadges = {};
      _pmRenderBadges();
    }
    return;
  }
  var cur = (SC.currentUser && SC.currentUser.emoji) || "\uD83C\uDFAF";
  var list = BADGE_LIST.filter(function(b){ return earned[b.id]; });
  var earnedCount = list.length;   // before the equipped badge is folded in
  // An equipped badge that isn't in the earned set still belongs here, shown as
  // selected, so opening this modal can never quietly drop somebody's avatar.
  if(cur && !list.some(function(b){ return b.icon === cur; })){
    var known = null;
    for(var i=0;i<BADGE_LIST.length;i++){ if(BADGE_LIST[i].icon===cur){ known=BADGE_LIST[i]; break; } }
    list.unshift(known || {id:"_current", icon:cur, name:"Current", rarity:"common"});
  }
  grid.innerHTML = "";
  list.forEach(function(b){
    var cell = document.createElement("button");
    cell.className = "pm-badge" + (b.icon===cur ? " on" : "");
    cell.title = b.name;
    cell.innerHTML = '<div class="badge-icon-wrap ' + b.rarity + '">' + b.icon + '</div>';
    cell.addEventListener("click", function(){
      if(b.icon === cur) return;                 // already equipped
      saveUserEmoji(b.icon);
      var hd = document.getElementById("pm-hd");
      if(hd) hd.innerHTML = b.icon + " " + x((SC.currentUser && SC.currentUser.username) || "");
      _pmRenderBadges();                         // move the selection ring
      toast("Badge updated", "ok");
      draw();                                    // refresh the page behind the
                                                 // modal; draw() writes #root,
                                                 // so the modal itself survives
    });
    grid.appendChild(cell);
  });
  // The avatar always falls back to the starter icon, so the grid is never truly
  // empty — say so explicitly rather than letting one lone cell imply a
  // collection. Shown alongside the current badge, not instead of it.
  if(!earnedCount){
    var note = document.createElement("div");
    note.className = "pm-badge-note";
    note.innerHTML = "No badges earned yet &mdash; they unlock as you play";
    grid.appendChild(note);
  }
}

function showProfileModal() {
  var existing = document.getElementById("profile-modal-overlay");
  if(existing) { existing.remove(); return; }
  var u = SC.currentUser;
  if(!u) return;

  var el = document.createElement("div");
  el.id = "profile-modal-overlay";
  el.className = "auth-modal-overlay";
  el.innerHTML =
    '<div class="auth-modal-box" style="max-width:320px;padding:20px">' +
      '<button class="auth-modal-close" id="pm-close">&#10005;</button>' +
      '<div id="pm-hd" style="font-size:13px;font-weight:900;color:var(--text);margin-bottom:4px">' + (typeof myAvatar==="function"?myAvatar():'<span class="pem">'+(u.emoji||"&#127919;")+'</span>') + " " + x(u.username) + "</div>" +
      '<div style="font-size:11px;font-weight:800;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:16px">Your Account</div>' +
      '<div class="auth-field"><label class="auth-label">Change Username</label>' +
      '<input class="auth-input" id="pm-username-input" type="text" value="' + x(u.username) + '" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="30"></div>' +
      '<div class="auth-err" id="pm-err"></div>' +
      '<button class="auth-btn" id="pm-save" style="margin-bottom:10px">Save Username</button>' +
      '<button class="auth-btn" id="pm-store" style="margin-bottom:10px;background:var(--gold-bg);color:var(--text)">Change your look in the Store &rsaquo;</button>' +
      (isRootMaster(ME()) ? '<button id="pm-prophescore" style="width:100%;padding:10px;border-radius:10px;font-size:13px;font-weight:800;border:2px solid var(--border);cursor:pointer;background:var(--gold-bg);color:var(--gold-dark);font-family:Nunito,sans-serif;box-shadow:3px 3px 0 var(--border);margin-bottom:10px">&#128201; Prophescore</button>' : '') +
      '<button id="pm-signout" style="width:100%;padding:10px;border-radius:10px;font-size:13px;font-weight:800;border:2px solid var(--border);cursor:pointer;background:var(--red-bg);color:var(--red);font-family:Nunito,sans-serif;box-shadow:3px 3px 0 var(--border)">Sign Out</button>' +
    "</div>";
  document.body.appendChild(el);
  _pmRenderBadges();

  el.addEventListener("click", function(e){ if(e.target===el) el.remove(); });
  document.getElementById("pm-close").addEventListener("click", function(){ el.remove(); });

  document.getElementById("pm-store").addEventListener("click", function(ev){ ev.stopPropagation(); el.remove(); scoOpen(); });
  document.getElementById("pm-save").addEventListener("click", function(){
    var newName = (document.getElementById("pm-username-input").value||"").trim();
    var errEl = document.getElementById("pm-err");
    if(!newName || newName.length < 2){ errEl.textContent = "Must be at least 2 characters"; return; }
    errEl.textContent = "";
    var btn = document.getElementById("pm-save");
    var uid = ME();
    if(!uid){ errEl.textContent = "Please sign in again."; return; }
    if(!DB){ errEl.textContent = "No connection"; return; }
    if(btn){ btn.disabled=true; btn.textContent="Saving…"; }
    // Identity is the uid. Rename writes ONLY the display-name field on users/{uid}.
    // No key change, no group migration, no record creation — nothing else references it.
    DB.ref("users/"+uid+"/username").set(newName, function(err){
      if(btn){ btn.disabled=false; btn.textContent="Save Username"; }
      if(err){ errEl.textContent = "Failed to save — check connection"; return; }
      if(SC.currentUser) SC.currentUser.username = newName;
      if(USER_DIR[uid]) USER_DIR[uid].username = newName;
      else USER_DIR[uid] = { username:newName, emoji:(SC.currentUser&&SC.currentUser.emoji)||"🎯" };
      try{ localStorage.setItem("pp_user", newName); }catch(e){}
      el.remove();
      draw();
      toast("Username updated", "ok");
    });
  });

  var _peBtn = document.getElementById("pm-prophescore");
  if(_peBtn) _peBtn.addEventListener("click", function(){
    el.remove();
    if(window.innerWidth<=760&&typeof psOpen==="function"){ psOpen(); } else location.href = PROPHESCORE_URL;
  });

  document.getElementById("pm-signout").addEventListener("click", async function(){
    if(!await scConfirm("Sign out of Scorecery?", {title:"Sign Out", okLabel:"Sign Out"})) return;
    clearSession();
    SC.currentUser = null;
    SC.group = null; SC.isAdmin = false; SC.isMaster = false; SC.groupAdmin = false;
    SC.screen = "home";
    if(AUTH) AUTH.signOut().catch(function(){});
    el.remove();
    draw();
  });
}

// ── Profile screen (the Profile tab; the screen id is still "trophy") ──
function renderTrophyCase() {
  var u = SC.currentUser;
  if(!u) { SC.screen="home"; draw(); return; }

  var em = u.emoji || "🎯";
  var h = topbar(true);
  h += '<div class="main fade-up">';

  // ── profile card: who you are, your Scoins, your record ──
  h += '<div class="me-card" id="trophy-hero"><div class="me-top">';
  h += '<button class="me-av trophy-hero-icon" data-sco-open="1" aria-label="Change your look">'+myAvatar()+'</button>';
  h += '<div class="me-id"><button class="trophy-hero-name" id="tc-edit-name" title="Change your name" aria-label="Change your name">'+ncName(ME(),x(u.username))+'<span class="tc-pencil">&#9998;</span></button>';
  h += '<div class="me-sub"><button id="me-account" class="me-acct">&#9881; Account</button><span>&middot;</span><button class="me-link" data-me-tab="set">Settings</button></div></div>';
  h += '<button class="sco-sq" data-sco-open="1" aria-label="Open the Store"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg><span>Store</span></button>';
  h += '</div><div class="me-tiles">';
  h += '<button class="me-tile sco" data-sco-open="1" id="sco-pill"><b style="font-size:19px">'+SCO_ICON+'<span id="sco-bal" style="font-size:19px;font-weight:900">'+(SCO.bal==null?'&hellip;':scoFmt(SCO.bal))+'</span></b><small>Scoins</small></button>';
  h += '<div class="me-tile"><b class="trophy-stat-val gold" id="tc-wins" style="font-size:19px;margin:0">&mdash;</b><small>Wins</small></div>';
  h += '<div class="me-tile"><b class="trophy-stat-val" id="tc-podiums" style="font-size:19px;margin:0">&mdash;</b><small>Podiums</small></div>';
  h += '<div class="me-tile"><b class="trophy-stat-val blue" id="tc-entered" style="font-size:19px;margin:0">&mdash;</b><small>Entered</small></div>';
  h += '</div><div class="me-rate"><span>Rating</span><div class="bar"><div id="tc-rating-bar" style="height:100%;border-radius:4px;background:linear-gradient(90deg,var(--gold-dark),#fbbf24);width:0%;transition:width .8s ease"></div></div><b id="tc-rating">&mdash;</b></div>';
  h += '<div style="text-align:right"><small id="tc-rating-sub" style="font-size:10.5px;font-weight:700;color:var(--muted)"></small></div>';
  h += '</div>';
  if(SC._meTab==="store") SC._meTab="ov";
  var _mt = SC._meTab || "ov";
  h += '<div class="me-seg" role="tablist">'+[["ov","Overview"],["stats","Stats"],["hist","History"],["troph","Trophies"],["set","Settings"]].map(function(t){
    return '<button class="'+(_mt===t[0]?'on':'')+'" data-me-tab="'+t[0]+'">'+t[1]+'</button>'; }).join('')+'</div>';
  h += '<div class="trophy-section" data-me-sec="ov"><div class="trophy-section-title">Highlights</div><div class="me-adv" id="me-hl"><div class="me-load">Crunching numbers&hellip;</div></div></div>';
  h += '<div class="trophy-section" data-me-sec="ov"><div class="trophy-section-title me-tt">Recent <button class="me-link" data-me-tab="hist">See all &rsaquo;</button></div><div class="me-past" id="me-recent"><div class="me-load">Loading history&hellip;</div></div></div>';
  h += '<div class="trophy-section" data-me-sec="stats"><div class="trophy-section-title">Advanced Stats</div><div class="me-adv" id="me-adv"><div class="me-load">Crunching numbers&hellip;</div></div></div>';
  h += '<div class="trophy-section" data-me-sec="hist"><div class="trophy-section-title">Past Pools</div><div class="me-past" id="me-past"><div class="me-load">Loading history&hellip;</div></div></div>';
  h += '<div class="trophy-section" data-me-sec="set"><div class="me-set">';
  (function(){ var cur=(window.scTheme&&scTheme())||"auto";
    h += '<div class="me-row"><b>Appearance</b><div class="me-theme" role="radiogroup" aria-label="Appearance">'+[["auto","&#9681; Auto"],["light","&#9728;&#65039; Light"],["dark","&#127769; Dark"]].map(function(o){
      return '<button class="'+(cur===o[0]?'on':'')+'" data-theme-set="'+o[0]+'">'+o[1]+'</button>'; }).join('')+'</div></div>'; })();
  (function(){ var cur=(window.scTextSize&&scTextSize())||"";
    h += '<div class="me-row"><b>Text size</b><div class="me-theme" role="radiogroup" aria-label="Text size">'+[["","Normal"],["large","Large"],["xl","Larger"]].map(function(o){
      return '<button class="'+(cur===o[0]?'on':'')+'" data-text-set="'+o[0]+'">'+o[1]+'</button>'; }).join('')+'</div></div>'; })();
  h += '<div class="me-row"><b>Themes, logos &amp; fonts</b><button class="sco-buy" data-sco-open="1">Open Store &rsaquo;</button></div>';
  h += '<div id="me-prefs">'+mePrefsHtml()+'</div>';
  setTimeout(mePrefsLoad,0);
  if(isMasterUid()){
    // Owner tools (background jobs, master password, Home screen games) live in Admin > Site.
    h += '<div class="me-row"><b>Owner tools <span style="font-size:10.5px;font-weight:800;color:var(--muted)">&middot; jobs, master password, games</span></b><button class="sco-buy" data-adm-open="site">Open Admin &rsaquo;</button></div>';
  }
  h += '<div id="me-notify"></div>';
  h += '</div></div>';
  h += '<div class="trophy-section" data-me-sec="troph">';
  h += '<div class="trophy-section-title">By Sport</div>';
  h += '<div id="tc-sports-wrap"><div class="sport-deck-wrap" id="tc-sports-deck-wrap"><div class="sport-deck" id="tc-sports"><div style="text-align:center;padding:20px;color:var(--muted);font-size:11px">Loading...</div></div></div><div class="sport-deck-dots" id="tc-sports-dots"></div></div>';
  h += '</div>';



  h += '</div>';
  render(h);
  scoWatch(); scoPaint();

  // Name is editable from here too — same sheet the header chip opens.
  var _edit = document.getElementById("tc-edit-name");
  if(_edit) _edit.addEventListener("click", function(){ showProfileModal(); });
  document.body.setAttribute("data-me-tab", SC._meTab||"ov");
  var _acct = document.getElementById("me-account");
  if(_acct) _acct.addEventListener("click", function(){ showProfileModal(); });

  // Derived membership, not the stored index — otherwise a user whose index
  // drifted sees "No pool history yet" despite being in groups.
  var _myGroups = _myGroupIds(u);
  if(!DB || !_myGroups.length) {
    var sEl = document.getElementById("tc-sports");
    if(sEl) sEl.innerHTML = '<div class="home-empty" style="margin-bottom:0"><div class="home-empty-icon">🏆</div><div class="home-empty-txt">No pool history yet — join a group to get started!</div></div>';
    ["tc-wins","tc-podiums","tc-entered"].forEach(function(id){ var el=document.getElementById(id); if(el) el.textContent="0"; });
    var wr = document.getElementById("tc-winrate"); if(wr) wr.textContent="0%";
    try{ meExtras({},0,0,0); }catch(_e){}
    return;
  }

  var _uGroupIds = _myGroups;   // already deduped and derived above
  var groupPromises = _uGroupIds.map(function(gid){
    return _fetchGroupLeanCached(gid).catch(function(){ return null; });
  });

  var ukey = ME();   // the current user's records live under their uid, not a name-key

  Promise.all([
    Promise.all(groupPromises),
    DB.ref("users/"+ukey+"/trophies").once("value").then(function(sn){ return sn.val() || {}; }),
    DB.ref("globalSettings/results").once("value").then(function(sn){ return sn.val() || {}; })
  ]).then(function(all){
    var _seenGid = {};
    var groups = all[0].filter(function(g){
      if(!g) return false;
      if(g.id && _seenGid[g.id]) return false; // extra safety net against duplicate group ids
      if(g.id) _seenGid[g.id] = true;
      return true;
    });
    var archivedTrophies = all[1]; // { poolId: { finish, pts, poolName, poolIcon, ts } }
    var globalResults = all[2];

    var totalEntered=0, totalWins=0, totalPodiums=0;
    var sportMap = {};
    var historyEntries = [];
    var livePoolIds = {}; // track which pools we already have live data for
    var liveGroupKeys = {}; // track exact poolId+groupId pairs we already have live data for

    // ── Live group data ──────────────────────────────────────────────────────
    groups.forEach(function(g){
      var pools = groupPools(g);
      var isMember = (g.players||[]).indexOf(ME()) >= 0;
      if(!isMember) return;
      pools.forEach(function(pool){
        var r = (g.data && g.data[pool.id] && g.data[pool.id].results) || null;
        var sid = pool.id;
        var st = poolStatusFor(g, pool.id);   // per-group override wins over global
        var isFinished = st==="complete";
        var isActive = st==="locked"||st==="open";
        livePoolIds[sid] = true; // always track — needed for trophy display
        liveGroupKeys[pool.id+"|"+g.id] = true; // exact group+pool pair, used to avoid skipping other groups' archived trophies

        if(!sportMap[sid]) sportMap[sid]={ pool:pool, wins:0, seconds:0, thirds:0, entries:0, groups:[] };

        // Once this specific group has been archived, its result is final —
        // never recompute it, since the pool TYPE's global status can later be
        // reused/cycled for a completely different, newer tournament.
        var _archivedForThisGroup = null;
        Object.keys(archivedTrophies).forEach(function(k){
          if(_archivedForThisGroup) return;
          var t = archivedTrophies[k];
          if(t.poolId !== pool.id || _prevSeasonTrophy(t, pool.id)) return;
          var tgid = _archiveGroupId(k, t);
          if(tgid === g.id) _archivedForThisGroup = t;
        });
        // Does the live result disagree with what was archived? A stale archive
        // (written before results were uid-keyed) reads "competed" for everyone.
        if(_archivedForThisGroup && r){
          var _liveFinish = resultFinishFor(r, ME());
          var _archFinish = Number(_archivedForThisGroup.finish)||99;
          // Lower is better: 1 beats 2 beats 3 beats 99.
          if(_liveFinish!==null && _liveFinish < _archFinish){
            var _fixPts = _liveFinish===1?4:_liveFinish===2?2:_liveFinish===3?1:0;
            _archivedForThisGroup.finish=_liveFinish;
            _archivedForThisGroup.pts=_fixPts;
            // Persist the correction so it doesn't have to be recomputed.
            Object.keys(archivedTrophies).forEach(function(k){
              var t=archivedTrophies[k];
              if(t!==_archivedForThisGroup) return;
              if(DB) DB.ref("users/"+ukey+"/trophies/"+k).update({finish:_liveFinish, pts:_fixPts});
            });
          }
        }

        if(_archivedForThisGroup){
          var _t = _archivedForThisGroup;
          sportMap[sid].entries++;
          totalEntered++;
          if(_t.finish===1)      { totalWins++; totalPodiums++; sportMap[sid].wins++; }
          else if(_t.finish===2) { totalPodiums++; sportMap[sid].seconds++; }
          else if(_t.finish===3) { totalPodiums++; sportMap[sid].thirds++; }
          sportMap[sid].groups.push({ name:_t.groupName||g.name, tournament:_t.poolName||pool.name, finish:_t.finish, pts:_t.pts||0, year:_t.year||new Date().getFullYear(), archived:true, pid:pool.id, gid:g.id });
          return;
        }

        // Count as entered if: finished, active, OR has an archived trophy (cycled back to coming-soon)
        var hasArchivedTrophy = Object.keys(archivedTrophies).some(function(k){
          var tk = archivedTrophies[k];
          if(tk.poolId !== pool.id || _prevSeasonTrophy(tk, pool.id)) return false;
          var tgid = _archiveGroupId(k, tk);
          return !tgid || tgid === g.id; // legacy records with no parseable group id are matched loosely
        });
        if(!isFinished && !isActive && !hasArchivedTrophy) return;
        sportMap[sid].entries++;
        totalEntered++;

        // If pool cycled back to coming-soon but has a trophy, use the archived result
        var finish=null, pts=0;
        if(!isFinished && hasArchivedTrophy && !r){
          // Get finish from archived trophy — only the record for THIS group
          Object.keys(archivedTrophies).forEach(function(k){
            var t = archivedTrophies[k];
            if(t.poolId!==pool.id || _prevSeasonTrophy(t, pool.id)) return;
            var tgid = _archiveGroupId(k, t);
            if(tgid && tgid !== g.id) return;
            if(t.finish===1){ finish=1; pts=4; totalWins++; totalPodiums++; sportMap[sid].wins++; }
            else if(t.finish===2){ finish=2; pts=2; totalPodiums++; sportMap[sid].seconds++; }
            else if(t.finish===3){ finish=3; pts=1; totalPodiums++; sportMap[sid].thirds++; }
            else finish=Number(t.finish)||99;
          });
        } else if(r && resultFinishFor(r, ME())!==null) {
          // Ties preserved: two players tied for 2nd BOTH get a silver. Works for
          // uid-keyed results and older name-keyed ones alike.
          var _rk = resultFinishFor(r, ME());
          if(_rk===1)      { finish=1; pts=4; totalWins++; totalPodiums++; sportMap[sid].wins++; }
          else if(_rk===2) { finish=2; pts=2; totalPodiums++; sportMap[sid].seconds++; }
          else if(_rk===3) { finish=3; pts=1; totalPodiums++; sportMap[sid].thirds++; }
          else             { finish=resultPlaceFor(r, ME())||_meScoreRank(g, pool)||99; }
        } else if(isFinished) {
          // Fallback: compute from live group scores
          var _dataKey = pool.id; if(pool.id==="cws"&&g.data&&g.data["cws2026"]) _dataKey="cws2026";
          var poolData2 = (g.data&&g.data[_dataKey])||null;
          // Prefer pre-computed playerTotals (written by usopen/salary pool admin actions)
          var playerTotals2 = poolData2 ? (poolData2.playerTotals||null) : null;
          var poolScores2 = poolData2 ? (poolData2.scores||poolData2.playerscores||null) : null;
          if(playerTotals2 || poolScores2){
            // Golf totals are lower-better even though the library flags these pools
            // "higher-better" (calcStandings inverts with 100-total; this path did not,
            // so it was ranking the worst score first).
            var lowerBetter = poolIsGolf(pool) || pool.scoringDirection === "lower-better";

            function salaryTotal(playerKey){
              // Use pre-computed totals if available
              if(playerTotals2) return Number(playerTotals2[playerKey])||0;
              // Flat scores map
              if(typeof poolScores2[playerKey] === 'number') return Number(poolScores2[playerKey])||0;
              // Golfer-keyed: compute from picks + golfer scores
              var poolPicks2 = poolData2 ? (poolData2.picks||{}) : {};
              var picksEntry = poolPicks2[playerKey];
              var pickedGolfers = picksEntry ? (picksEntry.picks||picksEntry||[]) : [];
              if(!Array.isArray(pickedGolfers)) pickedGolfers = [];
              var total = 0;
              pickedGolfers.forEach(function(gname){
                var gkey = String(gname||"").toLowerCase().replace(/[^a-z0-9]/g,"");
                var gs = poolScores2[gkey];
                if(!gs||gs.cut) return;
                if(gs.score!==null&&gs.score!==undefined) total+=Number(gs.score)||0;
              });
              return total;
            }

            var sorted2 = (g.players||[]).slice().sort(function(a,b){
              var ak=a.toLowerCase().replace(/[^a-z0-9_]/g,""), bk=b.toLowerCase().replace(/[^a-z0-9_]/g,"");
              var av=salaryTotal(ak), bv=salaryTotal(bk);
              var diff = bv - av;
              return lowerBetter ? -diff : diff;
            });
            var myIdx2 = sorted2.indexOf(ME());
            if(myIdx2 >= 0){
              // Competition rank: 1 + the number of players strictly ahead of me.
              var _myKey2 = ME();
              var _myVal2 = salaryTotal(_myKey2);
              var _ahead2 = 0;
              (g.players||[]).forEach(function(op){
                if(op===ME()) return;
                var _ov = salaryTotal(op);
                if(lowerBetter ? (_ov < _myVal2) : (_ov > _myVal2)) _ahead2++;
              });
              var _myRank2 = _ahead2 + 1;
              if(_myRank2===1)      { finish=1; pts=4; totalWins++; totalPodiums++; sportMap[sid].wins++; }
              else if(_myRank2===2) { finish=2; pts=2; totalPodiums++; sportMap[sid].seconds++; }
              else if(_myRank2===3) { finish=3; pts=1; totalPodiums++; sportMap[sid].thirds++; }
              else                  { finish=_myRank2; }
            }
          }
        }

        // Determine display state
        if(!isFinished && hasArchivedTrophy && !r){
          // Pool cycled back to coming-soon — use archived trophy for history display
          Object.keys(archivedTrophies).forEach(function(k){
            var t = archivedTrophies[k];
            if(t.poolId!==pool.id || _prevSeasonTrophy(t, pool.id)) return;
            var tgid = _archiveGroupId(k, t);
            if(tgid && tgid !== g.id) return;
            sportMap[sid].groups.push({
              name: t.groupName||g.name,
              tournament: t.poolName||pool.name,
              finish: t.finish||null,
              field: t.field||null,
              pts: t.pts||0,
              year: t.year||new Date().getFullYear(),
              archived: true, pid: pool.id, gid: tgid||g.id
            });
          });
        } else if(isFinished){
          var _gTour = (g.data && g.data[pool.id] && g.data[pool.id].tournamentName) || null;
          sportMap[sid].groups.push({ name:g.name, tournament:((r&&r.tournamentName)||_gTour||pool.name), finish:finish, field:(g.players||[]).length, pts:pts, year:new Date().getFullYear(), pid:pool.id, gid:g.id });
          // Permanently write to trophies
          var archiveKey = pool.id + "_" + new Date().getFullYear() + "_" + g.id;
          var _displayName = (r && r.tournamentName) || _gTour || pool.name;
          var snap = { poolId:pool.id, poolName:_displayName, poolIcon:pool.icon,
            poolSport:(pool.sport||pool.name), poolSportIcon:(pool.sportIcon||pool.icon),
            finish:finish, field:(g.players||[]).length, pts:pts, groupName:g.name, groupId:g.id, year:new Date().getFullYear(), ts:Date.now() };
          DB.ref("users/"+ukey+"/trophies/"+archiveKey).set(snap);
          if(finish===1){
            writeActivityEvent(g.id, {
              type:"pool_finalized", actor:u.username,
              text:"<strong>"+x(u.username)+"</strong> won the "+x(pool.shortName||pool.name)+" pool",
              icon:"🏆", poolId:pool.id, poolName:pool.shortName||pool.name
            });
          }
        } else if(isActive){
          sportMap[sid].groups.push({ name:g.name, finish:null, pts:0, active:true });
          sportMap[sid].hasActive = true;
          sportMap[sid].activeStatus = st; // "locked" or "open"
        } else {
          // coming-soon — track but don't count
          if(!sportMap[sid].groups.length){
            sportMap[sid].hasComingSoon = true;
            sportMap[sid].activeStatus = st;
          }
        }
      });
    });

    // Resolve which specific group a trophy record belongs to (new records store
    // groupId directly; legacy records parse it back out of the archive key,
    // which is always formatted poolId_year_groupId).
    // A trophy written before the pool's last "New season" is an earlier season's.
    function _prevSeasonTrophy(t, pid){
      var ra = Number(((SC._poolDates||{})[pid]||{}).rolledAt)||0;
      return !!ra && (Number(t && t.ts)||0) < ra;
    }
    function _archiveGroupId(archiveKey, t){
      if(t.groupId) return t.groupId;
      var m = archiveKey.match(/^.*_\d{4}_(.+)$/);
      return m ? m[1] : null;
    }

    // ── Remove trophies for pools that are no longer complete ──────────────
    // Only remove if admin explicitly set pool back to open or locked (undoing a final)
    // Do NOT remove when pool cycles to coming-soon after completing — that's the natural cycle
    // Only touches a trophy if ITS SPECIFIC group is still live (not just any group
    // sharing the same pool type) — otherwise a new tournament cycling the same pool
    // type would wrongly wipe out an older, unrelated group's finished result.
    var _gById = {};
    groups.forEach(function(g){ if(g && g.id) _gById[g.id] = g; });
    Object.keys(archivedTrophies).forEach(function(archiveKey){
      var t = archivedTrophies[archiveKey];
      var poolId = t.poolId;
      if(!poolId || _prevSeasonTrophy(t, poolId)) return;   // an earlier season's trophy is never purged
      var gid = _archiveGroupId(archiveKey, t);
      // Must use the per-group status. Using the global one meant a recurring pool
      // (pgatour) left globally "open" would purge every trophy the moment a group
      // finalized — the trophy would be written and immediately deleted.
      var currentStatus = poolStatusFor(_gById[gid], poolId);
      // Only purge if explicitly rolled back to open or locked — not coming-soon
      if(gid && liveGroupKeys[poolId+"|"+gid] && (currentStatus === "open" || currentStatus === "locked")){
        DB.ref("users/"+ukey+"/trophies/"+archiveKey).remove();
        delete archivedTrophies[archiveKey];
      }
    });

    // ── Archived trophies for deleted groups ─────────────────────────────────
    // (or for groups that are simply no longer live/joined by this user)
    Object.keys(archivedTrophies).forEach(function(archiveKey){
      // archiveKey is poolId_year_groupId (e.g. "pgatour_2026_abc123") or legacy poolId
      var t = archivedTrophies[archiveKey];
      var poolId = t.poolId || archiveKey.replace(/_\d{4}.*$/, "");
      var gid = _archiveGroupId(archiveKey, t);
      // Skip only if THIS exact group+pool pair was already rendered by the live loop —
      // a different live group of the same pool type must not hide this trophy.
      if(gid && liveGroupKeys[poolId+"|"+gid] && !_prevSeasonTrophy(t, poolId)) return;
      var pool = poolById(poolId);
      if(!pool) {
        pool = { id:poolId, name:t.poolName||poolId, icon:t.poolIcon||"🏆", bg:"linear-gradient(135deg,#334155,#475569)", desc:"", dates:"" };
      }
      totalEntered++;
      if(!sportMap[poolId]) sportMap[poolId] = { pool:pool, wins:0, seconds:0, thirds:0, entries:0, groups:[] };
      sportMap[poolId].entries++;
      if(t.finish===1)      { totalWins++; totalPodiums++; sportMap[poolId].wins++; }
      else if(t.finish===2) { totalPodiums++; sportMap[poolId].seconds++; }
      else if(t.finish===3) { totalPodiums++; sportMap[poolId].thirds++; }
      var gName = t.groupName || "";
      sportMap[poolId].groups.push({ name:gName, tournament:t.poolName||pool.name, finish:t.finish, pts:t.pts||0, year:t.year, pid:poolId, gid:gid });
      historyEntries.push({ pool:pool, group:gName, finish:t.finish, pts:t.pts||0, year:t.year, ts:t.ts });
    });

      var winRate = totalEntered>0 ? Math.round(totalWins/totalEntered*100) : 0;
      ["tc-wins","tc-podiums","tc-entered"].forEach(function(id, idx){
        var el = document.getElementById(id);
        if(!el) return;
        el.textContent = [totalWins, totalPodiums, totalEntered][idx];
      });

      // ── Scorecery Rating — combined power across all pools ────────────────
      // Uses the SAME totals as the stat cards above (totalWins/totalPodiums/
      // totalEntered) so the rating can never disagree with what's displayed.
      var _crW=totalWins, _crE=totalEntered;
      var _crS=0, _crT=0, _crPools=0, _crSports={};
      Object.keys(sportMap).forEach(function(sid){
        var s=sportMap[sid];
        if(!s.entries) return;
        _crS += s.seconds||0;
        _crT += s.thirds||0;
        _crPools++;
        _crSports[(s.pool&&s.pool.sport)||sid]=true;
      });
      var _scRating=0;
      if(_crE>0){
        // Career total using same weights as pool power but over all entries
        var _careerRaw=(_crW*500)+(_crS*175)+(_crT*75)+(_crE-_crW-_crS-_crT)*20;
        if(_crE>=3&&_crW/_crE>=0.4) _careerRaw+=75;
        // Breadth: +50 per sport beyond first (max +200)
        var _sportCount=Object.keys(_crSports).length;
        var _breadth=Math.min(200,(_sportCount-1)*50);
        // Longevity: +5 per entry (max +50)
        var _longevity=Math.min(50,_crE*5);
        _scRating=Math.min(999,Math.round((_careerRaw+_breadth+_longevity)/3.5));
      }
      (function(){
        var rEl=document.getElementById("tc-rating");
        var rBar=document.getElementById("tc-rating-bar");
        var rSub=document.getElementById("tc-rating-sub");
        if(rEl) rEl.textContent=_scRating>0?_scRating:"—";
        if(rBar) setTimeout(function(){ rBar.style.width=(_scRating/999*100)+"%"; },100);
        if(rSub){
          var tier=_scRating>=950?"Shaman":_scRating>=850?"Scorecerer":_scRating>=700?"Conjurer":_scRating>=500?"Spellbound":_scRating>=300?"Apprentice":"Candlelight";
          var _sc2=Object.keys(_crSports).length;
          rSub.textContent=_crPools>0?tier+" · "+_crPools+" pool"+(_crPools!==1?"s":"")+" · "+_sc2+" sport"+(_sc2!==1?"s":""):"Compete to earn a rating";
        }
      })();

      // ── Check and render badges ──────────────────────────────────────────
      var _badgeCtx = {
        totalWins: totalWins,
        totalPodiums: totalPodiums,
        totalEntered: totalEntered,
        scRating: _scRating,
        sportMap: sportMap,
        livePoolIds: livePoolIds,
        ukey: ukey
      };
      checkAndRenderBadges(_badgeCtx);
      writeCareerStats(_badgeCtx);
      try{ meExtras(sportMap, totalWins, totalPodiums, totalEntered); }catch(_e){}

      // ── Group pools by sport category ────────────────────────────────────────
      var sportIds = Object.keys(sportMap);
      // Only finished pools (no active flag)
      sportIds = sportIds.filter(function(sid){ return sportMap[sid].entries>0; });
      sportIds.sort(function(a,b){
        var sa=sportMap[a],sb=sportMap[b];
        // Finished pools first, then active
        var aFinished=!sa.hasActive&&!sa.hasComingSoon, bFinished=!sb.hasActive&&!sb.hasComingSoon;
        if(aFinished!==bFinished) return bFinished?1:-1;
        if(sb.wins!==sa.wins) return sb.wins-sa.wins;
        if((sb.seconds+sb.thirds)!==(sa.seconds+sa.thirds)) return (sb.seconds+sb.thirds)-(sa.seconds+sa.thirds);
        return sa.pool.name.localeCompare(sb.pool.name);
      });

      // Group by sport
      var sportGroups={}, sportOrder=[];
      sportIds.forEach(function(sid){
        var pool=sportMap[sid].pool;
        var spt=(pool.sport)||pool.name;
        var sIcon=(pool.sportIcon)||pool.icon;
        if(!sportGroups[spt]){ sportGroups[spt]={icon:sIcon,label:spt,pools:[]}; sportOrder.push(spt); }
        sportGroups[spt].pools.push(sid);
      });

      var deckEl=document.getElementById("tc-sports");
      var dotsEl=document.getElementById("tc-sports-dots");
      if(deckEl){
        if(!sportOrder.length){
          deckEl.innerHTML='<div class="home-empty" style="margin-bottom:0;min-width:100%"><div class="home-empty-icon">🏆</div><div class="home-empty-txt">No completed pools yet</div></div>';
          if(dotsEl) dotsEl.innerHTML="";
        } else {
          var deckHtml="";
          sportOrder.forEach(function(spt,si){
            var sg=sportGroups[spt];
            deckHtml+='<div class="sport-deck-card">';
            deckHtml+='<div class="sport-card-nav">';
            deckHtml+='<span class="sport-card-nav-title">'+sg.icon+' '+x(sg.label)+'</span>';
            deckHtml+='<span class="sport-card-nav-count">'+(si+1)+' / '+sportOrder.length+'</span>';
            deckHtml+='</div>';
            // Build combined card for all pools in this sport group
            var _allActive=[], _allFinished=[], _bestBadge=null, _bestBadgeCls="badge-none";
            var _totalEntries=0, _totalWins=0, _totalSeconds=0, _totalThirds=0, _totalPower=0, _totalFinCount=0;
            var _anyActive=false; var _firstPool=sportMap[sg.pools[0]].pool;
            sg.pools.forEach(function(sid){
              var s=sportMap[sid], pool=s.pool;
              var _hasCompleted=s.groups.some(function(ge){return !ge.active&&ge.finish!==undefined;});
              var _isActive=(s.hasActive||s.hasComingSoon)&&!_hasCompleted;
              if(_isActive) _anyActive=true;
              s.groups.forEach(function(ge){
                if(ge.active) _allActive.push({ge:ge,s:s,pool:pool});
                else _allFinished.push({ge:ge,s:s,pool:pool});
              });
              _totalEntries+=s.entries;
              _totalWins+=s.wins; _totalSeconds+=s.seconds; _totalThirds+=s.thirds;
              var _fc=s.groups.filter(function(ge){return !ge.active;}).length;
              _totalFinCount+=_fc;
              var _raw=(s.wins*500)+(s.seconds*175)+(s.thirds*75)+(_fc-s.wins-s.seconds-s.thirds)*20;
              if(_fc>=3&&s.wins/_fc>=0.4) _raw+=75;
              _totalPower+=Math.max(10,Math.min(999,Math.round(_raw/1.1)));
            });
            var _avgPower=sg.pools.length?Math.round(_totalPower/sg.pools.length):0;
            var _record=[];
            if(_totalWins) _record.push(_totalWins+"W");
            if(_totalSeconds) _record.push(_totalSeconds+" 2nd");
            if(_totalThirds) _record.push(_totalThirds+" 3rd");
            var _recordStr=_anyActive?"In progress":_record.length?_record.join(" · "):"No podiums";
            var _bf=_anyActive?null:(_totalWins>0?1:_totalSeconds>0?2:_totalThirds>0?3:_totalEntries>0?99:null);
            // Best active status across all pools
            var _activeStatus=null;
            sg.pools.forEach(function(sid){ var s=sportMap[sid]; if(s.hasActive&&(s.activeStatus==="locked"||!_activeStatus)) _activeStatus=s.activeStatus; });
            var _stLbl=_activeStatus==="locked"?"Live":_activeStatus==="open"?"Open":"Soon";
            var _badgeCls=_anyActive?"badge-played":_bf===1?"badge-gold":_bf===2?"badge-silver":_bf===3?"badge-bronze":_bf===99?"badge-played":"badge-none";
            var _badgeTxt=_anyActive?_stLbl:_bf===1?"Won":_bf===2?"2nd":_bf===3?"3rd":_bf===99?"Competed":"—";
            var _dispCount=_anyActive?_totalEntries:_totalFinCount;

            deckHtml+='<div class="sport-card">';
            deckHtml+='<div class="sport-card-head">';
            deckHtml+='<div class="sport-icon" style="background:'+_firstPool.bg+'">'+_firstPool.icon+'</div>';
            deckHtml+='<div class="sport-info">';
            deckHtml+='<div class="sport-name">'+x(_firstPool.sport||_firstPool.name)+'</div>';
            deckHtml+='<div class="sport-meta">'+_dispCount+' group'+(_dispCount!==1?'s':'')+' entered · '+_recordStr+'</div>';
            if(!_anyActive&&_totalFinCount>0){
              deckHtml+='<div style="display:flex;align-items:center;justify-content:space-between;margin:4px 0 2px">';
              deckHtml+='<div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em">Power</div>';
              deckHtml+='<div style="font-size:12px;font-weight:900;color:var(--gold-dark)">'+_avgPower+'<span style="font-size:11px;font-weight:700;color:var(--muted)"> / 1000</span></div>';
              deckHtml+='</div>';
              deckHtml+='<div class="winrate-bar"><div class="winrate-fill" style="width:'+(_avgPower/10)+'%"></div></div>';
            }
            deckHtml+='</div>';
            deckHtml+='<span class="sport-badge '+_badgeCls+'">'+_badgeTxt+'</span>';
            deckHtml+='</div>';

            // Active rows
            if(_allActive.length){
              deckHtml+='<div style="border-top:1px solid var(--border2)">';
              _allActive.forEach(function(item){
                var _stLbl2=item.s.activeStatus==="locked"?"Live":item.s.activeStatus==="open"?"Open":"Soon";
                var _stCol=item.s.activeStatus==="locked"?"var(--red2)":item.s.activeStatus==="open"?"var(--green)":"var(--muted)";
                deckHtml+='<div style="display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid var(--border2)">';
                deckHtml+='<div style="font-size:15px;flex-shrink:0">⏳</div>';
                deckHtml+='<div style="flex:1;font-size:11px;font-weight:700;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+x(item.ge.name||'—')+'</div>';
                deckHtml+='<div style="font-size:11px;font-weight:900;color:'+_stCol+'">'+_stLbl2+'</div>';
                deckHtml+='</div>';
              });
              deckHtml+='</div>';
            }

            // Finished history rows
            if(_allFinished.length){
              deckHtml+='<div style="border-top:1px solid var(--border2)">';
              _allFinished.forEach(function(item){
                var ge=item.ge, pool=item.pool;
                var finColor=ge.finish===1?"var(--gold-dark)":ge.finish===2?"#666":ge.finish===3?"#b45309":"var(--blue)";
                var finTxt=ge.finish===1?"1st":ge.finish===2?"2nd":ge.finish===3?"3rd":(ge.finish&&ge.finish<99?_ordSuffix(ge.finish)+(ge.field?" of "+ge.field:""):ge.finish===99?"Competed":"—");
                var yearStr=ge.year?String(ge.year):"";
                // Show the actual event ("The Open Championship"), not the generic
                // library name ("PGA Tour") — recurring pools reuse one pool id.
                var _tour = ge.tournament || pool.name;
                var _meta=[x(ge.name||'—'),x(_tour),yearStr].filter(Boolean).join(' · ');
                var _pastAttr=_pastLink(ge.pid||pool.id, ge.gid, ge.year);
                deckHtml+='<div'+_pastAttr+' style="display:flex;align-items:center;gap:10px;padding:8px 14px;border-bottom:1px solid var(--border2)'+(_pastAttr?';cursor:pointer':'')+'">';
                deckHtml+='<div style="font-size:11px;font-weight:900;color:'+finColor+';flex-shrink:0;width:48px">'+finTxt+'</div>';
                deckHtml+='<div style="flex:1;font-size:11px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+_meta+'</div>';
                if(_pastAttr) deckHtml+='<div style="font-size:14px;color:var(--muted);flex-shrink:0">&rsaquo;</div>';
                deckHtml+='</div>';
              });
              deckHtml+='</div>';
            }
            deckHtml+='</div>'; // sport-card
            deckHtml+='</div>'; // sport-deck-card
          });
          deckEl.innerHTML=deckHtml;

          // Dots
          if(dotsEl){
            var dh="";
            sportOrder.forEach(function(_,di){ dh+='<div class="sport-deck-dot'+(di===0?" active":"")+'" data-dot="'+di+'"></div>'; });
            dotsEl.innerHTML=dh;
          }

          // Swipe logic
          (function(){
            var wrap=document.getElementById("tc-sports-deck-wrap");
            var deck=document.getElementById("tc-sports");
            if(!wrap||!deck)return;
            var total=sportOrder.length, cur=0;
            function goTo(i){
              cur=Math.max(0,Math.min(total-1,i));
              deck.style.transform="translateX(-"+cur+"00%)";
              var dots=document.querySelectorAll("#tc-sports-dots .sport-deck-dot");
              for(var di=0;di<dots.length;di++) dots[di].classList.toggle("active",di===cur);
            }
            // Touch swipe
            var tx=0,ty=0;
            wrap.addEventListener("touchstart",function(e){ tx=e.touches[0].clientX; ty=e.touches[0].clientY; },{passive:true});
            wrap.addEventListener("touchend",function(e){
              var dx=e.changedTouches[0].clientX-tx;
              var dy=e.changedTouches[0].clientY-ty;
              if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>40){
                goTo(dx<0?cur+1:cur-1);
              }
            },{passive:true});
            // Dot clicks
            if(dotsEl) dotsEl.addEventListener("click",function(e){
              var d=e.target.closest("[data-dot]");
              if(d) goTo(parseInt(d.getAttribute("data-dot")));
            });
          })();
        }
      }

      
    });
}

/* Notifications: the Profile tab switch. Saves this phone's push address to the player's
   account (users/<uid>/push) and their choices (users/<uid>/notify). The GitHub Action
   sender reads both. iPhone only allows this from the Home Screen app, after a tap. */
(function(){
  var VAPID="BOks9x5wlUx-YqORpnc50RAKgz-VNcZejXv42CB3W5UcPUKoXA99lW0Cq1iyv7L97GyqJLtOHl6A4TZ80AKDnQ0";
  var PREFS=[["lock","&#9200; Picks closing &amp; game-day reminders"],["slate","&#127944; New games &amp; slates"],["results","&#9989; Results, recaps &amp; your rank"],["standings","&#127942; Pool winners &amp; podiums"],["pools","&#127381; Pools opening &amp; locking"]];
  var S={sub:null, checked:false, prefs:null, busy:false, err:""};
  function uid(){ try{ return ME(); }catch(e){ return null; } }
  function standalone(){ return (window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true; }
  function isIOS(){ var u=navigator.userAgent||""; return /iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1); }
  function supported(){ return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function key8(b){ var s=atob(b.replace(/-/g,"+").replace(/_/g,"/")), a=new Uint8Array(s.length); for(var i=0;i<s.length;i++) a[i]=s.charCodeAt(i); return a; }
  function subId(ep){ var h=0; for(var i=0;i<ep.length;i++){ h=((h<<5)-h+ep.charCodeAt(i))|0; } return "s"+(h>>>0).toString(36)+ep.length.toString(36); }
  function state(){
    if(isIOS()&&!standalone()) return "install";
    if(!supported()) return "unsupported";
    if(Notification.permission==="denied") return "denied";
    if(Notification.permission==="granted"&&S.sub) return "on";
    return "off";
  }
  function save(sub){
    var u=uid(); if(!u||!DB||!sub) return Promise.resolve();
    var j=sub.toJSON?sub.toJSON():sub;
    return DB.ref("users/"+u+"/push/"+subId(j.endpoint)).set({endpoint:j.endpoint, keys:j.keys||{}, ua:(navigator.userAgent||"").slice(0,140), at:Date.now()});
  }
  function check(){
    if(S.checked||!supported()) return; S.checked=true;
    navigator.serviceWorker.getRegistration().then(function(reg){ return reg&&reg.pushManager.getSubscription(); }).then(function(sub){
      S.sub=sub||null; if(sub&&Notification.permission==="granted") save(sub).catch(function(){}); paint(true);
    }).catch(function(){});
    var u=uid(); if(u&&DB) DB.ref("users/"+u+"/notify").once("value").then(function(sn){ S.prefs=sn.val()||{}; paint(true); }).catch(function(){});
  }
  function enable(){
    if(S.busy) return; S.busy=true; S.err=""; paint(true);
    // The permission request must come straight from the tap (iPhone rule).
    Notification.requestPermission().then(function(p){
      if(p!=="granted") throw new Error(p==="denied"?"denied":"dismissed");
      return navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(function(){ return navigator.serviceWorker.ready; });
    }).then(function(reg){
      return reg.pushManager.getSubscription().then(function(s){ return s||reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key8(VAPID)}); });
    }).then(function(sub){ S.sub=sub; return save(sub); }).then(function(){
      S.busy=false; try{ toast("&#128276; Notifications on","ok"); }catch(_){} paint(true);
    }).catch(function(e){ S.busy=false; S.err=(e&&e.message)==="dismissed"?"":"Couldn’t turn on notifications"+((e&&e.message)==="denied"?"":" — try again"); paint(true); });
  }
  function disable(){
    var sub=S.sub, u=uid(); S.sub=null; paint(true);
    if(sub){ var j=sub.toJSON(); if(u&&DB) DB.ref("users/"+u+"/push/"+subId(j.endpoint)).remove().catch(function(){}); sub.unsubscribe().catch(function(){}); }
  }
  var IC={
    bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    lock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M5 3 2 6M22 6l-3-3"/>',
    slate:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8 14h3M8 17h6"/>',
    results:'<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
    standings:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    pools:'<path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 8.7l5.4-.8z"/>',
    psedge:'<path d="M4 19h16"/><path d="M5 15l4-5 4 3 6-7"/><path d="M15 6h4v4"/>',
    games:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
  };
  function svg(k,sz){ return '<svg width="'+(sz||17)+'" height="'+(sz||17)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+IC[k]+'</svg>'; }
  var ROWS=[
    ["lock","Picks closing","2 hours before lock, plus game-day reminders"],
    ["slate","New games","When a new week, round or matchweek is loaded"],
    ["results","Results & recaps","Your record, rank moves and bowl-day recaps"],
    ["games","Game results","How your picks did as each set of games goes final, and moving into the top 3"],
    ["standings","Winners & podiums","When a pool crowns its champion"],
    ["pools","Pools opening","When event pools open, and on lock day"],
    ["psedge","Prophescore edges","Large model edges, a few hours before kickoff"]
  ];
  function prefOn(p,k){ return k==="psedge"?p[k]===true:p[k]!==false; }   // Prophescore alerts are opt-in
  function card(){
    var st=state(), h='<div class="nt-card">';
    var sub=st==="on"?'<span class="nt-dot"></span>On for this phone':st==="denied"?'Blocked in Settings':st==="install"?'Needs the Scorecery app':st==="off"?'Off':'Not available here';
    h+='<div class="nt-head"><span class="nt-bell'+(st==="on"?'':' off')+'">'+svg("bell",18)+'</span><div class="nt-ht"><b>Notifications</b><div class="nt-st">'+sub+'</div></div>';
    if(st==="on") h+='<button class="nt-link" data-nt="off">Turn off</button>';
    h+='</div>';
    if(st==="on"){
      var p=S.prefs||{};
      ROWS.forEach(function(r){ var on=prefOn(p,r[0]);
        h+='<button class="nt-row'+(on?' on':'')+'" data-nt-pref="'+r[0]+'" role="switch" aria-checked="'+on+'"><span class="nt-ic">'+svg(r[0])+'</span><span class="nt-tx"><b>'+r[1]+'</b><span>'+r[2]+'</span></span><span class="nt-sw"></span></button>'; });
    } else {
      h+='<div class="nt-body">';
      if(st==="off"||st==="install"){
        h+='<p>Never miss a lock. Get a heads-up before picks close, when new games drop, and when you win.</p>';
        h+='<div class="nt-chips">'+[["lock","Lock reminders"],["slate","New games"],["results","Your rank"],["standings","Winners"]].map(function(c){ return '<span class="nt-chip">'+svg(c[0],13)+c[1]+'</span>'; }).join('')+'</div>';
        if(st==="off") h+='<button class="nt-cta" data-nt="on"'+(S.busy?' disabled':'')+'>'+svg("bell",16)+(S.busy?'Turning on…':'Turn on notifications')+'</button>';
        else h+='<p style="margin-top:-2px">On iPhone, notifications work from the Scorecery app on your Home Screen.</p><button class="nt-cta" data-nt="install">Add Scorecery to Home Screen</button>';
      } else if(st==="denied") h+='<p>Notifications are blocked for Scorecery. Turn them on in <b>Settings → Notifications → Scorecery</b>, then come back.</p>';
      else h+='<p>This browser can’t receive notifications.</p>';
      if(S.err) h+='<div class="nt-err">'+S.err+'</div>';
      h+='</div>';
    }
    return h+'</div>';
  }
  function paint(force){
    var box=document.getElementById("me-notify"); if(!box) return;
    check();
    var v=card(); if(force||box.__v!==v){ box.__v=v; box.innerHTML=v; }
  }
  document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target.closest("[data-nt],[data-nt-pref]"):null; if(!t) return;
    var a=t.getAttribute("data-nt");
    if(a==="on") return enable();
    if(a==="off") return disable();
    if(a==="install"){ if(window.scInstallSheet) scInstallSheet(); return; }
    var k=t.getAttribute("data-nt-pref"); if(!k) return;
    if(!S.prefs) S.prefs={};
    var on=!prefOn(S.prefs,k); S.prefs[k]=on?true:false;
    var u=uid(); if(u&&DB) DB.ref("users/"+u+"/notify/"+k).set(k==="psedge"?(on?true:null):(on?null:false)).catch(function(){});
    paint(true);
  });
  window.scPushPaint=paint;
  setInterval(function(){ paint(false); },1000);
})();


// ── Look, logos and team colors: one setting for the whole site ──
// Saved on the player's account (users/<uid>/logoEra, fanTeam, fanTeamNfl), which the
// college pools, Bowl Season, CFB Picks, Top 25 and the NFL pool all read. The pools'
// own profile sheets point here instead of keeping their own copies.
var ME_CFB_TEAMS={"Air Force":"#00308f","Akron":"#002147","Alabama":"#9e1b32","App State":"#ffcc00","Arizona":"#ab0520","Arizona State":"#990033","Arkansas":"#9d2235","Arkansas State":"#cc092f","Army":"#d3bc8d","Auburn":"#0c2340","Ball State":"#ba0c2f","Baylor":"#003015","Boise State":"#09347a","Boston College":"#910039","Bowling Green":"#4f2c1d","Buffalo":"#005bbb","BYU":"#002255","California":"#041e42","Fresno State":"#c41230","UCLA":"#0072ce","UCF":"#ba9b37","Central Michigan":"#6a0032","Charlotte":"#046a38","Cincinnati":"#e00122","Clemson":"#f56600","Colorado":"#cfb87c","Colorado State":"#1e4d2b","UConn":"#000e2f","Duke":"#001a57","Eastern Michigan":"#006633","East Carolina":"#592a8a","FIU":"#081e3f","Florida":"#0021a5","Florida Atlantic":"#003366","Florida State":"#782f40","Georgia":"#da291c","Georgia Southern":"#011e41","Georgia State":"#0039a6","Georgia Tech":"#c59353","Hawaii":"#024731","Houston":"#c92839","Idaho":"#9f9d9d","Illinois":"#e04e39","Indiana":"#990000","Iowa":"#ffe100","Iowa State":"#a6192e","Kansas":"#0051ba","Kansas State":"#512888","Kent State":"#002664","Kentucky":"#0033a0","LSU":"#582c83","Louisiana Tech":"#003087","Louisiana":"#ce181e","Louisiana-Monroe":"#800029","Louisville":"#ad0000","Marshall":"#006140","Maryland":"#c8102e","UMass":"#881c1c","Memphis":"#0d3182","Miami":"#005030","Miami (OH)":"#b61e2e","Michigan":"#00274c","Michigan State":"#18453b","Middle Tennessee":"#0066cc","Minnesota":"#7a0019","Ole Miss":"#00205b","Mississippi State":"#660000","Missouri":"#f1b82d","Navy":"#00205b","Nebraska":"#e41c38","Nevada":"#003366","UNLV":"#b10202","New Mexico":"#b71234","New Mexico State":"#8c0b42","North Carolina":"#7bafd4","NC State":"#cc0000","North Texas":"#00853e","Northern Illinois":"#ba0c2f","Northwestern":"#4e2a84","Notre Dame":"#0c2340","Ohio":"#00694e","Ohio State":"#bb0000","Oklahoma":"#841617","Oklahoma State":"#ff7300","Old Dominion":"#05344c","Oregon":"#154733","Oregon State":"#c34500","Penn State":"#041e42","Pittsburgh":"#1c2957","Purdue":"#ceb888","Rice":"#002469","Rutgers":"#d21034","San Diego State":"#c41230","San Jose State":"#0055a2","South Alabama":"#00205b","South Carolina":"#73000a","South Florida":"#006747","USC":"#990000","SMU":"#354ca1","Southern Miss":"#fdc737","Stanford":"#8c1515","Syracuse":"#d44500","TCU":"#4d1979","Temple":"#990033","Tennessee":"#ff8200","Texas":"#bf5700","Texas A&M":"#500000","Texas State":"#501214","Texas Tech":"#cc0000","UTEP":"#002147","UTSA":"#0c2340","Toledo":"#002569","Troy":"#862633","Tulane":"#005837","Tulsa":"#c5b783","Utah":"#cc0000","Utah State":"#0f2439","Vanderbilt":"#997f3d","Virginia":"#041e42","Virginia Tech":"#660000","Wake Forest":"#9e7e38","Washington":"#363c74","Washington State":"#981e32","West Virginia":"#002855","Western Kentucky":"#b01e24","Western Michigan":"#6c4023","Wisconsin":"#c5050c","Wyoming":"#492f24"};
var ME_NFL_TEAMS={"Arizona Cardinals":"#97233f","Atlanta Falcons":"#a71930","Baltimore Ravens":"#241773","Buffalo Bills":"#00338d","Carolina Panthers":"#0085ca","Chicago Bears":"#0b162a","Cincinnati Bengals":"#fb4f14","Cleveland Browns":"#311d00","Dallas Cowboys":"#003594","Denver Broncos":"#fb4f14","Detroit Lions":"#0076b6","Green Bay Packers":"#203731","Houston Texans":"#03202f","Indianapolis Colts":"#002c5f","Jacksonville Jaguars":"#006778","Kansas City Chiefs":"#e31837","Las Vegas Raiders":"#000000","Los Angeles Chargers":"#0080c6","Los Angeles Rams":"#003594","Miami Dolphins":"#008e97","Minnesota Vikings":"#4f2683","New England Patriots":"#002244","New Orleans Saints":"#d3bc8d","New York Giants":"#0b2265","New York Jets":"#125740","Philadelphia Eagles":"#004c54","Pittsburgh Steelers":"#ffb612","San Francisco 49ers":"#aa0000","Seattle Seahawks":"#002244","Tampa Bay Buccaneers":"#d50a0a","Tennessee Titans":"#0c2340","Washington Commanders":"#5a1414"};
var ME_ERAS=[["espn","Current"],["2000s","2000s"],["retro","Retro"]];
function mePrefs(){ return SC._prefs||{}; }
function mePrefsLoad(){
  var uid=ME(); if(!uid||!DB||SC._prefsFor===uid) return;
  SC._prefsFor=uid;
  Promise.all(["logoEra","fanTeam","fanTeamNfl"].map(function(k){ return DB.ref("users/"+uid+"/"+k).once("value").then(function(sn){ return sn.val(); }).catch(function(){ return null; }); })).then(function(v){
    // An NFL team saved before the two were split sits in fanTeam; read it as the NFL pick.
    var cfb=v[1]&&ME_CFB_TEAMS[v[1]]?v[1]:"", nfl=v[2]||(v[1]&&ME_NFL_TEAMS[v[1]]?v[1]:"");
    SC._prefs={era:v[0]||"espn", cfb:cfb, nfl:nfl}; mePrefsPaint();
  });
}
function mePrefsPaint(){ var el=document.getElementById("me-prefs"); if(el) el.innerHTML=mePrefsHtml(); }
function _meSw(hex){ return '<i class="me-sw" style="background:'+(hex||"var(--card,#fff)")+'"></i>'; }
function mePrefsHtml(){
  var P=mePrefs(), era=P.era||"espn", open=SC._teamOpen||"", h='';
  var look=""; try{ look=localStorage.getItem("sc_look")||""; }catch(_){}
  if(look==="bc07") h+='<div class="me-row"><b>Broadcast &rsquo;07 look <span style="font-size:10.5px;font-weight:800;color:var(--muted)">&middot; turned on in a pool</span></b><button class="sco-buy own" data-pref-look-off="1">Turn off</button></div>';
  h+='<div class="me-row"><b>Logos</b><div class="me-theme" role="radiogroup" aria-label="Logos">'+ME_ERAS.map(function(o){
    return '<button class="'+(era===o[0]?'on':'')+'" data-pref-era="'+o[0]+'">'+o[1]+'</button>'; }).join('')+'</div></div>';
  [["cfb","College team",ME_CFB_TEAMS],["nfl","NFL team",ME_NFL_TEAMS]].forEach(function(k){
    var cur=P[k[0]]||"";
    h+='<div class="me-row me-tm"><b>'+k[1]+' colors</b><button class="me-tbtn" data-pref-team-open="'+k[0]+'">'+_meSw(cur?k[2][cur]:"")+x(cur||"None")+' <span>'+(open===k[0]?'&#9650;':'&#9660;')+'</span></button></div>';
    if(open===k[0]){
      h+='<div class="me-tpick"><input type="search" class="me-tq" id="me-tq" placeholder="Search teams" autocomplete="off" autocorrect="off" spellcheck="false" data-pref-q="'+k[0]+'">'+
         '<div class="me-tlist"><button class="me-topt'+(!cur?' on':'')+'" data-pref-team="'+k[0]+'|" data-tn="none">'+_meSw("")+'None</button>'+
         Object.keys(k[2]).sort().map(function(n){ return '<button class="me-topt'+(cur===n?' on':'')+'" data-pref-team="'+k[0]+'|'+x(n)+'" data-tn="'+x(n.toLowerCase())+'">'+_meSw(k[2][n])+x(n)+'</button>'; }).join('')+'</div></div>';
    }
  });
  return h;
}
function mePrefSave(key,val){
  var uid=ME(); if(!uid||!DB) return;
  DB.ref("users/"+uid+"/"+key).set(val||null).then(function(){ try{ toast("&#10003; Saved for every page","ok"); }catch(_){} }).catch(function(){ try{ toast("Could not save that","error"); }catch(_){} });
}
(function(){
  var css=".me-sw{display:inline-block;width:14px;height:14px;border-radius:4px;border:1.5px solid var(--border);flex-shrink:0}"+
    ".me-tbtn{display:inline-flex;align-items:center;gap:6px;max-width:58%;border:2px solid var(--border);border-radius:999px;background:var(--card,#fff);padding:4px 10px;font-family:inherit;font-size:12px;font-weight:900;color:var(--text);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
    ".me-tbtn span{font-size:9px;color:var(--muted)}"+
    ".me-tpick{border:2px solid var(--border);border-radius:12px;background:var(--card,#fff);padding:8px;margin-top:-4px}"+
    ".me-tq{display:block;width:100%;height:34px;border:2px solid var(--border2);border-radius:999px;padding:0 12px;font-family:inherit;font-size:16px;font-weight:700;color:var(--text);background:var(--bg);-webkit-appearance:none;appearance:none;outline:none;margin-bottom:6px}"+
    ".me-tlist{max-height:260px;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column}"+
    ".me-topt{display:flex;align-items:center;gap:9px;border:0;border-bottom:1px solid var(--border2);background:none;padding:9px 6px;font-family:inherit;font-size:13px;font-weight:800;color:var(--text);text-align:left;cursor:pointer}"+
    ".me-topt.on{background:var(--gold-bg)}.me-topt[hidden]{display:none}";
  function add(){ if(document.getElementById("me-pref-css")) return; var st=document.createElement("style"); st.id="me-pref-css"; st.textContent=css; (document.head||document.documentElement).appendChild(st); }
  if(document.head) add(); else document.addEventListener("DOMContentLoaded",add);
  document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target.closest("[data-pref-era],[data-pref-team-open],[data-pref-team],[data-pref-look-off]"):null; if(!t) return;
    if(!SC._prefs) SC._prefs={};
    if(t.hasAttribute("data-pref-era")){ var v=t.getAttribute("data-pref-era"); SC._prefs.era=v; mePrefSave("logoEra", v==="espn"?null:v); mePrefsPaint(); return; }
    if(t.hasAttribute("data-pref-team-open")){ var k=t.getAttribute("data-pref-team-open"); SC._teamOpen=SC._teamOpen===k?"":k; mePrefsPaint(); return; }
    if(t.hasAttribute("data-pref-team")){ var a=t.getAttribute("data-pref-team").split("|"), kind=a[0], name=a.slice(1).join("|");
      SC._prefs[kind]=name; SC._teamOpen=""; mePrefSave(kind==="nfl"?"fanTeamNfl":"fanTeam", name);
      // Keep an NFL pick that only lived in the old shared field.
      if(kind==="cfb"&&SC._prefs.nfl&&DB&&ME()) DB.ref("users/"+ME()+"/fanTeamNfl").set(SC._prefs.nfl).catch(function(){});
      mePrefsPaint(); return; }
    if(t.hasAttribute("data-pref-look-off")){ try{ localStorage.removeItem("sc_look"); }catch(_){} mePrefsPaint(); try{ toast("&#10003; Broadcast &rsquo;07 look is off","ok"); }catch(_){} }
  });
  document.addEventListener("input",function(e){
    var t=e.target; if(!t||t.id!=="me-tq") return;
    var q=t.value.trim().toLowerCase(), box=t.parentNode;
    box.querySelectorAll(".me-topt").forEach(function(b){ b.hidden=!!q&&b.getAttribute("data-tn").indexOf(q)<0; });
  });
})();
