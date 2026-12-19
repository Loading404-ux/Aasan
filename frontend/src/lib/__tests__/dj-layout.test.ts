import assert from "node:assert/strict";
import { test } from "node:test";
import type { VenueData } from "../../types/venue";
import { useEventStore } from "../../store/useEventStore";
import { buildVenueView } from "../../components/three/venueData";
import { DJ_BOOTH_SIZE, DJ_DOES_NOT_FIT, findDjBooth, planVenueForSolver } from "../dj-layout";
import { generateMainAisles, isPointInAnyAisle } from "../table-layout";
import { precomputeVenueFeatures } from "../../engine/rules";
import { resizePathFromSide } from "../path-resize";
import { detectOverlaps, PALETTE_ITEMS } from "../venue-utils";

const legacy: VenueData = { width: 40, depth: 30, objects: [
  { id: "S1", type: "stage", label: "Ceremony", x: 5, y: 8, w: 4, d: 2, rotation: 0 },
  { id: "S2", type: "stage", label: "DJ / VJ stage", x: 5, y: 15, w: 3, d: 2, rotation: 0 },
  { id: "DF1", type: "dance_floor", x: 12, y: 7, w: 4, d: 3, rotation: 0 },
] };

test("one palette click creates two actual footprints, with fixed approved booth and independently resizable floor", () => {
  useEventStore.setState({ venue: legacy, history: [], future: [], selectedId: null });
  const options = PALETTE_ITEMS.filter((o) => o.type === "dance_floor" && !o.hidden);
  assert.deepEqual(options.map((item) => item.name), ["DJ + Dance Floor"]);
  useEventStore.getState().addVenueObject(options[0], 22, 19);
  let saved = useEventStore.getState().venue;
  let floor = saved.objects.find((o) => o.id === "DF2")!;
  const booth = findDjBooth(saved.objects, floor.id)!;
  assert.equal(useEventStore.getState().selectedId, floor.id);
  assert.equal(saved.objects.length, legacy.objects.length + 2);
  assert.deepEqual(saved.objects.slice(0, 3), legacy.objects);
  assert.deepEqual({ w: booth.w, d: booth.d }, DJ_BOOTH_SIZE);
  assert.equal(booth.label, "DJ / VJ stage");
  assert.ok(Math.abs(floor.y - floor.d! / 2 - (booth.y + booth.d! / 2)) < 1e-7);
  const [initialFloor, initialBooth] = buildVenueView(saved).objects.slice(-2);
  useEventStore.getState().updateVenueObject(resizePathFromSide(floor, "middle-right", 1.5, 1, saved, false));
  saved = useEventStore.getState().venue;
  floor = saved.objects.find((o) => o.id === floor.id)!;
  assert.equal(floor.d, 2.38);
  assert.equal(floor.w, 11.1);
  assert.deepEqual(findDjBooth(saved.objects, floor.id), booth);
  useEventStore.getState().updateVenueObject({ ...floor, d: 4.5 });
  saved = useEventStore.getState().venue;
  floor = saved.objects.find((o) => o.id === floor.id)!;
  assert.equal(floor.w, 11.1);
  assert.equal(floor.d, 4.5);
  assert.ok(Math.abs(floor.y - floor.d! / 2 - (booth.y + booth.d! / 2)) < 1e-7);
  const [resizedFloor, resizedBooth] = buildVenueView(saved).objects.slice(-2);
  assert.equal(resizedFloor.width, 11.1);
  assert.equal(resizedFloor.depth, 4.5);
  assert.notDeepEqual(resizedFloor, initialFloor);
  assert.deepEqual(resizedBooth, initialBooth);
  assert.equal(detectOverlaps(saved.objects).has(booth.id), false);

  // Even a rear resize cannot push the dance floor over the DJ deck.
  const towardsBooth = resizePathFromSide(floor, "top-center", 1, 1.8, saved, false);
  useEventStore.getState().updateVenueObject(towardsBooth);
  saved = useEventStore.getState().venue;
  assert.deepEqual(saved.objects.find((o) => o.id === floor.id), floor);
  assert.deepEqual(findDjBooth(saved.objects, floor.id), booth);
});

test("paired rotation, move, clone, undo, and export/import preserve stored links; legacy is unaffected", () => {
  useEventStore.setState({ venue: legacy, history: [], future: [], selectedId: null });
  const item = PALETTE_ITEMS.find((x) => x.withDjBooth)!;
  useEventStore.getState().addVenueObject(item, 26, 20);
  const floor = useEventStore.getState().venue.objects.find((o) => o.id === "DF2")!;
  useEventStore.getState().updateVenueObject({ ...floor, x: 27, y: 20, rotation: 45 });
  let saved = useEventStore.getState().venue;
  const originalBooth = findDjBooth(saved.objects, floor.id)!;
  assert.equal(originalBooth.rotation, 45);
  assert.equal(originalBooth.w, DJ_BOOTH_SIZE.w);
  assert.equal(originalBooth.d, DJ_BOOTH_SIZE.d);
  assert.equal(detectOverlaps(saved.objects).has(originalBooth.id), false);
  const original = saved.objects.find((o) => o.id === floor.id)!;

  useEventStore.getState().duplicateVenueObject(original);
  saved = useEventStore.getState().venue;
  const clone = saved.objects.find((o) => o.id === "DF3")!;
  const clonedBooth = findDjBooth(saved.objects, clone.id)!;
  assert.notEqual(clonedBooth.id, originalBooth.id);
  assert.equal(clonedBooth.djFloorId, clone.id);
  assert.equal(clonedBooth.rotation, clone.rotation);
  const json = JSON.parse(useEventStore.getState().exportEventJson());
  assert.equal(useEventStore.getState().importEventJson(json), true);
  assert.deepEqual(findDjBooth(useEventStore.getState().venue.objects, floor.id), originalBooth);
  useEventStore.getState().deleteVenueObject(clone.id);
  assert.equal(findDjBooth(useEventStore.getState().venue.objects, clone.id), undefined);
  assert.equal(useEventStore.getState().venue.objects.some((o) => o.id === clone.id), false);
  useEventStore.getState().undo();
  assert.deepEqual(findDjBooth(useEventStore.getState().venue.objects, clone.id), clonedBooth);
  useEventStore.getState().redo();
  assert.deepEqual(useEventStore.getState().venue.objects.slice(0, 3), legacy.objects);
  assert.deepEqual(findDjBooth(useEventStore.getState().venue.objects, floor.id), originalBooth);
});

test("draft apply and reflow leave both non-table geometry records in their exact locations", () => {
  useEventStore.setState({ venue: legacy, history: [], future: [], selectedId: null });
  const item = PALETTE_ITEMS.find((x) => x.withDjBooth)!;
  useEventStore.getState().addVenueObject(item, 31, 18);
  const added = useEventStore.getState().venue.objects.slice(-2);
  useEventStore.getState().generateDraft({ mode: "keep", guestCount: 40, seatsPerTable: 10, bufferPercent: 0 });
  useEventStore.getState().applyDraft();
  const generated = useEventStore.getState().venue;
  assert.ok(generated.objects.some((o) => o.type === "table" && o.source === "auto"));
  useEventStore.getState().reflowConflicts();
  const reflowed = useEventStore.getState().venue;
  for (const part of added) assert.deepEqual(reflowed.objects.find((o) => o.id === part.id), part);
});

test("nearer linked DJ stays a solid entertainment zone, not the gate route or VIP ceremony target", () => {
  const venue: VenueData = { width: 42, depth: 24, objects: [
    { id: "G1", type: "gate", x: 0, y: 12, w: 3, d: 0.2, rotation: 90 },
    { id: "DJ_DF2", type: "stage", label: "DJ / VJ stage", djFloorId: "DF2",
      x: 12, y: 6, ...DJ_BOOTH_SIZE, rotation: 0 },
    { id: "DF2", type: "dance_floor", x: 12, y: 8.38, w: 7.4, d: 2.38, rotation: 0 },
    { id: "S1", type: "stage", label: "Actual Mandap", x: 33, y: 4, w: 6, d: 3, rotation: 0 },
    { id: "T1", type: "table", x: 12, y: 11, r: 1.2, seats: 10, rotation: 0 },
  ] };
  const routes = generateMainAisles(venue);
  assert.equal(routes[0]?.id, "aisle_G1_S1");
  assert.ok(!routes.some((route) => route.id.includes("DJ_DF2")));
  assert.ok(!isPointInAnyAisle(12, 6, 0, routes));
  const solverVenue = planVenueForSolver(venue);
  const byType = precomputeVenueFeatures(solverVenue).T1.minDistByType;
  assert.equal(byType.stage, Math.hypot(21, 7));
  assert.equal(byType.dance_floor, Math.abs(11 - 8.38));
  assert.deepEqual(solverVenue.objects[1], { ...venue.objects[1], type: "dance_floor" });
  assert.deepEqual(solverVenue.objects.filter((o) => o.id !== "DJ_DF2"), venue.objects.filter((o) => o.id !== "DJ_DF2"));
  assert.equal(venue.objects[1].type, "stage"); // native render/save still get approved stage
  assert.equal(planVenueForSolver(legacy), legacy);
  const noMandap = { ...venue, objects: venue.objects.filter((o) => o.id !== "S1") };
  assert.equal(generateMainAisles(noMandap).length, 0);
  assert.equal(precomputeVenueFeatures(planVenueForSolver(noMandap)).T1.minDistByType.stage, undefined);
});

test("projected DJ booth still blocks the solver's wheelchair route as a physical footprint", () => {
  const venue: VenueData = { width: 16, depth: 6.4, objects: [
    { id: "G1", type: "gate", x: 0.5, y: 3.2, w: 2, d: 0.2, rotation: 90 },
    { id: "DJ_DF1", type: "stage", djFloorId: "DF1", x: 8, y: 3.2,
      ...DJ_BOOTH_SIZE, rotation: 90 },
    { id: "DF1", type: "dance_floor", x: 5, y: 1, w: 1, d: 1, rotation: 0 },
    { id: "T1", type: "table", x: 13, y: 3.2, r: 0.9, seats: 4, wheelchairSpots: 1, rotation: 0 },
  ] };
  assert.equal(precomputeVenueFeatures(planVenueForSolver(venue)).T1.wheelchairRouteClear, false);
  const open = { ...venue, objects: venue.objects.filter((o) => o.id !== "DJ_DF1") };
  assert.equal(precomputeVenueFeatures(planVenueForSolver(open)).T1.wheelchairRouteClear, true);
});

test("too-small venue or impossible rotation gives a visible notice without saving bad pose", () => {
  const item = PALETTE_ITEMS.find((x) => x.withDjBooth)!;
  const tiny: VenueData = { width: 5, depth: 5, objects: [] };
  useEventStore.setState({ venue: tiny, history: [], future: [], selectedId: null });
  useEventStore.getState().addVenueObject(item);
  assert.equal(useEventStore.getState().venue, tiny);
  assert.equal(useEventStore.getState().history.length, 0);
  assert.equal(useEventStore.getState().reflowNotice, DJ_DOES_NOT_FIT);

  useEventStore.setState({ venue: { width: 9, depth: 5.2, objects: [] }, history: [], future: [], selectedId: null });
  useEventStore.getState().addVenueObject(item);
  const prior = useEventStore.getState().venue;
  const floor = prior.objects[0];
  const saved = useEventStore.getState().updateVenueObject({ ...floor, rotation: 90 });
  assert.equal(saved, floor); // this is the pose Konva receives, not its rejected proposal
  assert.equal(useEventStore.getState().venue, prior);
  assert.equal(useEventStore.getState().reflowNotice, DJ_DOES_NOT_FIT);
});
