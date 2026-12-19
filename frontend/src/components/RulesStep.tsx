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
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { computeGuestSummary } from "@/lib/guest-csv";
import { FriendZone, RuleRowItem, useEventStore } from "@/store/useEventStore";

const ZONE_OPTIONS: { value: FriendZone; label: string }[] = [
  { value: "none", label: "None" },
  { value: "stage", label: "Near stage" },
  { value: "dance_floor", label: "Near dance floor" },
  { value: "bar", label: "Near bar" },
  { value: "buffet", label: "Near buffet" },
  { value: "parking", label: "Near parking" },
];

const ELDERS_IDS = new Set([
  "hard_capacity",
  "hard_wheelchair",
  "hard_pin",
  "soft_elder_warmth",
  "soft_speaker",
  "soft_speaker_all",
]);
const FAMILIES_IDS = new Set([
  "hard_avoid",
  "soft_avoid_dist",
  "soft_vip_stage",
  "soft_hh_together",
  "soft_same_side",
  "soft_compactness",
  "soft_move_cost",
]);
const VENUE_IDS = new Set([
  "soft_children_bar",
  "soft_diet_prox",
  "soft_jain_nonveg",
]);

export function RulesStep() {
  const venue = useEventStore((s) => s.venue);
  const guests = useEventStore((s) => s.guests);
  const rules = useEventStore((s) => s.rules);
  const updateRuleRow = useEventStore((s) => s.updateRuleRow);
  const setFriendGroupZone = useEventStore((s) => s.setFriendGroupZone);
  const setActiveStep = useEventStore((s) => s.setActiveStep);

  const summary = useMemo(() => computeGuestSummary(guests), [guests]);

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

  function renderRuleList(rows: RuleRowItem[]) {
    return (
      <div className="divide-y divide-border">
        {rows.map((row) => {
          const isHard = row.type === "hard";
          return (
            <div
              key={row.id}
              className="px-4 py-3 flex flex-wrap items-center justify-between gap-4 hover:bg-ivory/50 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isHard ? (
                  <Tooltip>
                    <TooltipTrigger render={<span className="text-rani" />}>
                      <Lock className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>Always on (hard rule)</TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger render={<span className="text-muted-foreground" />}>
                      <Info className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>Soft preference weighted from 0 to 5</TooltipContent>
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
                  <span className="text-[11px] text-muted-foreground">Fixed</span>
                ) : (
                  <div className="flex items-center gap-3 w-40">
                    <Slider
                      min={0}
                      max={5}
                      step={1}
                      disabled={!row.enabled}
                      value={[row.weight]}
                      onValueChange={(val) => {
                        const next = Array.isArray(val) ? val[0] : val;
                        updateRuleRow(row.id, { weight: Number(next) });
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
                    updateRuleRow(row.id, { enabled: Boolean(checked) })
                  }
                  aria-label={`Toggle ${row.label}`}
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
            <Button
              type="button"
              size="sm"
              onClick={() => setActiveStep("plan")}
              className="aasan-press font-semibold"
            >
              Continue to Plan
            </Button>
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
              {renderRuleList(rules.rows.filter((r) => ELDERS_IDS.has(r.id)))}
            </Card>
          </TabsContent>

          <TabsContent value="families" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {renderRuleList(rules.rows.filter((r) => FAMILIES_IDS.has(r.id)))}
            </Card>
          </TabsContent>

          <TabsContent value="venue" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {renderRuleList(rules.rows.filter((r) => VENUE_IDS.has(r.id)))}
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
