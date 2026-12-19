import type {
  EngineAvoidPair,
  EnginePin,
  EngineVenue,
  HardViolation,
  RulePack,
  SolvePlan,
} from "./models.ts";
import { childSpacingTargetLabel, violatesChildSpacing } from "./children-spacing.ts";
import { mergeRulePack, precomputeVenueFeatures } from "./rules.ts";

export interface VerifyResult {
  valid: boolean;
  violations: HardViolation[];
}

export function verifyPlan(params: {
  venue: EngineVenue;
  plan: SolvePlan;
  avoidPairs?: EngineAvoidPair[];
  pins?: EnginePin[];
  rulePack?: Partial<RulePack>;
}): VerifyResult {
  const { venue, plan, avoidPairs = [], pins = [] } = params;
  const rules = mergeRulePack(params.rulePack);
  const features = precomputeVenueFeatures(venue, rules.childSpacing);
  const violations: HardViolation[] = [];

  const groupMap = new Map(plan.groups.map((g) => [g.groupId, g]));
  const tableOccupancy = new Map<string, number>();
  const tableWheelchair = new Map<string, number>();
  const tableHouseholds = new Map<string, Set<string>>();
  const tableGuests = new Map<string, Set<string>>();

  // 1. Check every group is assigned to a valid table inside venue
  for (const g of plan.groups) {
    const tableId = plan.assignments[g.groupId];
    const feat = tableId ? features[tableId] : undefined;
    if (!tableId || !feat || !feat.insideVenue) {
      violations.push({
        rule: "missing_table",
        message: `Group ${g.groupId} (${g.householdId}) is not assigned to a valid table inside the venue.`,
        groupId: g.groupId,
        tableId,
      });
      continue;
    }

    if (g.hasChild && rules.childSpacing && violatesChildSpacing(rules.childSpacing, feat)) {
      violations.push({
        rule: "child_spacing",
        message: `Children in group ${g.groupId} need at least ${rules.childSpacing.minMeters} m from ${childSpacingTargetLabel(rules.childSpacing.target)}; ${tableId} has ${feat.childSpacingClearanceM?.toFixed(2)} m.`,
        groupId: g.groupId,
        tableId,
      });
    }

    tableOccupancy.set(tableId, (tableOccupancy.get(tableId) ?? 0) + g.members.length);
    tableWheelchair.set(tableId, (tableWheelchair.get(tableId) ?? 0) + g.wheelchairCount);

    const hhSet = tableHouseholds.get(tableId) ?? new Set<string>();
    hhSet.add(g.householdId);
    tableHouseholds.set(tableId, hhSet);

    const gSet = tableGuests.get(tableId) ?? new Set<string>();
    for (const m of g.members) {
      gSet.add(m.id);
    }
    tableGuests.set(tableId, gSet);

    // Child must be with at least one adult in a split group
    if (g.hasChild && !g.members.some((m) => m.ageGroup === "adult" || m.ageGroup === "senior")) {
      violations.push({
        rule: "child_with_adult",
        message: `Group ${g.groupId} (${g.householdId}) places a child without an adult.`,
        groupId: g.groupId,
        tableId,
      });
    }
  }

  // 2. Capacity & Wheelchair
  for (const [tableId, feat] of Object.entries(features)) {
    if (!feat.insideVenue) continue;
    const usedSeats = tableOccupancy.get(tableId) ?? 0;
    const usedWc = tableWheelchair.get(tableId) ?? 0;

    if (rules.hard.capacity && usedSeats > feat.seats) {
      violations.push({
        rule: "capacity",
        message: `Table ${tableId} has ${usedSeats} guests for ${feat.seats} seats.`,
        tableId,
      });
    }

    if (rules.hard.wheelchair && usedWc > 0) {
      if (usedWc > feat.wheelchairSpots) {
        violations.push({
          rule: "wheelchair",
          message: `Table ${tableId} has ${usedWc} wheelchair guests but only ${feat.wheelchairSpots} spots.`,
          tableId,
        });
      }
      if (!feat.wheelchairRouteClear) {
        violations.push({
          rule: "wheelchair",
          message: `Table ${tableId} does not have a clear 0.9 m wheelchair route.`,
          tableId,
        });
      }
    }
  }

  // 3. Hard avoid pairs
  if (rules.hard.avoidPair) {
    for (const pair of avoidPairs) {
      if (pair.level !== "hard") continue;
      for (const [tableId, hhSet] of tableHouseholds.entries()) {
        const gSet = tableGuests.get(tableId) ?? new Set<string>();
        const hasA = hhSet.has(pair.a) || gSet.has(pair.a);
        const hasB = hhSet.has(pair.b) || gSet.has(pair.b);
        if (hasA && hasB) {
          violations.push({
            rule: "avoid_pair",
            message: `Hard avoid pair (${pair.a}, ${pair.b}) shares table ${tableId}.`,
            tableId,
          });
        }
      }
    }
  }

  // 4. Locked pins
  if (rules.hard.lockedPin) {
    for (const pin of pins) {
      for (const g of plan.groups) {
        const matches =
          g.householdId === pin.targetId || g.members.some((m) => m.id === pin.targetId);
        if (matches && plan.assignments[g.groupId] !== pin.tableId) {
          violations.push({
            rule: "locked_pin",
            message: `Pinned target ${pin.targetId} is at ${plan.assignments[g.groupId]} instead of ${pin.tableId}.`,
            groupId: g.groupId,
            tableId: plan.assignments[g.groupId],
          });
        }
      }
    }
  }

  // Keep reference to groupMap to avoid unused warning if needed
  void groupMap;

  return {
    valid: violations.length === 0,
    violations,
  };
}
