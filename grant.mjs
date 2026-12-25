// Scorecery starter Scoins: every player gets 500 Scoins once, to buy a school logo now that
// emoji badges are no longer profile pictures. Runs on the "Scorecery single pass" Action,
// so players who sign up later get theirs within a few minutes.
//
// It pays the way coins.mjs does, through the same ledger, so it can never pay twice:
//   coins/<uid>/led/start_logos   500 once it's paid
//   coins/<uid>/log/<time>        {n:500, why:"Starter Scoins for a school logo"}
//   coins/<uid>/earned            +500 (a transaction, so it adds to whatever coins.mjs has paid)
// This is a separate file so it doesn't touch coins.mjs, which the 8-Bit Bowl work also changes.
//
// Secret: FIREBASE_SERVICE_ACCOUNT. DRY_RUN=1 prints instead of writing.
export const KEY = "start_logos", AMOUNT = 500, WHY = "Starter Scoins for a school logo";

// The work itself, given a database and a way to list the players (kept apart so it can be tested).
export async function grantAll(db, users, { dry = false, now = Date.now(), log = console.log } = {}) {
  let paid = 0;
  for (const uid of users) {
    if (!uid) continue;
    const had = Number((await db.ref(`coins/${uid}/led/${KEY}`).once("value")).val()) || 0;
    if (had >= AMOUNT) continue;
    const n = AMOUNT - had;
    if (dry) { log(`[dry] ${uid} +${n}`); paid++; continue; }
    await db.ref(`coins/${uid}`).update({ [`led/${KEY}`]: AMOUNT, [`log/${now}`]: { n, why: WHY } });
    await db.ref(`coins/${uid}/earned`).transaction((cur) => (Number(cur) || 0) + n);
    paid++;
  }
  log(`starter Scoins: ${paid} player${paid === 1 ? "" : "s"} paid ${AMOUNT}`);
  return paid;
}

// Run on the Action.
if (import.meta.url === `file://${process.argv[1]}`) {
  const { default: admin } = await import("firebase-admin");
  const DB_URL = "https://rwc-picks-default-rtdb.firebaseio.com";
  const fail = (m) => { console.log(`::error title=Scorecery starter Scoins::${m}`); process.exit(1); };
  let sa; try { sa = JSON.parse(String(process.env.FIREBASE_SERVICE_ACCOUNT || "").trim()); } catch { fail("FIREBASE_SERVICE_ACCOUNT is missing or not a complete key file."); }
  admin.initializeApp({ credential: admin.credential.cert(sa), databaseURL: DB_URL });
  // The list of players, read shallow so nobody's whole account is downloaded.
  const tok = (await admin.app().options.credential.getAccessToken()).access_token;
  const r = await fetch(`${DB_URL}/users.json?shallow=true&access_token=${tok}`);
  if (!r.ok) fail(`could not list players (${r.status})`);
  const users = Object.keys((await r.json()) || {});
  await grantAll(admin.database(), users, { dry: !!process.env.DRY_RUN });
  process.exit(0);
}
