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
    def: ["DL", "DL", "LB", "LB", "CB", "CB", "S"],
    st: ["K", "P"]   // special teams: a kicker and a punter (empty = a walk-on); used by games from KICK_V on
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
    S:  { n: "Safety",        side: "def", at: ["cov", "tackle", "spd", "iq"],  arch: ["Center Fielder", "Enforcer", "Hybrid S"] },
    K:  { n: "Kicker",        side: "st",  at: ["leg", "acc"],                  arch: ["Big Leg", "Sharpshooter", "Clutch"] },
    P:  { n: "Punter",        side: "st",  at: ["leg", "hang"],                 arch: ["Boomer", "Coffin Corner", "Rugby Style"] }
  };
  var AT = { arm: "Arm", acc: "Accuracy", iq: "Smarts", spd: "Speed", pow: "Power", elu: "Elusive", hands: "Hands", route: "Routes",
             jump: "Jump", block: "Blocking", rush: "Pass Rush", tackle: "Tackling", cov: "Coverage", leg: "Leg", hang: "Hang time" };
  var POS_WEIGHT = { QB: 1, RB: 1.2, WR: 2, TE: 1, OL: 2, DL: 2, LB: 2, CB: 2, S: 1.2 };
  var NUMS = { QB: [1, 19], RB: [20, 39], WR: [1, 19], TE: [80, 89], OL: [50, 79], DL: [90, 99], LB: [40, 59], CB: [20, 39], S: [20, 49], K: [1, 49], P: [1, 49] };

  // ── rarity (abutting ranges, no overlap) ──
  var RAR = {
    c: { n: "Common", ovr: [55, 65], sell: 10,  col: "#9aa1ab" },
    r: { n: "Rare",   ovr: [66, 73], sell: 40,  col: "#3b82f6" },
    e: { n: "Epic",   ovr: [74, 85], sell: 150, col: "#a855f7" },
    l: { n: "Legend", ovr: [86, 96], sell: 600, col: "#f5b301" },
    m: { n: "Mythic", ovr: [99, 99], sell: 2500, col: "#e11d48" }   // never rolled by pack odds, crafted or trained (see MYTHICS)
  };

  // ── starter pack featured captain options (QB, RB, WR only) ──
  var CAPTAIN_OPTIONS = [
    { pos: "QB", label: "Field General QB", desc: "Anchor the passing attack" },
    { pos: "RB", label: "Workhorse RB",     desc: "Control the ground game" },
    { pos: "WR", label: "Go-To WR",         desc: "Stretch the field" }
  ];

  // ── packs: the harder the task, the better the odds ──
  var PACKS = {
    bronze:  { n: "Bronze Pack",  cards: 3,  price: 150,  odds: { c: .96, r: .035, e: .005, l: 0 }, odds2: { c: .92, r: .072, e: .008, l: 0 },  odds1: { c: .85, r: .136, e: .014, l: 0 }, min: null, min2: null, min1: null, col: "#c47a3a" },
    silver:  { n: "Silver Pack",  cards: 4,  price: 450,  odds: { c: .86, r: .128, e: .01, l: .002 }, odds2: { c: .80, r: .175, e: .02, l: .005 }, odds1: { c: .68, r: .27, e: .042, l: .008 }, min: null, min2: "r", min1: "r",  col: "#b8c0cc" },
    gold:    { n: "Gold Pack",    cards: 5,  price: 1150, odds: { c: .75, r: .215, e: .03, l: .005 }, odds2: { c: .65, r: .285, e: .055, l: .01 }, odds1: { c: .50, r: .37, e: .11, l: .02 }, min: null, min2: "r", min1: "r",  col: "#f2c230" },
    elite:   { n: "Elite Pack",   cards: 5,  price: 2800, odds: { c: .52, r: .40, e: .068, l: .012 }, odds2: { c: .40, r: .455, e: .12, l: .025 }, odds1: { c: .22, r: .46, e: .25, l: .07 }, min: "r", min2: "r", min1: "e",  col: "#a855f7" },
    starter: { n: "Starter Squad", cards: 16, price: 0,   odds: null, min: null, col: "#5dba4a" }
  };
  var ORDER = ["c", "r", "e", "l", "m"];
  var CRAFT_TOP = "l";   // crafting stops here: nothing can be combined, trained or otherwise upgraded into a Mythic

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
  // Featured Rare Team Captain for the starter squad (always 73 OVR, QB/RB/WR only)
  function makeCaptain(seed, pos) {
    var r = rng(seed + "~cap");
    var eligible = CAPTAIN_OPTIONS.map(function (o) { return o.pos; });
    var capPos = eligible.indexOf(pos) >= 0 ? pos : pick(r, eligible);
    var card = makeCard(seed, capPos, "r");
    card.ovr = 73;
    card.isCaptain = true;
    var pAttrs = POS[capPos].at;
    if (pAttrs[0]) card.at[pAttrs[0]] = Math.min(99, card.ovr + 5);
    if (pAttrs[1]) card.at[pAttrs[1]] = Math.min(99, card.ovr + 3);
    return card;
  }
  // Roll a whole pack. Returns an array of cards.
  // old: roll with earlier rules, only to recognise packs rolled back then (true = before crafting, 2 = the first cut,
  //      3 = today's odds but before Mythics, when a Legend pull could be a named Legend). Any old value uses named Legends.
  // captainPos: optional "QB" | "RB" | "WR" for starter pack captain selection
  // favSchool: optional school name (e.g. "Wake Forest"). 3 of the 16 starters, the star included when he is from there, come from it.
  function rollPack(tier, seed, prefer, old, captainPos, favSchool) {
    var T0 = PACKS[tier], T = old === 2 && T0.odds2 ? { cards: T0.cards, odds: T0.odds2, min: T0.min2 } : old && old !== 3 && T0.odds1 ? { cards: T0.cards, odds: T0.odds1, min: T0.min1 } : T0, r = rng(seed + "~pack"), out = [], lift = old ? maybeLegend : maybeMythic;
    if (tier === "starter") {
      var all = SLOTS.off.concat(SLOTS.def);
      var eligible = CAPTAIN_OPTIONS.map(function (o) { return o.pos; });
      // the favorite school's players by position (null if no school given)
      var fp = favPool(favSchool);
      // the captain's position must be one this school has (Wake Forest has no QB, so RB or WR)
      var capOpts = fp ? eligible.filter(function (p) { return (fp[p] || []).length && all.indexOf(p) >= 0; }) : [];
      if (!capOpts.length) { fp = null; capOpts = eligible; }
      var starPick = REAL && captainPos ? starterStars(seed, favSchool).filter(function (s) { return s.pos === captainPos; })[0] : null;   // the hometown star picked
      var chosenCap = starPick ? captainPos : capOpts.indexOf(captainPos) >= 0 ? captainPos : pick(r, capOpts);
      var matchingSlots = [];
      all.forEach(function (pos, idx) { if (pos === chosenCap) matchingSlots.push(idx); });
      var capIdx = matchingSlots.length ? pick(r, matchingSlots) : 0;
      // which slots get a favorite-school player: the captain, then random slots that school can fill
      var favSlots = {}, favN = Math.round(all.length * FAV_SHARE);
      if (fp) {
        if (!starPick || starPick.home) favSlots[capIdx] = 1;
        var cand = [];
        all.forEach(function (pos, i) { if (i !== capIdx && (fp[pos] || []).some(function (p) { return !starPick || rateOf(p) <= 75; })) cand.push(i); });   // with a star: school players rated up to 75 (Common or Rare)
        while (Object.keys(favSlots).length < favN && cand.length) { var k = Math.floor(r() * cand.length); favSlots[cand[k]] = 1; cand.splice(k, 1); }
      }
      var taken = {};
      all.forEach(function (pos, i) {
        var star = i === capIdx ? starPick : null;
        if (star) { var hs = makeCard(seed + "s" + i, pos, bandOf(star.ovr)); setRated(hs, star.p); hs.isCaptain = true; hs.star = 1; taken[star.p.n] = 1; out.push(hs); return; }   // the hometown star
        var sc = i === capIdx ? makeCaptain(seed + "s" + i, pos) : makeCard(seed + "s" + i, pos, "c");
        var isCap = i === capIdx, rr = rng(sc.id + "~rate"), top = function (p) { return !isCap || rateOf(p) >= 70; };   // captains (73) get a player rated 70 to 73
        var fit = favSlots[i] ? ratedPick(fp[pos].filter(function (p) { return !taken[p.n]; }), sc.r, rr, top) || (starPick && !isCap ? ratedPick(fp[pos].filter(function (p) { return !taken[p.n]; }), "r", rr) : null) : null;
        if (fit) { taken[fit.n] = 1; out.push(setRated(sc, fit, isCap)); }
        else {
          var far = fp ? function (p) { return !taken[p.n] && schoolOf(teamOf(p.team)) !== favSchool && top(p); } : function (p) { return !taken[p.n] && top(p); };
          var pp = REAL ? ratedPick(buildPool()[pos] || [], sc.r, rr, far) || ratedPick(buildPool()[pos] || [], sc.r, rr) : null;
          if (pp) taken[pp.n] = 1;
          out.push(pp ? setRated(sc, pp, isCap) : realize(sc, sc.id));
        }
      });
      starterKP(seed).forEach(function (kc) { out.push(kc); });   // a Common kicker and punter
      return out;
    }
    for (var i = 0; i < T.cards; i++) out.push(lift(makeCard(seed + "c" + i, rollPos(r), rollRarity(r, T.odds)), seed + "c" + i));
    out = out.map(function (c, i) { return c.lg || c.my ? c : old ? realize(c, c.id) : rateFit(c, c.id); });
    if (T.min) {   // guarantee: lift the best card up to the floor if nothing reached it
      var floor = ORDER.indexOf(T.min), best = 0;
      out.forEach(function (c, i) { if (ORDER.indexOf(c.r) > ORDER.indexOf(out[best].r)) best = i; });
      if (ORDER.indexOf(out[best].r) < floor) { out[best] = lift(makeCard(seed + "c" + best + "g", out[best].pos, T.min), seed + "c" + best + "g"); if (!out[best].lg && !out[best].my) { if (old) realize(out[best], out[best].id); else rateFit(out[best], out[best].id); } }
    }
    if (prefer && prefer.length) out.forEach(function (c) { if (old) favor(c, prefer); else favorRated(c, prefer); });
    if (!old && ST_PACK[tier]) { var rs = rng(seed + "~st"); if (rs() < ST_PACK[tier]) { var sc = makeCard(seed + "k", rs() < .5 ? "K" : "P", rollRarity(rs, T.odds)); out.push(rateFit(sc, sc.id)); } }
    return out;
  }
  // chance that a bought pack also holds a kicker or punter (an extra card on top of the usual ones)
  var ST_PACK = { bronze: .25, silver: .35, gold: .5, elite: .6 };
  // ── Named Legends (retired). They used to be pulled from packs, dropped by ladder teams and started by ladder
  //    teams. MYTHICS replaced them as a pool. The list stays so that cards people already own keep working, and so
  //    older packs, drops and games (before MYTHIC_V) still roll and replay exactly as they did. ──
  var LEGENDS = [
    { k: "gt90qb",  team: "gt90",  pos: "QB", num: 10, name: "Shawn Jones", sk: 4, nick: "Flats Field General",    ovr: 88, top: "iq",    arch: "Field General", line: "2,008 pass yds, 13 TD · 277 rush yds, 6 TD" },
    { k: "gt90s",   team: "gt90",  pos: "S",  num: 1,  name: "Ken Swilling", sk: 4, nick: "Jacket Enforcer",        ovr: 87, top: "tackle", arch: "Enforcer",     line: "5 INT, led the ACC · Unanimous All-American" },
    { k: "byu84qb", team: "byu84", pos: "QB", num: 6,  name: "Robbie Bosco", sk: 0, nick: "The Provo Gunslinger",   ovr: 89, top: "arm",   arch: "Gunslinger",    line: "3,875 pass yds, 33 TD, 11 INT · Led the nation" },
    { k: "byu84te", team: "byu84", pos: "TE", num: 12, name: "David Mills", sk: 0, nick: "Seam Stretcher",         ovr: 86, top: "hands", arch: "Receiving TE",  line: "60 rec, 1,023 yds, 7 TD" },
    { k: "neb95qb", team: "neb95", pos: "QB", num: 15, name: "Tommie Frazier", sk: 4, nick: "Option General",         ovr: 91, top: "spd",   arch: "Scrambler",     line: "1,362 pass yds, 17 TD · 604 rush yds, 14 TD" },
    { k: "neb95dl", team: "neb95", pos: "DL", num: 98, name: "Grant Wistrom", sk: 0, nick: "Blackshirt Bulldozer",   ovr: 89, top: "rush",  arch: "Edge Rusher",   line: "44 tackles, 15 TFL, 4 sacks" },
    { k: "vt99qb",  team: "vt99",  pos: "QB", num: 7,  name: "Michael Vick", sk: 4, nick: "The Blacksburg Blur",    ovr: 93, top: "spd",   arch: "Scrambler",     line: "1,840 pass yds, 12 TD · 585 rush yds, 8 TD" },
    { k: "vt99dl",  team: "vt99",  pos: "DL", num: 56, name: "Corey Moore", sk: 4, nick: "The Edge Rocket",        ovr: 92, top: "rush",  arch: "Edge Rusher",   line: "17 sacks (Big East record), 59 tackles" },
    { k: "mia01rb", team: "mia01", pos: "RB", num: 28, name: "Clinton Portis", sk: 4, nick: "Cane Cutter",            ovr: 90, top: "elu",   arch: "Workhorse",     line: "1,200 rush yds, 10 TD, 5.5 per carry" },
    { k: "mia01s",  team: "mia01", pos: "S",  num: 20, name: "Ed Reed", sk: 4, nick: "The Pick Artist",        ovr: 95, top: "cov",   arch: "Center Fielder",line: "9 INT, 3 returned for TD, 18 PBU" },
    { k: "tex05qb", team: "tex05", pos: "QB", num: 10, name: "Vince Young", sk: 4, nick: "Burnt Orange Magician",  ovr: 95, top: "spd",   arch: "Scrambler",     line: "3,036 pass yds, 26 TD · 1,050 rush yds, 12 TD" },
    { k: "tex05s",  team: "tex05", pos: "S",  num: 7,  name: "Michael Huff", sk: 4, nick: "Forty Acres Missile",    ovr: 90, top: "spd",   arch: "Hybrid S",      line: "Nation's top DB · Title-game defensive MVP" },
    { k: "aub10qb", team: "aub10", pos: "QB", num: 2,  name: "Cam Newton", sk: 4, nick: "The Plains Freight Train", ovr: 96, top: "spd", arch: "Scrambler",     line: "2,854 pass yds, 30 TD · 1,473 rush yds, 20 TD" },
    { k: "aub10dl", team: "aub10", pos: "DL", num: 90, name: "Nick Fairley", sk: 5, nick: "Interior Wrecking Ball", ovr: 91, top: "pow",   arch: "Power Rusher",  line: "60 tackles, 24 TFL, 11.5 sacks" },
    { k: "fsu13qb", team: "fsu13", pos: "QB", num: 5,  name: "Jameis Winston", sk: 4, nick: "The Garnet Gun",         ovr: 94, top: "arm",   arch: "Gunslinger",    line: "4,057 pass yds, 40 TD, 10 INT" },
    { k: "fsu13wr", team: "fsu13", pos: "WR", num: 1,  name: "Kelvin Benjamin", sk: 5, nick: "Big Target",             ovr: 89, top: "jump",  arch: "Jump Ball",     line: "54 rec, 1,011 yds, 15 TD" },
    { k: "lsu19qb", team: "lsu19", pos: "QB", num: 9,  name: "Joe Burrow", sk: 0, nick: "The Bayou Surgeon",      ovr: 96, top: "acc",   arch: "Field General", line: "5,671 pass yds, 60 TD, 6 INT" },
    { k: "lsu19wr", team: "lsu19", pos: "WR", num: 1,  name: "Ja'Marr Chase", sk: 4, nick: "Deep Ball Bandit",       ovr: 94, top: "spd",   arch: "Deep Threat",   line: "84 rec, 1,780 yds, 20 TD" },
    { k: "wf06qb",  team: "wf06",  pos: "QB", num: null, name: "Riley Skinner", sk: 0,  nick: "Demon Deacon Surgeon",  ovr: 86, top: "acc",   arch: "Game Manager",  line: "2,051 pass yds, 9 TD · 2006 ACC champions" },
    { k: "boi06rb", team: "boi06", pos: "RB", num: 41, name: "Ian Johnson", sk: 4,    nick: "Blue Turf Blur",        ovr: 89, top: "elu",   arch: "Workhorse",     line: "1,713 rush yds, 25 TD · Fiesta Bowl 2-point winner" },
    { k: "psu94rb", team: "psu94", pos: "RB", num: 32, name: "Ki-Jana Carter", sk: 4, nick: "Happy Valley Express",  ovr: 92, top: "spd",   arch: "Speedster",     line: "1,539 rush yds, 23 TD · Rose Bowl co-MVP" },
    { k: "ten98wr", team: "ten98", pos: "WR", num: 37, name: "Peerless Price", sk: 4, nick: "Rocky Top Rocket",    ovr: 88, top: "spd",   arch: "Deep Threat",   line: "61 rec, 920 yds · national champions" },
    { k: "mich97cb",team: "mich97",pos: "CB", num: 2,  name: "Charles Woodson", sk: 4,nick: "Maize Shutdown",        ovr: 95, top: "cov",   arch: "Lockdown",      line: "8 INT · Heisman Trophy · national champions" },
    { k: "ore14qb", team: "ore14", pos: "QB", num: 8,  name: "Marcus Mariota", sk: 2, nick: "Island Lightning",      ovr: 95, top: "acc",   arch: "Scrambler",     line: "4,454 pass yds, 42 TD, 4 INT · 770 rush yds, 15 TD · Heisman" },
    { k: "usc04qb", team: "usc04", pos: "QB", num: 11, name: "Matt Leinart", sk: 0,   nick: "Trojan Lefty",          ovr: 92, top: "acc",   arch: "Field General", line: "3,322 pass yds, 33 TD · Heisman Trophy" },
    { k: "fla08qb", team: "fla08", pos: "QB", num: 15, name: "Tim Tebow", sk: 0,      nick: "Swamp Bulldozer",       ovr: 93, top: "spd",   arch: "Scrambler",     line: "2,746 pass yds, 30 TD · national champions" },
    { k: "bama11rb",team: "bama11",pos: "RB", num: 3,  name: "Trent Richardson", sk: 4,nick: "Tuscaloosa Truck",     ovr: 93, top: "pow",   arch: "Bruiser",       line: "1,679 rush yds, 21 TD · Doak Walker Award" },
    { k: "clem16qb",team: "clem16",pos: "QB", num: 4,  name: "Deshaun Watson", sk: 4, nick: "Upstate Closer",        ovr: 95, top: "acc",   arch: "Field General", line: "4,593 pass yds, 41 TD · title-game MVP" },
    { k: "tcu22qb", team: "tcu22", pos: "QB", num: 15, name: "Max Duggan", sk: 0,   nick: "Frog Comeback Kid",     ovr: 88, top: "spd",   arch: "Scrambler",     line: "3,321 pass yds, 30 TD · Heisman runner-up" },
    { k: "nd12lb",  team: "nd12",  pos: "LB", num: 5,  name: "Manti Te'o", sk: 2,     nick: "Irish Hammer",          ovr: 90, top: "tackle",arch: "Thumper",       line: "113 tackles, 7 INT · Heisman runner-up" },
    { k: "fla96qb", team: "fla96", pos: "QB", num: 7,  name: "Danny Wuerffel", sk: 0, nick: "Fun 'n' Gun Trigger",   ovr: 92, top: "acc",   arch: "Field General", line: "3,625 pass yds, 39 TD · Heisman · national champions" },
    { k: "osu02s",  team: "osu02", pos: "S",  num: 2,  name: "Mike Doss", sk: 4,      nick: "Buckeye Enforcer",      ovr: 90, top: "tackle",arch: "Enforcer",      line: "107 tackles · Unanimous All-American · Fiesta Bowl MVP" },
    { k: "ou00qb",  team: "ou00",  pos: "QB", num: 14, name: "Josh Heupel", sk: 0,  nick: "Sooner Lefty",          ovr: 91, top: "acc",   arch: "Field General", line: "3,392 pass yds, 20 TD · Heisman runner-up · national champions" },
    { k: "fsu93qb", team: "fsu93", pos: "QB", num: 17, name: "Charlie Ward", sk: 4,   nick: "Tallahassee Point Guard",ovr: 95, top: "spd",  arch: "Scrambler",     line: "3,032 pass yds, 27 TD, 4 INT · Heisman · national champions" },
    { k: "uga21dl", team: "uga21", pos: "DL", num: 99, name: "Jordan Davis", sk: 5,   nick: "Big Dawg in the Middle",ovr: 93, top: "pow",   arch: "Run Stopper",   line: "Outland Trophy · Bednarik Award · national champions" },
    { k: "mich23rb",team: "mich23",pos: "RB", num: 2,  name: "Blake Corum", sk: 4,    nick: "Big House Hammer",      ovr: 92, top: "pow",   arch: "Workhorse",     line: "1,245 rush yds, 27 TD · national champions" },
    { k: "bama20wr",team: "bama20",pos: "WR", num: 6,  name: "DeVonta Smith", sk: 4,  nick: "Slim Reaper",           ovr: 96, top: "route", arch: "Deep Threat",   line: "117 rec, 1,856 yds, 23 TD · Heisman" },
    { k: "osu24wr", team: "osu24", pos: "WR", num: 4,  name: "Jeremiah Smith", sk: 4, nick: "Buckeye Freak",         ovr: 94, top: "jump",  arch: "Jump Ball",     line: "76 rec, 1,315 yds, 15 TD · national champions" },
    { k: "ucf17qb", team: "ucf17", pos: "QB", num: 10, name: "McKenzie Milton", sk: 2,nick: "Knight Magician",      ovr: 88, top: "acc",   arch: "Scrambler",     line: "4,037 pass yds, 37 TD · 13-0 season" },
    { k: "utah08qb",team: "utah08",pos: "QB", num: 3, name: "Brian Johnson", sk: 4,  nick: "Wasatch General",      ovr: 87, top: "acc",   arch: "Game Manager",  line: "2,972 pass yds, 27 TD · 13-0, Sugar Bowl champions" },
    { k: "okst11wr",team: "okst11",pos: "WR", num: 81, name: "Justin Blackmon", sk: 4,nick: "Cowboy Catch Machine",  ovr: 93, top: "route", arch: "Possession",    line: "122 rec, 1,522 yds, 18 TD · Biletnikoff Award" },
    { k: "msu15qb", team: "msu15", pos: "QB", num: 18, name: "Connor Cook", sk: 0,  nick: "Spartan Closer",        ovr: 87, top: "acc",   arch: "Game Manager",  line: "2,921 pass yds, 24 TD, 5 INT · Big Ten champions" },
    { k: "aub04qb", team: "aub04", pos: "QB", num: 17, name: "Jason Campbell", sk: 4, nick: "Plains Pilot",          ovr: 89, top: "acc",   arch: "Field General", line: "2,700 pass yds, 20 TD · 13-0 SEC champions" },
    { k: "tex09qb", team: "tex09", pos: "QB", num: 12, name: "Colt McCoy", sk: 0,     nick: "Hill Country Sharpshooter",ovr: 91, top: "acc",arch: "Field General", line: "3,521 pass yds, 27 TD · Big 12 champions" },
    { k: "lsu07dl", team: "lsu07", pos: "DL", num: 72, name: "Glenn Dorsey", sk: 4, nick: "Bayou Wrecking Ball",   ovr: 94, top: "pow",   arch: "Run Stopper",   line: "Outland · Lombardi · Nagurski · national champions" },
    { k: "bama09rb",team: "bama09",pos: "RB", num: 22, name: "Mark Ingram", sk: 4,    nick: "Crimson Battering Ram", ovr: 92, top: "pow",   arch: "Workhorse",     line: "Heisman Trophy · national champions" },
    { k: "ou18qb",  team: "ou18",  pos: "QB", num: 1,  name: "Kyler Murray", sk: 3,   nick: "Sooner Lightning",      ovr: 96, top: "spd",   arch: "Scrambler",     line: "4,361 pass yds, 42 TD · 1,001 rush yds · Heisman" },
    { k: "osu19dl", team: "osu19", pos: "DL", num: 2,  name: "Chase Young", sk: 4,    nick: "Backfield Predator",    ovr: 95, top: "rush",  arch: "Edge Rusher",   line: "16.5 sacks · led the nation" },
    { k: "wf21qb",  team: "wf21",  pos: "QB", num: 10, name: "Sam Hartman", sk: 0,    nick: "Deacon Gunslinger",     ovr: 89, top: "arm",   arch: "Gunslinger",    line: "4,228 pass yds, 39 TD · ACC Atlantic champions" },
    { k: "utah04qb",team: "utah04",pos: "QB", num: 11, name: "Alex Smith", sk: 0,   nick: "Ute Trailblazer",       ovr: 91, top: "acc",   arch: "Field General", line: "2,952 pass yds, 32 TD · 631 rush yds, 10 TD" },
    { k: "wash91dl",team: "wash91",pos: "DL", num: null, name: "Steve Emtman", sk: 0, nick: "Husky Hurricane",       ovr: 94, top: "pow",   arch: "Run Stopper",   line: "Outland Trophy · Lombardi Award" },
    { k: "fla06qb", team: "fla06", pos: "QB", num: 12, name: "Chris Leak", sk: 4,     nick: "Gator Field Marshal",   ovr: 88, top: "acc",   arch: "Field General", line: "2,942 pass yds, 22 TD · national champions" },
    { k: "fsu23qb", team: "fsu23", pos: "QB", num: null, name: "Jordan Travis", sk: 4,nick: "Seminole Escape Artist",ovr: 89, top: "spd",   arch: "Scrambler",     line: "2,756 pass yds, 20 TD, 2 INT · ACC Player of the Year" },
    { k: "uga17lb", team: "uga17", pos: "LB", num: 3,  name: "Roquan Smith", sk: 4,   nick: "Between-the-Hedges Hawk",ovr: 93, top: "tackle",arch: "Thumper",     line: "Butkus Award · SEC Defensive Player of the Year" },
    { k: "osu14rb", team: "osu14", pos: "RB", num: 15, name: "Ezekiel Elliott", sk: 3,nick: "Buckeye Freight Train",  ovr: 93, top: "pow",   arch: "Workhorse",     line: "1,878 rush yds, 18 TD · title-game MVP" },
    { k: "bama16dl",team: "bama16",pos: "DL", num: 93, name: "Jonathan Allen", sk: 4, nick: "Tide Terminator",       ovr: 95, top: "rush",  arch: "Power Rusher",  line: "Nagurski · Bednarik · Lombardi Award" },
    { k: "clem18qb",team: "clem18",pos: "QB", num: 16, name: "Trevor Lawrence", sk: 0,nick: "Long-Haired Assassin",  ovr: 94, top: "arm",   arch: "Gunslinger",    line: "3,280 pass yds, 30 TD, 4 INT · 15-0 national champions" },
    { k: "uga22te", team: "uga22", pos: "TE", num: 19, name: "Brock Bowers", sk: 1,   nick: "Dawg Matchup Nightmare",ovr: 93, top: "hands", arch: "Receiving TE",  line: "63 rec, 942 yds, 7 TD · national champions" },
    { k: "ind25qb", team: "ind25", pos: "QB", num: 15, name: "Fernando Mendoza", sk: 1, nick: "Cream & Crimson Comet",  ovr: 95, top: "acc",   arch: "Field General", line: "3,535 pass yds, 41 TD, 6 INT · 16-0" }
  ];
  function legendCard(L, seed) {
    var T = CPU.filter(function (t) { return t.id === L.team; })[0] || {}, r = rng("legend~" + L.k), at = {};
    POS[L.pos].at.forEach(function (k) { at[k] = Math.max(60, Math.min(99, L.ovr + (k === L.top ? 5 : between(r, -6, 2)))); });
    var c = { id: String(seed).replace(/[^a-zA-Z0-9]/g, "").slice(-14), pos: L.pos, r: "l", ovr: L.ovr, at: at, arch: L.arch,
      n: REAL && L.name ? L.name : L.nick, num: L.num, home: T.n || "", lg: L.k, line: L.line,
      look: { skin: (function (v) { return L.sk != null ? L.sk : v; })(between(r, 0, 5)), kit: T.kit || 0, hair: between(r, 0, 3) } };
    if (REAL && L.name) c.tm = L.team;
    return c;
  }
  // Before Mythics: a Legend-rarity pull had a 1 in 5 chance to be one of the named Legends. Only for old packs.
  function maybeLegend(card, seed) {
    if (!card || card.r !== "l") return card;
    var r = rng(seed + "~lg"); if (r() >= 1 / 5) return card;
    return legendCard(LEGENDS[Math.floor(r() * LEGENDS.length)], seed);
  }
  // ════════════════════════════════════════════════════════════════════
  // MYTHICS: 25 one-of-a-kind players, all rated 99, each from a season on the ladder. A rarity of
  // their own above Legend. Nobody can craft, train or upgrade a card into a Mythic; you only get one by:
  //   - packs: a Legend-rarity pull has a 1 in 1/MY_PACK chance to be a Mythic instead,
  //   - drops: beating a team that has a Mythic can drop that player (MY_DROP a pick, MY_ALLSTAR from an All-Star game),
  // and you face them on the ladder: each team-season starts its Mythic (games at MYTHIC_V or later).
  // Every copy of a Mythic has the same ratings and play styles.
  // ════════════════════════════════════════════════════════════════════
  var MYTHIC_V = 18;               // game version where ladder teams start their Mythic instead of a named Legend (and drops can be Mythics)
  var MY_PACK = 1 / 20;            // share of Legend-rarity pack pulls that become a Mythic
  var MY_DROP = 0.005;             // chance each of the 3 post-win picks is that team's Mythic
  var MY_ALLSTAR = 0.03;           // the same after an All-Star game (one of those 10 teams' Mythics)
  var CONVERT_LEGENDS = true;      // named Legend cards people own become normal Legend-rarity cards of the same real player
                                   // (same ratings, name, number and play styles). false = they keep the LEGEND tag and stat line.
  var MYTHICS = [
    { k: "newton",      team: "aub10s",  pos: "QB", num: 2,    name: "Cam Newton",         sk: 4, arch: "Scrambler",      top: "spd",    line: "2,854 pass yds, 30 TD · 1,473 rush yds, 20 TD · Heisman · national champions" },
    { k: "burrow",      team: "lsu19s",  pos: "QB", num: 9,    name: "Joe Burrow",         sk: 0, arch: "Field General",  top: "acc",    line: "5,671 pass yds, 60 TD, 6 INT · Heisman · national champions" },
    { k: "vyoung",      team: "tex05s",  pos: "QB", num: 10,   name: "Vince Young",        sk: 4, arch: "Scrambler",      top: "spd",    line: "3,036 pass yds, 26 TD · 1,050 rush yds, 12 TD · national champions" },
    { k: "ljackson",    team: "lou16s",  pos: "QB", num: 8,    name: "Lamar Jackson",      sk: 4, arch: "Scrambler",      top: "spd",    line: "3,543 pass yds, 30 TD · 1,571 rush yds, 21 TD · Heisman" },
    { k: "dorsett",     team: "pitt76s", pos: "RB", num: 33,   name: "Tony Dorsett",       sk: 4, arch: "Workhorse",      top: "spd",    line: "1,948 rush yds · Heisman · national champions" },
    { k: "faulk",       team: "sdsu92s", pos: "RB", num: 28,   name: "Marshall Faulk",     sk: 4, arch: "Speedster",      top: "elu",    line: "1,630 rush yds, led the nation · Heisman runner-up" },
    { k: "henry",       team: "bama15s", pos: "RB", num: 2,    name: "Derrick Henry",      sk: 4, arch: "Bruiser",        top: "pow",    line: "2,219 rush yds, 28 TD · Heisman · national champions" },
    { k: "chase",       team: "lsu19s",  pos: "WR", num: 1,    name: "Ja'Marr Chase",      sk: 4, arch: "Deep Threat",    top: "spd",    line: "84 rec, 1,780 yds, 20 TD · Biletnikoff Award" },
    { k: "dsmith",      team: "bama20s", pos: "WR", num: 6,    name: "DeVonta Smith",      sk: 4, arch: "Deep Threat",    top: "route",  line: "117 rec, 1,856 yds, 23 TD · Heisman" },
    { k: "moss",        team: "mrsh97s", pos: "WR", num: 88,   name: "Randy Moss",         sk: 4, arch: "Deep Threat",    top: "jump",   line: "96 rec, 1,820 yds, 26 TD · Biletnikoff Award" },
    { k: "bowers",      team: "uga22s",  pos: "TE", num: 19,   name: "Brock Bowers",       sk: 1, arch: "Receiving TE",   top: "hands",  line: "63 rec, 942 yds, 7 TD · Mackey Award · national champions" },
    { k: "warren",      team: "psu24s",  pos: "TE", num: 44,   name: "Tyler Warren",       sk: 0, arch: "Hybrid",         top: "hands",  line: "104 rec, 1,233 yds, 8 TD · Mackey Award" },
    { k: "steinkuhler", team: "neb83s",  pos: "OL", num: 71, name: "Dean Steinkuhler",   sk: 0, arch: "Road Grader",    top: "block",  line: "Outland Trophy · Lombardi Award" },
    { k: "mckinnie",    team: "mia01s",  pos: "OL", num: 78, name: "Bryant McKinnie",    sk: 4, arch: "Pass Protector", top: "block",  line: "Outland Trophy · unanimous All-American · national champions" },
    { k: "cyoung",      team: "osu19s",  pos: "DL", num: 2,    name: "Chase Young",        sk: 4, arch: "Edge Rusher",    top: "rush",   line: "16.5 sacks, led the nation · Bednarik · Nagurski" },
    { k: "dorsey",      team: "lsu07s",  pos: "DL", num: 72, name: "Glenn Dorsey",       sk: 4, arch: "Run Stopper",    top: "pow",    line: "Outland · Lombardi · Nagurski · national champions" },
    { k: "clowney",     team: "sc11s",   pos: "DL", num: 7,    name: "Jadeveon Clowney",   sk: 4, arch: "Edge Rusher",    top: "rush",   line: "8 sacks, 12 TFL · SEC Freshman of the Year" },
    { k: "brooks",      team: "fsu93s",  pos: "LB", num: 10,   name: "Derrick Brooks",     sk: 4, arch: "Coverage LB",    top: "tackle", line: "Consensus All-American · national champions" },
    { k: "teo",         team: "nd12s",   pos: "LB", num: 5,    name: "Manti Te'o",         sk: 2, arch: "Thumper",        top: "tackle", line: "113 tackles, 7 INT · Heisman runner-up" },
    { k: "surtain",     team: "bama20s", pos: "CB", num: 2,    name: "Patrick Surtain II", sk: 4, arch: "Lockdown",       top: "cov",    line: "Consensus All-American · SEC Defensive POY · national champions" },
    { k: "gardner",     team: "cin21s",  pos: "CB", num: 1,    name: "Sauce Gardner",      sk: 4, arch: "Lockdown",       top: "cov",    line: "Unanimous All-American · College Football Playoff" },
    { k: "claiborne",   team: "lsu11s",  pos: "CB", num: 17,   name: "Morris Claiborne",   sk: 4, arch: "Ballhawk",       top: "cov",    line: "6 INT · Thorpe Award · SEC champions" },
    { k: "reed",        team: "mia01s",  pos: "S",  num: 20,   name: "Ed Reed",            sk: 4, arch: "Center Fielder", top: "cov",    line: "9 INT · unanimous All-American · national champions" },
    { k: "mathieu",     team: "lsu11s",  pos: "S",  num: 7,    name: "Tyrann Mathieu",     sk: 4, arch: "Hybrid S",       top: "spd",    line: "Bednarik Award · Heisman finalist · 2 punt-return TDs" },
    { k: "peppers",     team: "mich16s", pos: "S",  num: 5,    name: "Jabrill Peppers",    sk: 4, arch: "Hybrid S",       top: "spd",    line: "Lott IMPACT Trophy · Heisman finalist · Big Ten Defensive POY" }
  ];
  function mythicOf(k) { for (var i = 0; i < MYTHICS.length; i++) if (MYTHICS[i].k === k) return MYTHICS[i]; return null; }
  function mythicsOf(tid) { return MYTHICS.filter(function (M) { return M.team === tid; }); }
  // A Mythic card. Ratings come from the player alone, so every copy is the same 99.
  function mythicCard(M, seed) {
    var T = teamOf(M.team) || {}, r = rng("mythic~" + M.k), at = {};
    POS[M.pos].at.forEach(function (k) { at[k] = k === M.top ? 99 : 99 + between(r, -8, 0); });
    return { id: String(seed).replace(/[^a-zA-Z0-9]/g, "").slice(-14), pos: M.pos, r: "m", ovr: 99, at: at, arch: M.arch,
      n: M.name, num: M.num, home: T.n || "", tm: M.team, my: M.k, line: M.line,
      look: { skin: M.sk != null ? M.sk : between(r, 0, 5), kit: T.kit || 0, hair: between(r, 0, 3) } };
  }
  // A Legend-rarity pull has a 1 in 1/MY_PACK chance to be a Mythic instead (same roll the named Legends used).
  function maybeMythic(card, seed) {
    if (!card || card.r !== "l") return card;
    var r = rng(seed + "~lg"); if (r() >= MY_PACK) return card;
    return mythicCard(MYTHICS[Math.floor(r() * MYTHICS.length)], seed);
  }
  // A named Legend card someone owns → a normal Legend-rarity card of the same real player. Ratings and id stay;
  // lgWas keeps its play styles exactly as they were, so games with it replay the same either way.
  function convertLegend(c) {
    if (!c || !c.lg) return c; var L = legendOf(c.lg);
    if (L && L.name) legendRealize(c);
    c.lgWas = c.lg; delete c.lg; delete c.line; return c;
  }
  function legendOf(k) { for (var li = 0; li < LEGENDS.length; li++) if (LEGENDS[li].k === k) return LEGENDS[li]; return null; }
  function sellValue(card) { return (RAR[card.r] || RAR.c).sell; }


  // ════════════════════════════════════════════════════════════════════
  // TEAMS & GAME ENGINE. Every play is decided by: the two calls, the two
  // teams' ratings, and a seeded roll — so a game replays exactly from its
  // seed and call list (the coin job uses that to check ladder wins).
  // ════════════════════════════════════════════════════════════════════
  function avg(a) { a = a.filter(function (v) { return v != null; }); return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : 40; }
  function A(c, k) { return c && c.at && c.at[k] != null ? c.at[k] : (c ? c.ovr : 40); }
  // off / def: arrays of 7 cards in SLOTS order (missing = null)
  function teamRatings(off, def) {
    off = off || []; def = def || [];
    var qb = off[0], rb = off[1], wr = [off[2], off[3]], te = off[4], ol = [off[5], off[6]];
    var dl = [def[0], def[1]], lb = [def[2], def[3]], cb = [def[4], def[5]], sf = def[6];
    var R = {
      pass: avg([A(qb, "arm"), A(qb, "acc"), A(qb, "iq")]) * .45 + avg([A(wr[0], "hands"), A(wr[0], "route"), A(wr[0], "spd"), A(wr[1], "hands"), A(wr[1], "route"), A(wr[1], "spd"), A(te, "hands")]) * .35 + avg([A(ol[0], "block"), A(ol[1], "block")]) * .2,
      run: avg([A(rb, "spd"), A(rb, "pow"), A(rb, "elu")]) * .45 + avg([A(ol[0], "block"), A(ol[0], "pow"), A(ol[1], "block"), A(ol[1], "pow")]) * .35 + A(te, "block") * .1 + A(qb, "spd") * .1,
      pro: avg([A(ol[0], "block"), A(ol[1], "block"), A(te, "block"), A(ol[0], "iq"), A(ol[1], "iq")]),
      rush: avg([A(dl[0], "rush"), A(dl[1], "rush"), A(lb[0], "rush"), A(lb[1], "rush")]),
      runD: avg([A(dl[0], "pow"), A(dl[1], "pow"), A(lb[0], "tackle"), A(lb[1], "tackle"), A(sf, "tackle")]),
      cov: avg([A(cb[0], "cov"), A(cb[0], "spd"), A(cb[1], "cov"), A(cb[1], "spd"), A(sf, "cov"), A(lb[0], "cov"), A(lb[1], "cov")])
    };
    if (qb && qb.isCaptain) R.pass += 1;
    else if (rb && rb.isCaptain) R.run += 1;
    else if ((wr[0] && wr[0].isCaptain) || (wr[1] && wr[1].isCaptain)) R.pass += 1;
    R.ovrO = Math.round(avg(off.map(function (c) { return c ? c.ovr : 40; })));
    R.ovrD = Math.round(avg(def.map(function (c) { return c ? c.ovr : 40; })));
    R.ovr = Math.round((R.ovrO + R.ovrD) / 2);
    for (var k in R) R[k] = Math.round(R[k]);
    return R;
  }

  // ════════════════════════════════════════════════════════════════════
  // REAL PLAYERS. Every card and every ladder opponent wears the name of a real
  // starter from one of the ladder's team-seasons (Sports-Reference / Wikipedia
  // rosters). Ratings still come from the card's rarity roll, so a real player can
  // show up as a Common one day and a Rare the next. Number shown only where the
  // source gave one. To go back to made-up names everywhere: set REAL = false
  // (the coin job then puts every owned card's old name back).
  // ════════════════════════════════════════════════════════════════════
  var REAL = true;
  // team id → "POS:Name#num/arch override,Name;POS:…"   (num and arch optional)
  var ROSTERS = {
    gt90:  "RB:William Bell,Stefen Scotton#40;WR:Bobby Rodriguez#3,Emmett Merchant#12;TE:Tom Covington#17;OL:Billy Chubbs#59,Darryl Jenkins#66,Jim Lavin#65,Mike Mooney,Joe Siffri#62;DL:Kevin Battle#98,Jerimiah McClary#96,Coleman Rudolph;LB:Marco Coleman,Calvin Tiggle,Jerrelle Williams#45,Marlon Williams#56;CB:Willie Clay,Thomas Balkcom#43;S:Curley Day",
    wf06:  "RB:Rich Belton;WR:Willie Idlette,Kenneth Moore/Slot Man,Nate Morton;TE:Zac Selmon;OL:Chris DeGeare,Louis Frazier,Arby Jones,Steve Justice,Steve Vallos;DL:Bryan Andrews,Jamil Smith,Zach Stukes,Jyles Tucker;LB:Jon Abbate,Stanley Arnoux,Aaron Curry;CB:Alphonso Smith,Patrick Ghee;S:Josh Gattis,Riley Swanson",
    boi06: "QB:Jared Zabransky#5;WR:Drisan James#11,Legedu Naanee#4,Jerard Rabb#1;TE:Derek Schouman#91;OL:Ryan Clady#79,Andrew Woodruff#60,Tad Miller#66;DL:Mike T. Williams#93,Nick Schlekeway#97,Andrew Browning#57,Ian Smart#90;LB:Korey Hall#25,Kyle Gingo#44,David Shields#43;CB:Orlando Scandrick#8,Kyle Wilson#22;S:Gerald Alexander#2,Marty Tadman#20",
    byu84: "RB:Lakei Heimuli,Kelly Smith;WR:Glen Kozlowski,Adam Haysbert,Mark Bellini;OL:Trevor Matich,Louis Wong;DL:Jim Herrmann,Shawn Knight;LB:Leon White,Kurt Gouveia,Marv Allen,Cary Whittingham;CB:Jeff Sprowls;S:Kyle Morrell",
    psu94: "QB:Kerry Collins;RB:Mike Archie;WR:Bobby Engram,Freddie Scott;TE:Kyle Brady;OL:Jeff Hartings,Bucky Greeley,Keith Conlin,Andre Johnson,Marco Rivera;DL:Vin Stewart;LB:Brian Gelzheiser#16,Phil Yeboah-Kodie;CB:Mark Tate;S:Kim Herring,Clint Holes,Cliff Dingle",
    neb95: "RB:Ahman Green/Speedster,Jeff Makovicka/Bruiser;WR:Clester Johnson,Reggie Baul;TE:Mark Gilman;OL:Chris Dishman,Aaron Taylor,Aaron Graham,Steve Ott,Eric Anderson;DL:Jason Peter,Jared Tomich;LB:Terrell Farley,Phil Ellis,Jay Foreman;CB:Michael Booker,Tyrone Williams;S:Mike Minter,Tony Veland",
    ten98: "QB:Tee Martin;RB:Travis Henry,Shawn Bryson#24;WR:Cedrick Wilson#14;TE:John Finlayson#96;OL:Chad Clifton#67,Cosey Coleman#52,Mercedes Hamilton#99,Jarvis Reado#72,Spencer Riley#68;DL:Shaun Ellis#93,Ron Green#55,Corey Terry#22,Darwin Walker#58;LB:Raynoch Thompson#46,Eric Westmoreland#42,Al Wilson;CB:Dwayne Goodrich#23,Steve Johnson#34;S:Deon Grant#7,Fred White#2",
    mich97:"QB:Brian Griese#14;RB:Chris Howard#8,Chris Floyd#7/Bruiser;WR:Tai Streets#86,Russell Shaw#4;TE:Jerame Tuman#80;OL:Jeff Backus#79,Steve Hutchinson#76,Zach Adami#68,Chris Ziemann#52,Jon Jansen#77;DL:Glen Steele#81,Josh Williams#91,Rob Renes;LB:James Hall#56,Sam Sword#93,Dhani Jones#55,Clint Copenhaver#43;CB:Andre Weathers#30;S:Tommy Hendricks#41,Marcus Ray",
    vt99:  "RB:Shyrone Stith#38,Jarrett Ferguson#27;WR:Andre Davis#88/Deep Threat,Ricky Hall#82;TE:Derek Carter#85;OL:Dave Kadela#76,Anthony Lambo#59,Matt Lehr#69,Josh Redding#79,Keith Short#52;DL:Carl Bradley#77,John Engelberger#96,Nat Williams#92;LB:Michael Hawkes#43,Jamel Smith#46,Ben Taylor#40;CB:Ike Charlton#3,Anthony Midget;S:Nick Sorensen#14,Cory Bird#16",
    ore14: "RB:Royce Freeman,Byron Marshall#9;WR:Devon Allen/Deep Threat,Darren Carrington#87,Keanon Lowe#7;TE:Johnny Mundt#83;OL:Hroniss Grasu#55,Jake Fisher#75,Hamani Stevens#54,Andre Yruretagoyena#72;DL:Arik Armstead#9,DeForest Buckner#44,Tony Washington#91;LB:Derrick Malone#22,Rodney Hardrick#48;CB:Ifo Ekpre-Olomu#14,Troy Hill#13;S:Erick Dargan#4",
    mia01: "QB:Ken Dorsey;RB:Najeh Davenport#4;WR:Andre Johnson,Kevin Beard#9;TE:Jeremy Shockey#88;OL:Bryant McKinnie,Sherko Haji-Rasouli#74,Brett Romberg#66,Martin Bibla#65,Joaquin Gonzalez#73;DL:Andrew Williams#99,Matt Walters#91,William Joseph#94,Jerome McDougle#95;LB:D.J. Williams#17,Jonathan Vilma,Chris Campbell#48;CB:Mike Rumph#8,Phillip Buchanon#31;S:James Lewis#23",
    usc04: "RB:Reggie Bush/Speedster,Lee Webb;WR:Steve Smith#2,Dwayne Jarrett;TE:Alex Holmes;OL:Sam Baker#79,John Drake,Ryan Kalil#67,Taitusi Lutui#71,Fred Matua#51;DL:Shaun Cody,Lawrence Jackson#96,Mike Patterson,Frostee Rucker#90;LB:Matt Grootegoed,Dallas Sartz#42,Lofa Tatupu;CB:Eric Wright,Justin Wyatt;S:Darnell Bing#20,Jason Leach",
    tex05: "RB:Selvin Young#22;WR:Brian Carter#2,Billy Pittman#5,Limas Sweed;TE:David Thomas#16;OL:Will Allen#72,Justin Blalock#63,Jonathan Scott#73,Lyle Sendlein#62,Kasey Studdard#64;DL:Tim Crowder#80,Frank Okam#97,Brian Robison#39,Rodrique Wright#90;LB:Rashad Bobino#44,Aaron Harris#2,Robert Killebrew#40;CB:Tarell Brown#5,Cedric Griffin#8;S:Michael Griffin#27",
    fla08: "RB:Chris Rainey#3/Speedster;WR:Percy Harvin/Slot Man,Louis Murphy#9,David Nelson#83;OL:Carl Johnson#57,Maurkice Pouncey#56,Mike Pouncey#55,Phil Trautwein#75,Jason Watkins#77;DL:Jermaine Cunningham#49,Lawrence Marsh#90,Terron Sanders#92,Justin Trattou#94;LB:Brandon Hicks#40,Brandon Spikes,Ryan Stamper#41;CB:Joe Haden,Janoris Jenkins#29;S:Ahmad Black#35,Major Wright#21",
    aub10: "RB:Michael Dyer;WR:Terrell Zachary#81,Kodi Burns#18,Darvin Adams#89;TE:Philip Lutzenkirchen#43;OL:Lee Ziemba#73,Mike Berry#66,Ryan Pugh#50,Byron Isom#57,Brandon Mosley#75;DL:Nosa Eguae#94,Zach Clayton#98,Antoine Carter#45;LB:Josh Bynes#17;CB:Demond Washington#14,Neiko Thorpe#15;S:Zac Etheridge#4,Mike McNeil#26",
    bama11:"QB:A.J. McCarron;WR:Marquis Maze,Darius Hanks;TE:Michael Williams;OL:Barrett Jones,Chance Warmack,William Vlachos,D.J. Fluker;DL:Josh Chapman;LB:Dont'a Hightower,C.J. Mosley,Courtney Upshaw,Nico Johnson;CB:Dre Kirkpatrick,DeQuan Menzie,Dee Milliner;S:Mark Barron,Robert Lester",
    fsu13: "RB:Devonta Freeman,Karlos Williams#9;WR:Rashad Greene#80,Kenny Shaw#81;TE:Nick O'Leary#35;OL:Cameron Erving#75,Bryan Stork#52,Josue Matias#70,Bobby Hart#51,Tre Jackson#54;DL:Timmy Jernigan#8,Mario Edwards#15;LB:Telvin Smith#22,Christian Jones#7;CB:P.J. Williams#26,Ronald Darby;S:Lamarcus Joyner,Terrence Brooks#31",
    clem16:"RB:Wayne Gallman;WR:Mike Williams/Jump Ball,Artavis Scott;TE:Jordan Leggett;OL:Mitch Hyatt,Tyrone Crowder,Jay Guillermo;DL:Christian Wilkins,Dexter Lawrence,Carlos Watkins,Clelin Ferrell;LB:Ben Boulware,Kendall Joseph;CB:Cordrea Tankersley;S:Jadar Johnson,Van Smith",
    lsu19: "RB:Clyde Edwards-Helaire;WR:Justin Jefferson,Terrace Marshall Jr.#6;TE:Thaddeus Moss#81;OL:Saahdiq Charles#77,Adrian Magee#73,Lloyd Cushenberry#79,Damien Lewis#68,Austin Deculus#76;DL:Neil Farrell Jr.#92,Tyler Shelvin#72,Rashard Lawrence#90;LB:Patrick Queen,Jacob Phillips#6,Damone Clark#35,K'Lavon Chaisson#18;CB:Derek Stingley Jr.,Kristian Fulton#1;S:Grant Delpit#7,JaCoby Stevens#3",
    tcu22: "RB:Kendre Miller,Emani Bailey#9;WR:Quentin Johnston/Jump Ball,Derius Davis#11/Deep Threat;TE:Jared Wiley#19;OL:Steve Avila#79,Alan Ali#56;DL:Dylan Horton#98,Caleb Fox#90;LB:Dee Winters#13,Johnny Hodges#57,Terrence Cooks#12;CB:Tre Tomlinson#1,Josh Newton#24;S:Mark Perry#3",
    nd12:  "QB:Everett Golson#5;RB:Theo Riddick#6,Cierre Wood#20;WR:T.J. Jones#7,John Goodman#81,Robby Toma#9;TE:Tyler Eifert#80/Receiving TE;OL:Zack Martin#70,Chris Watt#66,Braxston Cave#52,Mike Golic Jr.#57,Christian Lombard#74;DL:Stephon Tuitt#7,Louis Nix III#9,Kapron Lewis-Moore#89;LB:Prince Shembo#55,Danny Spond#13,Dan Fox#48;CB:Bennett Jackson#2,KeiVarae Russell#6;S:Zeke Motta#17,Matthias Farley#41",
    fla96: "RB:Fred Taylor#21,Elijah Williams#25;WR:Reidel Anthony#15,Ike Hilliard#19,Jacquez Green#5/Deep Threat;TE:Erron Kinney#83;OL:Jeff Mitchell#71,Donnie Young#75,Mo Collins#79,Zach Piller#69,Ryan Kalich#51;DL:Ed Chester#94,Reggie McGrew#92,Mike Moten#90,Tim Beauchamp#93;LB:Johnny Rutledge#58,Jevon Kearse#42/Blitzer,Mike Peterson#29,James Bates#44;CB:Fred Weary#24,Anthone Lott#9;S:Teako Brown#33,Lawrence Wright#4",
    osu02: "QB:Craig Krenzel;RB:Lydell Ross;WR:Michael Jenkins,Chris Gamble,Drew Carter;TE:Ben Hartsock;OL:Ivan Douglas,Adrien Clarke,Alex Stepanovich,Bryce Bishop,Shane Olivea;DL:Will Smith,Darrion Scott,Kenny Peterson,Tim Anderson;LB:Cie Grant,Matt Wilhelm,Robert Reynolds;CB:Chris Gamble,Dustin Fox;S:Donnie Nickey",
    ou00:  "RB:Quentin Griffin;WR:Antwone Savage#9,Andre Woolfolk#17,Curtis Fagan#12,Josh Norman#30;TE:Trent Smith#88;OL:Bubba Burcham#59,Scott Kempenich#72;DL:Ryan Fisher#94,Ramon Richardson#91,Corey Heinecke#89;LB:Rocky Calmus#20,Torrance Marshall#10,Roger Steffen#51;CB:Derrick Strait#23,Michael Thompson#19;S:Roy Williams/Enforcer,J. T. Thatcher#15,Brandon Everage#3",
    fsu93: "RB:Sean Jackson#35,William Floyd#44/Bruiser;WR:Tamarick Vanover#80/Deep Threat,Kez McCorvey#88,Matt Frier#12;OL:Juan Laureano#67,Lewis Tyre#66,Clay Shiver#53,Patrick McNeil#69,Forrest Conoly#79;DL:Toddrick McIntosh#94,Derrick Alexander#90,John Nance#57;LB:Derrick Brooks#10,Todd Rebol#37,Ken Alexander#36;CB:Clifton Abraham#2,Corey Sawyer#8;S:Richard Coes#16,Devin Bush#11",
    uga21: "QB:Stetson Bennett;RB:James Cook,Zamir White/Bruiser;WR:George Pickens;TE:John FitzPatrick;OL:Justin Shaffer,Jamaree Salyer;DL:Travon Walker,Devonte Wyatt;LB:Nakobe Dean,Quay Walker,Channing Tindall;CB:Derion Kendrick;S:Lewis Cine,Christopher Smith II",
    mich23:"QB:J. J. McCarthy;RB:Donovan Edwards;WR:Roman Wilson,Cornelius Johnson;TE:Colston Loveland,AJ Barner;OL:Zak Zinter,Drake Nugent,LaDarius Henderson;DL:Mason Graham,Kris Jenkins Jr.,Jaylen Harrell,Josaiah Stewart;LB:Junior Colson,Ernest Hausmann;CB:Will Johnson,Mike Sainristil;S:Rod Moore",
    bama20:"QB:Mac Jones;RB:Najee Harris;WR:Jaylen Waddle/Deep Threat,John Metchie III#8;TE:Miller Forristall#87;OL:Alex Leatherwood#70,Deonte Brown#65,Landon Dickerson#69,Emil Ekiyor Jr.#55,Evan Neal#73;DL:LaBryan Ray#18,D. J. Dale#94,Christian Barmore#58;LB:Will Anderson Jr.#31/Blitzer,Dylan Moses#32,Christian Harris#8,Ben Davis#1;CB:Patrick Surtain II/Lockdown,Josh Jobe#28;S:Jordan Battle#9,Daniel Wright#3",
    osu24: "QB:Will Howard#18;RB:Quinshon Judkins#1,TreVeyon Henderson;WR:Emeka Egbuka#2,Carnell Tate#17;TE:Gee Scott Jr.#88;OL:Donovan Jackson#74,Austin Siereveld#67,Carson Hinzman#75,Tegra Tshabola#77,Josh Fryar#70;DL:JT Tuimoloau#44,Tyleik Williams#91,Ty Hamilton#58,Jack Sawyer#33;LB:Sonny Styles#6,Cody Simon#0;CB:Davison Igbinosun#1,Denzel Burke#10;S:Caleb Downs#2,Lathan Ransom#8",
    ucf17: "RB:Adrian Killins Jr.#9/Speedster;WR:Tre'Quan Smith,Dredrick Snelson#5,Gabe Davis#13;TE:Jordan Akins#88,Jordan Franks#15;OL:Aaron Evans#66,Tate Hernley#75,Jordan Johnson#72,Wyatt Miller#78;DL:Jamiyus Pittman#5,Tony Guerad#93,Trysten Hill#9;LB:Shaquem Griffin,Pat Jasinski#56,Titus Davis#10;CB:Mike Hughes#19,Brandon Moore#20;S:Tre Neal#23,Kyle Gibson#25",
    utah08:"RB:Darrell Mack#6;WR:Bradon Godfrey#81,Freddie Brown#88,Brent Casteel#5;TE:Chris Joppru#80;OL:Zane Beadles#68,Caleb Schlauderaff#72,Zane Taylor,Robert Conley#66,Dustin Hensel#65;DL:Paul Kruger#11,Derrick Shelby#90,Greg Newman#56,Koa Misi#41;LB:Mike Wright,Chaz Walker#32;CB:Sean Smith#4,Brice McCain#1;S:Robert Johnson#17,Joe Dale#12",
    okst11:"QB:Brandon Weeden;RB:Joseph Randle,Jeremy Smith#31;WR:Josh Cooper#25,Hubert Anyiam,Tracy Moore#87;OL:Grant Garner#74,Levy Adcock#73,Lane Taylor#68,Nick Martinez#75,Jonathan Rush;DL:Jamie Blatnick#50,Richetti Jones#99,Nigel Nicholas#89,Christian Littlehead;LB:Shaun Lewis#11,Alex Elkins#37,Caleb Lavey#45;CB:Brodrick Brown#19,Justin Gilbert#4;S:Markelle Martin#10",
    msu15: "RB:L.J. Scott,Madre London;WR:Aaron Burbridge,Macgarrett Kings,R.J. Shelton;TE:Josiah Price;OL:Jack Allen,Jack Conklin;DL:Shilique Calhoun,Malik McDowell;LB:Riley Bullough,Ed Davis;CB:Vayante Copeland,Arjen Colquhoun;S:Demetrious Cox,Montae Nicholson",
    aub04: "RB:Carnell Williams#24/Speedster,Ronnie Brown#23/Bruiser;WR:Courtney Taylor#86,Ben Obomanu#2,Anthony Mix#9,Devin Aromashodu#1;TE:Cooper Wallace#8;OL:Marcus McNeill#73,Ben Grubbs#69,Danny Lindsey#68,Troy Reddick#66,Jeremy Ingle#67;DL:Bret Eddins#94,Stanley McClover#75,Tommy Jackson#58,Jay Ratliff#83;LB:Travis Williams#51,Kevin Sears#40,Antarrious Williams#31;CB:Carlos Rogers#14/Lockdown,David Irons#6;S:Junior Rosegreen#4,Will Herring#35",
    tex09: "RB:Tre' Newton,Cody Johnson/Bruiser;WR:Jordan Shipley,James Kirkendoll,Dan Buckner,Malcolm Williams;OL:Adam Ulatoski,Chris Hall,Charlie Tanner,Kyle Hix,Michael Huey;DL:Lamarr Houston,Sam Acho;LB:Sergio Kindle/Blitzer,Roddrick Muckelroy,Keenan Robinson,Emmanuel Acho;CB:Aaron Williams,Curtis Brown,Chykie Brown;S:Earl Thomas,Blake Gideon",
    lsu07: "QB:Matt Flynn;RB:Jacob Hester/Bruiser,Keiland Williams#5;WR:Early Doucet#9,Brandon LaFell#1,Demetrius Byrd#2;TE:Keith Zinger#89;OL:Herman Johnson#79,Ciron Black#70;DL:Ricky Jean-Francois#90,Kirston Pittman#49;LB:Ali Highsmith#7,Darry Beckwith#48;CB:Chevis Jackson#21;S:Craig Steltz#16,Chad Jones#3",
    bama09:"QB:Greg McElroy;WR:Julio Jones/Jump Ball,Mike McCoy;TE:Colin Peek;OL:Drew Davis,Mike Johnson;DL:Brandon Deaderick,Terrence Cody;LB:Rolando McClain,Cory Reamer;CB:Javier Arenas,Kareem Jackson;S:Justin Woodall",
    ou18:  "RB:Trey Sermon,Kennedy Brooks;WR:Marquise Brown/Deep Threat,CeeDee Lamb;TE:Grant Calcaterra;OL:Bobby Evans,Ben Powers,Creed Humphrey,Dru Samia,Cody Ford;DL:Kenneth Mann,Neville Gallimore,Amani Bledsoe;LB:Kenneth Murray,Curtis Bolton;CB:Tre Brown,Tre Norwood;S:Robert Barnes,Delarrin Turner-Yell",
    osu19: "QB:Justin Fields#1;RB:J. K. Dobbins#2,Master Teague#33;WR:Chris Olave#2,Binjimen Victor#9,K. J. Hill#14/Slot Man;TE:Jeremy Ruckert#88;OL:Thayer Munford#75,Jonah Jackson#73,Josh Myers#71,Wyatt Davis#52,Branden Bowen#76;DL:DaVon Hamilton#53,Jashon Cornell#9,Jonathon Cooper#18;LB:Pete Werner#30,Tuf Borland#33,Malik Harrison#39;CB:Jeff Okudah#1/Lockdown,Shaun Wade#24;S:Jordan Fuller#4,Brendon White#25",
    wf21:  "RB:Christian Beal-Smith,Christian Turner#0;WR:A. T. Perry#9/Deep Threat,Jaquarii Roberson,Taylor Morin#83,Donavon Greene#7;TE:Blake Whiteheart#85;OL:Zach Tom#50,Michael Jurgens#55,Sean Maginn#79;DL:Rondell Bothroyd#40,Miles Fox#11;LB:Luke Masterson#12,Ryan Smenda Jr.#5;CB:Ja'Sir Taylor#6;S:Nick Andersen#45,Traveon Redd#17",
    utah04:"RB:Marty Johnson#1;WR:Paris Warren,Steve Savoy#6,Travis LaTendresse#88,John Madsen#23;TE:Blake Burdette#47;OL:Tavo Tupola#78,David Dirkmaat#74,Jesse Boone#79,Chris Kemoeatu#68,Makai Aalona#70;DL:Sione Pouha#90,Steve Fifita#94,Jonathan Fanene#91,Marques Ledbetter#55;LB:Tommy Hackenbruck#40,Spencer Toone#9,Corey Dodds;CB:Ryan Smith#29,Bo Nagahi#22;S:Eric Weddle,Morgan Scalley#25",
    wash91:"QB:Billy Joe Hobert,Mark Brunell;RB:Jay Barry;WR:Mario Bailey,Orlando McKay;TE:Aaron Pierce;OL:Lincoln Kennedy,Ed Cunningham,Siupeli Malamala,Kris Rongen;LB:Dave Hoffmann,Donald Jones,Brett Collins,Chico Fraley;CB:Walter Bailey;S:Dana Hall",
    fla06: "RB:DeShawn Wynn#21;WR:Dallas Baker#81,Andre Caldwell#5,Jemalle Cornelius#6,Percy Harvin#8/Slot Man;TE:Tate Casey#84;OL:Phil Trautwein,Jim Tartt,Steve Rissler#79,Drew Miller,Carlton Medder;DL:Derrick Harvey#91,Jarvis Moss#94,Ray McDonald#95,Steven Harris#93;LB:Brandon Siler#40,Earl Everett#30,Brian Crum#13;CB:Reggie Lewis#22,Ryan Smith#28;S:Reggie Nelson#1,Tony Joiner#19",
    fsu23: "RB:Trey Benson;WR:Keon Coleman/Jump Ball,Johnny Wilson;TE:Jaheim Bell;OL:Maurice Smith,Casey Roddick,Robert Scott,Darius Washington;DL:Jared Verse,Braden Fiske;LB:Tatum Bethune;CB:Renardo Green,Jarrian Jones;S:Akeem Dent,Shyheim Brown",
    uga17: "QB:Jake Fromm;RB:Nick Chubb/Bruiser,Sony Michel;WR:Terry Godwin,Javon Wims,Mecole Hardman;TE:Isaac Nauta;OL:Isaiah Wynn,Lamont Gaillard,Andrew Thomas,Kendall Baker,Ben Cleveland;DL:Trenton Thompson,John Atkins,Jonathan Ledbetter;LB:Lorenzo Carter,Davin Bellamy,Natrez Patrick;CB:Deandre Baker,Aaron Davis;S:Dominick Sanders,J. R. Reed",
    osu14: "QB:J. T. Barrett#16,Cardale Jones;WR:Devin Smith#9/Deep Threat,Michael Thomas,Evan Spencer#6;TE:Jeff Heuerman#86;OL:Taylor Decker#68,Pat Elflein#65,Jacoby Boren#50,Billy Price#54,Darryl Baldwin#76;DL:Joey Bosa,Adolphus Washington#92,Michael Bennett;LB:Joshua Perry#37,Darron Lee#43,Curtis Grant#14;CB:Doran Grant#12,Eli Apple#13;S:Vonn Bell#11,Tyvis Powell#23",
    bama16:"QB:Jalen Hurts#2;RB:Damien Harris#34;WR:Calvin Ridley#3,ArDarius Stewart#13;TE:O. J. Howard#88;OL:Cam Robinson,Jonah Williams,Ross Pierschbacher,Bradley Bozeman,Alphonse Taylor;DL:Daron Payne#94,Dalvin Tomlinson;LB:Reuben Foster,Tim Williams#56,Ryan Anderson,Shaun Dion Hamilton;CB:Marlon Humphrey#26,Minkah Fitzpatrick#29;S:Ronnie Harrison#15,Eddie Jackson#4",
    clem18:"RB:Travis Etienne#9;WR:Hunter Renfrow#13/Slot Man,Tee Higgins#5,Justyn Ross#8;OL:Mitch Hyatt#75,Justin Falcinelli#50,Tremayne Anchrum#73;DL:Christian Wilkins#42,Clelin Ferrell#99,Dexter Lawrence#90,Austin Bryant#7;LB:Isaiah Simmons#11,Tre Lamar#57,Kendall Joseph#34;CB:Trayvon Mullen#1,A. J. Terrell#8",
    uga22: "QB:Stetson Bennett#13;RB:Kenny McIntosh#6;WR:Ladd McConkey#84,Marcus Rosemy-Jacksaint#1,Kearis Jackson#10;OL:Broderick Jones#59,Xavier Truss#73,Sedrick Van Pran-Granger#63,Tate Ratledge#69,Warren McClendon#70;DL:Nazir Stackhouse#78,Tramel Walthour#90;LB:Smael Mondon#2,Jamon Dumas-Johnson#10,Robert Beal Jr.#33;CB:Kelee Ringo#5,Kamari Lassiter#3;S:Christopher Smith II#29,Malaki Starks#24,Javon Bullard#22",
    ind25: "RB:Roman Hemby#1,Kaelon Black#8;WR:Elijah Sarratt#13,Omar Cooper#3,E.J. Williams#7;TE:Riley Nowakowski#37;OL:Carter Smith#65,Drew Evans#62,Pat Coogan#78,Bray Lynch#74,Adedamola Ajani#72;DL:Daniel Ndukwe#17,Mario Landino#97,Tyrique Tucker#95,Mikail Kamara#6;LB:Aiden Fisher#4,Rolijah Hardy#21;CB:D'Angelo Ponds#5,Jamari Sharpe#22,Devan Boykin#12;S:Louis Moore#7,Amare Ferrell#1"
  };
  var POOL = null, TEAMPOOL = {};
  function buildPool() {
    if (POOL) return POOL; POOL = {};
    Object.keys(ROSTERS).forEach(function (tid) { TEAMPOOL[tid] = {}; var onList = !RETIRED[tid] && !!teamOf(tid);
      ROSTERS[tid].split(";").forEach(function (grp) { var a = grp.split(":"), pos = a[0]; if (!POS[pos] || !a[1]) return;
        a[1].split(",").forEach(function (s) { var m = /^([^#\/]+)(?:#(\d+))?(?:\/(.+))?$/.exec(s.trim()); if (!m) return;
          var p = { n: m[1].trim(), num: m[2] ? +m[2] : null, arch: m[3] || null, pos: pos, team: tid };
          if (onList) (POOL[pos] = POOL[pos] || []).push(p); (TEAMPOOL[tid][pos] = TEAMPOOL[tid][pos] || []).push(p); }); }); });
    Object.keys(RETIRED).forEach(function (old) { if (!TEAMPOOL[old]) TEAMPOOL[old] = TEAMPOOL[RETIRED[old]] || {}; });   // owned cards with an older team id
    return POOL;
  }
  // ── special teams: each ladder season's real kicker and punter, "K:Name#num;P:Name#num" (kept apart from ROSTERS
  //    so packs, drops and starter squads roll exactly as before) ──
  // from StatMuse season stats: the player with the most field-goal attempts and the one with the most punts
  var SPEC = {"ariz08s": "K:Jason Bondzio;P:Keenyn Crier", "army18s": "K:Camden Bauman;P:Zach Potter", "asu24s": "K:Carston Kieffer;P:Kanyon Floyd", "aub10s": "K:Wes Byrum;P:Ryan Shoemaker", "aub13s": "K:Cody Parkey;P:Steven Clark", "bama15s": "K:Adam Griffith;P:JK Scott", "bama20s": "P:Charlie Scott", "bay13s": "K:Aaron Jones;P:Spencer Roth", "bay14s": "K:Chris Callahan;P:Spencer Roth", "bc84s": "K:Kevin Snow;P:Steve Peach", "boi06s": "P:Kyle Stringer", "byu24s": "P:Sam Vander Haar", "byu90s": "P:Brad Hunter", "cin21s": "K:Alex Bales;P:Mason Fletcher", "col90s": "K:Jim Harper;P:Tom Rouen", "ecu91s": "K:Anthony Brenner;P:John Jett", "fla08s": "K:Jonathan Phillips;P:Chas Henry", "fla96s": "K:Bart Edmiston;P:Robby Stevenson", "fres13s": "K:Blake Dunn;P:Garrett Swanson", "fsu13s": "P:Cason Beatty", "fsu14s": "K:Roberto Aguayo", "fsu93s": "K:Scott Bentley;P:Sean Liss", "gt90s": "K:Scott Sisson;P:Scott Aldredge", "hou11s": "K:Matt Hogan;P:Richie Leone", "ind25s": "K:Derek McCormick;P:James Evans", "iowa15s": "K:Marshall Koehn;P:Dillon Kidd", "isu20s": "K:Connor Assalley;P:Corey Dunn", "kan07s": "K:Scott Webb;P:Kyle Tucker", "ksu03s": "K:Joe Rheem;P:Jared Brite", "lou06s": "K:Art Carmody;P:Cory Goettsche", "lou16s": "K:Blanton Creque;P:Mason King", "lsu07s": "K:Colt David;P:Patrick Fisher", "lsu11s": "K:Drew Alleman;P:Brad Wing", "lsu19s": "K:Cade York;P:Zach Von Rosenberg", "mia01s": "K:Todd Sievers;P:Freddie Capshaw", "mia87s": "K:Greg Cox;P:Jeff Feagles", "mich16s": "K:Kenny Allen;P:Kenny Allen", "mich22s": "K:Jake Moody;P:Brad Robbins", "miz07s": "K:Adam Crossett", "mrsh97s": "K:Billy Malashevich;P:Chris Hanson", "msst14s": "P:Logan Cooke", "msu13s": "K:Michael Geiger;P:Mike Sadler", "ncst17s": "K:Kyle Bambard;P:A.J. Cole III", "nd12s": "P:Ben Turk", "nd88s": "K:Billy Hackett;P:Sean Connor", "neb01s": "K:Josh Brown;P:Kyle Larson", "neb83s": "K:Mark Hagerman;P:Tom Demmel", "neb94s": "K:Tom Sieler;P:Darin Erstad", "niu12s": "K:Mathew Sims;P:Ryan Neir", "nw95s": "K:Brian Gowins;P:Paul Burton", "okst11s": "K:Quinn Sharp;P:Quinn Sharp", "ole24s": "K:Caden Davis;P:Fraser Masin", "ore14s": "K:Aidan Schneider;P:Ian Wheeler", "osu02s": "K:Mike Nugent;P:Andy Groom", "osu14s": "K:Sean Nuernberger;P:Cameron Johnston", "osu19s": "K:Blake Haubeil;P:Drue Chrisman", "ou00s": "K:Tim Duncan;P:Jeff Ferguson", "ou17s": "P:Reeves Mundschau", "pitt76s": "K:Carson Long;P:Larry Swider", "psu24s": "K:Ryan Barker", "psu94s": "K:Brett Conway;P:Darrell Kania", "pur00s": "K:Travis Dorsch;P:Scott Kurz", "rut76s": "K:Kennan Startzell;P:Joe Moss", "sc11s": "P:Joey Scribner-Howard", "sdsu92s": "K:Andy Trakas;P:Scott Oatsvall", "stan10s": "K:Nate Whitaker", "tamu12s": "K:Taylor Bertolet;P:Ryan Epperson", "tcu10s": "K:Ross Evans;P:Anson Kelton", "tcu22s": "K:Griffin Kell;P:Jordy Sandy", "ten98s": "K:Jeff Hall;P:David Leaverton", "tex05s": "P:Trevor Gerland", "tex24s": "P:Michael Kern", "ttu08s": "K:Donnie Carona;P:Jonathan Lacour", "tul22s": "K:Valentino Ambrosio;P:Casey Glover", "ucf17s": "K:Matthew Wright", "ucla24s": "K:Mateen Bhaghani;P:Chase Barry", "uga18s": "K:Rodrigo Blankenship;P:Jake Camarda", "uga22s": "K:Jack Podlesny", "usc03s": "K:Ryan Killeen;P:Tom Malone", "usc04s": "K:Ryan Killeen;P:Tom Malone", "utah04s": "K:David Carroll;P:Matt Kovacevich", "utah08s": "K:Louie Sakoda;P:Louie Sakoda", "uva89s": "K:Jake McInerney;P:Ed Garno", "van12s": "K:Carey Spear;P:Richard Kent", "vt99s": "K:Shayne Graham;P:Jimmy Kibble", "wash16s": "K:Cameron Van Winkle;P:Cameron Van Winkle", "wash23s": "K:Grady Gross", "wf21s": "K:Nick Sciba;P:Ivan Mora", "wf26s": "K:Connor Calvert;P:Ethan Hyams", "wis17s": "K:Rafael Gaglianone;P:Anthony Lotti", "wis99s": "K:Mark Neuser", "wmu16s": "K:Butch Hampton;P:James Coleman", "wvu07s": "K:Chris Glenn;P:Chris Glenn", "wvu16s": "K:Josh Lambert"};
  var SPECP = null;
  function specPool() {
    if (SPECP) return SPECP; SPECP = { team: {}, all: { K: [], P: [] } };
    Object.keys(SPEC).forEach(function (tid) { var tp = SPECP.team[tid] = {}, onList = !RETIRED[tid] && !!teamOf(tid);
      SPEC[tid].split(";").forEach(function (grp) { var a = grp.split(":"), pos = a[0]; if (!POS[pos] || POS[pos].side !== "st" || !a[1]) return;
        a[1].split(",").forEach(function (s) { var m = /^([^#\/]+)(?:#(\d+))?(?:\/(.+))?$/.exec(s.trim()); if (!m) return;
          var p = { n: m[1].trim(), num: m[2] ? +m[2] : null, arch: m[3] || null, pos: pos, team: tid };
          (tp[pos] = tp[pos] || []).push(p); if (onList) SPECP.all[pos].push(p); }); }); });
    return SPECP;
  }
  // ── favorite school: a school's ladder seasons together (Wake Forest '06 and '21, etc.) ──
  var FAV_SHARE = 0.2;   // share of the starter squad from the favorite school (14 x 0.2 = 3)
  function schoolOf(T) { return T ? T.n.replace(/^\d{4} /, "") : ""; }
  // schools only: the All-Star games' rosters are not schools, so they are left out
  function schools() { var seen = {}, out = []; CPU.forEach(function (T) { if (ALLSTARS.indexOf(T) >= 0) return; var s = schoolOf(T); if (!seen[s]) { seen[s] = 1; out.push(s); } }); return out.sort(); }
  // every player from that school's seasons, by position; null if the school is unknown
  function favPool(school) { if (!school || schools().indexOf(school) < 0) return null; buildPool(); var out = {}, any = false;
    CPU.forEach(function (T) { if (schoolOf(T) !== school) return; var tp = TEAMPOOL[T.id] || {};
      Object.keys(tp).forEach(function (pos) { out[pos] = (out[pos] || []).concat(tp[pos]); any = true; }); });
    return any ? out : null; }
  // a real name for a starter card, drawn from every school except favSchool (so the 20% stays exact)
  function realizeOutside(c, seed, school) {
    if (!REAL || !c) return c;
    var pool = (buildPool()[c.pos] || []).filter(function (p) { return schoolOf(teamOf(p.team)) !== school; });
    if (!pool.length) return realize(c, seed);
    return putPlayer(c, pool[Math.floor(rng(String(seed) + "~real")() * pool.length)]);
  }
  function teamOf(id) { if (RETIRED[id]) id = RETIRED[id]; for (var i = 0; i < CPU.length; i++) if (CPU[i].id === id) return CPU[i]; return null; }
  function shortSeason(T) { return T ? T.n.replace(/^(\d{2})(\d{2}) (.*)$/, "$3 '$2") : ""; }
  // Skin tone (0 light … 5 dark) for real players, by name (or "team:name"). Looks only, never stats.
  var SKIN_REAL = {"William Bell":4,"Marco Coleman":4,"Willie Clay":4,"Calvin Tiggle":4,"Aaron Curry":4,"Alphonso Smith":4,"Josh Gattis":4,"Kenneth Moore":4,"Jyles Tucker":4,"Willie Idlette":4,"Ryan Clady":4,"Orlando Scandrick":4,"Kyle Wilson":4,"Legedu Naanee":4,"Gerald Alexander":4,"Drisan James":4,"Jerard Rabb":4,"Leon White":4,"Adam Haysbert":4,"Mike Archie":4,"Bobby Engram":4,"Freddie Scott":4,"Andre Johnson":4,"Mark Tate":4,"Kim Herring":4,"Ahman Green":4,"Clester Johnson":4,"Reggie Baul":4,"Terrell Farley":4,"Jay Foreman":4,"Michael Booker":4,"Tyrone Williams":4,"Mike Minter":4,"Tony Veland":4,"Tee Martin":4,"Travis Henry":4,"Shawn Bryson":4,"Cedrick Wilson":4,"Cosey Coleman":4,"Mercedes Hamilton":4,"Shaun Ellis":4,"Darwin Walker":4,"Raynoch Thompson":4,"Eric Westmoreland":4,"Al Wilson":4,"Dwayne Goodrich":4,"Deon Grant":4,"Chris Howard":4,"Chris Floyd":4,"Tai Streets":4,"Russell Shaw":4,"Josh Williams":4,"James Hall":4,"Sam Sword":4,"Dhani Jones":4,"Andre Weathers":4,"Tommy Hendricks":4,"Marcus Ray":4,"Shyrone Stith":4,"Jarrett Ferguson":4,"Andre Davis":4,"Ricky Hall":4,"Ike Charlton":4,"Anthony Midget":4,"Cory Bird":4,"Jamel Smith":4,"Royce Freeman":4,"Byron Marshall":4,"Devon Allen":4,"Darren Carrington":4,"Keanon Lowe":4,"Arik Armstead":4,"DeForest Buckner":4,"Tony Washington":4,"Derrick Malone":4,"Rodney Hardrick":4,"Troy Hill":4,"Erick Dargan":4,"Najeh Davenport":4,"Kevin Beard":4,"Bryant McKinnie":4,"Andrew Williams":4,"William Joseph":4,"Jerome McDougle":4,"D.J. Williams":4,"Jonathan Vilma":4,"Chris Campbell":4,"Mike Rumph":4,"Phillip Buchanon":4,"James Lewis":4,"Reggie Bush":4,"Steve Smith":4,"Dwayne Jarrett":4,"Alex Holmes":4,"Lawrence Jackson":4,"Mike Patterson":4,"Frostee Rucker":4,"Eric Wright":4,"Justin Wyatt":4,"Darnell Bing":4,"Jason Leach":4,"Selvin Young":4,"Billy Pittman":4,"Limas Sweed":4,"Justin Blalock":4,"Jonathan Scott":4,"Tim Crowder":4,"Frank Okam":4,"Rodrique Wright":4,"Rashad Bobino":4,"Aaron Harris":4,"Robert Killebrew":4,"Tarell Brown":4,"Cedric Griffin":4,"Michael Griffin":4,"Chris Rainey":4,"Percy Harvin":4,"Louis Murphy":4,"Carl Johnson":4,"Maurkice Pouncey":4,"Mike Pouncey":4,"Jermaine Cunningham":4,"Lawrence Marsh":4,"Brandon Hicks":4,"Brandon Spikes":4,"Ryan Stamper":4,"Joe Haden":4,"Janoris Jenkins":4,"Ahmad Black":4,"Major Wright":4,"Michael Dyer":4,"Terrell Zachary":4,"Kodi Burns":4,"Darvin Adams":4,"Byron Isom":4,"Antoine Carter":4,"Josh Bynes":4,"Demond Washington":4,"Neiko Thorpe":4,"Zac Etheridge":4,"Mike McNeil":4,"Marquis Maze":4,"Darius Hanks":4,"Michael Williams":4,"Chance Warmack":4,"D.J. Fluker":4,"Josh Chapman":4,"Dont'a Hightower":4,"C.J. Mosley":4,"Courtney Upshaw":4,"Nico Johnson":4,"Dre Kirkpatrick":4,"DeQuan Menzie":4,"Dee Milliner":4,"Mark Barron":4,"Robert Lester":4,"Devonta Freeman":4,"Karlos Williams":4,"Rashad Greene":4,"Kenny Shaw":4,"Cameron Erving":4,"Bobby Hart":4,"Tre Jackson":4,"Timmy Jernigan":4,"Mario Edwards":4,"Telvin Smith":4,"Christian Jones":4,"P.J. Williams":4,"Ronald Darby":4,"Lamarcus Joyner":4,"Terrence Brooks":4,"Wayne Gallman":4,"Mike Williams":4,"Artavis Scott":4,"Jordan Leggett":4,"Tyrone Crowder":4,"Christian Wilkins":4,"Carlos Watkins":4,"Clelin Ferrell":4,"Kendall Joseph":4,"Cordrea Tankersley":4,"Jadar Johnson":4,"Van Smith":4,"Clyde Edwards-Helaire":4,"Justin Jefferson":4,"Terrace Marshall Jr.":4,"Thaddeus Moss":4,"Saahdiq Charles":4,"Adrian Magee":4,"Lloyd Cushenberry":4,"Damien Lewis":4,"Austin Deculus":4,"Neil Farrell Jr.":4,"Tyler Shelvin":4,"Rashard Lawrence":4,"Patrick Queen":4,"Jacob Phillips":4,"Damone Clark":4,"K'Lavon Chaisson":4,"Derek Stingley Jr.":4,"Kristian Fulton":4,"Grant Delpit":4,"JaCoby Stevens":4,"Kendre Miller":4,"Emani Bailey":4,"Quentin Johnston":4,"Derius Davis":4,"Dylan Horton":4,"Dee Winters":4,"Johnny Hodges":4,"Terrence Cooks":4,"Tre Tomlinson":4,"Josh Newton":4,"Mark Perry":4,"Everett Golson":4,"Theo Riddick":4,"Cierre Wood":4,"T.J. Jones":4,"Stephon Tuitt":4,"Louis Nix III":4,"Kapron Lewis-Moore":4,"Prince Shembo":4,"Bennett Jackson":4,"KeiVarae Russell":4,"Matthias Farley":4,"Fred Taylor":4,"Elijah Williams":4,"Reidel Anthony":4,"Ike Hilliard":4,"Jacquez Green":4,"Erron Kinney":4,"Mo Collins":4,"Ed Chester":4,"Reggie McGrew":4,"Johnny Rutledge":4,"Jevon Kearse":4,"Mike Peterson":4,"Fred Weary":4,"Anthone Lott":4,"Teako Brown":4,"Lawrence Wright":4,"Lydell Ross":4,"Michael Jenkins":4,"Chris Gamble":4,"Drew Carter":4,"Adrien Clarke":4,"Will Smith":4,"Darrion Scott":4,"Kenny Peterson":4,"Cie Grant":4,"Robert Reynolds":4,"Quentin Griffin":4,"Antwone Savage":4,"Andre Woolfolk":4,"Curtis Fagan":4,"Torrance Marshall":4,"Derrick Strait":4,"Michael Thompson":4,"Roy Williams":4,"Brandon Everage":4,"Sean Jackson":4,"William Floyd":4,"Tamarick Vanover":4,"Kez McCorvey":4,"Derrick Alexander":4,"Derrick Brooks":4,"Clifton Abraham":4,"Corey Sawyer":4,"Devin Bush":4,"James Cook":4,"Zamir White":4,"George Pickens":4,"Justin Shaffer":4,"Jamaree Salyer":4,"Travon Walker":4,"Devonte Wyatt":4,"Nakobe Dean":4,"Quay Walker":4,"Channing Tindall":4,"Derion Kendrick":4,"Lewis Cine":4,"Christopher Smith II":4,"Donovan Edwards":4,"Roman Wilson":4,"Cornelius Johnson":4,"LaDarius Henderson":4,"Kris Jenkins Jr.":4,"Jaylen Harrell":4,"Josaiah Stewart":4,"Junior Colson":4,"Will Johnson":4,"Mike Sainristil":4,"Rod Moore":4,"Najee Harris":4,"Jaylen Waddle":4,"John Metchie III":4,"Alex Leatherwood":4,"Deonte Brown":4,"Emil Ekiyor Jr.":4,"Evan Neal":4,"LaBryan Ray":4,"D. J. Dale":4,"Christian Barmore":4,"Will Anderson Jr.":4,"Dylan Moses":4,"Christian Harris":4,"Ben Davis":4,"Patrick Surtain II":4,"Josh Jobe":4,"Jordan Battle":4,"Daniel Wright":4,"Quinshon Judkins":4,"TreVeyon Henderson":4,"Emeka Egbuka":4,"Carnell Tate":4,"Gee Scott Jr.":4,"Donovan Jackson":4,"Tyleik Williams":4,"Ty Hamilton":4,"Sonny Styles":4,"Cody Simon":4,"Denzel Burke":4,"Caleb Downs":4,"Lathan Ransom":4,"Adrian Killins Jr.":4,"Tre'Quan Smith":4,"Dredrick Snelson":4,"Gabe Davis":4,"Jordan Akins":4,"Aaron Evans":4,"Jamiyus Pittman":4,"Trysten Hill":4,"Shaquem Griffin":4,"Titus Davis":4,"Mike Hughes":4,"Brandon Moore":4,"Tre Neal":4,"Kyle Gibson":4,"Darrell Mack":4,"Freddie Brown":4,"Derrick Shelby":4,"Sean Smith":4,"Brice McCain":4,"Robert Johnson":4,"Joseph Randle":4,"Jeremy Smith":4,"Tracy Moore":4,"Richetti Jones":4,"Shaun Lewis":4,"Brodrick Brown":4,"Justin Gilbert":4,"Markelle Martin":4,"L.J. Scott":4,"Madre London":4,"Aaron Burbridge":4,"Macgarrett Kings":4,"R.J. Shelton":4,"Shilique Calhoun":4,"Malik McDowell":4,"Ed Davis":4,"Vayante Copeland":4,"Arjen Colquhoun":4,"Demetrious Cox":4,"Montae Nicholson":4,"Carnell Williams":4,"Ronnie Brown":4,"Courtney Taylor":4,"Ben Obomanu":4,"Anthony Mix":4,"Devin Aromashodu":4,"Marcus McNeill":4,"Ben Grubbs":4,"Stanley McClover":4,"Tommy Jackson":4,"Travis Williams":4,"Carlos Rogers":4,"David Irons":4,"Junior Rosegreen":4,"Tre' Newton":4,"Cody Johnson":4,"Malcolm Williams":4,"Dan Buckner":4,"Lamarr Houston":4,"Sergio Kindle":4,"Roddrick Muckelroy":4,"Keenan Robinson":4,"Aaron Williams":4,"Curtis Brown":4,"Chykie Brown":4,"Earl Thomas":4,"Keiland Williams":4,"Early Doucet":4,"Brandon LaFell":4,"Demetrius Byrd":4,"Herman Johnson":4,"Ciron Black":4,"Ricky Jean-Francois":4,"Kirston Pittman":4,"Ali Highsmith":4,"Darry Beckwith":4,"Chevis Jackson":4,"Chad Jones":4,"Julio Jones":4,"Mike McCoy":4,"Mike Johnson":4,"Brandon Deaderick":4,"Terrence Cody":4,"Rolando McClain":4,"Javier Arenas":4,"Kareem Jackson":4,"Justin Woodall":4,"Trey Sermon":4,"Kennedy Brooks":4,"Marquise Brown":4,"CeeDee Lamb":4,"Bobby Evans":4,"Cody Ford":4,"Neville Gallimore":4,"Amani Bledsoe":4,"Kenneth Murray":4,"Curtis Bolton":4,"Tre Brown":4,"Tre Norwood":4,"Robert Barnes":4,"Delarrin Turner-Yell":4,"Justin Fields":4,"J. K. Dobbins":4,"Master Teague":4,"Chris Olave":4,"Binjimen Victor":4,"K. J. Hill":4,"Thayer Munford":4,"Jonah Jackson":4,"Wyatt Davis":4,"DaVon Hamilton":4,"Jashon Cornell":4,"Jonathon Cooper":4,"Malik Harrison":4,"Jeff Okudah":4,"Shaun Wade":4,"Jordan Fuller":4,"Brendon White":4,"Christian Beal-Smith":4,"Christian Turner":4,"A. T. Perry":4,"Jaquarii Roberson":4,"Donavon Greene":4,"Ja'Sir Taylor":4,"Traveon Redd":4,"Marty Johnson":4,"Paris Warren":4,"Steve Savoy":4,"Mario Bailey":4,"Orlando McKay":4,"Lincoln Kennedy":4,"Donald Jones":4,"Walter Bailey":4,"Dana Hall":4,"DeShawn Wynn":4,"Dallas Baker":4,"Andre Caldwell":4,"Jemalle Cornelius":4,"Derrick Harvey":4,"Jarvis Moss":4,"Ray McDonald":4,"Brandon Siler":4,"Earl Everett":4,"Reggie Lewis":4,"fla06:Ryan Smith":4,"Reggie Nelson":4,"Tony Joiner":4,"Trey Benson":4,"Keon Coleman":4,"Johnny Wilson":4,"Jaheim Bell":4,"Maurice Smith":4,"Robert Scott":4,"Darius Washington":4,"Tatum Bethune":4,"Renardo Green":4,"Jarrian Jones":4,"Akeem Dent":4,"Shyheim Brown":4,"Nick Chubb":4,"Sony Michel":4,"Terry Godwin":4,"Javon Wims":4,"Mecole Hardman":4,"Isaiah Wynn":4,"Lamont Gaillard":4,"Andrew Thomas":4,"Kendall Baker":4,"Ben Cleveland":4,"Trenton Thompson":4,"John Atkins":4,"Jonathan Ledbetter":4,"Lorenzo Carter":4,"Davin Bellamy":4,"Natrez Patrick":4,"Deandre Baker":4,"Aaron Davis":4,"Dominick Sanders":4,"J. R. Reed":4,"J. T. Barrett":4,"Cardale Jones":4,"Devin Smith":4,"Michael Thomas":4,"Evan Spencer":4,"Darryl Baldwin":4,"Adolphus Washington":4,"Michael Bennett":4,"Joshua Perry":4,"Darron Lee":4,"Curtis Grant":4,"Doran Grant":4,"Eli Apple":4,"Vonn Bell":4,"Tyvis Powell":4,"Jalen Hurts":4,"Damien Harris":4,"Calvin Ridley":4,"ArDarius Stewart":4,"O. J. Howard":4,"Cam Robinson":4,"Alphonse Taylor":4,"Daron Payne":4,"Dalvin Tomlinson":4,"Reuben Foster":4,"Tim Williams":4,"Ryan Anderson":4,"Shaun Dion Hamilton":4,"Marlon Humphrey":4,"Minkah Fitzpatrick":4,"Ronnie Harrison":4,"Eddie Jackson":4,"Travis Etienne":4,"Tee Higgins":4,"Justyn Ross":4,"Tremayne Anchrum":4,"Austin Bryant":4,"Isaiah Simmons":4,"Tre Lamar":4,"Trayvon Mullen":4,"A. J. Terrell":4,"Kenny McIntosh":4,"Marcus Rosemy-Jacksaint":4,"Kearis Jackson":4,"Broderick Jones":4,"Sedrick Van Pran-Granger":4,"Warren McClendon":4,"Nazir Stackhouse":4,"Tramel Walthour":4,"Smael Mondon":4,"Jamon Dumas-Johnson":4,"Robert Beal Jr.":4,"Kelee Ringo":4,"Kamari Lassiter":4,"Malaki Starks":4,"Javon Bullard":4,"Roman Hemby":4,"Kaelon Black":4,"Elijah Sarratt":4,"Omar Cooper":4,"E.J. Williams":4,"D'Angelo Ponds":4,"Louis Moore":4,"Amare Ferrell":4,"Daniel Ndukwe":4,"Mikail Kamara":4,"Phil Yeboah-Kodie":5,"Ifo Ekpre-Olomu":5,"Dexter Lawrence":5,"Nosa Eguae":5,"Tegra Tshabola":5,"Davison Igbinosun":5,"Hubert Anyiam":5,"Sam Acho":5,"Emmanuel Acho":5,"Josue Matias":3,"Lakei Heimuli":2,"Kurt Gouveia":2,"Hamani Stevens":2,"Taitusi Lutui":2,"Fred Matua":2,"Lofa Tatupu":2,"Robby Toma":2,"JT Tuimoloau":2,"Koa Misi":2,"Dru Samia":2,"Tavo Tupola":2,"Chris Kemoeatu":2,"Makai Aalona":2,"Sione Pouha":2,"Steve Fifita":2,"Jonathan Fanene":2,"Bo Nagahi":2,"Siupeli Malamala":2,"Louis Wong":1,"Marco Rivera":1,"Sherko Haji-Rasouli":1,"Joaquin Gonzalez":1,"Steve Avila":1,"Juan Laureano":1,"Coleman Rudolph":0,"Jon Abbate":0,"Steve Justice":0,"Steve Vallos":0,"Riley Swanson":0,"Jared Zabransky":0,"Korey Hall":0,"Marty Tadman":0,"Andrew Woodruff":0,"Derek Schouman":0,"Glen Kozlowski":0,"Trevor Matich":0,"Kyle Morrell":0,"Mark Bellini":0,"Cary Whittingham":0,"Jim Herrmann":0,"Kerry Collins":0,"Kyle Brady":0,"Jeff Hartings":0,"Brian Gelzheiser":0,"Keith Conlin":0,"Bucky Greeley":0,"Jeff Makovicka":0,"Mark Gilman":0,"Aaron Taylor":0,"Aaron Graham":0,"Jason Peter":0,"Jared Tomich":0,"Phil Ellis":0,"Steve Ott":0,"Chad Clifton":0,"Spencer Riley":0,"John Finlayson":0,"Brian Griese":0,"Jerame Tuman":0,"Jeff Backus":0,"Steve Hutchinson":0,"Zach Adami":0,"Chris Ziemann":0,"Jon Jansen":0,"Glen Steele":0,"Rob Renes":0,"Clint Copenhaver":0,"Dave Kadela":0,"Matt Lehr":0,"John Engelberger":0,"Ben Taylor":0,"Nick Sorensen":0,"Johnny Mundt":0,"Hroniss Grasu":0,"Jake Fisher":0,"Andre Yruretagoyena":0,"Ken Dorsey":0,"Jeremy Shockey":0,"Brett Romberg":0,"Martin Bibla":0,"Matt Walters":0,"Sam Baker":0,"Ryan Kalil":0,"Matt Grootegoed":0,"Dallas Sartz":0,"David Thomas":0,"Lyle Sendlein":0,"Kasey Studdard":0,"Brian Robison":0,"David Nelson":0,"Phil Trautwein":0,"Justin Trattou":0,"Philip Lutzenkirchen":0,"Lee Ziemba":0,"Ryan Pugh":0,"A.J. McCarron":0,"Barrett Jones":0,"William Vlachos":0,"Nick O'Leary":0,"Bryan Stork":0,"Mitch Hyatt":0,"Ben Boulware":0,"Jared Wiley":0,"John Goodman":0,"Tyler Eifert":0,"Zack Martin":0,"Chris Watt":0,"Braxston Cave":0,"Mike Golic Jr.":0,"Christian Lombard":0,"Danny Spond":0,"Dan Fox":0,"Zeke Motta":0,"Jeff Mitchell":0,"Zach Piller":0,"James Bates":0,"Craig Krenzel":0,"Ben Hartsock":0,"Alex Stepanovich":0,"Shane Olivea":0,"Tim Anderson":0,"Matt Wilhelm":0,"Dustin Fox":0,"Donnie Nickey":0,"Trent Smith":0,"Rocky Calmus":0,"J. T. Thatcher":0,"Matt Frier":0,"Clay Shiver":0,"Todd Rebol":0,"Stetson Bennett":0,"John FitzPatrick":0,"J. J. McCarthy":0,"Colston Loveland":0,"AJ Barner":0,"Zak Zinter":0,"Drake Nugent":0,"Mason Graham":0,"Ernest Hausmann":0,"Mac Jones":0,"Miller Forristall":0,"Landon Dickerson":0,"Will Howard":0,"Austin Siereveld":0,"Carson Hinzman":0,"Josh Fryar":0,"Jack Sawyer":0,"Tate Hernley":0,"Wyatt Miller":0,"Pat Jasinski":0,"Brent Casteel":0,"Zane Beadles":0,"Caleb Schlauderaff":0,"Paul Kruger":0,"Brandon Weeden":0,"Josh Cooper":0,"Levy Adcock":0,"Lane Taylor":0,"Jamie Blatnick":0,"Caleb Lavey":0,"Grant Garner":0,"Josiah Price":0,"Jack Allen":0,"Jack Conklin":0,"Riley Bullough":0,"Jay Ratliff":0,"Will Herring":0,"Danny Lindsey":0,"Jordan Shipley":0,"Adam Ulatoski":0,"Chris Hall":0,"Charlie Tanner":0,"Blake Gideon":0,"Matt Flynn":0,"Jacob Hester":0,"Craig Steltz":0,"Greg McElroy":0,"Colin Peek":0,"Cory Reamer":0,"Grant Calcaterra":0,"Ben Powers":0,"Creed Humphrey":0,"Jeremy Ruckert":0,"Josh Myers":0,"Branden Bowen":0,"Pete Werner":0,"Tuf Borland":0,"Taylor Morin":0,"Blake Whiteheart":0,"Zach Tom":0,"Michael Jurgens":0,"Sean Maginn":0,"Luke Masterson":0,"Nick Andersen":0,"Travis LaTendresse":0,"John Madsen":0,"Eric Weddle":0,"Morgan Scalley":0,"Spencer Toone":0,"Tommy Hackenbruck":0,"Billy Joe Hobert":0,"Mark Brunell":0,"Ed Cunningham":0,"Dave Hoffmann":0,"Chico Fraley":0,"Steve Rissler":0,"Drew Miller":0,"Casey Roddick":0,"Jared Verse":0,"Braden Fiske":0,"Jake Fromm":0,"Isaac Nauta":0,"Jeff Heuerman":0,"Taylor Decker":0,"Pat Elflein":0,"Jacoby Boren":0,"Billy Price":0,"Joey Bosa":0,"Jonah Williams":0,"Ross Pierschbacher":0,"Bradley Bozeman":0,"Hunter Renfrow":0,"Justin Falcinelli":0,"Ladd McConkey":0,"Tate Ratledge":0,"Riley Nowakowski":0,"Carter Smith":0,"Pat Coogan":0,"Bray Lynch":0,"Aiden Fisher":0};
  // Ryan's picks from the skin tone picker (Dec 21, 2026), by team id and name; they win over anything above
  var SKIN_PICKS = {"ariz08s:Mike Thomas":5,"isu20s:Mike Rose":1,"ariz08s:Rob Gronkowski":1,"bc84s:Doug Flutie":1,"rut76s:Bret Kosup":1,"rut76s:Mark Lassiter":5,"rut76s:Nate Toran":5,"rut76s:Dino Mangiero":1,"rut76s:Jim Hughes":1,"navy63s:Roger Staubach":1,"navy63s:Pat Donnelly":1,"navy63s:John Sai":1,"van12s:Jordan Rodgers":1,"van12s:Zac Stacy":5,"van12s:Brian Kimbrow":5,"van12s:Jordan Matthews":5,"van12s:Chris Boyd":5,"van12s:Jonathan Krause":5,"van12s:Kris Kentera":1,"van12s:Rob Lohr":5,"van12s:Walker May":1,"van12s:Kyle Woestmann":1,"van12s:Archibald Barnes":5,"van12s:Chase Garnham":1,"van12s:Andre Hal":5,"van12s:Steven Clarke":5,"van12s:Kenny Ladler":5,"van12s:Javon Marshall":5,"bc84s:Gerard Phelan":1,"nw95s:Steve Schnur":1,"nw95s:Darnell Autry":5,"nw95s:Pat Fitzgerald":1,"uva89s:Shawn Moore":5,"uva89s:Herman Moore":5,"lou16s:Brandon Radcliff":5,"lou16s:James Quick":5,"lou16s:Jaire Alexander":5,"ncst17s:Ryan Finley":1,"ncst17s:Nyheim Hines":5,"ncst17s:Kelvin Harmon":5,"ncst17s:Bradley Chubb":5,"ncst17s:B.J. Hill":5,"iowa15s:C.J. Beathard":1,"iowa15s:Jordan Canzeri":1,"iowa15s:George Kittle":1,"iowa15s:Josey Jewell":1,"iowa15s:Desmond King":5,"tamu12s:Johnny Manziel":1,"tamu12s:Mike Evans":5,"tamu12s:Luke Joeckel":1,"okst11s:Nick Martinez":2,"okst11s:Jonathan Rush":5,"okst11s:Nigel Nicholas":5,"okst11s:Christian Littlehead":4,"okst11s:Alex Elkins":1,"ttu08s:Graham Harrell":1,"ttu08s:Michael Crabtree":5,"ttu08s:Brandon Carter":5,"ecu91s:Jeff Blake":5,"ecu91s:Junior Smith":5,"ecu91s:Robert Jones":5,"tcu22s:Alan Ali":3,"tcu22s:Caleb Fox":1,"bay13s:Bryce Petty":5,"bay13s:Lache Seastrunk":5,"bay13s:Antwan Goodley":5,"bay13s:Ahmad Dixon":5,"wvu07s:Pat White":5,"wvu07s:Steve Slaton":5,"wvu07s:Noel Devine":5,"asu24s:Sam Leavitt":1,"asu24s:Cam Skattebo":1,"asu24s:Jordyn Tyson":5,"fres13s:Derek Carr":1,"fres13s:Davante Adams":5,"utah08s:Matt Asiata":4,"utah08s:Bradon Godfrey":1,"utah08s:Chris Joppru":1,"utah08s:Zane Taylor":1,"utah08s:Robert Conley":1,"utah08s:Dustin Hensel":1,"utah08s:Greg Newman":5,"utah08s:Mike Wright":1,"utah08s:Chaz Walker":1,"utah08s:Joe Dale":5,"sdsu92s:David Lowery":5,"sdsu92s:Darnay Scott":5,"byu90s:Ty Detmer":1,"byu90s:Matt Bellini":1,"byu90s:Chris Jefferies":5,"ark11s:Tyler Wilson":1,"ark11s:Jarius Wright":5,"ark11s:Greg Childs":5,"msst14s:Dak Prescott":5,"msst14s:Josh Robinson":5,"msst14s:Benardrick McKinney":5,"tul22s:Michael Pratt":1,"tul22s:Tyjae Spears":5,"ucla24s:Ethan Garbers":1,"ucla24s:Carson Schwesinger":1,"ucla24s:Femi Oladejo":5,"wf21s:A.T. Perry":5,"wf21s:Rondell Bothroyd":5,"wf21s:Miles Fox":5,"wf21s:Ryan Smenda Jr.":5,"miz07s:Chase Daniel":1,"miz07s:Jeremy Maclin":5,"miz07s:Danario Alexander":5,"isu20s:Brock Purdy":1,"isu20s:Breece Hall":5,"isu20s:Charlie Kolar":1,"kan07s:Todd Reesing":1,"kan07s:Brandon McAnderson":5,"kan07s:Dezmon Briscoe":5,"kan07s:Aqib Talib":5,"ariz08s:Willie Tuitama":4,"ariz08s:Nic Grigsby":5,"army18s:Kelvin Hopkins":5,"army18s:Darnell Woolfolk":5,"army18s:Connor Slomka":1,"wmu16s:Zach Terrell":1,"wmu16s:Jarvion Franklin":5,"wmu16s:Corey Davis":5,"pitt76s:Matt Cavanaugh":1,"pitt76s:Al Romano":1,"pur00s:Drew Brees":1,"pur00s:Vinny Sutherland":5,"pur00s:John Standeford":1,"wis99s:Brooks Bollinger":1,"wis99s:Ron Dayne":5,"wis99s:Chris McIntosh":1,"hou11s:Case Keenum":1,"hou11s:Patrick Edwards":5,"hou11s:Tyron Carrier":5,"wf26s:Gio Lopez":2,"wf26s:KD Daniels":5,"wf26s:Ty Clark III":5,"wf26s:Carlos Hernandez":3,"wf26s:Kam Shanks":5,"wf26s:Wondame Davis Jr.":5,"wf26s:Kamrean Johnson":5,"wf26s:Tolu Olajide":5,"wf26s:Clinton Richard":5,"wf26s:Will Way":1,"wf26s:Ryan Berger":1,"wf26s:Aidan Martin":1,"wf26s:Gabe Kirschke":1,"wf26s:Langston Hardy":5,"wf26s:Zach Lohavichan":1,"wf26s:Camden Hardy":5,"wf26s:Aiden Hall":5,"wf26s:Buom Jock":5,"wf26s:Frank Cusano":1,"wf26s:Deuce Blades II":5,"wf26s:Ashaad Williams":5,"wf26s:Davaughn Patterson":5,"wf26s:Myles Turpin":5,"ksu03s:Ell Roberson":5,"ksu03s:Darren Sproles":5,"ksu03s:Josh Buhl":1,"vt99s:Derek Carter":5,"vt99s:Anthony Lambo":5,"vt99s:Josh Redding":1,"vt99s:Keith Short":1,"vt99s:Carl Bradley":5,"vt99s:Nat Williams":5,"vt99s:Michael Hawkes":5,"niu12s:Jordan Lynch":1,"niu12s:Martel Moore":5,"niu12s:Jimmie Ward":5,"bay14s:Bryce Petty":5,"bay14s:Corey Coleman":5,"bay14s:KD Cannon":5,"ole24s:Jaxson Dart":1,"ole24s:Henry Parrish Jr.":5,"ole24s:Tre Harris":5,"ole24s:Walter Nolen":5,"cin21s:Desmond Ridder":5,"cin21s:Jerome Ford":5,"cin21s:Alec Pierce":1,"mrsh97s:Chad Pennington":1,"mrsh97s:Doug Chapman":5,"gt90s:Stefen Scotton":5,"gt90s:Bobby Rodriguez":3,"gt90s:Emmett Merchant":5,"gt90s:Tom Covington":1,"gt90s:Billy Chubbs":5,"gt90s:Darryl Jenkins":5,"gt90s:Jim Lavin":1,"gt90s:Mike Mooney":1,"gt90s:Joe Siffri":1,"gt90s:Kevin Battle":5,"gt90s:Jerimiah McClary":5,"gt90s:Jerrelle Williams":5,"gt90s:Marlon Williams":5,"gt90s:Thomas Balkcom":5,"gt90s:Curley Day":5,"wash16s:Jake Browning":1,"wash16s:Myles Gaskin":5,"wash16s:John Ross":5,"wash16s:Sidney Jones":5,"col90s:Darian Hagan":5,"col90s:Eric Bieniemy":5,"col90s:Alfred Williams":5,"utah04s:Blake Burdette":1,"utah04s:David Dirkmaat":1,"utah04s:Jesse Boone":1,"utah04s:Marques Ledbetter":5,"utah04s:Corey Dodds":1,"utah04s:Ryan Smith":5,"boi06s:Tad Miller":1,"boi06s:Mike T. Williams":5,"boi06s:Nick Schlekeway":1,"boi06s:Andrew Browning":1,"boi06s:Ian Smart":5,"boi06s:Kyle Gingo":1,"boi06s:David Shields":1,"ucf17s:Jordan Franks":5,"ucf17s:Jordan Johnson":5,"ucf17s:Tony Guerad":5,"psu94s:Vin Stewart":5,"psu94s:Clint Holes":5,"psu94s:Cliff Dingle":5,"sc11s:Connor Shaw":1,"sc11s:Marcus Lattimore":5,"sc11s:Melvin Ingram":5,"sc11s:Stephon Gilmore":5,"md05s:Sam Hollenbach":1,"md05s:Vernon Davis":5,"md05s:D'Qwell Jackson":5,"mich16s:Wilton Speight":1,"mich16s:Jake Butt":1,"mich16s:Taco Charlton":5,"mich16s:Rashan Gary":5,"tcu10s:Andy Dalton":1,"tcu10s:Jeremy Kerley":5,"tcu10s:Jerry Hughes":5,"fla96s:Donnie Young":5,"fla96s:Ryan Kalich":1,"fla96s:Mike Moten":5,"fla96s:Tim Beauchamp":5,"usc03s:LenDale White":5,"usc03s:Kenechi Udeze":5,"byu24s:Jake Retzlaff":1,"byu24s:LJ Martin":5,"byu24s:Isaiah Glasker":5,"ten98s:Jarvis Reado":5,"ten98s:Ron Green":5,"ten98s:Corey Terry":5,"ten98s:Steve Johnson":5,"ten98s:Fred White":5,"wvu16s:Skyler Howard":1,"wvu16s:Justin Crawford":5,"wvu16s:Rasul Douglas":5,"usc04s:LenDale White":5,"usc04s:Lee Webb":5,"usc04s:John Drake":1,"usc04s:Shaun Cody":5,"msu13s:Jeremy Langford":5,"msu13s:Darqueze Dennard":5,"msu13s:Trae Waynes":5,"lou06s:Brian Brohm":1,"lou06s:Michael Bush":5,"lou06s:Harry Douglas":5,"ou17s:Baker Mayfield":1,"ou17s:Rodney Anderson":5,"ou17s:Orlando Brown":5,"mia87s:Steve Walsh":1,"mia87s:Michael Irvin":5,"mia87s:Bennie Blades":5,"stan10s:Andrew Luck":1,"stan10s:Stepfan Taylor":5,"stan10s:Zach Ertz":1,"stan10s:Richard Sherman":5,"aub13s:Nick Marshall":5,"aub13s:Tre Mason":5,"aub13s:Dee Ford":5,"lsu07s:Tyson Jackson":5,"lsu07s:Keith Zinger":1,"fsu14s:Dalvin Cook":5,"mich22s:J.J. McCarthy":1,"uga18s:D'Andre Swift":5,"boi10s:Kellen Moore":1,"boi10s:Titus Young":5,"boi10s:Austin Pettis":1,"wash23s:Michael Penix Jr.":5,"wash23s:Dillon Johnson":5,"wash23s:Rome Odunze":5,"wash23s:Ja'Lynn Polk":5,"clem13s:Tajh Boyd":5,"clem13s:Sammy Watkins":5,"clem13s:Vic Beasley":5,"neb01s:Eric Crouch":1,"neb01s:Dahrran Diedrick":5,"neb01s:Keyuo Craver":5,"fla08s:Jason Watkins":5,"fla08s:Terron Sanders":5,"osu02s:Maurice Clarett":5,"osu02s:Ivan Douglas":5,"osu02s:Bryce Bishop":5,"nd88s:Tony Rice":5,"nd88s:Raghib Ismail":5,"nd88s:Anthony Johnson":5,"bama15s:Jake Coker":1,"bama15s:A'Shawn Robinson":5,"fsu93s:Warrick Dunn":5,"fsu93s:Lewis Tyre":5,"fsu93s:Patrick McNeil":5,"fsu93s:Forrest Conoly":5,"fsu93s:Toddrick McIntosh":5,"fsu93s:John Nance":5,"fsu93s:Ken Alexander":5,"fsu93s:Richard Coes":5,"uga22s:Jalen Carter":5,"uga22s:Jamel Dumas-Johnson":5,"uga22s:Xavier Truss":5,"neb83s:Turner Gill":5,"neb83s:Mike Rozier":5,"neb83s:Irving Fryar":5,"wis17s:Alex Hornibrook":1,"wis17s:Jonathan Taylor":5,"wis17s:T.J. Edwards":1,"tex24s:Quinn Ewers":1,"tex24s:Kelvin Banks Jr.":5,"tex24s:Anthony Hill":5,"tex24s:Jahdae Barron":5,"osu19s:J.K. Dobbins":5,"aub10s:Mike Berry":5,"aub10s:Brandon Mosley":5,"aub10s:Zach Clayton":5,"tex05s:Brian Carter":5,"tex05s:Will Allen":5,"psu24s:Drew Allar":1,"psu24s:Abdul Carter":5,"mia01s:Sean Taylor":5,"ind25s:Drew Evans":1,"ind25s:Adedamola Ajani":5,"ind25s:Mario Landino":1,"ind25s:Tyrique Tucker":5,"ind25s:Rolijah Hardy":5,"ind25s:Jamari Sharpe":5,"ind25s:Devan Boykin":5,"ou00s:Josh Norman":5,"ou00s:Bubba Burcham":1,"ou00s:Scott Kempenich":5,"ou00s:Ryan Fisher":5,"ou00s:Ramon Richardson":5,"ou00s:Corey Heinecke":1,"ou00s:Roger Steffen":1,"fsu13s:Jalen Ramsey":5,"lsu11s:Jordan Jefferson":5,"lsu11s:Spencer Ware":5};
  for (var skp in SKIN_PICKS) SKIN_REAL[skp] = SKIN_PICKS[skp];
  function skinOf(c) { if (!c) return 0; if ((c.lg || c.my || c.lgWas) && c.look) return c.look.skin || 0; var v = SKIN_REAL[(c.tm || "") + ":" + c.n]; if (v == null && c.tm && RETIRED[c.tm]) v = SKIN_REAL[RETIRED[c.tm] + ":" + c.n]; if (v == null) for (var ok in RETIRED) if (RETIRED[ok] === c.tm && SKIN_REAL[ok + ":" + c.n] != null) { v = SKIN_REAL[ok + ":" + c.n]; break; } if (v == null) v = SKIN_REAL[c.n]; if (v == null) v = legendSkin(c); if (v == null) v = fixedSkin(c); return v != null ? v : (c.look ? c.look.skin || 0 : 0); }
  // a real player with no tone on file: one fixed tone for every copy of his card (picked from school + name, no meaning in it)
  function fixedSkin(c) { if (!c || !c.tm || !c.n) return null; var k = schoolOf(teamOf(c.tm)) + "|" + c.n, h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return Math.abs(h) % 6; }
  // the same player's Legend or Mythic card has his skin tone on file: use it for his regular cards too (same school only)
  var LSKIN = null;
  function legendSkin(c) { if (!c || !c.n) return null; if (!LSKIN) { LSKIN = {}; LEGENDS.concat(MYTHICS).forEach(function (L) { if (L && L.name && L.sk != null) (LSKIN[L.name] = LSKIN[L.name] || []).push(L); }); }
    var list = LSKIN[c.n]; if (!list) return null; var sc = c.tm ? schoolOf(teamOf(c.tm)) : "";
    for (var i = 0; i < list.length; i++) if (!sc || schoolOf(teamOf(list[i].team)) === sc) return list[i].sk; return null; }
  // ════════════════════════════════════════════════════════════════════
  // PLAYER RATINGS (rarity first). Split of the real players: about 46% Common, 31% Rare, 16% Epic and 7% Legend
  // (the 25 Mythics, about 2% of all cards, are their own one-of-a-kind cards). Every real player has a rating for how good he really was ("team:Name": OVR).
  // New packs (and drops in games from RATE_V on) roll the rarity as before, then pick a real player whose rating
  // sits in that rarity's range, and the card takes his rating. So a star only comes as a Legend, and crafting
  // (+5 a step) can still lift anyone past him. Inside a range the higher-rated players come out a bit less often:
  // a player at the top of a range is RATE_W times as likely as one at the bottom. Cards people already own keep
  // their ratings and names, and older packs, drops and games roll exactly as they did.
  // ════════════════════════════════════════════════════════════════════
  var RATE_V = 25;                 // game version where a drop after a win follows the player's rating
  var RATE_W = 2 / 3;              // top of a rarity range vs. the bottom: two-thirds as likely
  var RATE = {"ariz08s:Jason Bondzio":57,"ariz08s:Keenyn Crier":56,"ariz08s:Mike Thomas":68,"ariz08s:Nic Grigsby":64,"ariz08s:Rob Gronkowski":87,"ariz08s:Willie Tuitama":60,"ark11s:Greg Childs":60,"ark11s:Jarius Wright":69,"ark11s:Tyler Wilson":63,"army18s:Camden Bauman":57,"army18s:Connor Slomka":59,"army18s:Darnell Woolfolk":64,"army18s:Kelvin Hopkins":63,"army18s:Zach Potter":57,"asu24s:Cam Skattebo":86,"asu24s:Carston Kieffer":58,"asu24s:Jordyn Tyson":75,"asu24s:Kanyon Floyd":58,"asu24s:Sam Leavitt":63,"aub10s:Antoine Carter":66,"aub10s:Brandon Mosley":63,"aub10s:Byron Isom":64,"aub10s:Cam Newton":96,"aub10s:Darvin Adams":71,"aub10s:Demond Washington":71,"aub10s:Josh Bynes":74,"aub10s:Kodi Burns":66,"aub10s:Lee Ziemba":77,"aub10s:Michael Dyer":82,"aub10s:Mike Berry":67,"aub10s:Mike McNeil":72,"aub10s:Neiko Thorpe":68,"aub10s:Nick Fairley":91,"aub10s:Nosa Eguae":66,"aub10s:Philip Lutzenkirchen":73,"aub10s:Ryan Pugh":72,"aub10s:Ryan Shoemaker":70,"aub10s:Terrell Zachary":77,"aub10s:Wes Byrum":72,"aub10s:Zac Etheridge":75,"aub10s:Zach Clayton":64,"aub13s:Cody Parkey":65,"aub13s:Dee Ford":79,"aub13s:Nick Marshall":73,"aub13s:Steven Clark":64,"aub13s:Tre Mason":85,"bama15s:A'Shawn Robinson":79,"bama15s:Adam Griffith":69,"bama15s:Calvin Ridley":83,"bama15s:Derrick Henry":96,"bama15s:JK Scott":68,"bama15s:Jake Coker":66,"bama15s:Jonathan Allen":88,"bama20s:Alex Leatherwood":86,"bama20s:Ben Davis":64,"bama20s:Charlie Scott":73,"bama20s:Christian Barmore":85,"bama20s:Christian Harris":71,"bama20s:D. J. Dale":65,"bama20s:Daniel Wright":70,"bama20s:DeVonta Smith":96,"bama20s:Deonte Brown":80,"bama20s:Dylan Moses":72,"bama20s:Emil Ekiyor Jr.":74,"bama20s:Evan Neal":83,"bama20s:Jaylen Waddle":84,"bama20s:John Metchie III":74,"bama20s:Jordan Battle":82,"bama20s:Josh Jobe":72,"bama20s:LaBryan Ray":68,"bama20s:Landon Dickerson":91,"bama20s:Mac Jones":85,"bama20s:Miller Forristall":66,"bama20s:Najee Harris":86,"bama20s:Patrick Surtain II":96,"bama20s:Will Anderson Jr.":92,"bay13s:Aaron Jones":59,"bay13s:Ahmad Dixon":68,"bay13s:Antwan Goodley":66,"bay13s:Bryce Petty":71,"bay13s:Lache Seastrunk":76,"bay13s:Spencer Roth":59,"bay14s:Bryce Petty":74,"bay14s:Chris Callahan":61,"bay14s:Corey Coleman":78,"bay14s:KD Cannon":67,"bay14s:Spencer Roth":61,"bc84s:Doug Flutie":89,"bc84s:Gerard Phelan":62,"bc84s:Kevin Snow":55,"bc84s:Steve Peach":55,"boi06s:Andrew Browning":59,"boi06s:Andrew Woodruff":60,"boi06s:David Shields":58,"boi06s:Derek Schouman":64,"boi06s:Drisan James":58,"boi06s:Gerald Alexander":70,"boi06s:Ian Johnson":86,"boi06s:Ian Smart":58,"boi06s:Jared Zabransky":67,"boi06s:Jerard Rabb":56,"boi06s:Korey Hall":66,"boi06s:Kyle Gingo":61,"boi06s:Kyle Stringer":63,"boi06s:Kyle Wilson":72,"boi06s:Legedu Naanee":69,"boi06s:Marty Tadman":62,"boi06s:Mike T. Williams":63,"boi06s:Nick Schlekeway":60,"boi06s:Orlando Scandrick":72,"boi06s:Ryan Clady":85,"boi06s:Tad Miller":58,"boi10s:Austin Pettis":76,"boi10s:Kellen Moore":86,"boi10s:Titus Young":80,"byu24s:Isaiah Glasker":74,"byu24s:Jake Retzlaff":72,"byu24s:LJ Martin":75,"byu24s:Sam Vander Haar":64,"byu90s:Brad Hunter":58,"byu90s:Chris Jefferies":55,"byu90s:Matt Bellini":64,"byu90s:Ty Detmer":92,"cin21s:Alec Pierce":74,"cin21s:Alex Bales":61,"cin21s:Desmond Ridder":69,"cin21s:Jerome Ford":74,"cin21s:Mason Fletcher":61,"cin21s:Sauce Gardner":96,"clem13s:Sammy Watkins":85,"clem13s:Tajh Boyd":79,"clem13s:Vic Beasley":84,"clem18s:A. J. Terrell":82,"clem18s:Austin Bryant":67,"clem18s:Christian Wilkins":87,"clem18s:Clelin Ferrell":82,"clem18s:Dexter Lawrence":84,"clem18s:Hunter Renfrow":82,"clem18s:Isaiah Simmons":88,"clem18s:Justin Falcinelli":73,"clem18s:Justyn Ross":77,"clem18s:Kendall Joseph":68,"clem18s:Mitch Hyatt":78,"clem18s:Tee Higgins":83,"clem18s:Travis Etienne":89,"clem18s:Trayvon Mullen":76,"clem18s:Tre Lamar":69,"clem18s:Tremayne Anchrum":66,"clem18s:Trevor Lawrence":85,"col90s:Alfred Williams":83,"col90s:Darian Hagan":66,"col90s:Eric Bieniemy":84,"col90s:Jim Harper":62,"col90s:Tom Rouen":62,"ecu91s:Anthony Brenner":59,"ecu91s:Jeff Blake":67,"ecu91s:John Jett":59,"ecu91s:Junior Smith":71,"ecu91s:Robert Jones":65,"fla08s:Ahmad Black":82,"fla08s:Brandon Hicks":68,"fla08s:Brandon Spikes":85,"fla08s:Carl Johnson":70,"fla08s:Chas Henry":67,"fla08s:Chris Rainey":79,"fla08s:David Nelson":63,"fla08s:Janoris Jenkins":81,"fla08s:Jason Watkins":61,"fla08s:Jermaine Cunningham":72,"fla08s:Joe Haden":87,"fla08s:Jonathan Phillips":68,"fla08s:Justin Trattou":62,"fla08s:Lawrence Marsh":64,"fla08s:Louis Murphy":71,"fla08s:Major Wright":76,"fla08s:Maurkice Pouncey":87,"fla08s:Mike Pouncey":74,"fla08s:Percy Harvin":86,"fla08s:Phil Trautwein":63,"fla08s:Ryan Stamper":65,"fla08s:Terron Sanders":62,"fla08s:Tim Tebow":89,"fla96s:Anthone Lott":65,"fla96s:Bart Edmiston":63,"fla96s:Danny Wuerffel":88,"fla96s:Donnie Young":61,"fla96s:Ed Chester":66,"fla96s:Elijah Williams":66,"fla96s:Erron Kinney":65,"fla96s:Fred Taylor":86,"fla96s:Fred Weary":69,"fla96s:Ike Hilliard":79,"fla96s:Jacquez Green":71,"fla96s:James Bates":58,"fla96s:Jeff Mitchell":72,"fla96s:Jevon Kearse":86,"fla96s:Johnny Rutledge":68,"fla96s:Lawrence Wright":68,"fla96s:Mike Moten":59,"fla96s:Mike Peterson":66,"fla96s:Mo Collins":67,"fla96s:Reggie McGrew":64,"fla96s:Reidel Anthony":76,"fla96s:Robby Stevenson":63,"fla96s:Ryan Kalich":56,"fla96s:Teako Brown":67,"fla96s:Tim Beauchamp":58,"fla96s:Zach Piller":60,"fres13s:Blake Dunn":58,"fres13s:Davante Adams":88,"fres13s:Derek Carr":77,"fres13s:Garrett Swanson":59,"fsu13s:Bobby Hart":66,"fsu13s:Bryan Stork":86,"fsu13s:Cameron Erving":84,"fsu13s:Cason Beatty":85,"fsu13s:Christian Jones":72,"fsu13s:Devonta Freeman":83,"fsu13s:Jalen Ramsey":89,"fsu13s:Jameis Winston":91,"fsu13s:Josue Matias":74,"fsu13s:Karlos Williams":75,"fsu13s:Kelvin Benjamin":78,"fsu13s:Kenny Shaw":69,"fsu13s:Lamarcus Joyner":84,"fsu13s:Mario Edwards":74,"fsu13s:Nick O'Leary":75,"fsu13s:P.J. Williams":72,"fsu13s:Rashad Greene":76,"fsu13s:Ronald Darby":75,"fsu13s:Telvin Smith":85,"fsu13s:Terrence Brooks":80,"fsu13s:Timmy Jernigan":78,"fsu13s:Tre Jackson":73,"fsu14s:Dalvin Cook":86,"fsu14s:Jameis Winston":82,"fsu14s:Rashad Greene":82,"fsu14s:Roberto Aguayo":66,"fsu93s:Charlie Ward":87,"fsu93s:Clay Shiver":71,"fsu93s:Clifton Abraham":76,"fsu93s:Corey Sawyer":75,"fsu93s:Derrick Alexander":73,"fsu93s:Derrick Brooks":96,"fsu93s:Devin Bush":78,"fsu93s:Forrest Conoly":62,"fsu93s:John Nance":65,"fsu93s:Juan Laureano":72,"fsu93s:Ken Alexander":66,"fsu93s:Kez McCorvey":72,"fsu93s:Lewis Tyre":68,"fsu93s:Matt Frier":66,"fsu93s:Patrick McNeil":63,"fsu93s:Richard Coes":74,"fsu93s:Scott Bentley":70,"fsu93s:Sean Jackson":73,"fsu93s:Sean Liss":70,"fsu93s:Tamarick Vanover":77,"fsu93s:Todd Rebol":68,"fsu93s:Toddrick McIntosh":75,"fsu93s:Warrick Dunn":87,"fsu93s:William Floyd":81,"gt90s:Billy Chubbs":61,"gt90s:Bobby Rodriguez":63,"gt90s:Calvin Tiggle":64,"gt90s:Coleman Rudolph":57,"gt90s:Curley Day":64,"gt90s:Darryl Jenkins":60,"gt90s:Emmett Merchant":58,"gt90s:Jerimiah McClary":57,"gt90s:Jerrelle Williams":61,"gt90s:Jim Lavin":57,"gt90s:Joe Siffri":56,"gt90s:Kevin Battle":60,"gt90s:Marco Coleman":77,"gt90s:Marlon Williams":58,"gt90s:Mike Mooney":56,"gt90s:Scott Aldredge":62,"gt90s:Scott Sisson":62,"gt90s:Shawn Jones":74,"gt90s:Stefen Scotton":63,"gt90s:Thomas Balkcom":60,"gt90s:Tom Covington":58,"gt90s:William Bell":74,"gt90s:Willie Clay":71,"hou11s:Case Keenum":81,"hou11s:Matt Hogan":60,"hou11s:Patrick Edwards":68,"hou11s:Richie Leone":60,"hou11s:Tyron Carrier":67,"ind25s:Adedamola Ajani":64,"ind25s:Aiden Fisher":77,"ind25s:Amare Ferrell":74,"ind25s:Bray Lynch":66,"ind25s:Carter Smith":80,"ind25s:D'Angelo Ponds":79,"ind25s:Daniel Ndukwe":72,"ind25s:Derek McCormick":80,"ind25s:Devan Boykin":67,"ind25s:Drew Evans":71,"ind25s:E.J. Williams":68,"ind25s:Elijah Sarratt":87,"ind25s:Fernando Mendoza":90,"ind25s:Jamari Sharpe":71,"ind25s:James Evans":74,"ind25s:Kaelon Black":72,"ind25s:Louis Moore":77,"ind25s:Mario Landino":67,"ind25s:Mikail Kamara":73,"ind25s:Omar Cooper":79,"ind25s:Pat Coogan":70,"ind25s:Riley Nowakowski":67,"ind25s:Rolijah Hardy":71,"ind25s:Roman Hemby":75,"ind25s:Tyrique Tucker":66,"iowa15s:C.J. Beathard":59,"iowa15s:Desmond King":86,"iowa15s:Dillon Kidd":56,"iowa15s:George Kittle":73,"iowa15s:Jordan Canzeri":66,"iowa15s:Josey Jewell":78,"iowa15s:Marshall Koehn":56,"isu20s:Breece Hall":87,"isu20s:Brock Purdy":71,"isu20s:Charlie Kolar":76,"isu20s:Connor Assalley":57,"isu20s:Corey Dunn":57,"isu20s:Mike Rose":66,"kan07s:Aqib Talib":87,"kan07s:Brandon McAnderson":61,"kan07s:Dezmon Briscoe":79,"kan07s:Kyle Tucker":57,"kan07s:Scott Webb":56,"kan07s:Todd Reesing":65,"ksu03s:Darren Sproles":88,"ksu03s:Ell Roberson":65,"ksu03s:Jared Brite":61,"ksu03s:Joe Rheem":61,"ksu03s:Josh Buhl":71,"lou06s:Art Carmody":64,"lou06s:Brian Brohm":74,"lou06s:Cory Goettsche":64,"lou06s:Harry Douglas":75,"lou06s:Michael Bush":84,"lou16s:Blanton Creque":56,"lou16s:Brandon Radcliff":64,"lou16s:Jaire Alexander":84,"lou16s:James Quick":63,"lou16s:Lamar Jackson":96,"lou16s:Mason King":56,"lsu07s:Ali Highsmith":77,"lsu07s:Brandon LaFell":75,"lsu07s:Chad Jones":75,"lsu07s:Chevis Jackson":74,"lsu07s:Ciron Black":73,"lsu07s:Colt David":67,"lsu07s:Craig Steltz":80,"lsu07s:Darry Beckwith":69,"lsu07s:Demetrius Byrd":62,"lsu07s:Early Doucet":72,"lsu07s:Glenn Dorsey":96,"lsu07s:Herman Johnson":77,"lsu07s:Jacob Hester":80,"lsu07s:Keiland Williams":69,"lsu07s:Keith Zinger":62,"lsu07s:Kirston Pittman":62,"lsu07s:Matt Flynn":70,"lsu07s:Patrick Fisher":65,"lsu07s:Ricky Jean-Francois":64,"lsu07s:Tyson Jackson":75,"lsu11s:Brad Wing":96,"lsu11s:Drew Alleman":96,"lsu11s:Jordan Jefferson":65,"lsu11s:Morris Claiborne":96,"lsu11s:Spencer Ware":82,"lsu11s:Tyrann Mathieu":96,"lsu19s:Adrian Magee":71,"lsu19s:Austin Deculus":65,"lsu19s:Cade York":73,"lsu19s:Clyde Edwards-Helaire":85,"lsu19s:Damien Lewis":76,"lsu19s:Damone Clark":68,"lsu19s:Derek Stingley Jr.":88,"lsu19s:Grant Delpit":87,"lsu19s:Ja'Marr Chase":96,"lsu19s:JaCoby Stevens":73,"lsu19s:Jacob Phillips":69,"lsu19s:Joe Burrow":96,"lsu19s:Justin Jefferson":91,"lsu19s:K'Lavon Chaisson":72,"lsu19s:Kristian Fulton":77,"lsu19s:Lloyd Cushenberry":82,"lsu19s:Neil Farrell Jr.":71,"lsu19s:Patrick Queen":84,"lsu19s:Rashard Lawrence":72,"lsu19s:Saahdiq Charles":74,"lsu19s:Terrace Marshall Jr.":74,"lsu19s:Thaddeus Moss":69,"lsu19s:Tyler Shelvin":69,"lsu19s:Zach Von Rosenberg":71,"md05s:D'Qwell Jackson":80,"md05s:Sam Hollenbach":63,"md05s:Vernon Davis":88,"mia01s:Andre Johnson":90,"mia01s:Andrew Williams":74,"mia01s:Brett Romberg":85,"mia01s:Bryant McKinnie":96,"mia01s:Chris Campbell":68,"mia01s:Clinton Portis":87,"mia01s:D.J. Williams":82,"mia01s:Ed Reed":96,"mia01s:Freddie Capshaw":91,"mia01s:James Lewis":73,"mia01s:Jeremy Shockey":86,"mia01s:Jerome McDougle":75,"mia01s:Joaquin Gonzalez":72,"mia01s:Jonathan Vilma":88,"mia01s:Ken Dorsey":79,"mia01s:Kevin Beard":68,"mia01s:Martin Bibla":75,"mia01s:Matt Walters":71,"mia01s:Mike Rumph":78,"mia01s:Najeh Davenport":73,"mia01s:Phillip Buchanon":82,"mia01s:Sean Taylor":95,"mia01s:Sherko Haji-Rasouli":72,"mia01s:Todd Sievers":85,"mia01s:William Joseph":71,"mia87s:Bennie Blades":88,"mia87s:Greg Cox":65,"mia87s:Jeff Feagles":65,"mia87s:Michael Irvin":90,"mia87s:Steve Walsh":72,"mich16s:Jabrill Peppers":96,"mich16s:Jake Butt":82,"mich16s:Kenny Allen":63,"mich16s:Rashan Gary":77,"mich16s:Taco Charlton":73,"mich16s:Wilton Speight":64,"mich22s:Blake Corum":88,"mich22s:Brad Robbins":66,"mich22s:J.J. McCarthy":73,"mich22s:Jake Moody":66,"mich22s:Will Johnson":85,"miz07s:Adam Crossett":57,"miz07s:Chase Daniel":68,"miz07s:Danario Alexander":70,"miz07s:Jeremy Maclin":78,"mrsh97s:Billy Malashevich":61,"mrsh97s:Chad Pennington":72,"mrsh97s:Chris Hanson":61,"mrsh97s:Doug Chapman":73,"mrsh97s:Randy Moss":96,"msst14s:Benardrick McKinney":71,"msst14s:Dak Prescott":77,"msst14s:Josh Robinson":73,"msst14s:Logan Cooke":58,"msu13s:Connor Cook":75,"msu13s:Darqueze Dennard":86,"msu13s:Jeremy Langford":79,"msu13s:Michael Geiger":64,"msu13s:Mike Sadler":64,"msu13s:Trae Waynes":76,"navy63s:John Sai":58,"navy63s:Pat Donnelly":62,"navy63s:Roger Staubach":93,"ncst17s:A.J. Cole III":56,"ncst17s:B.J. Hill":63,"ncst17s:Bradley Chubb":83,"ncst17s:Kelvin Harmon":74,"ncst17s:Kyle Bambard":56,"ncst17s:Nyheim Hines":73,"ncst17s:Ryan Finley":63,"nd12s:Ben Turk":64,"nd12s:Bennett Jackson":68,"nd12s:Braxston Cave":65,"nd12s:Chris Watt":69,"nd12s:Christian Lombard":58,"nd12s:Cierre Wood":71,"nd12s:Dan Fox":61,"nd12s:Danny Spond":61,"nd12s:Everett Golson":68,"nd12s:John Goodman":64,"nd12s:Kapron Lewis-Moore":63,"nd12s:KeiVarae Russell":69,"nd12s:Louis Nix III":73,"nd12s:Manti Te'o":96,"nd12s:Matthias Farley":68,"nd12s:Mike Golic Jr.":59,"nd12s:Prince Shembo":70,"nd12s:Robby Toma":59,"nd12s:Stephon Tuitt":79,"nd12s:T.J. Jones":67,"nd12s:Theo Riddick":71,"nd12s:Tyler Eifert":85,"nd12s:Zack Martin":90,"nd12s:Zeke Motta":73,"nd88s:Anthony Johnson":80,"nd88s:Billy Hackett":69,"nd88s:Raghib Ismail":87,"nd88s:Sean Connor":68,"nd88s:Tony Rice":74,"neb01s:Dahrran Diedrick":78,"neb01s:Eric Crouch":83,"neb01s:Josh Brown":68,"neb01s:Keyuo Craver":71,"neb01s:Kyle Larson":67,"neb83s:Dean Steinkuhler":96,"neb83s:Irving Fryar":84,"neb83s:Mark Hagerman":71,"neb83s:Mike Rozier":92,"neb83s:Tom Demmel":69,"neb83s:Turner Gill":76,"neb94s:Darin Erstad":86,"neb94s:Grant Wistrom":86,"neb94s:Tom Sieler":86,"neb94s:Tommie Frazier":86,"niu12s:Jimmie Ward":78,"niu12s:Jordan Lynch":73,"niu12s:Martel Moore":66,"niu12s:Mathew Sims":61,"niu12s:Ryan Neir":61,"nw95s:Brian Gowins":56,"nw95s:Darnell Autry":78,"nw95s:Pat Fitzgerald":90,"nw95s:Paul Burton":56,"nw95s:Steve Schnur":57,"okst11s:Alex Elkins":57,"okst11s:Brandon Weeden":72,"okst11s:Brodrick Brown":62,"okst11s:Caleb Lavey":57,"okst11s:Christian Littlehead":55,"okst11s:Grant Garner":59,"okst11s:Hubert Anyiam":56,"okst11s:Jamie Blatnick":60,"okst11s:Jeremy Smith":62,"okst11s:Jonathan Rush":55,"okst11s:Joseph Randle":76,"okst11s:Josh Cooper":64,"okst11s:Justin Blackmon":93,"okst11s:Justin Gilbert":68,"okst11s:Lane Taylor":57,"okst11s:Levy Adcock":61,"okst11s:Markelle Martin":68,"okst11s:Nick Martinez":55,"okst11s:Nigel Nicholas":56,"okst11s:Quinn Sharp":59,"okst11s:Richetti Jones":58,"okst11s:Shaun Lewis":63,"okst11s:Tracy Moore":58,"ole24s:Caden Davis":62,"ole24s:Fraser Masin":61,"ole24s:Henry Parrish Jr.":72,"ole24s:Jaxson Dart":75,"ole24s:Tre Harris":81,"ole24s:Walter Nolen":80,"ore14s:Aidan Schneider":62,"ore14s:Andre Yruretagoyena":56,"ore14s:Arik Armstead":67,"ore14s:Byron Marshall":71,"ore14s:Darren Carrington":61,"ore14s:DeForest Buckner":71,"ore14s:Derrick Malone":65,"ore14s:Devon Allen":70,"ore14s:Erick Dargan":71,"ore14s:Hamani Stevens":60,"ore14s:Hroniss Grasu":74,"ore14s:Ian Wheeler":62,"ore14s:Ifo Ekpre-Olomu":83,"ore14s:Jake Fisher":69,"ore14s:Johnny Mundt":60,"ore14s:Keanon Lowe":57,"ore14s:Marcus Mariota":93,"ore14s:Rodney Hardrick":63,"ore14s:Royce Freeman":80,"ore14s:Tony Washington":58,"ore14s:Troy Hill":66,"osu02s:Adrien Clarke":70,"osu02s:Alex Stepanovich":72,"osu02s:Andy Groom":69,"osu02s:Ben Hartsock":64,"osu02s:Bryce Bishop":62,"osu02s:Chris Gamble":67,"osu02s:Cie Grant":73,"osu02s:Craig Krenzel":69,"osu02s:Darrion Scott":70,"osu02s:Donnie Nickey":72,"osu02s:Drew Carter":63,"osu02s:Dustin Fox":74,"osu02s:Ivan Douglas":68,"osu02s:Kenny Peterson":64,"osu02s:Lydell Ross":69,"osu02s:Matt Wilhelm":73,"osu02s:Maurice Clarett":87,"osu02s:Michael Jenkins":72,"osu02s:Mike Doss":89,"osu02s:Mike Nugent":70,"osu02s:Robert Reynolds":66,"osu02s:Shane Olivea":72,"osu02s:Tim Anderson":68,"osu02s:Will Smith":81,"osu14s:Adolphus Washington":70,"osu14s:Billy Price":75,"osu14s:Cameron Johnston":73,"osu14s:Cardale Jones":68,"osu14s:Curtis Grant":67,"osu14s:Darron Lee":76,"osu14s:Darryl Baldwin":62,"osu14s:Devin Smith":78,"osu14s:Doran Grant":76,"osu14s:Eli Apple":74,"osu14s:Evan Spencer":66,"osu14s:Ezekiel Elliott":90,"osu14s:J. T. Barrett":73,"osu14s:Jacoby Boren":73,"osu14s:Jeff Heuerman":68,"osu14s:Joey Bosa":89,"osu14s:Joshua Perry":75,"osu14s:Michael Bennett":71,"osu14s:Michael Thomas":85,"osu14s:Pat Elflein":82,"osu14s:Sean Nuernberger":73,"osu14s:Taylor Decker":86,"osu14s:Tyvis Powell":74,"osu14s:Vonn Bell":84,"osu19s:Binjimen Victor":68,"osu19s:Blake Haubeil":72,"osu19s:Branden Bowen":62,"osu19s:Brendon White":71,"osu19s:Chase Young":96,"osu19s:Chris Olave":84,"osu19s:DaVon Hamilton":71,"osu19s:Drue Chrisman":72,"osu19s:J. K. Dobbins":91,"osu19s:J.K. Dobbins":91,"osu19s:Jashon Cornell":65,"osu19s:Jeff Okudah":85,"osu19s:Jeremy Ruckert":65,"osu19s:Jonah Jackson":81,"osu19s:Jonathon Cooper":66,"osu19s:Jordan Fuller":81,"osu19s:Josh Myers":76,"osu19s:Justin Fields":85,"osu19s:K. J. Hill":74,"osu19s:Malik Harrison":70,"osu19s:Master Teague":68,"osu19s:Pete Werner":77,"osu19s:Shaun Wade":73,"osu19s:Thayer Munford":78,"osu19s:Tuf Borland":70,"osu19s:Wyatt Davis":85,"ou00s:Andre Woolfolk":59,"ou00s:Antwone Savage":67,"ou00s:Brandon Everage":73,"ou00s:Bubba Burcham":76,"ou00s:Corey Heinecke":65,"ou00s:Curtis Fagan":65,"ou00s:Derrick Strait":86,"ou00s:J. T. Thatcher":83,"ou00s:Jeff Ferguson":80,"ou00s:Josh Heupel":83,"ou00s:Josh Norman":65,"ou00s:Michael Thompson":72,"ou00s:Quentin Griffin":84,"ou00s:Ramon Richardson":68,"ou00s:Rocky Calmus":91,"ou00s:Roger Steffen":67,"ou00s:Roy Williams":92,"ou00s:Ryan Fisher":72,"ou00s:Scott Kempenich":69,"ou00s:Tim Duncan":74,"ou00s:Torrance Marshall":82,"ou00s:Trent Smith":70,"ou17s:Baker Mayfield":94,"ou17s:Marquise Brown":77,"ou17s:Orlando Brown":89,"ou17s:Reeves Mundschau":65,"ou17s:Rodney Anderson":81,"pitt76s:Al Romano":65,"pitt76s:Carson Long":60,"pitt76s:Larry Swider":59,"pitt76s:Matt Cavanaugh":63,"pitt76s:Tony Dorsett":96,"psu24s:Abdul Carter":92,"psu24s:Drew Allar":70,"psu24s:Ryan Barker":91,"psu24s:Tyler Warren":96,"psu94s:Andre Johnson":57,"psu94s:Bobby Engram":81,"psu94s:Brett Conway":63,"psu94s:Brian Gelzheiser":65,"psu94s:Bucky Greeley":61,"psu94s:Cliff Dingle":58,"psu94s:Clint Holes":61,"psu94s:Darrell Kania":62,"psu94s:Freddie Scott":58,"psu94s:Jeff Hartings":86,"psu94s:Keith Conlin":58,"psu94s:Kerry Collins":74,"psu94s:Ki-Jana Carter":89,"psu94s:Kim Herring":75,"psu94s:Kyle Brady":65,"psu94s:Marco Rivera":62,"psu94s:Mark Tate":67,"psu94s:Mike Archie":64,"psu94s:Phil Yeboah-Kodie":61,"psu94s:Vin Stewart":63,"pur00s:Drew Brees":84,"pur00s:John Standeford":70,"pur00s:Scott Kurz":60,"pur00s:Travis Dorsch":60,"pur00s:Vinny Sutherland":71,"rut76s:Bret Kosup":56,"rut76s:Dino Mangiero":61,"rut76s:Jim Hughes":58,"rut76s:Joe Moss":55,"rut76s:Kennan Startzell":55,"rut76s:Mark Lassiter":59,"rut76s:Nate Toran":58,"sc11s:Connor Shaw":72,"sc11s:Jadeveon Clowney":96,"sc11s:Joey Scribner-Howard":63,"sc11s:Marcus Lattimore":86,"sc11s:Melvin Ingram":83,"sc11s:Stephon Gilmore":85,"sdsu92s:Andy Trakas":58,"sdsu92s:Darnay Scott":75,"sdsu92s:David Lowery":61,"sdsu92s:Marshall Faulk":96,"sdsu92s:Scott Oatsvall":58,"stan10s:Andrew Luck":84,"stan10s:Nate Whitaker":64,"stan10s:Richard Sherman":85,"stan10s:Stepfan Taylor":78,"stan10s:Zach Ertz":74,"tamu12s:Johnny Manziel":89,"tamu12s:Luke Joeckel":88,"tamu12s:Mike Evans":87,"tamu12s:Ryan Epperson":60,"tamu12s:Taylor Bertolet":60,"tcu10s:Andy Dalton":73,"tcu10s:Anson Kelton":63,"tcu10s:Jeremy Kerley":72,"tcu10s:Jerry Hughes":80,"tcu10s:Ross Evans":63,"tcu22s:Alan Ali":58,"tcu22s:Caleb Fox":57,"tcu22s:Dee Winters":62,"tcu22s:Derius Davis":70,"tcu22s:Dylan Horton":64,"tcu22s:Emani Bailey":68,"tcu22s:Griffin Kell":59,"tcu22s:Jared Wiley":65,"tcu22s:Johnny Hodges":57,"tcu22s:Jordy Sandy":59,"tcu22s:Josh Newton":61,"tcu22s:Kendre Miller":73,"tcu22s:Mark Perry":60,"tcu22s:Max Duggan":74,"tcu22s:Quentin Johnston":77,"tcu22s:Steve Avila":73,"tcu22s:Terrence Cooks":55,"tcu22s:Tre Tomlinson":62,"ten98s:Al Wilson":89,"ten98s:Cedrick Wilson":68,"ten98s:Chad Clifton":78,"ten98s:Corey Terry":61,"ten98s:Cosey Coleman":71,"ten98s:Darwin Walker":65,"ten98s:David Leaverton":63,"ten98s:Deon Grant":79,"ten98s:Dwayne Goodrich":72,"ten98s:Eric Westmoreland":61,"ten98s:Fred White":64,"ten98s:Jarvis Reado":58,"ten98s:Jeff Hall":63,"ten98s:John Finlayson":61,"ten98s:Mercedes Hamilton":59,"ten98s:Peerless Price":88,"ten98s:Raynoch Thompson":76,"ten98s:Ron Green":62,"ten98s:Shaun Ellis":75,"ten98s:Shawn Bryson":69,"ten98s:Spencer Riley":57,"ten98s:Steve Johnson":64,"ten98s:Tee Martin":69,"ten98s:Travis Henry":82,"tex05s:Aaron Harris":71,"tex05s:Billy Pittman":68,"tex05s:Brian Carter":66,"tex05s:Brian Robison":72,"tex05s:Cedric Griffin":75,"tex05s:David Thomas":71,"tex05s:Frank Okam":72,"tex05s:Jonathan Scott":77,"tex05s:Justin Blalock":84,"tex05s:Kasey Studdard":71,"tex05s:Limas Sweed":75,"tex05s:Lyle Sendlein":71,"tex05s:Michael Griffin":85,"tex05s:Michael Huff":90,"tex05s:Rashad Bobino":74,"tex05s:Robert Killebrew":67,"tex05s:Rodrique Wright":68,"tex05s:Selvin Young":76,"tex05s:Tarell Brown":75,"tex05s:Tim Crowder":74,"tex05s:Trevor Gerland":71,"tex05s:Vince Young":96,"tex05s:Will Allen":75,"tex24s:Anthony Hill":85,"tex24s:Jahdae Barron":88,"tex24s:Kelvin Banks Jr.":87,"tex24s:Michael Kern":72,"tex24s:Quinn Ewers":73,"ttu08s:Brandon Carter":61,"ttu08s:Donnie Carona":59,"ttu08s:Graham Harrell":78,"ttu08s:Jonathan Lacour":59,"ttu08s:Michael Crabtree":88,"tul22s:Casey Glover":58,"tul22s:Michael Pratt":62,"tul22s:Tyjae Spears":82,"tul22s:Valentino Ambrosio":58,"ucf17s:Aaron Evans":65,"ucf17s:Adrian Killins Jr.":73,"ucf17s:Brandon Moore":61,"ucf17s:Dredrick Snelson":64,"ucf17s:Gabe Davis":77,"ucf17s:Jamiyus Pittman":63,"ucf17s:Jordan Akins":64,"ucf17s:Jordan Franks":59,"ucf17s:Jordan Johnson":58,"ucf17s:Kyle Gibson":61,"ucf17s:Matthew Wright":63,"ucf17s:McKenzie Milton":83,"ucf17s:Mike Hughes":74,"ucf17s:Pat Jasinski":60,"ucf17s:Shaquem Griffin":81,"ucf17s:Tate Hernley":59,"ucf17s:Titus Davis":58,"ucf17s:Tony Guerad":59,"ucf17s:Tre Neal":67,"ucf17s:Tre'Quan Smith":70,"ucf17s:Trysten Hill":59,"ucf17s:Wyatt Miller":57,"ucla24s:Carson Schwesinger":79,"ucla24s:Chase Barry":57,"ucla24s:Ethan Garbers":59,"ucla24s:Femi Oladejo":62,"ucla24s:Mateen Bhaghani":57,"uga18s:D'Andre Swift":85,"uga18s:Deandre Baker":83,"uga18s:Jake Camarda":66,"uga18s:Jake Fromm":74,"uga18s:Rodrigo Blankenship":65,"uga22s:Brock Bowers":96,"uga22s:Broderick Jones":79,"uga22s:Christopher Smith II":82,"uga22s:Jack Podlesny":70,"uga22s:Jalen Carter":91,"uga22s:Jamel Dumas-Johnson":78,"uga22s:Jamon Dumas-Johnson":78,"uga22s:Javon Bullard":78,"uga22s:Kamari Lassiter":78,"uga22s:Kearis Jackson":65,"uga22s:Kelee Ringo":76,"uga22s:Kenny McIntosh":76,"uga22s:Ladd McConkey":80,"uga22s:Malaki Starks":88,"uga22s:Marcus Rosemy-Jacksaint":69,"uga22s:Nazir Stackhouse":69,"uga22s:Robert Beal Jr.":65,"uga22s:Sedrick Van Pran-Granger":83,"uga22s:Smael Mondon":72,"uga22s:Stetson Bennett":77,"uga22s:Tate Ratledge":84,"uga22s:Tramel Walthour":63,"uga22s:Warren McClendon":66,"uga22s:Xavier Truss":70,"usc03s:Kenechi Udeze":83,"usc03s:LenDale White":79,"usc03s:Matt Leinart":85,"usc03s:Mike Williams":82,"usc03s:Ryan Killeen":64,"usc03s:Tom Malone":63,"usc04s:Alex Holmes":63,"usc04s:Dallas Sartz":66,"usc04s:Darnell Bing":79,"usc04s:Dwayne Jarrett":80,"usc04s:Eric Wright":70,"usc04s:Fred Matua":72,"usc04s:Frostee Rucker":65,"usc04s:Jason Leach":68,"usc04s:John Drake":64,"usc04s:Justin Wyatt":65,"usc04s:Lawrence Jackson":71,"usc04s:Lee Webb":61,"usc04s:LenDale White":83,"usc04s:Lofa Tatupu":87,"usc04s:Matt Grootegoed":76,"usc04s:Matt Leinart":88,"usc04s:Mike Patterson":68,"usc04s:Reggie Bush":93,"usc04s:Ryan Kalil":75,"usc04s:Ryan Killeen":64,"usc04s:Sam Baker":86,"usc04s:Shaun Cody":76,"usc04s:Steve Smith":69,"usc04s:Taitusi Lutui":72,"usc04s:Tom Malone":64,"utah04s:Alex Smith":87,"utah04s:Blake Burdette":58,"utah04s:Bo Nagahi":59,"utah04s:Chris Kemoeatu":66,"utah04s:Corey Dodds":57,"utah04s:David Carroll":62,"utah04s:David Dirkmaat":59,"utah04s:Eric Weddle":84,"utah04s:Jesse Boone":57,"utah04s:John Madsen":55,"utah04s:Jonathan Fanene":59,"utah04s:Makai Aalona":55,"utah04s:Marques Ledbetter":56,"utah04s:Marty Johnson":67,"utah04s:Matt Kovacevich":62,"utah04s:Morgan Scalley":72,"utah04s:Paris Warren":67,"utah04s:Ryan Smith":62,"utah04s:Sione Pouha":64,"utah04s:Spencer Toone":60,"utah04s:Steve Fifita":60,"utah04s:Steve Savoy":59,"utah04s:Tavo Tupola":61,"utah04s:Tommy Hackenbruck":62,"utah04s:Travis LaTendresse":57,"utah08s:Bradon Godfrey":62,"utah08s:Brent Casteel":55,"utah08s:Brian Johnson":76,"utah08s:Brice McCain":60,"utah08s:Caleb Schlauderaff":58,"utah08s:Chaz Walker":56,"utah08s:Chris Joppru":56,"utah08s:Darrell Mack":61,"utah08s:Derrick Shelby":56,"utah08s:Dustin Hensel":55,"utah08s:Eric Weddle":86,"utah08s:Freddie Brown":56,"utah08s:Greg Newman":55,"utah08s:Joe Dale":57,"utah08s:Koa Misi":56,"utah08s:Louie Sakoda":58,"utah08s:Matt Asiata":69,"utah08s:Mike Wright":57,"utah08s:Paul Kruger":66,"utah08s:Robert Conley":55,"utah08s:Robert Johnson":65,"utah08s:Sean Smith":70,"utah08s:Zane Beadles":69,"utah08s:Zane Taylor":55,"uva89s:Ed Garno":56,"uva89s:Herman Moore":81,"uva89s:Jake McInerney":56,"uva89s:Shawn Moore":62,"van12s:Andre Hal":65,"van12s:Archibald Barnes":56,"van12s:Brian Kimbrow":61,"van12s:Carey Spear":55,"van12s:Chase Garnham":55,"van12s:Chris Boyd":65,"van12s:Javon Marshall":63,"van12s:Jonathan Krause":60,"van12s:Jordan Matthews":76,"van12s:Jordan Rodgers":60,"van12s:Kenny Ladler":68,"van12s:Kris Kentera":56,"van12s:Kyle Woestmann":55,"van12s:Richard Kent":55,"van12s:Rob Lohr":56,"van12s:Steven Clarke":62,"van12s:Walker May":56,"van12s:Zac Stacy":74,"vt99s:Andre Davis":71,"vt99s:Anthony Lambo":58,"vt99s:Anthony Midget":69,"vt99s:Ben Taylor":61,"vt99s:Carl Bradley":59,"vt99s:Corey Moore":90,"vt99s:Cory Bird":63,"vt99s:Dave Kadela":60,"vt99s:Derek Carter":57,"vt99s:Ike Charlton":66,"vt99s:Jamel Smith":58,"vt99s:Jarrett Ferguson":62,"vt99s:Jimmy Kibble":60,"vt99s:John Engelberger":60,"vt99s:Josh Redding":55,"vt99s:Keith Short":55,"vt99s:Matt Lehr":65,"vt99s:Michael Hawkes":62,"vt99s:Michael Vick":85,"vt99s:Nat Williams":56,"vt99s:Nick Sorensen":63,"vt99s:Ricky Hall":57,"vt99s:Shayne Graham":61,"vt99s:Shyrone Stith":71,"wash16s:Cameron Van Winkle":62,"wash16s:Jake Browning":70,"wash16s:John Ross":78,"wash16s:Myles Gaskin":81,"wash16s:Sidney Jones":77,"wash23s:Dillon Johnson":77,"wash23s:Grady Gross":67,"wash23s:Ja'Lynn Polk":76,"wash23s:Michael Penix Jr.":86,"wash23s:Rome Odunze":89,"wf21s:A. T. Perry":79,"wf21s:A.T. Perry":79,"wf21s:Blake Whiteheart":57,"wf21s:Christian Beal-Smith":63,"wf21s:Christian Turner":59,"wf21s:Donavon Greene":61,"wf21s:Ivan Mora":58,"wf21s:Ja'Sir Taylor":60,"wf21s:Jaquarii Roberson":70,"wf21s:Luke Masterson":56,"wf21s:Michael Jurgens":57,"wf21s:Miles Fox":56,"wf21s:Nick Andersen":61,"wf21s:Nick Sciba":58,"wf21s:Rondell Bothroyd":58,"wf21s:Ryan Smenda Jr.":55,"wf21s:Sam Hartman":78,"wf21s:Sean Maginn":55,"wf21s:Taylor Morin":62,"wf21s:Traveon Redd":58,"wf21s:Zach Tom":73,"wf26s:Aidan Martin":57,"wf26s:Aiden Hall":66,"wf26s:Ashaad Williams":63,"wf26s:Buom Jock":62,"wf26s:Camden Hardy":59,"wf26s:Carlos Hernandez":86,"wf26s:Clinton Richard":61,"wf26s:Connor Calvert":60,"wf26s:Davaughn Patterson":67,"wf26s:Deuce Blades II":67,"wf26s:Ethan Hyams":60,"wf26s:Frank Cusano":59,"wf26s:Gabe Kirschke":69,"wf26s:Gio Lopez":80,"wf26s:KD Daniels":62,"wf26s:Kam Shanks":72,"wf26s:Kamrean Johnson":63,"wf26s:Langston Hardy":66,"wf26s:Myles Turpin":63,"wf26s:Ryan Berger":58,"wf26s:Tolu Olajide":67,"wf26s:Ty Clark III":63,"wf26s:Will Way":59,"wf26s:Wondame Davis Jr.":60,"wf26s:Zach Lohavichan":60,"wis17s:Alex Hornibrook":67,"wis17s:Anthony Lotti":70,"wis17s:Jonathan Taylor":92,"wis17s:Rafael Gaglianone":71,"wis17s:T.J. Edwards":84,"wis99s:Brooks Bollinger":63,"wis99s:Chris McIntosh":84,"wis99s:Mark Neuser":60,"wis99s:Ron Dayne":93,"wmu16s:Butch Hampton":57,"wmu16s:Corey Davis":82,"wmu16s:James Coleman":57,"wmu16s:Jarvion Franklin":68,"wmu16s:Zach Terrell":66,"wvu07s:Chris Glenn":59,"wvu07s:Noel Devine":80,"wvu07s:Pat White":74,"wvu07s:Steve Slaton":87,"wvu16s:Josh Lambert":64,"wvu16s:Justin Crawford":75,"wvu16s:Rasul Douglas":77,"wvu16s:Skyler Howard":68};
  function bandOf(v) { for (var i = 0; i < 4; i++) if (v <= RAR[ORDER[i]].ovr[1]) return ORDER[i]; return "l"; }
  function rateOf(p) { var v = p ? RATE[p.team + ":" + p.n] : null; if (v == null) { var T = p ? teamOf(p.team) : null; v = T ? Math.max(55, Math.min(85, T.ovr - 8)) : 60; } return v; }
  // a real player from list whose rating fits the rarity (keep: optional extra test); weighted toward the bottom of the range
  function ratedPick(list, rar, r, keep) {
    var R = RAR[rar] || RAR.c, lo = R.ovr[0], hi = R.ovr[1], cand = (list || []).filter(function (p) { var v = rateOf(p); return v >= lo && v <= hi && (!keep || keep(p)); });
    if (!cand.length) return null;
    var w = cand.map(function (p) { return 1 - (1 - RATE_W) * (rateOf(p) - lo) / Math.max(1, hi - lo); }), tot = 0, i;
    for (i = 0; i < w.length; i++) tot += w[i];
    var x = r() * tot; for (i = 0; i < cand.length; i++) { x -= w[i]; if (x <= 0) return cand[i]; } return cand[cand.length - 1];
  }
  // put player p on card c and give the card his rating (attributes move with it); keepOvr: name only (captains stay 73)
  function setRated(c, p, keepOvr) { if (!keepOvr) { var v = rateOf(p), d = v - c.ovr; c.ovr = v; c.r = bandOf(v); for (var k in c.at) c.at[k] = Math.max(35, Math.min(99, c.at[k] + d)); }
    putPlayer(c, p); ownStats(c, p, keepOvr ? c.ovr - rateOf(p) : 0); return c; }
  // A player's own card stats (in POS[pos].at order), type and play styles, "tid:Name": "stats|type|style,style".
  // Only new cards get them (packs, drops and starters rolled with the rating rules), so cards people own stay as they are.
  var PSTAT = {"ariz08s:Mike Thomas":"72,74,73,70|Possession|route","ariz08s:Nic Grigsby":"74,62,71,65|Scatback|juke","ariz08s:Rob Gronkowski":"91,84,93,82|Receiving TE|seam,leadblk","ariz08s:Willie Tuitama":"60,63,62,55|Game Manager|","ark11s:Greg Childs":"64,64,62,67|Jump Ball|","ark11s:Jarius Wright":"76,73,73,72|Slot Man|yac","ark11s:Tyler Wilson":"70,63,63,59|Gunslinger|","army18s:Connor Slomka":"60,67,58,56|Bruiser|trucker","army18s:Darnell Woolfolk":"63,73,62,59|Bruiser|trucker","army18s:Kelvin Hopkins":"56,59,66,71|Scrambler|","asu24s:Cam Skattebo":"80,95,86,86|Bruiser|trucker,catcher","asu24s:Jordyn Tyson":"82,80,79,80|Slot Man|route","asu24s:Sam Leavitt":"66,63,64,69|Scrambler|","aub10s:Antoine Carter":"69,65,70|Edge Rusher|speedrush","aub10s:Brandon Mosley":"65,63,63|Pass Protector|anchor","aub10s:Byron Isom":"66,65,64|Road Grader|grader","aub10s:Cam Newton":"96,87,92,96|Scrambler|deepball,escape","aub10s:Darvin Adams":"73,77,74,71|Possession|aerial","aub10s:Demond Washington":"92,70,72|Ballhawk|ballhawk","aub10s:Josh Bynes":"75,74,71,75|Thumper|zonelb","aub10s:Kodi Burns":"72,66,65,71|Possession|aerial","aub10s:Lee Ziemba":"79,78,76|Road Grader|grader","aub10s:Michael Dyer":"84,86,83,74|Bruiser|trucker","aub10s:Mike Berry":"69,70,67|Road Grader|grader","aub10s:Mike McNeil":"73,72,81,73|Center Fielder|centerfld","aub10s:Neiko Thorpe":"84,69,67|Press Corner|press","aub10s:Nick Fairley":"92,94,85|Run Stopper|bullrush,disrupt","aub10s:Nosa Eguae":"65,69,66|Edge Rusher|runwall","aub10s:Philip Lutzenkirchen":"74,75,76,68|Hybrid|seam","aub10s:Ryan Pugh":"74,71,76|Pass Protector|anchor","aub10s:Zac Etheridge":"75,77,82,76|Enforcer|enforcer","aub10s:Zach Clayton":"62,69,60|Run Stopper|runwall","aub13s:Dee Ford":"83,74,85|Edge Rusher|speedrush","aub13s:Nick Marshall":"73,70,73,83|Scrambler|escape","aub13s:Tre Mason":"90,84,89,78|Workhorse|secure,burst","bama15s:A'Shawn Robinson":"77,86,72|Run Stopper|runwall,bullrush","bama15s:Calvin Ridley":"90,84,89,85|Slot Man|route,burner","bama15s:Derrick Henry":"89,99,83,74|Bruiser|trucker,secure","bama15s:Jake Coker":"73,66,68,62|Game Manager|deepball","bama15s:Jonathan Allen":"89,90,82|Run Stopper|bullrush,runwall","bama20s:Alex Leatherwood":"88,89,83|Road Grader|grader,anchor","bama20s:Ben Davis":"66,62,64,67|Thumper|hitter","bama20s:Christian Barmore":"86,88,80|Run Stopper|bullrush,disrupt","bama20s:Christian Harris":"71,71,72,78|Coverage LB|zonelb","bama20s:D. J. Dale":"63,72,60|Run Stopper|runwall","bama20s:Daniel Wright":"71,71,80,70|Enforcer|enforcer","bama20s:DeVonta Smith":"96,98,99,91|Slot Man|route,yac","bama20s:Deonte Brown":"81,86,76|Mauler|mauler,grader","bama20s:Dylan Moses":"74,70,72,76|Thumper|hitter","bama20s:Emil Ekiyor Jr.":"76,77,74|Road Grader|grader","bama20s:Evan Neal":"85,88,80|Mauler|mauler,grader","bama20s:Jaylen Waddle":"95,86,87,86|Slot Man|yac,burner","bama20s:John Metchie III":"80,80,81,74|Slot Man|route","bama20s:Jordan Battle":"82,84,82,85|Enforcer|enforcer","bama20s:Josh Jobe":"85,73,70|Ballhawk|ballhawk","bama20s:LaBryan Ray":"67,72,66|Run Stopper|runwall","bama20s:Landon Dickerson":"93,95,92|Mauler|mauler,grader","bama20s:Mac Jones":"83,94,93,75|Game Manager|pinpoint,quickrel","bama20s:Miller Forristall":"65,72,68,66|Blocking TE|leadblk","bama20s:Najee Harris":"83,93,82,88|Bruiser|trucker,catcher","bama20s:Patrick Surtain II":"95,99,90|Lockdown|shutdown,press","bama20s:Will Anderson Jr.":"90,76,96,91|Blitzer|blitzer","bay13s:Ahmad Dixon":"65,74,80,67|Enforcer|enforcer","bay13s:Antwan Goodley":"74,66,66,66|Deep Threat|burner","bay13s:Bryce Petty":"76,74,70,67|Gunslinger|deepball","bay13s:Lache Seastrunk":"90,69,85,68|Speedster|burst","bay14s:Bryce Petty":"79,75,73,72|Gunslinger|deepball","bay14s:Corey Coleman":"88,79,78,86|Deep Threat|burner","bay14s:KD Cannon":"75,67,67,72|Deep Threat|burner","bc84s:Doug Flutie":"87,90,93,87|Gunslinger|deepball,escape","bc84s:Gerard Phelan":"68,65,66,65|Deep Threat|","boi06s:Andrew Browning":"59,61,58|Run Stopper|","boi06s:Andrew Woodruff":"62,61,60|Road Grader|grader","boi06s:David Shields":"59,57,57,60|Thumper|zonelb","boi06s:Derek Schouman":"66,65,65,61|Hybrid|leadblk","boi06s:Drisan James":"63,61,61,63|Possession|","boi06s:Gerald Alexander":"70,73,81,70|Enforcer|enforcer","boi06s:Ian Johnson":"86,87,88,82|Workhorse|secure,trucker","boi06s:Ian Smart":"58,60,57|Edge Rusher|","boi06s:Jared Zabransky":"67,65,69,74|Scrambler|escape","boi06s:Jerard Rabb":"62,58,59,61|Deep Threat|","boi06s:Korey Hall":"67,64,66,69|Thumper|hitter","boi06s:Kyle Gingo":"62,60,60,63|Thumper|zonelb","boi06s:Kyle Wilson":"88,73,74|Lockdown|shutdown","boi06s:Legedu Naanee":"71,73,72,75|Jump Ball|aerial","boi06s:Marty Tadman":"63,63,79,63|Enforcer|enforcer","boi06s:Mike T. Williams":"63,66,61|Edge Rusher|runwall","boi06s:Nick Schlekeway":"60,63,58|Edge Rusher|","boi06s:Orlando Scandrick":"89,72,71|Lockdown|shutdown","boi06s:Ryan Clady":"88,84,86|Pass Protector|anchor,grader","boi06s:Tad Miller":"60,59,58|Road Grader|grader","boi10s:Austin Pettis":"77,84,80,80|Possession|aerial","boi10s:Kellen Moore":"79,94,95,77|Field General|pinpoint,quickrel","boi10s:Titus Young":"88,82,84,83|Slot Man|route,yac","byu24s:Isaiah Glasker":"73,75,74,74|Coverage LB|zonelb","byu24s:LJ Martin":"76,81,76,74|Workhorse|secure","byu90s:Chris Jefferies":"60,58,59,60|Deep Threat|","byu90s:Matt Bellini":"68,68,69,64|Slot Man|","byu90s:Ty Detmer":"86,96,94,82|Gunslinger|deepball,pinpoint","cin21s:Alec Pierce":"82,76,75,84|Deep Threat|burner","cin21s:Desmond Ridder":"72,68,72,74|Game Manager|escape","cin21s:Jerome Ford":"81,75,76,72|Workhorse|secure","cin21s:Sauce Gardner":"93,99,87|Lockdown|shutdown,ballhawk","clem13s:Sammy Watkins":"93,87,87,90|Deep Threat|burner,yac","clem13s:Tajh Boyd":"86,79,79,83|Gunslinger|deepball","clem13s:Vic Beasley":"89,78,91|Edge Rusher|speedrush","clem18s:A. J. Terrell":"90,84,78|Lockdown|shutdown","clem18s:Austin Bryant":"68,69,65|Edge Rusher|runwall","clem18s:Christian Wilkins":"86,90,81|Run Stopper|runwall,bullrush","clem18s:Clelin Ferrell":"83,84,78|Edge Rusher|bullrush,runwall","clem18s:Dexter Lawrence":"81,93,71|Run Stopper|bullrush,runwall","clem18s:Hunter Renfrow":"81,92,91,76|Slot Man|route,yac","clem18s:Isaiah Simmons":"84,90,87,94|Coverage LB|zonelb,blitzer","clem18s:Justin Falcinelli":"75,74,76|Road Grader|grader","clem18s:Justyn Ross":"79,84,78,86|Jump Ball|aerial","clem18s:Kendall Joseph":"71,66,67,68|Thumper|zonelb","clem18s:Mitch Hyatt":"81,75,82|Pass Protector|anchor,grader","clem18s:Tee Higgins":"83,89,83,92|Jump Ball|aerial,burner","clem18s:Travis Etienne":"95,83,93,87|Speedster|burst,juke","clem18s:Trayvon Mullen":"87,77,74|Press Corner|press","clem18s:Tre Lamar":"71,67,69,69|Thumper|hitter","clem18s:Tremayne Anchrum":"68,67,67|Pass Protector|anchor","clem18s:Trevor Lawrence":"93,88,88,85|Field General|deepball,quickrel","col90s:Alfred Williams":"86,83,82|Edge Rusher|speedrush,bullrush","col90s:Darian Hagan":"63,64,69,75|Scrambler|escape","col90s:Eric Bieniemy":"88,84,88,79|Workhorse|secure,burst","ecu91s:Jeff Blake":"76,65,66,71|Gunslinger|deepball","ecu91s:Junior Smith":"82,68,76,69|Speedster|burst","ecu91s:Robert Jones":"64,68,62|Run Stopper|runwall","fla08s:Ahmad Black":"85,78,84,87|Center Fielder|range","fla08s:Brandon Hicks":"69,68,67,71|Thumper|zonelb","fla08s:Brandon Spikes":"89,76,81,77|Thumper|hitter","fla08s:Carl Johnson":"72,71,69|Road Grader|grader","fla08s:Chris Rainey":"94,71,88,83|Speedster|burst","fla08s:David Nelson":"63,68,67,68|Possession|","fla08s:Janoris Jenkins":"91,82,79|Lockdown|shutdown,ballhawk","fla08s:Jason Watkins":"63,62,61|Pass Protector|anchor","fla08s:Jermaine Cunningham":"73,74,72|Edge Rusher|runwall","fla08s:Joe Haden":"91,88,85|Lockdown|shutdown,ballhawk","fla08s:Justin Trattou":"62,64,61|Edge Rusher|","fla08s:Lawrence Marsh":"62,70,59|Run Stopper|runwall","fla08s:Louis Murphy":"80,72,72,71|Deep Threat|burner","fla08s:Major Wright":"75,80,82,77|Enforcer|enforcer","fla08s:Maurkice Pouncey":"89,86,93|Pass Protector|anchor,grader","fla08s:Mike Pouncey":"76,76,76|Road Grader|grader","fla08s:Percy Harvin":"96,86,85,90|Slot Man|yac,burner","fla08s:Phil Trautwein":"65,64,62|Pass Protector|anchor","fla08s:Ryan Stamper":"67,64,63,66|Thumper|zonelb","fla08s:Terron Sanders":"60,68,58|Run Stopper|runwall","fla08s:Tim Tebow":"85,84,93,91|Scrambler|escape,quickrel","fla96s:Anthone Lott":"86,65,68|Ballhawk|ballhawk","fla96s:Danny Wuerffel":"83,95,97,81|Field General|pinpoint,quickrel","fla96s:Donnie Young":"63,62,61|Road Grader|grader","fla96s:Ed Chester":"65,70,63|Run Stopper|runwall","fla96s:Elijah Williams":"72,66,71,70|Scatback|juke","fla96s:Erron Kinney":"67,65,66,63|Hybrid|seam","fla96s:Fred Taylor":"89,89,88,81|Workhorse|secure,burst","fla96s:Fred Weary":"87,69,71|Ballhawk|ballhawk","fla96s:Ike Hilliard":"85,84,84,82|Slot Man|route","fla96s:Jacquez Green":"80,72,74,71|Slot Man|yac","fla96s:James Bates":"60,56,57,58|Thumper|hitter","fla96s:Jeff Mitchell":"74,71,76|Pass Protector|anchor","fla96s:Jevon Kearse":"81,76,94,93|Blitzer|blitzer","fla96s:Johnny Rutledge":"70,67,66,69|Thumper|zonelb","fla96s:Lawrence Wright":"69,70,80,70|Enforcer|enforcer","fla96s:Mike Moten":"59,62,57|Edge Rusher|","fla96s:Mike Peterson":"68,65,64,68|Thumper|zonelb","fla96s:Mo Collins":"69,71,65|Mauler|mauler","fla96s:Reggie McGrew":"63,69,59|Run Stopper|","fla96s:Reidel Anthony":"84,79,79,85|Deep Threat|burner","fla96s:Ryan Kalich":"58,57,56|Road Grader|grader","fla96s:Teako Brown":"68,67,80,68|Center Fielder|centerfld","fla96s:Tim Beauchamp":"58,61,56|Edge Rusher|","fla96s:Zach Piller":"62,62,59|Mauler|mauler","fres13s:Davante Adams":"87,94,93,90|Possession|route,aerial","fres13s:Derek Carr":"82,80,78,70|Gunslinger|quickrel","fsu13s:Bobby Hart":"68,69,65|Mauler|mauler","fsu13s:Bryan Stork":"88,85,92|Pass Protector|anchor,grader","fsu13s:Cameron Erving":"86,85,84|Pass Protector|anchor,grader","fsu13s:Christian Jones":"73,71,72,75|Thumper|hitter","fsu13s:Devonta Freeman":"87,82,87,84|Workhorse|secure,catcher","fsu13s:Jalen Ramsey":"92,88,83|Press Corner|press,shutdown","fsu13s:Jameis Winston":"94,92,89,83|Gunslinger|deepball,pinpoint","fsu13s:Josue Matias":"76,77,72|Mauler|mauler","fsu13s:Karlos Williams":"83,82,74,71|Bruiser|trucker","fsu13s:Kelvin Benjamin":"78,81,74,88|Jump Ball|aerial","fsu13s:Kenny Shaw":"75,71,72,72|Deep Threat|burner","fsu13s:Lamarcus Joyner":"91,85,84|Ballhawk|ballhawk","fsu13s:Mario Edwards":"73,78,70|Run Stopper|runwall","fsu13s:Nick O'Leary":"78,78,77,69|Hybrid|seam,leadblk","fsu13s:P.J. Williams":"86,72,73|Press Corner|press","fsu13s:Rashad Greene":"81,83,82,75|Slot Man|route","fsu13s:Ronald Darby":"93,75,71|Lockdown|shutdown","fsu13s:Telvin Smith":"83,86,83,92|Coverage LB|zonelb,blitzer","fsu13s:Terrence Brooks":"82,78,87,81|Center Fielder|centerfld","fsu13s:Timmy Jernigan":"78,82,74|Run Stopper|runwall,bullrush","fsu13s:Tre Jackson":"75,77,72|Mauler|mauler","fsu14s:Dalvin Cook":"93,81,92,83|Speedster|burst,juke","fsu14s:Jameis Winston":"91,82,76,80|Gunslinger|deepball,quickrel","fsu14s:Rashad Greene":"86,89,88,80|Slot Man|route,yac","fsu93s:Charlie Ward":"83,86,90,92|Scrambler|escape,quickrel","fsu93s:Clay Shiver":"73,72,74|Road Grader|grader","fsu93s:Clifton Abraham":"87,77,79|Ballhawk|ballhawk","fsu93s:Corey Sawyer":"90,75,82|Ballhawk|ballhawk","fsu93s:Derrick Alexander":"76,71,76|Edge Rusher|speedrush","fsu93s:Derrick Brooks":"93,98,89,95|Coverage LB|zonelb,blitzer","fsu93s:Devin Bush":"79,77,85,79|Center Fielder|centerfld","fsu93s:Forrest Conoly":"64,63,62|Road Grader|grader","fsu93s:John Nance":"64,69,61|Run Stopper|runwall","fsu93s:Juan Laureano":"74,73,71|Road Grader|grader","fsu93s:Ken Alexander":"68,65,65,68|Thumper|hitter","fsu93s:Kez McCorvey":"77,77,76,72|Possession|route","fsu93s:Lewis Tyre":"70,69,67|Road Grader|grader","fsu93s:Matt Frier":"70,70,70,69|Possession|route","fsu93s:Patrick McNeil":"65,64,63|Road Grader|grader","fsu93s:Richard Coes":"75,73,82,75|Center Fielder|centerfld","fsu93s:Sean Jackson":"76,77,74,70|Workhorse|secure","fsu93s:Tamarick Vanover":"87,75,76,82|Deep Threat|burner","fsu93s:Todd Rebol":"70,66,67,69|Thumper|zonelb","fsu93s:Toddrick McIntosh":"75,78,71|Run Stopper|runwall","fsu93s:Warrick Dunn":"95,76,95,86|Speedster|burst,catcher","fsu93s:William Floyd":"78,90,75,77|Bruiser|trucker","gt90s:Billy Chubbs":"63,62,61|Road Grader|grader","gt90s:Bobby Rodriguez":"67,66,67,64|Slot Man|","gt90s:Calvin Tiggle":"66,62,64,67|Thumper|hitter","gt90s:Coleman Rudolph":"57,59,56|Edge Rusher|","gt90s:Curley Day":"65,64,80,65|Center Fielder|centerfld","gt90s:Darryl Jenkins":"62,61,60|Road Grader|grader","gt90s:Emmett Merchant":"64,60,61,61|Slot Man|","gt90s:Jerimiah McClary":"57,60,55|Run Stopper|","gt90s:Jerrelle Williams":"62,60,60,63|Thumper|zonelb","gt90s:Jim Lavin":"59,58,57|Road Grader|grader","gt90s:Joe Siffri":"58,57,56|Road Grader|grader","gt90s:Kevin Battle":"60,63,58|Run Stopper|","gt90s:Marco Coleman":"80,77,78|Edge Rusher|speedrush","gt90s:Marlon Williams":"59,57,58,60|Thumper|hitter","gt90s:Mike Mooney":"58,57,56|Road Grader|grader","gt90s:Shawn Jones":"77,76,80,83|Scrambler|escape","gt90s:Stefen Scotton":"67,68,65,63|Workhorse|secure","gt90s:Thomas Balkcom":"83,60,61|Ballhawk|ballhawk","gt90s:Tom Covington":"57,62,60,56|Blocking TE|leadblk","gt90s:William Bell":"77,78,75,71|Workhorse|secure","gt90s:Willie Clay":"86,72,78|Ballhawk|ballhawk","hou11s:Case Keenum":"81,88,88,72|Gunslinger|quickrel,pinpoint","hou11s:Patrick Edwards":"75,72,72,70|Slot Man|route","hou11s:Tyron Carrier":"76,68,69,69|Slot Man|yac","ind25s:Adedamola Ajani":"66,65,64|Road Grader|grader","ind25s:Aiden Fisher":"79,75,75,76|Thumper|zonelb","ind25s:Amare Ferrell":"76,71,83,74|Center Fielder|range","ind25s:Bray Lynch":"68,67,67|Road Grader|grader","ind25s:Carter Smith":"82,79,83|Pass Protector|anchor,grader","ind25s:D'Angelo Ponds":"90,80,77|Lockdown|shutdown","ind25s:Daniel Ndukwe":"73,74,73|Edge Rusher|speedrush","ind25s:Devan Boykin":"85,68,68|Ballhawk|ballhawk","ind25s:Drew Evans":"73,74,71|Mauler|mauler","ind25s:E.J. Williams":"70,72,70,75|Possession|aerial","ind25s:Elijah Sarratt":"86,90,88,91|Possession|aerial,route","ind25s:Fernando Mendoza":"88,94,93,82|Field General|pinpoint,quickrel","ind25s:Jamari Sharpe":"88,71,72|Lockdown|shutdown","ind25s:Kaelon Black":"75,76,74,72|Workhorse|secure","ind25s:Louis Moore":"78,76,84,77|Center Fielder|centerfld","ind25s:Mario Landino":"68,69,68|Edge Rusher|speedrush","ind25s:Mikail Kamara":"76,71,74|Edge Rusher|speedrush","ind25s:Omar Cooper":"85,84,83,84|Slot Man|yac,route","ind25s:Pat Coogan":"72,71,74|Road Grader|grader","ind25s:Riley Nowakowski":"65,74,71,64|Blocking TE|leadblk","ind25s:Rolijah Hardy":"72,70,71,74|Blitzer|blitzer","ind25s:Roman Hemby":"81,75,78,79|Scatback|juke,catcher","ind25s:Tyrique Tucker":"65,71,62|Run Stopper|runwall","iowa15s:C.J. Beathard":"63,58,61,58|Game Manager|","iowa15s:Desmond King":"86,87,88|Ballhawk|ballhawk,press","iowa15s:George Kittle":"74,78,77,72|Hybrid|leadblk","iowa15s:Jordan Canzeri":"74,65,72,67|Scatback|juke","iowa15s:Josey Jewell":"82,76,73,71|Thumper|zonelb,hitter","isu20s:Breece Hall":"91,87,90,85|Workhorse|secure,burst","isu20s:Brock Purdy":"68,74,76,71|Field General|pinpoint","isu20s:Charlie Kolar":"81,72,76,70|Receiving TE|seam","isu20s:Mike Rose":"68,65,63,66|Thumper|zonelb","kan07s:Aqib Talib":"88,88,89|Ballhawk|ballhawk,press","kan07s:Brandon McAnderson":"63,67,62,60|Bruiser|trucker","kan07s:Dezmon Briscoe":"82,83,79,88|Jump Ball|aerial","kan07s:Todd Reesing":"62,66,69,66|Gunslinger|deepball","ksu03s:Darren Sproles":"96,74,98,86|Scatback|juke,burst","ksu03s:Ell Roberson":"65,60,65,75|Scrambler|escape","ksu03s:Josh Buhl":"74,68,69,68|Thumper|hitter","lou06s:Brian Brohm":"81,79,78,69|Field General|quickrel","lou06s:Harry Douglas":"84,78,80,74|Slot Man|yac","lou06s:Michael Bush":"81,93,79,75|Bruiser|trucker,secure","lou16s:Brandon Radcliff":"67,71,66,61|Bruiser|trucker","lou16s:Jaire Alexander":"92,85,80|Lockdown|shutdown","lou16s:James Quick":"71,64,65,63|Slot Man|","lou16s:Lamar Jackson":"90,86,91,99|Scrambler|deepball,escape","lsu07s:Ali Highsmith":"79,75,76,78|Thumper|zonelb","lsu07s:Brandon LaFell":"78,79,76,83|Jump Ball|aerial","lsu07s:Chad Jones":"75,77,86,74|Hybrid S|range","lsu07s:Chevis Jackson":"86,75,80|Ballhawk|ballhawk","lsu07s:Ciron Black":"75,74,72|Pass Protector|anchor","lsu07s:Craig Steltz":"82,79,82,84|Center Fielder|range","lsu07s:Darry Beckwith":"72,66,68,68|Thumper|hitter","lsu07s:Demetrius Byrd":"66,65,64,69|Jump Ball|","lsu07s:Early Doucet":"74,78,75,72|Possession|aerial","lsu07s:Glenn Dorsey":"88,99,86|Run Stopper|runwall,bullrush","lsu07s:Herman Johnson":"78,84,74|Mauler|mauler,grader","lsu07s:Jacob Hester":"77,87,76,78|Bruiser|trucker","lsu07s:Keiland Williams":"74,73,71,68|Workhorse|secure","lsu07s:Keith Zinger":"62,65,64,59|Blocking TE|leadblk","lsu07s:Kirston Pittman":"63,64,61|Edge Rusher|","lsu07s:Matt Flynn":"74,71,75,69|Game Manager|quickrel","lsu07s:Ricky Jean-Francois":"63,68,60|Run Stopper|","lsu07s:Tyson Jackson":"72,82,70|Run Stopper|runwall","lsu11s:Jordan Jefferson":"70,61,63,73|Game Manager|escape","lsu11s:Morris Claiborne":"99,97,95|Ballhawk|ballhawk,shutdown","lsu11s:Spencer Ware":"81,87,78,76|Bruiser|trucker,secure","lsu11s:Tyrann Mathieu":"97,89,96,99|Center Fielder|range","lsu19s:Adrian Magee":"73,72,71|Road Grader|grader","lsu19s:Austin Deculus":"67,66,65|Road Grader|grader","lsu19s:Clyde Edwards-Helaire":"86,82,90,89|Scatback|juke,catcher","lsu19s:Damien Lewis":"78,81,74|Mauler|mauler","lsu19s:Damone Clark":"70,66,67,72|Thumper|hitter","lsu19s:Derek Stingley Jr.":"93,90,86|Lockdown|shutdown,ballhawk","lsu19s:Grant Delpit":"88,85,89,87|Hybrid S|range","lsu19s:Ja'Marr Chase":"97,97,95,96|Deep Threat|burner,aerial","lsu19s:JaCoby Stevens":"71,77,81,72|Enforcer|enforcer","lsu19s:Jacob Phillips":"71,68,67,70|Thumper|hitter","lsu19s:Joe Burrow":"93,99,99,87|Field General|pinpoint,quickrel","lsu19s:Justin Jefferson":"91,95,96,90|Slot Man|route,aerial","lsu19s:K'Lavon Chaisson":"69,68,76,80|Blitzer|blitzer","lsu19s:Kristian Fulton":"88,78,75|Lockdown|shutdown","lsu19s:Lloyd Cushenberry":"84,81,86|Pass Protector|anchor,grader","lsu19s:Neil Farrell Jr.":"69,77,66|Run Stopper|runwall","lsu19s:Patrick Queen":"83,82,84,89|Blitzer|blitzer,zonelb","lsu19s:Rashard Lawrence":"70,76,66|Run Stopper|runwall","lsu19s:Saahdiq Charles":"76,75,73|Pass Protector|anchor","lsu19s:Terrace Marshall Jr.":"81,77,76,74|Jump Ball|aerial","lsu19s:Thaddeus Moss":"71,69,70,65|Hybrid|seam","lsu19s:Tyler Shelvin":"64,77,60|Run Stopper|runwall","md05s:D'Qwell Jackson":"84,78,76,74|Thumper|zonelb,hitter","md05s:Sam Hollenbach":"67,62,63,59|Game Manager|","md05s:Vernon Davis":"86,82,90,96|Receiving TE|seam,leadblk","mia01s:Andre Johnson":"95,91,87,96|Jump Ball|aerial,burner","mia01s:Andrew Williams":"74,77,72|Run Stopper|runwall","mia01s:Brett Romberg":"87,84,91|Pass Protector|anchor,mauler","mia01s:Bryant McKinnie":"99,98,91|Pass Protector|anchor,mauler","mia01s:Chris Campbell":"69,67,68,72|Coverage LB|zonelb","mia01s:Clinton Portis":"92,84,90,83|Scatback|juke,burst","mia01s:D.J. Williams":"83,79,83,85|Blitzer|blitzer,hitter","mia01s:Ed Reed":"98,85,93,99|Center Fielder|range,centerfld","mia01s:James Lewis":"74,74,82,74|Center Fielder|centerfld","mia01s:Jeremy Shockey":"87,84,89,83|Hybrid|seam,leadblk","mia01s:Jerome McDougle":"78,75,76|Edge Rusher|speedrush","mia01s:Joaquin Gonzalez":"74,73,73|Pass Protector|anchor","mia01s:Jonathan Vilma":"89,90,80,88|Coverage LB|zonelb","mia01s:Ken Dorsey":"77,84,89,73|Game Manager|pinpoint,quickrel","mia01s:Kevin Beard":"76,70,70,71|Deep Threat|burner","mia01s:Martin Bibla":"77,78,74|Road Grader|grader","mia01s:Matt Walters":"70,75,68|Run Stopper|runwall","mia01s:Mike Rumph":"87,79,77|Press Corner|press","mia01s:Najeh Davenport":"75,81,71,68|Bruiser|trucker","mia01s:Phillip Buchanon":"95,81,86|Ballhawk|ballhawk","mia01s:Sean Taylor":"93,97,94,93|Hybrid S|enforcer,range","mia01s:Sherko Haji-Rasouli":"74,73,72|Road Grader|grader","mia01s:William Joseph":"72,74,68|Run Stopper|runwall","mia87s:Bennie Blades":"85,92,86,90|Enforcer|enforcer,range","mia87s:Michael Irvin":"88,94,92,91|Possession|aerial,yac","mia87s:Steve Walsh":"74,76,76,66|Game Manager|pinpoint","mich16s:Jabrill Peppers":"88,97,98,93|Hybrid S|range,enforcer","mich16s:Jake Butt":"87,78,80,76|Receiving TE|seam","mich16s:Rashan Gary":"77,83,76|Edge Rusher|bullrush","mich16s:Taco Charlton":"74,75,70|Edge Rusher|bullrush","mich16s:Wilton Speight":"67,66,67,59|Game Manager|","mich22s:Blake Corum":"88,89,92,82|Workhorse|secure,juke","mich22s:J.J. McCarthy":"78,77,77,77|Field General|quickrel","mich22s:Will Johnson":"88,87,86|Ballhawk|ballhawk","miz07s:Chase Daniel":"64,73,74,65|Field General|pinpoint","miz07s:Danario Alexander":"73,75,71,79|Jump Ball|aerial","miz07s:Jeremy Maclin":"87,81,82,81|Slot Man|yac,burner","mrsh97s:Chad Pennington":"70,78,78,64|Game Manager|pinpoint","mrsh97s:Doug Chapman":"78,73,77,71|Scatback|juke","mrsh97s:Randy Moss":"99,95,93,99|Deep Threat|burner,aerial","msst14s:Benardrick McKinney":"73,67,72,70|Thumper|hitter","msst14s:Dak Prescott":"79,77,78,82|Scrambler|escape","msst14s:Josh Robinson":"77,81,77,70|Bruiser|trucker","msu13s:Connor Cook":"82,75,79,72|Field General|deepball","msu13s:Darqueze Dennard":"86,89,82|Press Corner|press,shutdown","msu13s:Jeremy Langford":"81,83,78,73|Workhorse|secure","msu13s:Trae Waynes":"92,76,71|Lockdown|shutdown","navy63s:John Sai":"62,62,60,58|Workhorse|secure","navy63s:Pat Donnelly":"65,66,64,62|Workhorse|secure","navy63s:Roger Staubach":"85,91,97,88|Scrambler|pinpoint,escape","ncst17s:B.J. Hill":"61,69,57|Run Stopper|","ncst17s:Bradley Chubb":"86,85,80|Edge Rusher|bullrush,runwall","ncst17s:Kelvin Harmon":"74,82,78,79|Possession|aerial","ncst17s:Nyheim Hines":"90,65,83,81|Speedster|burst","ncst17s:Ryan Finley":"62,68,68,59|Game Manager|","nd12s:Bennett Jackson":"86,69,71|Ballhawk|ballhawk","nd12s:Braxston Cave":"67,66,68|Road Grader|grader","nd12s:Chris Watt":"71,72,69|Road Grader|grader","nd12s:Christian Lombard":"60,59,58|Road Grader|grader","nd12s:Cierre Wood":"76,74,75,70|Workhorse|secure","nd12s:Dan Fox":"63,59,59,61|Thumper|zonelb","nd12s:Danny Spond":"62,60,61,64|Blitzer|blitzer","nd12s:Everett Golson":"70,66,68,77|Scrambler|escape","nd12s:John Goodman":"63,69,68,68|Possession|","nd12s:Kapron Lewis-Moore":"62,66,60|Run Stopper|","nd12s:KeiVarae Russell":"87,70,68|Lockdown|shutdown","nd12s:Louis Nix III":"68,82,60|Run Stopper|runwall","nd12s:Manti Te'o":"97,95,84,85|Thumper|zonelb,hitter","nd12s:Matthias Farley":"69,70,79,71|Enforcer|enforcer","nd12s:Mike Golic Jr.":"61,60,61|Road Grader|grader","nd12s:Prince Shembo":"69,65,75,73|Blitzer|blitzer","nd12s:Robby Toma":"64,63,64,59|Slot Man|","nd12s:Stephon Tuitt":"79,84,74|Run Stopper|bullrush,runwall","nd12s:T.J. Jones":"70,73,73,67|Slot Man|route","nd12s:Theo Riddick":"75,68,78,84|Scatback|catcher","nd12s:Tyler Eifert":"89,79,83,79|Receiving TE|seam","nd12s:Zack Martin":"93,91,95|Pass Protector|anchor,grader","nd12s:Zeke Motta":"71,78,78,75|Enforcer|enforcer","nd88s:Anthony Johnson":"81,85,77,72|Bruiser|trucker","nd88s:Raghib Ismail":"97,84,83,90|Deep Threat|burner,yac","nd88s:Tony Rice":"70,70,78,83|Scrambler|escape","neb01s:Dahrran Diedrick":"78,85,74,69|Bruiser|trucker","neb01s:Eric Crouch":"76,76,83,93|Scrambler|escape,deepball","neb01s:Keyuo Craver":"70,71,74|Edge Rusher|runwall","neb83s:Dean Steinkuhler":"98,99,95|Mauler|grader,mauler","neb83s:Irving Fryar":"91,85,85,86|Deep Threat|burner,route","neb83s:Mike Rozier":"94,90,92,80|Workhorse|secure,burst","neb83s:Turner Gill":"76,78,83,86|Scrambler|escape","neb94s:Grant Wistrom":"86,88,84|Edge Rusher|runwall,bullrush","neb94s:Tommie Frazier":"80,81,92,91|Scrambler|escape,quickrel","niu12s:Jimmie Ward":"79,80,85,80|Hybrid S|range","niu12s:Jordan Lynch":"70,69,73,83|Scrambler|escape","niu12s:Martel Moore":"71,68,67,73|Jump Ball|aerial","nw95s:Darnell Autry":"79,82,80,76|Workhorse|secure","nw95s:Pat Fitzgerald":"94,85,86,82|Thumper|hitter,zonelb","nw95s:Steve Schnur":"57,58,59,52|Game Manager|","okst11s:Alex Elkins":"58,56,56,58|Thumper|zonelb","okst11s:Brandon Weeden":"78,75,73,62|Gunslinger|deepball","okst11s:Brodrick Brown":"85,62,64|Ballhawk|ballhawk","okst11s:Caleb Lavey":"59,55,55,57|Thumper|zonelb","okst11s:Christian Littlehead":"55,57,54|Run Stopper|","okst11s:Grant Garner":"61,60,60|Road Grader|grader","okst11s:Hubert Anyiam":"59,60,59,60|Possession|","okst11s:Jamie Blatnick":"60,62,59|Edge Rusher|","okst11s:Jeremy Smith":"65,69,63,60|Bruiser|trucker","okst11s:Jonathan Rush":"57,56,55|Road Grader|grader","okst11s:Joseph Randle":"80,78,79,75|Workhorse|secure","okst11s:Josh Cooper":"68,69,69,63|Slot Man|","okst11s:Justin Blackmon":"89,97,92,95|Jump Ball|aerial,yac","okst11s:Justin Gilbert":"91,67,69|Lockdown|shutdown","okst11s:Lane Taylor":"59,58,57|Road Grader|grader","okst11s:Levy Adcock":"63,62,61|Pass Protector|anchor","okst11s:Markelle Martin":"70,68,81,69|Center Fielder|centerfld","okst11s:Nick Martinez":"57,56,55|Road Grader|grader","okst11s:Nigel Nicholas":"56,58,55|Run Stopper|","okst11s:Richetti Jones":"58,60,57|Run Stopper|","okst11s:Shaun Lewis":"64,63,62,63|Coverage LB|zonelb","okst11s:Tracy Moore":"61,62,60,64|Jump Ball|","ole24s:Henry Parrish Jr.":"77,72,76,73|Scatback|juke","ole24s:Jaxson Dart":"79,78,77,78|Gunslinger|deepball","ole24s:Tre Harris":"85,85,82,87|Jump Ball|burner,aerial","ole24s:Walter Nolen":"81,84,76|Run Stopper|bullrush,disrupt","ore14s:Andre Yruretagoyena":"58,57,56|Road Grader|grader","ore14s:Arik Armstead":"66,72,63|Edge Rusher|runwall","ore14s:Byron Marshall":"81,67,77,79|Scatback|catcher","ore14s:Darren Carrington":"65,65,65,61|Possession|","ore14s:DeForest Buckner":"72,76,65|Run Stopper|runwall","ore14s:Derrick Malone":"66,64,64,68|Coverage LB|zonelb","ore14s:Devon Allen":"80,68,70,70|Deep Threat|burner","ore14s:Erick Dargan":"75,68,81,74|Center Fielder|range","ore14s:Hamani Stevens":"62,61,60|Road Grader|grader","ore14s:Hroniss Grasu":"76,73,79|Pass Protector|anchor","ore14s:Ifo Ekpre-Olomu":"90,85,82|Lockdown|shutdown,ballhawk","ore14s:Jake Fisher":"71,70,70|Pass Protector|anchor","ore14s:Johnny Mundt":"59,65,62,58|Blocking TE|leadblk","ore14s:Keanon Lowe":"62,61,62,59|Slot Man|","ore14s:Marcus Mariota":"89,96,97,95|Scrambler|quickrel,escape","ore14s:Rodney Hardrick":"64,62,62,65|Thumper|zonelb","ore14s:Royce Freeman":"78,88,77,75|Bruiser|trucker","ore14s:Tony Washington":"58,60,57|Edge Rusher|","ore14s:Troy Hill":"87,66,69|Ballhawk|ballhawk","osu02s:Adrien Clarke":"72,72,69|Road Grader|grader","osu02s:Alex Stepanovich":"74,73,75|Road Grader|grader","osu02s:Ben Hartsock":"62,70,66,60|Blocking TE|leadblk","osu02s:Bryce Bishop":"64,63,62|Road Grader|grader","osu02s:Chris Gamble":"75,68,67,73|Deep Threat|burner","osu02s:Cie Grant":"74,72,73,77|Blitzer|blitzer","osu02s:Craig Krenzel":"69,71,76,68|Game Manager|quickrel","osu02s:Darrion Scott":"71,72,69|Edge Rusher|bullrush","osu02s:Donnie Nickey":"71,76,81,74|Enforcer|enforcer","osu02s:Drew Carter":"71,64,64,70|Deep Threat|","osu02s:Dustin Fox":"87,75,75|Ballhawk|ballhawk","osu02s:Ivan Douglas":"70,69,68|Road Grader|grader","osu02s:Kenny Peterson":"63,68,61|Run Stopper|runwall","osu02s:Lydell Ross":"71,74,70,67|Bruiser|trucker","osu02s:Matt Wilhelm":"76,69,72,71|Thumper|hitter","osu02s:Maurice Clarett":"83,95,84,78|Bruiser|trucker,secure","osu02s:Michael Jenkins":"74,76,75,79|Jump Ball|aerial","osu02s:Mike Doss":"84,93,87,90|Enforcer|enforcer","osu02s:Robert Reynolds":"68,64,65,67|Thumper|hitter","osu02s:Shane Olivea":"74,73,71|Pass Protector|anchor","osu02s:Tim Anderson":"67,73,63|Run Stopper|runwall","osu02s:Will Smith":"82,83,79|Edge Rusher|bullrush,runwall","osu14s:Adolphus Washington":"70,73,68|Run Stopper|runwall","osu14s:Billy Price":"77,78,75|Mauler|mauler","osu14s:Cardale Jones":"78,67,68,73|Gunslinger|deepball","osu14s:Curtis Grant":"69,65,67,69|Thumper|hitter","osu14s:Darron Lee":"74,77,76,84|Coverage LB|zonelb","osu14s:Darryl Baldwin":"64,63,62|Road Grader|grader","osu14s:Devin Smith":"88,76,77,86|Deep Threat|burner","osu14s:Doran Grant":"86,76,78|Ballhawk|ballhawk","osu14s:Eli Apple":"88,74,71|Lockdown|shutdown","osu14s:Evan Spencer":"70,69,69,70|Possession|route","osu14s:Ezekiel Elliott":"90,92,87,84|Workhorse|secure,trucker","osu14s:J. T. Barrett":"70,75,80,81|Game Manager|escape","osu14s:Jacoby Boren":"75,75,76|Road Grader|grader","osu14s:Jeff Heuerman":"66,73,70,65|Blocking TE|leadblk","osu14s:Joey Bosa":"91,89,84|Edge Rusher|bullrush,runwall","osu14s:Joshua Perry":"77,73,74,77|Thumper|hitter","osu14s:Michael Bennett":"70,76,66|Run Stopper|runwall","osu14s:Michael Thomas":"83,93,88,85|Possession|route,aerial","osu14s:Pat Elflein":"84,83,85|Road Grader|grader,mauler","osu14s:Taylor Decker":"89,88,85|Pass Protector|anchor,grader","osu14s:Tyvis Powell":"76,73,82,77|Center Fielder|range","osu14s:Vonn Bell":"85,83,85,86|Center Fielder|range","osu19s:Binjimen Victor":"72,70,68,77|Jump Ball|aerial","osu19s:Branden Bowen":"64,64,61|Mauler|mauler","osu19s:Brendon White":"70,74,80,72|Enforcer|enforcer","osu19s:Chase Young":"98,93,94|Edge Rusher|speedrush,bullrush","osu19s:Chris Olave":"92,86,91,85|Deep Threat|route,burner","osu19s:DaVon Hamilton":"69,76,66|Run Stopper|runwall","osu19s:J. K. Dobbins":"92,88,93,82|Workhorse|secure,juke","osu19s:J.K. Dobbins":"92,88,93,82|Workhorse|secure,juke","osu19s:Jashon Cornell":"65,68,62|Run Stopper|runwall","osu19s:Jeff Okudah":"89,87,79|Lockdown|shutdown","osu19s:Jeremy Ruckert":"67,69,67,62|Blocking TE|leadblk","osu19s:Jonah Jackson":"83,82,83|Pass Protector|anchor,grader","osu19s:Jonathon Cooper":"67,66,66|Edge Rusher|runwall","osu19s:Jordan Fuller":"80,84,82,86|Enforcer|enforcer","osu19s:Josh Myers":"78,77,79|Pass Protector|anchor","osu19s:Justin Fields":"91,89,88,92|Scrambler|deepball,escape","osu19s:K. J. Hill":"76,83,81,70|Slot Man|route","osu19s:Malik Harrison":"72,67,70,72|Thumper|hitter","osu19s:Master Teague":"73,74,69,65|Bruiser|trucker","osu19s:Pete Werner":"78,77,74,80|Coverage LB|zonelb","osu19s:Shaun Wade":"85,73,74|Ballhawk|ballhawk","osu19s:Thayer Munford":"80,79,79|Pass Protector|anchor,grader","osu19s:Tuf Borland":"73,67,69,68|Thumper|hitter","osu19s:Wyatt Davis":"87,90,84|Mauler|mauler,grader","ou00s:Andre Woolfolk":"68,58,58,66|Deep Threat|","ou00s:Antwone Savage":"72,70,71,70|Slot Man|yac","ou00s:Brandon Everage":"74,73,82,74|Center Fielder|centerfld","ou00s:Bubba Burcham":"78,77,76|Road Grader|grader,anchor","ou00s:Corey Heinecke":"64,69,62|Run Stopper|runwall","ou00s:Curtis Fagan":"72,67,68,68|Slot Man|","ou00s:Derrick Strait":"88,87,91|Ballhawk|ballhawk","ou00s:J. T. Thatcher":"87,76,86,88|Center Fielder|range,centerfld","ou00s:Josh Heupel":"82,88,89,78|Field General|quickrel,pinpoint","ou00s:Josh Norman":"70,67,67,68|Possession|","ou00s:Michael Thompson":"86,73,72|Ballhawk|ballhawk","ou00s:Quentin Griffin":"91,78,91,84|Scatback|juke,burst","ou00s:Ramon Richardson":"67,71,66|Run Stopper|runwall","ou00s:Rocky Calmus":"93,86,90,86|Thumper|hitter,blitzer","ou00s:Roger Steffen":"69,65,67,68|Thumper|hitter","ou00s:Roy Williams":"83,98,88,91|Enforcer|enforcer","ou00s:Ryan Fisher":"71,75,69|Run Stopper|runwall","ou00s:Scott Kempenich":"71,70,70|Road Grader|grader","ou00s:Torrance Marshall":"84,76,84,81|Thumper|hitter","ou00s:Trent Smith":"72,71,72,66|Hybrid|leadblk","ou17s:Baker Mayfield":"93,98,95,86|Field General|deepball,pinpoint","ou17s:Marquise Brown":"87,78,80,76|Deep Threat|burner","ou17s:Orlando Brown":"91,93,86|Mauler|mauler,grader","ou17s:Rodney Anderson":"84,86,83,82|Workhorse|secure","pitt76s:Al Romano":"64,69,61|Run Stopper|runwall","pitt76s:Matt Cavanaugh":"68,64,65,62|Game Manager|","pitt76s:Tony Dorsett":"97,87,97,86|Workhorse|secure,juke","psu24s:Abdul Carter":"95,86,94|Edge Rusher|speedrush,disrupt","psu24s:Drew Allar":"80,71,73,68|Gunslinger|deepball","psu24s:Tyler Warren":"98,92,97,90|Hybrid|seam,leadblk","psu94s:Andre Johnson":"59,58,57|Road Grader|grader","psu94s:Bobby Engram":"85,88,87,81|Slot Man|route,yac","psu94s:Brian Gelzheiser":"67,63,64,66|Thumper|hitter","psu94s:Bucky Greeley":"63,62,62|Road Grader|grader","psu94s:Cliff Dingle":"59,59,77,59|Center Fielder|centerfld","psu94s:Clint Holes":"62,62,78,62|Enforcer|enforcer","psu94s:Freddie Scott":"65,60,61,62|Deep Threat|","psu94s:Jeff Hartings":"88,87,92|Road Grader|grader,anchor","psu94s:Keith Conlin":"60,59,58|Road Grader|grader","psu94s:Kerry Collins":"82,77,77,67|Field General|deepball","psu94s:Ki-Jana Carter":"92,88,90,81|Workhorse|secure,burst","psu94s:Kim Herring":"78,72,83,78|Center Fielder|centerfld","psu94s:Kyle Brady":"62,71,69,61|Blocking TE|leadblk","psu94s:Marco Rivera":"64,65,61|Mauler|mauler","psu94s:Mark Tate":"85,67,70|Ballhawk|ballhawk","psu94s:Mike Archie":"68,69,66,65|Workhorse|secure","psu94s:Phil Yeboah-Kodie":"62,61,61,64|Coverage LB|zonelb","psu94s:Vin Stewart":"63,66,61|Edge Rusher|runwall","pur00s:Drew Brees":"85,91,90,74|Gunslinger|pinpoint,quickrel","pur00s:John Standeford":"71,77,75,70|Possession|route","pur00s:Vinny Sutherland":"79,73,75,71|Slot Man|yac","rut76s:Bret Kosup":"54,55,58,54|Game Manager|","rut76s:Dino Mangiero":"60,65,57|Run Stopper|","rut76s:Jim Hughes":"60,56,57,57|Thumper|hitter","rut76s:Mark Lassiter":"62,64,61,59|Workhorse|secure","rut76s:Nate Toran":"57,62,55|Run Stopper|","sc11s:Connor Shaw":"68,74,76,75|Game Manager|pinpoint","sc11s:Jadeveon Clowney":"97,95,96|Edge Rusher|speedrush,bullrush","sc11s:Marcus Lattimore":"84,92,85,81|Workhorse|secure,trucker","sc11s:Melvin Ingram":"86,84,81|Edge Rusher|bullrush,disrupt","sc11s:Stephon Gilmore":"91,87,84|Lockdown|shutdown,press","sdsu92s:Darnay Scott":"83,78,77,82|Deep Threat|burner","sdsu92s:David Lowery":"62,63,61,55|Game Manager|","sdsu92s:Marshall Faulk":"97,84,98,89|Speedster|burst,catcher","stan10s:Andrew Luck":"90,88,90,83|Field General|quickrel,deepball","stan10s:Richard Sherman":"85,88,86|Ballhawk|press,ballhawk","stan10s:Stepfan Taylor":"76,84,77,77|Workhorse|secure","stan10s:Zach Ertz":"81,68,72,70|Receiving TE|seam","tamu12s:Johnny Manziel":"88,85,86,93|Scrambler|deepball,escape","tamu12s:Luke Joeckel":"91,85,90|Pass Protector|anchor,grader","tamu12s:Mike Evans":"85,92,85,95|Jump Ball|aerial,burner","tcu10s:Andy Dalton":"72,76,77,72|Game Manager|pinpoint","tcu10s:Jeremy Kerley":"80,75,76,72|Slot Man|yac","tcu10s:Jerry Hughes":"85,76,85|Edge Rusher|speedrush,disrupt","tcu22s:Alan Ali":"60,59,60|Road Grader|grader","tcu22s:Caleb Fox":"57,60,55|Run Stopper|","tcu22s:Dee Winters":"62,61,62,67|Coverage LB|zonelb","tcu22s:Derius Davis":"80,69,72,72|Deep Threat|yac","tcu22s:Dylan Horton":"66,65,64|Edge Rusher|","tcu22s:Emani Bailey":"73,70,75,68|Workhorse|secure","tcu22s:Jared Wiley":"69,61,64,61|Receiving TE|seam","tcu22s:Johnny Hodges":"58,56,57,59|Thumper|zonelb","tcu22s:Josh Newton":"85,61,62|Ballhawk|ballhawk","tcu22s:Kendre Miller":"76,78,75,70|Workhorse|secure","tcu22s:Mark Perry":"61,61,78,61|Enforcer|enforcer","tcu22s:Max Duggan":"79,75,79,83|Scrambler|escape","tcu22s:Quentin Johnston":"84,76,78,85|Jump Ball|yac","tcu22s:Steve Avila":"75,76,73|Road Grader|grader","tcu22s:Terrence Cooks":"56,54,55,57|Thumper|zonelb","tcu22s:Tre Tomlinson":"88,62,61|Lockdown|shutdown","ten98s:Al Wilson":"92,82,88,86|Thumper|hitter,blitzer","ten98s:Cedrick Wilson":"74,71,71,72|Deep Threat|burner","ten98s:Chad Clifton":"80,79,77|Pass Protector|anchor,grader","ten98s:Corey Terry":"62,63,60|Edge Rusher|","ten98s:Cosey Coleman":"73,75,69|Mauler|mauler","ten98s:Darwin Walker":"65,69,61|Run Stopper|","ten98s:Deon Grant":"84,74,85,81|Center Fielder|range","ten98s:Dwayne Goodrich":"88,72,76|Ballhawk|ballhawk","ten98s:Eric Westmoreland":"63,59,60,62|Thumper|hitter","ten98s:Fred White":"64,66,79,65|Enforcer|enforcer","ten98s:Jarvis Reado":"60,59,58|Road Grader|grader","ten98s:John Finlayson":"60,65,63,58|Blocking TE|leadblk","ten98s:Mercedes Hamilton":"61,60,59|Road Grader|grader","ten98s:Peerless Price":"94,88,89,90|Deep Threat|burner,yac","ten98s:Raynoch Thompson":"78,74,76,80|Blitzer|blitzer","ten98s:Ron Green":"62,65,60|Edge Rusher|runwall","ten98s:Shaun Ellis":"75,79,71|Run Stopper|runwall","ten98s:Shawn Bryson":"74,72,71,72|Workhorse|secure","ten98s:Spencer Riley":"59,58,57|Road Grader|grader","ten98s:Steve Johnson":"85,64,65|Ballhawk|ballhawk","ten98s:Tee Martin":"70,69,72,70|Game Manager|quickrel","ten98s:Travis Henry":"83,87,82,74|Workhorse|secure,trucker","tex05s:Aaron Harris":"73,69,70,72|Thumper|zonelb","tex05s:Brian Carter":"68,71,70,71|Possession|aerial","tex05s:Brian Robison":"74,73,71|Edge Rusher|runwall","tex05s:Cedric Griffin":"86,76,73|Press Corner|press","tex05s:David Thomas":"76,68,70,67|Receiving TE|seam","tex05s:Frank Okam":"70,78,66|Run Stopper|runwall","tex05s:Jonathan Scott":"79,76,77|Pass Protector|anchor","tex05s:Justin Blalock":"86,86,85|Road Grader|grader,anchor","tex05s:Kasey Studdard":"73,72,72|Road Grader|grader","tex05s:Limas Sweed":"79,76,75,84|Jump Ball|aerial","tex05s:Lyle Sendlein":"73,72,74|Road Grader|grader","tex05s:Michael Griffin":"85,86,88,86|Hybrid S|range","tex05s:Michael Huff":"90,88,92,90|Hybrid S|range,centerfld","tex05s:Rashad Bobino":"76,72,73,75|Thumper|zonelb","tex05s:Robert Killebrew":"69,66,66,70|Thumper|zonelb","tex05s:Rodrique Wright":"67,72,64|Run Stopper|runwall","tex05s:Selvin Young":"83,77,79,75|Scatback|juke","tex05s:Tarell Brown":"86,76,74|Ballhawk|ballhawk","tex05s:Tim Crowder":"75,76,73|Edge Rusher|bullrush","tex05s:Vince Young":"91,88,93,98|Scrambler|deepball,escape","tex05s:Will Allen":"77,76,75|Road Grader|grader","tex24s:Anthony Hill":"84,81,88,88|Blitzer|blitzer,hitter","tex24s:Jahdae Barron":"90,89,87|Ballhawk|ballhawk,press","tex24s:Kelvin Banks Jr.":"90,85,88|Pass Protector|anchor,grader","tex24s:Quinn Ewers":"81,78,78,70|Field General|quickrel","ttu08s:Brandon Carter":"63,66,65,66|Possession|","ttu08s:Graham Harrell":"74,86,82,66|Gunslinger|pinpoint,quickrel","ttu08s:Michael Crabtree":"86,96,91,90|Jump Ball|aerial,yac","tul22s:Michael Pratt":"63,64,64,63|Game Manager|","tul22s:Tyjae Spears":"89,77,90,83|Scatback|juke,catcher","ucf17s:Aaron Evans":"67,66,64|Road Grader|grader","ucf17s:Adrian Killins Jr.":"91,64,84,76|Speedster|burst","ucf17s:Brandon Moore":"84,61,61|Ballhawk|ballhawk","ucf17s:Dredrick Snelson":"70,67,69,65|Slot Man|","ucf17s:Gabe Davis":"80,80,76,85|Jump Ball|burner","ucf17s:Jamiyus Pittman":"62,67,60|Run Stopper|runwall","ucf17s:Jordan Akins":"68,60,64,65|Receiving TE|seam","ucf17s:Jordan Franks":"62,57,59,60|Receiving TE|seam","ucf17s:Jordan Johnson":"60,59,58|Road Grader|grader","ucf17s:Kyle Gibson":"62,62,78,62|Center Fielder|centerfld","ucf17s:McKenzie Milton":"82,88,90,85|Field General|quickrel,pinpoint","ucf17s:Mike Hughes":"90,74,75|Ballhawk|ballhawk","ucf17s:Pat Jasinski":"62,59,59,61|Thumper|zonelb","ucf17s:Shaquem Griffin":"78,75,89,92|Blitzer|blitzer","ucf17s:Tate Hernley":"61,60,59|Road Grader|grader","ucf17s:Titus Davis":"59,57,58,61|Blitzer|blitzer","ucf17s:Tony Guerad":"58,63,56|Run Stopper|","ucf17s:Tre Neal":"68,68,80,68|Enforcer|enforcer","ucf17s:Tre'Quan Smith":"77,72,72,77|Deep Threat|burner","ucf17s:Trysten Hill":"59,62,56|Run Stopper|","ucf17s:Wyatt Miller":"59,58,57|Road Grader|grader","ucla24s:Carson Schwesinger":"83,76,79,78|Thumper|zonelb,blitzer","ucla24s:Ethan Garbers":"60,60,58,61|Game Manager|","ucla24s:Femi Oladejo":"61,58,66,66|Blitzer|blitzer","uga18s:D'Andre Swift":"90,81,91,85|Scatback|juke,catcher","uga18s:Deandre Baker":"88,85,79|Lockdown|shutdown","uga18s:Jake Fromm":"72,79,81,68|Game Manager|pinpoint","uga22s:Brock Bowers":"97,87,90,93|Hybrid|seam,leadblk","uga22s:Broderick Jones":"81,82,76|Pass Protector|anchor,mauler","uga22s:Christopher Smith II":"85,78,86,86|Center Fielder|range","uga22s:Jalen Carter":"90,96,84|Run Stopper|bullrush,disrupt","uga22s:Jamel Dumas-Johnson":"79,75,80,82|Thumper|hitter","uga22s:Jamon Dumas-Johnson":"79,75,80,82|Thumper|hitter","uga22s:Javon Bullard":"80,77,85,80|Hybrid S|range","uga22s:Kamari Lassiter":"88,80,76|Press Corner|press","uga22s:Kearis Jackson":"69,68,67,69|Possession|","uga22s:Kelee Ringo":"91,75,75|Press Corner|press","uga22s:Kenny McIntosh":"78,79,79,84|Scatback|juke,catcher","uga22s:Ladd McConkey":"86,87,87,78|Slot Man|route,yac","uga22s:Malaki Starks":"90,84,90,90|Center Fielder|centerfld,range","uga22s:Marcus Rosemy-Jacksaint":"70,75,73,73|Possession|aerial","uga22s:Nazir Stackhouse":"66,75,62|Run Stopper|runwall","uga22s:Robert Beal Jr.":"64,63,68,72|Blitzer|blitzer","uga22s:Sedrick Van Pran-Granger":"85,84,87|Road Grader|grader,anchor","uga22s:Smael Mondon":"72,71,70,78|Coverage LB|zonelb","uga22s:Stetson Bennett":"78,83,85,80|Game Manager|quickrel","uga22s:Tate Ratledge":"86,89,83|Mauler|mauler,grader","uga22s:Tramel Walthour":"62,67,61|Run Stopper|runwall","uga22s:Warren McClendon":"68,67,67|Pass Protector|anchor","uga22s:Xavier Truss":"72,73,70|Road Grader|grader","usc03s:Kenechi Udeze":"85,84,79|Edge Rusher|bullrush,disrupt","usc03s:LenDale White":"77,87,74,70|Bruiser|trucker","usc03s:Matt Leinart":"82,89,91,79|Field General|pinpoint,quickrel","usc03s:Mike Williams":"80,90,81,91|Jump Ball|aerial","usc04s:Alex Holmes":"64,67,65,61|Blocking TE|leadblk","usc04s:Dallas Sartz":"67,65,66,68|Coverage LB|zonelb","usc04s:Darnell Bing":"75,85,83,78|Enforcer|enforcer","usc04s:Dwayne Jarrett":"78,88,81,88|Jump Ball|aerial","usc04s:Eric Wright":"88,70,69|Lockdown|shutdown","usc04s:Fred Matua":"74,75,71|Mauler|mauler","usc04s:Frostee Rucker":"65,68,62|Run Stopper|","usc04s:Jason Leach":"67,72,79,69|Enforcer|enforcer","usc04s:John Drake":"66,65,64|Road Grader|grader","usc04s:Justin Wyatt":"85,65,66|Ballhawk|ballhawk","usc04s:Lawrence Jackson":"73,72,70|Edge Rusher|runwall","usc04s:Lee Webb":"65,65,62,60|Workhorse|secure","usc04s:LenDale White":"79,91,76,73|Bruiser|trucker,secure","usc04s:Lofa Tatupu":"90,86,82,83|Thumper|zonelb,hitter","usc04s:Matt Grootegoed":"78,74,76,76|Blitzer|blitzer","usc04s:Matt Leinart":"84,92,94,81|Game Manager|pinpoint,quickrel","usc04s:Mike Patterson":"66,74,62|Run Stopper|runwall","usc04s:Reggie Bush":"98,80,98,92|Speedster|burst,catcher","usc04s:Ryan Kalil":"77,76,80|Pass Protector|anchor","usc04s:Sam Baker":"89,84,90|Pass Protector|anchor,grader","usc04s:Shaun Cody":"75,80,71|Run Stopper|runwall","usc04s:Steve Smith":"75,73,73,71|Slot Man|yac","usc04s:Taitusi Lutui":"74,77,68|Mauler|mauler","utah04s:Alex Smith":"83,93,94,85|Field General|pinpoint,quickrel","utah04s:Blake Burdette":"58,61,59,56|Hybrid|leadblk","utah04s:Bo Nagahi":"83,59,59|Ballhawk|ballhawk","utah04s:Chris Kemoeatu":"68,71,64|Mauler|mauler","utah04s:Corey Dodds":"58,56,57,59|Thumper|hitter","utah04s:David Dirkmaat":"61,60,60|Road Grader|grader","utah04s:Eric Weddle":"86,86,87|Ballhawk|ballhawk","utah04s:Jesse Boone":"59,58,57|Road Grader|grader","utah04s:John Madsen":"57,60,59,60|Jump Ball|","utah04s:Jonathan Fanene":"59,61,58|Edge Rusher|","utah04s:Makai Aalona":"57,56,55|Road Grader|grader","utah04s:Marques Ledbetter":"56,59,55|Run Stopper|","utah04s:Marty Johnson":"70,72,68,66|Workhorse|secure","utah04s:Morgan Scalley":"74,71,81,77|Center Fielder|centerfld","utah04s:Paris Warren":"69,73,72,69|Possession|route","utah04s:Ryan Smith":"85,62,62|Ballhawk|ballhawk","utah04s:Sione Pouha":"62,70,59|Run Stopper|runwall","utah04s:Spencer Toone":"62,59,59,61|Thumper|hitter","utah04s:Steve Fifita":"59,65,57|Run Stopper|","utah04s:Steve Savoy":"63,63,64,60|Slot Man|","utah04s:Tavo Tupola":"63,62,61|Road Grader|grader","utah04s:Tommy Hackenbruck":"64,60,62,63|Thumper|hitter","utah04s:Travis LaTendresse":"59,62,62,58|Possession|","utah08s:Bradon Godfrey":"64,66,66,64|Possession|","utah08s:Brent Casteel":"60,58,59,57|Slot Man|","utah08s:Brian Johnson":"77,82,85,80|Game Manager|pinpoint","utah08s:Brice McCain":"87,60,60|Ballhawk|ballhawk","utah08s:Caleb Schlauderaff":"60,59,59|Road Grader|grader","utah08s:Chaz Walker":"57,55,56,58|Coverage LB|zonelb","utah08s:Chris Joppru":"55,60,57,54|Blocking TE|leadblk","utah08s:Darrell Mack":"64,67,62,59|Bruiser|trucker","utah08s:Derrick Shelby":"56,58,55|Edge Rusher|","utah08s:Dustin Hensel":"57,56,55|Road Grader|grader","utah08s:Eric Weddle":"87,87,86,91|Hybrid S|range","utah08s:Freddie Brown":"59,61,60,59|Possession|","utah08s:Greg Newman":"55,57,54|Run Stopper|","utah08s:Joe Dale":"58,58,77,58|Enforcer|enforcer","utah08s:Koa Misi":"57,58,55|Edge Rusher|","utah08s:Matt Asiata":"66,78,65,67|Bruiser|trucker","utah08s:Mike Wright":"58,56,57,59|Thumper|zonelb","utah08s:Paul Kruger":"68,66,66|Edge Rusher|","utah08s:Robert Conley":"57,56,55|Road Grader|grader","utah08s:Robert Johnson":"67,64,80,66|Center Fielder|centerfld","utah08s:Sean Smith":"85,71,72|Press Corner|press","utah08s:Zane Beadles":"71,70,70|Road Grader|grader","utah08s:Zane Taylor":"57,56,55|Road Grader|grader","uva89s:Herman Moore":"84,86,80,89|Jump Ball|aerial,burner","uva89s:Shawn Moore":"62,61,63,66|Scrambler|","van12s:Andre Hal":"85,65,70|Ballhawk|ballhawk","van12s:Archibald Barnes":"57,55,56,58|Thumper|zonelb","van12s:Brian Kimbrow":"76,56,70,62|Scatback|juke","van12s:Chase Garnham":"56,54,55,57|Thumper|zonelb","van12s:Chris Boyd":"68,69,66,73|Jump Ball|","van12s:Javon Marshall":"64,64,79,64|Enforcer|enforcer","van12s:Jonathan Krause":"65,64,65,61|Slot Man|","van12s:Jordan Matthews":"78,83,81,82|Possession|route","van12s:Jordan Rodgers":"61,60,61,62|Game Manager|","van12s:Kenny Ladler":"71,66,80,70|Center Fielder|range","van12s:Kris Kentera":"55,59,57,54|Blocking TE|leadblk","van12s:Kyle Woestmann":"55,57,54|Run Stopper|","van12s:Rob Lohr":"56,59,54|Run Stopper|","van12s:Steven Clarke":"84,62,64|Ballhawk|ballhawk","van12s:Walker May":"56,58,55|Edge Rusher|","van12s:Zac Stacy":"74,82,74,69|Workhorse|secure","vt99s:Andre Davis":"80,71,71,71|Deep Threat|burner","vt99s:Anthony Lambo":"60,59,58|Road Grader|grader","vt99s:Anthony Midget":"87,69,72|Ballhawk|ballhawk","vt99s:Ben Taylor":"63,58,60,59|Thumper|hitter","vt99s:Carl Bradley":"58,63,56|Run Stopper|","vt99s:Corey Moore":"92,84,91|Edge Rusher|speedrush,disrupt","vt99s:Cory Bird":"62,66,79,63|Enforcer|enforcer","vt99s:Dave Kadela":"62,61,60|Road Grader|grader","vt99s:Derek Carter":"56,61,59,55|Blocking TE|leadblk","vt99s:Ike Charlton":"87,66,68|Ballhawk|ballhawk","vt99s:Jamel Smith":"59,57,58,60|Thumper|hitter","vt99s:Jarrett Ferguson":"65,68,63,60|Bruiser|trucker","vt99s:John Engelberger":"61,62,58|Edge Rusher|","vt99s:Josh Redding":"57,56,55|Road Grader|grader","vt99s:Keith Short":"57,56,55|Road Grader|grader","vt99s:Matt Lehr":"67,68,65|Road Grader|grader","vt99s:Michael Hawkes":"63,61,61,64|Thumper|hitter","vt99s:Michael Vick":"95,79,80,95|Scrambler|deepball,escape","vt99s:Nat Williams":"56,58,55|Edge Rusher|","vt99s:Nick Sorensen":"63,65,78,65|Enforcer|enforcer","vt99s:Ricky Hall":"64,59,59,62|Deep Threat|","vt99s:Shyrone Stith":"78,73,76,71|Workhorse|secure","wash16s:Jake Browning":"69,76,75,67|Game Manager|pinpoint","wash16s:John Ross":"91,75,78,83|Deep Threat|burner","wash16s:Myles Gaskin":"84,77,87,82|Scatback|juke,secure","wash16s:Sidney Jones":"89,79,76|Lockdown|shutdown","wash23s:Dillon Johnson":"77,83,76,74|Bruiser|trucker","wash23s:Ja'Lynn Polk":"79,82,79,80|Possession|aerial","wash23s:Michael Penix Jr.":"93,87,87,76|Gunslinger|deepball,quickrel","wash23s:Rome Odunze":"90,93,90,94|Jump Ball|aerial,burner","wf21s:A. T. Perry":"84,83,80,88|Jump Ball|burner,aerial","wf21s:A.T. Perry":"84,83,80,88|Jump Ball|burner,aerial","wf21s:Blake Whiteheart":"59,58,58,56|Hybrid|","wf21s:Christian Beal-Smith":"70,64,70,65|Scatback|juke","wf21s:Christian Turner":"63,64,62,60|Workhorse|secure","wf21s:Donavon Greene":"68,63,62,69|Deep Threat|","wf21s:Ja'Sir Taylor":"86,60,61|Ballhawk|ballhawk","wf21s:Jaquarii Roberson":"76,73,72,76|Deep Threat|burner","wf21s:Luke Masterson":"57,55,55,58|Thumper|zonelb","wf21s:Michael Jurgens":"59,58,60|Road Grader|grader","wf21s:Miles Fox":"56,58,55|Run Stopper|","wf21s:Nick Andersen":"63,60,79,62|Center Fielder|centerfld","wf21s:Rondell Bothroyd":"59,60,57|Edge Rusher|","wf21s:Ryan Smenda Jr.":"56,54,55,57|Thumper|zonelb","wf21s:Sam Hartman":"83,82,84,77|Gunslinger|quickrel","wf21s:Sean Maginn":"57,56,55|Road Grader|grader","wf21s:Taylor Morin":"67,68,69,61|Slot Man|","wf21s:Traveon Redd":"59,59,78,59|Center Fielder|centerfld","wf21s:Zach Tom":"75,72,76|Pass Protector|anchor","wf26s:Aidan Martin":"59,58,57|Road Grader|grader","wf26s:Aiden Hall":"67,65,65,68|Thumper|zonelb","wf26s:Ashaad Williams":"85,64,63|Ballhawk|ballhawk","wf26s:Buom Jock":"63,61,61,64|Coverage LB|zonelb","wf26s:Camden Hardy":"59,61,58|Edge Rusher|","wf26s:Carlos Hernandez":"89,90,88,86|Possession|yac,route","wf26s:Clinton Richard":"63,62,61|Road Grader|grader","wf26s:Davaughn Patterson":"68,68,80,68|Enforcer|enforcer","wf26s:Deuce Blades II":"86,68,67|Ballhawk|ballhawk","wf26s:Frank Cusano":"60,58,58,61|Thumper|zonelb","wf26s:Gabe Kirschke":"70,70,68|Edge Rusher|runwall","wf26s:Gio Lopez":"78,84,88,82|Field General|pinpoint,escape","wf26s:KD Daniels":"67,63,66,64|Scatback|juke","wf26s:Kam Shanks":"81,74,75,73|Slot Man|yac","wf26s:Kamrean Johnson":"65,64,64,62|Hybrid|seam","wf26s:Langston Hardy":"67,67,66|Edge Rusher|runwall","wf26s:Myles Turpin":"64,64,79,64|Center Fielder|centerfld","wf26s:Ryan Berger":"60,59,58|Road Grader|grader","wf26s:Tolu Olajide":"69,68,67|Road Grader|grader","wf26s:Ty Clark III":"69,64,67,65|Workhorse|secure","wf26s:Will Way":"61,60,59|Road Grader|grader","wf26s:Wondame Davis Jr.":"66,62,62,66|Deep Threat|","wf26s:Zach Lohavichan":"60,62,59|Run Stopper|","wis17s:Alex Hornibrook":"66,71,70,63|Game Manager|pinpoint","wis17s:Jonathan Taylor":"95,91,91,77|Workhorse|secure,burst","wis17s:T.J. Edwards":"87,82,79,78|Thumper|zonelb,hitter","wis99s:Brooks Bollinger":"62,63,67,69|Game Manager|","wis99s:Chris McIntosh":"86,85,84|Pass Protector|anchor,grader","wis99s:Ron Dayne":"80,99,76,68|Bruiser|trucker,secure","wmu16s:Corey Davis":"84,88,84,88|Jump Ball|aerial,yac","wmu16s:Jarvion Franklin":"68,77,69,64|Bruiser|trucker","wmu16s:Zach Terrell":"64,71,69,61|Game Manager|pinpoint","wvu07s:Noel Devine":"95,67,95,76|Speedster|burst,juke","wvu07s:Pat White":"67,70,75,83|Scrambler|escape","wvu07s:Steve Slaton":"94,79,93,85|Speedster|burst,juke","wvu16s:Justin Crawford":"79,74,81,73|Scatback|juke","wvu16s:Rasul Douglas":"83,78,85|Ballhawk|ballhawk","wvu16s:Skyler Howard":"69,66,68,74|Scrambler|escape"};
  function ownStats(c, p, d) { var s = PSTAT[p.team + ":" + p.n]; if (!s || !c.at) return c; var a = s.split("|"), v = a[0].split(","), ks = POS[c.pos].at;
    if (v.length === ks.length) ks.forEach(function (k, i) { c.at[k] = Math.max(35, Math.min(99, (+v[i]) + (d || 0))); });
    if (a[1] && POS[c.pos].arch.indexOf(a[1]) >= 0) c.arch = a[1];
    if (a[2] != null) c.ps = a[2]; return c; }
  function rateFit(c, seed, keep) { if (!REAL || !c || c.lg || c.my) return c; var pool = POS[c.pos].side === "st" ? (specPool().all[c.pos] || []) : buildPool()[c.pos] || [];
    var p = ratedPick(pool, c.r, rng(String(seed) + "~rate"), keep) || (keep ? ratedPick(pool, c.r, rng(String(seed) + "~rate")) : null); return p ? setRated(c, p) : realize(c, seed); }
  // Starter star: the new player picks the squad's star from three national Epic players (rated 76 to 80, any school):
  // one QB, one RB and one WR or TE. The rest of the squad fills in around him, three of them from the favorite school.
  var STAR_POS = ["QB", "RB", "WR", "TE"];
  function starterStars(seed, school) { if (!REAL) return []; var r = rng(String(seed) + "~star"), pool = buildPool(), out = [];
    var keep = function (p) { var v = rateOf(p); return v >= 76 && v <= 80; };
    [["QB"], ["RB"], ["WR", "TE"]].forEach(function (g) { var list = [].concat.apply([], g.map(function (q) { return pool[q] || []; })), p = ratedPick(list, "e", r, keep);   // receivers and tight ends in one list
      var pos = p && g.length > 1 && (pool[g[0]] || []).indexOf(p) < 0 ? g[1] : g[0];
      if (p) out.push({ pos: pos, p: p, ovr: rateOf(p), home: !!school && schoolOf(teamOf(p.team)) === school }); });
    return out; }
  // the starter squad's Common kicker and punter (also given once to players whose starter squad came without them)
  function starterKP(seed) { return REAL ? ["K", "P"].map(function (pos, j) { var kc = makeCard(seed + "k" + j, pos, "c"); return rateFit(kc, kc.id); }) : []; }
  // owned players come up more often in new packs too, but only ones whose rating fits the card's rarity
  function favorRated(c, prefer) { if (!c || c.lg || c.my) return c; var r = rng(c.id + "~own"); if (r() >= P_OWN) return c;
    var p = ratedPick(prefer.filter(function (q) { return q.pos === c.pos; }), c.r, r); return p ? setRated(c, p) : c; }
  // Put a real player's name on a card (stats untouched). Same card id → same player, everywhere.
  function realize(c, seed) {
    if (!c) return c;
    if (c.my) {   // Mythics: always their real name, number and team colors
      var M = mythicOf(c.my); if (!M) return c; var MT = teamOf(M.team);
      c.n = M.name; c.num = M.num; c.tm = M.team; if (MT) { c.home = MT.n; c.look = { skin: M.sk != null ? M.sk : (c.look ? c.look.skin : 0), kit: MT.kit, hair: c.look ? c.look.hair : 0 }; }
      return c;
    }
    if (!REAL) return c;
    if (c.lg) return CONVERT_LEGENDS ? convertLegend(c) : legendRealize(c);   // named Legends: real name, number and team colors
    var pool = POS[c.pos].side === "st" ? (specPool().all[c.pos] || []) : buildPool()[c.pos] || [];
    if (!pool.length) return c;
    var p = pool[Math.floor(rng(String(seed) + "~real")() * pool.length)], T = teamOf(p.team);
    c.n = p.n; c.num = p.num; c.home = T ? T.n : ""; c.tm = p.team; if (p.arch && POS[c.pos].arch.indexOf(p.arch) >= 0) c.arch = p.arch;
    if (T) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 };
    return c;
  }
  function legendRealize(c) {
    var L = legendOf(c.lg); if (!L || !L.name) return c; var LT = teamOf(L.team);
    c.n = L.name; c.num = L.num; c.tm = L.team; if (LT) { c.home = LT.n; c.look = { skin: L.sk != null ? L.sk : (c.look ? c.look.skin : 0), kit: LT.kit, hair: c.look ? c.look.hair : 0 }; }
    return c;
  }
  // Undo realize() on a stored card that remembers its made-up identity.
  // Owned players come up more often (30% of non-Legend cards, same position). Names only, never stats.
  var P_OWN = 0.25;
  function putPlayer(c, p) { var T = teamOf(p.team); c.n = p.n; c.num = p.num; c.home = T ? T.n : ""; c.tm = p.team; if (p.arch && POS[c.pos].arch.indexOf(p.arch) >= 0) c.arch = p.arch;
    if (T) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 }; return c; }
  function preferOf(cards) { buildPool(); var out = [], seen = {}; (cards || []).forEach(function (c) { if (!c || c.lg || c.my || !c.tm || !c.n) return; var k = c.tm + "|" + c.n + "|" + c.pos; if (seen[k]) return;
      var L = (TEAMPOOL[c.tm] || {})[c.pos] || []; for (var i = 0; i < L.length; i++) if (L[i].n === c.n) { seen[k] = 1; out.push(L[i]); break; } }); return out; }
  function favor(c, prefer) { if (!c || c.lg || c.my) return c; var r = rng(c.id + "~own"); if (r() >= P_OWN) return c;
    var L = prefer.filter(function (p) { return p.pos === c.pos; }); if (!L.length) return c; return putPlayer(c, L[Math.floor(r() * L.length)]); }
  // A player from a team you just beat: mostly that team's starters, rarely its Mythic.
  // v = the game's version: before MYTHIC_V the rare pick is the team's named Legend (only to recognise older drops).
  var DROPS_PER_DAY = 1e9;
  function teamDrop(cpuId, seed, v) { buildPool(); var r = rng(seed + "~drop"), roll = r(), AS = teamOf(cpuId), my = v >= MYTHIC_V;
    if (AS && AS.as) { var tq = CPU[AS.as.from + Math.floor(r() * (AS.as.to - AS.as.from + 1))].id;
      if (my) { if (roll < MY_ALLSTAR) { var Ms0 = mythicsOf(tq); if (Ms0.length) return mythicCard(Ms0[Math.floor(r() * Ms0.length)], seed + "M"); } }
      else if (roll < 0.10) { var Ls = LEGENDS.filter(function (L) { return L.team === tq; }); if (Ls.length) { var lc0 = legendCard(Ls[Math.floor(r() * Ls.length)], seed + "L"); return REAL ? legendRealize(lc0) : lc0; } }
      cpuId = tq; roll = 1; }
    if (my) { if (roll < MY_DROP) { var Ms = mythicsOf(cpuId); if (Ms.length) return mythicCard(Ms[Math.floor(r() * Ms.length)], seed + "M"); } }
    else if (roll < 0.015) { for (var li = 0; li < LEGENDS.length; li++) if (LEGENDS[li].team === cpuId) { var lc = legendCard(LEGENDS[li], seed + "L"); return REAL ? legendRealize(lc) : lc; } }
    var all = []; var tp = TEAMPOOL[cpuId] || {}; Object.keys(tp).forEach(function (pos) { all = all.concat(tp[pos]); }); if (!all.length) return null;
    var p = all[Math.floor(r() * all.length)], q = r(), rar = q < 0.88 ? "c" : q < 0.985 ? "r" : "e";
    if (v >= RATE_V) {   // v25: the rarity picks one of the team's players rated for it (the next rarity up, then down, if none)
      var tries = rar === "c" ? ["c", "r", "e"] : rar === "r" ? ["r", "c", "e"] : ["e", "r", "c"], fit = null;
      for (var ti = 0; ti < tries.length && !fit; ti++) fit = ratedPick(all, tries[ti], r);
      if (fit) return setRated(makeCard(seed + "d", fit.pos, bandOf(rateOf(fit))), fit); }
    return putPlayer(makeCard(seed + "d", p.pos, rar), p); }
  // three players to choose from after a win (the first is the one older pages gave)
  function teamDrops(cpuId, seed, v) { var out = [], seen = {}, sfx = ["", "~b", "~c", "~d", "~e", "~f", "~g", "~h"];
    for (var i = 0; i < sfx.length && out.length < 3; i++) { var c = teamDrop(cpuId, seed + sfx[i], v); if (!c) continue; var k = c.tm + "|" + c.n; if (seen[k]) continue; seen[k] = 1; out.push(c); }
    return out; }
  function unrealize(c) { if (!c || !c.was) return c; var w = c.was; c.n = w.n; c.num = w.num; c.home = w.home; c.arch = w.arch; c.look = w.look; delete c.tm; delete c.was; return c; }

  // ── CPU opponents: classic teams (real starters' names when REAL is on) ──
  var CPU = [
    // 100 team-seasons. kit = uniform colors (carried over by school where the school was on the old list).
    // roster: same format as ROSTERS below; merged with any older ROSTERS entry for the same season.
    { id: "rut76s", n: "1976 Rutgers", short: "RUT '76", ovr: 60, style: "defense", kit: 0, blurb: "11-0 and suffocating up front", roster: "QB:Bret Kosup/Game Manager;RB:Mark Lassiter/Workhorse;DL:Nate Toran/Run Stopper,Dino Mangiero/Power Rusher;LB:Jim Hughes/Thumper" },
    { id: "navy63s", n: "1963 Navy", short: "NAVY '63", ovr: 63, style: "option", kit: 0, blurb: "Staubach runs the show", roster: "QB:Roger Staubach/Scrambler;RB:Pat Donnelly/Workhorse,John Sai" },
    { id: "van12s", n: "2012 Vanderbilt", short: "VAN '12", ovr: 64, style: "balanced", kit: 0, blurb: "Matthews and Stacy pace a 9-win surge", roster: "QB:Jordan Rodgers#11/Game Manager;RB:Zac Stacy#2/Workhorse,Brian Kimbrow/Scatback;WR:Jordan Matthews/Possession,Chris Boyd/Deep Threat,Jonathan Krause;TE:Kris Kentera;DL:Rob Lohr,Walker May#90,Kyle Woestmann;LB:Archibald Barnes#15,Chase Garnham;CB:Andre Hal,Steven Clarke;S:Kenny Ladler,Javon Marshall#31" },
    { id: "bc84s", n: "1984 Boston College", short: "BC '84", ovr: 64, style: "air", kit: 0, blurb: "Flutie magic in Chestnut Hill", roster: "QB:Doug Flutie#22/Gunslinger;WR:Gerard Phelan#20/Deep Threat" },
    { id: "nw95s", n: "1995 Northwestern", short: "NW '95", ovr: 65, style: "defense", kit: 0, blurb: "Rose Bowl run on grit and defense", roster: "QB:Steve Schnur;RB:Darnell Autry/Workhorse;LB:Pat Fitzgerald/Thumper" },
    { id: "uva89s", n: "1989 Virginia", short: "UVA '89", ovr: 65, style: "balanced", kit: 0, blurb: "Shawn and Herman Moore light up the ACC", roster: "QB:Shawn Moore;WR:Herman Moore/Deep Threat" },
    { id: "lou16s", n: "2016 Louisville", short: "LOU '16", ovr: 66, style: "dual", kit: 0, blurb: "Lamar Jackson's Heisman showcase", roster: "QB:Lamar Jackson#8/Scrambler;RB:Brandon Radcliff#23;WR:James Quick#17;CB:Jaire Alexander#10/Lockdown" },
    { id: "ncst17s", n: "2017 NC State", short: "NCST '17", ovr: 66, style: "defense", kit: 0, blurb: "Chubb leads a relentless front", roster: "QB:Ryan Finley#15;RB:Nyheim Hines#7;WR:Kelvin Harmon#3;DL:Bradley Chubb#9/Edge Rusher,B.J. Hill#98" },
    { id: "iowa15s", n: "2015 Iowa", short: "IOWA '15", ovr: 66, style: "defense", kit: 0, blurb: "12-0 regular season, classic physicality", roster: "QB:C.J. Beathard;RB:Jordan Canzeri;TE:George Kittle/Hybrid;LB:Josey Jewell;CB:Desmond King/Ballhawk" },
    { id: "kan07s", n: "2007 Kansas", short: "KU '07", ovr: 67, style: "spread", kit: 0, blurb: "Orange Bowl magic, Talib on D", roster: "QB:Todd Reesing#5;RB:Brandon McAnderson;WR:Dezmon Briscoe#80;CB:Aqib Talib/Lockdown" },
    { id: "ariz08s", n: "2008 Arizona", short: "ARIZ '08", ovr: 67, style: "balanced", kit: 0, blurb: "Gronk powers a desert breakout", roster: "QB:Willie Tuitama;RB:Nic Grigsby#5;WR:Mike Thomas#10;TE:Rob Gronkowski#48/Receiving TE" },
    { id: "miz07s", n: "2007 Missouri", short: "MIZ '07", ovr: 68, style: "spread", kit: 0, blurb: "Daniel and Maclin rewrite the record book", roster: "QB:Chase Daniel#10;WR:Jeremy Maclin#9/Slot Man,Danario Alexander#81" },
    { id: "isu20s", n: "2020 Iowa State", short: "ISU '20", ovr: 68, style: "power", kit: 0, blurb: "Breece Hall and Fiesta Bowl toughness", roster: "QB:Brock Purdy#15;RB:Breece Hall#28/Workhorse;TE:Charlie Kolar#88;LB:Mike Rose#23" },
    { id: "army18s", n: "2018 Army", short: "ARMY '18", ovr: 68, style: "option", kit: 0, blurb: "11-2 clock-control juggernaut", roster: "QB:Kelvin Hopkins#8/Scrambler;RB:Darnell Woolfolk#33;RB:Connor Slomka#25" },
    { id: "wmu16s", n: "2016 Western Michigan", short: "WMU '16", ovr: 69, style: "balanced", kit: 0, blurb: "Row the Boat to an unbeaten MAC title", roster: "QB:Zach Terrell#11;RB:Jarvion Franklin#31;WR:Corey Davis#84/Jump Ball" },
    { id: "ucla24s", n: "2024 UCLA", short: "UCLA '24", ovr: 69, style: "defense", kit: 0, blurb: "Hard-nosed front in Pasadena", roster: "QB:Ethan Garbers#4;LB:Carson Schwesinger#49,Femi Oladejo#2" },
    { id: "wf21s", n: "2021 Wake Forest", short: "WF '21", ovr: 70, style: "air", kit: 5, blurb: "Slow-mesh magic, Atlantic champs", roster: "QB:Sam Hartman#10;WR:A.T. Perry#9/Deep Threat,Jaquarii Roberson#5" },
    { id: "msst14s", n: "2014 Mississippi State", short: "MSST '14", ovr: 70, style: "dual", kit: 0, blurb: "Dak leads the Bulldogs to No. 1", roster: "QB:Dak Prescott#15/Scrambler;RB:Josh Robinson#13;LB:Benardrick McKinney#50" },
    { id: "tul22s", n: "2022 Tulane", short: "TUL '22", ovr: 70, style: "balanced", kit: 0, blurb: "Cotton Bowl stunner on the Bayou", roster: "QB:Michael Pratt#7;RB:Tyjae Spears#22/Scatback" },
    { id: "ark11s", n: "2011 Arkansas", short: "ARK '11", ovr: 71, style: "air", kit: 0, blurb: "11-2 air attack in the SEC West", roster: "QB:Tyler Wilson;WR:Jarius Wright,Greg Childs" },
    { id: "sdsu92s", n: "1992 San Diego State", short: "SDSU '92", ovr: 71, style: "power", kit: 0, blurb: "Marshall Faulk runs wild on the mesa", roster: "QB:David Lowery;RB:Marshall Faulk/Speedster;WR:Darnay Scott" },
    { id: "byu90s", n: "1990 BYU", short: "BYU '90", ovr: 71, style: "air", kit: 7, blurb: "Ty Detmer wins the Heisman", roster: "QB:Ty Detmer#14/Gunslinger;WR:Matt Bellini#8,Chris Jefferies" },
    { id: "utah08s", n: "2008 Utah", short: "UTAH '08", ovr: 72, style: "balanced", kit: 24, blurb: "Perfect season, Sugar Bowl stunner", roster: "QB:Brian Johnson#3;RB:Matt Asiata#4;S:Eric Weddle" },
    { id: "asu24s", n: "2024 Arizona State", short: "ASU '24", ovr: 72, style: "power", kit: 0, blurb: "Skattebo carries the Big 12 champs", roster: "QB:Sam Leavitt#10;RB:Cam Skattebo#4/Bruiser;WR:Jordyn Tyson#0" },
    { id: "fres13s", n: "2013 Fresno State", short: "FRES '13", ovr: 72, style: "air", kit: 0, blurb: "Carr to Adams lights up the valley", roster: "QB:Derek Carr#4/Gunslinger;WR:Davante Adams#15/Jump Ball" },
    { id: "wvu07s", n: "2007 West Virginia", short: "WVU '07", ovr: 73, style: "spread", kit: 0, blurb: "Pat White and Steve Slaton warp speed", roster: "QB:Pat White#5/Scrambler;RB:Steve Slaton#10/Speedster;RB:Noel Devine" },
    { id: "bay13s", n: "2013 Baylor", short: "BAY '13", ovr: 73, style: "spread", kit: 0, blurb: "Track-meet offense in Waco", roster: "QB:Bryce Petty#14;RB:Lache Seastrunk#25;WR:Antwan Goodley#5;S:Ahmad Dixon#6" },
    { id: "ecu91s", n: "1991 East Carolina", short: "ECU '91", ovr: 74, style: "air", kit: 0, blurb: "11-1 Peach Bowl fireworks", roster: "QB:Jeff Blake/Gunslinger;RB:Junior Smith;DL:Robert Jones" },
    { id: "tcu22s", n: "2022 TCU", short: "TCU '22", ovr: 74, style: "air", kit: 23, blurb: "Cardiac Frogs, comeback kings", roster: "QB:Max Duggan#15;RB:Kendre Miller#33;WR:Quentin Johnston#1/Jump Ball" },
    { id: "ttu08s", n: "2008 Texas Tech", short: "TTU '08", ovr: 74, style: "air", kit: 0, blurb: "Air raid peak, Crabtree magic", roster: "QB:Graham Harrell/Gunslinger;WR:Michael Crabtree/Jump Ball,Brandon Carter" },
    { id: "tamu12s", n: "2012 Texas A&M", short: "TAMU '12", ovr: 75, style: "dual", kit: 0, blurb: "Johnny Football takes over the SEC", roster: "QB:Johnny Manziel#2/Scrambler;WR:Mike Evans#13/Jump Ball;OL:Luke Joeckel#76" },
    { id: "okst11s", n: "2011 Oklahoma State", short: "OKST '11", ovr: 75, style: "air", kit: 25, blurb: "Point-a-minute air show", roster: "QB:Brandon Weeden#3;RB:Joseph Randle#1;WR:Justin Blackmon#81/Jump Ball" },
    { id: "pitt76s", n: "1976 Pittsburgh", short: "PITT '76", ovr: 75, style: "power", kit: 0, blurb: "Tony Dorsett carries Pitt to a title", roster: "QB:Matt Cavanaugh;RB:Tony Dorsett/Workhorse;DL:Al Romano" },
    { id: "pur00s", n: "2000 Purdue", short: "PUR '00", ovr: 76, style: "air", kit: 0, blurb: "Drew Brees slings to the Rose Bowl", roster: "QB:Drew Brees/Gunslinger;WR:Vinny Sutherland,John Standeford" },
    { id: "wis99s", n: "1999 Wisconsin", short: "WIS '99", ovr: 76, style: "power", kit: 0, blurb: "Ron Dayne steamrolls the Big Ten", roster: "QB:Brooks Bollinger;RB:Ron Dayne/Bruiser;OL:Chris McIntosh" },
    { id: "hou11s", n: "2011 Houston", short: "HOU '11", ovr: 76, style: "air", kit: 0, blurb: "Case Keenum breaks every passing mark", roster: "QB:Case Keenum#7/Gunslinger;WR:Patrick Edwards#83,Tyron Carrier#35" },
    { id: "wf26s", n: "2026 Wake Forest", short: "WF '26", ovr: 76, style: "balanced", kit: 5, blurb: "12-1 ACC champs with edge", roster: "QB:Gio Lopez#3/Field General;RB:KD Daniels#1/Workhorse,Ty Clark III#4;WR:Carlos Hernandez#8/Possession,Kam Shanks#5/Slot Man,Wondame Davis Jr.#7;TE:Kamrean Johnson#12;OL:Tolu Olajide#55,Clinton Richard#65,Will Way#70,Ryan Berger#64,Aidan Martin#72;DL:Gabe Kirschke#10,Langston Hardy#11,Zach Lohavichan#94,Camden Hardy#9;LB:Aiden Hall#21,Buom Jock#7,Frank Cusano#43;CB:Deuce Blades II#2,Ashaad Williams#13;S:Davaughn Patterson#5,Myles Turpin#22" },
    { id: "ksu03s", n: "2003 Kansas State", short: "KSU '03", ovr: 77, style: "power", kit: 0, blurb: "Darren Sproles stuns the Big 12", roster: "QB:Ell Roberson;RB:Darren Sproles/Scatback;LB:Josh Buhl" },
    { id: "vt99s", n: "1999 Virginia Tech", short: "VT '99", ovr: 77, style: "defense", kit: 6, blurb: "Speed QB, swarming defense", roster: "QB:Michael Vick#7/Scrambler;DL:Corey Moore#56/Edge Rusher;CB:Anthony Midget#9" },
    { id: "niu12s", n: "2012 Northern Illinois", short: "NIU '12", ovr: 77, style: "dual", kit: 0, blurb: "Jordan Lynch powers an Orange Bowl bid", roster: "QB:Jordan Lynch#6/Scrambler;WR:Martel Moore#1;S:Jimmie Ward#15" },
    { id: "bay14s", n: "2014 Baylor", short: "BAY '14", ovr: 77, style: "spread", kit: 0, blurb: "Back-to-back Big 12 firepower", roster: "QB:Bryce Petty;WR:Corey Coleman,KD Cannon" },
    { id: "ole24s", n: "2024 Ole Miss", short: "MISS '24", ovr: 78, style: "spread", kit: 0, blurb: "Dart and a loaded defensive front", roster: "QB:Jaxson Dart#2;RB:Henry Parrish Jr.#21;WR:Tre Harris#9;DL:Walter Nolen#2" },
    { id: "cin21s", n: "2021 Cincinnati", short: "CIN '21", ovr: 78, style: "defense", kit: 0, blurb: "Undefeated CFP trailblazers", roster: "QB:Desmond Ridder#9;RB:Jerome Ford#24;WR:Alec Pierce#12;CB:Sauce Gardner#1/Lockdown" },
    { id: "mrsh97s", n: "1997 Marshall", short: "MRSH '97", ovr: 78, style: "air", kit: 0, blurb: "Randy Moss and Chad Pennington show", roster: "QB:Chad Pennington;WR:Randy Moss/Deep Threat;RB:Doug Chapman" },
    { id: "gt90s", n: "1990 Georgia Tech", short: "GT '90", ovr: 79, style: "option", kit: 10, blurb: "Triple option, old-school grit", roster: "QB:Shawn Jones;RB:William Bell;DL:Marco Coleman" },
    { id: "wash16s", n: "2016 Washington", short: "UW '16", ovr: 79, style: "balanced", kit: 27, blurb: "Pac-12 champs back in the playoff", roster: "QB:Jake Browning#3;RB:Myles Gaskin#9;WR:John Ross#1;CB:Sidney Jones#26" },
    { id: "col90s", n: "1990 Colorado", short: "COL '90", ovr: 79, style: "option", kit: 0, blurb: "Option speed and a national title", roster: "QB:Darian Hagan#3;RB:Eric Bieniemy#1;DL:Alfred Williams#94" },
    { id: "utah04s", n: "2004 Utah", short: "UTAH '04", ovr: 79, style: "spread", kit: 24, blurb: "The original BCS buster", roster: "QB:Alex Smith#11;WR:Paris Warren#5;CB:Eric Weddle#32" },
    { id: "boi06s", n: "2006 Boise State", short: "BSU '06", ovr: 80, style: "spread", kit: 12, blurb: "Trick plays on the blue turf", roster: "QB:Jared Zabransky#5;RB:Ian Johnson#41;WR:Legedu Naanee#4" },
    { id: "ucf17s", n: "2017 UCF", short: "UCF '17", ovr: 80, style: "spread", kit: 5, blurb: "Undefeated and unafraid", roster: "QB:McKenzie Milton#10;WR:Tre'Quan Smith#4;LB:Shaquem Griffin#18" },
    { id: "psu94s", n: "1994 Penn State", short: "PSU '94", ovr: 80, style: "balanced", kit: 13, blurb: "An offense nobody could stop", roster: "QB:Kerry Collins;RB:Ki-Jana Carter;WR:Bobby Engram" },
    { id: "ore14s", n: "2014 Oregon", short: "ORE '14", ovr: 80, style: "spread", kit: 2, blurb: "Warp-speed spread", roster: "QB:Marcus Mariota#8;RB:Royce Freeman#21;WR:Devon Allen#5" },
    { id: "sc11s", n: "2011 South Carolina", short: "SC '11", ovr: 80, style: "defense", kit: 0, blurb: "Clowney, Lattimore, and a nasty front", roster: "QB:Connor Shaw#14;RB:Marcus Lattimore#21/Workhorse;DL:Jadeveon Clowney#7/Edge Rusher,Melvin Ingram#6;CB:Stephon Gilmore#5" },
    { id: "md05s", n: "2005 Maryland", short: "MD '05", ovr: 80, style: "balanced", kit: 0, blurb: "Vernon Davis stretches the seam", roster: "QB:Sam Hollenbach#14;TE:Vernon Davis#18/Receiving TE;LB:D'Qwell Jackson#52" },
    { id: "mich16s", n: "2016 Michigan", short: "MICH '16", ovr: 81, style: "defense", kit: 11, blurb: "Jabrill Peppers everywhere on D", roster: "QB:Wilton Speight#3;TE:Jake Butt#88;DL:Taco Charlton#33,Rashan Gary#3;S:Jabrill Peppers#5/Hybrid S" },
    { id: "tcu10s", n: "2010 TCU", short: "TCU '10", ovr: 81, style: "defense", kit: 23, blurb: "13-0 Rose Bowl champions", roster: "QB:Andy Dalton#14;WR:Jeremy Kerley#85;DL:Jerry Hughes" },
    { id: "fla96s", n: "1996 Florida", short: "FLA '96", ovr: 81, style: "air", kit: 16, blurb: "Fun 'n' Gun, four wideouts deep", roster: "QB:Danny Wuerffel#7;WR:Ike Hilliard#19,Reidel Anthony#15,Jacquez Green#5" },
    { id: "usc03s", n: "2003 USC", short: "USC '03", ovr: 82, style: "balanced", kit: 15, blurb: "AP champs loaded on both sides", roster: "QB:Matt Leinart#11;RB:LenDale White#21;WR:Mike Williams/Jump Ball;DL:Kenechi Udeze" },
    { id: "byu24s", n: "2024 BYU", short: "BYU '24", ovr: 82, style: "defense", kit: 7, blurb: "Physical defense and clutch wins", roster: "QB:Jake Retzlaff#12;RB:LJ Martin#27;LB:Isaiah Glasker#16" },
    { id: "ten98s", n: "1998 Tennessee", short: "TENN '98", ovr: 82, style: "defense", kit: 14, blurb: "Big-play receivers, nasty defense", roster: "QB:Tee Martin#17;RB:Travis Henry#20;WR:Peerless Price#37;LB:Al Wilson#27" },
    { id: "wvu16s", n: "2016 West Virginia", short: "WVU '16", ovr: 82, style: "spread", kit: 0, blurb: "High-tempo Big 12 contenders", roster: "QB:Skyler Howard#3;RB:Justin Crawford#25;CB:Rasul Douglas#13" },
    { id: "usc04s", n: "2004 USC", short: "USC '04", ovr: 83, style: "balanced", kit: 15, blurb: "Stars at every skill spot", roster: "QB:Matt Leinart#11;RB:Reggie Bush#5/Speedster,LenDale White#21;WR:Dwayne Jarrett#8" },
    { id: "msu13s", n: "2013 Michigan State", short: "MSU '13", ovr: 83, style: "defense", kit: 26, blurb: "No Fly Zone wins the Rose Bowl", roster: "QB:Connor Cook#18;RB:Jeremy Langford#33;CB:Darqueze Dennard#31/Lockdown,Trae Waynes#15" },
    { id: "lou06s", n: "2006 Louisville", short: "LOU '06", ovr: 83, style: "air", kit: 0, blurb: "Brohm directs an Orange Bowl win", roster: "QB:Brian Brohm;RB:Michael Bush;WR:Harry Douglas#85" },
    { id: "ou17s", n: "2017 Oklahoma", short: "OU '17", ovr: 84, style: "air", kit: 19, blurb: "Baker Mayfield efficiency machine", roster: "QB:Baker Mayfield#6;RB:Rodney Anderson#24;WR:Marquise Brown#5;OL:Orlando Brown#78" },
    { id: "mia87s", n: "1987 Miami", short: "MIA '87", ovr: 84, style: "defense", kit: 9, blurb: "Unbeaten Hurricane swagger", roster: "QB:Steve Walsh#4;WR:Michael Irvin#47;S:Bennie Blades#36" },
    { id: "stan10s", n: "2010 Stanford", short: "STAN '10", ovr: 84, style: "power", kit: 0, blurb: "Luck and Sherman bully the Pac-10", roster: "QB:Andrew Luck#12;RB:Stepfan Taylor#33;TE:Zach Ertz#86;CB:Richard Sherman" },
    { id: "aub13s", n: "2013 Auburn", short: "AUB '13", ovr: 84, style: "power", kit: 1, blurb: "Miracle makers on the Plains", roster: "QB:Nick Marshall#14;RB:Tre Mason#21;DL:Dee Ford#30" },
    { id: "nd12s", n: "2012 Notre Dame", short: "ND '12", ovr: 84, style: "defense", kit: 21, blurb: "Undefeated on the back of its defense", roster: "QB:Everett Golson;TE:Tyler Eifert;LB:Manti Te'o" },
    { id: "lsu07s", n: "2007 LSU", short: "LSU '07", ovr: 85, style: "defense", kit: 4, blurb: "Dorsey wrecks every snap", roster: "QB:Matt Flynn#15;RB:Jacob Hester#18;DL:Glenn Dorsey#72/Run Stopper,Tyson Jackson#93" },
    { id: "fsu14s", n: "2014 Florida State", short: "FSU '14", ovr: 85, style: "balanced", kit: 6, blurb: "Unbeaten regular season, comeback kings", roster: "QB:Jameis Winston#5;RB:Dalvin Cook#4;WR:Rashad Greene#80" },
    { id: "mich22s", n: "2022 Michigan", short: "MICH '22", ovr: 85, style: "power", kit: 11, blurb: "Ground-and-pound Big Ten champs", roster: "QB:J.J. McCarthy#9;RB:Blake Corum#2;CB:Will Johnson#2" },
    { id: "uga18s", n: "2018 Georgia", short: "UGA '18", ovr: 85, style: "power", kit: 22, blurb: "Heavy run game and fast secondary", roster: "QB:Jake Fromm#11;RB:D'Andre Swift#7;CB:Deandre Baker#18" },
    { id: "boi10s", n: "2010 Boise State", short: "BSU '10", ovr: 86, style: "air", kit: 12, blurb: "Kellen Moore's precision machine", roster: "QB:Kellen Moore#11;WR:Titus Young#1,Austin Pettis#2" },
    { id: "wash23s", n: "2023 Washington", short: "UW '23", ovr: 86, style: "air", kit: 27, blurb: "Penix and Odunze air it out", roster: "QB:Michael Penix Jr.#9;RB:Dillon Johnson#7;WR:Rome Odunze#1,Ja'Lynn Polk#2" },
    { id: "clem13s", n: "2013 Clemson", short: "CLEM '13", ovr: 86, style: "air", kit: 18, blurb: "Boyd to Watkins Orange Bowl shootout", roster: "QB:Tajh Boyd#10;WR:Sammy Watkins#2;DL:Vic Beasley#3" },
    { id: "neb01s", n: "2001 Nebraska", short: "NEB '01", ovr: 87, style: "option", kit: 0, blurb: "Crouch wins the Heisman on the ground", roster: "QB:Eric Crouch#7/Scrambler;RB:Dahrran Diedrick#30;DL:Keyuo Craver#3" },
    { id: "fla08s", n: "2008 Florida", short: "FLA '08", ovr: 87, style: "dual", kit: 16, blurb: "Jump-pass QB, track-star weapons", roster: "QB:Tim Tebow#15/Scrambler;WR:Percy Harvin#1;LB:Brandon Spikes#51;CB:Joe Haden#5" },
    { id: "clem18s", n: "2018 Clemson", short: "CLEM '18", ovr: 87, style: "air", kit: 18, blurb: "15-0 and a freshman phenom", roster: "QB:Trevor Lawrence#16;RB:Travis Etienne#9;DL:Christian Wilkins#42,Clelin Ferrell#99" },
    { id: "osu02s", n: "2002 Ohio State", short: "OSU '02", ovr: 88, style: "defense", kit: 20, blurb: "Win ugly, win every week", roster: "QB:Craig Krenzel;RB:Maurice Clarett;DL:Will Smith;S:Mike Doss" },
    { id: "nd88s", n: "1988 Notre Dame", short: "ND '88", ovr: 88, style: "balanced", kit: 21, blurb: "Tony Rice leads a 12-0 title run", roster: "QB:Tony Rice;WR:Raghib Ismail;RB:Anthony Johnson" },
    { id: "bama15s", n: "2015 Alabama", short: "BAMA '15", ovr: 88, style: "power", kit: 17, blurb: "Derrick Henry bulldozes to the title", roster: "QB:Jake Coker#14;RB:Derrick Henry#2/Bruiser;WR:Calvin Ridley#3;DL:Jonathan Allen#93,A'Shawn Robinson#86" },
    { id: "fsu93s", n: "1993 Florida State", short: "FSU '93", ovr: 89, style: "dual", kit: 6, blurb: "Fast-break offense, Brooks on D", roster: "QB:Charlie Ward;RB:Warrick Dunn;LB:Derrick Brooks" },
    { id: "uga22s", n: "2022 Georgia", short: "UGA '22", ovr: 89, style: "balanced", kit: 22, blurb: "Back-to-back, beat everyone", roster: "QB:Stetson Bennett#13;TE:Brock Bowers#19;DL:Jalen Carter#88;LB:Jamel Dumas-Johnson#10" },
    { id: "neb83s", n: "1983 Nebraska", short: "NEB '83", ovr: 89, style: "power", kit: 0, blurb: "Scoring Explosion led by Rozier", roster: "QB:Turner Gill#12;RB:Mike Rozier#30;WR:Irving Fryar#27;OL:Dean Steinkuhler#71" },
    { id: "wis17s", n: "2017 Wisconsin", short: "WIS '17", ovr: 89, style: "defense", kit: 0, blurb: "Jonathan Taylor and a stingy defense", roster: "QB:Alex Hornibrook;RB:Jonathan Taylor;LB:T.J. Edwards" },
    { id: "lsu19s", n: "2019 LSU", short: "LSU '19", ovr: 90, style: "air", kit: 4, blurb: "Unstoppable air attack", roster: "QB:Joe Burrow#9;RB:Clyde Edwards-Helaire#22;WR:Ja'Marr Chase#1,Justin Jefferson#2;LB:Patrick Queen#8;CB:Derek Stingley Jr.#24" },
    { id: "tex24s", n: "2024 Texas", short: "TEX '24", ovr: 90, style: "balanced", kit: 3, blurb: "Loaded trenches on a CFP run", roster: "QB:Quinn Ewers#3;OL:Kelvin Banks Jr.#78;LB:Anthony Hill#0;CB:Jahdae Barron#7" },
    { id: "osu19s", n: "2019 Ohio State", short: "OSU '19", ovr: 90, style: "balanced", kit: 20, blurb: "Chase Young lives in the backfield", roster: "QB:Justin Fields#1;RB:J.K. Dobbins#2;WR:Chris Olave;DL:Chase Young#2/Edge Rusher;CB:Jeff Okudah#1" },
    { id: "aub10s", n: "2010 Auburn", short: "AUB '10", ovr: 90, style: "spread", kit: 1, blurb: "Spread run with a bulldozer QB", roster: "QB:Cam Newton#2/Scrambler;RB:Michael Dyer#5;DL:Nick Fairley#90" },
    { id: "tex05s", n: "2005 Texas", short: "TEX '05", ovr: 90, style: "dual", kit: 3, blurb: "The QB can beat you two ways", roster: "QB:Vince Young#10/Scrambler;WR:Limas Sweed#4;S:Michael Huff#7" },
    { id: "bama20s", n: "2020 Alabama", short: "BAMA '20", ovr: 90, style: "air", kit: 17, blurb: "Maybe the best offense ever", roster: "QB:Mac Jones;RB:Najee Harris#22;WR:DeVonta Smith,Jaylen Waddle#17;CB:Patrick Surtain II#2" },
    { id: "psu24s", n: "2024 Penn State", short: "PSU '24", ovr: 91, style: "balanced", kit: 13, blurb: "Tyler Warren and Abdul Carter lead", roster: "QB:Drew Allar#15;TE:Tyler Warren#44;DL:Abdul Carter#11/Edge Rusher" },
    { id: "mia01s", n: "2001 Miami", short: "MIA '01", ovr: 91, style: "balanced", kit: 9, blurb: "Future pros everywhere", roster: "QB:Ken Dorsey#11;RB:Clinton Portis#28;WR:Andre Johnson#5;OL:Bryant McKinnie#78;LB:Jonathan Vilma#51;S:Ed Reed#20,Sean Taylor#26" },
    { id: "ind25s", n: "2025 Indiana", short: "IND '25", ovr: 91, style: "balanced", kit: 0, blurb: "16-0 national champions", roster: "QB:Fernando Mendoza;WR:Elijah Sarratt" },
    { id: "ou00s", n: "2000 Oklahoma", short: "OU '00", ovr: 91, style: "air", kit: 19, blurb: "Air raid meets a hitting defense", roster: "QB:Josh Heupel#14;RB:Quentin Griffin#22;S:Roy Williams#38" },
    { id: "neb94s", n: "1994 Nebraska", short: "NEB '94", ovr: 91, style: "power", kit: 0, blurb: "Frazier and Wistrom dominate", roster: "QB:Tommie Frazier#15;DL:Grant Wistrom#85" },
    { id: "osu14s", n: "2014 Ohio State", short: "OSU '14", ovr: 91, style: "power", kit: 20, blurb: "Third-string QB, first-place finish", roster: "QB:Cardale Jones#12;RB:Ezekiel Elliott#15;WR:Michael Thomas#3;DL:Joey Bosa#97" },
    { id: "fsu13s", n: "2013 Florida State", short: "FSU '13", ovr: 91, style: "balanced", kit: 6, blurb: "Loaded on both sides", roster: "QB:Jameis Winston#5;WR:Kelvin Benjamin#1;CB:Jalen Ramsey,Lamarcus Joyner#20" },
    { id: "lsu11s", n: "2011 LSU", short: "LSU '11", ovr: 91, style: "defense", kit: 4, blurb: "Honey Badger and a dominant D", roster: "QB:Jordan Jefferson#9;RB:Spencer Ware#11;CB:Morris Claiborne#17;S:Tyrann Mathieu#7" }
  ];
  CPU.sort(function (a, b) { return a.ovr - b.ovr; });   // the ladder climbs from easiest to hardest
  // Older team ids (from before the 100-team list) → the team that stands in for them now: the same season
  // where it's still on the list (gt90 → gt90s), otherwise the same school's nearest season. Keeps owned cards,
  // Legends and saved squads pointing at a real team.
  var RETIRED = {};
  (function () {
    var OLD = "gt90:1990:Georgia_Tech wf06:2006:Wake_Forest boi06:2006:Boise_State byu84:1984:BYU psu94:1994:Penn_State neb95:1995:Nebraska ten98:1998:Tennessee mich97:1997:Michigan vt99:1999:Virginia_Tech ore14:2014:Oregon mia01:2001:Miami usc04:2004:USC tex05:2005:Texas fla08:2008:Florida aub10:2010:Auburn bama11:2011:Alabama fsu13:2013:Florida_State clem16:2016:Clemson lsu19:2019:LSU ind25:2025:Indiana tcu22:2022:TCU nd12:2012:Notre_Dame fla96:1996:Florida osu02:2002:Ohio_State ou00:2000:Oklahoma fsu93:1993:Florida_State uga21:2021:Georgia mich23:2023:Michigan bama20:2020:Alabama osu24:2024:Ohio_State ucf17:2017:UCF utah08:2008:Utah okst11:2011:Oklahoma_State msu15:2015:Michigan_State aub04:2004:Auburn tex09:2009:Texas lsu07:2007:LSU bama09:2009:Alabama ou18:2018:Oklahoma osu19:2019:Ohio_State wf21:2021:Wake_Forest utah04:2004:Utah wash91:1991:Washington fla06:2006:Florida fsu23:2023:Florida_State uga17:2017:Georgia osu14:2014:Ohio_State bama16:2016:Alabama clem18:2018:Clemson uga22:2022:Georgia".split(" ");
    function direct(id) { for (var i = 0; i < CPU.length; i++) if (CPU[i].id === id) return CPU[i]; return null; }
    OLD.forEach(function (s) { var a = s.split(":"), id = a[0], yr = +a[1], school = a[2].replace(/_/g, " ");
      if (direct(id)) return;
      if (direct(id + "s")) { RETIRED[id] = id + "s"; return; }
      var best = null, gap = 1e9;
      CPU.forEach(function (T) { if (schoolOf(T) !== school) return; var g = Math.abs(+T.n.slice(0, 4) - yr); if (g < gap) { gap = g; best = T; } });
      if (best) RETIRED[id] = best.id; });
    // rosters: the new list's roster first, then any older roster of the very same season (no repeats by name)
    CPU.forEach(function (T) { if (!T.roster) return; var base = T.id.replace(/s$/, ""), prev = base !== T.id && RETIRED[base] === T.id ? ROSTERS[base] : null;
      var seen = {}, groups = [];
      [T.roster, prev || ""].forEach(function (str) { if (!str) return; str.split(";").forEach(function (grp) { var a = grp.split(":"); if (a.length < 2) return;
        var keep = a[1].split(",").filter(function (s) { var nm = s.split(/[#\/]/)[0].trim(); if (!nm || seen[nm]) return false; seen[nm] = 1; return true; });
        if (keep.length) groups.push(a[0] + ":" + keep.join(",")); }); });
      ROSTERS[T.id] = groups.join(";"); if (prev) delete ROSTERS[base]; });
    LEGENDS.forEach(function (L) { if (RETIRED[L.team]) L.team = RETIRED[L.team]; });
  })();
  // All-Star games: after every 10 weeks, the best players of those 10 teams on one roster. A bonus game with a bigger reward
  // (the ladder itself doesn't wait for it). They sit after the ladder teams so no ladder index ever moves.
  var LADDER_N = CPU.length, ALLSTARS = [];
  ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"].slice(0, Math.floor(LADDER_N / 10)).forEach(function (rn, k) { var a = k * 10, b = Math.min(LADDER_N, a + 10) - 1, top = 0; for (var q = a; q <= b; q++) top = Math.max(top, CPU[q].ovr);
    var T = { id: "as" + (k + 1), n: "All-Stars " + rn, short: "ALL-STAR " + rn, ovr: Math.min(97, top + 4), style: "balanced", kit: 28, blurb: "The best of weeks " + (a + 1) + "–" + (b + 1), as: { k: k + 1, from: a, to: b, gate: b } };
    CPU.push(T); ALLSTARS.push(T); });
  var STYLE_LEAN = { option: { run: 7, pass: -7 }, air: { pass: 7, run: -5 }, power: { run: 6, runD: 3 }, defense: { cov: 5, rush: 4, runD: 4 },
                     balanced: {}, dual: { run: 4, pass: 3 }, spread: { run: 5, pass: 2 } };
  function cardAt(seed, pos, ovr) {
    var rar = ovr >= 86 ? "l" : ovr >= 74 ? "e" : ovr >= 66 ? "r" : "c", c = makeCard(seed, pos, rar), r = rng(seed + "o");
    var target = Math.max(45, Math.min(97, ovr + between(r, -4, 4))), d = target - c.ovr;
    c.ovr = target; for (var k in c.at) c.at[k] = Math.max(35, Math.min(99, c.at[k] + d));
    return c;
  }
  // v = the game's version: from MYTHIC_V a team starts its Mythic (if it has one); before, its named Legend.
  function cpuTeam(i, v) {
    var T = CPU[i]; if (!T) return null;
    if (T.as) return allStarTeam(T, v);
    var my = v >= MYTHIC_V;
    var off = SLOTS.off.map(function (p, j) { return cardAt("cpu~" + T.id + "~o" + j, p, T.ovr); });
    var def = SLOTS.def.map(function (p, j) { return cardAt("cpu~" + T.id + "~d" + j, p, T.ovr); });
    if (my) MYTHICS.forEach(function (M) { if (M.team !== T.id) return; var side = POS[M.pos].side === "off" ? off : def, slots = SLOTS[POS[M.pos].side], j = -1;
      for (var q = 0; q < slots.length; q++) if (slots[q] === M.pos && !(side[q] && side[q].my)) { j = q; break; } if (j < 0) return;
      var c = mythicCard(M, "cpu~" + T.id + "~" + M.k), d = Math.min(97, T.ovr + 6) - c.ovr;   // scaled to the team, like the Legends were
      c.ovr += d; for (var k in c.at) c.at[k] = Math.max(35, Math.min(99, c.at[k] + d)); side[j] = c; });
    else LEGENDS.forEach(function (L) { if (L.team !== T.id) return; var side = POS[L.pos].side === "off" ? off : def, slots = SLOTS[POS[L.pos].side];
      var j = slots.indexOf(L.pos); if (j < 0) return; var c = legendCard(L, "cpu~" + T.id + "~" + L.k), d = Math.min(97, T.ovr + 6) - c.ovr;
      c.ovr += d; for (var k in c.at) c.at[k] = Math.max(35, Math.min(99, c.at[k] + d)); side[j] = c; });
    if (REAL) { buildPool(); var TP = TEAMPOOL[T.id] || {}, used = {}; if (my) mythicsOf(T.id).forEach(function (M) { used[M.name] = 1; });
      [[off, SLOTS.off], [def, SLOTS.def]].forEach(function (pr) { pr[0].forEach(function (c, j) { if (!c || c.lg || c.my) return;
        var pos = pr[1][j], alt = { CB: "S", S: "CB", DL: "LB", LB: "DL", WR: "TE", TE: "WR" }[pos], list = (TP[pos] || []).concat(alt ? TP[alt] || [] : []);
        var side = pr[1] === SLOTS.off ? ["QB", "RB", "WR", "TE", "OL"] : ["DL", "LB", "CB", "S"];
        list = list.concat.apply(list, side.map(function (sp) { return TP[sp] || []; }));
        for (var q = 0; q < list.length; q++) { if (used[list[q].n]) continue; used[list[q].n] = 1; c.n = list[q].n; c.num = list[q].num; c.home = T.n; c.tm = T.id; if (list[q].arch && POS[pos].arch.indexOf(list[q].arch) >= 0) c.arch = list[q].arch; break; } }); }); }
    off.concat(def).forEach(function (c) { if (c) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 }; if (c && !c.tm && !c.lg && !c.my) c.home = T.n; });   // everyone wears the team's uniform; depth players with no real name carry the team line, not a hometown
    var R = teamRatings(off, def), L = STYLE_LEAN[T.style] || {};
    for (var k in L) R[k] = Math.max(30, Math.min(99, R[k] + L[k]));
    var st = SLOTS.st.map(function (p, j) { var c = cardAt("cpu~" + T.id + "~k" + j, p, T.ovr), sp = REAL ? (specPool().team[T.id] || {})[p] : null;
      if (sp && sp.length) putPlayer(c, sp[0]); else c.home = T.n;
      c.look = { skin: c.look.skin, kit: T.kit, hair: c.look.hair }; return c; });
    var out = { id: T.id, n: T.n, short: T.short, style: T.style, kit: T.kit, blurb: T.blurb, off: off, def: def, st: st, R: R };
    if (my) out.mv = true;
    return out;
  }

  // ── plays ──
  var OFF_PLAYS = {
    inside: { n: "Inside Run", kind: "run",  mean: 5,   sd: 3.5,  icon: "↑" },
    outside:{ n: "Outside Run",kind: "run",  mean: 5.5, sd: 6.5,  icon: "↗" },
    slant:  { n: "Slant",      kind: "pass", comp: .72, mean: 9.5, sd: 5,  icon: "⤴" },
    screen: { n: "Screen",     kind: "pass", comp: .80, mean: 6.5, sd: 7.5,  icon: "↩" },
    pa:     { n: "Play-Action",kind: "pass", comp: .58, mean: 16, sd: 8,  icon: "⇢" },
    deep:   { n: "Deep Bomb",  kind: "pass", comp: .38, mean: 34, sd: 12, icon: "⇑" }
  };
  var DEF_PLAYS = { blitz: { n: "Blitz", icon: "»" }, man: { n: "Man", icon: "⊕" }, zone: { n: "Zone", icon: "▦" }, stuff: { n: "Run Stuff", icon: "▬" } };
  // + helps the offense, − helps the defense
  var MATCH = {
    inside:  { blitz: 0,  man: 1,  zone: 1,  stuff: -3 },
    outside: { blitz: 1.5,man: 0,  zone: 1,  stuff: -2 },
    slant:   { blitz: 1.5,man: -1, zone: 1,  stuff: 1 },
    screen:  { blitz: 2.5,man: 0,  zone: -.5,stuff: 0 },
    pa:      { blitz: -1, man: 0,  zone: -1, stuff: 2.5 },
    deep:    { blitz: 1,  man: .5, zone: -2.5,stuff: 1.5 }
  };
  function gauss(r) { return (r() + r() + r() + r() - 2) * 1.7320508; }   // ~normal, plain arithmetic only

  // A new game. me / cpu: { n, kit, off:[7], def:[7] } (R is worked out here)
  // v 19 = v 18 with smarter, less predictable CPU play calling, clock management and defensive looks (see SMART PLAY CALLING).
  // v 18 = v 17 with ladder teams starting their Mythic instead of a named Legend (see MYTHICS). A team built
  //        for an older version is rebuilt here, so a replay only needs the right v.
  // v 17 = v 16 plus play styles on both teams' players (see PLAY STYLES).
  // v 16 = v 15 plus your squad's chemistry boost (see CHEMISTRY).
  // v 3 = timed game: four 2-minute quarters, a running clock, timeouts, kickoff returns, kick meter.
  // Older saved games (v 2 and before) replay with the old 4-drives-each rules.
  var QLEN = 150, RUNOFF = 6;
  function newGame(seed, me, cpu, v) {
    var g = { seed: String(seed), plays: 0, log: [], calls: [], score: { me: 0, cpu: 0 }, drive: 0, drives: 8, ot: 0,
      teams: { me: me, cpu: cpu }, R: { me: me.R || teamRatings(me.off, me.def), cpu: cpu.R || teamRatings(cpu.off, cpu.def) },
      pos: "me", yd: 25, down: 1, togo: 10, over: false, need4th: false, st: {} };
    if (v >= 3) { g.v = v >= RATE_V ? RATE_V : v >= KICK_V ? KICK_V : v >= LINK_V ? LINK_V : v >= FIRE_V ? FIRE_V : v >= PURSUIT_V ? PURSUIT_V : v >= PASS_V ? PASS_V : v >= AI_V ? AI_V : v >= 18 ? 18 : v >= 17 ? 17 : v >= 16 ? 16 : v >= 15 ? 15 : v >= 14 ? 14 : v >= 13 ? 13 : v >= 12 ? 12 : v >= 11 ? 11 : v >= 10 ? 10 : v >= 9 ? 9 : v >= 8 ? 8 : v >= 7 ? 7 : v >= 6 ? 6 : v >= 5 ? 5 : v >= 4 ? 4 : 3; g.q = 1; g.clk = QLEN; g.to = { me: 2, cpu: 2 }; g.drives = 9999; g.runoff = 0; g.needKR = true; g.yd = 0; }
    if (g.v >= MYTHIC_V && cpu && !cpu.mv && cpu.id) { for (var ci = 0; ci < CPU.length; ci++) if (CPU[ci].id === cpu.id) break;   // v18: their Mythic, not a named Legend
      if (ci < CPU.length) { var T2 = cpuTeam(ci, g.v); cpu = Object.assign({}, cpu, { off: T2.off, def: T2.def, R: T2.R, mv: true }); g.teams.cpu = cpu; g.R.cpu = cpu.R; } }
    if (g.v >= CHEM_V) { g.chem = g.v >= LINK_V ? chemLinks(me.off, me.def) : chemistry(me.off, me.def); g.R.me = chemRatings(g.R.me, g.chem); }   // v16: your squad's chemistry (v23: link chemistry)
    if (g.v >= PS_V) g.ps = { me: psSim((me.off || []).concat(me.def || [])), cpu: PS_CPU ? psSim((cpu.off || []).concat(cpu.def || [])) : {} };   // v17: play styles
    if (g.v >= KICK_V) g.kk = { me: kickers(me.st, WALKON), cpu: kickers(cpu.st, 70) };   // v24: kickers and punters
    return g;
  }
  // v24: the kicker and punter for one side. An empty spot is a walk-on rated `base`.
  var WALKON = 58;
  function kickers(st, base) {
    var K = st && st[0] && st[0].pos === "K" ? st[0] : null, P = st && st[1] && st[1].pos === "P" ? st[1] : null;
    return { K: K ? { leg: A(K, "leg"), acc: A(K, "acc"), n: K.n } : { leg: base, acc: base, n: "" },
             P: P ? { leg: A(P, "leg"), hang: A(P, "hang"), n: P.n } : { leg: base, hang: base, n: "" } };
  }
  function lastName(n) { return n ? String(n).split(" ").slice(-1)[0] : ""; }
  // how close to the middle the kick meter must stop (0..100) for a kick of `dist` yards. From v24 the kicker's leg sets
  // his comfortable range (longer kicks get harder fast) and his accuracy widens or narrows the target.
  function kickNeed(g, side, dist) {
    if (!g || !(g.v >= KICK_V) || !g.kk) return fgNeed(dist);
    var K = g.kk[side].K, range = 45 + (K.leg - 50) * .35;
    return clamp(Math.round(fgNeed(dist) - (K.acc - 60) * .3 + Math.max(0, dist - range) * 2), 25, 99);
  }
  function other(s) { return s === "me" ? "cpu" : "me"; }
  function yl(y) { return y < 50 ? "own " + y : y === 50 ? "50" : "opp " + (100 - y); }
  function kickoff(g) {   // the team now on offense receives a kickoff
    g.needKR = false;
    if (g.pos === "me") { g.needKR = true; g.yd = 0; }
    else { var r = rng(g.seed + "~ko" + g.plays + "~" + g.drive); g.yd = 18 + Math.floor(r() * 15);
      if (g.v >= KICK_V && g.kk) g.yd = clamp(g.yd - Math.round((g.kk.me.K.leg - WALKON) * .2), 8, 35); }   // v24: a big leg pins them deeper
  }
  function spend(g, s) { if (!(g.v >= 3) || g.ot || g.over) return; g.clk -= s; if (g.clk <= 0) { g.clk = 0; g.qEnd = true; } }
  // end of a quarter / half / game, once the play that ran the clock out is over
  function periodCheck(g) {
    if (!(g.v >= 3) || g.ot || g.over || !g.qEnd || g.needPAT) return null;   // a try after a touchdown is played even with no time left
    g.qEnd = false; g.runoff = 0;
    if (g.q === 1 || g.q === 3) { g.q++; g.clk = QLEN; return "q"; }
    if (g.q === 2) { g.q = 3; g.clk = QLEN; g.to = { me: 2, cpu: 2 }; g.drive++; g.pos = "cpu"; g.down = 1; g.need4th = false; kickoff(g); g.togo = Math.min(10, 100 - g.yd); return "half"; }
    if (g.score.me !== g.score.cpu) { g.over = true; return "end"; }
    g.ot = 1; g.drive++; g.drives = g.drive + 2; g.pos = "me"; g.yd = 25; g.down = 1; g.togo = 10; g.need4th = false; g.needKR = false; return "ot";
  }
  // a pending run-off after your play: let it run, or burn a timeout ("Stop Clock")
  function settle(g, useTO) {
    if (!g.runoff) return null;
    if (useTO && g.to && g.to.me > 0) { g.to.me--; g.runoff = 0; return "to"; }
    var s = g.runoff; g.runoff = 0; spend(g, s); return periodCheck(g);
  }
  function fin(g, play) { var pc = periodCheck(g); if (pc) { play.period = pc; if (pc !== "q") delete play.cpu4th; } return play; }
  function stat(g, c, k, n) { if (!g.st || !c || !c.id) return; var s = g.st[c.id] = g.st[c.id] || {}; s[k] = (s[k] || 0) + n; }
  // Touchdowns. v8: 6 points, then a try — you choose: kick the extra point (kick meter) or go for 2 (a live play from the 3).
  // The CPU kicks its own (makes about 94%). Older games: 7 points flat.
  function touchdown(g, side, play) {
    if (!(g.v >= 8)) { g.score[side] += 7; endDrive(g, "ko"); return fin(g, play); }
    g.score[side] += 6;
    if (side === "me") { g.needPAT = true; g.runoff = 0; return play; }
    var r = rng(g.seed + "~cpat" + g.plays + "~" + g.drive), ok = r() < (g.v >= KICK_V && g.kk ? clamp(.86 + (g.kk.cpu.K.acc - 55) * .0035, .8, .99) : .94), cd = g.score.cpu - g.score.me;
    if (g.v >= AI_V && g.q === 4 && !g.ot && [-10, -5, -2, 1, 5].indexOf(cd) >= 0) {   // v19: the 2-point chart, late
      ok = r() < clamp(.45 + ((g.R.cpu.ovrO || 70) - (g.R.me.ovrD || 70)) / 100, .3, .6); if (ok) g.score.cpu += 2; play.pat = ok ? "2good" : "2miss";
    } else { if (ok) g.score.cpu += 1; play.pat = ok ? "good" : "miss"; }
    endDrive(g, "ko"); return fin(g, play);
  }
  function pat(g, choice) {   // "1<acc>" = extra point kick
    if (!g.needPAT) return null; var acc = +String(choice).slice(1) || 50, ok = acc >= kickNeed(g, "me", 20);
    g.needPAT = false; g.pat2 = false; g.plays++; g.calls.push("x1"); if (ok) g.score.me += 1;
    var out = { res: ok ? "xp" : "xpmiss", side: "me", acc: acc, text: ok ? "Extra point is GOOD" : "Extra point is NO GOOD" };
    g.log.push(out); endDrive(g, "ko"); return fin(g, out);
  }
  function patSetup2(g) { if (!g.needPAT) return; g.pat2 = true; g.yd = 97; g.down = 1; g.togo = 3; }
  function patApply(g, st) {   // the 2-point play: good only if it reaches the end zone
    var ok = st.res === "td"; g.needPAT = false; g.pat2 = false; g.plays++; g.calls.push("x2"); if (ok) g.score.me += 2;
    var out = { res: ok ? "2pt" : "2ptmiss", side: "me", text: ok ? "Two-point try is GOOD" : "Two-point try FAILS" };
    g.log.push(out); endDrive(g, "ko"); return fin(g, out);
  }
  function endDrive(g, next) {
    g.drive++; g.pos = other(g.pos); g.down = 1; g.togo = 10; g.need4th = false; g.runoff = 0;
    if (g.v >= 3 && !g.ot) {
      if (next === "ko") kickoff(g); else { g.needKR = false; g.yd = clamp(Math.round(next == null ? 25 : next), 1, 99); }
      g.togo = Math.min(10, 100 - g.yd); return;
    }
    g.yd = 25;
    if (g.drive >= g.drives) {
      if (g.score.me !== g.score.cpu || g.ot >= 3) g.over = true;
      else { g.ot++; g.drives += 2; }     // overtime: one more drive each
    }
  }
  // ── SMART PLAY CALLING (game version 19, AI_V) ──
  // Both sides call plays like a coordinator: down, distance, field position, clock and score; a read of what the
  // other side keeps doing and what has been working; a team "personality"; and a dislike of repeating itself,
  // so no two drives look alike. Better-rated teams read the game better (AI_IQ); weaker ones call more at random.
  // Also from v19: the CPU manages the clock (hurry-up, timeouts, milking a lead, kneel-downs), kicks a field goal on
  // any down at the end of a half, makes smarter 4th-down and 2-point choices, and its live defense mixes in more
  // looks and disguises its alignment every snap. Games before v19 keep the old rules and replay exactly.
  var AI_V = 19;
  var AI_IQ = [55, 40, .3];        // read quality = (rating - 55) / 40, kept between .3 and 1
  var AI_REPEAT = .5;              // weight kept by the call a side made last snap (and again if it made it twice)
  var AI_MILK = 12, AI_HURRY = 2;  // CPU run-off after an in-bounds play: protecting a late lead / hurrying when behind
  function aiIQ(ovr) { return clamp((ovr - AI_IQ[0]) / AI_IQ[1], AI_IQ[2], 1); }
  function aiPlays(g, offTeam, n) { var out = []; for (var i = (g.log || []).length - 1; i >= 0 && out.length < n; i--) { var p = g.log[i]; if (p && p.side === offTeam && (p.kind === "run" || p.kind === "pass")) out.push(p); } return out; }
  // how often the human's offense runs here: the page hands out plays by situation (its situation() / rollPlay())
  function aiSitRun(g) { var late = (g.q === 2 || g.q === 4) && g.clk <= 120, behind = g.score.me <= g.score.cpu;
    if (g.pat2) return .45; if (g.yd >= 97) return .55; if (late && behind) return .12 * .3 + .1; if (g.yd >= 85) return .4; if (g.togo <= 2) return .65;
    if (g.down >= 3 && g.togo >= 8) return .1; if (g.down === 2 && g.togo >= 8) return .25; if (g.yd <= 8) return .5; return .35; }
  function aiPersona(id, keys) { var r = rng("persona~" + id), o = {}; keys.forEach(function (k) { o[k] = (r() - .5) * 1.2; }); return o; }
  function aiOffWeights(g) {   // the CPU offense's wishes before any randomness (also what a defense tries to read)
    var T = g.teams.cpu, st = T.style || "balanced", lead = g.score.cpu - g.score.me, late = g.q === 4 && g.clk <= 150 && !g.ot;
    var w = { inside: 3, outside: 2.4, slant: 3, screen: 1.6, pa: 1.8, deep: 1.4 }, P = aiPersona((T.id || "cpu") + "~o", Object.keys(w));
    for (var pk in P) w[pk] += P[pk];
    if (st === "option" || st === "power") { w.inside += 2.5; w.outside += 2.5; w.pa += 1; w.deep -= .5; }
    if (st === "air") { w.slant += 1.5; w.deep += 1.5; w.pa += 1; w.inside -= 1.2; }
    if (st === "spread" || st === "dual") { w.outside += 1.5; w.screen += 1; w.slant += .5; }
    if (g.down >= 2 && g.togo >= 8) { w.deep += 1.6; w.pa += 1; w.slant += .8; w.screen += .6; w.inside -= 1.5; w.outside -= .8; }
    if (g.down >= 3 && g.togo >= 5) { w.inside -= 1.5; w.outside -= .5; w.screen += .5; }
    if (g.togo <= 2) { w.inside += 3; w.outside += .5; w.slant += 1; w.deep -= .8; w.screen -= .5; if (g.down <= 2) { w.pa += 1; w.deep += .6; } }   // short: run it, or take a shot
    if (g.down === 1 && g.togo >= 10) w.pa += .4;
    if (g.yd >= 80) { w.deep -= .8; w.slant += .8; w.pa += .4; }                       // red zone: the field shrinks
    if (g.yd >= 95) { w.inside += 2; w.slant += .5; w.pa += .5; w.deep -= 1; w.screen -= .5; }
    if (g.yd <= 10) { w.deep -= .8; w.pa -= .5; w.screen -= .5; w.inside += 1.5; }      // backed up: no risks
    if (late && lead > 0) { w.inside += 3; w.outside += 2; w.deep -= 1; w.pa -= .5; w.slant -= .5; }   // milk the clock
    if ((g.q === 2 && g.clk <= 50) || (late && lead <= 0)) { w.slant += 2; w.deep += 1.5; w.pa += .3; w.inside -= 2; w.outside -= 1; }   // two-minute drill
    if (g.q >= 3 && lead <= -9) { w.deep += .8; w.slant += .8; w.inside -= .8; }
    return w;
  }
  function aiPick(w, r) { var tot = 0, k; for (k in w) { w[k] = Math.max(.15, w[k]); tot += w[k]; } var xx = r() * tot; for (k in w) { xx -= w[k]; if (xx <= 0) return k; } return Object.keys(w)[0]; }
  function aiCall(g, side, r) {
    var offTeam = g.pos, defTeam = other(offTeam), k, w;
    if (side === "off") {   // the CPU's offense (the human plays his own offense live)
      w = aiOffWeights(g);
      var dv = aiPlays(g, "cpu", 6).filter(function (p) { return p.def; }), n = dv.length || 1, f = {};
      dv.forEach(function (p) { f[p.def] = (f[p.def] || 0) + 1 / n; });
      if (f.stuff) { w.pa += 2 * f.stuff; w.deep += f.stuff; w.inside -= 2 * f.stuff; }      // they sell out on the run: throw over it
      if (f.blitz) { w.screen += 2 * f.blitz; w.slant += f.blitz; w.deep -= f.blitz; }      // pressure: get it out quick
      if (f.zone) { w.inside += 1.5 * f.zone; w.outside += f.zone; w.deep -= f.zone; }       // soft shell: run at it
      if (f.man) { w.inside += 1.5 * f.man; w.deep += .5 * f.man; w.slant -= .5 * f.man; }
      var mine = aiPlays(g, "cpu", 30), all = 0, by = {};
      mine.forEach(function (p) { all += p.yards || 0; var b = by[p.off] = by[p.off] || [0, 0]; b[0]++; b[1] += p.yards || 0; });
      all = mine.length ? all / mine.length : 5;
      for (k in by) if (by[k][0] >= 2 && w[k] != null) w[k] *= clamp(1 + (by[k][1] / by[k][0] - all) / 10, .7, 1.35);   // lean on what works
      if (mine[0] && w[mine[0].off] != null) { w[mine[0].off] *= AI_REPEAT; if (mine[1] && mine[1].off === mine[0].off) w[mine[0].off] *= AI_REPEAT; }
      if (mine.length >= 3 && mine[0].kind === mine[1].kind && mine[1].kind === mine[2].kind) for (k in w) if (OFF_PLAYS[k].kind !== mine[0].kind) w[k] *= 1.25;
      var iq = .5 + .5 * aiIQ((g.R.cpu || {}).ovrO || 70), mean = 0; for (k in w) mean += Math.max(.15, w[k]) / 6;
      for (k in w) w[k] = Math.max(.15, w[k]) * iq + mean * (1 - iq);
      return aiPick(w, r);
    }
    // defense, for whichever team is defending (the CPU against you, or your auto defense against the CPU's drive)
    var T = g.teams[defTeam] || {}, style = defTeam === "cpu" ? T.style || "balanced" : "balanced", lead = g.score[defTeam] - g.score[offTeam], late = (g.q === 2 || g.q === 4) && g.clk <= 120 && !g.ot;
    w = { blitz: 1.5, man: 3, zone: 3.3, stuff: 1.5 };
    var P = aiPersona((T.id || defTeam) + "~d", Object.keys(w)); for (k in P) w[k] += P[k] * .8;
    if (style === "defense") { w.blitz += 1.5; w.man += .5; }
    var pRun;   // how likely a run is here, as this defense reads it
    if (offTeam === "me") pRun = aiSitRun(g);
    else { var ow = aiOffWeights(g), rw = ow.inside + ow.outside, tw = 0; for (k in ow) tw += Math.max(.15, ow[k]); pRun = .7 * rw / tw + .3 * .42; }
    w.stuff += (pRun - .38) * 7; w.zone += (.38 - pRun) * 3; w.man += (.38 - pRun) * 2;
    if (g.down === 3 && g.togo >= 3 && g.togo <= 7) w.blitz += 1;                    // 3rd & medium: bring pressure
    if (g.down >= 3 && g.togo >= 10) { w.zone += 1.5; w.blitz -= .8; }                  // 3rd & long: keep it in front
    if (g.yd >= 85) { w.man += .8; w.stuff += .5; w.zone -= .5; }                       // red zone: tighter
    if (g.yd >= 97) { w.stuff += 1; w.blitz += .5; }
    if (late && lead > 0 && lead <= 8) { w.zone += 2; w.blitz -= 1; }                   // protect the lead: nothing deep
    if (late && lead < 0) { w.blitz += 1; w.stuff += .8; }                             // behind late: force the issue
    var seen = aiPlays(g, offTeam, 8), runY = [0, 0], passY = [0, 0], big = 0, mineD = {}, allY = 0;
    seen.forEach(function (p) { var b = p.kind === "run" ? runY : passY; b[0]++; b[1] += p.yards || 0; if (p.kind === "pass" && (p.yards || 0) >= 15) big++; allY += p.yards || 0;
      if (p.def) { var m = mineD[p.def] = mineD[p.def] || [0, 0]; m[0]++; m[1] += p.yards || 0; } });
    var why = null;
    if (runY[0] >= 2 && runY[1] / runY[0] >= 6) { w.stuff += 1.5 + (runY[1] / runY[0] - 6) * .2; why = "KEYING ON THE RUN"; }
    if (big >= 2 || (passY[0] >= 3 && passY[1] / passY[0] >= 9)) { w.zone += 1.5; w.man += .5; w.blitz -= .4; why = "PLAYING THE PASS"; }
    if (seen.length >= 3 && runY[0] === 0) { w.stuff -= 1; w.blitz += .5; why = why || "PINNING THEIR EARS BACK"; }
    if (seen.length) { allY /= seen.length; for (k in mineD) if (mineD[k][0] >= 2 && w[k] != null) w[k] *= clamp(1 + (allY - mineD[k][1] / mineD[k][0]) / 12, .7, 1.3); }   // keep what's working
    var last = seen.filter(function (p) { return p.def; });
    if (last[0] && w[last[0].def] != null) { w[last[0].def] *= AI_REPEAT; if (last[1] && last[1].def === last[0].def) w[last[0].def] *= AI_REPEAT; }
    var iq2 = .5 + .5 * aiIQ((g.R[defTeam] || {}).ovrD || 70), mean2 = 0; for (k in w) mean2 += Math.max(.15, w[k]) / 4;
    for (k in w) w[k] = Math.max(.15, w[k]) * iq2 + mean2 * (1 - iq2);
    var pick = aiPick(w, r);
    if (defTeam === "cpu") g.dread = why && (why === "KEYING ON THE RUN" ? pick === "stuff" : why === "PLAYING THE PASS" ? pick === "zone" || pick === "man" : pick === "blitz") ? why : null;   // the page can show it
    return pick;
  }
  // CPU picks a call for its side, by style and situation
  function cpuCall(g, side, r) {
    if (g.v >= AI_V) return aiCall(g, side, r);
    var T = g.teams.cpu, st = T.style || "balanced", w;
    if (side === "off") {
      w = { inside: 3, outside: 2, slant: 3, screen: 1.5, pa: 1.5, deep: 1 };
      if (st === "option" || st === "power") { w.inside += 3; w.outside += 3; w.pa += 1; w.deep -= .5; }
      if (st === "air") { w.slant += 2; w.deep += 2; w.pa += 1; w.inside -= 1.5; }
      if (st === "spread" || st === "dual") { w.outside += 2; w.screen += 1; }
      if (g.togo >= 8) { w.deep += 1.5; w.pa += 1; w.inside -= 1; }
      if (g.togo <= 2) { w.inside += 3; w.deep -= .5; }
      if (g.v >= 10 && (g.q === 2 || g.q === 4) && g.clk <= 120 && g.score.cpu <= g.score.me) { w.deep += 1.5; w.slant += 1; w.inside -= 2; w.outside -= 1; }   // two-minute drill
    } else {
      w = { blitz: 2, man: 3, zone: 3, stuff: 2 };
      if (st === "defense") w.blitz += 2;
      if (g.togo <= 2) w.stuff += 3;
      if (g.togo >= 8) { w.zone += 2; w.stuff -= 1; }
      if (g.v >= 10) {   // situational defense
        if (g.yd >= 90) { w.stuff += 1; w.man += .5; }                                     // red zone: tighter
        if (g.yd >= 97) { w.stuff += 1.5; }                                                // goal line
        if (g.down === 3 && g.togo >= 3 && g.togo <= 7) { w.blitz += 1.5; }                // 3rd & medium: bring pressure
        if (g.down >= 3 && g.togo >= 10) { w.zone += 2; w.blitz -= 1; }                    // 3rd & long: sit back
        if ((g.q === 2 || g.q === 4) && g.clk <= 120 && g.score.cpu > g.score.me) { w.zone += 3; w.blitz -= 1.5; w.stuff -= 1; }   // protect the lead
      }
      if (g.v >= 15) {   // player tendency & short-yardage reactions
        if (g.down >= 3 && g.togo <= 1) { w.stuff += 3; w.zone -= 1; }
        var recent = [];
        for (var li = (g.log || []).length - 1; li >= 0 && recent.length < 4; li--) {
          var lp = g.log[li];
          if (lp && lp.side === "me" && (lp.kind === "run" || lp.kind === "pass")) recent.push(lp);
        }
        if (recent.length >= 2) {
          var runs = 0, passes = 0, deeps = 0;
          recent.forEach(function (lp) {
            if (lp.kind === "run") runs++;
            else { passes++; if (lp.off === "deep" || lp.off === "post" || lp.off === "verts" || lp.off === "seams") deeps++; }
          });
          if (runs >= 3 || (recent[0].kind === "run" && recent[1].kind === "run")) { w.stuff += 2.5; w.zone -= 0.5; }
          if (passes >= 3) { w.zone += 2; w.man += 1; w.stuff -= 1; }
          if (deeps >= 1) { w.zone += 1.5; w.blitz -= 0.5; }
          if (recent[0].off === recent[1].off) {   // anti-spam counter
            var lastOff = recent[0].off;
            if (lastOff === "inside" || lastOff === "outside" || lastOff === "power" || lastOff === "counter" || lastOff === "sweepL") w.stuff += 2.5;
            else if (lastOff === "slant" || lastOff === "mesh" || lastOff === "drags") w.man += 2;
            else if (lastOff === "deep" || lastOff === "post" || lastOff === "verts" || lastOff === "pa") w.zone += 2;
            else if (lastOff === "screen" || lastOff === "bubble") w.blitz -= 1;
          }
          if (recent[0].def === "blitz" && (recent[0].off === "screen" || recent[0].off === "slant") && recent[0].yards >= 6) w.blitz -= 1.5;
        }
      }
    }
    var tot = 0, k; for (k in w) { w[k] = Math.max(.2, w[k]); tot += w[k]; }
    var xx = r() * tot; for (k in w) { xx -= w[k]; if (xx <= 0) return k; } return Object.keys(w)[0];
  }
  // Run one snap. myCall = the human's call for whichever side they're on.
  // Returns the play: { off, def, kind, yards, res: gain|inc|sack|int|fum|td|safety, text }
  function runPlay(g, myCall) {
    if (g.over || g.need4th) return null;
    var r = rng(g.seed + "~" + g.plays), offSide = g.pos, defSide = other(offSide);
    var offCall = offSide === "me" ? myCall : cpuCall(g, "off", r);
    var defCall = defSide === "me" ? myCall : cpuCall(g, "def", r);
    if (!OFF_PLAYS[offCall] || !DEF_PLAYS[defCall]) return null;
    g.calls.push(myCall); g.plays++;
    var P = OFF_PLAYS[offCall], RO = g.R[offSide], RD = g.R[defSide], m = MATCH[offCall][defCall];
    var play = { off: offCall, def: defCall, side: offSide, kind: P.kind, from: g.yd, down: g.down, togo: g.togo, yards: 0, res: "gain" };
    var PO = g.ps ? g.ps[offSide] : {}, PD = g.ps ? g.ps[defSide] : {}, Q = function (o, k) { return o[k] || 0; };   // v17 play styles (all 0 before)
    if (P.kind === "run") {
      var d = (RO.run - RD.runD) / 13 + m, ry = Q(PO, "runYds") + Q(PO, offCall === "inside" ? "inRun" : "outRun") - Q(PD, "runDn");
      if (r() < (.015 - d * .002) * (1 - Math.min(.8, Q(PO, "fumDn"))) + Q(PD, "fumUp")) { play.res = "fum"; }
      else play.yards = Math.round(P.mean + d * 1.5 + ry + gauss(r) * P.sd + (r() < .04 + Math.max(0, d) * .01 + Q(PO, "bigRun") - Q(PD, "bigRunDn") ? 15 + r() * 40 : 0));
    } else {
      var dp = (RO.pass - RD.cov) / 13 + m, sack = .05 + (defCall === "blitz" ? .09 : 0) + (RD.rush - RO.pro) / 450 - (offCall === "screen" || offCall === "slant" ? .03 : 0) + Q(PD, "sackUp") - Q(PO, "sackDn");
      var deepish = offCall === "deep" || offCall === "pa", short = offCall === "slant" || offCall === "screen";
      var cmp = Q(PO, "passComp") - Q(PD, "compDn") + (deepish ? Q(PO, "deepComp") - Q(PD, "deepCompDn") : 0) + (short ? Q(PO, "shortComp") - Q(PD, "shortCompDn") : 0);
      if (r() < Math.max(.01, sack)) { play.res = "sack"; play.yards = -Math.round(4 + r() * 6); }
      else if (r() < Math.max(.005, .03 - dp * .006 + (offCall === "deep" ? .02 : 0) + Q(PD, "intUp") - Q(PO, "intDn"))) play.res = "int";
      else if (r() < Math.max(.15, Math.min(.95, P.comp + dp * .05 + cmp))) play.yards = Math.max(1, Math.round(P.mean + dp * 2 + gauss(r) * P.sd * .7 + (r() < .05 + Q(PO, "bigPass") - Q(PD, "bigPassDn") ? 20 + r() * 40 : 0)));
      else play.res = "inc";
    }
    play.secs = play.res === "inc" ? 4 : P.kind === "run" ? 5 : 6;
    return applyPlay(g, play);
  }
  function applyPlay(g, play) {
    var offSide = play.side, defSide = other(offSide), P = OFF_PLAYS[play.off];
    spend(g, play.secs || 5);
    if (play.res === "fum" || play.res === "int") { play.text = (play.res === "int" ? "INTERCEPTED!" : "FUMBLE!"); g.log.push(play); endDrive(g, 100 - g.yd); return fin(g, play); }
    g.yd += play.yards;
    if (g.yd >= 100) { play.res = "td"; play.yards = 100 - play.from; play.text = "TOUCHDOWN!"; g.log.push(play); return touchdown(g, offSide, play); }
    if (g.yd <= 0) { play.res = "safety"; g.score[defSide] += 2; play.text = "SAFETY!"; g.log.push(play); endDrive(g, "ko"); return fin(g, play); }
    if (play.res === "inc") play.text = "Incomplete";
    else if (play.res === "sack") play.text = "SACKED for " + (-play.yards);
    else play.text = ((play.live && PLAY_NAMES[play.off]) || (P && P.n) || "Play") + " for " + play.yards + (play.yards === 1 || play.yards === -1 ? " yard" : " yards");
    if (play.yards >= g.togo && play.res !== "inc") { g.down = 1; g.togo = Math.min(10, 100 - g.yd); play.first = true; }
    else { g.down++; g.togo -= play.yards; if (play.res === "inc") g.togo += 0; }
    if (g.down > 4) { play.text += " · turnover on downs"; g.log.push(play); endDrive(g, 100 - g.yd); return fin(g, play); }
    if (g.down === 4) { if (offSide === "me") g.need4th = true; else play.cpu4th = cpu4th(g); }
    g.log.push(play);
    if (g.v >= 3 && !g.ot && (play.res === "gain" || play.res === "sack") && !play.oob) { if (offSide === "cpu") spend(g, g.v >= AI_V ? aiRunoff(g, play) : RUNOFF); else g.runoff = RUNOFF; }
    return fin(g, play);
  }

  // ════════════════════════════════════════════════════════════════════
  // ARCADE MODE: you play offense live; the CPU's drives are simulated.
  // Field is in yards: x 0..53 across, y = yards from your own goal line.
  // Fixed 30 ticks a second and plain arithmetic only (+ − × ÷ √), so a
  // play replays exactly from its inputs on any phone and on the server.
  // ════════════════════════════════════════════════════════════════════
  var FW = 53, TICK = 30, ARC_MAX = 600;
  var DIRS = [[0, 0], [0, 1], [.7071, .7071], [1, 0], [.7071, -.7071], [0, -1], [-.7071, -.7071], [-1, 0], [-.7071, .7071]];
  function dst(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  // ── PASSING GAME (game version 20, PASS_V) ──
  // Three throws, picked by how you touch the receiver: 1 touch (tap: a normal arc), 2 bullet (press and hold: fast and flat),
  // 3 lob (drag up off him: high and slow, over the top). sp = ball speed, h = arc height, spr = how much harder it is to place.
  // In the air a flat ball can be batted or tipped by a defender in its path; at the catch, the nearest defender contests it
  // (coverage against hands and routes, or jumping on a lob). Throwing with a rusher in your face sprays the ball.
  var PASS_V = 20;
  var PASS_K = { 1: { n: "TOUCH", sp: 1, h: .42, hMax: 12, spr: 1, react: 7, rad: 0, lenK: 230 },
                 2: { n: "BULLET", sp: 1.24, h: .18, hMax: 5, spr: 1.15, react: 9, rad: -.3, lenK: 190 },
                 3: { n: "LOB", sp: .86, h: .55, hMax: 22, spr: 1.15, react: 7, rad: 1, lenK: 340 } };
  // ── PURSUIT (game version 21, PURSUIT_V): beaten defenders keep chasing. They take a true intercept angle on the ball carrier,
  // a zone defender carries a receiver who runs past him instead of drifting back to his spot, and once the ball is up everyone breaks toward it.
  var PURSUIT_V = 21, V21_PURSUIT = 5.6, V21_HUSTLE = .45;
  function intercept(p, car, sp) {   // ticks until p can meet the carrier, running straight at sp (capped, so a faster runner is chased, not ignored)
    var rx = car.x - p.x, ry = car.y - p.y, a = car.vx * car.vx + car.vy * car.vy - sp * sp, b = 2 * (rx * car.vx + ry * car.vy), c = rx * rx + ry * ry, T;
    if (a > -1e-6 && a < 1e-6) T = b < 0 ? -c / b : 14;
    else { var disc = b * b - 4 * a * c; if (disc < 0) T = 14; else { var sq = Math.sqrt(disc), t1 = (-b - sq) / (2 * a), t2 = (-b + sq) / (2 * a); T = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2); if (T <= 0) T = 14; } }
    return clamp(T, 0, 20);
  }
  // ── VERSION 22 (FIRE_V): players stay on the field (sidelines and end lines), a pass caught out of bounds is incomplete,
  // the defense chases a touch slower, and players catch fire: a hot QB, receiver, runner or defender gets a small boost until he cools off.
  var FIRE_V = 22, V22_PURSUIT = 5.45, V22_RUNREAD = 5.05, FIELD_BACK = 109.7, FIELD_FRONT = -9.7;
  var FIRE_O = { carSpd: .03, rteSpd: .03, hands: .04, acc: .12, pocket: .04, brk: .02 }, FIRE_D = { passRush: 4, sackHit: .04, tackle: .04, pick: .03 }, FIRE_D_PLAYS = 3;
  function fireUp(g, o, d) { if (g.v < FIRE_V || !g.fire) return;   // whoever is on fire gets his boost and a flag for the page's flames
    o.concat(d).forEach(function (p) { if (!p.c || !g.fire[p.c.id]) return; var add = o.indexOf(p) >= 0 ? FIRE_O : FIRE_D, fx = {}, k; for (k in p.fx || {}) fx[k] = p.fx[k]; for (k in add) fx[k] = (fx[k] || 0) + add[k]; p.fx = fx; p.fire = 1; }); }
  function fireAfter(g, st, out) {   // who heats up or cools off after one of your live plays
    var F = g.fire = g.fire || {}, S = g.fireS = g.fireS || {}, nw = [], o = st.o, y = out.yards | 0, k;
    for (k in F) if (F[k] < 99) { F[k]--; if (F[k] <= 0) delete F[k]; }   // a hot defender cools after a few snaps
    var on = function (c, n) { if (c && c.id != null && !F[c.id]) { F[c.id] = n || 99; nw.push(c.id); } }, off = function (c) { if (c && c.id != null) delete F[c.id]; };
    var qb = o[0].c;
    if (!st.run && st.threw) {
      if (st.caught > 0 && out.res !== "int") { S.qb = (S.qb || 0) + 1; if (S.qb >= 3) on(qb); var rc = o[st.caught].c, kr = "r" + rc.id; S[kr] = (S[kr] || 0) + 1; if (S[kr] >= 2 || y >= 25) on(rc); }
      else { S.qb = 0; off(qb); if (st.threw > 0) { var tg = o[st.threw].c; S["r" + tg.id] = 0; off(tg); } }
    } else if (out.res === "sack") { S.qb = 0; off(qb); }
    else if (out.res !== "safety") { var ru = o[st.car > 0 ? st.car : st.run ? 1 : 0].c, ku = "u" + ru.id;
      if (out.res === "fum" || y <= 1) { S[ku] = 0; off(ru); } else if (y >= 8) { S[ku] = (S[ku] || 0) + 1; if (S[ku] >= 2 || y >= 25) on(ru); } }
    if (st.by >= 0 && (out.res === "sack" || out.res === "int" || (st.run && y < 0))) on(st.d[st.by].c, FIRE_D_PLAYS);
    g.fireNew = nw; }
  var PASS_PRESS = 3.2, PASS_LANE = .75, PASS_REACH = 6, PASS_CONTEST = 2.2;
  function passKind(st, aim) { var k = st.v20 && aim ? aim[3] | 0 : 1; return k >= 1 && k <= 3 ? k : 1; }
  function passH(k, len) { var K = PASS_K[k] || PASS_K[1]; return Math.min(K.hMax, (k === 3 ? 4 : 0) + len * K.h); }
  function passReach(p, i) { return PASS_REACH + (i < 2 ? .5 : (A(p.c, "cov") - 70) / 40); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function moveTo(p, tx, ty, sp) {
    var dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= sp) { p.vx = dx; p.vy = dy; p.x = tx; p.y = ty; return; }
    p.vx = dx / d * sp; p.vy = dy / d * sp; p.x += p.vx; p.y += p.vy;
  }
  function spd(c, base) { return (base + A(c, "spd") * .035) / TICK; }
  // routes: waypoints relative to the player's start; "stop" = hold there, else keep going
  var ARC = {
    inside:  { run: 1, rb: [[0, 2], [-1, 6], [-1, 40]], blk: { 4: "d2", 3: "d3", 2: "d4" } },
    outside: { run: 1, rb: [[5, 0], [13, 3], [15, 40]], blk: { 4: "d3", 3: "d5", 2: "d2" } },
    slant:   { r: { 2: [[0, 4], [9, 12]], 3: [[0, 4], [-9, 12]], 4: [[0, 5], [7, 6]], 1: [[-7, 3], [-14, 4]] } },
    screen:  { r: { 1: [[8, -1], [11, -1], "stop"], 2: [[0, 15]], 3: [[0, 15]] }, blk: { 4: "d3" } },
    pa:      { fake: 1, r: { 2: [[0, 12], [8, 22]], 3: [[0, 10], [4, 17]], 4: [[0, 25]], 1: [[0, 3], "stop"] } },
    deep:    { r: { 2: [[0, 40]], 3: [[0, 40]], 4: [[0, 9], "stop"], 1: [[3, 5], "stop"] } },
    // added with the v4 playbook (random play each snap + Change Play)
    sweepL:  { run: 1, rb: [[-5, 0], [-13, 3], [-15, 40]], blk: { 4: "d2", 2: "d4", 3: "d6" } },
    counter: { run: 1, rb: [[3, 1], [-3, 4], [-4, 40]], blk: { 4: "d3", 2: "d4", 3: "d5" } },
    power:   { run: 1, rb: [[2, 2], [5, 6], [5, 40]], blk: { 4: "d3", 3: "d5", 2: "d2" } },
    curls:   { r: { 2: [[0, 11], [2, 9], "stop"], 3: [[0, 11], [-2, 9], "stop"], 4: [[0, 7], [-1, 6], "stop"], 1: [[-6, 2], [-9, 3], "stop"] } },
    outs:    { r: { 2: [[0, 7], [-4, 7], "stop"], 3: [[0, 7], [4, 7], "stop"], 4: [[0, 4], [0, 16]], 1: [[5, 2], [9, 3], "stop"] } },
    mesh:    { r: { 2: [[0, 3], [30, 7]], 3: [[0, 3], [-30, 6]], 4: [[0, 12], [6, 20]], 1: [[-5, 2], "stop"] } },
    post:    { r: { 2: [[0, 12], [7, 24]], 3: [[0, 12], [-7, 24]], 4: [[0, 5], [5, 6], "stop"], 1: [[3, 4], "stop"] } },
    wheel:   { r: { 1: [[8, 1], [13, 4], [13, 30]], 3: [[0, 6], [-6, 11]], 2: [[0, 40]], 4: [[0, 8], [-6, 10], "stop"] } },
    // more plays (any game version: new names never appear in older saved games)
    tossL:   { run: 1, rb: [[-7, 0], [-16, 2], [-17, 40]], blk: { 4: "d2", 2: "d4", 3: "d6" } },
    stretch: { run: 1, rb: [[6, 1], [12, 2], [13, 40]], blk: { 4: "d3", 3: "d5", 2: "d2" } },
    iso:     { run: 1, rb: [[1, 3], [1, 40]], blk: { 4: "d2", 3: "d3", 2: "d6" } },
    trap:    { run: 1, rb: [[-1, 1], [-3, 5], [-3, 40]], blk: { 4: "d3", 3: "d2", 2: "d4" } },
    verts:   { r: { 2: [[0, 40]], 3: [[0, 40]], 4: [[0, 40]], 1: [[-5, 3], [-5, 30]] } },
    drags:   { r: { 2: [[0, 2], [30, 4]], 3: [[0, 5], [-28, 8]], 4: [[0, 12], [0, 14], "stop"], 1: [[-6, 2], "stop"] } },
    smash:   { r: { 2: [[0, 6], "stop"], 3: [[0, 6], "stop"], 4: [[0, 10], [9, 21]], 1: [[5, 2], [9, 4], "stop"] } },
    dig:     { r: { 2: [[0, 13], [16, 13]], 3: [[0, 6], [-3, 6], "stop"], 4: [[0, 5], [5, 7], "stop"], 1: [[4, 3], "stop"] } },
    comeback:{ r: { 2: [[0, 16], [-2, 13], "stop"], 3: [[0, 16], [2, 13], "stop"], 4: [[0, 10], "stop"], 1: [[-5, 2], "stop"] } },
    seams:   { r: { 2: [[4, 5], [4, 40]], 3: [[-4, 5], [-4, 40]], 4: [[0, 40]], 1: [[6, 3], "stop"] } },
    flood:   { r: { 3: [[0, 26]], 4: [[0, 8], [10, 15]], 1: [[8, 1], [16, 3], "stop"], 2: [[0, 10], [26, 17]] } },
    bubble:  { r: { 2: [[-2, -1], [-3, -1], "stop"], 3: [[0, 15]], 4: [[-6, 2], "stop"], 1: [[-6, 1], "stop"] }, blk: { 4: "d4" } },
    teSeam:  { r: { 4: [[0, 6], [-3, 30]], 2: [[0, 8], [-5, 12], "stop"], 3: [[0, 8], [5, 12], "stop"], 1: [[6, 2], [8, 9]] } }
  };
  var PLAY_NAMES = { inside: "HB Dive", outside: "Sweep Right", sweepL: "Sweep Left", counter: "Counter", power: "Power", slant: "Slants", screen: "RB Screen",
    pa: "Play Action", deep: "Go Routes", curls: "Curls", outs: "Quick Outs", mesh: "Mesh", post: "Double Post", wheel: "Wheel",
    tossL: "Toss Left", stretch: "Stretch", iso: "Iso", trap: "Trap", verts: "Four Verts", drags: "Shallow Cross", smash: "Smash", dig: "Dig",
    comeback: "Comebacks", seams: "Seams", flood: "Flood", bubble: "Bubble Screen", teSeam: "TE Seam" };
  // v10 defenses: each call (man / zone / blitz / run stuff) comes in several looks
  var DEF_LOOKS = {
    man:   [{ n: "MAN" }, { n: "PRESS MAN", press: 1 }, { n: "COVER 1 ROBBER", robber: 1 }],
    zone:  [{ n: "QUARTERS" }, { n: "COVER 2", z: { 2: [16, 9], 3: [37, 9], 4: [7, 4], 5: [46, 4], 6: [26.5, 17] } },
            { n: "COVER 3", z: { 2: [14, 6], 3: [39, 6], 4: [8, 15], 5: [45, 15], 6: [26.5, 21] }, deepCB: 1 },
            { n: "TAMPA 2", z: { 2: [17, 6], 3: [26.5, 13], 4: [8, 6], 5: [45, 6], 6: [26.5, 22] } }],
    blitz: [{ n: "LB BLITZ" }, { n: "CORNER BLITZ", rush: [4], man: { 6: 2 } }, { n: "SAFETY BLITZ", rush: [6] },
            { n: "ZONE BLITZ", zb: 1 }],
    stuff: [{ n: "RUN STUFF" }, { n: "8 IN THE BOX", box8: 1 }]
  };
  var ZONES = [null, null, [8, 11], [45, 11], [19, 6], [34, 6], [26.5, 19]];   // by defender index (0,1 = DL)
  var V9_PURSUIT = 5.9, V9_REACH = 1.0;   // v9: defenders close faster once the ball is caught or handed off
  var KR_GAP = 32, KR_PAIRS = [[4, 0], [6, 3], [2, 4], [5, 6]];
  function krStart(g) {   // live kickoff return: your returner (RB slot) catches at your 4, coverage team comes down
    var me = g.teams.me, cp = g.teams.cpu, y0 = 4, off = me.off.slice();
    if (g.v >= KICK_V && g.kk) y0 = clamp(4 + Math.round((70 - g.kk.cpu.K.leg) * .15), 0, 12);   // v24: their kicker's leg sets where you catch it
    if (g.v >= 7) {   // v7: your fastest RB or WR returns kicks
      var bi = 1; [2, 3].forEach(function (i) { if (off[i] && (!off[bi] || A(off[i], "spd") > A(off[bi], "spd"))) bi = i; });
      if (bi !== 1) { var tmp = off[1]; off[1] = off[bi]; off[bi] = tmp; }
    }
    var mk = function (c, x, y) { return { c: c, x: x, y: y, vx: 0, vy: 0, sx: x, sy: y, hist: [], stun: 0, tcd: 0, slow: 1, juke: 0, route: null, ri: 0 }; };
    var o = [mk(off[5], 18, y0 + 13), mk(off[1], 26.5, y0), mk(off[6], 35, y0 + 13), mk(off[4], 26.5, y0 + 17),
             mk(off[2], 10, y0 + 20), mk(off[3], 43, y0 + 20), mk(off[0], 26.5, y0 + 8)];
    var full = g.v >= 14, d = [6, 13, 20, 26.5, 33, 40, 47].map(function (x, i) { return mk(cp.def[i], x, y0 + (full ? 61 : KR_GAP)); });
    if (g.v >= PS_V) (PS_CPU ? o.concat(d) : o).forEach(function (p) { p.fx = psLive(p.c); });   // v17: play styles (o = your squad)
    if (full) o.forEach(function (p, i) { if (i !== 1) p.y += 22; });   // v14: full-field kickoff, the front line drops back into a wedge while the ball is in the air
    var st = { y0: y0, call: "kr", def: "kr", run: true, kr: true, fake: false, o: o, d: d, car: 1, side: "o", t: 0, ball: null,
               r: rng(g.seed + "~kr" + g.plays + "~" + g.drive), pairs: [], done: false, res: null, lastDir: 0, events: [], caught: -1, msg: "", man: {}, lag: {}, rush: {} };
    st.v4 = g.v >= 4; KR_PAIRS.forEach(function (q) { st.pairs.push({ b: q[0], d: q[1], on: true }); }); fireUp(g, o, d);
    if (full) { var sp0 = 0; d.forEach(function (p) { sp0 += spd(p.c, 4.6) * 1.1; }); sp0 /= d.length;
      var T = Math.ceil((61 - KR_GAP) / sp0); st.kp = T; st.kb = { fx: 26.5, fy: y0 + 63, x: 26.5, y: y0 + .5, t: 0, T: T, len: 63, to: 1 }; }
    return st;
  }
  function arcStart(g, call) {
    if (call === "kr") return krStart(g);
    var y0 = g.yd, T = g.teams, P = ARC[call] || ARC.inside, rd = rng(g.seed + "~d" + g.plays);
    var defCall = cpuCall(g, "def", rd);
    var mk = function (c, x, y) { return { c: c, x: x, y: y, vx: 0, vy: 0, sx: x, sy: y, hist: [], stun: 0, tcd: 0, slow: 1, juke: 0 }; };
    var me = T.me, cp = T.cpu, run = !!P.run;
    var o = [mk(me.off[0], 26.5, y0 - (run ? 1.5 : 3)), mk(me.off[1], 26.5, y0 - 6), mk(me.off[2], 6, y0 - .5), mk(me.off[3], 47, y0 - .5),
             mk(me.off[4], 33.5, y0 - .8), mk(me.off[5], 24.5, y0 - .8), mk(me.off[6], 28.5, y0 - .8)];
    var d = [mk(cp.def[0], 24.5, y0 + 1), mk(cp.def[1], 28.5, y0 + 1), mk(cp.def[2], 21, y0 + 5), mk(cp.def[3], 32, y0 + 5),
             mk(cp.def[4], 6, y0 + 6), mk(cp.def[5], 47, y0 + 6), mk(cp.def[6], 26.5, y0 + 14)];
    o.forEach(function (p, i) { var rt = i === 1 && run ? P.rb : (P.r || {})[i]; p.route = rt ? rt.filter(function (w) { return w !== "stop"; }).map(function (w) { return [p.x + w[0], p.y + w[1]]; }) : null; p.stop = rt && rt[rt.length - 1] === "stop"; p.ri = 0; });
    if (g.v >= PS_V) (PS_CPU ? o.concat(d) : o).forEach(function (p) { p.fx = psLive(p.c); });   // v17: each player's play styles (o = your squad)
    var st = { y0: y0, call: call, def: defCall, run: run, fake: !!P.fake, o: o, d: d, car: run ? 0 : 0, side: "o", t: 0, ball: null, r: rng(g.seed + "~a" + g.plays),
               pairs: [], done: false, res: null, lastDir: 0, events: [], caught: -1, msg: "" };
    var pair = function (oi, di) { st.pairs.push({ b: oi, d: di, on: true }); };
    pair(5, 0); pair(6, 1);
    Object.keys(P.blk || {}).forEach(function (k) { pair(+k, +P.blk[k].slice(1)); });
    // man-coverage assignments and how far behind each defender reacts (route running vs coverage)
    st.man = { 4: 2, 5: 3, 2: 4, 3: 1, 6: -1 };
    st.lag = {}; [2, 3, 4, 5, 6].forEach(function (di) { var oi = st.man[di]; st.lag[di] = oi >= 0 ? clamp(Math.round(4 + (A(o[oi].c, "route") - A(d[di].c, "cov")) / 8) + Math.round(pfx(o[oi], "sep") - pfx(d[di], "lagDn")), 1, 10) : 4; });
    st.v4 = g.v >= 4; st.v5 = g.v >= 5; st.v6 = g.v >= 6; st.v9 = g.v >= 9; st.v12 = g.v >= 12; st.v13 = g.v >= 13; st.v20 = g.v >= PASS_V; st.v21 = g.v >= PURSUIT_V; st.v22 = g.v >= FIRE_V; st.rush = { 0: 1, 1: 1 };
    var LK = g.v >= AI_V ? AI_LOOKS : DEF_LOOKS, LL = LK[defCall] && g.v >= AI_V && g.lastLook ? LK[defCall].filter(function (q) { return q.n !== g.lastLook; }) : LK[defCall];   // v19: more looks, never the same one twice running
    var look = g.v >= 10 && LL && LL.length ? LL[Math.floor(rd() * LL.length)] : null;
    if (g.v >= AI_V && LL && LL.length) { var lt = 0, lx; LL.forEach(function (q) { lt += q.wt || 1; }); lx = rd() * lt; look = LL[0]; for (var lq = 0; lq < LL.length; lq++) { lx -= LL[lq].wt || 1; if (lx <= 0) { look = LL[lq]; break; } } }
    if (look && defCall === "stuff" && y0 >= 95) look = DEF_LOOKS.stuff[1];                                   // goal line: 8 in the box
    if (look && defCall === "zone" && g.togo >= 10 && (look.n === "QUARTERS" || look.n === "COVER 2")) look = DEF_LOOKS.zone[2];   // long yardage: bail to Cover 3
    if (defCall === "blitz" && (!look || look.n === "LB BLITZ")) { st.rush[2] = 1; st.rush[3] = 1; if (!run && call !== "screen" && call !== "slant") pair(1, 2); }
    if (look) { st.dname = look.n; st.blz = defCall === "blitz";
      if (look.press) { d[4].y = d[4].sy = y0 + 1.6; d[5].y = d[5].sy = y0 + 1.6; [4, 5].forEach(function (di) { st.lag[di] = Math.max(1, st.lag[di] - 2); }); }
      if (look.robber) { d[6].y = d[6].sy = y0 + 8; st.man[6] = 4; st.man[2] = -1; st.lag[6] = 3; }
      if (look.z) { st.zones = ZONES.slice(); for (var zk in look.z) st.zones[zk] = look.z[zk]; }
      if (look.deepCB) { d[4].y = d[4].sy = y0 + 8; d[5].y = d[5].sy = y0 + 8; }
      if (look.rush) { look.rush.forEach(function (di) { st.rush[di] = 1; }); for (var mk2 in look.man || {}) { st.man[mk2] = look.man[mk2]; st.lag[mk2] = 3; }
        if (look.rush.indexOf(4) >= 0) { d[4].y = d[4].sy = y0 + 2; } if (look.rush.indexOf(6) >= 0) { d[6].y = d[6].sy = y0 + 7; } }
      if (look.zb) { st.def = "zone"; st.rush = { 0: 1, 2: 1, 3: 1 }; st.zones = ZONES.slice(); st.zones[1] = [26.5, 6]; st.zones[2] = [14, 7]; st.zones[3] = [39, 7]; }
      if (look.box8) { st.box8 = true; d[6].y = d[6].sy = y0 + 6; d[6].x = d[6].sx = 30; } }
    if (g.v >= AI_V) { aiAlign(g, st, look, call); g.lastLook = look ? look.n : null; st.why = g.dread || null; }
    fireUp(g, o, d);
    return st;
  }
  // v19 defensive looks: the old ones plus a few more (DEF_LOOKS itself stays as it was, for older games)
  var AI_LOOKS = {
    man: DEF_LOOKS.man.concat([{ n: "MAN SPY", spy: 3, wt: .6 }]),
    zone: DEF_LOOKS.zone.concat([{ n: "COVER 3 SKY", z: { 2: [15, 7], 3: [38, 7], 4: [7, 16], 5: [46, 16], 6: [26.5, 23] }, deepCB: 1, sky: 1 }]),
    blitz: DEF_LOOKS.blitz.concat([{ n: "COVER 0", rush: [3, 6], tight: [2, 4, 5], c0: 1, wt: .5 }, { n: "DOUBLE A-GAP", agap: 1 }]),
    stuff: DEF_LOOKS.stuff.concat([{ n: "BEAR FRONT", bear: 1 }, { n: "RUN BLITZ", rush: [2] }])
  };
  // v19: new looks' extras, then every snap a slightly different alignment (and now and then a disguise)
  function aiAlign(g, st, look, call) {
    var d = st.d, y0 = st.y0, ra = rng(g.seed + "~al" + g.plays), L = look || {}, at = function (p, x, y) { p.x = p.sx = clamp(x, .5, FW - .5); p.y = p.sy = y; };
    if (L.spy) { st.spy = L.spy; st.man[L.spy] = -2; }
    if (L.tight) L.tight.forEach(function (di) { st.lag[di] = Math.max(1, st.lag[di] - 1); });
    if (L.c0) { if (!st.run && call !== "screen") st.pairs.push({ b: 1, d: 3, on: true }); }
    if (L.agap) { st.rush[2] = 1; st.rush[3] = 1; st.man[6] = 4; st.lag[6] = 3; at(d[2], 25.5, y0 + 1.8); at(d[3], 27.5, y0 + 1.8); at(d[6], 30, y0 + 8); if (!st.run && call !== "screen" && call !== "slant") st.pairs.push({ b: 1, d: 2, on: true }); }
    if (L.bear) { at(d[2], 22, y0 + 2.5); at(d[3], 31, y0 + 2.5); st.lag[4] = Math.max(1, st.lag[4] - 1); st.lag[5] = Math.max(1, st.lag[5] - 1); }
    if (L.sky) at(d[6], 26.5, y0 + 9);
    var rushing = function (i) { return !!st.rush[i]; };
    [2, 3].forEach(function (i) { if (L.agap || L.bear || rushing(i)) return; at(d[i], d[i].x + (ra() - .5) * 3, Math.max(y0 + 2.5, d[i].y + (ra() - .5) * 2)); });
    [4, 5].forEach(function (i) { if (L.press || L.deepCB || rushing(i)) return; at(d[i], d[i].x + (ra() - .5) * 3, y0 + 4.5 + ra() * 3.5); });
    if (!L.robber && !L.sky && !rushing(6) && !st.box8) at(d[6], 26.5 + (ra() - .5) * 8, Math.max(y0 + 10, d[6].y + (ra() - .5) * 4));
    var x = ra();
    if (st.def === "zone" && x < .35) [2, 3].forEach(function (i) { if (!rushing(i)) at(d[i], d[i].x, y0 + 2.5); });   // show blitz, then drop
    else if (st.def === "blitz" && x < .5) { if (st.rush[4]) at(d[4], d[4].x, y0 + 6); if (st.rush[6] && !L.c0) at(d[6], d[6].x, y0 + 12); }   // hide the blitzer until the snap
    if (st.def === "zone" || st.def === "stuff") { var Z = (st.zones || ZONES).slice(); for (var zi = 2; zi < Z.length; zi++) if (Z[zi]) Z[zi] = [clamp(Z[zi][0] + (ra() - .5) * 3, 3, FW - 3), Math.max(3, Z[zi][1] + (ra() - .5) * 3)]; st.zones = Z; }
    for (var li in st.lag) st.lag[li] = clamp(st.lag[li] + Math.round((ra() - .5) * 2.4), 1, 10);
  }
  // v20 catch: overthrown / underthrown, then the nearest defender contests the catch point
  function passCatch(st, B2, blk) {
    var o = st.o, d = st.d, r = st.r, qb = o[0], rc = B2.to > 0 ? o[B2.to] : null, near = null, nd = 99, K = PASS_K[B2.k] || PASS_K[1];
    d.forEach(function (p) { var q = Math.sqrt((p.x - B2.x) * (p.x - B2.x) + (p.y - B2.y) * (p.y - B2.y)); if (q < nd) { nd = q; near = p; } });
    var dr = rc ? Math.sqrt((rc.x - B2.x) * (rc.x - B2.x) + (rc.y - B2.y) * (rc.y - B2.y)) : 99, cov = near ? A(near.c, "cov") : 60;
    var pickc = function (base) { return nd < 1.3 && r() < base + (cov - 70) / 300 + pfx(near, "pick") - (rc ? (A(rc.c, "hands") - 70) / 500 : 0) + (B2.k === 2 ? -.02 : 0); };
    if (st.v22 && (B2.y > 110 || B2.x < 0 || B2.x > FW)) { st.ball = B2; st.miss = 1; return endPlay(st, "inc", "OUT OF BOUNDS"); }   // v22: nobody can catch it out there
    st.by = near ? d.indexOf(near) : -1;
    var rad = 2.6 + pfx(rc, "reach") + K.rad + (B2.k === 3 && rc ? (A(rc.c, "jump") - 70) / 60 : 0);
    if (!rc || dr > rad) { st.ball = B2; st.miss = 1; if (pickc(.1)) return endPlay(st, "int", "INTERCEPTED!");
      return endPlay(st, "inc", !rc ? "THROWN AWAY" : (B2.y - B2.fy) > (rc.y - B2.fy) + 1 ? "OVERTHROWN!" : "UNDERTHROWN!"); }
    var skill = B2.k === 3 ? (A(rc.c, "hands") + A(rc.c, "jump")) / 2 : (A(rc.c, "hands") + A(rc.c, "route")) / 2;
    var contest = nd < PASS_CONTEST ? (PASS_CONTEST - nd) * Math.max(.08, .24 + (cov - skill) / 350 + pfx(near, "pick")) : 0;
    var pc = clamp(.9 + (A(rc.c, "hands") - 70) / 250 + pfx(rc, "hands") + (A(qb.c, "acc") - 70) / 300 + pfx(qb, "acc") * .1 - B2.len / K.lenK
      - dr * .05 - contest - (B2.k === 2 && B2.len < 9 ? .02 : 0) - (B2.k === 3 && B2.len < 12 ? .06 : 0) + (B2.k === 1 ? .03 : 0), .05, .97);
    if (r() < pc) { st.car = B2.to; st.caught = B2.to; st.cont = nd < PASS_CONTEST ? 1 : 0; rc.x = B2.x; rc.y = B2.y; rc.route = null;
      if (rc.y >= 100) return endPlay(st, "td", "TOUCHDOWN!"); return; }
    st.ball = B2; if (pickc(.11)) return endPlay(st, "int", "INTERCEPTED!");
    st.pbu = nd < PASS_CONTEST ? d.indexOf(near) : -1;
    return endPlay(st, "inc", nd < PASS_CONTEST ? "BROKEN UP!" : "DROPPED!");
  }
  function carrier(st) { return st.car < 0 ? null : (st.side === "o" ? st.o : st.d)[st.car]; }
  function lagged(p, k) { var h = p.hist; return h.length ? h[Math.max(0, h.length - 1 - k)] : p; }
  function endPlay(st, res, msg) { st.done = true; st.res = res; st.msg = msg || ""; }
  // one tick. dir: 0..8 (0 = let him run on his own), passTo: receiver index to throw to, or -1
  function arcStep(st, dir, passTo, aim, scr) {
    if (st.done) return;
    if (st.kp) { var kb = st.kb;   // v14: the kick is in the air: coverage sprints down, blockers set the wedge, the returner waits under it
      st.d.forEach(function (p) { moveTo(p, p.sx, p.y - 9, spd(p.c, 4.6) * 1.1); });
      st.o.forEach(function (p, i) { if (i === 1) { p.vx = 0; p.vy = 0; } else moveTo(p, p.sx, p.sy, spd(p.c, 4.4)); });
      st.o.concat(st.d).forEach(function (p) { p.hist.push({ x: p.x, y: p.y }); if (p.hist.length > 12) p.hist.shift(); });
      kb.t++; st.t++; if (kb.t >= kb.T) { st.kp = 0; st.kb = null; st.kt = st.t; } return; }
    var o = st.o, d = st.d, r = st.r, y0 = st.y0, t = st.t, car = carrier(st), qb = o[0];
    dir = dir | 0; if (dir < 0 || dir > 8) dir = 0;
    if (st.v4 && scr && st.car === 0 && !st.run && !st.ball) st.scr = true;
    // v4: aimed throw — aim = [dx, dy] in tenths of a yard from the QB (pull back to aim; length = power)
    if (st.v4 && aim && !st.run && st.car === 0 && !st.ball && qb.y <= y0 + .5) {
      var pk = passKind(st, aim), PK = PASS_K[pk], adx = aim[0] / 10, ady = aim[1] / 10, ad = Math.sqrt(adx * adx + ady * ady), maxd = 30 + A(qb.c, "arm") * .3 + (st.v20 && pk === 3 ? 6 : 0);
      if (ad >= 2) {
        if (ad > maxd) { adx = adx * maxd / ad; ady = ady * maxd / ad; ad = maxd; }
        var spr2 = (.015 + (100 - A(qb.c, "acc")) / 2000) * ad * (1 - Math.min(.6, pfx(qb, "acc") + (ad >= 20 ? pfx(qb, "longAcc") : 0)));
        var press = 0;
        if (st.v20) {   // v20: the kind of throw, a rusher in his face, throwing on the move
          var pd = 99; d.forEach(function (q) { if (q.stun > 0) return; var z = dst(q, qb); if (z < pd) pd = z; });
          press = pd < PASS_PRESS ? (PASS_PRESS - pd) / PASS_PRESS : 0;
          spr2 *= PK.spr * (1 + press * 1.6 * Math.max(.3, 1 - clamp((A(qb.c, "iq") - 50) / 100, 0, .45) - pfx(qb, "pocket") * 2));
          if (Math.abs(qb.vx) + Math.abs(qb.vy) > .08) spr2 *= 1.2;
        }
        var tx2 = clamp(qb.x + adx + (r() + r() - 1) * spr2 * 1.5, .5, FW - .5), ty2 = qb.y + ady + (r() + r() - 1) * spr2;
        var to = -1, tb = 7, want = aim[2] | 0;
        if (st.v6 && want >= 1 && want <= 4 && !(st.blocking && st.blocking[want])) { to = want; tb = -1; }   // v6: the receiver you tapped goes for it
        for (var j0 = 1; j0 <= 4 && tb >= 0; j0++) { if (st.blocking && st.blocking[j0]) continue; var q0 = o[j0], z0 = Math.sqrt((q0.x - tx2) * (q0.x - tx2) + (q0.y - ty2) * (q0.y - ty2)); if (z0 < tb) { tb = z0; to = j0; } }
        var bs2 = (17 + A(qb.c, "arm") / 10) / TICK * (st.v20 ? (pk === 2 ? PK.sp + (A(qb.c, "arm") - 70) / 500 : PK.sp) : 1), L2 = Math.sqrt((tx2 - qb.x) * (tx2 - qb.x) + (ty2 - qb.y) * (ty2 - qb.y));
        st.ball = { fx: qb.x, fy: qb.y, x: tx2, y: ty2, T: Math.max(4, Math.round(L2 / bs2)), t: 0, to: to, len: L2 };
        if (st.v20) { st.ball.k = pk; st.ball.H = passH(pk, L2); st.ball.tr = 0; st.ball.pr = press; st.thrown = st.ball; }
        st.threw = to > 0 ? to : -1; st.car = -1; car = null;
      }
    }
    // throw? (tap-a-receiver, v3 and older)
    if (!st.v4 && passTo >= 1 && passTo <= 4 && !st.run && st.car === 0 && !st.ball && qb.y <= y0 + .5 && !(st.blocking && st.blocking[passTo])) {
      var rc = o[passTo], bs = (17 + A(qb.c, "arm") / 10) / TICK, T = dst(qb, rc) / bs, tx, ty;
      for (var it = 0; it < 2; it++) { tx = rc.x + rc.vx * T; ty = rc.y + rc.vy * T; T = Math.sqrt((tx - qb.x) * (tx - qb.x) + (ty - qb.y) * (ty - qb.y)) / bs; }
      tx = clamp(tx, .5, FW - .5);
      st.ball = { fx: qb.x, fy: qb.y, x: tx, y: ty, T: Math.max(4, Math.round(T)), t: 0, to: passTo, len: Math.sqrt((tx - qb.x) * (tx - qb.x) + (ty - qb.y) * (ty - qb.y)) };
      st.threw = passTo;
      st.car = -1; car = null;
    }
    // handoff on runs
    if (st.run && st.car === 0 && (dst(o[0], o[1]) < 1.2 || t >= 10)) { st.car = 1; car = o[1]; st.hand = t; }
    var inAir = !!st.ball, live = car && !(st.side === "o" && st.car === 0 && car.y <= y0);   // live = a runner past the pocket
    // blocks: a blocked defender moves slower until he sheds
    d.forEach(function (p) { p.slow = 1; });
    st.pairs.forEach(function (pr) {
      if (!pr.on) return; var b = o[pr.b], q = d[pr.d]; if (b === car) { pr.on = false; return; }
      var aim = car || qb, ax = aim.x - q.x, ay = aim.y - q.y, al = Math.sqrt(ax * ax + ay * ay) || 1;
      moveTo(b, q.x + ax / al * .8, q.y + ay / al * .8, spd(b.c, 4.2) * .9);
      if (dst(b, q) < 1.9) {
        var rb2 = live || st.run, dR = (live ? A(q.c, "pow") : A(q.c, "rush")) + pfx(q, rb2 ? "runShed" : "passRush"), bR = A(b.c, "block") + pfx(b, rb2 ? "runBlk" : "passBlk");
        q.slow = Math.min(q.slow, clamp(.08 + (dR - bR) / 200, .03, st.v12 && st.run && live ? .28 : .35));
        if (r() * (pr.dn ? (pr.wk ? 2.4 : 1.6) : 1) < (live ? (st.v12 && st.run ? .0028 : .004) : st.v5 ? .001 : .0015) + Math.max(0, dR - bR) / (live ? (st.v12 && st.run ? 6500 : 5000) : st.v5 ? 9000 : 7000)) pr.on = false;
      }
    });
    var blk = {}; st.pairs.forEach(function (pr) { if (pr.on) blk[pr.b] = 1; }); st.blocking = blk;
    // offense moves
    o.forEach(function (p, i) {
      if (blk[i]) return;
      if (p === car) {
        var sp = spd(p.c, 4.8) * (1 + pfx(p, "carSpd"));
        if (dir) { var v = DIRS[dir]; if (dir !== st.lastDir) p.juke = 8;
          if (st.v4 && i === 0 && dir === 5 && !st.scr) moveTo(p, p.x, Math.max(y0 - 10, p.y - 9), sp * .55);   // dropping back while aiming
          else moveTo(p, p.x + v[0] * 9, p.y + v[1] * 9, sp);
          if (st.v4 && i !== 0) st.manual = true; }
        else if (i === 0 && !st.run && p.y <= y0 && !st.scr) { if (t < 22) moveTo(p, 26.5, y0 - (st.fake ? 5 : 7), sp * .8); else { p.vx = 0; p.vy = 0; } }
        else if (p.route && p.ri < p.route.length && !st.manual) { var w = p.route[p.ri]; moveTo(p, w[0], w[1], sp); if (dst(p, { x: w[0], y: w[1] }) < .3) p.ri++; }
        else moveTo(p, p.x, p.y + 9, sp);
        if (p.juke > 0) p.juke--;
        return;
      }
      if (inAir && i === st.ball.to) { moveTo(p, st.ball.x, st.ball.y, spd(p.c, 4.8) * (1 + pfx(p, "rteSpd"))); return; }
      if (i === 0 || i >= 5) { if (i === 0 && st.run) moveTo(p, 24, y0 - 3, spd(p.c, 3)); return; }
      if (st.v13 && (live || st.run) && car && !inAir && (st.run ? i >= 2 : i >= 1 && dst(p, car) < 13)) {   // v13: downfield blocking for the ball carrier
        var paired = {}; st.pairs.forEach(function (pr) { if (pr.on) paired[pr.d] = 1; });
        var tk = -1, td = st.run ? 10 : 7; d.forEach(function (q, k) { if (paired[k] || q.stun > 0 || q.y < car.y - 2) return; var z = dst(p, q); if (z < td) { td = z; tk = k; } });
        if (tk >= 0) { var tq = d[tk];
          if (td < 1.7) st.pairs.push({ b: i, d: tk, on: true, dn: 1, wk: st.run ? 0 : 1 });
          else { var ux = car.x - tq.x, uy = car.y - tq.y, ul = Math.sqrt(ux * ux + uy * uy) || 1; moveTo(p, tq.x + ux / ul * .9, tq.y + uy / ul * .9, spd(p.c, 4.6)); }
          p.x = clamp(p.x, .3, FW - .3); return; } }
      if (st.fake && i === 1 && t < 14) { moveTo(p, 26.5, y0 + 1, spd(p.c, 4.6)); return; }
      if (p.route && p.ri < p.route.length) { var w2 = p.route[p.ri]; moveTo(p, w2[0], w2[1], spd(p.c, 4.8) * (1 + pfx(p, "rteSpd"))); if (dst(p, { x: w2[0], y: w2[1] }) < .3) p.ri++; }
      else if (p.route && !p.stop) { var L = p.route.length, a = L > 1 ? p.route[L - 2] : [p.sx, p.sy], b2 = p.route[L - 1], dx = b2[0] - a[0], dy = b2[1] - a[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
        moveTo(p, p.x + dx / dl * 9, p.y + dy / dl * 9, spd(p.c, 4.8) * (1 + pfx(p, "rteSpd"))); }
      else { p.vx = 0; p.vy = 0; }
      p.x = clamp(p.x, .3, FW - .3);
    });
    // defense moves
    d.forEach(function (p, i) {
      if (p.stun > 0) { p.stun--; p.vx = 0; p.vy = 0; return; }
      if (p.tcd > 0) p.tcd--;
      var sp = spd(p.c, st.v9 && live && !st.kr ? (st.v12 && st.run && car && car.y < y0 + 3 ? (st.v22 ? V22_RUNREAD : 5.1) : st.v22 ? V22_PURSUIT : st.v21 ? V21_PURSUIT : V9_PURSUIT) : 4.6) * p.slow * (st.kr ? 1.1 : 1), tx = p.x, ty = p.y;
      if (st.v12 && st.run && live && !st.rush[i] && t < (st.hand || 0) + 5) sp *= .66;   // linebackers and DBs read the run first
      if (inAir && (st.v20 ? st.ball.t >= clamp(PASS_K[st.ball.k].react - Math.round((A(p.c, "cov") - 70) / 12), 3, 11) && dst(p, st.ball) < clamp(10 + (A(p.c, "cov") - 70) / 8 + pfx(p, "pick") * 20, 8, 15) + (st.ball.k === 3 ? 1 : 0)
          : st.ball.t >= (st.v6 ? 7 : st.v5 ? 9 : 5) && dst(p, st.ball) < (st.v6 ? 13 : st.v5 ? 11 : 14))) { tx = st.ball.x; ty = st.ball.y; sp *= 1.05; }
      else if (live) { var dd = dst(p, car), k = st.v21 ? intercept(p, car, sp) : Math.min(dd / (sp * 2.2 || 1), 14); tx = car.x + car.vx * k; ty = car.y + car.vy * k; }
      else if (st.v21 && inAir) { tx = st.ball.x; ty = st.ball.y; sp *= V21_HUSTLE; }   // v21: not on top of it, but everyone hustles toward the throw
      else if (st.spy === i) { tx = qb.x; ty = Math.max(y0 + 4, qb.y + 5); }   // v19 spy: mirror the QB
      else if (st.rush[i]) { tx = qb.x; ty = qb.y; if (st.fake && t < 12 && i >= 2) { tx = p.x; ty = y0 + 1; } }
      else if (st.def === "stuff" && (i === 2 || i === 3 || (st.box8 && i === 6)) && t < 20) { tx = p.sx; ty = y0 + 1.5; }
      else if ((st.def === "zone" || st.def === "stuff") && (st.zones || ZONES)[i]) { var Z = (st.zones || ZONES)[i], zx = Z[0], zy = y0 + Z[1], best = null, bd = 8;
        if (st.v21 && p.zc > 0 && !blk[p.zc] && dst(p, o[p.zc]) < 9) best = o[p.zc];   // v21: still carrying the receiver who got past him
        else for (var j = 1; j <= 4; j++) { var q = o[j], qd = Math.sqrt((q.x - zx) * (q.x - zx) + (q.y - zy) * (q.y - zy)); if (qd < bd && !blk[j]) { bd = qd; best = q; } }
        if (best && st.v21) { var lp4 = lagged(best, 5); p.zc = o.indexOf(best);
          if (lp4.y > zy + 2) { tx = lp4.x * .9 + zx * .1; ty = lp4.y + 1; }   // he's deeper than the zone: run with him, staying over the top
          else { tx = (lp4.x + zx) / 2 + (lp4.x - zx) * .3; ty = Math.max(lp4.y + .6, (lp4.y + zy) / 2); } }
        else if (best) { var lp = lagged(best, 6); tx = (lp.x + zx) / 2 + (lp.x - zx) * .3; ty = Math.max(lp.y + .6, (lp.y + zy) / 2); } else { p.zc = 0; tx = zx; ty = zy; } }
      else { var oi = st.man[i];
        if (oi < 0 || oi === undefined) { var deep = o[2]; for (var j2 = 3; j2 <= 4; j2++) if (o[j2].y > deep.y) deep = o[j2]; var lp2 = lagged(deep, 4); tx = (lp2.x + 26.5) / 2; ty = Math.max(lp2.y + 3, y0 + 8); }
        else { var lp3 = lagged(o[oi], st.lag[i]); tx = lp3.x; ty = lp3.y + .8; } }
      moveTo(p, tx, ty, sp); p.x = clamp(p.x, .3, FW - .3);
    });
    if (st.v22) o.concat(d).forEach(function (p) { if (p === car) return; if (p.y > FIELD_BACK) { p.y = FIELD_BACK; p.vy = 0; } else if (p.y < FIELD_FRONT) { p.y = FIELD_FRONT; p.vy = 0; } if (p.x < .3 || p.x > FW - .3) { p.x = clamp(p.x, .3, FW - .3); p.vx = 0; } });   // v22: nobody runs off the field
    o.concat(d).forEach(function (p) { p.hist.push({ x: p.x, y: p.y }); if (p.hist.length > 12) p.hist.shift(); });
    st.lastDir = dir; st.t++;
    // the ball in the air
    if (st.ball) { var B2 = st.ball; B2.t++;
      if (st.v20 && B2.t < B2.T) {   // v20: a flat ball can be batted at the line or tipped by a defender sitting in its path
        var bu = B2.t / B2.T;
        if (bu >= .08 && bu <= .8) { var bx = B2.fx + (B2.x - B2.fx) * bu, by = B2.fy + (B2.y - B2.fy) * bu, bh = 4 * bu * (1 - bu) * B2.H;
          for (var di = 0; di < d.length; di++) { var dq = d[di]; if (B2.tr & (1 << di) || dq.stun > 0) continue;
            var lz = Math.sqrt((dq.x - bx) * (dq.x - bx) + (dq.y - by) * (dq.y - by)); if (lz > PASS_LANE || bh > passReach(dq, di)) continue;
            B2.tr |= 1 << di;
            var dl = di < 2, sk = dl ? A(dq.c, "rush") : A(dq.c, "cov"), pdf = clamp(.32 + (sk - 70) / 160 + pfx(dq, "pick"), .12, .6) * (B2.k === 2 ? .85 : 1);
            if (r() < pdf) { st.tip = di; st.by = di; if (r() < (dl ? .06 : .14 + (A(dq.c, "cov") - 70) / 250 + pfx(dq, "pick"))) return endPlay(st, "int", "TIPPED AND PICKED!"); return endPlay(st, "inc", dl ? "BATTED DOWN!" : "TIPPED AWAY!"); } } }
        return;
      }
      if (B2.t >= B2.T && st.v20) { st.ball = null; return passCatch(st, B2, blk); }
      if (B2.t >= B2.T) {
        var rc2 = B2.to > 0 ? o[B2.to] : null, near = null, nd = 99; d.forEach(function (p) { var q = Math.sqrt((p.x - B2.x) * (p.x - B2.x) + (p.y - B2.y) * (p.y - B2.y)); if (q < nd) { nd = q; near = p; } });
        var dr = rc2 ? Math.sqrt((rc2.x - B2.x) * (rc2.x - B2.x) + (rc2.y - B2.y) * (rc2.y - B2.y)) : 99;
        var pick6 = function () { return nd < (st.v6 ? 1 : st.v5 ? 1 : 1.3) && r() < (st.v6 ? .16 : st.v5 ? .15 : .22) + (A(near.c, "cov") - 70) / 300 + pfx(near, "pick"); };
        if (dr > (st.v5 ? 2.6 : st.v4 ? 2.1 : 1.6) + pfx(rc2, "reach")) { if (pick6()) return endPlay(st, "int", "INTERCEPTED!"); return endPlay(st, "inc", "Incomplete"); }
        var pc = clamp((st.v6 ? .88 : .86) + (A(rc2.c, "hands") - 70) / 250 + pfx(rc2, "hands") + (A(qb.c, "acc") - 70) / 300 - Math.max(0, (st.v6 ? 1.8 : st.v5 ? 1.8 : 2.2) - nd) * (st.v6 ? .26 : st.v5 ? .22 : .3) - B2.len / (st.v6 ? 220 : st.v5 ? 220 : 150), .05, .97);
        if (r() < pc) { st.ball = null; st.car = B2.to; st.caught = B2.to; rc2.x = B2.x; rc2.y = B2.y; if (st.v4) rc2.route = null;
          if (!st.v9) o.forEach(function (p, j) { if (j === B2.to || j === 0 || blk[j]) return; var bq = -1, bdd = 10; d.forEach(function (q, k) { var z = dst(p, q); if (z < bdd && !st.pairs.some(function (pr) { return pr.on && pr.d === k; })) { bdd = z; bq = k; } }); if (bq >= 0) st.pairs.push({ b: j, d: bq, on: true }); });
          if (rc2.y >= 100) return endPlay(st, "td", "TOUCHDOWN!"); }
        else if (pick6()) return endPlay(st, "int", "INTERCEPTED!");
        else return endPlay(st, "inc", "Incomplete");
      }
      return;
    }
    car = carrier(st); if (!car) return;
    if (car.x < 0.3 || car.x > FW - .3) return endPlay(st, car.y >= 100 ? "td" : car.y <= 0 ? "safety" : "oob", car.y >= 100 ? "TOUCHDOWN!" : "Out of bounds");
    if (car.y >= 100) return endPlay(st, "td", "TOUCHDOWN!");
    // tackles
    for (var i3 = 0; i3 < d.length; i3++) { var p3 = d[i3]; if (p3.stun > 0 || p3.tcd > 0 || dst(p3, car) > (st.v9 ? V9_REACH : .85)) continue;
      var pocket = st.car === 0 && car.y <= y0, pt;
      if (pocket) pt = clamp(.8 + (A(p3.c, "rush") - A(car.c, "spd")) / 150 + pfx(p3, "sackHit") - pfx(car, "pocket"), .4, .97);
      else pt = clamp(.6 + (A(p3.c, "tackle") - (A(car.c, "pow") + A(car.c, "elu")) / 2) / 110 - (car.juke > 0 ? .18 + pfx(car, "juke") : 0) + pfx(p3, "tackle") - pfx(car, "brk"), .2, .93);
      if (r() < pt) { st.by = i3; if (st.v12 && st.run && !pocket && car.vy > 0 && car.y < 99) car.y = Math.min(99.5, car.y + 1);   // falls forward
        return endPlay(st, car.y <= 0 ? "safety" : pocket ? "sack" : "tackle", car.y <= 0 ? "SAFETY!" : pocket ? "SACKED!" : ""); }
      p3.stun = 18; p3.tcd = 25; st.broke = (st.broke || 0) + 1;
    }
    if (st.t >= ARC_MAX) endPlay(st, st.car === 0 && car.y <= y0 ? "sack" : "tackle", "");
  }
  // turn a finished live play into a normal play result and apply it to the game
  function arcApply(g, st) {
    var car = carrier(st), yds = 0, res = st.res;
    if (res === "tackle" || res === "oob" || res === "sack" || res === "safety" || res === "td") yds = Math.round((res === "td" ? 100 : car.y) - st.y0);
    var play = { off: st.call, def: st.def, side: "me", kind: st.run ? "run" : "pass", from: g.yd, down: g.down, togo: g.togo, yards: yds,
      res: res === "tackle" || res === "oob" ? "gain" : res, live: true, oob: res === "oob" };
    if (g.v >= AI_V && st.dname) play.look = st.dname;   // v19: which defensive look it was (for the page)
    if (g.v >= PASS_V && !st.run && st.thrown) play.throw = PASS_K[st.thrown.k].n;   // v20: which throw
    if (play.res === "sack" && yds >= 0) play.res = "gain";
    play.secs = Math.max(2, Math.ceil(st.t / TICK));
    g.calls.push(st.call); g.plays++;
    var qb = st.o[0].c, out = applyPlay(g, play), y = out.yards || 0, td = out.res === "td" ? 1 : 0;
    if (g.v >= PASS_V && out.res === "inc" && st.msg) out.text = st.msg.replace(/!$/, "");   // v20: why it fell incomplete
    if (g.v >= FIRE_V) fireAfter(g, st, out);
    if (!st.run && st.threw) {
      stat(g, qb, "pa", 1);
      if (out.res === "int") stat(g, qb, "int", 1);
      else if (st.caught > 0) { var rc = st.o[st.caught].c; stat(g, qb, "pc", 1); stat(g, qb, "py", y); stat(g, qb, "ptd", td); stat(g, rc, "rc", 1); stat(g, rc, "rcy", y); stat(g, rc, "rctd", td); }
    } else if (out.res !== "sack" && out.res !== "safety") {
      var ru = st.o[st.car > 0 ? st.car : st.run ? 1 : 0].c; stat(g, ru, "ru", 1); stat(g, ru, "ry", y); stat(g, ru, "rtd", td);
    }
    return out;
  }
  function krApply(g, st) {
    var car = carrier(st), y = car ? car.y : st.y0;
    g.calls.push("kr"); g.plays++; g.needKR = false; spend(g, Math.max(3, Math.ceil((st.t - (st.kt || 0)) / TICK)));   // the clock starts on the catch
    var play = { side: "me", kind: "kr", res: "kr", from: 0, yards: 0, live: true };
    if (st.res === "td") { play.res = "td"; play.yards = 100; play.text = "KICK RETURN TOUCHDOWN!"; g.log.push(play); if (car) { stat(g, car.c, "kr", 1); stat(g, car.c, "kry", 100); } return touchdown(g, "me", play); }
    g.yd = clamp(Math.round(y), 1, 99); g.down = 1; g.togo = Math.min(10, 100 - g.yd); play.yards = g.yd;
    if (car) { stat(g, car.c, "kr", 1); stat(g, car.c, "kry", g.yd); }
    play.text = "Return to the " + yl(g.yd); g.log.push(play); return fin(g, play);
  }
  // the CPU's whole drive, simulated (your defense = auto calls)
  function autoDef(g) { return cpuCall(g, "def", rng(g.seed + "~ad" + g.plays)); }
  function aiSpecial(g, df) {
    if ((g.q === 2 || (g.q === 4 && df >= -3 && df <= 0)) && g.clk <= 9 && fgDist(g) <= 52) {
      var y0 = g.yd, k = fourth(g, "fg"); return { side: "cpu", kind: "fgtry", res: "fgtry", from: y0, yards: 0, text: "Field goal unit hurries on", k: k };
    }
    if (g.q === 4 && df > 0 && g.yd >= 3 && g.clk <= (4 - g.down) * (5 + AI_MILK)) {
      g.calls.push("kn"); g.plays++;
      var kp = applyPlay(g, { off: "inside", def: "stuff", side: "cpu", kind: "run", from: g.yd, down: g.down, togo: g.togo, yards: -1, res: "gain", secs: 5, kneel: true });
      kp.text = "Victory formation · kneel" + (/downs/.test(kp.text) ? " · turnover on downs" : ""); if (kp.cpu4th) kp.k = fourth(g, kp.cpu4th); return kp;
    }
    return null;
  }
  function cpuDrive(g) { var out = [], guard = 0, q0 = g.q;
    while (g.pos === "cpu" && !g.over && guard++ < 60) {
      if (g.v >= AI_V && !g.ot && g.down < 4) { var df = g.score.cpu - g.score.me, sp = aiSpecial(g, df);   // v19: last-second field goal / kneel-down
        if (sp) { sp.ck = g.clk; sp.cq = g.q; sp.cot = !!g.ot; out.push(sp); if (g.v >= 3 && q0 <= 2 && g.q >= 3) break; continue; } }
      var p = runPlay(g, autoDef(g)); if (!p) break; if (p.cpu4th) p.k = fourth(g, p.cpu4th); p.ck = g.clk; p.cq = g.q; p.cot = !!g.ot; out.push(p);   // clock after the play, for showing the drive
      if (g.v >= 3 && q0 <= 2 && g.q >= 3) break; }
    return out; }
  // replay a whole arcade game from its log (the coin job checks ladder wins with this)
  // events: <tick>d<dir> steer · <tick>p<i> tap-throw (old) · <tick>t<dx>_<dy> aimed throw · <tick>s QB scramble
  function parseEv(s) { var ev = {}; String(s || "").split(",").forEach(function (x) { var m = /^(\d+)([dp])(\d+)$/.exec(x); if (m) { (ev[m[1]] = ev[m[1]] || []).push([m[2], +m[3]]); return; }
      m = /^(\d+)s$/.exec(x); if (m) { (ev[m[1]] = ev[m[1]] || []).push(["s", 1]); return; }
      m = /^(\d+)t(-?\d+)_(-?\d+)(?:_(\d))?(?:_(\d))?$/.exec(x); if (m) (ev[m[1]] = ev[m[1]] || []).push(["t", [clamp(+m[2], -900, 900), clamp(+m[3], -900, 900), +(m[4] || 0), +(m[5] || 0)]]); }); return ev; }
  function arcRun(g, call, evs) { var st = arcStart(g, call), dir = 0, ev = parseEv(evs);
    while (!st.done) { var pass = -1, aim = null, scr = false; (ev[st.t] || []).forEach(function (x) { if (x[0] === "d") dir = x[1]; else if (x[0] === "p") pass = x[1]; else if (x[0] === "t") aim = x[1]; else scr = true; }); arcStep(st, dir, pass, aim, scr); }
    return st; }
  function replayArcade(seed, me, cpu, log, v) {
    var g = newGame(seed, me, cpu, v), L = String(log || "").split(";").filter(Boolean), i = 0, guard = 0;
    while (!g.over && guard++ < 800) {
      if (g.pos === "cpu") { cpuDrive(g); continue; }
      if (g.needPAT) { var pe = L[i++]; if (pe == null) break;
        if (pe.slice(0, 2) === "x1") pat(g, pe.slice(1));
        else if (pe.slice(0, 3) === "x2:") { var rest = pe.slice(3), k2 = rest.indexOf(":"), c2 = k2 < 0 ? rest : rest.slice(0, k2); if (!ARC[c2]) break; patSetup2(g); patApply(g, arcRun(g, c2, k2 < 0 ? "" : rest.slice(k2 + 1))); }
        else break;
        continue; }
      if (g.runoff) { if (L[i] === "t") { i++; settle(g, true); } else settle(g, false); continue; }
      var e = L[i++]; if (e == null) break;
      if (e === "t") continue;
      if (g.needKR) { if (e.slice(0, 2) !== "kr") break; krApply(g, arcRun(g, "kr", e.slice(3))); continue; }
      if (g.need4th) { if (e.charAt(0) !== "4") break; fourth(g, e.slice(1)); continue; }
      if (g.v >= 11 && /^4fg\d+$/.test(e)) { fourth(g, e.slice(1)); continue; }   // v11: a field goal on any down (end of a half or the game)
      var k = e.indexOf(":"), call = k < 0 ? e : e.slice(0, k); if (!ARC[call]) break;
      arcApply(g, arcRun(g, call, k < 0 ? "" : e.slice(k + 1)));
    }
    return g;
  }

  function fgDist(g) { return 100 - g.yd + 17; }
  // 4th down choice: "go" | "fg" | "punt". Returns a result for kicks.
  // field goals in timed games: the kick meter. acc 0..100 = how close to the middle you stopped it.
  function fgNeed(dist) { return clamp(40 + (dist - 20) * 1.3, 35, 97); }
  function fourth(g, choice) {
    var side = g.pos, acc = null, m = /^fg(\d+)$/.exec(String(choice)); g.need4th = false;
    if (m) { acc = Math.min(100, +m[1]); choice = "fg"; }
    if (choice === "go") { g.calls.push("go"); return { res: "go" }; }
    var r = rng(g.seed + "~k" + g.plays); g.plays++; g.calls.push(choice);
    if (choice === "fg") {
      var dist = fgDist(g), ok;
      if (g.v >= KICK_V && g.kk) { if (acc == null) acc = side === "cpu" ? Math.round(clamp(50 + r() * 45 + (g.kk.cpu.K.acc - 60) * .3, 0, 100)) : 50; ok = acc >= kickNeed(g, side, dist); spend(g, 5); }
      else if (g.v >= 3) { if (acc == null) acc = side === "cpu" ? Math.round(55 + r() * 45) : 50; ok = acc >= fgNeed(dist); spend(g, 5); }
      else ok = r() < Math.max(.05, Math.min(.97, 1.02 - (dist - 18) * .018));
      if (ok) g.score[side] += 3;
      var kn = g.v >= KICK_V && g.kk ? lastName(g.kk[side].K.n) : "", out = { res: ok ? "fg" : "miss", side: side, dist: dist, acc: acc, text: (kn ? kn + "'s " : "") + dist + "-yard field goal is " + (ok ? "GOOD" : "NO GOOD") };
      g.log.push(out); endDrive(g, ok ? "ko" : Math.max(20, 107 - g.yd)); return fin(g, out);
    }
    var o = { res: "punt", side: side, text: "Punt" };
    if (g.v >= KICK_V && g.kk) {   // v24: the punter's leg sets the distance, his hang time cuts the return
      spend(g, 6); var Pn = g.kk[side].P, gross = Math.round(33 + (Pn.leg - 50) * .3 + r() * 10), at = g.yd + gross, ret = 0;
      if (at < 100 && at < 95) ret = Math.max(0, Math.round(9 - (Pn.hang - 50) * .2 + (r() - .5) * 6));
      var land = at >= 100 ? 100 : at - ret, pn = lastName(Pn.n);
      o.gross = gross; o.ret = ret; o.text = (pn ? pn + " punts " : "Punt ") + gross + " yds" + (at >= 100 ? " · touchback" : ret ? ", returned " + ret + " · ball at the " + yl(100 - land) + " (theirs)" : " · downed at the " + yl(100 - land) + " (theirs)");
      g.log.push(o); endDrive(g, land >= 100 ? 20 : 100 - land); return fin(g, o);
    }
    if (g.v >= 3) { spend(g, 6); var land = g.yd + 36 + Math.floor(r() * 10); o.text = land >= 100 ? "Punt · touchback" : "Punt downed at the " + yl(100 - land) + " (theirs)"; g.log.push(o); endDrive(g, land >= 100 ? 20 : 100 - land); return fin(g, o); }
    g.log.push(o); endDrive(g); return o;
  }
  // v19 clock: how long the CPU lets the clock run after an in-bounds play (0 = it used a timeout)
  function aiRunoff(g, play) {
    var lead = g.score.cpu - g.score.me, late = g.q === 4 && g.clk <= 150;
    if (late && lead > 0) return AI_MILK;
    var hurry = (late && lead <= 0) || (g.q === 2 && g.clk <= 50);
    if (!hurry) return RUNOFF;
    if (g.to && g.to.cpu > 0 && g.clk > 0 && ((g.q === 4 && g.clk <= 60) || (g.q === 2 && g.clk <= 35 && g.yd >= 45))) { g.to.cpu--; play.cto = true; return 0; }
    return AI_HURRY;
  }
  // v19 4th down: the score, the clock, the kick's odds and a little gambler in the bolder offenses
  function cpu4thAI(g) {
    var dist = fgDist(g), diff = g.score.cpu - g.score.me, late = (g.q === 4 && g.clk <= 150) || !!g.ot, r = rng(g.seed + "~c4" + g.plays);
    var st = g.teams.cpu.style, bold = (st === "option" || st === "power" || st === "spread" || st === "dual" ? .15 : 0) + (r() - .5) * .2, x = r();
    var inRange = dist <= 52, good = dist <= 45;
    if (late) {
      if (diff < 0) { if (diff >= -3 && good) return "fg"; if (g.yd >= 20 || g.clk <= 90 || g.ot) return "go"; return diff >= -8 && g.clk > 100 ? "punt" : "go"; }
      if (diff === 0) { if (good) return "fg"; if (g.togo <= 2 && g.yd >= 40) return "go"; return inRange && x < .5 ? "fg" : "punt"; }
      if (inRange && (diff <= 5 || good)) return "fg"; if (g.togo <= 1 && g.yd >= 60) return "go"; return "punt";
    }
    if (g.q === 2 && g.clk <= 20) return dist <= 55 ? "fg" : "punt";
    if (g.togo <= 2 && g.yd >= 95 && x < .45 + bold) return "go";      // 4th & goal at the 1 or 2
    if (g.togo <= 1 && g.yd >= 40 && x < .65 + bold) return "go";
    if (g.togo <= 2 && g.yd >= 50 && x < .45 + bold) return "go";
    if (g.togo <= 4 && g.yd >= 60 && dist > 40 && x < .2 + bold) return "go";
    if (diff <= -14 && g.q >= 3 && g.togo <= 5 && g.yd >= 40) return "go";
    if (inRange) return dist >= 48 && g.yd < 66 && x > .6 ? "punt" : "fg";
    return "punt";
  }
  function cpu4th(g) {
    if (g.v >= AI_V) return cpu4thAI(g);
    var dist = fgDist(g), diff = g.score.cpu - g.score.me;
    if (g.v >= 15) {
      if (g.q === 4 && g.clk <= 150 && diff < 0 && diff >= -8 && g.yd >= 35) return "go";   // late trailing by 1 score
      if (g.q === 4 && g.clk <= 90 && diff < 0 && g.yd >= 25) return "go";                   // desperation
      if (diff <= -9 && g.yd >= 45 && g.togo <= 4) return "go";                              // down 2+ scores past midfield
      if (g.togo <= 1 && g.yd >= 35) return "go";
    }
    if (g.togo <= 2 && g.yd >= 45) return "go";
    if (dist <= 50) return "fg";
    if (g.togo <= 1 && g.yd >= 35) return "go";
    return "punt";
  }
  // Replay a game from its seed and the human's call list (for checking results).
  function replay(seed, me, cpu, calls) {
    var g = newGame(seed, me, cpu), i = 0, guard = 0;
    while (!g.over && i < calls.length && guard++ < 400) {
      var c = calls[i++];
      if (g.need4th) { fourth(g, c); continue; }
      if (c === "go" || c === "fg" || c === "punt") continue;
      var p = runPlay(g, c);
      if (p && p.cpu4th) fourth(g, p.cpu4th);
    }
    return g;
  }

  // ── ladder rewards (first win over each team), and small repeat-win Scoins ──
  function allStarTeam(T, v) { var teams = [], A = T.as; for (var q = A.from; q <= A.to; q++) teams.push(cpuTeam(q, v));
    var used = {}, best = function (side, j) { var pos = SLOTS[side][j], cand = [];
        teams.forEach(function (t) { t[side].forEach(function (c, jj) { if (c && SLOTS[side][jj] === pos) cand.push(c); }); });
        cand.sort(function (a, b) { return b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
        for (var z = 0; z < cand.length; z++) { var key = cand[z].tm + "|" + cand[z].n; if (used[key]) continue; used[key] = 1;
          var c = JSON.parse(JSON.stringify(cand[z])); c.id = "as" + A.k + side[0] + j; c.ovr = Math.min(99, c.ovr + 3); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + 3); return c; } return null; };
    var off = SLOTS.off.map(function (p, j) { return best("off", j); }), def = SLOTS.def.map(function (p, j) { return best("def", j); });
    var out = { id: T.id, n: T.n, short: T.short, style: T.style, kit: T.kit, blurb: T.blurb, off: off, def: def, R: teamRatings(off, def), as: A };
    if (v >= MYTHIC_V) out.mv = true;
    return out; }
  function ladderReward(i) { if (CPU[i] && CPU[i].as) return { pack: "elite", coins: 150 + 150 * CPU[i].as.k }; return { pack: i >= Math.round(LADDER_N * 34 / 50) ? "elite" : i >= Math.round(LADDER_N * 16 / 50) ? "gold" : "silver", coins: 35 + 10 * i }; }
  var REPEAT_WIN = 6, REPEAT_PER_DAY = 2;
  // ── training: feed a spare player into another for +1 (max +5) ──
  var TRAIN_MAX = 5;
  // Crafting: two copies of the same real player (not named Legends or Mythics) make one card a tier up, +5 to OVR and every rating.
  // It stops at CRAFT_TOP (Legend): nothing becomes a Mythic this way.
  function craftKey(c) { return c && !c.lg && !c.my && c.r !== "m" && c.tm && c.n ? c.tm + "|" + c.n + "|" + c.pos : null; }
  function canCraft(a, b) { var k = craftKey(a); return !!(k && b && a.id !== b.id && k === craftKey(b) && a.r === b.r && ORDER.indexOf(a.r) >= 0 && ORDER.indexOf(a.r) < ORDER.indexOf(CRAFT_TOP)); }   // same player, same rarity
  function craftId(a, b) { var s2 = [a.id, b.id].sort().join("+"), h = 2166136261; for (var i = 0; i < s2.length; i++) { h ^= s2.charCodeAt(i); h = Math.imul(h, 16777619); } return "cx" + (h >>> 0).toString(36); }
  function craft(a, b) { if (!canCraft(a, b)) return null;
    var base = (a.ovr > b.ovr || (a.ovr === b.ovr && a.id < b.id)) ? a : b, c = JSON.parse(JSON.stringify(base));
    delete c.plus; c.id = craftId(a, b); c.r = ORDER[Math.max(ORDER.indexOf(a.r), ORDER.indexOf(b.r)) + 1];
    c.ovr = Math.min(99, base.ovr + 5); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + 5); c.cr = (base.cr || 0) + 1; return c; }
  // boosted: a trained card's ratings (Mythics can't be trained, so they are returned as they are)
  function trained(feed) { var n = {}; Object.keys(feed || {}).forEach(function (k) { var t = feed[k]; if (t) n[t] = Math.min(TRAIN_MAX, (n[t] || 0) + 1); }); return n; }
  function boosted(card, plus) { if (!card || !plus || card.r === "m") return card; var c = JSON.parse(JSON.stringify(card)); c.ovr = Math.min(99, c.ovr + plus); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + plus); c.plus = plus; return c; }

  // ════════════════════════════════════════════════════════════════════
  // CHEMISTRY (FC-style, 0–3 pips a player). A player earns points from the other starters
  // who share his school, his conference that season, and his decade; the three add up,
  // capped at 3 pips. Counts include the player himself. Made-up players and captains
  // (no real team) earn none and give none. Legends link through the school they're listed under.
  // Each side's pips (out of 21) lift that side's unit ratings by up to CHEM_BOOST.
  // Only your squad gets it (ladder teams are rated already), and only in games at CHEM_V or later,
  // so older saved games still replay exactly.
  // ════════════════════════════════════════════════════════════════════
  var CHEM_V = 16;                 // game version that turns the chemistry boost on
  var CHEM_TEAM = [2, 4, 6];       // starters from the same school (him included) for 1 / 2 / 3 points
  var CHEM_CONF = [3, 5, 8];       // same conference that season
  var CHEM_DECADE = [3, 5, 8];     // same decade (1990s, 2000s …)
  var CHEM_MAX = 3;                // pips a player can have
  var CHEM_BOOST = 3;              // a side with all 21 pips gets +3 to its unit ratings (scaled, rounded)
  var CHEM_INDY = true;            // Independents link with each other as if they were one conference
  // conference each team-season played in that year
  var CONF = {};
  ("navy63s:Independent pitt76s:Independent rut76s:Independent neb83s:Big_Eight bc84s:Independent mia87s:Independent nd88s:Independent uva89s:ACC " +
   "byu90s:WAC col90s:Big_Eight gt90s:ACC ecu91s:Independent sdsu92s:WAC fsu93s:ACC neb94s:Big_Eight psu94s:Big_Ten nw95s:Big_Ten fla96s:SEC " +
   "mrsh97s:MAC ten98s:SEC vt99s:Big_East wis99s:Big_Ten ou00s:Big_12 pur00s:Big_Ten mia01s:Big_East neb01s:Big_12 osu02s:Big_Ten ksu03s:Big_12 " +
   "usc03s:Pac-10 usc04s:Pac-10 utah04s:Mountain_West md05s:ACC tex05s:Big_12 boi06s:WAC lou06s:Big_East kan07s:Big_12 lsu07s:SEC miz07s:Big_12 " +
   "wvu07s:Big_East ariz08s:Pac-10 fla08s:SEC ttu08s:Big_12 utah08s:Mountain_West aub10s:SEC boi10s:WAC stan10s:Pac-10 tcu10s:Mountain_West " +
   "ark11s:SEC hou11s:C-USA lsu11s:SEC okst11s:Big_12 sc11s:SEC niu12s:MAC nd12s:Independent tamu12s:SEC van12s:SEC aub13s:SEC bay13s:Big_12 " +
   "clem13s:ACC fsu13s:ACC fres13s:Mountain_West msu13s:Big_Ten bay14s:Big_12 fsu14s:ACC msst14s:SEC osu14s:Big_Ten ore14s:Pac-12 bama15s:SEC " +
   "iowa15s:Big_Ten lou16s:ACC mich16s:Big_Ten wash16s:Pac-12 wvu16s:Big_12 wmu16s:MAC ncst17s:ACC ou17s:Big_12 ucf17s:American wis17s:Big_Ten " +
   "army18s:Independent clem18s:ACC uga18s:SEC lsu19s:SEC osu19s:Big_Ten bama20s:SEC isu20s:Big_12 cin21s:American wf21s:ACC uga22s:SEC " +
   "mich22s:Big_Ten tcu22s:Big_12 tul22s:American wash23s:Pac-12 asu24s:Big_12 byu24s:Big_12 ole24s:SEC psu24s:Big_Ten tex24s:SEC ucla24s:Big_Ten " +
   "ind25s:Big_Ten wf26s:ACC").split(" ").forEach(function (s) { var a = s.split(":"); CONF[a[0]] = a[1].replace(/_/g, " "); });
  var CONF_LINK = { "Pac-10": "Pac-12" };   // one conference under its older name
  function confOf(T) { return T && CONF[T.id] || ""; }
  // what a card links on, or null for a card with no real team
  function chemKey(c) {
    if (!c || !c.tm) return null; var T = teamOf(c.tm); if (!T || T.as) return null;
    var cf = confOf(T), yr = +T.n.slice(0, 4);
    var link = cf === "Independent" ? (CHEM_INDY ? "Independent" : "") : (CONF_LINK[cf] || cf);
    return { team: schoolOf(T), conf: cf, cl: link, dec: Math.floor(yr / 10) * 10 };
  }
  function chemPts(n, th) { return n >= th[2] ? 3 : n >= th[1] ? 2 : n >= th[0] ? 1 : 0; }
  // off / def: arrays of 7 cards in SLOTS order (missing = null).
  // Returns pips for every spot, each player's team/conf/decade points, and each side's boost.
  function chemistry(off, def) {
    off = off || []; def = def || [];
    var all = off.concat(def), keys = all.map(chemKey), cnt = { team: {}, cl: {}, dec: {} };
    keys.forEach(function (k) { if (!k) return; cnt.team[k.team] = (cnt.team[k.team] || 0) + 1; if (k.cl) cnt.cl[k.cl] = (cnt.cl[k.cl] || 0) + 1; cnt.dec[k.dec] = (cnt.dec[k.dec] || 0) + 1; });
    var who = keys.map(function (k) { if (!k) return null;
      var t = chemPts(cnt.team[k.team], CHEM_TEAM), f = k.cl ? chemPts(cnt.cl[k.cl], CHEM_CONF) : 0, d = chemPts(cnt.dec[k.dec], CHEM_DECADE);
      return { team: k.team, conf: k.conf, dec: k.dec, t: t, c: f, d: d, pips: Math.min(CHEM_MAX, t + f + d) }; });
    var pips = who.map(function (w) { return w ? w.pips : 0; });
    var po = pips.slice(0, 7).reduce(function (s, v) { return s + v; }, 0), pd = pips.slice(7).reduce(function (s, v) { return s + v; }, 0);
    var per = CHEM_MAX * 7;
    return { off: pips.slice(0, 7), def: pips.slice(7), who: who, offPips: po, defPips: pd, total: po + pd, max: per * 2,
             boostO: Math.round(CHEM_BOOST * po / per), boostD: Math.round(CHEM_BOOST * pd / per) };
  }
  // ════════════════════════════════════════════════════════════════════
  // v23 LINK CHEMISTRY (FIFA-style). Lines join neighbours in the lineup, offense and defense apart.
  // A line is green (2) for the same school, or the same conference AND decade; orange (1) for just
  // the conference or just the decade; red (0) for nothing shared. A player's pips (0-3) come from the
  // average of his lines, rounded (halves up); a line to an empty spot doesn't count. Each side's pips
  // (out of 21) give its boost exactly as before. Games before LINK_V keep the old squad-wide chemistry.
  // ════════════════════════════════════════════════════════════════════
  var LINK_V = 23;
  // v24: kickers and punters (special-teams cards; field goals, extra points, punts and kickoffs use them)
  var KICK_V = 24;
  var LINKS = {   // pairs of slot indexes (SLOTS order)
    off: [[2, 5], [5, 6], [6, 4], [4, 3], [5, 0], [6, 0], [0, 1]],    // WR-OL, OL-OL, OL-TE, TE-WR, both OL-QB, QB-RB
    def: [[4, 0], [0, 1], [1, 5], [0, 2], [1, 3], [2, 6], [3, 6]] };  // CB-DL, DL-DL, DL-CB, each DL-LB behind him, both LB-S
  function linkVal(a, b) { if (!a || !b) return 0;
    if (a.team === b.team) return 2; var cf = !!a.cl && a.cl === b.cl, dc = a.dec === b.dec; return cf && dc ? 2 : cf || dc ? 1 : 0; }
  function chemLinks(off, def) {
    off = off || []; def = def || []; var out = { off: [], def: [], who: [], links: { off: [], def: [] } };
    ["off", "def"].forEach(function (side) { var cs = side === "off" ? off : def, ks = SLOTS[side].map(function (p, i) { return chemKey(cs[i]); }), sum = [], deg = [], lines = [];
      for (var i = 0; i < 7; i++) { sum[i] = 0; deg[i] = 0; lines[i] = []; }
      LINKS[side].forEach(function (L) { var a = L[0], b = L[1]; if (!cs[a] || !cs[b]) { out.links[side].push({ a: a, b: b, v: -1 }); return; }
        var v = linkVal(ks[a], ks[b]); out.links[side].push({ a: a, b: b, v: v });
        sum[a] += v; sum[b] += v; deg[a]++; deg[b]++; lines[a].push({ to: b, v: v }); lines[b].push({ to: a, v: v }); });
      for (var j = 0; j < 7; j++) { var pp = cs[j] && deg[j] ? Math.floor((3 * sum[j] + deg[j]) / (2 * deg[j])) : 0; out[side].push(Math.min(CHEM_MAX, pp));
        var k = ks[j]; out.who.push(cs[j] ? { team: k ? k.team : "", conf: k ? k.conf : "", dec: k ? k.dec : 0, pips: out[side][j], lines: lines[j], link: true } : null); } });
    var po = out.off.reduce(function (s, v) { return s + v; }, 0), pd = out.def.reduce(function (s, v) { return s + v; }, 0), per = CHEM_MAX * 7;
    out.offPips = po; out.defPips = pd; out.total = po + pd; out.max = per * 2; out.boostO = Math.round(CHEM_BOOST * po / per); out.boostD = Math.round(CHEM_BOOST * pd / per);
    return out; }
  // ratings with the chemistry boost added (a copy; R itself is left alone)
  function chemRatings(R, ch) {
    var o = {}; for (var k in R) o[k] = R[k]; if (!ch) return o;
    ["pass", "run", "pro"].forEach(function (k) { o[k] += ch.boostO; });
    ["rush", "runD", "cov"].forEach(function (k) { o[k] += ch.boostD; });
    return o;
  }

  // ════════════════════════════════════════════════════════════════════
  // PLAY STYLES (FC-style traits). Every card carries 0–2 play styles, worked out from its id
  // and rarity, so nothing new is saved and old cards get them too. Higher rarity means more,
  // and a gold "+" version that does PS_PLUS times as much. The first style usually matches the
  // card's archetype; Legends always get theirs, as a "+". Every card has them; in games only
  // your squad's count unless PS_CPU is on.
  //   sim:  changes to simulated snaps (the CPU's drives against your defense), summed over a side
  //   live: changes to arcade snaps, for that one player
  // Only games at PS_V or later use them, so older saved games still replay exactly.
  // ════════════════════════════════════════════════════════════════════
  var PS_V = 17;                   // game version that turns play styles on
  var PS_PLUS = 1.8;               // a "+" play style does this many times the normal effect
  var PS_SIM = .4;                 // scales every sim number in the table below (a full Legend squad then shifts things about as much as full chemistry)
  var PS_LIVE = 1;                 // scales every live number in the table below
  var PS_ARCH = .7;                // chance a card's first play style is its archetype's
  var PS_CPU = false;              // true = ladder teams' players use theirs too (makes the ladder harder); false = your squad only, like chemistry
  var PS_RAR = {                   // how many play styles by rarity [fewest, most], and the chance the first one is a "+"
    c: { n: [0, 1], plus: 0 }, r: { n: [1, 1], plus: 0 }, e: { n: [1, 2], plus: .35 }, l: { n: [2, 2], plus: 1 },
    m: { n: [2, 2], plus: 1 } };   // Mythics: two styles, both gold "+" (the first always matches the card's archetype)
  // sim keys (offense): passComp deepComp shortComp (completion chance), sackDn intDn (chance), runYds inRun outRun (yards), bigRun bigPass (chance), fumDn (share of fumbles removed)
  // sim keys (defense): compDn deepCompDn shortCompDn sackUp intUp runDn bigRunDn bigPassDn fumUp
  // live keys: acc longAcc (throw spread cut; long = 20+ yards), pocket (sack chance cut), carSpd rteSpd (speed with the ball / on routes),
  //   brk juke (tackle-break chance), hands reach (catch chance / catch radius in yards), sep lagDn (ticks of separation),
  //   runBlk passBlk passRush runShed (rating points in blocks), sackHit tackle pick (chance)
  var PLAYSTYLES = {
    deepball:  { n: "Deep Ball",      ab: "DB", pos: "QB", arch: "Gunslinger",     d: "Deep throws land more often",          sim: { deepComp: .03 },               live: { longAcc: .25 } },
    pinpoint:  { n: "Pinpoint",       ab: "PP", pos: "QB", arch: "Field General",  d: "Tighter throws, fewer picks",          sim: { passComp: .012, intDn: .003 }, live: { acc: .15 } },
    quickrel:  { n: "Quick Release",  ab: "QR", pos: "QB", arch: "Game Manager",   d: "Gets the ball out before the rush",    sim: { sackDn: .012 },                live: { pocket: .08 } },
    escape:    { n: "Escape Artist",  ab: "EA", pos: "QB", arch: "Scrambler",      d: "Slips sacks and runs faster",          sim: { sackDn: .006, runYds: .25 },   live: { pocket: .05, carSpd: .025 } },
    trucker:   { n: "Trucker",        ab: "TR", pos: "RB", arch: "Bruiser",        d: "Runs through arm tackles",             sim: { inRun: .6 },                   live: { brk: .035 } },
    juke:      { n: "Juke Move",      ab: "JK", pos: "RB", arch: "Scatback",       d: "Jukes leave tacklers grabbing air",    sim: { outRun: .6 },                  live: { juke: .08 } },
    secure:    { n: "Ball Security",  ab: "BS", pos: "RB", arch: "Workhorse",      d: "Rarely fumbles, grinds out yards",     sim: { fumDn: .4, runYds: .25 },      live: { brk: .015 } },
    burst:     { n: "Burst",          ab: "BU", pos: "RB", arch: "Speedster",      d: "Hits the hole at top speed",           sim: { bigRun: .012 },                live: { carSpd: .03 } },
    burner:    { n: "Burner",         ab: "BN", pos: "WR", arch: "Deep Threat",    d: "Outruns coverage deep",                sim: { deepComp: .02, bigPass: .01 }, live: { rteSpd: .045 } },
    surehands: { n: "Sure Hands",     ab: "SH", pos: "WR", arch: "Possession",     d: "Holds on to tough catches",            sim: { passComp: .012 },              live: { hands: .05 } },
    route:     { n: "Route Runner",   ab: "RR", pos: "WR", arch: "Slot Man",       d: "Gets open on short routes",            sim: { shortComp: .025 },             live: { sep: 1 } },
    aerial:    { n: "Aerial",         ab: "AE", pos: "WR", arch: "Jump Ball",      d: "Wins jump balls",                      sim: { deepComp: .012, intDn: .003 }, live: { reach: .4 } },
    seam:      { n: "Seam Threat",    ab: "ST", pos: "TE", arch: "Receiving TE",   d: "Open over the middle",                 sim: { passComp: .01 },               live: { hands: .04, sep: 1 } },
    leadblk:   { n: "Lead Blocker",   ab: "LD", pos: "TE", arch: "Blocking TE",    d: "Opens running lanes",                  sim: { runYds: .3 },                  live: { runBlk: 3 } },
    anchor:    { n: "Anchor",         ab: "AN", pos: "OL", arch: "Pass Protector", d: "Holds up against the pass rush",       sim: { sackDn: .008 },                live: { passBlk: 4 } },
    grader:    { n: "Road Grader",    ab: "RG", pos: "OL", arch: "Road Grader",    d: "Drives defenders off the ball",        sim: { runYds: .35 },                 live: { runBlk: 4 } },
    mauler:    { n: "Mauler",         ab: "MA", pos: "OL", arch: "Mauler",         d: "Wins at the point of attack",          sim: { inRun: .4, sackDn: .004 },     live: { runBlk: 2, passBlk: 2 } },
    speedrush: { n: "Speed Rush",     ab: "SR", pos: "DL", arch: "Edge Rusher",    d: "Beats blockers to the QB",             sim: { sackUp: .01 },                 live: { passRush: 6, sackHit: .04 } },
    runwall:   { n: "Run Wall",       ab: "RW", pos: "DL", arch: "Run Stopper",    d: "Plugs running lanes",                  sim: { runDn: .35 },                  live: { runShed: 6 } },
    bullrush:  { n: "Bull Rush",      ab: "BR", pos: "DL", arch: "Power Rusher",   d: "Collapses the pocket",                 sim: { sackUp: .006, runDn: .2 },     live: { passRush: 3, runShed: 3 } },
    hitter:    { n: "Big Hitter",     ab: "BH", pos: "LB", arch: "Thumper",        d: "Sure tackles that jar the ball loose", sim: { runDn: .2, fumUp: .005 },      live: { tackle: .05 } },
    zonelb:    { n: "Zone Reader",    ab: "ZR", pos: "LB", arch: "Coverage LB",    d: "Takes away the middle",                sim: { shortCompDn: .02 },            live: { pick: .03, lagDn: 1 } },
    blitzer:   { n: "Blitz Master",   ab: "BM", pos: "LB", arch: "Blitzer",        d: "Times the snap on blitzes",            sim: { sackUp: .008 },                live: { sackHit: .05 } },
    shutdown:  { n: "Shutdown",       ab: "SD", pos: "CB", arch: "Lockdown",       d: "Sticks to the receiver",               sim: { compDn: .012 },                live: { lagDn: 1 } },
    ballhawk:  { n: "Ballhawk",       ab: "BK", pos: "CB", arch: "Ballhawk",       d: "Jumps routes for picks",               sim: { intUp: .005 },                 live: { pick: .05 } },
    press:     { n: "Press",          ab: "PR", pos: "CB", arch: "Press Corner",   d: "Jams receivers at the line",           sim: { shortCompDn: .025 },           live: { lagDn: 1, tackle: .02 } },
    centerfld: { n: "Center Fielder", ab: "CF", pos: "S",  arch: "Center Fielder", d: "Takes away the deep ball",             sim: { deepCompDn: .025, bigPassDn: .01 }, live: { pick: .03 } },
    enforcer:  { n: "Enforcer",       ab: "EN", pos: "S",  arch: "Enforcer",       d: "Stops runs before they break",         sim: { bigRunDn: .012 },              live: { tackle: .05 } },
    range:     { n: "Range",          ab: "RA", pos: "S",  arch: "Hybrid S",       d: "Covers ground sideline to sideline",   sim: { compDn: .008, runDn: .15 },    live: { lagDn: 1, tackle: .02 } }
  };
  var PS_BY_POS = {}; Object.keys(PLAYSTYLES).forEach(function (k) { var p = PLAYSTYLES[k].pos; (PS_BY_POS[p] = PS_BY_POS[p] || []).push(k); });
  // Own-only play styles: a player can carry them (PSTAT), but random rolls never pick them, so every older card keeps its styles.
  PLAYSTYLES.yac = { n: "YAC", ab: "YC", pos: "WR", arch: "", own: true, d: "Extra yards after the catch", sim: { bigPass: .008, passComp: .004 }, live: { carSpd: .035, brk: .02 } };
  PLAYSTYLES.disrupt = { n: "Disruptor", ab: "DS", pos: "DL", arch: "", own: true, d: "Blows up plays behind the line, forces fumbles", sim: { runDn: .25, fumUp: .006, sackUp: .003 }, live: { tackle: .03, passRush: 2 } };
  PLAYSTYLES.catcher = { n: "Pass Catcher", ab: "PC", pos: "RB", arch: "", own: true, d: "Sure hands on swings and screens", sim: { shortComp: .02 }, live: { hands: .05 } };
  // a card's play styles: [{ k, plus }], strongest first. Same card → same styles, on every phone and on the server.
  function playStyles(c) {
    if (!c || !c.pos || !PS_BY_POS[c.pos]) return [];
    if (typeof c.ps === "string" && !c.my) {   // a player's own play styles (new rated cards); the first is a "+" by rarity, as below
      var own0 = c.ps ? c.ps.split(",").filter(function (k) { return PLAYSTYLES[k] && PLAYSTYLES[k].pos === c.pos; }) : [], R0 = PS_RAR[c.r] || PS_RAR.c, r0 = rng("ps~" + c.id);
      var o0 = own0.map(function (k) { return { k: k, plus: false }; }); if (o0.length && r0() < R0.plus) o0[0].plus = true; return o0; }
    var lgk = c.lg || c.lgWas, R = PS_RAR[c.r] || PS_RAR.c, r = rng("ps~" + (c.my ? "my~" + c.my : lgk ? "lg~" + lgk : c.id)), n = between(r, R.n[0], R.n[1]), pool = PS_BY_POS[c.pos].slice(), out = [];
    if (c.isCaptain) n = Math.max(n, 1);
    var own = pool.filter(function (k) { return PLAYSTYLES[k].arch === c.arch; })[0];
    for (var i = 0; i < n && pool.length; i++) {
      var k = i === 0 && own && (lgk || c.my || r() < PS_ARCH) ? own : pick(r, pool);
      pool.splice(pool.indexOf(k), 1); out.push({ k: k, plus: false });
    }
    if (out.length && (lgk || c.my || r() < R.plus)) out[0].plus = true;
    if (c.my) out.forEach(function (s) { s.plus = true; });
    return out;
  }
  function psAdd(o, fx, mult) { for (var k in fx) o[k] = (o[k] || 0) + fx[k] * mult; }
  // one card's live effects (arcade)
  function psLive(c) { var o = {}; playStyles(c).forEach(function (s) { psAdd(o, PLAYSTYLES[s.k].live, (s.plus ? PS_PLUS : 1) * PS_LIVE); }); return o; }
  // a whole team's sim effects (cards: both sides, any order)
  function psSim(cards) { var o = {}; (cards || []).forEach(function (c) { playStyles(c).forEach(function (s) { psAdd(o, PLAYSTYLES[s.k].sim, (s.plus ? PS_PLUS : 1) * PS_SIM); }); }); return o; }
  function pfx(p, k) { return p && p.fx && p.fx[k] || 0; }

  var API = { schools: schools, schoolOf: schoolOf, FAV_SHARE: FAV_SHARE, rng: rng, SLOTS: SLOTS, POS: POS, AT: AT, RAR: RAR, CAPTAIN_OPTIONS: CAPTAIN_OPTIONS, PACKS: PACKS, ORDER: ORDER, makeCard: makeCard, makeCaptain: makeCaptain, rollPack: rollPack, sellValue: sellValue,
    teamRatings: teamRatings, CPU: CPU, cpuTeam: cpuTeam, OFF_PLAYS: OFF_PLAYS, DEF_PLAYS: DEF_PLAYS, MATCH: MATCH, newGame: newGame, runPlay: runPlay, fourth: fourth, cpu4th: cpu4th, cpuCall: cpuCall, replay: replay, fgDist: fgDist,
    ladderReward: ladderReward, REAL: REAL, skinOf: skinOf, SKIN_REAL: SKIN_REAL, canCraft: canCraft, craft: craft, craftId: craftId, craftKey: craftKey, preferOf: preferOf, favor: favor, teamDrop: teamDrop, DROPS_PER_DAY: DROPS_PER_DAY, LADDER_N: LADDER_N, ALLSTARS: ALLSTARS, teamDrops: teamDrops, realize: realize, unrealize: unrealize, ROSTERS: ROSTERS, ARC: ARC, DIRS: DIRS, FW: FW, TICK: TICK, arcStart: arcStart, arcStep: arcStep, arcApply: arcApply, arcRun: arcRun, cpuDrive: cpuDrive, replayArcade: replayArcade, carrier: carrier, LEGENDS: LEGENDS, legendCard: legendCard, MYTHICS: MYTHICS, mythicCard: mythicCard, mythicOf: mythicOf, mythicsOf: mythicsOf, maybeMythic: maybeMythic,
    MYTHIC_V: MYTHIC_V, MY_PACK: MY_PACK, MY_DROP: MY_DROP, MY_ALLSTAR: MY_ALLSTAR, CONVERT_LEGENDS: CONVERT_LEGENDS, convertLegend: convertLegend, CRAFT_TOP: CRAFT_TOP, REPEAT_WIN: REPEAT_WIN, REPEAT_PER_DAY: REPEAT_PER_DAY, TRAIN_MAX: TRAIN_MAX, trained: trained, boosted: boosted,
    chemistry: chemistry, chemRatings: chemRatings, chemKey: chemKey, confOf: confOf, CONF: CONF, CHEM_V: CHEM_V, CHEM_TEAM: CHEM_TEAM, CHEM_CONF: CHEM_CONF, CHEM_DECADE: CHEM_DECADE, CHEM_MAX: CHEM_MAX, CHEM_BOOST: CHEM_BOOST, CHEM_INDY: CHEM_INDY,
    PLAYSTYLES: PLAYSTYLES, PS_V: PS_V, PS_PLUS: PS_PLUS, PS_SIM: PS_SIM, PS_LIVE: PS_LIVE, PS_RAR: PS_RAR, PS_ARCH: PS_ARCH, PS_CPU: PS_CPU, playStyles: playStyles, psLive: psLive, psSim: psSim,
    krApply: krApply, PLAY_NAMES: PLAY_NAMES, pat: pat, patSetup2: patSetup2, patApply: patApply, settle: settle, fgNeed: fgNeed, kickNeed: kickNeed, RATE_V: RATE_V, RATE_W: RATE_W, RATE: RATE, rateOf: rateOf, ratedPick: ratedPick, PSTAT: PSTAT, ownStats: ownStats, PLAYSTYLES: PLAYSTYLES, PS_BY_POS: PS_BY_POS, bandOf: bandOf, rateFit: rateFit, starterStars: starterStars, starterKP: starterKP, STAR_POS: STAR_POS, buildPool: buildPool, kickers: kickers, WALKON: WALKON, KICK_V: KICK_V, ST_PACK: ST_PACK, specPool: specPool, SPEC: SPEC, QLEN: QLEN, RUNOFF: RUNOFF, yl: yl, AI_V: AI_V, LINK_V: LINK_V, LINKS: LINKS, chemLinks: chemLinks, AI_LOOKS: AI_LOOKS, PASS_V: PASS_V, PASS_K: PASS_K, PURSUIT_V: PURSUIT_V, FIRE_V: FIRE_V };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.BOWL8 = API;
})(typeof window !== "undefined" ? window : globalThis);
