/* pool.js — code shared by every pool page (NFL, College Football, Bowl Season, CFB Picks, Premier League).
   Each function here was word for word the same in two or more of those pages, and was taken out of them.
   A page that needs its own version still defines it inline, and that one wins (it loads after this file).
   Only pages that define every name in this file load it, so no page gains a function it didn't have.
   The server's pool refresh (poolrefresh.mjs) runs it too, before the page's own scripts.
   Bump the ?v= on the pages' <script src="pool.js?v=..."> when you change it. */

function scSha256(s){s=unescape(encodeURIComponent(String(s)));var K=[],H=[],i,j,p=2,n;function f(x){return(x-Math.floor(x))*4294967296|0;}for(n=0;n<64;p++){for(j=2;j*j<=p&&p%j;j++);if(j*j>p){if(n<8)H[n]=f(Math.pow(p,1/2));K[n++]=f(Math.pow(p,1/3));}}var l=s.length,w=[],b=[];for(i=0;i<l;i++)b[i>>2]|=s.charCodeAt(i)<<(24-(i%4)*8);b[l>>2]|=0x80<<(24-(l%4)*8);var L=((l+8)>>6)*16+15;for(i=(l>>2)+1;i<L;i++)b[i]=b[i]|0;b[L]=l*8;function r(x,c){return(x>>>c)|(x<<(32-c));}for(i=0;i<=L;i+=16){var a=H.slice(0);for(j=0;j<64;j++){if(j<16)w[j]=b[i+j]|0;else{var x=w[j-15],y=w[j-2];w[j]=(w[j-16]+(r(x,7)^r(x,18)^(x>>>3))+w[j-7]+(r(y,17)^r(y,19)^(y>>>10)))|0;}var e=a[4],t1=(a[7]+(r(e,6)^r(e,11)^r(e,25))+((e&a[5])^(~e&a[6]))+K[j]+w[j])|0,c=a[0],t2=((r(c,2)^r(c,13)^r(c,22))+((c&a[1])^(c&a[2])^(a[1]&a[2])))|0;a=[(t1+t2)|0].concat(a);a[4]=(a[4]+t1)|0;a.pop();}for(j=0;j<8;j++)H[j]=(H[j]+a[j])|0;}var o="";for(i=0;i<8;i++)o+=("00000000"+(H[i]>>>0).toString(16)).slice(-8);return o;}

function scMasterOk(p){ if(p==null||p==="") return false; if(window.scAdminToken&&p===window.scAdminToken&&window.scIsAdmin&&scIsAdmin()) return true;   /* admin by account: no password */ if(MASTER_PW_HASH) return scSha256("scorecery-master:"+p)===MASTER_PW_HASH; return !!MASTER_PW&&p===MASTER_PW; }

function isGroupAdminByUid(){
  if(!MY_UID) return false;
  if(MASTER_UIDS[MY_UID]) return true;
  if(GROUP_OWNER_UID && MY_UID===GROUP_OWNER_UID) return true;
  if(GROUP_ADMIN_UIDS[MY_UID]) return true;
  return false;
}

function nameOf(uid){
  if(!uid) return "";
  if(uid===BOT_UID) return "Scorecery";
  var e=USER_DIR[uid];
  if(e&&e.username) return e.username;
  if(typeof uid==="string" && uid.indexOf(" ")>=0) return uid;  // legacy tolerance
  // Directory not loaded yet → don't flash "(unknown)"; show nothing until it resolves.
  if(!USER_DIR || Object.keys(USER_DIR).length===0) return "";
  return "(unknown)";
}

function emojiOf(uid){
  if(uid===BOT_UID) return "\uD83D\uDD2E";
  var e=USER_DIR[uid]; return (e&&e.emoji)||_EM[uid]||"";
}

function loadUserDir(cb){
  if(!DB){ cb&&cb(); return; }
  DB.ref("users").once("value",function(sn){
    var all=sn.val()||{};
    // Merge rather than replace: a spectator's read of /users returns nothing, and
    // clearing here would discard the names seeded from the group record.
    Object.keys(all).forEach(function(uid){ var u=all[uid]||{}; USER_DIR[uid]={username:u.username||"",emoji:u.emoji||"🎯",fanTeam:u.fanTeam||"",email:u.googleEmail||"",logoEra:u.logoEra||"espn"}; });
    cb&&cb();
  }).catch(function(){ cb&&cb(); });
}

function _savePickCache(weekId, uk, picks){
  try{ localStorage.setItem(_pickCacheKey(weekId), JSON.stringify(ST.picks[weekId]||{})); }catch(e){}
}

function _loadPickCache(weekId){
  try{ var v=localStorage.getItem(_pickCacheKey(weekId)); return v?JSON.parse(v):null; }catch(e){ return null; }
}

function getLastKickoff(weekId){
  var games=ST.games[weekId]||{};
  var latest=null;
  GAME_IDS.forEach(function(gid){
    var g=games[gid];
    if(!g||!g.away||!g.home) return;
    var ts=parseKickoffTs(g);
    if(ts&&(latest===null||ts>latest)) latest=ts;
  });
  return latest;
}

function currentWeekId(){
  var EXPIRY_MS=60*60*60*1000; // 60 hours after last kickoff
  for(var i=0;i<ST.weekIds.length;i++){
    var w=ST.weekIds[i];
    if(ST.locked[w]) continue; // skip fully locked weeks
    var lastKickoff=getLastKickoff(w);
    if(!lastKickoff) return w; // no kickoff times set — stay on this week
    var expiry=lastKickoff+(EXPIRY_MS);
    if(Date.now()<expiry) return w; // still within the viewing window
    // Past expiry — continue to next week
  }
  // All unlocked weeks have expired or all weeks locked — return last week
  return ST.weekIds.length?ST.weekIds[ST.weekIds.length-1]:null;
}

function activeGames(weekId){
  var g=ST.games[weekId]||{};
  return GAME_IDS.filter(function(gid){var gm=g[gid];return gm&&gm.away&&gm.home;});
}

// Normalized key for matching a game across the ESPN import list and the stored week
// (so already-imported games can be pre-highlighted). Uses the same normalization as
// team-name matching elsewhere.
function _gameKey(away, home){
  return normalizeTeamName(away||"")+"__"+normalizeTeamName(home||"");
}

function badgeByIcon(icon){
  for(var i=0;i<BADGE_LIST.length;i++) if(BADGE_LIST[i].icon===icon) return BADGE_LIST[i];
  return null;
}

// Which badges this player has unlocked. Fetched when the profile sheet opens —
// null while in flight so the sheet can say so rather than claiming none.
function loadMyBadges(){
  if(!DB||!ST.user){ ST.myBadges={}; return; }
  DB.ref("users/"+ST.user+"/badges").once("value").then(function(sn){
    ST.myBadges=sn.val()||{};
    draw();
  }).catch(function(){ ST.myBadges={}; draw(); });
}

// Name and badge live on the same shared /users record as the theme.
function setMyName(name){
  if(!ST.user) return;
  // Same field and same rules the Hub's rename uses: users/<uid>/username, at
  // least 2 characters, capped at 30. Identity is the uid, so a rename touches
  // nothing else — no key change, no group migration.
  name=String(name||"").trim().slice(0,30);
  if(name.length<2){ toast("Name needs at least 2 characters"); return; }
  if(!USER_DIR[ST.user]) USER_DIR[ST.user]={};
  if(USER_DIR[ST.user].username===name) return;      // nothing changed
  USER_DIR[ST.user].username=name;
  // The Hub paints from this cache before Firebase resolves, so leaving it stale
  // would flash the old name over there on next load.
  try{ localStorage.setItem("pp_user", name); }catch(e){}
  // This fires on blur, so a tap on a badge or team row is already in flight.
  // Repainting now would delete that element before its click, same reason the
  // deferred-draw guard waits.
  setTimeout(draw,260);
  if(DB) DB.ref("users/"+ST.user+"/username").set(name)
    .then(function(){ toast("&#10003; Name saved"); })
    .catch(function(){ toast("Could not save your name"); });
}

function setMyBadge(em){
  if(!ST.user||!em) return;
  if(!USER_DIR[ST.user]) USER_DIR[ST.user]={};
  USER_DIR[ST.user].emoji=em;
  _EM[ST.user]=em;                                   // the pre-directory cache too
  // Mirror the Hub's own cache key for the same reason as the name above.
  try{ localStorage.setItem("pp_emoji", em); }catch(e){}
  draw();
  if(DB) DB.ref("users/"+ST.user+"/emoji").set(em).catch(function(){
    toast("Could not save your badge");
  });
}

function weekIsComplete(weekId){
  if(ST.locked[weekId]) return true;
  var active=activeGames(weekId);
  if(!active.length) return false;
  var results=ST.results[weekId]||{};
  return active.every(function(gid){ return !!results[gid]; });
}

function seasonScore(user){
  var total=0;
  ST.weekIds.forEach(function(w){
    // Live scoring: count each week's earned points as games finish, rather than waiting
    // for the whole week to be complete/finalized. weekScore already only credits games
    // that have a result, so partial weeks contribute their finished games.
    total += weekScore(w,user).total;
  });
  return total;
}

// Map a calendar week number to the pool's internal weekId (they may differ in format).
function _calWeekToId(weekNo){
  // 1. Exact match on the stored ESPN week number. This is the only thing that
  //    resolves "Conf Championships", whose label carries no digits.
  for(var i=0;i<ST.weekIds.length;i++){
    var wid=ST.weekIds[i];
    var m=(ST._weekMeta&&ST._weekMeta[wid])||{};
    if(m.espnWeek!=null && String(m.espnWeek)===String(weekNo)) return wid;
  }
  // 2. Fall back to a number parsed out of the label ("Week 7" → 7).
  for(var j=0;j<ST.weekIds.length;j++){
    var wid2=ST.weekIds[j];
    if(String(guessWeekNumber(ST.weekLabels[wid2]||wid2))===String(weekNo)) return wid2;
  }
  // 3. Last resort: assume the weekId IS the number.
  return String(weekNo);
}

function _calWeekMeta(weekId){
  // Reverse: find the calendar entry for a given internal weekId.
  var num=guessWeekNumber(ST.weekLabels[weekId]||weekId);
  return (CFB_CALENDAR&&CFB_CALENDAR[num])||null;
}

// A group's lock moment for a week = earliest kickoff among the games it actually added.
// Earliest kickoff of the season's first populated week. This is the real
// join deadline: once the opening game starts, the pool is under way.
function seasonOpenLockTs(){
  var ids=ST.weekIds||[];
  for(var i=0;i<ids.length;i++){
    if(!activeGames(ids[i]).length) continue;   // week not built yet — keep looking
    return groupLockTs(ids[i])||null;
  }
  return null;
}

function groupLockTs(weekId){
  var g=ST.games[weekId]||{}, min=null;
  activeGames(weekId).forEach(function(gid){
    var ts=g[gid]&&g[gid].kickoffTs;
    if(ts&&(min===null||ts<min)) min=ts;
  });
  return min;
}

// Derive this group's current-week display state.
function groupWeekState(weekId){
  if(!weekId) return "open";
  if(ST.locked[weekId]) return "final";                        // admin marked it
  // Every game resolved IS the week being over — don't wait on the calendar date,
  // which may not have loaded and can trail the actual games by days.
  if(weekIsComplete(weekId)) return "final";
  var cal=_calWeekMeta(weekId);
  if(cal&&cal.end && Date.now()>new Date(cal.end).getTime()) return "final"; // global week ended
  var lock=groupLockTs(weekId);
  if(lock && Date.now()>=lock) return "live";                  // earliest kickoff passed
  return "open";
}

function invalidateWeekCache(w){ if(w==null) _weekPicksCache={}; else delete _weekPicksCache[w]; }

function invalidateAllWeekCache(){ _weekPicksCache={}; }

// metaOnly=true → only the seasonMeta line changed (calendar / season status); skip the
// expensive score recompute entirely and write just the meta.
// Which week the hub card should advertise (see note above).
function displayWeekId(){
  var cur=calendarCurrentWeek();
  if(!cur) return cur;
  // Guard 1: only treat the week as done when its results are in (weekIsComplete
  // also returns true for an admin-locked week). Deliberately stricter than
  // groupWeekState, which calls a week final as soon as the calendar window ends.
  if(!weekIsComplete(cur)) return cur;
  var i=ST.weekIds.indexOf(cur);
  if(i<0) return cur;
  for(var j=i+1;j<ST.weekIds.length;j++){
    var w=ST.weekIds[j];
    if(weekIsComplete(w)) continue;          // already played out — keep looking
    return w;                                 // next week up, games entered or not
  }
  return cur;   // the season is over
}

function _nowET() {
  var n = new Date();
  var jan = new Date(n.getFullYear(), 0, 1);
  var jul = new Date(n.getFullYear(), 6, 1);
  var isDST = n.getTimezoneOffset() < Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset());
  return new Date(n.getTime() + n.getTimezoneOffset() * 60000 + (isDST ? -4 : -5) * 3600000);
}

function _inResultFetchWindow() {
  var et = _nowET();
  var day = et.getDay(), hour = et.getHours(), min = et.getMinutes();
  var totalMin = hour * 60 + min;
  for (var i = 0; i < RESULT_FETCH_WINDOWS.length; i++) {
    var wd = RESULT_FETCH_WINDOWS[i][0];
    var wh = RESULT_FETCH_WINDOWS[i][1];
    var windowStart = wh * 60;
    if (day === wd && totalMin >= windowStart && totalMin < windowStart + RESULT_FETCH_WINDOW_MINUTES) {
      return true;
    }
  }
  return false;
}

function anyGameInLiveWindow(weekId){
  if(!weekId) return false;
  var games = ST.games[weekId] || {};
  var now = Date.now();
  return GAME_IDS.some(function(gid){
    var g = games[gid];
    if(!g || !g.away || !g.home) return false;
    if((ST.results[weekId]||{})[gid]) return false;        // already has a result
    var ts = parseKickoffTs(g);
    if(!ts) return false;
    return now >= ts && now <= ts + RESULT_WINDOW_MS;      // kicked off, within 5h
  });
}

function startResultSchedule() {
  stopResultSchedule();

  function tick() {
    var weekId = currentWeekId();
    if (!weekId) return;
    // Only fetch while at least one game is in its live window (kickoff → +5h) and unresolved.
    // This replaces the old hardcoded weekend-hours gate — games run Thu–Mon at all hours.
    if (!anyGameInLiveWindow(weekId)) return;
    if (Date.now() - _lastAutoResultFetch < 4 * 60 * 1000) return;
    _lastAutoResultFetch = Date.now();
    fetchAllResults(weekId);
  }
  tick(); // check immediately on start
  _resultScheduleTimer = setInterval(tick, 5 * 60 * 1000); // every 5 min
}

function stopResultSchedule() {
  clearInterval(_resultScheduleTimer);
  _resultScheduleTimer = null;
}

// The week whose slate the Scores tab reflects: whatever week the user is on.
function scoresWeekId(){ return ST.curWeek || displayWeekId(); }

function fetchScoreboard(){
  if(_scLoading) return;
  _scLoading=true;
  var _reqWeek=scoresWeekId();   // stamp the request so a week switch invalidates it
  // Pull the week's own scoreboard, not today's — a CFB week spans Thu→Mon and the
  // user may be looking at it days before or after any of it kicks off.
  var _wk=scoresWeekId();
  var _m=(ST._weekMeta&&ST._weekMeta[_wk])||{};
  var _yr=_m.espnYear||SEASON_YEAR||new Date().getFullYear();
  var _wn=_m.espnWeek||guessWeekNumber(ST.weekLabels[_wk]||_wk)||1;
  var _st=_m.seasontype||2;
  fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?year="+_yr+"&week="+_wn+"&seasontype="+_st+"&groups=80&limit=300")
    .then(function(r){return r.json();})
    .then(function(data){
      _scLoading=false; _scLastFetch=Date.now(); _scData=data; _scWeek=_reqWeek;
      // Fresh feed — post any finals it reveals before the tab repaints.
      try{ autoPostFinalsFromScoreboard(); }catch(e){}
      if(ST.page==="scores") renderScoresInto();
      // The what-if sandbox reads this feed too, and it lives on the Group tab.
      // Finish the job it asked for rather than just repainting, so one tap of
      // Live actually fills the scenario.
      else if(_scPendingWhatIf){
        var _pw=_scPendingWhatIf; _scPendingWhatIf=null;
        applyWhatIfFromLive(_pw);
      }
    })
    .catch(function(){
      _scLoading=false;
      var el=document.getElementById("scores-wrap");
      if(el) el.innerHTML='<div class="scores-empty">&#127944;<br>Could not load scores.<br><br><button class="scores-refresh" onclick="fetchScoreboard()">&#8635; Retry</button></div>';
    });
}

// Does this ESPN event correspond to one of the pool's stored games? Same tiered
// match used when auto-filling results: team id, then abbreviation, then name.
function _eventMatchesGame(ev, g){
  if(!g||!g.away||!g.home) return false;
  var comp=(ev.competitions||[])[0]||{};
  var comps=comp.competitors||[];
  var awayC=comps.find(function(c){return c.homeAway==="away";})||{};
  var homeC=comps.find(function(c){return c.homeAway==="home";})||{};
  var eAwayId=String((awayC.team&&awayC.team.id)||"");
  var eHomeId=String((homeC.team&&homeC.team.id)||"");
  if(g.awayId&&g.homeId&&eAwayId&&eHomeId) return g.awayId===eAwayId&&g.homeId===eHomeId;
  var eA=String((awayC.team&&awayC.team.abbreviation)||"").toUpperCase();
  var eH=String((homeC.team&&homeC.team.abbreviation)||"").toUpperCase();
  if(g.awayAbbrev&&g.homeAbbrev&&eA&&eH) return g.awayAbbrev.toUpperCase()===eA&&g.homeAbbrev.toUpperCase()===eH;
  var an=normalizeTeamName((awayC.team&&(awayC.team.shortDisplayName||awayC.team.displayName))||"");
  var hn=normalizeTeamName((homeC.team&&(homeC.team.shortDisplayName||homeC.team.displayName))||"");
  return an===normalizeTeamName(g.away)&&hn===normalizeTeamName(g.home)&&an.length>=3;
}

// Only the games this pool selected for the week, in slate order.
function _slateEvents(){
  var wk=scoresWeekId();
  var games=(ST.games&&ST.games[wk])||{};
  var all=(_scData&&_scData.events)||[];
  var out=[];
  activeGames(wk).forEach(function(gid){
    var g=games[gid];
    for(var i=0;i<all.length;i++){
      if(_eventMatchesGame(all[i],g)){ out.push(all[i]); return; }
    }
  });
  // The tiebreaker is usually not one of the pool's own games, so add it here —
  // it is shown alongside them rather than in a banner of its own.
  var tbEv=_tiebreakerEvent();
  if(tbEv && out.indexOf(tbEv)<0) out.push(tbEv);
  return out;
}

function _tvShort(name){
  var up=String(name||"").trim().toUpperCase();
  if(!up) return "";
  if(_TV_SHORT[up]) return _TV_SHORT[up];
  if(up.length<=5) return up;                       // ESPN, ABC, CBS, ACCN, FS1
  var words=up.split(/[\s\-\/]+/).filter(Boolean);
  if(words.length>1){                                // multi-word → initialism
    var ini=words.map(function(w){return w.charAt(0);}).join("");
    if(ini.length>=2&&ini.length<=5) return ini;
  }
  return up.slice(0,5);
}

// Pull the TV network off a competition, same fields the schedule import uses.
function _tvFor(comp){
  var tv="";
  var geo=((comp&&comp.geoBroadcasts)||[]).find(function(b){ return b.type&&b.type.shortName==="TV"; });
  if(geo&&geo.media) tv=geo.media.shortName||geo.media.name||"";
  if(!tv&&comp&&comp.broadcasts&&comp.broadcasts.length) tv=(comp.broadcasts[0].names||[])[0]||"";
  return _tvShort(tv);
}

// "9/5 12p" / "9/5 12:45p" — short enough for a third-width card. Top-level so
// both the score cards and the tiebreaker panel can use it.
function _compactWhen(ev){
  var d=(ev&&ev.date)?new Date(ev.date):null;
  if(!d||isNaN(d.getTime())) return "";
  var hr=d.getHours(), mn=d.getMinutes();
  var ap=hr>=12?"PM":"AM", h12=hr%12; if(h12===0) h12=12;
  return (d.getMonth()+1)+"/"+d.getDate()+" "+h12+":"+("0"+mn).slice(-2)+" "+ap;
}

// Find the tiebreaker match in the raw feed. Matched on its own because it is
// frequently outside the pool's own slate and so never survives _slateEvents().
function _tiebreakerEvent(){
  var wk=scoresWeekId();
  if(tbMode(wk)==="prop") return null;   // a prop isn't tied to a fixture
  var tb=(ST.tiebreaker&&ST.tiebreaker[wk])||{};
  if(!tb.away||!tb.home) return null;
  var all=(_scData&&_scData.events)||[];
  var nA=normalizeTeamName(tb.away), nH=normalizeTeamName(tb.home);
  for(var i=0;i<all.length;i++){
    var comp=(all[i].competitions||[])[0]||{};
    var comps=comp.competitors||[];
    var ac=comps.find(function(c){return c.homeAway==="away";})||{};
    var hc=comps.find(function(c){return c.homeAway==="home";})||{};
    var an=normalizeTeamName((ac.team&&(ac.team.shortDisplayName||ac.team.displayName))||"");
    var hn=normalizeTeamName((hc.team&&(hc.team.shortDisplayName||hc.team.displayName))||"");
    if(an===nA&&hn===nH) return all[i];
  }
  return null;
}

// Is this event the week's tiebreaker match?
function _isTiebreakerEvent(ev){
  var tbEv=_tiebreakerEvent();
  return !!(tbEv && ev===tbEv);
}

function startScoreRefresh(){
  clearInterval(_scTimer);
  fetchScoreboard();
  _scTimer=setInterval(function(){if(ST.page==="scores")fetchScoreboard();},60000);
}

function stopScoreRefresh(){clearInterval(_scTimer);_scTimer=null;}

function guessWeekNumber(label){
  var m=String(label||"").match(/(\d+)/);
  return m?parseInt(m[1]):1;
}

// Convert a game's kickoff to the value a <input type="datetime-local"> expects
// (YYYY-MM-DDTHH:MM in LOCAL time). Returns "" if unknown.
function _kickoffToLocalInput(game){
  var ts=parseKickoffTs(game);
  if(!ts) return "";
  var d=new Date(ts);
  function p(n){return String(n).padStart(2,"0");}
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());
}

// Human display string from a timestamp, e.g. "Sat, Aug 29 at 12:00 PM".
function _tsToKickoffLabel(ts){
  if(!ts) return "";
  var d=new Date(ts);
  return d.toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric"})+" at "+
         d.toLocaleString("en-US",{hour:"numeric",minute:"2-digit"});
}

function bootReady(what){
  if(_bootGot[what]) return;
  _bootGot[what]=true;
  if(_bootGot.dir && _bootGot.meta && ST.booting){ ST.booting=false; draw(); }
}

function bootScreen(){
  // Deliberately no logo or tab bar: those are the very things still being
  // themed and counted, and showing them here would reintroduce the flash.
  return '<div class="boot-wrap"><div class="boot-dots"><span></span><span></span><span></span></div></div>';
}

function chatOn(){ return !!ST.chatEnabled; }

function chatCanPost(){ return !PUBLIC_VIEW && !!ST.user && chatOn(); }

function chatSorted(){
  var all=ST.chat||{};
  return Object.keys(all).map(function(k){ var m=all[k]||{}; m._id=k; return m; })
    .filter(function(m){ return m && m.text; })
    .sort(function(a,b){ return (a.ts||0)-(b.ts||0); })
    .slice(-CHAT_KEEP);
}

function chatUnread(){
  var msgs=chatSorted();
  if(!msgs.length) return 0;
  var seen=0;
  try{ seen=Number(localStorage.getItem("cfb_chatseen_"+(GROUP_ID||"g")))||0; }catch(e){}
  return msgs.filter(function(m){ return (m.ts||0)>seen && m.uid!==ST.user; }).length;
}

function chatMarkSeen(){
  var msgs=chatSorted();
  var last=msgs.length?(msgs[msgs.length-1].ts||0):0;
  try{ localStorage.setItem("cfb_chatseen_"+(GROUP_ID||"g"), String(last)); }catch(e){}
}

function chatSend(text){
  text=String(text||"").trim();
  if(!text) return;
  if(!chatCanPost()) return;
  if(text.length>CHAT_MAX) text=text.slice(0,CHAT_MAX);
  if(!DB) { toast("Offline \u2014 message not sent","err"); return; }
  var ref=DB.ref(BASE+"/chat").push();
  ref.set({ uid:ST.user, text:text, ts:Date.now() });
}

function chatTime(ts){
  if(!ts) return "";
  var d=new Date(ts), now=new Date();
  var sameDay=d.toDateString()===now.toDateString();
  return sameDay ? d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})
                 : d.toLocaleDateString("en-US",{month:"numeric",day:"numeric"})+" "+
                   d.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
}

function renderChat(){
  if(!chatOn()||PUBLIC_VIEW) return "";
  var h='<div class="chat-page">';
  h+='<div class="chat-log" id="chat-log">';
  var msgs=chatSorted();
  if(!msgs.length){
    h+='<div class="chat-empty">No messages yet \u2014 say something.</div>';
  } else {
    msgs.forEach(function(m){
      var mine=(m.uid===ST.user);
      var isBot=(m.uid===BOT_UID||m.bot);
      h+='<div class="chat-msg'+(mine?" mine":"")+(isBot?" bot":"")+'">';
      if(!mine) h+='<div class="chat-who">'+pem(m.uid)+x(nameOf(m.uid)||"Player")+'</div>';
      // Auto-posts arrive with newlines; keep them rather than running the whole
      // recap into one paragraph.
      h+='<div class="chat-text">'+x(String(m.text)).replace(/\n/g,"<br>")+'</div>';
      h+='<div class="chat-when">'+x(chatTime(m.ts))+'</div>';
      h+='</div>';
    });
  }
  h+='</div>';
  if(chatCanPost()){
    h+='<div class="chat-bar">';
    h+='<input class="chat-input" id="chat-input" maxlength="'+CHAT_MAX+'" placeholder="Message the group\u2026" autocomplete="off">';
    h+='<button class="chat-send" id="b-chat-send">Send</button>';
    h+='</div>';
  }
  h+='</div>';
  return h;
}

function getFirstKickoff(weekId){
  var games=ST.games[weekId]||{};
  var earliest=null;
  GAME_IDS.forEach(function(gid){
    var g=games[gid];
    if(!g||!g.away||!g.home) return;
    var ts=parseKickoffTs(g);
    if(ts&&(earliest===null||ts<earliest)) earliest=ts;
  });
  return earliest;
}

function startCountdown(weekId){
  stopCountdown();
  var firstKickoff=getFirstKickoff(weekId);
  if(!firstKickoff) return;
  function tick(){
    var el=document.getElementById("countdown-display");
    if(!el) { stopCountdown(); return; }
    var remaining=firstKickoff-Date.now();
    if(window.scPool){ scPool.lock(el, remaining); if(remaining<=0) stopCountdown(); return; }   // the pools' shared lock pill
    if(remaining<=0){
      el.textContent="&#128274; Locked";
      el.style.color="var(--red2)";
      stopCountdown();
    } else {
      el.textContent="🔒 "+formatCountdownCfb(remaining);
    }
  }
  tick();
  _countdownTimer=setInterval(tick,1000);
}

function stopCountdown(){ clearInterval(_countdownTimer); _countdownTimer=null; }

function _pendKey(weekId,uk,gid){ return weekId+"|"+uk+"|"+gid; }

// Commit one pending pick. Safe to call twice — the entry is removed first.
function _flushPick(key){
  var p=_pendingPicks[key];
  if(!p) return;
  delete _pendingPicks[key];
  if(!DB) return;
  _saveStart();
  DB.ref(BASE+"/picks/"+p.weekId+"/"+p.uk+"/"+p.gid).set(p.cur,function(err){
    _saveEnd(err);
    if(!err){
      var t=document.getElementById("tick-"+p.gid);
      if(t){ t.innerHTML='<span class="save-tick">&#10003;</span>'; setTimeout(function(){t.innerHTML="";},1000); }
    } else {
      // Put it back so a later flush retries rather than silently dropping it.
      _pendingPicks[key]=p;
    }
  });
}

// Commit everything outstanding, optionally sparing one key (the pick currently
// showing an Undo button).
function _flushAllPicks(exceptKey){
  Object.keys(_pendingPicks).forEach(function(k){ if(k!==exceptKey) _flushPick(k); });
}

function setTiebreakerField(weekId,field,value){
  if(!ST.tiebreaker[weekId]) ST.tiebreaker[weekId]={};
  ST.tiebreaker[weekId][field]=value;
  if(DB) DB.ref(BASE+"/tiebreaker/"+weekId+"/"+field).set(value);
}

function setTiebreakerGuess(weekId,value){
  if(!ST.user){toast("Select your name first");return;}
  if(ST.locked[weekId]){toast("&#128274; Week is locked");return;}
  var uk=ST.user;
  if(!ST.picks[weekId]) ST.picks[weekId]={};
  if(!ST.picks[weekId][uk]) ST.picks[weekId][uk]={};
  ST.picks[weekId][uk].tb=value?Number(value):null;
  if(DB){
    if(value) DB.ref(BASE+"/picks/"+weekId+"/"+uk+"/tb").set(Number(value));
    else DB.ref(BASE+"/picks/"+weekId+"/"+uk+"/tb").remove();
  }
}

// Wipe the whole week: every pick and every confidence value. Games that have
// already kicked off keep theirs — those are final and can't be re-picked.
function resetAllPicks(weekId){
  if(PUBLIC_VIEW) return;   // read-only spectator
  if(!ST.user){toast("Select your name first");return;}
  if(ST.locked[weekId]){toast("&#128274; Week is locked");return;}
  var uk=ST.user;
  if(!ST.picks[weekId]||!ST.picks[weekId][uk]) return;
  var active=activeGames(weekId);
  var clearable=active.filter(function(gid){
    if(isGameLocked(weekId,gid)) return false;
    var p=ST.picks[weekId][uk][gid];
    return !!(p&&(p.side||p.conf));
  });
  if(!clearable.length){ toast("Nothing to clear"); return; }
  var anyLocked=active.some(function(gid){ return isGameLocked(weekId,gid); });
  if(!confirm("Clear all "+clearable.length+" of your picks and confidence for this week?"+
              (anyLocked?"\n\nGames that have already kicked off will keep their picks.":""))) return;
  // Any pick still inside its undo window would otherwise commit over the wipe.
  if(_undoTimer){ clearTimeout(_undoTimer); _undoTimer=null; }
  _undoPick=null;
  clearable.forEach(function(gid){
    delete _pendingPicks[_pendKey(weekId,uk,gid)];
    delete ST.picks[weekId][uk][gid];
    if(DB) DB.ref(BASE+"/picks/"+weekId+"/"+uk+"/"+gid).remove();
  });
  _savePickCache(weekId, uk, ST.picks[weekId][uk]);
  toast("&#129529; Picks cleared");
  draw();
}

// Count how many completed weeks each player has WON (for "his 2nd win" context).
// Returns a map uid -> number of weekly wins up to & including weekId.
function _weeklyWinCounts(uptoWeekId){
  var wins={};
  var idx=ST.weekIds.indexOf(uptoWeekId);
  var weeks=ST.weekIds.slice(0, idx+1).filter(function(w){ return weekIsComplete(w); });
  weeks.forEach(function(w){
    var best=-1, winners=[];
    PARTS.forEach(function(p){
      var ws=weekScore(w,p);
      if((ws.correct+ws.wrong)===0) return;   // didn't play
      if(ws.total>best){ best=ws.total; winners=[p]; }
      else if(ws.total===best){ winners.push(p); }
    });
    winners.forEach(function(p){ wins[p]=(wins[p]||0)+1; });
  });
  return wins;
}

function _ordinal(n){
  var s=["th","st","nd","rd"], v=n%100;
  return n+(s[(v-20)%10]||s[v]||s[0]);
}

function _joinNames(arr){
  if(arr.length===1) return arr[0];
  if(arr.length===2) return arr[0]+" & "+arr[1];
  return arr.slice(0,-1).join(", ")+" & "+arr[arr.length-1];
}

function shareWeekRecap(weekId, mode){
  var text=buildWeekRecap(weekId, mode);
  if(!text){ toast("No results yet for this week"); return; }
  if(navigator.share){
    navigator.share({text:text}).catch(function(){});
  } else {
    try{ navigator.clipboard.writeText(text); toast("Recap copied ✓"); }
    catch(e){ toast("Recap ready"); }
  }
}

// Highest-confidence correct pick across all players for a week.
function _gutsiestHit(weekId, active){
  var games=ST.games[weekId]||{}, results=ST.results[weekId]||{}, gutsy=null;
  PARTS.forEach(function(p){
    var picks=((ST.picks[weekId]||{})[p])||{};
    active.forEach(function(gid){
      var pk=picks[gid], r=results[gid];
      if(pk&&pk.side&&r&&r!=="push"&&pk.side===r){
        var conf=Number(pk.conf)||0;
        if(!gutsy||conf>gutsy.conf){
          var g=games[gid]||{};
          gutsy={name:p,conf:conf,team:(pk.side==="away"?g.away:g.home)};
        }
      }
    });
  });
  return gutsy;
}

function _updatePickDom(weekId, gid, side){
  var rows=document.querySelectorAll('[data-pick-week="'+weekId+'"][data-pick-gid="'+gid+'"]');
  rows.forEach(function(row){
    var rowSide=row.getAttribute("data-pick-side");
    var base="team-pick clickable";
    var nm=row.querySelector(".tp-name");
    if(side&&side===rowSide){
      row.className=base+" mypick";
      if(nm) nm.style.color="var(--gold-dark)";
    } else {
      // Explicitly clear — covers switching from one team to the other
      row.className=base;
      if(nm) nm.style.color="";
    }
  });
}

// ── Admin actions ────────────────────────────────────────
function renameWeek(weekId, newLabel){
  if(!newLabel||!weekId) return;
  ST.weekLabels[weekId]=newLabel;
  if(DB) DB.ref(BASE+"/meta/weekLabels/"+weekId).set(newLabel, function(){ toast("&#10003; Week renamed"); draw(); });
}

function copyWeekGames(fromWeekId, toWeekId){
  var srcGames=ST.games[fromWeekId]||{};
  var label=ST.weekLabels[fromWeekId]||fromWeekId;
  if(!confirm("Copy game matchups from "+label+" to this week? Existing games will be overwritten.")) return;
  GAME_IDS.forEach(function(gid){
    var g=srcGames[gid]||{};
    // Copy teams, spread, favSide but clear results and kickoff
    setGameField(toWeekId,gid,"away",g.away||"");
    setGameField(toWeekId,gid,"home",g.home||"");
    setGameField(toWeekId,gid,"nick",g.nick||"");
    setGameField(toWeekId,gid,"favSide",g.favSide||"home");
    setGameField(toWeekId,gid,"spread",g.spread||0);
    setGameField(toWeekId,gid,"kickoff","");
    if(DB) DB.ref(BASE+"/games/"+toWeekId+"/"+gid+"/kickoffTs").remove();
  });
}

function removeWeek(weekId){
  if(!confirm("Delete \""+(ST.weekLabels[weekId]||weekId)+"\" and all its games, picks, and results?"))return;
  var weekIds=ST.weekIds.filter(function(w){return w!==weekId;});
  ST.weekIds=weekIds;
  delete ST.weekLabels[weekId];
  ST.curWeek=weekIds.length?weekIds[weekIds.length-1]:null;
  if(DB){
    DB.ref(BASE+"/meta/weekIds").set(weekIds);
    DB.ref(BASE+"/meta/weekLabels/"+weekId).remove();
    DB.ref(BASE+"/games/"+weekId).remove();
    DB.ref(BASE+"/results/"+weekId).remove();
    DB.ref(BASE+"/picks/"+weekId).remove();
    DB.ref(BASE+"/locked/"+weekId).remove();
  }
  draw();
  toast("Week removed");
}

function setGameField(weekId,gid,field,value){
  if(!ST.games[weekId])ST.games[weekId]={};
  if(!ST.games[weekId][gid])ST.games[weekId][gid]={away:"",home:"",favSide:"home",spread:0,kickoff:""};
  ST.games[weekId][gid][field]=value;
  if(DB)DB.ref(BASE+"/games/"+weekId+"/"+gid+"/"+field).set(value);
}

function setResult(weekId,gid,val){
  if(!ST.results[weekId])ST.results[weekId]={};
  if(val==="CLEAR"){
    delete ST.results[weekId][gid];
    if(DB)DB.ref(BASE+"/results/"+weekId+"/"+gid).remove();
  } else {
    ST.results[weekId][gid]=val;
    if(DB)DB.ref(BASE+"/results/"+weekId+"/"+gid).set(val);
  }
  draw();
}

function toggleLock(weekId){
  var newVal=!ST.locked[weekId];
  ST.locked[weekId]=newVal;
  if(DB){
    DB.ref(BASE+"/locked/"+weekId).set(newVal);
  }
  draw();
  if(newVal){
    // Finalizing pulls the latest results immediately; the ongoing schedule is game-time
    // driven and already running regardless of finalize state.
    fetchAllResults(weekId);
  }
  // Ensure the schedule is running (it self-gates on game windows).
  startResultSchedule();
}

function setGroupPublic(val){
  if(!GROUP_ID||!DB)return;
  DB.ref("groups/"+GROUP_ID+"/public").set(val,function(err){
    if(err){toast("Failed to save");return;}
    ST.groupPublic=val;
    toast(val?"Leaderboard is now public":"Leaderboard is now private");
    draw();
  });
}

// ── Renderers ────────────────────────────────────────────
function weekDropdown(curWeek, extraContent){
  var h='<div class="week-select-bar">';
  h+='<select class="week-select-main" id="week-dropdown">';
  // Build visible weeks: admin sees all, players see only open/completed weeks
  var _cur=displayWeekId();
  var showWeeks=ST.admin?ST.weekIds:ST.weekIds.filter(function(w){
    if(ST.locked[w]) return true;
    if(w===_cur) return true;
    var games=ST.games[w]||{};
    return GAME_IDS.some(function(gid){ var g=games[gid]; return g&&g.away&&g.home; });
  });
  showWeeks.forEach(function(w){
    var lbl=ST.weekLabels[w]||w;
    var isCurrent=w===_cur;
    var isLocked=!!ST.locked[w];
    var suffix=isLocked&&isCurrent?" · Current · Locked":isLocked?" · Final":isCurrent?" · Current":"";
    h+='<option value="'+w+'"'+(curWeek===w?" selected":"")+'>'+x(lbl+suffix)+'</option>';
  });
  h+='</select>';
  if(extraContent) h+=extraContent;
  h+='</div>';
  return h;
}

function userSelectScreen(){
  var h='<div class="user-screen"><h2>Who are you?</h2><div class="user-grid">';
  PARTS.forEach(function(p){
    h+='<button class="user-btn" data-user="'+x(p)+'"><div>'+pem(p)+x(nameOf(p))+'</div><div class="user-btn-sub">'+seasonScore(p)+' pts season total</div></button>';
  });
  h+='</div></div>';
  return h;
}

function ensureHistoricPicks(){
  if(!DB) return;
  var need=(ST.weekIds||[]).filter(function(w){
    if(w===ST.curWeek) return false;                                  // live listener owns it
    if(_histPicksFetched[w]) return false;                            // already requested
    if(ST.picks[w]&&Object.keys(ST.picks[w]).length) return false;    // already in memory
    return Object.keys(ST.results[w]||{}).length>0;                   // only weeks actually played
  });
  if(!need.length) return;
  need.forEach(function(w){
    _histPicksFetched[w]=true;   // set before the call so a redraw can't queue it twice
    DB.ref(BASE+"/picks/"+w).once("value").then(function(sn){
      ST.picks[w]=sn.val()||{};
      _weekScoreCache={};        // week totals were computed against empty picks
      scheduleDraw();
    }).catch(function(){ delete _histPicksFetched[w]; });   // let a later draw retry
  });
}

// Set --gp-head-h from the rendered header so the frozen row can't overlap it,
// and size the scroll box to end just above the Safari toolbar.
//
// A fixed "100dvh minus N" can't serve both tabs: Standings and Group have
// different chrome above them (week selector vs. the weeks-played strip), so one
// constant leaves a gap on one and overshoots on the other. Measuring the
// wrapper's own top position fits both, and any future layout change too.
function _syncGridHeadHeight(){
  try{
    var tbl=document.querySelector(".gp-grid");
    if(tbl){
      var head=tbl.querySelector("thead");
      if(head){
        var hgt=Math.round(head.getBoundingClientRect().height);
        if(hgt>0) tbl.style.setProperty("--gp-head-h", hgt+"px");
      }
    }
    _fitGridToViewport();
  }catch(e){}
}

// The chat page is measured for the same reason the grid is: a fixed offset
// can't know how tall the chrome above it is, and the composer must end up above
// the Safari toolbar rather than under it.
function _fitChatToViewport(){
  var page=document.querySelector(".chat-page");
  if(!page) return;
  var vh=(window.visualViewport && window.visualViewport.height) || window.innerHeight;
  var top=page.getBoundingClientRect().top;
  var avail=Math.round(vh - top - 10);
  if(avail>160){ page.style.height=avail+"px"; page.style.maxHeight=avail+"px"; }
}

function _fitGridToViewport(){
  var wrap=document.querySelector(".gp-wrap");
  if(!wrap) return;
  // visualViewport excludes the floating toolbar; innerHeight does not, so prefer
  // it where available and fall back only on older browsers.
  var vh=(window.visualViewport && window.visualViewport.height) || window.innerHeight;
  var top=wrap.getBoundingClientRect().top;
  var avail=Math.round(vh - top - GRID_BOTTOM_GAP);
  // Guard against a silly value if this runs mid-transition.
  if(avail>160) wrap.style.maxHeight=avail+"px";
}

function normalizeTeamName(n){
  var base=String(n||"").toLowerCase().replace(/[^a-z0-9]/g,"");
  return TEAM_ALIASES[base]||base;
}

function fetchTiebreakerResult(weekId){
  var tb=ST.tiebreaker[weekId]||{};
  if(!tb.away||!tb.home){toast("No tiebreaker game set");return;}
  var btn=document.getElementById("b-tb-fetch-result");
  if(btn){btn.textContent="Loading…";btn.disabled=true;}
  // Derive year/week from week label, fall back to import state or current year
  var weekLabel=ST.weekLabels[weekId]||"";
  var year=SEASON_YEAR||ST.importYear||new Date().getFullYear();
  var week=guessWeekNumber(weekLabel)||ST.importWeek||1;
  var url="https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?year="+year+"&week="+week+"&seasontype=2&groups=80&limit=300";
  fetch(url)
    .then(function(r){return r.json();})
    .then(function(data){
      var events=(data&&data.events)||[];
      var normAway=normalizeTeamName(tb.away), normHome=normalizeTeamName(tb.home);
      var found=null;
      events.forEach(function(ev){
        var comp=(ev.competitions||[])[0]||{};
        var comps=comp.competitors||[];
        var away=comps.find(function(c){return c.homeAway==="away";})||{};
        var home=comps.find(function(c){return c.homeAway==="home";})||{};
        var an=normalizeTeamName((away.team&&(away.team.shortDisplayName||away.team.displayName))||"");
        var hn=normalizeTeamName((home.team&&(home.team.shortDisplayName||home.team.displayName))||"");
        if((an===normAway||an.indexOf(normAway)>=0||normAway.indexOf(an)>=0)&&
           (hn===normHome||hn.indexOf(normHome)>=0||normHome.indexOf(hn)>=0)){
          var state=(comp.status&&comp.status.type&&comp.status.type.state)||"";
          if(state==="post"){
            var aScore=parseInt(away.score)||0;
            var hScore=parseInt(home.score)||0;
            found=aScore+hScore;
          }
        }
      });
      if(found!==null){
        setTiebreakerField(weekId,"actual",found);
        var inp=document.getElementById("tb-actual");
        if(inp) inp.value=found;
        toast("&#10003; Total: "+found+" pts");
        draw();
      } else {
        toast("Game not found or not final yet");
      }
      if(btn){btn.textContent="&#128202; Fetch";btn.disabled=false;}
    })
    .catch(function(){
      toast("Could not reach ESPN");
      if(btn){btn.textContent="&#128202; Fetch";btn.disabled=false;}
    });
}

function fetchRankings(){
  fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings")
    .then(function(r){return r.json();})
    .then(function(data){
      var polls=(data&&data.rankings)||[];
      if(!polls.length) return;
      function nameOfPoll(p){ return String((p&&(p.name||p.shortName||p.type))||"").toLowerCase(); }
      function ranksOf(p){ return (p&&(p.ranks||p.entries))||[]; }
      // Prefer the playoff committee poll when it exists (it only appears late in
      // the season), then AP, then coaches, then simply the first poll with data.
      var cfp=null, ap=null, coaches=null, any=null;
      polls.forEach(function(p){
        if(!ranksOf(p).length) return;
        var n=nameOfPoll(p);
        if(!any) any=p;
        if(!cfp && (n.indexOf("playoff")>=0 || n.indexOf("cfp")>=0)) cfp=p;
        if(!ap && n.indexOf("ap ")===0) ap=p;
        if(!ap && n.indexOf("ap top")>=0) ap=p;
        if(!coaches && (n.indexOf("coaches")>=0 || n.indexOf("afca")>=0 || n.indexOf("usa today")>=0)) coaches=p;
      });
      var poll=cfp||ap||coaches||any;
      if(!poll) return;
      var n2=nameOfPoll(poll);
      var source=(poll===cfp)?"CFP":(poll===ap)?"AP":(poll===coaches)?"Coaches":(poll.shortName||"Poll");
      var map={}, byId={};
      ranksOf(poll).forEach(function(entry){
        var t=entry.team||{};
        var rank=entry.current!=null?entry.current:(entry.rank!=null?entry.rank:null);
        if(!rank) return;
        var rec={rank:Number(rank),source:source};
        if(t.id) byId[String(t.id)]=rec;
        // Index every name the feed gives. `location` is the school ("Ohio State");
        // `name` is usually only the nickname ("Buckeyes") so it is indexed last
        // and never relied upon on its own.
        [t.location, t.shortDisplayName, t.displayName, t.abbreviation, t.nickname, t.name]
          .forEach(function(nm){
            if(!nm) return;
            var k=normalizeTeamName(nm);
            if(k && !map[k]) map[k]=rec;
          });
      });
      if(!Object.keys(byId).length && !Object.keys(map).length) return;
      RANKINGS=map;
      RANKINGS_BY_ID=byId;
      RANKINGS_SOURCE=source;
      // Redraw whatever is on screen — the import list, pick cards and group grid
      // all show rank badges and were built before this resolved.
      scheduleDraw();
    })
    .catch(function(){}); // silently fail — rankings are decorative
}

function _pickCacheKey(weekId){ return "cfbpicks_"+(GROUP_ID||"global")+"_"+weekId; }

function weekScore(weekId,user){
  var picks=((ST.picks[weekId]||{})[user])||{};
  var results=ST.results[weekId]||{};
  // Cache key: stringify only the relevant parts
  var ck=weekId+"_"+user+"_"+JSON.stringify(picks)+"_"+JSON.stringify(results);
  if(_weekScoreCache[ck]) return _weekScoreCache[ck];
  var total=0,correct=0,wrong=0,pending=0,pushed=0;
  GAME_IDS.forEach(function(gid){
    var p=picks[gid],r=results[gid];
    if(!pickComplete(p))return;   // no confidence = no pick, so neither correct nor wrong
    if(r==="push"){
      // Half the confidence back. The game landed exactly on the number, so
      // nobody beat it and nobody missed it — losing the whole stake would
      // punish a pick that was never wrong.
      total+=(Number(p.conf)||0)/2;
      pushed++;
      return;                     // still neither a win nor a loss on the record
    }
    if(r){
      if(p.side===r){total+=Number(p.conf)||0;correct++;}
      else wrong++;
    } else pending++;
  });
  var res={total:total,correct:correct,wrong:wrong,pending:pending,pushed:pushed};
  _weekScoreCache[ck]=res;
  // Prune cache if it grows large
  var keys=Object.keys(_weekScoreCache);
  if(keys.length>200) delete _weekScoreCache[keys[0]];
  return res;
}

// Which week is "current" per the GLOBAL calendar: the week whose [start,end] window
// contains now. Falls back to the page's kickoff-based displayWeekId() if no calendar set.
function calendarCurrentWeek(){
  var now=Date.now();
  var keys=Object.keys(CFB_CALENDAR||{});
  if(!keys.length) return currentWeekId();
  var GRACE_MS=60*60*60*1000;   // keep a finished week on screen for 60h

  var nums=keys.map(Number).filter(function(n){return !isNaN(n);}).sort(function(a,b){return a-b;});
  // The pool ends with conference championships (ESPN week 14). Ignore any calendar
  // weeks past that (e.g. a week 15 / bowls entry) so the page never points at a
  // week the pool doesn't have.
  if(ST.weekIds&&ST.weekIds.length){
    nums=nums.filter(function(n){ return ST.weekIds.indexOf(_calWeekToId(n))!==-1; });
  }
  if(!nums.length) return currentWeekId();
  function startOf(n){ var w=CFB_CALENDAR[n]||{}; return w.start?new Date(w.start).getTime():null; }
  function endOf(n){ var w=CFB_CALENDAR[n]||{}; return w.end?new Date(w.end).getTime():null; }

  // 1. Inside a window.
  for(var i=0;i<nums.length;i++){
    var s0=startOf(nums[i]), e0=endOf(nums[i]);
    if(s0!==null&&e0!==null&&now>=s0&&now<=e0) return _calWeekToId(nums[i]);
  }
  // 2. Before the season opens.
  var firstStart=startOf(nums[0]);
  if(firstStart!==null&&now<firstStart) return _calWeekToId(nums[0]);
  // 3. In a gap (every Tue/Wed): the week that just ended, while within grace.
  var lastEnded=null;
  for(var j=0;j<nums.length;j++){
    var ej=endOf(nums[j]);
    if(ej!==null&&now>ej) lastEnded=nums[j];
  }
  if(lastEnded!==null){
    var le=endOf(lastEnded);
    if(le!==null&&now<=le+GRACE_MS) return _calWeekToId(lastEnded);
  }
  // 4. Otherwise the next week that hasn't started yet.
  for(var k=0;k<nums.length;k++){
    var sk=startOf(nums[k]);
    if(sk!==null&&sk>now) return _calWeekToId(nums[k]);
  }
  // 5. Past the final window — the season really is over.
  return _calWeekToId(nums[nums.length-1]);
}

// Recognise a signed-in member arriving on a shared group link, so they don't
// have to pick themselves out of a list every time. Returns true if it resolved.
function autoIdentifyMember(){
  if(PUBLIC_VIEW) return false;        // spectators stay anonymous by design
  if(ST.user) return false;            // already identified
  if(!MY_UID) return false;            // not signed in
  var members = PARTS || [];
  if(members.indexOf(MY_UID) < 0) return false;   // signed in, but not in THIS group
  ST.user = MY_UID;
  try{ localStorage.setItem("cfb_user_"+(GROUP_ID||"g"), ST.user); }catch(e){}
  return true;
}

function parseEspnSchedule(data){
  var events=(data&&data.events)||[];
  return events.map(function(ev){
    var comp=(ev.competitions||[])[0]||{};
    var comps=comp.competitors||[];
    var away=comps.find(function(c){return c.homeAway==="away";})||{};
    var home=comps.find(function(c){return c.homeAway==="home";})||{};
    var awayName=(away.team&&(away.team.shortDisplayName||away.team.displayName))||"TBD";
    var homeName=(home.team&&(home.team.shortDisplayName||home.team.displayName))||"TBD";
    var awayId=String((away.team&&away.team.id)||"");
    var homeId=String((home.team&&home.team.id)||"");
    var awayAbbrev=String((away.team&&away.team.abbreviation)||"");
    var homeAbbrev=String((home.team&&home.team.abbreviation)||"");
    function teamLogo(competitor){
      var t=competitor.team;
      if(!t) return "";
      if(t.logo) return t.logo;
      if(t.logos&&t.logos.length) return t.logos[0].href||"";
      return "";
    }
    var awayLogo=teamLogo(away);
    var homeLogo=teamLogo(home);
    // Conference IDs for client-side filtering
    var awayConf=String((away.team&&away.team.conferenceId)||"");
    var homeConf=String((home.team&&home.team.conferenceId)||"");
    var dt=ev.date?new Date(ev.date):null;
    var kickoff=dt?dt.toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"";
    var kickoffTs=dt?dt.getTime():null;
    var venue=(comp.venue&&comp.venue.fullName)||"";
    // TV broadcast network
    var tv="";
    var geo=(comp.geoBroadcasts||[]).find(function(b){ return b.type&&b.type.shortName==="TV"; });
    if(geo&&geo.media) tv=geo.media.shortName||geo.media.name||"";
    if(!tv&&comp.broadcasts&&comp.broadcasts.length) tv=(comp.broadcasts[0].names||[])[0]||"";
    var spread=0,favSide="home";
    var odds=(comp.odds||[])[0];
    if(odds){
      // 1) Preferred: explicit favorite flags + numeric spread from the odds object.
      var awayFav=odds.awayTeamOdds&&odds.awayTeamOdds.favorite===true;
      var homeFav=odds.homeTeamOdds&&odds.homeTeamOdds.favorite===true;
      if(typeof odds.spread==="number" && (awayFav||homeFav)){
        spread=Math.abs(odds.spread);
        favSide=awayFav?"away":"home";
      } else if(odds.details){
        // 2) Fallback: parse the "TEAM -7.5" details string, matching favorite by ABBREVIATION
        //    (abbreviations are unambiguous, unlike substring name matches).
        var m=String(odds.details).match(/(-?\d+(\.\d+)?)/);
        if(m){
          spread=Math.abs(parseFloat(m[1]));
          var favText=String(odds.details).split(/-?\d/)[0].trim().toUpperCase();
          if(favText && awayAbbrev && favText===awayAbbrev.toUpperCase()) favSide="away";
          else if(favText && homeAbbrev && favText===homeAbbrev.toUpperCase()) favSide="home";
          else if(favText && awayName.toUpperCase().indexOf(favText)>=0) favSide="away";
          else favSide="home";
        }
      }
    }
    return {eventId:String(ev.id||""),away:awayName,home:homeName,awayId:awayId,homeId:homeId,awayAbbrev:awayAbbrev,homeAbbrev:homeAbbrev,awayLogo:awayLogo,homeLogo:homeLogo,awayConf:awayConf,homeConf:homeConf,kickoff:kickoff,kickoffTs:kickoffTs,venue:venue,tv:tv,spread:spread,favSide:favSide};
  });
}

// Parse kickoff string like "Sat, Aug 29 at 12:00 PM" → timestamp (ms)
// Falls back to kickoffTs if stored, otherwise parses the display string
function parseKickoffTs(game){
  if(game.kickoffTs) return game.kickoffTs;
  var s=String(game.kickoff||"");
  if(!s) return null;
  // Try removing the weekday prefix: "Sat, Aug 29 at 12:00 PM" → "Aug 29 at 12:00 PM"
  s=s.replace(/^[A-Za-z]+,?\s*/,"");
  // Replace "at" with space: "Aug 29 12:00 PM"
  s=s.replace(/\s+at\s+/," ");
  // Append current year if missing
  // No year in the label: use the year that puts the kickoff closest to today, so a
  // January bowl or playoff game seen in December isn't read as last January (and locked).
  var yr=new Date().getFullYear(), best=null, now=Date.now();
  [yr-1,yr,yr+1].forEach(function(y){ var t=new Date(s+" "+y).getTime(); if(!isNaN(t)&&(best===null||Math.abs(t-now)<Math.abs(best-now))) best=t; });
  return best;
}

function isGameLocked(weekId, gid){
  if(ST.locked[weekId]) return true;
  if(((ST.results||{})[weekId]||{})[gid]) return true;   // a game with a result is over
  var g=(ST.games[weekId]||{})[gid];
  if(!g) return false;
  var ts=parseKickoffTs(g);
  return ts?scNow()>=ts:false;
}

function shareMyPicks(weekId){ openPicksShare(weekId); }
