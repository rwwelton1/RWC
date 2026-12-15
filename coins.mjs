// Scorecery coins. Runs on the same 30-minute GitHub Action as notify.mjs.
// Coins are worked out here, from the real pool data, so nobody can hand themselves coins.
//
//   coins/<uid>/earned        total ever earned (only this job writes it)
//   coins/<uid>/led/<key>     what each thing has paid so far (so nothing pays twice)
//   coins/<uid>/log/<time>    recent earnings, for the Me tab: {n, why}
//   coins/<uid>/spent         what the player has spent in the store (the app writes it)
//   coins/<uid>/own/<item>    what they've bought
//   store/items/<item>        the store catalogue (written from CATALOG below)
//
// Secret: FIREBASE_SERVICE_ACCOUNT. DRY_RUN=1 prints instead of writing.
import admin from "firebase-admin";

const DB_URL = "https://rwc-picks-default-rtdb.firebaseio.com";
const DRY = !!process.env.DRY_RUN, NOW = Date.now(), D = 864e5;
function fail(m) { console.log(`::error title=Scorecery coins::${m}`); process.exit(1); }
let sa; try { sa = JSON.parse(String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim()); } catch { fail("FIREBASE_SERVICE_ACCOUNT is missing or not a complete key file."); }
admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL });
const db = admin.database();
const val = async (p) => (await db.ref(p).once("value")).val();
async function keys(p) {
  const tok = (await admin.app().options.credential.getAccessToken()).access_token;
  const r = await fetch(`${DB_URL}/${p.split("/").map(encodeURIComponent).join("/")}.json?shallow=true&access_token=${tok}`);
  if (!r.ok) return []; return Object.keys((await r.json()) || {});
}
const safe = (s) => String(s).replace(/[.#$\[\]\/]/g, "_");

// ── what things pay ──────────────────────────────────────────────────────────
export const PAY = {
  welcome: 100,                       // everyone starts with this
  pick: 1,                            // each pick on a game that's been graded
  correct: 3,                         // extra for each pick you got right (push: +1)
  weekWin: 25,                        // best score in a week / matchweek / round
  place: { 1: 200, 2: 100, 3: 50 },   // pool finish
  finished: 20,                       // finished a pool outside the top 3
  psPlay: 1, psWin: 2,                // Prophescore: each graded play, plus a win
};

// ── the store ───────────────────────────────────────────────────────────────
// k: emoji | theme. p: price. v: the emoji itself, or the theme id (styled in scorecery.css).
export const CATALOG = {
  // Themes recolour the whole site: accents, buttons and the SCORECERY logo.
  th_ocean:    { k: "theme", p: 300, n: "Ocean",      v: "ocean",    c: ["#38bdf8", "#0369a1", "#0c4a6e"] },
  th_forest:   { k: "theme", p: 300, n: "Forest",     v: "forest",   c: ["#4ade80", "#15803d", "#14532d"] },
  th_sunset:   { k: "theme", p: 300, n: "Sunset",     v: "sunset",   c: ["#fb923c", "#e11d48", "#7c2d12"] },
  th_bubble:   { k: "theme", p: 400, n: "Bubblegum",  v: "bubble",   c: ["#f472b6", "#a855f7", "#701a75"] },
  th_ice:      { k: "theme", p: 400, n: "Ice",        v: "ice",      c: ["#a5f3fc", "#60a5fa", "#1e3a8a"] },
  th_crimson:  { k: "theme", p: 500, n: "Crimson",    v: "crimson",  c: ["#f87171", "#b91c1c", "#450a0a"] },
  th_neon:     { k: "theme", p: 600, n: "Neon",       v: "neon",     c: ["#a3e635", "#22d3ee", "#7e22ce"] },
  th_royal:    { k: "theme", p: 800, n: "Royal Gold", v: "royal",    c: ["#fde047", "#a16207", "#3b0764"] },
  // Profile emojis (the free set stays free).
  em_alien:    { k: "emoji", p: 60,  v: "👽" }, em_robot:  { k: "emoji", p: 60,  v: "🤖" }, em_ghost:  { k: "emoji", p: 60,  v: "👻" },
  em_ninja:    { k: "emoji", p: 80,  v: "🥷" }, em_wizard: { k: "emoji", p: 80,  v: "🧙" }, em_pirate: { k: "emoji", p: 80,  v: "🏴‍☠️" },
  em_trex:     { k: "emoji", p: 100, v: "🦖" }, em_octo:   { k: "emoji", p: 100, v: "🐙" }, em_shark2:  { k: "emoji", p: 100, v: "🦭" },
  em_flamingo: { k: "emoji", p: 100, v: "🦩" }, em_sloth:  { k: "emoji", p: 100, v: "🦥" }, em_goat:   { k: "emoji", p: 150, v: "🐐" },
  em_volcano:  { k: "emoji", p: 150, v: "🌋" }, em_planet: { k: "emoji", p: 150, v: "🪐" }, em_comet:  { k: "emoji", p: 150, v: "☄️" },
  em_tornado:  { k: "emoji", p: 150, v: "🌪️" }, em_crystal:{ k: "emoji", p: 200, v: "🔮" }, em_dragon2: { k: "emoji", p: 200, v: "🐲" },
  em_peacock:  { k: "emoji", p: 250, v: "🦚" }, em_unicorn2:{ k: "emoji", p: 250, v: "🌠" }, em_skull:  { k: "emoji", p: 250, v: "💀" },
  em_moneybag: { k: "emoji", p: 400, v: "💰" }, em_gem:    { k: "emoji", p: 500, v: "💠" }, em_goat2:  { k: "emoji", p: 750, v: "🫅" },
};

// ── the ledger ──────────────────────────────────────────────────────────────
const LED = {}, ADD = {};                 // what's been paid / what to add this run
async function ledgerOf(uid) { if (!(uid in LED)) LED[uid] = (await val(`coins/${uid}/led`)) || {}; return LED[uid]; }
// Pay up to `total` for `key`: only the part not paid before.
async function pay(uid, key, total, why) {
  if (!uid || !(total > 0)) return;
  const L = await ledgerOf(uid), k = safe(key), had = Number(L[k]) || 0;
  if (total <= had) return;
  L[k] = total; (ADD[uid] ||= []).push({ k, n: total - had, why });
}

// ── weekly pools: NFL, CFB, EPL, Bowl Season ─────────────────────────────────
const WEEKLY = { nfl: { node: "nflpool", conf: false, unit: "week" }, cfb: { node: "cfbpool", conf: true, unit: "week" },
                 epl: { node: "eplpool", conf: false, unit: "matchweek" }, bowl: { node: "bowlpool", conf: false, unit: "bowl" } };
const done = (p, cfg) => !!(p && p.side && (!cfg.conf || Number(p.conf) > 0));
async function weekly(gid, pid, players, gname) {
  const cfg = WEEKLY[pid]; let base = `groups/${gid}/data/${cfg.node}`, tag = "root";
  const top = await keys(base); if (!top.length) return;
  if (top.includes("seasons")) { const ys = (await keys(`${base}/seasons`)).sort(); if (ys.length) { base += `/seasons/${ys.at(-1)}`; tag = ys.at(-1); } }
  const [games, results, locked, labels] = await Promise.all(["games", "results", "locked", "meta/weekLabels"].map((k) => val(`${base}/${k}`)));
  for (const [w, gs] of Object.entries(games || {})) {
    const res = (results || {})[w] || {}, ids = Object.keys(gs || {}).filter((id) => gs[id] && gs[id].away);
    const graded = ids.filter((id) => res[id]); if (!graded.length) continue;
    const picks = (await val(`${base}/picks/${w}`)) || {}, label = (labels || {})[w] || w, pts = {};
    for (const uid of players) {
      const mine = picks[uid] || {}; let n = 0, s = 0;
      graded.forEach((id) => { const p = mine[id], r = res[id]; if (!done(p, cfg)) return; n += PAY.pick;
        const c = cfg.conf ? Number(p.conf) || 0 : 1;
        if (r === "push") { n += 1; s += c / 2; } else if (p.side === r) { n += PAY.correct; s += c; } });
      pts[uid] = s;
      await pay(uid, `wk~${gid}~${pid}~${tag}~${w}`, n, `${gname}: ${label} picks`);
    }
    const ts = ids.map((id) => Number(gs[id].kickoffTs) || 0), last = Math.max(...ts);
    const final = ids.every((id) => res[id]) || ((locked || {})[w] && NOW > last + D);
    if (final && cfg.unit !== "bowl") {
      const best = Math.max(0, ...Object.values(pts));
      if (best > 0) for (const uid of players) if (pts[uid] === best) await pay(uid, `ww~${gid}~${pid}~${tag}~${w}`, PAY.weekWin, `${gname}: won ${label}`);
    }
  }
}

// ── any pool: finishing places ──────────────────────────────────────────────
async function finish(gid, pid, players, gname, poolName) {
  const hub = { nfl: "nfl", cfb: "cfb", epl: "epl", bowl: "bowl" }[pid] || pid;
  const r = await val(`groups/${gid}/data/${hub}/results`); if (!r || !r.first) return;
  const id = [r.first, r.second, r.third].join("_").slice(0, 120);
  for (const uid of players) {
    const pl = r.first === uid ? 1 : r.second === uid ? 2 : r.third === uid ? 3 : (r.ranks && Number(r.ranks[uid])) || 0;
    if (!pl) continue;
    await pay(uid, `pool~${gid}~${pid}~${id}`, PAY.place[pl] || PAY.finished, pl <= 3 ? `${gname}: ${["", "won", "2nd in", "3rd in"][pl]} ${poolName}` : `${gname}: finished ${poolName}`);
  }
}

// ── Prophescore: graded plays ───────────────────────────────────────────────
const PS = { nfl: "spread", cfb: "spread", cbb: "spread", nhl: "ml2", epl: "ml3" };
function grade(m, p, as, hs) {
  if (m === "spread") { if (p.line == null) return null; const d = (hs - as) + Number(p.line); const v = p.side === "home" ? d : -d; return v > 0 ? "W" : v < 0 ? "L" : "P"; }
  const out = hs > as ? "home" : hs < as ? "away" : "draw";
  if (out === "draw" && m === "ml2") return "P";
  return p.side === out ? "W" : "L";
}
async function prophescore() {
  for (const [sp, m] of Object.entries(PS)) {
    const seasons = (await keys(`ps/${sp}`)).filter((k) => /^\d{4}$/.test(k)).sort().slice(-2);
    for (const y of seasons) {
      const [picks, results] = await Promise.all([val(`ps/${sp}/${y}/picks`), val(`ps/${sp}/${y}/results`)]);
      for (const [slate, byU] of Object.entries(picks || {})) {
        const R = (results || {})[slate] || {};
        for (const [uid, P] of Object.entries(byU || {})) {
          let n = 0;
          for (const [gid, p] of Object.entries(P || {})) { const r = R[gid]; if (!p || !r || r.as == null) continue; const g = grade(m, p, Number(r.as), Number(r.hs)); if (!g) continue; n += PAY.psPlay + (g === "W" ? PAY.psWin : 0); }
          await pay(uid, `ps~${sp}~${y}~${slate}`, n, `Prophescore ${sp.toUpperCase()} plays`);
        }
      }
    }
  }
}

// ── run ─────────────────────────────────────────────────────────────────────
const items = {}; for (const [id, it] of Object.entries(CATALOG)) items[id] = it;
if (!DRY) await db.ref("store/items").set(items);

const NAMES = { nfl: "NFL Pick'em", cfb: "CFB Pick'em", epl: "Premier League", bowl: "Bowl Season" };
const lib = await val("globalSettings/poolNames").catch(() => null) || {};
const everyone = await keys("users");
for (const uid of everyone) await pay(uid, "welcome", PAY.welcome, "Welcome to Scorecery");
for (const gid of await keys("groups")) {
  try {
    const [players, pools, gname] = await Promise.all([`groups/${gid}/players`, `groups/${gid}/pools`, `groups/${gid}/name`].map(val));
    const P = (Array.isArray(players) ? players : Object.values(players || {})).filter((u) => typeof u === "string");
    for (const pid of (Array.isArray(pools) ? pools : Object.values(pools || {}))) {
      if (typeof pid !== "string") continue;
      if (WEEKLY[pid]) await weekly(gid, pid, P, gname || "Your group");
      await finish(gid, pid, P, gname || "Your group", NAMES[pid] || lib[pid] || pid);
    }
  } catch (e) { console.warn("group", gid, e.message); }
}
await prophescore().catch((e) => console.warn("prophescore:", e.message));

// write: ledger, totals, and a short log of recent earnings
let paid = 0, people = 0;
for (const [uid, list] of Object.entries(ADD)) {
  const sum = list.reduce((s, x) => s + x.n, 0); if (!sum) continue;
  paid += sum; people++;
  if (DRY) { console.log(`[dry] ${uid} +${sum}`, list.map((x) => `${x.why} +${x.n}`).join(" | ")); continue; }
  const up = {}; list.forEach((x) => { up[`led/${x.k}`] = LED[uid][x.k]; });
  const byWhy = {}; list.forEach((x) => { byWhy[x.why] = (byWhy[x.why] || 0) + x.n; });
  Object.entries(byWhy).slice(0, 20).forEach(([why, n], i) => { up[`log/${NOW + i}`] = { n, why }; });
  await db.ref(`coins/${uid}`).update(up);
  await db.ref(`coins/${uid}/earned`).transaction((cur) => (Number(cur) || 0) + sum);
  const log = await keys(`coins/${uid}/log`); if (log.length > 40) { const del = {}; log.sort().slice(0, log.length - 40).forEach((k) => { del[k] = null; }); await db.ref(`coins/${uid}/log`).update(del); }
}
console.log(`coins: ${paid} paid to ${people} players`);
process.exit(0);
