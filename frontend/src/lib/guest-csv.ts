import {
  AgeGroup,
  GuestRow,
  GuestSummaryStats,
  GuestValidationError,
  GuestValidationWarning,
} from "@/types/guest";

export const GUEST_CSV_HEADERS = [
  "household_id",
  "name",
  "age",
  "age_group",
  "side",
  "relation",
  "friend_group",
  "needs",
  "diet",
  "avoid_with",
  "avoid_level",
  "rsvp_at",
] as const;

const VALID_SIDES = new Set(["bride", "groom", "both"]);
const VALID_AGE_GROUPS = new Set(["child", "adult", "senior"]);
const VALID_NEEDS = new Set(["wheelchair", "low_mobility", "none"]);
const VALID_RELATIONS = new Set(["family", "friend", "colleague", "vip"]);
const VALID_DIETS = new Set(["veg", "nonveg", "jain"]);

export function deriveAgeGroup(age: number): AgeGroup {
  if (age <= 12) return "child";
  if (age >= 60) return "senior";
  return "adult";
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseAndValidateGuestsCsv(csvText: string): {
  guests: GuestRow[];
  errors: GuestValidationError[];
  warnings: GuestValidationWarning[];
} {
  const rawLines = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const errors: GuestValidationError[] = [];
  const warnings: GuestValidationWarning[] = [];
  const guests: GuestRow[] = [];

  if (rawLines.length === 0 || !rawLines[0].trim()) {
    errors.push({ line: 1, field: "header", message: "CSV file is empty." });
    return { guests, errors, warnings };
  }

  const headerCells = splitCsvLine(rawLines[0]).map((h) => h.toLowerCase());
  const colIndex: Record<string, number> = {};
  headerCells.forEach((h, idx) => {
    colIndex[h] = idx;
  });

  for (const required of ["household_id", "name", "side"]) {
    if (colIndex[required] === undefined) {
      errors.push({
        line: 1,
        field: required,
        message: `Missing required column "${required}" in header.`,
      });
    }
  }
  if (errors.length > 0) {
    return { guests, errors, warnings };
  }

  const getCell = (cells: string[], col: string): string => {
    const idx = colIndex[col];
    return idx !== undefined ? (cells[idx] ?? "").trim() : "";
  };

  for (let i = 1; i < rawLines.length; i++) {
    const raw = rawLines[i];
    if (!raw.trim()) continue;
    const lineNum = i + 1;
    const cells = splitCsvLine(raw);

    const household_id = getCell(cells, "household_id");
    const name = getCell(cells, "name");
    const ageRaw = getCell(cells, "age");
    const ageGroupRaw = getCell(cells, "age_group").toLowerCase();
    const side = getCell(cells, "side").toLowerCase();
    const relation = getCell(cells, "relation").toLowerCase();
    const friend_group = getCell(cells, "friend_group");
    const needsRaw = getCell(cells, "needs").toLowerCase();
    const dietRaw = getCell(cells, "diet").toLowerCase();
    const avoid_with = getCell(cells, "avoid_with");
    let avoid_level = getCell(cells, "avoid_level").toLowerCase();
    const rsvp_at = getCell(cells, "rsvp_at");

    let age: number | null = null;
    if (ageRaw !== "") {
      const parsedAge = Number(ageRaw);
      if (!Number.isFinite(parsedAge) || parsedAge < 0 || !Number.isInteger(parsedAge)) {
        errors.push({
          line: lineNum,
          field: "age",
          message: `Invalid age "${ageRaw}".`,
        });
      } else {
        age = parsedAge;
      }
    }

    let age_group: AgeGroup | "" = "";
    if (ageGroupRaw !== "") {
      if (VALID_AGE_GROUPS.has(ageGroupRaw)) {
        age_group = ageGroupRaw as AgeGroup;
        if (age !== null && deriveAgeGroup(age) !== age_group) {
          warnings.push({
            line: lineNum,
            field: "age_group",
            message: `age ${age} but age_group ${age_group}.`,
          });
        }
      } else {
        errors.push({
          line: lineNum,
          field: "age_group",
          message: `Unknown age_group "${ageGroupRaw}". Expected child, adult, or senior.`,
        });
      }
    } else if (age !== null) {
      age_group = deriveAgeGroup(age);
    }

    if (!household_id) {
      errors.push({
        line: lineNum,
        field: "household_id",
        message: "Missing household_id.",
      });
    }

    if (!name) {
      errors.push({
        line: lineNum,
        field: "name",
        message: "Missing name.",
      });
    }

    if (!VALID_SIDES.has(side)) {
      errors.push({
        line: lineNum,
        field: "side",
        message: `Unknown side "${side || "(empty)"}". Expected bride, groom, or both.`,
      });
    }

    const needs = needsRaw === "" ? "none" : needsRaw;
    if (needsRaw !== "" && !VALID_NEEDS.has(needsRaw)) {
      errors.push({
        line: lineNum,
        field: "needs",
        message: `needs "${needsRaw}" is not one of wheelchair, low_mobility, none.`,
      });
    }

    if (!VALID_RELATIONS.has(relation)) {
      errors.push({
        line: lineNum,
        field: "relation",
        message: `relation "${relation || "(empty)"}" is not one of family, friend, colleague, vip.`,
      });
    }

    const diet = dietRaw === "" ? "veg" : dietRaw;
    if (dietRaw !== "" && !VALID_DIETS.has(dietRaw)) {
      errors.push({
        line: lineNum,
        field: "diet",
        message: `diet "${dietRaw}" is not one of veg, nonveg, jain.`,
      });
    }

    if (rsvp_at !== "" && Number.isNaN(Date.parse(rsvp_at))) {
      errors.push({
        line: lineNum,
        field: "rsvp_at",
        message: `rsvp_at "${rsvp_at}" is not a timestamp.`,
      });
    }

    if (avoid_level !== "" && !avoid_with) {
      warnings.push({
        line: lineNum,
        field: "avoid_level",
        message: "avoid_level without avoid_with.",
      });
    }

    let avoid_level_defaulted = false;
    if (avoid_with !== "" && avoid_level === "") {
      avoid_level = "soft";
      avoid_level_defaulted = true;
      warnings.push({
        line: lineNum,
        field: "avoid_level",
        message: "avoid_with without avoid_level (defaulted to soft).",
      });
    }

    guests.push({
      line: lineNum,
      household_id,
      name,
      age,
      age_group,
      side,
      relation,
      friend_group,
      needs,
      diet,
      avoid_with,
      avoid_level,
      avoid_level_defaulted,
      rsvp_at,
    });
  }

  // Cross-row checks: duplicate names, self-avoid, avoid_with pointing to nobody,
  // child-only households, and >2 wheelchair users in one household
  const seenNames = new Map<string, number>();
  const validHouseholds = new Set<string>();
  const validNames = new Set<string>();
  const hhMembers = new Map<string, GuestRow[]>();

  for (const g of guests) {
    if (g.household_id) {
      validHouseholds.add(g.household_id.toLowerCase());
      const list = hhMembers.get(g.household_id) ?? [];
      list.push(g);
      hhMembers.set(g.household_id, list);
    }
    if (g.name) {
      const key = g.name.toLowerCase();
      validNames.add(key);
      const firstLine = seenNames.get(key);
      if (firstLine !== undefined) {
        errors.push({
          line: g.line,
          field: "name",
          message: `Duplicate name "${g.name}" (first seen on line ${firstLine}).`,
        });
      } else {
        seenNames.set(key, g.line);
      }
    }
  }

  for (const g of guests) {
    if (g.avoid_with) {
      const target = g.avoid_with.toLowerCase();
      if (
        (g.household_id && target === g.household_id.toLowerCase()) ||
        (g.name && target === g.name.toLowerCase())
      ) {
        errors.push({
          line: g.line,
          field: "avoid_with",
          message: `household ${g.household_id || g.name} avoids itself.`,
        });
      } else if (!validHouseholds.has(target) && !validNames.has(target)) {
        errors.push({
          line: g.line,
          field: "avoid_with",
          message: `avoid_with "${g.avoid_with}" does not match any household_id or guest name.`,
        });
      }
    }
  }

  for (const [hhId, members] of hhMembers.entries()) {
    const firstLine = members[0].line;
    if (members.length > 0 && members.every((m) => m.age_group === "child")) {
      warnings.push({
        line: firstLine,
        field: "household_id",
        message: `household ${hhId} has only children.`,
      });
    }
    const wcCount = members.filter((m) => m.needs === "wheelchair").length;
    if (wcCount > 2) {
      warnings.push({
        line: firstLine,
        field: "needs",
        message: `${wcCount} wheelchair users in household ${hhId}.`,
      });
    }
  }

  return { guests, errors, warnings };
}

export function computeGuestSummary(guests: GuestRow[]): GuestSummaryStats {
  const householdCounts = new Map<string, number>();
  const validHouseholds = new Set<string>();
  const validNames = new Set<string>();
  for (const g of guests) {
    if (g.household_id) validHouseholds.add(g.household_id.toLowerCase());
    if (g.name) validNames.add(g.name.toLowerCase());
  }

  let seniors = 0;
  let children = 0;
  let wheelchair = 0;
  let vip = 0;
  let avoidPairs = 0;

  for (const g of guests) {
    if (g.household_id) {
      householdCounts.set(g.household_id, (householdCounts.get(g.household_id) ?? 0) + 1);
    }
    if (g.age_group === "senior") seniors++;
    if (g.age_group === "child") children++;
    if (g.needs === "wheelchair") wheelchair++;
    if (g.relation === "vip") vip++;
    if (g.avoid_with && g.avoid_level && !g.avoid_level_defaulted) {
      const target = g.avoid_with.toLowerCase();
      const targetExists = validHouseholds.has(target) || validNames.has(target);
      const isSelf =
        (g.household_id && target === g.household_id.toLowerCase()) ||
        (g.name && target === g.name.toLowerCase());
      if (targetExists && !isSelf) {
        avoidPairs++;
      }
    }
  }

  let largestHousehold = 0;
  for (const count of householdCounts.values()) {
    if (count > largestHousehold) largestHousehold = count;
  }

  return {
    totalGuests: guests.length,
    households: householdCounts.size,
    seniors,
    children,
    wheelchair,
    vip,
    avoidPairs,
    largestHousehold,
  };
}

export function buildGuestTemplateCsv(): string {
  const header = GUEST_CSV_HEADERS.join(",");
  const sampleRows = [
    "H001,Aarav Sharma,42,adult,bride,vip,,none,veg,,,2026-12-10T10:00:00+05:30",
    "H001,Meera Sharma,39,adult,bride,vip,,none,veg,,,2026-12-10T10:00:00+05:30",
    "H001,Dadi Sharma,74,senior,bride,family,,wheelchair,veg,,,2026-12-10T10:00:00+05:30",
    "H002,Rohan Verma,46,adult,groom,family,,none,nonveg,H003,hard,2026-12-11T14:30:00+05:30",
    "H003,Karan Verma,48,adult,groom,family,,none,veg,H002,hard,2026-12-12T09:15:00+05:30",
  ];
  return [header, ...sampleRows].join("\n");
}

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
  "Krishna", "Ishaan", "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Myra",
  "Pari", "Anika", "Navya", "Riya", "Rohan", "Karan", "Neha", "Pooja",
  "Vikram", "Sneha", "Rajesh", "Sunita", "Deepak", "Kavita", "Amit", "Nisha",
];

const LAST_NAMES = [
  "Kapoor", "Malhotra", "Sengupta", "Sharma", "Verma", "Gupta", "Patel", "Mehta",
  "Nair", "Iyer", "Rao", "Joshi", "Kulkarni", "Bhat", "Desai", "Chopra",
];

export function generateSyntheticGuests(targetCount = 400): GuestRow[] {
  const guests: GuestRow[] = [];
  const householdSizes = [2, 3, 4, 4, 5, 6];
  let hhIndex = 1;
  let lineNum = 2;
  let nameCounter = 0;

  while (guests.length < targetCount) {
    const remaining = targetCount - guests.length;
    const rawSize = householdSizes[(hhIndex - 1) % householdSizes.length];
    const size = Math.min(rawSize, remaining);
    const household_id = `H${String(hhIndex).padStart(3, "0")}`;
    const lastName = LAST_NAMES[(hhIndex - 1) % LAST_NAMES.length];
    const side = hhIndex % 7 === 0 ? "both" : hhIndex % 2 === 0 ? "groom" : "bride";
    const relation =
      hhIndex <= 6
        ? "vip"
        : hhIndex % 5 === 0
        ? "friend"
        : hhIndex % 9 === 0
        ? "colleague"
        : "family";
    const diet = hhIndex % 6 === 0 ? "jain" : hhIndex % 3 === 0 ? "nonveg" : "veg";

    for (let m = 0; m < size; m++) {
      const first = FIRST_NAMES[nameCounter % FIRST_NAMES.length];
      const suffix = String.fromCharCode(65 + (Math.floor(nameCounter / FIRST_NAMES.length) % 26));
      const name = `${first} ${suffix}${hhIndex}. ${lastName}`;
      nameCounter++;

      let age = 34;
      if (m === 0 && hhIndex % 4 === 0) age = 68 + (hhIndex % 12);
      else if (m === size - 1 && size >= 4 && hhIndex % 3 === 0) age = 5 + (hhIndex % 7);
      else age = 22 + ((hhIndex + m * 7) % 32);

      const age_group = deriveAgeGroup(age);
      const needs =
        age_group === "senior" && hhIndex % 8 === 0
          ? "wheelchair"
          : age_group === "senior" && hhIndex % 4 === 0
          ? "low_mobility"
          : "none";

      const avoid_with =
        hhIndex === 10 && m === 0 ? "H011" : hhIndex === 11 && m === 0 ? "H010" : "";
      const avoid_level = avoid_with ? "hard" : "";

      guests.push({
        line: lineNum++,
        household_id,
        name,
        age,
        age_group,
        side,
        relation,
        friend_group: relation === "friend" ? `FG${(hhIndex % 4) + 1}` : "",
        needs,
        diet,
        avoid_with,
        avoid_level,
        rsvp_at: `2026-12-${String(((hhIndex - 1) % 15) + 1).padStart(2, "0")}T10:00:00+05:30`,
      });
    }
    hhIndex++;
  }

  return guests;
}
