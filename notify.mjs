// Scorecery notification sender. Runs every 30 minutes from GitHub Actions
// (.github/workflows/notify.yml). Reads Firebase, works out who needs a nudge,
// and sends web push notifications to the phones players turned them on for.
//
// Players choose categories in the Profile tab (users/<uid>/notify/<category> = false to mute):
//   (each push also carries the badge: how many of your groups still need picks)
//   lock      ⏰ picks closing soon, game-day digests, brackets about to lock
//   slate     🏈 a new week / round / matchweek was loaded
//   results   ✅ week finished (your record, who won it, your rank and moves), bowl-day recaps, brackets revealed
//   standings 🏆 pool winners and podium finishes
//   pools     🆕 an event pool opens or locks today
//   games     🎯 how your picks did as each set of games goes final, and moving into the top 3
//   psedge    Prophescore: a Large model edge within 6 hours of kickoff (opt-in: notify/psedge = true)
// Admins can also send a reminder from a pool's admin screen (see adminReminders):
// to players missing picks (category lock) or a note to everyone (category pools).
//
// Everything sent is logged under notifyLog/<group>/<pool>/ so nothing repeats.
// The first time a group (or a pool in it) is seen, events are logged silently.
// Secrets: FIREBASE_SERVICE_ACCOUNT (JSON), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
// DRY_RUN=1 prints instead of sending.  NOW_MS overrides the clock (testing).
import admin from "firebase-admin";
import webpush from "web-push";

const DB_URL = "https://rwc-picks-default-rtdb.firebaseio.com";
const SITE = process.env.SITE_URL || "https://scorecery.net";
const DRY = !!process.env.DRY_RUN;
const NOW = Number(process.env.NOW_MS) || Date.now();
const H = 3600e3, D = 24 * H;

// Every pool in the hub's library (name, page, icon, default open/lock dates).
const LIBRARY = {"rwc": {"name": "Conf Tourney", "url": "rwc-bracket-challenge.html", "icon": "🏀", "kind": "event", "openDate": "2027-03-18", "lockDate": "2027-03-20"}, "masters": {"name": "Masters", "url": "masters.html", "icon": "⛳", "kind": "event", "openDate": "2027-04-06", "lockDate": "2027-04-10"}, "wc": {"name": "World Cup", "url": "worldcup.html", "icon": "⚽", "kind": "event", "openDate": "2026-06-10", "lockDate": "2026-06-11"}, "cws": {"name": "CWS", "url": "cws.html", "icon": "⚾", "kind": "event", "openDate": "2026-06-13", "lockDate": "2026-06-14"}, "nhl": {"name": "NHL Playoffs", "url": "nhl.html", "icon": "🏒", "kind": "event", "openDate": "2027-04-19", "lockDate": "2027-04-20"}, "cfb": {"name": "CFB Pickem", "url": "cfbpool.html", "icon": "🏈", "kind": "season", "openDate": "2026-08-28", "lockDate": "2026-08-29"}, "cfbpicks": {"name": "CFB Picks", "url": "cfbpicks.html", "icon": "🏈", "kind": "single", "openDate": "2026-09-02", "lockDate": "2026-12-12"}, "bowl": {"name": "Bowl Season", "url": "Bowl Season.html", "icon": "🏈", "kind": "single", "openDate": "2026-12-07", "lockDate": "2026-12-12"}, "nfl": {"name": "NFL Pickem", "url": "nflpool.html", "icon": "🏈", "kind": "season", "openDate": "2026-09-02", "lockDate": "2026-09-09"}, "epl": {"name": "EPL Pickem", "url": "eplpool.html", "icon": "⚽", "kind": "season", "openDate": "2026-08-20", "lockDate": "2026-08-21"}, "pgatour": {"name": "PGA Tour", "url": "pgatour.html", "icon": "⛳", "kind": "series", "openDate": "2026-08-01", "lockDate": "2026-08-06"}, "usopen": {"name": "US Open", "url": "usopen.html", "icon": "⛳", "kind": "event", "openDate": "2026-06-15", "lockDate": "2026-06-18"}, "nhldraft": {"name": "NHL Draft", "url": "nhldraft.html", "icon": "🏒", "kind": "event", "openDate": "2026-06-24", "lockDate": "2026-06-26"}, "nbadraft": {"name": "NBA Draft", "url": "nbadraft.html", "icon": "🏀", "kind": "event", "openDate": "2026-06-22", "lockDate": "2026-06-23"}, "wimbledon": {"name": "Wimbledon", "url": "wimbledon.html", "icon": "🎾", "kind": "event", "openDate": "2026-06-28", "lockDate": "2026-07-07"}, "nbasummer": {"name": "Summer League", "url": "nbasummer.html", "icon": "🏀", "kind": "event", "openDate": "2026-07-10", "lockDate": "2026-07-20"}, "hrderby": {"name": "HR Derby", "url": "hrderby.html", "icon": "⚾", "kind": "event", "openDate": "2026-07-06", "lockDate": "2026-07-13"}};
// Pools with weeks of games, and how each one stores and scores picks.
const WEEKLY = {
  nfl:  { node: "nflpool",  hub: "nfl",  name: "NFL",            icon: "🏈", unit: "week",      conf: false },
  cfb:  { node: "cfbpool",  hub: "cfb",  name: "CFB Pick'em",    icon: "🏈", unit: "week",      conf: true  },
  epl:  { node: "eplpool",  hub: "epl",  name: "Premier League", icon: "⚽", unit: "matchweek", conf: false },
  bowl: { node: "bowlpool", hub: "bowl", name: "Bowl Season",    icon: "🏈", unit: "bowl season", conf: false, bowl: true },
};
const BRACKET_GAMES = 11;   // 12-team CFP

// ── setup checks: any problem shows as a one-line error on the run's summary page ──
function fail(msg) { console.log(`::error title=Scorecery setup::${msg}`); console.error(msg); process.exit(1); }
process.on("unhandledRejection", (e) => fail(`Stopped: ${e && e.message || e}`));
process.on("uncaughtException", (e) => fail(`Stopped: ${e && e.message || e}`));
const clean = (v) => String(v || "").replace(/\s+/g, "");      // stray spaces / line breaks from pasting
const VPUB = clean(process.env.VAPID_PUBLIC_KEY), VPRIV = clean(process.env.VAPID_PRIVATE_KEY);
const RAW = String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
if (!RAW) fail("The FIREBASE_SERVICE_ACCOUNT secret is missing or empty. Add it under Settings → Secrets and variables → Actions.");
if (!VPUB) fail("The VAPID_PUBLIC_KEY secret is missing or empty.");
if (!VPRIV) fail("The VAPID_PRIVATE_KEY secret is missing or empty.");
let sa;
try { sa = JSON.parse(RAW); }
catch (e) { fail(`FIREBASE_SERVICE_ACCOUNT isn't a complete Firebase key file (${e.message}). Paste the whole .json file, from the first { to the last }.`); }
if (!sa.private_key || !sa.client_email) fail("FIREBASE_SERVICE_ACCOUNT is missing private_key or client_email — it should be the .json from Firebase → Project settings → Service accounts → Generate new private key.");
if (sa.project_id && !/rwc-picks/.test(sa.project_id)) fail(`FIREBASE_SERVICE_ACCOUNT is for project "${sa.project_id}", not rwc-picks.`);
if (Buffer.from(VPUB, "base64url").length !== 65) fail("VAPID_PUBLIC_KEY doesn't look right (should be the long code, 87 characters). Re-paste it from notification-keys.txt.");
if (Buffer.from(VPRIV, "base64url").length !== 32) fail("VAPID_PRIVATE_KEY doesn't look right (should be the short code, 43 characters). Re-paste it from notification-keys.txt.");
try { admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL }); }
catch (e) { fail(`Firebase rejected the key: ${e.message}`); }
const db = admin.database();
try { webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@scorecery.net", VPUB, VPRIV); }
catch (e) { fail(`Notification keys rejected: ${e.message}`); }
try { await keys("globalSettings"); }
catch (e) { fail(`Couldn't read Firebase with this key: ${e.message}. Make sure the key is for rwc-picks and wasn't deleted.`); }

// ── helpers ────────────────────────────────────────────────────────────────
const val = async (p) => (await db.ref(p).once("value")).val();
async function keys(p) {
  const tok = (await admin.app().options.credential.getAccessToken()).access_token;
  const r = await fetch(`${DB_URL}/${p.split("/").map(encodeURIComponent).join("/")}.json?shallow=true&access_token=${tok}`);
  if (!r.ok) throw new Error(`shallow ${p}: ${r.status}`);
  return Object.keys((await r.json()) || {});
}
const ET = "America/New_York";
const fmt = (ts, o) => new Date(ts).toLocaleString("en-US", { timeZone: ET, ...o });
const etTime = (ts) => fmt(ts, { hour: "numeric", minute: "2-digit" }).replace(":00", "") + " ET";
const etDay = (ts) => fmt(ts, { weekday: "short" });
const etDayTime = (ts) => `${etDay(ts)} ${etTime(ts)}`;
const etDate = (ts) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ET, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ts)).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; };
const etHour = (ts) => Number(fmt(ts, { hour: "numeric", hour12: false })) % 24;
function etAt(dateStr, hour) {                 // "2026-12-20", 10 → that moment in New York
  const [y, m, d] = dateStr.split("-").map(Number); let t = Date.UTC(y, m - 1, d, hour + 5);
  if (etHour(t) !== hour) t -= H; return t;
}
const until = (ms) => { const m = Math.max(1, Math.round(ms / 60e3)); if (m < 60) return `${m} min`; const h = Math.round(m / 30) / 2; return `${h} hr`; };
const ord = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const safe = (k) => String(k).replace(/[.#$\[\]/]/g, "_");
const done = (p, cfg) => !!(p && p.side && (!cfg.conf || Number(p.conf)));
const ranksOf = (scores) => {           // {uid: points} → {uid: rank} (ties share a rank)
  const arr = Object.entries(scores || {}).map(([u, s]) => [u, Number(s) || 0]).sort((a, b) => b[1] - a[1]);
  const r = {}; arr.forEach(([u, s], i) => { r[u] = i && s === arr[i - 1][1] ? r[arr[i - 1][0]] : i + 1; }); return r;
};
const names = {};
async function nameOf(uid) { if (!(uid in names)) names[uid] = (await val(`users/${uid}/username`)) || "Someone"; return names[uid]; }
function matchup(x, cfg) {
  if (x.nick) return x.nick;
  const a = x.awayAbbrev || x.away, h = x.homeAbbrev || x.home;
  return cfg && cfg.hub === "epl" ? `${h} vs ${a}` : `${a} @ ${h}`;
}

// ── sending ────────────────────────────────────────────────────────────────
const users = {};
async function userOf(uid) {
  if (!users[uid]) users[uid] = Promise.all([val(`users/${uid}/push`), val(`users/${uid}/notify`)]).then(([p, n]) => ({ push: p || {}, prefs: n || {} }));
  return users[uid];
}
let sent = 0, skipped = 0;
const QUEUE = [], OWED = {};          // OWED[uid] = {groupId: 1} for groups still needing picks → app badge
const LOGS = [];                      // notifyLog writes, saved only after the pushes go out
async function send(uid, cat, payload) { QUEUE.push([uid, cat, payload]); }
async function deliver(uid, cat, payload) {
  payload = { ...payload, badge: Object.keys(OWED[uid] || {}).length };
  const u = await userOf(uid);
  if (u.prefs[cat] === false || !Object.keys(u.push).length) { skipped++; return; }
  for (const [id, s] of Object.entries(u.push)) {
    if (DRY) { console.log(`[dry] ${cat} → ${uid}: ${payload.title} — ${payload.body}`); sent++; continue; }
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 6 * H / 1000, urgency: "high" }); sent++; }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await db.ref(`users/${uid}/push/${id}`).remove();
      else console.warn("push failed", uid, e.statusCode || e.message);
    }
  }
}

// ── weekly pools: NFL, CFB, Premier League, Bowl Season ─────────────────────
async function weekly(ctx, pid) {
  const cfg = WEEKLY[pid], { gid, gname, players, log, quiet, link } = ctx;
  let base = `groups/${gid}/data/${cfg.node}`;
  const top = await keys(base).catch(() => []);
  if (!top.length) return;
  // Read the same place the pool page does: the current season sits at the root, and
  // seasons/<year> is used only when the root has no games (same rule as poolrefresh.mjs).
  if (!top.includes("games") && top.includes("seasons")) { const ys = (await keys(`${base}/seasons`)).sort(); if (ys.length) base += `/seasons/${ys.at(-1)}`; }
  const [games, results, locked, labels, bracket, scores] = await Promise.all(
    ["games", "results", "locked", "meta/weekLabels", "bracket/cfg"].map((k) => val(`${base}/${k}`)).concat(val(`groups/${gid}/data/${cfg.hub}/playerscores`)));
  const picksCache = {};
  const picksOf = async (w) => (picksCache[w] ??= (await val(`${base}/picks/${w}`)) || {});
  const once = async (key, fn) => { if (log[key]) return; log[key] = NOW; if (!quiet) await fn(); };
  const at = (uid, w, g) => link(uid) + `&week=${encodeURIComponent(w)}` + (g ? `&game=${encodeURIComponent(g)}` : "");

  for (const [w, gs] of Object.entries(games || {})) {
    const list = Object.entries(gs || {}).filter(([, x]) => x && x.away && x.home)
      .map(([id, x]) => ({ id, ...x, ts: Number(x.kickoffTs) || 0 })).filter((x) => x.ts).sort((a, b) => a.ts - b.ts);
    if (!list.length) continue;
    const first = list[0].ts, last = list.at(-1).ts, wk = safe(w);
    const label = (labels && labels[w]) || (cfg.bowl ? "Bowl games" : w);
    const res = (results && results[w]) || {};
    const wkLocked = !!(locked && locked[w]);
    // Picks still owed this coming week (for the badge on the app icon).
    const upcoming = list.filter((x) => x.ts > NOW && x.ts - NOW < 7 * D);
    if (upcoming.length && !wkLocked) {
      const pk = await picksOf(w);
      for (const uid of players) if (upcoming.some((x) => !done((pk[uid] || {})[x.id], cfg))) (OWED[uid] ||= {})[gid] = 1;
    }

    // 🏈 New slate
    if (first > NOW && first - NOW < 8 * D) await once(`${wk}~slate`, async () => {
      let title, body;
      const opener = `${matchup(list[0], cfg)}, ${etDayTime(first)}`;
      if (pid === "nfl") { title = `🏈 ${label} is set`; body = `${plural(list.length, "game", "games")} with lines. Kicks off with ${opener}.`; }
      else if (pid === "cfb") { title = `🏈 ${label} slate is in`; body = `${plural(list.length, "game", "games")} — make your picks and set your confidence points. First kickoff ${etDayTime(first)}.`; }
      else if (pid === "epl") {
        const mid = ["Tue", "Wed", "Thu"].includes(etDay(first));
        title = `⚽ ${mid ? "Midweek round: " : ""}${label} fixtures are in`; body = `${plural(list.length, "match", "matches")}, starting with ${opener}. Call the draws for bonus points.`;
      } else { title = `🏈 Bowl picks are open`; body = `${plural(list.length, "bowl game", "bowl games")} to pick. First up: ${opener}.`; }
      for (const uid of players) await send(uid, "slate", { title, body: `${gname}: ${body}`, url: at(uid, w), tag: `slate-${gid}-${pid}-${wk}` });
    });

    if (wkLocked && NOW > last) { /* week closed */ } else {
      // ⏰ Games you haven't picked that kick off within 2 hours
      const soon = list.filter((x) => x.ts > NOW && x.ts - NOW <= 2 * H);
      if (soon.length) {
        const picks = await picksOf(w), t0 = soon[0].ts;
        for (const uid of players) {
          const mine = picks[uid] || {};
          const open = soon.filter((x) => !done(mine[x.id], cfg));
          if (!open.length) continue;
          const key = `${wk}~lock~${t0}~${uid}`; if (log[key]) continue; log[key] = NOW; if (quiet) continue;
          const noConf = cfg.conf && open.every((x) => mine[x.id] && mine[x.id].side);
          let title, body;
          if (noConf) { title = `⏰ Set your confidence points`; body = `You picked ${open.length === 1 ? matchup(open[0], cfg) : plural(open.length, "game", "games")} but haven't set confidence — it locks in ${until(t0 - NOW)}.`; }
          else if (open.length === 1) {
            const g = open[0];
            title = cfg.bowl ? `🏟️ ${g.nick || matchup(g, cfg)} kicks off in ${until(g.ts - NOW)}` : `⏰ ${matchup(g, cfg)} locks in ${until(g.ts - NOW)}`;
            body = cfg.bowl ? `You haven't picked ${g.awayAbbrev || g.away} vs ${g.homeAbbrev || g.home} yet.` : `You haven't picked it yet.`;
          } else { title = `⏰ ${plural(open.length, "pick", "picks")} lock in ${until(t0 - NOW)}`; body = `${open.slice(0, 3).map((g) => matchup(g, cfg)).join(", ")}${open.length > 3 ? "…" : ""} — still not picked.`; }
          await send(uid, "lock", { title, body: `${gname} · ${cfg.name}: ${body}`, url: at(uid, w, open[0].id), tag: `lock-${gid}-${pid}-${wk}` });
        }
      }
      // ☀️ Game-day digest: NFL Sundays and bowl days, 10am–noon ET
      const today = etDate(NOW), h = etHour(NOW);
      if ((pid === "nfl" && etDay(NOW) === "Sun" || cfg.bowl) && h >= 10 && h < 12) {
        const todays = list.filter((x) => etDate(x.ts) === today && x.ts > NOW);
        if (todays.length && todays[0].ts - NOW > H) {
          const picks = await picksOf(w);
          for (const uid of players) {
            const open = todays.filter((x) => !done((picks[uid] || {})[x.id], cfg));
            if (!open.length) continue;
            const key = `digest~${today}~${uid}`; if (log[key]) continue; log[key] = NOW; if (quiet) continue;
            const title = cfg.bowl ? `☀️ ${plural(todays.length, "bowl", "bowls")} today` : `☀️ Sunday slate: ${plural(open.length, "pick", "picks")} to make`;
            const body = cfg.bowl ? `You haven't picked ${open.length === todays.length ? (open.length === 1 ? "it" : "any of them") : plural(open.length, "of them", "of them")} yet — ${open[0].nick || matchup(open[0], cfg)} is first at ${etTime(open[0].ts)}.`
                                  : `You've picked ${todays.length - open.length} of ${todays.length}. First kickoff ${etTime(todays[0].ts)}.`;
            await send(uid, "lock", { title, body: `${gname}: ${body}`, url: at(uid, w, open[0].id), tag: `digest-${gid}-${pid}` });
          }
        }
      }
    }

    // 🎯 Game results: as each set of games (same kickoff window) goes final, how your
    // picks did, and a note when you move into the top 3. The set that finishes the week
    // (or, for bowls, the day) is left to the week-final / bowl-day recap below.
    {
      const slots = [];
      for (const x of list) { const s = slots.at(-1); if (s && x.ts - s[0].ts <= 90 * 60e3) s.push(x); else slots.push([x]); }
      const lastDay = (d) => list.filter((x) => etDate(x.ts) === d).at(-1);
      for (const sl of slots) {
        const t0 = sl[0].ts, tEnd = sl.at(-1).ts;
        if (!sl.every((x) => res[x.id]) || NOW - tEnd > 12 * H) continue;
        if (!cfg.bowl && sl.includes(list.at(-1))) continue;                       // week final covers it
        if (cfg.bowl && sl.includes(lastDay(etDate(tEnd)))) continue;              // bowl-day recap covers it
        await once(`${wk}~slot~${t0}`, async () => {
          const picks = await picksOf(w), rk = ranksOf(scores), prev = log["~rkslot"] || {};
          const when = sl.length === 1 ? matchup(sl[0], cfg) : `the ${etTime(t0).replace(" ET", "")} games`;
          for (const uid of players) {
            const mine = picks[uid] || {}; let wn = 0, ls = 0, pu = 0;
            sl.forEach((x) => { const p = mine[x.id], r = res[x.id]; if (!done(p, cfg)) return; if (r === "push") pu++; else if (p.side === r) wn++; else ls++; });
            if (!wn && !ls && !pu) continue;                                        // no picks in this set
            const now = rk[uid], was = prev[uid], up = now && was && now < was && now <= 3;
            let title;
            if (sl.length === 1) { const p = mine[sl[0].id], team = p.side === "home" ? (sl[0].homeAbbrev || sl[0].home) : p.side === "away" ? (sl[0].awayAbbrev || sl[0].away) : "draw";
              title = pu ? `➖ ${when} landed on the number` : p.side === "draw" ? (wn ? `✅ Your draw call in ${when} came in` : `❌ ${when} didn't end in a draw`) : wn ? `✅ Your ${team} pick won` : `❌ Your ${team} pick lost`; }
            else title = `${wn >= ls ? "✅" : "❌"} You went ${wn}–${ls}${pu ? `–${pu}` : ""} in ${when}`;
            const body = `${gname} · ${cfg.name}${up ? `: you moved up to ${ord(now)}${now === 1 ? " 👑" : ""}.` : now ? `: you're ${ord(now)}.` : "."}`;
            await send(uid, "games", { title, body, url: at(uid, w), tag: `slot-${gid}-${pid}-${wk}` });
          }
          log["~rkslot"] = rk;
        });
      }
    }

    // 📊 Bowl-day recap: once every bowl that day is final
    if (cfg.bowl) {
      const days = [...new Set(list.map((x) => etDate(x.ts)))];
      for (const d of days) {
        const dg = list.filter((x) => etDate(x.ts) === d);
        if (!dg.every((x) => res[x.id]) || NOW - dg.at(-1).ts > 2 * D) continue;
        await once(`${wk}~day~${d}`, async () => {
          const picks = await picksOf(w), rk = ranksOf(scores);
          for (const uid of players) {
            const mine = picks[uid] || {}; let wn = 0, ls = 0;
            if (!dg.some((x) => done(mine[x.id], cfg))) continue;      // didn't play that day
            dg.forEach((x) => { const p = mine[x.id]; if (!done(p, cfg)) return; if (p.side === res[x.id]) wn++; else if (res[x.id] !== "push") ls++; });
            const pos = rk[uid] ? ` You're ${ord(rk[uid])} overall.` : "";
            await send(uid, "results", { title: `📊 Bowl recap: you went ${wn}–${ls}`, body: `${gname}: ${plural(dg.length, "bowl", "bowls")} wrapped up ${fmt(dg[0].ts, { weekday: "long", timeZone: ET })}.${pos}`, url: link(uid), tag: `recap-${gid}` });
          }
        });
      }
    }

    // ✅ Week final: your record, who won the week, where you stand
    const final = wkLocked || list.every((x) => res[x.id]);
    if (!cfg.bowl && final && NOW - last < 3 * D) await once(`${wk}~final`, async () => {
      const picks = await picksOf(w), st = {};
      for (const uid of players) {
        const mine = picks[uid] || {}; let pts = 0, wn = 0, ls = 0, dr = 0;
        list.forEach((x) => { const p = mine[x.id], r = res[x.id]; if (!done(p, cfg) || !r) return;
          const c = cfg.conf ? Number(p.conf) || 0 : Number(p.conf) || 1;
          if (r === "push") pts += c / 2; else if (p.side === r) { pts += c; wn++; if (r === "draw") dr++; } else ls++; });
        st[uid] = { pts, wn, ls, dr };
      }
      const best = Math.max(...Object.values(st).map((s) => s.pts));
      const winners = Object.keys(st).filter((u) => st[u].pts === best && best > 0);
      const wnames = await Promise.all(winners.map(nameOf));
      const rk = ranksOf(scores), prev = log["~ranks"] || {};
      for (const uid of players) {
        const s = st[uid], me = winners.includes(uid);
        const rec = `${s.wn}–${s.ls}${cfg.conf ? ` (${s.pts} pts)` : ""}${pid === "epl" && s.dr ? `, ${plural(s.dr, "draw", "draws")} called` : ""}`;
        const tookLead = rk[uid] === 1 && prev[uid] && prev[uid] !== 1;
        const title = me ? `🏆 You won ${label}!${tookLead ? " 👑 And you're in 1st" : ""}` : tookLead ? `👑 You took 1st after ${label}` : `✅ ${label} is final — you went ${rec}`;
        let body = (tookLead && !me ? `You went ${rec}. ` : "") + (me ? `You went ${rec}${winners.length > 1 ? ` (tied with ${wnames.filter((n, i) => winners[i] !== uid).join(", ")})` : ""}.`
                      : winners.length ? `${wnames.join(" & ")} won the ${cfg.unit} with ${cfg.conf ? best + " pts" : st[winners[0]].wn + " right"}.` : "");
        if (rk[uid]) {
          const was = prev[uid], now = rk[uid];
          body += ` You're ${ord(now)} overall${was && was !== now ? (now < was ? ` (up ${was - now})` : ` (down ${now - was})`) : ""}.`;
        }
        await send(uid, "results", { title, body: `${gname}: ${body.trim()}`, url: at(uid, w), tag: `final-${gid}-${pid}-${wk}` });
      }
      log["~ranks"] = rk;
    });
  }

  // 🏆 Bowl Season's CFP bracket
  if (bracket) {
    const lock = Math.min(...[bracket.lockTs, bracket.firstKick].map(Number).filter((n) => n > 0));
    if (isFinite(lock)) {
      if (lock > NOW && !bracket.locked) {
        const bp = (await val(`${base}/bracket/picks`)) || {};
        for (const uid of players) {
          const n = Object.keys(bp[uid] || {}).length;
          if (n >= BRACKET_GAMES) continue;
          if (lock - NOW < 7 * D) (OWED[uid] ||= {})[gid] = 1;
          if (n === 0 && lock - NOW <= D) {
            const key = `bracket~empty~${lock}~${uid}`; if (log[key]) continue; log[key] = NOW; if (quiet) continue;
            await send(uid, "lock", { title: `🏆 Your CFP bracket locks in ${until(lock - NOW)}`, body: `${gname}: you haven't filled it out yet — it's half the pool.`, url: link(uid) + "&tab=bracket", tag: `bracket-${gid}` });
          } else if (n > 0 && lock - NOW <= 3 * H) {
            const key = `bracket~partial~${lock}~${uid}`; if (log[key]) continue; log[key] = NOW; if (quiet) continue;
            await send(uid, "lock", { title: `🏆 Your bracket is missing ${plural(BRACKET_GAMES - n, "pick", "picks")}`, body: `${gname}: it locks at ${etTime(lock)}.`, url: link(uid) + "&tab=bracket", tag: `bracket-${gid}` });
          }
        }
      }
      if (NOW >= lock && NOW - lock < 6 * H) await once(`bracket~revealed~${lock}`, async () => {
        for (const uid of players) await send(uid, "results", { title: `🔒 Brackets are locked`, body: `${gname}: see everyone's CFP picks now.`, url: link(uid) + "&tab=bracket", tag: `bracket-${gid}` });
      });
    }
  }
}

// ── any pool: opens, locks today, and the winner ────────────────────────────
async function anyPool(ctx, pid, dates, status) {
  const lib = LIBRARY[pid], { gid, gname, players, log, quiet, link } = ctx;
  const name = (WEEKLY[pid] && WEEKLY[pid].name) || lib.name, icon = lib.icon || "🏆";
  const once = async (key, fn) => { if (log[key]) return; log[key] = NOW; if (!quiet) await fn(); };
  const open = dates.openDate || lib.openDate, lock = dates.lockDate || lib.lockDate;
  // Opens and lock-day nudges are for one-off events; weekly pools nudge per game instead.
  if (!WEEKLY[pid] && status !== "complete") {
    if (open && NOW >= etAt(open, 10) && NOW < etAt(open, 10) + 2 * D) await once(`open~${open}`, async () => {
      for (const uid of players) await send(uid, "pools", { title: `🆕 ${icon} ${name} is open`, body: `${gname}: get your picks in${lock ? ` before ${fmt(etAt(lock, 12), { weekday: "long" })}` : ""}.`, url: link(uid), tag: `open-${gid}-${pid}` });
    });
    if (lock && NOW >= etAt(lock, 8) && etDate(NOW) === lock) await once(`lockday~${lock}`, async () => {
      for (const uid of players) await send(uid, "pools", { title: `🔒 ${icon} ${name} locks today`, body: `${gname}: last chance to make or change your picks.`, url: link(uid), tag: `lockday-${gid}-${pid}` });
    });
  }
  // Winner, once the pool records its result.
  const r = (await val(`groups/${gid}/data/${(WEEKLY[pid] && WEEKLY[pid].hub) || pid}/results`)) || {};
  if (r.first) await once(`winner~${r.first}`, async () => {
    const wname = await nameOf(r.first);
    const place = (uid) => r.first === uid ? 1 : r.second === uid ? 2 : r.third === uid ? 3 : (r.ranks && Number(r.ranks[uid])) || 0;
    for (const uid of players) {
      const p = place(uid);
      if (p === 1) await send(uid, "standings", { title: `🏆 You won ${name}!`, body: `${gname}: champion. It's in your trophy case.`, url: link(uid), tag: `winner-${gid}-${pid}` });
      else await send(uid, "standings", { title: `🏁 ${name} is final — ${wname} wins`, body: `${gname}: ${p ? `you finished ${ord(p)}${p <= 3 ? " — a podium!" : "."}` : "see the final standings."}`, url: link(uid), tag: `winner-${gid}-${pid}` });
    }
  });
}

// ── reminders an admin sends from a pool's admin screen ─────────────────────
// The admin's tap writes groups/<gid>/data/pushQueue/<id> = {pid, to: "missing" | "all",
// text, by, at} (the database rules let only the group's admins write there). Each pass
// sends them as push alerts, records the result in groups/<gid>/data/pushLog/<id> for the
// admin screen, and removes the request. At most 4 per pool per day, so nobody is spammed.
const EVENT_PICKS = { cws: "cws2026", masters: "masters2026", wimbledon: "wimbledon", usopen: "usopen",
  hrderby: "hrderby", wc: "wc2026", rwc: "rwc" };
const ADMIN_PER_DAY = 4;
function hasPicks(picks, uid) {             // event pools key picks by account id, as is or lowercased
  const v = picks && (picks[uid] || picks[uid.toLowerCase()]);
  return !!(v && (typeof v !== "object" || Object.keys(v).length));
}
async function missingFor(gid, pid, players) {
  if (WEEKLY[pid]) {
    const cfg = WEEKLY[pid], base = `groups/${gid}/data/${cfg.node}`;
    const [games, locked] = await Promise.all([val(`${base}/games`), val(`${base}/locked`)]);
    // The next week with games still to kick off, and anyone missing a pick in it.
    let best = null;
    for (const [w, gs] of Object.entries(games || {})) {
      if (locked && locked[w]) continue;
      const up = Object.entries(gs || {}).filter(([, x]) => x && x.away && x.home && Number(x.kickoffTs) > NOW).map(([id]) => id);
      if (!up.length) continue;
      const first = Math.min(...Object.values(gs).map((x) => Number(x && x.kickoffTs) || Infinity));
      if (!best || first < best.first) best = { w, up, first };
    }
    if (!best) return { list: [], what: null };
    const pk = (await val(`${base}/picks/${best.w}`)) || {};
    return { list: players.filter((uid) => best.up.some((id) => !done((pk[uid] || {})[id], cfg))), what: best.w };
  }
  if (pid === "nbasummer") {
    const base = `groups/${gid}/data/nbasummer`, ids = (await val(`${base}/meta/dayIds`)) || [];
    const day = (Array.isArray(ids) ? ids : Object.values(ids)).slice(-1)[0];
    if (!day) return { list: [], what: null };
    const pk = (await val(`${base}/picks/${day}`)) || {};
    return { list: players.filter((uid) => !hasPicks(pk, uid)), what: day };
  }
  if (EVENT_PICKS[pid]) {
    const pk = (await val(`groups/${gid}/data/${EVENT_PICKS[pid]}/picks`)) || {};
    return { list: players.filter((uid) => !hasPicks(pk, uid)), what: pid };
  }
  return null;                              // this pool can't tell who's missing: everyone only
}
async function adminReminders(ctxBase, queue, L) {
  const { gid, gname, players } = ctxBase;
  const log = L["~admin"] || (L["~admin"] = {});
  for (const [id, r] of Object.entries(queue || {})) {
    const done1 = async (res) => {
      if (DRY) { console.log("[dry] reminder", gid, id, JSON.stringify(res)); return; }
      await db.ref(`groups/${gid}/data/pushLog/${id}`).set({ ...res, pid: r.pid || "", to: r.to || "", text: String(r.text || "").slice(0, 140), by: r.by || "", at: Number(r.at) || NOW, sentAt: NOW });
      await db.ref(`groups/${gid}/data/pushQueue/${id}`).remove();
    };
    const pid = String(r && r.pid || ""), lib = LIBRARY[pid] || WEEKLY[pid];
    if (!lib || (r.to !== "missing" && r.to !== "all")) { await done1({ n: 0, error: "Unknown pool or kind" }); continue; }
    const today = Object.keys(log).filter((k) => k.startsWith(pid + "~") && NOW - log[k] < D).length;
    if (today >= ADMIN_PER_DAY) { await done1({ n: 0, error: `Limit reached: ${ADMIN_PER_DAY} reminders a day for each pool` }); continue; }
    const text = String(r.text || "").replace(/\s+/g, " ").trim().slice(0, 140);
    const name = lib.name || pid;
    const url = (LIBRARY[pid] || {}).url || `${pid}.html`;
    const link = (uid) => `${SITE}/${encodeURI(url)}?group=${encodeURIComponent(gid)}&user=${encodeURIComponent(uid)}`;
    let to = players, title, body, cat;
    if (r.to === "missing") {
      const m = await missingFor(gid, pid, players);
      if (!m) { await done1({ n: 0, error: "This pool can't tell who still needs picks" }); continue; }
      to = m.list;
      title = `⏰ ${name}: your picks aren't in yet`;
      body = text || `${gname}: make your picks before they lock.`;
      cat = "lock";
    } else {
      if (!text) { await done1({ n: 0, error: "Message was empty" }); continue; }
      title = `📣 ${gname} · ${name}`; body = text; cat = "pools";
    }
    let reach = 0;
    for (const uid of to) {
      const u = await userOf(uid);
      if (u.prefs[cat] !== false && Object.keys(u.push).length) reach++;
      await send(uid, cat, { title, body, url: link(uid), tag: `adm-${gid}-${id}` });
    }
    log[`${pid}~${safe(id)}`] = NOW;
    await done1({ n: to.length, reach });
    console.log(`admin reminder ${gid}/${pid} (${r.to}): ${to.length} players, ${reach} with alerts on`);
  }
  // Keep the last 20 results for the admin screen.
  const pl = (await val(`groups/${gid}/data/pushLog`)) || {}, old = Object.keys(pl).sort((a, b) => (pl[b].sentAt || 0) - (pl[a].sentAt || 0)).slice(20);
  if (old.length && !DRY) { const up = {}; old.forEach((k) => up[k] = null); await db.ref(`groups/${gid}/data/pushLog`).update(up); }
}

// ── main ───────────────────────────────────────────────────────────────────
const [poolDates, globalStatuses] = await Promise.all([val("globalSettings/poolDates"), val("globalSettings/statuses")]);
const gids = await keys("groups");
for (const gid of gids) {
  const [players, pools, gname, statuses, logs] = await Promise.all(
    [`groups/${gid}/players`, `groups/${gid}/pools`, `groups/${gid}/name`, `groups/${gid}/data/statuses`, `notifyLog/${gid}`].map(val));
  const L = logs || {}, groupNew = !logs;
  const ctxBase = { gid, gname: gname || "Your group", players: (Array.isArray(players) ? players : Object.values(players || {})).filter(Boolean) };
  for (const pid of (Array.isArray(pools) ? pools : Object.values(pools || {}))) {
    if (!LIBRARY[pid] && !WEEKLY[pid]) continue;
    const dates = (poolDates || {})[pid] || {};
    if (dates.archivedAt) continue;
    const status = (statuses || {})[pid] || (globalStatuses || {})[pid] || "";
    const log = L[pid] || (L[pid] = {});
    const quiet = groupNew || !Object.keys(log).length;      // first sight of this pool: log silently
    const url = (LIBRARY[pid] || {}).url || `${pid}.html`;
    const ctx = { ...ctxBase, log, quiet, link: (uid) => `${SITE}/${encodeURI(url)}?group=${encodeURIComponent(gid)}&user=${encodeURIComponent(uid)}` };
    try {
      if (WEEKLY[pid] && status !== "complete") await weekly(ctx, pid);
      await anyPool(ctx, pid, dates, status);
    } catch (e) { console.warn("pool", gid, pid, e.message); }
    if (quiet && !Object.keys(log).length) log["~seen"] = NOW;     // remember we've looked
  }
  try { const pq = await val(`groups/${gid}/data/pushQueue`); if (pq) await adminReminders(ctxBase, pq, L); }
  catch (e) { console.warn("admin reminders", gid, e.message); }
  for (const pid of Object.keys(L)) for (const k of Object.keys(L[pid] || {})) if (k !== "~ranks" && typeof L[pid][k] === "number" && NOW - L[pid][k] > 30 * D) delete L[pid][k];
  if (!DRY && Object.keys(L).length) LOGS.push([`notifyLog/${gid}`, L]);
}
// ── Prophescore: Large edges, once per game, to players who opted in ─────────
try {
  const now = (await val("ps/now")) || {}, plog = (await val("notifyLog/_ps")) || {}, fresh = [];
  const NAME = { nfl: "NFL", cfb: "CFB", cbb: "CBB", nhl: "NHL", epl: "EPL" };
  for (const [sp, n] of Object.entries(now)) {
    if (!n || NOW - (n.t || 0) > 12 * H) continue;
    for (const g of n.games || []) {
      if (g.st !== "pre" || (g.tier || 0) < 3 || g.ko - NOW > 6 * H || g.ko < NOW || plog[g.id]) continue;
      const team = g.side === "home" ? g.h.ab : g.side === "away" ? g.a.ab : "Draw";
      fresh.push({ id: g.id, sp, title: `Prophescore ${NAME[sp] || sp.toUpperCase()}: ${team} ${g.line}`,
        body: `Large edge (${String(g.txt).replace(" pts", " pt")}) · ${g.a.ab} at ${g.h.ab}, ${etDayTime(g.ko)}${g.move > 0 ? " · line moving toward the model" : ""}`,
        url: `${SITE}/ps${sp}.html`, tag: `ps-${g.id}` });
    }
  }
  if (fresh.length) {
    const uids = await keys("users"), opted = [];
    for (const uid of uids) if ((await val(`users/${uid}/notify/psedge`)) === true) opted.push(uid);
    for (const f of fresh) { for (const uid of opted) await send(uid, "psedge", f); plog[f.id] = NOW; }
    console.log(`prophescore: ${fresh.length} large edges → ${opted.length} players`);
  }
  for (const k of Object.keys(plog)) if (NOW - plog[k] > 10 * D) delete plog[k];
  if (!DRY) LOGS.push(["notifyLog/_ps", Object.keys(plog).length ? plog : null]);
} catch (e) { console.warn("prophescore alerts:", e.message); }

// Send everything queued, several at a time so a busy pass finishes well inside the loop's
// 3-minute limit. One bad send or read is logged and skipped; it never stops the rest.
// The log is saved only after this, so a run cut off mid-send repeats those alerts on the
// next pass (each carries a tag, so the phone replaces the copy) instead of losing them.
let qi = 0, late = 0;   // stop sending 150 s into the run, leaving time to save the log
async function worker() {
  while (qi < QUEUE.length) {
    const [uid, cat, payload] = QUEUE[qi++];
    if (process.uptime() > 150) { late++; continue; }
    try { await deliver(uid, cat, payload); } catch (e) { console.warn("deliver failed", uid, e && e.message || e); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
if (late) console.log(`::warning title=Scorecery alerts::ran out of time and dropped ${late} alerts`);
for (const [p, v] of LOGS) { try { await db.ref(p).set(v); } catch (e) { console.warn("log save failed", p, e.message); } }
// Health check for the owner's Admin tab: when alerts last finished a pass, and how it went.
if (!DRY) await db.ref("ops/health/notify").set({ t: Date.now(), sent, skipped, groups: gids.length, late: late || null }).catch(() => {});
console.log(`done: ${sent} sent, ${skipped} skipped (no phone or muted), ${gids.length} groups`);
process.exit(0);
