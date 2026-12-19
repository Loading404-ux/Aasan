import type { GuestRow } from "../types/guest";

export type AvoidPairMode = "hard" | "soft";

function pairKey(a: string, b: string): string {
  return JSON.stringify(a < b ? [a, b] : [b, a]);
}

export function listAvoidPairModes(rows: readonly GuestRow[]) {
  const pairs = new Map<string, { a: string; b: string; level: AvoidPairMode | "mixed" }>();
  for (const row of rows) {
    if (!row.avoid_with || !row.household_id) continue;
    const key = pairKey(row.household_id, row.avoid_with);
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
  const guests = rows.map((row) => {
    if (!row.avoid_with || pairKey(row.household_id, row.avoid_with) !== key) return row;
    if (row.avoid_level === level && !row.avoid_level_defaulted) return row;
    updatedLines.add(row.line);
    return { ...row, avoid_level: level, avoid_level_defaulted: false };
  });
  return { guests, updatedLines };
}
