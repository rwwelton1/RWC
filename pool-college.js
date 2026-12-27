/* pool-college.js — code shared by College Football and Bowl Season.
   Each function here was word for word the same in two or more of those pages, and was taken out of them.
   A page that needs its own version still defines it inline, and that one wins (it loads after this file).
   Only pages that define every name in this file load it, so no page gains a function it didn't have.
   The server's pool refresh (poolrefresh.mjs) runs it too, before the page's own scripts.
   Bump the ?v= on the pages' <script src="pool-college.js?v=..."> when you change it. */

// ── PICK ON BEHALF (master admin) ─────────────────────────
// A master admin can enter picks for a member who can't get to the app. The
// picks are written under that member's uid exactly as if they'd made them;
// nothing else about the session (chat, profile, "you" in standings) changes.
// ST.pickAs holds the member being picked for, or null for normal mode.
function canPickForOthers(){ return !PUBLIC_VIEW && !!(MY_UID && MASTER_UIDS[MY_UID]); }

function proxyActive(){ return !!(ST.pickAs && canPickForOthers() && (PARTS||[]).indexOf(ST.pickAs)>=0); }

// Whose picks the Picks tab is showing and editing.
function pickUid(){ return proxyActive() ? ST.pickAs : ST.user; }

// While picking for someone, games that have kicked off stay open so a pick
// they sent in before kickoff can still be entered. A locked (closed) week
// stays closed — unlock it in Week Setup first if it really needs changing.
function pickGameLocked(weekId,gid){ return proxyActive() ? !!ST.locked[weekId] : isGameLocked(weekId,gid); }

function setPickAs(uid){
  // Commit anything still in its undo window under the member it belongs to
  // before switching, so no pick lands on the wrong entry.
  if(_undoTimer){ clearTimeout(_undoTimer); _undoTimer=null; }
  _undoPick=null;
  _flushAllPicks();
  var t=document.getElementById("toast"); if(t) t.classList.remove("show");
  ST.pickAs=(uid && uid!==ST.user) ? uid : null;   // picking for yourself is just normal mode
}

// One confirmation / text-entry sheet for every "are you sure" in the app. Lives on
// <body>, outside #root, so a live redraw can't wipe it mid-decision.
function _closeAsk(){ var e=document.getElementById("ask-root"); if(e&&e.parentNode) e.parentNode.removeChild(e); }

function _askSheet(title,body,okLabel,danger,onOk,withInput,placeholder){
  _closeAsk();
  var r=document.createElement("div"); r.id="ask-root";
  r.innerHTML='<div class="ps-back" id="ask-back"></div>'+
    '<div class="ps-sheet ask-sheet" role="dialog" aria-modal="true" aria-label="'+x(title)+'">'+
    '<div class="ask-body"><div class="ask-t">'+x(title)+'</div>'+(body?'<div class="ask-m">'+x(body).replace(/\n/g,"<br>")+'</div>':'')+
    (withInput?'<input id="ask-in" class="ask-in" type="text" maxlength="60" autocomplete="off" placeholder="'+x(placeholder||"")+'"/>':'')+
    '<div class="ask-row"><button class="btn btn-ghost" id="ask-no">Cancel</button>'+
    '<button class="btn '+(danger?'ask-danger':'btn-gold')+'" id="ask-ok">'+x(okLabel||"OK")+'</button></div></div></div>';
  document.body.appendChild(r);
  function done(ok){ var v=withInput?(document.getElementById("ask-in")||{}).value:null; _closeAsk(); if(ok) onOk(v); }
  document.getElementById("ask-back").addEventListener("click",function(){done(false);});
  document.getElementById("ask-no").addEventListener("click",function(){done(false);});
  document.getElementById("ask-ok").addEventListener("click",function(){done(true);});
  r.addEventListener("keydown",function(e){ if(e.key==="Escape") done(false); else if(e.key==="Enter"&&withInput) done(true); });
  var f=withInput?document.getElementById("ask-in"):document.getElementById("ask-no"); if(f) f.focus();
}

function askConfirm(msg,okLabel,danger,onOk){ var parts=String(msg).split("\n\n"); _askSheet(parts[0],parts.slice(1).join("\n\n"),okLabel,danger,onOk,false); }

function askText(title,okLabel,placeholder,onOk){ _askSheet(title,"",okLabel,false,function(v){ v=(v||"").trim(); if(v) onOk(v); },true,placeholder); }

// ── Look: Classic or Broadcast '07 (shared with the other Scorecery apps through localStorage "sc_look") ──
function scLookOn(){ return document.documentElement.classList.contains("th-bc"); }

function scLook(v){
  var on = v === "bc07"; try{ localStorage.setItem("sc_look", on ? "bc07" : "classic"); }catch(_){}
  document.documentElement.classList.toggle("th-bc", on);
  if(on && !document.getElementById("bc-font")){ var l = document.createElement("link"); l.rel = "stylesheet"; l.id = "bc-font"; l.href = "https://fonts.googleapis.com/css2?family=Roboto+Condensed:wght@400;700;800;900&display=swap"; document.head.appendChild(l); }
}

function setLogoEra(era){
  if(!isLogoEra(era)) return;
  var reselect=(ST.logoEra===era);
  ST.logoEra=era;
  // Tapping the era you're already on forces a re-read, which is the escape
  // hatch when new files have just been uploaded.
  if(reselect){
    try{ localStorage.removeItem("logoidx_"+era); }catch(e){}
    _logoIndexState[era]=null; _logoIndex[era]=null;
    toast("Checking for new logos\u2026");
  }
  loadLogoIndex(era);
  if(ST.user && USER_DIR[ST.user]) USER_DIR[ST.user].logoEra=era;
  draw();
  if(DB && ST.user){
    DB.ref("users/"+ST.user+"/logoEra").set(era==="espn"?null:era).catch(function(){
      toast("Could not save your logo choice");
    });
  }
}

// A week counts toward the season once it's "complete": either the admin locked it,
// or every active game in it has a result. This prevents correct picks from silently
// not counting when an admin forgets (or is slow) to lock a finished week.
// ── WEEK WINNER ───────────────────────────────────────────────────────────
// Most points wins. If that's tied, the closest tiebreaker guess takes it; only a
// tie on both splits the week. Players with no guess lose a tiebreak to anyone
// who made one. Until the tiebreaker has an actual result it can't separate
// anyone, so a points tie stays a tie.
function tbMiss(weekId, uid){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  if(tb.actual==null||tb.actual==="") return null;
  var actual=Number(tb.actual); if(isNaN(actual)) return null;
  var g=((ST.picks[weekId]||{})[uid]||{}).tb;
  if(g==null||g==="") return null;
  g=Number(g); if(isNaN(g)) return null;
  return Math.abs(g-actual);
}

function weekWinners(weekId){
  var best=null, top=[];
  (PARTS||[]).forEach(function(p){
    var t=weekScore(weekId,p).total;
    if(best===null||t>best){ best=t; top=[p]; }
    else if(t===best) top.push(p);
  });
  if(best===null||best<=0) return [];               // nobody scored; nothing to award
  if(top.length<2) return top;
  var min=null;
  top.forEach(function(p){ var m=tbMiss(weekId,p); if(m!==null && (min===null||m<min)) min=m; });
  if(min===null) return top;                        // tiebreaker can't separate anyone yet
  return top.filter(function(p){ return tbMiss(weekId,p)===min; });
}

// Did the tiebreaker, rather than points, decide this week?
function weekDecidedByTiebreak(weekId){
  var w=weekWinners(weekId); if(w.length!==1) return false;
  var t=weekScore(weekId,w[0]).total, n=0;
  (PARTS||[]).forEach(function(p){ if(weekScore(weekId,p).total===t) n++; });
  return n>1;
}

// Points for one player's picks against a week's results. The single rule for
// what a pick is worth: a win scores its confidence, a push scores half of it,
// a loss scores nothing. weekScore() applies the same rule per game, and the
// hub total must too or the two pages drift apart.
function picksTotal(picks, results, gids){
  var total=0;
  (gids||GAME_IDS).forEach(function(gid){
    var p=picks[gid], r=results[gid];
    if(!pickComplete(p)||!r) return;
    var c=Number(p.conf)||0;
    if(r==="push") total+=c/2;
    else if(p.side===r) total+=c;
  });
  return total;
}

function _reEsc(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }

function chatIsBot(m){ return !!m && (m.uid===BOT_UID || !!m.bot); }

function chatMuteKey(){ return "cfb_chatmutebot_"+(GROUP_ID||"g"); }

function chatBotMuted(){ try{ return localStorage.getItem(chatMuteKey())==="1"; }catch(e){ return false; } }

function chatSetBotMuted(on){
  try{ if(on) localStorage.setItem(chatMuteKey(),"1"); else localStorage.removeItem(chatMuteKey()); }catch(e){}
}

// Muting drops the announcements (needles, recaps) but keeps the things people
// interact with: game threads and receipts.
function chatHiddenByMute(m){ return chatIsBot(m) && !m.kind && chatBotMuted(); }

function chatMsgById(id){ var m=id&&(ST.chat||{})[id]; if(m) m._id=id; return m||null; }

function chatMain(){ return chatSorted().filter(function(m){ return !m.tid && !chatHiddenByMute(m); }); }

function chatThreadMsgs(tid){ return chatSorted().filter(function(m){ return m.tid===tid; }); }

function chatSeenTs(){
  try{ return Number(localStorage.getItem("cfb_chatseen_"+(GROUP_ID||"g")))||0; }catch(e){ return 0; }
}

// Being @'d or replied to counts as a mention.
function chatMentionsMe(m){
  return !!(ST.user && m && m.uid!==ST.user &&
    ((m.mentions&&m.mentions[ST.user]) || (m.reply&&m.reply.uid===ST.user)));
}

function chatUnreadMentions(){
  var seen=chatSeenTs();
  return chatSorted().filter(function(m){ return (m.ts||0)>seen && chatMentionsMe(m); }).length;
}

function chatSnippet(m){
  var t=String((m&&m.text)||"");
  if(m&&m.kind==="poll") t="📊 "+t;
  t=t.replace(/\s+/g," ").trim();
  return t.length>90?t.slice(0,90)+"…":t;
}

function chatWho(uid){ return uid===ST.user?"You":(nameOf(uid)||"Player"); }

// Any chat write the database refuses ends up here. Permission errors get the
// plain-English version; the code stays in the console for whoever fixes it.
function chatWriteFailed(err, what){
  var code=String((err&&(err.code||err.message))||"").toUpperCase();
  try{ console.warn("[chat] "+what+":", err); }catch(e){}
  if(code.indexOf("PERMISSION")>=0) toast(what+" — the pool's database isn't letting your account post. Ask an admin.");
  else toast(what+" — check your connection and try again.");
}

// ── MENTIONS ──
function chatMembers(){
  return (PARTS||[]).filter(function(u){ var n=nameOf(u); return u && u!==ST.user && n && n!=="(unknown)"; });
}

// A name only counts when it isn't the front of a longer word, so "@Luke Davis"
// doesn't also tag "Luke D".
function chatFindMentions(text){
  var out=null;
  (PARTS||[]).forEach(function(u){
    var n=nameOf(u); if(!n||n==="(unknown)") return;
    if(new RegExp("@"+_reEsc(n)+"(?![a-z0-9])","i").test(String(text))){ out=out||{}; out[u]=true; }
  });
  return out;
}

// Message text → HTML, with @names highlighted. One combined pattern, longest
// name first, so "@Luke D" can't match inside "@Luke Davis".
function chatTextHtml(m){
  var h=x(String(m.text||""));
  var ids=m.mentions?Object.keys(m.mentions):[];
  var byName={}, names=[];
  ids.forEach(function(u){ var n=nameOf(u); if(n&&n!=="(unknown)"){ byName[x(n).toLowerCase()]=u; names.push(x(n)); } });
  if(names.length){
    names.sort(function(a,b){ return b.length-a.length; });
    var re=new RegExp("@("+names.map(_reEsc).join("|")+")(?![a-z0-9])","gi");
    h=h.replace(re,function(all,n){
      var u=byName[n.toLowerCase()];
      return '<span class="ment'+(u===ST.user?" me":"")+'" data-pk="'+x(u)+'">'+all+'</span>';
    });
  }
  return h.replace(/\n/g,"<br>");
}

// ── REACTIONS ──
// One per person per message; picking the same one again removes it.
function chatRxSummary(m){
  var r=m&&m.r; if(!r||typeof r!=="object") return null;
  var by={}, total=0, me=false;
  Object.keys(r).forEach(function(uid){
    var e=r[uid]; if(!e||typeof e!=="string") return;
    (by[e]=by[e]||[]).push(uid); total++;
    if(uid===ST.user) me=true;
  });
  if(!total) return null;
  var list=Object.keys(by).map(function(e){ return {e:e, uids:by[e]}; })
    .sort(function(a,b){ return b.uids.length-a.uids.length; });
  return {list:list, total:total, me:me};
}

function chatReact(id, emoji){
  if(!chatCanPost()||!id) return;
  if(!DB){ toast("Offline — reaction not saved"); return; }
  var m=chatMsgById(id); if(!m) return;
  var cur=(m.r||{})[ST.user];
  var next=(cur===emoji)?null:emoji;
  _chatRxPop=next?id:null;
  DB.ref(BASE+"/chat/"+id+"/r/"+ST.user).set(next).catch(function(e){ chatWriteFailed(e,"Reaction didn't save"); });
}

function chatRxWho(id){
  var rx=chatRxSummary(chatMsgById(id)); if(!rx) return;
  toast(rx.list.map(function(r){
    return r.e+" "+r.uids.map(function(u){ return x(chatWho(u)); }).join(", ");
  }).join("<br>"));
}

// ── REPLIES ──
function chatSetReply(id, focus){
  _chatReplyTo=id||null;
  chatSyncReplyBar();
  if(id&&focus){ var inp=document.getElementById("chat-input"); if(inp) inp.focus(); }
}

function chatSyncReplyBar(){
  var bar=document.getElementById("chat-replybar"); if(!bar) return;
  var m=_chatReplyTo&&chatMsgById(_chatReplyTo);
  if(!m){ _chatReplyTo=null; bar.hidden=true; return; }
  bar.hidden=false;
  document.getElementById("chat-replybar-t").innerHTML=
    'Replying to <b>'+x(m.uid===ST.user?"yourself":(nameOf(m.uid)||"Player"))+'</b> · '+x(chatSnippet(m));
}

function chatJump(id){
  var log=document.getElementById("chat-log");
  var b=log&&log.querySelector('.chat-msg[data-mid="'+id+'"]');
  if(!b){ toast(chatMsgById(id)?"That message is in another thread":"That message is no longer in the chat"); return; }
  log.scrollTop=Math.max(0,b.offsetTop-log.clientHeight/3);
  b.classList.remove("flash"); void b.offsetWidth; b.classList.add("flash");
}

// ── DELETE / COPY ──
function chatCanDelete(m){
  return chatCanPost() && !!m && (m.uid===ST.user || (typeof isGroupAdminByUid==="function" && isGroupAdminByUid()));
}

function chatDelete(id){
  var m=chatMsgById(id); if(!m) return;
  if(!DB){ toast("Offline — not deleted"); return; }
  askConfirm(m.kind==="thread"?"Delete this game thread and all its replies?":"Delete this message for everyone?","Delete",true,function(){ _chatDeleteGo(id,m); });
}

function _chatDeleteGo(id,m){
  var upd={}; upd[id]=null;
  if(m.kind==="thread") chatSorted().forEach(function(r){ if(r.tid===id) upd[r._id]=null; });
  DB.ref(BASE+"/chat").update(upd).catch(function(e){ chatWriteFailed(e,"Couldn't delete that message"); });
  if(_chatReplyTo===id) chatSetReply(null);
  if(_chatThread===id) _chatThread=null;
}

function chatCopy(m){
  var t=String(m.text||"");
  if(m.kind==="poll"){
    var o=(m.poll&&m.poll.opts)||[];
    t+="\n"+Object.keys(o).map(function(k){ return "• "+o[k]; }).join("\n");
  }
  function fallback(){
    try{
      var ta=document.createElement("textarea"); ta.value=t; ta.setAttribute("readonly","");
      ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta);
      ta.select(); document.execCommand("copy"); ta.remove(); toast("Copied");
    }catch(e){ toast("Couldn't copy"); }
  }
  try{
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ toast("Copied"); }, fallback);
    else fallback();
  }catch(e){ fallback(); }
}

function chatRxClose(){
  ["rx-back","rx-pick","rx-acts"].forEach(function(id){ var e=document.getElementById(id); if(e) e.remove(); });
  var f=document.querySelector(".chat-msg.rx-focus"); if(f) f.classList.remove("rx-focus");
}

function chatMenuOpen(bubble){
  chatRxClose();
  var id=bubble&&bubble.getAttribute("data-mid"); if(!id) return;
  if(!bubble.isConnected){ bubble=document.querySelector('#chat-log .chat-msg[data-mid="'+id+'"]'); if(!bubble) return; }
  var m=chatMsgById(id); if(!m) return;
  var can=chatCanPost(), isCard=(m.kind==="thread"&&_chatThread!==id);
  _chatMenuAt=Date.now();
  try{ if(window.getSelection) window.getSelection().removeAllRanges(); }catch(e){}
  bubble.classList.add("rx-focus");

  var back=document.createElement("div");
  back.className="rx-back"; back.id="rx-back";
  back.addEventListener("click", function(){
    // The finger that opened the menu lifts onto the backdrop; don't let that close it.
    if(Date.now()-_chatSuppressClick<450) return;
    chatRxClose();
  });
  back.addEventListener("touchmove", function(ev){ ev.preventDefault(); }, {passive:false});
  document.body.appendChild(back);

  var pick=null;
  if(can){
    var mine=(m.r||{})[ST.user]||null;
    pick=document.createElement("div");
    pick.className="rx-pick"; pick.id="rx-pick";
    pick.innerHTML=CHAT_RX.map(function(e){
      return '<button class="rx-opt'+(e===mine?" sel":"")+'" data-e="'+e+'">'+e+'</button>';
    }).join("");
    pick.addEventListener("click", function(ev){
      var b=ev.target.closest(".rx-opt"); if(!b) return;
      chatReact(id, b.getAttribute("data-e")); chatRxClose();
    });
    document.body.appendChild(pick);
  }

  var acts=[];
  if(can&&!isCard) acts.push({k:"reply", l:"Reply", i:"↩︎"});
  if(isCard) acts.push({k:"open", l:"Open thread", i:"›"});
  if(!isCard) acts.push({k:"copy", l:"Copy", i:"⧉"});
  if(chatCanDelete(m)) acts.push({k:"del", l:"Delete", i:"🗑", d:1});
  var box=document.createElement("div");
  box.className="rx-acts"; box.id="rx-acts";
  box.innerHTML=acts.map(function(a){
    return '<button class="rx-act'+(a.d?" danger":"")+'" data-k="'+a.k+'"><span>'+a.l+'</span><span>'+a.i+'</span></button>';
  }).join("");
  box.addEventListener("click", function(ev){
    var b=ev.target.closest(".rx-act"); if(!b) return;
    var k=b.getAttribute("data-k");
    chatRxClose();
    if(k==="reply") chatSetReply(id, true);
    else if(k==="copy") chatCopy(m);
    else if(k==="del") chatDelete(id);
    else if(k==="open") chatOpenThread(id);
  });
  document.body.appendChild(box);

  // Emoji row above the bubble, actions below, iMessage-style; flip and clamp
  // when the bubble sits near an edge.
  var vv=window.visualViewport, vh=(vv&&vv.height)||window.innerHeight;
  var vw=document.documentElement.clientWidth;
  var r=bubble.getBoundingClientRect();
  var ph=pick?pick.offsetHeight:0, pw=pick?pick.offsetWidth:0, ah=box.offsetHeight, aw=box.offsetWidth;
  var pTop=r.top-ph-8, aTop=r.bottom+8;
  if(pick && pTop<60){ pTop=r.bottom+8; aTop=pTop+ph+6; }
  if(aTop+ah>vh-8){ aTop=(pick?pTop:r.top)-ah-6; }
  function clampY(t,hh){ return Math.max(8, Math.min(t, vh-hh-8)); }
  function alignX(w){
    var l=bubble.classList.contains("mine") ? r.right-w
        : bubble.classList.contains("bot") ? r.left+(r.width-w)/2 : r.left;
    return Math.max(8, Math.min(l, vw-w-8));
  }
  if(pick){ pick.style.top=Math.round(clampY(pTop,ph))+"px"; pick.style.left=Math.round(alignX(pw))+"px"; }
  box.style.top=Math.round(clampY(aTop,ah))+"px"; box.style.left=Math.round(alignX(aw))+"px";
}

// ── LONG BOT POSTS ──
// "X just cost thirteen names a combined N points" becomes a count; any other
// long post is clamped. Either opens with a tap.
function chatBotBody(m){
  var t=String(m.text||""), id=m._id, open=!!_chatExpanded[id];
  var mm=t.match(/^(\S+\s+)?(.+?) just cost (.+) a combined (\d+) points\.?$/);
  if(mm){
    var names=mm[3].split(/,\s*|\s+&\s+/).filter(Boolean);
    if(names.length>=5){
      if(open) return '<div class="chat-text">'+chatTextHtml(m)+'</div><button class="chat-more" data-more="'+x(id)+'">Hide names ▴</button>';
      var me=ST.user&&nameOf(ST.user), incl=me&&names.indexOf(me)>=0;
      return '<div class="chat-text">'+x((mm[1]||"")+mm[2]+" just cost "+names.length+" players a combined "+mm[4]+" points.")+
             (incl?' <b>Including you.</b>':'')+'</div>'+
             '<button class="chat-more" data-more="'+x(id)+'">Show names ▾</button>';
    }
  }
  var long=t.length>260 || (t.match(/\n/g)||[]).length>5;
  if(long) return '<div class="chat-text'+(open?'':' chat-clamp')+'">'+chatTextHtml(m)+'</div>'+
                  '<button class="chat-more" data-more="'+x(id)+'">'+(open?"Show less ▴":"Show more ▾")+'</button>';
  return '<div class="chat-text">'+chatTextHtml(m)+'</div>';
}

// ── POLLS ──
function chatPollOpts(m){
  var o=(m.poll&&m.poll.opts)||[];
  return Array.isArray(o)?o.slice():Object.keys(o).sort().map(function(k){ return o[k]; });
}

function chatPollHtml(m){
  var opts=chatPollOpts(m), v=m.v||{}, counts=opts.map(function(){ return 0; }), total=0;
  var mine=v[ST.user]; mine=(mine===undefined||mine===null)?-1:Number(mine);
  Object.keys(v).forEach(function(u){ var i=Number(v[u]); if(i>=0&&i<opts.length){ counts[i]++; total++; } });
  var h='<div class="poll-tag">📊 Poll</div><div class="poll-q">'+x(m.text)+'</div>';
  opts.forEach(function(o,i){
    var pct=total?Math.round(counts[i]*100/total):0, me=(mine===i);
    h+='<button class="poll-opt'+(me?" mine":"")+'" data-poll="'+x(m._id)+'" data-i="'+i+'">'+
       '<span class="poll-fill" style="width:'+pct+'%"></span>'+
       '<span class="poll-lbl">'+(me?"✓ ":"")+x(o)+'</span>'+
       '<span class="poll-n">'+(total?counts[i]+" · "+pct+"%":"")+'</span></button>';
  });
  h+='<div class="poll-foot" data-voters="'+x(m._id)+'">'+total+' vote'+(total!==1?'s':'')+
     (total?' · see who':'')+(chatCanPost()?' · tap to '+(mine>=0?'change':'vote'):'')+'</div>';
  return h;
}

function chatVote(id,i){
  if(!chatCanPost()) return;
  if(!DB){ toast("Offline — vote not saved"); return; }
  var m=chatMsgById(id); if(!m) return;
  var cur=(m.v||{})[ST.user];
  var next=(cur!==undefined&&cur!==null&&Number(cur)===i)?null:i;
  DB.ref(BASE+"/chat/"+id+"/v/"+ST.user).set(next).catch(function(e){ chatWriteFailed(e,"Vote didn't save"); });
}

function chatPollVoters(id){
  var m=chatMsgById(id); if(!m) return;
  var opts=chatPollOpts(m), v=m.v||{}, by=opts.map(function(){ return []; });
  Object.keys(v).forEach(function(u){ var i=Number(v[u]); if(by[i]) by[i].push(chatWho(u)); });
  var lines=opts.map(function(o,i){ return by[i].length?("<b>"+x(o)+":</b> "+by[i].map(x).join(", ")):""; }).filter(Boolean);
  if(lines.length) toast(lines.join("<br>"));
}

function chatSheetClose(){
  ["cs-back","cs-sheet"].forEach(function(id){ var e=document.getElementById(id); if(e) e.remove(); });
}

function chatSheet(html){
  chatSheetClose();
  var back=document.createElement("div"); back.className="cs-back"; back.id="cs-back";
  back.addEventListener("click", chatSheetClose);
  var s=document.createElement("div"); s.className="cs-sheet"; s.id="cs-sheet";
  s.innerHTML='<button class="cs-x" id="cs-x" aria-label="Close">✕</button>'+html;
  document.body.appendChild(back); document.body.appendChild(s);
  document.getElementById("cs-x").addEventListener("click", chatSheetClose);
  return s;
}

function chatPollOpen(){
  if(!chatCanPost()) return;
  var s=chatSheet(
    '<div class="cs-h">📊 New poll</div>'+
    '<div class="cs-sub">'+(_chatThread?"Posts in this game thread":"Everyone in the pool can vote")+'</div>'+
    '<input class="cs-in" id="poll-q" maxlength="140" placeholder="Ask the group…" autocomplete="off">'+
    '<div id="poll-opts">'+
      '<input class="cs-in poll-o" maxlength="60" placeholder="Option 1" autocomplete="off">'+
      '<input class="cs-in poll-o" maxlength="60" placeholder="Option 2" autocomplete="off">'+
    '</div>'+
    '<div class="cs-row"><button class="cs-btn ghost" id="poll-add">+ Add option</button>'+
    '<button class="cs-btn" id="poll-post">Post poll</button></div>');
  s.querySelector("#poll-add").addEventListener("click", function(){
    var box=document.getElementById("poll-opts"), n=box.querySelectorAll(".poll-o").length;
    if(n>=4){ toast("Four options max"); return; }
    var i=document.createElement("input");
    i.className="cs-in poll-o"; i.maxLength=60; i.placeholder="Option "+(n+1); i.autocomplete="off";
    box.appendChild(i); i.focus();
    if(n+1>=4) this.style.visibility="hidden";
  });
  s.querySelector("#poll-post").addEventListener("click", function(){
    var q=document.getElementById("poll-q").value.trim();
    var seen={}, opts=[];
    Array.prototype.forEach.call(document.querySelectorAll("#poll-opts .poll-o"), function(i){
      var v=i.value.trim(); if(v&&!seen[v.toLowerCase()]){ seen[v.toLowerCase()]=1; opts.push(v); }
    });
    if(!q){ toast("Add a question"); return; }
    if(opts.length<2){ toast("Add at least two options"); return; }
    if(!DB){ toast("Offline — poll not posted"); return; }
    var msg={uid:ST.user, text:q, ts:Date.now(), kind:"poll", poll:{opts:opts}};
    if(_chatThread) msg.tid=_chatThread;
    DB.ref(BASE+"/chat").push().set(msg).catch(function(e){ chatWriteFailed(e,"Poll didn't post"); });
    chatSheetClose();
  });
  setTimeout(function(){ var q=document.getElementById("poll-q"); if(q) q.focus(); }, 50);
}

// ── TAP A NAME → THEIR PICKS ──
// Same privacy rule as the Group tab: someone else's pick stays hidden until
// that game kicks off. Your own are always visible.
function chatPicksOpen(uid){
  if(!uid||uid===BOT_UID||PUBLIC_VIEW) return;
  var wk=ST.curWeek||displayWeekId(); if(!wk) return;
  var games=ST.games[wk]||{}, results=ST.results[wk]||{}, picks=((ST.picks[wk]||{})[uid])||{};
  var mine=(uid===ST.user), rows=[], hidden=0, won=0, alive=0;
  activeGames(wk).forEach(function(gid){
    var pk=picks[gid]; if(!pickComplete(pk)) return;
    if(!mine && !isGameLocked(wk,gid)){ hidden++; return; }
    rows.push({gid:gid, g:games[gid], pk:pk, conf:Number(pk.conf)||0});
  });
  rows.sort(function(a,b){ return b.conf-a.conf; });
  var h='<div class="cs-h">'+pem(uid)+x(nameOf(uid)||"Player")+'</div>';
  h+='<div class="cs-sub">'+x(ST.weekLabels&&ST.weekLabels[wk]||"This week")+' picks</div>';
  if(!rows.length&&!hidden) h+='<div class="pk-hidden">No picks in yet this week.</div>';
  rows.forEach(function(r){
    var g=r.g, side=r.pk.side, team=side==="away"?g.away:g.home, opp=side==="away"?g.home:g.away;
    var res=results[r.gid], st, cls;
    if(res==="push"){ st="Push"; cls="p"; }
    else if(res){ if(res===side){ st="+"+r.conf; cls="w"; won+=r.conf; } else { st="✕"; cls="l"; } }
    else if(isGameLocked(wk,r.gid)){ st="Live"; cls="live"; alive+=r.conf; }
    else { st=chatTime(parseKickoffTs(g))||"Upcoming"; cls="p"; alive+=r.conf; }
    h+='<div class="pk-row"><div class="pk-conf">'+r.conf+'</div>'+
       '<div class="pk-team">'+x(team)+' <span style="color:var(--muted);font-weight:800">'+x(spreadLabel(g,side))+'</span>'+
       '<span class="pk-vs">'+(side==="away"?"at ":"vs ")+x(opp)+'</span></div>'+
       '<div class="pk-st '+cls+'">'+x(st)+'</div></div>';
  });
  if(hidden) h+='<div class="pk-hidden">🔒 '+hidden+' more pick'+(hidden!==1?'s':'')+' hidden until kickoff</div>';
  if(rows.length) h+='<div class="pk-tot"><span>'+won+' pts won</span><span style="color:var(--muted)">'+alive+' still in play</span></div>';
  h+='<div class="cs-row" style="margin-top:10px"><span></span><button class="cs-btn ghost" id="pk-season">Season stats ›</button></div>';
  var s=chatSheet(h);
  s.querySelector("#pk-season").addEventListener("click", function(){ chatSheetClose(); ST.statsUid=uid; draw(); });
}

// ── GAME THREADS ──
function chatThreadGame(m){ return (m&&m.wk&&m.gid)?((ST.games[m.wk]||{})[m.gid]||null):null; }

function chatGameStakes(wk,gid){
  var pts=0, a=0, hm=0;
  (PARTS||[]).forEach(function(p){
    var pk=((ST.picks[wk]||{})[p]||{})[gid]; if(!pickComplete(pk)) return;
    pts+=Number(pk.conf)||0; if(pk.side==="away") a++; else hm++;
  });
  return {pts:pts, away:a, home:hm};
}

function chatGameStatus(wk,gid){
  var g=(ST.games[wk]||{})[gid]; if(!g) return "";
  var res=(ST.results[wk]||{})[gid];
  if(res){
    var sc=(g.awayScore!=null&&g.homeScore!=null)?(g.away+" "+g.awayScore+", "+g.home+" "+g.homeScore):"";
    return "Final"+(sc?" · "+sc:"")+" · "+(res==="push"?"Push":(res==="away"?g.away:g.home)+" covered");
  }
  var ts=parseKickoffTs(g);
  if(ts&&Date.now()<ts) return "Kickoff "+chatTime(ts);
  return "🔴 In progress";
}

function chatThreadMeta(m){
  var g=chatThreadGame(m); if(!g) return "";
  var st=chatGameStatus(m.wk,m.gid), k=chatGameStakes(m.wk,m.gid), bits=[st];
  if(k.pts) bits.push(k.pts+" pool pts riding");
  // The split gives away picks, so only once the game has kicked off.
  if(isGameLocked(m.wk,m.gid)&&(k.away||k.home)) bits.push(k.away+" on "+g.away+", "+k.home+" on "+g.home);
  return bits.join(" · ");
}

function chatThreadCard(m, isRoot){
  var g=chatThreadGame(m), title=g?(g.away+" at "+g.home):String(m.text||"");
  var h='<div class="chat-who">'+pem(m.uid)+'Game thread</div>';
  h+='<div class="thread-title">🏈 '+x(title)+'</div>';
  h+='<div class="thread-meta">'+x(chatThreadMeta(m))+'</div>';
  if(!isRoot){
    var rep=chatThreadMsgs(m._id), last=rep[rep.length-1];
    if(last) h+='<div class="thread-last"><b>'+x(chatIsBot(last)?"Scorecery":chatWho(last.uid))+':</b> '+x(chatSnippet(last))+'</div>';
    h+='<span class="thread-open">'+(rep.length?rep.length+" repl"+(rep.length===1?"y":"ies")+" · ":"")+'Open thread ›</span>';
  }
  return h;
}

function chatOpenThread(id){
  if(!chatMsgById(id)) return;
  _chatThread=id; _chatReplyTo=null; chatRxClose(); draw();
}

function chatCloseThread(){ _chatThread=null; _chatReplyTo=null; draw(); }

function chatThreadsTick(){
  if(!DB||PUBLIC_VIEW||!chatOn()) return;
  if(!(typeof isGroupAdminByUid==="function" && isGroupAdminByUid())) return;
  var wk=ST.curWeek||displayWeekId(); if(!wk||!ST.games[wk]) return;
  var res=ST.results[wk]||{}, now=Date.now();
  activeGames(wk).map(function(gid){ return {gid:gid, s:chatGameStakes(wk,gid)}; })
    .filter(function(o){ return o.s.pts>0; })
    .sort(function(a,b){ return b.s.pts-a.s.pts; })
    .slice(0,CHAT_THREADS_PER_WEEK)
    .forEach(function(o){
      if(res[o.gid]) return;
      var g=ST.games[wk][o.gid], ts=parseKickoffTs(g); if(!ts) return;
      if(now<ts-30*60000 || now>ts+5*3600000) return;
      botPost("thread_"+wk+"_"+o.gid,
        "🏈 Game thread: "+g.away+" at "+g.home+". "+o.s.pts+" pool points riding on this one.",
        {kind:"thread", wk:wk, gid:o.gid});
    });
}

// ── RECEIPTS ──
// When a game grades, find the most confident player who talked up the team
// that failed to cover, and quote them.
function _teamRe(name){
  var n=String(name||"").replace(/\s*\(.*?\)\s*/g," ").trim();
  if(n.length<3) return null;
  return new RegExp("(^|[^a-z0-9])"+_reEsc(n)+"([^a-z0-9]|$)","i");
}

function chatReceipt(wk,gid,result){
  if(!result||result==="push") return;
  var g=(ST.games[wk]||{})[gid]; if(!g) return;
  var loseSide=(result==="away")?"home":"away", loser=g[loseSide];
  var re=_teamRe(loser); if(!re) return;
  var now=Date.now(), best=null;
  chatSorted().forEach(function(m){
    if(chatIsBot(m)||m.kind) return;
    if(now-(m.ts||0)>7*86400000) return;
    var pk=((ST.picks[wk]||{})[m.uid]||{})[gid];
    if(!pickComplete(pk)||pk.side!==loseSide) return;
    if(!re.test(m.text||"")) return;
    var c=Number(pk.conf)||0;
    if(!best||c>best.c||(c===best.c&&(m.ts||0)>(best.m.ts||0))) best={m:m, c:c};
  });
  if(!best) return;
  var name=nameOf(best.m.uid)||"Someone", rnd=_recapRand(wk+gid+"receipt");
  var text=_pick(rnd,[
    "🧾 Receipt. "+loser+" didn't cover — "+name+" had "+best.c+" on them.",
    "🧾 Pulling this one back up. "+loser+" didn't cover. "+best.c+" points, "+name+".",
    "🧾 Aged like milk: "+name+" had "+best.c+" on "+loser+"."
  ]);
  botPost("receipt_"+wk+"_"+gid, text,
    {kind:"receipt", reply:{id:best.m._id, uid:best.m.uid, text:chatSnippet(best.m)}});
}

function chatThreadFinal(wk,gid){
  var th=chatSorted().filter(function(m){ return m.kind==="thread"&&m.wk===wk&&m.gid===gid; })[0];
  if(!th) return;
  botPost("threadfinal_"+wk+"_"+gid, "🏁 "+chatGameStatus(wk,gid), {kind:"final", tid:th._id});
}

// Called wherever a result is auto-posted.
function chatAfterFinal(wk,gid,result){
  try{ chatReceipt(wk,gid,result); }catch(e){}
  try{ chatThreadFinal(wk,gid); }catch(e){}
}

function chatTypingPing(){
  if(!DB||!chatCanPost()||_typingBlocked) return;
  var now=Date.now(); if(now-_typingLast<2500) return;
  _typingLast=now;
  var ref=DB.ref(BASE+"/typing/"+ST.user);
  if(!_typingOn){ try{ ref.onDisconnect().remove(); }catch(e){} _typingOn=true; }
  ref.set({ts:now, tid:_chatThread||""}).catch(function(){ _typingBlocked=true; _typingOn=false; });
}

function chatTypingStop(){
  if(!_typingOn||!DB) return;
  _typingOn=false; _typingLast=0;
  DB.ref(BASE+"/typing/"+ST.user).remove().catch(function(){});
}

function chatTypingIn(v){
  v=v||{}; var now=Date.now(), old=ST.typing||{};
  Object.keys(v).forEach(function(u){
    var e=v[u]||{};
    if(_typingFirst){ if(Math.abs(now-(e.ts||0))<10000) _typingSeen[u]=now; }
    else if(!old[u]||old[u].ts!==e.ts) _typingSeen[u]=now;
  });
  _typingFirst=false;
  ST.typing=v;
  chatTypingRender();
}

function chatTypingWho(){
  var now=Date.now(), t=ST.typing||{};
  return Object.keys(t).filter(function(u){
    return u!==ST.user && _typingSeen[u] && now-_typingSeen[u]<6000 && ((t[u]||{}).tid||"")===(_chatThread||"");
  });
}

function chatTypingInner(){
  var w=chatTypingWho(); if(!w.length) return "";
  var n=w.map(function(u){ return nameOf(u)||"Someone"; });
  var who=n.length===1?n[0]:n.length===2?(n[0]+" and "+n[1]):(n.length+" people");
  return x(who)+(n.length===1?" is":" are")+' typing<span class="tdots"><span></span><span></span><span></span></span>';
}

function chatTypingRender(){
  var el=document.getElementById("chat-typing"); if(!el) return;
  var inner=chatTypingInner();
  el.classList.toggle("on", !!inner);
  if(inner) el.innerHTML=inner;
}

// ── RENDER ──
function chatSameGroup(a,b){
  return !!(a&&b) && !chatIsBot(a) && !chatIsBot(b) && !a.kind && !b.kind &&
         a.uid===b.uid && Math.abs((b.ts||0)-(a.ts||0))<5*60000;
}

function chatHeadHtml(){
  var h='<div class="chat-head" data-part="head">';
  if(_chatThread){
    var m=chatMsgById(_chatThread), g=chatThreadGame(m);
    h+='<button class="chat-back" id="b-chat-back">‹ Chat</button>';
    h+='<div class="chat-head-t"><b>🏈 '+x(g?(g.away+" at "+g.home):"Game thread")+'</b>'+
       '<span class="chat-head-s">'+x(chatThreadMeta(m))+'</span></div>';
  } else {
    var muted=chatBotMuted();
    h+='<div class="chat-head-t">'+(chatCanPost()?"Double-tap to react · swipe → to reply":"Pool chat")+'</div>';
    h+='<button class="chat-head-btn'+(muted?"":" on")+'" id="b-chat-mute">🔮 Bot posts: '+(muted?"Muted":"On")+'</button>';
  }
  return h+'</div>';
}

function chatLogInner(list){
  if(!list.length) return '<div class="chat-empty">No messages yet — say something.</div>';
  var can=chatCanPost();
  // The divider goes above the first message from someone else since last visit.
  var divAt=-1, newN=0;
  if(!_chatThread && _chatDividerTs){
    list.forEach(function(m,i){
      if((m.ts||0)>_chatDividerTs && m.uid!==ST.user){ newN++; if(divAt<0) divAt=i; }
    });
  }
  var h='';
  list.forEach(function(m,i){
    if(i===divAt) h+='<div class="chat-new" id="chat-new">'+newN+' new message'+(newN!==1?'s':'')+'</div>';
    var prev=list[i-1], next=list[i+1];
    var cont=chatSameGroup(prev,m) && i!==divAt;
    var lastInGroup=!(chatSameGroup(m,next) && i+1!==divAt);
    var mine=(m.uid===ST.user), isBot=chatIsBot(m), rx=chatRxSummary(m);
    var isThread=(m.kind==="thread"), isRoot=isThread&&_chatThread===m._id;
    var cls="chat-msg"+(mine?" mine":"")+(isBot?" bot":"")+(rx?" has-rx":"")+(cont?" cont":"")+
            (m.kind==="poll"?" poll":"")+(isThread?" thread"+(isRoot?" root":""):"")+
            (chatMentionsMe(m)?" ment-me":"");
    h+='<div class="'+cls+'" data-mid="'+x(m._id)+'"'+(isThread&&!isRoot?' data-thread="'+x(m._id)+'"':'')+'>';
    if(can&&!isThread) h+='<span class="swipe-ico" aria-hidden="true">↩︎</span>';
    if(rx){
      h+='<div class="chat-rx'+(rx.me?" me":"")+(_chatRxPop===m._id?" pop":"")+'" data-rx="'+x(m._id)+'">';
      rx.list.slice(0,3).forEach(function(r){ h+='<span>'+r.e+'</span>'; });
      if(rx.total>1) h+='<span class="chat-rx-n">'+rx.total+'</span>';
      h+='</div>';
    }
    if(isThread){
      h+=chatThreadCard(m, isRoot);
    } else {
      if(!mine && !cont){
        if(isBot) h+='<div class="chat-who">'+pem(m.uid)+x(nameOf(m.uid)||"Scorecery")+'</div>';
        else h+='<div class="chat-who" data-pk="'+x(m.uid)+'">'+pem(m.uid)+x(nameOf(m.uid)||"Player")+'</div>';
      }
      if(m.reply&&m.reply.id){
        h+='<div class="chat-quote" data-jump="'+x(m.reply.id)+'">'+
           '<div class="chat-quote-who">↩︎ '+x(chatWho(m.reply.uid))+'</div>'+
           '<div class="chat-quote-t">'+x(m.reply.text||"")+'</div></div>';
      }
      if(m.kind==="poll") h+=chatPollHtml(m);
      else if(isBot) h+=chatBotBody(m);
      else h+='<div class="chat-text">'+chatTextHtml(m)+'</div>';
    }
    if(lastInGroup) h+='<div class="chat-when">'+x(chatTime(m.ts))+'</div>';
    h+='</div>';
  });
  return h;
}

function chatBarHtml(){
  var h='<div class="chat-bar" data-part="bar">';
  h+='<div class="ment-list" id="ment-list" hidden></div>';
  h+='<div class="chat-replybar" id="chat-replybar" hidden><div class="chat-replybar-t" id="chat-replybar-t"></div>'+
     '<button class="chat-replybar-x" id="b-reply-x" aria-label="Cancel reply">✕</button></div>';
  h+='<div class="chat-row">';
  h+='<button class="chat-plus" id="b-chat-poll" aria-label="New poll" title="New poll">📊</button>';
  h+='<input class="chat-input" id="chat-input" maxlength="'+CHAT_MAX+'" placeholder="'+
     (_chatThread?"Reply in thread…":"Message the group…")+'" autocomplete="off">';
  h+='<button class="chat-send" id="b-chat-send">Send</button>';
  h+='</div></div>';
  return h;
}

// draw() rebuilds the whole page, which on the chat tab would wipe a half-typed
// message and drop the keyboard every time anyone posts, reacts or types. When
// the chat is already on screen in the same mode, swap everything around the
// composer and leave the composer itself — and its focus — alone.
// Returns true when it had to rebuild the chat from scratch.
function _paintRoot(h){
  var root=document.getElementById("root");
  var oldPage=root.querySelector(".chat-page");
  if(oldPage && oldPage.parentNode===root && ST.page==="chat"){
    var tmp=document.createElement("div"); tmp.innerHTML=h;
    var newPage=tmp.querySelector(".chat-page");
    if(newPage && newPage.parentNode===tmp &&
       newPage.getAttribute("data-sig")===oldPage.getAttribute("data-sig")){
      var kids=Array.prototype.slice.call(tmp.childNodes), at=kids.indexOf(newPage);
      Array.prototype.slice.call(root.childNodes).forEach(function(n){ if(n!==oldPage) root.removeChild(n); });
      kids.slice(0,at).forEach(function(n){ root.insertBefore(n, oldPage); });
      kids.slice(at+1).forEach(function(n){ root.appendChild(n); });
      ["head","typing"].forEach(function(p){
        var o=oldPage.querySelector('[data-part="'+p+'"]'), n=newPage.querySelector('[data-part="'+p+'"]');
        if(o&&n) o.replaceWith(n);
      });
      var ol=oldPage.querySelector('[data-part="log"]'), nl=newPage.querySelector('[data-part="log"]');
      if(ol&&nl){
        ol.innerHTML=nl.innerHTML;
        ol.setAttribute("data-last", nl.getAttribute("data-last")||"");
        ol.setAttribute("data-lastmine", nl.getAttribute("data-lastmine")||"0");
      }
      return false;
    }
  }
  root.innerHTML=h;
  return true;
}

// Chat wiring. Elements that survive a repaint are flagged so they're only wired once.
function bindChatUI(){
  var el=document.getElementById("b-chat-mute");
  if(el&&!el._b){ el._b=1; el.addEventListener("click",function(){
    var on=!chatBotMuted(); chatSetBotMuted(on);
    toast(on?"🔮 Bot posts muted on this device":"🔮 Bot posts back on"); draw();
  }); }
  el=document.getElementById("b-chat-back");
  if(el&&!el._b){ el._b=1; el.addEventListener("click", chatCloseThread); }

  var log=document.getElementById("chat-log");
  if(log&&!log._b){ log._b=1; bindChatLog(log); }

  var inp=document.getElementById("chat-input");
  if(inp&&!inp._b){
    inp._b=1;
    var list=document.getElementById("ment-list");
    var send=function(){ if(chatSend(inp.value)){ inp.value=""; chatMentHide(); } };
    inp.addEventListener("keydown",function(ev){
      if(ev.key==="Enter"&&!ev.shiftKey){
        ev.preventDefault();
        if(list&&!list.hidden){ var f=list.querySelector(".ment-opt"); if(f){ chatMentInsert(inp, f.getAttribute("data-u")); return; } }
        send();
      } else if(ev.key==="Escape"){ chatMentHide(); }
    });
    inp.addEventListener("input",function(){
      chatMentUpdate(inp);
      if(inp.value.trim()) chatTypingPing(); else chatTypingStop();
    });
    inp.addEventListener("blur",function(){ setTimeout(chatMentHide,150); chatTypingStop(); });
    var sb=document.getElementById("b-chat-send");
    // Keep the keyboard up after Send, like Messages.
    sb.addEventListener("mousedown",function(ev){ ev.preventDefault(); });
    sb.addEventListener("click",function(){ send(); });
    document.getElementById("b-chat-poll").addEventListener("click", chatPollOpen);
    document.getElementById("b-reply-x").addEventListener("mousedown",function(ev){ ev.preventDefault(); });
    document.getElementById("b-reply-x").addEventListener("click",function(){ chatSetReply(null); });
    if(list){
      list.addEventListener("mousedown",function(ev){ ev.preventDefault(); });
      list.addEventListener("click",function(ev){
        var b=ev.target.closest(".ment-opt"); if(b) chatMentInsert(inp, b.getAttribute("data-u"));
      });
    }
  }
}

function chatMentHide(){ var l=document.getElementById("ment-list"); if(l){ l.hidden=true; l.innerHTML=""; } }

function chatMentUpdate(inp){
  var list=document.getElementById("ment-list"); if(!list) return;
  var pos=inp.selectionStart==null?inp.value.length:inp.selectionStart;
  var mm=inp.value.slice(0,pos).match(/(^|\s)@([^@\n]{0,24})$/);
  if(!mm){ chatMentHide(); return; }
  var q=mm[2].toLowerCase();
  var c=chatMembers().filter(function(u){
    var n=nameOf(u).toLowerCase();
    return !q || n.indexOf(q)===0 || n.split(/\s+/).some(function(w){ return w.indexOf(q)===0; });
  }).sort(function(a,b){ return nameOf(a).localeCompare(nameOf(b)); }).slice(0,5);
  if(!c.length){ chatMentHide(); return; }
  list._start=pos-mm[2].length-1;
  list.innerHTML=c.map(function(u,i){
    return '<button class="ment-opt'+(i===0?" hi":"")+'" data-u="'+x(u)+'">'+pem(u)+x(nameOf(u))+'</button>';
  }).join("");
  list.hidden=false;
}

function chatMentInsert(inp,u){
  var list=document.getElementById("ment-list"); if(!list||list._start==null) return;
  var pos=inp.selectionStart==null?inp.value.length:inp.selectionStart, name=nameOf(u);
  inp.value=inp.value.slice(0,list._start)+"@"+name+" "+inp.value.slice(pos);
  var np=list._start+name.length+2;
  try{ inp.setSelectionRange(np,np); }catch(e){}
  chatMentHide(); inp.focus();
}

function bindChatLog(log){
  // Taps: badges, toggles, polls, quotes and names first; then double-tap on a bubble.
  log.addEventListener("click", function(ev){
    if(Date.now()-_chatSuppressClick<450) return;
    var t=ev.target, el;
    if((el=t.closest(".chat-rx"))){ chatRxWho(el.getAttribute("data-rx")); _chatTap.id=null; return; }
    if((el=t.closest("[data-more]"))){ var k=el.getAttribute("data-more"); _chatExpanded[k]=!_chatExpanded[k]; draw(); return; }
    if((el=t.closest(".poll-opt"))){ chatVote(el.getAttribute("data-poll"), Number(el.getAttribute("data-i"))); return; }
    if((el=t.closest("[data-voters]"))){ chatPollVoters(el.getAttribute("data-voters")); return; }
    if((el=t.closest("[data-jump]"))){ chatJump(el.getAttribute("data-jump")); return; }
    if((el=t.closest("[data-pk]"))){ chatPicksOpen(el.getAttribute("data-pk")); return; }
    var b=t.closest(".chat-msg"); if(!b) return;
    var th=b.getAttribute("data-thread");
    if(th){ chatOpenThread(th); return; }        // a thread card opens on one tap
    var id=b.getAttribute("data-mid"), now=Date.now();
    if(_chatTap.id===id && now-_chatTap.t<350){ _chatTap.id=null; chatMenuOpen(b); }
    else _chatTap={id:id, t:now};
  });
  // Desktop: right-click opens the menu; a double-click shouldn't highlight a word.
  log.addEventListener("contextmenu", function(ev){
    var b=ev.target.closest(".chat-msg"); if(!b) return;
    ev.preventDefault(); chatMenuOpen(b);
  });
  log.addEventListener("mousedown", function(ev){
    if(ev.detail>1 && ev.target.closest(".chat-msg")) ev.preventDefault();
  });
  log.addEventListener("scroll", function(){
    if(document.getElementById("rx-pick")||document.getElementById("rx-acts")){
      if(Date.now()-_chatMenuAt>300) chatRxClose();
    }
  }, {passive:true});

  // Touch: hold for the menu, swipe right to reply. Direction is decided on the
  // first few pixels so a vertical scroll never turns into a swipe.
  var g=null;
  log.addEventListener("touchstart", function(ev){
    if(ev.touches.length!==1){ g=null; return; }
    var b=ev.target.closest(".chat-msg"); if(!b){ g=null; return; }
    var t=ev.touches[0];
    g={b:b, x:t.clientX, y:t.clientY, dx:0, swipe:false, scroll:false, lp:false};
    var mine=g;
    g.timer=setTimeout(function(){
      if(g===mine && !g.swipe && !g.scroll){ g.lp=true; _chatSuppressClick=Date.now(); chatMenuOpen(b); }
    }, 430);
  }, {passive:true});
  log.addEventListener("touchmove", function(ev){
    if(!g) return;
    var t=ev.touches[0], dx=t.clientX-g.x, dy=t.clientY-g.y;
    if(!g.swipe && !g.scroll && (Math.abs(dx)>8||Math.abs(dy)>8)){
      clearTimeout(g.timer);
      if(dx>8 && Math.abs(dx)>Math.abs(dy)*1.3 && chatCanPost() && !g.b.hasAttribute("data-thread")) g.swipe=true;
      else g.scroll=true;
    }
    if(g.swipe){
      ev.preventDefault();
      g.dx=Math.max(0,Math.min(dx,95));
      g.b.style.transition="none";
      g.b.style.transform="translateX("+Math.round(g.dx*0.75)+"px)";
      var ic=g.b.querySelector(".swipe-ico");
      if(ic){ ic.style.opacity=String(Math.min(1,g.dx/55)); ic.classList.toggle("go", g.dx>=60); }
    }
  }, {passive:false});
  function end(ev){
    if(!g) return;
    clearTimeout(g.timer);
    if(g.lp){ _chatSuppressClick=Date.now(); if(ev&&ev.cancelable) ev.preventDefault(); }
    if(g.swipe){
      var b=g.b, go=g.dx>=60;
      b.style.transition="transform .2s ease"; b.style.transform="";
      var ic=b.querySelector(".swipe-ico"); if(ic){ ic.style.opacity="0"; ic.classList.remove("go"); }
      setTimeout(function(){ b.style.transition=""; }, 220);
      _chatSuppressClick=Date.now();
      if(go) chatSetReply(b.getAttribute("data-mid"), true);
    }
    g=null;
  }
  log.addEventListener("touchend", end);
  log.addEventListener("touchcancel", end);
}

// The next kickoff that will lock a game, or null once every game has started.
// Games lock one at a time at their own kickoff, so counting only to the first
// one went quiet after the opener while most of the slate was still open.
function _nextLockTs(weekId){
  var games=ST.games[weekId]||{}, now=Date.now(), next=null;
  activeGames(weekId).forEach(function(gid){
    var ts=parseKickoffTs(games[gid]||{});
    if(ts && ts>now && (next===null||ts<next)) next=ts;
  });
  return next;
}

function _countdownLabel(weekId, ms){
  var started=activeGames(weekId).some(function(gid){ return isGameLocked(weekId,gid); });
  return (started?"Next lock ":"Locks in ")+formatCountdownCfb(ms);
}

function _saveStart(){ _saveInFlight++; scheduleDraw(); }

function _saveEnd(err){
  _saveInFlight=Math.max(0,_saveInFlight-1);
  if(!err) _saveOkAt=Date.now();
  _noteSave(err);
  scheduleDraw();
}

// One short phrase describing where the picks actually are.
function saveStatus(){
  if(!_saveOnline) return {txt:"Offline \u2014 not saved", cls:"bad"};
  if(_saveFailed>0) return {txt:"Not saved", cls:"bad"};
  if(_saveInFlight>0) return {txt:"Saving\u2026", cls:"busy"};
  if(_saveOkAt) return {txt:"Saved", cls:"ok"};
  return null;                // nothing written yet this session
}

function _noteSave(err){
  if(err){ _saveFailed++; _lastSaveErr=String(err&&err.message||err||"write rejected"); }
  else if(_saveFailed>0){ _saveFailed=0; _lastSaveErr=""; }
  else return;
  scheduleDraw();
}

function saveTrouble(){ return (!_saveOnline) || _saveFailed>0; }

// Re-write every local pick for the week in one go and report honestly.
function resyncPicks(weekId){
  if(!DB){ toast("No database connection"); return; }
  var uk=pickUid();
  if(!uk){ toast("Select your name first"); return; }
  var mine=((ST.picks[weekId]||{})[uk])||{};
  if(!Object.keys(mine).length){ toast("Nothing to send"); return; }
  toast("Sending picks\u2026");
  DB.ref(BASE+"/picks/"+weekId+"/"+uk).set(mine)
    .then(function(){
      _saveFailed=0; _lastSaveErr="";
      // Read it straight back: the point of this button is proof, not optimism.
      return DB.ref(BASE+"/picks/"+weekId+"/"+uk).once("value");
    })
    .then(function(sn){
      var n=Object.keys(sn.val()||{}).filter(function(k){ return k!=="tb"; }).length;
      toast("\u2713 "+n+" pick"+(n!==1?"s":"")+" confirmed saved");
      scheduleDraw();
    })
    .catch(function(e){
      _saveFailed++; _lastSaveErr=String(e&&e.message||e);
      toast("\u26a0 Could not save \u2014 "+_lastSaveErr);
      scheduleDraw();
    });
}

function _resetAllPicksGo(weekId,uk,clearable){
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

// ── SHARE PICKS ───────────────────────────────────────────
// Sharing now makes a picture: every pick ordered by confidence, in team colors
// with logos, spreads and (once games finish) results. The old text version is
// still one tap away as "Send as text" / "Copy as text".
function picksText(weekId){
  var picks=((ST.picks[weekId]||{})[ST.user])||{};
  var games=ST.games[weekId]||{};
  var active=activeGames(weekId);
  var label=ST.weekLabels[weekId]||weekId;
  var lines=["📋 "+nameOf(ST.user)+" – "+label+" Picks"];
  function ab(name, abbrev){
    var a=String(abbrev||"").toUpperCase();
    if(a && a.length<=5) return a;
    var n=String(name||"").trim();
    if(!n) return "?";
    if(n.length<=5) return n.toUpperCase();
    var words=n.split(/\s+/);
    if(words.length>1) return words.map(function(w){ return w[0]; }).join("").toUpperCase();
    return n.slice(0,4).toUpperCase();
  }
  _psSortedByKickoff(weekId, active).forEach(function(gid){
    var g=games[gid]||{}, p=picks[gid]||{};
    if(!pickComplete(p)) return;
    var away=ab(g.away,g.awayAbbrev), home=ab(g.home,g.homeAbbrev);
    var pickAb=p.side==="away"?away:home;
    lines.push("  "+(p.conf?String(p.conf):"-")+" - "+away+" v "+home+" - "+pickAb+" "+spreadLabel(g,p.side));
  });
  var unpicked=active.filter(function(gid){ return !pickComplete(picks[gid]); }).length;
  if(unpicked) lines.push("  ⚠ "+unpicked+" unpicked");
  return lines.join("\n");
}

function _psSortedByKickoff(weekId, ids){
  var games=ST.games[weekId]||{};
  return ids.slice().sort(function(a,b){
    var ka=Number((games[a]||{}).kickoffTs)||0, kb=Number((games[b]||{}).kickoffTs)||0;
    if(ka&&kb&&ka!==kb) return ka-kb;
    if(ka&&!kb) return -1;
    if(!ka&&kb) return 1;
    return 0;
  });
}

function _psHost(){
  var h=document.getElementById("ps-host");
  if(!h){ h=document.createElement("div"); h.id="ps-host"; document.body.appendChild(h); }
  return h;
}

function openPicksShare(weekId){
  if(PSHARE.url) try{ URL.revokeObjectURL(PSHARE.url); }catch(e){}
  PSHARE={blob:null,url:null,busy:true,weekId:weekId,err:"",missing:0};
  renderPicksShare();
  buildPicksGraphic(weekId).then(function(res){
    if(PSHARE.weekId!==weekId) return;
    PSHARE.blob=res.blob; PSHARE.url=URL.createObjectURL(res.blob); PSHARE.busy=false; PSHARE.missing=res.missing;
    renderPicksShare();
  }).catch(function(e){
    PSHARE.busy=false; PSHARE.err="Couldn’t draw the graphic — "+((e&&e.message)||"unknown error");
    try{ console.error(e); }catch(_){}
    renderPicksShare();
  });
}

function closePicksShare(){
  PSHARE.weekId=null;
  _psHost().innerHTML="";
  document.body.style.overflow="";
}

function _psFileName(weekId){ return ("my-picks-"+(ST.weekLabels[weekId]||weekId)).toLowerCase().replace(/[^a-z0-9]+/g,"-")+".png"; }

function buildBlankSheet(weekId){
  var games=ST.games[weekId]||{}, ids=_psSortedByKickoff(weekId, activeGames(weekId));
  var rows=ids.map(function(gid){ var g=games[gid]||{}; return {g:g, a:g.away||"", h:g.home||"", aLogo:g.awayLogo||"", hLogo:g.homeLogo||"", aSp:spreadLabel(g,"away"), hSp:spreadLabel(g,"home"), ko:g.kickoff||""}; });
  var fontP=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load("900 40px Nunito"),document.fonts.load("800 20px Nunito")]).catch(function(){}):Promise.resolve();
  var logoP=Promise.all(rows.map(function(r){ return Promise.all([_psLogo(r.a, r.aLogo), _psLogo(r.h, r.hLogo)]); }));
  return Promise.all([fontP, logoP]).then(function(res){
    var out=_bsPaint(weekId, rows, res[1]);
    return new Promise(function(ok){
      try{ out.cv.toBlob(function(b){ ok({blob:b, missing:out.missing}); },"image/png"); }
      catch(e){ var o2=_bsPaint(weekId, rows, rows.map(function(){ return [null,null]; })); o2.cv.toBlob(function(b){ ok({blob:b, missing:rows.length}); },"image/png"); }
    });
  });
}

function _bsRound(g,x0,y0,w,h,r){ g.beginPath(); g.moveTo(x0+r,y0); g.arcTo(x0+w,y0,x0+w,y0+h,r); g.arcTo(x0+w,y0+h,x0,y0+h,r); g.arcTo(x0,y0+h,x0,y0,r); g.arcTo(x0,y0,x0+w,y0,r); g.closePath(); }

function _bsPaint(weekId, rows, imgs){
  var W=1080, side=40, top=262, pitch=128, N=rows.length, hasTb=tbReady(weekId);
  var H=top+N*pitch+(hasTb?120:0)+150;
  var cv=document.createElement("canvas"); cv.width=W; cv.height=H;
  var g=cv.getContext("2d"), missing=0;
  var layers=[_psCssVar("--logo-1","#4c1d95"), _psCssVar("--logo-2","#2e1158"), _psCssVar("--logo-3","#1a0a33")];
  g.fillStyle="#f5f0e8"; g.fillRect(0,0,W,H);
  g.fillStyle="#111"; g.fillRect(0,0,W,206); g.fillRect(0,206,W,8);
  g.textBaseline="alphabetic"; g.textAlign="left";
  var title=String(ST.weekLabels[weekId]||weekId).toUpperCase()+" PICK SHEET", tsz=88;
  g.font="900 "+tsz+"px Nunito, sans-serif"; while(tsz>46 && g.measureText(title).width>W-96){ tsz-=4; g.font="900 "+tsz+"px Nunito, sans-serif"; }
  _psStack(g,_psFit(g,title,W-96),48,116,tsz,layers,tsz/32);
  g.font="900 26px Nunito, sans-serif"; g.fillStyle="rgba(255,255,255,0.9)";
  g.fillText(_psFit(g,"CIRCLE A TEAM  ·  WRITE "+N+" (SUREST) DOWN TO 1, EACH NUMBER ONCE",W-96),50,172);
  var y=top;
  rows.forEach(function(r,i){
    // card
    g.fillStyle="#111"; _bsRound(g,side+5,y+5,W-2*side,pitch-22,18); g.fill();
    g.fillStyle="#fff"; _bsRound(g,side,y,W-2*side,pitch-22,18); g.fill();
    g.lineWidth=4; g.strokeStyle="#111"; _bsRound(g,side,y,W-2*side,pitch-22,18); g.stroke();
    var cy=y+(pitch-22)/2;
    // confidence box
    g.lineWidth=4; g.strokeStyle="#111"; g.fillStyle="#fffdf2"; _bsRound(g,side+18,cy-34,76,68,12); g.fill(); g.stroke();
    g.fillStyle="#b5ad9c"; g.font="800 15px Nunito, sans-serif"; g.textAlign="center"; g.fillText("CONF",side+56,cy+28); g.textAlign="left";
    // two team halves
    var x1=side+118, half=(W-2*side-118-24)/2;
    [[r.a,r.aSp,imgs[i]&&imgs[i][0],"@"],[r.h,r.hSp,imgs[i]&&imgs[i][1],""]].forEach(function(t,k){
      var x0=x1+k*(half+12);
      // the ring to circle
      g.lineWidth=3; g.strokeStyle="#c9c1b0"; g.beginPath(); g.arc(x0+22,cy,16,0,Math.PI*2); g.stroke();
      if(t[2]){ try{ g.drawImage(t[2],x0+48,cy-26,52,52); }catch(e){ missing++; } } else { missing++; g.fillStyle="#eee"; g.beginPath(); g.arc(x0+74,cy,24,0,Math.PI*2); g.fill(); g.fillStyle="#666"; g.font="900 20px Nunito, sans-serif"; g.textAlign="center"; g.fillText(String(t[0]).slice(0,2).toUpperCase(),x0+74,cy+7); g.textAlign="left"; }
      g.fillStyle="#111"; g.font="900 28px Nunito, sans-serif"; g.fillText(_psFit(g,t[0],half-150),x0+110,cy+2);
      g.fillStyle=t[1].charAt(0)==="-"?"#1d4ed8":t[1]==="PK"?"#666":"#b91c1c"; g.font="900 22px Nunito, sans-serif"; g.fillText(t[1],x0+110,cy+30);
      if(t[3]){ g.fillStyle="#999"; g.font="900 22px Nunito, sans-serif"; g.textAlign="center"; g.fillText(t[3],x0+half-16,cy+8); g.textAlign="left"; }
    });
    if(r.ko){ g.fillStyle="#8a8270"; g.font="800 15px Nunito, sans-serif"; g.textAlign="right"; g.fillText(_psFit(g,r.ko,300),W-side-16,y+22); g.textAlign="left"; }
    y+=pitch;
  });
  if(hasTb){
    var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{}, q=tbMode(weekId)==="prop"?String(tb.prop):"Total points: "+tb.away+" @ "+tb.home;
    g.fillStyle="#fff"; _bsRound(g,side,y,W-2*side,96,18); g.fill(); g.lineWidth=4; g.strokeStyle="#111"; g.stroke();
    g.fillStyle="#111"; g.font="900 22px Nunito, sans-serif"; g.fillText("TIEBREAKER",side+22,y+38);
    g.font="800 22px Nunito, sans-serif"; g.fillStyle="#444"; g.fillText(_psFit(g,q,W-2*side-300),side+22,y+72);
    g.lineWidth=3; g.strokeStyle="#c9c1b0"; g.beginPath(); g.moveTo(W-side-230,y+70); g.lineTo(W-side-24,y+70); g.stroke();
    y+=120;
  }
  g.fillStyle="#111"; g.font="900 24px Nunito, sans-serif"; g.textAlign="center";
  g.fillText("NAME ____________________",W/2,y+46);
  g.fillStyle="#8a8270"; g.font="800 19px Nunito, sans-serif";
  g.fillText("In Messages: tap the image, then Markup to fill it in, and send it back.",W/2,y+92);
  g.textAlign="left";
  return {cv:cv, missing:missing};
}

function openBlankSheet(weekId){
  if(PSHARE.url) try{ URL.revokeObjectURL(PSHARE.url); }catch(e){}
  PSHARE={blob:null,url:null,busy:true,weekId:weekId,err:"",missing:0,blank:true};
  renderPicksShare();
  buildBlankSheet(weekId).then(function(res){
    if(PSHARE.weekId!==weekId) return;
    PSHARE.blob=res.blob; PSHARE.url=URL.createObjectURL(res.blob); PSHARE.busy=false; PSHARE.missing=res.missing; renderPicksShare();
  }).catch(function(e){ PSHARE.busy=false; PSHARE.err="Couldn’t draw the sheet — "+((e&&e.message)||"unknown error"); renderPicksShare(); });
}

// ── Canvas helpers ──
function _psLoadImg(src){
  return new Promise(function(res){
    if(!src) return res(null);
    var im=new Image(), done=false;
    var to=setTimeout(function(){ if(!done){ done=true; res(null); } }, 7000);
    im.crossOrigin="anonymous";
    im.onload=function(){ if(done) return; done=true; clearTimeout(to); res(im.naturalWidth?im:null); };
    im.onerror=function(){ if(done) return; done=true; clearTimeout(to); res(null); };
    im.src=src;
  });
}

function _psProxy(u){ return u ? "https://images.weserv.nl/?url="+encodeURIComponent(String(u).replace(/^https?:\/\//,""))+"&w=160&h=160&fit=contain&output=png" : ""; }

// Era logo (same setting as the Picks tab) → ESPN crest → CORS proxy → monogram.
function _psLogo(name, url){
  var first=eraLogo(name, url)||url||"";
  return _psLoadImg(first).then(function(im){
    if(im) return im;
    return (url && url!==first ? _psLoadImg(url) : Promise.resolve(null)).then(function(im2){
      return im2 || (url ? _psLoadImg(_psProxy(url)) : null);
    });
  });
}

function _psRR(g,x0,y0,w,h,r){
  var tl,tr,br,bl; if(typeof r==="number"){ tl=tr=br=bl=r; } else { tl=r[0];tr=r[1];br=r[2];bl=r[3]; }
  g.beginPath(); g.moveTo(x0+tl,y0); g.lineTo(x0+w-tr,y0); g.quadraticCurveTo(x0+w,y0,x0+w,y0+tr);
  g.lineTo(x0+w,y0+h-br); g.quadraticCurveTo(x0+w,y0+h,x0+w-br,y0+h); g.lineTo(x0+bl,y0+h);
  g.quadraticCurveTo(x0,y0+h,x0,y0+h-bl); g.lineTo(x0,y0+tl); g.quadraticCurveTo(x0,y0,x0+tl,y0); g.closePath();
}

function _psFit(g,txt,maxW){
  txt=String(txt||"");
  if(g.measureText(txt).width<=maxW) return txt;
  var s=txt; while(s.length>1 && g.measureText(s+"…").width>maxW) s=s.slice(0,-1);
  return s+"…";
}

function _psStack(g,txt,x0,y0,size,layers,step){
  g.font="900 "+size+"px Nunito, sans-serif"; g.lineJoin="round";
  var offs=[[1,"#111"],[2,"#111"],[3,layers[0]],[4,layers[1]],[5,layers[2]]];
  for(var i=offs.length-1;i>=0;i--){
    var o=offs[i][0]*step; g.fillStyle=offs[i][1]; g.strokeStyle=offs[i][1]; g.lineWidth=size*0.2;
    g.strokeText(txt,x0+o,y0+o); g.fillText(txt,x0+o,y0+o);
  }
  g.strokeStyle="#111"; g.lineWidth=size*0.2; g.strokeText(txt,x0,y0);
  g.fillStyle="#fff"; g.fillText(txt,x0,y0);
}

function _psInk(hex){ return _readableInk(hex); }

function _psSecondary(name){
  if(!_PS_SEC){ _PS_SEC={}; Object.keys(TEAM_SECONDARY).forEach(function(k){ _PS_SEC[logoKey(k)]=TEAM_SECONDARY[k]; }); }
  return _PS_SEC[logoKey(name)]||null;
}

function _psCssVar(n, dflt){
  try{ var v=getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v||dflt; }catch(e){ return dflt; }
}

// ── The picture ──
function buildPicksGraphic(weekId){
  var games=ST.games[weekId]||{}, picks=((ST.picks[weekId]||{})[ST.user])||{}, results=ST.results[weekId]||{};
  var active=_psSortedByKickoff(weekId, activeGames(weekId));
  var picked=active.filter(function(gid){ return pickComplete(picks[gid]); })
    .sort(function(a,b){ return (Number(picks[b].conf)||0)-(Number(picks[a].conf)||0); });
  var unpicked=active.filter(function(gid){ return !pickComplete(picks[gid]); });
  var rows=picked.map(function(gid){
    var g=games[gid]||{}, p=picks[gid], side=p.side, opp=side==="away"?"home":"away";
    return {gid:gid, g:g, p:p, r:results[gid]||null,
      team:g[side]||"", teamId:g[side+"Id"], logo:g[side+"Logo"]||"", abbr:g[side+"Abbrev"]||"",
      opp:g[opp]||"", oppId:g[opp+"Id"], oppLogo:g[opp+"Logo"]||"", oppAbbr:g[opp+"Abbrev"]||"",
      where:side==="away"?"@":"vs", spread:spreadLabel(g,side)};
  });
  var fontP=(document.fonts&&document.fonts.load)?Promise.all([document.fonts.load("900 40px Nunito"),document.fonts.load("800 20px Nunito")]).catch(function(){}):Promise.resolve();
  var logoP=Promise.all(rows.map(function(r){
    return Promise.all([_psLogo(r.team, r.logo), _psLogo(r.opp, r.oppLogo)]);
  }));
  return Promise.all([fontP, logoP]).then(function(res){
    var imgs=res[1];
    var out=_psPaint(weekId, rows, unpicked, imgs);
    return new Promise(function(ok){
      try{ out.cv.toBlob(function(b){ ok({blob:b, missing:out.missing}); },"image/png"); }
      catch(e){
        var o2=_psPaint(weekId, rows, unpicked, rows.map(function(){ return [null,null]; }));
        o2.cv.toBlob(function(b){ ok({blob:b, missing:rows.length}); },"image/png");
      }
    });
  });
}

function _confChipTitle(weekId,owner,stuck){
  if(!owner) return "";
  var g=(ST.games[weekId]||{})[owner]||{};
  var m=(g.away||"?")+" @ "+(g.home||"?");
  return stuck ? ("Used on "+m+", which has kicked off") : ("Used on "+m+" — tap to swap");
}

function _pickInfoHtml(st){
  var h;
  if(st.allDone) h='<span class="pk-done">&#10003; All '+st.N+' in</span>';
  else {
    h='<b>'+st.made+'</b>/'+st.N+' done';
    // Name the half that's missing, rather than two counters to compare.
    if(st.sides>st.made) h+=' <span class="pk-sub">&middot; '+(st.sides-st.made)+' need a number</span>';
    else if(st.confsMade>st.made) h+=' <span class="pk-sub">&middot; '+(st.confsMade-st.made)+' need a side</span>';
  }
  if(st.dupes) h+=' <span class="pk-warn">&middot; &#9888; number used twice</span>';
  var ss=saveStatus();
  if(ss) h+='<span class="save-state '+ss.cls+'">'+(ss.cls==="ok"?"&#10003; ":ss.cls==="bad"?"&#9888; ":"")+ss.txt+'</span>';
  return h;
}

function _copyWeekGamesGo(fromWeekId,toWeekId){
  var srcGames=ST.games[fromWeekId]||{};
  var label=ST.weekLabels[fromWeekId]||fromWeekId;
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

function _removeWeekGo(weekId){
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

function logoEra(){ return ST.logoEra||"espn"; }

function isLogoEra(id){ return LOGO_ERAS.some(function(e){ return e.id===id; }); }

// Resolve a team's logo for the chosen era. Falls back to the stored ESPN URL
// when we don't host that team, so a half-finished set still looks right.
// Canonical file key for a team. Resolves through the same table the colours
// use, so "BYU", "Brigham Young" and "byu" all land on one file rather than
// three — otherwise the naming depends on whatever string ESPN happened to send.
function logoKey(teamName){
  if(!teamName) return "";
  // Run the display alias first ("Wazzu" → "Washington State"), then the same
  // normaliser the results matcher uses, which folds "St"/"State", "Ole Miss"
  // and the Miami pair together. Without it "Boise St" and "Boise State" would
  // want two different files for one team.
  var display=TEAM_ALIAS[_teamKey(teamName)]||teamName;
  // ESPN sends "Boise St" where the tables hold "Boise State". Expand it as a
  // trailing WORD, before punctuation is stripped — doing it on the flattened
  // key turned "Wake Forest" into "wakeforestate", because that ends in "st"
  // too.
  display=String(display).replace(/\s+st\.?\s*$/i, " State");
  return normalizeTeamName(display);
}

function _fileKey(name){
  return String(name||"").replace(/\.[a-z]+$/i,"")      // drop extension
    .toLowerCase().replace(/[^a-z0-9]/g,"")
    .replace(_LOGO_NOISE,"");
}

// Match every known team against a filename and keep the longest key that fits.
// Longest wins so "utahstate" beats "utah" on utah_state_logo.png, which is the
// failure mode a naive "contains" check would hit.
function _matchTeamToFile(fileKey, matchers){
  var best=null, bestLen=0;
  for(var i=0;i<matchers.length;i++){
    var m=matchers[i];
    for(var j=0;j<m.alts.length;j++){
      var a=m.alts[j];
      if(a.length<3) continue;
      if(fileKey.indexOf(a)>=0 && a.length>bestLen){ best=m.key; bestLen=a.length; }
    }
  }
  return best;
}

// Each team with every spelling a downloaded file might use. The canonical key
// isn't always the obvious one — "Ole Miss" files are named olemiss while the
// key is mississippi — so the display name and any aliases go in too.
function _allTeamKeys(){
  var byKey={};
  Object.keys(TEAM_COLORS).forEach(function(n){
    var k=logoKey(n);
    if(!byKey[k]) byKey[k]={key:k, alts:[k]};
    var raw=_teamKey(n);
    if(byKey[k].alts.indexOf(raw)<0) byKey[k].alts.push(raw);
  });
  Object.keys(TEAM_ALIAS).forEach(function(alias){
    var k=logoKey(TEAM_ALIAS[alias]);
    if(byKey[k] && byKey[k].alts.indexOf(alias)<0) byKey[k].alts.push(alias);
  });
  return Object.keys(byKey).map(function(k){ return byKey[k]; });
}

function eraLogo(teamName, espnUrl){
  var era=logoEra();
  if(era==="espn") return espnUrl||"";
  var key=logoKey(teamName);
  if(!key) return espnUrl||"";
  var idx=_logoIndex[era];
  if(idx && idx[key]) return LOGO_BASE+era+"/"+encodeURIComponent(idx[key]);
  // Index not back yet, or this team isn't in it: try the tidy name anyway, and
  // let the ESPN fallback cover it if that 404s too.
  if(_logoIndexState[era]!=="done") loadLogoIndex(era);
  return LOGO_BASE+era+"/"+key+".png";
}

// An <img> that walks the chain: era file → ESPN → whatever the caller wants
// when there's no image at all. Written as an attribute so it survives the
// innerHTML rendering this app uses throughout.
function eraImg(teamName, espnUrl, attrs, finalFallback){
  var src=eraLogo(teamName, espnUrl);
  if(!src) return finalFallback||"";
  // Single-quoted JS strings only. x() escapes < & > and ' but NOT double quotes,
  // so a JSON.stringify'd value here would close the onerror=" attribute and
  // silently destroy the tag — which is exactly how the fallback stopped firing.
  function js(v){ return "'"+String(v==null?"":v).replace(/\\/g,"\\\\").replace(/'/g,"\\'")+"'"; }
  var giveUp = finalFallback ? ("this.outerHTML="+js(finalFallback))
                             : "this.style.display='none'";
  var chain;
  if(logoEra()!=="espn" && espnUrl){
    // One retry against ESPN, then give up. Clearing onerror first stops a loop
    // if the ESPN URL is dead too.
    chain="this.onerror=function(){"+giveUp+"};this.src="+js(espnUrl)+";";
  } else {
    chain=giveUp;
  }
  // x() leaves double quotes alone, which is fine for text but fatal inside an
  // attribute: the fallback markup contains class="..." and would close the
  // onerror early. Escape them here rather than changing x() everywhere.
  function attr(v){ return x(v).replace(/"/g,"&quot;"); }
  return '<img '+(attrs||'')+' src="'+attr(src)+'" onerror="'+attr(chain)+'">';
}

// Members sorted for the "pick for" lists: anyone still short of a full slate
// this week first, then alphabetical.
function _pickForMembers(weekId){
  var active=weekId?activeGames(weekId):[];
  return (PARTS||[]).map(function(uid){
    var pk=((ST.picks[weekId]||{})[uid])||{};
    var made=active.filter(function(gid){ return pickComplete(pk[gid]); }).length;
    return {uid:uid, name:nameOf(uid)||"(unknown)", made:made, n:active.length};
  }).sort(function(a,b){
    var ad=a.n>0&&a.made===a.n, bd=b.n>0&&b.made===b.n;
    if(ad!==bd) return ad?1:-1;
    return a.name.localeCompare(b.name);
  });
}

// Shown on the Picks tab only while a master admin is entering picks for someone
// (started from Admin > Submit Picks for a Player). It names who, and lets them
// leave. There is deliberately no way to START picking for others from here.
function renderPickAsBar(){
  if(!proxyActive()) return '';
  var h='<div class="pickas-bar on">';
  h+='<span class="pickas-lbl">&#128737;&#65039; Picking for</span>';
  h+='<span style="flex:1;min-width:0;font-size:12px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+pem(ST.pickAs)+x(nameOf(ST.pickAs))+'</span>';
  h+='<button class="btn btn-ghost" id="b-pickas-done" style="font-size:11px;padding:4px 10px;flex-shrink:0">Done</button>';
  h+='</div>';
  h+='<div class="pickas-note">Every tap saves straight to <strong>'+x(nameOf(ST.pickAs))+'</strong>&#39;s entry. '+
     'Games that have already kicked off stay open to you here.</div>';
  return h;
}

// Long names become "William A." in the narrow Standings column; full name is in the title.
function _shortName(n){
  n=String(n||"").trim();
  if(n.length<=11) return n;
  var p=n.split(/\s+/);
  return p.length>1 ? p[0]+" "+p[p.length-1].charAt(0).toUpperCase()+"." : n;
}

// ── "Your week" card on Standings ──
function _myWeekCardHtml(rows, leaderTotal){
  if(!ST.user||PUBLIC_VIEW) return '';
  var w=displayWeekId(); if(!w) return '';
  var lbl=x(ST.weekLabels[w]||w);
  var active=activeGames(w); if(!active.length) return '';
  var myPk=((ST.picks[w]||{})[ST.user])||{};
  var left=active.filter(function(gid){return !isGameLocked(w,gid)&&!pickComplete(myPk[gid]);}).length;
  var res=(ST.results&&ST.results[w])||{};
  var graded=active.filter(function(gid){return !!res[gid];}).length;
  var me=null,rank=0;
  rows.forEach(function(r,i){ if(r.name===ST.user){ me=r; rank=i+1; } });
  var h='<div class="yw-card" id="yw-card">';
  var kick=getFirstKickoff(w);
  var locked=!!ST.locked[w]||weekIsComplete(w);
  if(!locked && left>0){
    var nl=_nextLockTs(w), ms=nl?nl-Date.now():null;
    h+='<div class="yw-main"><div class="yw-t">'+lbl+' &middot; '+left+' pick'+(left===1?'':'s')+' to make</div>'+
       '<div class="yw-s">'+(ms&&ms>0?'Next game locks in '+formatCountdownCfb(ms):'Picks are closing')+'</div></div>'+
       '<button class="btn btn-gold yw-btn" data-go="picks">Make picks</button>';
  } else {
    var ws=weekScore(w,ST.user);
    h+='<div class="yw-main"><div class="yw-t">'+lbl+' &middot; '+ws.total+' pt'+(ws.total===1?'':'s')+
       (ws.correct||ws.wrong?' <span class="yw-rec">'+ws.correct+'-'+ws.wrong+'</span>':'')+'</div>'+
       '<div class="yw-s">'+(me?'#'+rank+' of '+rows.length+(leaderTotal-me.total>0?' &middot; '+(leaderTotal-me.total)+' pts back':' &middot; leading'):'')+
       (graded<active.length?' &middot; '+(active.length-graded)+' to play':'')+'</div></div>'+
       '<button class="btn btn-ghost yw-btn" data-go="picks">My picks</button>';
  }
  return h+'</div>';
}

// ── Picks "More" menu ──
function _closePkMenu(){
  if(!ST._pkMenu) return;
  ST._pkMenu=false;
  // Removed on the next tick: the item's own action handler still has to run.
  setTimeout(function(){
    var m=document.getElementById("pk-menu"); if(m) m.remove();
    var t=document.getElementById("b-pk-more");
    if(t){ t.classList.remove("on"); t.setAttribute("aria-expanded","false"); }
  },0);
}

// The Picks header sticks just under the top bar. The top bar's height changes
// with the theme, the name tag and the admin button, so measure it rather than
// hardcode it.
function _syncStickyOffsets(){
  try{
    var tb=document.querySelector(".topbar");
    if(tb) document.documentElement.style.setProperty("--topbar-h", (tb.offsetHeight+3)+"px");   // +3: its hard shadow
  }catch(e){}
}

function gsB64(str){ return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }

function gsUnB64(b){ b = b.replace(/-/g, "+").replace(/_/g, "/"); while(b.length % 4) b += "="; return decodeURIComponent(escape(atob(b))); }

function sheetLink(weekId){
  var games = ST.games[weekId] || {}, ids = _psSortedByKickoff(weekId, activeGames(weekId));
  var logo = function(id, url){ return id ? "" : (url || ""); };
  var d = { v: 1, w: ST.weekLabels[weekId] || weekId, by: (nameOf(ST.user) || "").trim(), ko: getFirstKickoff(weekId) || 0, y: (typeof SEASON_YEAR !== "undefined" ? SEASON_YEAR : ""),
    tb: tbReady(weekId) ? (ST.tiebreaker && ST.tiebreaker[weekId]) || null : null,
    g: ids.map(function(gid){ var g = games[gid] || {}; return [g.away || "", g.home || "", g.favSide || "", g.spread || 0, g.awayId || "", g.homeId || "", logo(g.awayId, g.awayLogo), logo(g.homeId, g.homeLogo), parseKickoffTs(g) ? "" : (g.kickoff || ""), parseKickoffTs(g) || 0, g.awayAbbrev || "", g.homeAbbrev || ""]; }) };
  // The sheet rides in the query (?sheet=), on the bare page address. Not in the #fragment: a member who already
  // has this pool open would just get the same tab back with no reload, and some apps drop fragments. And not on
  // the sender's own address, which carries their group and user, so a lost sheet can't open their pool.
  return location.origin + location.pathname + "?sheet=" + gsB64(JSON.stringify(d));
}

function sendSheetLink(weekId){
  var url = sheetLink(weekId), label = ST.weekLabels[weekId] || weekId, who = (nameOf(ST.user) || "").trim();
  var text = (who ? who + " sent you" : "Here’s") + " the " + label + " pick sheet — pick a side and a confidence for each game, then send it back. Closes at kickoff.";
  if(navigator.share){ navigator.share({ text: text, url: url }).catch(function(){}); return; }
  try{ navigator.clipboard.writeText(text + "\n" + url); toast("Link copied \u2014 paste it into a text"); }catch(e){ prompt("Copy this link:", url); }
}

// ── The guest page ──
function gsLogo(id, url){ return url || (id ? "https://a.espncdn.com/i/teamlogos/ncaa/500/" + id + ".png" : ""); }

function gsLoad(){
  var m = String(location.search || "").match(/[?&]sheet=([A-Za-z0-9_-]+)/) || String(location.hash || "").match(/^#sheet=([A-Za-z0-9_-]+)/); if(!m) return null;
  try{ var d = JSON.parse(gsUnB64(m[1])); if(!d || !d.g) return null; }catch(e){ return { bad: true }; }
  var key = "gs_" + (d.w + "|" + d.ko).replace(/[^A-Za-z0-9|]/g, "");
  var saved = {}; try{ saved = JSON.parse(localStorage.getItem(key) || "{}") || {}; }catch(_){}
  return { d: d, key: key, picks: saved.picks || {}, name: saved.name || "", tb: saved.tb || "" };
}

function gsSave(){ try{ localStorage.setItem(GS.key, JSON.stringify({ picks: GS.picks, name: GS.name, tb: GS.tb })); }catch(_){} }

function gsClosed(){ return GS.d.ko && Date.now() >= GS.d.ko; }

function gsLeft(){
  var ms = GS.d.ko - Date.now(); if(ms <= 0) return "";
  var h = Math.floor(ms / 36e5), mi = Math.floor(ms % 36e5 / 6e4);
  return h >= 48 ? Math.floor(h / 24) + " days" : h ? h + "h " + mi + "m" : mi + "m";
}

function gsSp(row, side){ var fav = row[2], sp = parseFloat(row[3]); if(!sp || fav === "even") return "PK"; return side === fav ? "-" + sp : "+" + sp; }

function EI(ch){
  if(EI_SPECIAL[ch]) return EI_SPECIAL[ch];
  var p = EI_PATH[ch]; if(!p) return ch;
  return '<span class="ei" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg></span>';
}

function eiSwap(root){
  if(!root || !document.createTreeWalker) return;
  var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), hits = [], n;
  while((n = tw.nextNode())){ EI_RE.lastIndex = 0; if(EI_RE.test(n.nodeValue)) hits.push(n); }
  hits.forEach(function(t){
    var el = t.parentNode; if(!el || (el.closest && el.closest(EI_SKIP))) return;
    var span = document.createElement("span"), txt = t.nodeValue;
    span.innerHTML = txt.replace(/[&<>]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }).replace(EI_RE, function(m, ch){ return EI(ch); });
    while(span.firstChild) el.insertBefore(span.firstChild, t);
    el.removeChild(t);
  });
}
