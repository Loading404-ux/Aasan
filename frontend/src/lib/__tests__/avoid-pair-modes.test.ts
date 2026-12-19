import assert from "node:assert/strict";
import { test } from "node:test";
import { replanSeating, solveSeating } from "../../engine/solver.ts";
import { verifyPlan } from "../../engine/verify.ts";
import { DEFAULT_RULE_PACK } from "../../engine/rules.ts";
import { buildHouseholdsFromGuests, type EngineGuest, type EngineVenue } from "../../engine/models.ts";
import type { GuestRow } from "../../types/guest.ts";
import { listAvoidPairModes, updateAvoidPairMode } from "../avoid-pair-modes.ts";

const guest = (line: number, household_id: string, avoid_with = "", avoid_level = ""): GuestRow => ({
  line, household_id, avoid_with, avoid_level,
  name: household_id, age: 20, age_group: "adult", side: "bride", relation: "friend",
  friend_group: "", needs: "none", diet: "veg", rsvp_at: "",
});

function toEngine(rows: GuestRow[]): EngineGuest[] {
  return rows.map((row, i) => ({
    id: `g_${row.line}_${i}`, householdId: row.household_id, name: row.name,
    age: row.age, ageGroup: "adult", side: row.side, relation: row.relation,
    needs: [], diet: "veg", avoidWith: row.avoid_with ? [row.avoid_with] : [],
    avoidLevel: row.avoid_level as EngineGuest["avoidLevel"],
  }));
}

test("group reciprocal declarations and change only this pair", () => {
  const rows = [guest(1, "B", "A", "soft"), guest(2, "A", "B", "hard"), guest(3, "A", "C", "hard"), guest(4, "D")];
  rows[0].avoid_level_defaulted = true;
  const [pair] = listAvoidPairModes(rows);
  assert.deepEqual([pair.a, pair.b, pair.level], ["A", "B", "mixed"]);
  const { guests, updatedLines } = updateAvoidPairMode(rows, pair.key, "soft");
  assert.deepEqual([...updatedLines], [1, 2]);
  assert.deepEqual(guests.map((g) => g.avoid_level), ["soft", "soft", "hard", ""]);
  assert.equal(guests[0].avoid_level_defaulted, false);
  assert.equal(guests[2], rows[2]);
  assert.equal(rows[1].avoid_level, "hard");
  assert.equal(listAvoidPairModes(guests)[0].level, "soft");
});

test("solver and verifier enforce the saved pair mode without changing engine rules", () => {
  const rows = [guest(1, "A", "B", "hard"), guest(2, "B")];
  const [pair] = listAvoidPairModes(rows);
  const soft = updateAvoidPairMode(rows, pair.key, "soft").guests;
  const hard = updateAvoidPairMode(soft, pair.key, "hard").guests;
  const venue: EngineVenue = {
    width: 12, depth: 12,
    objects: [{ id: "T1", type: "table", x: 6, y: 6, r: 1, seats: 4 }],
  };
  const hardGuests = toEngine(hard);
  const softGuests = toEngine(soft);
  const result = solveSeating({ venue, guests: softGuests, seed: 42, timeBudgetMs: 500 });
  assert.ok(result.ok && result.plan);
  assert.equal(solveSeating({ venue, guests: hardGuests, seed: 42, timeBudgetMs: 500 }).ok, false);
  assert.equal(verifyPlan({ venue, plan: result.plan, avoidPairs: buildHouseholdsFromGuests(softGuests).avoidPairs }).valid, true);
  const verification = verifyPlan({ venue, plan: result.plan, avoidPairs: buildHouseholdsFromGuests(hardGuests).avoidPairs });
  assert.equal(verification.valid, false);
  assert.ok(verification.violations.some((item) => item.rule === "avoid_pair"));
  assert.equal(replanSeating({ venue, guests: softGuests, currentPlan: result.plan, timeBudgetMs: 500 }).ok, true);
  assert.equal(replanSeating({ venue, guests: hardGuests, currentPlan: result.plan, timeBudgetMs: 500 }).ok, false);
});


test("changing avoid mode does not disable hard-avoid, pins, capacity, or the saved weights", () => {
  const rows = [guest(1, "A", "B", "hard"), guest(2, "B")];
  const [pair] = listAvoidPairModes(rows);
  const softGuests = toEngine(updateAvoidPairMode(rows, pair.key, "soft").guests);
  const snapshot = structuredClone(DEFAULT_RULE_PACK);
  const venue: EngineVenue = {
    width: 12, depth: 12,
    objects: [
      { id: "T1", type: "table", x: 3, y: 3, r: 1, seats: 1 },
      { id: "T2", type: "table", x: 8, y: 8, r: 1, seats: 1 },
    ],
  };
  const pins = [{ targetId: "A", tableId: "T2" }];
  const result = solveSeating({ venue, guests: softGuests, pins, rulePack: DEFAULT_RULE_PACK, timeBudgetMs: 500 });
  assert.ok(result.ok && result.plan);
  assert.ok(verifyPlan({ venue, plan: result.plan, pins, rulePack: DEFAULT_RULE_PACK }).valid);
  const groupA = result.plan.groups.find(({ householdId }) => householdId === "A");
  const groupB = result.plan.groups.find(({ householdId }) => householdId === "B");
  assert.ok(groupA && groupB);
  assert.equal(result.plan.assignments[groupA.groupId], "T2");
  assert.equal(result.plan.assignments[groupB.groupId], "T1");
  assert.deepEqual(DEFAULT_RULE_PACK, snapshot);
  assert.equal(DEFAULT_RULE_PACK.hard.avoidPair, true);
  assert.equal(DEFAULT_RULE_PACK.hard.lockedPin, true);
  assert.equal(DEFAULT_RULE_PACK.hard.capacity, true);
});
