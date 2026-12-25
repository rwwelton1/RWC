/* Scorecery player look on pool pages: the profile picture a player chose in Profile
   (a school logo bought in the Store) shows next to their name, the same as on Home.
   Each pool page draws names with its own pem() helper; this wraps it so a player
   with a logo gets the logo and everyone else keeps their emoji. The list of logos is
   read once from the players' accounts and kept on the phone, so names paint at once. */
(function(){
  if(window.__scId) return; window.__scId=1;
  var KEY="sc_idmap", MAP={};
  try{ MAP=JSON.parse(localStorage.getItem(KEY)||"{}")||{}; }catch(e){ MAP={}; }
  function src(v){ v=String(v||""); return v.indexOf("/")>=0?encodeURI(v):"https://a.espncdn.com/i/teamlogos/ncaa/500/"+encodeURIComponent(v)+".png"; }
  // Some pools key players by their account id in lower case; look up either way.
  function rec(u){ if(u==null) return null; u=String(u); return MAP[u]||MAP[u.toLowerCase()]||null; }
  window.scId={
    logo:function(u){ var r=rec(u); return r&&r.l||""; },
    // The profile sheet calls this when a player changes their own picture.
    set:function(u,l){ if(!u) return; if(l){ var r={l:l}; MAP[u]=r; MAP[String(u).toLowerCase()]=r; } else { delete MAP[u]; delete MAP[String(u).toLowerCase()]; } try{ localStorage.setItem(KEY,JSON.stringify(MAP)); }catch(e){} },
    // A player's picture at the size an emoji was (1.25em of the text around it), so a logo
    // never towers over the rest: their Store logo, else the default picture. Emoji badges
    // are no longer used as pictures, so the fallback a page passes in is ignored.
    pic:function(u){ var l=this.logo(u), s2=l?src(l).replace(/"/g,"&quot;"):(window.SC_DEF_PIC||"");
      return '<img class="sc-pic'+(l?'':' sc-def')+'" src="'+s2+'" alt="" loading="lazy" style="width:1.25em;height:1.25em;object-fit:contain;vertical-align:middle'+(l?'':';border-radius:50%')+'">'; },
    avatar:function(u){
      var l=this.logo(u), s2=l?src(l).replace(/"/g,"&quot;"):(window.SC_DEF_PIC||"");
      return '<span class="pem pem-logo'+(l?'':' pem-def')+'" style="display:inline-flex;align-items:center;justify-content:center;width:1.25em;height:1.25em;vertical-align:-.25em;margin-right:3px">'+
             '<img src="'+s2+'" alt="" loading="lazy" style="width:100%;height:100%;object-fit:contain'+(l?'':';border-radius:50%')+'"></span>';
    }
  };
  function wrap(){
    if(typeof window.pem!=="function"||window.pem.__sc) return false;
    var orig=window.pem;
    var w=function(u){ return window.scId.avatar(u); };   // every name shows a logo or the default picture, never an emoji
    w.__sc=1; window.pem=w; return true;
  }
  function redraw(){ try{ if(typeof window.scheduleDraw==="function") window.scheduleDraw(); else if(typeof window.draw==="function") window.draw(); }catch(e){} }
  var loaded=false;
  function load(){
    if(loaded) return; loaded=true;
    try{
      firebase.database().ref("users").once("value").then(function(sn){
        var all=sn.val()||{}, m={};
        Object.keys(all).forEach(function(uid){ var u=all[uid]||{}; if(!u.logo) return; var r={l:u.logo}; m[uid]=r; m[uid.toLowerCase()]=r; });
        var changed=JSON.stringify(m)!==JSON.stringify(MAP);
        MAP=m; try{ localStorage.setItem(KEY,JSON.stringify(m)); }catch(e){}
        if(changed) redraw();
      }).catch(function(){ loaded=false; });
    }catch(e){ loaded=false; }
  }
  var tries=0;
  (function go(){
    var wrapped=wrap();
    if(wrapped&&Object.keys(MAP).length) redraw();
    var ready=typeof firebase!=="undefined"&&firebase.apps&&firebase.apps.length&&firebase.database&&firebase.auth;
    if(ready){ try{ firebase.auth().onAuthStateChanged(function(u){ if(u) load(); }); }catch(e){} }
    if((!ready||typeof window.pem!=="function"||!window.pem.__sc)&&++tries<150) setTimeout(go,200);
  })();
})();
