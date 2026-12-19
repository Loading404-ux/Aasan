import {
  AnchorFrom,
  PaletteItem,
  VenueData,
  VenueObject,
  VenueObjectType,
  WallAnchor,
  WallSide,
} from "@/types/venue";

import { getRoundTableRadius } from "./round-table-size";
export { getRoundTableRadius } from "./round-table-size";

export const GRID_STEP = 0.5;
export const DEFAULT_WALL_CORNER_OFFSET = 3.0;
export const LEGACY_WALL_SNAP_THRESHOLD = 0.5;

export const WALL_OBJECT_TYPES: ReadonlySet<VenueObjectType> = new Set([
  "gate",
  "washroom",
  "open_side",
  "parking",
]);

export function isWallObjectType(type: VenueObjectType): boolean {
  return WALL_OBJECT_TYPES.has(type);
}

/**
 * Facing convention (documented in docs/CONTRACTS.md):
 * 0° = +Y (south / down), 90° = -X (west / left), 180° = -Y (north / up), 270° = +X (east / right).
 * Objects anchored to a wall face inward by default.
 */
export function getInwardFacing(wall: WallSide): number {
  switch (wall) {
    case "top":
      return 0;
    case "right":
      return 90;
    case "bottom":
      return 180;
    case "left":
      return 270;
  }
}

export function getObjectFacing(obj: VenueObject): number {
  if (typeof obj.facing === "number" && Number.isFinite(obj.facing)) {
    return ((obj.facing % 360) + 360) % 360;
  }
  if (obj.anchor) {
    return getInwardFacing(obj.anchor.wall);
  }
  return ((obj.rotation ?? 0) % 360 + 360) % 360;
}

/** Unit vector pointing in the object's front direction. */
export function getFacingVector(deg: number): { fx: number; fy: number } {
  const rad = (deg * Math.PI) / 180;
  return { fx: -Math.sin(rad), fy: Math.cos(rad) };
}

function getAnchorHalfSpanAlongWall(obj: VenueObject): number {
  if (obj.r !== undefined) return obj.r;
  return (obj.w ?? 2) / 2;
}

/** Positions an anchored object centred on its wall at the stored corner offset, facing inward. */
export function applyWallAnchor(
  obj: VenueObject,
  venueWidth: number,
  venueDepth: number
): VenueObject {
  if (!obj.anchor) return obj;
  const { wall, from } = obj.anchor;
  const wallLen = wall === "top" || wall === "bottom" ? venueWidth : venueDepth;
  const halfSpan = getAnchorHalfSpanAlongWall(obj);
  const minOffset = Math.min(halfSpan, wallLen / 2);
  const maxOffset = Math.max(minOffset, wallLen - halfSpan);
  const clampedOffset = Math.round(Math.max(minOffset, Math.min(maxOffset, obj.anchor.offset)) * 100) / 100;
  const posAlong = from === "start" ? clampedOffset : wallLen - clampedOffset;

  const inwardFacing = getInwardFacing(wall);
  const rotation = inwardFacing;
  const facing = inwardFacing;
  // Deep wall rooms (washroom, parking) sit flush inside the wall so they never clip outside the canvas;
  // thin openings (gate, open_side) remain centred on the wall edge.
  const inset =
    obj.type === "washroom" || obj.type === "parking" || obj.type === "stage" || obj.type === "buffet" || obj.type === "bar" || obj.type === "speaker"
      ? (obj.r !== undefined ? obj.r : (obj.d ?? 0.5) / 2)
      : 0;

  let x = obj.x;
  let y = obj.y;
  if (wall === "top") {
    x = posAlong;
    y = inset;
  } else if (wall === "bottom") {
    x = posAlong;
    y = venueDepth - inset;
  } else if (wall === "left") {
    x = inset;
    y = posAlong;
  } else {
    x = venueWidth - inset;
    y = posAlong;
  }

  return {
    ...obj,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
    rotation,
    facing,
    anchor: { wall, from, offset: clampedOffset },
  };
}

/** Snap an arbitrary point (e.g., drag position) to the nearest wall and compute corner-relative anchor. */
export function snapPointToWallAnchor(
  px: number,
  py: number,
  obj: VenueObject,
  venueWidth: number,
  venueDepth: number,
  snapOffset?: number
): WallAnchor {
  const dists: { wall: WallSide; dist: number }[] = [
    { wall: "top", dist: Math.abs(py) },
    { wall: "bottom", dist: Math.abs(venueDepth - py) },
    { wall: "left", dist: Math.abs(px) },
    { wall: "right", dist: Math.abs(venueWidth - px) },
  ];
  dists.sort((a, b) => a.dist - b.dist);
  // Allow dragging a wall object onto any wall by always snapping to the nearest wall
  const wall = dists[0].wall;
  const wallLen = wall === "top" || wall === "bottom" ? venueWidth : venueDepth;
  const pos = wall === "top" || wall === "bottom" ? px : py;
  const clampedPos = Math.max(0, Math.min(wallLen, pos));
  const halfSpan = getAnchorHalfSpanAlongWall(obj);

  const from: AnchorFrom = clampedPos <= wallLen / 2 ? "start" : "end";
  const rawOffset =
    snapOffset !== undefined
      ? snapOffset
      : from === "start"
      ? clampedPos
      : wallLen - clampedPos;
  const minOffset = Math.min(halfSpan, wallLen / 2);
  const maxOffset = Math.max(minOffset, wallLen - halfSpan);
  const offset = Math.round(Math.max(minOffset, Math.min(maxOffset, rawOffset)) * 100) / 100;
  return { wall, from, offset };
}

/** Snap a brand-new wall object to a wall at DEFAULT_WALL_CORNER_OFFSET (3 m) from the nearest corner. */
export function attachDefaultWallAnchor(
  obj: VenueObject,
  venueWidth: number,
  venueDepth: number,
  hintX?: number,
  hintY?: number
): VenueObject {
  const px = hintX ?? 0;
  const py = hintY ?? DEFAULT_WALL_CORNER_OFFSET;
  const dists: { wall: WallSide; dist: number }[] = [
    { wall: "top", dist: Math.abs(py) },
    { wall: "bottom", dist: Math.abs(venueDepth - py) },
    { wall: "left", dist: Math.abs(px) },
    { wall: "right", dist: Math.abs(venueWidth - px) },
  ];
  dists.sort((a, b) => a.dist - b.dist);
  const wall = hintX === undefined && hintY === undefined ? "left" : dists[0].wall;
  const wallLen = wall === "top" || wall === "bottom" ? venueWidth : venueDepth;
  const pos = wall === "top" || wall === "bottom" ? px : py;
  const from: AnchorFrom = pos <= wallLen / 2 ? "start" : "end";
  const halfSpan = getAnchorHalfSpanAlongWall(obj);
  const desired = Math.max(halfSpan, DEFAULT_WALL_CORNER_OFFSET);
  const offset = Math.round(Math.min(desired, wallLen / 2) * 100) / 100;
  return applyWallAnchor(
    {
      ...obj,
      facing: undefined,
      anchor: { wall, from, offset },
    },
    venueWidth,
    venueDepth
  );
}

/**
 * Legacy migration helper: for venue JSON loaded without `anchor`,
 * auto-anchor any wall object touching a wall (within 0.5 m).
 */
export function autoAnchorLegacyWallObjects(venue: VenueData): {
  venue: VenueData;
  anchoredIds: string[];
} {
  const anchoredIds: string[] = [];
  const nextObjects = venue.objects.map((obj) => {
    if (obj.anchor || !isWallObjectType(obj.type)) return obj;
    const { hx, hy } = getObjectHalfExtents(obj);
    const dTop = Math.abs(obj.y - hy);
    const dBottom = Math.abs(venue.depth - (obj.y + hy));
    const dLeft = Math.abs(obj.x - hx);
    const dRight = Math.abs(venue.width - (obj.x + hx));
    const candidates: { wall: WallSide; dist: number }[] = [
      { wall: "top", dist: Math.min(dTop, Math.abs(obj.y)) },
      { wall: "bottom", dist: Math.min(dBottom, Math.abs(venue.depth - obj.y)) },
      { wall: "left", dist: Math.min(dLeft, Math.abs(obj.x)) },
      { wall: "right", dist: Math.min(dRight, Math.abs(venue.width - obj.x)) },
    ];
    candidates.sort((a, b) => a.dist - b.dist);
    const best = candidates[0];
    if (best.dist > LEGACY_WALL_SNAP_THRESHOLD) return obj;

    const wall = best.wall;
    const wallLen = wall === "top" || wall === "bottom" ? venue.width : venue.depth;
    const pos = wall === "top" || wall === "bottom" ? obj.x : obj.y;
    const from: AnchorFrom = pos <= wallLen / 2 ? "start" : "end";
    const halfSpan = getAnchorHalfSpanAlongWall(obj);
    const rawOffset = from === "start" ? pos : wallLen - pos;
    const offset = Math.round(Math.max(halfSpan, Math.min(wallLen - halfSpan, rawOffset)) * 100) / 100;
    anchoredIds.push(obj.id);
    return applyWallAnchor(
      {
        ...obj,
        facing: undefined,
        anchor: { wall, from, offset },
      },
      venue.width,
      venue.depth
    );
  });

  return {
    venue: anchoredIds.length > 0 ? { ...venue, objects: nextObjects } : venue,
    anchoredIds,
  };
}

export const PALETTE_ITEMS: PaletteItem[] = [
  {
    type: "table",
    shape: "round",
    name: "Round Table",
    description: "Circular table. Edit seat count, wheelchair spots, and warmth override.",
    group: "Seating",
    defaultR: 0.9,
    defaultSeats: 4,
    defaultWheelchairSpots: 1,
  },
  {
    type: "table",
    shape: "rect",
    name: "Rect Table",
    description: "Rectangular table. Edit seat count, wheelchair spots, and warmth override.",
    group: "Seating",
    defaultW: 2.4,
    defaultD: 1.0,
    defaultSeats: 4,
    defaultWheelchairSpots: 1,
  },
  {
    type: "stage",
    name: "Stage",
    description: "Main mandap or couple stage. VIP & close family prefer nearby.",
    group: "Event",
    defaultW: 8,
    defaultD: 4,
  },
  {
    type: "dance_floor",
    name: "DJ + Dance Floor",
    description: "Place the DJ booth and dance floor together. Resize the floor independently.",
    group: "Event",
    defaultW: 7.4,
    defaultD: 2.38,
    withDjBooth: true,
  },
  {
    type: "bar",
    name: "Bar",
    description: "Drinks counter. Children are seated away from the bar.",
    group: "Event",
    defaultW: 4,
    defaultD: 1.5,
  },
  {
    type: "buffet",
    name: "Buffet",
    description: "Food court / buffet line. Kept clear for walking routes.",
    group: "Event",
    defaultW: 6,
    defaultD: 1.5,
  },
  {
    type: "gate",
    name: "Gate",
    description: "Venue entry/exit. Marks a cold draught zone if open.",
    group: "Access",
    defaultW: 3,
    defaultD: 0.5,
    defaultDraught: true,
  },
  {
    type: "washroom",
    name: "Washroom",
    description: "Restroom access. Wheelchair tables need a clear route here.",
    group: "Access",
    defaultW: 3,
    defaultD: 2.5,
  },
  {
    type: "parking",
    name: "Parking",
    description: "Scenery only. Drawn for context and ignored by the solver.",
    group: "Access",
    defaultW: 8,
    defaultD: 5,
  },
  {
    type: "path",
    name: "Path / sidewalk",
    description: "Customizable walkway (e.g. Gate to Stage). Resize width & length or rotate.",
    group: "Access",
    defaultW: 1.5,
    defaultD: 8,
  },
  {
    type: "heater",
    name: "Heater",
    description: "Patio heater. Raises warmth score for nearby tables.",
    group: "Climate and noise",
    defaultR: 0.5,
  },
  {
    type: "open_side",
    name: "Open Side",
    description: "Open tent wall. Creates a cold draught zone for nearby tables.",
    group: "Climate and noise",
    defaultW: 6,
    defaultD: 0.5,
    defaultDraught: true,
  },
  {
    type: "speaker",
    name: "Speaker",
    description: "DJ / sound speaker. Elders are seated away from speakers.",
    group: "Climate and noise",
    defaultR: 0.5,
  },
];

const ID_PREFIX: Record<VenueObjectType, string> = {
  table: "T",
  stage: "S",
  dance_floor: "DF",
  buffet: "BF",
  bar: "BR",
  gate: "G",
  open_side: "OS",
  washroom: "W",
  heater: "H",
  speaker: "SP",
  parking: "P",
  path: "PT",
};

export function generateNextId(type: VenueObjectType, objects: VenueObject[]): string {
  const prefix = ID_PREFIX[type];
  const existing = new Set(objects.map((o) => o.id));
  let idx = 1;
  while (existing.has(`${prefix}${idx}`)) {
    idx++;
  }
  return `${prefix}${idx}`;
}

export function snapToGrid(value: number, enabled: boolean, step = GRID_STEP): number {
  if (!enabled) return Math.round(value * 100) / 100;
  return Math.round(value / step) * step;
}

export function getObjectHalfExtents(obj: VenueObject): { hx: number; hy: number } {
  if (obj.r !== undefined) {
    const r =
      obj.type === "table" && obj.seats !== undefined
        ? Math.max(obj.r, getRoundTableRadius(obj.seats))
        : obj.r;
    return { hx: r, hy: r };
  }
  const w = obj.w ?? 2;
  const d = obj.d ?? 2;
  const rad = ((obj.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    hx: (w * cos + d * sin) / 2,
    hy: (w * sin + d * cos) / 2,
  };
}

export function clampToVenue(obj: VenueObject, venueWidth: number, venueDepth: number): VenueObject {
  if (obj.anchor) {
    return applyWallAnchor(obj, venueWidth, venueDepth);
  }
  const { hx, hy } = getObjectHalfExtents(obj);
  const x = Math.max(hx, Math.min(venueWidth - hx, obj.x));
  const y = Math.max(hy, Math.min(venueDepth - hy, obj.y));
  return {
    ...obj,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

/** Routed paths are centerline corridors, not rectangular obstacles. */
export function isRoutedAisle(obj: VenueObject): boolean {
  return obj.type === "path" && obj.kind === "aisle" && (obj.points?.length ?? 0) >= 2;
}

type FootprintObject = Pick<VenueObject, "x" | "y" | "w" | "d" | "r" | "seats" | "rotation">;

function footprintAxes(rotation: number) {
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [{ x: cos, y: sin }, { x: -sin, y: cos }] as const;
}

/** Exact circular or oriented rectangular table versus a manual path rectangle. */
export function tableIntersectsManualPath(
  table: FootprintObject,
  path: FootprintObject,
  chairDepth = 0
): boolean {
  const [pu, pv] = footprintAxes(path.rotation);
  const pathHalfW = (path.w ?? 2) / 2;
  const pathHalfD = (path.d ?? 2) / 2;
  const dx = table.x - path.x;
  const dy = table.y - path.y;
  const eps = 1e-6;

  if (table.r !== undefined) {
    const radius = Math.max(table.r, table.seats !== undefined ? getRoundTableRadius(table.seats) : 0) + chairDepth;
    const nearestX = Math.max(0, Math.abs(dx * pu.x + dy * pu.y) - pathHalfW);
    const nearestY = Math.max(0, Math.abs(dx * pv.x + dy * pv.y) - pathHalfD);
    return Math.hypot(nearestX, nearestY) < radius - eps;
  }

  const [tu, tv] = footprintAxes(table.rotation);
  const tableHalfW = (table.w ?? 2) / 2;
  // Extend the table's local depth, then rotate. World-Y padding is wrong for 90° tables.
  const tableHalfD = (table.d ?? 2) / 2 + chairDepth;
  return [pu, pv, tu, tv].every((axis) => {
    const projection = Math.abs(dx * axis.x + dy * axis.y);
    const pathRadius = pathHalfW * Math.abs(pu.x * axis.x + pu.y * axis.y) +
      pathHalfD * Math.abs(pv.x * axis.x + pv.y * axis.y);
    const tableRadius = tableHalfW * Math.abs(tu.x * axis.x + tu.y * axis.y) +
      tableHalfD * Math.abs(tv.x * axis.x + tv.y * axis.y);
    return projection < pathRadius + tableRadius - eps;
  });
}

export function detectOverlaps(objects: VenueObject[]): Set<string> {
  objects = objects.filter((obj) => !isRoutedAisle(obj));
  const overlapping = new Set<string>();
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
      const linkedFloor = a.type === "dance_floor" && b.type === "stage" && b.djFloorId === a.id ? a
        : b.type === "dance_floor" && a.type === "stage" && a.djFloorId === b.id ? b : undefined;
      if (linkedFloor) {
        const booth = linkedFloor === a ? b : a;
        const delta = ((linkedFloor.rotation - booth.rotation) % 360 + 360) % 360;
        if (delta < 1e-6 || delta > 360 - 1e-6) {
          const rad = (linkedFloor.rotation * Math.PI) / 180;
          const dx = linkedFloor.x - booth.x, dy = linkedFloor.y - booth.y;
          // Aligned rectangles that meet/separate along either shared axis
          // don't overlap even when their world-axis broad-phase boxes do.
          if (Math.abs(dx * Math.cos(rad) + dy * Math.sin(rad)) >= ((linkedFloor.w ?? 2) + (booth.w ?? 2)) / 2 - .01 ||
              Math.abs(-dx * Math.sin(rad) + dy * Math.cos(rad)) >= ((linkedFloor.d ?? 2) + (booth.d ?? 2)) / 2 - .01) continue;
        }
      }
      // Circle vs Circle
      if (a.r !== undefined && b.r !== undefined) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const minDist = a.r + b.r;
        if (dx * dx + dy * dy < minDist * minDist - 0.001) {
          overlapping.add(a.id);
          overlapping.add(b.id);
        }
        continue;
      }
      if ((a.type === "table" && b.type === "path") || (b.type === "table" && a.type === "path")) {
        if (a.type === "table" ? tableIntersectsManualPath(a, b) : tableIntersectsManualPath(b, a)) {
          overlapping.add(a.id);
          overlapping.add(b.id);
        }
        continue;
      }
      // AABB approximation for rotated/rect objects
      const ea = getObjectHalfExtents(a);
      const eb = getObjectHalfExtents(b);
      if (
        Math.abs(a.x - b.x) < ea.hx + eb.hx - 0.01 &&
        Math.abs(a.y - b.y) < ea.hy + eb.hy - 0.01
      ) {
        overlapping.add(a.id);
        overlapping.add(b.id);
      }
    }
  }
  return overlapping;
}

export const DEFAULT_VENUE: VenueData = {
  width: 40,
  depth: 30,
  objects: [
    { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4, rotation: 0, facing: 0 },
    { id: "DF1", type: "dance_floor", x: 20, y: 8.5, w: 6, d: 5, rotation: 0 },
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
    { id: "H1", type: "heater", x: 10, y: 8, r: 0.5, rotation: 0 },
    { id: "T1", type: "table", shape: "round", x: 8, y: 6, r: 1.2, seats: 10, wheelchairSpots: 1, rotation: 0 },
    { id: "T2", type: "table", shape: "round", x: 12, y: 6, r: 1.2, seats: 10, wheelchairSpots: 0, rotation: 0 },
    { id: "BF1", type: "buffet", x: 35, y: 12, w: 6, d: 1.5, rotation: 90, facing: 90, serves: "both" },
  ],
};
