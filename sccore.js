/* sccore.js — small helpers shared by every Scorecery page. Loaded first in <head>.
   It sets nothing up on the page, so the server's pool refresh (poolrefresh.mjs) loads it too.
   Edit here, not in the pages. Bump the ?v= on the pages' <script src="sccore.js?v=..."> when it changes. */

// Text made safe to put in the page and inside attribute quotes. 0 shows "0"; any other empty
// value (null, undefined, false, NaN, "") shows nothing.
function scEsc(s){ return String(s===0?"0":(s||"")).replace(/[&<>"']/g,function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }

// Server-corrected clock: picks close at kickoff by Firebase's time, not the phone's own clock.
// Uses the page's Firebase database (its global DB) once the page has set it up.
var _scOff=0,_scOffOn=0;
function scNow(){ if(!_scOffOn&&typeof DB!=="undefined"&&DB){ _scOffOn=1; try{ DB.ref(".info/serverTimeOffset").on("value",function(s){ _scOff=Number(s.val())||0; }); }catch(e){} } return Date.now()+_scOff; }
