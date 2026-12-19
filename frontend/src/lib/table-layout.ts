import { TableZone, VenueData, VenueObject } from "@/types/venue";
import {
  detectOverlaps,
  generateNextId,
  getFacingVector,
  getObjectFacing,
  getObjectHalfExtents,
  getRoundTableRadius,
  isRoutedAisle,
  tableIntersectsManualPath,
} from "@/lib/venue-utils";

export type LayoutStyle = "tidy" | "compact";

export interface ClearanceConfig {
  speakerSide: number;
  speakerFront: number;
  speakerBack: number;
  speakerRoundRadius: number;
  barFront: number;
  barSide: number;
  barBack: number;
  buffetFront: number;
  buffetBack: number;
  buffetSide: number;
  danceFloor: number;
  stageFront: number;
  stageSide: number;
  stageBack: number;
  gateFront: number;
  gateSide: number;
  gateBack: number;
  washroomFront: number;
  washroomSide: number;
  washroomBack: number;
  openSide: number;
  heater: number;
  mainAisleStage: number;
  mainAisleBuffet: number;
  accessPathWidth: number;
  crossAisle: number;
  chairDepth: number;
  tableAisle: number;
  wallMargin: number;
  seatBadgeMargin: number;
}

export const DEFAULT_CLEARANCES: ClearanceConfig = {
  speakerSide: 4.0,
  speakerFront: 8.0,
  speakerBack: 0.0,
  speakerRoundRadius: 5.0,
  barFront: 2.5,
  barSide: 1.0,
  barBack: 1.0,
  buffetFront: 2.5,
  buffetBack: 2.5,
  buffetSide: 1.0,
  danceFloor: 1.5,
  stageFront: 2.0,
  stageSide: 1.5,
  stageBack: 0.0,
  gateFront: 4.0,
  gateSide: 2.0,
  gateBack: 0.0,
  washroomFront: 3.5,
  washroomSide: 1.0,
  washroomBack: 0.0,
  openSide: 1.0,
  heater: 0.0,
  mainAisleStage: 2.0,
  mainAisleBuffet: 1.5,
  accessPathWidth: 1.5,
  crossAisle: 2.0,
  chairDepth: 0.5,
  tableAisle: 1.2,
  wallMargin: 0.3,
  seatBadgeMargin: 0.8,
};

export interface MainAisle {
  id: string;
  label: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Orthogonal polyline vertices in metres (every consecutive pair is axis-aligned). */
  points?: { x: number; y: number }[];
  width: number;
  kind?: "main" | "access";
}

export interface RoutingGridBands {
  xs: number[];
  ys: number[];
}

export type ClearanceShape =
  | {
      kind: "circle";
      objectId: string;
      objectType: VenueObject["type"];
      cx: number;
      cy: number;
      r: number;
    }
  | {
      kind: "rect";
      objectId: string;
      objectType: VenueObject["type"];
      cx: number;
      cy: number;
      /** Facing angle in degrees (0 = +Y south, 90 = -X west, 180 = -Y north, 270 = +X east) */
      facing: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    };

export interface OutOfBoundsItem {
  id: string;
  type: VenueObject["type"];
  label: string;
  reason: string;
}

/**
 * Single source of truth for oriented clearance zones (used by both layout collision checks
 * and the VenueCanvas overlay).
 */
export function getObjectClearanceShape(
  obj: VenueObject,
  c: ClearanceConfig = DEFAULT_CLEARANCES
): ClearanceShape | null {
  if (obj.type === "table" || obj.type === "parking" || obj.type === "path") {
    return null;
  }

  const facing = getObjectFacing(obj);

  if (obj.type === "speaker" && obj.r !== undefined) {
    return {
      kind: "circle",
      objectId: obj.id,
      objectType: obj.type,
      cx: obj.x,
      cy: obj.y,
      r: Math.max(c.speakerRoundRadius, obj.r),
    };
  }

  if (obj.type === "heater") {
    const r = (obj.r ?? 0.5) + c.heater;
    return {
      kind: "circle",
      objectId: obj.id,
      objectType: obj.type,
      cx: obj.x,
      cy: obj.y,
      r,
    };
  }

  const hw = (obj.w ?? (obj.r !== undefined ? obj.r * 2 : 2)) / 2;
  const hd = (obj.d ?? (obj.r !== undefined ? obj.r * 2 : 2)) / 2;

  let front = 0;
  let back = 0;
  let side = 0;

  switch (obj.type) {
    case "speaker":
      front = c.speakerFront;
      back = obj.anchor ? 0 : c.speakerBack;
      side = c.speakerSide;
      break;
    case "bar":
      front = c.barFront;
      back = obj.anchor ? 0 : c.barBack;
      side = c.barSide;
      break;
    case "buffet":
      front = c.buffetFront;
      back = obj.anchor ? 0 : c.buffetBack;
      side = c.buffetSide;
      break;
    case "stage":
      front = c.stageFront;
      back = obj.anchor ? 0 : c.stageBack;
      side = c.stageSide;
      break;
    case "dance_floor":
      front = c.danceFloor;
      back = obj.anchor ? 0 : c.danceFloor;
      side = c.danceFloor;
      break;
    case "gate":
      front = c.gateFront;
      back = 0;
      side = c.gateSide;
      break;
    case "washroom":
      front = c.washroomFront;
      back = 0;
      side = c.washroomSide;
      break;
    case "open_side":
      front = c.openSide;
      back = obj.anchor ? 0 : c.openSide;
      side = c.openSide;
      break;
  }

  return {
    kind: "rect",
    objectId: obj.id,
    objectType: obj.type,
    cx: obj.x,
    cy: obj.y,
    facing,
    minX: -hw - side,
    maxX: hw + side,
    minY: -hd - back,
    maxY: hd + front,
  };
}

export function getVenueClearances(
  venue: VenueData,
  c: ClearanceConfig = DEFAULT_CLEARANCES
): ClearanceShape[] {
  const shapes: ClearanceShape[] = [];
  for (const obj of venue.objects) {
    const shape = getObjectClearanceShape(obj, c);
    if (shape) shapes.push(shape);
  }
  return shapes;
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; dist: number } {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return { x: ax, y: ay, dist: Math.hypot(px - ax, py - ay) };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const x = ax + t * dx;
  const y = ay + t * dy;
  return { x, y, dist: Math.hypot(px - x, py - y) };
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  return closestPointOnSegment(px, py, ax, ay, bx, by).dist;
}

function getDoorPoint(obj: VenueObject): { x: number; y: number } {
  const facing = getObjectFacing(obj);
  const { fx, fy } = getFacingVector(facing);
  const hd = (obj.d ?? 0.5) / 2;
  return {
    x: Math.round((obj.x + fx * hd) * 100) / 100,
    y: Math.round((obj.y + fy * hd) * 100) / 100,
  };
}

const AISLE_GRID_STEP = 0.5;
const TURN_PENALTY = 3.5;

function getFrontClearanceTarget(
  obj: VenueObject,
  c: ClearanceConfig,
  venue: VenueData
): { x: number; y: number } {
  const facing = getObjectFacing(obj);
  const { fx, fy } = getFacingVector(facing);
  const hd = (obj.d ?? (obj.r !== undefined ? obj.r * 2 : 2)) / 2;
  let frontPad = 0;
  if (obj.type === "stage") frontPad = c.stageFront;
  else if (obj.type === "buffet") frontPad = c.buffetFront;
  else if (obj.type === "gate") frontPad = Math.max(0.5, c.gateFront * 0.5);
  else if (obj.type === "washroom") frontPad = Math.max(0.5, c.washroomFront * 0.5);
  const dist = hd + frontPad + 0.5;
  return {
    x: Math.max(0.5, Math.min(venue.width - 0.5, Math.round((obj.x + fx * dist) * 2) / 2)),
    y: Math.max(0.5, Math.min(venue.depth - 0.5, Math.round((obj.y + fy * dist) * 2) / 2)),
  };
}

function buildObstacleGrid(
  venue: VenueData,
  c: ClearanceConfig
): { cols: number; rows: number; blocked: Uint8Array } {
  const step = AISLE_GRID_STEP;
  const cols = Math.max(2, Math.floor(venue.width / step) + 1);
  const rows = Math.max(2, Math.floor(venue.depth / step) + 1);
  const blocked = new Uint8Array(cols * rows);

  // Mark venue boundary wall cells as blocked
  for (let col = 0; col < cols; col++) {
    blocked[col] = 1;
    blocked[(rows - 1) * cols + col] = 1;
  }
  for (let row = 0; row < rows; row++) {
    blocked[row * cols] = 1;
    blocked[row * cols + (cols - 1)] = 1;
  }

  for (const obj of venue.objects) {
    if (obj.type === "path" || obj.type === "parking" || obj.type === "open_side") continue;
    // Only auto tables are routed around; manual and pinned tables are obstacles
    if (obj.type === "table" && obj.source === "auto" && !obj.pinned) continue;
    // Gates and washrooms are terminals, not interior blockers
    if (obj.type === "gate" || obj.type === "washroom") continue;

    if (obj.r !== undefined) {
      const r =
        obj.type === "table"
          ? Math.max(obj.r, getRoundTableRadius(obj.seats ?? 4)) + c.chairDepth * 0.5
          : obj.r;
      const minC = Math.max(0, Math.floor((obj.x - r) / step));
      const maxC = Math.min(cols - 1, Math.ceil((obj.x + r) / step));
      const minR = Math.max(0, Math.floor((obj.y - r) / step));
      const maxR = Math.min(rows - 1, Math.ceil((obj.y + r) / step));
      for (let rr = minR; rr <= maxR; rr++) {
        for (let cc = minC; cc <= maxC; cc++) {
          const px = cc * step;
          const py = rr * step;
          if (Math.hypot(px - obj.x, py - obj.y) < r + 0.15) {
            blocked[rr * cols + cc] = 1;
          }
        }
      }
      continue;
    }

    const { hx, hy } = getObjectHalfExtents(obj);
    const padX = obj.type === "table" ? hx + c.chairDepth * 0.35 : hx;
    const padY = obj.type === "table" ? hy + c.chairDepth * 0.35 : hy;
    const minC = Math.max(0, Math.floor((obj.x - padX) / step));
    const maxC = Math.min(cols - 1, Math.ceil((obj.x + padX) / step));
    const minR = Math.max(0, Math.floor((obj.y - padY) / step));
    const maxR = Math.min(rows - 1, Math.ceil((obj.y + padY) / step));
    for (let rr = minR; rr <= maxR; rr++) {
      for (let cc = minC; cc <= maxC; cc++) {
        blocked[rr * cols + cc] = 1;
      }
    }
  }

  return { cols, rows, blocked };
}

function findNearestFreeCell(
  px: number,
  py: number,
  cols: number,
  rows: number,
  blocked: Uint8Array
): { col: number; row: number } {
  const step = AISLE_GRID_STEP;
  const sc = Math.max(1, Math.min(cols - 2, Math.round(px / step)));
  const sr = Math.max(1, Math.min(rows - 2, Math.round(py / step)));
  if (!blocked[sr * cols + sc]) return { col: sc, row: sr };

  for (let radius = 1; radius <= 12; radius++) {
    let best: { col: number; row: number; d: number } | null = null;
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.abs(dr) !== radius && Math.abs(dc) !== radius) continue;
        const nc = sc + dc;
        const nr = sr + dr;
        if (nc < 1 || nc >= cols - 1 || nr < 1 || nr >= rows - 1) continue;
        if (blocked[nr * cols + nc]) continue;
        const d = Math.hypot(dc, dr);
        if (!best || d < best.d) best = { col: nc, row: nr, d };
      }
    }
    if (best) return { col: best.col, row: best.row };
  }
  return { col: sc, row: sr };
}

function simplifyOrthogonalPath(
  cells: { col: number; row: number }[]
): { x: number; y: number }[] {
  if (cells.length === 0) return [];
  const step = AISLE_GRID_STEP;
  const raw = cells.map((c) => ({ x: c.col * step, y: c.row * step }));
  if (raw.length <= 2) return raw;

  const out: { x: number; y: number }[] = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = raw[i];
    const next = raw[i + 1];
    const sameX = Math.abs(prev.x - curr.x) < 1e-6 && Math.abs(curr.x - next.x) < 1e-6;
    const sameY = Math.abs(prev.y - curr.y) < 1e-6 && Math.abs(curr.y - next.y) < 1e-6;
    if (!sameX && !sameY) {
      out.push(curr);
    }
  }
  out.push(raw[raw.length - 1]);
  return out;
}

/**
 * 4-connected A* router with turn penalty and preferred grid-band cost reduction.
 * Supports routing to a single goal cell or the nearest cell in a multi-goal trunk set.
 */
function routeAStar(
  start: { col: number; row: number },
  goalCells: Set<number>,
  goalHint: { col: number; row: number },
  cols: number,
  rows: number,
  blocked: Uint8Array,
  preferredBands?: RoutingGridBands
): { col: number; row: number }[] | null {
  const DIRS: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const step = AISLE_GRID_STEP;
  const totalStates = cols * rows * 4;
  const gScore = new Float32Array(totalStates);
  gScore.fill(1e9);
  const parent = new Int32Array(totalStates);
  parent.fill(-1);
  const closed = new Uint8Array(totalStates);

  function cellCost(col: number, row: number): number {
    if (!preferredBands) return 1.0;
    const x = col * step;
    const y = row * step;
    for (const bx of preferredBands.xs) {
      if (Math.abs(x - bx) <= 0.75) return 0.52;
    }
    for (const by of preferredBands.ys) {
      if (Math.abs(y - by) <= 0.75) return 0.52;
    }
    return 1.0;
  }

  // Binary min-heap for fast deterministic A*
  const heapState: number[] = [];
  const heapF: number[] = [];

  function push(state: number, f: number) {
    let i = heapState.length;
    heapState.push(state);
    heapF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= heapF[i]) break;
      const ts = heapState[p]; heapState[p] = heapState[i]; heapState[i] = ts;
      const tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
      i = p;
    }
  }

  function pop(): number {
    const top = heapState[0];
    const lastS = heapState.pop()!;
    const lastF = heapF.pop()!;
    if (heapState.length > 0) {
      heapState[0] = lastS;
      heapF[0] = lastF;
      let i = 0;
      const n = heapState.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && heapF[l] < heapF[best]) best = l;
        if (r < n && heapF[r] < heapF[best]) best = r;
        if (best === i) break;
        const ts = heapState[i]; heapState[i] = heapState[best]; heapState[best] = ts;
        const tf = heapF[i]; heapF[i] = heapF[best]; heapF[best] = tf;
        i = best;
      }
    }
    return top;
  }

  const heuristic = (col: number, row: number) =>
    (Math.abs(col - goalHint.col) + Math.abs(row - goalHint.row)) * 0.5;

  const startIdx = start.row * cols + start.col;
  if (goalCells.has(startIdx)) return [start];

  for (let dir = 0; dir < 4; dir++) {
    const st = startIdx * 4 + dir;
    gScore[st] = 0;
    push(st, heuristic(start.col, start.row));
  }

  while (heapState.length > 0) {
    const st = pop();
    if (closed[st]) continue;
    closed[st] = 1;

    const dir = st & 3;
    const cellIdx = st >> 2;
    if (goalCells.has(cellIdx)) {
      const cells: { col: number; row: number }[] = [];
      let cur = st;
      while (cur !== -1) {
        const idx = cur >> 2;
        cells.push({ col: idx % cols, row: Math.floor(idx / cols) });
        cur = parent[cur];
      }
      cells.reverse();
      return cells;
    }

    const row = Math.floor(cellIdx / cols);
    const col = cellIdx % cols;
    const curG = gScore[st];

    for (let nd = 0; nd < 4; nd++) {
      const nc = col + DIRS[nd][0];
      const nr = row + DIRS[nd][1];
      if (nc < 1 || nc >= cols - 1 || nr < 1 || nr >= rows - 1) continue;
      const nIdx = nr * cols + nc;
      if (blocked[nIdx] && !goalCells.has(nIdx)) continue;
      const nSt = nIdx * 4 + nd;
      if (closed[nSt]) continue;

      const stepC = cellCost(nc, nr);
      const turn = nd === dir ? 0 : TURN_PENALTY;
      const ng = curG + stepC + turn;
      if (ng < gScore[nSt]) {
        gScore[nSt] = ng;
        parent[nSt] = st;
        push(nSt, ng + (goalCells.size === 1 ? heuristic(nc, nr) : 0));
      }
    }
  }

  return null;
}

export function generateMainAisles(
  venue: VenueData,
  c: ClearanceConfig = DEFAULT_CLEARANCES,
  preferredBands?: RoutingGridBands
): MainAisle[] {
  const gates = venue.objects.filter((o) => o.type === "gate");
  const stages = venue.objects.filter((o) => o.type === "stage" && !o.djFloorId);
  const buffets = venue.objects.filter((o) => o.type === "buffet");
  const washrooms = venue.objects.filter((o) => o.type === "washroom");

  if (gates.length === 0 && washrooms.length === 0) return [];

  const { cols, rows, blocked } = buildObstacleGrid(venue, c);
  const aisles: MainAisle[] = [];
  const trunkCells = new Set<number>();

  const toCellIdx = (pt: { col: number; row: number }) => pt.row * cols + pt.col;
  const addCellsToTrunk = (cells: { col: number; row: number }[]) => {
    for (const cell of cells) trunkCells.add(toCellIdx(cell));
  };

  function emitAisle(
    id: string,
    label: string,
    cells: { col: number; row: number }[],
    width: number,
    kind: "main" | "access"
  ) {
    const points = simplifyOrthogonalPath(cells);
    if (points.length < 2) return;
    const first = points[0];
    const last = points[points.length - 1];
    aisles.push({
      id,
      label,
      ax: first.x,
      ay: first.y,
      bx: last.x,
      by: last.y,
      points,
      width,
      kind,
    });
  }

  // 1. Primary trunk: first gate door -> front edge of first stage clearance
  if (gates.length > 0 && stages.length > 0) {
    const g0 = gates[0];
    const s0 = stages[0];
    const gp = getDoorPoint(g0);
    const sp = getFrontClearanceTarget(s0, c, venue);
    const startCell = findNearestFreeCell(gp.x, gp.y, cols, rows, blocked);
    const endCell = findNearestFreeCell(sp.x, sp.y, cols, rows, blocked);
    const goalSet = new Set([toCellIdx(endCell)]);
    const routed = routeAStar(startCell, goalSet, endCell, cols, rows, blocked, preferredBands);
    if (routed && routed.length >= 2) {
      addCellsToTrunk(routed);
      emitAisle(
        `aisle_${g0.id}_${s0.id}`,
        `${g0.id} → ${s0.id} (${c.mainAisleStage}m)`,
        routed,
        c.mainAisleStage,
        "main"
      );
    }
  }

  // 2. Remaining stages branch from nearest trunk cell
  for (let i = gates.length > 0 ? 1 : 0; i < stages.length; i++) {
    const s = stages[i];
    const sp = getFrontClearanceTarget(s, c, venue);
    const startCell = findNearestFreeCell(sp.x, sp.y, cols, rows, blocked);
    if (trunkCells.size === 0) {
      addCellsToTrunk([startCell]);
      continue;
    }
    const routed = routeAStar(startCell, trunkCells, startCell, cols, rows, blocked, preferredBands);
    if (routed && routed.length >= 2) {
      addCellsToTrunk(routed);
      emitAisle(
        `aisle_branch_${s.id}`,
        `Branch → ${s.id} (${c.mainAisleStage}m)`,
        routed,
        c.mainAisleStage,
        "main"
      );
    }
  }

  // 3. Each buffet front clearance edge routes to nearest trunk cell (shared trunk)
  for (const b of buffets) {
    const bp = getFrontClearanceTarget(b, c, venue);
    const startCell = findNearestFreeCell(bp.x, bp.y, cols, rows, blocked);
    if (trunkCells.size === 0) {
      // No stage trunk yet: route from first gate if available
      if (gates.length > 0) {
        const gp = getDoorPoint(gates[0]);
        const gateCell = findNearestFreeCell(gp.x, gp.y, cols, rows, blocked);
        const routed = routeAStar(
          gateCell,
          new Set([toCellIdx(startCell)]),
          startCell,
          cols,
          rows,
          blocked,
          preferredBands
        );
        if (routed && routed.length >= 2) {
          addCellsToTrunk(routed);
          emitAisle(
            `aisle_${gates[0].id}_${b.id}`,
            `${gates[0].id} → ${b.id} (${c.mainAisleBuffet}m)`,
            routed,
            c.mainAisleBuffet,
            "main"
          );
        }
      }
      continue;
    }
    const routed = routeAStar(startCell, trunkCells, startCell, cols, rows, blocked, preferredBands);
    if (routed && routed.length >= 2) {
      addCellsToTrunk(routed);
      emitAisle(
        `aisle_branch_${b.id}`,
        `Branch → ${b.id} (${c.mainAisleBuffet}m)`,
        routed,
        c.mainAisleBuffet,
        "main"
      );
    }
  }

  // 4. Secondary gates & all washroom doors route to nearest trunk cell (1.5 m wide)
  const secondaryDoors: VenueObject[] = [
    ...gates.slice(stages.length > 0 || buffets.length > 0 ? 1 : 0),
    ...washrooms,
  ];
  for (const src of secondaryDoors) {
    const dp = getDoorPoint(src);
    const startCell = findNearestFreeCell(dp.x, dp.y, cols, rows, blocked);
    if (trunkCells.size === 0) {
      const facing = getObjectFacing(src);
      const { fx, fy } = getFacingVector(facing);
      const endPt = {
        x: Math.max(0.5, Math.min(venue.width - 0.5, dp.x + fx * 4)),
        y: Math.max(0.5, Math.min(venue.depth - 0.5, dp.y + fy * 4)),
      };
      const endCell = findNearestFreeCell(endPt.x, endPt.y, cols, rows, blocked);
      const routed = routeAStar(
        startCell,
        new Set([toCellIdx(endCell)]),
        endCell,
        cols,
        rows,
        blocked,
        preferredBands
      );
      if (routed && routed.length >= 2) {
        addCellsToTrunk(routed);
        emitAisle(
          `access_${src.id}`,
          `${src.id} path (${c.accessPathWidth}m)`,
          routed,
          c.accessPathWidth,
          "access"
        );
      }
      continue;
    }
    const routed = routeAStar(startCell, trunkCells, startCell, cols, rows, blocked, preferredBands);
    if (routed && routed.length >= 2) {
      addCellsToTrunk(routed);
      emitAisle(
        `access_${src.id}`,
        `${src.id} path (${c.accessPathWidth}m)`,
        routed,
        c.accessPathWidth,
        "access"
      );
    }
  }

  return aisles;
}

/** Convert routed aisles into VenueObject path records (preserving user-drawn paths separately). */
export function aislesToPathObjects(aisles: MainAisle[]): VenueObject[] {
  return aisles.map((a) => ({
    id: `PT_${a.id}`,
    type: "path",
    kind: "aisle",
    auto: true,
    label: a.label,
    x: a.ax,
    y: a.ay,
    rotation: 0,
    w: a.width,
    points: a.points ?? [
      { x: a.ax, y: a.ay },
      { x: a.bx, y: a.by },
    ],
  }));
}

function computeAisleAreaShare(
  venue: VenueData,
  aisles: MainAisle[]
): number {
  const step = AISLE_GRID_STEP;
  const cols = Math.max(1, Math.floor(venue.width / step));
  const rows = Math.max(1, Math.floor(venue.depth / step));
  const totalCells = cols * rows;
  if (totalCells === 0 || aisles.length === 0) return 0;
  let aisleCells = 0;
  for (let r = 0; r < rows; r++) {
    const py = (r + 0.5) * step;
    for (let c = 0; c < cols; c++) {
      const px = (c + 0.5) * step;
      if (isPointInAnyAisle(px, py, 0, aisles)) {
        aisleCells++;
      }
    }
  }
  return Math.round((aisleCells / totalCells) * 1000) / 10;
}

function worldToLocalAngle(
  px: number,
  py: number,
  cx: number,
  cy: number,
  deg: number
): { lx: number; ly: number } {
  const dx = px - cx;
  const dy = py - cy;
  const rad = -(deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    lx: dx * cos - dy * sin,
    ly: dx * sin + dy * cos,
  };
}

export function isPointInObjectClearance(
  cx: number,
  cy: number,
  tableHalfX: number,
  tableHalfY: number,
  obj: VenueObject,
  c: ClearanceConfig,
  tableRotation = 0
): boolean {
  const shape = getObjectClearanceShape(obj, c);
  if (!shape) return false;

  const fpMax = Math.max(tableHalfX, tableHalfY);

  if (shape.kind === "circle") {
    return Math.hypot(cx - shape.cx, cy - shape.cy) < shape.r + fpMax - 1e-6;
  }

  const { lx, ly } = worldToLocalAngle(cx, cy, shape.cx, shape.cy, shape.facing);
  // If table footprint is round (halfX === halfY), use exact circle-vs-AABB distance
  if (Math.abs(tableHalfX - tableHalfY) < 1e-6) {
    const clampedX = Math.max(shape.minX, Math.min(shape.maxX, lx));
    const clampedY = Math.max(shape.minY, Math.min(shape.maxY, ly));
    return Math.hypot(lx - clampedX, ly - clampedY) < tableHalfX - 1e-6;
  }

  // For rectangular tables, project table half extents onto the clearance's local axes
  const relRad = ((tableRotation - shape.facing) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(relRad));
  const sin = Math.abs(Math.sin(relRad));
  const projX = tableHalfX * cos + tableHalfY * sin;
  const projY = tableHalfX * sin + tableHalfY * cos;

  return (
    lx > shape.minX - projX + 1e-6 &&
    lx < shape.maxX + projX - 1e-6 &&
    ly > shape.minY - projY + 1e-6 &&
    ly < shape.maxY + projY - 1e-6
  );
}

export function isPointInAnyAisle(
  cx: number,
  cy: number,
  tableHalf: number,
  aisles: MainAisle[]
): boolean {
  for (const a of aisles) {
    const pts = a.points;
    if (pts && pts.length >= 2) {
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pointToSegmentDist(cx, cy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (d < a.width / 2 + tableHalf - 1e-6) {
          return true;
        }
      }
    } else {
      const d = pointToSegmentDist(cx, cy, a.ax, a.ay, a.bx, a.by);
      if (d < a.width / 2 + tableHalf - 1e-6) {
        return true;
      }
    }
  }
  return false;
}

function savedRouteToAisle(path: VenueObject, c: ClearanceConfig): MainAisle {
  const points = path.points!;
  return {
    id: path.id,
    label: path.label ?? path.id,
    ax: points[0].x,
    ay: points[0].y,
    bx: points[points.length - 1].x,
    by: points[points.length - 1].y,
    points,
    width: path.w ?? c.accessPathWidth,
  };
}

/** Report only saved paths that actually intersect the affected table footprints. */
export function findConflictingPaths(
  venue: VenueData,
  tableIds: ReadonlySet<string>,
  clearances: ClearanceConfig
): VenueObject[] {
  const tables = venue.objects.filter((obj) => obj.type === "table" && tableIds.has(obj.id));
  return venue.objects.filter((path) => {
    if (path.type !== "path") return false;
    const routed = isRoutedAisle(path) ? savedRouteToAisle(path, clearances) : null;
    return tables.some((table) => {
      const { hx, hy } = getTableFootprint(table, clearances.chairDepth);
      return routed
        ? isPointInAnyAisle(table.x, table.y, Math.max(hx, hy), [routed])
        : tableIntersectsManualPath(table, path, clearances.chairDepth);
    });
  });
}

function getTableFootprint(obj: VenueObject, chairDepth: number): { hx: number; hy: number } {
  if (obj.r !== undefined) {
    const r = Math.max(obj.r, getRoundTableRadius(obj.seats ?? 4));
    return { hx: r + chairDepth, hy: r + chairDepth };
  }
  const { hx, hy } = getObjectHalfExtents(obj);
  return { hx, hy: hy + chairDepth };
}

/**
 * Detect any object, table footprint (chairs included), or outside seat badge extending beyond venue bounds.
 * Wall-anchored objects are expected to straddle their wall edge, so only their span along the wall is checked.
 */
export function detectOutOfBounds(
  venue: VenueData,
  c: ClearanceConfig = DEFAULT_CLEARANCES
): OutOfBoundsItem[] {
  const items: OutOfBoundsItem[] = [];
  const eps = 1e-3;

  for (const obj of venue.objects) {
    const label = obj.label?.trim() || obj.id;
    if (isRoutedAisle(obj)) {
      if (obj.points?.some(({ x, y }) =>
        !Number.isFinite(x) || !Number.isFinite(y) ||
        x < -eps || x > venue.width + eps || y < -eps || y > venue.depth + eps
      )) {
        items.push({ id: obj.id, type: obj.type, label, reason: "Aisle centerline outside venue bounds" });
      }
      continue;
    }
    if (obj.anchor) {
      const halfSpan = obj.r !== undefined ? obj.r : (obj.w ?? 2) / 2;
      const wall = obj.anchor.wall;
      if (wall === "top" || wall === "bottom") {
        if (obj.x - halfSpan < -eps || obj.x + halfSpan > venue.width + eps) {
          items.push({ id: obj.id, type: obj.type, label, reason: "Extends past wall corner" });
        }
      } else {
        if (obj.y - halfSpan < -eps || obj.y + halfSpan > venue.depth + eps) {
          items.push({ id: obj.id, type: obj.type, label, reason: "Extends past wall corner" });
        }
      }
      continue;
    }

    if (obj.type === "table") {
      const fp = getTableFootprint(obj, c.chairDepth);
      const bottomLimit = venue.depth - Math.max(0, c.seatBadgeMargin);
      if (
        obj.x - fp.hx < -eps ||
        obj.x + fp.hx > venue.width + eps ||
        obj.y - fp.hy < -eps ||
        obj.y + fp.hy > venue.depth + eps
      ) {
        items.push({
          id: obj.id,
          type: obj.type,
          label,
          reason: "Table or chairs outside venue bounds",
        });
      } else if (obj.shape !== "seat" && obj.y + fp.hy > bottomLimit + eps) {
        items.push({
          id: obj.id,
          type: obj.type,
          label,
          reason: "Seat badge outside bottom venue margin",
        });
      }
      continue;
    }

    const { hx, hy } = getObjectHalfExtents(obj);
    if (
      obj.x - hx < -eps ||
      obj.x + hx > venue.width + eps ||
      obj.y - hy < -eps ||
      obj.y + hy > venue.depth + eps
    ) {
      items.push({
        id: obj.id,
        type: obj.type,
        label,
        reason: "Outside venue bounds",
      });
    }
  }

  return items;
}

export interface TableLayoutResult {
  nextVenue: VenueData;
  aisles: MainAisle[];
  placedCount: number;
  requestedCount: number;
  totalFittedTables: number;
  totalTablesNeeded: number;
  shortSeats: number;
  orphanIds: string[];
  outOfBounds: OutOfBoundsItem[];
  aisleAreaShare: number;
  tablesWithoutAisles: number;
  tablesWithAisles: number;
  fitMessage: string | null;
}

function countNeighbours(
  tx: number,
  ty: number,
  others: { x: number; y: number }[],
  selfIdx: number,
  radius = 6
): number {
  let count = 0;
  const rSq = radius * radius;
  for (let i = 0; i < others.length; i++) {
    if (i === selfIdx) continue;
    const dx = others[i].x - tx;
    const dy = others[i].y - ty;
    if (dx * dx + dy * dy <= rSq + 1e-6) count++;
  }
  return count;
}

function assignTableZones(
  objects: VenueObject[],
  autoIds: Set<string>
): VenueObject[] {
  const autoTables = objects.filter((o) => o.type === "table" && autoIds.has(o.id));
  if (autoTables.length === 0) return objects;

  const stages = objects.filter((o) => o.type === "stage" && !o.djFloorId);
  const danceFloors = objects.filter((o) => o.type === "dance_floor");
  const speakers = objects.filter((o) => o.type === "speaker");
  const buffets = objects.filter((o) => o.type === "buffet");

  // Precompute speaker distances for quiet quartile
  const speakerDistById = new Map<string, number>();
  if (speakers.length > 0) {
    for (const t of autoTables) {
      const minD = Math.min(...speakers.map((s) => Math.hypot(t.x - s.x, t.y - s.y)));
      speakerDistById.set(t.id, minD);
    }
  }
  const sortedSpeakerDists = Array.from(speakerDistById.values()).sort((a, b) => a - b);
  const quietThreshold =
    sortedSpeakerDists.length > 0
      ? sortedSpeakerDists[Math.floor(sortedSpeakerDists.length * 0.75)]
      : Infinity;

  // Nearest stage distances for front block
  const stageDistById = new Map<string, number>();
  if (stages.length > 0) {
    for (const t of autoTables) {
      const minD = Math.min(...stages.map((s) => Math.hypot(t.x - s.x, t.y - s.y)));
      stageDistById.set(t.id, minD);
    }
  }
  const sortedStageDists = Array.from(stageDistById.values()).sort((a, b) => a - b);
  const frontThreshold =
    sortedStageDists.length > 0
      ? sortedStageDists[Math.min(sortedStageDists.length - 1, Math.floor(sortedStageDists.length * 0.25))]
      : -1;

  const zoneById = new Map<string, TableZone>();
  for (const t of autoTables) {
    const nearDance = danceFloors.some((d) => Math.hypot(t.x - d.x, t.y - d.y) <= 7.5);
    const nearSpeaker = speakers.some((s) => Math.hypot(t.x - s.x, t.y - s.y) <= 8.5);
    const nearBuffet = buffets.some((b) => Math.hypot(t.x - b.x, t.y - b.y) <= 6.5);
    const stageDist = stageDistById.get(t.id);
    const spkDist = speakerDistById.get(t.id);

    let zone: TableZone = "general";
    if (stageDist !== undefined && stageDist <= frontThreshold) {
      zone = "front";
    } else if (nearDance || nearSpeaker) {
      zone = "lively";
    } else if (nearBuffet) {
      zone = "buffet";
    } else if (spkDist !== undefined && spkDist >= quietThreshold) {
      zone = "quiet";
    }
    zoneById.set(t.id, zone);
  }

  return objects.map((obj) => {
    const zone = zoneById.get(obj.id);
    return zone ? { ...obj, zone } : obj;
  });
}

export function generateTableLayout(params: {
  venue: VenueData;
  mode: "keep" | "replace";
  totalTablesNeeded: number;
  seatsPerTable: number;
  guestCount?: number;
  bufferPercent?: number;
  tableShape?: "round" | "rect";
  layoutStyle?: LayoutStyle;
  wheelchairPerTable?: number;
  clearances?: ClearanceConfig;
  autoAisles?: boolean;
  /** Internal flag to avoid recursion when computing aisle budget comparison. */
  skipBudgetCompare?: boolean;
  /** Re-flow must honor the current path geometry, not regenerate it. */
  preserveExistingPaths?: boolean;
}): TableLayoutResult {
  const {
    venue,
    mode,
    totalTablesNeeded,
    seatsPerTable,
    guestCount = totalTablesNeeded * seatsPerTable,
    bufferPercent = 5,
    tableShape = "round",
    layoutStyle = "tidy",
    wheelchairPerTable = 0,
    clearances = DEFAULT_CLEARANCES,
    autoAisles = true,
    skipBudgetCompare = false,
    preserveExistingPaths = false,
  } = params;

  const isRect = tableShape === "rect";
  const r = getRoundTableRadius(seatsPerTable);
  const rectW = isRect ? Math.max(2.4, Math.ceil(seatsPerTable / 2) * 0.65) : 0;
  const rectD = isRect ? 1.0 : 0;

  const nonTables = venue.objects.filter((o) => o.type !== "table");
  const existingTables = mode === "keep" ? venue.objects.filter((o) => o.type === "table") : [];
  const requestedCount =
    mode === "keep"
      ? Math.max(0, totalTablesNeeded - existingTables.length)
      : Math.max(0, totalTablesNeeded);

  // Compute preferred routing bands along the tidy grid cross-aisles so aisles coincide with gaps
  const gridBands: RoutingGridBands | undefined = (() => {
    const stepX = 2 * (isRect ? rectW / 2 : r + clearances.chairDepth) + clearances.tableAisle;
    const stepY = 2 * (isRect ? rectD / 2 + clearances.chairDepth : r + clearances.chairDepth) + clearances.tableAisle;
    const xs: number[] = [];
    const ys: number[] = [];
    let col = 0;
    for (let x = r + clearances.chairDepth + clearances.wallMargin; x < venue.width; ) {
      col++;
      if (col % 4 === 0) {
        xs.push(x + stepX / 2 + clearances.crossAisle / 2);
        x += stepX + clearances.crossAisle;
      } else {
        x += stepX;
      }
    }
    let row = 0;
    for (let y = r + clearances.chairDepth + clearances.wallMargin; y < venue.depth; ) {
      row++;
      if (row % 4 === 0) {
        ys.push(y + stepY / 2 + clearances.crossAisle / 2);
        y += stepY + clearances.crossAisle;
      } else {
        y += stepY;
      }
    }
    return { xs, ys };
  })();

  const aisles = preserveExistingPaths
    ? nonTables.filter(isRoutedAisle).map((path) => savedRouteToAisle(path, clearances))
    : autoAisles ? generateMainAisles(venue, clearances, gridBands) : [];
  const manualPaths = preserveExistingPaths
    ? nonTables.filter((obj) => obj.type === "path" && !isRoutedAisle(obj))
    : [];
  const stage = nonTables.find((o) => o.type === "stage" && !o.djFloorId);
  const stageFacing = stage ? getObjectFacing(stage) : 0;
  const stageAtBottom = stage ? stage.y > venue.depth / 2 : false;

  const fixedFootprints = existingTables.map((t) => {
    const fp = getTableFootprint(t, clearances.chairDepth);
    return { x: t.x, y: t.y, hx: fp.hx, hy: fp.hy, isRound: t.r !== undefined };
  });

  function buildCandidate(orientationDeg: 0 | 90, offsetFrac: number) {
    const rot = isRect ? orientationDeg : 0;
    const tableHalfX = isRect
      ? orientationDeg === 90
        ? rectD / 2 + clearances.chairDepth
        : rectW / 2
      : r + clearances.chairDepth;
    const tableHalfY = isRect
      ? orientationDeg === 90
        ? rectW / 2
        : rectD / 2 + clearances.chairDepth
      : r + clearances.chairDepth;
    const tableHalfMax = Math.max(tableHalfX, tableHalfY);

    const marginX = tableHalfX + clearances.wallMargin;
    const marginTop = tableHalfY + clearances.wallMargin;
    const marginBottom = tableHalfY + Math.max(clearances.wallMargin, clearances.seatBadgeMargin);

    const spacingX = 2 * tableHalfX + clearances.tableAisle;
    const spacingY = 2 * tableHalfY + clearances.tableAisle;

    const placedFootprints = [...fixedFootprints];
    const placedPoints: { x: number; y: number }[] = [];

    function canPlaceAt(cx: number, cy: number, skipIndex = -1): boolean {
      if (
        cx < marginX - 1e-6 ||
        cx > venue.width - marginX + 1e-6 ||
        cy < marginTop - 1e-6 ||
        cy > venue.depth - marginBottom + 1e-6
      ) {
        return false;
      }
      for (const obs of nonTables) {
        if (isPointInObjectClearance(cx, cy, tableHalfX, tableHalfY, obs, clearances, rot)) {
          return false;
        }
      }
      if (isPointInAnyAisle(cx, cy, tableHalfMax, aisles)) {
        return false;
      }
      if (manualPaths.length > 0) {
        const candidate = isRect
          ? { x: cx, y: cy, w: rectW, d: rectD, rotation: rot }
          : { x: cx, y: cy, r, rotation: rot };
        if (manualPaths.some((path) => tableIntersectsManualPath(candidate, path, clearances.chairDepth))) {
          return false;
        }
      }
      for (let i = 0; i < placedFootprints.length; i++) {
        if (i === skipIndex) continue;
        const pt = placedFootprints[i];
        if (!isRect && pt.isRound) {
          const minCenterDist = tableHalfX + pt.hx + clearances.tableAisle;
          const dx = cx - pt.x;
          const dy = cy - pt.y;
          if (dx * dx + dy * dy < minCenterDist * minCenterDist - 1e-6) {
            return false;
          }
        } else if (
          Math.abs(cx - pt.x) < tableHalfX + pt.hx + clearances.tableAisle - 1e-6 &&
          Math.abs(cy - pt.y) < tableHalfY + pt.hy + clearances.tableAisle - 1e-6
        ) {
          return false;
        }
      }
      return true;
    }

    const freeCells: { x: number; y: number }[] = [];

    if (layoutStyle === "tidy") {
      // Build base X positions with cross-aisle after every 4 columns, then centre within width
      const rawXs: number[] = [];
      let x = marginX + offsetFrac * spacingX;
      let colIdx = 0;
      while (x <= venue.width - marginX + 1e-6) {
        rawXs.push(Math.round(x * 100) / 100);
        colIdx++;
        x += spacingX + (colIdx % 4 === 0 ? clearances.crossAisle : 0);
      }
      // Centre columns symmetrically when offsetFrac === 0
      if (rawXs.length > 0 && offsetFrac === 0) {
        const span = rawXs[rawXs.length - 1] - rawXs[0];
        const availSpan = venue.width - 2 * marginX;
        const shift = Math.max(0, (availSpan - span) / 2);
        for (let i = 0; i < rawXs.length; i++) {
          rawXs[i] = Math.round((marginX + shift + (rawXs[i] - rawXs[0])) * 100) / 100;
        }
      }

      const rawYs: number[] = [];
      let rowIdx = 0;
      if (stageAtBottom) {
        let y = venue.depth - marginBottom - offsetFrac * spacingY;
        while (y >= marginTop - 1e-6) {
          rawYs.push(Math.round(y * 100) / 100);
          rowIdx++;
          y -= spacingY + (rowIdx % 4 === 0 ? clearances.crossAisle : 0);
        }
      } else {
        let y = marginTop + offsetFrac * spacingY;
        while (y <= venue.depth - marginBottom + 1e-6) {
          rawYs.push(Math.round(y * 100) / 100);
          rowIdx++;
          y += spacingY + (rowIdx % 4 === 0 ? clearances.crossAisle : 0);
        }
      }

      for (const cy of rawYs) {
        for (const cx of rawXs) {
          freeCells.push({ x: cx, y: cy });
        }
      }
    } else {
      const ys: number[] = [];
      if (stageAtBottom) {
        for (let y = venue.depth - marginBottom; y >= marginTop - 1e-6; y -= 0.5) {
          ys.push(Math.round(y * 100) / 100);
        }
      } else {
        for (let y = marginTop; y <= venue.depth - marginBottom + 1e-6; y += 0.5) {
          ys.push(Math.round(y * 100) / 100);
        }
      }
      for (const cy of ys) {
        for (let x = marginX; x <= venue.width - marginX + 1e-6; x += 0.5) {
          freeCells.push({ x: Math.round(x * 100) / 100, y: cy });
        }
      }
    }

    for (const cell of freeCells) {
      if (placedPoints.length >= requestedCount) break;
      if (canPlaceAt(cell.x, cell.y)) {
        placedPoints.push({ x: cell.x, y: cell.y });
        placedFootprints.push({ x: cell.x, y: cell.y, hx: tableHalfX, hy: tableHalfY, isRound: !isRect });
      }
    }

    // Orphan consolidation pass: move isolated tables (< 2 neighbours within 6 m) next to clusters
    if (placedPoints.length >= 3) {
      for (let idx = 0; idx < placedPoints.length; idx++) {
        const pt = placedPoints[idx];
        const allTables = placedFootprints.map((fp) => ({ x: fp.x, y: fp.y }));
        const fpIdx = fixedFootprints.length + idx;
        if (countNeighbours(pt.x, pt.y, allTables, fpIdx, 6) >= 2) continue;

        let bestCell: { x: number; y: number; n: number; stageD: number } | null = null;
        for (const cell of freeCells) {
          if (!canPlaceAt(cell.x, cell.y, fpIdx)) continue;
          const n = countNeighbours(cell.x, cell.y, allTables, fpIdx, 6);
          if (n < 2) continue;
          const stageD = stage ? Math.hypot(cell.x - stage.x, cell.y - stage.y) : 0;
          if (!bestCell || n > bestCell.n || (n === bestCell.n && stageD < bestCell.stageD)) {
            bestCell = { x: cell.x, y: cell.y, n, stageD };
          }
        }
        if (bestCell) {
          placedPoints[idx] = { x: bestCell.x, y: bestCell.y };
          placedFootprints[fpIdx] = {
            x: bestCell.x,
            y: bestCell.y,
            hx: tableHalfX,
            hy: tableHalfY,
            isRound: !isRect,
          };
        }
      }
    }

    // Score candidate deterministically
    const allTables = placedFootprints.map((fp) => ({ x: fp.x, y: fp.y }));
    let orphanCount = 0;
    for (let i = 0; i < placedPoints.length; i++) {
      const fpIdx = fixedFootprints.length + i;
      if (countNeighbours(placedPoints[i].x, placedPoints[i].y, allTables, fpIdx, 6) < 2) {
        orphanCount++;
      }
    }

    let symmetryPenalty = 0;
    if (placedPoints.length > 0) {
      const minX = Math.min(...placedPoints.map((p) => p.x - tableHalfX));
      const maxX = Math.max(...placedPoints.map((p) => p.x + tableHalfX));
      const leftMargin = minX;
      const rightMargin = venue.width - maxX;
      symmetryPenalty = Math.abs(leftMargin - rightMargin);
    }

    const score = placedPoints.length * 10000 - orphanCount * 200 - symmetryPenalty * 10;
    return {
      placedPoints,
      orphanCount,
      score,
      rot,
    };
  }

  // Try two orientations (stage-aligned vs longest-wall-aligned) and offsets in tidy mode
  const stageOri: 0 | 90 =
    Math.abs(Math.sin((stageFacing * Math.PI) / 180)) > 0.7 ? 90 : 0;
  const wallOri: 0 | 90 = venue.width >= venue.depth ? 0 : 90;
  const orientations: (0 | 90)[] =
    stageOri === wallOri ? [stageOri] : [stageOri, wallOri];
  const offsets = layoutStyle === "tidy" ? [0, 0.25, 0.5] : [0];

  let best = buildCandidate(orientations[0], offsets[0]);
  for (const ori of orientations) {
    for (const off of offsets) {
      if (ori === orientations[0] && off === offsets[0]) continue;
      const cand = buildCandidate(ori, off);
      if (cand.score > best.score) {
        best = cand;
      }
    }
  }

  const currentObjects: VenueObject[] = [...nonTables, ...existingTables];
  const autoIds = new Set<string>();
  for (const pt of best.placedPoints) {
    const id = generateNextId("table", currentObjects);
    autoIds.add(id);
    const newTable: VenueObject = isRect
      ? {
          id,
          type: "table",
          shape: "rect",
          x: pt.x,
          y: pt.y,
          rotation: best.rot,
          w: rectW,
          d: rectD,
          seats: seatsPerTable,
          wheelchairSpots: wheelchairPerTable,
          warmthOverride: "auto",
          source: "auto",
        }
      : {
          id,
          type: "table",
          shape: "round",
          x: pt.x,
          y: pt.y,
          rotation: 0,
          r,
          seats: seatsPerTable,
          wheelchairSpots: wheelchairPerTable,
          warmthOverride: "auto",
          source: "auto",
        };
    currentObjects.push(newTable);
  }

  const zonedObjects = assignTableZones(currentObjects, autoIds);
  const nextVenue: VenueData = { ...venue, objects: zonedObjects };

  // Compute remaining orphan IDs among auto-placed tables
  const allTableCoords = zonedObjects
    .filter((o) => o.type === "table")
    .map((o) => ({ id: o.id, x: o.x, y: o.y }));
  const orphanIds: string[] = [];
  for (let i = 0; i < allTableCoords.length; i++) {
    if (!autoIds.has(allTableCoords[i].id)) continue;
    if (countNeighbours(allTableCoords[i].x, allTableCoords[i].y, allTableCoords, i, 6) < 2) {
      orphanIds.push(allTableCoords[i].id);
    }
  }

  const outOfBounds = detectOutOfBounds(nextVenue, clearances);
  const placedCount = best.placedPoints.length;
  const totalFittedTables = existingTables.length + placedCount;
  const fittedSeats = zonedObjects
    .filter((o) => o.type === "table")
    .reduce((sum, o) => sum + (o.seats ?? 0), 0);
  const unseatedGuests = Math.max(0, guestCount - fittedSeats);
  const shortSeats = Math.max(0, totalTablesNeeded * seatsPerTable - fittedSeats);

  const fitMessage =
    placedCount < requestedCount
      ? `${totalFittedTables} of ${totalTablesNeeded} tables fit. ${fittedSeats} seats for ${guestCount} guests: ${unseatedGuests} guests cannot be seated. ${shortSeats} seats short of the ${bufferPercent} percent buffer target.`
      : null;

  const aisleAreaShare = autoAisles ? computeAisleAreaShare(venue, aisles) : 0;
  let tablesWithoutAisles = totalFittedTables;
  if (autoAisles && !skipBudgetCompare) {
    const noAisleRes = generateTableLayout({
      ...params,
      autoAisles: false,
      skipBudgetCompare: true,
    });
    tablesWithoutAisles = noAisleRes.totalFittedTables;
  }

  return {
    nextVenue,
    aisles,
    placedCount,
    requestedCount,
    totalFittedTables,
    totalTablesNeeded,
    shortSeats,
    orphanIds,
    outOfBounds,
    aisleAreaShare,
    tablesWithoutAisles,
    tablesWithAisles: totalFittedTables,
    fitMessage,
  };
}

export function detectAutoTableConflicts(
  venue: VenueData,
  clearances: ClearanceConfig = DEFAULT_CLEARANCES
): Set<string> {
  const conflicts = new Set<string>();
  const overlaps = detectOverlaps(venue.objects);
  const nonTables = venue.objects.filter((o) => o.type !== "table");
  const storedAislePaths = nonTables.filter(isRoutedAisle);
  const manualPaths = nonTables.filter((obj) => obj.type === "path" && !isRoutedAisle(obj));
  // The Venue canvas shows persisted paths. An empty list can be the result
  // of Apply with Auto aisles off, and must not create invisible conflicts.
  const aisles = storedAislePaths.map((path) => savedRouteToAisle(path, clearances));

  for (const obj of venue.objects) {
    if (obj.type !== "table" || obj.source !== "auto") continue;
    if (overlaps.has(obj.id)) {
      conflicts.add(obj.id);
      continue;
    }

    const fp = getTableFootprint(obj, clearances.chairDepth);
    if (
      obj.x - fp.hx < clearances.wallMargin - 1e-6 ||
      obj.x + fp.hx > venue.width - clearances.wallMargin + 1e-6 ||
      obj.y - fp.hy < clearances.wallMargin - 1e-6 ||
      obj.y + fp.hy > venue.depth - Math.max(clearances.wallMargin, clearances.seatBadgeMargin) + 1e-6
    ) {
      conflicts.add(obj.id);
      continue;
    }

    if (
      isPointInAnyAisle(obj.x, obj.y, Math.max(fp.hx, fp.hy), aisles) ||
      manualPaths.some((path) => tableIntersectsManualPath(obj, path, clearances.chairDepth))
    ) {
      conflicts.add(obj.id);
      continue;
    }

    for (const obs of nonTables) {
      if (isPointInObjectClearance(obj.x, obj.y, fp.hx, fp.hy, obs, clearances, obj.rotation ?? 0)) {
        conflicts.add(obj.id);
        break;
      }
    }
  }

  return conflicts;
}

export function reflowAutoTables(
  venue: VenueData,
  clearances: ClearanceConfig = DEFAULT_CLEARANCES,
  layoutStyle: LayoutStyle = "tidy"
): {
  nextVenue: VenueData;
  beforeConflicts: number;
  afterConflicts: number;
  movedCount: number;
  totalAutoTables: number;
  orphanIds: string[];
} {
  const beforeIds = detectAutoTableConflicts(venue, clearances);
  const beforeConflicts = beforeIds.size;
  const isMovableTable = (o: VenueObject) => o.type === "table" && o.source === "auto" && !o.pinned;
  const fixedObjects = venue.objects.filter((o) => !isMovableTable(o));
  const autoTables = venue.objects.filter(isMovableTable);
  const totalAutoTables = autoTables.length;
  const unchanged = {
    nextVenue: venue,
    beforeConflicts,
    afterConflicts: beforeConflicts,
    movedCount: 0,
    totalAutoTables,
    orphanIds: [] as string[],
  };

  if (totalAutoTables === 0) return unchanged;

  const sample = autoTables[0];
  const seatsPerTable = sample.seats ?? 10;
  const tableShape = sample.shape === "rect" ? "rect" : "round";
  const existingTableCount = fixedObjects.filter((o) => o.type === "table").length;
  const styles: LayoutStyle[] = layoutStyle === "tidy" ? ["tidy", "compact"] : [layoutStyle];
  let best = unchanged;

  for (const style of styles) {
    const result = generateTableLayout({
      venue: { ...venue, objects: fixedObjects },
      mode: "keep",
      totalTablesNeeded: existingTableCount + totalAutoTables,
      seatsPerTable,
      tableShape,
      layoutStyle: style,
      clearances,
      preserveExistingPaths: true,
      skipBudgetCompare: true,
    });
    if (result.placedCount < totalAutoTables) continue;

    // Use generated coordinates only. In particular, table IDs stay attached to
    // seating, capacity, wheelchair spots, custom shape, warmth and rotation.
    const points = result.nextVenue.objects.slice(fixedObjects.length);
    const orphanCandidates = new Set(result.orphanIds);
    const orphanIds: string[] = [];
    const replacements = new Map<string, VenueObject>();
    let movedCount = 0;
    for (const table of autoTables) {
      let nearest = 0;
      let nearestDistance = Infinity;
      for (let i = 0; i < points.length; i++) {
        const distance = (points[i].x - table.x) ** 2 + (points[i].y - table.y) ** 2;
        if (distance < nearestDistance) {
          nearest = i;
          nearestDistance = distance;
        }
      }
      const [point] = points.splice(nearest, 1);
      const moved = table.x !== point.x || table.y !== point.y;
      if (moved) movedCount++;
      if (orphanCandidates.has(point.id)) orphanIds.push(table.id);
      replacements.set(table.id, moved ? { ...table, x: point.x, y: point.y } : table);
    }
    if (movedCount === 0) continue;

    const nextVenue: VenueData = {
      ...venue,
      objects: venue.objects.map((obj) => replacements.get(obj.id) ?? obj),
    };
    const afterIds = detectAutoTableConflicts(nextVenue, clearances);
    const afterConflicts = afterIds.size;
    if ([...afterIds].some((id) => !beforeIds.has(id))) continue;
    if (beforeConflicts > 0 && afterConflicts >= best.afterConflicts) continue;

    best = { nextVenue, beforeConflicts, afterConflicts, movedCount, totalAutoTables, orphanIds };
    if (afterConflicts === 0) break;
  }

  return best;
}
