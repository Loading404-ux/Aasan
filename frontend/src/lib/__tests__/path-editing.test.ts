import { test } from "node:test";
import assert from "node:assert/strict";
import type { VenueData, VenueObject } from "../../types/venue";
import { resizePathFromSide } from "../path-resize";
import { detectOutOfBounds } from "../table-layout";
import { detectOverlaps } from "../venue-utils";
import { useEventStore } from "../../store/useEventStore";
import { buildVenueView } from "../../components/three/venueData";

const path: VenueObject = { id: "PT1", type: "path", x: 5, y: 5, rotation: 0, w: 2, d: 4 };
const extent = { width: 12, depth: 12 };

test("each side resizes one axis and keeps the opposite edge fixed", () => {
  const right = resizePathFromSide(path, "middle-right", 2, 3, extent, false);
  assert.deepEqual([right.x, right.y, right.w, right.d], [6, 5, 4, 4]);
  const left = resizePathFromSide(path, "middle-left", 2, 3, extent, false);
  assert.deepEqual([left.x, left.y, left.w, left.d], [4, 5, 4, 4]);
  const top = resizePathFromSide(path, "top-center", 2, .5, extent, false);
  assert.deepEqual([top.x, top.y, top.w, top.d], [5, 6, 2, 2]);
  const bottom = resizePathFromSide(path, "bottom-center", 2, .5, extent, false);
  assert.deepEqual([bottom.x, bottom.y, bottom.w, bottom.d], [5, 4, 2, 2]);
  assert.equal(resizePathFromSide(path, "bottom-right", 2, 3, extent, false), path);
});

test("rotated paths resize along the clicked screen side and stop at venue edges", () => {
  const rotated = { ...path, rotation: 90 };
  const right = resizePathFromSide(rotated, "top-center", 8, 1.5, extent, true);
  assert.deepEqual([right.x, right.y, right.w, right.d], [6, 5, 2, 6]);
  const down = resizePathFromSide(rotated, "middle-right", 2, 8, extent, true);
  assert.deepEqual([down.x, down.y, down.w, down.d], [5, 6, 4, 4]);
  const bounded = resizePathFromSide(path, "middle-right", 20, 3, extent, false);
  assert.deepEqual([bounded.x, bounded.y, bounded.w, bounded.d], [8, 5, 8, 4]);
});

test("draft Apply persists the exact generated geometry without changing the existing manual path or tables", () => {
  const venue: VenueData = {
    width: 40, depth: 30,
    objects: [
      { id: "G1", type: "gate", x: 0, y: 5, rotation: 90, w: 2, d: 0.2 },
      { id: "S1", type: "stage", x: 20, y: 4, rotation: 0, w: 7, d: 4 },
      { ...path, x: 36, y: 24 },
    ],
  };
  const params = { mode: "keep" as const, guestCount: 40, seatsPerTable: 10, bufferPercent: 0 };
  useEventStore.setState({ venue, history: [], future: [], draft: null });
  useEventStore.getState().generateDraft(params);
  const draft = useEventStore.getState().draft;
  assert.ok(draft?.aisles.length);
  const placed = draft.venue.objects;
  useEventStore.getState().applyDraft();
  let applied = useEventStore.getState().venue;
  assert.deepEqual(applied.objects.filter((obj) => !obj.auto), placed);
  const aisles = applied.objects.filter((obj) => obj.kind === "aisle");
  assert.deepEqual(aisles.map((obj) => obj.points), draft.aisles.map((a) => a.points));
  assert.deepEqual(buildVenueView(applied).objects.filter((obj) => obj.route).map((obj) => obj.route?.points),
    draft.aisles.map((a) => a.points?.map(({ x, y }) => [x, .012, y])));
  assert.ok(!detectOutOfBounds(applied).some((x) => x.id.startsWith("PT_")));
  assert.ok(!Array.from(detectOverlaps(applied.objects)).some((id) => id.startsWith("PT_")));

  useEventStore.getState().generateDraft(params);
  useEventStore.getState().applyDraft();
  applied = useEventStore.getState().venue;
  const ids = applied.objects.filter((obj) => obj.kind === "aisle").map((obj) => obj.id);
  assert.equal(ids.length, new Set(ids).size);
  assert.deepEqual(applied.objects.find((obj) => obj.id === "PT1"), venue.objects[2]);

  useEventStore.getState().generateDraft({ ...params, autoAisles: false });
  useEventStore.getState().applyDraft();
  applied = useEventStore.getState().venue;
  assert.ok(!applied.objects.some((obj) => obj.kind === "aisle"));
  assert.deepEqual(applied.objects.find((obj) => obj.id === "PT1"), venue.objects[2]);
});
