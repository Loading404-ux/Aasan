export type AgeGroup = "child" | "adult" | "senior";
export type GuestSide = "bride" | "groom" | "both";
export type GuestRelation = "family" | "friend" | "colleague" | "vip";
export type GuestNeed = "none" | "low_mobility" | "wheelchair";
export type GuestDiet = "veg" | "nonveg" | "jain";
export type AvoidLevel = "" | "hard" | "soft";

export interface GuestRow {
  line: number;
  household_id: string;
  name: string;
  age: number | null;
  age_group: AgeGroup | "";
  side: string;
  relation: string;
  friend_group: string;
  needs: string;
  diet: string;
  avoid_with: string;
  avoid_level: string;
  avoid_level_defaulted?: boolean;
  rsvp_at: string;
}

export interface GuestValidationError {
  line: number;
  field: string;
  message: string;
}

export interface GuestValidationWarning {
  line: number;
  field: string;
  message: string;
}

export interface GuestSummaryStats {
  totalGuests: number;
  households: number;
  seniors: number;
  children: number;
  wheelchair: number;
  vip: number;
  avoidPairs: number;
  largestHousehold: number;
}
