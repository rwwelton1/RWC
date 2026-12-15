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
// k: emoji | theme | logo | card | font. p: price. v: the emoji, theme id, ESPN team id, or card id.
export const CATALOG = {
  // Themes change the whole look of the app (colours, fonts, cards, backgrounds). pv drives the store preview.
  th_bcast07:    { k: "theme", p: 600, n: "Primetime '07",   v: "bcast07",    pv: { bg: "#0d0f13", card: "#1a1d23", ink: "#f5f5f5", acc: "#e1251b", f: "'Oswald',sans-serif", it: 1 }, d: "Mid-2000s sports broadcast: chrome, gloss and red lower-thirds" },
  th_scoreboard: { k: "theme", p: 500, n: "Stadium Scoreboard", v: "scoreboard", pv: { bg: "#050505", card: "#0e0e0e", ink: "#ffcf4a", acc: "#ffb000", f: "'VT323',monospace" }, d: "Amber LED lights on black" },
  th_gridiron:   { k: "theme", p: 400, n: "Gridiron",        v: "gridiron",   pv: { bg: "#2f7d32", card: "#ffffff", ink: "#102414", acc: "#ffd23f", f: "'Graduate',serif" }, d: "Turf, yard lines and varsity lettering" },
  th_hardwood:   { k: "theme", p: 400, n: "Hardwood",        v: "hardwood",   pv: { bg: "#d9a066", card: "#fffaf2", ink: "#2a1806", acc: "#ff7a1a", f: "'Bungee',sans-serif" }, d: "Court planks and basketball orange" },
  th_ballpark:   { k: "theme", p: 400, n: "Ballpark '55",    v: "ballpark",   pv: { bg: "#f3ead7", card: "#fffdf6", ink: "#1d2b4f", acc: "#c8102e", f: "'Yellowtail',cursive" }, d: "Vintage baseball: cream, navy and stitched script" },
  th_rink:       { k: "theme", p: 400, n: "Center Ice",      v: "rink",       pv: { bg: "#eef6fb", card: "#ffffff", ink: "#0b2545", acc: "#d62828", f: "'Bebas Neue',sans-serif" }, d: "Fresh ice with red and blue lines" },
  th_arcade:     { k: "theme", p: 500, n: "16-Bit Sports",   v: "arcade",     pv: { bg: "#0b0b2b", card: "#15154a", ink: "#f1f1ff", acc: "#ff3fa4", f: "'Press Start 2P',monospace" }, d: "Retro sports video game, pixels and all" },
  th_boxscore:   { k: "theme", p: 300, n: "Box Score",       v: "boxscore",   pv: { bg: "#efece4", card: "#fbfaf6", ink: "#1a1a1a", acc: "#1a1a1a", f: "Georgia,serif", it: 1 }, d: "The morning sports page in black and white" },
  // Profile emojis (the free set stays free).
  em_alien:    { k: "emoji", p: 60,  v: "👽" }, em_robot:  { k: "emoji", p: 60,  v: "🤖" }, em_ghost:  { k: "emoji", p: 60,  v: "👻" },
  em_ninja:    { k: "emoji", p: 80,  v: "🥷" }, em_wizard: { k: "emoji", p: 80,  v: "🧙" }, em_pirate: { k: "emoji", p: 80,  v: "🏴‍☠️" },
  em_trex:     { k: "emoji", p: 100, v: "🦖" }, em_octo:   { k: "emoji", p: 100, v: "🐙" }, em_shark2:  { k: "emoji", p: 100, v: "🦭" },
  em_flamingo: { k: "emoji", p: 100, v: "🦩" }, em_sloth:  { k: "emoji", p: 100, v: "🦥" }, em_goat:   { k: "emoji", p: 150, v: "🐐" },
  em_volcano:  { k: "emoji", p: 150, v: "🌋" }, em_planet: { k: "emoji", p: 150, v: "🪐" }, em_comet:  { k: "emoji", p: 150, v: "☄️" },
  em_tornado:  { k: "emoji", p: 150, v: "🌪️" }, em_crystal:{ k: "emoji", p: 200, v: "🔮" }, em_dragon2: { k: "emoji", p: 200, v: "🐲" },
  em_peacock:  { k: "emoji", p: 250, v: "🦚" }, em_unicorn2:{ k: "emoji", p: 250, v: "🌠" }, em_skull:  { k: "emoji", p: 250, v: "💀" },
  em_moneybag: { k: "emoji", p: 400, v: "💰" }, em_gem:    { k: "emoji", p: 500, v: "💠" }, em_goat2:  { k: "emoji", p: 750, v: "🫅" },

  // College logos as your profile picture (team logos from ESPN). v = ESPN team id.
  lg_333: { k: "logo", p: 250, n: "Alabama", v: 333 },
  lg_61: { k: "logo", p: 250, n: "Georgia", v: 61 },
  lg_194: { k: "logo", p: 250, n: "Ohio State", v: 194 },
  lg_130: { k: "logo", p: 250, n: "Michigan", v: 130 },
  lg_251: { k: "logo", p: 250, n: "Texas", v: 251 },
  lg_201: { k: "logo", p: 200, n: "Oklahoma", v: 201 },
  lg_99: { k: "logo", p: 200, n: "LSU", v: 99 },
  lg_87: { k: "logo", p: 250, n: "Notre Dame", v: 87 },
  lg_30: { k: "logo", p: 200, n: "USC", v: 30 },
  lg_228: { k: "logo", p: 200, n: "Clemson", v: 228 },
  lg_57: { k: "logo", p: 200, n: "Florida", v: 57 },
  lg_52: { k: "logo", p: 200, n: "Florida State", v: 52 },
  lg_2390: { k: "logo", p: 200, n: "Miami", v: 2390 },
  lg_213: { k: "logo", p: 200, n: "Penn State", v: 213 },
  lg_2483: { k: "logo", p: 200, n: "Oregon", v: 2483 },
  lg_2633: { k: "logo", p: 200, n: "Tennessee", v: 2633 },
  lg_2: { k: "logo", p: 200, n: "Auburn", v: 2 },
  lg_245: { k: "logo", p: 200, n: "Texas A&M", v: 245 },
  lg_145: { k: "logo", p: 150, n: "Ole Miss", v: 145 },
  lg_275: { k: "logo", p: 150, n: "Wisconsin", v: 275 },
  lg_2294: { k: "logo", p: 150, n: "Iowa", v: 2294 },
  lg_158: { k: "logo", p: 150, n: "Nebraska", v: 158 },
  lg_127: { k: "logo", p: 150, n: "Michigan State", v: 127 },
  lg_26: { k: "logo", p: 150, n: "UCLA", v: 26 },
  lg_264: { k: "logo", p: 150, n: "Washington", v: 264 },
  lg_254: { k: "logo", p: 150, n: "Utah", v: 254 },
  lg_38: { k: "logo", p: 150, n: "Colorado", v: 38 },
  lg_96: { k: "logo", p: 150, n: "Kentucky", v: 96 },
  lg_150: { k: "logo", p: 150, n: "Duke", v: 150 },
  lg_153: { k: "logo", p: 150, n: "North Carolina", v: 153 },
  lg_2305: { k: "logo", p: 150, n: "Kansas", v: 2305 },
  lg_8: { k: "logo", p: 150, n: "Arkansas", v: 8 },
  lg_2579: { k: "logo", p: 150, n: "South Carolina", v: 2579 },
  lg_142: { k: "logo", p: 150, n: "Missouri", v: 142 },
  lg_259: { k: "logo", p: 150, n: "Virginia Tech", v: 259 },
  lg_197: { k: "logo", p: 150, n: "Oklahoma State", v: 197 },
  lg_2628: { k: "logo", p: 150, n: "TCU", v: 2628 },
  lg_239: { k: "logo", p: 150, n: "Baylor", v: 239 },
  lg_2641: { k: "logo", p: 150, n: "Texas Tech", v: 2641 },
  lg_12: { k: "logo", p: 150, n: "Arizona", v: 12 },
  lg_9: { k: "logo", p: 150, n: "Arizona State", v: 9 },
  lg_97: { k: "logo", p: 150, n: "Louisville", v: 97 },
  lg_2509: { k: "logo", p: 150, n: "Purdue", v: 2509 },
  lg_84: { k: "logo", p: 150, n: "Indiana", v: 84 },
  lg_68: { k: "logo", p: 150, n: "Boise State", v: 68 },
  lg_252: { k: "logo", p: 150, n: "BYU", v: 252 },
  lg_41: { k: "logo", p: 150, n: "UConn", v: 41 },
  lg_2306: { k: "logo", p: 150, n: "Kansas State", v: 2306 },
  lg_66: { k: "logo", p: 150, n: "Iowa State", v: 66 },
  lg_2026: { k: "logo", p: 100, n: "App State", v: 2026 },
  lg_349: { k: "logo", p: 100, n: "Army", v: 349 },
  lg_2005: { k: "logo", p: 100, n: "Air Force", v: 2005 },
  lg_2426: { k: "logo", p: 100, n: "Navy", v: 2426 },
  // Name cards: a styled plate behind your name in standings, groups and Prophescore (styles in scorecery.css).
  nc_turf: { k: "card", p: 150, n: "Turf", v: "turf" },
  nc_court: { k: "card", p: 150, n: "Hardwood", v: "court" },
  nc_ice: { k: "card", p: 200, n: "Ice Rink", v: "ice" },
  nc_fire: { k: "card", p: 250, n: "On Fire", v: "fire" },
  nc_midnight: { k: "card", p: 250, n: "Midnight", v: "midnight" },
  nc_retro: { k: "card", p: 300, n: "Retro", v: "retro" },
  nc_marble: { k: "card", p: 300, n: "Marble", v: "marble" },
  nc_neon: { k: "card", p: 400, n: "Neon Sign", v: "neon" },
  nc_camo: { k: "card", p: 400, n: "Camo", v: "camo" },
  nc_gold: { k: "card", p: 750, n: "Solid Gold", v: "gold" },
  // Team-style fonts: your name (and your comments) in a college-athletics style lettering.
  tf_script: { k: "font", p: 400, n: "Crimson Script", v: "script" },
  tf_varsity: { k: "font", p: 300, n: "Varsity Block", v: "varsity" },
  tf_slab: { k: "font", p: 300, n: "Gameday Slab", v: "slab" },
  tf_western: { k: "font", p: 350, n: "Burnt Orange Western", v: "western" },
  tf_gothic: { k: "font", p: 450, n: "Old English", v: "gothic" },
  tf_stencil: { k: "font", p: 300, n: "Stencil Ops", v: "stencil" },
  tf_retro: { k: "font", p: 350, n: "Retro Script", v: "retro" },
  tf_marker: { k: "font", p: 250, n: "Sharpie", v: "marker" },
  tf_arcade: { k: "font", p: 250, n: "Arcade", v: "arcade" },
  tf_tall: { k: "font", p: 300, n: "Scoreboard", v: "tall" },
  // more name cards and fonts
  nc_chalk: { k: "card", p: 200, n: "Chalkboard", v: "chalk" },
  nc_denim: { k: "card", p: 200, n: "Denim", v: "denim" },
  nc_yard: { k: "card", p: 250, n: "Yard Lines", v: "yard" },
  nc_diamond: { k: "card", p: 250, n: "Ballpark", v: "diamond" },
  nc_pennant: { k: "card", p: 300, n: "Pennant", v: "pennant" },
  nc_check: { k: "card", p: 300, n: "Checkered Flag", v: "check" },
  nc_plaid: { k: "card", p: 350, n: "Plaid", v: "plaid" },
  nc_galaxy: { k: "card", p: 450, n: "Galaxy", v: "galaxy" },
  nc_lava: { k: "card", p: 450, n: "Lava", v: "lava" },
  nc_holo: { k: "card", p: 600, n: "Holographic", v: "holo" },
  tf_bebas: { k: "font", p: 250, n: "Tall Caps", v: "bebas" },
  tf_bungee: { k: "font", p: 300, n: "Block Party", v: "bungee" },
  tf_surf: { k: "font", p: 300, n: "Surf Script", v: "surf" },
  tf_righteous: { k: "font", p: 300, n: "Throwback", v: "righteous" },
  tf_type: { k: "font", p: 250, n: "Typewriter", v: "type" },
  tf_speed: { k: "font", p: 400, n: "Speedway", v: "speed" },
  tf_pirate: { k: "font", p: 400, n: "Jolly Roger", v: "pirate" },
  tf_neon: { k: "font", p: 500, n: "Neon Tube", v: "neon" },
};

// Retro and 2000s logos: every image in logos/retro and logos/2000s goes in the store.
// The file name becomes the team name, so dropping a new file in the folder adds it.
import { readdirSync } from "fs";
const NOISE = /\b(logos?|primary|alternate|alt|secondary|wordmark|helmet|athletics|university|college|ncaa|football|old|retro|\d{4}s?)\b/gi;
function teamName(file) {
  const n = file.replace(/\.[a-z0-9]+$/i, "").replace(/[_\-.]+/g, " ").replace(NOISE, " ").replace(/\s+/g, " ").trim();
  return n.replace(/\b([a-z])/g, (m) => m.toUpperCase()) || file;
}
for (const [era, label, price] of [["retro", "Retro", 300], ["2000s", "2000s", 200]]) {
  let files = []; try { files = readdirSync(`logos/${era}`).filter((f) => /\.(png|svg|webp|gif|jpe?g)$/i.test(f)); } catch {}
  for (const f of files) CATALOG[`l${era === "retro" ? "r" : "2"}_${f.replace(/\.[a-z0-9]+$/i, "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60)}`] = { k: "logo", p: price, n: teamName(f), v: `logos/${era}/${f}`, era: label };
  if (files.length) console.log(`store: ${files.length} ${label} logos`);
}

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
