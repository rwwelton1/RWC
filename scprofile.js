/* Scorecery profile sheet: one "Your profile" sheet that every pool page opens from its
   name button, drawn the same everywhere in the Store's sheet style.
   Profile tab: display name and badge. Look tab: theme (Classic or one you own from the
   Store), logo era, and college and NFL team colors. Everything saves to the player's
   account, the same fields Home's Profile uses, and the open page repaints at once.
   The page's own sheet stays in its file but is no longer opened. */
(function(){
  if(window.__scProfile) return; window.__scProfile=1;
  var BADGES=[{"id":"default","i":"🎯","n":"Sharpshooter","r":"common"},{"id":"drafted","i":"🪖","n":"Drafted","r":"common"},{"id":"old_school","i":"📠","n":"Old School","r":"uncommon"},{"id":"circus","i":"🎪","n":"Circus","r":"uncommon"},{"id":"committed","i":"🫡","n":"Committed","r":"rare"},{"id":"viral","i":"🦠","n":"Going Viral","r":"rare"},{"id":"troll","i":"🧌","n":"Troll","r":"uncommon"},{"id":"raw_deal","i":"🥩","n":"Raw Deal","r":"epic"},{"id":"octopus","i":"🐙","n":"Eight Arms","r":"epic"},{"id":"podium","i":"🥉","n":"Podium","r":"common"},{"id":"silver","i":"🥈","n":"Silver Medal","r":"common"},{"id":"first_win","i":"🏆","n":"First Blood","r":"rare"},{"id":"double","i":"🏅","n":"Double","r":"rare"},{"id":"hat_trick","i":"🎩","n":"Hat Trick","r":"epic"},{"id":"crown","i":"👑","n":"Crown","r":"legendary"},{"id":"trophy2","i":"🎖️","n":"Gold Standard","r":"legendary"},{"id":"oracle","i":"🔮","n":"The Oracle","r":"oracle"},{"id":"win_baseball","i":"⚾","n":"The Commissioner","r":"uncommon"},{"id":"win_golf","i":"⛳","n":"Caddie Master","r":"uncommon"},{"id":"win_soccer","i":"⚽","n":"The Gaffer","r":"uncommon"},{"id":"win_football","i":"🏈","n":"Head Coach","r":"uncommon"},{"id":"win_hockey","i":"🏒","n":"Zamboni Driver","r":"uncommon"},{"id":"win_tennis","i":"🎾","n":"Ball Boy","r":"uncommon"},{"id":"cap_win","i":"🧢","n":"Cap Space","r":"rare"},{"id":"bag_man","i":"🤑","n":"Bag Man","r":"epic"},{"id":"on_beach","i":"⛱️","n":"On the Beach","r":"common"},{"id":"degenerate","i":"🎰","n":"Degenerate","r":"epic"},{"id":"birdie","i":"🦆","n":"Birdie Brain","r":"rare"},{"id":"scout","i":"🔭","n":"The Scout","r":"rare"},{"id":"gm","i":"📋","n":"The GM","r":"epic"},{"id":"war_room","i":"🗺️","n":"War Room","r":"legendary"},{"id":"cfb_sharp","i":"📈","n":"Sharp","r":"rare"},{"id":"cfb_grinder","i":"⚙️","n":"The Grinder","r":"uncommon"},{"id":"cold_streak","i":"🧊","n":"Deep Freeze","r":"rare"},{"id":"cfb_wire","i":"🏁","n":"Wire to Wire","r":"legendary"},{"id":"dyn_hired","i":"📋","n":"Fresh Whistle","r":"common"},{"id":"dyn_winning","i":"📈","n":"Winning Season","r":"common"},{"id":"dyn_conf","i":"🏅","n":"Conference Champ","r":"uncommon"},{"id":"dyn_natty","i":"🏆","n":"Natty","r":"rare"},{"id":"dyn_backtoback","i":"🔁","n":"Back-to-Back","r":"epic"},{"id":"dyn_dynasty","i":"👑","n":"Dynasty","r":"epic"},{"id":"dyn_century","i":"💯","n":"Century Club","r":"rare"},{"id":"dyn_journey","i":"🧳","n":"Journeyman","r":"uncommon"},{"id":"dyn_lifer","i":"⏳","n":"Lifer","r":"rare"},{"id":"dyn_builder","i":"🏗️","n":"Program Builder","r":"legendary"},{"id":"globetrotter","i":"🌍","n":"Globe Trotter","r":"rare"},{"id":"pentathlon","i":"🏋️","n":"Pentathlete","r":"epic"},{"id":"sommelier","i":"🍷","n":"Sommelier","r":"rare"},{"id":"dna","i":"🧬","n":"In the DNA","r":"epic"},{"id":"paperclip","i":"🖇️","n":"Barely Holding","r":"rare"},{"id":"hammer","i":"🔨","n":"Hammered","r":"rare"},{"id":"disco","i":"🪩","n":"Disco Ball","r":"legendary"},{"id":"lockdown","i":"🔒","n":"Lockdown","r":"uncommon"},{"id":"tissue","i":"🧻","n":"Tissue Paper","r":"rare"},{"id":"seal","i":"🦭","n":"Seal of Approval","r":"rare"},{"id":"bison","i":"🦬","n":"Stampede","r":"epic"},{"id":"fire","i":"🔥","n":"On Fire","r":"legendary"},{"id":"week_winner","i":"📅","n":"Week Winner","r":"common"},{"id":"three_peat","i":"🔥","n":"Three-Peat","r":"epic"},{"id":"bullseye","i":"🎯","n":"Bullseye","r":"legendary"},{"id":"big_week","i":"💥","n":"Big Week","r":"rare"},{"id":"hatchling","i":"🕯️","n":"Candlelight","r":"common"},{"id":"pack_hunter","i":"🔑","n":"Apprentice","r":"uncommon"},{"id":"fox","i":"📖","n":"Spellbound","r":"rare"},{"id":"pride","i":"🪄","n":"Conjurer","r":"epic"},{"id":"goat","i":"🧙","n":"Scorecerer","r":"scorecerer"},{"id":"alien","i":"⭐","n":"Shaman","r":"celestial"},{"id":"bronze","i":"🎽","n":"Bronze Age","r":"common"},{"id":"triple_crown","i":"💎","n":"Triple Crown","r":"mythic"},{"id":"heptathlon","i":"🌐","n":"Heptathlete","r":"legendary"},{"id":"perfectionist","i":"💯","n":"Perfectionist","r":"epic"},{"id":"landslide","i":"🏔️","n":"Landslide","r":"epic"},{"id":"heartbreak","i":"💔","n":"Heartbreaker","r":"uncommon"},{"id":"veteran","i":"🎗️","n":"Grizzled Veteran","r":"epic"},{"id":"kingmaker","i":"🤝","n":"Kingmaker","r":"rare"},{"id":"win_basketball","i":"🏀","n":"The Coach","r":"uncommon"},{"id":"underdog","i":"🐕","n":"Underdog","r":"epic"}];
  var RARE={common:["#9ca3af","#f3f4f6"],uncommon:["#22c55e","#f0fdf4"],rare:["#3b82f6","#eff6ff"],epic:["#a855f7","#faf5ff"],legendary:["#f97316","#fff7ed"],mythic:["#fbbf24","#fef9c3"],scorecerer:["#a855f7","#fdf4ff"],celestial:["#f43f5e","#fff1f2"],oracle:["#818cf8","#e0e7ff"]};
  var THEMES={"th_bcast07":{"n":"Primetime '07","v":"bcast07","bg":"#0d0f13","acc":"#e1251b"},"th_scoreboard":{"n":"Stadium Scoreboard","v":"scoreboard","bg":"#050505","acc":"#ffb000"},"th_gridiron":{"n":"Gridiron","v":"gridiron","bg":"#2f7d32","acc":"#ffd23f"},"th_hardwood":{"n":"Hardwood","v":"hardwood","bg":"#d9a066","acc":"#ff7a1a"},"th_ballpark":{"n":"Ballpark '55","v":"ballpark","bg":"#f3ead7","acc":"#c8102e"},"th_rink":{"n":"Center Ice","v":"rink","bg":"#eef6fb","acc":"#d62828"},"th_arcade":{"n":"16-Bit Sports","v":"arcade","bg":"#0b0b2b","acc":"#ff3fa4"},"th_boxscore":{"n":"Box Score","v":"boxscore","bg":"#efece4","acc":"#1a1a1a"}};
  var CFB={"Air Force":"#00308f","Akron":"#002147","Alabama":"#9e1b32","App State":"#ffcc00","Arizona":"#ab0520","Arizona State":"#990033","Arkansas":"#9d2235","Arkansas State":"#cc092f","Army":"#d3bc8d","Auburn":"#0c2340","Ball State":"#ba0c2f","Baylor":"#003015","Boise State":"#09347a","Boston College":"#910039","Bowling Green":"#4f2c1d","Buffalo":"#005bbb","BYU":"#002255","California":"#041e42","Fresno State":"#c41230","UCLA":"#0072ce","UCF":"#ba9b37","Central Michigan":"#6a0032","Charlotte":"#046a38","Cincinnati":"#e00122","Clemson":"#f56600","Colorado":"#cfb87c","Colorado State":"#1e4d2b","UConn":"#000e2f","Duke":"#001a57","Eastern Michigan":"#006633","East Carolina":"#592a8a","FIU":"#081e3f","Florida":"#0021a5","Florida Atlantic":"#003366","Florida State":"#782f40","Georgia":"#da291c","Georgia Southern":"#011e41","Georgia State":"#0039a6","Georgia Tech":"#c59353","Hawaii":"#024731","Houston":"#c92839","Idaho":"#9f9d9d","Illinois":"#e04e39","Indiana":"#990000","Iowa":"#ffe100","Iowa State":"#a6192e","Kansas":"#0051ba","Kansas State":"#512888","Kent State":"#002664","Kentucky":"#0033a0","LSU":"#582c83","Louisiana Tech":"#003087","Louisiana":"#ce181e","Louisiana-Monroe":"#800029","Louisville":"#ad0000","Marshall":"#006140","Maryland":"#c8102e","UMass":"#881c1c","Memphis":"#0d3182","Miami":"#005030","Miami (OH)":"#b61e2e","Michigan":"#00274c","Michigan State":"#18453b","Middle Tennessee":"#0066cc","Minnesota":"#7a0019","Ole Miss":"#00205b","Mississippi State":"#660000","Missouri":"#f1b82d","Navy":"#00205b","Nebraska":"#e41c38","Nevada":"#003366","UNLV":"#b10202","New Mexico":"#b71234","New Mexico State":"#8c0b42","North Carolina":"#7bafd4","NC State":"#cc0000","North Texas":"#00853e","Northern Illinois":"#ba0c2f","Northwestern":"#4e2a84","Notre Dame":"#0c2340","Ohio":"#00694e","Ohio State":"#bb0000","Oklahoma":"#841617","Oklahoma State":"#ff7300","Old Dominion":"#05344c","Oregon":"#154733","Oregon State":"#c34500","Penn State":"#041e42","Pittsburgh":"#1c2957","Purdue":"#ceb888","Rice":"#002469","Rutgers":"#d21034","San Diego State":"#c41230","San Jose State":"#0055a2","South Alabama":"#00205b","South Carolina":"#73000a","South Florida":"#006747","USC":"#990000","SMU":"#354ca1","Southern Miss":"#fdc737","Stanford":"#8c1515","Syracuse":"#d44500","TCU":"#4d1979","Temple":"#990033","Tennessee":"#ff8200","Texas":"#bf5700","Texas A&M":"#500000","Texas State":"#501214","Texas Tech":"#cc0000","UTEP":"#002147","UTSA":"#0c2340","Toledo":"#002569","Troy":"#862633","Tulane":"#005837","Tulsa":"#c5b783","Utah":"#cc0000","Utah State":"#0f2439","Vanderbilt":"#997f3d","Virginia":"#041e42","Virginia Tech":"#660000","Wake Forest":"#9e7e38","Washington":"#363c74","Washington State":"#981e32","West Virginia":"#002855","Western Kentucky":"#b01e24","Western Michigan":"#6c4023","Wisconsin":"#c5050c","Wyoming":"#492f24"}, NFL={"Arizona Cardinals":"#97233f","Atlanta Falcons":"#a71930","Baltimore Ravens":"#241773","Buffalo Bills":"#00338d","Carolina Panthers":"#0085ca","Chicago Bears":"#0b162a","Cincinnati Bengals":"#fb4f14","Cleveland Browns":"#311d00","Dallas Cowboys":"#003594","Denver Broncos":"#fb4f14","Detroit Lions":"#0076b6","Green Bay Packers":"#203731","Houston Texans":"#03202f","Indianapolis Colts":"#002c5f","Jacksonville Jaguars":"#006778","Kansas City Chiefs":"#e31837","Las Vegas Raiders":"#000000","Los Angeles Chargers":"#0080c6","Los Angeles Rams":"#003594","Miami Dolphins":"#008e97","Minnesota Vikings":"#4f2683","New England Patriots":"#002244","New Orleans Saints":"#d3bc8d","New York Giants":"#0b2265","New York Jets":"#125740","Philadelphia Eagles":"#004c54","Pittsburgh Steelers":"#ffb612","San Francisco 49ers":"#aa0000","Seattle Seahawks":"#002244","Tampa Bay Buccaneers":"#d50a0a","Tennessee Titans":"#0c2340","Washington Commanders":"#5a1414"};
  var ERAS=[["espn","Current","Live from ESPN"],["2000s","2000s","Turn of the century"],["retro","Retro","Classic marks"]];
  var S=null, TAB="me", OPEN_TEAM="";
  function esc(v){ return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function db(){ try{ return firebase.database(); }catch(e){ return null; } }
  function uid(){ try{ var u=firebase.auth().currentUser; if(u&&u.uid) return u.uid; }catch(e){} return null; }
  function say(t){ try{ if(typeof window.toast==="function"){ window.toast(t); return; } }catch(e){} }
  function logoSrc(v){ v=String(v||""); return v.indexOf("/")>=0?encodeURI(v):"https://a.espncdn.com/i/teamlogos/ncaa/500/"+encodeURIComponent(v)+".png"; }
  function avatar(){ if(S.logo) return '<img src="'+esc(logoSrc(S.logo))+'" alt="">'; return '<span>'+esc(S.emoji||"🎯")+'</span>'; }
  function isNflPage(){ try{ return !!(window.TEAM_COLORS&&TEAM_COLORS["Chicago Bears"]); }catch(e){ return false; } }

  var css=
  ".scp-ov{position:fixed;inset:0;z-index:9000;background:rgba(0,0,0,0);display:flex;align-items:flex-end;justify-content:center;transition:background .2s}"+
  ".scp-ov.in{background:rgba(0,0,0,.45)}"+
  ".scp-sh{width:100%;max-width:560px;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;background:var(--bg,#f5f0e8);color:var(--text,#111);border:3px solid var(--border,#111);border-bottom:0;border-radius:18px 18px 0 0;box-shadow:0 -4px 0 var(--border,#111);transform:translateY(100%);transition:transform .22s cubic-bezier(.2,.8,.2,1);font-family:Nunito,system-ui,sans-serif;overflow:hidden}"+
  ".scp-ov.in .scp-sh{transform:none}"+
  ".scp-top{background:var(--card,#fff);border-bottom:2px solid var(--border,#111);padding:12px 14px 0}"+
  ".scp-tt{display:flex;align-items:center;gap:11px}"+
  ".scp-av{width:48px;height:48px;flex:0 0 48px;border:2px solid var(--border,#111);border-radius:12px;background:var(--card,#fff);box-shadow:2px 2px 0 var(--border,#111);display:flex;align-items:center;justify-content:center;font-size:28px;overflow:hidden}"+
  ".scp-av img{width:38px;height:38px;object-fit:contain}"+
  ".scp-nm{flex:1;min-width:0}.scp-nm b{display:block;font-size:19px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.scp-nm small{display:block;font-size:11px;font-weight:800;color:var(--muted,#777)}"+
  ".scp-co{display:inline-flex;align-items:center;gap:4px;font-size:14px;font-weight:900;padding:3px 10px;border:2px solid var(--border,#111);border-radius:999px;background:var(--gold-bg,#fffbe8);white-space:nowrap}"+
  ".scp-x{width:34px;height:34px;flex:0 0 34px;border:2px solid var(--border,#111);border-radius:10px;background:var(--card,#fff);box-shadow:2px 2px 0 var(--border,#111);font-size:15px;font-weight:900;color:var(--text,#111);cursor:pointer;font-family:inherit}"+
  ".scp-tabs{display:flex;gap:6px;margin:12px -14px 0;padding:0 14px 10px}"+
  ".scp-tabs button{flex:0 0 auto;font-family:inherit;font-size:12.5px;font-weight:900;padding:7px 14px;border:2px solid var(--border,#111);border-radius:999px;background:var(--card,#fff);color:var(--text,#111);cursor:pointer}"+
  ".scp-tabs button.on{background:var(--text,#111);color:var(--bg,#fff)}"+
  ".scp-body{flex:1;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding:12px 14px calc(18px + env(safe-area-inset-bottom,0px))}"+
  ".scp-h{font-size:10.5px;font-weight:900;color:var(--muted,#777);text-transform:uppercase;letter-spacing:.08em;margin:14px 2px 7px}.scp-h:first-child{margin-top:2px}"+
  ".scp-h span{text-transform:none;letter-spacing:0;font-weight:700}"+
  ".scp-in{display:block;width:100%;box-sizing:border-box;height:42px;border:2px solid var(--border,#111);border-radius:12px;padding:0 12px;font-family:inherit;font-size:16px;font-weight:800;color:var(--text,#111);background:var(--card,#fff);-webkit-appearance:none;appearance:none;outline:none}"+
  ".scp-bd{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}"+
  ".scp-b{aspect-ratio:1;border:2px solid;border-radius:11px;font-size:22px;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;font-family:inherit}"+
  ".scp-b.on{outline:3px solid var(--text,#111);outline-offset:1px}"+
  ".scp-note{font-size:12px;font-weight:700;color:var(--muted,#777);margin:2px 2px 0}"+
  ".scp-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}"+
  ".scp-opt{border:2px solid var(--border,#111);border-radius:12px;background:var(--card,#fff);box-shadow:2px 2px 0 var(--border,#111);padding:8px 6px;font-family:inherit;font-size:13px;font-weight:900;color:var(--text,#111);cursor:pointer;text-align:center;min-width:0}"+
  ".scp-opt small{display:block;font-size:10.5px;font-weight:700;color:var(--muted,#777);margin-top:2px}"+
  ".scp-opt.on{background:var(--gold,#e8c840);color:#111}.scp-opt.on small{color:#333}"+
  ".scp-th{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}"+
  ".scp-th .scp-opt{display:flex;align-items:center;gap:8px;text-align:left}"+
  ".scp-sw{width:26px;height:26px;flex:0 0 26px;border-radius:7px;border:2px solid #111;position:relative;overflow:hidden}.scp-sw i{position:absolute;left:0;right:0;bottom:0;height:7px}"+
  ".scp-row{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--card,#fff);border:2px solid var(--border,#111);border-radius:12px;box-shadow:2px 2px 0 var(--border,#111);padding:10px 12px;margin-bottom:8px;cursor:pointer;font-family:inherit;width:100%;color:var(--text,#111);font-size:13.5px;font-weight:900;text-align:left}"+
  ".scp-row span{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;color:var(--muted,#777);min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"+
  ".scp-t{display:inline-block;width:14px;height:14px;border-radius:4px;border:1.5px solid var(--border,#111);flex-shrink:0}"+
  ".scp-pick{border:2px solid var(--border,#111);border-radius:12px;background:var(--card,#fff);padding:8px;margin:-4px 0 10px}"+
  ".scp-q{display:block;width:100%;box-sizing:border-box;height:34px;border:2px solid var(--border2,#ddd);border-radius:999px;padding:0 12px;font-family:inherit;font-size:16px;font-weight:700;color:var(--text,#111);background:var(--bg,#f5f0e8);-webkit-appearance:none;appearance:none;outline:none;margin-bottom:6px}"+
  ".scp-list{max-height:240px;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column}"+
  ".scp-li{display:flex;align-items:center;gap:9px;border:0;border-bottom:1px solid var(--border2,#ddd);background:none;padding:9px 6px;font-family:inherit;font-size:13px;font-weight:800;color:var(--text,#111);text-align:left;cursor:pointer}"+
  ".scp-li.on{background:var(--gold-bg,#fffbe8)}.scp-li[hidden]{display:none}"+
  ".scp-ft{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}"+
  ".scp-ft a,.scp-ft button{font-family:inherit;cursor:pointer;display:block;width:100%;text-align:center;text-decoration:none;border:2px solid var(--border,#111);border-radius:12px;padding:10px 6px;font-size:13px;font-weight:900;color:var(--text,#111);background:var(--card,#fff);box-shadow:2px 2px 0 var(--border,#111)}"+
  ".scp-ft a.gold,.scp-ft button.gold{background:var(--gold,#e8c840);color:#111}"+
  "html.scp-lock,html.scp-lock body{overflow:hidden}";
  function addCss(){ if(document.getElementById("scp-css")) return; var s=document.createElement("style"); s.id="scp-css"; s.textContent=css; (document.head||document.documentElement).appendChild(s); }

  function load(cb){
    var u=uid(), d=db(); if(!u||!d){ cb(false); return; }
    var keys=["username","emoji","logo","badges","logoEra","fanTeam","fanTeamNfl"];
    Promise.all(keys.map(function(k){ return d.ref("users/"+u+"/"+k).once("value").then(function(sn){ return sn.val(); }).catch(function(){ return null; }); })
      .concat([d.ref("coins/"+u).once("value").then(function(sn){ return sn.val()||{}; }).catch(function(){ return {}; })])).then(function(v){
      var c=v[7]||{}, ft=v[5]||"", fn=v[6]||"";
      S={name:v[0]||"", emoji:v[1]||"🎯", logo:v[2]||"", badges:v[3]||{}, era:v[4]||"espn",
         cfb:CFB[ft]?ft:"", nfl:fn||(NFL[ft]?ft:""),
         bal:(Number(c.earned)||0)+(Number(c.pend)||0)-(Number(c.done)||0)-(Number(c.spent)||0), own:c.own||{}, skin:c.skin||""};
      cb(true);
    });
  }
  function html(){
    var h='<div class="scp-top"><div class="scp-tt"><div class="scp-av">'+avatar()+'</div><div class="scp-nm"><b>'+esc(S.name||"Your profile")+'</b><small>Your profile &middot; the same on every page</small></div>'+
      '<span class="scp-co">'+(typeof SCO_ICON!=="undefined"?SCO_ICON:'&#129689;')+' '+((typeof SCO!=="undefined"&&SCO.bal!=null)?SCO.bal:(S.bal||0)).toLocaleString()+'</span><button class="scp-x" data-scp="close" aria-label="Close">&#10005;</button></div>'+
      '<div class="scp-tabs"><button class="'+(TAB==="me"?"on":"")+'" data-scp-tab="me">Profile</button><button class="'+(TAB==="look"?"on":"")+'" data-scp-tab="look">Look</button></div></div><div class="scp-body">';
    if(TAB==="me"){
      h+='<div class="scp-h">Display name <span>&middot; seen by your groups</span></div><input class="scp-in" id="scp-name" maxlength="30" value="'+esc(S.name)+'" autocomplete="off" enterkeyhint="done">';
      var earned=BADGES.filter(function(b){ return S.badges[b.id]; });
      if(S.emoji&&!earned.some(function(b){ return b.i===S.emoji; })) earned.unshift({id:"_cur",i:S.emoji,n:"Current",r:"common"});
      h+='<div class="scp-h">Badge <span>&middot; earned on Home'+(S.logo?', and it replaces your school logo':'')+'</span></div>';
      if(!earned.length) h+='<div class="scp-note">No badges yet. You earn them by playing.</div>';
      else h+='<div class="scp-bd">'+earned.map(function(b){ var r=RARE[b.r]||RARE.common; return '<button class="scp-b'+(!S.logo&&b.i===S.emoji?' on':'')+'" data-scp-badge="'+esc(b.i)+'" title="'+esc(b.n)+'" style="border-color:'+r[0]+';background:'+r[1]+'">'+b.i+'</button>'; }).join('')+'</div>';
    } else {
      h+='<div class="scp-h">Theme <span>&middot; buy more in the Store</span></div><div class="scp-th">';
      var th=[["","Classic","#f5f0e8","#e8c840"]];
      Object.keys(THEMES).forEach(function(id){ if(S.own[id]) th.push([THEMES[id].v,THEMES[id].n,THEMES[id].bg,THEMES[id].acc]); });
      th.forEach(function(t){ h+='<button class="scp-opt'+(S.skin===t[0]?' on':'')+'" data-scp-skin="'+esc(t[0])+'"><i class="scp-sw" style="background:'+t[2]+'"><i style="background:'+t[3]+'"></i></i>'+esc(t[1])+'</button>'; });
      h+='</div>';
      h+='<div class="scp-h">Logos</div><div class="scp-seg">'+ERAS.map(function(e){ return '<button class="scp-opt'+(S.era===e[0]?' on':'')+'" data-scp-era="'+e[0]+'">'+e[1]+'<small>'+e[2]+'</small></button>'; }).join('')+'</div>';
      h+='<div class="scp-h">Team colors</div>';
      [["cfb","College team",CFB],["nfl","NFL team",NFL]].forEach(function(k){
        var cur=S[k[0]]||"";
        h+='<button class="scp-row" data-scp-open="'+k[0]+'">'+k[1]+'<span><i class="scp-t" style="background:'+(cur?k[2][cur]:'transparent')+'"></i>'+esc(cur||"None")+' '+(OPEN_TEAM===k[0]?'&#9650;':'&#9660;')+'</span></button>';
        if(OPEN_TEAM===k[0]) h+='<div class="scp-pick"><input type="search" class="scp-q" id="scp-q" placeholder="Search teams" autocomplete="off" autocorrect="off" spellcheck="false"><div class="scp-list">'+
          '<button class="scp-li'+(!cur?' on':'')+'" data-scp-team="'+k[0]+'|" data-tn="none"><i class="scp-t"></i>None</button>'+
          Object.keys(k[2]).sort().map(function(n){ return '<button class="scp-li'+(cur===n?' on':'')+'" data-scp-team="'+k[0]+'|'+esc(n)+'" data-tn="'+esc(n.toLowerCase())+'"><i class="scp-t" style="background:'+k[2][n]+'"></i>'+esc(n)+'</button>'; }).join('')+'</div></div>';
      });
    }
    h+='<div class="scp-ft"><a href="index.html?go=profile">Full profile</a>'+(typeof window.scoOpen==="function"?'<button class="gold" data-scp="store">Store</button>':'<a class="gold" href="index.html?go=store">Store</a>')+'</div></div>';
    return h;
  }
  function paint(){ var sh=document.querySelector(".scp-sh"); if(!sh||!S) return; var b=sh.querySelector(".scp-body"), st=b?b.scrollTop:0; sh.innerHTML=html(); var nb=sh.querySelector(".scp-body"); if(nb) nb.scrollTop=st; }
  function open(tab){
    addCss(); TAB=tab||"me"; OPEN_TEAM="";
    var ov=document.getElementById("scp-ov"); if(ov) ov.remove();
    ov=document.createElement("div"); ov.id="scp-ov"; ov.className="scp-ov"; ov.innerHTML='<div class="scp-sh" role="dialog" aria-label="Your profile"><div class="scp-top"><div class="scp-tt"><div class="scp-nm"><b>Your profile</b><small>Loading&hellip;</small></div><button class="scp-x" data-scp="close" aria-label="Close">&#10005;</button></div></div></div>';
    document.body.appendChild(ov); document.documentElement.classList.add("scp-lock");
    requestAnimationFrame(function(){ ov.classList.add("in"); });
    load(function(ok){ if(!ok){ var s=ov.querySelector("small"); if(s) s.textContent="Sign in on Scorecery Home to change your profile."; return; } paint(); });
  }
  function close(){ saveName(); var ov=document.getElementById("scp-ov"); if(!ov) return; ov.classList.remove("in"); document.documentElement.classList.remove("scp-lock"); setTimeout(function(){ ov.remove(); },220); }
  function set(k,v){ var u=uid(), d=db(); if(!u||!d) return; d.ref("users/"+u+"/"+k).set(v==null||v===""?null:v).catch(function(){ say("Could not save that"); }); }
  // Bring the open page up to date without a reload.
  function refresh(){
    var u=uid(); if(!u) return;
    try{
      var Dir=window.USER_DIR; if(Dir){ Dir[u]=Dir[u]||{}; Dir[u].username=S.name; Dir[u].emoji=S.emoji; Dir[u].logoEra=S.era; Dir[u].fanTeam=isNflPage()?S.nfl:S.cfb; }
      if(window._EM) window._EM[u]=S.emoji;
      if(window.ST){ if("logoEra" in window.ST) window.ST.logoEra=S.era; if("fanTeam" in window.ST) window.ST.fanTeam=S.cfb; }
      if(window.scId&&window.scId.set) window.scId.set(u,S.logo);
      localStorage.setItem("pp_user",S.name); localStorage.setItem("pp_emoji",S.emoji);
      if(typeof window.applyTeamTheme==="function") window.applyTeamTheme();
      if(S.era!=="espn"&&typeof window.loadLogoIndex==="function") window.loadLogoIndex(S.era);
      if(typeof window.scheduleDraw==="function") window.scheduleDraw(); else if(typeof window.draw==="function") window.draw();
    }catch(e){}
  }
  function saveName(){
    var i=document.getElementById("scp-name"); if(!i||!S) return;
    var v=String(i.value||"").trim().slice(0,30);
    if(v===S.name) return;
    if(v.length<2){ say("Name needs at least 2 characters"); i.value=S.name; return; }
    S.name=v; set("username",v); refresh();
    var b=document.querySelector(".scp-nm b"); if(b) b.textContent=v;
  }
  // Your name at the top of the page opens the Store, the same as on Home (when the page has it).
  var PILL_STORE=true;
  document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest?e.target.closest("#b-team-pick,#b-profile,[data-act=\"_profile\"],[data-sc-profile]"):null;
    if(t&&!document.getElementById("scp-ov")){
      if(window.PUBLIC_VIEW===true) return;
      e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation();
      try{ if(window.ST){ window.ST.menuOpen=false; } }catch(_){}
      if(PILL_STORE&&(t.id==="b-profile"||t.id==="b-team-pick")&&typeof window.scoOpen==="function"){ window.scoOpen(); return; }
      open(); return;
    }
    var a=e.target&&e.target.closest?e.target.closest("[data-scp],[data-scp-tab],[data-scp-badge],[data-scp-skin],[data-scp-era],[data-scp-open],[data-scp-team]"):null;
    if(!a){ if(e.target&&e.target.id==="scp-ov") close(); return; }
    if(a.getAttribute("data-scp")==="close"){ close(); return; }
    if(a.getAttribute("data-scp")==="store"){ close(); if(typeof window.scoOpen==="function") setTimeout(function(){ window.scoOpen(); },60); return; }
    if(!S) return;
    if(a.hasAttribute("data-scp-tab")){ saveName(); TAB=a.getAttribute("data-scp-tab"); OPEN_TEAM=""; paint(); return; }
    if(a.hasAttribute("data-scp-badge")){ S.emoji=a.getAttribute("data-scp-badge"); set("emoji",S.emoji); if(S.logo){ S.logo=""; set("logo",null); } refresh(); paint(); return; }
    if(a.hasAttribute("data-scp-skin")){ var v=a.getAttribute("data-scp-skin"), u=uid(), d=db(); S.skin=v;
      try{ localStorage.removeItem("sc_look"); document.documentElement.classList.remove("th-bc"); }catch(_){}
      if(typeof window.scSkin==="function") window.scSkin(v); else { try{ if(v) localStorage.setItem("sc_skin",v); else localStorage.removeItem("sc_skin"); }catch(_){} }
      if(u&&d) d.ref("coins/"+u+"/skin").set(v||null).catch(function(){});
      paint(); return; }
    if(a.hasAttribute("data-scp-era")){ S.era=a.getAttribute("data-scp-era"); set("logoEra",S.era==="espn"?null:S.era); refresh(); paint(); return; }
    if(a.hasAttribute("data-scp-open")){ var k=a.getAttribute("data-scp-open"); OPEN_TEAM=OPEN_TEAM===k?"":k; paint(); return; }
    if(a.hasAttribute("data-scp-team")){ var p=a.getAttribute("data-scp-team").split("|"), kind=p[0], name=p.slice(1).join("|");
      S[kind]=name; OPEN_TEAM="";
      set(kind==="nfl"?"fanTeamNfl":"fanTeam",name);
      if(kind==="cfb"&&S.nfl) set("fanTeamNfl",S.nfl);   // keep an NFL pick that only lived in the old shared field
      refresh(); paint(); return; }
  },true);
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&document.getElementById("scp-ov")) close(); if(e.key==="Enter"&&e.target&&e.target.id==="scp-name"){ e.target.blur(); saveName(); } });
  document.addEventListener("focusout",function(e){ if(e.target&&e.target.id==="scp-name") saveName(); });
  document.addEventListener("input",function(e){ var t=e.target; if(!t||t.id!=="scp-q") return; var q=t.value.trim().toLowerCase();
    t.parentNode.querySelectorAll(".scp-li").forEach(function(b){ b.hidden=!!q&&b.getAttribute("data-tn").indexOf(q)<0; }); });
  window.scProfile={open:open, close:close};
})();
