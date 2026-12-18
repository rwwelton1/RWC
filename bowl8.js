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

  // ── rarity (abutting ranges, no overlap) ──
  var RAR = {
    c: { n: "Common", ovr: [55, 65], sell: 10,  col: "#9aa1ab" },
    r: { n: "Rare",   ovr: [66, 73], sell: 40,  col: "#3b82f6" },
    e: { n: "Epic",   ovr: [74, 85], sell: 150, col: "#a855f7" },
    l: { n: "Legend", ovr: [86, 96], sell: 600, col: "#f5b301" }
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
  // old: roll with earlier odds (true = before crafting, 2 = the first cut), only to recognise packs rolled back then
  // captainPos: optional "QB" | "RB" | "WR" for starter pack captain selection
  // favSchool: optional school name (e.g. "Wake Forest"). 3 of the 14 starters, captain included, come from it.
  function rollPack(tier, seed, prefer, old, captainPos, favSchool) {
    var T0 = PACKS[tier], T = old === 2 && T0.odds2 ? { cards: T0.cards, odds: T0.odds2, min: T0.min2 } : old && T0.odds1 ? { cards: T0.cards, odds: T0.odds1, min: T0.min1 } : T0, r = rng(seed + "~pack"), out = [];
    if (tier === "starter") {
      var all = SLOTS.off.concat(SLOTS.def);
      var eligible = CAPTAIN_OPTIONS.map(function (o) { return o.pos; });
      // the favorite school's players by position (null if no school given)
      var fp = favPool(favSchool);
      // the captain's position must be one this school has (Wake Forest has no QB, so RB or WR)
      var capOpts = fp ? eligible.filter(function (p) { return (fp[p] || []).length && all.indexOf(p) >= 0; }) : [];
      if (!capOpts.length) { fp = null; capOpts = eligible; }
      var chosenCap = capOpts.indexOf(captainPos) >= 0 ? captainPos : pick(r, capOpts);
      var matchingSlots = [];
      all.forEach(function (pos, idx) { if (pos === chosenCap) matchingSlots.push(idx); });
      var capIdx = matchingSlots.length ? pick(r, matchingSlots) : 0;
      // which slots get a favorite-school player: the captain, then random slots that school can fill
      var favSlots = {}, favN = Math.round(all.length * FAV_SHARE);
      if (fp) {
        favSlots[capIdx] = 1;
        var cand = [];
        all.forEach(function (pos, i) { if (i !== capIdx && (fp[pos] || []).length) cand.push(i); });
        while (Object.keys(favSlots).length < favN && cand.length) { var k = Math.floor(r() * cand.length); favSlots[cand[k]] = 1; cand.splice(k, 1); }
      }
      var taken = {};
      all.forEach(function (pos, i) {
        var sc = i === capIdx ? makeCaptain(seed + "s" + i, pos) : makeCard(seed + "s" + i, pos, "c");
        if (favSlots[i]) {
          var list = fp[pos].filter(function (p) { return !taken[p.n]; });
          if (!list.length) list = fp[pos];
          var p = pick(r, list); taken[p.n] = 1;
          out.push(putPlayer(sc, p));
        } else {
          out.push(fp ? realizeOutside(sc, sc.id, favSchool) : realize(sc, sc.id));
        }
      });
      return out;
    }
    for (var i = 0; i < T.cards; i++) out.push(maybeLegend(makeCard(seed + "c" + i, rollPos(r), rollRarity(r, T.odds)), seed + "c" + i));
    out = out.map(function (c, i) { return c.lg ? c : realize(c, c.id); });
    if (T.min) {   // guarantee: lift the best card up to the floor if nothing reached it
      var floor = ORDER.indexOf(T.min), best = 0;
      out.forEach(function (c, i) { if (ORDER.indexOf(c.r) > ORDER.indexOf(out[best].r)) best = i; });
      if (ORDER.indexOf(out[best].r) < floor) { out[best] = maybeLegend(makeCard(seed + "c" + best + "g", out[best].pos, T.min), seed + "c" + best + "g"); if (!out[best].lg) realize(out[best], out[best].id); }
    }
    if (prefer && prefer.length) out.forEach(function (c) { favor(c, prefer); });
    return out;
  }
  // ── Legends: one-of-a-kind cards from the ladder teams' real seasons. Real number, team
  //    and stat line; the name on the card is an invented nickname. ──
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
    { k: "ten98wr", team: "ten98", pos: "WR", num: null, name: "Peerless Price", sk: 4, nick: "Rocky Top Rocket",    ovr: 88, top: "spd",   arch: "Deep Threat",   line: "61 rec, 920 yds · national champions" },
    { k: "mich97cb",team: "mich97",pos: "CB", num: 2,  name: "Charles Woodson", sk: 4,nick: "Maize Shutdown",        ovr: 95, top: "cov",   arch: "Lockdown",      line: "8 INT · Heisman Trophy · national champions" },
    { k: "ore14qb", team: "ore14", pos: "QB", num: 8,  name: "Marcus Mariota", sk: 2, nick: "Island Lightning",      ovr: 95, top: "acc",   arch: "Scrambler",     line: "4,454 pass yds, 42 TD, 4 INT · 770 rush yds, 15 TD · Heisman" },
    { k: "usc04qb", team: "usc04", pos: "QB", num: 11, name: "Matt Leinart", sk: 0,   nick: "Trojan Lefty",          ovr: 92, top: "acc",   arch: "Field General", line: "3,322 pass yds, 33 TD · Heisman Trophy" },
    { k: "fla08qb", team: "fla08", pos: "QB", num: 15, name: "Tim Tebow", sk: 0,      nick: "Swamp Bulldozer",       ovr: 93, top: "spd",   arch: "Scrambler",     line: "2,746 pass yds, 30 TD · national champions" },
    { k: "bama11rb",team: "bama11",pos: "RB", num: 3,  name: "Trent Richardson", sk: 4,nick: "Tuscaloosa Truck",     ovr: 93, top: "pow",   arch: "Bruiser",       line: "1,679 rush yds, 21 TD · Doak Walker Award" },
    { k: "clem16qb",team: "clem16",pos: "QB", num: 4,  name: "Deshaun Watson", sk: 4, nick: "Upstate Closer",        ovr: 95, top: "acc",   arch: "Field General", line: "4,593 pass yds, 41 TD · title-game MVP" },
    { k: "tcu22qb", team: "tcu22", pos: "QB", num: null, name: "Max Duggan", sk: 0,   nick: "Frog Comeback Kid",     ovr: 88, top: "spd",   arch: "Scrambler",     line: "3,321 pass yds, 30 TD · Heisman runner-up" },
    { k: "nd12lb",  team: "nd12",  pos: "LB", num: 5,  name: "Manti Te'o", sk: 2,     nick: "Irish Hammer",          ovr: 90, top: "tackle",arch: "Thumper",       line: "113 tackles, 7 INT · Heisman runner-up" },
    { k: "fla96qb", team: "fla96", pos: "QB", num: 7,  name: "Danny Wuerffel", sk: 0, nick: "Fun 'n' Gun Trigger",   ovr: 92, top: "acc",   arch: "Field General", line: "3,625 pass yds, 39 TD · Heisman · national champions" },
    { k: "osu02s",  team: "osu02", pos: "S",  num: 2,  name: "Mike Doss", sk: 4,      nick: "Buckeye Enforcer",      ovr: 90, top: "tackle",arch: "Enforcer",      line: "107 tackles · Unanimous All-American · Fiesta Bowl MVP" },
    { k: "ou00qb",  team: "ou00",  pos: "QB", num: null, name: "Josh Heupel", sk: 0,  nick: "Sooner Lefty",          ovr: 91, top: "acc",   arch: "Field General", line: "3,392 pass yds, 20 TD · Heisman runner-up · national champions" },
    { k: "fsu93qb", team: "fsu93", pos: "QB", num: 17, name: "Charlie Ward", sk: 4,   nick: "Tallahassee Point Guard",ovr: 95, top: "spd",  arch: "Scrambler",     line: "3,032 pass yds, 27 TD, 4 INT · Heisman · national champions" },
    { k: "uga21dl", team: "uga21", pos: "DL", num: 99, name: "Jordan Davis", sk: 5,   nick: "Big Dawg in the Middle",ovr: 93, top: "pow",   arch: "Run Stopper",   line: "Outland Trophy · Bednarik Award · national champions" },
    { k: "mich23rb",team: "mich23",pos: "RB", num: 2,  name: "Blake Corum", sk: 4,    nick: "Big House Hammer",      ovr: 92, top: "pow",   arch: "Workhorse",     line: "1,245 rush yds, 27 TD · national champions" },
    { k: "bama20wr",team: "bama20",pos: "WR", num: 6,  name: "DeVonta Smith", sk: 4,  nick: "Slim Reaper",           ovr: 96, top: "route", arch: "Deep Threat",   line: "117 rec, 1,856 yds, 23 TD · Heisman" },
    { k: "osu24wr", team: "osu24", pos: "WR", num: 4,  name: "Jeremiah Smith", sk: 4, nick: "Buckeye Freak",         ovr: 94, top: "jump",  arch: "Jump Ball",     line: "76 rec, 1,315 yds, 15 TD · national champions" },
    { k: "ucf17qb", team: "ucf17", pos: "QB", num: null, name: "McKenzie Milton", sk: 2,nick: "Knight Magician",      ovr: 88, top: "acc",   arch: "Scrambler",     line: "4,037 pass yds, 37 TD · 13-0 season" },
    { k: "utah08qb",team: "utah08",pos: "QB", num: null, name: "Brian Johnson", sk: 4,  nick: "Wasatch General",      ovr: 87, top: "acc",   arch: "Game Manager",  line: "2,972 pass yds, 27 TD · 13-0, Sugar Bowl champions" },
    { k: "okst11wr",team: "okst11",pos: "WR", num: 81, name: "Justin Blackmon", sk: 4,nick: "Cowboy Catch Machine",  ovr: 93, top: "route", arch: "Possession",    line: "122 rec, 1,522 yds, 18 TD · Biletnikoff Award" },
    { k: "msu15qb", team: "msu15", pos: "QB", num: null, name: "Connor Cook", sk: 0,  nick: "Spartan Closer",        ovr: 87, top: "acc",   arch: "Game Manager",  line: "2,921 pass yds, 24 TD, 5 INT · Big Ten champions" },
    { k: "aub04qb", team: "aub04", pos: "QB", num: 17, name: "Jason Campbell", sk: 4, nick: "Plains Pilot",          ovr: 89, top: "acc",   arch: "Field General", line: "2,700 pass yds, 20 TD · 13-0 SEC champions" },
    { k: "tex09qb", team: "tex09", pos: "QB", num: 12, name: "Colt McCoy", sk: 0,     nick: "Hill Country Sharpshooter",ovr: 91, top: "acc",arch: "Field General", line: "3,521 pass yds, 27 TD · Big 12 champions" },
    { k: "lsu07dl", team: "lsu07", pos: "DL", num: null, name: "Glenn Dorsey", sk: 4, nick: "Bayou Wrecking Ball",   ovr: 94, top: "pow",   arch: "Run Stopper",   line: "Outland · Lombardi · Nagurski · national champions" },
    { k: "bama09rb",team: "bama09",pos: "RB", num: 22, name: "Mark Ingram", sk: 4,    nick: "Crimson Battering Ram", ovr: 92, top: "pow",   arch: "Workhorse",     line: "Heisman Trophy · national champions" },
    { k: "ou18qb",  team: "ou18",  pos: "QB", num: 1,  name: "Kyler Murray", sk: 3,   nick: "Sooner Lightning",      ovr: 96, top: "spd",   arch: "Scrambler",     line: "4,361 pass yds, 42 TD · 1,001 rush yds · Heisman" },
    { k: "osu19dl", team: "osu19", pos: "DL", num: 2,  name: "Chase Young", sk: 4,    nick: "Backfield Predator",    ovr: 95, top: "rush",  arch: "Edge Rusher",   line: "16.5 sacks · led the nation" },
    { k: "wf21qb",  team: "wf21",  pos: "QB", num: 10, name: "Sam Hartman", sk: 0,    nick: "Deacon Gunslinger",     ovr: 89, top: "arm",   arch: "Gunslinger",    line: "4,228 pass yds, 39 TD · ACC Atlantic champions" },
    { k: "utah04qb",team: "utah04",pos: "QB", num: null, name: "Alex Smith", sk: 0,   nick: "Ute Trailblazer",       ovr: 91, top: "acc",   arch: "Field General", line: "2,952 pass yds, 32 TD · 631 rush yds, 10 TD" },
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
  // A Legend-rarity pull has a 1 in 5 chance to be one of the Legends instead of a made-up player.
  function maybeLegend(card, seed) {
    if (!card || card.r !== "l") return card;
    var r = rng(seed + "~lg"); if (r() >= 1 / 5) return card;
    return legendCard(LEGENDS[Math.floor(r() * LEGENDS.length)], seed);
  }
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
    gt90:  "RB:William Bell,Stefen Scotton;WR:Bobby Rodriguez,Emmett Merchant;TE:Tom Covington;OL:Billy Chubbs,Darryl Jenkins,Jim Lavin,Mike Mooney,Joe Siffri;DL:Kevin Battle,Jerimiah McClary,Coleman Rudolph;LB:Marco Coleman,Calvin Tiggle,Jerrelle Williams,Marlon Williams;CB:Willie Clay,Thomas Balkcom;S:Curley Day",
    wf06:  "RB:Rich Belton;WR:Willie Idlette,Kenneth Moore/Slot Man,Nate Morton;TE:Zac Selmon;OL:Chris DeGeare,Louis Frazier,Arby Jones,Steve Justice,Steve Vallos;DL:Bryan Andrews,Jamil Smith,Zach Stukes,Jyles Tucker;LB:Jon Abbate,Stanley Arnoux,Aaron Curry;CB:Alphonso Smith,Patrick Ghee;S:Josh Gattis,Riley Swanson",
    boi06: "QB:Jared Zabransky#5;WR:Drisan James#11,Legedu Naanee#4,Jerard Rabb#1;TE:Derek Schouman;OL:Ryan Clady#79,Andrew Woodruff#60,Tad Miller#66;DL:Mike T. Williams#93,Nick Schlekeway#97,Andrew Browning#57,Ian Smart#90;LB:Korey Hall#25,Kyle Gingo#44,David Shields#43;CB:Orlando Scandrick#8,Kyle Wilson#22;S:Gerald Alexander#2,Marty Tadman#20",
    byu84: "RB:Lakei Heimuli,Kelly Smith;WR:Glen Kozlowski,Adam Haysbert,Mark Bellini;OL:Trevor Matich,Louis Wong;DL:Jim Herrmann,Shawn Knight;LB:Leon White,Kurt Gouveia,Marv Allen,Cary Whittingham;CB:Jeff Sprowls;S:Kyle Morrell",
    psu94: "QB:Kerry Collins;RB:Mike Archie;WR:Bobby Engram,Freddie Scott;TE:Kyle Brady;OL:Jeff Hartings,Bucky Greeley,Keith Conlin,Andre Johnson,Marco Rivera;DL:Vin Stewart;LB:Brian Gelzheiser#16,Phil Yeboah-Kodie;CB:Mark Tate;S:Kim Herring,Clint Holes,Cliff Dingle",
    neb95: "RB:Ahman Green/Speedster,Jeff Makovicka/Bruiser;WR:Clester Johnson,Reggie Baul;TE:Mark Gilman;OL:Chris Dishman,Aaron Taylor,Aaron Graham,Steve Ott,Eric Anderson;DL:Jason Peter,Jared Tomich;LB:Terrell Farley,Phil Ellis,Jay Foreman;CB:Michael Booker,Tyrone Williams;S:Mike Minter,Tony Veland",
    ten98: "QB:Tee Martin;RB:Travis Henry,Shawn Bryson;WR:Cedrick Wilson;TE:John Finlayson;OL:Chad Clifton,Cosey Coleman,Mercedes Hamilton,Jarvis Reado,Spencer Riley;DL:Shaun Ellis,Ron Green,Corey Terry,Darwin Walker;LB:Raynoch Thompson,Eric Westmoreland,Al Wilson;CB:Dwayne Goodrich,Steve Johnson;S:Deon Grant,Fred White",
    mich97:"QB:Brian Griese#14;RB:Chris Howard#8,Chris Floyd#7/Bruiser;WR:Tai Streets#86,Russell Shaw#4;TE:Jerame Tuman#80;OL:Jeff Backus#79,Steve Hutchinson#76,Zach Adami#68,Chris Ziemann#52,Jon Jansen#77;DL:Glen Steele#81,Josh Williams#91,Rob Renes;LB:James Hall#56,Sam Sword#93,Dhani Jones#55,Clint Copenhaver#43;CB:Andre Weathers#30;S:Tommy Hendricks#41,Marcus Ray",
    vt99:  "RB:Shyrone Stith,Jarrett Ferguson;WR:Andre Davis/Deep Threat,Ricky Hall;TE:Derek Carter;OL:Dave Kadela,Anthony Lambo,Matt Lehr,Josh Redding,Keith Short;DL:Carl Bradley,John Engelberger,Nat Williams;LB:Michael Hawkes,Jamel Smith,Ben Taylor;CB:Ike Charlton,Anthony Midget;S:Nick Sorensen,Cory Bird",
    ore14: "RB:Royce Freeman,Byron Marshall#9;WR:Devon Allen/Deep Threat,Darren Carrington,Keanon Lowe;TE:Johnny Mundt#83;OL:Hroniss Grasu#55,Jake Fisher#75,Hamani Stevens#54,Andre Yruretagoyena#72;DL:Arik Armstead#9,DeForest Buckner,Tony Washington#91;LB:Derrick Malone#22,Rodney Hardrick#48;CB:Ifo Ekpre-Olomu#14,Troy Hill;S:Erick Dargan",
    mia01: "QB:Ken Dorsey;RB:Najeh Davenport;WR:Andre Johnson,Kevin Beard;TE:Jeremy Shockey;OL:Bryant McKinnie,Sherko Haji-Rasouli,Brett Romberg,Martin Bibla,Joaquin Gonzalez;DL:Andrew Williams,Matt Walters,William Joseph,Jerome McDougle;LB:D.J. Williams,Jonathan Vilma,Chris Campbell;CB:Mike Rumph,Phillip Buchanon;S:James Lewis",
    usc04: "RB:Reggie Bush/Speedster,Lee Webb;WR:Steve Smith,Dwayne Jarrett;TE:Alex Holmes;OL:Sam Baker,John Drake,Ryan Kalil,Taitusi Lutui,Fred Matua;DL:Shaun Cody,Lawrence Jackson,Mike Patterson,Frostee Rucker;LB:Matt Grootegoed,Dallas Sartz,Lofa Tatupu;CB:Eric Wright,Justin Wyatt;S:Darnell Bing,Jason Leach",
    tex05: "RB:Selvin Young;WR:Brian Carter,Billy Pittman,Limas Sweed;TE:David Thomas;OL:Will Allen,Justin Blalock,Jonathan Scott,Lyle Sendlein,Kasey Studdard;DL:Tim Crowder,Frank Okam,Brian Robison,Rodrique Wright;LB:Rashad Bobino,Aaron Harris,Robert Killebrew;CB:Tarell Brown,Cedric Griffin;S:Michael Griffin",
    fla08: "RB:Chris Rainey/Speedster;WR:Percy Harvin/Slot Man,Louis Murphy,David Nelson;OL:Carl Johnson,Maurkice Pouncey,Mike Pouncey,Phil Trautwein,Jason Watkins;DL:Jermaine Cunningham,Lawrence Marsh,Terron Sanders,Justin Trattou;LB:Brandon Hicks,Brandon Spikes,Ryan Stamper;CB:Joe Haden,Janoris Jenkins;S:Ahmad Black,Major Wright",
    aub10: "RB:Michael Dyer;WR:Terrell Zachary,Kodi Burns,Darvin Adams;TE:Philip Lutzenkirchen;OL:Lee Ziemba,Mike Berry,Ryan Pugh,Byron Isom,Brandon Mosley;DL:Nosa Eguae,Zach Clayton,Antoine Carter;LB:Josh Bynes;CB:Demond Washington,Neiko Thorpe;S:Zac Etheridge,Mike McNeil",
    bama11:"QB:A.J. McCarron;WR:Marquis Maze,Darius Hanks;TE:Michael Williams;OL:Barrett Jones,Chance Warmack,William Vlachos,D.J. Fluker;DL:Josh Chapman;LB:Dont'a Hightower,C.J. Mosley,Courtney Upshaw,Nico Johnson;CB:Dre Kirkpatrick,DeQuan Menzie,Dee Milliner;S:Mark Barron,Robert Lester",
    fsu13: "RB:Devonta Freeman,Karlos Williams;WR:Rashad Greene,Kenny Shaw;TE:Nick O'Leary;OL:Cameron Erving,Bryan Stork,Josue Matias,Bobby Hart,Tre Jackson;DL:Timmy Jernigan,Mario Edwards;LB:Telvin Smith,Christian Jones;CB:P.J. Williams,Ronald Darby;S:Lamarcus Joyner,Terrence Brooks",
    clem16:"RB:Wayne Gallman;WR:Mike Williams/Jump Ball,Artavis Scott;TE:Jordan Leggett;OL:Mitch Hyatt,Tyrone Crowder,Jay Guillermo;DL:Christian Wilkins,Dexter Lawrence,Carlos Watkins,Clelin Ferrell;LB:Ben Boulware,Kendall Joseph;CB:Cordrea Tankersley;S:Jadar Johnson,Van Smith",
    lsu19: "RB:Clyde Edwards-Helaire;WR:Justin Jefferson,Terrace Marshall Jr.;TE:Thaddeus Moss;OL:Saahdiq Charles,Adrian Magee,Lloyd Cushenberry,Damien Lewis,Austin Deculus;DL:Neil Farrell Jr.,Tyler Shelvin,Rashard Lawrence;LB:Patrick Queen,Jacob Phillips,Damone Clark,K'Lavon Chaisson;CB:Derek Stingley Jr.,Kristian Fulton;S:Grant Delpit,JaCoby Stevens",
    tcu22: "RB:Kendre Miller,Emani Bailey#9;WR:Quentin Johnston/Jump Ball,Derius Davis/Deep Threat;TE:Jared Wiley#19;OL:Steve Avila,Alan Ali#56;DL:Dylan Horton,Caleb Fox#90;LB:Dee Winters,Johnny Hodges#57,Terrence Cooks#12;CB:Tre Tomlinson,Josh Newton#24;S:Mark Perry#3",
    nd12:  "QB:Everett Golson#5;RB:Theo Riddick#6,Cierre Wood#20;WR:T.J. Jones#7,John Goodman#81,Robby Toma#9;TE:Tyler Eifert#80/Receiving TE;OL:Zack Martin#70,Chris Watt#66,Braxston Cave#52,Mike Golic Jr.#57,Christian Lombard#74;DL:Stephon Tuitt#7,Louis Nix III#9,Kapron Lewis-Moore#89;LB:Prince Shembo#55,Danny Spond#13,Dan Fox#48;CB:Bennett Jackson#2,KeiVarae Russell#6;S:Zeke Motta#17,Matthias Farley#41",
    fla96: "RB:Fred Taylor#21,Elijah Williams#25;WR:Reidel Anthony#15,Ike Hilliard#19,Jacquez Green#5/Deep Threat;TE:Erron Kinney#83;OL:Jeff Mitchell,Donnie Young,Mo Collins,Zach Piller,Ryan Kalich;DL:Ed Chester#94,Reggie McGrew#92,Mike Moten#90,Tim Beauchamp#93;LB:Johnny Rutledge#58,Jevon Kearse#42/Blitzer,Mike Peterson#29,James Bates#44;CB:Fred Weary#24,Anthone Lott#9;S:Teako Brown#33,Lawrence Wright#4",
    osu02: "QB:Craig Krenzel;RB:Lydell Ross;WR:Michael Jenkins,Chris Gamble,Drew Carter;TE:Ben Hartsock;OL:Ivan Douglas,Adrien Clarke,Alex Stepanovich,Bryce Bishop,Shane Olivea;DL:Will Smith,Darrion Scott,Kenny Peterson,Tim Anderson;LB:Cie Grant,Matt Wilhelm,Robert Reynolds;CB:Chris Gamble,Dustin Fox;S:Donnie Nickey",
    ou00:  "RB:Quentin Griffin;WR:Antwone Savage,Andre Woolfolk,Curtis Fagan,Josh Norman;TE:Trent Smith;OL:Bubba Burcham,Scott Kempenich;DL:Ryan Fisher,Ramon Richardson,Corey Heinecke;LB:Rocky Calmus,Torrance Marshall,Roger Steffen;CB:Derrick Strait,Michael Thompson;S:Roy Williams/Enforcer,J. T. Thatcher,Brandon Everage",
    fsu93: "RB:Sean Jackson#35,William Floyd#44/Bruiser;WR:Tamarick Vanover#80/Deep Threat,Kez McCorvey#88,Matt Frier#12;OL:Juan Laureano#67,Lewis Tyre#66,Clay Shiver#53,Patrick McNeil#69,Forrest Conoly#79;DL:Toddrick McIntosh#94,Derrick Alexander#90,John Nance#57;LB:Derrick Brooks#10,Todd Rebol#37,Ken Alexander#36;CB:Clifton Abraham#2,Corey Sawyer#8;S:Richard Coes#16,Devin Bush#11",
    uga21: "QB:Stetson Bennett;RB:James Cook,Zamir White/Bruiser;WR:George Pickens;TE:John FitzPatrick;OL:Justin Shaffer,Jamaree Salyer;DL:Travon Walker,Devonte Wyatt;LB:Nakobe Dean,Quay Walker,Channing Tindall;CB:Derion Kendrick;S:Lewis Cine,Christopher Smith II",
    mich23:"QB:J. J. McCarthy;RB:Donovan Edwards;WR:Roman Wilson,Cornelius Johnson;TE:Colston Loveland,AJ Barner;OL:Zak Zinter,Drake Nugent,LaDarius Henderson;DL:Mason Graham,Kris Jenkins Jr.,Jaylen Harrell,Josaiah Stewart;LB:Junior Colson,Ernest Hausmann;CB:Will Johnson,Mike Sainristil;S:Rod Moore",
    bama20:"QB:Mac Jones;RB:Najee Harris;WR:Jaylen Waddle/Deep Threat,John Metchie III;TE:Miller Forristall;OL:Alex Leatherwood,Deonte Brown,Landon Dickerson,Emil Ekiyor Jr.,Evan Neal;DL:LaBryan Ray,D. J. Dale,Christian Barmore;LB:Will Anderson Jr./Blitzer,Dylan Moses,Christian Harris,Ben Davis;CB:Patrick Surtain II/Lockdown,Josh Jobe;S:Jordan Battle,Daniel Wright",
    osu24: "QB:Will Howard#18;RB:Quinshon Judkins#1,TreVeyon Henderson;WR:Emeka Egbuka#2,Carnell Tate#17;TE:Gee Scott Jr.#88;OL:Donovan Jackson#74,Austin Siereveld#67,Carson Hinzman#75,Tegra Tshabola#77,Josh Fryar#70;DL:JT Tuimoloau#44,Tyleik Williams#91,Ty Hamilton#58,Jack Sawyer#33;LB:Sonny Styles#6,Cody Simon#0;CB:Davison Igbinosun#1,Denzel Burke#10;S:Caleb Downs#2,Lathan Ransom#8",
    ucf17: "RB:Adrian Killins Jr./Speedster;WR:Tre'Quan Smith,Dredrick Snelson,Gabe Davis;TE:Jordan Akins,Jordan Franks;OL:Aaron Evans,Tate Hernley,Jordan Johnson,Wyatt Miller;DL:Jamiyus Pittman,Tony Guerad,Trysten Hill;LB:Shaquem Griffin,Pat Jasinski,Titus Davis;CB:Mike Hughes,Brandon Moore;S:Tre Neal,Kyle Gibson",
    utah08:"RB:Darrell Mack;WR:Bradon Godfrey,Freddie Brown,Brent Casteel;TE:Chris Joppru;OL:Zane Beadles,Caleb Schlauderaff,Zane Taylor,Robert Conley,Dustin Hensel;DL:Paul Kruger,Derrick Shelby,Greg Newman,Koa Misi;LB:Mike Wright,Chaz Walker;CB:Sean Smith,Brice McCain;S:Robert Johnson,Joe Dale",
    okst11:"QB:Brandon Weeden;RB:Joseph Randle,Jeremy Smith;WR:Josh Cooper,Hubert Anyiam,Tracy Moore;OL:Grant Garner,Levy Adcock,Lane Taylor,Nick Martinez,Jonathan Rush;DL:Jamie Blatnick,Richetti Jones,Nigel Nicholas,Christian Littlehead;LB:Shaun Lewis#11,Alex Elkins,Caleb Lavey;CB:Brodrick Brown#19,Justin Gilbert;S:Markelle Martin",
    msu15: "RB:L.J. Scott,Madre London;WR:Aaron Burbridge,Macgarrett Kings,R.J. Shelton;TE:Josiah Price;OL:Jack Allen,Jack Conklin;DL:Shilique Calhoun,Malik McDowell;LB:Riley Bullough,Ed Davis;CB:Vayante Copeland,Arjen Colquhoun;S:Demetrious Cox,Montae Nicholson",
    aub04: "RB:Carnell Williams#24/Speedster,Ronnie Brown#23/Bruiser;WR:Courtney Taylor#86,Ben Obomanu#2,Anthony Mix#9,Devin Aromashodu#1;TE:Cooper Wallace#8;OL:Marcus McNeill#73,Ben Grubbs#69,Danny Lindsey#68,Troy Reddick#66,Jeremy Ingle#67;DL:Bret Eddins#94,Stanley McClover#75,Tommy Jackson#58,Jay Ratliff#83;LB:Travis Williams#51,Kevin Sears#40,Antarrious Williams#31;CB:Carlos Rogers#14/Lockdown,David Irons#6;S:Junior Rosegreen#4,Will Herring#35",
    tex09: "RB:Tre' Newton,Cody Johnson/Bruiser;WR:Jordan Shipley,James Kirkendoll,Dan Buckner,Malcolm Williams;OL:Adam Ulatoski,Chris Hall,Charlie Tanner,Kyle Hix,Michael Huey;DL:Lamarr Houston,Sam Acho;LB:Sergio Kindle/Blitzer,Roddrick Muckelroy,Keenan Robinson,Emmanuel Acho;CB:Aaron Williams,Curtis Brown,Chykie Brown;S:Earl Thomas,Blake Gideon",
    lsu07: "QB:Matt Flynn;RB:Jacob Hester/Bruiser,Keiland Williams;WR:Early Doucet,Brandon LaFell,Demetrius Byrd;TE:Keith Zinger;OL:Herman Johnson,Ciron Black;DL:Ricky Jean-Francois,Kirston Pittman;LB:Ali Highsmith,Darry Beckwith;CB:Chevis Jackson;S:Craig Steltz,Chad Jones",
    bama09:"QB:Greg McElroy;WR:Julio Jones/Jump Ball,Mike McCoy;TE:Colin Peek;OL:Drew Davis,Mike Johnson;DL:Brandon Deaderick,Terrence Cody;LB:Rolando McClain,Cory Reamer;CB:Javier Arenas,Kareem Jackson;S:Justin Woodall",
    ou18:  "RB:Trey Sermon,Kennedy Brooks;WR:Marquise Brown/Deep Threat,CeeDee Lamb;TE:Grant Calcaterra;OL:Bobby Evans,Ben Powers,Creed Humphrey,Dru Samia,Cody Ford;DL:Kenneth Mann,Neville Gallimore,Amani Bledsoe;LB:Kenneth Murray,Curtis Bolton;CB:Tre Brown,Tre Norwood;S:Robert Barnes,Delarrin Turner-Yell",
    osu19: "QB:Justin Fields#1;RB:J. K. Dobbins#2,Master Teague#33;WR:Chris Olave#2,Binjimen Victor#9,K. J. Hill#14/Slot Man;TE:Jeremy Ruckert#88;OL:Thayer Munford#75,Jonah Jackson#73,Josh Myers#71,Wyatt Davis#52,Branden Bowen#76;DL:DaVon Hamilton#53,Jashon Cornell#9,Jonathon Cooper#18;LB:Pete Werner#30,Tuf Borland#33,Malik Harrison#39;CB:Jeff Okudah#1/Lockdown,Shaun Wade#24;S:Jordan Fuller#4,Brendon White#25",
    wf21:  "RB:Christian Beal-Smith,Christian Turner;WR:A. T. Perry/Deep Threat,Jaquarii Roberson,Taylor Morin,Donavon Greene;TE:Blake Whiteheart;OL:Zach Tom,Michael Jurgens,Sean Maginn;DL:Rondell Bothroyd,Miles Fox;LB:Luke Masterson,Ryan Smenda Jr.;CB:Ja'Sir Taylor;S:Nick Andersen,Traveon Redd",
    utah04:"RB:Marty Johnson;WR:Paris Warren,Steve Savoy,Travis LaTendresse,John Madsen;TE:Blake Burdette;OL:Tavo Tupola,David Dirkmaat,Jesse Boone,Chris Kemoeatu,Makai Aalona;DL:Sione Pouha,Steve Fifita,Jonathan Fanene,Marques Ledbetter;LB:Tommy Hackenbruck,Spencer Toone,Corey Dodds;CB:Ryan Smith,Bo Nagahi;S:Eric Weddle,Morgan Scalley",
    wash91:"QB:Billy Joe Hobert,Mark Brunell;RB:Jay Barry;WR:Mario Bailey,Orlando McKay;TE:Aaron Pierce;OL:Lincoln Kennedy,Ed Cunningham,Siupeli Malamala,Kris Rongen;LB:Dave Hoffmann,Donald Jones,Brett Collins,Chico Fraley;CB:Walter Bailey;S:Dana Hall",
    fla06: "RB:DeShawn Wynn#21;WR:Dallas Baker#81,Andre Caldwell#5,Jemalle Cornelius#6,Percy Harvin#8/Slot Man;TE:Tate Casey#84;OL:Phil Trautwein,Jim Tartt,Steve Rissler#79,Drew Miller,Carlton Medder;DL:Derrick Harvey#91,Jarvis Moss#94,Ray McDonald#95,Steven Harris#93;LB:Brandon Siler#40,Earl Everett#30,Brian Crum#13;CB:Reggie Lewis#22,Ryan Smith#28;S:Reggie Nelson#1,Tony Joiner#19",
    fsu23: "RB:Trey Benson;WR:Keon Coleman/Jump Ball,Johnny Wilson;TE:Jaheim Bell;OL:Maurice Smith,Casey Roddick,Robert Scott,Darius Washington;DL:Jared Verse,Braden Fiske;LB:Tatum Bethune;CB:Renardo Green,Jarrian Jones;S:Akeem Dent,Shyheim Brown",
    uga17: "QB:Jake Fromm;RB:Nick Chubb/Bruiser,Sony Michel;WR:Terry Godwin,Javon Wims,Mecole Hardman;TE:Isaac Nauta;OL:Isaiah Wynn,Lamont Gaillard,Andrew Thomas,Kendall Baker,Ben Cleveland;DL:Trenton Thompson,John Atkins,Jonathan Ledbetter;LB:Lorenzo Carter,Davin Bellamy,Natrez Patrick;CB:Deandre Baker,Aaron Davis;S:Dominick Sanders,J. R. Reed",
    osu14: "QB:J. T. Barrett,Cardale Jones;WR:Devin Smith/Deep Threat,Michael Thomas,Evan Spencer;TE:Jeff Heuerman;OL:Taylor Decker,Pat Elflein,Jacoby Boren,Billy Price,Darryl Baldwin;DL:Joey Bosa,Adolphus Washington,Michael Bennett;LB:Joshua Perry,Darron Lee,Curtis Grant;CB:Doran Grant,Eli Apple;S:Vonn Bell,Tyvis Powell",
    bama16:"QB:Jalen Hurts#2;RB:Damien Harris#34;WR:Calvin Ridley#3,ArDarius Stewart#13;TE:O. J. Howard#88;OL:Cam Robinson,Jonah Williams,Ross Pierschbacher,Bradley Bozeman,Alphonse Taylor;DL:Daron Payne#94,Dalvin Tomlinson;LB:Reuben Foster,Tim Williams#56,Ryan Anderson,Shaun Dion Hamilton;CB:Marlon Humphrey#26,Minkah Fitzpatrick#29;S:Ronnie Harrison#15,Eddie Jackson#4",
    clem18:"RB:Travis Etienne#9;WR:Hunter Renfrow#13/Slot Man,Tee Higgins,Justyn Ross;OL:Mitch Hyatt#75,Justin Falcinelli#50,Tremayne Anchrum#73;DL:Christian Wilkins#42,Clelin Ferrell#99,Dexter Lawrence#90,Austin Bryant#7;LB:Isaiah Simmons,Tre Lamar#57,Kendall Joseph#34;CB:Trayvon Mullen,A. J. Terrell",
    uga22: "QB:Stetson Bennett#13;RB:Kenny McIntosh#6;WR:Ladd McConkey#84,Marcus Rosemy-Jacksaint#1,Kearis Jackson#10;OL:Broderick Jones,Xavier Truss,Sedrick Van Pran-Granger,Tate Ratledge,Warren McClendon;DL:Nazir Stackhouse,Tramel Walthour;LB:Smael Mondon,Jamon Dumas-Johnson,Robert Beal Jr.;CB:Kelee Ringo,Kamari Lassiter;S:Christopher Smith II,Malaki Starks,Javon Bullard",
    ind25: "RB:Roman Hemby#1,Kaelon Black#8;WR:Elijah Sarratt#13,Omar Cooper#3,E.J. Williams#7;TE:Riley Nowakowski#37;OL:Carter Smith#65,Drew Evans#62,Pat Coogan#78,Bray Lynch#74,Adedamola Ajani#72;DL:Daniel Ndukwe#17,Mario Landino#97,Tyrique Tucker#95,Mikail Kamara#6;LB:Aiden Fisher#4,Rolijah Hardy#21;CB:D'Angelo Ponds#5,Jamari Sharpe#22,Devan Boykin#12;S:Louis Moore#7,Amare Ferrell#1"
  };
  var POOL = null, TEAMPOOL = {};
  function buildPool() {
    if (POOL) return POOL; POOL = {};
    Object.keys(ROSTERS).forEach(function (tid) { TEAMPOOL[tid] = {};
      ROSTERS[tid].split(";").forEach(function (grp) { var a = grp.split(":"), pos = a[0];
        a[1].split(",").forEach(function (s) { var m = /^([^#\/]+)(?:#(\d+))?(?:\/(.+))?$/.exec(s.trim()); if (!m) return;
          var p = { n: m[1].trim(), num: m[2] ? +m[2] : null, arch: m[3] || null, pos: pos, team: tid };
          (POOL[pos] = POOL[pos] || []).push(p); (TEAMPOOL[tid][pos] = TEAMPOOL[tid][pos] || []).push(p); }); }); });
    return POOL;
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
  function teamOf(id) { for (var i = 0; i < CPU.length; i++) if (CPU[i].id === id) return CPU[i]; return null; }
  function shortSeason(T) { return T ? T.n.replace(/^(\d{2})(\d{2}) (.*)$/, "$3 '$2") : ""; }
  // Skin tone (0 light … 5 dark) for real players, by name (or "team:name"). Looks only, never stats.
  var SKIN_REAL = {"William Bell":4,"Marco Coleman":4,"Willie Clay":4,"Calvin Tiggle":4,"Aaron Curry":4,"Alphonso Smith":4,"Josh Gattis":4,"Kenneth Moore":4,"Jyles Tucker":4,"Willie Idlette":4,"Ryan Clady":4,"Orlando Scandrick":4,"Kyle Wilson":4,"Legedu Naanee":4,"Gerald Alexander":4,"Drisan James":4,"Jerard Rabb":4,"Leon White":4,"Adam Haysbert":4,"Mike Archie":4,"Bobby Engram":4,"Freddie Scott":4,"Andre Johnson":4,"Mark Tate":4,"Kim Herring":4,"Ahman Green":4,"Clester Johnson":4,"Reggie Baul":4,"Terrell Farley":4,"Jay Foreman":4,"Michael Booker":4,"Tyrone Williams":4,"Mike Minter":4,"Tony Veland":4,"Tee Martin":4,"Travis Henry":4,"Shawn Bryson":4,"Cedrick Wilson":4,"Cosey Coleman":4,"Mercedes Hamilton":4,"Shaun Ellis":4,"Darwin Walker":4,"Raynoch Thompson":4,"Eric Westmoreland":4,"Al Wilson":4,"Dwayne Goodrich":4,"Deon Grant":4,"Chris Howard":4,"Chris Floyd":4,"Tai Streets":4,"Russell Shaw":4,"Josh Williams":4,"James Hall":4,"Sam Sword":4,"Dhani Jones":4,"Andre Weathers":4,"Tommy Hendricks":4,"Marcus Ray":4,"Shyrone Stith":4,"Jarrett Ferguson":4,"Andre Davis":4,"Ricky Hall":4,"Ike Charlton":4,"Anthony Midget":4,"Cory Bird":4,"Jamel Smith":4,"Royce Freeman":4,"Byron Marshall":4,"Devon Allen":4,"Darren Carrington":4,"Keanon Lowe":4,"Arik Armstead":4,"DeForest Buckner":4,"Tony Washington":4,"Derrick Malone":4,"Rodney Hardrick":4,"Troy Hill":4,"Erick Dargan":4,"Najeh Davenport":4,"Kevin Beard":4,"Bryant McKinnie":4,"Andrew Williams":4,"William Joseph":4,"Jerome McDougle":4,"D.J. Williams":4,"Jonathan Vilma":4,"Chris Campbell":4,"Mike Rumph":4,"Phillip Buchanon":4,"James Lewis":4,"Reggie Bush":4,"Steve Smith":4,"Dwayne Jarrett":4,"Alex Holmes":4,"Lawrence Jackson":4,"Mike Patterson":4,"Frostee Rucker":4,"Eric Wright":4,"Justin Wyatt":4,"Darnell Bing":4,"Jason Leach":4,"Selvin Young":4,"Billy Pittman":4,"Limas Sweed":4,"Justin Blalock":4,"Jonathan Scott":4,"Tim Crowder":4,"Frank Okam":4,"Rodrique Wright":4,"Rashad Bobino":4,"Aaron Harris":4,"Robert Killebrew":4,"Tarell Brown":4,"Cedric Griffin":4,"Michael Griffin":4,"Chris Rainey":4,"Percy Harvin":4,"Louis Murphy":4,"Carl Johnson":4,"Maurkice Pouncey":4,"Mike Pouncey":4,"Jermaine Cunningham":4,"Lawrence Marsh":4,"Brandon Hicks":4,"Brandon Spikes":4,"Ryan Stamper":4,"Joe Haden":4,"Janoris Jenkins":4,"Ahmad Black":4,"Major Wright":4,"Michael Dyer":4,"Terrell Zachary":4,"Kodi Burns":4,"Darvin Adams":4,"Byron Isom":4,"Antoine Carter":4,"Josh Bynes":4,"Demond Washington":4,"Neiko Thorpe":4,"Zac Etheridge":4,"Mike McNeil":4,"Marquis Maze":4,"Darius Hanks":4,"Michael Williams":4,"Chance Warmack":4,"D.J. Fluker":4,"Josh Chapman":4,"Dont'a Hightower":4,"C.J. Mosley":4,"Courtney Upshaw":4,"Nico Johnson":4,"Dre Kirkpatrick":4,"DeQuan Menzie":4,"Dee Milliner":4,"Mark Barron":4,"Robert Lester":4,"Devonta Freeman":4,"Karlos Williams":4,"Rashad Greene":4,"Kenny Shaw":4,"Cameron Erving":4,"Bobby Hart":4,"Tre Jackson":4,"Timmy Jernigan":4,"Mario Edwards":4,"Telvin Smith":4,"Christian Jones":4,"P.J. Williams":4,"Ronald Darby":4,"Lamarcus Joyner":4,"Terrence Brooks":4,"Wayne Gallman":4,"Mike Williams":4,"Artavis Scott":4,"Jordan Leggett":4,"Tyrone Crowder":4,"Christian Wilkins":4,"Carlos Watkins":4,"Clelin Ferrell":4,"Kendall Joseph":4,"Cordrea Tankersley":4,"Jadar Johnson":4,"Van Smith":4,"Clyde Edwards-Helaire":4,"Justin Jefferson":4,"Terrace Marshall Jr.":4,"Thaddeus Moss":4,"Saahdiq Charles":4,"Adrian Magee":4,"Lloyd Cushenberry":4,"Damien Lewis":4,"Austin Deculus":4,"Neil Farrell Jr.":4,"Tyler Shelvin":4,"Rashard Lawrence":4,"Patrick Queen":4,"Jacob Phillips":4,"Damone Clark":4,"K'Lavon Chaisson":4,"Derek Stingley Jr.":4,"Kristian Fulton":4,"Grant Delpit":4,"JaCoby Stevens":4,"Kendre Miller":4,"Emani Bailey":4,"Quentin Johnston":4,"Derius Davis":4,"Dylan Horton":4,"Dee Winters":4,"Johnny Hodges":4,"Terrence Cooks":4,"Tre Tomlinson":4,"Josh Newton":4,"Mark Perry":4,"Everett Golson":4,"Theo Riddick":4,"Cierre Wood":4,"T.J. Jones":4,"Stephon Tuitt":4,"Louis Nix III":4,"Kapron Lewis-Moore":4,"Prince Shembo":4,"Bennett Jackson":4,"KeiVarae Russell":4,"Matthias Farley":4,"Fred Taylor":4,"Elijah Williams":4,"Reidel Anthony":4,"Ike Hilliard":4,"Jacquez Green":4,"Erron Kinney":4,"Mo Collins":4,"Ed Chester":4,"Reggie McGrew":4,"Johnny Rutledge":4,"Jevon Kearse":4,"Mike Peterson":4,"Fred Weary":4,"Anthone Lott":4,"Teako Brown":4,"Lawrence Wright":4,"Lydell Ross":4,"Michael Jenkins":4,"Chris Gamble":4,"Drew Carter":4,"Adrien Clarke":4,"Will Smith":4,"Darrion Scott":4,"Kenny Peterson":4,"Cie Grant":4,"Robert Reynolds":4,"Quentin Griffin":4,"Antwone Savage":4,"Andre Woolfolk":4,"Curtis Fagan":4,"Torrance Marshall":4,"Derrick Strait":4,"Michael Thompson":4,"Roy Williams":4,"Brandon Everage":4,"Sean Jackson":4,"William Floyd":4,"Tamarick Vanover":4,"Kez McCorvey":4,"Derrick Alexander":4,"Derrick Brooks":4,"Clifton Abraham":4,"Corey Sawyer":4,"Devin Bush":4,"James Cook":4,"Zamir White":4,"George Pickens":4,"Justin Shaffer":4,"Jamaree Salyer":4,"Travon Walker":4,"Devonte Wyatt":4,"Nakobe Dean":4,"Quay Walker":4,"Channing Tindall":4,"Derion Kendrick":4,"Lewis Cine":4,"Christopher Smith II":4,"Donovan Edwards":4,"Roman Wilson":4,"Cornelius Johnson":4,"LaDarius Henderson":4,"Kris Jenkins Jr.":4,"Jaylen Harrell":4,"Josaiah Stewart":4,"Junior Colson":4,"Will Johnson":4,"Mike Sainristil":4,"Rod Moore":4,"Najee Harris":4,"Jaylen Waddle":4,"John Metchie III":4,"Alex Leatherwood":4,"Deonte Brown":4,"Emil Ekiyor Jr.":4,"Evan Neal":4,"LaBryan Ray":4,"D. J. Dale":4,"Christian Barmore":4,"Will Anderson Jr.":4,"Dylan Moses":4,"Christian Harris":4,"Ben Davis":4,"Patrick Surtain II":4,"Josh Jobe":4,"Jordan Battle":4,"Daniel Wright":4,"Quinshon Judkins":4,"TreVeyon Henderson":4,"Emeka Egbuka":4,"Carnell Tate":4,"Gee Scott Jr.":4,"Donovan Jackson":4,"Tyleik Williams":4,"Ty Hamilton":4,"Sonny Styles":4,"Cody Simon":4,"Denzel Burke":4,"Caleb Downs":4,"Lathan Ransom":4,"Adrian Killins Jr.":4,"Tre'Quan Smith":4,"Dredrick Snelson":4,"Gabe Davis":4,"Jordan Akins":4,"Aaron Evans":4,"Jamiyus Pittman":4,"Trysten Hill":4,"Shaquem Griffin":4,"Titus Davis":4,"Mike Hughes":4,"Brandon Moore":4,"Tre Neal":4,"Kyle Gibson":4,"Darrell Mack":4,"Freddie Brown":4,"Derrick Shelby":4,"Sean Smith":4,"Brice McCain":4,"Robert Johnson":4,"Joseph Randle":4,"Jeremy Smith":4,"Tracy Moore":4,"Richetti Jones":4,"Shaun Lewis":4,"Brodrick Brown":4,"Justin Gilbert":4,"Markelle Martin":4,"L.J. Scott":4,"Madre London":4,"Aaron Burbridge":4,"Macgarrett Kings":4,"R.J. Shelton":4,"Shilique Calhoun":4,"Malik McDowell":4,"Ed Davis":4,"Vayante Copeland":4,"Arjen Colquhoun":4,"Demetrious Cox":4,"Montae Nicholson":4,"Carnell Williams":4,"Ronnie Brown":4,"Courtney Taylor":4,"Ben Obomanu":4,"Anthony Mix":4,"Devin Aromashodu":4,"Marcus McNeill":4,"Ben Grubbs":4,"Stanley McClover":4,"Tommy Jackson":4,"Travis Williams":4,"Carlos Rogers":4,"David Irons":4,"Junior Rosegreen":4,"Tre' Newton":4,"Cody Johnson":4,"Malcolm Williams":4,"Dan Buckner":4,"Lamarr Houston":4,"Sergio Kindle":4,"Roddrick Muckelroy":4,"Keenan Robinson":4,"Aaron Williams":4,"Curtis Brown":4,"Chykie Brown":4,"Earl Thomas":4,"Keiland Williams":4,"Early Doucet":4,"Brandon LaFell":4,"Demetrius Byrd":4,"Herman Johnson":4,"Ciron Black":4,"Ricky Jean-Francois":4,"Kirston Pittman":4,"Ali Highsmith":4,"Darry Beckwith":4,"Chevis Jackson":4,"Chad Jones":4,"Julio Jones":4,"Mike McCoy":4,"Mike Johnson":4,"Brandon Deaderick":4,"Terrence Cody":4,"Rolando McClain":4,"Javier Arenas":4,"Kareem Jackson":4,"Justin Woodall":4,"Trey Sermon":4,"Kennedy Brooks":4,"Marquise Brown":4,"CeeDee Lamb":4,"Bobby Evans":4,"Cody Ford":4,"Neville Gallimore":4,"Amani Bledsoe":4,"Kenneth Murray":4,"Curtis Bolton":4,"Tre Brown":4,"Tre Norwood":4,"Robert Barnes":4,"Delarrin Turner-Yell":4,"Justin Fields":4,"J. K. Dobbins":4,"Master Teague":4,"Chris Olave":4,"Binjimen Victor":4,"K. J. Hill":4,"Thayer Munford":4,"Jonah Jackson":4,"Wyatt Davis":4,"DaVon Hamilton":4,"Jashon Cornell":4,"Jonathon Cooper":4,"Malik Harrison":4,"Jeff Okudah":4,"Shaun Wade":4,"Jordan Fuller":4,"Brendon White":4,"Christian Beal-Smith":4,"Christian Turner":4,"A. T. Perry":4,"Jaquarii Roberson":4,"Donavon Greene":4,"Ja'Sir Taylor":4,"Traveon Redd":4,"Marty Johnson":4,"Paris Warren":4,"Steve Savoy":4,"Mario Bailey":4,"Orlando McKay":4,"Lincoln Kennedy":4,"Donald Jones":4,"Walter Bailey":4,"Dana Hall":4,"DeShawn Wynn":4,"Dallas Baker":4,"Andre Caldwell":4,"Jemalle Cornelius":4,"Derrick Harvey":4,"Jarvis Moss":4,"Ray McDonald":4,"Brandon Siler":4,"Earl Everett":4,"Reggie Lewis":4,"fla06:Ryan Smith":4,"Reggie Nelson":4,"Tony Joiner":4,"Trey Benson":4,"Keon Coleman":4,"Johnny Wilson":4,"Jaheim Bell":4,"Maurice Smith":4,"Robert Scott":4,"Darius Washington":4,"Tatum Bethune":4,"Renardo Green":4,"Jarrian Jones":4,"Akeem Dent":4,"Shyheim Brown":4,"Nick Chubb":4,"Sony Michel":4,"Terry Godwin":4,"Javon Wims":4,"Mecole Hardman":4,"Isaiah Wynn":4,"Lamont Gaillard":4,"Andrew Thomas":4,"Kendall Baker":4,"Ben Cleveland":4,"Trenton Thompson":4,"John Atkins":4,"Jonathan Ledbetter":4,"Lorenzo Carter":4,"Davin Bellamy":4,"Natrez Patrick":4,"Deandre Baker":4,"Aaron Davis":4,"Dominick Sanders":4,"J. R. Reed":4,"J. T. Barrett":4,"Cardale Jones":4,"Devin Smith":4,"Michael Thomas":4,"Evan Spencer":4,"Darryl Baldwin":4,"Adolphus Washington":4,"Michael Bennett":4,"Joshua Perry":4,"Darron Lee":4,"Curtis Grant":4,"Doran Grant":4,"Eli Apple":4,"Vonn Bell":4,"Tyvis Powell":4,"Jalen Hurts":4,"Damien Harris":4,"Calvin Ridley":4,"ArDarius Stewart":4,"O. J. Howard":4,"Cam Robinson":4,"Alphonse Taylor":4,"Daron Payne":4,"Dalvin Tomlinson":4,"Reuben Foster":4,"Tim Williams":4,"Ryan Anderson":4,"Shaun Dion Hamilton":4,"Marlon Humphrey":4,"Minkah Fitzpatrick":4,"Ronnie Harrison":4,"Eddie Jackson":4,"Travis Etienne":4,"Tee Higgins":4,"Justyn Ross":4,"Tremayne Anchrum":4,"Austin Bryant":4,"Isaiah Simmons":4,"Tre Lamar":4,"Trayvon Mullen":4,"A. J. Terrell":4,"Kenny McIntosh":4,"Marcus Rosemy-Jacksaint":4,"Kearis Jackson":4,"Broderick Jones":4,"Sedrick Van Pran-Granger":4,"Warren McClendon":4,"Nazir Stackhouse":4,"Tramel Walthour":4,"Smael Mondon":4,"Jamon Dumas-Johnson":4,"Robert Beal Jr.":4,"Kelee Ringo":4,"Kamari Lassiter":4,"Malaki Starks":4,"Javon Bullard":4,"Roman Hemby":4,"Kaelon Black":4,"Elijah Sarratt":4,"Omar Cooper":4,"E.J. Williams":4,"D'Angelo Ponds":4,"Louis Moore":4,"Amare Ferrell":4,"Daniel Ndukwe":4,"Mikail Kamara":4,"Phil Yeboah-Kodie":5,"Ifo Ekpre-Olomu":5,"Dexter Lawrence":5,"Nosa Eguae":5,"Tegra Tshabola":5,"Davison Igbinosun":5,"Hubert Anyiam":5,"Sam Acho":5,"Emmanuel Acho":5,"Josue Matias":3,"Lakei Heimuli":2,"Kurt Gouveia":2,"Hamani Stevens":2,"Taitusi Lutui":2,"Fred Matua":2,"Lofa Tatupu":2,"Robby Toma":2,"JT Tuimoloau":2,"Koa Misi":2,"Dru Samia":2,"Tavo Tupola":2,"Chris Kemoeatu":2,"Makai Aalona":2,"Sione Pouha":2,"Steve Fifita":2,"Jonathan Fanene":2,"Bo Nagahi":2,"Siupeli Malamala":2,"Louis Wong":1,"Marco Rivera":1,"Sherko Haji-Rasouli":1,"Joaquin Gonzalez":1,"Steve Avila":1,"Juan Laureano":1,"Coleman Rudolph":0,"Jon Abbate":0,"Steve Justice":0,"Steve Vallos":0,"Riley Swanson":0,"Jared Zabransky":0,"Korey Hall":0,"Marty Tadman":0,"Andrew Woodruff":0,"Derek Schouman":0,"Glen Kozlowski":0,"Trevor Matich":0,"Kyle Morrell":0,"Mark Bellini":0,"Cary Whittingham":0,"Jim Herrmann":0,"Kerry Collins":0,"Kyle Brady":0,"Jeff Hartings":0,"Brian Gelzheiser":0,"Keith Conlin":0,"Bucky Greeley":0,"Jeff Makovicka":0,"Mark Gilman":0,"Aaron Taylor":0,"Aaron Graham":0,"Jason Peter":0,"Jared Tomich":0,"Phil Ellis":0,"Steve Ott":0,"Chad Clifton":0,"Spencer Riley":0,"John Finlayson":0,"Brian Griese":0,"Jerame Tuman":0,"Jeff Backus":0,"Steve Hutchinson":0,"Zach Adami":0,"Chris Ziemann":0,"Jon Jansen":0,"Glen Steele":0,"Rob Renes":0,"Clint Copenhaver":0,"Dave Kadela":0,"Matt Lehr":0,"John Engelberger":0,"Ben Taylor":0,"Nick Sorensen":0,"Johnny Mundt":0,"Hroniss Grasu":0,"Jake Fisher":0,"Andre Yruretagoyena":0,"Ken Dorsey":0,"Jeremy Shockey":0,"Brett Romberg":0,"Martin Bibla":0,"Matt Walters":0,"Sam Baker":0,"Ryan Kalil":0,"Matt Grootegoed":0,"Dallas Sartz":0,"David Thomas":0,"Lyle Sendlein":0,"Kasey Studdard":0,"Brian Robison":0,"David Nelson":0,"Phil Trautwein":0,"Justin Trattou":0,"Philip Lutzenkirchen":0,"Lee Ziemba":0,"Ryan Pugh":0,"A.J. McCarron":0,"Barrett Jones":0,"William Vlachos":0,"Nick O'Leary":0,"Bryan Stork":0,"Mitch Hyatt":0,"Ben Boulware":0,"Jared Wiley":0,"John Goodman":0,"Tyler Eifert":0,"Zack Martin":0,"Chris Watt":0,"Braxston Cave":0,"Mike Golic Jr.":0,"Christian Lombard":0,"Danny Spond":0,"Dan Fox":0,"Zeke Motta":0,"Jeff Mitchell":0,"Zach Piller":0,"James Bates":0,"Craig Krenzel":0,"Ben Hartsock":0,"Alex Stepanovich":0,"Shane Olivea":0,"Tim Anderson":0,"Matt Wilhelm":0,"Dustin Fox":0,"Donnie Nickey":0,"Trent Smith":0,"Rocky Calmus":0,"J. T. Thatcher":0,"Matt Frier":0,"Clay Shiver":0,"Todd Rebol":0,"Stetson Bennett":0,"John FitzPatrick":0,"J. J. McCarthy":0,"Colston Loveland":0,"AJ Barner":0,"Zak Zinter":0,"Drake Nugent":0,"Mason Graham":0,"Ernest Hausmann":0,"Mac Jones":0,"Miller Forristall":0,"Landon Dickerson":0,"Will Howard":0,"Austin Siereveld":0,"Carson Hinzman":0,"Josh Fryar":0,"Jack Sawyer":0,"Tate Hernley":0,"Wyatt Miller":0,"Pat Jasinski":0,"Brent Casteel":0,"Zane Beadles":0,"Caleb Schlauderaff":0,"Paul Kruger":0,"Brandon Weeden":0,"Josh Cooper":0,"Levy Adcock":0,"Lane Taylor":0,"Jamie Blatnick":0,"Caleb Lavey":0,"Grant Garner":0,"Josiah Price":0,"Jack Allen":0,"Jack Conklin":0,"Riley Bullough":0,"Jay Ratliff":0,"Will Herring":0,"Danny Lindsey":0,"Jordan Shipley":0,"Adam Ulatoski":0,"Chris Hall":0,"Charlie Tanner":0,"Blake Gideon":0,"Matt Flynn":0,"Jacob Hester":0,"Craig Steltz":0,"Greg McElroy":0,"Colin Peek":0,"Cory Reamer":0,"Grant Calcaterra":0,"Ben Powers":0,"Creed Humphrey":0,"Jeremy Ruckert":0,"Josh Myers":0,"Branden Bowen":0,"Pete Werner":0,"Tuf Borland":0,"Taylor Morin":0,"Blake Whiteheart":0,"Zach Tom":0,"Michael Jurgens":0,"Sean Maginn":0,"Luke Masterson":0,"Nick Andersen":0,"Travis LaTendresse":0,"John Madsen":0,"Eric Weddle":0,"Morgan Scalley":0,"Spencer Toone":0,"Tommy Hackenbruck":0,"Billy Joe Hobert":0,"Mark Brunell":0,"Ed Cunningham":0,"Dave Hoffmann":0,"Chico Fraley":0,"Steve Rissler":0,"Drew Miller":0,"Casey Roddick":0,"Jared Verse":0,"Braden Fiske":0,"Jake Fromm":0,"Isaac Nauta":0,"Jeff Heuerman":0,"Taylor Decker":0,"Pat Elflein":0,"Jacoby Boren":0,"Billy Price":0,"Joey Bosa":0,"Jonah Williams":0,"Ross Pierschbacher":0,"Bradley Bozeman":0,"Hunter Renfrow":0,"Justin Falcinelli":0,"Ladd McConkey":0,"Tate Ratledge":0,"Riley Nowakowski":0,"Carter Smith":0,"Pat Coogan":0,"Bray Lynch":0,"Aiden Fisher":0};
  function skinOf(c) { if (!c) return 0; if (c.lg && c.look) return c.look.skin || 0; var v = SKIN_REAL[(c.tm || "") + ":" + c.n]; if (v == null) v = SKIN_REAL[c.n]; return v != null ? v : (c.look ? c.look.skin || 0 : 0); }
  // Put a real player's name on a card (stats untouched). Same card id → same player, everywhere.
  function realize(c, seed) {
    if (!REAL || !c) return c;
    if (c.lg) {   // Legends: real name, number and team colors
      var L = null; for (var li = 0; li < LEGENDS.length; li++) if (LEGENDS[li].k === c.lg) L = LEGENDS[li];
      if (!L || !L.name) return c; var LT = teamOf(L.team);
      c.n = L.name; c.num = L.num; c.tm = L.team; if (LT) { c.home = LT.n; c.look = { skin: L.sk != null ? L.sk : (c.look ? c.look.skin : 0), kit: LT.kit, hair: c.look ? c.look.hair : 0 }; }
      return c;
    }
    var pool = buildPool()[c.pos] || [];
    if (!pool.length) return c;
    var p = pool[Math.floor(rng(String(seed) + "~real")() * pool.length)], T = teamOf(p.team);
    c.n = p.n; c.num = p.num; c.home = T ? T.n : ""; c.tm = p.team; if (p.arch && POS[c.pos].arch.indexOf(p.arch) >= 0) c.arch = p.arch;
    if (T) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 };
    return c;
  }
  // Undo realize() on a stored card that remembers its made-up identity.
  // Owned players come up more often (30% of non-Legend cards, same position). Names only, never stats.
  var P_OWN = 0.25;
  function putPlayer(c, p) { var T = teamOf(p.team); c.n = p.n; c.num = p.num; c.home = T ? T.n : ""; c.tm = p.team; if (p.arch && POS[c.pos].arch.indexOf(p.arch) >= 0) c.arch = p.arch;
    if (T) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 }; return c; }
  function preferOf(cards) { buildPool(); var out = [], seen = {}; (cards || []).forEach(function (c) { if (!c || c.lg || !c.tm || !c.n) return; var k = c.tm + "|" + c.n + "|" + c.pos; if (seen[k]) return;
      var L = (TEAMPOOL[c.tm] || {})[c.pos] || []; for (var i = 0; i < L.length; i++) if (L[i].n === c.n) { seen[k] = 1; out.push(L[i]); break; } }); return out; }
  function favor(c, prefer) { if (!c || c.lg) return c; var r = rng(c.id + "~own"); if (r() >= P_OWN) return c;
    var L = prefer.filter(function (p) { return p.pos === c.pos; }); if (!L.length) return c; return putPlayer(c, L[Math.floor(r() * L.length)]); }
  // A player from a team you just beat: mostly that team's starters, rarely its Legend.
  var DROPS_PER_DAY = 1e9;
  function teamDrop(cpuId, seed) { buildPool(); var r = rng(seed + "~drop"), roll = r(), AS = teamOf(cpuId);
    if (AS && AS.as) { var tq = CPU[AS.as.from + Math.floor(r() * (AS.as.to - AS.as.from + 1))].id;
      if (roll < 0.10) { var Ls = LEGENDS.filter(function (L) { return L.team === tq; }); if (Ls.length) { var lc0 = legendCard(Ls[Math.floor(r() * Ls.length)], seed + "L"); return REAL ? realize(lc0, lc0.id) : lc0; } }
      cpuId = tq; roll = 1; }
    if (roll < 0.015) { for (var li = 0; li < LEGENDS.length; li++) if (LEGENDS[li].team === cpuId) { var lc = legendCard(LEGENDS[li], seed + "L"); return REAL ? realize(lc, lc.id) : lc; } }
    var all = []; var tp = TEAMPOOL[cpuId] || {}; Object.keys(tp).forEach(function (pos) { all = all.concat(tp[pos]); }); if (!all.length) return null;
    var p = all[Math.floor(r() * all.length)], q = r(), rar = q < 0.88 ? "c" : q < 0.985 ? "r" : "e";
    return putPlayer(makeCard(seed + "d", p.pos, rar), p); }
  // three players to choose from after a win (the first is the one older pages gave)
  function teamDrops(cpuId, seed) { var out = [], seen = {}, sfx = ["", "~b", "~c", "~d", "~e", "~f", "~g", "~h"];
    for (var i = 0; i < sfx.length && out.length < 3; i++) { var c = teamDrop(cpuId, seed + sfx[i]); if (!c) continue; var k = c.tm + "|" + c.n; if (seen[k]) continue; seen[k] = 1; out.push(c); }
    return out; }
  function unrealize(c) { if (!c || !c.was) return c; var w = c.was; c.n = w.n; c.num = w.num; c.home = w.home; c.arch = w.arch; c.look = w.look; delete c.tm; delete c.was; return c; }

  // ── CPU opponents: classic teams (real starters' names when REAL is on) ──
  var CPU = [
    { id: "gt90",  n: "1990 Georgia Tech",  short: "GT '90",   ovr: 60, style: "option",  kit: 10, blurb: "Triple option, old-school grit" },
    { id: "wf06",  n: "2006 Wake Forest",   short: "WF '06",   ovr: 62, style: "balanced",kit: 5,  blurb: "Smart, scrappy, ACC champs" },
    { id: "boi06", n: "2006 Boise State",   short: "BSU '06",  ovr: 64, style: "spread",  kit: 12, blurb: "Trick plays on the blue turf" },
    { id: "byu84", n: "1984 BYU",           short: "BYU '84",  ovr: 65, style: "air",     kit: 7,  blurb: "Throw it every down" },
    { id: "psu94", n: "1994 Penn State",    short: "PSU '94",  ovr: 67, style: "balanced",kit: 13, blurb: "An offense nobody could stop" },
    { id: "neb95", n: "1995 Nebraska",      short: "NEB '95",  ovr: 69, style: "power",   kit: 0,  blurb: "Option power and a brick-wall line" },
    { id: "ten98", n: "1998 Tennessee",     short: "TENN '98", ovr: 71, style: "defense", kit: 14, blurb: "Big-play receivers, nasty defense" },
    { id: "mich97",n: "1997 Michigan",      short: "MICH '97", ovr: 73, style: "defense", kit: 11, blurb: "Lockdown defense, one Heisman corner" },
    { id: "vt99",  n: "1999 Virginia Tech", short: "VT '99",   ovr: 74, style: "defense", kit: 6,  blurb: "Speed QB, swarming defense" },
    { id: "ore14", n: "2014 Oregon",        short: "ORE '14",  ovr: 76, style: "spread",  kit: 2,  blurb: "Warp-speed spread" },
    { id: "mia01", n: "2001 Miami",         short: "MIA '01",  ovr: 78, style: "balanced",kit: 9,  blurb: "Future pros everywhere" },
    { id: "usc04", n: "2004 USC",           short: "USC '04",  ovr: 79, style: "balanced",kit: 15, blurb: "Stars at every skill spot" },
    { id: "tex05", n: "2005 Texas",         short: "TEX '05",  ovr: 80, style: "dual",    kit: 3,  blurb: "The QB can beat you two ways" },
    { id: "fla08", n: "2008 Florida",       short: "FLA '08",  ovr: 81, style: "dual",    kit: 16, blurb: "Jump-pass QB, track-star weapons" },
    { id: "aub10", n: "2010 Auburn",        short: "AUB '10",  ovr: 82, style: "spread",  kit: 1,  blurb: "Spread run with a bulldozer QB" },
    { id: "bama11",n: "2011 Alabama",       short: "BAMA '11", ovr: 84, style: "power",   kit: 17, blurb: "Smash-mouth with a wall on defense" },
    { id: "fsu13", n: "2013 Florida State", short: "FSU '13",  ovr: 85, style: "balanced",kit: 6,  blurb: "Loaded on both sides" },
    { id: "clem16",n: "2016 Clemson",       short: "CLEM '16", ovr: 87, style: "air",     kit: 18, blurb: "Title-game magic through the air" },
    { id: "lsu19", n: "2019 LSU",           short: "LSU '19",  ovr: 88, style: "air",     kit: 4,  blurb: "Unstoppable air attack" },
    { id: "ind25", n: "2025 Indiana",       short: "IND '25",  ovr: 91, style: "balanced",kit: 0,  blurb: "The final boss" },
    { id: "tcu22", n: "2022 TCU",           short: "TCU '22",  ovr: 63, style: "air",     kit: 23, blurb: "Cardiac Frogs, comeback kings" },
    { id: "nd12",  n: "2012 Notre Dame",    short: "ND '12",   ovr: 66, style: "defense", kit: 21, blurb: "Undefeated on the back of its defense" },
    { id: "fla96", n: "1996 Florida",       short: "FLA '96",  ovr: 70, style: "air",     kit: 16, blurb: "Fun 'n' Gun, four wideouts deep" },
    { id: "osu02", n: "2002 Ohio State",    short: "OSU '02",  ovr: 72, style: "defense", kit: 20, blurb: "Win ugly, win every week" },
    { id: "ou00",  n: "2000 Oklahoma",      short: "OU '00",   ovr: 75, style: "air",     kit: 19, blurb: "Air raid meets a hitting defense" },
    { id: "fsu93", n: "1993 Florida State", short: "FSU '93",  ovr: 77, style: "dual",    kit: 6,  blurb: "Fast-break offense, Brooks on D" },
    { id: "uga21", n: "2021 Georgia",       short: "UGA '21",  ovr: 83, style: "defense", kit: 22, blurb: "A defense full of first-rounders" },
    { id: "mich23",n: "2023 Michigan",      short: "MICH '23", ovr: 86, style: "power",   kit: 11, blurb: "Run it down your throat" },
    { id: "bama20",n: "2020 Alabama",       short: "BAMA '20", ovr: 89, style: "air",     kit: 17, blurb: "Maybe the best offense ever" },
    { id: "osu24", n: "2024 Ohio State",    short: "OSU '24",  ovr: 90, style: "balanced",kit: 20, blurb: "Stacked from top to bottom" },
    { id: "ucf17", n: "2017 UCF",           short: "UCF '17",  ovr: 61, style: "spread",  kit: 5,  blurb: "Undefeated and unafraid" },
    { id: "utah08",n: "2008 Utah",          short: "UTAH '08", ovr: 64, style: "balanced",kit: 24, blurb: "Perfect season, Sugar Bowl stunner" },
    { id: "okst11",n: "2011 Oklahoma State",short: "OKST '11", ovr: 68, style: "air",     kit: 25, blurb: "Point-a-minute air show" },
    { id: "msu15", n: "2015 Michigan State",short: "MSU '15",  ovr: 69, style: "defense", kit: 26, blurb: "Tough, physical, Big Ten champs" },
    { id: "aub04", n: "2004 Auburn",        short: "AUB '04",  ovr: 72, style: "power",   kit: 1,  blurb: "Two first-round backs, 13-0" },
    { id: "tex09", n: "2009 Texas",         short: "TEX '09",  ovr: 76, style: "balanced",kit: 3,  blurb: "Accurate QB, nasty defense" },
    { id: "lsu07", n: "2007 LSU",           short: "LSU '07",  ovr: 79, style: "defense", kit: 4,  blurb: "Dorsey wrecks every snap" },
    { id: "bama09",n: "2009 Alabama",       short: "BAMA '09", ovr: 83, style: "power",   kit: 17, blurb: "Heisman back, brick-wall defense" },
    { id: "ou18",  n: "2018 Oklahoma",      short: "OU '18",   ovr: 84, style: "air",     kit: 19, blurb: "The fastest offense you'll face" },
    { id: "osu19", n: "2019 Ohio State",    short: "OSU '19",  ovr: 87, style: "balanced",kit: 20, blurb: "Chase Young lives in the backfield" },
    { id: "wf21",  n: "2021 Wake Forest",   short: "WF '21",   ovr: 63, style: "air",     kit: 5,  blurb: "Slow-mesh magic, Atlantic champs" },
    { id: "utah04",n: "2004 Utah",          short: "UTAH '04", ovr: 66, style: "spread",  kit: 24, blurb: "The original BCS buster" },
    { id: "wash91",n: "1991 Washington",    short: "UW '91",   ovr: 74, style: "defense", kit: 27, blurb: "A defense that broke offenses" },
    { id: "fla06", n: "2006 Florida",       short: "FLA '06",  ovr: 77, style: "spread",  kit: 16, blurb: "Speed everywhere, title-game rout" },
    { id: "fsu23", n: "2023 Florida State", short: "FSU '23",  ovr: 78, style: "balanced",kit: 6,  blurb: "Unbeaten in the regular season" },
    { id: "uga17", n: "2017 Georgia",       short: "UGA '17",  ovr: 80, style: "power",   kit: 22, blurb: "Chubb and Michel, Roquan in the middle" },
    { id: "osu14", n: "2014 Ohio State",    short: "OSU '14",  ovr: 83, style: "power",   kit: 20, blurb: "Third-string QB, first-place finish" },
    { id: "bama16",n: "2016 Alabama",       short: "BAMA '16", ovr: 86, style: "defense", kit: 17, blurb: "The defense scores too" },
    { id: "clem18",n: "2018 Clemson",       short: "CLEM '18", ovr: 88, style: "air",     kit: 18, blurb: "15-0 and a freshman phenom" },
    { id: "uga22", n: "2022 Georgia",       short: "UGA '22",  ovr: 89, style: "balanced",kit: 22, blurb: "Back-to-back, beat everyone" }
  ];
  CPU.sort(function (a, b) { return a.ovr - b.ovr; });   // the ladder climbs from easiest to hardest
  // All-Star games: after every 10 weeks, the best players of those 10 teams on one roster. A bonus game with a bigger reward
  // (the ladder itself doesn't wait for it). They sit after the 50 ladder teams so no ladder index ever moves.
  var LADDER_N = CPU.length, ALLSTARS = [];
  ["I", "II", "III", "IV", "V"].forEach(function (rn, k) { var a = k * 10, b = Math.min(LADDER_N, a + 10) - 1, top = 0; for (var q = a; q <= b; q++) top = Math.max(top, CPU[q].ovr);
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
  function cpuTeam(i) {
    var T = CPU[i]; if (!T) return null;
    if (T.as) return allStarTeam(T);
    var off = SLOTS.off.map(function (p, j) { return cardAt("cpu~" + T.id + "~o" + j, p, T.ovr); });
    var def = SLOTS.def.map(function (p, j) { return cardAt("cpu~" + T.id + "~d" + j, p, T.ovr); });
    LEGENDS.forEach(function (L) { if (L.team !== T.id) return; var side = POS[L.pos].side === "off" ? off : def, slots = SLOTS[POS[L.pos].side];
      var j = slots.indexOf(L.pos); if (j < 0) return; var c = legendCard(L, "cpu~" + T.id + "~" + L.k), d = Math.min(97, T.ovr + 6) - c.ovr;
      c.ovr += d; for (var k in c.at) c.at[k] = Math.max(35, Math.min(99, c.at[k] + d)); side[j] = c; });
    if (REAL) { buildPool(); var TP = TEAMPOOL[T.id] || {}, used = {};
      [[off, SLOTS.off], [def, SLOTS.def]].forEach(function (pr) { pr[0].forEach(function (c, j) { if (!c || c.lg) return;
        var pos = pr[1][j], alt = { CB: "S", S: "CB", DL: "LB", LB: "DL", WR: "TE", TE: "WR" }[pos], list = (TP[pos] || []).concat(alt ? TP[alt] || [] : []);
        var side = pr[1] === SLOTS.off ? ["QB", "RB", "WR", "TE", "OL"] : ["DL", "LB", "CB", "S"];
        list = list.concat.apply(list, side.map(function (sp) { return TP[sp] || []; }));
        for (var q = 0; q < list.length; q++) { if (used[list[q].n]) continue; used[list[q].n] = 1; c.n = list[q].n; c.num = list[q].num; c.home = T.n; c.tm = T.id; if (list[q].arch && POS[pos].arch.indexOf(list[q].arch) >= 0) c.arch = list[q].arch; break; } }); }); }
    off.concat(def).forEach(function (c) { if (c) c.look = { skin: c.look ? c.look.skin : 0, kit: T.kit, hair: c.look ? c.look.hair : 0 }; });   // everyone wears the team's uniform
    var R = teamRatings(off, def), L = STYLE_LEAN[T.style] || {};
    for (var k in L) R[k] = Math.max(30, Math.min(99, R[k] + L[k]));
    return { id: T.id, n: T.n, short: T.short, style: T.style, kit: T.kit, blurb: T.blurb, off: off, def: def, R: R };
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
  // v 3 = timed game: four 2-minute quarters, a running clock, timeouts, kickoff returns, kick meter.
  // Older saved games (v 2 and before) replay with the old 4-drives-each rules.
  var QLEN = 150, RUNOFF = 6;
  function newGame(seed, me, cpu, v) {
    var g = { seed: String(seed), plays: 0, log: [], calls: [], score: { me: 0, cpu: 0 }, drive: 0, drives: 8, ot: 0,
      teams: { me: me, cpu: cpu }, R: { me: me.R || teamRatings(me.off, me.def), cpu: cpu.R || teamRatings(cpu.off, cpu.def) },
      pos: "me", yd: 25, down: 1, togo: 10, over: false, need4th: false, st: {} };
    if (v >= 3) { g.v = v >= 15 ? 15 : v >= 14 ? 14 : v >= 13 ? 13 : v >= 12 ? 12 : v >= 11 ? 11 : v >= 10 ? 10 : v >= 9 ? 9 : v >= 8 ? 8 : v >= 7 ? 7 : v >= 6 ? 6 : v >= 5 ? 5 : v >= 4 ? 4 : 3; g.q = 1; g.clk = QLEN; g.to = { me: 2, cpu: 2 }; g.drives = 9999; g.runoff = 0; g.needKR = true; g.yd = 0; }
    return g;
  }
  function other(s) { return s === "me" ? "cpu" : "me"; }
  function yl(y) { return y < 50 ? "own " + y : y === 50 ? "50" : "opp " + (100 - y); }
  function kickoff(g) {   // the team now on offense receives a kickoff
    g.needKR = false;
    if (g.pos === "me") { g.needKR = true; g.yd = 0; }
    else { var r = rng(g.seed + "~ko" + g.plays + "~" + g.drive); g.yd = 18 + Math.floor(r() * 15); }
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
    var r = rng(g.seed + "~cpat" + g.plays + "~" + g.drive), ok = r() < .94; if (ok) g.score.cpu += 1; play.pat = ok ? "good" : "miss";
    endDrive(g, "ko"); return fin(g, play);
  }
  function pat(g, choice) {   // "1<acc>" = extra point kick
    if (!g.needPAT) return null; var acc = +String(choice).slice(1) || 50, ok = acc >= fgNeed(20);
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
  // CPU picks a call for its side, by style and situation
  function cpuCall(g, side, r) {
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
    if (P.kind === "run") {
      var d = (RO.run - RD.runD) / 13 + m;
      if (r() < .015 - d * .002) { play.res = "fum"; }
      else play.yards = Math.round(P.mean + d * 1.5 + gauss(r) * P.sd + (r() < .04 + Math.max(0, d) * .01 ? 15 + r() * 40 : 0));
    } else {
      var dp = (RO.pass - RD.cov) / 13 + m, sack = .05 + (defCall === "blitz" ? .09 : 0) + (RD.rush - RO.pro) / 450 - (offCall === "screen" || offCall === "slant" ? .03 : 0);
      if (r() < Math.max(.01, sack)) { play.res = "sack"; play.yards = -Math.round(4 + r() * 6); }
      else if (r() < Math.max(.005, .03 - dp * .006 + (offCall === "deep" ? .02 : 0))) play.res = "int";
      else if (r() < Math.max(.15, Math.min(.95, P.comp + dp * .05))) play.yards = Math.max(1, Math.round(P.mean + dp * 2 + gauss(r) * P.sd * .7 + (r() < .05 ? 20 + r() * 40 : 0)));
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
    if (g.v >= 3 && !g.ot && (play.res === "gain" || play.res === "sack") && !play.oob) { if (offSide === "cpu") spend(g, RUNOFF); else g.runoff = RUNOFF; }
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
    if (g.v >= 7) {   // v7: your fastest RB or WR returns kicks
      var bi = 1; [2, 3].forEach(function (i) { if (off[i] && (!off[bi] || A(off[i], "spd") > A(off[bi], "spd"))) bi = i; });
      if (bi !== 1) { var tmp = off[1]; off[1] = off[bi]; off[bi] = tmp; }
    }
    var mk = function (c, x, y) { return { c: c, x: x, y: y, vx: 0, vy: 0, sx: x, sy: y, hist: [], stun: 0, tcd: 0, slow: 1, juke: 0, route: null, ri: 0 }; };
    var o = [mk(off[5], 18, y0 + 13), mk(off[1], 26.5, y0), mk(off[6], 35, y0 + 13), mk(off[4], 26.5, y0 + 17),
             mk(off[2], 10, y0 + 20), mk(off[3], 43, y0 + 20), mk(off[0], 26.5, y0 + 8)];
    var full = g.v >= 14, d = [6, 13, 20, 26.5, 33, 40, 47].map(function (x, i) { return mk(cp.def[i], x, y0 + (full ? 61 : KR_GAP)); });
    if (full) o.forEach(function (p, i) { if (i !== 1) p.y += 22; });   // v14: full-field kickoff, the front line drops back into a wedge while the ball is in the air
    var st = { y0: y0, call: "kr", def: "kr", run: true, kr: true, fake: false, o: o, d: d, car: 1, side: "o", t: 0, ball: null,
               r: rng(g.seed + "~kr" + g.plays + "~" + g.drive), pairs: [], done: false, res: null, lastDir: 0, events: [], caught: -1, msg: "", man: {}, lag: {}, rush: {} };
    st.v4 = g.v >= 4; KR_PAIRS.forEach(function (q) { st.pairs.push({ b: q[0], d: q[1], on: true }); });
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
    var st = { y0: y0, call: call, def: defCall, run: run, fake: !!P.fake, o: o, d: d, car: run ? 0 : 0, side: "o", t: 0, ball: null, r: rng(g.seed + "~a" + g.plays),
               pairs: [], done: false, res: null, lastDir: 0, events: [], caught: -1, msg: "" };
    var pair = function (oi, di) { st.pairs.push({ b: oi, d: di, on: true }); };
    pair(5, 0); pair(6, 1);
    Object.keys(P.blk || {}).forEach(function (k) { pair(+k, +P.blk[k].slice(1)); });
    // man-coverage assignments and how far behind each defender reacts (route running vs coverage)
    st.man = { 4: 2, 5: 3, 2: 4, 3: 1, 6: -1 };
    st.lag = {}; [2, 3, 4, 5, 6].forEach(function (di) { var oi = st.man[di]; st.lag[di] = oi >= 0 ? clamp(Math.round(4 + (A(o[oi].c, "route") - A(d[di].c, "cov")) / 8), 1, 10) : 4; });
    st.v4 = g.v >= 4; st.v5 = g.v >= 5; st.v6 = g.v >= 6; st.v9 = g.v >= 9; st.v12 = g.v >= 12; st.v13 = g.v >= 13; st.rush = { 0: 1, 1: 1 };
    var look = g.v >= 10 && DEF_LOOKS[defCall] ? DEF_LOOKS[defCall][Math.floor(rd() * DEF_LOOKS[defCall].length)] : null;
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
    return st;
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
      var adx = aim[0] / 10, ady = aim[1] / 10, ad = Math.sqrt(adx * adx + ady * ady), maxd = 30 + A(qb.c, "arm") * .3;
      if (ad >= 2) {
        if (ad > maxd) { adx = adx * maxd / ad; ady = ady * maxd / ad; ad = maxd; }
        var spr2 = (.015 + (100 - A(qb.c, "acc")) / 2000) * ad;
        var tx2 = clamp(qb.x + adx + (r() + r() - 1) * spr2 * 1.5, .5, FW - .5), ty2 = qb.y + ady + (r() + r() - 1) * spr2;
        var to = -1, tb = 7, want = aim[2] | 0;
        if (st.v6 && want >= 1 && want <= 4 && !(st.blocking && st.blocking[want])) { to = want; tb = -1; }   // v6: the receiver you tapped goes for it
        for (var j0 = 1; j0 <= 4 && tb >= 0; j0++) { if (st.blocking && st.blocking[j0]) continue; var q0 = o[j0], z0 = Math.sqrt((q0.x - tx2) * (q0.x - tx2) + (q0.y - ty2) * (q0.y - ty2)); if (z0 < tb) { tb = z0; to = j0; } }
        var bs2 = (17 + A(qb.c, "arm") / 10) / TICK, L2 = Math.sqrt((tx2 - qb.x) * (tx2 - qb.x) + (ty2 - qb.y) * (ty2 - qb.y));
        st.ball = { fx: qb.x, fy: qb.y, x: tx2, y: ty2, T: Math.max(4, Math.round(L2 / bs2)), t: 0, to: to, len: L2 };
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
        var dR = live ? A(q.c, "pow") : A(q.c, "rush"), bR = A(b.c, "block");
        q.slow = Math.min(q.slow, clamp(.08 + (dR - bR) / 200, .03, st.v12 && st.run && live ? .28 : .35));
        if (r() * (pr.dn ? (pr.wk ? 2.4 : 1.6) : 1) < (live ? (st.v12 && st.run ? .0028 : .004) : st.v5 ? .001 : .0015) + Math.max(0, dR - bR) / (live ? (st.v12 && st.run ? 6500 : 5000) : st.v5 ? 9000 : 7000)) pr.on = false;
      }
    });
    var blk = {}; st.pairs.forEach(function (pr) { if (pr.on) blk[pr.b] = 1; }); st.blocking = blk;
    // offense moves
    o.forEach(function (p, i) {
      if (blk[i]) return;
      if (p === car) {
        var sp = spd(p.c, 4.8);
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
      if (inAir && i === st.ball.to) { moveTo(p, st.ball.x, st.ball.y, spd(p.c, 4.8)); return; }
      if (i === 0 || i >= 5) { if (i === 0 && st.run) moveTo(p, 24, y0 - 3, spd(p.c, 3)); return; }
      if (st.v13 && (live || st.run) && car && !inAir && (st.run ? i >= 2 : i >= 1 && dst(p, car) < 13)) {   // v13: downfield blocking for the ball carrier
        var paired = {}; st.pairs.forEach(function (pr) { if (pr.on) paired[pr.d] = 1; });
        var tk = -1, td = st.run ? 10 : 7; d.forEach(function (q, k) { if (paired[k] || q.stun > 0 || q.y < car.y - 2) return; var z = dst(p, q); if (z < td) { td = z; tk = k; } });
        if (tk >= 0) { var tq = d[tk];
          if (td < 1.7) st.pairs.push({ b: i, d: tk, on: true, dn: 1, wk: st.run ? 0 : 1 });
          else { var ux = car.x - tq.x, uy = car.y - tq.y, ul = Math.sqrt(ux * ux + uy * uy) || 1; moveTo(p, tq.x + ux / ul * .9, tq.y + uy / ul * .9, spd(p.c, 4.6)); }
          p.x = clamp(p.x, .3, FW - .3); return; } }
      if (st.fake && i === 1 && t < 14) { moveTo(p, 26.5, y0 + 1, spd(p.c, 4.6)); return; }
      if (p.route && p.ri < p.route.length) { var w2 = p.route[p.ri]; moveTo(p, w2[0], w2[1], spd(p.c, 4.8)); if (dst(p, { x: w2[0], y: w2[1] }) < .3) p.ri++; }
      else if (p.route && !p.stop) { var L = p.route.length, a = L > 1 ? p.route[L - 2] : [p.sx, p.sy], b2 = p.route[L - 1], dx = b2[0] - a[0], dy = b2[1] - a[1], dl = Math.sqrt(dx * dx + dy * dy) || 1;
        moveTo(p, p.x + dx / dl * 9, p.y + dy / dl * 9, spd(p.c, 4.8)); }
      else { p.vx = 0; p.vy = 0; }
      p.x = clamp(p.x, .3, FW - .3);
    });
    // defense moves
    d.forEach(function (p, i) {
      if (p.stun > 0) { p.stun--; p.vx = 0; p.vy = 0; return; }
      if (p.tcd > 0) p.tcd--;
      var sp = spd(p.c, st.v9 && live && !st.kr ? (st.v12 && st.run && car && car.y < y0 + 3 ? 5.1 : V9_PURSUIT) : 4.6) * p.slow * (st.kr ? 1.1 : 1), tx = p.x, ty = p.y;
      if (st.v12 && st.run && live && !st.rush[i] && t < (st.hand || 0) + 5) sp *= .66;   // linebackers and DBs read the run first
      if (inAir && st.ball.t >= (st.v6 ? 7 : st.v5 ? 9 : 5) && dst(p, st.ball) < (st.v6 ? 13 : st.v5 ? 11 : 14)) { tx = st.ball.x; ty = st.ball.y; sp *= 1.05; }
      else if (live) { var dd = dst(p, car), k = Math.min(dd / (sp * 2.2 || 1), 14); tx = car.x + car.vx * k; ty = car.y + car.vy * k; }
      else if (st.rush[i]) { tx = qb.x; ty = qb.y; if (st.fake && t < 12 && i >= 2) { tx = p.x; ty = y0 + 1; } }
      else if (st.def === "stuff" && (i === 2 || i === 3 || (st.box8 && i === 6)) && t < 20) { tx = p.sx; ty = y0 + 1.5; }
      else if ((st.def === "zone" || st.def === "stuff") && (st.zones || ZONES)[i]) { var Z = (st.zones || ZONES)[i], zx = Z[0], zy = y0 + Z[1], best = null, bd = 8;
        for (var j = 1; j <= 4; j++) { var q = o[j], qd = Math.sqrt((q.x - zx) * (q.x - zx) + (q.y - zy) * (q.y - zy)); if (qd < bd && !blk[j]) { bd = qd; best = q; } }
        if (best) { var lp = lagged(best, 6); tx = (lp.x + zx) / 2 + (lp.x - zx) * .3; ty = Math.max(lp.y + .6, (lp.y + zy) / 2); } else { tx = zx; ty = zy; } }
      else { var oi = st.man[i];
        if (oi < 0 || oi === undefined) { var deep = o[2]; for (var j2 = 3; j2 <= 4; j2++) if (o[j2].y > deep.y) deep = o[j2]; var lp2 = lagged(deep, 4); tx = (lp2.x + 26.5) / 2; ty = Math.max(lp2.y + 3, y0 + 8); }
        else { var lp3 = lagged(o[oi], st.lag[i]); tx = lp3.x; ty = lp3.y + .8; } }
      moveTo(p, tx, ty, sp); p.x = clamp(p.x, .3, FW - .3);
    });
    o.concat(d).forEach(function (p) { p.hist.push({ x: p.x, y: p.y }); if (p.hist.length > 12) p.hist.shift(); });
    st.lastDir = dir; st.t++;
    // the ball in the air
    if (st.ball) { var B2 = st.ball; B2.t++;
      if (B2.t >= B2.T) {
        var rc2 = B2.to > 0 ? o[B2.to] : null, near = null, nd = 99; d.forEach(function (p) { var q = Math.sqrt((p.x - B2.x) * (p.x - B2.x) + (p.y - B2.y) * (p.y - B2.y)); if (q < nd) { nd = q; near = p; } });
        var dr = rc2 ? Math.sqrt((rc2.x - B2.x) * (rc2.x - B2.x) + (rc2.y - B2.y) * (rc2.y - B2.y)) : 99;
        var pick6 = function () { return nd < (st.v6 ? 1 : st.v5 ? 1 : 1.3) && r() < (st.v6 ? .16 : st.v5 ? .15 : .22) + (A(near.c, "cov") - 70) / 300; };
        if (dr > (st.v5 ? 2.6 : st.v4 ? 2.1 : 1.6)) { if (pick6()) return endPlay(st, "int", "INTERCEPTED!"); return endPlay(st, "inc", "Incomplete"); }
        var pc = clamp((st.v6 ? .88 : .86) + (A(rc2.c, "hands") - 70) / 250 + (A(qb.c, "acc") - 70) / 300 - Math.max(0, (st.v6 ? 1.8 : st.v5 ? 1.8 : 2.2) - nd) * (st.v6 ? .26 : st.v5 ? .22 : .3) - B2.len / (st.v6 ? 220 : st.v5 ? 220 : 150), .05, .97);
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
      if (pocket) pt = clamp(.8 + (A(p3.c, "rush") - A(car.c, "spd")) / 150, .4, .97);
      else pt = clamp(.6 + (A(p3.c, "tackle") - (A(car.c, "pow") + A(car.c, "elu")) / 2) / 110 - (car.juke > 0 ? .18 : 0), .2, .93);
      if (r() < pt) { if (st.v12 && st.run && !pocket && car.vy > 0 && car.y < 99) car.y = Math.min(99.5, car.y + 1);   // falls forward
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
    if (play.res === "sack" && yds >= 0) play.res = "gain";
    play.secs = Math.max(2, Math.ceil(st.t / TICK));
    g.calls.push(st.call); g.plays++;
    var qb = st.o[0].c, out = applyPlay(g, play), y = out.yards || 0, td = out.res === "td" ? 1 : 0;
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
  function cpuDrive(g) { var out = [], guard = 0, q0 = g.q;
    while (g.pos === "cpu" && !g.over && guard++ < 60) { var p = runPlay(g, autoDef(g)); if (!p) break; if (p.cpu4th) p.k = fourth(g, p.cpu4th); p.ck = g.clk; p.cq = g.q; p.cot = !!g.ot; out.push(p);   // clock after the play, for showing the drive
      if (g.v >= 3 && q0 <= 2 && g.q >= 3) break; }
    return out; }
  // replay a whole arcade game from its log (the coin job checks ladder wins with this)
  // events: <tick>d<dir> steer · <tick>p<i> tap-throw (old) · <tick>t<dx>_<dy> aimed throw · <tick>s QB scramble
  function parseEv(s) { var ev = {}; String(s || "").split(",").forEach(function (x) { var m = /^(\d+)([dp])(\d+)$/.exec(x); if (m) { (ev[m[1]] = ev[m[1]] || []).push([m[2], +m[3]]); return; }
      m = /^(\d+)s$/.exec(x); if (m) { (ev[m[1]] = ev[m[1]] || []).push(["s", 1]); return; }
      m = /^(\d+)t(-?\d+)_(-?\d+)(?:_(\d))?$/.exec(x); if (m) (ev[m[1]] = ev[m[1]] || []).push(["t", [clamp(+m[2], -900, 900), clamp(+m[3], -900, 900), +(m[4] || 0)]]); }); return ev; }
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
      if (g.v >= 3) { if (acc == null) acc = side === "cpu" ? Math.round(55 + r() * 45) : 50; ok = acc >= fgNeed(dist); spend(g, 5); }
      else ok = r() < Math.max(.05, Math.min(.97, 1.02 - (dist - 18) * .018));
      if (ok) g.score[side] += 3;
      var out = { res: ok ? "fg" : "miss", side: side, dist: dist, acc: acc, text: ok ? dist + "-yard field goal is GOOD" : dist + "-yard field goal is NO GOOD" };
      g.log.push(out); endDrive(g, ok ? "ko" : Math.max(20, 107 - g.yd)); return fin(g, out);
    }
    var o = { res: "punt", side: side, text: "Punt" };
    if (g.v >= 3) { spend(g, 6); var land = g.yd + 36 + Math.floor(r() * 10); o.text = land >= 100 ? "Punt · touchback" : "Punt downed at the " + yl(100 - land) + " (theirs)"; g.log.push(o); endDrive(g, land >= 100 ? 20 : 100 - land); return fin(g, o); }
    g.log.push(o); endDrive(g); return o;
  }
  function cpu4th(g) {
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
  function allStarTeam(T) { var teams = [], A = T.as; for (var q = A.from; q <= A.to; q++) teams.push(cpuTeam(q));
    var used = {}, best = function (side, j) { var pos = SLOTS[side][j], cand = [];
        teams.forEach(function (t) { t[side].forEach(function (c, jj) { if (c && SLOTS[side][jj] === pos) cand.push(c); }); });
        cand.sort(function (a, b) { return b.ovr - a.ovr || (a.id < b.id ? -1 : 1); });
        for (var z = 0; z < cand.length; z++) { var key = cand[z].tm + "|" + cand[z].n; if (used[key]) continue; used[key] = 1;
          var c = JSON.parse(JSON.stringify(cand[z])); c.id = "as" + A.k + side[0] + j; c.ovr = Math.min(99, c.ovr + 3); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + 3); return c; } return null; };
    var off = SLOTS.off.map(function (p, j) { return best("off", j); }), def = SLOTS.def.map(function (p, j) { return best("def", j); });
    return { id: T.id, n: T.n, short: T.short, style: T.style, kit: T.kit, blurb: T.blurb, off: off, def: def, R: teamRatings(off, def), as: A }; }
  function ladderReward(i) { if (CPU[i] && CPU[i].as) return { pack: "elite", coins: 150 + 150 * CPU[i].as.k }; return { pack: i >= 34 ? "elite" : i >= 16 ? "gold" : "silver", coins: 35 + 10 * i }; }
  var REPEAT_WIN = 6, REPEAT_PER_DAY = 2;
  // ── training: feed a spare player into another for +1 (max +5) ──
  var TRAIN_MAX = 5;
  // Crafting: two copies of the same real player (not Legends) make one card a tier up, +5 to OVR and every rating.
  function craftKey(c) { return c && !c.lg && c.tm && c.n ? c.tm + "|" + c.n + "|" + c.pos : null; }
  function canCraft(a, b) { var k = craftKey(a); return !!(k && b && a.id !== b.id && k === craftKey(b) && a.r === b.r && ORDER.indexOf(a.r) < ORDER.length - 1); }   // same player, same rarity
  function craftId(a, b) { var s2 = [a.id, b.id].sort().join("+"), h = 2166136261; for (var i = 0; i < s2.length; i++) { h ^= s2.charCodeAt(i); h = Math.imul(h, 16777619); } return "cx" + (h >>> 0).toString(36); }
  function craft(a, b) { if (!canCraft(a, b)) return null;
    var base = (a.ovr > b.ovr || (a.ovr === b.ovr && a.id < b.id)) ? a : b, c = JSON.parse(JSON.stringify(base));
    delete c.plus; c.id = craftId(a, b); c.r = ORDER[Math.max(ORDER.indexOf(a.r), ORDER.indexOf(b.r)) + 1];
    c.ovr = Math.min(99, base.ovr + 5); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + 5); c.cr = (base.cr || 0) + 1; return c; }
  function trained(feed) { var n = {}; Object.keys(feed || {}).forEach(function (k) { var t = feed[k]; if (t) n[t] = Math.min(TRAIN_MAX, (n[t] || 0) + 1); }); return n; }
  function boosted(card, plus) { if (!card || !plus) return card; var c = JSON.parse(JSON.stringify(card)); c.ovr = Math.min(99, c.ovr + plus); for (var k in c.at) c.at[k] = Math.min(99, c.at[k] + plus); c.plus = plus; return c; }

  var API = { schools: schools, schoolOf: schoolOf, FAV_SHARE: FAV_SHARE, rng: rng, SLOTS: SLOTS, POS: POS, AT: AT, RAR: RAR, CAPTAIN_OPTIONS: CAPTAIN_OPTIONS, PACKS: PACKS, ORDER: ORDER, makeCard: makeCard, makeCaptain: makeCaptain, rollPack: rollPack, sellValue: sellValue,
    teamRatings: teamRatings, CPU: CPU, cpuTeam: cpuTeam, OFF_PLAYS: OFF_PLAYS, DEF_PLAYS: DEF_PLAYS, MATCH: MATCH, newGame: newGame, runPlay: runPlay, fourth: fourth, cpu4th: cpu4th, cpuCall: cpuCall, replay: replay, fgDist: fgDist,
    ladderReward: ladderReward, REAL: REAL, skinOf: skinOf, SKIN_REAL: SKIN_REAL, canCraft: canCraft, craft: craft, craftId: craftId, craftKey: craftKey, preferOf: preferOf, favor: favor, teamDrop: teamDrop, DROPS_PER_DAY: DROPS_PER_DAY, LADDER_N: LADDER_N, ALLSTARS: ALLSTARS, teamDrops: teamDrops, realize: realize, unrealize: unrealize, ROSTERS: ROSTERS, ARC: ARC, DIRS: DIRS, FW: FW, TICK: TICK, arcStart: arcStart, arcStep: arcStep, arcApply: arcApply, arcRun: arcRun, cpuDrive: cpuDrive, replayArcade: replayArcade, carrier: carrier, LEGENDS: LEGENDS, legendCard: legendCard, REPEAT_WIN: REPEAT_WIN, REPEAT_PER_DAY: REPEAT_PER_DAY, TRAIN_MAX: TRAIN_MAX, trained: trained, boosted: boosted,
    krApply: krApply, PLAY_NAMES: PLAY_NAMES, pat: pat, patSetup2: patSetup2, patApply: patApply, settle: settle, fgNeed: fgNeed, QLEN: QLEN, RUNOFF: RUNOFF, yl: yl };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  root.BOWL8 = API;
})(typeof window !== "undefined" ? window : globalThis);
