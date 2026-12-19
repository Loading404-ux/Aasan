export type BuffetServes = "veg" | "nonveg" | "both";
export type AgeGroup = "child" | "adult" | "senior";
export type DietType = "veg" | "nonveg" | "jain";
export type GuestNeed = "none" | "low_mobility" | "wheelchair";

export type VenueObjectType =
  | "table"
  | "stage"
  | "dance_floor"
  | "buffet"
  | "bar"
  | "gate"
  | "open_side"
  | "washroom"
  | "heater"
  | "speaker"
  | "parking"
  | "path";

export interface EngineVenueObject {
  id: string;
  type: VenueObjectType;
  label?: string;
  x: number;
  y: number;
  rotation?: number;
  r?: number;
  w?: number;
  d?: number;
  shape?: "round" | "rect" | "seat";
  seats?: number;
  wheelchairSpots?: number;
  warmthOverride?: "auto" | "warm" | "cold";
  serves?: BuffetServes;
  draught?: boolean;
  source?: "auto" | "manual";
  pinned?: boolean;
}

export interface EngineVenue {
  width: number;
  depth: number;
  objects: EngineVenueObject[];
}

export interface EngineGuest {
  id: string;
  householdId: string;
  name: string;
  age?: number | null;
  ageGroup: AgeGroup;
  side: "bride" | "groom" | "both" | string;
  relation: string;
  friendGroup?: string;
  needs: string[];
  diet: DietType;
  avoidWith?: string[];
  avoidLevel?: "hard" | "soft" | "";
  rsvpAt?: string;
  tags?: string[];
  closeness?: string;
}

export interface EngineHousehold {
  id: string;
  label?: string;
  side: string;
  rsvpAt?: string;
  members: EngineGuest[];
}

export interface EngineAvoidPair {
  a: string; // guestId or householdId
  b: string; // guestId or householdId
  level: "hard" | "soft";
}

export interface EnginePin {
  targetId: string; // householdId or guestId
  tableId: string;
}

export interface TagRule {
  tag: string;
  targetType: VenueObjectType;
  prefer: "near" | "far";
  weight: number;
  reasonCode: string;
}

export interface ChildSpacingRule {
  mode: "soft" | "hard";
  target: "open_side" | "gate";
  minMeters: number;
  seatPaddingM?: number;
}

export type TableZone = "front" | "middle" | "back" | "lively" | "quiet";

export interface TierRule {
  tier: 1 | 2 | 3 | 4 | 5;
  label: string;
  weight: number;
  preferredZones: TableZone[];
  /** Target preference profile */
  targetType?: VenueObjectType;
  preferWarm?: boolean;
  preferQuiet?: boolean;
  preferStage?: boolean;
  preferSideTogether?: boolean;
}

export interface HouseholdExplanation {
  householdId: string;
  tier: 1 | 2 | 3 | 4 | 5;
  tierLabel: string;
  zone: TableZone;
  stageDistanceRank: number;
  satisfaction: number; // 0 to 1
  helpedBy: string[];
  lostBy: string[];
  whyNotCloserToStage?: string;
}

export interface RulePack {
  childSpacing?: ChildSpacingRule;
  sideLayout?: "mixed" | "split_left_right";
  tiers?: TierRule[];
  hard: {
    capacity: boolean;
    avoidPair: boolean;
    wheelchair: boolean;
    lockedPin: boolean;
  };
  soft: {
    elderWarmth: number;
    avoidDistance: number;
    vipStage: number;
    householdTogether: number;
    sameSideAge: number;
    childrenFromBar: number;
    dietProximity: number;
    jainFarNonveg: number;
    speakerNoise: number;
    speakerNoiseAll?: number;
    clusterCompactness?: number;
    moveCost: number;
  };
  tagRules: TagRule[];
}

export interface TableFeatures {
  tableId: string;
  seats: number;
  wheelchairSpots: number;
  insideVenue: boolean;
  warmth: number; // 0 to 1
  warmthOverride: "auto" | "warm" | "cold";
  wheelchairRouteClear: boolean;
  minDistByType: Partial<Record<VenueObjectType, number>>;
  childSpacingClearanceM?: number;
  stageDistanceRank?: number;
  sideCoord?: number;
  zone?: TableZone;
}

export interface HouseholdGroup {
  groupId: string;
  householdId: string;
  side: string;
  rsvpAt?: string;
  members: EngineGuest[];
  hasWheelchair: boolean;
  wheelchairCount: number;
  hasLowMobility: boolean;
  hasSenior: boolean;
  hasVip: boolean;
  hasChild: boolean;
  friendGroup: string;
  pinnedTableId: string | null;
  tags: string[];
  maxAge: number;
}

export interface UnmetPreference {
  householdId: string;
  groupId: string;
  preference: string;
  wonByRule: string;
}

export interface HardViolation {
  rule: "capacity" | "avoid_pair" | "wheelchair" | "locked_pin" | "child_with_adult" | "child_spacing" | "missing_table";
  message: string;
  tableId?: string;
  groupId?: string;
}

export interface SolvePlan {
  assignments: Record<string, string>; // groupId -> tableId
  tableAssignments: Record<string, string[]>; // tableId -> groupIds
  groups: HouseholdGroup[];
  reasonCodes: Record<string, string[]>; // householdId -> reason codes
  unmetPreferences: UnmetPreference[];
  summary: string[];
  greedyScore: number;
  finalScore: number;
  solveTimeMs: number;
  tableFeatures: Record<string, TableFeatures>;
  householdExplanations?: Record<string, HouseholdExplanation>;
  worstOffHouseholds?: string[];
}

export interface SolveInput {
  venue: EngineVenue;
  guests: EngineGuest[];
  avoidPairs?: EngineAvoidPair[];
  pins?: EnginePin[];
  rulePack?: Partial<RulePack>;
  seed?: number;
  timeBudgetMs?: number;
}

export interface SolveResult {
  ok: boolean;
  status: "solved" | "impossible" | "no_valid_plan_found";
  message: string;
  brokenRule?: string;
  plan?: SolvePlan;
}

export interface ReplanChange {
  householdId: string;
  groupId: string;
  oldTableId: string | null;
  newTableId: string;
  reason: string;
}

export interface ReplanInput extends SolveInput {
  currentPlan: SolvePlan;
}

export interface ReplanResult extends SolveResult {
  changes: ReplanChange[];
  householdsMoved: number;
}

export function buildHouseholdsFromGuests(
  guests: EngineGuest[],
  explicitAvoids: EngineAvoidPair[] = []
): { households: EngineHousehold[]; avoidPairs: EngineAvoidPair[] } {
  const byHh = new Map<string, EngineGuest[]>();
  for (const g of guests) {
    const list = byHh.get(g.householdId) ?? [];
    list.push(g);
    byHh.set(g.householdId, list);
  }

  const households: EngineHousehold[] = [];
  for (const [hhId, members] of byHh.entries()) {
    const rsvpAt = members.map((m) => m.rsvpAt).filter(Boolean).sort()[0];
    households.push({
      id: hhId,
      side: members[0]?.side ?? "both",
      rsvpAt,
      members,
    });
  }

  const avoidPairs: EngineAvoidPair[] = [...explicitAvoids];
  const seen = new Set<string>();
  for (const p of explicitAvoids) {
    const key = [p.a, p.b].sort().join("|") + "|" + p.level;
    seen.add(key);
  }

  for (const g of guests) {
    for (const target of g.avoidWith ?? []) {
      if (!target) continue;
      const level = g.avoidLevel === "soft" ? "soft" : "hard";
      const a = g.householdId;
      const b = target;
      const key = [a, b].sort().join("|") + "|" + level;
      if (!seen.has(key)) {
        seen.add(key);
        avoidPairs.push({ a, b, level });
      }
    }
  }

  return { households, avoidPairs };
}
