import { VenueData, VenueObject } from "@/types/venue";
import {
  detectOverlaps,
  generateNextId,
  getObjectHalfExtents,
  getRoundTableRadius,
} from "@/lib/venue-utils";

export type LayoutStyle = "tidy" | "compact";

export interface ClearanceConfig {
  speakerSide: number;
  speakerFront: number;
  speakerRoundRadius: number;
  barFront: number;
  barSide: number;
  buffet: number;
  danceFloor: number;
  stageFront: number;
  stageSide: number;
  stageBack: number;
  gate: number;
  washroom: number;
  heater: number;
  mainAisleStage: number;
  mainAisleBuffet: number;
  crossAisle: number;
  chairDepth: number;
  tableAisle: number;
  wallMargin: number;
}

export const DEFAULT_CLEARANCES: ClearanceConfig = {
  speakerSide: 4.0,
  speakerFront: 8.0,
  speakerRoundRadius: 5.0,
  barFront: 2.5,
  barSide: 1.0,
  buffet: 2.5,
  danceFloor: 1.5,
  stageFront: 2.0,
  stageSide: 1.5,
  stageBack: 1.0,
  gate: 3.0,
  washroom: 2.0,
  heater: 0.0,
  mainAisleStage: 2.0,
  mainAisleBuffet: 1.5,
  crossAisle: 2.0,
  chairDepth: 0.5,
  tableAisle: 1.2,
  wallMargin: 0.3,
};

export interface MainAisle {
  id: string;
  label: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  width: number;
}

export function generateMainAisles(
  venue: VenueData,
  c: ClearanceConfig = DEFAULT_CLEARANCES
): MainAisle[] {
  const aisles: MainAisle[] = [];
  const gates = venue.objects.filter((o) => o.type === "gate");
  const stages = venue.objects.filter((o) => o.type === "stage");
  const buffets = venue.objects.filter((o) => o.type === "buffet");

  for (const g of gates) {
    for (const s of stages) {
      aisles.push({
        id: `aisle_${g.id}_${s.id}`,
        label: `${g.id} → ${s.id} (${c.mainAisleStage}m)`,
        ax: g.x,
        ay: g.y,
        bx: s.x,
        by: s.y,
        width: c.mainAisleStage,
      });
    }
    for (const b of buffets) {
      aisles.push({
        id: `aisle_${g.id}_${b.id}`,
        label: `${g.id} → ${b.id} (${c.mainAisleBuffet}m)`,
        ax: g.x,
        ay: g.y,
        bx: b.x,
        by: b.y,
        width: c.mainAisleBuffet,
      });
    }
  }
  return aisles;
}

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function worldToLocal(
  px: number,
  py: number,
  obj: VenueObject
): { lx: number; ly: number } {
  const dx = px - obj.x;
  const dy = py - obj.y;
  const rad = -((obj.rotation ?? 0) * Math.PI) / 180;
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
  c: ClearanceConfig
): boolean {
  if (obj.type === "table" || obj.type === "parking" || obj.type === "path") {
    return false;
  }

  // Round speaker uses a circular 5 m radius clearance zone
  if (obj.type === "speaker" && obj.r !== undefined) {
    const clearR = Math.max(c.speakerRoundRadius, obj.r);
    const d = Math.hypot(cx - obj.x, cy - obj.y);
    return d < clearR + Math.max(tableHalfX, tableHalfY) - 1e-6;
  }

  // Rectangular speaker / DJ: 4 m every side + 8 m deep in front (using rotation)
  if (obj.type === "speaker") {
    const { lx, ly } = worldToLocal(cx, cy, obj);
    const hw = (obj.w ?? 1) / 2;
    const hd = (obj.d ?? 1) / 2;
    const front = c.speakerFront;
    const side = c.speakerSide;
    const fp = Math.max(tableHalfX, tableHalfY);
    return (
      lx > -hw - side - fp + 1e-6 &&
      lx < hw + side + fp - 1e-6 &&
      ly > -hd - side - fp + 1e-6 &&
      ly < hd + front + fp - 1e-6
    );
  }

  // Bar: 2.5 m front (queue), 1 m sides, 1 m back (rotated)
  if (obj.type === "bar") {
    const { lx, ly } = worldToLocal(cx, cy, obj);
    const hw = (obj.w ?? 4) / 2;
    const hd = (obj.d ?? 1.5) / 2;
    const fp = Math.max(tableHalfX, tableHalfY);
    return (
      lx > -hw - c.barSide - fp + 1e-6 &&
      lx < hw + c.barSide + fp - 1e-6 &&
      ly > -hd - c.barSide - fp + 1e-6 &&
      ly < hd + c.barFront + fp - 1e-6
    );
  }

  // Stage: 2 m front, 1.5 m sides, 1 m back (rotated)
  if (obj.type === "stage") {
    const { lx, ly } = worldToLocal(cx, cy, obj);
    const hw = (obj.w ?? 8) / 2;
    const hd = (obj.d ?? 4) / 2;
    const fp = Math.max(tableHalfX, tableHalfY);
    return (
      lx > -hw - c.stageSide - fp + 1e-6 &&
      lx < hw + c.stageSide + fp - 1e-6 &&
      ly > -hd - c.stageBack - fp + 1e-6 &&
      ly < hd + c.stageFront + fp - 1e-6
    );
  }

  // Heater: body only, tables may sit close
  if (obj.type === "heater") {
    const r = obj.r ?? 0.5;
    return Math.hypot(cx - obj.x, cy - obj.y) < r + c.heater + Math.max(tableHalfX, tableHalfY) - 1e-6;
  }

  const { hx, hy } = getObjectHalfExtents(obj);
  let pad = 0;
  switch (obj.type) {
    case "buffet":
      pad = c.buffet;
      break;
    case "dance_floor":
      pad = c.danceFloor;
      break;
    case "gate":
      pad = c.gate;
      break;
    case "washroom":
      pad = c.washroom;
      break;
    case "open_side":
      pad = 1.0;
      break;
  }

  return (
    cx > obj.x - hx - pad - tableHalfX + 1e-6 &&
    cx < obj.x + hx + pad + tableHalfX - 1e-6 &&
    cy > obj.y - hy - pad - tableHalfY + 1e-6 &&
    cy < obj.y + hy + pad + tableHalfY - 1e-6
  );
}

export function isPointInAnyAisle(
  cx: number,
  cy: number,
  tableHalf: number,
  aisles: MainAisle[]
): boolean {
  for (const a of aisles) {
    const d = pointToSegmentDist(cx, cy, a.ax, a.ay, a.bx, a.by);
    if (d < a.width / 2 + tableHalf - 1e-6) {
      return true;
    }
  }
  return false;
}

function getTableFootprint(obj: VenueObject, chairDepth: number): { hx: number; hy: number } {
  if (obj.r !== undefined) {
    const r = Math.max(obj.r, getRoundTableRadius(obj.seats ?? 4));
    return { hx: r + chairDepth, hy: r + chairDepth };
  }
  const { hx, hy } = getObjectHalfExtents(obj);
  return { hx, hy: hy + chairDepth };
}

export interface TableLayoutResult {
  nextVenue: VenueData;
  aisles: MainAisle[];
  placedCount: number;
  requestedCount: number;
  totalFittedTables: number;
  totalTablesNeeded: number;
  shortSeats: number;
  fitMessage: string | null;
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
  } = params;

  const isRect = tableShape === "rect";
  const r = getRoundTableRadius(seatsPerTable);
  const rectW = isRect ? Math.max(2.4, Math.ceil(seatsPerTable / 2) * 0.65) : 0;
  const rectD = isRect ? 1.0 : 0;

  const tableHalfX = isRect ? rectW / 2 : r + clearances.chairDepth;
  const tableHalfY = isRect ? rectD / 2 + clearances.chairDepth : r + clearances.chairDepth;
  const tableHalfMax = Math.max(tableHalfX, tableHalfY);
  const marginX = tableHalfX + clearances.wallMargin;
  const marginTop = tableHalfY + clearances.wallMargin;
  // Reserve 0.8 m below chairs so outside seat/WC badges never clip the bottom wall
  const marginBottom = tableHalfY + Math.max(clearances.wallMargin, 0.8);

  const spacingX = 2 * tableHalfX + clearances.tableAisle;
  const spacingY = 2 * tableHalfY + clearances.tableAisle;

  const nonTables = venue.objects.filter((o) => o.type !== "table");
  const existingTables = mode === "keep" ? venue.objects.filter((o) => o.type === "table") : [];
  const requestedCount =
    mode === "keep"
      ? Math.max(0, totalTablesNeeded - existingTables.length)
      : Math.max(0, totalTablesNeeded);

  const aisles = generateMainAisles(venue, clearances);
  const stage = nonTables.find((o) => o.type === "stage");
  const stageAtBottom = stage ? stage.y > venue.depth / 2 : false;

  const placedFootprints: { x: number; y: number; hx: number; hy: number; isRound: boolean }[] =
    existingTables.map((t) => {
      const fp = getTableFootprint(t, clearances.chairDepth);
      return { x: t.x, y: t.y, hx: fp.hx, hy: fp.hy, isRound: t.r !== undefined };
    });

  const currentObjects: VenueObject[] = [...nonTables, ...existingTables];
  let placedCount = 0;

  function canPlaceAt(cx: number, cy: number): boolean {
    for (const obs of nonTables) {
      if (isPointInObjectClearance(cx, cy, tableHalfX, tableHalfY, obs, clearances)) {
        return false;
      }
    }
    if (isPointInAnyAisle(cx, cy, tableHalfMax, aisles)) {
      return false;
    }
    for (const pt of placedFootprints) {
      if (!isRect && pt.isRound) {
        const minCenterDist = tableHalfX + pt.hx + clearances.tableAisle;
        const dx = cx - pt.x;
        const dy = cy - pt.y;
        if (dx * dx + dy * dy < minCenterDist * minCenterDist - 1e-6) {
          return false;
        }
      } else {
        if (
          Math.abs(cx - pt.x) < tableHalfX + pt.hx + clearances.tableAisle - 1e-6 &&
          Math.abs(cy - pt.y) < tableHalfY + pt.hy + clearances.tableAisle - 1e-6
        ) {
          return false;
        }
      }
    }
    return true;
  }

  function placeTableAt(cx: number, cy: number) {
    const id = generateNextId("table", currentObjects);
    const newTable: VenueObject = isRect
      ? {
          id,
          type: "table",
          shape: "rect",
          x: cx,
          y: cy,
          rotation: 0,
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
          x: cx,
          y: cy,
          rotation: 0,
          r,
          seats: seatsPerTable,
          wheelchairSpots: wheelchairPerTable,
          warmthOverride: "auto",
          source: "auto",
        };
    currentObjects.push(newTable);
    placedFootprints.push({ x: cx, y: cy, hx: tableHalfX, hy: tableHalfY, isRound: !isRect });
    placedCount++;
  }

  if (layoutStyle === "tidy") {
    const yValues: number[] = [];
    let rowIdx = 0;
    if (stageAtBottom) {
      let y = venue.depth - marginBottom;
      while (y >= marginTop - 1e-6) {
        yValues.push(Math.round(y * 100) / 100);
        rowIdx++;
        y -= spacingY + (rowIdx % 4 === 0 ? clearances.crossAisle : 0);
      }
    } else {
      let y = marginTop;
      while (y <= venue.depth - marginBottom + 1e-6) {
        yValues.push(Math.round(y * 100) / 100);
        rowIdx++;
        y += spacingY + (rowIdx % 4 === 0 ? clearances.crossAisle : 0);
      }
    }

    const xValues: number[] = [];
    let colIdx = 0;
    let x = marginX;
    while (x <= venue.width - marginX + 1e-6) {
      xValues.push(Math.round(x * 100) / 100);
      colIdx++;
      x += spacingX + (colIdx % 4 === 0 ? clearances.crossAisle : 0);
    }

    for (const cy of yValues) {
      if (placedCount >= requestedCount) break;
      for (const cx of xValues) {
        if (placedCount >= requestedCount) break;
        if (canPlaceAt(cx, cy)) placeTableAt(cx, cy);
      }
    }
  } else {
    const yValues: number[] = [];
    if (stageAtBottom) {
      for (let y = venue.depth - marginBottom; y >= marginTop - 1e-6; y -= 0.5) {
        yValues.push(Math.round(y * 100) / 100);
      }
    } else {
      for (let y = marginTop; y <= venue.depth - marginBottom + 1e-6; y += 0.5) {
        yValues.push(Math.round(y * 100) / 100);
      }
    }

    for (const cy of yValues) {
      if (placedCount >= requestedCount) break;
      for (let x = marginX; x <= venue.width - marginX + 1e-6; x += 0.5) {
        if (placedCount >= requestedCount) break;
        const cx = Math.round(x * 100) / 100;
        if (canPlaceAt(cx, cy)) placeTableAt(cx, cy);
      }
    }
  }

  const totalFittedTables = existingTables.length + placedCount;
  const fittedSeats = currentObjects
    .filter((o) => o.type === "table")
    .reduce((sum, o) => sum + (o.seats ?? 0), 0);
  const unseatedGuests = Math.max(0, guestCount - fittedSeats);
  const shortSeats = Math.max(0, totalTablesNeeded * seatsPerTable - fittedSeats);

  const fitMessage =
    placedCount < requestedCount
      ? `${totalFittedTables} of ${totalTablesNeeded} tables fit. ${fittedSeats} seats for ${guestCount} guests: ${unseatedGuests} guests cannot be seated. ${shortSeats} seats short of the ${bufferPercent} percent buffer target.`
      : null;

  return {
    nextVenue: { ...venue, objects: currentObjects },
    aisles,
    placedCount,
    requestedCount,
    totalFittedTables,
    totalTablesNeeded,
    shortSeats,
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
  const aisles = generateMainAisles(venue, clearances);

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
      obj.y + fp.hy > venue.depth - Math.max(clearances.wallMargin, 0.8) + 1e-6
    ) {
      conflicts.add(obj.id);
      continue;
    }

    if (isPointInAnyAisle(obj.x, obj.y, Math.max(fp.hx, fp.hy), aisles)) {
      conflicts.add(obj.id);
      continue;
    }

    for (const obs of nonTables) {
      if (isPointInObjectClearance(obj.x, obj.y, fp.hx, fp.hy, obs, clearances)) {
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
} {
  const beforeConflicts = detectAutoTableConflicts(venue, clearances).size;
  const fixedObjects = venue.objects.filter(
    (o) => !(o.type === "table" && o.source === "auto" && !o.pinned)
  );
  const autoTables = venue.objects.filter(
    (o) => o.type === "table" && o.source === "auto" && !o.pinned
  );

  if (autoTables.length === 0) {
    return {
      nextVenue: venue,
      beforeConflicts,
      afterConflicts: beforeConflicts,
      movedCount: 0,
      totalAutoTables: 0,
    };
  }

  const sample = autoTables[0];
  const seatsPerTable = sample.seats ?? 10;
  const tableShape = sample.shape === "rect" ? "rect" : "round";
  const existingTableCount = fixedObjects.filter((o) => o.type === "table").length;

  let result = generateTableLayout({
    venue: { ...venue, objects: fixedObjects },
    mode: "keep",
    totalTablesNeeded: existingTableCount + autoTables.length,
    seatsPerTable,
    tableShape,
    layoutStyle,
    clearances,
  });

  if (result.placedCount < autoTables.length && layoutStyle === "tidy") {
    result = generateTableLayout({
      venue: { ...venue, objects: fixedObjects },
      mode: "keep",
      totalTablesNeeded: existingTableCount + autoTables.length,
      seatsPerTable,
      tableShape,
      layoutStyle: "compact",
      clearances,
    });
  }

  if (result.placedCount < autoTables.length) {
    return {
      nextVenue: venue,
      beforeConflicts,
      afterConflicts: beforeConflicts,
      movedCount: 0,
      totalAutoTables: autoTables.length,
    };
  }

  const afterConflicts = detectAutoTableConflicts(result.nextVenue, clearances).size;
  return {
    nextVenue: result.nextVenue,
    beforeConflicts,
    afterConflicts,
    movedCount: result.placedCount,
    totalAutoTables: autoTables.length,
  };
}
