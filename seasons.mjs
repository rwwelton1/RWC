// Scorecery season history. Runs in every pass of pass.yml (see OUTSIDE-TIMER.md).
//
// Two jobs:
//  1. Save finished seasons. Once a pool is Final for a group, its whole pool node is
//     copied to groups/<gid>/data/<node>/past/<year>, with a small entry in
//     .../pastIndex/<year>. Pool pages open that copy with ?past=<year>, view-only,
//     and the hub's history rows link to it. The copy is refreshed if the Final
//     season changes (a corrected result), so it always matches what players saw.
//  2. Start a new season. The owner's "New season" button on Home writes
//     globalSettings/poolDates/<pool>/rollover. For every group in that pool this job
//     saves the season one more time, checks the copy, then clears the pool node
//     (picks, games, results, locks) so the new season starts empty. Settings, members
//     and chat stay. Then the pool goes back to Soon / Preseason, and last season's
//     dates that have passed are cleared (kept in prevDates) so it can't snap back to Final.
//  3. Renew on its own. A pool set to renew on its own (poolDates/<pool>/renew, "auto"
//     unless the owner picks "ask" in Admin > Past) starts its new season by itself once
//     it has moved to Past (Final + 3 days), or on its Next date when one is set. It goes
//     through step 2 exactly like the button. The World Cup waits for the owner by default.
//  4. Deadpool. Each group runs its own Deadpool season (Jan 1 to Dec 31). Once the
//     year is over, a group set to renew on its own (meta.renew, "auto" unless the
//     commissioner picks "I start it") has its season saved to past/<year> the same way
//     the page's "Start the next season" button does, checked, then the board is cleared
//     for a new draft. Players, draft order, rules and keepers setting stay.
//
// Years: a season is filed under the year it ended (the year of its last game, else
// its end date), which is also the year the hub stamps on its trophies.
// The full save sweep runs in the first pass of each quarter hour; a waiting
// "New season" request is picked up by any pass.
// DRY_RUN=1 prints instead of writing. NOW_MS overrides the clock. FULL=1 forces the sweep.
import admin from "firebase-admin";
import { createHash } from "node:crypto";

const DB_URL = process.env.FIREBASE_DATABASE_URL || "https://rwc-picks-default-rtdb.firebaseio.com";
const EMU = process.env.FIREBASE_DATABASE_EMULATOR_HOST || "";
const DRY = !!process.env.DRY_RUN;
const NOW = Number(process.env.NOW_MS) || Date.now();
const FULL = process.env.FULL === "1" || new Date(NOW).getUTCMinutes() % 15 < 5;

// Pool id (as the hub knows it) → where each group keeps the pool's data.
//   node    groups/<gid>/data/<node>, the pool page's own data (the page's BASE)
//   season  true for pools with a season status (Preseason / In Season / Season Over)
//   keep    keys left in place by "New season" (everything else is cleared)
//   global  data the page reads outside the group, copied into the save as _g
//           (base + keys); clearGlobal also empties it on "New season"
export const POOLS = {
  cfb:      { node: "cfbpool",  season: true },
  nfl:      { node: "nflpool",  season: true },
  epl:      { node: "eplpool",  season: true },
  bowl:     { node: "bowlpool" },
  cfbpicks: { node: "cfbpicks" },
  cws:      { node: "cws2026" },
  masters:  { node: "masters2026" },
  wimbledon:{ node: "wimbledon" },
  nbasummer:{ node: "nbasummer" },
  hrderby:  { node: "hrderby" },
  usopen:   { node: "usopen",  global: { base: "globalSettings/results", keys: ["usopen"] }, clearGlobal: true },
  rwc:      { node: "rwc",     global: { base: "pools/rwc", keys: ["results", "confLocked"] }, clearGlobal: true, keep: ["chat"] },
  wc:       { node: "wc2026",  global: { base: "wc2026", keys: ["results", "stageOpen", "liveResults", "liveGroupResults", "liveGroupFinal", "games"] }, renew: "ask" },
};
// How long a Final pool stays on Home before it moves to Past (the hub's ARCHIVE_GRACE_MS).
const GRACE_MS = 3 * 864e5;
const DP_NODE = "deathpool", DP_DEF_SEASON = 2027;   // the Deadpool page's DEF.season
// Deadpool meta that belongs to one season's draft and is cleared for the next one.
const DP_SEASON_META = ["draftDate", "live", "paused", "pausedLeft", "resumedAt", "wdSkip"];
// "seasons" is the older layout some pools used for whole seasons; the other jobs
// still read it when a pool has no games at its root, so saves go under "past".
const NEVER_COPY = ["seasons", "past", "pastIndex", "chat", "typing"];
const KEEP_DEFAULT = ["chat", "typing", "settings"];
const KEEP_META = ["chatEnabled", "money", "remindersOn"];

function fail(msg) { console.log(`::error title=Scorecery seasons::${msg}`); console.error(msg); process.exit(1); }
if (EMU) {
  admin.initializeApp({ projectId: process.env.GCLOUD_PROJECT || "demo-sc", databaseURL: DB_URL });
} else {
  const RAW = String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!RAW) fail("The FIREBASE_SERVICE_ACCOUNT secret is missing or empty.");
  let sa; try { sa = JSON.parse(RAW); } catch (e) { fail(`FIREBASE_SERVICE_ACCOUNT isn't a complete key file (${e.message}).`); }
  try { admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL }); } catch (e) { fail(`Firebase rejected the key: ${e.message}`); }
}
const db = admin.database();
const val = async (p) => (await db.ref(p).once("value")).val();
async function keys(p) {
  const path = p.split("/").map(encodeURIComponent).join("/");
  let url;
  if (EMU) url = `http://${EMU}/${path}.json?shallow=true&ns=${new URL(DB_URL).hostname.split(".")[0]}`;
  else url = `${DB_URL}/${path}.json?shallow=true&access_token=${(await admin.app().options.credential.getAccessToken()).access_token}`;
  const r = await fetch(url, EMU ? { headers: { Authorization: "Bearer owner" } } : undefined);
  if (!r.ok) throw new Error(`shallow ${p}: ${r.status}`);
  return Object.keys((await r.json()) || {});
}
async function write(p, v) {                      // update() at p, or a set/remove when v isn't an object map
  if (DRY) { console.log("DRY write", p, JSON.stringify(v).slice(0, 160)); return; }
  await db.ref(p).update(v);
}
const etYear = (ts) => Number(new Date(ts).toLocaleString("en-US", { timeZone: "America/New_York", year: "numeric" }));
// Hash in a fixed key order with empty values dropped, so a copy read back from the
// database hashes the same as what was written.
function canon(v) {
  if (v === null || v === undefined) return undefined;
  if (Array.isArray(v)) { const o = {}; v.forEach((x, i) => { const c = canon(x); if (c !== undefined) o[i] = c; }); return Object.keys(o).length ? o : undefined; }
  if (typeof v === "object") { const o = {}; for (const k of Object.keys(v).sort()) { const c = canon(v[k]); if (c !== undefined) o[k] = c; } return Object.keys(o).length ? o : undefined; }
  return v;
}
const hashOf = (o) => createHash("sha1").update(JSON.stringify(canon(o)) || "").digest("hex").slice(0, 16);

// Same rule the hub uses (poolStatusFor): a group's own status wins, then the pool's
// season status (season pools) or global status.
function finishedFor(pid, def, g, gd) {
  const own = gd && gd.statuses && gd.statuses[pid];
  if (own) return own === "complete";
  if (gd && gd[pid] && (gd[pid].archivedAt || (gd[pid].meta && gd[pid].meta.archivedAt))) return true;
  if (def.season) return ((g.poolDates[pid] || {}).seasonStatus) === "done";
  return (g.statuses[pid] || "") === "complete";
}

// The year a season ended: its last game's kickoff, else its end date, else today.
function yearOf(pid, data, g) {
  let max = 0;
  const games = (data && data.games) || {};
  for (const wk of Object.keys(games)) {
    const w = games[wk] || {};
    for (const id of Object.keys(w)) { const k = Number(w[id] && w[id].kickoffTs) || 0; if (k > max && k < NOW + 400 * 864e5) max = k; }
  }
  if (max) return etYear(max);
  const pd = g.poolDates[pid] || {};
  const end = pd.endDate ? Date.parse(String(pd.endDate).indexOf("T") >= 0 ? pd.endDate : pd.endDate + "T12:00:00-05:00") : 0;
  if (end && end <= NOW + 60 * 864e5) return etYear(end);
  if (pd.seasonDoneAt) return etYear(Number(pd.seasonDoneAt));
  return etYear(NOW);
}

function firstYear(data) {
  let min = 0;
  const games = (data && data.games) || {};
  for (const wk of Object.keys(games)) { const w = games[wk] || {}; for (const id of Object.keys(w)) { const k = Number(w[id] && w[id].kickoffTs) || 0; if (k && (!min || k < min)) min = k; } }
  return min ? etYear(min) : 0;
}

// A date or date-time box value from Admin ("2027-03-18" or "2027-03-18T12:00"), read as
// New York time like the owner typed it. Date-only values mean noon.
function etParse(v) {
  if (!v) return 0;
  const s = String(v).indexOf("T") >= 0 ? String(v) : String(v) + "T12:00";
  const guess = Date.parse(s + "Z");
  if (isNaN(guess)) return 0;
  const shown = Date.parse(new Date(guess).toLocaleString("en-US", { timeZone: "America/New_York" }) + " UTC");
  return guess + (guess - shown);
}
// When a pool became Final, the way the hub works it out (poolFinishedAt), or null.
function finalAt(pid, def, g) {
  const pd = g.poolDates[pid] || {};
  if (def.season) return pd.seasonStatus === "done" ? Number(pd.seasonDoneAt || 0) : null;
  if ((g.statuses[pid] || "") !== "complete") return null;
  const end = etParse(pd.endDate);
  return end && end <= NOW ? end : (pd.archivedAt ? 0 : null);
}
// Should this pool start its new season by itself now? Returns a reason, or "".
export function autoRenewDue(pid, def, g) {
  const pd = g.poolDates[pid] || {};
  if ((pd.renew || def.renew || "auto") !== "auto" || pd.rollover) return "";
  const fin = finalAt(pid, def, g);
  if (fin == null) return "";
  const arch = Number(pd.archivedAt) || 0;
  if (!arch && NOW < fin + GRACE_MS) return "";                  // still Final on Home
  if (pd.rolledAt && !(Math.max(fin, arch) > Number(pd.rolledAt))) return "";   // this season was already renewed
  if (pd.nextOpenDate) { const nx = etParse(pd.nextOpenDate); if (nx && NOW < nx) return ""; return "its Next date came"; }
  return "it moved to Past";
}

// Copy one group's pool into seasons/<year>. Returns {year, status}.
async function saveSeason(gid, pid, def, g, force) {
  const root = `groups/${gid}/data/${def.node}`;
  const rootKeys = (await keys(root)).filter((k) => NEVER_COPY.indexOf(k) < 0);
  if (!rootKeys.length) return { status: "empty" };
  const data = {};
  for (const k of rootKeys) data[k] = await val(`${root}/${k}`);
  const save = { ...data };
  if (pid !== def.node) {                          // the hub's own summary for this pool (standings, winner)
    const hub = await val(`groups/${gid}/data/${pid}`);
    if (hub) save._hub = hub;
  }
  if (def.global) {
    const gl = {};
    for (const k of def.global.keys) { const v = g.globals[`${pid}/${k}`]; if (v != null) gl[k] = v; }
    if (Object.keys(gl).length) save._g = gl;
  }
  const hash = hashOf(save);
  const idx = (await val(`${root}/pastIndex`)) || {};
  const cur = Object.keys(idx).find((y) => idx[y] && idx[y].current);
  const year = cur || String(yearOf(pid, data, g));
  if (cur && idx[cur].hash === hash) return { year, status: "same", hash };
  if (!cur && idx[year] && !force) {
    // That year was already saved and closed by an earlier "New season" — two seasons
    // ending in one year. Keep the earlier copy; don't overwrite it.
    console.log(`::warning title=Season save::${gid}/${pid}: ${year} already saved for an earlier season; skipped`);
    return { year, status: "clash" };
  }
  // A season that spans New Year reads "2026-27"; one inside a single year reads "2026".
  const first = firstYear(data);
  const label = first && first < Number(year) ? `${first}-${String(year).slice(2)}` : String(year);
  await write(root, { [`past/${year}`]: save, [`pastIndex/${year}`]: { current: true, hash, savedAt: NOW, label } });
  return { year, status: cur ? "updated" : "saved", hash };
}

// "New season": save, check the copy, clear.
async function rollGroup(gid, pid, def, g) {
  const root = `groups/${gid}/data/${def.node}`;
  const r = await saveSeason(gid, pid, def, g, true);
  if (r.status === "empty") return "empty";
  if (r.status === "clash") throw new Error(`${r.year} was already saved for an earlier season`);
  if (!DRY) {
    const idx = await val(`${root}/pastIndex/${r.year}`);
    const copy = await val(`${root}/past/${r.year}`);
    if (!idx || !copy || idx.hash !== hashOf(copy)) throw new Error("the saved copy didn't check out, so nothing was cleared");
  }
  // Seasons kept in the older layout move into past/ too, so that once the root is
  // cleared nothing mistakes them for the current season.
  const legacy = (await val(`${root}/seasons`)) || {};
  if (Object.keys(legacy).length) {
    const idx = (await val(`${root}/pastIndex`)) || {}, lup = {};
    for (const y of Object.keys(legacy)) if (!idx[y] && /^\d{4}$/.test(y)) { lup[`past/${y}`] = legacy[y]; lup[`pastIndex/${y}`] = { current: false, hash: hashOf(legacy[y]), savedAt: NOW, label: y, older: true }; }
    if (Object.keys(lup).length) await write(root, lup);
    if (!DRY) for (const y of Object.keys(lup).filter((k) => k.startsWith("past/")).map((k) => k.slice(5))) {
      const c = await val(`${root}/past/${y}`);
      if (hashOf(c) !== hashOf(legacy[y])) throw new Error(`moving the ${y} season didn't check out, so nothing was cleared`);
    }
  }
  const keep = ["past", "pastIndex", "chat", "typing"].concat(def.keep || KEEP_DEFAULT);
  const up = {};
  for (const k of await keys(root)) {
    if (keep.indexOf(k) >= 0) continue;
    if (k === "meta") {
      for (const mk of await keys(`${root}/meta`)) if (KEEP_META.indexOf(mk) < 0) up[`meta/${mk}`] = null;
    } else up[k] = null;
  }
  up[`pastIndex/${r.year}/current`] = false;
  await write(root, up);
  const gup = { [`statuses/${pid}`]: null };
  if (pid !== def.node) gup[pid] = null;          // the hub summary is rebuilt by the page
  await write(`groups/${gid}/data`, gup);
  return r.year;
}

// One group's Deadpool: once the ET year is past its season, save it to past/<year> in
// the same shape as the page's "Start the next season" button, check the copy, then
// clear the board for the next draft. Returns what it did, or "".
async function renewDeadpool(gid) {
  const root = `groups/${gid}/data/${DP_NODE}`;
  const meta = (await val(`${root}/meta`)) || {};
  if (meta.renew === "ask") return "";
  const season = Number(meta.season) || DP_DEF_SEASON, now = etYear(NOW);
  if (now <= season) return "";
  const picksRaw = (await val(`${root}/picks`)) || {};
  const picks = {};
  for (const k of Object.keys(picksRaw)) if (picksRaw[k]) picks[k] = picksRaw[k];
  const next = Object.keys(picks).length ? season + 1 : now;   // an empty board just catches up
  const nmeta = { ...meta, season: next, renewedAt: NOW };
  for (const k of DP_SEASON_META) delete nmeta[k];
  if (!Object.keys(picks).length) {
    await write(root, { meta: nmeta, deaths: null, promos: null, scores: null });
    return `had no picks, moved to ${next}`;
  }
  const yr = String(season);
  const [deaths, promosRaw, scores, group] = await Promise.all([val(`${root}/deaths`), val(`${root}/promos`), val(`${root}/scores`), val(`groups/${gid}`)]);
  const promos = { ...(promosRaw || {}) };
  for (const k of Object.keys(picks)) if (picks[k].promo) promos[k] = picks[k].promo;
  const seats = meta.seats && typeof meta.seats === "object" && Object.keys(meta.seats).length ? meta.seats : null;
  const players = seats ? (meta.order || []).filter((u) => typeof u === "string" && u)
                        : ((group && group.players) || []).filter((u) => typeof u === "string");
  const names = {};
  if (seats) for (const k of Object.keys(seats)) if (seats[k] && seats[k].name) names[k] = String(seats[k].name);
  for (const u of players) if (!names[u]) { const n = await val(`users/${u}/username`); if (n) names[u] = String(n); }
  const save = canon({ meta, picks, deaths: deaths || {}, promos, scores: scores || {}, players, names, savedAt: NOW, auto: true });
  const hash = hashOf(save);
  const had = await val(`${root}/pastIndex/${yr}`);
  if (had) {
    // Already saved (the page's button saved it, then something stopped the clear).
    // Only clear if the saved picks are the ones on the board; never overwrite it.
    const old = (await val(`${root}/past/${yr}/picks`)) || {};
    if (hashOf(old) !== hashOf(picks)) throw new Error(`${yr} is already saved with different picks, so nothing was cleared`);
  } else {
    await write(root, { [`past/${yr}`]: save, [`pastIndex/${yr}`]: { current: false, savedAt: NOW, label: yr, hash, auto: true } });
    if (!DRY) {
      const copy = await val(`${root}/past/${yr}`);
      if (hashOf(copy) !== hash) throw new Error("the saved copy didn't check out, so nothing was cleared");
    }
  }
  await write(root, { picks: null, deaths: null, promos: null, scores: null, meta: nmeta });
  return `saved ${yr} and started ${next}`;
}

async function main() {
  const g = {
    poolDates: (await val("globalSettings/poolDates")) || {},
    statuses: (await val("globalSettings/statuses")) || {},
    globals: {},
  };
  const pending = Object.keys(POOLS).filter((pid) => g.poolDates[pid] && g.poolDates[pid].rollover);
  // 0. Pools that renew on their own: ask for a new season the same way the button does,
  //    so the owner sees it in Admin and a failure retries on the next pass.
  const renewed = [];
  for (const pid of Object.keys(POOLS)) {
    if (pending.indexOf(pid) >= 0) continue;
    const why = autoRenewDue(pid, POOLS[pid], g);
    if (!why) continue;
    const ro = { at: NOW, by: "auto", why };
    await write(`globalSettings/poolDates/${pid}`, { rollover: ro, rolloverError: null });
    g.poolDates[pid] = { ...(g.poolDates[pid] || {}), rollover: ro };
    pending.push(pid); renewed.push(pid);
    console.log(`renew: ${pid} starts its new season on its own (${why})`);
  }
  if (!FULL && !pending.length) { console.log("seasons: nothing waiting; full sweep runs each quarter hour"); return; }
  for (const pid of Object.keys(POOLS)) {
    const gl = POOLS[pid].global; if (!gl) continue;
    for (const k of gl.keys) g.globals[`${pid}/${k}`] = await val(`${gl.base}/${k}`);
  }
  const gids = await keys("groups");
  const health = { at: NOW, saved: 0, updated: 0, rolled: 0, renewed, deadpools: 0, errors: [] };

  // 1. New season requests
  for (const pid of pending) {
    const def = POOLS[pid]; let ok = true, n = 0;
    for (const gid of gids) {
      const pools = (await val(`groups/${gid}/pools`)) || [];
      if ((Array.isArray(pools) ? pools : Object.values(pools)).indexOf(pid) < 0) continue;
      const own = await val(`groups/${gid}/data/statuses/${pid}`);
      if (own === "open" || own === "locked") {     // this group set its own pool running; leave it alone
        console.log(`new season: ${pid} in ${gid} skipped, the group has it ${own === "open" ? "Open" : "Live"}`);
        continue;
      }
      try { const y = await rollGroup(gid, pid, def, g); if (y !== "empty") { n++; console.log(`new season: ${pid} in ${gid}, saved ${y} and cleared`); } }
      catch (e) { ok = false; health.errors.push(`${pid}/${gid}: ${e.message}`); console.log(`::warning title=New season::${pid} in ${gid}: ${e.message}`); }
    }
    if (!ok) {                                     // leave the request so the next pass tries again
      await write(`globalSettings/poolDates/${pid}`, { rolloverError: health.errors.filter((m) => m.startsWith(pid + "/")).join("; ").slice(0, 300) });
      continue;
    }
    if (def.global && def.clearGlobal) {
      const gup = {}; for (const k of def.global.keys) gup[k] = null;
      await write(def.global.base, gup);
    }
    const pd = { rollover: null, rolloverError: null, archivedAt: null, rolledAt: NOW };
    if (def.season) { pd.seasonStatus = "preseason"; pd.seasonDoneAt = null; }
    else {
      // Dates from the season that just ended would snap the pool straight back to Final,
      // so the ones that have passed are cleared (kept in prevDates for the owner to copy).
      // Dates the owner already set for the new season stay.
      const old = g.poolDates[pid] || {}, prev = {};
      for (const k of ["openDate", "lockDate", "endDate", "nextOpenDate"]) {
        const t = etParse(old[k]);
        if (old[k] && (!t || t <= NOW)) { prev[k] = old[k]; pd[k] = ""; }
      }
      if (Object.keys(prev).length) pd.prevDates = prev;
    }
    await write(`globalSettings/poolDates/${pid}`, pd);
    if (!def.season) await write("globalSettings/statuses", { [pid]: "coming-soon" });
    health.rolled += n;
  }

  // 2. Save every Final season (the quarter-hour sweep)
  if (FULL) {
    for (const gid of gids) {
      const pools = (await val(`groups/${gid}/pools`)) || [];
      const list = (Array.isArray(pools) ? pools : Object.values(pools)).filter((p) => POOLS[p] && pending.indexOf(p) < 0);
      if (!list.length) continue;
      const gd = { statuses: (await val(`groups/${gid}/data/statuses`)) || {} };
      for (const pid of list) {
        const def = POOLS[pid];
        if (pid !== def.node) {
          const a = await val(`groups/${gid}/data/${pid}/archivedAt`), ma = await val(`groups/${gid}/data/${pid}/meta/archivedAt`);
          if (a || ma) gd[pid] = { archivedAt: a, meta: { archivedAt: ma } };
        }
        if (!finishedFor(pid, def, g, gd)) continue;
        try {
          const r = await saveSeason(gid, pid, def, g, false);
          if (r.status === "saved") { health.saved++; console.log(`saved ${pid} ${r.year} for ${gid}`); }
          if (r.status === "updated") { health.updated++; console.log(`updated ${pid} ${r.year} for ${gid}`); }
        } catch (e) { health.errors.push(`${pid}/${gid}: ${e.message}`); console.log(`::warning title=Season save::${pid} in ${gid}: ${e.message}`); }
      }
    }
  }
  // 3. Deadpools whose year is over (the quarter-hour sweep)
  if (FULL) {
    for (const gid of gids) {
      const pools = (await val(`groups/${gid}/pools`)) || [];
      if ((Array.isArray(pools) ? pools : Object.values(pools)).indexOf(DP_NODE) < 0) continue;
      try { const r = await renewDeadpool(gid); if (r) { health.deadpools++; console.log(`deadpool: ${gid} ${r}`); } }
      catch (e) { health.errors.push(`deathpool/${gid}: ${e.message}`); console.log(`::warning title=Deadpool new season::${gid}: ${e.message}`); }
    }
  }
  health.errors = health.errors.slice(0, 10);
  if (!DRY) await db.ref("ops/health/seasons").set(health);
  console.log(`seasons: ${health.saved} saved, ${health.updated} updated, ${health.rolled} new-season groups, ${renewed.length} renewed on their own, ${health.deadpools} Deadpools renewed, ${health.errors.length} errors`);
}
await main();
process.exit(0);
