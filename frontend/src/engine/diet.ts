import type {
  DietType,
  EngineGuest,
  EngineVenue,
  EngineVenueObject,
} from "./models.ts";

export interface HouseholdDietProfile {
  profile: DietType | "mixed";
  majority: DietType | "both";
  isTie: boolean;
}

export interface BuffetAnalysis {
  buffets: EngineVenueObject[];
  hasBuffet: boolean;
  skipDiet: boolean;
  skipReason: string | null;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export function computeHouseholdDietProfile(members: EngineGuest[]): HouseholdDietProfile {
  const counts: Record<DietType, number> = { veg: 0, jain: 0, nonveg: 0 };
  for (const m of members) {
    counts[m.diet ?? "veg"]++;
  }

  const nonZero = (Object.keys(counts) as DietType[]).filter((d) => counts[d] > 0);
  if (nonZero.length === 0) {
    return { profile: "veg", majority: "veg", isTie: false };
  }
  if (nonZero.length === 1) {
    return { profile: nonZero[0], majority: nonZero[0], isTie: false };
  }

  const sorted = (Object.keys(counts) as DietType[]).sort((a, b) => counts[b] - counts[a]);
  const topCount = counts[sorted[0]];
  const secondCount = counts[sorted[1]];

  if (topCount === secondCount) {
    return { profile: "mixed", majority: "both", isTie: true };
  }
  return { profile: "mixed", majority: sorted[0], isTie: false };
}

export function analyzeVenueBuffets(venue: EngineVenue): BuffetAnalysis {
  const buffets = venue.objects.filter(
    (o) =>
      o.type === "buffet" &&
      o.x >= 0 &&
      o.x <= venue.width &&
      o.y >= 0 &&
      o.y <= venue.depth
  );

  if (buffets.length === 0) {
    return {
      buffets,
      hasBuffet: false,
      skipDiet: true,
      skipReason: "No buffet in venue; diet rules skipped.",
    };
  }

  if (buffets.length === 1 || buffets.every((b) => (b.serves ?? "both") === "both")) {
    return {
      buffets,
      hasBuffet: true,
      skipDiet: true,
      skipReason: "Only one buffet or all buffets serve both; diet proximity skipped.",
    };
  }

  return {
    buffets,
    hasBuffet: true,
    skipDiet: false,
    skipReason: null,
  };
}

export function scoreTableDiet(
  table: EngineVenueObject,
  dietProfile: HouseholdDietProfile,
  buffetAnalysis: BuffetAnalysis,
  venue: EngineVenue
): {
  proximityScore: number; // 0..1
  jainAwayScore: number; // 0..1
  reasonCodes: string[];
} {
  if (buffetAnalysis.skipDiet || !buffetAnalysis.hasBuffet) {
    return { proximityScore: 0, jainAwayScore: 0, reasonCodes: [] };
  }

  const maxDist = Math.max(1, Math.hypot(venue.width, venue.depth));
  const buffets = buffetAnalysis.buffets;
  const reasonCodes: string[] = [];

  // 1. Proximity to matching buffet (or "both" buffet)
  let matchingBuffets: EngineVenueObject[];
  if (dietProfile.isTie || dietProfile.majority === "both") {
    matchingBuffets = buffets.filter((b) => (b.serves ?? "both") === "both");
  } else if (dietProfile.majority === "jain") {
    matchingBuffets = buffets.filter((b) => {
      const s = b.serves ?? "both";
      return s === "veg" || s === "both";
    });
  } else {
    matchingBuffets = buffets.filter((b) => {
      const s = b.serves ?? "both";
      return s === dietProfile.majority || s === "both";
    });
  }

  let proximityScore = 0;
  let minAnyBuffetDist = Infinity;
  for (const b of buffets) {
    minAnyBuffetDist = Math.min(minAnyBuffetDist, dist(table.x, table.y, b.x, b.y));
  }

  if (matchingBuffets.length > 0) {
    let minD = Infinity;
    for (const b of matchingBuffets) {
      minD = Math.min(minD, dist(table.x, table.y, b.x, b.y));
    }
    proximityScore = clamp01(1 - minD / maxDist);
    // Emit NEAR_*_BUFFET only when the matching buffet is actually close (<= 12 m or 25% of diagonal)
    // AND is the closest buffet (or tied within 1 m of the nearest buffet overall).
    const nearThreshold = Math.min(12, maxDist * 0.25);
    const isActuallyNearest = minD <= minAnyBuffetDist + 1.0;
    if (minD <= nearThreshold && isActuallyNearest) {
      if (dietProfile.majority === "veg" || dietProfile.majority === "jain") {
        reasonCodes.push("NEAR_VEG_BUFFET");
      } else if (dietProfile.majority === "nonveg") {
        reasonCodes.push("NEAR_NONVEG_BUFFET");
      } else {
        reasonCodes.push("NEAR_BOTH_BUFFET");
      }
    }
  } else if (dietProfile.isTie) {
    // Tie with no "both" buffet: prefer middle of venue
    const dMid = dist(table.x, table.y, venue.width / 2, venue.depth / 2);
    proximityScore = clamp01(1 - dMid / (maxDist / 2));
  }

  // 2. Jain households score far from every nonveg buffet and from bar
  let jainAwayScore = 0;
  if (dietProfile.profile === "jain" || dietProfile.majority === "jain") {
    const avoidObjects = [
      ...buffets.filter((b) => (b.serves ?? "both") === "nonveg"),
      ...venue.objects.filter((o) => o.type === "bar"),
    ];
    if (avoidObjects.length > 0) {
      let minAvoidDist = Infinity;
      for (const obj of avoidObjects) {
        minAvoidDist = Math.min(minAvoidDist, dist(table.x, table.y, obj.x, obj.y));
      }
      jainAwayScore = clamp01(minAvoidDist / (maxDist * 0.6));
      if (jainAwayScore >= 0.5) {
        reasonCodes.push("FAR_NONVEG_JAIN");
      }
    }
  }

  return { proximityScore, jainAwayScore, reasonCodes };
}
