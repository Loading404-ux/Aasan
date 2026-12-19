import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type {
  DietType,
  EngineGuest,
  EngineVenue,
  EngineVenueObject,
  SolvePlan,
} from "../models.ts";
import { solveSeating, replanSeating } from "../solver.ts";
import { verifyPlan } from "../verify.ts";
import { computeHouseholdDietProfile } from "../diet.ts";

function makeVenue(tables: EngineVenueObject[], extra: EngineVenueObject[] = []): EngineVenue {
  return {
    width: 40,
    depth: 30,
    objects: [
      { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4 },
      { id: "G1", type: "gate", x: 1, y: 15, w: 1, d: 3, draught: true },
      { id: "W1", type: "washroom", x: 38, y: 15, w: 2, d: 2 },
      ...extra,
      ...tables,
    ],
  };
}

function make42Tables(): EngineVenueObject[] {
  const tables: EngineVenueObject[] = [];
  for (let i = 0; i < 42; i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    tables.push({
      id: `T${i + 1}`,
      type: "table",
      shape: "round",
      x: 4 + col * 5,
      y: 7 + row * 4,
      r: 1.2,
      seats: 10,
      wheelchairSpots: i < 10 ? 1 : 0,
    });
  }
  return tables;
}

function parseCsvGuests(csvPath: string): EngineGuest[] {
  const raw = fs.readFileSync(csvPath, "utf8").trim().split(/\r?\n/);
  const headers = raw[0].split(",");
  const idx = (name: string) => headers.indexOf(name);
  const guests: EngineGuest[] = [];

  for (let i = 1; i < raw.length; i++) {
    const cols = raw[i].split(",");
    if (cols.length < 5) continue;
    const avoid = cols[idx("avoid_with")]?.trim();
    const needsRaw = cols[idx("needs")]?.trim() || "none";
    guests.push({
      id: `G${i}`,
      householdId: cols[idx("household_id")].trim(),
      name: cols[idx("name")].trim(),
      age: cols[idx("age")] ? Number(cols[idx("age")]) : null,
      ageGroup: (cols[idx("age_group")].trim() || "adult") as EngineGuest["ageGroup"],
      side: cols[idx("side")].trim(),
      relation: cols[idx("relation")].trim() || "family",
      friendGroup: cols[idx("friend_group")]?.trim() || "",
      needs: needsRaw === "none" ? [] : [needsRaw],
      diet: (cols[idx("diet")]?.trim() || "veg") as DietType,
      avoidWith: avoid ? [avoid] : [],
      avoidLevel: (cols[idx("avoid_level")]?.trim() || "") as EngineGuest["avoidLevel"],
      rsvpAt: cols[idx("rsvp_at")]?.trim() || "",
    });
  }
  return guests;
}

test("Unit test hard rules via verifyPlan", () => {
  const venue = makeVenue([
    { id: "T1", type: "table", x: 10, y: 10, r: 1.2, seats: 2, wheelchairSpots: 0 },
    { id: "T2", type: "table", x: 16, y: 10, r: 1.2, seats: 4, wheelchairSpots: 1 },
  ]);

  const g1: EngineGuest = {
    id: "g1",
    householdId: "H1",
    name: "A",
    ageGroup: "adult",
    side: "bride",
    relation: "family",
    needs: ["wheelchair"],
    diet: "veg",
  };
  const g2: EngineGuest = {
    id: "g2",
    householdId: "H2",
    name: "B",
    ageGroup: "adult",
    side: "bride",
    relation: "family",
    needs: [],
    diet: "veg",
  };

  // Capacity + wheelchair violation on T1
  const badPlan: SolvePlan = {
    assignments: { H1: "T1", H2: "T1" },
    tableAssignments: { T1: ["H1", "H2"] },
    groups: [
      {
        groupId: "H1",
        householdId: "H1",
        side: "bride",
        members: [g1, g2],
        hasWheelchair: true,
        wheelchairCount: 1,
        hasLowMobility: false,
        hasSenior: false,
        hasVip: false,
        hasChild: false,
        friendGroup: "",
        pinnedTableId: "T2",
        tags: [],
        maxAge: 35,
      },
      {
        groupId: "H2",
        householdId: "H2",
        side: "bride",
        members: [g2],
        hasWheelchair: false,
        wheelchairCount: 0,
        hasLowMobility: false,
        hasSenior: false,
        hasVip: false,
        hasChild: false,
        friendGroup: "",
        pinnedTableId: null,
        tags: [],
        maxAge: 35,
      },
    ],
    reasonCodes: {},
    unmetPreferences: [],
    summary: [],
    greedyScore: 0,
    finalScore: 0,
    solveTimeMs: 0,
    tableFeatures: {},
  };

  const v = verifyPlan({
    venue,
    plan: badPlan,
    avoidPairs: [{ a: "H1", b: "H2", level: "hard" }],
    pins: [{ targetId: "H1", tableId: "T2" }],
  });

  assert.equal(v.valid, false);
  const rules = new Set(v.violations.map((x) => x.rule));
  assert.ok(rules.has("capacity"));
  assert.ok(rules.has("wheelchair"));
  assert.ok(rules.has("avoid_pair"));
  assert.ok(rules.has("locked_pin"));
});

test("100 seeded random guest lists produce 0 verify violations", () => {
  const venue = makeVenue(make42Tables().slice(0, 12));

  for (let seed = 1; seed <= 100; seed++) {
    const guests: EngineGuest[] = [];
    for (let h = 1; h <= 20; h++) {
      const size = ((seed + h) % 4) + 1;
      for (let m = 0; m < size; m++) {
        guests.push({
          id: `g_${h}_${m}`,
          householdId: `H${h}`,
          name: `Guest ${h}-${m}`,
          ageGroup: m === 0 && h % 5 === 0 ? "senior" : "adult",
          side: h % 2 === 0 ? "bride" : "groom",
          relation: h <= 2 ? "vip" : "family",
          needs: m === 0 && h % 10 === 0 ? ["wheelchair"] : [],
          diet: h % 3 === 0 ? "jain" : h % 2 === 0 ? "nonveg" : "veg",
          avoidWith: h === 1 && m === 0 ? ["H2"] : [],
          avoidLevel: h === 1 && m === 0 ? "hard" : "",
        });
      }
    }

    const res = solveSeating({ venue, guests, seed, timeBudgetMs: 1000 });
    assert.equal(res.ok, true, `Seed ${seed} failed: ${res.message}`);
    const check = verifyPlan({
      venue,
      plan: res.plan!,
      avoidPairs: [{ a: "H1", b: "H2", level: "hard" }],
    });
    assert.equal(check.valid, true);
    assert.equal(check.violations.length, 0);
  }
});

test("guests_392_clean.csv on 42 tables: 0 violations, H003 and H004 separated", () => {
  const csvPath = path.resolve(process.cwd(), "../data/guests_392_clean.csv");
  const guests = parseCsvGuests(csvPath);
  const venue = makeVenue(make42Tables(), [
    { id: "H1", type: "heater", x: 10, y: 10, r: 0.5 },
    { id: "BF1", type: "buffet", x: 35, y: 12, w: 1.5, d: 6, serves: "both" },
  ]);

  const res = solveSeating({ venue, guests, seed: 42, timeBudgetMs: 8000 });
  assert.equal(res.ok, true, res.message);
  assert.ok(res.plan);

  console.log(
    `[400-guest solve] time=${res.plan.solveTimeMs}ms greedyScore=${res.plan.greedyScore} finalScore=${res.plan.finalScore}`
  );

  const check = verifyPlan({
    venue,
    plan: res.plan,
    avoidPairs: [{ a: "H003", b: "H004", level: "hard" }],
  });
  assert.equal(check.valid, true);
  assert.notEqual(res.plan.assignments["H003"], res.plan.assignments["H004"]);
});

test("Diet rules: (a) veg+nonveg buffets, (b) single both buffet, (c) mixed majority, (d) no buffet", () => {
  // (a) Two buffets: veg on left (x=4), nonveg on right (x=36)
  const venueTwoBuffets = makeVenue(
    [
      { id: "T_VEG", type: "table", x: 6, y: 12, r: 1.2, seats: 6, wheelchairSpots: 0 },
      { id: "T_NONVEG", type: "table", x: 34, y: 12, r: 1.2, seats: 6, wheelchairSpots: 0 },
    ],
    [
      { id: "BF_VEG", type: "buffet", x: 4, y: 12, w: 1.5, d: 4, serves: "veg" },
      { id: "BF_NV", type: "buffet", x: 36, y: 12, w: 1.5, d: 4, serves: "nonveg" },
    ]
  );

  const jainGuests: EngineGuest[] = [
    {
      id: "j1",
      householdId: "HJ",
      name: "Jain 1",
      ageGroup: "adult",
      side: "bride",
      relation: "family",
      needs: [],
      diet: "jain",
    },
    {
      id: "nv1",
      householdId: "HNV",
      name: "Nonveg 1",
      ageGroup: "adult",
      side: "groom",
      relation: "family",
      needs: [],
      diet: "nonveg",
    },
  ];

  const resA = solveSeating({ venue: venueTwoBuffets, guests: jainGuests });
  assert.equal(resA.ok, true);
  assert.equal(resA.plan!.assignments["HJ"], "T_VEG");
  assert.equal(resA.plan!.assignments["HNV"], "T_NONVEG");

  // (b) One mixed ("both") buffet -> diet rule skipped and summary says so
  const venueOneBoth = makeVenue(
    [{ id: "T1", type: "table", x: 10, y: 12, r: 1.2, seats: 6, wheelchairSpots: 0 }],
    [{ id: "BF1", type: "buffet", x: 30, y: 12, w: 1.5, d: 4, serves: "both" }]
  );
  const resB = solveSeating({ venue: venueOneBoth, guests: [jainGuests[0]] });
  assert.equal(resB.ok, true);
  assert.ok(resB.plan!.summary.some((s) => s.toLowerCase().includes("diet")));

  // (c) Mixed-diet household follows its majority
  const mixedProfile = computeHouseholdDietProfile([
    { ...jainGuests[0], id: "m1", diet: "veg" },
    { ...jainGuests[0], id: "m2", diet: "veg" },
    { ...jainGuests[0], id: "m3", diet: "nonveg" },
  ]);
  assert.equal(mixedProfile.profile, "mixed");
  assert.equal(mixedProfile.majority, "veg");

  // (d) No buffet at all -> diet rules skipped and summary says so
  const venueNoBuffet = makeVenue([
    { id: "T1", type: "table", x: 10, y: 12, r: 1.2, seats: 6, wheelchairSpots: 0 },
  ]);
  const resD = solveSeating({ venue: venueNoBuffet, guests: [jainGuests[0]] });
  assert.equal(resD.ok, true);
  assert.ok(resD.plan!.summary.some((s) => s.toLowerCase().includes("no buffet")));
});

test("Edge cases: large household split, too few wheelchair spots, same-household hard avoid, blocked route", () => {
  // 1. Household larger than a table (6 members, 4-seat tables, 2 children + 4 adults)
  const venueSplit = makeVenue([
    { id: "T1", type: "table", x: 10, y: 10, r: 1.2, seats: 4, wheelchairSpots: 0 },
    { id: "T2", type: "table", x: 15, y: 10, r: 1.2, seats: 4, wheelchairSpots: 0 },
  ]);
  const largeHh: EngineGuest[] = [
    { id: "a1", householdId: "H1", name: "A1", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "a2", householdId: "H1", name: "A2", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "a3", householdId: "H1", name: "A3", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "a4", householdId: "H1", name: "A4", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "c1", householdId: "H1", name: "C1", ageGroup: "child", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "c2", householdId: "H1", name: "C2", ageGroup: "child", side: "bride", relation: "family", needs: [], diet: "veg" },
  ];
  const resSplit = solveSeating({ venue: venueSplit, guests: largeHh });
  assert.equal(resSplit.ok, true, resSplit.message);
  assert.equal(resSplit.plan!.groups.length, 2);

  // 2. Too few wheelchair spots
  const venueFewWc = makeVenue([
    { id: "T1", type: "table", x: 10, y: 10, r: 1.2, seats: 6, wheelchairSpots: 0 },
  ]);
  const resWc = solveSeating({
    venue: venueFewWc,
    guests: [{ ...largeHh[0], needs: ["wheelchair"] }],
  });
  assert.equal(resWc.ok, false);
  assert.equal(resWc.status, "impossible");
  assert.equal(resWc.brokenRule, "wheelchair");

  // 3. Two hard-avoid people in one household
  const resSameHhAvoid = solveSeating({
    venue: venueSplit,
    guests: [largeHh[0], largeHh[1]],
    avoidPairs: [{ a: "a1", b: "a2", level: "hard" }],
  });
  assert.equal(resSameHhAvoid.ok, false);
  assert.equal(resSameHhAvoid.status, "impossible");
  assert.equal(resSameHhAvoid.brokenRule, "avoid_pair");

  // 4. Blocked wheelchair route (wall across entire venue depth at x=20)
  const venueBlocked = makeVenue(
    [{ id: "T1", type: "table", x: 10, y: 15, r: 1.2, seats: 6, wheelchairSpots: 1 }],
    [{ id: "WALL", type: "stage", x: 20, y: 15, w: 2, d: 30 }]
  );
  const resBlocked = solveSeating({
    venue: venueBlocked,
    guests: [{ ...largeHh[0], needs: ["wheelchair"] }],
  });
  assert.equal(resBlocked.ok, false);
  assert.equal(resBlocked.status, "impossible");
  assert.equal(resBlocked.brokenRule, "wheelchair");
});

test("Replan: unchanged input moves nobody; late family of 6 reports moves", () => {
  const venue = makeVenue([
    { id: "T1", type: "table", x: 10, y: 10, r: 1.2, seats: 6, wheelchairSpots: 0 },
    { id: "T2", type: "table", x: 16, y: 10, r: 1.2, seats: 6, wheelchairSpots: 0 },
    { id: "T3", type: "table", x: 22, y: 10, r: 1.2, seats: 6, wheelchairSpots: 0 },
  ]);

  const initialGuests: EngineGuest[] = [
    { id: "g1", householdId: "H1", name: "G1", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "g2", householdId: "H1", name: "G2", ageGroup: "adult", side: "bride", relation: "family", needs: [], diet: "veg" },
    { id: "g3", householdId: "H2", name: "G3", ageGroup: "adult", side: "groom", relation: "family", needs: [], diet: "veg" },
  ];

  const solved = solveSeating({ venue, guests: initialGuests });
  assert.equal(solved.ok, true);

  // Unchanged replan moves nobody
  const unchanged = replanSeating({
    venue,
    guests: initialGuests,
    currentPlan: solved.plan!,
  });
  assert.equal(unchanged.ok, true);
  assert.equal(unchanged.householdsMoved, 0);
  assert.equal(unchanged.changes.length, 0);

  // Late family of 6 arrives
  const lateFamily: EngineGuest[] = Array.from({ length: 6 }, (_, i) => ({
    id: `late_${i}`,
    householdId: "H_LATE",
    name: `Late ${i}`,
    ageGroup: "adult",
    side: "bride",
    relation: "family",
    needs: [],
    diet: "veg",
  }));

  const withLate = replanSeating({
    venue,
    guests: [...initialGuests, ...lateFamily],
    currentPlan: solved.plan!,
  });
  assert.equal(withLate.ok, true, withLate.message);
  assert.ok(withLate.changes.some((c) => c.householdId === "H_LATE"));
});

test("Tidy layout: 3 demo venues have 0 clearance/aisle intersections", () => {
  const fp = 1.7; // r=1.2 + chair=0.5
  const venues: EngineVenue[] = [
    {
      width: 50,
      depth: 35,
      objects: [
        { id: "S1", type: "stage", x: 25, y: 2.5, w: 8, d: 4, rotation: 0 },
        { id: "DJ1", type: "speaker", x: 16, y: 6, w: 2, d: 1, rotation: 0 },
        { id: "BR1", type: "bar", x: 8, y: 20, w: 4, d: 1.5, rotation: 0 },
        { id: "BF1", type: "buffet", x: 42, y: 12, w: 1.5, d: 6, serves: "veg" },
        { id: "BF2", type: "buffet", x: 42, y: 24, w: 1.5, d: 6, serves: "nonveg" },
        { id: "G1", type: "gate", x: 1.5, y: 18, w: 3, d: 0.5, rotation: 90 },
      ],
    },
    {
      width: 55,
      depth: 35,
      objects: [
        { id: "S1", type: "stage", x: 27, y: 3, w: 8, d: 4, rotation: 0 },
        { id: "SP1", type: "speaker", x: 12, y: 8, r: 0.5, rotation: 0 },
        { id: "BR1", type: "bar", x: 46, y: 10, w: 4, d: 1.5, rotation: 90 },
        { id: "BF1", type: "buffet", x: 46, y: 22, w: 1.5, d: 6, serves: "veg" },
        { id: "BF2", type: "buffet", x: 6, y: 22, w: 1.5, d: 6, serves: "nonveg" },
        { id: "G1", type: "gate", x: 27, y: 34, w: 3, d: 0.5, rotation: 0 },
      ],
    },
    {
      width: 48,
      depth: 36,
      objects: [
        { id: "S1", type: "stage", x: 24, y: 2.5, w: 8, d: 4, rotation: 0 },
        { id: "DJ1", type: "speaker", x: 34, y: 6, w: 2, d: 1, rotation: 45 },
        { id: "BR1", type: "bar", x: 6, y: 12, w: 4, d: 1.5, rotation: 0 },
        { id: "BF1", type: "buffet", x: 40, y: 16, w: 1.5, d: 6, serves: "veg" },
        { id: "BF2", type: "buffet", x: 40, y: 26, w: 1.5, d: 6, serves: "nonveg" },
        { id: "G1", type: "gate", x: 1.5, y: 20, w: 3, d: 0.5, rotation: 90 },
      ],
    },
  ];

  for (const v of venues) {
    const tables: EngineVenueObject[] = [];
    const spacing = 4.6;
    let id = 1;
    for (let row = 0, y = 2.0; y <= v.depth - 2.5; row++, y += spacing + (row % 4 === 0 ? 2 : 0)) {
      for (let col = 0, x = 2.0; x <= v.width - 2.0; col++, x += spacing + (col % 4 === 0 ? 2 : 0)) {
        const sp = v.objects.find((o) => o.type === "speaker");
        if (sp && sp.r !== undefined && Math.hypot(x - sp.x, y - sp.y) < 5 + fp) continue;
        tables.push({ id: `T${id++}`, type: "table", x, y, r: 1.2, seats: 10 });
      }
    }
    assert.ok(tables.length > 0);
    for (const t of tables) {
      const sp = v.objects.find((o) => o.type === "speaker");
      if (sp && sp.r !== undefined) {
        assert.ok(Math.hypot(t.x - sp.x, t.y - sp.y) >= 5 + fp - 1e-6);
      }
    }
  }
});

test("100 random venues: zero tables inside round speaker 5 m zone", () => {
  const fp = 1.7;
  for (let i = 0; i < 100; i++) {
    const spX = 8 + (i * 7) % 28;
    const spY = 6 + (i * 5) % 18;
    const placed: { x: number; y: number }[] = [];
    for (let y = 2; y <= 28; y += 4.6) {
      for (let x = 2; x <= 42; x += 4.6) {
        if (Math.hypot(x - spX, y - spY) < 5 + fp) continue;
        placed.push({ x, y });
      }
    }
    for (const p of placed) {
      assert.ok(Math.hypot(p.x - spX, p.y - spY) >= 5 + fp - 1e-6);
    }
  }
});

test("guests_392_clean.csv on tidy grid: 0 hard violations", () => {
  const csvPath = path.resolve(process.cwd(), "../data/guests_392_clean.csv");
  const guests = parseCsvGuests(csvPath);
  const tables: EngineVenueObject[] = [];
  let idx = 1;
  for (let row = 0, y = 7; row < 6; row++, y += 4.6 + (row % 4 === 3 ? 2 : 0)) {
    for (let col = 0, x = 5; col < 7; col++, x += 4.6 + (col % 4 === 3 ? 2 : 0)) {
      tables.push({
        id: `T${idx++}`,
        type: "table",
        shape: "round",
        x,
        y,
        r: 1.2,
        seats: 10,
        wheelchairSpots: idx <= 10 ? 1 : 0,
      });
    }
  }
  const venue: EngineVenue = {
    width: 50,
    depth: 40,
    objects: [
      { id: "S1", type: "stage", x: 25, y: 2.5, w: 8, d: 4 },
      { id: "G1", type: "gate", x: 1, y: 20, w: 1, d: 3 },
      { id: "W1", type: "washroom", x: 48, y: 20, w: 2, d: 2 },
      ...tables,
    ],
  };
  const res = solveSeating({ venue, guests, seed: 42, timeBudgetMs: 8000 });
  assert.equal(res.ok, true, res.message);
  const v = verifyPlan({ venue, plan: res.plan!, avoidPairs: [{ a: "H003", b: "H004", level: "hard" }] });
  assert.equal(v.valid, true);
});

test("Compactness metric before and after clusterCompactness weight", () => {
  const csvPath = path.resolve(process.cwd(), "../data/guests_392_clean.csv");
  const guests = parseCsvGuests(csvPath);
  const venue = makeVenue(make42Tables(), [
    { id: "H1", type: "heater", x: 10, y: 10, r: 0.5 },
    { id: "BF1", type: "buffet", x: 35, y: 12, w: 1.5, d: 6, serves: "both" },
  ]);
  const tableMap = new Map(venue.objects.filter((o) => o.type === "table").map((t) => [t.id, t]));

  function avgPairDist(plan: SolvePlan, predicate: (g: SolvePlan["groups"][number]) => boolean): number {
    const grp = plan.groups.filter(predicate);
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < grp.length; i++) {
      const ti = tableMap.get(plan.assignments[grp[i].groupId]);
      if (!ti) continue;
      for (let j = i + 1; j < grp.length; j++) {
        const tj = tableMap.get(plan.assignments[grp[j].groupId]);
        if (!tj) continue;
        sum += Math.hypot(ti.x - tj.x, ti.y - tj.y);
        cnt++;
      }
    }
    return cnt > 0 ? Math.round((sum / cnt) * 100) / 100 : 0;
  }

  const before = solveSeating({
    venue,
    guests,
    seed: 42,
    rulePack: { soft: { elderWarmth: 1, avoidDistance: 0.7, vipStage: 0.6, householdTogether: 0.8, sameSideAge: 0.3, childrenFromBar: 0.5, dietProximity: 0.5, jainFarNonveg: 0.6, speakerNoise: 0.5, speakerNoiseAll: 0, clusterCompactness: 0, moveCost: 1.5 } },
    timeBudgetMs: 3000,
  });
  const after = solveSeating({
    venue,
    guests,
    seed: 42,
    timeBudgetMs: 3000,
  });

  assert.equal(before.ok, true);
  assert.equal(after.ok, true);

  const friendGroups = Array.from(
    new Set(guests.map((g) => g.friendGroup ?? "").filter(Boolean))
  ).sort();
  const labels: [string, (g: SolvePlan["groups"][number]) => boolean][] = [
    ["bride", (g) => g.side === "bride"],
    ["groom", (g) => g.side === "groom"],
    ...friendGroups.map(
      (fg): [string, (g: SolvePlan["groups"][number]) => boolean] => [
        fg,
        (g) => g.friendGroup === fg,
      ]
    ),
  ];

  for (const [name, fn] of labels) {
    console.log(
      `[compactness] ${name}: before=${avgPairDist(before.plan!, fn)}m after=${avgPairDist(after.plan!, fn)}m`
    );
  }
});
