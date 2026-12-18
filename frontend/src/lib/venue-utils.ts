import { PaletteItem, VenueData, VenueObject, VenueObjectType } from "@/types/venue";

export const GRID_STEP = 0.5;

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
    name: "Dance Floor",
    description: "Sangeet / dance area. Kept clear of seating.",
    group: "Event",
    defaultW: 6,
    defaultD: 6,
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
    name: "Path",
    description: "Customizable walkway (e.g. Gate to Stage). Resize width & length or rotate.",
    group: "Access",
    defaultW: 1.5,
    defaultD: 8,
    hidden: true,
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

/** Derive minimum round table radius (in metres) from seat count so chairs do not overlap. */
export function getRoundTableRadius(seats: number): number {
  const safeSeats = Math.max(1, seats);
  const derived = Math.round(((safeSeats * 0.75) / (2 * Math.PI)) * 10) / 10;
  return Math.max(0.9, derived);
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
  const { hx, hy } = getObjectHalfExtents(obj);
  const x = Math.max(hx, Math.min(venueWidth - hx, obj.x));
  const y = Math.max(hy, Math.min(venueDepth - hy, obj.y));
  return {
    ...obj,
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

export function detectOverlaps(objects: VenueObject[]): Set<string> {
  const overlapping = new Set<string>();
  for (let i = 0; i < objects.length; i++) {
    for (let j = i + 1; j < objects.length; j++) {
      const a = objects[i];
      const b = objects[j];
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
    { id: "S1", type: "stage", x: 20, y: 2.5, w: 8, d: 4, rotation: 0 },
    { id: "DF1", type: "dance_floor", x: 20, y: 8.5, w: 6, d: 5, rotation: 0 },
    { id: "G1", type: "gate", x: 1.5, y: 15, w: 3, d: 0.5, rotation: 90, draught: true },
    { id: "H1", type: "heater", x: 10, y: 8, r: 0.5, rotation: 0 },
    { id: "T1", type: "table", shape: "round", x: 8, y: 6, r: 1.2, seats: 10, wheelchairSpots: 1, rotation: 0 },
    { id: "T2", type: "table", shape: "round", x: 12, y: 6, r: 1.2, seats: 10, wheelchairSpots: 0, rotation: 0 },
    { id: "BF1", type: "buffet", x: 35, y: 12, w: 1.5, d: 6, rotation: 0, serves: "both" },
  ],
};
