import type { SolvePlan } from "../../engine/models";
import type { VenueData, VenueObject } from "../../types/venue";
import { getObjectFacing, getRoundTableRadius } from "../../lib/venue-utils";

export type Point3 = readonly [x: number, height: number, z: number];
const height = {
  table: .77, stage: .52, dance_floor: .04, buffet: .9, bar: 1.1, gate: 2.6,
  open_side: .025, washroom: 2.6, heater: 1.42, speaker: 1.24, parking: .025, path: .02,
} satisfies Record<VenueObject["type"], number>;
const radians = (deg: number) => deg * Math.PI / 180;
const valid = (v: number | undefined, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;

function modelObject(obj: VenueObject) {
  const r = obj.r === undefined ? 0 : valid(obj.r, 0);
  const radius = r && obj.type === "table" ? Math.max(r, getRoundTableRadius(obj.seats ?? 4)) : r;
  const center: Point3 = [obj.x, 0, obj.y];
  const yaw = -radians(Number.isFinite(obj.rotation) ? obj.rotation : 0);
  const facing = -radians(getObjectFacing(obj));
  const route = obj.type === "path" && obj.kind === "aisle" &&
    obj.points && obj.points.length >= 2 &&
    obj.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))
    ? { points: obj.points.map(({ x, y }): Point3 => [x, .012, y]), width: valid(obj.w, 1.5) }
    : null;
  return {
    id: obj.id, label: obj.label?.trim() || obj.id, type: obj.type, center, radius, yaw, facing,
    width: radius ? radius * 2 : valid(obj.w, 2), depth: radius ? radius * 2 : valid(obj.d, 2),
    height: height[obj.type], route, capacity: obj.type === "table" ? obj.seats ?? 0 : 0,
    wheelchairSpots: obj.type === "table" ? obj.wheelchairSpots ?? 0 : 0,
  };
}

export type SceneObject = ReturnType<typeof modelObject>;

export function buildVenueView(venue: VenueData) {
  return {
    width: valid(venue.width, 1), depth: valid(venue.depth, 1),
    objects: venue.objects
      .filter(obj => Object.hasOwn(height, obj.type) && Number.isFinite(obj.x) && Number.isFinite(obj.y))
      .map(modelObject),
  };
}

export function describeTable(plan: SolvePlan | null, tableId: string) {
  const ids = new Set(plan?.tableAssignments[tableId] ?? []);
  const groups = (plan?.groups ?? []).filter(group => ids.has(group.groupId)).map(group => ({
    groupId: group.groupId, householdId: group.householdId, size: group.members.length,
    labels: [
      ...(group.hasWheelchair ? ["Wheelchair"] : []),
      ...(group.hasVip ? ["VIP"] : []),
      ...(group.hasSenior ? ["Senior"] : []),
    ],
    reasons: [...(plan?.reasonCodes[group.householdId] ?? [])],
  }));
  const features=plan?.tableFeatures[tableId];
  return {
    groups, count: groups.reduce((count, g) => count + g.size, 0),
    warmth: features?.warmth, wheelchairRouteClear: features?.wheelchairRouteClear,
  };
}
