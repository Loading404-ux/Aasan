"use client";

import { create } from "zustand";
import { GuestRow, GuestValidationError, GuestValidationWarning } from "@/types/guest";
import { PaletteItem, VenueData, VenueObject } from "@/types/venue";
import {
  applyWallAnchor,
  attachDefaultWallAnchor,
  autoAnchorLegacyWallObjects,
  clampToVenue,
  DEFAULT_VENUE,
  generateNextId,
  isRoutedAisle,
  isWallObjectType,
} from "@/lib/venue-utils";
import { DJ_DOES_NOT_FIT, duplicateDjLayout, findDjBooth, findLinkedDjFloor, placeDjLayout, updateDjLayout } from "@/lib/dj-layout";
import { generateSyntheticGuests } from "@/lib/guest-csv";
import {
  ClearanceConfig,
  DEFAULT_CLEARANCES,
  aislesToPathObjects,
  generateTableLayout,
  LayoutStyle,
  MainAisle,
  reflowAutoTables,
} from "@/lib/table-layout";
import type { ChildSpacingRule, RulePack, SolvePlan } from "@/engine/models";

export type WorkflowStep = "venue" | "guests" | "tables" | "rules" | "plan";

export type FriendZone = "none" | "stage" | "dance_floor" | "bar" | "buffet" | "parking";

export interface RuleRowItem {
  id: string;
  label: string;
  type: "hard" | "soft";
  weight: number; // 0 to 5
  enabled: boolean;
  softKey?: keyof RulePack["soft"];
}

export const DEFAULT_RULE_ROWS: RuleRowItem[] = [
  { id: "hard_capacity", label: "Table capacity (seated <= seats)", type: "hard", weight: 5, enabled: true },
  { id: "hard_avoid", label: "Hard avoid pairs never share a table", type: "hard", weight: 5, enabled: true },
  { id: "hard_wheelchair", label: "Wheelchair spots + clear 0.9 m route", type: "hard", weight: 5, enabled: true },
  { id: "hard_pin", label: "Pinned seats stay locked", type: "hard", weight: 5, enabled: true },
  { id: "soft_elder_warmth", label: "Elder / mobility at warm tables", type: "soft", weight: 3, enabled: true, softKey: "elderWarmth" },
  { id: "soft_avoid_dist", label: "Avoid pairs as far apart as possible", type: "soft", weight: 2, enabled: true, softKey: "avoidDistance" },
  { id: "soft_vip_stage", label: "VIP / close family near stage", type: "soft", weight: 2, enabled: true, softKey: "vipStage" },
  { id: "soft_hh_together", label: "Split households at adjacent tables", type: "soft", weight: 2, enabled: true, softKey: "householdTogether" },
  { id: "soft_same_side", label: "Same side & friend groups together", type: "soft", weight: 3, enabled: true, softKey: "sameSideAge" },
  { id: "soft_compactness", label: "Cluster compactness (side & friend groups)", type: "soft", weight: 2, enabled: true, softKey: "clusterCompactness" },
  { id: "soft_children_bar", label: "Children away from bar", type: "soft", weight: 2, enabled: true, softKey: "childrenFromBar" },
  { id: "soft_diet_prox", label: "Diet proximity to matching buffet", type: "soft", weight: 2, enabled: true, softKey: "dietProximity" },
  { id: "soft_jain_nonveg", label: "Jain households far from non-veg & bar", type: "soft", weight: 2, enabled: true, softKey: "jainFarNonveg" },
  { id: "soft_speaker", label: "Seniors away from speakers", type: "soft", weight: 5, enabled: true, softKey: "speakerNoise" },
  { id: "soft_speaker_all", label: "Speaker noise (all guests)", type: "soft", weight: 1, enabled: true, softKey: "speakerNoiseAll" },
  { id: "soft_move_cost", label: "Replan move cost (minimise moves)", type: "soft", weight: 5, enabled: true, softKey: "moveCost" },
];

export interface TablesDraft {
  venue: VenueData;
  aisles: MainAisle[];
  mode: "keep" | "replace";
  layoutStyle: LayoutStyle;
  guestCount: number;
  seatsPerTable: number;
  bufferPercent: number;
  tableShape: "round" | "rect";
  clearances: ClearanceConfig;
  placedCount: number;
  requestedCount: number;
  totalFittedTables: number;
  totalTablesNeeded: number;
  shortSeats: number;
  orphanIds: string[];
  aisleAreaShare: number;
  tablesWithoutAisles: number;
  tablesWithAisles: number;
  fitMessage: string | null;
}

export interface ChildSpacingConfig extends ChildSpacingRule {
  enabled: boolean;
}

export interface RulesConfig {
  childSpacing?: ChildSpacingConfig;
  rows: RuleRowItem[];
  friendGroupZones: Record<string, FriendZone>;
}

interface EventStoreState {
  activeStep: WorkflowStep;
  venue: VenueData;
  guests: GuestRow[];
  guestErrors: GuestValidationError[];
  guestWarnings: GuestValidationWarning[];
  hasUnknownHinglishCount: boolean;
  rules: RulesConfig;
  latestPlan: SolvePlan | null;
  latestVerify: { valid: boolean; violationCount: number } | null;
  cloudEventId: string | null;
  cloudVersion: number | null;
  draft: TablesDraft | null;
  clearances: ClearanceConfig;
  history: VenueData[];
  future: VenueData[];
  selectedId: string | null;
  snapEnabled: boolean;
  reflowNotice: string | null;
  venueGrowOffer: boolean;

  setActiveStep: (step: WorkflowStep) => void;
  setSelectedId: (id: string | null) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setClearances: (clearances: ClearanceConfig) => void;
  setHasUnknownHinglishCount: (blocked: boolean) => void;

  updateVenueObject: (updated: VenueObject, commitHistory?: boolean) => VenueObject | undefined;
  addVenueObject: (item: PaletteItem, x?: number, y?: number) => void;
  duplicateVenueObject: (obj: VenueObject) => void;
  deleteVenueObject: (id: string) => void;
  updateVenueSize: (width: number, depth: number) => void;
  clearVenue: () => void;
  undo: () => void;
  redo: () => void;

  setGuests: (
    guests: GuestRow[],
    errors: GuestValidationError[],
    warnings?: GuestValidationWarning[]
  ) => void;
  appendGuests: (newGuests: GuestRow[]) => void;
  loadDemo: () => void;

  updateRuleRow: (id: string, patch: Partial<RuleRowItem>) => void;
  setFriendGroupZone: (group: string, zone: FriendZone) => void;
  setChildSpacing: (config: ChildSpacingConfig) => void;
  setLatestPlan: (
    plan: SolvePlan | null,
    verify?: { valid: boolean; violationCount: number } | null
  ) => void;
  setCloudMeta: (eventId: string | null, version: number | null) => void;
  loadFromCloudRecord: (record: {
    eventId: string;
    version: number;
    venue: VenueData;
    guests: GuestRow[];
    rules?: RulesConfig;
    latestPlan?: SolvePlan | null;
  }) => void;

  generateDraft: (params: {
    mode: "keep" | "replace";
    guestCount: number;
    seatsPerTable: number;
    bufferPercent: number;
    tableShape?: "round" | "rect";
    layoutStyle?: LayoutStyle;
    clearances?: ClearanceConfig;
    venueOverride?: VenueData;
    autoAisles?: boolean;
  }) => void;
  discardDraft: () => void;
  applyDraft: () => void;

  reflowConflicts: () => void;
  dismissReflowNotice: () => void;
  dismissVenueGrowOffer: () => void;

  exportEventJson: () => string;
  importEventJson: (raw: unknown) => boolean;
}

const DEFAULT_RULES: RulesConfig = {
  rows: DEFAULT_RULE_ROWS,
  friendGroupZones: {},
};

export const useEventStore = create<EventStoreState>()((set, get) => ({
  activeStep: "venue",
  venue: DEFAULT_VENUE,
  guests: [],
  guestErrors: [],
  guestWarnings: [],
  hasUnknownHinglishCount: false,
  rules: DEFAULT_RULES,
  latestPlan: null,
  latestVerify: null,
  cloudEventId: null,
  cloudVersion: null,
  draft: null,
  clearances: DEFAULT_CLEARANCES,
  history: [],
  future: [],
  selectedId: null,
  snapEnabled: true,
  reflowNotice: null,
  venueGrowOffer: false,

  setActiveStep: (step) => set({ activeStep: step }),
  setSelectedId: (id) => set({ selectedId: id }),
  setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),
  setClearances: (clearances) => set({ clearances }),
  setHasUnknownHinglishCount: (blocked) => set({ hasUnknownHinglishCount: blocked }),

  updateVenueObject: (updated, commitHistory = true) => {
    set((state) => {
      const objects = state.venue.objects;
      const prior = objects.find((obj) => obj.id === updated.id);
      if (prior && findLinkedDjFloor(objects, prior)) return state;
      const booth = prior?.type === "dance_floor" ? findDjBooth(objects, prior.id) : undefined;
      const pair = prior && booth ? updateDjLayout(prior, updated, booth, state.venue) : undefined;
      if (pair === null) return { reflowNotice: DJ_DOES_NOT_FIT };
      return {
        history: commitHistory ? [...state.history.slice(-29), state.venue] : state.history,
        future: commitHistory ? [] : state.future,
        reflowNotice: null,
        venue: {
          ...state.venue,
          objects: objects.map((obj) => obj.id === updated.id ? pair?.floor ?? updated
            : pair && obj.id === pair.booth.id ? pair.booth : obj),
        },
      };
    });
    return get().venue.objects.find((obj) => obj.id === updated.id);
  },

  addVenueObject: (item, x, y) =>
    set((state) => {
      const id = generateNextId(item.type, state.venue.objects);
      const baseObj: VenueObject = {
        id,
        type: item.type,
        shape: item.shape,
        x: x ?? state.venue.width / 2,
        y: y ?? state.venue.depth / 2,
        rotation: 0,
        r: item.defaultR,
        w: item.defaultW,
        d: item.defaultD,
        seats: item.defaultSeats,
        wheelchairSpots: item.defaultWheelchairSpots,
        draught: item.defaultDraught,
        source: item.type === "table" ? "manual" : undefined,
        serves: item.type === "buffet" ? "both" : undefined,
      };
      const newObj = isWallObjectType(item.type)
        ? attachDefaultWallAnchor(baseObj, state.venue.width, state.venue.depth, x, y)
        : clampToVenue(baseObj, state.venue.width, state.venue.depth);
      const pair = item.type === "dance_floor" && item.withDjBooth
        ? placeDjLayout(newObj, state.venue)
        : undefined;
      if (pair === null) return { reflowNotice: DJ_DOES_NOT_FIT };
      const additions = pair ? [pair.floor, pair.booth] : [newObj];
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        selectedId: id,
        reflowNotice: null,
        venue: { ...state.venue, objects: [...state.venue.objects, ...additions] },
      };
    }),

  duplicateVenueObject: (selected) =>
    set((state) => {
      const obj = findLinkedDjFloor(state.venue.objects, selected) ?? selected;
      const id = generateNextId(obj.type, state.venue.objects);
      const copy = clampToVenue(
        {
          ...obj,
          id,
          x: obj.x + 1.5,
          y: obj.y + 1.5,
          source: obj.type === "table" ? "manual" : obj.source,
        },
        state.venue.width,
        state.venue.depth
      );
      const booth = obj.type === "dance_floor" ? findDjBooth(state.venue.objects, obj.id) : undefined;
      const pair = booth ? duplicateDjLayout(obj, copy, booth, state.venue) : undefined;
      if (pair === null) return { reflowNotice: DJ_DOES_NOT_FIT };
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        selectedId: id,
        reflowNotice: null,
        venue: { ...state.venue, objects: [...state.venue.objects, ...(pair ? [pair.floor, pair.booth] : [copy])] },
      };
    }),

  deleteVenueObject: (id) =>
    set((state) => {
      const objects = state.venue.objects;
      const selected = objects.find((obj) => obj.id === id);
      const floorId = (selected && findLinkedDjFloor(objects, selected)?.id) ?? id;
      const remove = (obj: VenueObject) => obj.id === floorId || obj.djFloorId === floorId;
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        selectedId: objects.some((obj) => obj.id === state.selectedId && remove(obj)) ? null : state.selectedId,
        reflowNotice: null,
        venue: { ...state.venue, objects: objects.filter((obj) => !remove(obj)) },
      };
    }),

  updateVenueSize: (width, depth) =>
    set((state) => {
      const grew = width > state.venue.width || depth > state.venue.depth;
      const hasAutoTables = state.venue.objects.some(
        (o) => o.type === "table" && o.source === "auto"
      );
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        reflowNotice: null,
        venueGrowOffer: grew && hasAutoTables ? true : state.venueGrowOffer,
        venue: {
          width,
          depth,
          // Anchored wall objects stay on their wall with the same corner offset.
          // Unanchored objects keep their (x, y) and are flagged Out of bounds if outside.
          objects: state.venue.objects.map((o) =>
            o.anchor ? applyWallAnchor(o, width, depth) : o
          ),
        },
      };
    }),

  clearVenue: () =>
    set((state) => {
      if (state.venue.objects.length === 0) return state;
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        selectedId: null,
        reflowNotice: null,
        venue: { ...state.venue, objects: [] },
      };
    }),

  undo: () =>
    set((state) => {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        venue: previous,
        history: state.history.slice(0, -1),
        future: [state.venue, ...state.future.slice(0, 29)],
        reflowNotice: null,
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      return {
        venue: next,
        history: [...state.history.slice(-29), state.venue],
        future: state.future.slice(1),
        reflowNotice: null,
      };
    }),

  setGuests: (guests, errors, warnings = []) =>
    set({ guests, guestErrors: errors, guestWarnings: warnings }),

  appendGuests: (newGuests) =>
    set((state) => ({
      guests: [...state.guests, ...newGuests],
    })),

  loadDemo: () =>
    set({
      venue: DEFAULT_VENUE,
      guests: generateSyntheticGuests(392),
      guestErrors: [],
      guestWarnings: [],
      hasUnknownHinglishCount: false,
      draft: null,
      latestPlan: null,
      latestVerify: null,
      history: [],
      future: [],
      selectedId: null,
      reflowNotice: null,
    }),

  updateRuleRow: (id, patch) =>
    set((state) => ({
      rules: {
        ...state.rules,
        rows: state.rules.rows.map((r) =>
          r.id === id ? { ...r, ...patch, enabled: r.type === "hard" ? true : patch.enabled ?? r.enabled } : r
        ),
      },
    })),

  setChildSpacing: (config) =>
    set((state) => ({
      rules: {
        ...state.rules,
        childSpacing: { ...config, seatPaddingM: config.seatPaddingM ?? state.rules.childSpacing?.seatPaddingM ?? state.clearances.chairDepth },
      },
      ...(state.rules.childSpacing?.enabled || config.enabled
        ? { latestPlan: null, latestVerify: null }
        : {}),
    })),

  setFriendGroupZone: (group, zone) =>
    set((state) => ({
      rules: {
        ...state.rules,
        friendGroupZones: { ...state.rules.friendGroupZones, [group]: zone },
      },
    })),

  setLatestPlan: (plan, verify = null) =>
    set({ latestPlan: plan, latestVerify: verify }),

  setCloudMeta: (eventId, version) =>
    set({ cloudEventId: eventId, cloudVersion: version }),

  loadFromCloudRecord: (record) => {
    const migrated = autoAnchorLegacyWallObjects(record.venue);
    set({
      cloudEventId: record.eventId,
      cloudVersion: record.version,
      venue: migrated.venue,
      guests: Array.isArray(record.guests) ? record.guests : [],
      guestErrors: [],
      guestWarnings: [],
      rules: record.rules?.rows ? record.rules : DEFAULT_RULES,
      latestPlan: record.latestPlan ?? null,
      latestVerify: record.latestPlan ? { valid: true, violationCount: 0 } : null,
      draft: null,
      history: [],
      future: [],
      selectedId: null,
      venueGrowOffer: false,
      reflowNotice:
        migrated.anchoredIds.length > 0
          ? `Auto-anchored legacy wall objects: ${migrated.anchoredIds.join(", ")}.`
          : null,
    });
  },

  generateDraft: ({
    mode,
    guestCount,
    seatsPerTable,
    bufferPercent,
    tableShape = "round",
    layoutStyle = "tidy",
    clearances,
    venueOverride,
    autoAisles = true,
  }) => {
    const state = get();
    const activeClearances = clearances ?? state.clearances;
    const sourceVenue = venueOverride ?? state.venue;
    const baseVenue = {
      ...sourceVenue,
      objects: sourceVenue.objects.filter((obj) => !(obj.auto && isRoutedAisle(obj))),
    };
    const safeSeats = Math.max(2, seatsPerTable);
    const safeGuests = Math.max(0, guestCount);
    const safeBuffer = Math.max(0, bufferPercent);
    const totalTablesNeeded = Math.ceil(
      (safeGuests * (1 + safeBuffer / 100)) / safeSeats
    );

    const result = generateTableLayout({
      venue: baseVenue,
      mode,
      totalTablesNeeded,
      seatsPerTable: safeSeats,
      guestCount: safeGuests,
      bufferPercent: safeBuffer,
      tableShape,
      layoutStyle,
      clearances: activeClearances,
      autoAisles,
    });

    set({
      clearances: activeClearances,
      draft: {
        venue: result.nextVenue,
        aisles: result.aisles,
        mode,
        layoutStyle,
        guestCount: safeGuests,
        seatsPerTable: safeSeats,
        bufferPercent: safeBuffer,
        tableShape,
        clearances: activeClearances,
        placedCount: result.placedCount,
        requestedCount: result.requestedCount,
        totalFittedTables: result.totalFittedTables,
        totalTablesNeeded: result.totalTablesNeeded,
        shortSeats: result.shortSeats,
        orphanIds: result.orphanIds,
        aisleAreaShare: result.aisleAreaShare,
        tablesWithoutAisles: result.tablesWithoutAisles,
        tablesWithAisles: result.tablesWithAisles,
        fitMessage: result.fitMessage,
      },
    });
  },

  discardDraft: () => set({ draft: null }),

  applyDraft: () =>
    set((state) => {
      if (!state.draft) return state;
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        venue: {
          ...state.draft.venue,
          objects: [
            ...state.draft.venue.objects.filter((obj) => !(obj.auto && isRoutedAisle(obj))),
            ...aislesToPathObjects(state.draft.aisles),
          ],
        },
        draft: null,
        selectedId: null,
        reflowNotice: null,
        activeStep: "venue",
      };
    }),

  reflowConflicts: () =>
    set((state) => {
      const result = reflowAutoTables(state.venue, state.clearances);
      if (result.movedCount === 0) {
        return {
          reflowNotice: result.beforeConflicts > 0
            ? "Re-flow could not reduce the conflicts. The layout is unchanged."
            : "No better arrangement was found. The layout is unchanged.",
        };
      }
      return {
        history: [...state.history.slice(-29), state.venue],
        future: [],
        venue: result.nextVenue,
        venueGrowOffer: false,
        reflowNotice: result.afterConflicts > 0
          ? `Moved ${result.movedCount} auto tables. ${result.afterConflicts} of ${result.beforeConflicts} conflicts remain.`
          : `Moved ${result.movedCount} auto tables. No auto-table conflicts remain.`,
      };
    }),

  dismissReflowNotice: () => set({ reflowNotice: null }),
  dismissVenueGrowOffer: () => set({ venueGrowOffer: false }),

  exportEventJson: () => {
    const state = get();
    return JSON.stringify(
      {
        version: 1,
        venue: state.venue,
        guests: state.guests,
        rules: state.rules,
        latestPlan: state.latestPlan,
      },
      null,
      2
    );
  },

  importEventJson: (raw) => {
    if (!raw || typeof raw !== "object") return false;
    const parsed = raw as {
      venue?: VenueData;
      guests?: GuestRow[];
      rules?: RulesConfig;
      latestPlan?: SolvePlan | null;
    } & VenueData;
    const nextVenue = parsed.venue ?? parsed;
    if (!nextVenue || !Array.isArray(nextVenue.objects)) return false;

    const migrated = autoAnchorLegacyWallObjects(nextVenue);
    set((state) => ({
      history: [...state.history.slice(-29), state.venue],
      future: [],
      venue: migrated.venue,
      guests: Array.isArray(parsed.guests) ? parsed.guests : state.guests,
      guestErrors: Array.isArray(parsed.guests) ? [] : state.guestErrors,
      guestWarnings: [],
      rules: parsed.rules?.rows ? parsed.rules : state.rules,
      latestPlan: parsed.latestPlan ?? null,
      draft: null,
      selectedId: null,
      venueGrowOffer: false,
      reflowNotice:
        migrated.anchoredIds.length > 0
          ? `Auto-anchored legacy wall objects: ${migrated.anchoredIds.join(", ")}.`
          : null,
    }));
    return true;
  },
}));
