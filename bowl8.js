/* bowl8.js — 8-Bit Bowl's shared rules: positions, ratings, packs, card rolls.
   Used by the game page (8bitbowl.html) and by the coin job (coins.mjs), so a card
   rolled on the server and a card drawn in the app follow exactly the same rules. */
(function (root) {
  "use strict";

  // ── seeded random (same seed → same result everywhere) ──
  function rng(seed) {
    var a = 0; for (var i = 0; i < String(seed).length; i++) a = (Math.imul(a ^ String(seed).charCodeAt(i), 2654435761)) >>> 0;
    a = a || 1;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function between(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  // ── the 14-man team: 7 on offense, 7 on defense ──
  var SLOTS = {
    off: ["QB", "RB", "WR", "WR", "TE", "OL", "OL"],
    def: ["DL", "DL", "LB", "LB", "CB", "CB", "S"]
  };
  var POS = {
    QB: { n: "Quarterback",   side: "off", at: ["arm", "acc", "iq", "spd"],    arch: ["Gunslinger", "Field General", "Scrambler", "Game Manager"] },
    RB: { n: "Running Back",  side: "off", at: ["spd", "pow", "elu", "hands"], arch: ["Bruiser", "Scatback", "Workhorse", "Speedster"] },
    WR: { n: "Receiver",      side: "off", at: ["spd", "hands", "route", "jump"], arch: ["Deep Threat", "Possession", "Slot Man", "Jump Ball"] },
    TE: { n: "Tight End",     side: "off", at: ["hands", "block", "pow", "spd"], arch: ["Receiving TE", "Blocking TE", "Hybrid"] },
    OL: { n: "Lineman",       side: "off", at: ["block", "pow", "iq"],          arch: ["Road Grader", "Pass Protector", "Mauler"] },
    DL: { n: "D-Lineman",     side: "def", at: ["rush", "pow", "spd"],          arch: ["Edge Rusher", "Run Stopper", "Power Rusher"] },
    LB: { n: "Linebacker",    side: "def", at: ["tackle", "cov", "rush", "spd"], arch: ["Thumper", "Coverage LB", "Blitzer"] },
    CB: { n: "Cornerback",    side: "def", at: ["spd", "cov", "hands"],         arch: ["Lockdown", "Ballhawk", "Press Corner"] },
    S:  { n: "Safety",        side: "def", at: ["cov", "tackle", "spd", "iq"],  arch: ["Center Fielder", "Enforcer", "Hybrid S"] }
  };
  var AT = { arm: "Arm", acc: "Accuracy", iq: "Smarts", spd: "Speed", pow: "Power", elu: "Elusive", hands: "Hands", route: "Routes",
             jump: "Jump", block: "Blocking", rush: "Pass Rush", tackle: "Tackling", cov: "Coverage" };
  var POS_WEIGHT = { QB: 1, RB: 1.2, WR: 2, TE: 1, OL: 2, DL: 2, LB: 2, CB: 2, S: 1.2 };
  var NUMS = { QB: [1, 19], RB: [20, 39], WR: [1, 19], TE: [80, 89], OL: [50, 79], DL: [90, 99], LB: [40, 59], CB: [20, 39], S: [20, 49] };

  // ── rarity ──
  var RAR = {
    c: { n: "Common", ovr: [55, 69], sell: 10,  col: "#9aa1ab" },
    r: { n: "Rare",   ovr: [68, 79], sell: 40,  col: "#3b82f6" },
    e: { n: "Epic",   ovr: [78, 87], sell: 150, col: "#a855f7" },
    l: { n: "Legend", ovr: [86, 96], sell: 600, col: "#f5b301" }
  };

  // ── packs: the harder the task, the better the odds ──
  var PACKS = {
    bronze:  { n: "Bronze Pack",  cards: 3,  price: 100,  odds: { c: .80, r: .18, e: .02, l: 0 },   min: null, col: "#c47a3a" },
    silver:  { n: "Silver Pack",  cards: 4,  price: 300,  odds: { c: .60, r: .32, e: .07, l: .01 }, min: "r",  col: "#b8c0cc" },
    gold:    { n: "Gold Pack",    cards: 5,  price: 750,  odds: { c: .40, r: .40, e: .17, l: .03 }, min: "e",  col: "#f2c230" },
    elite:   { n: "Elite Pack",   cards: 5,  price: 2000, odds: { c: .15, r: .45, e: .30, l: .10 }, min: "e",  col: "#a855f7" },
    starter: { n: "Starter Squad", cards: 14, price: 0,   odds: null, min: null, col: "#5dba4a" }
  };
  var ORDER = ["c", "r", "e", "l"];

  // ── made-up names (no real players) ──
  var FIRST = ["Ace", "Bo", "Cal", "Dax", "Eli", "Finn", "Gus", "Hank", "Ike", "Jax", "Kip", "Lou", "Mack", "Nash", "Otis", "Pete", "Quin", "Rex",
    "Sal", "Tad", "Vic", "Wes", "Zeke", "Abe", "Buck", "Cody", "Dale", "Earl", "Floyd", "Gil", "Hoyt", "Jody", "Kurt", "Lyle", "Moe", "Ned",
    "Ozzie", "Ray", "Skip", "Tex", "Vern", "Walt", "Biff", "Chet", "Duke", "Emmitt", "Ford", "Grady", "Huck", "Jethro", "Lonnie", "Marv",
    "Rusty", "Sonny", "Toby", "Willie", "Bubba", "Dusty", "Junior", "Smokey", "Tank", "Boomer", "Deacon", "Moose", "Tiny"];
  var LAST = ["Abbott", "Barlow", "Cobb", "Dukes", "Easley", "Fontaine", "Gaines", "Hollis", "Ivey", "Jessup", "Kingsley", "Lamar", "McCree",
    "Nolan", "Oakes", "Pruitt", "Quarles", "Royce", "Stroud", "Tatum", "Upshaw", "Vance", "Whitlock", "Yates", "Ziegler", "Bancroft", "Crenshaw",
    "Dalton", "Ellison", "Foreman", "Garrison", "Hatcher", "Ingram", "Jarvis", "Keller", "Lockett", "Mabry", "Norwood", "Overton", "Pickett",
    "Ramsey", "Sutter", "Thornton", "Underwood", "Voss", "Wakefield", "Bixby", "Calloway", "Delacroix", "Fairbanks", "Goodnight", "Hightower",
    "Kincaid", "Longstreet", "Maddox", "Ridgeway", "Stonewall", "Thibodeaux", "Wolcott", "Youngblood", "Blackwood", "Cutter", "Dempsey",
    "Holloway", "Mercer", "Redd", "Savage", "Steele", "Truax", "Winslow"];
  var HOME = ["Odessa, TX", "Valdosta, GA", "Massillon, OH", "Mobile, AL", "Baton Rouge, LA", "Tulsa, OK", "Fresno, CA", "Gary, IN", "Erie, PA",
    "Macon, GA", "Belle Glade, FL", "Lubbock, TX", "Omaha, NE", "Boise, ID", "Bend, OR", "Tupelo, MS", "Akron, OH", "Muncie, IN", "Provo, UT", "Laramie, WY"];

  function rollRarity(r, odds) {
    var x = r(), acc = 0;
    for (var i = 0; i < ORDER.length; i++) { acc += odds[ORDER[i]] || 0; if (x < acc) return ORDER[i]; }
    return "c";
  }
  function rollPos(r) {
    var tot = 0, k; for (k in POS_WEIGHT) tot += POS_WEIGHT[k];
    var x = r() * tot; for (k in POS_WEIGHT) { x -= POS_WEIGHT[k]; if (x <= 0) return k; } return "WR";
  }
  // One card. id must be unique; the same (seed) always makes the same player.
  function makeCard(seed, pos, rar) {
    var r = rng(seed), P = POS[pos], R = RAR[rar], ovr = between(r, R.ovr[0], R.ovr[1]), arch = pick(r, P.arch), at = {};
    P.at.forEach(function (k, i) { var lean = i === 0 ? 4 : i === 1 ? 2 : 0; at[k] = Math.max(35, Math.min(99, ovr + lean + between(r, -8, 6))); });
    var nr = NUMS[pos];
    return { id: String(seed).replace(/[^a-zA-Z0-9]/g, "").slice(-14), pos: pos, r: rar, ovr: ovr, at: at, arch: arch,
      n: pick(r, FIRST) + " " + pick(r, LAST), num: between(r, nr[0], nr[1]), home: pick(r, HOME),
      look: { skin: between(r, 0, 5), kit: between(r, 0, 11), hair: between(r, 0, 3) } };
  }
  // Roll a whole pack. Returns an array of cards.
  function rollPack(tier, seed) {
    var T = PACKS[tier], r = rng(seed + "~pack"), out = [];
    if (tier === "starter") {
      var all = SLOTS.off.concat(SLOTS.def), star = between(r, 0, all.length - 1);
      all.forEach(function (pos, i) { out.push(makeCard(seed + "s" + i, pos, i === star ? "r" : "c")); });
      return out;
    }
    for (var i = 0; i < T.cards; i++) out.push(makeCard(seed + "c" + i, rollPos(r), rollRarity(r, T.odds)));
    if (T.min) {   // guarantee: lift the best card up to the floor if nothing reached it
      var floor = ORDER.indexOf(T.min), best = 0;
      out.forEach(function (c, i) { if (ORDER.indexOf(c.r) > ORDER.indexOf(out[best].r)) best = i; });
      if (ORDER.indexOf(out[best].r) < floor) out[best] = makeCard(seed + "c" + best + "g", out[best].pos, T.min);
    }
    return out;
  }
  function sellValue(card) { return (RAR[card.r] || RAR.c).sell; }

  var API = { rng: rng, SLOTS: SLOTS, POS: POS, AT: AT, RAR: RAR, PACKS: PACKS, ORDER: ORDER, makeCard: makeCard, rollPack: rollPack, sellValue: sellValue };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.BOWL8 = API;
})(typeof window !== "undefined" ? window : globalThis);
