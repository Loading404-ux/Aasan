import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CLEARANCES,
  aislesToPathObjects,
  generateMainAisles,
  detectAutoTableConflicts,
  detectOutOfBounds,
  findConflictingPaths,
  generateTableLayout,
  isPointInAnyAisle,
  isPointInObjectClearance,
  reflowAutoTables,
} from "../table-layout";
import {
  applyWallAnchor,
  autoAnchorLegacyWallObjects,
  detectOverlaps,
  tableIntersectsManualPath,
  getRoundTableRadius,
} from "../venue-utils";
import type { VenueData, VenueObject } from "../../types/venue";

function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function assertNoClearanceOrAisleViolations(
  result: ReturnType<typeof generateTableLayout>,
  label: string
) {
  const nonTables = result.nextVenue.objects.filter((o) => o.type !== "table");
  const autoTables = result.nextVenue.objects.filter(
    (o) => o.type === "table" && o.source === "auto"
  );
  for (const t of autoTables) {
    const r = t.r ?? getRoundTableRadius(t.seats ?? 10);
    const hx = t.r !== undefined ? r + DEFAULT_CLEARANCES.chairDepth : (t.w ?? 2) / 2;
    const hy =
      t.r !== undefined
        ? r + DEFAULT_CLEARANCES.chairDepth
        : (t.d ?? 1) / 2 + DEFAULT_CLEARANCES.chairDepth;
    for (const obs of nonTables) {
      assert.equal(
        isPointInObjectClearance(t.x, t.y, hx, hy, obs, DEFAULT_CLEARANCES, t.rotation ?? 0),
        false,
        `${label}: table ${t.id} at (${t.x}, ${t.y}) intersects clearance of ${obs.id} (${obs.type})`
      );
    }
    assert.equal(
      isPointInAnyAisle(t.x, t.y, Math.max(hx, hy), result.aisles),
      false,
      `${label}: table ${t.id} at (${t.x}, ${t.y}) blocks an aisle`
    );
  }
}

const DEMO_VENUES: { name: string; venue: VenueData }[] = [
  {
    name: "Demo 1 (Stage + DF + Gate + Washroom + Bar + Buffet + Speaker)",
    venue: {
      width: 45,
      depth: 30,
      objects: [
        { id: "S1", type: "stage", x: 22.5, y: 2.5, w: 8, d: 4, rotation: 0, facing: 0 },
        { id: "DF1", type: "dance_floor", x: 22.5, y: 8.5, w: 6, d: 5, rotation: 0 },
        {
          id: "G1",
          type: "gate",
          x: 0,
          y: 3,
          w: 3,
          d: 0.5,
          rotation: 270,
          facing: 270,
          draught: true,
          anchor: { wall: "left", from: "start", offset: 3 },
        },
        {
          id: "W1",
          type: "washroom",
          x: 10,
          y: 30,
          w: 3,
          d: 2.5,
          rotation: 180,
          facing: 180,
          anchor: { wall: "bottom", from: "start", offset: 10 },
        },
        { id: "BR1", type: "bar", x: 6, y: 12, w: 4, d: 1.5, rotation: 270, facing: 270 },
        { id: "BF1", type: "buffet", x: 40, y: 12, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "veg" },
        { id: "SP1", type: "speaker", x: 16, y: 4, w: 1, d: 1, rotation: 0, facing: 0 },
      ],
    },
  },
  {
    name: "Demo 2 (Dual Buffets + Bottom Stage + Corner Gate)",
    venue: {
      width: 42,
      depth: 32,
      objects: [
        { id: "S1", type: "stage", x: 21, y: 28, w: 9, d: 4, rotation: 180, facing: 180 },
        { id: "DF1", type: "dance_floor", x: 21, y: 21, w: 6, d: 5, rotation: 0 },
        {
          id: "G1",
          type: "gate",
          x: 3,
          y: 0,
          w: 3,
          d: 0.5,
          rotation: 0,
          facing: 0,
          anchor: { wall: "top", from: "start", offset: 3 },
        },
        { id: "BF1", type: "buffet", x: 4, y: 14, w: 6, d: 1.5, rotation: 270, facing: 270, serves: "veg" },
        { id: "BF2", type: "buffet", x: 38, y: 14, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "nonveg" },
        { id: "SP1", type: "speaker", x: 27, y: 27, r: 0.5, rotation: 0 },
      ],
    },
  },
  {
    name: "Demo 3 (Wide Banquet with Washroom + Right Gate + Bar)",
    venue: {
      width: 50,
      depth: 34,
      objects: [
        { id: "S1", type: "stage", x: 25, y: 3, w: 10, d: 4, rotation: 0, facing: 0 },
        { id: "DF1", type: "dance_floor", x: 25, y: 9.5, w: 7, d: 5, rotation: 0 },
        {
          id: "G1",
          type: "gate",
          x: 50,
          y: 30,
          w: 3,
          d: 0.5,
          rotation: 90,
          facing: 90,
          anchor: { wall: "right", from: "end", offset: 4 },
        },
        {
          id: "W1",
          type: "washroom",
          x: 40,
          y: 34,
          w: 3,
          d: 2.5,
          rotation: 180,
          facing: 180,
          anchor: { wall: "bottom", from: "end", offset: 10 },
        },
        { id: "BR1", type: "bar", x: 8, y: 22, w: 4, d: 1.5, rotation: 0, facing: 0 },
        { id: "BF1", type: "buffet", x: 45, y: 15, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "both" },
        { id: "H1", type: "heater", x: 15, y: 12, r: 0.5, rotation: 0 },
      ],
    },
  },
];

test("3 demo venues: zero table footprints intersect oriented clearances or aisles", () => {
  for (const { name, venue } of DEMO_VENUES) {
    const res = generateTableLayout({
      venue,
      mode: "replace",
      totalTablesNeeded: 42,
      seatsPerTable: 10,
      layoutStyle: "tidy",
      clearances: DEFAULT_CLEARANCES,
    });
    assertNoClearanceOrAisleViolations(res, name);
    assert.equal(res.outOfBounds.length, 0, `${name}: expected 0 out of bounds`);
    assert.ok(res.placedCount > 0, `${name}: should place tables`);
  }
});

test("100 random venues: zero auto tables intersect oriented clearances or aisles", () => {
  const rng = seededRng(20261219);
  for (let i = 0; i < 100; i++) {
    const w = 32 + Math.floor(rng() * 20);
    const d = 24 + Math.floor(rng() * 16);
    const gateWall = (["top", "bottom", "left", "right"] as const)[Math.floor(rng() * 4)];
    const gate = applyWallAnchor(
      {
        id: "G1",
        type: "gate",
        x: 0,
        y: 0,
        w: 3,
        d: 0.5,
        rotation: 0,
        anchor: { wall: gateWall, from: rng() > 0.5 ? "start" : "end", offset: 3 + Math.floor(rng() * 4) },
      },
      w,
      d
    );
    const washroom = applyWallAnchor(
      {
        id: "W1",
        type: "washroom",
        x: 0,
        y: 0,
        w: 3,
        d: 2.5,
        rotation: 0,
        anchor: { wall: "bottom", from: "start", offset: 4 + Math.floor(rng() * 10) },
      },
      w,
      d
    );
    const objs: VenueObject[] = [
      { id: "S1", type: "stage", x: w / 2, y: 3, w: 8, d: 4, rotation: 0, facing: 0 },
      gate,
      washroom,
      {
        id: "SP1",
        type: "speaker",
        x: 6 + rng() * (w - 12),
        y: 5 + rng() * (d - 10),
        w: 1.5,
        d: 1,
        rotation: Math.floor(rng() * 4) * 90,
      },
      {
        id: "BF1",
        type: "buffet",
        x: w - 4,
        y: 6 + rng() * (d - 12),
        w: 6,
        d: 1.5,
        rotation: 90,
        facing: 90,
      },
      {
        id: "BR1",
        type: "bar",
        x: 5 + rng() * 6,
        y: 8 + rng() * (d - 14),
        w: 4,
        d: 1.5,
        rotation: 270,
        facing: 270,
      },
    ];
    const res = generateTableLayout({
      venue: { width: w, depth: d, objects: objs },
      mode: "replace",
      totalTablesNeeded: 24,
      seatsPerTable: 10,
      layoutStyle: i % 2 === 0 ? "tidy" : "compact",
      clearances: DEFAULT_CLEARANCES,
    });
    assertNoClearanceOrAisleViolations(res, `Random venue #${i + 1}`);
  }
});

test("Wall-anchored gate preserves wall and corner offset across 4 resize cases", () => {
  const gateBottomEnd = applyWallAnchor(
    {
      id: "G1",
      type: "gate",
      x: 0,
      y: 0,
      w: 3,
      d: 0.5,
      rotation: 0,
      anchor: { wall: "bottom", from: "end", offset: 4 },
    },
    40,
    30
  );
  assert.equal(gateBottomEnd.x, 36);
  assert.equal(gateBottomEnd.y, 30);

  const cases: [number, number, number, number][] = [
    [45, 30, 41, 30], // grow width
    [40, 40, 36, 40], // grow depth
    [30, 25, 26, 25], // shrink both
    [40, 20, 36, 20], // shrink depth
  ];
  for (const [w, d, expectedX, expectedY] of cases) {
    const resized = applyWallAnchor(gateBottomEnd, w, d);
    assert.equal(resized.y, expectedY, `gate y on ${w}x${d}`);
    assert.equal(resized.x, expectedX, `gate x on ${w}x${d}`);
    assert.equal(resized.facing, 180, `gate faces inward (+north) on bottom wall`);
    assert.equal(resized.anchor?.offset, 4);
  }
});

test("Washroom on bottom wall keeps front zone (3.5m deep, +1m sides) clear of tables", () => {
  const washroom = applyWallAnchor(
    {
      id: "W1",
      type: "washroom",
      x: 0,
      y: 0,
      w: 3,
      d: 2.5,
      rotation: 0,
      anchor: { wall: "bottom", from: "start", offset: 20 },
    },
    40,
    30
  );
  const venue: VenueData = {
    width: 40,
    depth: 30,
    objects: [
      { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4, rotation: 0, facing: 0 },
      washroom,
    ],
  };
  const res = generateTableLayout({
    venue,
    mode: "replace",
    totalTablesNeeded: 42,
    seatsPerTable: 10,
    layoutStyle: "compact",
    clearances: DEFAULT_CLEARANCES,
  });
  for (const t of res.nextVenue.objects.filter((o) => o.type === "table")) {
    const r = t.r ?? getRoundTableRadius(t.seats ?? 10);
    const fp = r + DEFAULT_CLEARANCES.chairDepth;
    // Washroom centre is (20, 30), facing 180° (up), front edge at y = 30 - 1.25 - 3.5 = 25.25
    const insideX = t.x + fp > 20 - 2.5 + 1e-3 && t.x - fp < 20 + 2.5 - 1e-3;
    const insideFrontY = t.y + fp > 30 - 1.25 - 3.5 + 1e-3;
    assert.equal(insideX && insideFrontY, false, `Table ${t.id} entered washroom front zone`);
  }
});

test("Legacy venue JSON (no anchor, no facing) loads cleanly and auto-anchors wall objects", () => {
  const legacy: VenueData = {
    width: 40,
    depth: 30,
    objects: [
      { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4, rotation: 0 },
      { id: "G1", type: "gate", x: 0.3, y: 15, w: 3, d: 0.5, rotation: 90, draught: true },
      { id: "W1", type: "washroom", x: 10, y: 29, w: 3, d: 2.5, rotation: 0 },
    ],
  };
  const migrated = autoAnchorLegacyWallObjects(legacy);
  assert.ok(migrated.anchoredIds.includes("G1"), "G1 should be auto-anchored");
  assert.ok(migrated.anchoredIds.includes("W1"), "W1 should be auto-anchored");

  const res = generateTableLayout({
    venue: migrated.venue,
    mode: "replace",
    totalTablesNeeded: 30,
    seatsPerTable: 10,
    layoutStyle: "tidy",
    clearances: DEFAULT_CLEARANCES,
  });
  assertNoClearanceOrAisleViolations(res, "Legacy migrated venue");
  assert.equal(detectOutOfBounds(res.nextVenue, DEFAULT_CLEARANCES).length, 0);
});

test("Determinism: same input twice yields identical layout and zones", () => {
  const venue = DEMO_VENUES[0].venue;
  const r1 = generateTableLayout({
    venue,
    mode: "replace",
    totalTablesNeeded: 42,
    seatsPerTable: 10,
    layoutStyle: "tidy",
    clearances: DEFAULT_CLEARANCES,
  });
  const r2 = generateTableLayout({
    venue,
    mode: "replace",
    totalTablesNeeded: 42,
    seatsPerTable: 10,
    layoutStyle: "tidy",
    clearances: DEFAULT_CLEARANCES,
  });
  assert.deepEqual(
    r1.nextVenue.objects.map((o) => ({ id: o.id, x: o.x, y: o.y, zone: o.zone })),
    r2.nextVenue.objects.map((o) => ({ id: o.id, x: o.x, y: o.y, zone: o.zone }))
  );
});

test("Report: 42 tables in 45x30m and 40x30m (placed, orphans, out-of-bounds)", () => {
  for (const [w, d] of [
    [45, 30],
    [40, 30],
  ]) {
    const venue: VenueData = {
      width: w,
      depth: d,
      objects: [
        { id: "S1", type: "stage", x: w / 2, y: 2.5, w: 8, d: 4, rotation: 0, facing: 0 },
        { id: "DF1", type: "dance_floor", x: w / 2, y: 8.5, w: 6, d: 5, rotation: 0 },
        applyWallAnchor(
          { id: "G1", type: "gate", x: 0, y: 0, w: 3, d: 0.5, rotation: 0, anchor: { wall: "left", from: "start", offset: 3 } },
          w,
          d
        ),
        { id: "BF1", type: "buffet", x: w - 5, y: 12, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "both" },
        { id: "H1", type: "heater", x: 10, y: 8, r: 0.5, rotation: 0 },
      ],
    };
    const res = generateTableLayout({
      venue,
      mode: "replace",
      totalTablesNeeded: 42,
      seatsPerTable: 10,
      layoutStyle: "tidy",
      clearances: DEFAULT_CLEARANCES,
    });
    console.log(
      `[REPORT ${w}x${d}m] placed=${res.placedCount}/42, orphans=${res.orphanIds.length}, outOfBounds=${res.outOfBounds.length}`
    );
    assert.equal(res.outOfBounds.length, 0);
    // Reflow keeps manual/pinned untouched
    const reflowRes = reflowAutoTables(res.nextVenue, DEFAULT_CLEARANCES, "tidy");
    assert.equal(reflowRes.afterConflicts, 0);
  }
});

test("Routed aisles: axis-aligned segments, zero diagonals, deterministic, resize-valid", () => {
  const venue = DEMO_VENUES[0].venue;
  const r1 = generateTableLayout({
    venue,
    mode: "replace",
    totalTablesNeeded: 42,
    seatsPerTable: 10,
    layoutStyle: "tidy",
    clearances: DEFAULT_CLEARANCES,
    autoAisles: true,
  });
  const r2 = generateTableLayout({
    venue,
    mode: "replace",
    totalTablesNeeded: 42,
    seatsPerTable: 10,
    layoutStyle: "tidy",
    clearances: DEFAULT_CLEARANCES,
    autoAisles: true,
  });

  assert.ok(r1.aisles.length >= 2, "expected routed main aisle and branches");
  assert.deepEqual(
    r1.aisles.map((a) => ({ id: a.id, points: a.points, width: a.width })),
    r2.aisles.map((a) => ({ id: a.id, points: a.points, width: a.width })),
    "routed aisles must be deterministic"
  );

  for (const a of r1.aisles) {
    const pts = a.points ?? [];
    assert.ok(pts.length >= 2, `aisle ${a.id} has polyline points`);
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = Math.abs(pts[i + 1].x - pts[i].x);
      const dy = Math.abs(pts[i + 1].y - pts[i].y);
      assert.ok(
        dx < 1e-6 || dy < 1e-6,
        `aisle ${a.id} segment ${i} is diagonal: (${pts[i].x},${pts[i].y}) -> (${pts[i + 1].x},${pts[i + 1].y})`
      );
    }
  }

  // Resize cases: 40x30 -> 45x30 and 40x40
  const base40: VenueData = {
    width: 40,
    depth: 30,
    objects: [
      { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4, rotation: 0, facing: 0 },
      { id: "DF1", type: "dance_floor", x: 20, y: 8.5, w: 6, d: 5, rotation: 0 },
      applyWallAnchor(
        { id: "G1", type: "gate", x: 0, y: 0, w: 3, d: 0.5, rotation: 0, anchor: { wall: "left", from: "start", offset: 3 } },
        40,
        30
      ),
      { id: "BF1", type: "buffet", x: 35, y: 12, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "both" },
    ],
  };

  for (const [rw, rd] of [
    [40, 30],
    [45, 30],
    [40, 40],
  ]) {
    const resizedVenue: VenueData = {
      width: rw,
      depth: rd,
      objects: base40.objects.map((o) => (o.anchor ? applyWallAnchor(o, rw, rd) : o)),
    };
    const res = generateTableLayout({
      venue: resizedVenue,
      mode: "replace",
      totalTablesNeeded: 42,
      seatsPerTable: 10,
      layoutStyle: "tidy",
      clearances: DEFAULT_CLEARANCES,
      autoAisles: true,
    });
    assertNoClearanceOrAisleViolations(res, `Resized routed ${rw}x${rd}m`);
    for (const a of res.aisles) {
      const pts = a.points ?? [];
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = Math.abs(pts[i + 1].x - pts[i].x);
        const dy = Math.abs(pts[i + 1].y - pts[i].y);
        assert.ok(dx < 1e-6 || dy < 1e-6, `resized ${rw}x${rd}m aisle segment must be axis-aligned`);
      }
    }
    const ratio =
      res.tablesWithoutAisles > 0
        ? Math.round((res.tablesWithAisles / res.tablesWithoutAisles) * 100)
        : 100;
    console.log(
      `[AISLE BUDGET ${rw}x${rd}m] withAisles=${res.tablesWithAisles}, withoutAisles=${res.tablesWithoutAisles} (${ratio}%), aisleArea=${res.aisleAreaShare}%, aisles=${res.aisles.length}`
    );
  }
});

test("Re-flow clears a movable path conflict without changing route or table identity", () => {
  const manualPath: VenueObject = { id: "PT1", type: "path", x: 10, y: 8, w: 10, d: 2, rotation: 0 };
  const route: VenueObject = {
    id: "PT_auto", type: "path", kind: "aisle", auto: true,
    x: 1, y: 10, w: 2, rotation: 0, points: [{ x: 1, y: 0 }, { x: 1, y: 20 }],
  };
  const manual: VenueObject = { id: "T1", type: "table", x: 14, y: 15, rotation: 0, r: 1, seats: 4 };
  const pinned: VenueObject = {
    id: "T2", type: "table", source: "auto", pinned: true, x: 20, y: 15, rotation: 0, r: 1.2, seats: 8,
  };
  const moving: VenueObject = {
    id: "T9", type: "table", source: "auto", shape: "round", x: 10, y: 8, rotation: 0, r: 1.2, seats: 8,
    wheelchairSpots: 1, label: "Family", warmthOverride: "warm",
  };
  const venue: VenueData = { width: 25, depth: 20, objects: [manualPath, route, manual, pinned, moving] };
  const beforeIds = detectAutoTableConflicts(venue);
  assert.deepEqual([...beforeIds], ["T9"]);
  assert.deepEqual(findConflictingPaths(venue, beforeIds, DEFAULT_CLEARANCES), [manualPath]);
  const result = reflowAutoTables(venue);
  assert.equal(result.beforeConflicts, 1);
  assert.equal(result.afterConflicts, 0);
  assert.equal(result.movedCount, 1);
  assert.deepEqual(result.nextVenue.objects.slice(0, -1), venue.objects.slice(0, -1));
  const changed = result.nextVenue.objects.at(-1)!;
  assert.deepEqual({ ...changed, x: moving.x, y: moving.y }, moving);
  assert.deepEqual(reflowAutoTables(venue), result);
});

test("Re-flow with no room does not delete tables, move paths, or return a new venue", () => {
  const venue: VenueData = { width: 11, depth: 11, objects: [
    { id: "PT1", type: "path", x: 5.5, y: 5.5, w: 11, d: 11, rotation: 0 },
    { id: "T9", type: "table", source: "auto", shape: "round", x: 5, y: 5, rotation: 0, r: 1.2, seats: 8 },
  ] };
  const result = reflowAutoTables(venue);
  assert.equal(result.beforeConflicts, 1);
  assert.equal(result.afterConflicts, 1);
  assert.equal(result.movedCount, 0);
  assert.strictEqual(result.nextVenue, venue);
});

test("Re-flow leaves a conflicting pinned table and its path untouched", () => {
  const venue: VenueData = { width: 18, depth: 18, objects: [
    { id: "PT1", type: "path", x: 8, y: 8, w: 8, d: 2, rotation: 0 },
    { id: "T9", type: "table", source: "auto", pinned: true, x: 8, y: 8, rotation: 0, r: 1.2, seats: 8 },
    { id: "T10", type: "table", source: "auto", x: 14, y: 14, rotation: 0, r: 1.2, seats: 8 },
  ] };
  const result = reflowAutoTables(venue);
  assert.equal(result.beforeConflicts, 1);
  assert.equal(result.afterConflicts, 1);
  assert.equal(result.movedCount, 0);
  assert.strictEqual(result.nextVenue, venue);
});

test("A diagonal manual path does not collide with tables in its empty AABB corners", () => {
  const path: VenueObject = { id: "PT1", type: "path", x: 10, y: 10, w: 10, d: 0.6, rotation: 45 };
  const corner: VenueObject = { id: "T1", type: "table", source: "auto", x: 7, y: 13, r: 0.8, seats: 4, rotation: 0 };
  const onPath = { ...corner, id: "T2", x: 10, y: 10 };
  const venue: VenueData = { width: 22, depth: 22, objects: [path, corner, onPath] };

  assert.deepEqual([...detectOverlaps(venue.objects)], ["PT1", "T2"]);
  assert.deepEqual([...detectAutoTableConflicts(venue)], ["T2"]);
  assert.deepEqual(findConflictingPaths(venue, new Set(["T1"]), DEFAULT_CLEARANCES), []);
});

test("Rotated rectangular table chair clearance follows its local depth", () => {
  const table: VenueObject = {
    id: "T1", type: "table", source: "auto", shape: "rect", x: 8, y: 8, w: 4, d: 1, seats: 8, rotation: 90,
  };
  const beside: VenueObject = { id: "PT1", type: "path", x: 9, y: 8, w: 0.2, d: 2, rotation: 0 };
  const beyondEnd: VenueObject = { id: "PT2", type: "path", x: 8, y: 10.35, w: 2, d: 0.2, rotation: 0 };
  const venue: VenueData = { width: 22, depth: 22, objects: [table, beside, beyondEnd] };
  assert.equal(tableIntersectsManualPath(table, beside), false);
  assert.equal(tableIntersectsManualPath(table, beside, DEFAULT_CLEARANCES.chairDepth), true);
  assert.equal(tableIntersectsManualPath(table, beyondEnd, DEFAULT_CLEARANCES.chairDepth), false);
  const tableIds = detectAutoTableConflicts(venue);
  assert.deepEqual([...tableIds], ["T1"]);
  assert.deepEqual(findConflictingPaths(venue, tableIds, DEFAULT_CLEARANCES), [beside]);
});

test("A venue with Auto aisles off does not report hypothetical routed conflicts", () => {
  const venue: VenueData = { width: 35, depth: 22, objects: [
    { id: "G1", type: "gate", x: 0, y: 8, w: 3, d: 0.5, rotation: 270, facing: 270 },
    { id: "S1", type: "stage", x: 26, y: 5, w: 6, d: 2, rotation: 0, facing: 0 },
    { id: "T1", type: "table", source: "auto", x: 6, y: 7, r: 0.8, seats: 4, rotation: 0 },
  ] };
  const paths = aislesToPathObjects(generateMainAisles(venue));
  assert.ok(paths.length > 0);
  assert.deepEqual([...detectAutoTableConflicts(venue)], []);
  const reflowed = reflowAutoTables(venue);
  assert.equal(reflowed.beforeConflicts, 0);
  assert.deepEqual(reflowed.nextVenue.objects.filter((obj) => obj.type === "path"), []);
  const withPaths = { ...venue, objects: [...venue.objects, ...paths] };
  assert.deepEqual([...detectAutoTableConflicts(withPaths)], ["T1"]);
  assert.deepEqual(findConflictingPaths(withPaths, new Set(["T1"]), DEFAULT_CLEARANCES), paths);
});
