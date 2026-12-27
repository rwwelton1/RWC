// Scorecery pool refresh. Runs in the notify job, before notify.mjs.
//
// Pool standings and results are worked out by each pool's own page (Bowl Season.html,
// cfbpool.html, ...). Until now that only happened while someone had Scorecery open: the
// hub opened the pool page invisibly so it could post ESPN finals and update standings.
// This script does the same thing on the server, every run, with nobody's app open:
//
//   1. finds groups whose pool has a game that kicked off in the last 7 hours
//   2. loads that pool's own page (from this repo) in a headless page (jsdom)
//   3. lets the page do exactly what an admin's open page does: pull the ESPN
//      scoreboard, post finals (results + scores), playoff bracket results,
//      and recompute the hub standings (playerscores, playerstats, seasonMeta)
//
// Because the page's own code does the work, the results and standings match the app
// exactly, and any change to a pool page is picked up automatically.
//
// The page talks to Firebase through firebase-admin. Its writes are only allowed under
// groups/<that group>/; anything else is skipped and logged.
//
// Secret: FIREBASE_SERVICE_ACCOUNT. DRY_RUN=1 prints writes instead of making them.
// ONLY_GROUP=<id> limits a run to one group. FORCE=1 ignores the "game in the last
// 7 hours" check (handy with workflow_dispatch). VERBOSE=1 prints page errors.

import { readFileSync, existsSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DB_URL = "https://rwc-picks-default-rtdb.firebaseio.com";
const SITE = "https://scorecery.net/";
const H = 3600e3;

// Hub pool id → where its pool data lives and which page runs it.
export const POOLS = {
  bowl: { node: "bowlpool", page: "Bowl Season.html", espn: "football/college-football", bracket: true },
  cfb:  { node: "cfbpool",  page: "cfbpool.html",     espn: "football/college-football" },
  nfl:  { node: "nflpool",  page: "nflpool.html",     espn: "football/nfl" },
  epl:  { node: "eplpool",  page: "eplpool.html",     espn: "soccer/eng.1" },
};
const BUSY_MS = 7 * H;          // same window the hub uses: kickoff within the last 7 hours
const PAGE_TIMEOUT = 45e3;      // give up on one page after this long
const RUN_BUDGET = 3 * 60e3;    // stop starting new pages after this long (the step has 4 minutes)

// ── kickoff time of a stored game (kickoffTs, or the older "Sat, Aug 29 at 12:00 PM" text) ──
export function kickoffOf(g) {
  if (!g) return 0;
  if (g.kickoffTs) return Number(g.kickoffTs) || 0;
  let s = String(g.kickoff || ""); if (!s) return 0;
  s = s.replace(/^[A-Za-z]+,?\s*/, "").replace(/\s+at\s+/, " ");
  const t = new Date(`${s} ${new Date().getFullYear()} EST`).getTime();
  return isNaN(t) ? 0 : t;
}

// Does this pool have something to do right now? Mirrors the hub's background check:
// a slate game kicked off in the last 7 hours (finals may need posting). For the bowl
// pool, a playoff game in the ESPN feed in that window counts too (bracket results).
export function poolBusy(games, now, extraTs = []) {
  for (const gs of Object.values(games || {}))
    for (const g of Object.values(gs || {})) {
      if (!g || !g.away || !g.home) continue;
      const ts = kickoffOf(g);
      if (ts && ts <= now && now - ts < BUSY_MS) return true;
    }
  return extraTs.some((ts) => ts && ts <= now && now - ts < BUSY_MS);
}

// NFL and EPL set themselves up: the pool page imports the next week once the last one is
// over (NFL: the Tuesday 6 AM ET after its last game; EPL: 2.5 hours after), keeps NFL
// spreads fresh for games 2 to 7 days out, and rolls over to a new season in the summer.
// Same tests the hub used, so the page runs even when nobody opens the app.
function etTueSix(ts) {
  let t = Math.ceil(ts / H) * H; const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", hour12: false });
  for (let i = 0; i < 24 * 9; i++, t += H) { const p = Object.fromEntries(f.formatToParts(new Date(t)).map((q) => [q.type, q.value])); if (p.weekday === "Tue" && (+p.hour % 24) === 6) return t; }
  return ts + 36 * H;
}
export function setupDue(pid, games, now) {
  if (pid !== "nfl" && pid !== "epl") return "";
  let mx = 0, up = false, sprd = false;
  for (const gs of Object.values(games || {})) for (const g of Object.values(gs || {})) {
    const ts = kickoffOf(g); if (ts > now) up = true; if (ts > mx) mx = ts; if (ts - now > 48 * H && ts - now < 7 * 24 * H) sprd = true;
  }
  if (!up && ((mx && now >= (pid === "nfl" ? etTueSix(mx) : mx + 2.5 * H) && now - mx < 21 * 24 * H) || (pid === "epl" && !mx))) return "set";
  const m = new Date(now).getMonth();
  if (!up && (!mx || now - mx > 60 * 24 * H) && (pid === "nfl" ? (m >= 7 && m <= 8) : m === 7)) return "roll";
  if (pid === "nfl" && sprd) return "spr";
  return "";
}
const SETUP_GAP = { set: 30 * 60e3, roll: 12 * H, spr: 6 * H };   // how often to try each

// Is this pool over or put away for this group? (hub: poolArchived / a recorded result)
export function poolFinished(hub) {
  hub = hub || {};
  const m = hub.meta || {}, r = hub.results || {};
  return !!(hub.archivedAt || m.archivedAt || m.finalizedAt || r.first || r.finalizedAt ||
            (r.ranks && Object.keys(r.ranks).length));
}

// ── a firebase "compat" stand-in for the page, backed by firebase-admin ─────────────────
// The admin SDK's Reference API is the same shape as the browser compat API the pages use
// (on/once/off/set/update/remove/transaction/push/child/limitToLast), so refs pass straight
// through. Writes are checked against `allow` and tracked so we know when they've landed.
export function makeFirebaseShim(db, { allow, dry, log, uid = "scorecery-server" }) {
  const pending = new Set(), listeners = [], writes = [];
  let lastWrite = 0;
  const track = (p) => { pending.add(p); lastWrite = Date.now(); p.finally(() => { pending.delete(p); lastWrite = Date.now(); }).catch(() => {}); return p; };
  const okPath = (p) => allow(String(p || "").replace(/^\/+/, ""));
  const note = (kind, path, v) => { writes.push({ kind, path, v }); if (dry) log(`  [dry] ${kind} ${path} = ${JSON.stringify(v)?.slice(0, 160)}`); };
  const blocked = (kind, path) => { log(`  skipped ${kind} outside the group: ${path}`); return Promise.resolve(); };
  const done = (cb, p) => { p.then(() => cb && cb(null), (e) => cb && cb(e)); return p; };

  function wrap(ref, path) {
    const P = (sub) => (path ? `${path}/${sub}` : String(sub)).replace(/\/+/g, "/");
    const w = {
      get key() { return ref.key; },
      get parent() { return ref.parent ? wrap(ref.parent, path.split("/").slice(0, -1).join("/")) : null; },
      get root() { return wrap(db.ref(), ""); },
      toString() { return ref.toString(); },
      child: (sub) => wrap(ref.child(sub), P(sub)),
      limitToLast: (n) => wrapQuery(ref.limitToLast(n)),
      limitToFirst: (n) => wrapQuery(ref.limitToFirst(n)),
      orderByChild: (k) => wrapQuery(ref.orderByChild(k)),
      orderByKey: () => wrapQuery(ref.orderByKey()),
      once: (...a) => ref.once(...a),
      on: (ev, cb, ...rest) => { listeners.push(ref); return ref.on(ev, cb, ...rest); },
      off: (...a) => ref.off(...a),
      onDisconnect: () => ({ remove: () => Promise.resolve(), set: () => Promise.resolve(), cancel: () => Promise.resolve(), update: () => Promise.resolve() }),
      set(v, cb) {
        if (!okPath(path)) return done(cb, blocked("set", path));
        note("set", path, v); return done(cb, dry ? Promise.resolve() : track(ref.set(v)));
      },
      update(obj, cb) {
        const bad = Object.keys(obj || {}).filter((k) => !okPath(P(k)));
        if (bad.length) { bad.forEach((k) => blocked("update", P(k))); obj = Object.fromEntries(Object.entries(obj).filter(([k]) => !bad.includes(k))); }
        if (!Object.keys(obj).length) return done(cb, Promise.resolve());
        note("update", path || "/", obj); return done(cb, dry ? Promise.resolve() : track(ref.update(obj)));
      },
      remove(cb) {
        if (!okPath(path)) return done(cb, blocked("remove", path));
        note("remove", path, null); return done(cb, dry ? Promise.resolve() : track(ref.remove()));
      },
      transaction(fn, cb) {
        if (!okPath(path)) { const p = blocked("transaction", path); p.then(() => cb && cb(null, false, null)); return p; }
        if (dry) {
          return ref.once("value").then((sn) => {
            const nv = fn(sn.val()); const ok = nv !== undefined;
            if (ok) note("transaction", path, nv);
            cb && cb(null, ok, sn); return { committed: ok, snapshot: sn };
          });
        }
        note("transaction", path, "(fn)");
        const p = track(ref.transaction(fn));
        p.then((r) => cb && cb(null, r.committed, r.snapshot), (e) => cb && cb(e, false, null));
        return p;
      },
      push(v, cb) {
        const r = ref.push();
        const c = wrap(r, P(r.key));
        if (v === undefined) return c;
        const p = c.set(v, cb);
        c.then = p.then.bind(p); c.catch = p.catch.bind(p);
        return c;
      },
    };
    return w;
  }
  function wrapQuery(q) {
    return {
      once: (...a) => q.once(...a),
      on: (ev, cb, ...rest) => { listeners.push(q); return q.on(ev, cb, ...rest); },
      off: (...a) => q.off(...a),
      limitToLast: (n) => wrapQuery(q.limitToLast(n)),
      orderByChild: (k) => wrapQuery(q.orderByChild(k)),
    };
  }

  const user = { uid, displayName: "Scorecery", email: null, isAnonymous: false, getIdToken: () => Promise.resolve("") };
  const authObj = {
    currentUser: user,
    onAuthStateChanged(cb) { setTimeout(() => cb(user), 0); return () => {}; },
    signInWithPopup: () => Promise.reject(new Error("not on the server")),
    signInWithRedirect: () => Promise.reject(new Error("not on the server")),
    getRedirectResult: () => Promise.resolve({ user: null }),
    signOut: () => Promise.resolve(),
    setPersistence: () => Promise.resolve(),
  };
  const dbObj = { ref: (p) => { const s = String(p || "").replace(/^\/+|\/+$/g, ""); return wrap(s ? db.ref(s) : db.ref(), s); }, goOffline() {}, goOnline() {} };
  const auth = () => authObj;
  auth.GoogleAuthProvider = function () { this.setCustomParameters = () => {}; this.addScope = () => {}; };
  auth.Auth = { Persistence: { LOCAL: "local", SESSION: "session", NONE: "none" } };
  const database = () => dbObj;
  database.ServerValue = { TIMESTAMP: { ".sv": "timestamp" } };
  const firebase = { initializeApp: () => ({}), app: () => ({}), apps: [{}], database, auth };

  return {
    firebase, writes,
    idle: async (quietMs = 1500, maxMs = 15e3) => {
      const t0 = Date.now();
      while (Date.now() - t0 < maxMs) {
        if (pending.size) await Promise.allSettled([...pending]);
        if (!pending.size && Date.now() - lastWrite >= quietMs) return;
        await new Promise((r) => setTimeout(r, 200));
      }
    },
    detach: () => { listeners.forEach((r) => { try { r.off(); } catch {} }); listeners.length = 0; },
  };
}

// ── shared files the pages load: <script src="sccore.js?v=1">, pool.js, pool-football.js, ... ──
// jsdom here doesn't fetch scripts, so these are run in the page first, in the page's own order.
const SHARED_JS = /<script\s+src="((?:sccore|pool(?:-[a-z]+)?)\.js)(?:\?[^"]*)?"/g;
export function sharedJsFor(html, dir = HERE) {
  return [...String(html).matchAll(SHARED_JS)].map((m) => join(dir, m[1])).filter((p) => existsSync(p)).map((p) => readFileSync(p, "utf8"));
}

// ── run one pool page for one group, the way the hub's background refresh did ──────────
export async function runPage({ db, html, gid, pid, year = null, fetchImpl = fetch, dry = false, log = console.log, verbose = false, timeout = PAGE_TIMEOUT, extraJs = [], settle = 0 }) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const pool = POOLS[pid];
  const allow = (p) => p === `groups/${gid}` || p.startsWith(`groups/${gid}/`);
  const shim = makeFirebaseShim(db, { allow, dry, log });
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  vc.on("error", (...a) => errors.push(a.map(String).join(" ")));
  if (verbose) vc.on("warn", (...a) => log("  page warn:", ...a));

  // Only ESPN's public feeds go out; anything else the page asks for fails quietly.
  const pageFetch = (u, o) => {
    const url = String(u && u.url || u);
    if (!/^https:\/\/(site|sports\.core|site\.web)\.api\.espn\.com\//.test(url)) return Promise.reject(new TypeError("blocked on the server: " + url));
    return fetchImpl(url, o);
  };

  const url = `${SITE}${encodeURI(pool.page)}?group=${encodeURIComponent(gid)}${year ? `&year=${encodeURIComponent(year)}` : ""}`;
  let dom;
  const finished = new Promise((resolve) => {
    dom = new JSDOM(html, {
      url, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
      beforeParse(win) {
        win.firebase = shim.firebase;
        win.fetch = pageFetch;
        for (const k of ["Response", "Request", "Headers", "AbortController", "structuredClone", "TextEncoder", "TextDecoder"]) if (!win[k] && globalThis[k]) win[k] = globalThis[k];
        win.SC_BG = true;
        const noop = () => {};
        win.matchMedia = win.matchMedia || (() => ({ matches: false, media: "", addListener: noop, removeListener: noop, addEventListener: noop, removeEventListener: noop }));
        for (const k of ["IntersectionObserver", "ResizeObserver"]) win[k] = win[k] || class { observe() {} unobserve() {} disconnect() {} };
        win.scrollTo = noop; win.Element.prototype.scrollIntoView = noop; win.Element.prototype.scrollTo = noop;
        win.HTMLCanvasElement.prototype.getContext = () => null;
        win.HTMLMediaElement.prototype.play = () => Promise.resolve(); win.HTMLMediaElement.prototype.pause = noop;
        win.navigator.vibrate = () => false;
        win.alert = noop; win.confirm = () => false; win.prompt = () => null;
        win.Notification = win.Notification || { permission: "denied", requestPermission: () => Promise.resolve("denied") };
        for (const js of extraJs.concat(sharedJsFor(html))) { try { win.eval(js); } catch (e) { errors.push("helper script: " + e.message); } }
      },
    });
    resolve();
  });
  await finished;
  const win = dom.window;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  try {
    // Wait for the page to finish loading the group (same test as the hub's ?bg=1 script).
    const t0 = Date.now();
    while (true) {
      const st = win.eval("typeof ST==='undefined'?null:{b:!!ST.booting,w:!!ST._weekInit,n:(ST.weekIds||[]).length}");
      if (st && !st.b && st.w) break;
      if (st && !st.b && Date.now() - t0 > 8000 && !st.n) { log(`  ${gid}/${pid}: no weeks set up, nothing to do`); return { ok: true, writes: shim.writes, errors }; }
      if (Date.now() - t0 > timeout / 2) { log(`  ${gid}/${pid}: page didn't finish loading`); return { ok: false, writes: shim.writes, errors }; }
      await wait(250);
    }
    // Act as the group's admin page, as the hub's background refresh does.
    win.eval(`
      try{ isGroupAdminByUid=function(){ return true; }; }catch(e){}
      window.__scRefresh={posted:null};
      try{ if(typeof fetchScoreboard==="function") fetchScoreboard(); }catch(e){ console.error("fetchScoreboard: "+e.message); }
      try{ if(typeof brAutoResults==="function") brAutoResults(true); }catch(e){ console.error("brAutoResults: "+e.message); }
      try{ if(typeof scAutoRun==="function") scAutoRun(); }catch(e){ console.error("scAutoRun: "+e.message); }
    `);
    // Let the scoreboard come back and any finals land, then publish standings.
    await wait(1500 + settle);           // a week import fetches ESPN first, so give it longer
    await shim.idle(1500, Math.min(15e3, timeout / 3));
    win.eval(`try{ if(typeof publishSeasonToHub==="function") publishSeasonToHub(false); }catch(e){ console.error("publishSeasonToHub: "+e.message); }`);
    await wait(2000);                       // publishSeasonToHub waits 1.2 s before it writes
    await shim.idle(1500, Math.min(15e3, timeout / 3));
    return { ok: true, writes: shim.writes, errors };
  } finally {
    shim.detach();
    try { win.close(); } catch {}
    if (verbose && errors.length) errors.slice(0, 8).forEach((e) => log("  page error:", e.slice(0, 300)));
  }
}

const safeKey = (k) => String(k).replace(/[.#$\[\]\/]/g, "_");

export async function refreshAll({ db, keys, pages, extraJs = [], now = Date.now(), dry = false, force = false, only = "", verbose = false, fetchImpl = fetch, log = console.log }) {
  const val = async (p) => (await db.ref(p).once("value")).val();
  const t0 = Date.now();
  // Playoff games in the ESPN feed, for the bowl pool's bracket (one request per run).
  let cfpTs = null;
  async function cfpKickoffs() {
    if (cfpTs) return cfpTs;
    cfpTs = [];
    try {
      const y = new Date(now - 150 * 864e5).getFullYear();   // the season's starting year
      const d = await (await fetchImpl(`https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?year=${y}&seasontype=3&week=1&groups=80&limit=300`)).json();
      cfpTs = (d.events || []).filter((ev) => /playoff|\bCFP\b/i.test(JSON.stringify(((ev.competitions || [])[0] || {}).notes || []) + " " + (ev.name || "")))
        .map((ev) => new Date(ev.date).getTime() || 0);
    } catch (e) { log("ESPN playoff feed:", e.message); }
    return cfpTs;
  }

  const gids = only ? [only] : await keys("groups");
  const jobs = [];
  for (const gid of gids) {
    const gpools = (await val(`groups/${gid}/pools`)) || [];
    for (const pid of Object.values(gpools)) {
      if (!pages[pid]) continue;
      const hub = (await val(`groups/${gid}/data/${pid}`)) || {};
      if (poolFinished(hub)) continue;
      let base = `groups/${gid}/data/${POOLS[pid].node}`;
      const top = await keys(base); if (!top.length) continue;
      // The pages read the current season at the root; seasons/<year> only when opened with ?year=.
      let year = null;
      if (!top.includes("games") && top.includes("seasons")) { const ys = (await keys(`${base}/seasons`)).sort(); if (ys.length) { year = ys.at(-1); base += `/seasons/${year}`; } }
      const games = await val(`${base}/games`);
      const extra = POOLS[pid].bracket && top.includes("bracket") ? await cfpKickoffs() : [];
      if (force || poolBusy(games, now, extra)) { jobs.push({ gid, pid, year }); continue; }
      // Not busy: is a week, a spread refresh or a new season due (NFL, EPL)?
      const why = year ? "" : setupDue(pid, games, now);
      if (why) {
        const key = `ops/setup/${safeKey(gid)}~${pid}~${why}`, last = Number(await val(key)) || 0;
        if (now - last >= SETUP_GAP[why]) { jobs.push({ gid, pid, year, why }); if (!dry) await db.ref(key).set(now).catch(() => {}); }
      }
    }
  }
  log(jobs.length ? `Refreshing ${jobs.length} pool${jobs.length > 1 ? "s" : ""}: ${jobs.map((j) => `${j.gid}/${j.pid}${j.why ? ` (${j.why === "set" ? "next week" : j.why === "roll" ? "new season" : "spreads"})` : ""}`).join(", ")}` : "No pool has a game in the last 7 hours; nothing to refresh.");

  let fails = 0;
  for (const j of jobs) {
    if (Date.now() - t0 > RUN_BUDGET) { log(`Out of time; ${j.gid}/${j.pid} and the rest wait for the next run.`); break; }
    const t = Date.now();
    try {
      const r = await runPage({ db, html: pages[j.pid], gid: j.gid, pid: j.pid, year: j.year, dry, verbose, extraJs, fetchImpl, log, settle: j.why ? 6000 : 0 });
      const n = r.writes.length;
      log(`${j.gid}/${j.pid}: ${r.ok ? "done" : "incomplete"}, ${n} write${n === 1 ? "" : "s"}, ${((Date.now() - t) / 1000).toFixed(1)} s` +
        (r.errors.length ? `, ${r.errors.length} page error${r.errors.length > 1 ? "s" : ""}` : ""));
      if (!r.ok) fails++;
    } catch (e) { fails++; log(`::warning title=Scorecery pool refresh::${j.gid}/${j.pid}: ${e.message}`); }
  }
  return { jobs, fails };
}

// ── Prophescore: keep each sport's lines, model and best plays fresh ──────────────────────
// The sport pages publish ps/now/<sport> (what the hub shows and picks from), the market
// and model lines, final scores and the shared ratings, but only while someone has the
// page open. This opens each one on the server, signed in as the job, so the hub's lines
// stay current. Writes are limited to that sport's own data.
// One page serves every sport (ps.html?sport=nfl ...).
export const PS_FILE = "ps.html";
export const PS_PAGES = { nfl: "ps.html?sport=nfl", cfb: "ps.html?sport=cfb", cbb: "ps.html?sport=cbb", nhl: "ps.html?sport=nhl", epl: "ps.html?sport=epl" };
export async function runPsPage({ db, html, sport, fetchImpl = fetch, dry = false, log = console.log, timeout = 60e3, extraJs = [] }) {
  const { JSDOM, VirtualConsole } = await import("jsdom");
  const allow = (p) => p === `ps/now/${sport}` || p.startsWith(`ps/${sport}/`);
  const shim = makeFirebaseShim(db, { allow, dry, log: () => {} });
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented|Could not parse CSS/.test(e.message)) errors.push(e.message); });
  const pageFetch = (u, o) => {
    const url = String(u && u.url || u);
    if (!/^https:\/\/(site|sports\.core|site\.web)\.api\.espn\.com\//.test(url)) return Promise.reject(new TypeError("blocked on the server: " + url));
    return fetchImpl(url, o);
  };
  const dom = new JSDOM(html, {
    url: `${SITE}${PS_PAGES[sport]}`, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      win.firebase = shim.firebase; win.fetch = pageFetch; win.SC_BG = true;
      for (const k of ["Response", "Request", "Headers", "AbortController", "structuredClone", "TextEncoder", "TextDecoder"]) if (!win[k] && globalThis[k]) win[k] = globalThis[k];
      const noop = () => {};
      win.matchMedia = win.matchMedia || (() => ({ matches: false, media: "", addListener: noop, removeListener: noop, addEventListener: noop, removeEventListener: noop }));
      for (const k of ["IntersectionObserver", "ResizeObserver"]) win[k] = win[k] || class { observe() {} unobserve() {} disconnect() {} };
      win.scrollTo = noop; win.Element.prototype.scrollIntoView = noop; win.HTMLCanvasElement.prototype.getContext = () => null;
      win.navigator.vibrate = () => false; win.alert = noop; win.confirm = () => false; win.prompt = () => null;
      for (const js of extraJs.concat(sharedJsFor(html))) { try { win.eval(js); } catch (e) { errors.push("helper script: " + e.message); } }
    },
  });
  const win = dom.window, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  try {
    const t0 = Date.now();
    while (true) {   // the current slate has loaded and been published
      const ok = win.eval("typeof S!=='undefined'&&S.cur&&S.slates&&S.slates[S.cur]?1:0");
      if (ok) break;
      if (Date.now() - t0 > timeout) return { ok: false, writes: shim.writes, errors };
      await wait(300);
    }
    // Publish once more now that the job is signed in (a fast first load can beat sign-in).
    win.eval("try{ if(UID) sync(S.slates[S.cur],S.cur); }catch(e){}");
    await wait(1000);
    await shim.idle(1500, 15e3);
    return { ok: true, writes: shim.writes, errors };
  } finally { shim.detach(); try { win.close(); } catch {} }
}
export async function refreshProphescore({ db, pages, dry = false, fetchImpl = fetch, log = console.log, now = Date.now(), extraJs = [] }) {
  let done = 0, fails = 0;
  for (const [sport, html] of Object.entries(pages)) {
    const n = (await db.ref(`ps/now/${sport}`).once("value")).val();
    if (n && now - (Number(n.t) || 0) < 12 * 60e3) { log(`ps ${sport}: updated ${Math.round((now - n.t) / 60e3)} min ago by a visitor; skipped`); continue; }
    const t = Date.now();
    try {
      const r = await runPsPage({ db, html, sport, dry, fetchImpl, log, extraJs });
      log(`ps ${sport}: ${r.ok ? "done" : "incomplete"}, ${r.writes.length} writes, ${((Date.now() - t) / 1000).toFixed(1)} s${r.errors.length ? `, ${r.errors.length} page errors` : ""}`);
      if (r.ok) done++; else fails++;
    } catch (e) { fails++; log(`::warning title=Prophescore refresh::${sport}: ${e.message}`); }
  }
  return { done, fails };
}

// ── main: find busy pools and refresh them ───────────────────────────────────────────────
async function main() {
  const admin = (await import("firebase-admin")).default;
  const DRY = !!process.env.DRY_RUN, FORCE = !!process.env.FORCE, VERBOSE = !!process.env.VERBOSE;
  const ONLY = process.env.ONLY_GROUP || "";
  const NOW = Date.now();
  let sa; try { sa = JSON.parse(String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim()); }
  catch { console.log("::error title=Scorecery pool refresh::FIREBASE_SERVICE_ACCOUNT is missing or not a complete key file."); process.exit(1); }
  admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL });
  const db = admin.database();
  async function keys(p) {
    const tok = (await admin.app().options.credential.getAccessToken()).access_token;
    const r = await fetch(`${DB_URL}/${p.split("/").map(encodeURIComponent).join("/")}.json?shallow=true&access_token=${tok}`);
    if (!r.ok) return []; return Object.keys((await r.json()) || {});
  }

  // `node poolrefresh.mjs ps`: refresh the Prophescore sport pages instead of the pools.
  if (process.argv.includes("ps")) {
    const pp = {};
    const fp = join(HERE, PS_FILE); if (existsSync(fp)) { const html = readFileSync(fp, "utf8"); for (const sp of Object.keys(PS_PAGES)) pp[sp] = html; }
    const r = await refreshProphescore({ db, pages: pp, dry: DRY });
    if (!DRY) await db.ref("ops/health/psrefresh").set({ t: Date.now(), done: r.done, fails: r.fails }).catch(() => {});
    await admin.app().delete().catch(() => {});
    process.exit(0);
  }
  // Pool pages present in this checkout.
  const pages = {};
  for (const [pid, p] of Object.entries(POOLS)) { const f = join(HERE, p.page); if (existsSync(f)) pages[pid] = readFileSync(f, "utf8"); }
  // scorecery.js (theme and app shell) isn't loaded: the refresh doesn't need it. The shared files the
  // pages can't work without (sccore.js, pool*.js) are run in each page by runPage/runPsPage.
  const extraJs = [];
  if (!Object.keys(pages).length) { console.log("No pool pages in this checkout; nothing to refresh."); process.exit(0); }
  console.log(`Pool pages here: ${Object.keys(pages).join(", ")}${DRY ? " (dry run)" : ""}`);

  const r = await refreshAll({ db, keys, pages, extraJs, now: NOW, dry: DRY, force: FORCE, only: ONLY, verbose: VERBOSE });
  // Health check for the owner's Admin tab: when this last finished a pass, and how it went.
  if (!DRY) await db.ref("ops/health/poolrefresh").set({ t: Date.now(), pools: r.jobs.length, fails: r.fails }).catch(() => {});
  await admin.app().delete().catch(() => {});
  process.exit(0);   // a failed page never stops notify.mjs from running
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
