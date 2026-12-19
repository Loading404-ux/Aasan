import {
  analyzeVenueBuffets,
  computeHouseholdDietProfile,
  scoreTableDiet,
} from "./diet.ts";
import type { BuffetAnalysis, HouseholdDietProfile } from "./diet.ts";
import { buildHouseholdsFromGuests } from "./models.ts";
import type {
  EngineAvoidPair,
  EngineGuest,
  EngineHousehold,
  EnginePin,
  EngineVenue,
  EngineVenueObject,
  HouseholdExplanation,
  HouseholdGroup,
  ReplanChange,
  ReplanInput,
  ReplanResult,
  RulePack,
  SolveInput,
  SolvePlan,
  SolveResult,
  TableFeatures,
  TierRule,
  UnmetPreference,
} from "./models.ts";
import { DEFAULT_TIER_RULES, mergeRulePack, precomputeVenueFeatures } from "./rules.ts";
import { childSpacingTargetLabel, violatesChildSpacing } from "./children-spacing.ts";
import { verifyPlan } from "./verify.ts";

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function buildGroups(
  households: EngineHousehold[],
  pins: EnginePin[],
  maxTableSeats: number
): HouseholdGroup[] {
  const pinMap = new Map<string, string>();
  for (const p of pins) {
    pinMap.set(p.targetId, p.tableId);
  }

  const groups: HouseholdGroup[] = [];

  for (const hh of households) {
    const hhPin = pinMap.get(hh.id) ?? null;
    const chunks: EngineGuest[][] = [];

    if (hh.members.length <= maxTableSeats || maxTableSeats <= 0) {
      chunks.push(hh.members);
    } else {
      // Split large household, keeping every child with at least one adult/senior
      const adults = hh.members.filter((m) => m.ageGroup !== "child");
      const children = hh.members.filter((m) => m.ageGroup === "child");
      const numChunks = Math.ceil(hh.members.length / maxTableSeats);
      for (let i = 0; i < numChunks; i++) chunks.push([]);

      // Distribute adults round-robin first
      adults.forEach((a, idx) => {
        chunks[idx % numChunks].push(a);
      });

      // Place children into chunks that already have an adult and spare capacity
      for (const ch of children) {
        let placed = false;
        for (const chunk of chunks) {
          if (chunk.length < maxTableSeats && chunk.some((m) => m.ageGroup !== "child")) {
            chunk.push(ch);
            placed = true;
            break;
          }
        }
        if (!placed) {
          chunks[0].push(ch);
        }
      }
    }

    chunks.forEach((members, idx) => {
      if (members.length === 0) return;
      const groupId = chunks.length === 1 ? hh.id : `${hh.id}#${idx + 1}`;
      const memberPin = members.map((m) => pinMap.get(m.id)).find(Boolean) ?? null;
      const wheelchairCount = members.filter((m) => m.needs.includes("wheelchair")).length;
      const hasLowMobility = members.some((m) => m.needs.includes("low_mobility"));
      const hasSenior = members.some((m) => m.ageGroup === "senior");
      const hasVip = members.some((m) => m.relation === "vip");
      const hasChild = members.some((m) => m.ageGroup === "child");
      const friendGroup = members.map((m) => m.friendGroup ?? "").find(Boolean) ?? "";
      const tags = Array.from(new Set(members.flatMap((m) => m.tags ?? [])));
      const maxAge = Math.max(0, ...members.map((m) => m.age ?? (hasSenior ? 65 : 30)));

      groups.push({
        groupId,
        householdId: hh.id,
        side: hh.side,
        rsvpAt: hh.rsvpAt,
        members,
        hasWheelchair: wheelchairCount > 0,
        wheelchairCount,
        hasLowMobility,
        hasSenior,
        hasVip,
        hasChild,
        friendGroup,
        pinnedTableId: memberPin ?? hhPin,
        tags,
        maxAge,
      });
    });
  }

  return groups;
}

function classifyGroupTier(g: HouseholdGroup, rules: RulePack): TierRule {
  const tiers = rules.tiers ?? DEFAULT_TIER_RULES;
  const byTier = (n: number) => tiers.find((t) => t.tier === n) ?? DEFAULT_TIER_RULES[n - 1];
  const isClose = g.members.some(
    (m) =>
      m.relation === "vip" ||
      m.relation === "close_family" ||
      m.relation === "immediate_family" ||
      m.closeness === "vip" ||
      m.closeness === "close"
  );
  if (isClose) return byTier(1);
  if (g.hasWheelchair || g.hasLowMobility || g.hasSenior) return byTier(2);
  if (g.members.some((m) => m.relation === "family")) return byTier(3);
  if (g.friendGroup || g.members.some((m) => m.relation === "friend")) return byTier(4);
  return byTier(5);
}

function getPlacementTier(g: HouseholdGroup, hardAvoidTargets: Set<string>): number {
  if (g.pinnedTableId) return 1;
  if (g.hasWheelchair) return 2;
  if (
    hardAvoidTargets.has(g.householdId) ||
    g.members.some((m) => hardAvoidTargets.has(m.id))
  ) {
    return 3;
  }
  if (g.hasLowMobility) return 4;
  if (g.hasSenior) return 5;
  if (g.hasVip) return 6;
  if (g.members.length >= 4) return 7;
  if (g.friendGroup) return 8;
  return 9;
}

function sortGroups(groups: HouseholdGroup[], avoidPairs: EngineAvoidPair[]): HouseholdGroup[] {
  const hardAvoidTargets = new Set<string>();
  for (const p of avoidPairs) {
    if (p.level === "hard") {
      hardAvoidTargets.add(p.a);
      hardAvoidTargets.add(p.b);
    }
  }

  return [...groups].sort((a, b) => {
    const tierDiff = getPlacementTier(a, hardAvoidTargets) - getPlacementTier(b, hardAvoidTargets);
    if (tierDiff !== 0) return tierDiff;
    const mobA = a.hasWheelchair || a.hasLowMobility ? 1 : 0;
    const mobB = b.hasWheelchair || b.hasLowMobility ? 1 : 0;
    if (mobB !== mobA) return mobB - mobA;
    if (b.maxAge !== a.maxAge) return b.maxAge - a.maxAge;
    if (b.members.length !== a.members.length) return b.members.length - a.members.length;
    if ((a.rsvpAt ?? "") !== (b.rsvpAt ?? "")) return (a.rsvpAt ?? "").localeCompare(b.rsvpAt ?? "");
    return a.groupId.localeCompare(b.groupId);
  });
}

function canPlaceGroup(
  g: HouseholdGroup,
  tableId: string,
  tableGroups: Map<string, HouseholdGroup[]>,
  features: Record<string, TableFeatures>,
  avoidPairs: EngineAvoidPair[],
  rules: RulePack
): boolean {
  const feat = features[tableId];
  if (!feat || !feat.insideVenue) return false;
  if (g.hasChild && violatesChildSpacing(rules.childSpacing, feat)) return false;

  if (rules.hard.lockedPin && g.pinnedTableId && g.pinnedTableId !== tableId) {
    return false;
  }

  const existing = tableGroups.get(tableId) ?? [];
  const usedSeats = existing.reduce((sum, x) => sum + x.members.length, 0);
  if (rules.hard.capacity && usedSeats + g.members.length > feat.seats) {
    return false;
  }

  const usedWc = existing.reduce((sum, x) => sum + x.wheelchairCount, 0);
  if (rules.hard.wheelchair && g.wheelchairCount > 0) {
    if (usedWc + g.wheelchairCount > feat.wheelchairSpots) return false;
    if (!feat.wheelchairRouteClear) return false;
  }

  if (rules.hard.avoidPair) {
    const existingHh = new Set(existing.map((x) => x.householdId));
    const existingGuests = new Set(existing.flatMap((x) => x.members.map((m) => m.id)));
    const newGuests = new Set(g.members.map((m) => m.id));

    for (const p of avoidPairs) {
      if (p.level !== "hard") continue;
      const aInNew = g.householdId === p.a || newGuests.has(p.a);
      const bInNew = g.householdId === p.b || newGuests.has(p.b);
      if (aInNew && bInNew) return false;

      const aInExisting = existingHh.has(p.a) || existingGuests.has(p.a);
      const bInExisting = existingHh.has(p.b) || existingGuests.has(p.b);
      if ((aInNew && bInExisting) || (bInNew && aInExisting)) return false;
    }
  }

  return true;
}

function scoreGroupAtTable(params: {
  group: HouseholdGroup;
  table: EngineVenueObject;
  feat: TableFeatures;
  tableGroups: Map<string, HouseholdGroup[]>;
  assignments: Record<string, string>;
  allGroups: HouseholdGroup[];
  tableMap: Map<string, EngineVenueObject>;
  venue: EngineVenue;
  rules: RulePack;
  dietProfile: HouseholdDietProfile;
  buffetAnalysis: BuffetAnalysis;
  avoidPairs: EngineAvoidPair[];
  previousTableId?: string | null;
}): number {
  const {
    group,
    table,
    feat,
    tableGroups,
    assignments,
    allGroups,
    tableMap,
    venue,
    rules,
    dietProfile,
    buffetAnalysis,
    avoidPairs,
    previousTableId,
  } = params;

  const maxDist = Math.max(1, Math.hypot(venue.width, venue.depth));
  let score = 0;

  // 1. Elder / mobility warmth
  if (group.hasSenior || group.hasLowMobility) {
    score += rules.soft.elderWarmth * feat.warmth;
  }

  // 2. VIP near stage
  if (group.hasVip && feat.minDistByType.stage !== undefined) {
    score += rules.soft.vipStage * clamp01(1 - feat.minDistByType.stage / maxDist);
  }

  // 3. Speaker noise penalty (seniors: weight 5, children: weight 2, everyone else: weight 1)
  if (feat.minDistByType.speaker !== undefined) {
    const nearSpeaker = clamp01(1 - feat.minDistByType.speaker / 12);
    const allW = rules.soft.speakerNoiseAll ?? 0.33;
    if (group.hasSenior) {
      score -= rules.soft.speakerNoise * nearSpeaker;
    } else if (group.hasChild) {
      score -= Math.max(allW * 2, rules.soft.speakerNoise * 0.4) * nearSpeaker;
    } else {
      score -= allW * nearSpeaker;
    }
  }

  if (group.hasChild && rules.childSpacing?.mode === "soft" && feat.childSpacingClearanceM !== undefined) {
    score += clamp01(feat.childSpacingClearanceM / rules.childSpacing.minMeters);
  }

  // 4. Children away from bar
  if (group.hasChild && feat.minDistByType.bar !== undefined) {
    const farBar = clamp01(feat.minDistByType.bar / (maxDist * 0.5));
    score += rules.soft.childrenFromBar * farBar;
  }

  // 5. Same side / friend group / cluster compactness across tables (normalised 0..1)
  const existing = tableGroups.get(table.id) ?? [];
  let coSeatSum = 0;
  let coSeatCount = 0;
  for (const other of existing) {
    if (other.groupId === group.groupId) continue;
    coSeatCount++;
    let match = 0;
    if (other.side === group.side) match += 0.4;
    if (group.friendGroup && other.friendGroup === group.friendGroup) match += 0.6;
    coSeatSum += match;
  }
  if (coSeatCount > 0) {
    score += rules.soft.sameSideAge * clamp01(coSeatSum / coSeatCount);
  }

  // 5b. Baseline tier spatial preference so no household is indifferent
  const tierRule = classifyGroupTier(group, rules);
  if (tierRule.targetType && feat.minDistByType[tierRule.targetType] !== undefined) {
    const td = feat.minDistByType[tierRule.targetType]!;
    score += 0.45 * tierRule.weight * clamp01(1 - td / maxDist);
  }
  if (feat.zone && tierRule.preferredZones.includes(feat.zone)) {
    score += 0.25 * tierRule.weight;
  }
  if (rules.sideLayout === "split_left_right" && feat.sideCoord !== undefined && group.side !== "both") {
    const wantsLeft = group.side === "bride";
    const onRightHalf = feat.sideCoord >= 0;
    if ((wantsLeft && !onRightHalf) || (!wantsLeft && onRightHalf)) {
      score += 0.4;
    }
  }

  const compactnessW = rules.soft.clusterCompactness ?? 0.67;
  if (compactnessW > 0) {
    let distSum = 0;
    let distCount = 0;
    for (const other of allGroups) {
      if (other.groupId === group.groupId) continue;
      const sameSide = other.side === group.side && group.side !== "both";
      const sameFg = Boolean(group.friendGroup && other.friendGroup === group.friendGroup);
      if (!sameSide && !sameFg) continue;
      const otherTid = assignments[other.groupId];
      const otherTable = otherTid ? tableMap.get(otherTid) : undefined;
      if (otherTable) {
        distSum += Math.hypot(table.x - otherTable.x, table.y - otherTable.y);
        distCount++;
      }
    }
    if (distCount > 0) {
      const avgDist = distSum / distCount;
      score += compactnessW * clamp01(1 - avgDist / maxDist);
    }
  }

  // Split household adjacent tables bonus
  for (const other of allGroups) {
    if (other.householdId !== group.householdId || other.groupId === group.groupId) continue;
    const otherTid = assignments[other.groupId];
    const otherTable = otherTid ? tableMap.get(otherTid) : undefined;
    if (otherTable) {
      const d = Math.hypot(table.x - otherTable.x, table.y - otherTable.y);
      score += rules.soft.householdTogether * clamp01(1 - d / 15);
    }
  }

  // 6. Avoid pair distance (hard & soft)
  for (const p of avoidPairs) {
    const isA = p.a === group.householdId || group.members.some((m) => m.id === p.a);
    const isB = p.b === group.householdId || group.members.some((m) => m.id === p.b);
    if (!isA && !isB) continue;
    const otherTarget = isA ? p.b : p.a;
    for (const other of allGroups) {
      if (other.householdId === otherTarget || other.members.some((m) => m.id === otherTarget)) {
        const otherTid = assignments[other.groupId];
        const otherTable = otherTid ? tableMap.get(otherTid) : undefined;
        if (otherTable) {
          const d = Math.hypot(table.x - otherTable.x, table.y - otherTable.y);
          score += rules.soft.avoidDistance * clamp01(d / maxDist);
        }
      }
    }
  }

  // 7. Diet proximity & Jain far from nonveg/bar
  const dietScore = scoreTableDiet(table, dietProfile, buffetAnalysis, venue);
  score += rules.soft.dietProximity * dietScore.proximityScore;
  score += rules.soft.jainFarNonveg * dietScore.jainAwayScore;

  // 8. Data-driven tagRules
  for (const tr of rules.tagRules) {
    const hasTag = group.tags.includes(tr.tag) || group.members.some((m) => m.relation === tr.tag);
    if (!hasTag) continue;
    const d = feat.minDistByType[tr.targetType];
    if (d === undefined) continue;
    const norm = clamp01(d / maxDist);
    score += tr.weight * (tr.prefer === "near" ? 1 - norm : norm);
  }

  // 9. Replan move cost
  if (previousTableId && previousTableId !== table.id) {
    score -= rules.soft.moveCost;
  }

  return score;
}

function scoreFullPlan(params: {
  groups: HouseholdGroup[];
  assignments: Record<string, string>;
  tableGroups: Map<string, HouseholdGroup[]>;
  features: Record<string, TableFeatures>;
  tableMap: Map<string, EngineVenueObject>;
  venue: EngineVenue;
  rules: RulePack;
  dietProfiles: Map<string, HouseholdDietProfile>;
  buffetAnalysis: BuffetAnalysis;
  avoidPairs: EngineAvoidPair[];
  previousAssignments?: Record<string, string>;
}): number {
  let total = 0;
  for (const g of params.groups) {
    const tid = params.assignments[g.groupId];
    const table = params.tableMap.get(tid);
    const feat = params.features[tid];
    if (!table || !feat) continue;
    total += scoreGroupAtTable({
      group: g,
      table,
      feat,
      tableGroups: params.tableGroups,
      assignments: params.assignments,
      allGroups: params.groups,
      tableMap: params.tableMap,
      venue: params.venue,
      rules: params.rules,
      dietProfile: params.dietProfiles.get(g.householdId)!,
      buffetAnalysis: params.buffetAnalysis,
      avoidPairs: params.avoidPairs,
      previousTableId: params.previousAssignments?.[g.groupId],
    });
  }
  return Math.round(total * 1000) / 1000;
}

function buildPlanOutput(params: {
  groups: HouseholdGroup[];
  assignments: Record<string, string>;
  features: Record<string, TableFeatures>;
  tableMap: Map<string, EngineVenueObject>;
  venue: EngineVenue;
  rules: RulePack;
  dietProfiles: Map<string, HouseholdDietProfile>;
  buffetAnalysis: BuffetAnalysis;
  greedyScore: number;
  finalScore: number;
  solveTimeMs: number;
}): SolvePlan {
  const tableAssignments: Record<string, string[]> = {};
  const reasonCodes: Record<string, string[]> = {};
  const unmetPreferences: UnmetPreference[] = [];

  for (const g of params.groups) {
    const tid = params.assignments[g.groupId];
    if (!tableAssignments[tid]) tableAssignments[tid] = [];
    tableAssignments[tid].push(g.groupId);

    const feat = params.features[tid];
    const table = params.tableMap.get(tid);
    const codes = new Set<string>(reasonCodes[g.householdId] ?? []);

    if (g.pinnedTableId === tid) codes.add("PINNED");
    if (g.hasWheelchair && feat?.wheelchairRouteClear) codes.add("WHEELCHAIR_CLEAR");
    if (g.hasSenior && feat && feat.warmth >= 0.55) {
      codes.add("WARM_TABLE");
    } else if (g.hasSenior && feat && feat.warmth < 0.45) {
      unmetPreferences.push({
        householdId: g.householdId,
        groupId: g.groupId,
        preference: "WARM_TABLE",
        wonByRule: "WARM_TABLES_FULL_HIGHER_PRIORITY",
      });
    }

    if (g.hasSenior && feat?.minDistByType.speaker !== undefined && feat.minDistByType.speaker >= 8) {
      codes.add("FAR_DJ_SENIOR");
    }
    if (g.hasVip && feat?.minDistByType.stage !== undefined && feat.minDistByType.stage <= 10) {
      codes.add("NEAR_STAGE_VIP");
    }

    if (table) {
      const dietRes = scoreTableDiet(
        table,
        params.dietProfiles.get(g.householdId)!,
        params.buffetAnalysis,
        params.venue
      );
      for (const c of dietRes.reasonCodes) codes.add(c);
    }

    for (const tr of params.rules.tagRules) {
      if (g.tags.includes(tr.tag) || g.members.some((m) => m.relation === tr.tag)) {
        codes.add(tr.reasonCode);
      }
    }

    if (!g.groupId.includes("#")) {
      codes.add("HOUSEHOLD_TOGETHER");
    }

    reasonCodes[g.householdId] = Array.from(codes);
  }

  const summary: string[] = [];
  if (params.buffetAnalysis.skipReason) {
    summary.push(params.buffetAnalysis.skipReason);
  }
  summary.push(
    `Seated ${params.groups.length} groups (${params.groups.reduce(
      (s, g) => s + g.members.length,
      0
    )} guests) across ${Object.keys(tableAssignments).length} tables.`
  );

  const householdExplanations: Record<string, HouseholdExplanation> = {};
  const maxDist = Math.max(1, Math.hypot(params.venue.width, params.venue.depth));
  for (const g of params.groups) {
    const tid = params.assignments[g.groupId];
    const feat = params.features[tid];
    if (!feat) continue;
    const tierRule = classifyGroupTier(g, params.rules);
    const terms: number[] = [];
    const helpedBy: string[] = [];
    const lostBy: string[] = [];

    if (g.hasSenior || g.hasLowMobility) {
      terms.push(feat.warmth);
      if (feat.warmth >= 0.55) helpedBy.push("warm_table");
      else lostBy.push("warm_tables_full");
    }
    if (tierRule.tier === 1 && feat.minDistByType.stage !== undefined) {
      const s = clamp01(1 - feat.minDistByType.stage / maxDist);
      terms.push(s);
      if (s >= 0.7) helpedBy.push("near_stage");
      else lostBy.push("closer_stage_taken");
    }
    if (tierRule.tier === 4 && feat.minDistByType.dance_floor !== undefined) {
      const s = clamp01(1 - feat.minDistByType.dance_floor / maxDist);
      terms.push(s);
      if (s >= 0.65) helpedBy.push("near_dance_floor");
    }
    if (tierRule.tier === 5 && feat.minDistByType.buffet !== undefined) {
      const s = clamp01(1 - feat.minDistByType.buffet / maxDist);
      terms.push(s);
      if (s >= 0.65) helpedBy.push("near_buffet");
    }
    if (feat.minDistByType.speaker !== undefined) {
      const quiet = clamp01(feat.minDistByType.speaker / 12);
      terms.push(quiet);
      if (quiet >= 0.65) helpedBy.push("away_from_speaker");
      else if (g.hasSenior) lostBy.push("near_speaker");
    }
    if (g.hasWheelchair) {
      terms.push(feat.wheelchairRouteClear ? 1 : 0);
      if (feat.wheelchairRouteClear) helpedBy.push("wheelchair_route_clear");
    }
    if (terms.length === 0 && feat.minDistByType.stage !== undefined) {
      terms.push(clamp01(1 - feat.minDistByType.stage / maxDist));
    }

    const satisfaction =
      terms.length > 0
        ? Math.round((terms.reduce((a, b) => a + b, 0) / terms.length) * 1000) / 1000
        : 1;
    const rank = feat.stageDistanceRank ?? 0;
    const whyNotCloserToStage =
      tierRule.tier > 1 && rank > 6
        ? "Tables nearer the stage were given to VIP and immediate family."
        : undefined;

    const prev = householdExplanations[g.householdId];
    if (!prev || satisfaction < prev.satisfaction) {
      householdExplanations[g.householdId] = {
        householdId: g.householdId,
        tier: tierRule.tier,
        tierLabel: tierRule.label,
        zone: feat.zone ?? "middle",
        stageDistanceRank: rank,
        satisfaction,
        helpedBy,
        lostBy,
        ...(whyNotCloserToStage ? { whyNotCloserToStage } : {}),
      };
    }
  }

  const worstOffHouseholds = Object.values(householdExplanations)
    .sort((a, b) => a.satisfaction - b.satisfaction || a.householdId.localeCompare(b.householdId))
    .slice(0, 5)
    .map((x) => x.householdId);

  return {
    assignments: params.assignments,
    tableAssignments,
    groups: params.groups,
    reasonCodes,
    unmetPreferences,
    summary,
    greedyScore: params.greedyScore,
    finalScore: params.finalScore,
    solveTimeMs: params.solveTimeMs,
    tableFeatures: params.features,
    householdExplanations,
    worstOffHouseholds,
  };
}

export function solveSeating(input: SolveInput): SolveResult {
  const start = Date.now();
  const timeBudgetMs = input.timeBudgetMs ?? 8000;
  const seed = input.seed ?? 42;
  const rules = mergeRulePack(input.rulePack);

  const features = precomputeVenueFeatures(input.venue, rules.childSpacing);
  const validTables = input.venue.objects.filter(
    (o) => o.type === "table" && features[o.id]?.insideVenue
  );
  const tableMap = new Map(validTables.map((t) => [t.id, t]));

  const { households, avoidPairs } = buildHouseholdsFromGuests(
    input.guests,
    input.avoidPairs ?? []
  );

  // Pre-check 1: seats
  const totalGuests = input.guests.length;
  const totalSeats = validTables.reduce((s, t) => s + (t.seats ?? 0), 0);
  if (totalGuests > totalSeats) {
    return {
      ok: false,
      status: "impossible",
      brokenRule: "capacity",
      message: `Impossible: ${totalGuests} guests exceed ${totalSeats} seats inside venue (short by ${
        totalGuests - totalSeats
      } seats).`,
    };
  }

  // Pre-check 2: wheelchair spots & clear routes
  const totalWcGuests = input.guests.filter((g) => g.needs.includes("wheelchair")).length;
  const totalWcSpots = validTables.reduce((s, t) => s + (t.wheelchairSpots ?? 0), 0);
  if (totalWcGuests > totalWcSpots) {
    return {
      ok: false,
      status: "impossible",
      brokenRule: "wheelchair",
      message: `Impossible: ${totalWcGuests} wheelchair guests exceed ${totalWcSpots} wheelchair spots (short by ${
        totalWcGuests - totalWcSpots
      }).`,
    };
  }

  const clearWcSpots = validTables
    .filter((t) => features[t.id].wheelchairRouteClear)
    .reduce((s, t) => s + (t.wheelchairSpots ?? 0), 0);
  if (totalWcGuests > clearWcSpots) {
    return {
      ok: false,
      status: "impossible",
      brokenRule: "wheelchair",
      message: `Impossible: ${totalWcGuests} wheelchair guests need clear 0.9 m routes, but only ${clearWcSpots} wheelchair spots have a clear route.`,
    };
  }

  const maxTableSeats = Math.max(0, ...validTables.map((t) => t.seats ?? 0));
  if (households.length > 0 && maxTableSeats === 0) {
    return {
      ok: false,
      status: "impossible",
      brokenRule: "capacity",
      message: "Impossible: no tables with seats inside the venue.",
    };
  }

  // Pre-check 3: two hard-avoid targets inside the same unsplit household
  for (const p of avoidPairs) {
    if (p.level !== "hard") continue;
    for (const hh of households) {
      if (hh.members.length > maxTableSeats) continue; // split households might separate them
      const ids = new Set(hh.members.map((m) => m.id));
      const hasA = hh.id === p.a || ids.has(p.a);
      const hasB = hh.id === p.b || ids.has(p.b);
      if (hasA && hasB) {
        return {
          ok: false,
          status: "impossible",
          brokenRule: "avoid_pair",
          message: `Impossible: hard avoid pair (${p.a}, ${p.b}) are both in household ${hh.id}.`,
        };
      }
    }
  }

  const groups = sortGroups(
    buildGroups(households, input.pins ?? [], maxTableSeats),
    avoidPairs
  );

  if (rules.childSpacing?.mode === "hard") {
    const spacing = rules.childSpacing;
    const childGroups = groups.filter((g) => g.hasChild);
    const childCount = (g: HouseholdGroup) => g.members.filter((m) => m.ageGroup === "child").length;
    const eligibleTables = validTables.filter((t) => !violatesChildSpacing(spacing, features[t.id]));
    const empty = new Map<string, HouseholdGroup[]>();
    const noTable = childGroups.filter((g) => !eligibleTables.some((t) =>
      canPlaceGroup(g, t.id, empty, features, avoidPairs, rules)));
    const provenShortfall = Math.max(
      noTable.reduce((n, g) => n + childCount(g), 0),
      childGroups.reduce((n, g) => n + childCount(g), 0) - eligibleTables.reduce((n, t) => n + (t.seats ?? 0), 0)
    );
    if (eligibleTables.length < validTables.length && provenShortfall > 0) {
      return {
        ok: false,
        status: "impossible",
        brokenRule: "child_spacing",
        message: `At least ${provenShortfall} ${provenShortfall === 1 ? "child cannot" : "children cannot"} be seated with the ${spacing.minMeters} m minimum from ${childSpacingTargetLabel(spacing.target)} and the other active rules. No constraints were relaxed.`,
      };
    }
  }

  const dietProfiles = new Map<string, HouseholdDietProfile>();
  for (const hh of households) {
    dietProfiles.set(hh.id, computeHouseholdDietProfile(hh.members));
  }
  const buffetAnalysis = analyzeVenueBuffets(input.venue);

  const rng = mulberry32(seed);
  let bestAssignments: Record<string, string> | null = null;
  let bestGreedyScore = -Infinity;

  // Greedy with seeded restarts if stuck
  for (let attempt = 0; attempt < 25; attempt++) {
    if (Date.now() - start > timeBudgetMs * 0.5 && bestAssignments) break;

    const ordered =
      attempt === 0
        ? groups
        : [...groups].sort((a, b) => {
            const tierA = a.pinnedTableId ? 0 : a.hasWheelchair ? 1 : 2;
            const tierB = b.pinnedTableId ? 0 : b.hasWheelchair ? 1 : 2;
            if (tierA !== tierB) return tierA - tierB;
            return rng() - 0.5;
          });

    const assignments: Record<string, string> = {};
    const tableGroups = new Map<string, HouseholdGroup[]>();
    let failed = false;

    for (const g of ordered) {
      let chosenTid: string | null = null;
      let chosenScore = -Infinity;

      for (const t of validTables) {
        if (!canPlaceGroup(g, t.id, tableGroups, features, avoidPairs, rules)) continue;
        const sc = scoreGroupAtTable({
          group: g,
          table: t,
          feat: features[t.id],
          tableGroups,
          assignments,
          allGroups: groups,
          tableMap,
          venue: input.venue,
          rules,
          dietProfile: dietProfiles.get(g.householdId)!,
          buffetAnalysis,
          avoidPairs,
        });
        if (sc > chosenScore) {
          chosenScore = sc;
          chosenTid = t.id;
        }
      }

      if (!chosenTid) {
        failed = true;
        break;
      }

      assignments[g.groupId] = chosenTid;
      const list = tableGroups.get(chosenTid) ?? [];
      list.push(g);
      tableGroups.set(chosenTid, list);
    }

    if (!failed) {
      const gScore = scoreFullPlan({
        groups,
        assignments,
        tableGroups,
        features,
        tableMap,
        venue: input.venue,
        rules,
        dietProfiles,
        buffetAnalysis,
        avoidPairs,
      });
      if (gScore > bestGreedyScore) {
        bestGreedyScore = gScore;
        bestAssignments = assignments;
      }
      if (attempt === 0) break; // deterministic first pass succeeded
    }
  }

  if (!bestAssignments) {
    return {
      ok: false,
      status: "no_valid_plan_found",
      message: rules.childSpacing?.mode === "hard"
        ? "No plan meeting all hard rules was found within search restarts. The search did not prove a child seating shortfall."
        : "No valid plan found within search restarts.",
    };
  }

  // Local search improvement: single moves and pairwise swaps
  const currentAssignments = { ...bestAssignments };
  const tableGroups = new Map<string, HouseholdGroup[]>();
  for (const g of groups) {
    const tid = currentAssignments[g.groupId];
    const list = tableGroups.get(tid) ?? [];
    list.push(g);
    tableGroups.set(tid, list);
  }

  let currentScore = bestGreedyScore;
  let improved = true;

  while (improved && Date.now() - start < timeBudgetMs) {
    improved = false;

    // Try single group moves
    for (const g of groups) {
      if (Date.now() - start >= timeBudgetMs) break;
      if (g.pinnedTableId) continue;

      const oldTid = currentAssignments[g.groupId];
      for (const t of validTables) {
        if (t.id === oldTid) continue;

        // Temporarily remove g from oldTid
        const oldList = tableGroups.get(oldTid) ?? [];
        tableGroups.set(
          oldTid,
          oldList.filter((x) => x.groupId !== g.groupId)
        );

        if (canPlaceGroup(g, t.id, tableGroups, features, avoidPairs, rules)) {
          currentAssignments[g.groupId] = t.id;
          const newList = tableGroups.get(t.id) ?? [];
          tableGroups.set(t.id, [...newList, g]);

          const nextScore = scoreFullPlan({
            groups,
            assignments: currentAssignments,
            tableGroups,
            features,
            tableMap,
            venue: input.venue,
            rules,
            dietProfiles,
            buffetAnalysis,
            avoidPairs,
          });

          if (nextScore > currentScore + 1e-6) {
            currentScore = nextScore;
            improved = true;
            break;
          } else {
            tableGroups.set(t.id, newList);
            currentAssignments[g.groupId] = oldTid;
            tableGroups.set(oldTid, oldList);
          }
        } else {
          tableGroups.set(oldTid, oldList);
        }
      }
    }

    // Try pairwise swaps
    for (let i = 0; i < groups.length; i++) {
      if (Date.now() - start >= timeBudgetMs) break;
      const gA = groups[i];
      if (gA.pinnedTableId) continue;
      const tidA = currentAssignments[gA.groupId];

      for (let j = i + 1; j < groups.length; j++) {
        if (Date.now() - start >= timeBudgetMs) break;
        const gB = groups[j];
        if (gB.pinnedTableId) continue;
        const tidB = currentAssignments[gB.groupId];
        if (tidA === tidB) continue;

        const listA = tableGroups.get(tidA) ?? [];
        const listB = tableGroups.get(tidB) ?? [];
        tableGroups.set(
          tidA,
          listA.filter((x) => x.groupId !== gA.groupId)
        );
        tableGroups.set(
          tidB,
          listB.filter((x) => x.groupId !== gB.groupId)
        );

        const okBtoA = canPlaceGroup(gB, tidA, tableGroups, features, avoidPairs, rules);
        const okAtoB = canPlaceGroup(gA, tidB, tableGroups, features, avoidPairs, rules);

        if (okBtoA && okAtoB) {
          currentAssignments[gA.groupId] = tidB;
          currentAssignments[gB.groupId] = tidA;
          tableGroups.set(tidA, [...(tableGroups.get(tidA) ?? []), gB]);
          tableGroups.set(tidB, [...(tableGroups.get(tidB) ?? []), gA]);

          const nextScore = scoreFullPlan({
            groups,
            assignments: currentAssignments,
            tableGroups,
            features,
            tableMap,
            venue: input.venue,
            rules,
            dietProfiles,
            buffetAnalysis,
            avoidPairs,
          });

          if (nextScore > currentScore + 1e-6) {
            currentScore = nextScore;
            improved = true;
            break;
          }
        }

        // Revert
        currentAssignments[gA.groupId] = tidA;
        currentAssignments[gB.groupId] = tidB;
        tableGroups.set(tidA, listA);
        tableGroups.set(tidB, listB);
      }
    }
  }

  const plan = buildPlanOutput({
    groups,
    assignments: currentAssignments,
    features,
    tableMap,
    venue: input.venue,
    rules,
    dietProfiles,
    buffetAnalysis,
    greedyScore: bestGreedyScore,
    finalScore: currentScore,
    solveTimeMs: Date.now() - start,
  });

  const verification = verifyPlan({
    venue: input.venue,
    plan,
    avoidPairs,
    pins: input.pins,
    rulePack: rules,
  });

  if (!verification.valid) {
    return {
      ok: false,
      status: "no_valid_plan_found",
      brokenRule: verification.violations[0]?.rule,
      message: `Verification failed: ${verification.violations[0]?.message ?? "unknown rule"}`,
    };
  }

  return {
    ok: true,
    status: "solved",
    message: "Plan solved and verified.",
    plan,
  };
}

export function replanSeating(input: ReplanInput): ReplanResult {
  const start = Date.now();
  const timeBudgetMs = input.timeBudgetMs ?? 8000;
  const rules = mergeRulePack(input.rulePack);
  const features = precomputeVenueFeatures(input.venue, rules.childSpacing);
  const validTables = input.venue.objects.filter(
    (o) => o.type === "table" && features[o.id]?.insideVenue
  );
  const tableMap = new Map(validTables.map((t) => [t.id, t]));

  const { households, avoidPairs } = buildHouseholdsFromGuests(
    input.guests,
    input.avoidPairs ?? []
  );

  const maxTableSeats = Math.max(0, ...validTables.map((t) => t.seats ?? 0));
  const groups = sortGroups(
    buildGroups(households, input.pins ?? [], maxTableSeats),
    avoidPairs
  );

  const dietProfiles = new Map<string, HouseholdDietProfile>();
  for (const hh of households) {
    dietProfiles.set(hh.id, computeHouseholdDietProfile(hh.members));
  }
  const buffetAnalysis = analyzeVenueBuffets(input.venue);

  const prevAssignments = input.currentPlan.assignments;
  const assignments: Record<string, string> = {};
  const tableGroups = new Map<string, HouseholdGroup[]>();

  // 1. Keep unchanged groups at their previous tables if still valid
  const unplaced: HouseholdGroup[] = [];
  for (const g of groups) {
    const prevTid = prevAssignments[g.groupId];
    if (
      prevTid &&
      canPlaceGroup(g, prevTid, tableGroups, features, avoidPairs, rules)
    ) {
      assignments[g.groupId] = prevTid;
      const list = tableGroups.get(prevTid) ?? [];
      list.push(g);
      tableGroups.set(prevTid, list);
    } else {
      unplaced.push(g);
    }
  }

  // 2. Place new or displaced groups
  for (const g of unplaced) {
    let chosenTid: string | null = null;
    let chosenScore = -Infinity;

    for (const t of validTables) {
      if (!canPlaceGroup(g, t.id, tableGroups, features, avoidPairs, rules)) continue;
      const sc = scoreGroupAtTable({
        group: g,
        table: t,
        feat: features[t.id],
        tableGroups,
        assignments,
        allGroups: groups,
        tableMap,
        venue: input.venue,
        rules,
        dietProfile: dietProfiles.get(g.householdId)!,
        buffetAnalysis,
        avoidPairs,
        previousTableId: prevAssignments[g.groupId],
      });
      if (sc > chosenScore) {
        chosenScore = sc;
        chosenTid = t.id;
      }
    }

    if (!chosenTid) {
      // Fallback to full solve with high move cost if incremental placement gets stuck
      const full = solveSeating({
        ...input,
        timeBudgetMs: Math.max(500, timeBudgetMs - (Date.now() - start)),
      });
      if (!full.ok || !full.plan) {
        return { ...full, changes: [], householdsMoved: 0 };
      }
      const changes: ReplanChange[] = [];
      const movedHh = new Set<string>();
      for (const grp of full.plan.groups) {
        const oldTid = prevAssignments[grp.groupId] ?? null;
        const newTid = full.plan.assignments[grp.groupId];
        if (oldTid !== newTid) {
          changes.push({
            householdId: grp.householdId,
            groupId: grp.groupId,
            oldTableId: oldTid,
            newTableId: newTid,
            reason: oldTid ? "MOVED_FOR_NEW_RSVP" : "NEW_RSVP_PLACED",
          });
          if (oldTid) movedHh.add(grp.householdId);
        }
      }
      return {
        ...full,
        changes,
        householdsMoved: movedHh.size,
      };
    }

    assignments[g.groupId] = chosenTid;
    const list = tableGroups.get(chosenTid) ?? [];
    list.push(g);
    tableGroups.set(chosenTid, list);
  }

  const finalScore = scoreFullPlan({
    groups,
    assignments,
    tableGroups,
    features,
    tableMap,
    venue: input.venue,
    rules,
    dietProfiles,
    buffetAnalysis,
    avoidPairs,
    previousAssignments: prevAssignments,
  });

  const plan = buildPlanOutput({
    groups,
    assignments,
    features,
    tableMap,
    venue: input.venue,
    rules,
    dietProfiles,
    buffetAnalysis,
    greedyScore: finalScore,
    finalScore,
    solveTimeMs: Date.now() - start,
  });

  const verification = verifyPlan({
    venue: input.venue,
    plan,
    avoidPairs,
    pins: input.pins,
    rulePack: rules,
  });

  if (!verification.valid) {
    return {
      ok: false,
      status: "no_valid_plan_found",
      brokenRule: verification.violations[0]?.rule,
      message: `Replan verification failed: ${verification.violations[0]?.message ?? "unknown"}`,
      changes: [],
      householdsMoved: 0,
    };
  }

  const changes: ReplanChange[] = [];
  const movedHh = new Set<string>();
  for (const g of groups) {
    const oldTid = prevAssignments[g.groupId] ?? null;
    const newTid = assignments[g.groupId];
    if (oldTid !== newTid) {
      changes.push({
        householdId: g.householdId,
        groupId: g.groupId,
        oldTableId: oldTid,
        newTableId: newTid,
        reason: oldTid ? "MOVED_FOR_NEW_RSVP" : "NEW_RSVP_PLACED",
      });
      if (oldTid) movedHh.add(g.householdId);
    }
  }

  return {
    ok: true,
    status: "solved",
    message: "Replan complete.",
    plan,
    changes,
    householdsMoved: movedHh.size,
  };
}
