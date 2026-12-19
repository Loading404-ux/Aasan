import type {
  ChildSpacingRule,
  EngineVenue,
  EngineVenueObject,
  RulePack,
  TableFeatures,
  TableZone,
  TierRule,
  VenueObjectType,
} from "./models.ts";

import { childSpacingClearance, parseChildSpacing } from "./children-spacing.ts";

export const DEFAULT_TIER_RULES: TierRule[] = [
  {
    tier: 1,
    label: "VIP & Immediate Family",
    weight: 2.0,
    preferredZones: ["front"],
    preferStage: true,
    targetType: "stage",
  },
  {
    tier: 2,
    label: "Seniors & Mobility",
    weight: 2.2,
    preferredZones: ["quiet", "middle"],
    preferWarm: true,
    preferQuiet: true,
  },
  {
    tier: 3,
    label: "Other Family",
    weight: 1.2,
    preferredZones: ["middle", "front"],
    preferSideTogether: true,
    targetType: "stage",
  },
  {
    tier: 4,
    label: "Friend Groups",
    weight: 1.0,
    preferredZones: ["lively", "middle"],
    targetType: "dance_floor",
  },
  {
    tier: 5,
    label: "Colleagues & Others",
    weight: 0.9,
    preferredZones: ["back", "middle"],
    targetType: "buffet",
  },
];

export const DEFAULT_RULE_PACK: RulePack = {
  sideLayout: "mixed",
  tiers: DEFAULT_TIER_RULES,
  hard: {
    capacity: true,
    avoidPair: true,
    wheelchair: true,
    lockedPin: true,
  },
  soft: {
    elderWarmth: 1.0,
    avoidDistance: 0.7,
    vipStage: 0.6,
    householdTogether: 0.8,
    sameSideAge: 1.0,
    childrenFromBar: 0.5,
    dietProximity: 0.5,
    jainFarNonveg: 0.6,
    speakerNoise: 1.67,
    speakerNoiseAll: 0.33,
    clusterCompactness: 0.67,
    moveCost: 1.5,
  },
  tagRules: [],
};

export function mergeRulePack(partial?: Partial<RulePack>): RulePack {
  if (!partial) return DEFAULT_RULE_PACK;
  const childSpacing = parseChildSpacing(partial.childSpacing);
  return {
    ...(childSpacing ? { childSpacing } : {}),
    sideLayout: partial.sideLayout ?? DEFAULT_RULE_PACK.sideLayout,
    tiers: partial.tiers ?? DEFAULT_RULE_PACK.tiers,
    hard: { ...DEFAULT_RULE_PACK.hard, ...(partial.hard ?? {}) },
    soft: { ...DEFAULT_RULE_PACK.soft, ...(partial.soft ?? {}) },
    tagRules: partial.tagRules ?? DEFAULT_RULE_PACK.tagRules,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getObjHalfExtents(obj: EngineVenueObject): { hx: number; hy: number } {
  if (obj.r !== undefined) {
    return { hx: obj.r, hy: obj.r };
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

export function isInsideVenue(obj: EngineVenueObject, venue: EngineVenue): boolean {
  const { hx, hy } = getObjHalfExtents(obj);
  return (
    obj.x - hx >= -0.05 &&
    obj.x + hx <= venue.width + 0.05 &&
    obj.y - hy >= -0.05 &&
    obj.y + hy <= venue.depth + 0.05
  );
}

/**
 * 2D grid BFS (0.5 m cells) checking whether a 0.9 m clear route (0.45 m inflation)
 * exists from any gate to the table and from the table to any washroom.
 */
function buildWalkabilityGrid(venue: EngineVenue, excludeTableId?: string): {
  cols: number;
  rows: number;
  step: number;
  blocked: Uint8Array;
} {
  const step = 0.5;
  const cols = Math.max(1, Math.ceil(venue.width / step));
  const rows = Math.max(1, Math.ceil(venue.depth / step));
  const blocked = new Uint8Array(cols * rows);
  const inflate = 0.45;

  for (const obj of venue.objects) {
    if (
      obj.id === excludeTableId ||
      obj.type === "gate" ||
      obj.type === "washroom" ||
      obj.type === "parking" ||
      obj.type === "path" ||
      obj.type === "open_side"
    ) {
      continue;
    }

    const { hx, hy } = getObjHalfExtents(obj);
    const minC = Math.max(0, Math.floor((obj.x - hx - inflate) / step));
    const maxC = Math.min(cols - 1, Math.floor((obj.x + hx + inflate) / step));
    const minR = Math.max(0, Math.floor((obj.y - hy - inflate) / step));
    const maxR = Math.min(rows - 1, Math.floor((obj.y + hy + inflate) / step));

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        blocked[r * cols + c] = 1;
      }
    }
  }

  return { cols, rows, step, blocked };
}

function bfsReachable(
  grid: { cols: number; rows: number; step: number; blocked: Uint8Array },
  starts: { x: number; y: number }[],
  targets: { x: number; y: number }[]
): boolean {
  if (starts.length === 0 || targets.length === 0) return true;

  const { cols, rows, step, blocked } = grid;
  const visited = new Uint8Array(cols * rows);
  const queue: number[] = [];

  for (const s of starts) {
    const c = clamp(Math.floor(s.x / step), 0, cols - 1);
    const r = clamp(Math.floor(s.y / step), 0, rows - 1);
    const idx = r * cols + c;
    if (!visited[idx]) {
      visited[idx] = 1;
      queue.push(idx);
    }
  }

  const targetCells = new Set<number>();
  for (const t of targets) {
    const c = clamp(Math.floor(t.x / step), 0, cols - 1);
    const r = clamp(Math.floor(t.y / step), 0, rows - 1);
    // Allow reaching any cell within 1 cell of target centre
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          targetCells.add(nr * cols + nc);
        }
      }
    }
  }

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < queue.length) {
    const curr = queue[head++];
    if (targetCells.has(curr)) return true;
    const r = Math.floor(curr / cols);
    const c = curr % cols;
    for (const [dc, dr] of dirs) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (visited[nIdx] || blocked[nIdx]) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }

  return false;
}

export function precomputeVenueFeatures(venue: EngineVenue, childSpacing?: ChildSpacingRule): Record<string, TableFeatures> {
  const spacingTargets = childSpacing ? venue.objects.filter((o) => o.type === childSpacing.target) : [];
  const features: Record<string, TableFeatures> = {};
  const tables = venue.objects.filter((o) => o.type === "table");
  const heaters = venue.objects.filter((o) => o.type === "heater");
  const draughts = venue.objects.filter(
    (o) => (o.type === "gate" || o.type === "open_side") && o.draught !== false
  );
  const gates = venue.objects.filter((o) => o.type === "gate");
  const washrooms = venue.objects.filter((o) => o.type === "washroom");
  const stageObj = venue.objects.find((o) => o.type === "stage");
  const stageAxisX = stageObj ? stageObj.x : venue.width / 2;
  const stageAxisY = stageObj ? stageObj.y : 0;
  const stageRad = ((stageObj?.rotation ?? 0) * Math.PI) / 180;
  const rightX = Math.cos(stageRad);
  const rightY = Math.sin(stageRad);

  for (const t of tables) {
    const inside = isInsideVenue(t, venue);
    const minDistByType: Partial<Record<VenueObjectType, number>> = {};

    for (const obj of venue.objects) {
      if (obj.id === t.id) continue;
      const d = Math.hypot(t.x - obj.x, t.y - obj.y);
      const prev = minDistByType[obj.type];
      if (prev === undefined || d < prev) {
        minDistByType[obj.type] = d;
      }
    }

    let warmth = 0.5;
    const override = t.warmthOverride ?? "auto";
    if (override === "warm") {
      warmth = 1;
    } else if (override === "cold") {
      warmth = 0;
    } else {
      let heaterBonus = 0;
      for (const h of heaters) {
        const d = Math.hypot(t.x - h.x, t.y - h.y);
        heaterBonus += Math.max(0, 0.45 * Math.exp(-d / 5));
      }
      let draughtPenalty = 0;
      for (const dr of draughts) {
        const d = Math.hypot(t.x - dr.x, t.y - dr.y);
        draughtPenalty += Math.max(0, 0.5 * Math.exp(-d / 5));
      }
      warmth = clamp(0.5 + heaterBonus - draughtPenalty, 0, 1);
    }

    let wheelchairRouteClear = true;
    if ((t.wheelchairSpots ?? 0) > 0 && inside && (gates.length > 0 || washrooms.length > 0)) {
      const grid = buildWalkabilityGrid(venue, t.id);
      const fromGate = gates.length > 0 ? bfsReachable(grid, gates, [{ x: t.x, y: t.y }]) : true;
      const toWashroom =
        washrooms.length > 0 ? bfsReachable(grid, [{ x: t.x, y: t.y }], washrooms) : true;
      wheelchairRouteClear = fromGate && toWashroom;
    }

    const clearance = childSpacing
      ? childSpacingClearance(t, spacingTargets, childSpacing.seatPaddingM ?? 0.5)
      : undefined;
    features[t.id] = {
      ...(clearance === undefined ? {} : { childSpacingClearanceM: clearance }),
      tableId: t.id,
      seats: t.seats ?? 0,
      wheelchairSpots: t.wheelchairSpots ?? 0,
      insideVenue: inside,
      warmth,
      warmthOverride: override,
      wheelchairRouteClear,
      minDistByType,
      sideCoord: (t.x - stageAxisX) * rightX + (t.y - stageAxisY) * rightY,
    };
  }

  // Deterministic stage distance rank (1 = closest) and zone tagging
  const ranked = [...tables].sort((a, b) => {
    const da = features[a.id].minDistByType.stage ?? Infinity;
    const db = features[b.id].minDistByType.stage ?? Infinity;
    if (Math.abs(da - db) > 1e-6) return da - db;
    return a.id.localeCompare(b.id);
  });
  const total = Math.max(1, ranked.length);
  ranked.forEach((t, idx) => {
    const feat = features[t.id];
    feat.stageDistanceRank = idx + 1;
    const frac = idx / total;
    const speakerDist = feat.minDistByType.speaker;
    const danceDist = feat.minDistByType.dance_floor;
    const barDist = feat.minDistByType.bar;
    let zone: TableZone = "middle";
    if (frac < 0.34) {
      zone = "front";
    } else if (
      (speakerDist === undefined || speakerDist >= 10) &&
      feat.warmth >= 0.55
    ) {
      zone = "quiet";
    } else if (
      (danceDist !== undefined && danceDist <= 9) ||
      (barDist !== undefined && barDist <= 8)
    ) {
      zone = "lively";
    } else if (frac >= 0.67) {
      zone = "back";
    }
    feat.zone = zone;
  });

  return features;
}
