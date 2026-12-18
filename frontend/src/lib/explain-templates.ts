const REASON_TEMPLATES: Record<string, string> = {
  PINNED: "Pinned to this table by the planner.",
  WHEELCHAIR_CLEAR: "Placed at a wheelchair-accessible table with a clear 0.9 m route.",
  WARM_TABLE: "Seated at a warm table near heaters and away from draughts.",
  FAR_DJ_SENIOR: "Seated away from speaker noise for elder comfort.",
  NEAR_STAGE_VIP: "Seated close to the stage for VIP / close family.",
  NEAR_VEG_BUFFET: "Placed near the vegetarian buffet.",
  NEAR_NONVEG_BUFFET: "Placed near the non-veg buffet.",
  NEAR_BOTH_BUFFET: "Placed near a buffet serving both veg and non-veg.",
  FAR_NONVEG_JAIN: "Seated away from non-veg buffets and the bar.",
  HOUSEHOLD_TOGETHER: "Entire household seated together at one table.",
  FRIEND_GROUP_ZONE: "Placed near the preferred venue zone for this friend group.",
};

export function explainPlacementFromTemplate(
  householdId: string,
  reasonCodes: string[]
): string {
  if (reasonCodes.length === 0) {
    return `${householdId} was seated based on available capacity.`;
  }
  const sentences = reasonCodes
    .map((c) => REASON_TEMPLATES[c] ?? c.replace(/_/g, " ").toLowerCase())
    .slice(0, 2);
  return `${householdId}: ${sentences.join(" ")}`;
}
