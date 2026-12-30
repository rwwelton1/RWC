/* scneo.js — two small jobs for the neo-brutalist look (Dec 30, 2026).
   1. Team colors: fills a picked team's button with that team's own color.
   Pick buttons (.team-pick in the pools, .mp-t on Home) get --tc (team color) and --tc-ink (dark or white text,
   whichever reads better) plus a data-tc attribute; sc-look.css does the rest. An attribute, not a class,
   because the pools rewrite a pick's className when you tap it. Names are matched from data-team,
   then .tp-name, then the button's text, against the page's own TEAM_COLORS and the tables below. */
(function(){
  var NFL={"Arizona Cardinals":"#97233f","Atlanta Falcons":"#a71930","Baltimore Ravens":"#241773","Buffalo Bills":"#00338d","Carolina Panthers":"#0085ca","Chicago Bears":"#0b162a","Cincinnati Bengals":"#fb4f14","Cleveland Browns":"#311d00","Dallas Cowboys":"#003594","Denver Broncos":"#fb4f14","Detroit Lions":"#0076b6","Green Bay Packers":"#203731","Houston Texans":"#03202f","Indianapolis Colts":"#002c5f","Jacksonville Jaguars":"#006778","Kansas City Chiefs":"#e31837","Las Vegas Raiders":"#000000","Los Angeles Chargers":"#0080c6","Los Angeles Rams":"#003594","Miami Dolphins":"#008e97","Minnesota Vikings":"#4f2683","New England Patriots":"#002244","New Orleans Saints":"#d3bc8d","New York Giants":"#0b2265","New York Jets":"#125740","Philadelphia Eagles":"#004c54","Pittsburgh Steelers":"#ffb612","San Francisco 49ers":"#aa0000","Seattle Seahawks":"#002244","Tampa Bay Buccaneers":"#d50a0a","Tennessee Titans":"#0c2340","Washington Commanders":"#5a1414"};
  var CFB={"Air Force":"#00308f","Akron":"#002147","Alabama":"#9e1b32","App State":"#ffcc00","Arizona":"#ab0520","Arizona State":"#990033","Arkansas":"#9d2235","Arkansas State":"#cc092f","Army":"#d3bc8d","Auburn":"#0c2340","Ball State":"#ba0c2f","Baylor":"#003015","Boise State":"#09347a","Boston College":"#910039","Bowling Green":"#4f2c1d","Buffalo":"#005bbb","BYU":"#002255","California":"#041e42","Fresno State":"#c41230","UCLA":"#0072ce","UCF":"#ba9b37","Central Michigan":"#6a0032","Charlotte":"#046a38","Cincinnati":"#e00122","Clemson":"#f56600","Colorado":"#cfb87c","Colorado State":"#1e4d2b","UConn":"#000e2f","Duke":"#001a57","Eastern Michigan":"#006633","East Carolina":"#592a8a","FIU":"#081e3f","Florida":"#0021a5","Florida Atlantic":"#003366","Florida State":"#782f40","Georgia":"#da291c","Georgia Southern":"#011e41","Georgia State":"#0039a6","Georgia Tech":"#c59353","Hawaii":"#024731","Houston":"#c92839","Idaho":"#9f9d9d","Illinois":"#e04e39","Indiana":"#990000","Iowa":"#ffe100","Iowa State":"#a6192e","Kansas":"#0051ba","Kansas State":"#512888","Kent State":"#002664","Kentucky":"#0033a0","LSU":"#582c83","Louisiana Tech":"#003087","Louisiana":"#ce181e","Louisiana-Monroe":"#800029","Louisville":"#ad0000","Marshall":"#006140","Maryland":"#c8102e","UMass":"#881c1c","Memphis":"#0d3182","Miami":"#005030","Miami (OH)":"#b61e2e","Michigan":"#00274c","Michigan State":"#18453b","Middle Tennessee":"#0066cc","Minnesota":"#7a0019","Ole Miss":"#00205b","Mississippi State":"#660000","Missouri":"#f1b82d","Navy":"#00205b","Nebraska":"#e41c38","Nevada":"#003366","UNLV":"#b10202","New Mexico":"#b71234","New Mexico State":"#8c0b42","North Carolina":"#7bafd4","NC State":"#cc0000","North Texas":"#00853e","Northern Illinois":"#ba0c2f","Northwestern":"#4e2a84","Notre Dame":"#0c2340","Ohio":"#00694e","Ohio State":"#bb0000","Oklahoma":"#841617","Oklahoma State":"#ff7300","Old Dominion":"#05344c","Oregon":"#154733","Oregon State":"#c34500","Penn State":"#041e42","Pittsburgh":"#1c2957","Purdue":"#ceb888","Rice":"#002469","Rutgers":"#d21034","San Diego State":"#c41230","San Jose State":"#0055a2","South Alabama":"#00205b","South Carolina":"#73000a","South Florida":"#006747","USC":"#990000","SMU":"#354ca1","Southern Miss":"#fdc737","Stanford":"#8c1515","Syracuse":"#d44500","TCU":"#4d1979","Temple":"#990033","Tennessee":"#ff8200","Texas":"#bf5700","Texas A&M":"#500000","Texas State":"#501214","Texas Tech":"#cc0000","UTEP":"#002147","UTSA":"#0c2340","Toledo":"#002569","Troy":"#862633","Tulane":"#005837","Tulsa":"#c5b783","Utah":"#cc0000","Utah State":"#0f2439","Vanderbilt":"#997f3d","Virginia":"#041e42","Virginia Tech":"#660000","Wake Forest":"#9e7e38","Washington":"#363c74","Washington State":"#981e32","West Virginia":"#002855","Western Kentucky":"#b01e24","Western Michigan":"#6c4023","Wisconsin":"#c5050c","Wyoming":"#492f24"};
  var EPL={"Arsenal":"#ef0107","Aston Villa":"#670e36","Bournemouth":"#da291c","AFC Bournemouth":"#da291c","Brentford":"#e30613","Brighton":"#0057b8","Brighton & Hove Albion":"#0057b8","Burnley":"#6c1d45","Chelsea":"#034694","Crystal Palace":"#1b458f","Everton":"#003399","Fulham":"#111111","Ipswich Town":"#3a64a3","Leeds United":"#1d428a","Leeds":"#1d428a","Leicester City":"#003090","Liverpool":"#c8102e","Manchester City":"#6cabdd","Man City":"#6cabdd","Manchester United":"#da291c","Man United":"#da291c","Man Utd":"#da291c","Newcastle United":"#241f20","Newcastle":"#241f20","Nottingham Forest":"#dd0000","Nott'm Forest":"#dd0000","Southampton":"#d71920","Sunderland":"#eb172b","Tottenham Hotspur":"#132257","Tottenham":"#132257","Spurs":"#132257","West Ham United":"#7a263a","West Ham":"#7a263a","Wolverhampton Wanderers":"#fdb913","Wolves":"#fdb913"};
  var MORE={"Coventry City":"#59b4e6","Coventry":"#59b4e6","C Palace":"#1b458f","Nottm Forest":"#dd0000","Leicester":"#003090","Ipswich":"#3a64a3","Sheffield United":"#ee2737","Sheffield Utd":"#ee2737","West Brom":"#122f67","West Bromwich Albion":"#122f67","Middlesbrough":"#e21a23","Norwich City":"#00a650","Norwich":"#00a650","Watford":"#fbee23","Luton Town":"#f78f1e","Hull City":"#f5a12d","Stoke City":"#e03a3e","QPR":"#1d5ba4","Swansea City":"#121212","Cardiff City":"#0070b5","Millwall":"#001d5e","Wrexham":"#d71920","North Dakota State":"#0a5640","N Dakota St":"#0a5640","NDSU":"#0a5640","South Dakota State":"#0033a0","Montana":"#70122b","Montana State":"#003875","Sacramento State":"#043927","Delaware":"#00539f","James Madison":"#450084","Sam Houston":"#f15a22","Kennesaw State":"#fdbb30","Jacksonville State":"#cc0000","Liberty":"#0a254e","Old Dominion":"#003366","Coastal Carolina":"#006f71","Georgia Southern":"#011e41","Appalachian State":"#222222","Marshall":"#00b140","Louisiana Tech":"#002f8b","Louisiana":"#ce181e","UL Monroe":"#840029","Texas State":"#501214","Arkansas State":"#cc092f","South Alabama":"#00205b","Troy":"#8a2432","Southern Miss":"#ffab00","Western Kentucky":"#c60c30","Middle Tennessee":"#0066cc","FIU":"#081e3f","FAU":"#003366","UTEP":"#ff8200","New Mexico State":"#861f41","UTSA":"#0c2340","North Texas":"#00853e","Rice":"#00205b","Tulane":"#006747","Tulsa":"#002d72","Memphis":"#003087","SMU":"#cc0035","Navy":"#00205b","Army":"#000000","Temple":"#9d2235","East Carolina":"#592a8a","Charlotte":"#046a38","UAB":"#1e6b52","USF":"#006747","South Florida":"#006747","UCF":"#000000","Buffalo":"#005bbb","Akron":"#002147","Kent State":"#002664","Ohio":"#00694e","Miami (OH)":"#c3142d","Bowling Green":"#4f2c1d","Toledo":"#15397f","Ball State":"#ba0c2f","Northern Illinois":"#ba0c2f","Western Michigan":"#6c4023","Central Michigan":"#6a0032","Eastern Michigan":"#006938","Hawaii":"#024731","Nevada":"#003366","UNLV":"#cf0a2c","San Jose State":"#0055a2","Fresno State":"#db0032","Boise State":"#0033a0","Wyoming":"#492f24","Colorado State":"#1e4d2b","Utah State":"#0f2439","Air Force":"#00308f","San Diego State":"#a6192e","New Mexico":"#ba0c2f","Connecticut":"#000e2f","UConn":"#000e2f","UMass":"#881c1c"};
  var ALL={}; [NFL,CFB,EPL,MORE].forEach(function(t){ for(var k in t) ALL[k]=t[k]; });
  var cache={};
  function norm(n){ return String(n||"").replace(/\s+/g," ").replace(/[✓✔]/g,"").replace(/^\(?#?\d+\)?\s+/,"").replace(/^AFC\s+|\s+(A\.?F\.?C|F\.?C)$/i,"").trim(); }
  function find(name){
    name=norm(name); if(!name) return null; if(name in cache) return cache[name];
    var page=window.TEAM_COLORS||{}, c=null, keys, i, k, alt=name.replace(/^N /,"North ").replace(/^S /,"South ").replace(/^E /,"East ").replace(/^W /,"West ").replace(/^C /,"Central ").replace(/^Miss St\.?$/,"Mississippi State").replace(/ St\.?$/," State");
    if(page[name]) c=page[name][0]||page[name]; else if(ALL[name]) c=ALL[name]; else if(ALL[alt]) c=ALL[alt];
    if(!c){ keys=Object.keys(page).concat(Object.keys(ALL));
      for(i=0;i<keys.length&&!c;i++){ k=keys[i]; if(k.length>name.length&&(k.slice(-name.length-1)===" "+name)) c=(page[k]&&(page[k][0]||page[k]))||ALL[k]; } }
    if(c&&!/^#[0-9a-f]{6}$/i.test(c)) c=null;
    return (cache[name]=c);
  }
  function ink(h){ var r=parseInt(h.substr(1,2),16)/255,g=parseInt(h.substr(3,2),16)/255,b=parseInt(h.substr(5,2),16)/255;
    function f(x){ return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4); } return (.2126*f(r)+.7152*f(g)+.0722*f(b))>.45?"#111111":"#ffffff"; }
  function nameOf(el){
    if(el.getAttribute("data-team")) return el.getAttribute("data-team");
    var n=el.querySelector(".tp-name"); if(n) return n.textContent;
    var b=el.querySelector("b"); return b?b.textContent:"";
  }
  var SEL=".team-pick:not(.draw-row),.mp-t:not(.dr)";
  function paint(root){
    root=root||document; var list=[].slice.call(root.querySelectorAll(SEL)); if(root.matches&&root.matches(SEL)) list.push(root);
    list.forEach(function(el){
      var c=find(nameOf(el));
      if(!c){ if(el.hasAttribute("data-tc")){ el.removeAttribute("data-tc"); el.style.removeProperty("--tc"); el.style.removeProperty("--tc-ink"); } return; }
      if(el.getAttribute("data-tc")===c) return;
      el.style.setProperty("--tc",c); el.style.setProperty("--tc-ink",ink(c)); el.setAttribute("data-tc",c);
    });
  }
  window.scTeam={color:find,paint:paint};
  // Paint new picks inside the observer callback, which runs before the browser draws the frame,
  // so a redrawn pick never shows without its color.
  function added(recs){ recs.forEach(function(r){ r.addedNodes.forEach(function(n){ if(n.nodeType===1) paint(n); }); }); }
  function start(){ paint(); if(window.MutationObserver) new MutationObserver(added).observe(document.body,{childList:true,subtree:true}); }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);
})();

/* 2. Line icons in place of interface emoji. Only the emoji listed here are swapped, so people's own
   avatar emoji and anything typed in chat stay as they are. */
(function(){
  function sv(d){ return '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'; }
  var P={
    phone:'<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    trophy:'<path d="M8 4h8v4a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 12v4M9 20h6M10 16h4v4h-4z"/>',
    clear:'<path d="M4 20h10"/><path d="M14.5 4.5l5 5-8.5 8.5H6l-2-2z"/><path d="M9 10l5 5"/>',
    share:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
    done:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
    compare:'<path d="M12 4v16M5 20h14M6 8h12"/><path d="M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z"/>',
    football:'<ellipse cx="12" cy="12" rx="9.5" ry="6" transform="rotate(-35 12 12)"/><path d="M9.5 14.5l5-5M10.5 11l2.5 2.5M12 9.5l2.5 2.5"/>',
    soccer:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.5 2.5-1.3 4h-4.4l-1.3-4zM12 3v4.5M15.5 10l4.5-1.5M14.2 14l2.8 3.5M9.8 14L7 17.5M8.5 10L4 8.5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flame:'<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-1.5-2-1.5-3C7 10 6 12.5 6 15a6 6 0 0 0 6 6z"/>',
    note:'<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h6"/>',
    target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    star:'<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    crown:'<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    live:'<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>'
  };
  var MAP={"📲":"phone","📱":"phone","🏆":"trophy","🧹":"clear","⬆️":"share","⬆":"share","🔗":"link","📚":"info","🎉":"done","⚖️":"compare","⚖":"compare","🏈":"football","⚽":"soccer","🕐":"clock","🔥":"flame","📝":"note","🎯":"target","💯":"star","🧠":"bulb","👑":"crown","🔴":"live"};
  var MEDAL={"🥇":1,"🥈":2,"🥉":3};
  var keys=Object.keys(MAP).concat(Object.keys(MEDAL)).sort(function(a,b){return b.length-a.length;});
  var RE=new RegExp("("+keys.map(function(k){return k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}).join("|")+")\uFE0F?","g");
  var SKIP="textarea,input,select,option,script,style,[contenteditable],.chat-msg,.chat-list,.b8-banner,.tk,svg,.sc-i,.sc-md-i";
  function esc(s){ return s.replace(/&/g,"&amp;").replace(/</g,"&lt;"); }
  function swap(root){
    var w=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT,null), n, hits=[];
    while((n=w.nextNode())){ RE.lastIndex=0; if(RE.test(n.nodeValue)) hits.push(n); }
    hits.forEach(function(t){
      var el=t.parentElement; if(!el||el.closest(SKIP)) return;
      var span=document.createElement("span"), txt=t.nodeValue, out="", last=0, m; RE.lastIndex=0;
      while((m=RE.exec(txt))){ out+=esc(txt.slice(last,m.index)); var e=m[1];
        out+=MEDAL[e]?'<i class="sc-md-i m'+MEDAL[e]+'">'+MEDAL[e]+'</i>':'<i class="sc-i sc-i-'+MAP[e]+'">'+sv(P[MAP[e]])+'</i>'; last=m.index+m[0].length; }
      out+=esc(txt.slice(last)); span.innerHTML=out;
      var frag=document.createDocumentFragment(); while(span.firstChild) frag.appendChild(span.firstChild); t.parentNode.replaceChild(frag,t);
    });
  }
  window.scIcons={swap:swap,svg:function(k){return P[k]?sv(P[k]):"";}};
  // Same for icons: swap inside the observer callback, only in what changed, so no emoji flashes first.
  function changed(recs){ recs.forEach(function(r){
    if(r.type==="characterData"){ if(r.target.parentElement) swap(r.target.parentElement); return; }
    r.addedNodes.forEach(function(n){ if(n.nodeType===1) swap(n); else if(n.nodeType===3&&n.parentElement) swap(n.parentElement); }); }); }
  function start(){ swap(); if(window.MutationObserver) new MutationObserver(changed).observe(document.body,{childList:true,subtree:true,characterData:true}); }
  if(document.body) start(); else document.addEventListener("DOMContentLoaded",start);
})();
