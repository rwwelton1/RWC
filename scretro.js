/* scretro.js — small retro game moments from the Scorecery design system.
   Loaded by the house pages after their own scripts. It only watches the page and adds classes;
   it never changes data. Every moment is short, skippable and shows its end state under
   reduced motion. No sounds yet (the guide keeps them off by default).
   - Flip standings: when a podium number changes since your last visit to this page, it flips
     like a stadium board, and the player's place shows ▲ or ▼ for that one view. */
(function(){
  if(window.__scRetro) return; window.__scRetro=1;
  var reduce=false; try{ reduce=matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}
  var KEY="scflip:"+location.pathname+location.search.replace(/[?&](_vercel_share|v)=[^&]*/g,"");
  var seen={}; try{ seen=JSON.parse(sessionStorage.getItem(KEY)||"{}")||{}; }catch(e){ seen={}; }
  function save(){ try{ sessionStorage.setItem(KEY,JSON.stringify(seen)); }catch(e){} }
  function txt(el){ return el?String(el.textContent||"").replace(/\s+/g," ").trim():""; }
  function podium(){
    var cards=document.querySelectorAll(".scs-pod .scs-p"); if(!cards.length) return;
    Array.prototype.forEach.call(cards,function(c){
      if(c.__scSeen) return; c.__scSeen=1;
      var name=txt(c.querySelector(".scs-nm")), pt=c.querySelector(".scs-pt"); if(!name||!pt) return;
      var pts=txt(pt).replace(/pts$/,"").trim(), rank=Number((c.className.match(/\br(\d+)\b/)||[])[1]||0);
      var old=seen[name];
      if(old&&!reduce){
        if(old.p!==pts){ pt.classList.add("sc-flipnow"); setTimeout(function(){ pt.classList.remove("sc-flipnow"); },400); }
        if(old.r&&rank&&old.r!==rank){ var nm=c.querySelector(".scs-nm"); if(nm) nm.classList.add(rank<old.r?"sc-move-up":"sc-move-down"); }
      }
      seen[name]={p:pts,r:rank};
    });
    save();
  }
  var t=null; function soon(){ if(t) return; t=setTimeout(function(){ t=null; podium(); },120); }
  function start(){ podium(); try{ new MutationObserver(soon).observe(document.body,{childList:true,subtree:true}); }catch(e){} }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",start); else start();
})();
