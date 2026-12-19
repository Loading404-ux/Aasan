import type { VenueData, VenueObject } from "@/types/venue";
import { snapToGrid } from "@/lib/venue-utils";

export const PATH_SIDE_ANCHORS = ["middle-left", "middle-right", "top-center", "bottom-center"] as const;

/** Resize one rectangle dimension around its fixed opposite edge, in object-local axes. */
export function resizePathFromSide(
  path: VenueObject,
  anchor: string,
  scaleX: number,
  scaleY: number,
  venue: Pick<VenueData, "width" | "depth">,
  snapEnabled: boolean,
): VenueObject {
  if (!PATH_SIDE_ANCHORS.some((side) => side === anchor)) return path;
  const resizeW = anchor === "middle-left" || anchor === "middle-right";
  const sign = anchor === "middle-left" || anchor === "top-center" ? -1 : 1;
  const w = path.w ?? 2;
  const d = path.d ?? 2;
  const original = resizeW ? w : d;
  const crossSize = resizeW ? d : w;
  const scaled = original * (resizeW ? scaleX : scaleY);
  if (!Number.isFinite(scaled)) return path;
  const rad = (path.rotation * Math.PI) / 180;
  // Round away floating-point drift at exactly 90°/180°/270°.
  const cos = Math.round(Math.cos(rad) * 1e12) / 1e12;
  const sin = Math.round(Math.sin(rad) * 1e12) / 1e12;
  const dx = sign * (resizeW ? cos : -sin);
  const dy = sign * (resizeW ? sin : cos);
  const fixedX = path.x - dx * original / 2;
  const fixedY = path.y - dy * original / 2;
  const marginX = Math.abs(resizeW ? sin : cos) * crossSize / 2;
  const marginY = Math.abs(resizeW ? cos : sin) * crossSize / 2;
  const maxX = dx > 0 ? (venue.width - marginX - fixedX) / dx
    : dx < 0 ? (fixedX - marginX) / -dx : Infinity;
  const maxY = dy > 0 ? (venue.depth - marginY - fixedY) / dy
    : dy < 0 ? (fixedY - marginY) / -dy : Infinity;
  const limit = Math.min(maxX, maxY);
  const length = Math.max(0.5, Math.min(limit, snapToGrid(scaled, snapEnabled)));
  const halfDelta = (length - original) / 2;
  return {
    ...path,
    x: path.x + dx * halfDelta,
    y: path.y + dy * halfDelta,
    w: resizeW ? length : w,
    d: resizeW ? d : length,
  };
}
