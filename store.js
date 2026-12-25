/* Scorecery Store: Scoins (earned by the background job, spent here), the Store sheet
   with themes, logos, fonts, name cards and emojis, and its search.
   Loaded by index.html in its head, before the main script. Everything here is a plain
   function, a variable or an event listener, so it only touches the main script's
   globals (SC, DB, ME, x, USER_DIR, myAvatar...) once the Store is opened or a pass runs.
   Change the ?v= on its script tag in index.html whenever this file changes. */
// ── Scoins: earned on the GitHub Action (coins.mjs), spent here in the Store ──
var SCO_ICON='<svg class="sco-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f5c518" stroke="#111" stroke-width="2"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#b8860b" stroke-width="1.6"/><path d="M14.6 9.3c-.5-.8-1.5-1.3-2.6-1.3-1.5 0-2.6.8-2.6 2s1 1.6 2.6 2 2.7.8 2.7 2.1-1.2 2-2.7 2c-1.2 0-2.2-.5-2.7-1.4" fill="none" stroke="#111" stroke-width="1.7" stroke-linecap="round"/></svg>';
// Built-in copy of the store catalogue (from coins.mjs), so the Store is never empty before the job first runs.
var SCO_CATALOG={"th_bcast07":{"k":"theme","p":600,"n":"Primetime '07","v":"bcast07","pv":{"bg":"#0d0f13","card":"#1a1d23","ink":"#f5f5f5","acc":"#e1251b","f":"'Oswald',sans-serif","it":1},"d":"Mid-2000s sports broadcast: chrome, gloss and red lower-thirds"},"th_scoreboard":{"k":"theme","p":500,"n":"Stadium Scoreboard","v":"scoreboard","pv":{"bg":"#050505","card":"#0e0e0e","ink":"#ffcf4a","acc":"#ffb000","f":"'VT323',monospace"},"d":"Amber LED lights on black"},"th_gridiron":{"k":"theme","p":400,"n":"Gridiron","v":"gridiron","pv":{"bg":"#2f7d32","card":"#ffffff","ink":"#102414","acc":"#ffd23f","f":"'Graduate',serif"},"d":"Turf, yard lines and varsity lettering"},"th_hardwood":{"k":"theme","p":400,"n":"Hardwood","v":"hardwood","pv":{"bg":"#d9a066","card":"#fffaf2","ink":"#2a1806","acc":"#ff7a1a","f":"'Bungee',sans-serif"},"d":"Court planks and basketball orange"},"th_ballpark":{"k":"theme","p":400,"n":"Ballpark '55","v":"ballpark","pv":{"bg":"#f3ead7","card":"#fffdf6","ink":"#1d2b4f","acc":"#c8102e","f":"'Yellowtail',cursive"},"d":"Vintage baseball: cream, navy and stitched script"},"th_rink":{"k":"theme","p":400,"n":"Center Ice","v":"rink","pv":{"bg":"#eef6fb","card":"#ffffff","ink":"#0b2545","acc":"#d62828","f":"'Bebas Neue',sans-serif"},"d":"Fresh ice with red and blue lines"},"th_arcade":{"k":"theme","p":500,"n":"16-Bit Sports","v":"arcade","pv":{"bg":"#0b0b2b","card":"#15154a","ink":"#f1f1ff","acc":"#ff3fa4","f":"'Press Start 2P',monospace"},"d":"Retro sports video game, pixels and all"},"th_boxscore":{"k":"theme","p":300,"n":"Box Score","v":"boxscore","pv":{"bg":"#efece4","card":"#fbfaf6","ink":"#1a1a1a","acc":"#1a1a1a","f":"Georgia,serif","it":1},"d":"The morning sports page in black and white"},"lg_333":{"k":"logo","p":250,"n":"Alabama","v":333},"lg_61":{"k":"logo","p":250,"n":"Georgia","v":61},"lg_194":{"k":"logo","p":250,"n":"Ohio State","v":194},"lg_130":{"k":"logo","p":250,"n":"Michigan","v":130},"lg_251":{"k":"logo","p":250,"n":"Texas","v":251},"lg_201":{"k":"logo","p":200,"n":"Oklahoma","v":201},"lg_99":{"k":"logo","p":200,"n":"LSU","v":99},"lg_87":{"k":"logo","p":250,"n":"Notre Dame","v":87},"lg_30":{"k":"logo","p":200,"n":"USC","v":30},"lg_228":{"k":"logo","p":200,"n":"Clemson","v":228},"lg_57":{"k":"logo","p":200,"n":"Florida","v":57},"lg_52":{"k":"logo","p":200,"n":"Florida State","v":52},"lg_2390":{"k":"logo","p":200,"n":"Miami","v":2390},"lg_213":{"k":"logo","p":200,"n":"Penn State","v":213},"lg_2483":{"k":"logo","p":200,"n":"Oregon","v":2483},"lg_2633":{"k":"logo","p":200,"n":"Tennessee","v":2633},"lg_2":{"k":"logo","p":200,"n":"Auburn","v":2},"lg_245":{"k":"logo","p":200,"n":"Texas A&M","v":245},"lg_145":{"k":"logo","p":150,"n":"Ole Miss","v":145},"lg_275":{"k":"logo","p":150,"n":"Wisconsin","v":275},"lg_2294":{"k":"logo","p":150,"n":"Iowa","v":2294},"lg_158":{"k":"logo","p":150,"n":"Nebraska","v":158},"lg_127":{"k":"logo","p":150,"n":"Michigan State","v":127},"lg_26":{"k":"logo","p":150,"n":"UCLA","v":26},"lg_264":{"k":"logo","p":150,"n":"Washington","v":264},"lg_254":{"k":"logo","p":150,"n":"Utah","v":254},"lg_38":{"k":"logo","p":150,"n":"Colorado","v":38},"lg_96":{"k":"logo","p":150,"n":"Kentucky","v":96},"lg_150":{"k":"logo","p":150,"n":"Duke","v":150},"lg_153":{"k":"logo","p":150,"n":"North Carolina","v":153},"lg_2305":{"k":"logo","p":150,"n":"Kansas","v":2305},"lg_8":{"k":"logo","p":150,"n":"Arkansas","v":8},"lg_2579":{"k":"logo","p":150,"n":"South Carolina","v":2579},"lg_142":{"k":"logo","p":150,"n":"Missouri","v":142},"lg_259":{"k":"logo","p":150,"n":"Virginia Tech","v":259},"lg_197":{"k":"logo","p":150,"n":"Oklahoma State","v":197},"lg_2628":{"k":"logo","p":150,"n":"TCU","v":2628},"lg_239":{"k":"logo","p":150,"n":"Baylor","v":239},"lg_2641":{"k":"logo","p":150,"n":"Texas Tech","v":2641},"lg_12":{"k":"logo","p":150,"n":"Arizona","v":12},"lg_9":{"k":"logo","p":150,"n":"Arizona State","v":9},"lg_97":{"k":"logo","p":150,"n":"Louisville","v":97},"lg_2509":{"k":"logo","p":150,"n":"Purdue","v":2509},"lg_84":{"k":"logo","p":150,"n":"Indiana","v":84},"lg_68":{"k":"logo","p":150,"n":"Boise State","v":68},"lg_252":{"k":"logo","p":150,"n":"BYU","v":252},"lg_41":{"k":"logo","p":150,"n":"UConn","v":41},"lg_2306":{"k":"logo","p":150,"n":"Kansas State","v":2306},"lg_66":{"k":"logo","p":150,"n":"Iowa State","v":66},"lg_2026":{"k":"logo","p":100,"n":"App State","v":2026},"lg_349":{"k":"logo","p":100,"n":"Army","v":349},"lg_2005":{"k":"logo","p":100,"n":"Air Force","v":2005},"lg_2426":{"k":"logo","p":100,"n":"Navy","v":2426},"nc_tcard":{"k":"card","p":150,"n":"Rookie Card","v":"tcard","d":"Trading card frame"},"nc_ticket":{"k":"card","p":150,"n":"Ticket Stub","v":"ticket","d":"Admit one"},"nc_yard":{"k":"card","p":200,"n":"Yard Lines","v":"yard","d":"Turf with chalk lines"},"nc_pennant":{"k":"card","p":200,"n":"Pennant","v":"pennant","d":"Stadium pennant stripes"},"nc_jersey":{"k":"card","p":250,"n":"Jersey Back","v":"jersey","d":"Mesh jersey, stitched"},"nc_patch":{"k":"card","p":250,"n":"Letterman Patch","v":"patch","d":"Chenille varsity letter"},"nc_check":{"k":"card","p":250,"n":"Checkered Flag","v":"check","d":"Race day"},"nc_locker":{"k":"card","p":300,"n":"Locker Nameplate","v":"locker","d":"Brushed brass, screwed in"},"nc_led":{"k":"card","p":350,"n":"LED Board","v":"led","d":"Amber scoreboard lights"},"nc_chyron":{"k":"card","p":400,"n":"Primetime Chyron","v":"chyron","d":"'07 broadcast lower-third"},"nc_marquee":{"k":"card","p":450,"n":"Marquee Lights","v":"marquee","d":"Arena marquee bulbs"},"nc_fire":{"k":"card","p":400,"n":"Heat Check","v":"fire","d":"Can't miss"},"nc_neon":{"k":"card","p":450,"n":"Sports Bar Neon","v":"neon","d":"Buzzing neon sign"},"nc_banner":{"k":"card","p":500,"n":"Banner Night","v":"banner","d":"Hanging from the rafters"},"nc_holo":{"k":"card","p":600,"n":"Holo Rookie","v":"holo","d":"Shiny chase card"},"nc_hof":{"k":"card","p":700,"n":"Hall of Fame","v":"hof","d":"Bronze plaque"},"nc_gold":{"k":"card","p":800,"n":"Championship Gold","v":"gold","d":"Solid gold"},"tf_broadcast":{"k":"font","p":450,"n":"Primetime '07","v":"broadcast","d":"Broadcast italic caps"},"tf_led":{"k":"font","p":400,"n":"LED Board","v":"led","d":"Glowing scoreboard dots"},"tf_varsity":{"k":"font","p":300,"n":"Varsity Jersey","v":"varsity","d":"Collegiate block"},"tf_script":{"k":"font","p":400,"n":"Crimson Script","v":"script","d":"Classic athletic script"},"tf_retro":{"k":"font","p":350,"n":"Ballpark Script","v":"retro","d":"Retro baseball script"},"tf_slab":{"k":"font","p":300,"n":"Gameday Slab","v":"slab","d":"Heavy slab serif"},"tf_western":{"k":"font","p":350,"n":"Rodeo","v":"western","d":"Saloon lettering"},"tf_gothic":{"k":"font","p":450,"n":"Old English","v":"gothic","d":"Blackletter"},"tf_stencil":{"k":"font","p":300,"n":"Stencil Ops","v":"stencil","d":"Military stencil"},"tf_marker":{"k":"font","p":250,"n":"Autograph","v":"marker","d":"Signed in Sharpie"},"tf_arcade":{"k":"font","p":250,"n":"16-Bit","v":"arcade","d":"Pixel lettering"},"tf_tall":{"k":"font","p":300,"n":"Shot Clock","v":"tall","d":"Tall condensed digits"},"tf_bebas":{"k":"font","p":250,"n":"Press Box","v":"bebas","d":"Tall caps"},"tf_bungee":{"k":"font","p":300,"n":"Arena","v":"bungee","d":"Chunky block"},"tf_surf":{"k":"font","p":300,"n":"Surf Script","v":"surf","d":"Beach script"},"tf_righteous":{"k":"font","p":300,"n":"Throwback","v":"righteous","d":"'70s rounded"},"tf_type":{"k":"font","p":250,"n":"Box Score","v":"type","d":"Typewriter"},"tf_speed":{"k":"font","p":400,"n":"Speedway","v":"speed","d":"Racing stripes"},"tf_pirate":{"k":"font","p":400,"n":"Jolly Roger","v":"pirate","d":"Pirate blackletter"},"tf_neon":{"k":"font","p":500,"n":"Sports Bar","v":"neon","d":"Neon tube lines"},"em_tiger":{"k":"emoji","p":120,"v":"🐯","n":"Tiger","g":"Mascots"},"em_bison":{"k":"emoji","p":120,"v":"🦬","n":"Bison","g":"Mascots"},"em_gator":{"k":"emoji","p":120,"v":"🐊","n":"Gator","g":"Mascots"},"em_boar":{"k":"emoji","p":100,"v":"🐗","n":"Boar","g":"Mascots"},"em_bull":{"k":"emoji","p":100,"v":"🐂","n":"Bull","g":"Mascots"},"em_horse":{"k":"emoji","p":100,"v":"🐎","n":"Horse","g":"Mascots"},"em_hornet":{"k":"emoji","p":100,"v":"🐝","n":"Hornet","g":"Mascots"},"em_duck":{"k":"emoji","p":120,"v":"🦆","n":"Duck","g":"Mascots"},"em_ram":{"k":"emoji","p":100,"v":"🐏","n":"Ram","g":"Mascots"},"em_snake":{"k":"emoji","p":100,"v":"🐍","n":"Snake","g":"Mascots"},"em_owl":{"k":"emoji","p":100,"v":"🦉","n":"Owl","g":"Mascots"},"em_paw":{"k":"emoji","p":80,"v":"🐾","n":"Paw","g":"Mascots"},"em_cat":{"k":"emoji","p":150,"v":"🐆","n":"Cat","g":"Mascots"},"em_buck":{"k":"emoji","p":120,"v":"🦌","n":"Buck","g":"Mascots"},"em_football":{"k":"emoji","p":60,"v":"🏈","n":"Football","g":"Gear"},"em_baseball":{"k":"emoji","p":60,"v":"⚾","n":"Baseball","g":"Gear"},"em_hoops":{"k":"emoji","p":60,"v":"🏀","n":"Hoops","g":"Gear"},"em_hockey":{"k":"emoji","p":60,"v":"🏒","n":"Hockey","g":"Gear"},"em_golf":{"k":"emoji","p":60,"v":"⛳","n":"Golf","g":"Gear"},"em_tennis":{"k":"emoji","p":60,"v":"🎾","n":"Tennis","g":"Gear"},"em_volley":{"k":"emoji","p":60,"v":"🏐","n":"Volley","g":"Gear"},"em_boxing":{"k":"emoji","p":80,"v":"🥊","n":"Boxing","g":"Gear"},"em_cap":{"k":"emoji","p":80,"v":"🧢","n":"Cap","g":"Gear"},"em_stadium":{"k":"emoji","p":150,"v":"🏟️","n":"Stadium","g":"Gear"},"em_megaphone":{"k":"emoji","p":100,"v":"📣","n":"Megaphone","g":"Gear"},"em_goal":{"k":"emoji","p":80,"v":"🥅","n":"Goal","g":"Gear"},"em_cold":{"k":"emoji","p":150,"v":"🥶","n":"Cold","g":"Hype"},"em_flex":{"k":"emoji","p":120,"v":"💪","n":"Flex","g":"Hype"},"em_steam":{"k":"emoji","p":150,"v":"😤","n":"Steam","g":"Hype"},"em_salute":{"k":"emoji","p":150,"v":"🫡","n":"Salute","g":"Hype"},"em_money":{"k":"emoji","p":200,"v":"🤑","n":"Money","g":"Hype"},"em_sweep":{"k":"emoji","p":200,"v":"🧹","n":"Sweep","g":"Hype"},"em_hundred":{"k":"emoji","p":150,"v":"💯","n":"Hundred","g":"Hype"},"em_goallight":{"k":"emoji","p":200,"v":"🚨","n":"Goallight","g":"Hype"},"em_devil":{"k":"emoji","p":200,"v":"😈","n":"Devil","g":"Hype"},"em_shush":{"k":"emoji","p":250,"v":"🤫","n":"Shush","g":"Hype"},"em_raise":{"k":"emoji","p":120,"v":"🙌","n":"Raise","g":"Hype"},"em_goat":{"k":"emoji","p":500,"v":"🐐","n":"Goat","g":"Legends"},"em_ring":{"k":"emoji","p":600,"v":"💍","n":"Ring","g":"Legends"},"em_gold":{"k":"emoji","p":400,"v":"🥇","n":"Gold","g":"Legends"},"em_gorilla":{"k":"emoji","p":350,"v":"🦍","n":"Gorilla","g":"Legends"},"em_wizard":{"k":"emoji","p":750,"v":"🧙","n":"Wizard","g":"Legends"},"em_medal":{"k":"emoji","p":300,"v":"🏅","n":"Medal","g":"Legends"},"em_decorated":{"k":"emoji","p":400,"v":"🎖️","n":"Decorated","g":"Legends"},"em_bag":{"k":"emoji","p":500,"v":"💰","n":"Bag","g":"Legends"}};
var SCO={bal:null, earned:0, spent:0, own:{}, log:{}, skin:"", items:null, sure:null, howOpen:false};
function scoFmt(n){ return (Number(n)||0).toLocaleString(); }
var SCO_PAY=[["Every pick on a graded game","1"],["Each pick you get right","+3"],["Best score in a week or matchweek","25"],["Win a pool","200"],["2nd / 3rd in a pool","100 / 50"],["Finish any pool","20"],["Prophescore play (+2 if it wins)","1"]];
function scoWatch(){
  var uid=ME(); if(!uid||!DB||scoWatch._u===uid) return; scoWatch._u=uid;
  if(!scoWatch._hg){ scoWatch._hg=1; DB.ref("globalSettings/homeGames").on("value",function(sn){ var v=sn.val()||{}; try{ localStorage.setItem("sc_hg",JSON.stringify(v)); }catch(e){} if(SC.homeGames==null||JSON.stringify(v)!==JSON.stringify(SC.homeGames)){ SC.homeGames=v; if(typeof scheduleDraw==="function") scheduleDraw(); } }); }
  DB.ref("coins/"+uid).on("value",function(sn){ var v=sn.val()||{};
    SCO.earned=Number(v.earned)||0; SCO.spent=Number(v.spent)||0; SCO.bal=SCO.earned+(Number(v.pend)||0)-(Number(v.done)||0)-SCO.spent; SCO.own=v.own||{}; SCO.log=v.log||{};
    SCO.skin=v.skin||""; if(window.scSkin&&(scSkin()||"")!==SCO.skin&&(!SCO.skin||SCO.own["th_"+SCO.skin])) scSkin(SCO.skin);
    scoPaint(); scoStartNote(uid,v); });
  Promise.all(["logo","card","font"].map(function(k){ return DB.ref("users/"+uid+"/"+k).once("value").then(function(sn){ return sn.val(); }).catch(function(){ return null; }); })).then(function(v){
    var me=USER_DIR[uid]=USER_DIR[uid]||{username:(SC.currentUser||{}).username||"",emoji:(SC.currentUser||{}).emoji||"🎯"};
    if(me.logo!==v[0]||me.card!==v[1]||me.font!==v[2]){ me.logo=v[0]; me.card=v[1]; me.font=v[2]; if(SC.currentUser) SC.currentUser.logo=v[0]; _udSave(); if(typeof scheduleDraw==="function") scheduleDraw(); } });
  if(!SCO.items) DB.ref("store/items").once("value").then(function(sn){ var v=sn.val(); SCO.items=v&&Object.keys(v).length?v:SCO_CATALOG; scoPaint(); }).catch(function(){ SCO.items=SCO_CATALOG; scoPaint(); });
}
setInterval(function(){ try{ if(ME()&&DB&&scoWatch._u!==ME()) scoWatch(); }catch(e){} },3000);
// The one-time note about the 500 starter Scoins (grant.mjs pays them). It shows once the 500 has landed, once per
// player: the seen mark is kept on the player's own record, so a second phone doesn't show it again.
function scoStartNote(uid,v){
  if(scoStartNote._d||!v||!v.led||!v.led.start_logos) return; scoStartNote._d=1;
  var K="sc_seen_start500_"+uid; try{ if(localStorage.getItem(K)) return; }catch(e){}
  DB.ref("users/"+uid+"/seen/start500").once("value").then(function(sn){
    if(sn.val()){ try{ localStorage.setItem(K,"1"); }catch(e){} return; }
    setTimeout(function(){ if(ME()===uid) scoStartShow(uid,K); },1200);
  }).catch(function(){});
}
function scoStartShow(uid,K){
  if(document.getElementById("sco-start")) return;
  if(!document.getElementById("sco-start-css")){ var st=document.createElement("style"); st.id="sco-start-css";
    st.textContent='#sco-start{position:fixed;inset:0;z-index:9600;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,0);transition:background .2s}'
     +'#sco-start.in{background:rgba(0,0,0,.45)}'
     +'#sco-start .ss-card{width:100%;max-width:340px;background:var(--card,#fff);color:var(--text,#111);border:3px solid var(--border,#111);border-radius:18px;box-shadow:4px 4px 0 var(--border,#111);padding:20px 18px 16px;text-align:center;transform:scale(.9);opacity:0;transition:transform .22s cubic-bezier(.2,.8,.2,1),opacity .2s}'
     +'#sco-start.in .ss-card{transform:none;opacity:1}'
     +'#sco-start .ss-coin{display:inline-flex;align-items:center;gap:6px;font-size:30px;font-weight:900;padding:6px 16px 6px 12px;border:2px solid var(--border,#111);border-radius:999px;background:var(--gold-bg,#fff4c2)}'
     +'#sco-start .ss-coin .sco-ic{width:1em;height:1em;vertical-align:-.12em}'
     +'#sco-start h3{font-size:19px;font-weight:900;margin:14px 0 6px}'
     +'#sco-start p{font-size:13.5px;font-weight:700;color:var(--muted,#666);margin:0 0 16px;line-height:1.4}'
     +'#sco-start button{font-family:inherit;font-weight:900;cursor:pointer;border:2px solid var(--border,#111);border-radius:10px}'
     +'#sco-start .ss-go{display:block;width:100%;font-size:15px;padding:11px;background:var(--gold,#f5c518);color:#111;box-shadow:2px 2px 0 var(--border,#111)}'
     +'#sco-start .ss-later{margin-top:10px;font-size:13px;padding:6px 14px;background:transparent;border-color:transparent;color:var(--muted,#666)}';
    document.head.appendChild(st); }
  var ov=document.createElement("div"); ov.id="sco-start";
  ov.innerHTML='<div class="ss-card" role="dialog" aria-label="Starter Scoins"><div class="ss-coin">'+SCO_ICON+'+500</div>'
    +'<h3>500 Scoins to get you started</h3><p>Profile pictures are school logos now. Spend these Scoins on yours in the Store.</p>'
    +'<button class="ss-go" type="button">Pick a logo</button><button class="ss-later" type="button">Later</button></div>';
  document.body.appendChild(ov); requestAnimationFrame(function(){ ov.classList.add("in"); });
  try{ localStorage.setItem(K,"1"); }catch(e){}
  try{ DB.ref("users/"+uid+"/seen/start500").set(Date.now()); }catch(e){}
  function shut(then){ ov.classList.remove("in"); setTimeout(function(){ ov.remove(); if(then) then(); },200); }
  ov.addEventListener("click",function(e){ var t=e.target;
    if(t.closest&&t.closest(".ss-go")) shut(function(){ scoOpen("logos"); });
    else if(t===ov||(t.closest&&t.closest(".ss-later"))) shut(); });
}   // keeps the bought theme on every device
// ── Logo names: the same team matching the CFB pool uses for its logo files ──
// A downloaded file name ("floridastate.gif", "georgia_bulldogs_logo_primary_1945...")
// is flattened, stripped of filler words, and matched against every FBS school and
// its usual short forms. The longest match wins, so "Florida State" beats "Florida".
var SCO_SCHOOLS=["Air Force","Akron","Alabama","App State","Arizona","Arizona State","Arkansas","Arkansas State","Army","Auburn","Ball State","Baylor","Boise State","Boston College","Bowling Green","Buffalo","BYU","California","Fresno State","UCLA","UCF","Central Michigan","Charlotte","Cincinnati","Clemson","Colorado","Colorado State","UConn","Duke","Eastern Michigan","East Carolina","FIU","Florida","Florida Atlantic","Florida State","Georgia","Georgia Southern","Georgia State","Georgia Tech","Hawaii","Houston","Idaho","Illinois","Indiana","Iowa","Iowa State","Kansas","Kansas State","Kent State","Kentucky","LSU","Louisiana Tech","Louisiana","Louisiana-Monroe","Louisville","Marshall","Maryland","UMass","Memphis","Miami","Miami (OH)","Michigan","Michigan State","Middle Tennessee","Minnesota","Ole Miss","Mississippi State","Missouri","Navy","Nebraska","Nevada","UNLV","New Mexico","New Mexico State","North Carolina","NC State","North Texas","Northern Illinois","Northwestern","Notre Dame","Ohio","Ohio State","Oklahoma","Oklahoma State","Old Dominion","Oregon","Oregon State","Penn State","Pittsburgh","Purdue","Rice","Rutgers","San Diego State","San Jose State","South Alabama","South Carolina","South Florida","USC","SMU","Southern Miss","Stanford","Syracuse","TCU","Temple","Tennessee","Texas","Texas A&M","Texas State","Texas Tech","UTEP","UTSA","Toledo","Troy","Tulane","Tulsa","Utah","Utah State","Vanderbilt","Virginia","Virginia Tech","Wake Forest","Washington","Washington State","West Virginia","Western Kentucky","Western Michigan","Wisconsin","Wyoming"];
// Other spellings a file might use, keyed by school.
var SCO_SCHOOL_ALIAS={"UMass":["massachusetts"],"Ole Miss":["mississippi"],"App State":["appalachianstate"],"UConn":["connecticut"],
  "Pittsburgh":["pitt"],"Washington State":["wazzu"],"NC State":["northcarolinastate"],"Miami":["miamifl"],"Miami (OH)":["miamioh"],
  "Ohio State":["ohiost"],"Florida State":["floridast"],"Michigan State":["michiganst"],"Georgia Tech":["gatech"],"Virginia Tech":["vatech"],
  "Florida Atlantic":["fau"],"FIU":["floridainternational"],"Southern Miss":["southernmississippi"],"Louisiana-Monroe":["ulm"],"BYU":["brighamyoung"]};
var _scoMatch=null;
function _scoKey(s){ return String(s||"").toLowerCase().replace(/[^a-z]/g,""); }
function scoSchool(file){
  if(!_scoMatch){ _scoMatch=[]; SCO_SCHOOLS.forEach(function(n){ [_scoKey(n)].concat(SCO_SCHOOL_ALIAS[n]||[]).forEach(function(a){ if(a.length>=3) _scoMatch.push([a,n]); }); }); }
  var f=String(file||"").split("/").pop().replace(/\.[a-z0-9]+$/i,"").toLowerCase().replace(/[^a-z0-9]/g,"")
    .replace(/(logos?|primary|alternate|alt|secondary|wordmark|script|helmet|sportslogosnet|athletics|university|college|ncaa|football|small|png|gif)/g,"").replace(/\d+/g,"");
  var best=null, len=0;
  _scoMatch.forEach(function(m){ if(m[0].length>len&&f.indexOf(m[0])>=0){ best=m[1]; len=m[0].length; } });
  return best;
}
// The name a logo shows in the Store, and the year in its file name if there is one.
function scoLogoName(it){
  if(typeof it.v!=="string") return {n:it.n||"", y:""};
  var ys=String(it.v).split("/").pop().match(/(^|[^0-9])(19|20)\d\d(?![0-9])/g)||[], y=ys.length?ys[ys.length-1].replace(/[^0-9]/g,""):"";
  var n=scoSchool(it.v);
  if(!n) n=String(it.n||"").replace(/\b(png|gif|small|logo|primary|secondary|alternate|sportslogosnet)\b/gi,"").replace(/\s+\d+.*$/,"").replace(/\s+/g," ").trim()||it.n||"";
  return {n:n, y:y};
}
// ── Store search: filters the open tab as you type ──
function scoFilter(){
  var body=document.getElementById("sco-body"); if(!body) return;
  var q=String(SCO.q||"").trim().toLowerCase(), any=false;
  body.querySelectorAll("[data-sn]").forEach(function(el){ var hit=!q||el.getAttribute("data-sn").indexOf(q)>=0; el.hidden=!hit; if(hit) any=true; });
  body.querySelectorAll(".sco-ems").forEach(function(g){ var vis=!!g.querySelector("[data-sn]:not([hidden])"), hd=g.previousElementSibling; g.hidden=!vis; if(hd&&hd.classList.contains("sco-h")) hd.hidden=!vis; });
  var none=document.getElementById("sco-none");
  if(q&&!any&&body.querySelector("[data-sn]")){ if(!none){ none=document.createElement("div"); none.id="sco-none"; none.className="me-load"; body.appendChild(none); } none.textContent="Nothing matches \u201c"+String(SCO.q).trim()+"\u201d."; }
  else if(none) none.remove();
}
document.addEventListener("input",function(e){ var t=e.target; if(!t||t.id!=="sco-q") return; SCO.q=t.value; scoFilter(); });
function scoPaint(){
  var b=document.getElementById("sco-bal"); if(b) b.innerHTML=SCO.bal==null?'&hellip;':scoFmt(SCO.bal);
  var tb=document.getElementById("tb-sco"); if(tb) tb.innerHTML=SCO.bal==null?'&hellip;':scoFmt(SCO.bal);
  var box=document.getElementById("sco-store"); if(!box) return;
  if(!SCO.items){ box.innerHTML='<div class="me-load">Opening the store&hellip;</div>'; return; }
  var bal=SCO.bal||0, IT=SCO.items, ids=Object.keys(IT), em=(SC.currentUser&&SC.currentUser.emoji)||"";
  function btn(id,it,owned,equipped){
    if(equipped) return '<button class="sco-buy eq" disabled>&#10003; On</button>';
    if(owned) return '<button class="sco-buy own" data-sco-eq="'+id+'">Use</button>';
    if(SCO.sure===id) return '<button class="sco-buy sure" data-sco-buy="'+id+'">Buy for '+scoFmt(it.p)+'?</button>';
    return '<button class="sco-buy" data-sco-buy="'+id+'"'+(bal<it.p?' disabled':'')+'>'+SCO_ICON+scoFmt(it.p)+'</button>';
  }
  function rarity(p){ return p>500?"legendary":p>300?"epic":p>150?"rare":"common"; }
  function rar(it){ var r=rarity(it.p); return '<i class="sco-rar r-'+r+'">'+r+'</i>'; }
  function ownFirst(a,b){ return (SCO.own[b]?1:0)-(SCO.own[a]?1:0); }
  if(SCO.tab==="emojis") SCO.tab="logos";
  var h='', T=SCO.tab||"themes";
  if(T==="themes"){
  // Owned items come first in every tab, then the rest.
  var th=ids.filter(function(id){ return IT[id].k==="theme"&&IT[id].pv; }).sort(function(a,b){ return ownFirst(a,b)||IT[b].p-IT[a].p; });
  function mock(pv,name){ var f=pv.f||"inherit";
    return '<div class="sco-mock" style="background:'+pv.bg+'"><div class="sm-bar" style="background:'+pv.card+';border-bottom:3px solid '+pv.acc+'"><span style="font-family:'+f.replace(/"/g,"'")+';color:'+pv.ink+(pv.it?';font-style:italic':'')+'">SCORECERY</span></div>'+
      '<div class="sm-card" style="background:'+pv.card+';color:'+pv.ink+'"><b style="font-family:'+f.replace(/"/g,"'")+(pv.it?';font-style:italic':'')+'">'+x(name)+'</b><i style="background:'+pv.acc+'"></i><i style="background:'+pv.acc+';opacity:.45;width:55%"></i></div></div>'; }
  h+='<div class="sco-intro">Change the whole look of the app: colors, fonts, cards and backgrounds.</div><div class="sco-tlist">';
  h+='<div class="sco-tl'+(!SCO.skin?' on':'')+'" data-sn="classic original">'+mock({bg:"#f5f0e8",card:"#ffffff",ink:"#111",acc:"#e8c840",f:"Nunito,sans-serif"},"Classic")+'<div class="sco-tx"><b>Classic</b><span>The original Scorecery look</span></div>'+(!SCO.skin?'<button class="sco-buy eq" disabled>&#10003; On</button>':'<button class="sco-buy own" data-sco-eq="classic">Use</button>')+'</div>';
  th.forEach(function(id){ var it=IT[id], on=SCO.skin===it.v, owned=!!SCO.own[id];
    h+='<div class="sco-tl'+(on?' on':'')+'" data-sn="'+x((it.n+' '+(it.d||'')).toLowerCase())+'">'+mock(it.pv,it.n)+'<div class="sco-tx">'+rar(it)+'<b>'+x(it.n)+'</b><span>'+x(it.d||"")+'</span></div>'+btn(id,it,owned,on)+'</div>'; });
  h+='</div>';
  }
  var mine=USER_DIR[ME()]||{}, myName=x((SC.currentUser||{}).username||"You");
  if(T==="fonts"){
  var fs=ids.filter(function(id){ return IT[id].k==="font"; }).sort(function(a,b){ return ownFirst(a,b)||IT[a].p-IT[b].p; });
  function fprev(cls){ var c=cls?'tf tf-'+cls:''; return '<div class="sco-fp"><div class="fp-row"><span class="fp-av">'+myAvatar()+'</span><span class="'+c+' fp-nm">'+myName+'</span><span class="fp-pts">21 pts</span></div><div class="fp-bub"><span class="'+c+'">Let&rsquo;s go, lock it in!</span></div></div>'; }
  h+='<div class="sco-intro">Your name everywhere, and every comment you post, in team-style lettering.</div><div class="sco-tlist">';
  h+='<div class="sco-tl sco-tlf'+(!mine.font?' on':'')+'" data-sn="standard default">'+fprev("")+'<div class="sco-tx"><b>Standard</b><span>The Scorecery default</span></div>'+(!mine.font?'<button class="sco-buy eq" disabled>&#10003; On</button>':'<button class="sco-buy own" data-sco-eq="nofont">Use</button>')+'</div>';
  fs.forEach(function(id){ var it=IT[id], on=mine.font===it.v, owned=!!SCO.own[id];
    h+='<div class="sco-tl sco-tlf'+(on?' on':'')+'" data-sn="'+x((it.n+' '+(it.d||'')).toLowerCase())+'">'+fprev(it.v)+'<div class="sco-tx">'+rar(it)+'<b>'+x(it.n)+'</b><span>'+x(it.d||"")+'</span></div>'+btn(id,it,owned,on)+'</div>'; });
  h+='</div>';
  }
  if(T==="cards"){
  var cs=ids.filter(function(id){ return IT[id].k==="card"; }).sort(function(a,b){ return ownFirst(a,b)||IT[a].p-IT[b].p; });
  function pprev(v){ var nm=mine.font?'<span class="tf tf-'+mine.font+'">'+myName+'</span>':myName;
    return '<div class="sco-pp"><span class="rk-chip r1">1</span><span class="fp-av">'+myAvatar()+'</span><span class="pp-nm">'+(v?'<span class="nc nc-'+v+'">'+nm+'</span>':nm)+'</span><span class="fp-pts">21 pts</span></div>'; }
  h+='<div class="sco-intro">A plate behind your name in standings, groups and Prophescore. Here&rsquo;s how it looks on the board.</div><div class="sco-plist">';
  h+='<div class="sco-pl'+(!mine.card?' on':'')+'" data-sn="plain no plate">'+pprev("")+'<div class="sco-row"><div class="sco-tx"><b>Plain</b><span>No plate</span></div>'+(!mine.card?'<button class="sco-buy eq" disabled>&#10003; On</button>':'<button class="sco-buy own" data-sco-eq="nocard">Use</button>')+'</div></div>';
  cs.forEach(function(id){ var it=IT[id], on=mine.card===it.v, owned=!!SCO.own[id];
    h+='<div class="sco-pl'+(on?' on':'')+'" data-sn="'+x((it.n+' '+(it.d||'')).toLowerCase())+'">'+pprev(it.v)+'<div class="sco-row"><div class="sco-tx">'+rar(it)+'<b>'+x(it.n)+'</b><span>'+x(it.d||"")+'</span></div>'+btn(id,it,owned,on)+'</div></div>'; });
  h+='</div>';
  }
  if(T==="logos"){
  // college logos
  var ls=ids.filter(function(id){ return IT[id].k==="logo"; });
  var ERAS=[["Retro","Classic marks from back in the day"],["2000s","Turn-of-the-century looks"],["Current","Today's logos"]];
  h+='<div class="sco-intro">Rep your school as your profile picture.</div>';
  // The default picture is free and always there to switch back to.
  h+='<div class="sco-ems" style="margin-bottom:4px"><div class="sco-em'+(!mine.logo?' on':'')+'" data-sn="default picture"><img src="'+(window.SC_DEF_PIC||"")+'" alt="" style="width:42px;height:42px;border-radius:50%"><small class="sco-tn">Default</small>'+(!mine.logo?'<button class="sco-buy eq" disabled>&#10003; On</button>':'<button class="sco-buy own" data-sco-eq="nologo">Use</button>')+'</div></div>';
  var LN={}; ls.forEach(function(id){ LN[id]=scoLogoName(IT[id]); });
  var LO=ls.filter(function(id){ return SCO.own[id]; });
  if(LO.length) ERAS=[["Owned","Yours to use any time",1]].concat(ERAS);
  ERAS.forEach(function(E){ var L=ls.filter(function(id){ return E[2]?SCO.own[id]:!SCO.own[id]&&(IT[id].era||"Current")===E[0]; }).sort(function(a,b){ return (IT[b].p-IT[a].p)||LN[a].n.localeCompare(LN[b].n)||String(LN[a].y).localeCompare(LN[b].y); });
    // Two logos for one school in the same era show their year, so they can be told apart.
    var cnt={}; (E[2]?L:ls.filter(function(id){ return (IT[id].era||"Current")===E[0]; })).forEach(function(id){ cnt[LN[id].n]=(cnt[LN[id].n]||0)+1; });
    if(!L.length) return;
    h+='<div class="sco-h">'+E[0]+' <span style="text-transform:none;letter-spacing:0;font-weight:700">&middot; '+E[1]+'</span></div><div class="sco-ems">'+L.map(function(id){ var it=IT[id], on=String(mine.logo)===String(it.v), owned=!!SCO.own[id];
      var ln=LN[id], lbl=ln.n+(cnt[ln.n]>1&&ln.y?" \u2019"+ln.y.slice(2):"");
      return '<div class="sco-em'+(on?' on':'')+'" data-sn="'+x((ln.n+' '+ln.y+' '+(it.n||'')).toLowerCase())+'"><img src="'+logoSrc(it.v)+'" alt="" loading="lazy" style="width:42px;height:42px;object-fit:contain"><small class="sco-tn">'+x(lbl)+'</small>'+btn(id,it,owned,on)+'</div>'; }).join("")+'</div>'; });
  }
  if(T==="emojis"){
  var es=ids.filter(function(id){ return IT[id].k==="emoji"; });
  h+='<div class="sco-intro">Emoji packs for your profile picture. The free set always stays free.</div>';
  var EG=[["Mascots","Rep the animal on the helmet"],["Gear","Equipment for every sport"],["Hype","Talk your talk"],["Legends","For the greats only"]];
  if(es.some(function(id){ return SCO.own[id]; })) EG=[["Owned","Yours to use any time",1]].concat(EG);
  EG.forEach(function(G){
    var L=es.filter(function(id){ return G[2]?SCO.own[id]:!SCO.own[id]&&(IT[id].g||"Mascots")===G[0]; }).sort(function(a,b){ return IT[a].p-IT[b].p; }); if(!L.length) return;
    h+='<div class="sco-h">'+G[0]+' <span style="text-transform:none;letter-spacing:0;font-weight:700">&middot; '+G[1]+'</span></div><div class="sco-ems">'+L.map(function(id){ var it=IT[id], on=!mine.logo&&em===it.v, owned=!!SCO.own[id];
      return '<div class="sco-em r-'+rarity(it.p)+(on?' on':'')+'" data-sn="'+x((String(it.n||'')+' '+G[0]).toLowerCase())+'"><span>'+it.v+'</span><small class="sco-tn">'+x(it.n||"")+'</small>'+btn(id,it,owned,on)+'</div>'; }).join("")+'</div>'; });
  }
  if(T==="earn"){
  h+='<div class="sco-h">How to earn</div><div class="sco-how">'+SCO_PAY.map(function(r){ return '<div><span>'+r[0]+'</span><b>'+SCO_ICON+r[1]+'</b></div>'; }).join("")+'</div>';
  // recent earnings
  var L=Object.keys(SCO.log||{}).sort().reverse().slice(0,10);
  h+='<div class="sco-h">Recent Scoins</div><div class="sco-log">'+(L.length?L.map(function(k){ var e=SCO.log[k]||{}, d=new Date(+k);
    return '<div><span style="margin:0;color:var(--text)">'+x(e.why||"")+'<span>'+d.toLocaleDateString(undefined,{month:"short",day:"numeric"})+'</span></span><b>+'+scoFmt(e.n)+'</b></div>'; }).join(""):'<div><span style="margin:0">Make picks to start earning. Scoins update about every 30 minutes.</span></div>')+'</div>';
  }
  // Emoji pictures are retired (profile pictures are school logos or the default picture), so no Emojis tab.
  var TABS=[["themes","Themes"],["logos","Logos"],["fonts","Fonts"],["cards","Name cards"],["earn","Earn"]];
  var own=function(k){ return ids.filter(function(id){ return IT[id].k===k&&SCO.own[id]; }).length; }, KIND={themes:"theme",logos:"logo",fonts:"font",cards:"card",emojis:"emoji"};
  var body=document.getElementById("sco-body"), keep=body&&body.getAttribute("data-t")===T?body.scrollTop:0;
  var qEl=document.getElementById("sco-q"), qFocus=qEl&&document.activeElement===qEl, qPos=qFocus?qEl.selectionStart:0;
  box.innerHTML='<div class="sco-top"><div class="sco-tt"><b>Store</b><span class="sco-hb">'+SCO_ICON+'<b>'+scoFmt(bal)+'</b></span><button class="sco-x" data-sco-close="1" aria-label="Close">&#10005;</button></div>'+
    '<div class="sco-tabs no-swipe">'+TABS.map(function(t){ var n=KIND[t[0]]?own(KIND[t[0]]):0; return '<button class="'+(T===t[0]?'on':'')+'" data-sco-tab="'+t[0]+'">'+t[1]+(n?'<i>'+n+'</i>':'')+'</button>'; }).join("")+'</div>'+
    (T==="earn"?'':'<div class="sco-find"><input type="search" id="sco-q" class="sco-q" placeholder="Search '+x(({themes:"themes",logos:"schools",fonts:"fonts",cards:"name cards",emojis:"emojis"})[T]||"")+'" value="'+x(SCO.q||"")+'" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Search the Store"></div>')+'</div>'+
    '<div class="sco-body" id="sco-body" data-t="'+T+'">'+h+'</div>';
  var nb=document.getElementById("sco-body"); if(nb) nb.scrollTop=keep;
  scoFilter();
  if(qFocus){ var q2=document.getElementById("sco-q"); if(q2){ q2.focus(); try{ q2.setSelectionRange(qPos,qPos); }catch(_){} } }
}
// The Store opens as a sheet over whatever you're looking at.
function scoOpen(tab){
  if(tab) SCO.tab=tab; scoWatch();
  var ov=document.getElementById("sco-ov");
  if(!ov){ ov=document.createElement("div"); ov.id="sco-ov"; ov.className="sco-ov"; ov.innerHTML='<div class="sco-sheet" role="dialog" aria-label="Store"><div id="sco-store"></div></div>'; document.body.appendChild(ov);
    requestAnimationFrame(function(){ ov.classList.add("in"); }); document.documentElement.classList.add("sco-lock"); }
  scoPaint();
}
function scoClose(){ var ov=document.getElementById("sco-ov"); if(!ov) return; SCO.sure=null; SCO.q=""; ov.classList.remove("in"); document.documentElement.classList.remove("sco-lock"); setTimeout(function(){ ov.remove(); },220); }
document.addEventListener("keydown",function(e){ if(e.key==="Escape") scoClose(); });
document.addEventListener("change",function(e){ var t=e.target; if(!t||!t.hasAttribute||!t.hasAttribute("data-hg")||!isRootMaster(ME())||!DB) return;
  var k=t.getAttribute("data-hg"); SC.homeGames=SC.homeGames||{}; SC.homeGames[k]=t.checked?true:false;
  DB.ref("globalSettings/homeGames/"+k).set(t.checked?true:false).then(function(){ toast(t.checked?"Shown on Home":"Hidden from Home"); }).catch(function(){ toast("Couldn't save"); }); });
function scoTopName(){ var t=document.querySelector("#tb-me .tb-nm"); if(t&&SC.currentUser) t.innerHTML=ncName(ME(),x(SC.currentUser.username||"")); }
function scoHeroName(){ var b=document.getElementById("tc-edit-name"); if(b&&SC.currentUser) b.innerHTML=ncName(ME(),x(SC.currentUser.username))+'<span class="tc-pencil">&#9998;</span>'; }
function scoBuy(id){
  var uid=ME(), it=SCO.items&&SCO.items[id]; if(!uid||!DB||!it) return;
  if(SCO.sure!==id){ SCO.sure=id; scoPaint(); clearTimeout(scoBuy._t); scoBuy._t=setTimeout(function(){ SCO.sure=null; scoPaint(); },4000); return; }
  SCO.sure=null;
  if((SCO.bal||0)<it.p){ toast("Not enough Scoins yet"); scoPaint(); return; }
  var up={}; up["coins/"+uid+"/spent"]=SCO.spent+it.p; up["coins/"+uid+"/own/"+id]=true;
  DB.ref().update(up).then(function(){ try{ if(navigator.vibrate) navigator.vibrate([10,40,10]); }catch(e){} scoEquip(id); })
    .catch(function(e){ toast("Couldn't buy that: "+(e&&e.code||"error")); });
}
function scoEquip(id){
  var uid=ME(); if(!uid) return;
  if(id==="nofont"){ var m5=USER_DIR[uid]; if(m5) m5.font=null; if(DB) DB.ref("users/"+uid+"/font").set(null).catch(function(){}); scoHeroName(); scoTopName(); _udSave(); scoPaint(); return; }
  if(id==="nocard"){ var m3=USER_DIR[uid]; if(m3) m3.card=null; if(DB) DB.ref("users/"+uid+"/card").set(null).catch(function(){}); scoHeroName(); scoTopName(); _udSave(); scoPaint(); return; }
  if(id==="nologo"){ var m6=USER_DIR[uid]; if(m6) m6.logo=null; if(SC.currentUser) SC.currentUser.logo=null; if(DB) DB.ref("users/"+uid+"/logo").set(null).catch(function(){});
    var hi2=document.querySelector(".trophy-hero-icon"); if(hi2) hi2.innerHTML=myAvatar(); _udSave(); scoPaint(); return; }
  if(id==="classic"){ try{ localStorage.removeItem("sc_look"); }catch(_){} SCO.skin=""; if(window.scSkin) scSkin(""); if(DB) DB.ref("coins/"+uid+"/skin").set(null).catch(function(){}); scoPaint(); return; }
  var it=SCO.items&&SCO.items[id]; if(!it) return;
  if(it.k==="theme"){ try{ localStorage.removeItem("sc_look"); }catch(_){} SCO.skin=it.v; if(window.scSkin) scSkin(it.v); if(DB) DB.ref("coins/"+uid+"/skin").set(it.v).catch(function(){}); }
  else if(it.k==="emoji"||it.k==="logo"){
    var me=USER_DIR[uid]=USER_DIR[uid]||{username:(SC.currentUser||{}).username||"",emoji:(SC.currentUser||{}).emoji||"🎯"};
    if(it.k==="emoji"){ saveUserEmoji(it.v); me.logo=null; if(SC.currentUser) SC.currentUser.logo=null; if(DB) DB.ref("users/"+uid+"/logo").set(null).catch(function(){}); }
    else { me.logo=it.v; if(SC.currentUser) SC.currentUser.logo=it.v; if(DB) DB.ref("users/"+uid+"/logo").set(it.v).catch(function(){}); }
    var hi=document.querySelector(".trophy-hero-icon"); if(hi) hi.innerHTML=myAvatar(); var pe=document.querySelector("#btn-profile .pem"); if(pe) pe.outerHTML=myAvatar(); _udSave(); }
  else if(it.k==="font"){ var m4=USER_DIR[uid]=USER_DIR[uid]||{username:(SC.currentUser||{}).username||""}; m4.font=it.v; if(DB) DB.ref("users/"+uid+"/font").set(it.v).catch(function(){}); scoHeroName(); scoTopName(); _udSave(); }
  else if(it.k==="card"){ var m2=USER_DIR[uid]=USER_DIR[uid]||{username:(SC.currentUser||{}).username||""}; m2.card=it.v; if(DB) DB.ref("users/"+uid+"/card").set(it.v).catch(function(){}); scoHeroName(); scoTopName(); _udSave(); }
  scoPaint();
}
document.addEventListener("click",function(e){
  var op=e.target&&e.target.closest?e.target.closest("#tb-me,[data-sco-open]"):null;
  if(op){ scoOpen(); return; }
  var cl=e.target&&e.target.closest?e.target.closest("[data-sco-close]"):null;
  if(cl||(e.target&&e.target.id==="sco-ov")){ scoClose(); return; }
  var tbn=e.target&&e.target.closest?e.target.closest("[data-sco-tab]"):null;
  if(tbn){ SCO.tab=tbn.getAttribute("data-sco-tab"); SCO.sure=null; SCO.q=""; scoPaint(); try{ tbn.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"}); }catch(_){} return; }
  var me=null;
  if(me){ SC._meTab="store"; document.body.setAttribute("data-me-tab","store"); var tab=document.querySelector('.app-tab[data-ap="me"]');
    if(tab&&!tab.classList.contains("on")&&!tab.classList.contains("active")) tab.click(); else { document.querySelectorAll(".me-seg button").forEach(function(b){ b.classList.toggle("on",b.getAttribute("data-me-tab")==="store"); }); window.scrollTo(0,0); }
    setTimeout(function(){ document.body.setAttribute("data-me-tab","store"); document.querySelectorAll(".me-seg button").forEach(function(b){ b.classList.toggle("on",b.getAttribute("data-me-tab")==="store"); }); },350);
    return; }
  var t=e.target&&e.target.closest?e.target.closest("[data-sco-buy],[data-sco-eq],[data-sco-how]"):null; if(!t) return;
  if(t.hasAttribute("data-sco-how")){ SCO.howOpen=!SCO.howOpen; scoPaint(); return; }
  if(t.hasAttribute("data-sco-buy")) return scoBuy(t.getAttribute("data-sco-buy"));
  if(t.hasAttribute("data-sco-eq")) return scoEquip(t.getAttribute("data-sco-eq"));
});
