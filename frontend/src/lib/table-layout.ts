import { VenueData, VenueObject } from "@/types/venue";
import {
  detectOverlaps,
  generateNextId,
  getObjectHalfExtents,
  getRoundTableRadius,
} from "@/lib/venue-utils";

export interface ClearanceConfig {
  stageFront: number;
  danceFloor: number;
  buffet: number;
  bar: number;
  gate: number;
  washroom: number;
  mainAisle: number;
  chairDepth: number;
  tableAisle: number;
  wallMargin: number;
}

export const DEFAULT_CLEARANCES: ClearanceConfig = {
  stageFront: 2.0,
  danceFloor: 1.0,
  buffet: 2.5,
  bar: 1.5,
  gate: 3.0,
  washroom: 1.5,
  mainAisle: 1.5,
  chairDepth: 0.5,
  tableAisle: 1.2,
  wallMargin: 0.3,
};

interface InflatedBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function getObstacleClearance(type: VenueObject["type"], c: ClearanceConfig): number {
  switch (type) {
    case "stage":
      return c.stageFront;
    case "dance_floor":
      return c.danceFloor;
    case "buffet":
      return c.buffet;
    case "bar":
      return c.bar;
    case "gate":
      return c.gate;
    case "washroom":
      return c.washroom;
    case "open_side":
      return 1.0;
    case "heater":
    case "speaker":
      return 0.5;
    default:
      return 0;
  }
}

function getObstacleBox(
  obj: VenueObject,
  tableHalfX: number,
  tableHalfY: number,
  c: ClearanceConfig
): InflatedBox | null {
  if (obj.type === "table" || obj.type === "parking" || obj.type === "path") {
    return null;
  }

  const { hx, hy } = getObjectHalfExtents(obj);
  const pad = getObstacleClearance(obj.type, c);

  return {
    minX: obj.x - hx - pad - tableHalfX,
    maxX: obj.x + hx + pad + tableHalfX,
    minY: obj.y - hy - pad - tableHalfY,
    maxY: obj.y + hy + pad + tableHalfY,
  };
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
    wheelchairPerTable = 0,
    clearances = DEFAULT_CLEARANCES,
  } = params;

  const isRect = tableShape === "rect";
  const r = getRoundTableRadius(seatsPerTable);
  const rectW = isRect ? Math.max(2.4, Math.ceil(seatsPerTable / 2) * 0.65) : 0;
  const rectD = isRect ? 1.0 : 0;

  const tableHalfX = isRect ? rectW / 2 : r + clearances.chairDepth;
  const tableHalfY = isRect ? rectD / 2 + clearances.chairDepth : r + clearances.chairDepth;
  const marginX = tableHalfX + clearances.wallMargin;
  const marginTop = tableHalfY + clearances.wallMargin;
  // Reserve 0.8 m below chairs so outside seat/WC badges never clip the bottom wall
  const marginBottom = tableHalfY + Math.max(clearances.wallMargin, 0.8);

  const nonTables = venue.objects.filter((o) => o.type !== "table");
  const existingTables = mode === "keep" ? venue.objects.filter((o) => o.type === "table") : [];
  const requestedCount =
    mode === "keep"
      ? Math.max(0, totalTablesNeeded - existingTables.length)
      : Math.max(0, totalTablesNeeded);

  const obstacleBoxes = nonTables
    .map((o) => getObstacleBox(o, tableHalfX, tableHalfY, clearances))
    .filter((b): b is InflatedBox => b !== null);

  const stage = nonTables.find((o) => o.type === "stage");
  const stageAtBottom = stage ? stage.y > venue.depth / 2 : false;

  const placedFootprints: { x: number; y: number; hx: number; hy: number; isRound: boolean }[] =
    existingTables.map((t) => {
      const fp = getTableFootprint(t, clearances.chairDepth);
      return { x: t.x, y: t.y, hx: fp.hx, hy: fp.hy, isRound: t.r !== undefined };
    });

  const currentObjects: VenueObject[] = [...nonTables, ...existingTables];
  let placedCount = 0;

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

  for (const y of yValues) {
    if (placedCount >= requestedCount) break;
    for (let x = marginX; x <= venue.width - marginX + 1e-6; x += 0.5) {
      if (placedCount >= requestedCount) break;
      const cx = Math.round(x * 100) / 100;

      let blocked = false;
      for (const box of obstacleBoxes) {
        if (
          cx > box.minX + 1e-6 &&
          cx < box.maxX - 1e-6 &&
          y > box.minY + 1e-6 &&
          y < box.maxY - 1e-6
        ) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (const pt of placedFootprints) {
        if (!isRect && pt.isRound) {
          const minCenterDist = tableHalfX + pt.hx + clearances.tableAisle;
          const dx = cx - pt.x;
          const dy = y - pt.y;
          if (dx * dx + dy * dy < minCenterDist * minCenterDist - 1e-6) {
            blocked = true;
            break;
          }
        } else {
          if (
            Math.abs(cx - pt.x) < tableHalfX + pt.hx + clearances.tableAisle - 1e-6 &&
            Math.abs(y - pt.y) < tableHalfY + pt.hy + clearances.tableAisle - 1e-6
          ) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;

      const id = generateNextId("table", currentObjects);
      const newTable: VenueObject = isRect
        ? {
            id,
            type: "table",
            shape: "rect",
            x: cx,
            y,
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
            y,
            rotation: 0,
            r,
            seats: seatsPerTable,
            wheelchairSpots: wheelchairPerTable,
            warmthOverride: "auto",
            source: "auto",
          };
      currentObjects.push(newTable);
      placedFootprints.push({ x: cx, y, hx: tableHalfX, hy: tableHalfY, isRound: !isRect });
      placedCount++;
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
      obj.y + fp.hy > venue.depth - clearances.wallMargin + 1e-6
    ) {
      conflicts.add(obj.id);
      continue;
    }

    for (const obs of nonTables) {
      const box = getObstacleBox(obs, fp.hx, fp.hy, clearances);
      if (!box) continue;
      if (
        obj.x > box.minX + 1e-6 &&
        obj.x < box.maxX - 1e-6 &&
        obj.y > box.minY + 1e-6 &&
        obj.y < box.maxY - 1e-6
      ) {
        conflicts.add(obj.id);
        break;
      }
    }
  }

  return conflicts;
}

export function reflowAutoTables(
  venue: VenueData,
  clearances: ClearanceConfig = DEFAULT_CLEARANCES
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

  const result = generateTableLayout({
    venue: { ...venue, objects: fixedObjects },
    mode: "keep",
    totalTablesNeeded: existingTableCount + autoTables.length,
    seatsPerTable,
    tableShape,
    clearances,
  });

  if (result.placedCount < autoTables.length) {
    // Never silently delete tables when not all auto tables fit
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
