"use client";

import React, { useMemo } from "react";
import { toast } from "sonner";
import { Info, Lock, UtensilsCrossed, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { computeGuestSummary } from "@/lib/guest-csv";
import { createAvoidTargetResolver, describeAvoidTargetIssue, listAvoidPairModes, updateAvoidPairMode, type AvoidPairMode } from "@/lib/avoid-pair-modes";
import { DEFAULT_RULE_PACK } from "@/engine/rules";
import type { RulePack } from "@/engine/models";
import { type ChildSpacingConfig, FriendZone, useEventStore } from "@/store/useEventStore";

type RuleTabId = "elders" | "families" | "venue";

interface EngineRuleMeta {
  storeId: string;
  label: string;
  tooltip: string;
  tab: RuleTabId;
}

const HARD_RULE_META: Record<keyof RulePack["hard"], EngineRuleMeta> = {
  capacity: {
    storeId: "hard_capacity",
    label: "Table capacity (seated <= seats)",
    tooltip: "No table can hold more guests than its seat count.",
    tab: "elders",
  },
  wheelchair: {
    storeId: "hard_wheelchair",
    label: "Wheelchair spots + clear 0.9 m route",
    tooltip: "Every wheelchair user needs a matching spot and clear access route.",
    tab: "elders",
  },
  lockedPin: {
    storeId: "hard_pin",
    label: "Pinned seats stay locked",
    tooltip: "Pinned guests or tables never move during solving or replanning.",
    tab: "elders",
  },
  avoidPair: {
    storeId: "hard_avoid",
    label: "Hard avoid pairs never share a table",
    tooltip: "Hard pairs must be separated. Change an individual pair’s mode below.",
    tab: "families",
  },
};

const SOFT_RULE_META: Record<keyof RulePack["soft"], EngineRuleMeta> = {
  elderWarmth: {
    storeId: "soft_elder_warmth",
    label: "Elder / mobility at warm tables",
    tooltip: "Prefers tables near heaters and away from cold draughts for seniors.",
    tab: "elders",
  },
  speakerNoise: {
    storeId: "soft_speaker",
    label: "Seniors away from speakers",
    tooltip: "Keeps senior guests farther from speakers and DJ setups.",
    tab: "elders",
  },
  speakerNoiseAll: {
    storeId: "soft_speaker_all",
    label: "Speaker noise (all guests)",
    tooltip: "Mildly prefers quieter tables away from speakers for everyone.",
    tab: "elders",
  },
  avoidDistance: {
    storeId: "soft_avoid_dist",
    label: "Avoid pairs as far apart as possible",
    tooltip: "Maximizes distance between soft-avoid households.",
    tab: "families",
  },
  vipStage: {
    storeId: "soft_vip_stage",
    label: "VIP / close family near stage",
    tooltip: "Seats VIP and close family households closer to the stage.",
    tab: "families",
  },
  householdTogether: {
    storeId: "soft_hh_together",
    label: "Split households at adjacent tables",
    tooltip: "Keeps split oversized households at neighbouring tables.",
    tab: "families",
  },
  sameSideAge: {
    storeId: "soft_same_side",
    label: "Same side & friend groups together",
    tooltip: "Clusters bride/groom sides and friend groups together.",
    tab: "families",
  },
  clusterCompactness: {
    storeId: "soft_compactness",
    label: "Cluster compactness (side & friend groups)",
    tooltip: "Minimizes average distance between tables of the same side/group.",
    tab: "families",
  },
  moveCost: {
    storeId: "soft_move_cost",
    label: "Replan move cost (minimise moves)",
    tooltip: "Penalizes moving already-seated households during replanning.",
    tab: "families",
  },
  childrenFromBar: {
    storeId: "soft_children_bar",
    label: "Children away from bar",
    tooltip: "Seats households with children farther from the bar.",
    tab: "venue",
  },
  dietProximity: {
    storeId: "soft_diet_prox",
    label: "Diet proximity to matching buffet",
    tooltip: "Seats guests closer to buffets matching their majority diet.",
    tab: "venue",
  },
  jainFarNonveg: {
    storeId: "soft_jain_nonveg",
    label: "Jain households far from non-veg & bar",
    tooltip: "Keeps Jain households farther from non-veg buffets and the bar.",
    tab: "venue",
  },
};

interface DisplayRuleItem {
  engineId: string;
  storeId: string;
  label: string;
  tooltip: string;
  tab: RuleTabId;
  type: "hard" | "soft";
  weight: number;
  enabled: boolean;
}

const ZONE_OPTIONS: { value: FriendZone; label: string }[] = [
  { value: "none", label: "None" },
  { value: "stage", label: "Near stage" },
  { value: "dance_floor", label: "Near dance floor" },
  { value: "bar", label: "Near bar" },
  { value: "buffet", label: "Near buffet" },
  { value: "parking", label: "Near parking" },
];

const CHILD_SPACING_DEFAULT: ChildSpacingConfig = {
  enabled: false,
  mode: "soft",
  target: "open_side",
  minMeters: 2,
};

export function RulesStep() {
  const venue = useEventStore((s) => s.venue);
  const guests = useEventStore((s) => s.guests);
  const rules = useEventStore((s) => s.rules);
  const updateRuleRow = useEventStore((s) => s.updateRuleRow);
  const setFriendGroupZone = useEventStore((s) => s.setFriendGroupZone);
  const setChildSpacing = useEventStore((s) => s.setChildSpacing);
  const currentChairDepth = useEventStore((s) => s.clearances.chairDepth);
  const childSpacing = rules.childSpacing ?? { ...CHILD_SPACING_DEFAULT, seatPaddingM: currentChairDepth };
  const savedChildPadding = childSpacing.seatPaddingM ?? 0.5;
  const hasChildSpacingTarget = venue.objects.some((object) => object.type === childSpacing.target);
  const setActiveStep = useEventStore((s) => s.setActiveStep);

  const summary = useMemo(() => computeGuestSummary(guests), [guests]);
  const avoidPairModes = useMemo(() => listAvoidPairModes(guests), [guests]);
  const unresolvedAvoids = useMemo(() => {
    const resolve = createAvoidTargetResolver(guests);
    return guests.flatMap((row) => {
      const outcome = resolve(row);
      return outcome && "issue" in outcome ? [{ row, issue: outcome.issue }] : [];
    });
  }, [guests]);

  function changeAvoidPairMode(key: string, level: AvoidPairMode) {
    const state = useEventStore.getState();
    const { guests: next, updatedLines } = updateAvoidPairMode(state.guests, key, level);
    if (updatedLines.size === 0) return;
    state.setGuests(next, state.guestErrors, state.guestWarnings.filter(
      (warning) => warning.field !== "avoid_level" || !updatedLines.has(warning.line)
        || !warning.message.includes("defaulted to soft")
    ));
    // The existing result was solved with different pair constraints.
    if (state.latestPlan) state.setLatestPlan(null, null);
    toast.success("Avoid-pair mode updated. Generate a new plan to apply it.");
  }

  // Derive visible rules directly from engine DEFAULT_RULE_PACK (single source of truth)
  const displayRules = useMemo<DisplayRuleItem[]>(() => {
    const storeById = new Map(rules.rows.map((r) => [r.id, r]));
    const items: DisplayRuleItem[] = [];

    for (const key of Object.keys(DEFAULT_RULE_PACK.hard) as (keyof RulePack["hard"])[]) {
      const meta = HARD_RULE_META[key];
      if (!meta) continue;
      items.push({
        engineId: `hard.${key}`,
        storeId: meta.storeId,
        label: meta.label,
        tooltip: meta.tooltip,
        tab: meta.tab,
        type: "hard",
        weight: 5,
        enabled: true,
      });
    }

    for (const key of Object.keys(DEFAULT_RULE_PACK.soft) as (keyof RulePack["soft"])[]) {
      const meta = SOFT_RULE_META[key];
      if (!meta) continue;
      const storeRow = storeById.get(meta.storeId);
      const packDefaultScaled = Math.round((DEFAULT_RULE_PACK.soft[key] ?? 0) * 3);
      items.push({
        engineId: `soft.${key}`,
        storeId: meta.storeId,
        label: meta.label,
        tooltip: meta.tooltip,
        tab: meta.tab,
        type: "soft",
        weight: storeRow?.weight ?? packDefaultScaled,
        enabled: storeRow?.enabled ?? true,
      });
    }

    return items;
  }, [rules.rows]);

  const friendGroups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of guests) {
      const fg = g.friend_group?.trim();
      if (fg) counts.set(fg, (counts.get(fg) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [guests]);

  const buffets = useMemo(
    () => venue.objects.filter((o) => o.type === "buffet"),
    [venue.objects]
  );

  function applyPreset(preset: "seniors" | "balanced" | "social") {
    const map: Record<string, number> =
      preset === "seniors"
        ? {
            soft_elder_warmth: 5,
            soft_speaker: 5,
            soft_speaker_all: 2,
            soft_same_side: 2,
            soft_compactness: 1,
            soft_vip_stage: 3,
          }
        : preset === "social"
        ? {
            soft_elder_warmth: 3,
            soft_speaker: 3,
            soft_speaker_all: 1,
            soft_same_side: 5,
            soft_compactness: 4,
            soft_vip_stage: 4,
          }
        : {
            soft_elder_warmth: 4,
            soft_speaker: 5,
            soft_speaker_all: 1,
            soft_same_side: 3,
            soft_compactness: 2,
            soft_vip_stage: 3,
          };

    for (const [id, weight] of Object.entries(map)) {
      updateRuleRow(id, { weight, enabled: true });
    }
    toast.success(`Applied "${preset === "seniors" ? "Seniors first" : preset === "social" ? "Social" : "Balanced"}" preset`);
  }

  function renderRuleList(rows: DisplayRuleItem[]) {
    return (
      <div className="divide-y divide-border">
        {rows.map((row) => {
          const isHard = row.type === "hard";
          return (
            <div
              key={row.engineId}
              data-rule-id={row.engineId}
              data-rule-type={row.type}
              data-rule-weight={isHard ? "fixed" : String(row.weight)}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 hover:bg-ivory/50 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isHard ? (
                  <Tooltip>
                    <TooltipTrigger render={<span className="text-rani" />}>
                      <Lock className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>Always on (hard rule): {row.tooltip}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger render={<span className="text-muted-foreground" />}>
                      <Info className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>{row.tooltip}</TooltipContent>
                  </Tooltip>
                )}
                <span className="text-xs font-medium text-ink">{row.label}</span>
                <Badge
                  variant={isHard ? "destructive" : "secondary"}
                  className="text-[10px] uppercase"
                >
                  {row.type}
                </Badge>
              </div>

              <div className="flex items-center gap-4">
                {isHard ? (
                  row.engineId === "hard.avoidPair" ? (
                    <a href="#avoid-pair-modes" className="text-[11px] font-medium text-peacock underline">
                      Edit modes by pair
                    </a>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">Fixed</span>
                  )
                ) : (
                  <div className="flex items-center gap-3 w-40">
                    <Slider
                      min={0}
                      max={5}
                      step={1}
                      disabled={!row.enabled}
                      value={[row.weight]}
                      aria-label={`Weight for ${row.engineId}`}
                      onValueChange={(val) => {
                        const next = Array.isArray(val) ? val[0] : val;
                        updateRuleRow(row.storeId, { weight: Number(next) });
                      }}
                    />
                    <span className="w-4 text-right tabular-nums text-xs font-bold text-ink">
                      {row.weight}
                    </span>
                  </div>
                )}
                <Switch
                  checked={row.enabled}
                  disabled={isHard}
                  onCheckedChange={(checked) =>
                    updateRuleRow(row.storeId, { enabled: Boolean(checked) })
                  }
                  aria-label={`Toggle ${row.label} (${row.engineId})`}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto bg-ivory p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Rules</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Choose a preset or tune individual weights, friend zones, and buffets.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyPreset("seniors")}
              className="aasan-press"
            >
              Seniors first
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyPreset("balanced")}
              className="aasan-press"
            >
              Balanced
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyPreset("social")}
              className="aasan-press"
            >
              Social
            </Button>
            {guests.length === 0 ? (
              <Tooltip>
                <TooltipTrigger render={<span className="inline-flex" />}>
                  <Button
                    type="button"
                    size="sm"
                    disabled
                    className="aasan-press font-semibold"
                  >
                    Continue to Plan
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Upload guests or load demo to continue</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => setActiveStep("plan")}
                className="aasan-press font-semibold"
              >
                Continue to Plan
              </Button>
            )}
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Seniors", value: summary.seniors },
            { label: "Wheelchair", value: summary.wheelchair },
            { label: "Avoid Pairs", value: summary.avoidPairs },
            { label: "Groups (Households)", value: summary.households },
          ].map((item) => (
            <Card key={item.label} className="aasan-card-hover py-0">
              <CardContent className="px-3.5 py-2.5">
                <p className="text-[11px] text-muted-foreground">{item.label}</p>
                <p className="text-lg font-bold tabular-nums text-ink">{item.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Grouped Rules Tabs */}
        <Tabs defaultValue="elders" className="space-y-3">
          <TabsList className="bg-surface-muted">
            <TabsTrigger value="elders" className="text-xs">
              Elders and access
            </TabsTrigger>
            <TabsTrigger value="families" className="text-xs">
              Families and groups
            </TabsTrigger>
            <TabsTrigger value="venue" className="text-xs">
              Venue and food
            </TabsTrigger>
          </TabsList>

          <TabsContent value="elders" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {renderRuleList(displayRules.filter((r) => r.tab === "elders"))}
            </Card>
          </TabsContent>

          <TabsContent value="families" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {renderRuleList(displayRules.filter((r) => r.tab === "families"))}
            </Card>
            <Card id="avoid-pair-modes" className="mt-3 py-0 overflow-hidden">
              <CardHeader className="border-b border-border px-4 py-3">
                <CardTitle className="text-xs font-semibold">Avoid-pair modes</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Hard: never share a table. Soft: prefer seats farther apart when the distance rule is enabled.
                </p>
              </CardHeader>
              {unresolvedAvoids.length > 0 && (
                <div role="alert" className="space-y-1 px-4 pt-3 text-xs text-destructive">
                  <p>Confirm the exact household ID in Guests for these avoid targets before generating a plan:</p>
                  <ul className="max-h-28 list-disc space-y-0.5 overflow-y-auto pl-4">
                    {unresolvedAvoids.map(({ row, issue }, index) => (
                      <li key={`${row.line}:${index}`}>
                        {row.name || "Unnamed guest"} (row {row.line}): “{row.avoid_with}” {describeAvoidTargetIssue(issue)}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {avoidPairModes.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground">
                  {unresolvedAvoids.length ? "No resolved avoid pairs in the guest list." : "No avoid pairs in the guest list."}
                </p>
              ) : (
                <CardContent className="divide-y divide-border px-4">
                  {avoidPairModes.map(({ key, a, b, level }) => (
                    <div key={key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                      <span className="text-xs font-medium text-ink">{a} / {b}</span>
                      <Select
                        value={level}
                        onValueChange={(next) => {
                          if (next === "hard" || next === "soft") changeAvoidPairMode(key, next);
                        }}
                      >
                        <SelectTrigger size="sm" className="w-40 text-xs" aria-label={`Mode for avoid pair ${a} and ${b}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {level === "mixed" && <SelectItem value="mixed" disabled>Mixed (Hard applied)</SelectItem>}
                          <SelectItem value="hard">Hard</SelectItem>
                          <SelectItem value="soft">Soft</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="venue" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {renderRuleList(displayRules.filter((r) => r.tab === "venue"))}
            </Card>
            <Card className="mt-3 py-0 overflow-hidden">
              <CardHeader className="border-b border-border px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <CardTitle id="child-spacing-label" className="text-xs font-semibold">Children away from openings</CardTitle>
                  <Switch
                    aria-labelledby="child-spacing-label"
                    checked={childSpacing.enabled}
                    onCheckedChange={(enabled) => setChildSpacing({ ...childSpacing, enabled })}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Measured from the seating footprint to the nearest selected opening.
                </p>
              </CardHeader>
              <CardContent className="px-4 py-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <span id="child-spacing-target" className="text-xs font-medium">Opening</span>
                    <Select
                      value={childSpacing.target}
                      onValueChange={(target) => {
                        if (target === "open_side" || target === "gate") setChildSpacing({ ...childSpacing, target });
                      }}
                    >
                      <SelectTrigger aria-labelledby="child-spacing-target" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open_side">Open Side</SelectItem>
                        <SelectItem value="gate">Entry Gate</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="child-spacing-meters" className="text-xs font-medium">Minimum distance (m)</label>
                    <Input
                      key={childSpacing.minMeters}
                      id="child-spacing-meters"
                      type="number"
                      min={0.1}
                      max={100}
                      step={0.1}
                      defaultValue={childSpacing.minMeters}
                      onBlur={(event) => {
                        const value = event.currentTarget.valueAsNumber;
                        if (!Number.isFinite(value) || value < 0.1 || value > 100) {
                          event.currentTarget.value = String(childSpacing.minMeters);
                          return;
                        }
                        if (value !== childSpacing.minMeters) setChildSpacing({ ...childSpacing, minMeters: value });
                      }}
                      onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
                    />
                  </div>
                  <div className="space-y-1">
                    <span id="child-spacing-mode" className="text-xs font-medium">Mode</span>
                    <Select
                      value={childSpacing.mode}
                      onValueChange={(mode) => {
                        if (mode === "soft" || mode === "hard") setChildSpacing({ ...childSpacing, mode });
                      }}
                    >
                      <SelectTrigger aria-labelledby="child-spacing-mode" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="soft">Soft · prefer the minimum</SelectItem>
                        <SelectItem value="hard">Hard · require the minimum</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Saved chair clearance: {savedChildPadding} m</span>
                  {savedChildPadding !== currentChairDepth && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setChildSpacing({ ...childSpacing, seatPaddingM: currentChairDepth })}
                    >
                      Use current chair depth ({currentChairDepth} m)
                    </Button>
                  )}
                </div>
                {childSpacing.enabled && !hasChildSpacingTarget && (
                  <p role="status" className="mt-2 text-xs text-muted-foreground">
                    No matching opening in this venue. This rule does not apply until you add one.
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Friend Groups & Buffets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="py-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 border-b border-border flex-row items-center gap-2 space-y-0">
              <Users className="size-3.5 text-peacock" />
              <CardTitle className="text-xs font-semibold">
                Friend Groups ({friendGroups.length})
              </CardTitle>
            </CardHeader>
            {friendGroups.length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">
                No `friend_group` values found in the current guest list.
              </p>
            ) : (
              <CardContent className="p-3 grid gap-2">
                {friendGroups.map(([group, count]) => (
                  <div
                    key={group}
                    className="rounded-lg border border-border bg-ivory/40 px-3 py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-ink">{group}</span>
                      <span className="ml-2 text-muted-foreground tabular-nums">
                        ({count} guests)
                      </span>
                    </div>
                    <Select
                      value={rules.friendGroupZones[group] ?? "none"}
                      onValueChange={(val) => {
                        if (val) setFriendGroupZone(group, val as FriendZone);
                      }}
                    >
                      <SelectTrigger className="h-8 w-40 text-xs bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card text-foreground border border-border">
                        {ZONE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>

          <Card className="py-0 overflow-hidden">
            <CardHeader className="px-4 py-2.5 border-b border-border flex-row items-center gap-2 space-y-0">
              <UtensilsCrossed className="size-3.5 text-marigold" />
              <CardTitle className="text-xs font-semibold">
                Buffets ({buffets.length})
              </CardTitle>
            </CardHeader>
            {buffets.length === 0 ? (
              <p className="p-4 text-xs text-muted-foreground">
                No buffets in the venue. Diet proximity rules will be skipped.
              </p>
            ) : (
              <CardContent className="p-3 grid gap-2">
                {buffets.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-border bg-ivory/40 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-ink">
                      {b.label || b.id}{" "}
                      <span className="text-muted-foreground font-normal">({b.id})</span>
                    </span>
                    <Badge variant="secondary" className="uppercase text-[10px]">
                      Serves: {b.serves ?? "both"}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </main>
  );
}
