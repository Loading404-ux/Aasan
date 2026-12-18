import fs from "node:fs";
import path from "node:path";

interface VenueObj {
  id: string;
  type: string;
  x: number;
  y: number;
  seats?: number;
  wheelchairSpots?: number;
}

interface GuestItem {
  name: string;
}

interface PlanGroup {
  groupId: string;
  householdId: string;
  wheelchairCount: number;
  hasVip: boolean;
  members: { name: string; ageGroup: string }[];
}

const planResp = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "../reports/artifacts/plan-392.json"), "utf8")
);
const eventJson = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), "../reports/artifacts/event-392.json"), "utf8")
);

const plan = planResp.plan as {
  assignments: Record<string, string>;
  groups: PlanGroup[];
  tableFeatures: Record<string, { warmth: number }>;
};
const venue = eventJson.venue as { objects: VenueObj[] };
const guests = eventJson.guests as GuestItem[];
const tables = new Map<string, VenueObj>(
  venue.objects.filter((o) => o.type === "table").map((t) => [t.id, t])
);

// a. every guest is seated exactly once
const seatedGuestCounts = new Map<string, number>();
for (const g of plan.groups) {
  const tid = plan.assignments[g.groupId];
  if (!tid) continue;
  for (const m of g.members) {
    seatedGuestCounts.set(m.name, (seatedGuestCounts.get(m.name) ?? 0) + 1);
  }
}
const missingGuests = guests.filter((g) => seatedGuestCounts.get(g.name) !== 1);
console.log("a. every guest seated exactly once:", missingGuests.length === 0 ? "PASS" : `FAIL (${missingGuests.length} issues)`);

// b. no table has more guests than seats
const tableGuestCount = new Map<string, number>();
const tableWcCount = new Map<string, number>();
for (const g of plan.groups) {
  const tid = plan.assignments[g.groupId];
  tableGuestCount.set(tid, (tableGuestCount.get(tid) ?? 0) + g.members.length);
  tableWcCount.set(tid, (tableWcCount.get(tid) ?? 0) + g.wheelchairCount);
}
const overCap: string[] = [];
for (const [tid, cnt] of tableGuestCount.entries()) {
  const t = tables.get(tid);
  if (!t || cnt > (t.seats ?? 0)) overCap.push(`${tid}:${cnt}/${t?.seats}`);
}
console.log("b. capacity respected:", overCap.length === 0 ? "PASS" : `FAIL (${overCap.join(", ")})`);

// c. H003 and H004 never share a table
const tH003 = plan.groups.filter((g) => g.householdId === "H003").map((g) => plan.assignments[g.groupId]);
const tH004 = plan.groups.filter((g) => g.householdId === "H004").map((g) => plan.assignments[g.groupId]);
const shareH003H004 = tH003.some((t) => tH004.includes(t));
console.log("c. H003 and H004 separated:", !shareH003H004 ? `PASS (H003=${tH003.join(",")}, H004=${tH004.join(",")})` : "FAIL");

// d. wheelchair spots cover wheelchair users at each table
const wcFail: string[] = [];
for (const [tid, wc] of tableWcCount.entries()) {
  if (wc > 0) {
    const t = tables.get(tid);
    if (!t || wc > (t.wheelchairSpots ?? 0)) wcFail.push(`${tid}:${wc}/${t?.wheelchairSpots ?? 0}`);
  }
}
console.log("d. wheelchair spots cover wheelchair users:", wcFail.length === 0 ? "PASS" : `FAIL (${wcFail.join(", ")})`);

// e. households stay whole except > table seats
const hhTables = new Map<string, Set<string>>();
const hhSizes = new Map<string, number>();
for (const g of plan.groups) {
  const s = hhTables.get(g.householdId) ?? new Set<string>();
  s.add(plan.assignments[g.groupId]);
  hhTables.set(g.householdId, s);
  hhSizes.set(g.householdId, (hhSizes.get(g.householdId) ?? 0) + g.members.length);
}
const splitSmall: string[] = [];
for (const [hh, set] of hhTables.entries()) {
  if (set.size > 1 && (hhSizes.get(hh) ?? 0) <= 10) splitSmall.push(hh);
}
console.log("e. households stay whole (except >10):", splitSmall.length === 0 ? "PASS" : `FAIL (${splitSmall.join(", ")})`);

// f. no child sits at a table without an adult of same household
const childAlone: string[] = [];
for (const g of plan.groups) {
  const hasChild = g.members.some((m) => m.ageGroup === "child");
  const hasAdult = g.members.some((m) => m.ageGroup === "adult" || m.ageGroup === "senior");
  if (hasChild && !hasAdult) childAlone.push(g.groupId);
}
console.log("f. no child without adult of same household:", childAlone.length === 0 ? "PASS" : `FAIL (${childAlone.join(", ")})`);

// Soft-rule facts
let seniorWarmthSum = 0;
let seniorCount = 0;
let allWarmthSum = 0;
let allCount = 0;
for (const g of plan.groups) {
  const tid = plan.assignments[g.groupId];
  const w = plan.tableFeatures[tid]?.warmth ?? 0.5;
  for (const m of g.members) {
    allWarmthSum += w;
    allCount++;
    if (m.ageGroup === "senior") {
      seniorWarmthSum += w;
      seniorCount++;
    }
  }
}

const stage = venue.objects.find((o) => o.type === "stage");
let vipDistSum = 0;
let vipHhCount = 0;
let allHhDistSum = 0;
let allHhCount = 0;
for (const g of plan.groups) {
  const t = tables.get(plan.assignments[g.groupId]);
  if (!t || !stage) continue;
  const d = Math.hypot(t.x - stage.x, t.y - stage.y);
  allHhDistSum += d;
  allHhCount++;
  if (g.hasVip) {
    vipDistSum += d;
    vipHhCount++;
  }
}

const speakers = venue.objects.filter((o) => o.type === "speaker");
let seniorsNearSpeaker = 0;
if (speakers.length > 0) {
  for (const g of plan.groups) {
    const t = tables.get(plan.assignments[g.groupId]);
    if (!t) continue;
    const minD = Math.min(...speakers.map((s) => Math.hypot(t.x - s.x, t.y - s.y)));
    if (minD <= 10) {
      seniorsNearSpeaker += g.members.filter((m) => m.ageGroup === "senior").length;
    }
  }
}

console.log(`Soft-rule facts:`);
console.log(`  avg warmth (seniors, n=${seniorCount}): ${(seniorWarmthSum / Math.max(1, seniorCount)).toFixed(3)}`);
console.log(`  avg warmth (all, n=${allCount}): ${(allWarmthSum / Math.max(1, allCount)).toFixed(3)}`);
console.log(`  avg stage dist (VIP groups, n=${vipHhCount}): ${(vipDistSum / Math.max(1, vipHhCount)).toFixed(2)} m`);
console.log(`  avg stage dist (all groups, n=${allHhCount}): ${(allHhDistSum / Math.max(1, allHhCount)).toFixed(2)} m`);
console.log(`  seniors within 10m of speaker: ${speakers.length === 0 ? "no speaker in venue" : seniorsNearSpeaker}`);
