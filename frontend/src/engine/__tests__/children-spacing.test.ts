import assert from "node:assert/strict";
import { test } from "node:test";
import type { ChildSpacingRule, EngineGuest, EngineVenue, EngineVenueObject } from "../models.ts";
import { childSpacingClearance, InvalidChildSpacingError, parseChildSpacing } from "../children-spacing.ts";
import { DEFAULT_RULE_PACK } from "../rules.ts";
import { replanSeating, solveSeating } from "../solver.ts";
import { verifyPlan } from "../verify.ts";

const gate: EngineVenueObject = { id: "G1", type: "gate", x: 0, y: 5, w: 0.4, d: 2 };
const near: EngineVenueObject = { id: "TNear", type: "table", x: 2, y: 5, r: 1, seats: 4 };
const boundary: EngineVenueObject = { ...near, id: "TBoundary", x: 3.7 };
const far: EngineVenueObject = { ...near, id: "TFar", x: 7 };
const child: EngineGuest = {
  id: "child", householdId: "family", name: "Synthetic child", ageGroup: "child",
  side: "bride", relation: "family", needs: [], diet: "veg",
};
const adult: EngineGuest = { ...child, id: "adult", name: "Synthetic adult", ageGroup: "adult" };
const guests = [child, adult];
const venue = (...objects: EngineVenueObject[]): EngineVenue => ({ width: 16, depth: 14, objects });
const hard: ChildSpacingRule = { target: "gate", mode: "hard", minMeters: 2, seatPaddingM: 0.5 };
const soft = { ...hard, mode: "soft" as const };

test("edge distance includes nominal chairs and rotated rectangular openings", () => {
  assert.ok(Math.abs(childSpacingClearance(boundary, [gate], 0.5)! - 2) < 1e-9);
  const rect: EngineVenueObject = { ...near, x: 4, r: undefined, w: 4, d: 1, rotation: 90 };
  assert.ok(Math.abs(childSpacingClearance(rect, [gate], 0.5)! - 2.8) < 1e-9);
  const rotated = { ...gate, w: 2, d: 0.4, rotation: 90 };
  assert.ok(Math.abs(childSpacingClearance(rect, [rotated], 0.5)! - 2.8) < 1e-9);
  assert.equal(childSpacingClearance(near, [], 0.5), undefined);
  assert.throws(() => parseChildSpacing({ ...hard, minMeters: 0 }), InvalidChildSpacingError);
});

test("Hard applies to a mixed family, allows equality and honors the selected opening type", () => {
  const result = solveSeating({ venue: venue(gate, near, boundary), guests, rulePack: { childSpacing: hard } });
  assert.ok(result.ok && result.plan);
  const group = result.plan.groups.find((item) => item.hasChild);
  assert.equal(group?.members.length, 2);
  assert.equal(group && result.plan.assignments[group.groupId], boundary.id);
  assert.ok(verifyPlan({ venue: venue(gate, near, boundary), plan: result.plan, rulePack: { childSpacing: hard } }).valid);
  const openSideHard = { ...hard, target: "open_side" as const };
  assert.ok(solveSeating({ venue: venue(gate, near), guests, rulePack: { childSpacing: openSideHard } }).ok);
  const openSide = { ...gate, id: "O1", type: "open_side" as const };
  assert.equal(solveSeating({ venue: venue(openSide, near), guests, rulePack: { childSpacing: openSideHard } }).ok, false);
});

test("Soft permits tight seating; Hard solve and replan do not relax it or move protected pins", () => {
  const setup = venue(gate, near, far);
  const pins = [{ targetId: "family", tableId: near.id }];
  const ordinary = solveSeating({ venue: setup, guests, pins });
  const preferred = solveSeating({ venue: setup, guests, pins, rulePack: { childSpacing: soft } });
  assert.ok(ordinary.ok && ordinary.plan);
  assert.ok(preferred.ok && preferred.plan);
  const unpinnedSoft = solveSeating({ venue: setup, guests, rulePack: { childSpacing: soft } });
  assert.ok(unpinnedSoft.ok && unpinnedSoft.plan);
  assert.equal(Object.values(unpinnedSoft.plan.assignments)[0], far.id);
  const constrained = solveSeating({ venue: setup, guests, pins, rulePack: { childSpacing: hard } });
  assert.equal(constrained.brokenRule, "child_spacing");
  assert.match(constrained.message, /At least 1 child cannot/);
  const check = verifyPlan({ venue: setup, plan: ordinary.plan, pins, rulePack: { childSpacing: hard } });
  assert.equal(check.valid, false);
  assert.equal(check.violations[0]?.rule, "child_spacing");
  const unpinned = replanSeating({ venue: setup, guests, currentPlan: ordinary.plan, rulePack: { childSpacing: hard } });
  assert.ok(unpinned.ok && unpinned.plan);
  assert.equal(Object.values(unpinned.plan.assignments)[0], far.id);
  assert.equal(replanSeating({ venue: setup, guests, pins, currentPlan: ordinary.plan, rulePack: { childSpacing: hard } }).ok, false);
  assert.equal(DEFAULT_RULE_PACK.childSpacing, undefined);
});

test("no matching opening leaves old results unchanged; report impossible child count without guessing", () => {
  const first = solveSeating({ venue: venue(near), guests });
  const second = solveSeating({ venue: venue(near), guests, rulePack: { childSpacing: hard } });
  assert.ok(first.ok && first.plan);
  assert.ok(second.ok && second.plan);
  assert.deepEqual(first.plan.assignments, second.plan.assignments);
  assert.deepEqual(first.plan.tableFeatures, second.plan.tableFeatures);
  const several = [...guests, { ...child, id: "child2" }];
  const denied = solveSeating({ venue: venue(gate, near), guests: several, rulePack: { childSpacing: hard } });
  assert.match(denied.message, /At least 2 children cannot/);
  assert.equal(denied.brokenRule, "child_spacing");
});
