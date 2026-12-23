// Scorecery Deadpool big board check. Runs once a day from pass.yml.
//
// bigboard.json is the list of famous people players can browse and search on the Deadpool
// draft page: [{name, born, knownFor, category, country, wikipedia}], best-known first.
// This job looks each one up on Wikidata (the free, open data behind Wikipedia) and writes
// what it found to globalSettings/bigboard, which the page reads:
//   people/<key> = {q: Wikidata id, b: birth date from Wikidata, d: date of death if any,
//                   x: 1 when no Wikipedia page matched}
// The page hides anyone with a death date, uses Wikidata's birth date over the list's, and
// drops duplicates. Nothing else in the database is touched.
// DRY_RUN=1 prints instead of writing. FORCE=1 runs even if it ran in the last 20 hours.
import admin from "firebase-admin";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const DB_URL = process.env.FIREBASE_DATABASE_URL || "https://rwc-picks-default-rtdb.firebaseio.com";
const DRY = !!process.env.DRY_RUN, FORCE = process.env.FORCE === "1";
const UA = "ScorecerySite/1.0 (https://scorecery.net; Deadpool big board check)";
const WD = "https://www.wikidata.org/w/api.php?format=json&";

function fail(msg) { console.log(`::error title=Big board::${msg}`); process.exit(1); }
let board;
try { board = JSON.parse(readFileSync("bigboard.json", "utf8")); } catch (e) { fail(`bigboard.json isn't readable (${e.message})`); }
if (!Array.isArray(board) || !board.length) { console.log("big board: the list is empty, nothing to check"); process.exit(0); }

export const keyOf = (name) => String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 80);

if (!DRY) {
  const RAW = String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!RAW) fail("The FIREBASE_SERVICE_ACCOUNT secret is missing.");
  try { admin.initializeApp({ credential: admin.credential.cert(JSON.parse(RAW)), databaseURL: DB_URL }); } catch (e) { fail(`Firebase rejected the key: ${e.message}`); }
}
const db = DRY ? null : admin.database();
const VERSION = 2; // bump to recheck at once after a change to this script
const hash = createHash("sha1").update(VERSION + JSON.stringify(board)).digest("hex").slice(0, 12);

if (!DRY && !FORCE) {
  const prev = (await db.ref("globalSettings/bigboard/checkedAt").once("value")).val() || 0;
  const prevHash = (await db.ref("globalSettings/bigboard/hash").once("value")).val() || "";
  if (prevHash === hash && Date.now() - prev < 20 * 3600e3) { console.log("big board: checked in the last 20 hours"); process.exit(0); }
}

let failures = 0;
async function get(url) {
  let why = "";
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA, "Api-User-Agent": UA, Accept: "application/json" } });
      if (r.ok) { const j = await r.json(); if (!j.error) return j; why = `API error ${j.error.code}: ${j.error.info}`; }
      else why = `HTTP ${r.status}`;
    } catch (e) { why = e.message; }
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  failures++; console.log(`big board: lookup failed (${why}) for ${url.slice(0, 120)}`);
  return null;
}
function claimDate(e, p) {
  const c = ((e && e.claims) || {})[p] || [];
  const best = c.find((x) => x.rank === "preferred") || c.find((x) => x.rank !== "deprecated");
  const v = best && best.mainsnak && best.mainsnak.datavalue && best.mainsnak.datavalue.value;
  if (!v || !v.time) return null;
  const m = /^\+?(\d{4})-(\d{2})-(\d{2})/.exec(v.time);
  return m ? { date: `${m[1]}-${m[2]}-${m[3]}`, exact: (v.precision || 0) >= 11 } : null;
}

// Wikipedia title → Wikidata id (Wikipedia follows redirects and fixes capitals), 50 at a time.
const WP = "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageprops&ppprop=wikibase_item&titles=";
const titles = [...new Set(board.map((p) => String(p.wikipedia || p.name || "").trim()).filter(Boolean))];
const qidOf = {};
for (let i = 0; i < titles.length; i += 50) {
  const batch = titles.slice(i, i + 50);
  const j = await get(WP + encodeURIComponent(batch.join("|")));
  const q = (j && j.query) || {}, hop = {};
  for (const m of [...(q.normalized || []), ...(q.redirects || [])]) hop[m.from] = m.to;
  const byFinal = {};
  for (const pg of q.pages || []) if (pg.pageprops && pg.pageprops.wikibase_item) byFinal[pg.title] = pg.pageprops.wikibase_item;
  for (const t of batch) { let f = t; for (let k = 0; k < 3 && hop[f]; k++) f = hop[f]; if (byFinal[f]) qidOf[t.toLowerCase()] = byFinal[f]; }
  await new Promise((r) => setTimeout(r, 300));
}
// Wikidata id → birth and death dates, 50 at a time.
const ids = [...new Set(Object.values(qidOf))], ent = {};
for (let i = 0; i < ids.length; i += 50) {
  const j = await get(`${WD}action=wbgetentities&props=claims&ids=${ids.slice(i, i + 50).join("|")}`);
  Object.assign(ent, (j && j.entities) || {});
  await new Promise((r) => setTimeout(r, 300));
}
if (failures && !ids.length) fail("Wikipedia or Wikidata couldn't be reached, so nothing was saved.");

const people = {};
let dead = 0, missing = 0, fixed = 0;
for (const p of board) {
  const key = keyOf(p.name); if (!key || people[key]) continue;
  const id = qidOf[String(p.wikipedia || p.name || "").trim().toLowerCase()], e = id && ent[id];
  if (!e || !e.claims) { people[key] = { x: 1 }; missing++; continue; }
  const b = claimDate(e, "P569"), d = claimDate(e, "P570");
  const rec = { q: e.id };
  if (b && b.exact) { rec.b = b.date; if (p.born && p.born !== b.date) fixed++; }
  if (d) { rec.d = d.date; dead++; }
  people[key] = rec;
}
const out = { checkedAt: Date.now(), hash, n: board.length, dead, missing, fixed, people };
if (DRY) { console.log(JSON.stringify({ ...out, people: Object.keys(people).length }, null, 1)); process.exit(0); }
await db.ref("globalSettings/bigboard").set(out);
console.log(`big board: ${board.length} people, ${dead} have died, ${missing} not found on Wikipedia, ${fixed} birth dates corrected`);
process.exit(0);
