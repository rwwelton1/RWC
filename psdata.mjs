// Prophescore data job. Runs on the same 30-minute GitHub Action as notify.mjs.
// Writes small, ready-to-use data to Firebase so the Prophescore pages stay fast:
//   ps/close/<sport>/<gameId>  last line before kickoff (closing line value)
//   ps/inj/<sport>/<TEAM>      starting QB status + injured team leaders (NFL, CFB)
//   ps/wx/<gameId>             kickoff weather for outdoor football games
//   ps/lh/<sport>/<gameId>     line history (a point each time the line moves)
// Secret: FIREBASE_SERVICE_ACCOUNT (the same one notify.mjs uses).
import admin from "firebase-admin";

const DB_URL = "https://rwc-picks-default-rtdb.firebaseio.com";
function fail(msg) { console.log(`::error title=Prophescore data::${msg}`); console.error(msg); process.exit(1); }
let sa;
try { sa = JSON.parse(String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim()); } catch (e) { fail("FIREBASE_SERVICE_ACCOUNT is missing or not a complete key file."); }
admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL });
const db = admin.database();

const SB = "https://site.api.espn.com/apis/site/v2/sports/";
const SPORTS = {
  nfl: { path: "football/nfl", market: "spread", football: true },
  cfb: { path: "football/college-football", market: "spread", q: "&groups=80", football: true },
  cbb: { path: "basketball/mens-college-basketball", market: "spread", q: "&groups=50", daily: true },
  nhl: { path: "hockey/nhl", market: "ml", daily: true },
  epl: { path: "soccer/eng.1", market: "ml", daily: true, way3: true },
};
const NOW = Date.now(), H = 3600e3, DAY = 24 * H;
const log = (...a) => console.log(...a);

async function getJSON(u, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(u, { headers: { "user-agent": "scorecery-prophescore" } }); if (r.ok) return await r.json(); }
    catch (e) {}
    await new Promise(r => setTimeout(r, 800));
  }
  return null;
}
function etYmd(t) { return new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).replace(/-/g, ""); }
function num(v) { const n = parseFloat(String(v ?? "").replace("EVEN", "100")); return isNaN(n) ? null : n; }

// ── parse one scoreboard into games with the numbers we need ──
function parse(cfg, j) {
  return ((j && j.events) || []).map(e => {
    const c = (e.competitions || [])[0] || {}, cs = c.competitors || [];
    const h = cs.find(t => t.homeAway === "home") || {}, a = cs.find(t => t.homeAway === "away") || {};
    const od = (c.odds || [])[0] || null, st = ((c.status || e.status || {}).type) || {};
    const g = { id: String(e.id), ko: Date.parse(e.date) || 0, state: st.state || "pre",
      h: { id: String(h.team?.id || ""), ab: h.team?.abbreviation || "" }, a: { id: String(a.team?.id || ""), ab: a.team?.abbreviation || "" },
      venue: c.venue || null, indoor: !!(c.venue && c.venue.indoor) };
    if (od) {
      if (cfg.market === "spread") {
        const ps = od.pointSpread?.home?.close || od.pointSpread?.home?.open;
        g.v = ps && num(ps.line) != null ? num(ps.line) : null;
        if (g.v == null) {
          const d = String(od.details || "").trim(), m = d.match(/^([A-Za-z&.]{2,6})\s*([+-]?\d+(?:\.\d+)?)/);
          if (/^even|^pk|^pick/i.test(d)) g.v = 0; else if (m) { const n = Math.abs(parseFloat(m[2])); g.v = m[1].toUpperCase() === String(g.h.ab).toUpperCase() ? -n : n; }
        }
      } else if (od.moneyline) {
        const f = s => num((s && (s.close || s.open) || {}).odds);
        g.o = { home: f(od.moneyline.home), away: f(od.moneyline.away) };
        if (cfg.way3) g.o.draw = f(od.moneyline.draw) ?? (od.drawOdds?.moneyLine != null ? Number(od.drawOdds.moneyLine) : null);
        if (g.o.home == null || g.o.away == null) g.o = null;
      }
      g.total = num(od.overUnder);
    }
    return g;
  });
}
async function slates(id, cfg) {
  const base = SB + cfg.path + "/scoreboard?limit=400" + (cfg.q || "");
  if (!cfg.daily) { const j = await getJSON(base); return { j, games: parse(cfg, j) }; }
  const out = []; let first = null;
  for (const d of [etYmd(NOW), etYmd(NOW + DAY)]) { const j = await getJSON(base + "&dates=" + d); first = first || j; out.push(...parse(cfg, j)); }
  return { j: first, games: out };
}

// ── 1. closing lines: keep overwriting until kickoff, so the last write is the close ──
async function closingLines(id, games) {
  const up = {};
  games.forEach(g => {
    if (g.state !== "pre" || g.ko - NOW > 3 * H || g.ko < NOW - 10 * 60e3) return;
    if (g.v == null && !g.o) return;
    up[g.id] = { v: g.v ?? null, o: g.o || null, tot: g.total ?? null, t: NOW, ko: g.ko };
  });
  if (Object.keys(up).length) await db.ref("ps/close/" + id).update(up);
  return Object.keys(up).length;
}

// ── 1b. line history: store a point whenever the market moves (next 7 days) ──
async function lineHistory(id, games) {
  const cur = (await db.ref("ps/lh/" + id).once("value")).val() || {}, up = {};
  games.forEach(g => {
    if (g.state !== "pre" || g.ko - NOW > 7 * DAY || g.ko < NOW) return;
    const val = g.v != null ? { v: g.v } : g.o ? { o: g.o } : null; if (!val) return;
    const pts = cur[g.id] || {}, ts = Object.keys(pts).filter(k => k !== "ko").map(Number).sort((a, b) => a - b), last = ts.length ? pts[ts[ts.length - 1]] : null;
    if (last && JSON.stringify(last) === JSON.stringify(val)) return;
    up[g.id + "/" + NOW] = val; up[g.id + "/ko"] = g.ko;
  });
  if (Object.keys(up).length) await db.ref("ps/lh/" + id).update(up);
  return Object.keys(up).length / 2;
}

// ── 2. injuries: starting QB + injured team leaders ──
const OUT = /^(out|injured reserve|ir|suspension|suspended|pup|doubtful|questionable)/i;
function athleteId(a) { if (!a) return null; if (a.id) return String(a.id); const l = (a.links || []).map(x => x.href || "").join(" "); const m = l.match(/\/id\/(\d+)/); return m ? m[1] : null; }
async function leadersFor(id, cfg, season, teamId) {
  const lg = id === "nfl" ? "nfl" : "college-football";
  const j = await getJSON(`https://sports.core.api.espn.com/v2/sports/football/leagues/${lg}/seasons/${season}/types/2/teams/${teamId}/leaders`);
  const pick = name => { const c = ((j && j.categories) || []).find(c => c.name === name); const L = (c && c.leaders || [])[0]; const m = L && String(L.athlete?.$ref || "").match(/athletes\/(\d+)/); return m ? { id: m[1], v: L.value } : null; };
  return j ? { qb: pick("passingYards"), rb: pick("rushingYards"), wr: pick("receivingYards") } : null;
}
async function injuries(id, cfg, season, games) {
  // Leaders change slowly: refresh once a day, only for teams on the current slate.
  const meta = (await db.ref("ps/inj/_lead/" + id).once("value")).val() || {};
  const teams = {}; games.forEach(g => { [g.h, g.a].forEach(t => { if (t.id) teams[t.id] = t.ab; }); });
  const lead = meta.t && NOW - meta.t < DAY && meta.season === season ? meta.teams || {} : {};
  let fetched = 0;
  for (const tid of Object.keys(teams)) { if (lead[tid] || fetched >= 140) continue; const L = await leadersFor(id, cfg, season, tid); if (L) lead[tid] = L; fetched++; }
  if (fetched) await db.ref("ps/inj/_lead/" + id).set({ t: NOW, season, teams: lead });

  const j = await getJSON(SB + cfg.path + "/injuries");
  if (!j || !j.injuries) return 0;
  const out = {};
  j.injuries.forEach(T => {
    const tid = String(T.id || ""), ab = teams[tid]; if (!ab) return;
    const L = lead[tid] || {}, rec = {};
    (T.injuries || []).forEach(x => {
      const st = String(x.status || x.type?.description || ""); if (!OUT.test(st)) return;
      const a = x.athlete || {}, aid = athleteId(a), pos = a.position?.abbreviation || "";
      const role = L.qb && aid === L.qb.id ? "qb" : L.rb && aid === L.rb.id ? "rb" : L.wr && aid === L.wr.id ? "wr" : null;
      if (!role) return;
      rec[role] = { n: a.shortName || a.displayName || "", pos, st: st.replace(/^injured reserve$/i, "Out").split(" ")[0], d: Date.parse(x.date || "") || null };
    });
    rec.t = NOW; out[ab.replace(/[.#$\[\]\/]/g, "_")] = rec;
  });
  await db.ref("ps/inj/" + id).set(out);
  return Object.keys(out).length;
}

// ── 3. kickoff weather for outdoor football ──
async function weather(id, games) {
  const geo = (await db.ref("ps/geo").once("value")).val() || {}, up = {}, newGeo = {};
  let n = 0;
  for (const g of games) {
    if (g.indoor || g.state !== "pre" || g.ko - NOW > 6 * DAY || !g.venue?.address?.city) continue;
    const ad = g.venue.address, key = (ad.city + "_" + (ad.state || "")).replace(/[.#$\[\]\/\s]/g, "_");
    let ll = geo[key];
    if (!ll) {
      const r = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=${encodeURIComponent(ad.city)}`);
      const hit = (r?.results || []).find(x => !ad.state || x.admin1 === ad.state || (x.admin1_code || "") === ad.state) || (r?.results || [])[0];
      if (!hit) continue; ll = geo[key] = newGeo[key] = { lat: hit.latitude, lon: hit.longitude };
    }
    const day = new Date(g.ko).toISOString().slice(0, 10);
    const w = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${ll.lat}&longitude=${ll.lon}&hourly=temperature_2m,wind_speed_10m,precipitation_probability&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=UTC&start_date=${day}&end_date=${day}`);
    const T = w?.hourly?.time || []; if (!T.length) continue;
    const hr = new Date(g.ko).getUTCHours(), i = Math.min(T.length - 1, hr);
    up[g.id] = { f: Math.round(w.hourly.temperature_2m[i]), w: Math.round(w.hourly.wind_speed_10m[i]), p: w.hourly.precipitation_probability?.[i] ?? null, t: NOW, ko: g.ko };
    n++;
  }
  if (Object.keys(newGeo).length) await db.ref("ps/geo").update(newGeo);
  if (n) await db.ref("ps/wx").update(up);
  return n;
}

// ── housekeeping: drop stale closes / weather after 10 days ──
async function prune(path) {
  const v = (await db.ref(path).once("value")).val() || {}, del = {};
  const walk = (o, p) => Object.keys(o || {}).forEach(k => { const x = o[k]; if (x && typeof x === "object" && "ko" in x) { if (NOW - x.ko > 10 * DAY) del[p + k] = null; } else if (x && typeof x === "object") walk(x, p + k + "/"); });
  walk(v, ""); if (Object.keys(del).length) await db.ref(path).update(del);
}

for (const [id, cfg] of Object.entries(SPORTS)) {
  try {
    const { j, games } = await slates(id, cfg);
    if (!games.length) { log(id, "no games"); continue; }
    const season = (j && (j.season?.year || j.leagues?.[0]?.season?.year)) || new Date().getFullYear();
    const c = await closingLines(id, games), lh = await lineHistory(id, games).catch(() => 0);
    let inj = 0, wx = 0;
    if (cfg.football) { inj = await injuries(id, cfg, season, games).catch(e => (log(id, "injuries:", e.message), 0)); wx = await weather(id, games).catch(e => (log(id, "weather:", e.message), 0)); }
    log(`${id}: ${games.length} games, ${c} closing lines, ${lh} line moves, ${inj} injury teams, ${wx} forecasts`);
  } catch (e) { log(`::warning title=Prophescore data::${id} failed: ${e.message}`); }
}
await prune("ps/close").catch(() => {});
await prune("ps/wx").catch(() => {});
await prune("ps/lh").catch(() => {});
process.exit(0);
