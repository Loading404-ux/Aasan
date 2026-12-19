import type { GuestRow } from "../types/guest";

export type AvoidPairMode = "hard" | "soft";

type AvoidTarget =
  | { householdId: string }
  | { issue: "missing" | "ambiguous" | "self" };

export class InvalidAvoidTargetError extends Error {}

export function describeAvoidTargetIssue(issue: "missing" | "ambiguous" | "self"): string {
  return issue === "ambiguous" ? "matches multiple households"
    : issue === "self" ? "points back to the same household" : "does not match any household or guest";
}

export function createAvoidTargetResolver(rows: readonly GuestRow[]) {
  const exactIds = new Set<string>();
  const foldedIds = new Map<string, Set<string>>();
  const names = new Map<string, Set<string>>();
  function add(map: Map<string, Set<string>>, alias: string, householdId: string) {
    const key = alias.trim().toLowerCase();
    if (!key) return;
    const ids = map.get(key) ?? new Set<string>();
    ids.add(householdId);
    map.set(key, ids);
  }
  for (const row of rows) {
    if (!row.household_id) continue;
    exactIds.add(row.household_id);
    add(foldedIds, row.household_id, row.household_id);
    add(names, row.name, row.household_id);
  }
  return (row: GuestRow): AvoidTarget | null => {
    const raw = row.avoid_with?.trim();
    if (!raw) return null;
    const alias = raw.toLowerCase();
    const matches = exactIds.has(raw) ? new Set([raw]) : foldedIds.get(alias) ?? names.get(alias);
    if (!matches?.size) return { issue: "missing" };
    if (matches.size !== 1) return { issue: "ambiguous" };
    const [householdId] = matches;
    return householdId === row.household_id ? { issue: "self" } : { householdId };
  };
}

export function requireAvoidTargetForSolver(row: GuestRow, match: AvoidTarget | null): string[] {
  if (!match) return [];
  if ("householdId" in match) return [match.householdId];
  throw new InvalidAvoidTargetError(
    `Avoid target "${row.avoid_with}" for ${row.name || "unnamed guest"} (row ${row.line}) ${describeAvoidTargetIssue(match.issue)}. See Rules → Families and groups, then enter the intended household ID in Guests.`
  );
}

function pairKey(a: string, b: string): string {
  return JSON.stringify(a < b ? [a, b] : [b, a]);
}

export function listAvoidPairModes(rows: readonly GuestRow[]) {
  const pairs = new Map<string, { a: string; b: string; level: AvoidPairMode | "mixed" }>();
  const resolve = createAvoidTargetResolver(rows);
  for (const row of rows) {
    const target = resolve(row);
    if (!target || !("householdId" in target) || !row.household_id) continue;
    const key = pairKey(row.household_id, target.householdId);
    const level = row.avoid_level === "soft" ? "soft" : "hard";
    const previous = pairs.get(key);
    if (!previous) {
      const [a, b] = JSON.parse(key) as [string, string];
      pairs.set(key, { a, b, level });
    } else if (previous.level !== level) {
      previous.level = "mixed";
    }
  }
  return Array.from(pairs, ([key, pair]) => ({ key, ...pair })).sort(
    (a, b) => a.a.localeCompare(b.a) || a.b.localeCompare(b.b)
  );
}

export function updateAvoidPairMode(rows: readonly GuestRow[], key: string, level: AvoidPairMode) {
  const updatedLines = new Set<number>();
  const resolve = createAvoidTargetResolver(rows);
  const guests = rows.map((row) => {
    const target = resolve(row);
    if (!target || !("householdId" in target) || pairKey(row.household_id, target.householdId) !== key) return row;
    if (row.avoid_level === level && !row.avoid_level_defaulted) return row;
    updatedLines.add(row.line);
    return { ...row, avoid_level: level, avoid_level_defaulted: false };
  });
  return { guests, updatedLines };
}
