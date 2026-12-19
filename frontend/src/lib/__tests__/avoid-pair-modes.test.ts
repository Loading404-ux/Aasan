import assert from "node:assert/strict";
import { test } from "node:test";
import { replanSeating, solveSeating } from "../../engine/solver.ts";
import { verifyPlan } from "../../engine/verify.ts";
import { DEFAULT_RULE_PACK } from "../../engine/rules.ts";
import { buildHouseholdsFromGuests, type EngineGuest, type EngineVenue } from "../../engine/models.ts";
import type { GuestRow } from "../../types/guest.ts";
import { createAvoidTargetResolver, InvalidAvoidTargetError, listAvoidPairModes, requireAvoidTargetForSolver, updateAvoidPairMode } from "../avoid-pair-modes.ts";

const guest = (line: number, household_id: string, avoid_with = "", avoid_level = ""): GuestRow => ({
  line, household_id, avoid_with, avoid_level,
  name: household_id, age: 20, age_group: "adult", side: "bride", relation: "friend",
  friend_group: "", needs: "none", diet: "veg", rsvp_at: "",
});

function toEngine(rows: GuestRow[]): EngineGuest[] {
  const resolve = createAvoidTargetResolver(rows);
  return rows.map((row, i) => ({
    id: `g_${row.line}_${i}`, householdId: row.household_id, name: row.name,
    age: row.age, ageGroup: "adult", side: row.side, relation: row.relation,
    needs: [], diet: "veg", avoidWith: requireAvoidTargetForSolver(row, resolve(row)),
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


test("name, ID casing and reciprocal aliases share one solver-enforced pair", () => {
  const a = { ...guest(1, "Family-A", "sYnThEtIc BeA", "hard"), name: "Synthetic Ada" };
  const b = { ...guest(2, "Family-B", "fAMILY-a", "soft"), name: "Synthetic Bea" };
  const rows = [a, b, guest(3, "UNRELATED")];
  const resolve = createAvoidTargetResolver(rows);
  assert.deepEqual(requireAvoidTargetForSolver(a, resolve(a)), ["Family-B"]);
  assert.deepEqual(requireAvoidTargetForSolver(b, resolve(b)), ["Family-A"]);
  const [pair, ...others] = listAvoidPairModes(rows);
  assert.equal(pair.level, "mixed");
  assert.equal(others.length, 0);
  const softened = updateAvoidPairMode(rows, pair.key, "soft");
  assert.deepEqual(buildHouseholdsFromGuests(toEngine(softened.guests)).avoidPairs, [
    { a: "Family-A", b: "Family-B", level: "soft" },
  ]);
  assert.equal(softened.guests[0].avoid_with, a.avoid_with);
});

test("exact household ID wins over aliases; missing, ambiguous and self-targets fail closed", () => {
  const exact = guest(1, "H7", "Family-B", "hard");
  const shadow = { ...guest(2, "Family-C"), name: "Family-B" };
  const trueHousehold = guest(3, "Family-B");
  const collision = guest(4, "FAMILY-B");
  const repeatedName1 = { ...guest(5, "H5"), name: "Same name" };
  const repeatedName2 = { ...guest(6, "H6"), name: "same name" };
  const self = { ...guest(7, "SELF", "Alias", "hard"), name: "Member" };
  const selfMember = { ...guest(8, "SELF"), name: "Alias" };
  const rows = [exact, shadow, trueHousehold, collision, repeatedName1, repeatedName2, self, selfMember];
  const resolve = createAvoidTargetResolver(rows);
  assert.deepEqual(requireAvoidTargetForSolver(exact, resolve(exact)), ["Family-B"]);
  for (const bad of [{ ...exact, avoid_with: "family-b" }, { ...exact, avoid_with: "Same Name" },
    { ...exact, avoid_with: "no match" }, self]) {
    assert.throws(() => requireAvoidTargetForSolver(bad, resolve(bad)), InvalidAvoidTargetError);
  }
});
