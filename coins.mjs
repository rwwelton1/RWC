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
import { createRequire } from "module";
const BOWL8 = createRequire(import.meta.url)("./bowl8.js");
// which 8-Bit Bowl rules this run replays games with (v24 = kickers and punters, v23 = link chemistry, v22 = passing, pursuit and fire; older games still replay as they were)
console.log(`8-Bit Bowl rules: up to v${Math.max(0, ...Object.keys(BOWL8).filter((k) => /_V$/.test(k) && typeof BOWL8[k] === "number").map((k) => BOWL8[k])) || "19 or older"}`);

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
  welcome: 100,
  pick: 1,
  correct: 3,
  weekWin: 25,
  place: { 1: 200, 2: 100, 3: 50 },
  finished: 20,
  psPlay: 1, psWin: 2,
};

// ── the store ───────────────────────────────────────────────────────────────
export const CATALOG = {
  th_bcast07:    { k: "theme", p: 600, n: "Primetime '07", v: "bcast07", pv: { bg: "#0d0f13", card: "#1a1d23", ink: "#f5f5f5", acc: "#e1251b", f: "'Oswald',sans-serif", it: 1 }, d: "Mid-2000s sports broadcast: chrome, gloss and red lower-thirds" },
  th_scoreboard: { k: "theme", p: 500, n: "Stadium Scoreboard", v: "scoreboard", pv: { bg: "#050505", card: "#0e0e0e", ink: "#ffcf4a", acc: "#ffb000", f: "'VT323',monospace" }, d: "Amber LED lights on black" },
  th_gridiron:   { k: "theme", p: 400, n: "Gridiron", v: "gridiron", pv: { bg: "#2f7d32", card: "#ffffff", ink: "#102414", acc: "#ffd23f", f: "'Graduate',serif" }, d: "Turf, yard lines and varsity lettering" },
  th_hardwood:   { k: "theme", p: 400, n: "Hardwood", v: "hardwood", pv: { bg: "#d9a066", card: "#fffaf2", ink: "#2a1806", acc: "#ff7a1a", f: "'Bungee',sans-serif" }, d: "Court planks and basketball orange" },
  th_ballpark:   { k: "theme", p: 400, n: "Ballpark '55", v: "ballpark", pv: { bg: "#f3ead7", card: "#fffdf6", ink: "#1d2b4f", acc: "#c8102e", f: "'Yellowtail',cursive" }, d: "Vintage baseball: cream, navy and stitched script" },
  th_rink:       { k: "theme", p: 400, n: "Center Ice", v: "rink", pv: { bg: "#eef6fb", card: "#ffffff", ink: "#0b2545", acc: "#d62828", f: "'Bebas Neue',sans-serif" }, d: "Fresh ice with red and blue lines" },
  th_arcade:     { k: "theme", p: 500, n: "16-Bit Sports", v: "arcade", pv: { bg: "#0b0b2b", card: "#15154a", ink: "#f1f1ff", acc: "#ff3fa4", f: "'Press Start 2P',monospace" }, d: "Retro sports video game, pixels and all" },
  th_boxscore:   { k: "theme", p: 300, n: "Box Score", v: "boxscore", pv: { bg: "#efece4", card: "#fbfaf6", ink: "#1a1a1a", acc: "#1a1a1a", f: "Georgia,serif", it: 1 }, d: "The morning sports page in black and white" },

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

  nc_tcard: { k: "card", p: 150, n: "Rookie Card", v: "tcard", d: "Trading card frame" },
  nc_ticket: { k: "card", p: 150, n: "Ticket Stub", v: "ticket", d: "Admit one" },
  nc_yard: { k: "card", p: 200, n: "Yard Lines", v: "yard", d: "Turf with chalk lines" },
  nc_pennant: { k: "card", p: 200, n: "Pennant", v: "pennant", d: "Stadium pennant stripes" },
  nc_jersey: { k: "card", p: 250, n: "Jersey Back", v: "jersey", d: "Mesh jersey, stitched" },
  nc_patch: { k: "card", p: 250, n: "Letterman Patch", v: "patch", d: "Chenille varsity letter" },
  nc_check: { k: "card", p: 250, n: "Checkered Flag", v: "check", d: "Race day" },
  nc_locker: { k: "card", p: 300, n: "Locker Nameplate", v: "locker", d: "Brushed brass, screwed in" },
  nc_led: { k: "card", p: 350, n: "LED Board", v: "led", d: "Amber scoreboard lights" },
  nc_chyron: { k: "card", p: 400, n: "Primetime Chyron", v: "chyron", d: "'07 broadcast lower-third" },
  nc_marquee: { k: "card", p: 450, n: "Marquee Lights", v: "marquee", d: "Arena marquee bulbs" },
  nc_fire: { k: "card", p: 400, n: "Heat Check", v: "fire", d: "Can't miss" },
  nc_neon: { k: "card", p: 450, n: "Sports Bar Neon", v: "neon", d: "Buzzing neon sign" },
  nc_banner: { k: "card", p: 500, n: "Banner Night", v: "banner", d: "Hanging from the rafters" },
  nc_holo: { k: "card", p: 600, n: "Holo Rookie", v: "holo", d: "Shiny chase card" },
  nc_hof: { k: "card", p: 700, n: "Hall of Fame", v: "hof", d: "Bronze plaque" },
  nc_gold: { k: "card", p: 800, n: "Championship Gold", v: "gold", d: "Solid gold" },

  tf_broadcast: { k: "font", p: 450, n: "Primetime '07", v: "broadcast", d: "Broadcast italic caps" },
  tf_led: { k: "font", p: 400, n: "LED Board", v: "led", d: "Glowing scoreboard dots" },
  tf_varsity: { k: "font", p: 300, n: "Varsity Jersey", v: "varsity", d: "Collegiate block" },
  tf_script: { k: "font", p: 400, n: "Crimson Script", v: "script", d: "Classic athletic script" },
  tf_retro: { k: "font", p: 350, n: "Ballpark Script", v: "retro", d: "Retro baseball script" },
  tf_slab: { k: "font", p: 300, n: "Gameday Slab", v: "slab", d: "Heavy slab serif" },
  tf_western: { k: "font", p: 350, n: "Rodeo", v: "western", d: "Saloon lettering" },
  tf_gothic: { k: "font", p: 450, n: "Old English", v: "gothic", d: "Blackletter" },
  tf_stencil: { k: "font", p: 300, n: "Stencil Ops", v: "stencil", d: "Military stencil" },
  tf_marker: { k: "font", p: 250, n: "Autograph", v: "marker", d: "Signed in Sharpie" },
  tf_arcade: { k: "font", p: 250, n: "16-Bit", v: "arcade", d: "Pixel lettering" },
  tf_tall: { k: "font", p: 300, n: "Shot Clock", v: "tall", d: "Tall condensed digits" },
  tf_bebas: { k: "font", p: 250, n: "Press Box", v: "bebas", d: "Tall caps" },
  tf_bungee: { k: "font", p: 300, n: "Arena", v: "bungee", d: "Chunky block" },
  tf_surf: { k: "font", p: 300, n: "Surf Script", v: "surf", d: "Beach script" },
  tf_righteous: { k: "font", p: 300, n: "Throwback", v: "righteous", d: "'70s rounded" },
  tf_type: { k: "font", p: 250, n: "Box Score", v: "type", d: "Typewriter" },
  tf_speed: { k: "font", p: 400, n: "Speedway", v: "speed", d: "Racing stripes" },
  tf_pirate: { k: "font", p: 400, n: "Jolly Roger", v: "pirate", d: "Pirate blackletter" },
  tf_neon: { k: "font", p: 500, n: "Sports Bar", v: "neon", d: "Neon tube lines" },

  em_tiger: { k: "emoji", p: 120, v: "🐯", n: "Tiger", g: "Mascots" },
  em_bison: { k: "emoji", p: 120, v: "🦬", n: "Bison", g: "Mascots" },
  em_gator: { k: "emoji", p: 120, v: "🐊", n: "Gator", g: "Mascots" },
  em_boar: { k: "emoji", p: 100, v: "🐗", n: "Boar", g: "Mascots" },
  em_bull: { k: "emoji", p: 100, v: "🐂", n: "Bull", g: "Mascots" },
  em_horse: { k: "emoji", p: 100, v: "🐎", n: "Horse", g: "Mascots" },
  em_hornet: { k: "emoji", p: 100, v: "🐝", n: "Hornet", g: "Mascots" },
  em_duck: { k: "emoji", p: 120, v: "🦆", n: "Duck", g: "Mascots" },
  em_ram: { k: "emoji", p: 100, v: "🐏", n: "Ram", g: "Mascots" },
  em_snake: { k: "emoji", p: 100, v: "🐍", n: "Snake", g: "Mascots" },
  em_owl: { k: "emoji", p: 100, v: "🦉", n: "Owl", g: "Mascots" },
  em_paw: { k: "emoji", p: 80, v: "🐾", n: "Paw", g: "Mascots" },
  em_cat: { k: "emoji", p: 150, v: "🐆", n: "Cat", g: "Mascots" },
  em_buck: { k: "emoji", p: 120, v: "🦌", n: "Buck", g: "Mascots" },
  em_football: { k: "emoji", p: 60, v: "🏈", n: "Football", g: "Gear" },
  em_baseball: { k: "emoji", p: 60, v: "⚾", n: "Baseball", g: "Gear" },
  em_hoops: { k: "emoji", p: 60, v: "🏀", n: "Hoops", g: "Gear" },
  em_hockey: { k: "emoji", p: 60, v: "🏒", n: "Hockey", g: "Gear" },
  em_golf: { k: "emoji", p: 60, v: "⛳", n: "Golf", g: "Gear" },
  em_tennis: { k: "emoji", p: 60, v: "🎾", n: "Tennis", g: "Gear" },
  em_volley: { k: "emoji", p: 60, v: "🏐", n: "Volley", g: "Gear" },
  em_boxing: { k: "emoji", p: 80, v: "🥊", n: "Boxing", g: "Gear" },
  em_cap: { k: "emoji", p: 80, v: "🧢", n: "Cap", g: "Gear" },
  em_stadium: { k: "emoji", p: 150, v: "🏟️", n: "Stadium", g: "Gear" },
  em_megaphone: { k: "emoji", p: 100, v: "📣", n: "Megaphone", g: "Gear" },
  em_goal: { k: "emoji", p: 80, v: "🥅", n: "Goal", g: "Gear" },
  em_cold: { k: "emoji", p: 150, v: "🥶", n: "Cold", g: "Hype" },
  em_flex: { k: "emoji", p: 120, v: "💪", n: "Flex", g: "Hype" },
  em_steam: { k: "emoji", p: 150, v: "😤", n: "Steam", g: "Hype" },
  em_salute: { k: "emoji", p: 150, v: "🫡", n: "Salute", g: "Hype" },
  em_money: { k: "emoji", p: 200, v: "🤑", n: "Money", g: "Hype" },
  em_sweep: { k: "emoji", p: 200, v: "🧹", n: "Sweep", g: "Hype" },
  em_hundred: { k: "emoji", p: 150, v: "💯", n: "Hundred", g: "Hype" },
  em_goallight: { k: "emoji", p: 200, v: "🚨", n: "Goallight", g: "Hype" },
  em_devil: { k: "emoji", p: 200, v: "😈", n: "Devil", g: "Hype" },
  em_shush: { k: "emoji", p: 250, v: "🤫", n: "Shush", g: "Hype" },
  em_raise: { k: "emoji", p: 120, v: "🙌", n: "Raise", g: "Hype" },
  em_goat: { k: "emoji", p: 500, v: "🐐", n: "Goat", g: "Legends" },
  em_ring: { k: "emoji", p: 600, v: "💍", n: "Ring", g: "Legends" },
  em_gold: { k: "emoji", p: 400, v: "🥇", n: "Gold", g: "Legends" },
  em_gorilla: { k: "emoji", p: 350, v: "🦍", n: "Gorilla", g: "Legends" },
  em_wizard: { k: "emoji", p: 750, v: "🧙", n: "Wizard", g: "Legends" },
  em_medal: { k: "emoji", p: 300, v: "🏅", n: "Medal", g: "Legends" },
  em_decorated: { k: "emoji", p: 400, v: "🎖️", n: "Decorated", g: "Legends" },
  em_bag: { k: "emoji", p: 500, v: "💰", n: "Bag", g: "Legends" },
};

// Retro and 2000s logos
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
const LED = {}, ADD = {};
async function ledgerOf(uid) { if (!(uid in LED)) LED[uid] = (await val(`coins/${uid}/led`)) || {}; return LED[uid]; }
async function pay(uid, key, total, why) {
  if (!uid || !(total > 0)) return;
  const L = await ledgerOf(uid), k = safe(key), had = Number(L[k]) || 0;
  if (total <= had) return;
  L[k] = total; (ADD[uid] ||= []).push({ k, n: total - had, why });
}

// ── 8-Bit Bowl packs ─────────────────────────────────────────────────────────
const B8_START = Date.parse("2026-12-08T00:00:00Z");
const B8LED = {}, B8ADD = {};
// Gift packs (pick'em weeks, pool finishes, Prophescore) are also logged under coins/<uid>/b8gift, which a start-over
// doesn't clear, so a reset loses the gift packs already given and they are not handed out again.
const GIFT = /^(wk~|wk5~|ww~|pool~|ps~)/, B8GIFT = {}, B8GADD = {};
async function b8gift(uid) { if (!(uid in B8GIFT)) B8GIFT[uid] = (await val(`coins/${uid}/b8gift`)) || {}; return B8GIFT[uid]; }
async function b8led(uid) { if (!(uid in B8LED)) B8LED[uid] = (await val(`bowl8/${uid}/led`)) || {}; return B8LED[uid]; }
async function ownedCards(uid) {
  const packs = (await val(`bowl8/${uid}/packs`)) || {}, stock = (await val(`bowl8/${uid}/stock`)) || {}, sold = (await val(`bowl8/${uid}/sold`)) || {}, feed = (await val(`bowl8/${uid}/feed`)) || {}, out = [];
  Object.values(packs).forEach((p) => { if (p && p.open) Object.values(p.cards || {}).forEach((c) => { if (c && !sold[c.id] && !feed[c.id]) out.push(c); }); });
  Object.values(stock).forEach((sh) => Object.values(sh || {}).forEach((p) => { if (p && p.own && p.open) Object.values(p.cards || {}).forEach((c) => { if (c && !sold[c.id] && !feed[c.id]) out.push(c); }); }));
  return out;
}
const coreOf = (c) => c ? [c.id, c.pos, c.r, c.ovr, JSON.stringify(c.at), c.lg || ""].join("|") : "";
const TRUST_PACKS = true;
const B8_FOLD = "on";          // lean save (Dec 28, 2026): "dry" only logs what folding old packs into packs/inv would remove; "on" backs up and folds; "off" skips
const B8_LADDER_FIX = true;    // see ladder(): trained or crafted cards no longer break older games
function checkRolled(got, want, ownList) {
  if (TRUST_PACKS) return null;
  const ids = Object.keys(want).sort(), ownKeys = new Set((ownList || []).filter((c) => !(c.id in want)).map((c) => `${c.tm}|${c.n}|${c.pos}`));
  if (JSON.stringify(Object.keys(got || {}).sort()) !== JSON.stringify(ids)) return { cards: want };
  const fix = {}; let bad = false;
  for (const id of ids) {
    const g = got[id], w = want[id];
    if (coreOf(g) !== coreOf(w)) return { cards: want };
    if (!w.lg && (g.n !== w.n || g.tm !== w.tm) && !ownKeys.has(`${g.tm}|${g.n}|${g.pos}`)) { fix[id] = w; bad = true; }
  }
  return bad ? { fix } : null;
}
async function checkDrop(uid, dk, cpuId, gid, got) {
  if (TRUST_PACKS) return;
  const opts = BOWL8.teamDrops(cpuId, `${uid}~drop~${gid}`);
  const ok = got.length === 1 && opts.some((w) => coreOf(got[0]) === coreOf(w) && got[0].n === w.n && got[0].tm === w.tm);
  if (!ok && opts[0] && !DRY) await db.ref(`bowl8/${uid}/packs/${dk}`).update({ tier: "drop", cards: { [opts[0].id]: opts[0] } });
}
async function grantPack(uid, key, tier, why) {
  if (!uid || !BOWL8.PACKS[tier]) return;
  const L = await b8led(uid), k = safe(key), gift = GIFT.test(k), G = gift ? await b8gift(uid) : null;
  if (gift && G[k]) return;
  if (L[k]) { if (gift) { G[k] = L[k]; (B8GADD[uid] ||= {})[k] = L[k]; } return; }   // given before this log existed: log it now
  L[k] = NOW; if (gift) { G[k] = NOW; (B8GADD[uid] ||= {})[k] = NOW; } (B8ADD[uid] ||= []).push({ k, tier, why });
}

// ── weekly pools ─────────────────────────────────────────────────────────────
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
    const lastTs = Math.max(...ids.map((id) => Number(gs[id].kickoffTs) || 0));
    const picks = (await val(`${base}/picks/${w}`)) || {}, label = (labels || {})[w] || w, pts = {};
    for (const uid of players) {
      const mine = picks[uid] || {}; let n = 0, s = 0;
      graded.forEach((id) => {
        const p = mine[id], r = res[id]; if (!done(p, cfg)) return; n += PAY.pick;
        const c = cfg.conf ? Number(p.conf) || 0 : 1;
        if (r === "push") { n += 1; s += c / 2; }
        else if (p.side === r) { n += PAY.correct; s += c; }
      });
      pts[uid] = s;
      await pay(uid, `wk~${gid}~${pid}~${tag}~${w}`, n, `${gname}: ${label} picks`);
      const right = graded.filter((id) => done(mine[id], cfg) && mine[id].side === res[id]).length;
      if (n > 0 && ids.every((id) => res[id]) && lastTs >= B8_START) {
        await grantPack(uid, `wk~${gid}~${pid}~${tag}~${w}`, "bronze", `${gname}: played ${label}`);
        for (let i = 1; i <= Math.floor(right / 5); i++) await grantPack(uid, `wk5~${gid}~${pid}~${tag}~${w}~${i}`, "bronze", `${gname}: ${i * 5} right in ${label}`);
      }
    }
    const ts = ids.map((id) => Number(gs[id].kickoffTs) || 0), last = Math.max(...ts);
    const final = ids.every((id) => res[id]) || ((locked || {})[w] && NOW > last + D);
    if (final && cfg.unit !== "bowl") {
      const best = Math.max(0, ...Object.values(pts));
      if (best > 0) for (const uid of players) if (pts[uid] === best) {
        await pay(uid, `ww~${gid}~${pid}~${tag}~${w}`, PAY.weekWin, `${gname}: won ${label}`);
        if (last >= B8_START) await grantPack(uid, `ww~${gid}~${pid}~${tag}~${w}`, "silver", `${gname}: won ${label}`);
      }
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
    if (pl === 1) await grantPack(uid, `pool~${gid}~${pid}~${id}`, players.length >= 6 ? "elite" : "gold", `${gname}: won ${poolName}`);
    else if (pl <= 3) await grantPack(uid, `pool~${gid}~${pid}~${id}`, "silver", `${gname}: ${pl === 2 ? "2nd" : "3rd"} in ${poolName}`);
    await pay(uid, `pool~${gid}~${pid}~${id}`, PAY.place[pl] || PAY.finished, pl <= 3 ? `${gname}: ${["", "won", "2nd in", "3rd in"][pl]} ${poolName}` : `${gname}: finished ${poolName}`);
  }
}

// ── Prophescore ─────────────────────────────────────────────────────────────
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
          let n = 0, wins = 0, newest = 0;
          for (const [gid, p] of Object.entries(P || {})) {
            const r = R[gid]; if (!p || !r || r.as == null) continue;
            const g = grade(m, p, Number(r.as), Number(r.hs)); if (!g) continue;
            n += PAY.psPlay + (g === "W" ? PAY.psWin : 0); if (g === "W") wins++;
            newest = Math.max(newest, Number(p.at) || 0);
          }
          if (wins >= 3 && newest >= B8_START) await grantPack(uid, `ps~${sp}~${y}~${slate}`, "bronze", `Prophescore: ${wins} winners`);
          await pay(uid, `ps~${sp}~${y}~${slate}`, n, `Prophescore ${sp.toUpperCase()} plays`);
        }
      }
    }
  }
}

// ── run ─────────────────────────────────────────────────────────────────────
const items = {}; for (const [id, it] of Object.entries(CATALOG)) items[id] = it;
if (!DRY) await db.ref("store/items").set(items);
const packPrices = {}; for (const [t, P] of Object.entries(BOWL8.PACKS)) if (P.price) packPrices[t] = { p: P.price, n: P.n };
if (!DRY) await db.ref("store/packs").set(packPrices);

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

// ── 8-Bit Bowl ───────────────────────────────────────────────────────────────
let packsOut0 = 0;
const b8users = await keys("bowl8");
if (!DRY) { const rw = {}; BOWL8.CPU.forEach((t, i) => { rw[t.id] = BOWL8.ladderReward(i).coins; }); await db.ref("b8cfg").set({ rw, rep: BOWL8.REPEAT_WIN }); }
const INST = {}, OWNK = {}, PREF = {}, LINK = {};
for (const uid of b8users) {
  try {
    {
      const inst = (await val(`coins/${uid}/inst`)) || {}, ks = Object.keys(inst);
      if (ks.length) INST[uid] = { ks, sum: ks.reduce((t, k) => t + (Number(inst[k] && inst[k].n) || 0), 0) };
    }
    {
      const L = await b8led(uid), sp = await val(`bowl8/${uid}/packs/starter`), want = {}, rn = Number(await val(`coins/${uid}/resets`)) || 0;
      BOWL8.rollPack("starter", `${uid}~starter${rn ? "~" + rn : ""}`).forEach((x) => { want[x.id] = x; });
      const core = (c) => c ? [c.id, c.pos, c.r, c.ovr, JSON.stringify(c.at)].join("|") : "";
      const same = sp && sp.tier === "starter" && JSON.stringify(Object.keys(sp.cards || {}).sort().map((k) => core(sp.cards[k]))) === JSON.stringify(Object.keys(want).sort().map((k) => core(want[k])));
      const up = {};
      if (!TRUST_PACKS && sp && !same) { up["packs/starter/tier"] = "starter"; up["packs/starter/cards"] = want; }
      if (sp && (Number(sp.r) || 0) !== rn) { if (rn) up["packs/starter/r"] = rn; else up["packs/starter/r"] = null; }
      if (!sp && !L.starter) up["packs/starter"] = Object.assign({ tier: "starter", why: "Your starter squad", t: NOW, open: true, cards: want }, rn ? { r: rn } : {});
      if (!L.starter) { up["led/starter"] = NOW; L.starter = NOW; }
      if (Object.keys(up).length) { if (!sp) packsOut0++; if (!DRY) await db.ref(`bowl8/${uid}`).update(up); else console.log("[dry] starter", uid, Object.keys(up)); }
    }

    const stock = (await val(`bowl8/${uid}/stock`)) || {}, up = {}, L0 = await b8led(uid);
    {
      const allP = (await val(`bowl8/${uid}/packs`)) || {}, ren = {};
      const fix = (base, cards) => {
        for (const [cid, c] of Object.entries(cards || {})) {
          if (!c) continue;
          if (BOWL8.REAL && !c.tm) {
            const was = { n: c.n, num: c.num ?? null, home: c.home ?? "", arch: c.arch, look: c.look || null }, nc = BOWL8.realize(JSON.parse(JSON.stringify(c)), cid);
            if (nc.tm) ren[`${base}/${cid}`] = Object.assign({}, nc, { was });
          } else if (!BOWL8.REAL && c.was) ren[`${base}/${cid}`] = BOWL8.unrealize(JSON.parse(JSON.stringify(c)));
        }
      };
      for (const [pid, pk] of Object.entries(allP)) if (pk) fix(`packs/${pid}/cards`, pk.cards);
      for (const tier of Object.keys(stock)) for (const [pid, pk] of Object.entries(stock[tier] || {})) if (pk) fix(`stock/${tier}/${pid}/cards`, pk.cards);
      if (Object.keys(ren).length) { if (DRY) console.log(`[dry] ${uid} rename ${Object.keys(ren).length} cards`); else await db.ref(`bowl8/${uid}`).update(ren); }
    }

    const ownNow = await ownedCards(uid); OWNK[uid] = ownNow; PREF[uid] = BOWL8.preferOf(ownNow);
    if (BOWL8.linkOf) { const tm = (await val(`bowl8/${uid}/team`)) || {}, byId = {}; ownNow.forEach((c) => { byId[c.id] = c; }); LINK[uid] = BOWL8.linkOf([].concat(tm.off || [], tm.def || []).map((id) => byId[id]).filter(Boolean)); }
    const prefer = PREF[uid], ownKeys = OWNK[uid];   // gift packs (B8ADD) lean toward the lineup like shop packs (LINK, Dec 27, 2026)
    for (const tier of Object.keys(packPrices)) {
      // shelf packs stocked before the lean (no lk mark) are swapped out once for leaning ones (Ryan, Dec 27, 2026)
      for (const [k, p] of Object.entries(stock[tier] || {})) if (p && !p.own && !p.lk && !/^buy/.test(k)) up[`stock/${tier}/${k}`] = null;
      const shelf = Object.values(stock[tier] || {}).filter((p) => p && !p.own && p.lk);
      for (let i = shelf.length; i < 3; i++) {
        const pid = `${tier}${NOW.toString(36)}${Math.random().toString(36).slice(2, 7)}`, cards = {};
        BOWL8.rollPack(tier, `${uid}~${pid}~${i}`, prefer, undefined, undefined, undefined, LINK[uid]).forEach((c) => { cards[c.id] = c; });   // shelf packs lean toward the lineup too (the page can't rewrite them)
        up[`stock/${tier}/${pid}${i}`] = { tier, t: NOW, lk: 1, cards };
      }
    }

    for (const tier of Object.keys(stock)) for (const [pid, p] of Object.entries(stock[tier] || {})) {
      const m = /^buy(\d+)$/.exec(pid); if (!m || !p || TRUST_PACKS) continue;
      const lk = safe(`stock~${tier}~${pid}`); if (L0[lk]) continue;
      let want = {}; BOWL8.rollPack(tier, `${uid}~buy~${tier}~${m[1]}`).forEach((x) => { want[x.id] = x; });
      let ck = checkRolled(p.cards, want, ownKeys);
      for (const ov of [2, true]) {
        if (!ck || !ck.cards) break;
        const w1 = {}; BOWL8.rollPack(tier, `${uid}~buy~${tier}~${m[1]}`, null, ov).forEach((x) => { w1[x.id] = x; });
        const c1 = checkRolled(p.cards, w1, ownKeys); if (!c1 || !c1.cards) { want = w1; ck = c1; }
      }
      if (p.tier !== tier || (ck && ck.cards)) { up[`stock/${tier}/${pid}/cards`] = want; up[`stock/${tier}/${pid}/tier`] = tier; }
      else if (ck && ck.fix) for (const [id, w] of Object.entries(ck.fix)) up[`stock/${tier}/${pid}/cards/${id}`] = w;
      up[`led/${lk}`] = NOW; L0[lk] = NOW;
    }
    if (!DRY && Object.keys(up).length) await db.ref(`bowl8/${uid}`).update(up);
    await ladder(uid, stock, B8_LADDER_FIX ? "fix" : "old").catch((e) => console.warn("ladder", uid, e.message, (String(e.stack || "").split("\n")[1] || "").trim()));
    if (!B8_LADDER_FIX) await ladder(uid, stock, "preview").catch((e2) => console.warn("ladder preview", uid, e2.message));   // read-only: what the fix would add

    {
      const packs = (await val(`bowl8/${uid}/packs`)) || {}, feed = (await val(`bowl8/${uid}/feed`)) || {}, Lc = await b8led(uid), own = {}, fix = {};
      Object.entries(packs).forEach(([pid, p]) => { if (p && !pid.startsWith("craft~")) Object.values(p.cards || {}).forEach((c) => { own[c.id] = c; }); });
      Object.values(stock).forEach((sh) => Object.values(sh || {}).forEach((p) => { if (p && p.own) Object.values(p.cards || {}).forEach((c) => { own[c.id] = c; }); }));
      const crafts = Object.entries(packs).filter(([pid, p]) => pid.startsWith("craft~") && p).sort((x, y) => (x[1].t || 0) - (y[1].t || 0));
      for (const [pid, p] of crafts) {
        const id = pid.slice(6), card = (p.cards || {})[id];
        if (Lc[safe(pid)]) { if (card) own[id] = card; continue; }
        const a = own[p.fa], b = own[p.fb], want = a && b ? BOWL8.craft(a, b) : null, tag = `cr~${id}`;
        const core = (c) => c ? [c.id, c.pos, c.r, c.ovr, JSON.stringify(c.at), c.n].join("|") : "";
        if (TRUST_PACKS) {
          if (card) { own[id] = card; fix[`led/${safe(pid)}`] = NOW; }
          else console.warn(`craft ${uid} ${pid} is incomplete; preserved for review`);
        } else if (want && want.id === id && feed[p.fa] === tag && feed[p.fb] === tag && core(want) === core(card)) {
          own[id] = card; fix[`led/${safe(pid)}`] = NOW;
        } else {
          console.warn(`craft ${uid} ${pid} could not be verified; preserved for review`);
        }
      }
      if (Object.keys(fix).length) { if (DRY) console.log(`[dry] ${uid} crafts`, Object.keys(fix)); else await db.ref(`bowl8/${uid}`).update(fix); }
    }

    const sold = (await val(`bowl8/${uid}/sold`)) || {};
    if (Object.keys(sold).length) {
      const packs = (await val(`bowl8/${uid}/packs`)) || {}, own = {};
      Object.values(packs).forEach((p) => Object.values((p && p.cards) || {}).forEach((c) => { own[c.id] = c; }));
      Object.values(stock).forEach((sh) => Object.values(sh || {}).forEach((p) => { if (p && p.own) Object.values(p.cards || {}).forEach((c) => { own[c.id] = c; }); }));
      const fedAway = (await val(`bowl8/${uid}/feed`)) || {};
      const freeSquad = new Set(packs.starter && packs.starter.r ? Object.keys(packs.starter.cards || {}) : []);
      for (const cid of Object.keys(sold)) {
        const c = own[cid]; if (c && !fedAway[cid] && !freeSquad.has(cid)) await pay(uid, `sell~${cid}`, BOWL8.sellValue(c), `Sold ${c.n} (${c.pos})`);
      }
    }
  } catch (e) { console.warn("bowl8", uid, e.message); }
}

// ── 8-Bit Bowl ladder ────────────────────────────────────────────────────────
// mode "old": as before. "fix": a card trained or crafted away after a game still counts for that game, a replay that
// throws defers only that game, and a game is also tried without later training. "preview": the "fix" rules, reading only,
// logging what the fix would pay. B8_LADDER_FIX (set near TRUST_PACKS) switches "fix" on; until then a ladder that
// throws, or defers a game, gets a preview.
async function ladder(uid, stock, mode = "old") {
  const PV = mode === "preview", FIX = mode !== "old", pv = { coins: 0, packs: 0, lines: [], deferred: 0, games: 0 };
  const games = (await val(`bowl8/${uid}/games`)) || {}, packs = (await val(`bowl8/${uid}/packs`)) || {};
  const early = Object.keys(packs).filter((k) => k.startsWith("ladder~"));
  if (!Object.keys(games).length && !early.length) return;
  const L = PV ? JSON.parse(JSON.stringify(await b8led(uid))) : await b8led(uid), feed = (await val(`bowl8/${uid}/feed`)) || {}, own = {};
  const CL = PV ? JSON.parse(JSON.stringify(await ledgerOf(uid))) : null;
  const PAY = PV ? async (u, key, total, why) => { const k2 = safe(key), had = Number(CL[k2]) || 0; if (total > had) { CL[k2] = total; pv.coins += total - had; pv.lines.push(`${why} +${total - had}`); } } : pay;
  const GRANT = PV ? async (u, key, tier, why) => { const k2 = safe(key); if (!L[k2]) { L[k2] = NOW; pv.packs++; pv.lines.push(`${tier} pack (${why})`); } } : grantPack;
  const packT = {};   // when each card's pack arrived: a card can't have been fed before it was owned
  Object.values(packs).forEach((p) => Object.values((p && p.cards) || {}).forEach((x) => { if (x) { own[x.id] = x; packT[x.id] = Number(x.pt) || Number(p.t) || 0; } }));   // pt: when a card folded into packs/inv first arrived
  Object.values(stock || {}).forEach((sh) => Object.values(sh || {}).forEach((p) => { if (p && p.own) Object.values(p.cards || {}).forEach((x) => { own[x.id] = x; packT[x.id] = typeof p.own === "number" ? p.own : Number(p.t) || 0; }); }));
  const okG = new Set(), plus = BOWL8.trained(feed), ver = {}, day = new Date(NOW).toISOString().slice(0, 10);
  let FM = null;   // v50: the game's formations decide which position each spot takes
  const slotsOf = (side) => (FM && FM[side] && BOWL8.formSlots ? BOWL8.formSlots(side, FM[side]) : BOWL8.SLOTS[side]);
  const pick = (ids, side, pl) => String(ids || "").split(",").map((id, i) => { const x = own[id]; return x && (FIX || !feed[id]) && x.pos === slotsOf(side)[i] ? BOWL8.boosted(x, Math.min(BOWL8.TRAIN_MAX || 5, (Number(x.tn) || 0) + (Number(pl ? pl(id) : plus[id]) || 0))) : null; });   // tn: training kept on a folded card

  for (const [gid, gm] of Object.entries(games).sort((a, b) => (a[1].t || 0) - (b[1].t || 0))) {
    const k = safe(`g~${gid}`); if (L[k]) continue;
    const idx = BOWL8.CPU.findIndex((t) => t.id === gm.cpu);
    if (idx < 0 || !gm.seed || !(gm.calls || gm.log)) {
      console.warn(`8-Bit Bowl ${uid}/${gid}: incomplete game data; deferred`);
      continue;
    }
    const AS = BOWL8.CPU[idx].as;
    const won = (tid) => L[safe(`beat~${tid}`)] || (FIX && (packs[`ladder~${tid}`] || L[safe(`ladder~${tid}`)]));   // fix: the week's reward pack shows the page saw that win
    if (AS ? !won(BOWL8.CPU[AS.gate].id) && !L[safe(`beat~${gm.cpu}`)] : idx > 0 && !won(BOWL8.CPU[idx - 1].id) && !L[safe(`beat~${gm.cpu}`)]) continue;
    FM = BOWL8.COACH_V && gm.v >= BOWL8.COACH_V ? { off: gm.fo || "pro", def: gm.fd || "base" } : null;
    const run1 = (pl) => { const me = { n: "me", kit: gm.kit || 0, fo: FM ? FM.off : undefined, fd: FM ? FM.def : undefined, off: pick(gm.off, "off", pl), def: pick(gm.def, "def", pl), st: gm.st && BOWL8.SLOTS.st ? pick(gm.st, "st", pl) : null };
      return gm.v >= 2 ? BOWL8.replayArcade(gm.seed, me, BOWL8.cpuTeam(idx), gm.log || "", gm.v) : BOWL8.replay(gm.seed, me, BOWL8.cpuTeam(idx), String(gm.calls).split(",")); };
    const same = (g2) => g2 && g2.over && g2.score.me === gm.me && g2.score.cpu === gm.them;
    let g = null;
    if (!FIX) g = run1(false);
    else {
      // a card trained after the game played at a lower rating then, and the rating changes how the logged plays come out.
      // Try today's training, then none, then each level it could have had that day (only feeds of cards owned by then count).
      const tries = [null, () => 0], ids = [gm.off, gm.def, gm.st].join(",").split(",").filter((id) => id && plus[id]);
      const ub = {}; ids.forEach((id) => { ub[id] = Math.min(plus[id], Object.keys(feed).filter((f) => feed[f] === id && !(packT[f] > (Number(gm.t) || Infinity))).length); });
      let combos = [{}]; for (const id of ids) { const nx = []; for (const c of combos) for (let k = ub[id]; k >= 0; k--) nx.push(Object.assign({}, c, { [id]: k })); combos = nx; if (combos.length > 3000) break; }
      if (combos.length <= 3000) combos.forEach((c) => tries.push((id) => (id in c ? c[id] : plus[id] || 0)));
      for (const t of tries) { try { g = run1(t); } catch (e) { g = null; } if (same(g)) break; }
    }
    if (PV) pv.games++;

    if (!g || !g.over || g.score.me !== gm.me || g.score.cpu !== gm.them) {
      console.warn(`8-Bit Bowl ${uid}/${gid}: replay inconclusive (v${gm.v || 1}, saved ${gm.me}-${gm.them}, replayed ${g && g.score ? g.score.me + "-" + g.score.cpu : "none"}); deferred without clawback`);
      if (PV) pv.deferred++;
      if (FIX && !PV) {   // which lineup cards the job couldn't match, so the next fix is aimed (read-only)
        const why = [];
        for (const side of ["off", "def", "st"]) String(gm[side] || "").split(",").forEach((id, i) => { if (side === "st" && !(gm.st && BOWL8.SLOTS.st)) return; const x = own[id], slot = (slotsOf(side) || [])[i];
          if (!id) why.push(`${side}${i} ${slot}: empty`); else if (!x) why.push(`${side}${i} ${slot}: card ${id} not owned`); else if (x.pos !== slot) why.push(`${side}${i} ${slot}: ${x.n} is ${x.pos}`); });
        console.warn(`8-Bit Bowl ${uid}/${gid}: lineup check ${why.length ? why.join("; ") : "all cards found"}; log ${String(gm.log || "").split(";").length} entries, starts ${String(gm.log || "").split(";").slice(0, 3).join(";").slice(0, 80)}`);
        try {   // which part of the game differs: replay it a few other ways and say which, if any, gives the saved score (read-only)
          const alt = [], me0 = () => ({ n: "me", kit: gm.kit || 0, off: pick(gm.off, "off"), def: pick(gm.def, "def"), st: gm.st && BOWL8.SLOTS.st ? pick(gm.st, "st") : null }), lg = String(gm.log || "");
          const tryV = (name, v, log, fo, fd) => { const prevFM = FM; FM = fo ? { off: fo, def: fd } : FM; try { const m = Object.assign(me0(), fo ? { fo, fd } : { fo: prevFM ? prevFM.off : undefined, fd: prevFM ? prevFM.def : undefined }); const g3 = BOWL8.replayArcade(gm.seed, m, BOWL8.cpuTeam(idx), log, v); alt.push(`${name} ${g3.score.me}-${g3.score.cpu}${same(g3) ? " MATCH" : ""}`); } catch (e) { alt.push(`${name} error`); } FM = prevFM; };
          tryV("noD", gm.v, lg.split(";").filter((e) => !/^D[bzp]$/.test(e)).join(";"));
          for (let dv = 1; dv <= 3; dv++) tryV(`v${gm.v - dv}`, gm.v - dv, lg);
          if (BOWL8.FORMS) for (const fo of Object.keys(BOWL8.FORMS.off)) for (const fd of Object.keys(BOWL8.FORMS.def)) if (fo !== (FM && FM.off) || fd !== (FM && FM.def)) tryV(`${fo}/${fd}`, gm.v, lg, fo, fd);
          console.warn(`8-Bit Bowl ${uid}/${gid}: other replays ${alt.join(", ")}`);
        } catch (e) { console.warn(`8-Bit Bowl ${uid}/${gid}: other replays failed ${e.message}`); }
      }
      continue;
    }

    L[k] = NOW; if (!PV) (B8ADD[uid] ||= []);
    if (g.score.me <= g.score.cpu) continue;
    const T = BOWL8.CPU[idx], bk = safe(`beat~${T.id}`);
    if (!L[bk]) {
      L[bk] = NOW; const rw = BOWL8.ladderReward(idx), ek = `ladder~${T.id}`;
      if (packs[ek]) {
        let want = {}; BOWL8.rollPack(rw.pack, `${uid}~${ek}`).forEach((x) => { want[x.id] = x; });
        let ck = checkRolled(packs[ek].cards, want, OWNK[uid] || []);
        for (const ov of [2, true]) {
          if (!ck || !ck.cards) break;
          const w1 = {}; BOWL8.rollPack(rw.pack, `${uid}~${ek}`, null, ov).forEach((x) => { w1[x.id] = x; });
          const c1 = checkRolled(packs[ek].cards, w1, OWNK[uid] || []);
          if (!c1 || !c1.cards) { want = w1; ck = c1; }
        }
        if (!TRUST_PACKS && !DRY && (packs[ek].tier !== rw.pack || (ck && ck.cards))) await db.ref(`bowl8/${uid}/packs/${ek}`).update({ tier: rw.pack, cards: want });
        else if (!TRUST_PACKS && !DRY && ck && ck.fix) {
          const u2 = {}; for (const [id, w] of Object.entries(ck.fix)) u2[`cards/${id}`] = w;
          await db.ref(`bowl8/${uid}/packs/${ek}`).update(u2);
        }
        L[safe(ek)] = NOW;
      } else await GRANT(uid, ek, rw.pack, `Beat ${T.n}`);
      await PAY(uid, ek, rw.coins, `8-Bit Bowl: beat ${T.n}`);
    } else {
      const dk = safe(`rep~${day}`), n = Number(L[dk + "_n"]) || 0;
      if (n < BOWL8.REPEAT_PER_DAY) { L[dk + "_n"] = n + 1; await PAY(uid, `rep~${gid}`, BOWL8.REPEAT_WIN, `8-Bit Bowl: beat ${T.n} again`); }
      // after All-Stars III, the first repeat win each day also earns a Gold pack (Dec 27, 2026)
      const ag = BOWL8.repeatGoldAfter && BOWL8.repeatGoldAfter(), gk = `repg~${day}`;
      if (ag && L[safe(`beat~${ag}`)] && !L[safe(gk)]) await GRANT(uid, gk, BOWL8.REPEAT_GOLD_TIER, `Beat ${T.n} again (daily Gold pack)`);
    }
    ver[T.id] = true; okG.add(gid); L[safe(`ok~${gid}`)] = NOW;
    {
      const dk = `drop~${gid}`, pk = packs[dk];
      if (pk && !L[safe(dk)]) {
        const dn = safe(`drops~${day}`), n = Number(L[dn]) || 0;
        if (!TRUST_PACKS && n >= BOWL8.DROPS_PER_DAY) { if (!DRY) await db.ref(`bowl8/${uid}/packs/${dk}`).set(null); }
        else { L[dn] = n + 1; L[safe(dk)] = NOW; const got = Object.values(pk.cards || {}); await checkDrop(uid, dk, T.id, gid, got); }
      }
    }
  }
  if (PV) { if (pv.coins || pv.packs || pv.deferred) console.log(`8-Bit Bowl back-pay preview ${uid}: ${pv.games} games replayed, ${pv.deferred} deferred, would pay ${pv.coins} Scoins and ${pv.packs} packs${pv.lines.length ? ": " + pv.lines.join(" | ") : ""}`); return; }

  const wins = (await val(`coins/${uid}/wins`)) || {};
  for (const [gid] of Object.entries(wins)) {
    if (okG.has(gid) || L[safe(`ok~${gid}`)]) {
      if (!DRY) await db.ref(`coins/${uid}/wins/${gid}`).set(null);
    } else if (games[gid]) {
      console.warn(`8-Bit Bowl ${uid}/${gid}: win not verified; reward preserved for review`);
    }
  }

  for (const dk of Object.keys(packs).filter((k) => k.startsWith("drop~"))) {
    const gid = dk.slice(5); if (L[safe(dk)]) continue;
    if (L[safe(`ok~${gid}`)] && games[gid] && !okG.has(gid)) {
      const dn = safe(`drops~${day}`), n = Number(L[dn]) || 0;
      if (!TRUST_PACKS && n >= BOWL8.DROPS_PER_DAY) { if (!DRY) await db.ref(`bowl8/${uid}/packs/${dk}`).set(null); }
      else { L[dn] = n + 1; L[safe(dk)] = NOW; await checkDrop(uid, dk, games[gid].cpu, gid, Object.values(packs[dk].cards || {})); }
      continue;
    }
    if (!TRUST_PACKS && ((L[safe(`g~${gid}`)] && !L[safe(`ok~${gid}`)]) || !games[gid])) {
      if (DRY) console.log(`[dry] ${uid} remove ${dk}`);
      else await db.ref(`bowl8/${uid}/packs/${dk}`).set(null);
    }
  }

  for (const ek of early) {
    const tid = ek.slice(7);
    if (!TRUST_PACKS && !L[safe(`beat~${tid}`)]) {
      if (DRY) console.log(`[dry] ${uid} remove unearned ${ek}`);
      else await db.ref(`bowl8/${uid}/packs/${ek}`).set(null);
    }
  }
  if (!DRY) {
    const up = {};
    for (const kk of Object.keys(L)) if (/^(g~|beat~|rep~|ladder~|ok~|drop)/.test(kk)) up[`led/${kk}`] = L[kk];
    Object.keys(ver).forEach((t) => { up[`ver/${t}`] = true; });
    if (Object.keys(up).length) await db.ref(`bowl8/${uid}`).update(up);
  }
}

let packsOut = packsOut0;
for (const [uid, list] of Object.entries(B8ADD)) {
  const up = {};
  for (const x of list) {
    const pid = `${x.tier}${NOW.toString(36)}${Math.random().toString(36).slice(2, 7)}`, cards = {};
    BOWL8.rollPack(x.tier, `${uid}~${x.k}~${pid}`, PREF[uid], undefined, undefined, undefined, LINK[uid]).forEach((c) => { cards[c.id] = c; });
    up[`packs/${pid}`] = { tier: x.tier, why: x.why, t: NOW, cards }; up[`led/${x.k}`] = NOW; packsOut++;
  }
  if (DRY) { console.log(`[dry] ${uid} packs:`, list.map((x) => x.tier + " (" + x.why + ")").join(", ")); continue; }
  await db.ref(`bowl8/${uid}`).update(up);
}
for (const [uid, g] of Object.entries(B8GADD)) {
  const up = {}; for (const [k, t] of Object.entries(g)) up[`b8gift/${k}`] = t;
  if (DRY) { console.log(`[dry] ${uid} gift log:`, Object.keys(up).length); continue; }
  await db.ref(`coins/${uid}`).update(up);
}
console.log(`8-Bit Bowl: ${packsOut} packs handed out`);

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
  const log = await keys(`coins/${uid}/log`);
  if (log.length > 40) {
    const del = {}; log.sort().slice(0, log.length - 40).forEach((k) => { del[k] = null; });
    await db.ref(`coins/${uid}/log`).update(del);
  }
}
console.log(`coins: ${paid} paid to ${people} players`);

for (const [uid, x] of Object.entries(INST)) {
  if (DRY) { console.log(`[dry] ${uid} true-up ${x.ks.length} live entries (${x.sum})`); continue; }
  await db.ref(`coins/${uid}/done`).transaction((cur) => (Number(cur) || 0) + x.sum);
  const del = {}; x.ks.forEach((k) => { del[`inst/${k}`] = null; });
  await db.ref(`coins/${uid}`).update(del);
}
console.log(`live Scoins trued up for ${Object.keys(INST).length} players`);

// ── 8-Bit Bowl lean save (bowl8.js foldSave): old opened packs fold into packs/inv, which holds only the cards still owned.
// "on" first copies the player's whole bowl8 save to b8bak/<uid>/<day> (only this job can read or write there).
if (B8_FOLD !== "off" && BOWL8.foldSave) {
  let n = 0, before = 0, after = 0;
  for (const uid of b8users) {
    try {
      const u = (await val(`bowl8/${uid}`)) || {}, cl = (await val(`coins/${uid}/led`)) || {}, f = BOWL8.foldSave(u, cl, NOW), r = f.report;
      if (!Object.keys(f.up).length || (!r.packs && !r.stock && !r.games)) continue;
      const nu = JSON.parse(JSON.stringify(u)); for (const [k, v] of Object.entries(f.up)) { const ps = k.split("/"); let o = nu; for (let i = 0; i < ps.length - 1; i++) { o[ps[i]] = o[ps[i]] || {}; o = o[ps[i]]; } if (v === null) delete o[ps[ps.length - 1]]; else o[ps[ps.length - 1]] = v; }
      const b0 = JSON.stringify(u).length, b1 = JSON.stringify(nu).length; before += b0; after += b1; n++;
      const line = `${uid}: fold ${r.packs} packs, ${r.stock} shop packs, ${r.feed} feed lines, ${r.sold} sold lines, ${r.games} old games; ${r.cards} cards owned, ${r.kept} spent cards kept for now; save ${Math.round(b0 / 1024)} KB -> ${Math.round(b1 / 1024)} KB`;
      if (B8_FOLD !== "on" || DRY) { console.log(`[fold preview] ${line}`); continue; }
      const day = new Date(NOW).toISOString().slice(0, 10);
      if (!(await val(`b8bak/${uid}/${day}/t`))) await db.ref(`b8bak/${uid}/${day}`).set({ t: NOW, save: u });
      await db.ref(`bowl8/${uid}`).update(f.up);
      console.log(`[fold] ${line}`);
    } catch (e) { console.warn("fold", uid, e.message); }
  }
  console.log(`8-Bit Bowl lean save (${B8_FOLD}): ${n} players, ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`);
}
process.exit(0);
