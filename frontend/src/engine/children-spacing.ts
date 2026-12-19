import { getRoundTableRadius } from "../lib/round-table-size.ts";
import type { ChildSpacingRule, EngineVenueObject, TableFeatures } from "./models.ts";

type Point = { x: number; y: number };
const EPSILON = 1e-8;

export class InvalidChildSpacingError extends Error {
  constructor() {
    super("Child spacing needs a Soft or Hard mode, Open Side or Entry Gate, a minimum distance of 0.1 to 100 m, and chair clearance between 0 and 10 m.");
  }
}

export function parseChildSpacing(value: unknown): ChildSpacingRule | undefined {
  if (value === undefined || value === null) return undefined;
  if (!value || typeof value !== "object") throw new InvalidChildSpacingError();
  const r = value as Partial<ChildSpacingRule>;
  if (
    (r.mode !== "hard" && r.mode !== "soft") ||
    (r.target !== "gate" && r.target !== "open_side") ||
    typeof r.minMeters !== "number" || !Number.isFinite(r.minMeters) || r.minMeters < 0.1 || r.minMeters > 100 ||
    (r.seatPaddingM !== undefined && (!Number.isFinite(r.seatPaddingM) || r.seatPaddingM < 0 || r.seatPaddingM > 10))
  ) throw new InvalidChildSpacingError();
  return { mode: r.mode, target: r.target, minMeters: r.minMeters, seatPaddingM: r.seatPaddingM ?? 0.5 };
}

export function childSpacingForSolve(config?: ChildSpacingRule & { enabled: boolean }): ChildSpacingRule | undefined {
  return config?.enabled ? parseChildSpacing(config) : undefined;
}

export function childSpacingTargetLabel(target: ChildSpacingRule["target"]): string {
  return target === "gate" ? "entry gates" : "open sides";
}

function rect(obj: EngineVenueObject, depthPadding = 0, fallbackDepth = 2): Point[] {
  const hw = (obj.w ?? 2) / 2;
  const hd = (obj.d ?? fallbackDepth) / 2 + depthPadding;
  const a = (obj.rotation ?? 0) * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]
    .map(([x, y]) => ({ x: obj.x + c * x - s * y, y: obj.y + s * x + c * y }));
}

function pointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const norm = dx * dx + dy * dy;
  const t = norm === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / norm));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rectangleDistance(a: Point[], b: Point[]): number {
  let separated = false;
  for (const corners of [a, b]) {
    for (let i = 0; i < corners.length; i++) {
      const u = corners[i], v = corners[(i + 1) % corners.length];
      const nx = u.y - v.y, ny = v.x - u.x;
      const pa = a.map((p) => p.x * nx + p.y * ny), pb = b.map((p) => p.x * nx + p.y * ny);
      if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) separated = true;
    }
  }
  if (!separated) return 0;
  let min = Infinity;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      min = Math.min(min, pointToSegment(a[i], b[j], b[(j + 1) % 4]),
        pointToSegment(b[j], a[i], a[(i + 1) % 4]));
    }
  }
  return min;
}

export function childSpacingClearance(
  table: EngineVenueObject,
  targets: readonly EngineVenueObject[],
  seatPaddingM: number,
): number | undefined {
  if (!targets.length) return undefined;
  const padding = table.shape === "seat" ? 0 : seatPaddingM;
  const roundRadius = table.shape === "seat" ? table.r
    : table.r !== undefined || table.shape === "round"
      ? Math.max(table.r ?? 0, getRoundTableRadius(table.seats ?? 4))
      : undefined;
  let min = Infinity;
  for (const opening of targets) {
    let distance: number;
    if (roundRadius !== undefined) {
      const a = -(opening.rotation ?? 0) * Math.PI / 180;
      const dx = table.x - opening.x, dy = table.y - opening.y;
      const x = Math.cos(a) * dx - Math.sin(a) * dy;
      const y = Math.sin(a) * dx + Math.cos(a) * dy;
      const outsideX = Math.max(0, Math.abs(x) - (opening.w ?? 2) / 2);
      const outsideY = Math.max(0, Math.abs(y) - (opening.d ?? 0.5) / 2);
      distance = Math.max(0, Math.hypot(outsideX, outsideY) - roundRadius - padding);
    } else {
      distance = rectangleDistance(rect(table, padding), rect(opening, 0, 0.5));
    }
    min = Math.min(min, Number.isFinite(distance) ? distance : 0);
  }
  return min;
}

export function violatesChildSpacing(rule: ChildSpacingRule | undefined, feature: TableFeatures): boolean {
  return rule?.mode === "hard" && feature.childSpacingClearanceM !== undefined
    && feature.childSpacingClearanceM + EPSILON < rule.minMeters;
}
