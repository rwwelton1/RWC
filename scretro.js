/* scretro.js — small retro game moments from the Scorecery design system.
   Loaded by the house pages after their own scripts. It only watches the page and adds classes;
   it never changes data. Every moment is short, skippable and shows its end state under
   reduced motion. No sounds yet (the guide keeps them off by default).
   - Flip standings: when a podium number changes since your last visit to this page, it flips
     like a stadium board, and the player's place shows ▲ or ▼ for that one view.
   - High score chime: a podium score that went up shows a trophy-gold "+N" that rises and goes.
   - Crowd cheer: a new name in a pool's player list gets a NEW CHALLENGER chip, and a row of
     pixel fans jumps twice under the list.
   - Ref whistle (NFL and the other football pools): the first time you see a week locked, a pixel
     referee steps in beside the lock notice and LOCKED stamps in red.
   Moments each pool owns (pages with <html data-pool>):
   - Prem: the full-time board. A locked matchweek gets an FT scoreboard tile that flips in.
   - Bowl Season: crowd cheer. When your points went up since your last visit, pixel fans jump
     under your rank card.
   - Deadpool: RIP. An obituary you haven't seen before gets a pixel tombstone and an RIP stamp.
   Tap anywhere skips a moment that is playing. */
(function(){
  if(window.__scRetro) return; window.__scRetro=1;
  var reduce=false; try{ reduce=matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  var KEY="scflip:"+location.pathname+location.search.replace(/[?&](_vercel_share|v)=[^&]*/g,"");
  var seen={}; try{ seen=JSON.parse(localStorage.getItem(KEY)||"{}")||{}; }catch(e){ seen={}; }
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(seen)); }catch(e){} }
  function txt(el){ return el?String(el.textContent||"").replace(/\s+/g," ").trim():""; }
  function podium(){
    var cards=document.querySelectorAll(".scs-pod .scs-p"); if(!cards.length) return;
    Array.prototype.forEach.call(cards,function(c){
      if(c.__scSeen) return; c.__scSeen=1;
      var name=txt(c.querySelector(".scs-nm")), pt=c.querySelector(".scs-pt"); if(!name||!pt) return;
      var pts=txt(pt).replace(/pts$/,"").trim(), rank=Number((c.className.match(/\br(\d+)\b/)||[])[1]||0);
      var old=seen[name];
      if(old&&!reduce){
        if(old.p!==pts){ pt.classList.add("sc-flipnow"); setTimeout(function(){ pt.classList.remove("sc-flipnow"); },400);
          var dn=parseFloat(pts)-parseFloat(old.p);
          if(dn>0&&isFinite(dn)){ var fl=document.createElement("span"); fl.className="sc-plus"; fl.textContent="+"+(Math.round(dn*10)/10); pt.style.position="relative"; pt.appendChild(fl); later(function(){ if(fl.parentNode) fl.parentNode.removeChild(fl); },900); }
        }
        if(old.r&&rank&&old.r!==rank){ var nm=c.querySelector(".scs-nm"); if(nm) nm.classList.add(rank<old.r?"sc-move-up":"sc-move-down"); }
      }
      seen[name]={p:pts,r:rank};
    });
    save();
  }
  // Short moments clean themselves up; a tap anywhere ends them at once.
  var live=[]; function later(fn,ms){ var id=setTimeout(fn,ms); live.push(fn); return id; }
  document.addEventListener("pointerdown",function(){ var l=live; live=[]; l.forEach(function(fn){ try{ fn(); }catch(e){} }); },true);
  function store(k,v){ try{ if(v===undefined) return JSON.parse(localStorage.getItem(k)||"null"); localStorage.setItem(k,JSON.stringify(v)); }catch(e){ return null; } }
  var PAGE=location.pathname+"|"+((location.search.match(/[?&]group=([^&]*)/)||[])[1]||"");
  // Crowd cheer
  function crowd(){
    var grid=document.querySelector(".user-grid"); if(!grid||grid.__scCrowd) return;
    var btns=grid.querySelectorAll(".user-btn"); if(!btns.length) return; grid.__scCrowd=1;
    var names=Array.prototype.map.call(btns,function(b){ return txt(b).replace(/\s*[\d.]+\s*pts.*$/i,"").trim(); }).filter(Boolean);
    var k="sccrowd:"+PAGE, old=store(k); store(k,names);
    if(!old||!old.length||reduce) return;
    var fresh=[]; Array.prototype.forEach.call(btns,function(b,i){ if(names[i]&&old.indexOf(names[i])<0) fresh.push(b); });
    if(!fresh.length) return;
    fresh.forEach(function(b){ var c=document.createElement("span"); c.className="sc-newchal"; c.textContent="NEW CHALLENGER"; b.appendChild(c); later(function(){ if(c.parentNode) c.parentNode.removeChild(c); },4000); });
    var row=document.createElement("div"); row.className="sc-crowd"; row.setAttribute("aria-hidden","true");
    for(var i=0;i<8;i++){ var f=document.createElement("i"); f.className=i%2?"r":"b"; row.appendChild(f); }
    grid.parentNode.insertBefore(row,grid.nextSibling); later(function(){ if(row.parentNode) row.parentNode.removeChild(row); },1200);
  }
  // Ref whistle
  var REF='<svg viewBox="0 0 8 8" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="4" height="1" fill="#111"/><rect x="2" y="1" width="4" height="2" fill="#f5c9a0"/><rect x="3" y="2" width="1" height="1" fill="#111"/><rect x="1" y="3" width="6" height="3" fill="#fff"/><rect x="2" y="3" width="1" height="3" fill="#111"/><rect x="4" y="3" width="1" height="3" fill="#111"/><rect x="6" y="3" width="1" height="3" fill="#111"/><rect x="7" y="2" width="1" height="2" fill="#f5c9a0"/><rect x="2" y="6" width="1" height="2" fill="#111"/><rect x="5" y="6" width="1" height="2" fill="#111"/><rect x="6" y="1" width="1" height="1" fill="#c8102e"/></svg>';
  var POOL=document.documentElement.getAttribute("data-pool")||"";
  function whistle(){
    var li=document.querySelector(".lock-info"); if(!li||li.__scRef||!/Locked/i.test(txt(li))) return; li.__scRef=1;
    if(POOL==="epl"){ fullTime(li); return; }
    var wk=txt(document.querySelector(".wtab.active,.week-tab.active,.ptab.active"));
    var k="scref:"+PAGE+"|"+wk; if(store(k)) return; store(k,1);
    if(reduce) return;
    var w=document.createElement("span"); w.className="sc-ref"; w.innerHTML=REF+'<b>LOCKED</b>'; li.appendChild(w);
    later(function(){ if(w.parentNode) w.parentNode.removeChild(w); },2600);
  }
  // Prem: full-time board beside the lock notice, once per matchweek
  function fullTime(li){
    var dd=document.getElementById("week-dropdown"), wk=dd?dd.value:"";
    var k="scft:"+PAGE+"|"+wk; if(store(k)) return; store(k,1);
    if(reduce) return;
    var w=document.createElement("span"); w.className="sc-ft"; w.innerHTML='<b>FT</b>'; li.appendChild(w);
    later(function(){ if(w.parentNode) w.parentNode.removeChild(w); },2600);
  }
  // Bowl Season: crowd cheer when your points went up since your last visit
  function bowlCheer(){
    if(POOL!=="bowl") return;
    var hero=document.getElementById("bx-hero"); if(!hero||hero.__scCheer) return; hero.__scCheer=1;
    var b=hero.querySelector(".bx-pts b"); if(!b) return;
    var pts=parseFloat(txt(b)); if(!isFinite(pts)) return;
    var k="scbxpts:"+PAGE, old=store(k); store(k,pts);
    if(old==null||!(pts>old)||reduce) return;
    var row=document.createElement("div"); row.className="sc-crowd"; row.setAttribute("aria-hidden","true");
    for(var i=0;i<8;i++){ var f=document.createElement("i"); f.className=i%2?"r":"b"; row.appendChild(f); }
    hero.parentNode.insertBefore(row,hero.nextSibling); later(function(){ if(row.parentNode) row.parentNode.removeChild(row); },1400);
  }
  // Deadpool: a tombstone and RIP stamp on an obituary you haven't seen before
  var RIP='<i></i><b>RIP</b>';
  function rip(){
    if(POOL!=="dp") return;
    var cards=document.querySelectorAll(".dp-obit"); if(!cards.length) return;
    var k="scrip:"+PAGE, old=store(k), ids=Array.prototype.map.call(cards,function(c){ return c.getAttribute("data-obit"); });
    if(cards[0].__scRip) return; Array.prototype.forEach.call(cards,function(c){ c.__scRip=1; });
    store(k,ids);
    if(!old||reduce) return;
    Array.prototype.forEach.call(cards,function(c){
      if(old.indexOf(c.getAttribute("data-obit"))>=0) return;
      var nm=c.querySelector(".nm"); if(!nm) return;
      var w=document.createElement("span"); w.className="sc-rip"; w.setAttribute("aria-hidden","true"); w.innerHTML=RIP; nm.appendChild(w);
      later(function(){ if(w.parentNode) w.parentNode.removeChild(w); },3200);
    });
  }
  var t=null; function soon(){ if(t) return; t=setTimeout(function(){ t=null; podium(); crowd(); whistle(); bowlCheer(); rip(); },120); }
  function start(){ podium(); crowd(); whistle(); bowlCheer(); rip(); try{ new MutationObserver(soon).observe(document.body,{childList:true,subtree:true}); }catch(e){} }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
})();
