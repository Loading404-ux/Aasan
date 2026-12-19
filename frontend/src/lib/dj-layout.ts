import type { VenueData, VenueObject } from "@/types/venue";
import { getObjectHalfExtents } from "@/lib/venue-utils";

/** Dimensions from the accepted DJ/VJ fixture. Sizing the floor never scales this stage. */
export const DJ_BOOTH_SIZE = { w: 6.6, d: 2.38 } as const;
export const DJ_FLOOR_DEFAULT = { w: 7.4, d: 2.38 } as const;

type Bounds = Pick<VenueData, "width" | "depth">;
type Pair = { floor: VenueObject; booth: VenueObject };

/**
 * The existing solver has no neutral solid-object type. A linked booth is part
 * of its dance zone (for friend proximity), not a ceremony target. Pass this
 * projection only to solve/replan; saved data and native 3D keep the stage.
 */
export function planVenueForSolver(venue: VenueData): VenueData {
  if (!venue.objects.some((obj) => findLinkedDjFloor(venue.objects, obj))) return venue;
  return {
    ...venue,
    objects: venue.objects.map((obj) => findLinkedDjFloor(venue.objects, obj)
      ? { ...obj, type: "dance_floor" }
      : obj),
  };
}

export const DJ_DOES_NOT_FIT = "DJ + Dance Floor does not fit at that angle in this venue. Enlarge the venue or use a different angle.";

export function findDjBooth(objects: VenueObject[], floorId: string) {
  return objects.find((o) => o.type === "stage" && o.djFloorId === floorId);
}

export function findLinkedDjFloor(objects: VenueObject[], booth: VenueObject) {
  return booth.type === "stage" && booth.djFloorId
    ? objects.find((o) => o.type === "dance_floor" && o.id === booth.djFloorId)
    : undefined;
}

const round = (value: number) => Math.round(value * 1e8) / 1e8;
const radians = (degrees: number) => degrees * Math.PI / 180;

function fitPair(floor: VenueObject, booth: VenueObject, venue: Bounds): Pair | null {
  const f = getObjectHalfExtents(floor), b = getObjectHalfExtents(booth);
  const left = Math.min(floor.x - f.hx, booth.x - b.hx);
  const right = Math.max(floor.x + f.hx, booth.x + b.hx);
  const top = Math.min(floor.y - f.hy, booth.y - b.hy);
  const bottom = Math.max(floor.y + f.hy, booth.y + b.hy);
  if (right - left > venue.width + 1e-7 || bottom - top > venue.depth + 1e-7) return null;
  const clampShift = (min: number, max: number) => Math.max(min, Math.min(max, 0));
  const dx = clampShift(-left, venue.width - right);
  const dy = clampShift(-top, venue.depth - bottom);
  return {
    floor: { ...floor, x: round(floor.x + dx), y: round(floor.y + dy) },
    booth: { ...booth, x: round(booth.x + dx), y: round(booth.y + dy) },
  };
}

function nextBoothId(floorId: string, objects: VenueObject[]) {
  const ids = new Set(objects.map((object) => object.id));
  const stem = `DJ_${floorId}`;
  let id = stem;
  for (let i = 2; ids.has(id); i++) id = `${stem}_${i}`;
  return id;
}

export function placeDjLayout(floor: VenueObject, venue: VenueData): Pair | null {
  const angle = radians(floor.rotation);
  const offset = ((floor.d ?? DJ_FLOOR_DEFAULT.d) + DJ_BOOTH_SIZE.d) / 2;
  return fitPair({ ...floor, label: "DJ + Dance Floor" }, {
    id: nextBoothId(floor.id, venue.objects), type: "stage", label: "DJ / VJ stage",
    djFloorId: floor.id, ...DJ_BOOTH_SIZE, rotation: floor.rotation,
    x: floor.x + Math.sin(angle) * offset,
    y: floor.y - Math.cos(angle) * offset,
  }, venue);
}

function rotateFloorOffset(ox: number, oy: number, angle: number) {
  return [ox * Math.cos(angle) - oy * Math.sin(angle), ox * Math.sin(angle) + oy * Math.cos(angle)];
}

export function duplicateDjLayout(floor: VenueObject, copy: VenueObject, booth: VenueObject, venue: VenueData): Pair | null {
  return fitPair(copy, {
    ...booth, id: nextBoothId(copy.id, venue.objects), djFloorId: copy.id,
    x: copy.x + booth.x - floor.x,
    y: copy.y + booth.y - floor.y,
  }, venue);
}

function keepFloorInBounds(prior: VenueObject, floor: VenueObject, venue: Bounds): VenueObject {
  const old = getObjectHalfExtents(prior), next = getObjectHalfExtents(floor);
  const oldMargins = [prior.x - old.hx, venue.width - prior.x - old.hx, prior.y - old.hy, venue.depth - prior.y - old.hy];
  const nextMargins = [floor.x - next.hx, venue.width - floor.x - next.hx, floor.y - next.hy, venue.depth - floor.y - next.hy];
  let fraction = 1;
  for (let i = 0; i < 4; i++) {
    if (oldMargins[i] >= -1e-7 && nextMargins[i] < -1e-7) {
      fraction = Math.min(fraction, Math.max(0, oldMargins[i] / (oldMargins[i] - nextMargins[i])));
    }
  }
  if (fraction === 1) return floor;
  const lerp = (a: number, b: number) => round(a + (b - a) * fraction);
  return {
    ...floor,
    x: lerp(prior.x, floor.x), y: lerp(prior.y, floor.y),
    w: lerp(prior.w ?? DJ_FLOOR_DEFAULT.w, floor.w ?? DJ_FLOOR_DEFAULT.w),
    d: lerp(prior.d ?? DJ_FLOOR_DEFAULT.d, floor.d ?? DJ_FLOOR_DEFAULT.d),
  };
}

export function updateDjLayout(prior: VenueObject, next: VenueObject, booth: VenueObject, venue: Bounds): Pair | null {
  const floor = { ...next, anchor: undefined };
  const sizeChanged = prior.w !== floor.w || prior.d !== floor.d;
  if (sizeChanged && floor.rotation === prior.rotation) {
    // A resize can shift the floor's center; it must not be interpreted as a group move.
    // Clamp the rear edge separately so the floor never extends over the booth.
    const angle = radians(floor.rotation);
    const dx = -Math.sin(angle), dy = Math.cos(angle);
    const depth = floor.d ?? DJ_FLOOR_DEFAULT.d;
    const priorDepth = prior.d ?? DJ_FLOOR_DEFAULT.d;
    const unchangedPosition = floor.x === prior.x && floor.y === prior.y;
    if (unchangedPosition && depth !== priorDepth) {
      // Numeric edits retain the edge facing the booth; pointer edits choose their own edge.
      floor.x += dx * (depth - priorDepth) / 2;
      floor.y += dy * (depth - priorDepth) / 2;
    }
    const rel = (floor.x - booth.x) * dx + (floor.y - booth.y) * dy;
    const front = rel + depth / 2;
    const rearLimit = (booth.d ?? DJ_BOOTH_SIZE.d) / 2;
    const newDepth = Math.max(0.5, Math.min(depth, front - rearLimit));
    const correctedCenter = Math.max(rearLimit + newDepth / 2, front - newDepth / 2);
    floor.d = round(newDepth);
    floor.x = round(floor.x + dx * (correctedCenter - rel));
    floor.y = round(floor.y + dy * (correctedCenter - rel));
    return { floor: keepFloorInBounds(prior, floor, venue), booth };
  }

  const change = radians(floor.rotation - prior.rotation);
  const [ox, oy] = rotateFloorOffset(booth.x - prior.x, booth.y - prior.y, change);
  return fitPair(floor, {
    ...booth,
    x: floor.x + ox,
    y: floor.y + oy,
    rotation: ((booth.rotation + floor.rotation - prior.rotation) % 360 + 360) % 360,
  }, venue);
}
