/* pool-football.js — code shared by the four football pool pages (NFL, College Football, Bowl Season, CFB Picks).
   Each function here was word for word the same in two or more of those pages, and was taken out of them.
   A page that needs its own version still defines it inline, and that one wins (it loads after this file).
   Only pages that define every name in this file load it, so no page gains a function it didn't have.
   The server's pool refresh (poolrefresh.mjs) runs it too, before the page's own scripts.
   Bump the ?v= on the pages' <script src="pool-football.js?v=..."> when you change it. */

// Is a color too close to white or black to read as a shadow?
function _tooExtreme(hex){
  hex=(hex||"").replace("#","");
  if(hex.length<6) return true;
  var r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
  var L=(0.2126*r+0.7152*g+0.0722*b)/255;
  return L>0.86 || L<0.07;
}

function _isDark(hex){
  hex=hex.replace("#","");
  var r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
  return (0.2126*r+0.7152*g+0.0722*b)/255 < 0.5;
}

function _lighten(hex,f){
  hex=hex.replace("#","");
  var r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
  function u(c){ return Math.round(c+(255-c)*f).toString(16).padStart(2,"0"); }
  return "#"+u(r)+u(g)+u(b);
}

function _shade(hex,f){
  hex=hex.replace("#","");
  var r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
  function d(c){ return Math.round(c*(1-f)).toString(16).padStart(2,"0"); }
  return "#"+d(r)+d(g)+d(b);
}

// Contrast ratio between two hex colors.
function _contrast(a,b){
  function L(h){
    h=h.replace("#","");
    var r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),bl=parseInt(h.slice(4,6),16);
    return (0.2126*r+0.7152*g+0.0722*bl)/255;
  }
  var x1=L(a),x2=L(b),hi=Math.max(x1,x2),lo=Math.min(x1,x2);
  return (hi+0.05)/(lo+0.05);
}

// Darken a team color just enough to clear a contrast floor against the card.
// Some primaries (App State gold, Army black-gold) are far too pale to use raw;
// stepping rather than a flat shade keeps deep colors like Navy untouched.
function _accentOn(hex,bg,target){
  var out=hex;
  for(var f=0; f<=0.85 && _contrast(out,bg)<target; f+=0.05) out=_shade(hex,f);
  return out;
}

// Black or white text, whichever reads on a given fill.
function _readableInk(hex){
  hex=hex.replace("#","");
  var r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
  return (0.2126*r+0.7152*g+0.0722*b)/255 > 0.6 ? "#111" : "#fff";
}

// The viewer's chosen team, or "" for the default look. Stored on the shared
// /users record so it follows the player across devices and Scorecery apps.
function fanTeamOf(uid){
  var e=USER_DIR[uid];
  return (e&&e.fanTeam)||"";
}

// Save the choice, update the local directory so the repaint is instant, and
// write it back for other devices.
function setFanTeam(school){
  if(!ST.user) return;
  if(!USER_DIR[ST.user]) USER_DIR[ST.user]={};
  USER_DIR[ST.user].fanTeam=school||"";
  applyTeamTheme();
  ST.teamPickerOpen=false;
  draw();
  if(DB){
    DB.ref("users/"+ST.user+"/fanTeam").set(school||null).catch(function(){
      toast("Could not save your team");
    });
  }
}

function spreadLabel(g,side){
  var sp=parseFloat(g.spread);
  if(!sp||isNaN(sp)||g.favSide==="even") return "PK";
  if(side===g.favSide) return "-"+sp;
  return "+"+sp;
}

// ── Scoring ──────────────────────────────────────────────
// A pick only counts once it has a side AND a confidence value — a side on its
// own can never score, so it isn't a completed pick.
function pickComplete(p){ return !!(p && p.side); }

function pickSortMode(){
  if(!ST._pickSort){
    var v=null;
    try{ v=localStorage.getItem("cfb_picksort_"+(GROUP_ID||"g")); }catch(e){}
    ST._pickSort=(v&&PICK_SORTS.some(function(o){return o.id===v;}))?v:"time";
  }
  return ST._pickSort;
}

function setPickSortMode(mode){
  ST._pickSort=mode;
  try{ localStorage.setItem("cfb_picksort_"+(GROUP_ID||"g"), mode); }catch(e){}
  draw();
}

function pickSortLabel(){
  var m=pickSortMode();
  for(var i=0;i<PICK_SORTS.length;i++) if(PICK_SORTS[i].id===m) return PICK_SORTS[i].label;
  return "Game time";
}

// Order the week's games for display. Kickoff order is the tie-breaker throughout
// so the list is never arbitrary.
function sortActiveGames(active, weekId, viewerPicks){
  var games=ST.games[weekId]||{};
  var mode=pickSortMode();
  var idx={}; active.forEach(function(gid,i){ idx[gid]=i; });
  function kick(gid){ return parseKickoffTs(games[gid]||{}) || (8640000000000000 + idx[gid]); }
  var out=active.slice();
  out.sort(function(a,b){
    if(mode==="spread"){
      // Tightest line first — the toss-ups people most want to think about.
      var as=Math.abs(Number((games[a]||{}).spread)||0);
      var bs=Math.abs(Number((games[b]||{}).spread)||0);
      if(as!==bs) return as-bs;
    } else if(mode==="conf"){
      // Highest confidence first; anything not yet given a number sinks to the end.
      var ac=Number((viewerPicks[a]||{}).conf)||0;
      var bc=Number((viewerPicks[b]||{}).conf)||0;
      if(ac!==bc) return bc-ac;
    }
    var ak=kick(a), bk=kick(b);
    if(ak!==bk) return ak-bk;
    return idx[a]-idx[b];
  });
  return out;
}

// A week's games in kickoff order. sortActiveGames follows whatever sort the
// viewer picked, which would make a "streak" depend on a display toggle, so
// streaks walk this fixed chronological order instead.
function kickoffOrder(weekId){
  var games=ST.games[weekId]||{};
  var active=activeGames(weekId), idx={};
  active.forEach(function(gid,i){ idx[gid]=i; });
  return active.slice().sort(function(a,b){
    var ak=parseKickoffTs(games[a]||{}) || (8640000000000000+idx[a]);
    var bk=parseKickoffTs(games[b]||{}) || (8640000000000000+idx[b]);
    if(ak!==bk) return ak-bk;
    return idx[a]-idx[b];
  });
}

// Season metrics for one player, across completed weeks only.
function playerMetrics(uid){
  var weeks=(ST.weekIds||[]).filter(function(w){ return weekIsComplete(w); });
  var correct=0, resolved=0, favPicks=0, sideKnown=0;
  var earned=0, available=0, finishes=[];
  var weekWins=0, podiums=0, bestWeekPts=-1, bestWeekId=null;
  var topW=0, topL=0;                                  // highest-confidence pick
  var hiHit=0, hiN=0, loHit=0, loN=0;                  // calibration halves
  var run=0, bestRun=0, worstRun=0;                    // streaks, + wins / − losses
  var tbMiss=0, tbN=0, tbClosest=0;                    // tiebreaker accuracy
  var tb69=0, tb69Weeks=[];                            // times the tiebreaker guess was 69 (nice)
  var chalk={w:0,l:0}, dogs={w:0,l:0};
  var crowdGames=0, contrarian=0, contraW=0, contraL=0;
  var teamPts={};                                      // net conf points by team

  weeks.forEach(function(w){
    var picks=((ST.picks[w]||{})[uid])||{};
    var results=ST.results[w]||{}, games=ST.games[w]||{};
    var active=activeGames(w);
    active.forEach(function(gid){
      var p=picks[gid], g=games[gid], r=results[gid];
      if(!p||!p.side) return;
      var conf=Number(p.conf)||0;

      // Favourite share counts every pick with a known favourite, resolved or not
      // — it describes how you pick, not how it turned out.
      if(g && g.favSide && g.favSide!=="even"){
        sideKnown++;
        if(p.side===g.favSide) favPicks++;
      }
      if(!r || r==="push") return;      // a push is neither hit nor miss
      resolved++;
      available+=conf;
      var hit=(p.side===r);
      if(hit){ correct++; earned+=conf; }

      // Chalk vs dogs — same split as favPct, but by outcome instead of habit.
      if(g && g.favSide && g.favSide!=="even"){
        var onFav=(p.side===g.favSide);
        var rec=onFav?chalk:dogs;
        if(hit) rec.w++; else rec.l++;
      }
      // Which team did this pick ride on, and what did it cost or earn?
      if(g){
        var team=(p.side==="away")?g.away:g.home;
        if(team){
          if(!teamPts[team]) teamPts[team]={net:0,w:0,l:0};
          teamPts[team].net += hit?conf:-conf;
          if(hit) teamPts[team].w++; else teamPts[team].l++;
        }
      }
      // Going against the group. Only counts once enough people have picked the
      // game for "the crowd" to mean anything.
      var withMe=0, total=0;
      (PARTS||[]).forEach(function(q){
        var qp=((ST.picks[w]||{})[q]||{})[gid];
        if(!qp||!qp.side) return;
        total++;
        if(qp.side===p.side) withMe++;
      });
      if(total>=3){
        crowdGames++;
        if(withMe*2 < total){        // strictly fewer than half were with you
          contrarian++;
          if(hit) contraW++; else contraL++;
        }
      }
    });

    // Highest-confidence pick of the week — the one you were surest about.
    var top=null;
    active.forEach(function(gid){
      var p=picks[gid];
      if(!pickComplete(p)) return;
      if(!top || Number(p.conf)>Number(picks[top].conf)) top=gid;
    });
    if(top){
      var tr=results[top];
      if(tr && tr!=="push"){ if(picks[top].side===tr) topW++; else topL++; }
    }

    // Calibration: split this week's picks at the median confidence and track
    // each half separately. An odd count drops the middle pick so neither half
    // is weighted by it.
    var ranked=active.filter(function(gid){
      var r=results[gid];
      return pickComplete(picks[gid]) && r && r!=="push";
    }).sort(function(a,b){ return Number(picks[b].conf)-Number(picks[a].conf); });
    var half=Math.floor(ranked.length/2);
    ranked.forEach(function(gid,i){
      var hit=(picks[gid].side===results[gid]);
      if(i<half){ hiN++; if(hit) hiHit++; }
      else if(i>=ranked.length-half){ loN++; if(hit) loHit++; }
    });

    // Streak walks picks in kickoff order so the run reads chronologically.
    kickoffOrder(w).forEach(function(gid){
      var p=picks[gid], r=results[gid];
      if(!pickComplete(p) || !r || r==="push") return;
      if(p.side===r){ run=(run>0?run+1:1); if(run>bestRun) bestRun=run; }
      else          { run=(run<0?run-1:-1); if(-run>worstRun) worstRun=-run; }
    });

    // Tiebreaker: how close was the guess, and did it beat everyone else's?
    var tb=(ST.tiebreaker&&ST.tiebreaker[w])||{};
    var actual=(tb.actual==null)?null:Number(tb.actual);
    var myGuess=(picks.tb==null)?null:Number(picks.tb);
    if(myGuess===69){ tb69++; tb69Weeks.push(guessWeekNumber(ST.weekLabels[w]||w)); }
    if(actual!=null && !isNaN(actual) && myGuess!=null && !isNaN(myGuess)){
      var myMiss=Math.abs(myGuess-actual);
      tbMiss+=myMiss; tbN++;
      var bestMiss=myMiss;
      (PARTS||[]).forEach(function(q){
        var qg=((ST.picks[w]||{})[q]||{}).tb;
        if(qg==null||isNaN(Number(qg))) return;
        var m=Math.abs(Number(qg)-actual);
        if(m<bestMiss) bestMiss=m;
      });
      if(myMiss<=bestMiss) tbClosest++;     // ties count as closest
    }

    // Where they placed that week.
    var mine=weekScore(w,uid).total, better=0, field=0, wins=0;
    (PARTS||[]).forEach(function(q){
      field++;
      var qt=weekScore(w,q).total;
      if(qt>mine) better++;
      if(qt===mine) wins++;
    });
    if(field>1){
      finishes.push({rank:better+1, field:field});
      if(weekWinners(w).indexOf(uid)>=0) weekWins++;   // tiebreaker decides a tie; a true tie shares
      if(better<3 && field>3) podiums++;    // a "top three" needs a real field
      if(mine>bestWeekPts){ bestWeekPts=mine; bestWeekId=w; }
    }
  });

  var avgFinish=null, avgField=null;
  if(finishes.length){
    avgFinish=finishes.reduce(function(a,f){return a+f.rank;},0)/finishes.length;
    avgField =finishes.reduce(function(a,f){return a+f.field;},0)/finishes.length;
  }
  // Best and worst team by net confidence points won or lost on them.
  var nemesis=null, ally=null;
  Object.keys(teamPts).forEach(function(t){
    var v=teamPts[t];
    if(!nemesis || v.net<teamPts[nemesis].net) nemesis=t;
    if(!ally    || v.net>teamPts[ally].net)    ally=t;
  });
  if(nemesis && teamPts[nemesis].net>=0) nemesis=null;   // nobody has burned you yet
  if(ally    && teamPts[ally].net<=0)    ally=null;

  var hiRate=hiN?hiHit/hiN:null, loRate=loN?loHit/loN:null;
  return {
    weeks:weeks.length,
    hitRate:  resolved  ? correct/resolved   : null,
    favPct:   sideKnown ? favPicks/sideKnown : null,
    ptsPct:   available ? earned/available   : null,
    avgFinish:avgFinish, avgField:avgField,
    correct:correct, resolved:resolved, earned:earned, available:available,
    weekWins:weekWins, podiums:podiums,
    bestWeekPts:(bestWeekId?bestWeekPts:null), bestWeekId:bestWeekId,
    topW:topW, topL:topL,
    hiRate:hiRate, loRate:loRate,
    calib:(hiRate===null||loRate===null)?null:(hiRate-loRate),
    streak:run, bestRun:bestRun, worstRun:worstRun,
    tbAvgMiss:tbN?tbMiss/tbN:null, tbN:tbN, tbClosest:tbClosest,
    tb69:tb69, tb69Weeks:tb69Weeks,
    chalk:chalk, dogs:dogs,
    contraPct:crowdGames?contrarian/crowdGames:null,
    contraW:contraW, contraL:contraL,
    nemesis:nemesis, nemesisNet:nemesis?teamPts[nemesis].net:null,
    ally:ally, allyNet:ally?teamPts[ally].net:null
  };
}

// Season standings position after each completed week. This is the cumulative
// table position, not that week's finish, so it only has a point once a week is
// in the books — there is no preseason entry.
// Ranks use competition scoring (1 + how many players are ahead), matching the
// convention playerMetrics already uses for weekly finish, so ties share a spot
// instead of being split arbitrarily.
function rankHistory(uid){
  var out=[], running={};
  (PARTS||[]).forEach(function(p){ running[p]=0; });
  (ST.weekIds||[]).forEach(function(w){
    // Totals accumulate every week in order, the same way seasonScore adds them up.
    (PARTS||[]).forEach(function(p){ running[p]+=weekScore(w,p).total; });
    if(!weekIsComplete(w)) return;              // still in progress — no standings yet
    var mine=running[uid]||0, better=0, field=0;
    (PARTS||[]).forEach(function(p){ field++; if((running[p]||0)>mine) better++; });
    if(field>1) out.push({
      week:guessWeekNumber(ST.weekLabels[w]||w),
      rank:better+1, field:field, total:mine
    });
  });
  return out;
}

// Rank-by-week line, drawn as inline SVG. The y axis is inverted — 1st sits at
// the top — because a rank chart that climbs when you fall reads backwards.
function rankChartSvg(hist){
  var h='<div class="ms-chart">';
  h+='<div class="ms-chart-cap">Rank by week<span>1st at top</span></div>';
  if(!hist.length){
    return h+'<div class="ms-chart-empty">Charts once week 1 is final</div></div>';
  }
  var W=300, H=118, PL=24, PR=10, PT=12, PB=20;
  var plotH=H-PT-PB;
  // Full field as the scale: the point is where you sit among everyone, so the
  // axis runs 1..N rather than zooming to the player's own range.
  var field=hist.reduce(function(a,p){ return Math.max(a,p.field); },2);
  // Inset the ends so the first dot clears the rank labels, and reserve room on
  // the right for the "#N" callout so it never sits on top of the line.
  var x0=PL+5, x1=W-PR-22;
  function xAt(i){ return hist.length===1 ? (x0+x1)/2
                                          : x0 + (i/(hist.length-1))*(x1-x0); }
  function yAt(r){ return PT + ((r-1)/(field-1))*plotH; }

  h+='<svg viewBox="0 0 '+W+' '+H+'" width="100%" preserveAspectRatio="xMidYMid meet" role="img">';
  // Gridlines: top, middle, bottom of the field.
  var mid=Math.round((1+field)/2);
  [{r:1,l:"1"},{r:mid,l:String(mid)},{r:field,l:String(field)}].forEach(function(g,i){
    if(i===1 && (mid<=1||mid>=field)) return;   // tiny leagues: skip a duplicate line
    var y=yAt(g.r);
    h+='<line x1="'+PL+'" y1="'+y+'" x2="'+(W-PR)+'" y2="'+y+'" stroke="var(--border2)" stroke-width="1"'+(g.r===1?'':' stroke-dasharray="2 3"')+'/>';
    h+='<text x="'+(PL-5)+'" y="'+(y+3)+'" text-anchor="end" font-size="8" font-weight="800" fill="var(--dim)">'+g.l+'</text>';
  });
  // The line itself.
  var pts=hist.map(function(p,i){ return xAt(i)+","+yAt(p.rank); }).join(" ");
  if(hist.length>1){
    h+='<polyline points="'+pts+'" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  // Week labels thin out once the season is long enough to crowd them.
  var every=hist.length>8?2:1;
  hist.forEach(function(p,i){
    var x=xAt(i), y=yAt(p.rank), last=(i===hist.length-1);
    h+='<circle cx="'+x+'" cy="'+y+'" r="'+(last?4:3)+'" fill="'+(last?'var(--accent-soft)':'#fff')+'" stroke="var(--accent)" stroke-width="2"/>';
    if(last){
      // Current position sits to the right of the final dot, in the gutter left
      // for it, so it can't overlap the line no matter where the season ends.
      h+='<text x="'+(x+8)+'" y="'+(y+3.5)+'" text-anchor="start" font-size="10" font-weight="900" fill="var(--accent)">#'+p.rank+'</text>';
    }
    if(i%every===0||last){
      h+='<text x="'+x+'" y="'+(H-6)+'" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--dim)">'+p.week+'</text>';
    }
  });
  h+='</svg>';
  var best=hist.reduce(function(a,p){ return Math.min(a,p.rank); },999);
  var now=hist[hist.length-1];
  h+='<div class="ms-chart-foot">Best #'+best+' &middot; now #'+now.rank+' of '+now.field+'</div>';
  return h+'</div>';
}

// Red → green. 0 is the worst end, 1 the best.
function _gradeColor(t){
  if(t===null||t===undefined||isNaN(t)) return "var(--dim)";
  t=Math.max(0,Math.min(1,t));
  var hue=Math.round(t*120);                 // 0 red .. 120 green
  return "hsl("+hue+",62%,38%)";
}

// Blue → amber. Describes a leaning; neither end is "good".
function _leanColor(t){
  if(t===null||t===undefined||isNaN(t)) return "var(--dim)";
  t=Math.max(0,Math.min(1,t));
  // Teal (dogs) .. purple (chalk). Deliberately avoids the red/green range so it
  // can't be mistaken for a good/bad score.
  var hue=Math.round(190+(t*90));
  return "hsl("+hue+",48%,45%)";
}

function _pct(v){ return v===null?"\u2013":Math.round(v*100)+"%"; }

function renderTeamPicker(){
  if(!ST.teamPickerOpen || !ST.user || PUBLIC_VIEW) return "";
  var cur=fanTeamOf(ST.user);
  var curEm=emojiOf(ST.user)||"\uD83C\uDFAF";
  var curName=nameOf(ST.user); if(curName==="(unknown)") curName="";
  function row(val,label,swatch,on){
    return '<button class="tp-row'+(on?" on":"")+'" data-team="'+x(val)+'" data-find="'+x(label.toLowerCase())+'">'+
           '<span class="tp-sw" style="background:'+swatch+'"></span>'+
           '<span class="tp-nm">'+x(label)+'</span>'+
           (on?'<span class="tp-ck">&#10003;</span>':'')+'</button>';
  }
  var h='<div class="ms-backdrop" id="tp-backdrop"></div>';
  h+='<div class="ms-sheet">';
  h+='<button class="ms-close" id="b-tp-close" aria-label="Close">&#10005;</button>';
  h+='<div class="ms-head">Your profile</div>';
  h+='<div class="ms-sub-head">Name and badge are visible to the group</div>';

  h+='<div class="tp-sec">Display name</div>';
  h+='<input class="tp-search" id="tp-name" maxlength="30" placeholder="Your name" autocomplete="off" value="'+x(curName).replace(/"/g,"&quot;")+'">';

  h+='<div class="tp-sec">Badge <span>earned in the Hub</span></div>';
  if(ST.myBadges===undefined){
    h+='<div class="tp-empty">Loading your badges\u2026</div>';
  } else {
    var earned=BADGE_LIST.filter(function(b){ return ST.myBadges[b.id]; });
    // A badge equipped before this list existed, or one earned in an app that
    // knows a badge cfbpool does not, still deserves to show as selected.
    if(curEm && !earned.some(function(b){ return b.icon===curEm; })){
      var known=badgeByIcon(curEm);
      earned.unshift(known||{id:"_current",icon:curEm,name:"Current",rarity:"common"});
    }
    if(!earned.length){
      h+='<div class="tp-empty">No badges yet \u2014 earn them in the Hub</div>';
    } else {
      h+='<div class="tp-badges">';
      earned.forEach(function(b){
        var rc=BADGE_RARITY[b.rarity]||BADGE_RARITY.common;
        h+='<button class="tp-badge'+(b.icon===curEm?" on":"")+'" data-badge="'+x(b.icon)+'"'+
           ' title="'+x(b.name)+'" style="border-color:'+rc.border+';background:'+rc.bg+'">'+
           b.icon+'</button>';
      });
      h+='</div>';
    }
  }

  h+='<div class="tp-sec">Look, logos &amp; team colors <span>set once in your Profile, used on every page</span></div>';
  h+='<a class="tp-era sel" href="index.html?go=profile&amp;tab=set" style="display:block;text-decoration:none;color:inherit;text-align:center">Open Profile settings<span>Your theme, logo era and team colors</span></a>';
  h+='</div>';
  return h;
}

function renderMyStatsSheet(){
  // ST.statsUid names whose sheet is open — your own row or anyone else's.
  var who=ST.statsUid;
  if(!who || PUBLIC_VIEW) return "";
  var mine=(who===ST.user);
  var m=playerMetrics(who);
  var none=(m.weeks===0);
  function box(label, value, color, sub){
    return '<div class="ms-box">'+
           '<div class="ms-val" style="color:'+color+'">'+value+'</div>'+
           '<div class="ms-lbl">'+label+'</div>'+
           '<div class="ms-sub">'+(sub||"&nbsp;")+'</div>'+
           '</div>';
  }
  var fin=(m.avgFinish===null)?null:(m.avgField>1 ? (m.avgField-m.avgFinish)/(m.avgField-1) : 1);
  var h='<div class="ms-backdrop" id="ms-backdrop"></div>';
  h+='<div class="ms-sheet">';
  h+='<button class="ms-close" id="b-mystats-close" aria-label="Close">&#10005;</button>';
  h+='<div class="ms-head">'+pem(who)+x(nameOf(who))+'</div>';
  h+='<div class="ms-sub-head">'+(mine?"Your season":"Season")+(none?"":" &middot; "+m.weeks+" week"+(m.weeks!==1?"s":"")+" played")+'</div>';
  h+='<div class="ms-grid">';
  h+=box("Hit rate", none?"\u2013":_pct(m.hitRate),
         none?"var(--dim)":_gradeColor(m.hitRate),
         none?"no weeks played yet":m.correct+"-"+(m.resolved-m.correct)+" against the spread");
  h+=box("Favorites", none?"\u2013":_pct(m.favPct),
         none?"var(--dim)":_leanColor(m.favPct),
         none?"":(m.favPct===null?"":((mine?"you lean ":"leans ")+(m.favPct>=0.5?"chalk":"dogs"))));
  h+=box("Points", none?"\u2013":_pct(m.ptsPct),
         none?"var(--dim)":_gradeColor(m.ptsPct),
         none?"":m.earned+" of "+m.available+" available");
  h+=box("Finish", (m.avgFinish===null)?"\u2013":("#"+(Math.round(m.avgFinish*10)/10)),
         (m.avgFinish===null)?"var(--dim)":_gradeColor(fin),
         (m.avgFinish===null)?"":("average of "+Math.round(m.avgField)+" players"));

  // Weeks won — shared wins count for everyone tied at the top.
  h+=box("Weeks won", none?"\u2013":String(m.weekWins),
         none?"var(--dim)":(m.weekWins?"var(--gold-dark)":"var(--muted)"),
         none?"":(m.podiums?(m.podiums+" top-three finish"+(m.podiums!==1?"es":""))
                           :("of "+m.weeks+" week"+(m.weeks!==1?"s":"")+" played")));

  h+=box("Best week", (m.bestWeekPts===null)?"\u2013":String(m.bestWeekPts),
         (m.bestWeekPts===null)?"var(--dim)":"var(--gold-dark)",
         (m.bestWeekPts===null)?"":("week "+guessWeekNumber(ST.weekLabels[m.bestWeekId]||m.bestWeekId)));

  var topN=m.topW+m.topL;
  h+=box("Top pick", topN?(m.topW+"-"+m.topL):"\u2013",
         topN?_gradeColor(m.topW/topN):"var(--dim)",
         topN?((mine?"your":"their")+" biggest play each week"):"");

  // Calibration: are your points on the right games? Positive means your
  // high-confidence half hits more than your low half, which is the whole job.
  h+=box("Calibration", (m.calib===null)?"\u2013":((m.calib>=0?"+":"\u2212")+Math.abs(Math.round(m.calib*100))),
         (m.calib===null)?"var(--dim)":_gradeColor(0.5+m.calib),
         (m.calib===null)?"":(_pct(m.hiRate)+" high \u00b7 "+_pct(m.loRate)+" low"));

  var stk=m.streak, stkTxt=(!stk)?"\u2013":((stk>0?"W":"L")+Math.abs(stk));
  h+=box("Streak", stkTxt,
         (!stk)?"var(--dim)":(stk>0?"var(--green)":"var(--red)"),
         (!stk)?"":("best W"+m.bestRun+" \u00b7 worst L"+m.worstRun));

  h+=box("Tiebreaker", (m.tbAvgMiss===null)?"\u2013":String(Math.round(m.tbAvgMiss*10)/10),
         (m.tbAvgMiss===null)?"var(--dim)":"var(--blue)",
         (m.tbAvgMiss===null)?"":("avg miss \u00b7 closest "+m.tbClosest+"\u00d7"));
  h+='</div>';

  h+=rankChartSvg(rankHistory(who));

  // ── Splits ────────────────────────────────────────────────────────────
  // Wider rows for the stats that need two numbers side by side.
  function splitRow(label, left, right){
    return '<div class="ms-row"><div class="ms-row-lbl">'+label+'</div>'+
           '<div class="ms-row-val">'+left+(right?'<span>'+right+'</span>':'')+'</div></div>';
  }
  function rec(r){
    var n=r.w+r.l;
    return n ? (r.w+"-"+r.l+" <b style=\"color:"+_gradeColor(r.w/n)+"\">"+Math.round(r.w/n*100)+"%</b>") : "\u2013";
  }
  if(!none){
    h+='<div class="ms-rows">';
    h+=splitRow("Chalk vs dogs", "Favorites "+rec(m.chalk), "Dogs "+rec(m.dogs));
    var cn=m.contraW+m.contraL;
    h+=splitRow("Off the crowd",
      (m.contraPct===null?"\u2013":_pct(m.contraPct)+" of picks"),
      cn?(m.contraW+"-"+m.contraL+" when "+(mine?"you are":"they do")):"");
    h+=splitRow("Nice \u{1F60F}",
      "69 as tiebreaker <b style=\"color:"+(m.tb69?"var(--purple)":"var(--muted)")+"\">"+m.tb69+"\u00d7</b>",
      m.tb69?("week"+(m.tb69Weeks.length!==1?"s":"")+" "+m.tb69Weeks.join(", ")):"");
    if(m.nemesis||m.ally){
      h+=splitRow("Teams",
        m.nemesis?("Nemesis "+x(m.nemesis)+" <b style=\"color:var(--red)\">"+m.nemesisNet+"</b>"):"\u2013",
        m.ally?("Best "+x(m.ally)+" <b style=\"color:var(--green)\">+"+m.allyNet+"</b>"):"");
    }
    h+='</div>';
  }
  h+='</div>';
  return h;
}

// A player's recent form. Returns null when there isn't enough to judge.
function playerForm(uid){
  var weeks=(ST.weekIds||[]).filter(function(w){ return weekIsComplete(w); }).slice(-FORM_WEEKS);
  if(weeks.length<2) return null;                  // one week isn't form
  var correct=0, total=0;
  weeks.forEach(function(w){
    var picks=((ST.picks[w]||{})[uid])||{};
    var results=ST.results[w]||{};
    activeGames(w).forEach(function(gid){
      var p=picks[gid], r=results[gid];
      if(!r || !p || !p.side) return;
      total++;
      if(p.side===r) correct++;
    });
  });
  if(total<FORM_MIN_PICKS) return null;
  var pct=correct/total;
  if(pct>=FORM_HOT)  return {state:"hot",  pct:pct, correct:correct, total:total,
                             label:correct+"-"+(total-correct)+" last "+weeks.length+" weeks"};
  if(pct<=FORM_COLD) return {state:"cold", pct:pct, correct:correct, total:total,
                             label:correct+"-"+(total-correct)+" last "+weeks.length+" weeks"};
  return null;                                      // middling — no badge
}

// Small marker shown next to a player's name.
function formIcon(f, size){
  if(!f) return "";
  var px=size||10;
  return '<span class="form-mark" title="'+x(f.label||"")+'" style="font-size:'+px+'px">'+
         (f.state==="hot" ? "&#128293;" : "&#129482;")+'</span>';
}

// ── MONEY LEAGUE ──────────────────────────────────────────────────────────
// Settings live on the group so every member sees the same pot.
function moneyOn(){ return !!(ST.money && ST.money.enabled && Number(ST.money.buyIn)>0); }

function moneyBuyIn(){ return Number((ST.money&&ST.money.buyIn)||0); }

function moneyPot(){ return moneyBuyIn() * (PARTS||[]).length; }

// Share of the pot paid out weekly. The rest goes to the season winner.
// Defaults to 0: the whole pot rides on the season unless an admin says otherwise.
function moneyWeeklyPct(){
  var v=(ST.money&&ST.money.weeklyPct);
  v=(v===undefined||v===null)?0:Number(v);
  if(isNaN(v)) v=0;
  return Math.max(0,Math.min(100,v));
}

function moneyWeeklyPool(){ return moneyPot()*(moneyWeeklyPct()/100); }

function moneySeasonPrize(){ return moneyPot()-moneyWeeklyPool(); }

// The weekly share is spread over every week of the season, whether or not it's
// been played — otherwise the prize would balloon early and shrink later.
function moneyPerWeek(){
  var wks=(ST.weekIds||[]).length;
  return wks>0 ? moneyWeeklyPool()/wks : 0;
}

// The season prize is only real once every week has finished.
function seasonComplete(){
  var wks=(ST.weekIds||[]);
  if(!wks.length) return false;
  for(var i=0;i<wks.length;i++){ if(!weekIsComplete(wks[i])) return false; }
  return true;
}

// Whole dollars where possible, cents only when a split needs them.
function moneyFmt(v){
  var n=Number(v)||0;
  return "$"+(Math.abs(n-Math.round(n))<0.005 ? String(Math.round(n)) : n.toFixed(2));
}

// ── PICKS REMINDER ────────────────────────────────────────
// A static page can't send mail on a schedule, so this prepares the message and
// the admin taps send. The app decides who needs it and when to prompt.
function remindersOn(){ return !!ST.remindersOn; }

function emailOf(uid){ var e=USER_DIR[uid]; return (e&&e.email)||""; }

// Anyone without a full slate in. Missing an email is reported separately so a
// gap in the address list can't silently drop someone.
function missingPickers(weekId){
  var active=activeGames(weekId), need=active.length, out=[], noEmail=[];
  (PARTS||[]).forEach(function(p){
    var picks=((ST.picks[weekId]||{})[p])||{}, made=0;
    active.forEach(function(gid){ if(pickComplete(picks[gid])) made++; });
    if(made>=need) return;
    var em=emailOf(p);
    if(em) out.push({uid:p, name:nameOf(p), made:made, email:em});
    else noEmail.push(nameOf(p));
  });
  return {list:out, need:need, noEmail:noEmail};
}

// Hours until the week's first kickoff; null when unknown.
function hoursToLock(weekId){
  var lt=groupLockTs(weekId);
  if(!lt) return null;
  return (lt-Date.now())/3600000;
}

// The week's slate as plain text, for the opening email.
function slateText(weekId, compact){
  var games=ST.games[weekId]||{}, active=activeGames(weekId);
  if(!active.length) return "";
  var label=ST.weekLabels[weekId]||weekId;
  var lines=[label+" \u2014 "+active.length+" game"+(active.length!==1?"s":""), ""];
  active.forEach(function(gid){
    var g=games[gid]||{};
    var fav=(g.favSide==="away")?g.away:g.home;
    var line=(g.away||"?")+" @ "+(g.home||"?");
    if(g.favSide==="even"||!g.spread) line+="  (pick'em)";
    else line+="  ("+fav+" -"+g.spread+")";
    // Compact drops the kickoff time and the game name — the matchup and number
    // are what people need, and the rest is what pushes a mailto over the edge.
    if(!compact){
      if(g.kickoff) line+="  \u2014 "+g.kickoff;
      if(g.nick) line="["+g.nick+"] "+line;
    }
    lines.push(line);
  });
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  if(tb.away&&tb.home) lines.push("", "Tiebreaker: "+tb.away+" @ "+tb.home+" \u2014 "+tbLabel(weekId));
  return lines.join("\n");
}

// Opening email: the full slate to everyone, not just whoever is outstanding.
// Returns {href, overflow, pasted} — overflow means the slate wouldn't survive
// a mailto and has been put on the clipboard instead.
function slateMailto(weekId){
  var to=[];
  (PARTS||[]).forEach(function(p){ var e=emailOf(p); if(e) to.push(e); });
  if(!to.length) return null;
  var label=ST.weekLabels[weekId]||weekId;
  var link=location.origin+location.pathname+(GROUP_ID?("?group="+encodeURIComponent(GROUP_ID)):"");
  var lt=groupLockTs(weekId);
  var closes=lt ? new Date(lt).toLocaleString(undefined,
      {weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}) : "";
  var bcc=encodeURIComponent(to.join(","));
  var subj=encodeURIComponent(label+" is up \u2014 get your picks in");
  function wrap(slate){
    return slate+"\n\n"+(closes?("Picks close "+closes+".\n\n"):"")+
           "Submit here: "+link+"\n\n\u2014 Scorecery";
  }
  function build(b){ return "mailto:?bcc="+bcc+"&subject="+subj+"&body="+encodeURIComponent(b); }
  var full=wrap(slateText(weekId,false));
  var href=build(full);
  if(href.length<=1900) return {href:href, overflow:false, body:full};
  // Try again without kickoff times and game names before giving up on the link.
  var lean=wrap(slateText(weekId,true));
  href=build(lean);
  if(href.length<=1900) return {href:href, overflow:false, body:lean};
  // Still too long. The addresses can't be retyped, so they stay in the link and
  // the slate goes to the clipboard to be pasted.
  return {href:"mailto:?bcc="+bcc+"&subject="+subj, overflow:true, body:full};
}

// Prefilled message. BCC keeps the list private and stops 40 reply-alls.
function remindMailto(weekId){
  var m=missingPickers(weekId);
  if(!m.list.length) return null;
  var label=ST.weekLabels[weekId]||weekId;
  var hrs=hoursToLock(weekId);
  var when = (hrs==null) ? "before kickoff"
           : hrs<1       ? "within the hour"
           : hrs<24      ? ("in "+Math.round(hrs)+" hours")
           : ("in "+Math.round(hrs/24)+" day"+(Math.round(hrs/24)!==1?"s":""));
  var link=location.origin+location.pathname+(GROUP_ID?("?group="+encodeURIComponent(GROUP_ID)):"");
  var body=[
    "Picks for "+label+" close "+when+".",
    "",
    "Submit here: "+link,
    "",
    "— Scorecery"
  ].join("\n");
  var bcc=m.list.map(function(r){return r.email;}).join(",");
  function build(b){
    return "mailto:?bcc="+encodeURIComponent(bcc)+
           "&subject="+encodeURIComponent("Reminder: "+label+" picks due")+
           "&body="+encodeURIComponent(b);
  }
  var href=build(body);
  // Mail clients start truncating a mailto somewhere around 2000 characters, and
  // a long BCC list eats most of that. Recipients matter more than prose, so
  // shed the body rather than risk losing addresses.
  if(href.length>1900) href=build("Picks for "+label+" close "+when+". Submit here: "+link);
  return href;
}

function formatCountdownCfb(ms){
  if(ms<=0) return null;
  var s=Math.floor(ms/1000);
  var m=Math.floor(s/60); s=s%60;
  var h=Math.floor(m/60); m=m%60;
  var d=Math.floor(h/24); h=h%24;
  if(d>0) return d+'d '+h+'h '+('0'+m).slice(-2)+'m';
  if(h>0) return h+'h '+('0'+m).slice(-2)+'m '+('0'+s).slice(-2)+'s';
  return ('0'+m).slice(-2)+'m '+('0'+s).slice(-2)+'s';
}

// "total" = combined score of the nominated game (default, auto-fetchable)
// "prop"  = a question the admin writes, answered with a number and entered by hand.
// The question players read is derived from the player and stat, so the admin
// never has to phrase it twice.
function _syncPropLabel(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  var spec=propStatById(tb.stat);
  if(tb.player&&spec) setTiebreakerField(weekId,"prop",tb.player+" \u2014 "+spec.name);
}

function tbMode(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  return tb.mode==="prop" ? "prop" : "total";
}

// Is the week's tiebreaker set up enough to show players?
function tbReady(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  return tbMode(weekId)==="prop" ? !!(tb.prop&&String(tb.prop).trim())
                                 : !!(tb.away&&tb.home);
}

// What players are being asked for.
// Has the tiebreaker started, i.e. can everyone's guess be shown?
// Prefers the tiebreaker game's own kickoff; falls back to the week's lock so a
// prop or an off-slate game still reveals at a sensible moment.
function tbStarted(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  if(tb.actual!=null) return true;                 // answer is in — nothing to protect
  if(ST.locked&&ST.locked[weekId]) return true;    // admin locked the week
  // If the tiebreaker match is one of this week's games, use its kickoff.
  var games=(ST.games&&ST.games[weekId])||{};
  var ids=Object.keys(games);
  for(var i=0;i<ids.length;i++){
    var g=games[ids[i]];
    if(!g) continue;
    if(tb.away && tb.home &&
       normalizeTeamName(g.away)===normalizeTeamName(tb.away) &&
       normalizeTeamName(g.home)===normalizeTeamName(tb.home)){
      return isGameLocked(weekId, ids[i]);
    }
  }
  // Its own kickoff, saved when the tiebreaker was set from the schedule.
  if(tb.kickoffTs) return Date.now()>=Number(tb.kickoffTs);
  // Failing that, look the game up in the live scoreboard by event id.
  if(tb.eventId && _scData && _scData.events){
    for(var e=0;e<_scData.events.length;e++){
      var ev=_scData.events[e];
      if(String(ev.id)!==String(tb.eventId)) continue;
      var est=(((ev.competitions||[])[0]||{}).status||ev.status||{}).type||{};
      return est.state!=="pre";
    }
  }
  // Nothing tells us when it starts. The tiebreaker is almost always the last
  // game of the week, so wait for the whole slate rather than revealing on the
  // FIRST kickoff — that exposed every guess while the game was still upcoming.
  var _act=activeGames(weekId);
  if(_act.length) return _act.every(function(gid){ return isGameLocked(weekId,gid); });
  var lt=groupLockTs(weekId);
  return !!(lt && Date.now()>=lt);
}

function tbLabel(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  return tbMode(weekId)==="prop" ? String(tb.prop||"Prop") : "Total Points";
}

function propStatById(id){
  for(var i=0;i<PROP_STATS.length;i++) if(PROP_STATS[i].id===id) return PROP_STATS[i];
  return null;
}

// Loose name compare: lowercase, strip punctuation/accents-ish, collapse spaces.
function _normName(n){
  return String(n||"").toLowerCase().replace(/[.'`-]/g,"").replace(/\s+/g," ").trim();
}

// Read one player's stat out of a game's box score.
// Reports what it found rather than guessing: a player who didn't record a line
// is "no stat", not zero — that distinction decides someone's week.
function fetchPropResult(weekId){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  if(!tb.eventId){ toast("Pick the game first (press & hold it in the import list)"); return; }
  if(!tb.player){ toast("Enter the player's name"); return; }
  var spec=propStatById(tb.stat);
  if(!spec){ toast("Choose a stat"); return; }
  var btn=document.getElementById("b-tb-fetch-prop");
  if(btn){ btn.textContent="Loading\u2026"; btn.disabled=true; }
  function done(){ if(btn){ btn.textContent="\u{1F4CA} Fetch"; btn.disabled=false; } }

  fetch("https://site.api.espn.com/apis/site/v2/sports/football/college-football/summary?event="+encodeURIComponent(tb.eventId))
    .then(function(r){return r.json();})
    .then(function(data){
      var teams=(data&&data.boxscore&&data.boxscore.players)||[];
      if(!teams.length){ done(); toast("No box score yet \u2014 try after kickoff"); return; }
      var want=_normName(tb.player), wantLast=want.split(" ").pop();
      var found=null, sawPlayer=false;
      teams.forEach(function(t){
        (t.statistics||[]).forEach(function(grp){
          if(String(grp.name||"").toLowerCase()!==spec.group) return;
          var labels=(grp.labels||[]).map(function(l){return String(l).toUpperCase();});
          var idx=labels.indexOf(spec.label.toUpperCase());
          (grp.athletes||[]).forEach(function(row){
            var a=row.athlete||{};
            var nm=_normName(a.displayName||a.shortName||a.fullName);
            var hit = nm===want || (wantLast && nm.split(" ").pop()===wantLast);
            if(!hit) return;
            sawPlayer=true;
            if(idx<0) return;                       // player found, column missing
            var v=(row.stats||[])[idx];
            if(v===undefined||v===null||v==="") return;
            var num=parseFloat(String(v).replace(/[^0-9.\-]/g,""));
            if(!isNaN(num)) found={value:num, name:a.displayName||tb.player};
          });
        });
      });
      done();
      if(found){
        setTiebreakerField(weekId,"actual",found.value);
        var inp=document.getElementById("tb-actual");
        if(inp) inp.value=found.value;
        toast("\u2713 "+found.name+" \u2014 "+spec.name+": "+found.value);
        draw();
      } else if(sawPlayer){
        toast(tb.player+" has no "+spec.name.toLowerCase()+" recorded \u2014 enter it by hand");
      } else {
        toast("Couldn't find "+tb.player+" in this box score");
      }
    })
    .catch(function(){ done(); toast("Could not reach ESPN"); });
}

function setConf(weekId,gid,confRaw){
  var uk=pickUid();
  if(!uk){toast("Select your name first");return;}
  if(pickGameLocked(weekId,gid)){toast("&#128274; Game is locked");return;}
  if(!ST.picks[weekId])ST.picks[weekId]={};
  if(!ST.picks[weekId][uk])ST.picks[weekId][uk]={};
  var picks=ST.picks[weekId][uk];
  var conf=confRaw?Number(confRaw):null;
  if(!picks[gid])picks[gid]={};
  var prevConf=Number(picks[gid].conf)||null;

  // Every number is used once. If the one tapped already sits on another game,
  // the two games trade: that game takes this game's old number, or goes blank
  // if this game had none. A number on a game that has kicked off can't move,
  // so the whole change is refused rather than half-applied.
  var holders=[];
  if(conf){
    Object.keys(picks).forEach(function(o){
      if(o===gid||o==="tb"||!picks[o]||typeof picks[o]!=="object") return;
      if(Number(picks[o].conf)===conf) holders.push(o);
    });
    for(var hi=0;hi<holders.length;hi++){
      if(pickGameLocked(weekId,holders[hi])){
        toast("&#128274; "+conf+" is on a game that has already kicked off");
        return;
      }
    }
  }

  function write(target,val){
    if(!DB) return;
    var ref=DB.ref(BASE+"/picks/"+weekId+"/"+uk+"/"+target+"/conf");
    _saveStart();
    var cb=function(err){
      if(!err){ var t=document.getElementById("tick-"+target); if(t){ t.innerHTML='<span class="save-tick">&#10003;</span>'; setTimeout(function(){t.innerHTML="";},1000); } }
      _saveEnd(err);
    };
    if(val) ref.set(val,cb); else ref.remove(cb);
  }

  var swappedTo=null;
  holders.forEach(function(o,i){
    // Only the first holder can take the old number; any extra (a duplicate left
    // over from before swapping existed) is simply cleared.
    var give=(i===0)?prevConf:null;
    if(give) picks[o].conf=give; else delete picks[o].conf;
    write(o,give);
    if(i===0) swappedTo={gid:o, conf:give};
  });

  if(conf)picks[gid].conf=conf; else delete picks[gid].conf;
  _savePickCache(weekId, uk, picks);
  // Update chips in-place — no full redraw, no flash
  _updateConfChipsDom(weekId, picks);
  _updateProgressBar(weekId);
  _updatePickAccent(weekId,gid);
  holders.forEach(function(o){ _updatePickAccent(weekId,o); });
  write(gid,conf);

  if(swappedTo){
    var og=(ST.games[weekId]||{})[swappedTo.gid]||{}, op=picks[swappedTo.gid]||{};
    var oname=op.side?(op.side==="away"?og.away:og.home):((og.away||"?")+" @ "+(og.home||"?"));
    toast("&#8644; "+x(oname)+(swappedTo.conf?(" moved to "+swappedTo.conf):" lost its number"));
  }
}

// Weekly recap. mode "prose" (default) = narrative paragraph like a commissioner email;
// mode "card" = compact stat card with medals.
// ── RECAP COLOUR ──────────────────────────────────────────
// Seeded off the week id, so a given week always reads the same however many
// times it's shared, while different weeks pick different phrasings.
function _recapRand(weekId){
  // FNV-1a then xorshift. The obvious version — h*31 seeded into a linear
  // congruential step — barely diverges for adjacent ids, so "w1" and "w2" drew
  // almost the same first number and every week picked the same phrasing.
  var h=2166136261>>>0, str=String(weekId||"w");
  for(var i=0;i<str.length;i++){ h^=str.charCodeAt(i); h=Math.imul(h,16777619)>>>0; }
  return function(){
    h^=h<<13; h>>>=0;
    h^=h>>>17;
    h^=h<<5;  h>>>=0;
    return h/4294967296;
  };
}

function _pick(rnd, arr){ return arr[Math.floor(rnd()*arr.length)]; }

// Season table through this week — the recap's biggest gap was that it only
// ever talked about the week in isolation.
function _seasonTop(weekId, n){
  var ids=(ST.weekIds||[]), idx=ids.indexOf(weekId);
  if(idx<0) return null;
  var tot=(PARTS||[]).map(function(p){
    var t=0; for(var i=0;i<=idx;i++) t+=weekScore(ids[i],p).total;
    return {name:nameOf(p), total:t};
  }).filter(function(r){ return r.total>0; });
  if(tot.length<3) return null;
  tot.sort(function(a,b){ return b.total-a.total; });
  return tot.slice(0, n||3);
}

// Is this the best single week anyone has posted so far?
function _seasonHigh(weekId, winnerScore){
  var ids=(ST.weekIds||[]), idx=ids.indexOf(weekId);
  if(idx<1) return false;                       // week 1 is trivially the high
  var best=0;
  for(var i=0;i<idx;i++){
    (PARTS||[]).forEach(function(p){
      var t=weekScore(ids[i],p).total;
      if(t>best) best=t;
    });
  }
  return winnerScore>best;
}

// How the group's biggest calls fared. Each player's top confidence for the
// week, win or lose — at any size this is the number people actually feel.
function _topPickCarnage(weekId, active){
  var results=ST.results[weekId]||{}, hit=0, miss=0;
  (PARTS||[]).forEach(function(p){
    var picks=((ST.picks[weekId]||{})[p])||{}, top=null;
    active.forEach(function(gid){
      var pk=picks[gid];
      if(!pk||!pk.side||!pk.conf) return;
      if(!top || Number(pk.conf)>Number(picks[top].conf)) top=gid;
    });
    if(!top) return;
    var r=results[top];
    if(!r||r==="push") return;                 // undecided or void, no verdict
    if(picks[top].side===r) hit++; else miss++;
  });
  var n=hit+miss;
  return n ? {hit:hit, miss:miss, n:n, missShare:miss/n} : null;
}

// How tight the week was at the top.
function _fieldShape(scored, winnerScore){
  if(scored.length<4) return null;
  var within5=scored.filter(function(r){ return winnerScore-r.total<=5; }).length;
  return {n:scored.length, within5:within5};
}

// Best and worst records against the spread. Worth its own line because a
// confidence pool scores by weight, not by hit count — the best record often
// isn't the week winner, and that gap is the interesting part.
function _recordExtremes(scored, winnerName){
  if(scored.length<4) return null;
  var byRec=scored.slice().sort(function(a,b){
    return (b.correct-b.wrong)-(a.correct-a.wrong) || b.correct-a.correct;
  });
  var top=byRec[0], bot=byRec[byRec.length-1];
  var bestNames=byRec.filter(function(r){ return r.correct===top.correct && r.wrong===top.wrong; })
                     .map(function(r){ return nameOf(r.name); });
  var worstNames=byRec.filter(function(r){ return r.correct===bot.correct && r.wrong===bot.wrong; })
                      .map(function(r){ return nameOf(r.name); });
  return {
    best:{names:bestNames, correct:top.correct, wrong:top.wrong, pts:top.total},
    worst:{names:worstNames, correct:bot.correct, wrong:bot.wrong, pts:bot.total},
    // Did the best record actually win the week?
    bestWon: bestNames.indexOf(winnerName)>=0
  };
}

// An unbeaten card, or the fact that nobody managed one.
function _cleanSheets(scored){
  return scored.filter(function(r){ return r.wrong===0 && r.correct>=5; })
               .map(function(r){ return nameOf(r.name); });
}

// Who moved most in the season table this week.
function _biggestMover(weekId){
  var ids=(ST.weekIds||[]), idx=ids.indexOf(weekId);
  if(idx<1) return null;                       // no prior week to move from
  function ranksThrough(upto){
    var tot=(PARTS||[]).map(function(p){
      var t=0;
      for(var i=0;i<=upto;i++) t+=weekScore(ids[i],p).total;
      return {p:p,t:t};
    });
    var out={};
    tot.forEach(function(a){
      out[a.p]=1+tot.filter(function(b){ return b.t>a.t; }).length;
    });
    return out;
  }
  var before=ranksThrough(idx-1), after=ranksThrough(idx), best=null;
  (PARTS||[]).forEach(function(p){
    var gain=before[p]-after[p];
    if(gain>0 && (!best||gain>best.gain)) best={name:nameOf(p), gain:gain, to:after[p]};
  });
  return (best && best.gain>=3) ? best : null;
}

// The biggest confidence that went down — the mirror of the gutsiest hit.
function _biggestBust(weekId, active){
  var games=ST.games[weekId]||{}, results=ST.results[weekId]||{}, worst=null;
  (PARTS||[]).forEach(function(p){
    var picks=((ST.picks[weekId]||{})[p])||{};
    active.forEach(function(gid){
      var pk=picks[gid], r=results[gid], g=games[gid];
      if(!pk||!pk.side||!r||r==="push"||pk.side===r||!g) return;
      var conf=Number(pk.conf)||0;
      if(!worst||conf>worst.conf){
        worst={name:p, conf:conf, team:(pk.side==="away"?g.away:g.home)};
      }
    });
  });
  return worst;
}

// The game that caught the most people out, and the one the group nailed.
function _groupSplits(weekId, active){
  var games=ST.games[weekId]||{}, results=ST.results[weekId]||{};
  var trap=null, chalk=null;
  active.forEach(function(gid){
    var r=results[gid], g=games[gid];
    if(!r||r==="push"||!g) return;
    var wrong=0, tot=0;
    (PARTS||[]).forEach(function(p){
      var pk=((ST.picks[weekId]||{})[p]||{})[gid];
      if(!pk||!pk.side) return;
      tot++; if(pk.side!==r) wrong++;
    });
    if(tot<3) return;                       // too few picks to call it a trend
    var team=(r==="away"?g.away:g.home);
    if(!trap||wrong/tot>trap.share) trap={team:team, wrong:wrong, tot:tot, share:wrong/tot};
    if(!chalk||(tot-wrong)/tot>chalk.share) chalk={team:team, right:tot-wrong, tot:tot, share:(tot-wrong)/tot};
  });
  return {trap:trap, chalk:chalk};
}

// How many pushes landed, since half-points are a talking point of their own.
function _pushCount(weekId, active){
  var results=ST.results[weekId]||{}, n=0;
  active.forEach(function(gid){ if(results[gid]==="push") n++; });
  return n;
}

// Text only, so the same words can be auto-posted to chat.
function buildWeekRecap(weekId, mode){
  mode = mode || "prose";
  var label=ST.weekLabels[weekId]||weekId;
  var active=activeGames(weekId);
  if(!active.length) return "";

  var scored=PARTS.map(function(p){
    var ws=weekScore(weekId,p);
    return {name:p, total:ws.total, correct:ws.correct, wrong:ws.wrong};
  }).filter(function(r){ return (r.correct+r.wrong)>0; });
  if(!scored.length) return "";
  scored.sort(function(a,b){ return b.total-a.total; });

  // Group into placement tiers (handles ties).
  var winnerScore=scored[0].total;
  var winners=scored.filter(function(r){return r.total===winnerScore;}).map(function(r){return nameOf(r.name);});
  // A points tie that the tiebreaker settled: the tiebreaker winner is THE winner,
  // and the others are narrated as the ones who tied them on points.
  var _wwUids=weekWinners(weekId), _tbWon=weekDecidedByTiebreak(weekId);
  var _tiedOnPts=winners.slice(), _winnerUid=_wwUids.length?_wwUids[0]:scored[0].name;
  if(_wwUids.length && _wwUids.length<winners.length) winners=_wwUids.map(nameOf);
  var secondScore=null, seconds=[];
  for(var i=0;i<scored.length;i++){ if(scored[i].total<winnerScore){ secondScore=scored[i].total; break; } }
  if(secondScore!=null) seconds=scored.filter(function(r){return r.total===secondScore;}).map(function(r){return nameOf(r.name);});
  // Third tier, so the podium can be named the way the pool emails do.
  var thirdScore=null, thirds=[];
  if(secondScore!=null){
    for(var t=0;t<scored.length;t++){ if(scored[t].total<secondScore){ thirdScore=scored[t].total; break; } }
    if(thirdScore!=null) thirds=scored.filter(function(r){return r.total===thirdScore;}).map(function(r){return nameOf(r.name);});
  }
  var lastScore=scored[scored.length-1].total;
  var lasts=scored.filter(function(r){return r.total===lastScore;}).map(function(r){return nameOf(r.name);});

  var winCounts=_weeklyWinCounts(weekId);

  var text;
  if(mode==="card"){
    var medals=["🥇","🥈","🥉"];
    var lines=["🏈 "+label+" Recap",""];
    scored.slice(0,3).forEach(function(r,i){
      lines.push(medals[i]+" "+nameOf(r.name)+" — "+r.total+" pts ("+r.correct+"-"+r.wrong+")");
    });
    if(_seasonHigh(weekId, winnerScore)) lines.push("   season high");
    if(scored.length>3){
      lines.push("");
      // No spoon — the label already says last.
      lines.push("Last: "+_joinNames(lasts)+" ("+lastScore+" pts)");
    }
    lines.push("");
    var _tp=_topPickCarnage(weekId, active);
    if(_tp && _tp.n>=4) lines.push("Top picks — "+_tp.hit+"-"+_tp.miss+" across the group");
    var _sp=_groupSplits(weekId, active);
    if(_sp.trap && _sp.trap.share>=0.6 && _sp.trap.wrong>=3){
      lines.push("Trap game — "+_sp.trap.team+", "+_sp.trap.wrong+" of "+_sp.trap.tot+" missed it");
    }
    var _re=_recordExtremes(scored, scored[0].name);
    if(_re){
      lines.push("Best record — "+_joinNames(_re.best.names)+", "+_re.best.correct+"-"+_re.best.wrong+
                 (_re.bestWon?"":" ("+_re.best.pts+" pts)"));
      lines.push("Worst record — "+_joinNames(_re.worst.names)+", "+_re.worst.correct+"-"+_re.worst.wrong);
    }
    var _pu=_pushCount(weekId, active);
    if(_pu) lines.push("Pushes — "+_pu+", half points each");
    var _cl=_cleanSheets(scored);
    if(_cl.length) lines.push("Unbeaten — "+_joinNames(_cl));
    var _mv=_biggestMover(weekId);
    if(_mv) lines.push("Big mover — "+_mv.name+", up "+_mv.gain+" to "+_ordinal(_mv.to));
    var _st=_seasonTop(weekId,3);
    if(_st){
      lines.push("");
      lines.push("Season");
      _st.forEach(function(r,i){ lines.push("  "+(i+1)+". "+r.name+" — "+r.total); });
    }
    lines.push("");
    lines.push("— via Scorecery");
    text=lines.join("\n");
  } else {
    // Narrative prose. Every beat has a few phrasings; the seed is the week id,
    // so a week always reads the same however often it's shared.
    var rnd=_recapRand(weekId);
    var parts=[];
    var wc = winCounts[_winnerUid]||1;
    var margin = (secondScore!=null) ? (winnerScore-secondScore) : null;

    // Winner.
    if(winners.length>1){
      parts.push(_pick(rnd,[
        _joinNames(winners)+" couldn't be separated atop "+label+", all on "+winnerScore+".",
        "Dead heat in "+label+": "+_joinNames(winners)+" all finished on "+winnerScore+".",
        _joinNames(winners)+" tied for the "+label+" win with "+winnerScore+" points."
      ]));
    } else {
      var w=winners[0];
      // "our first two-time winner" only holds if nobody has got there already.
      var firstMulti = wc>1 && !Object.keys(winCounts).some(function(k){
        return k!==_winnerUid && (winCounts[k]||0)>=wc;
      });
      var tag = firstMulti ? (" \u2014 our first "+(wc===2?"two":wc===3?"three":wc)+"-time winner")
              : wc>1       ? (" \u2014 win number "+wc+" this season")
              : "";
      parts.push(_pick(rnd,[
        w+" won "+label+" with "+winnerScore+" points"+tag+".",
        w+" takes "+label+", "+winnerScore+" points"+tag+".",
        label+" belongs to "+w+" \u2014 "+winnerScore+" points"+tag+".",
        w+" is your "+label+" winner on "+winnerScore+tag+"."
      ]));
      if(_tbWon){
        var _act=Number(ST.tiebreaker[weekId].actual), _wm=tbMiss(weekId,_winnerUid);
        var _others=_tiedOnPts.filter(function(n){ return n!==w; });
        parts.push(_pick(rnd,[
          _joinNames(_others)+" matched "+winnerScore+", but "+w+" was "+(_wm===0?"dead on":_wm+" off")+" the tiebreaker ("+_act+") and takes it.",
          "Level on "+winnerScore+" with "+_joinNames(_others)+" \u2014 the tiebreaker went to "+w+", "+(_wm===0?"who nailed "+_act:_wm+" off "+_act)+".",
          "Tied at the top, settled on the tiebreaker: "+w+" "+(_wm===0?"hit "+_act+" exactly.":"was "+_wm+" away from "+_act+".")
        ]));
      }
      if(_seasonHigh(weekId, winnerScore)){
        parts.push(_pick(rnd,[
          "That's the highest score anyone has posted this season.",
          "Best single week of the season so far.",
          "No one has scored more in a week all year."
        ]));
      }
    }

    // Runner-up, with the margin where it's interesting.
    if(seconds.length){
      var runner=(seconds.length>1?_joinNames(seconds):seconds[0]);
      if(margin!==null && margin<=1){
        parts.push(_pick(rnd,[
          runner+" fell "+margin+" short on "+secondScore+" — agonising.",
          "Just "+margin+" point"+(margin!==1?"s":"")+" back: "+runner+" on "+secondScore+".",
          runner+" came up "+margin+" light with "+secondScore+"."
        ]));
      } else if(margin!==null && margin>=10){
        parts.push(_pick(rnd,[
          runner+" was next on "+secondScore+", a distant "+margin+" adrift.",
          runner+" led the chasing pack on "+secondScore+", never really close.",
          "Nobody laid a glove on them — "+runner+" second on "+secondScore+"."
        ]));
      } else {
        parts.push(_pick(rnd,[
          runner+" took second on "+secondScore+".",
          runner+" finished runner-up with "+secondScore+".",
          "Second place to "+runner+", "+secondScore+" points."
        ]));
      }
    }

    // Third place, so the podium is complete.
    if(scored.length>=6 && thirds && thirds.length){
      parts.push(_pick(rnd,[
        _joinNames(thirds)+" rounded out the podium on "+thirdScore+".",
        "Third went to "+_joinNames(thirds)+" with "+thirdScore+".",
        _joinNames(thirds)+" completed the top three on "+thirdScore+"."
      ]));
    }

    // Wooden spoon.
    if(scored.length>2 && lastScore<winnerScore){
      var l=_joinNames(lasts);
      parts.push(_pick(rnd,[
        l+" propped up the table on "+lastScore+".",
        l+" will want this one back \u2014 "+lastScore+" points.",
        "Somebody has to finish last, and this week it's "+l+" on "+lastScore+".",
        l+" brought up the rear with "+lastScore+".",
        "Bottom of the pile: "+l+" on "+lastScore+"."
      ]));
    }

    // Colour: gather what's available, then use a couple of them.
    var colour=[];
    function addColour(team, line){ colour.push({team:team||null, line:line}); }
    var sp=_groupSplits(weekId, active);
    if(sp.trap && sp.trap.share>=0.6 && sp.trap.wrong>=3){
      // A clean sweep deserves stronger words than a mere majority.
      addColour(sp.trap.team, sp.trap.share===1
        ? _pick(rnd,[
            "Not one person had "+sp.trap.team+" — a full house of nil.",
            sp.trap.team+" beat the entire group. All "+sp.trap.tot+" of them.",
            "Nobody, and I mean nobody, had "+sp.trap.team+"."
          ])
        : _pick(rnd,[
            sp.trap.wrong+" of "+sp.trap.tot+" got "+sp.trap.team+" wrong — the week's great leveller.",
            "Almost nobody saw "+sp.trap.team+" coming ("+sp.trap.wrong+" of "+sp.trap.tot+" missed it).",
            sp.trap.team+" quietly wrecked "+sp.trap.wrong+" scorecards."
          ]));
    }
    if(sp.chalk && sp.chalk.share===1 && sp.chalk.tot>=3){
      addColour(sp.chalk.team, _pick(rnd,[
        "Everyone had "+sp.chalk.team+", so no separation there.",
        "The whole group took "+sp.chalk.team+" — free points all round."
      ]));
    }
    var _tbLine=_tiebreakNote(weekId, rnd, winners.length>1);
    if(_tbLine && !_tbWon) addColour(null, _tbLine);

    // The biggest calls. Worth a line whichever way it broke.
    var tp=_topPickCarnage(weekId, active);
    if(tp && tp.n>=4){
      if(tp.missShare>=0.5){
        addColour(null, _pick(rnd,[
          tp.miss+" of "+tp.n+" missed their biggest pick of the week.",
          "Brutal at the top of the cards: "+tp.miss+" of "+tp.n+" saw their best number go down.",
          "Only "+tp.hit+" of "+tp.n+" cashed their biggest call."
        ]));
      } else if(tp.missShare<=0.2){
        addColour(null, _pick(rnd,[
          "The big numbers held \u2014 "+tp.hit+" of "+tp.n+" landed their top pick.",
          tp.hit+" of "+tp.n+" got their biggest call right, so the chalk did its job."
        ]));
      } else {
        addColour(null, _pick(rnd,[
          tp.miss+" of "+tp.n+" lost their top pick.",
          "Top picks went "+tp.hit+"-"+tp.miss+" across the group."
        ]));
      }
    }

    // Tightness at the top, when it's actually tight.
    var shape=_fieldShape(scored, winnerScore);
    if(shape && shape.within5>=3 && shape.within5<=Math.max(4,Math.round(shape.n*0.25))){
      addColour(null, _pick(rnd,[
        "Tight at the top: "+shape.within5+" finished within 5 of the lead.",
        shape.within5+" players were within a touchdown of winning it."
      ]));
    }
    // Records against the spread, which don't have to match the points.
    var rec=_recordExtremes(scored, scored[0].name);
    if(rec){
      var bn=_joinNames(rec.best.names), br=rec.best.correct+"-"+rec.best.wrong;
      if(!rec.bestWon){
        addColour(null, _pick(rnd,[
          bn+" had the best record at "+br+" and still didn't win it \u2014 "+rec.best.pts+" points.",
          "Best card of the week belonged to "+bn+" ("+br+"), worth only "+rec.best.pts+".",
          bn+" went "+br+", the best in the pool, and finished with "+rec.best.pts+"."
        ]));
      } else {
        addColour(null, _pick(rnd,[
          bn+" also had the best record at "+br+".",
          "Points and record agreed for once: "+bn+" on "+br+"."
        ]));
      }
      addColour(null, _pick(rnd,[
        "Worst card went to "+_joinNames(rec.worst.names)+" at "+rec.worst.correct+"-"+rec.worst.wrong+".",
        _joinNames(rec.worst.names)+" finished "+rec.worst.correct+"-"+rec.worst.wrong+", the worst of the lot."
      ]));
    }
    // Unbeaten cards are worth a line either way.
    var clean=_cleanSheets(scored);
    if(clean.length){
      addColour(null, _pick(rnd,[
        _joinNames(clean)+" got through the week unbeaten.",
        "Not a single miss for "+_joinNames(clean)+"."
      ]));
    }
    // Season movement, once there's a previous week to move from.
    var mover=_biggestMover(weekId);
    if(mover){
      addColour(null, _pick(rnd,[
        mover.name+" climbed "+mover.gain+" places to "+_ordinal(mover.to)+" overall.",
        "Biggest riser was "+mover.name+", up "+mover.gain+" to "+_ordinal(mover.to)+".",
        mover.name+" is the week's big mover, "+mover.gain+" spots up to "+_ordinal(mover.to)+"."
      ]));
    }
    var pushes=_pushCount(weekId, active);
    if(pushes){
      addColour(null, _pick(rnd,[
        pushes+" game"+(pushes!==1?"s":"")+" landed on the number, so half-points all round.",
        "The bookmakers earned their money: "+pushes+" push"+(pushes!==1?"es":"")+"."
      ]));
    }
    // Two beats at most — a recap that lists everything stops being a recap —
    // and never two about the same game, which reads as the recap arguing with
    // itself ("X's 6 on BC cashed" next to "everyone had BC").
    var usedTeams={};
    for(var c=0; c<3 && colour.length; ){
      var pickIdx=Math.floor(rnd()*colour.length);
      var beat=colour.splice(pickIdx,1)[0];
      if(beat.team && usedTeams[beat.team]) continue;   // already covered
      if(beat.team) usedTeams[beat.team]=true;
      parts.push(beat.line);
      c++;
    }

    // Season table always closes the recap — a week means little without it.
    var top=_seasonTop(weekId,3);
    if(top){
      var lead=top[0], chase=top.slice(1);
      var gap=lead.total-top[1].total;
      if(gap===0){
        parts.push(_joinNames(top.filter(function(r){return r.total===lead.total;})
                     .map(function(r){return r.name;}))+" are level at the top of the season on "+lead.total+".");
      } else {
        parts.push(_pick(rnd,[
          lead.name+" leads the season on "+lead.total+", with "+
            chase[0].name+" and "+chase[1].name+" on "+chase[0].total+" and "+chase[1].total+".",
          "Season standings: "+lead.name+" "+lead.total+", "+chase[0].name+" "+chase[0].total+
            ", "+chase[1].name+" "+chase[1].total+".",
          lead.name+" still leads overall with "+lead.total+" \u2014 "+gap+
            " clear of "+chase[0].name+"."
        ]));
      }
    }

    var signoff=_pick(rnd,["— via Scorecery","— Scorecery","— via Scorecery 🔮"]);
    text="🏈 "+label+" Recap\n\n"+parts.join(" ")+"\n\n"+signoff;
  }

  return text;
}

// The tiebreaker only earns its keep when the top is actually tied. The rest of
// the time somebody nails it for nothing, which is funnier than it working.
function _tiebreakNote(weekId, rnd, tiedAtTop){
  var tb=(ST.tiebreaker&&ST.tiebreaker[weekId])||{};
  var actual=(tb.actual==null)?null:Number(tb.actual);
  if(actual===null||isNaN(actual)) return "";
  var best=null, exact=[];
  (PARTS||[]).forEach(function(p){
    var g=((ST.picks[weekId]||{})[p]||{}).tb;
    if(g==null||g==="") return;
    var miss=Math.abs(Number(g)-actual);
    if(isNaN(miss)) return;
    if(miss===0) exact.push(nameOf(p));
    if(best===null||miss<best.miss) best={name:nameOf(p), miss:miss, guess:Number(g)};
  });
  if(!best) return "";
  if(tiedAtTop){
    // It actually mattered — say so, that's the rarer event.
    return _pick(rnd,[
      "The tiebreaker finally earned its keep: "+(exact.length?_joinNames(exact)+" nailed "+actual+" exactly."
        : best.name+" was closest at "+best.guess+", "+best.miss+" off "+actual+"."),
      "Settled on the tiebreaker \u2014 "+(exact.length?_joinNames(exact)+" had "+actual+" on the nose."
        : best.name+" came within "+best.miss+" of "+actual+".")
    ]);
  }
  if(exact.length){
    return _pick(rnd,[
      _joinNames(exact)+" called the tiebreaker exactly \u2014 "+actual+" \u2014 and it counted for precisely nothing.",
      "Spare a thought for "+_joinNames(exact)+", who nailed the tiebreaker on "+actual+" in a week nobody needed it.",
      _joinNames(exact)+" hit "+actual+" on the nose. No prizes, the top wasn't tied."
    ]);
  }
  if(best.miss<=2){
    return _pick(rnd,[
      best.name+" was "+best.miss+" off the tiebreaker ("+actual+"), for all the good it did.",
      "Closest on the tiebreaker was "+best.name+" at "+best.guess+" against "+actual+" \u2014 academic, as it turned out."
    ]);
  }
  return "";
}

// Everything a finished week posts to chat. Prose first as the readable story,
// then the card with the numbers — separate keys so each lands exactly once and
// one can be dropped without affecting the other.
function postWeekWrap(weekId){
  if(!weekIsComplete(weekId)) return;
  botPost("recap_"+weekId,      buildWeekRecap(weekId,"prose"));
  botPost("recapcard_"+weekId,  buildWeekRecap(weekId,"card"));
}

// When a game grades, anyone who had a big number on the wrong side deserves a
// mention. Only fires for genuinely large calls — needling a lost 3 is noise.
function bustNeedle(weekId, gid, result){
  if(!result || result==="push") return "";
  var g=((ST.games[weekId])||{})[gid];
  if(!g) return "";
  var hit=[];
  (PARTS||[]).forEach(function(p){
    var pk=((ST.picks[weekId]||{})[p]||{})[gid];
    if(!pk||!pk.side||pk.side===result) return;
    var conf=Number(pk.conf)||0;
    if(conf>=8) hit.push({name:nameOf(p), conf:conf, team:(pk.side==="away"?g.away:g.home)});
  });
  if(!hit.length) return "";
  hit.sort(function(a,b){ return b.conf-a.conf; });
  var rnd=_recapRand(weekId+gid), top=hit[0];
  var winner=(result==="away"?g.away:g.home);
  if(hit.length===1){
    return _pick(rnd,[
      "\uD83D\uDC80 "+top.name+" had "+top.conf+" on "+top.team+". "+winner+" had other ideas.",
      "\uD83D\uDC80 "+top.conf+" points down the drain for "+top.name+" on "+top.team+".",
      "\uD83D\uDC80 Tough one for "+top.name+" \u2014 "+top.conf+" on "+top.team+", gone."
    ]);
  }
  var names=hit.map(function(h){ return h.name; });
  return _pick(rnd,[
    "\uD83D\uDC80 "+winner+" just cost "+_joinNames(names)+" a combined "+
      hit.reduce(function(a,h){return a+h.conf;},0)+" points.",
    "\uD83D\uDC80 "+_joinNames(names)+" "+(names.length===2?"both":"all")+
      " had big numbers on "+top.team+". All gone."
  ]);
}

// Key order from a Firebase snapshot won't match the order of our locally-mutated
// copy, so compare with sorted keys rather than raw JSON.stringify.
function _stableStr(v){
  if(v===null||typeof v!=="object") return JSON.stringify(v);
  if(Array.isArray(v)) return "["+v.map(_stableStr).join(",")+"]";
  return "{"+Object.keys(v).sort().map(function(k){
    return JSON.stringify(k)+":"+_stableStr(v[k]);
  }).join(",")+"}";
}

// Lock/unlock the spreads for a week. Purely a confirmation guard — it freezes the
// favorite/spread fields from accidental edits. It does NOT lock picks or end the week
// (games still lock at their own kickoff, scoring stays live).
function toggleSpreadsLock(weekId){
  if(!weekId) return;
  if(!ST.spreadsLocked) ST.spreadsLocked={};
  var newVal=!ST.spreadsLocked[weekId];
  ST.spreadsLocked[weekId]=newVal;
  if(DB) DB.ref(BASE+"/spreadsLocked/"+weekId).set(newVal);
  toast(newVal?"&#128274; Spreads locked in":"&#128275; Spreads unlocked");
  draw();
}

function _teamKey(s){ return String(s||"").toLowerCase().replace(/[^a-z]/g,""); }

function teamHex(name){
  if(!_TEAM_HEX){
    _TEAM_HEX={};
    Object.keys(TEAM_COLORS).forEach(function(k){ _TEAM_HEX[_teamKey(k)]=TEAM_COLORS[k][0]; });
  }
  var k=_teamKey(name);
  if(!k) return null;
  if(_TEAM_HEX[k]) return _TEAM_HEX[k];
  if(TEAM_ALIAS[k] && _TEAM_HEX[_teamKey(TEAM_ALIAS[k])]) return _TEAM_HEX[_teamKey(TEAM_ALIAS[k])];
  if(k.slice(-2)==="st" && _TEAM_HEX[k+"ate"]) return _TEAM_HEX[k+"ate"];   // Boise St
  if(k.slice(-5)==="state" && _TEAM_HEX[k.slice(0,-3)]) return _TEAM_HEX[k.slice(0,-3)];
  return null;
}

// Two teams can share near-identical colours (Alabama vs Arkansas), which would
// turn the split bar into one solid block. Nudge the second one until the seam
// is visible.
function _barPair(a,h){
  var A=a||"hsl(190,48%,52%)", H=h||"hsl(275,42%,58%)";
  if(a&&h&&_contrast(a,h)<1.6) H=_isDark(h)?_lighten(h,0.42):_shade(h,0.42);
  return [A,H];
}

function gameConsensus(weekId,gid){
  if(!isGameLocked(weekId,gid)) return null;
  var away=0,home=0,awayConf=0,homeConf=0;
  (PARTS||[]).forEach(function(u){
    var p=((ST.picks[weekId]||{})[u]||{})[gid];
    if(!pickComplete(p)) return;
    if(p.side==="away"){ away++; awayConf+=Number(p.conf)||0; }
    else if(p.side==="home"){ home++; homeConf+=Number(p.conf)||0; }
  });
  var n=away+home;
  if(!n) return null;
  return {n:n, away:away, home:home,
          awayPct:away/n, homePct:home/n,
          awayAvg:away?awayConf/away:null, homeAvg:home?homeConf/home:null,
          // How much the group is risking here overall — a game everyone rates a
          // 9 is a different animal from one everyone throws a 2 at.
          avg:(awayConf+homeConf)/n};
}

function swingBase(){
  if(_swingBase) return _swingBase;
  var t={};
  (PARTS||[]).forEach(function(u){ t[u]=seasonScore(u); });
  _swingBase=t;
  return t;
}

// What one unfinished game does to the viewer's standing. Returns the rank they'd
// hold if each side covered, holding every other undecided game where it is.
function gameSwing(weekId,gid,uid){
  if(!uid || !isGameLocked(weekId,gid)) return null;
  if((ST.results[weekId]||{})[gid]) return null;      // already decided
  var base=swingBase();
  if((PARTS||[]).length<2) return null;
  function rankIf(side){
    var mine=(base[uid]||0)+confOn(weekId,gid,uid,side), better=0;
    (PARTS||[]).forEach(function(q){
      if(q===uid) return;
      if((base[q]||0)+confOn(weekId,gid,q,side) > mine) better++;
    });
    return better+1;
  }
  return {away:rankIf("away"), home:rankIf("home"), field:(PARTS||[]).length};
}

function confOn(weekId,gid,uid,side){
  var p=((ST.picks[weekId]||{})[uid]||{})[gid];
  if(!pickComplete(p) || p.side!==side) return 0;
  return Number(p.conf)||0;
}

// Best and worst position still reachable this week. Brute-forces every outcome
// of the games that have kicked off but aren't graded — a ten-game slate is 1024
// combinations, so this is exact rather than an approximation from two extreme
// scenarios (which can be wrong when a rival has more riding on your own side).
// Games that haven't kicked off are excluded, same reveal rule as everywhere
// else, and reported separately so the range isn't mistaken for a final answer.
function finishRange(weekId,uid){
  if(!uid || (PARTS||[]).length<2) return null;
  var me=(PARTS||[]).indexOf(uid);
  if(me<0) return null;
  var res=ST.results[weekId]||{}, active=activeGames(weekId);
  var open=active.filter(function(gid){ return isGameLocked(weekId,gid) && !res[gid]; });
  var pending=active.filter(function(gid){ return !isGameLocked(weekId,gid); }).length;
  if(!open.length || open.length>12) return null;   // keep the brute force bounded
  var base=swingBase(), n=PARTS.length;
  var start=PARTS.map(function(q){ return base[q]||0; });
  var add=open.map(function(gid){
    return { away:PARTS.map(function(q){ return confOn(weekId,gid,q,"away"); }),
             home:PARTS.map(function(q){ return confOn(weekId,gid,q,"home"); }) };
  });
  var best=n, worst=1, combos=1<<open.length;
  for(var c=0;c<combos;c++){
    var tot=start.slice();
    for(var b=0;b<open.length;b++){
      var arr=((c>>b)&1)?add[b].home:add[b].away;
      for(var p=0;p<n;p++) tot[p]+=arr[p];
    }
    var mine=tot[me], better=0;
    for(var q2=0;q2<n;q2++) if(q2!==me && tot[q2]>mine) better++;
    if(better+1<best) best=better+1;
    if(better+1>worst) worst=better+1;
  }
  return {best:best, worst:worst, open:open.length, pending:pending, field:n};
}

// ── WEEK WIN CHANCE ───────────────────────────────────────
// Exact, not simulated: enumerate every outcome of the games still undecided,
// score the week under each, and count who finishes top. Each game is treated as
// a coin flip, which is the honest prior — the spread exists to make the cover
// roughly even, so weighting by it would double-count the number that already
// balanced the game. Ties split the credit, so the column always totals 100%.
function winChances(weekId){
  var res=ST.results[weekId]||{};
  var open=activeGames(weekId).filter(function(gid){ return !res[gid]; });
  var n=(PARTS||[]).length;
  if(!n || open.length>12) return null;
  var base=PARTS.map(function(u){ return weekScore(weekId,u).total; });
  var add=open.map(function(gid){
    return { away:PARTS.map(function(q){ return confOn(weekId,gid,q,"away"); }),
             home:PARTS.map(function(q){ return confOn(weekId,gid,q,"home"); }) };
  });
  var wins=[]; for(var z=0;z<n;z++) wins.push(0);
  var combos=1<<open.length;
  for(var c=0;c<combos;c++){
    var tot=base.slice();
    for(var b=0;b<open.length;b++){
      var arr=((c>>b)&1)?add[b].home:add[b].away;
      for(var p=0;p<n;p++) tot[p]+=arr[p];
    }
    var best=-Infinity, cnt=0;
    for(var q=0;q<n;q++){ if(tot[q]>best){ best=tot[q]; cnt=1; } else if(tot[q]===best) cnt++; }
    for(var r=0;r<n;r++) if(tot[r]===best) wins[r]+=1/cnt;
  }
  var out={};
  PARTS.forEach(function(u,i){ out[u]=wins[i]/combos; });
  return out;
}

// Two gates. First, no leak: every game still in play must already be revealed,
// because the calculation reads everyone's confidence on it. Second, timing:
// hold off until the second-to-last kickoff slot has begun. With ten games open
// this is thirty players sitting at 3% and reads as noise; near the end it turns
// into a real race. Keying on kickoff slots rather than a game count means
// simultaneous kickoffs come in together — when the second-to-last game shares a
// slot with others, the whole slot arrives at once.
function winChanceReady(weekId){
  var games=ST.games[weekId]||{}, res=ST.results[weekId]||{};
  var active=activeGames(weekId);
  var open=active.filter(function(gid){ return !res[gid]; });
  if(!open.length || open.length>12) return false;               // nothing left, or too many
  if(open.some(function(gid){ return !isGameLocked(weekId,gid); })) return false;
  var slots=[];
  active.forEach(function(gid){
    var ts=parseKickoffTs(games[gid]||{});
    if(ts && slots.indexOf(ts)<0) slots.push(ts);
  });
  if(!slots.length) return true;                                  // no kickoff data to wait on
  slots.sort(function(a,b){ return a-b; });
  return Date.now() >= slots[Math.max(0, slots.length-2)];
}

function winChanceFor(weekId,uid){
  if(!_winChanceCache){
    _winChanceCache = winChanceReady(weekId) ? (winChances(weekId)||{}) : {};
  }
  return _winChanceCache[uid];
}

// ── WHAT-IF ───────────────────────────────────────────────
// A sandbox on the Group grid: pick a winner for any game that's under way and
// the whole table re-scores and re-sorts. Only games that have kicked off can be
// set — the same reveal rule as everywhere else, so nothing leaks.
// ST.whatIf maps gid -> "away" | "home", scoped to one week.
function whatIfSide(gid){ return (ST.whatIf||{})[gid]||null; }

function whatIfCount(){ return Object.keys(ST.whatIf||{}).length; }

function clearWhatIf(){ ST.whatIf={}; }

// A player's week total with the hypothetical results folded in.
function projectedWeek(weekId, uid){
  var t=weekScore(weekId,uid).total;
  var picks=((ST.picks[weekId]||{})[uid])||{}, res=ST.results[weekId]||{};
  Object.keys(ST.whatIf||{}).forEach(function(gid){
    if(res[gid]) return;                       // a real result always wins
    var p=picks[gid];
    if(p&&p.side===ST.whatIf[gid]&&p.conf) t+=Number(p.conf);
  });
  return t;
}

// Which side is currently covering, judged from the live ESPN score against the
// pool's own spread. Null when the game hasn't started, has no score yet, or
// isn't in the feed. A game leading outright can still be failing to cover — a
// favourite up 7 on a -10 line is not covering — which is the whole point of
// reading the spread rather than the scoreboard.
function liveCoverSide(weekId, gid){
  var g=((ST.games[weekId])||{})[gid];
  if(!g) return null;
  var all=(_scData&&_scData.events)||[];
  var ev=null;
  for(var i=0;i<all.length;i++){ if(_eventMatchesGame(all[i],g)){ ev=all[i]; break; } }
  if(!ev) return null;
  var comp=(ev.competitions||[])[0]||{};
  var st=((comp.status||ev.status||{}).type)||{};
  if(st.state==="pre") return null;                       // nothing to read yet
  var comps=comp.competitors||[];
  var ac=comps.find(function(c){return c.homeAway==="away";})||{};
  var hc=comps.find(function(c){return c.homeAway==="home";})||{};
  if(ac.score==null||hc.score==null) return null;
  var aS=Number(ac.score), hS=Number(hc.score);
  if(isNaN(aS)||isNaN(hS)) return null;
  var sp=Number(g.spread)||0;
  if(!g.favSide||g.favSide==="even"){                     // pick'em: whoever leads
    if(aS===hS) return null;
    return aS>hS?"away":"home";
  }
  var favUpBy=(g.favSide==="home") ? (hS-aS) : (aS-hS);
  if(favUpBy===sp) return null;                           // dead on the number
  var dog=(g.favSide==="home")?"away":"home";
  return favUpBy>sp ? g.favSide : dog;
}

// Fill the sandbox from the live scoreboard. Only games that are under way and
// ungraded are touched; anything already final keeps its real result.
function whatIfFromLive(weekId){
  var res=ST.results[weekId]||{}, set=0, unread=0;
  if(!ST.whatIf) ST.whatIf={};
  activeGames(weekId).forEach(function(gid){
    if(res[gid] || !isGameLocked(weekId,gid)) return;
    var side=liveCoverSide(weekId,gid);
    if(side){ ST.whatIf[gid]=side; set++; } else unread++;
  });
  return {set:set, unread:unread};
}

// Fill the sandbox from the feed and report what happened.
function applyWhatIfFromLive(weekId){
  var r=whatIfFromLive(weekId);
  draw();
  toast(r.set
    ? ("&#128225; "+r.set+" game"+(r.set!==1?"s":"")+" set from live scores"+
       (r.unread?(" &middot; "+r.unread+" not started"):""))
    : "No live scores to read yet");
}

// Where each player sits under the current scenario. Competition ranking, so a
// tie shares the place rather than being split arbitrarily.
function rankMap(weekId, scoreOf){
  var out={}, totals=(PARTS||[]).map(function(u){ return {u:u, p:scoreOf(u)}; });
  totals.forEach(function(t){
    var better=0;
    totals.forEach(function(o){ if(o.p>t.p) better++; });
    out[t.u]=better+1;
  });
  return out;
}

function whatIfRanks(weekId){
  return rankMap(weekId, function(u){ return projectedWeek(weekId,u); });
}

function _focusedField(){
  var el=document.activeElement;
  if(!el) return null;
  // Chat is a live feed — holding repaints here would hide incoming messages,
  // including the one you just sent. It keeps its existing behavior.
  if(el.id==="chat-input") return null;
  var tag=(el.tagName||"").toUpperCase();
  if(tag==="TEXTAREA") return el;
  if(tag!=="INPUT") return null;
  var t=(el.type||"text").toLowerCase();
  if(t==="checkbox"||t==="radio"||t==="button"||t==="submit"||t==="reset") return null;
  return el;
}

function _holdDrawFor(el){
  if(el._drawHold) return;
  el._drawHold=true;
  el.addEventListener("blur",function(){
    // Wait out the tap that caused the blur. Repainting immediately would delete
    // the button being pressed before its click ever fires.
    setTimeout(function(){
      if(_deferredDraw && !_focusedField()){ _deferredDraw=false; draw(); }
    },260);
  });
}

// Rank for a team, preferring the ESPN id. `name` is a fallback for older weeks
// whose games were stored before ids were captured.
function rankFor(name, id){
  if(id && RANKINGS_BY_ID[String(id)]) return RANKINGS_BY_ID[String(id)];
  if(name){
    var r=RANKINGS[normalizeTeamName(name)];
    if(r) return r;
  }
  return null;
}

// Auto-posts to chat. The key makes each one once-only: the write is a
// transaction, so two admins with the app open can't both post it, and a
// rescored game can't repost an old line.
function botPost(key, text){
  if(!DB || PUBLIC_VIEW || !text) return;
  if(!(typeof isGroupAdminByUid==="function" && isGroupAdminByUid())) return;
  DB.ref(BASE+"/autoposts/"+key).transaction(
    function(cur){ return cur ? undefined : Date.now(); },
    function(err, committed){
      if(err || !committed) return;                 // someone else got there first
      DB.ref(BASE+"/chat").push().set({uid:BOT_UID, text:text, ts:Date.now(), bot:true});
    });
}

// What each player has won so far, keyed by uid.
function moneyWinnings(){
  var out={};
  (PARTS||[]).forEach(function(p){ out[p]=0; });
  if(!moneyOn()) return out;
  var per=moneyPerWeek();
  // Note: per can be 0 when the split is 100% season — carry on, because the
  // season prize below still needs to be awarded.
  (ST.weekIds||[]).forEach(function(w){
    if(!per) return;                                // nothing paid weekly
    if(!weekIsComplete(w)) return;                  // not won until it's finished
    var best=null, winners=[];
    (PARTS||[]).forEach(function(p){
      var t=weekScore(w,p).total;
      if(best===null||t>best){ best=t; winners=[p]; }
      else if(t===best) winners.push(p);
    });
    if(best===null||best<=0) return;                // nobody scored; nothing to award
    var share=per/winners.length;                   // ties split the week
    winners.forEach(function(p){ out[p]=(out[p]||0)+share; });
  });

  // Season prize — only once the whole season is in the books.
  var seasonPrize=moneySeasonPrize();
  if(seasonPrize>0 && seasonComplete()){
    var sBest=null, sWinners=[];
    (PARTS||[]).forEach(function(p){
      var tot=0;
      (ST.weekIds||[]).forEach(function(w){ tot+=weekScore(w,p).total; });
      if(sBest===null||tot>sBest){ sBest=tot; sWinners=[p]; }
      else if(tot===sBest) sWinners.push(p);
    });
    if(sBest!==null && sBest>0){
      var sShare=seasonPrize/sWinners.length;       // ties split the season too
      sWinners.forEach(function(p){ out[p]=(out[p]||0)+sShare; });
    }
  }
  return out;
}

// Update all confidence chip buttons in the DOM without re-rendering the page
function _updateConfChipsDom(weekId, picks){
  var active=activeGames(weekId);
  var N=active.length;
  // Build used map
  var used={};
  active.forEach(function(gid){
    var c=Number((picks[gid]||{}).conf)||null;
    if(c) used[c]=gid; // maps conf value → which gid owns it
  });
  active.forEach(function(gid){
    var myConf=Number((picks[gid]||{}).conf)||null;
    // Find all chip buttons for this game
    for(var i=1;i<=N;i++){
      var btn=document.querySelector('[data-conf-week="'+weekId+'"][data-conf-gid="'+gid+'"][data-conf-val="'+i+'"]');
      if(!btn) continue;
      var isSel=myConf===i;
      var isTakenByOther=!isSel&&used[i]&&used[i]!==gid;
      btn.className='conf-chip'+(isSel?' sel':isTakenByOther?' used':'');
      btn.disabled=isTakenByOther;
    }
  });
}

function confChips(selected,weekId,gid,N,canPick,usedConfs){
  var used=usedConfs||{};
  // Split into two rows for N>5 to avoid cramping on mobile
  var rows=N>5?[[1,Math.ceil(N/2)],[Math.ceil(N/2)+1,N]]:[[1,N]];
  var h='<div class="conf-chips" style="flex-direction:column;gap:3px">';
  rows.forEach(function(range){
    h+='<div style="display:flex;gap:3px">';
    for(var i=range[0];i<=range[1];i++){
      var sel=Number(selected)===i;
      var takenByOther=!sel&&used[i];
      if(canPick){
        var cls='conf-chip'+(sel?' sel':takenByOther?' used':'');
        h+='<button class="'+cls+'"'+(takenByOther?' disabled':'')+(takenByOther?'':' data-conf-week="'+weekId+'" data-conf-gid="'+gid+'" data-conf-val="'+i+'"')+'>'+i+'</button>';
      } else {
        h+='<div class="conf-chip'+(sel?' sel':'')+'" style="cursor:default">'+i+'</div>';
      }
    }
    h+='</div>';
  });
  h+='</div>';
  return h;
}

// Standing for the week as it really is, independent of how the table happens to
// be sorted — you can order by Poss or by a game column and still read position.
function weekRanks(weekId){
  return rankMap(weekId, function(u){ return weekScore(weekId,u).total; });
}
