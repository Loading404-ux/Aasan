"use client";

import { childSpacingForSolve } from "@/engine/children-spacing";
import { createAvoidTargetResolver, InvalidAvoidTargetError, requireAvoidTargetForSolver } from "@/lib/avoid-pair-modes";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Play,
  Plus,
  Search,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { SlidingPill } from "@/components/SlidingPill";
import { Textarea } from "@/components/ui/textarea";
import { clampToVenue, detectOverlaps, getRoundTableRadius } from "@/lib/venue-utils";
import { useEventStore } from "@/store/useEventStore";
import { planVenueForSolver } from "@/lib/dj-layout";
import { explainPlacementFromTemplate } from "@/lib/explain-templates";
import type { WarmthOverride } from "@/types/venue";
import type {
  DietType,
  EngineGuest,
  ReplanChange,
  RulePack,
  SolvePlan,
} from "@/engine/models";
import type { GuestRow } from "@/types/guest";

const VenueCanvas = dynamic(
  () => import("@/components/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false }
);

const plan3dEnabled = process.env.NEXT_PUBLIC_ENABLE_3D !== "false";

const VenueScene = dynamic(() => import("@/components/three/VenueScene"), {
  ssr: false,
  loading: () => (
    <p className="p-4 text-sm text-muted-foreground" role="status">
      Loading 3D venue…
    </p>
  ),
});

type ColorMode = "role" | "side" | "friend_group" | "warmth" | "diet";

function guestsToEngine(rows: GuestRow[]): EngineGuest[] {
  const resolveAvoidTarget = createAvoidTargetResolver(rows);
  return rows.map((r, idx) => ({
    id: `g_${r.line}_${idx}`,
    householdId: r.household_id,
    name: r.name,
    age: r.age,
    ageGroup: (r.age_group || "adult") as EngineGuest["ageGroup"],
    side: r.side || "both",
    relation: r.relation || "family",
    friendGroup: r.friend_group || "",
    needs: r.needs && r.needs !== "none" ? [r.needs] : [],
    diet: (r.diet || "veg") as DietType,
    avoidWith: requireAvoidTargetForSolver(r, resolveAvoidTarget(r)),
    avoidLevel: (r.avoid_level || "") as EngineGuest["avoidLevel"],
    rsvpAt: r.rsvp_at || "",
    tags: r.friend_group ? [r.friend_group] : [],
  }));
}

export function PlanStep() {
  const venue = useEventStore((s) => s.venue);
  const guests = useEventStore((s) => s.guests);
  const guestErrors = useEventStore((s) => s.guestErrors);
  const hasUnknownHinglishCount = useEventStore((s) => s.hasUnknownHinglishCount);
  const rules = useEventStore((s) => s.rules);
  const latestPlan = useEventStore((s) => s.latestPlan);
  const latestVerify = useEventStore((s) => s.latestVerify);
  const setLatestPlan = useEventStore((s) => s.setLatestPlan);
  const appendGuests = useEventStore((s) => s.appendGuests);
  const updateVenueObject = useEventStore((s) => s.updateVenueObject);

  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");
  const show3d = plan3dEnabled && viewMode === "3d";
  const [activeTab, setActiveTab] = useState("summary");
  const [solving, setSolving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<ColorMode>("role");
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [guestSearch, setGuestSearch] = useState("");
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  const [replanText, setReplanText] = useState("");
  const [replanning, setReplanning] = useState(false);
  const [replanResult, setReplanResult] = useState<{
    householdsMoved: number;
    changes: ReplanChange[];
  } | null>(null);

  const overlappingIds = useMemo(() => detectOverlaps(venue.objects), [venue.objects]);

  const searchMatches = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    if (!q || !latestPlan) return [];
    const hits: { name: string; householdId: string; tableId: string }[] = [];
    for (const g of latestPlan.groups) {
      const tid = latestPlan.assignments[g.groupId];
      if (!tid) continue;
      for (const m of g.members) {
        if (
          m.name.toLowerCase().includes(q) ||
          g.householdId.toLowerCase().includes(q)
        ) {
          hits.push({ name: m.name, householdId: g.householdId, tableId: tid });
          if (hits.length >= 6) return hits;
        }
      }
    }
    return hits;
  }, [guestSearch, latestPlan]);

  function buildRulePack(): RulePack {
    const soft: RulePack["soft"] = {
      elderWarmth: 1.0,
      avoidDistance: 0.7,
      vipStage: 0.6,
      householdTogether: 0.8,
      sameSideAge: 1.0,
      childrenFromBar: 0.5,
      dietProximity: 0.5,
      jainFarNonveg: 0.6,
      speakerNoise: 1.67,
      speakerNoiseAll: 0.33,
      clusterCompactness: 0.67,
      moveCost: 1.5,
    };

    for (const row of rules.rows) {
      if (row.type === "soft" && row.softKey) {
        soft[row.softKey] = row.enabled ? row.weight / 3 : 0;
      }
    }

    const tagRules: RulePack["tagRules"] = Object.entries(rules.friendGroupZones)
      .filter(([, zone]) => zone !== "none")
      .map(([tag, zone]) => ({
        tag,
        targetType: zone as RulePack["tagRules"][number]["targetType"],
        prefer: "near",
        weight: 1.0,
        reasonCode: "FRIEND_GROUP_ZONE",
      }));

    const childSpacing = childSpacingForSolve(rules.childSpacing);
    return {
      ...(childSpacing ? { childSpacing } : {}),
      hard: { capacity: true, avoidPair: true, wheelchair: true, lockedPin: true },
      soft,
      tagRules,
    };
  }

  async function handleGeneratePlan() {
    if (hasUnknownHinglishCount) {
      setErrorMessage("A Hinglish household has an unknown count. Confirm it in Guests first.");
      return;
    }
    if (guests.length === 0) {
      setErrorMessage("Load or upload guests in the Guests step first.");
      return;
    }
    if (guestErrors.length > 0) {
      setErrorMessage(`Fix ${guestErrors.length} CSV validation errors in Guests first.`);
      return;
    }

    setSolving(true);
    setErrorMessage(null);
    setReplanResult(null);
    setAiExplanation(null);

    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venue: planVenueForSolver(venue),
          guests: guestsToEngine(guests),
          rulePack: buildRulePack(),
          timeBudgetMs: 8000,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        message?: string;
        plan?: SolvePlan;
        verification?: { valid: boolean; violations: unknown[] };
      };

      if (!data.ok || !data.plan) {
        setErrorMessage(data.message ?? "Could not generate a valid plan.");
        toast.error(data.message ?? "Could not generate a valid plan.");
        return;
      }

      setLatestPlan(data.plan, {
        valid: data.verification?.valid ?? true,
        violationCount: data.verification?.violations?.length ?? 0,
      });
      setActiveTab("summary");
      toast.success(`Plan solved in ${data.plan.solveTimeMs} ms with 0 violations`);
    } catch (error) {
      const message = error instanceof InvalidAvoidTargetError ? error.message : "Failed to call /api/solve.";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setSolving(false);
    }
  }

  async function handleReplan() {
    if (!latestPlan || !replanText.trim()) return;
    setReplanning(true);
    setErrorMessage(null);

    try {
      let addedGuests: GuestRow[] = [];
      const parseRes = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replanText }),
      });
      const parseData = (await parseRes.json()) as {
        usedLlm?: boolean;
        households?: {
          householdId: string;
          label: string;
          count: number | null;
          side: string;
          relation: string;
          hasSenior: boolean;
          hasWheelchair: boolean;
          hasChild: boolean;
          diet: string;
        }[];
        questions?: string[];
      };

      if (parseData.usedLlm && parseData.households && parseData.households.length > 0) {
        const missing = parseData.households.find((h) => h.count === null);
        if (missing) {
          setErrorMessage(
            parseData.questions?.[0] ?? `Unknown guest count for "${missing.label}".`
          );
          setReplanning(false);
          return;
        }
        let line = guests.length + 2;
        for (const h of parseData.households) {
          const n = h.count ?? 1;
          for (let i = 0; i < n; i++) {
            const isSr = h.hasSenior && i === 0;
            addedGuests.push({
              line: line++,
              household_id: `LATE_${h.householdId}`,
              name: `${h.label} ${i + 1}`,
              age: isSr ? 70 : 35,
              age_group: isSr ? "senior" : "adult",
              side: h.side,
              relation: h.relation,
              friend_group: "",
              needs: h.hasWheelchair && i === 0 ? "wheelchair" : "none",
              diet: h.diet,
              avoid_with: "",
              avoid_level: "",
              rsvp_at: new Date().toISOString(),
            });
          }
        }
      } else {
        const numMatch = replanText.match(/\b(\d+)\b/);
        if (!numMatch) {
          setErrorMessage("Could not determine guest count. Include a number.");
          setReplanning(false);
          return;
        }
        const count = Number(numMatch[1]);
        const hasSenior = /grandmother|grandfather|nani|nana|dadi|dada|elder|senior/i.test(
          replanText
        );
        const label = replanText.split(",")[0].trim() || "Late Family";
        const hhId = `LATE_${Date.now().toString().slice(-4)}`;
        addedGuests = Array.from({ length: count }, (_, i) => ({
          line: guests.length + 2 + i,
          household_id: hhId,
          name: `${label} ${i + 1}`,
          age: hasSenior && i === 0 ? 72 : 34,
          age_group: hasSenior && i === 0 ? "senior" : "adult",
          side: "bride",
          relation: "family",
          friend_group: "",
          needs: "none",
          diet: "veg",
          avoid_with: "",
          avoid_level: "",
          rsvp_at: new Date().toISOString(),
        }));
      }

      const nextGuests = [...guests, ...addedGuests];
      const replanRes = await fetch("/api/replan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venue: planVenueForSolver(venue),
          guests: guestsToEngine(nextGuests),
          currentPlan: latestPlan,
          rulePack: buildRulePack(),
          timeBudgetMs: 8000,
        }),
      });
      const data = (await replanRes.json()) as {
        ok: boolean;
        message?: string;
        plan?: SolvePlan;
        changes?: ReplanChange[];
        householdsMoved?: number;
      };

      if (!data.ok || !data.plan) {
        setErrorMessage(data.message ?? "Replan failed.");
        return;
      }

      appendGuests(addedGuests);
      setLatestPlan(data.plan, { valid: true, violationCount: 0 });
      setReplanResult({
        householdsMoved: data.householdsMoved ?? 0,
        changes: data.changes ?? [],
      });
      setReplanText("");
      toast.success(`Replanned (${data.householdsMoved ?? 0} households moved)`);
    } catch (error) {
      setErrorMessage(error instanceof InvalidAvoidTargetError ? error.message : "Failed to run replan.");
    } finally {
      setReplanning(false);
    }
  }

  const selectedTable = useMemo(
    () =>
      venue.objects.find((o) => o.id === selectedTableId && o.type === "table") ??
      null,
    [venue.objects, selectedTableId]
  );

  const selectedGroups = useMemo(() => {
    if (!latestPlan || !selectedTableId) return [];
    const ids = latestPlan.tableAssignments[selectedTableId] ?? [];
    return latestPlan.groups.filter((g) => ids.includes(g.groupId));
  }, [latestPlan, selectedTableId]);

  async function handleExplainTable(householdId: string, codes: string[]) {
    setExplaining(true);
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ householdId, reasonCodes: codes }),
      });
      const data = (await res.json()) as { explanation?: string };
      setAiExplanation(
        data.explanation ?? explainPlacementFromTemplate(householdId, codes)
      );
    } catch {
      setAiExplanation(explainPlacementFromTemplate(householdId, codes));
    } finally {
      setExplaining(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 min-h-0 bg-ivory overflow-y-auto md:overflow-hidden">
      {/* Left Control Panel */}
      <aside className="aasan-float-panel w-full md:w-92 shrink-0 p-4 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-ink">Seating Plan</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Solve, inspect placements, and replan late RSVPs.
            </p>
          </div>
          {plan3dEnabled ? (
            <div className="flex shrink-0 gap-1" role="group" aria-label="Plan view">
              <Button type="button" size="xs" variant={viewMode === "2d" ? "default" : "outline"}
                aria-pressed={viewMode === "2d"} onClick={() => setViewMode("2d")}>
                2D
              </Button>
              <Button type="button" size="xs" variant={viewMode === "3d" ? "default" : "outline"}
                aria-pressed={viewMode === "3d"} onClick={() => setViewMode("3d")}>
                3D
              </Button>
            </div>
          ) : (
            <Badge variant="outline" className="text-[10px]">
              2D | 3D (soon)
            </Badge>
          )}
        </div>

        <Button
          type="button"
          disabled={solving}
          onClick={handleGeneratePlan}
          className="aasan-press w-full font-semibold"
        >
          <Play className="size-3.5" />
          {solving ? "Solving…" : "Generate plan"}
        </Button>

        {solving && (
          <div className="space-y-2 aasan-fade-up">
            <Progress value={65} className="h-1.5" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        )}

        {errorMessage && (
          <Alert variant="destructive" className="aasan-fade-up border-rani bg-rani/10 text-rani">
            <AlertCircle className="size-4" />
            <AlertTitle className="text-xs">Cannot solve</AlertTitle>
            <AlertDescription className="text-xs text-rani">{errorMessage}</AlertDescription>
          </Alert>
        )}

        {/* Guest Search */}
        {latestPlan && (
          <div className="relative">
            <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              placeholder="Find guest or household…"
              className="h-8 pl-8 text-xs bg-card"
            />
            {searchMatches.length > 0 && (
              <div className="aasan-fade-up mt-1 rounded-lg border border-border bg-card shadow-sm divide-y divide-border overflow-hidden">
                {searchMatches.map((hit, i) => (
                  <button
                    key={`${hit.householdId}-${hit.name}-${i}`}
                    type="button"
                    onClick={() => {
                      setSelectedTableId(hit.tableId);
                      setActiveTab("table");
                      setGuestSearch("");
                    }}
                    className="w-full px-3 py-1.5 text-left text-xs hover:bg-ivory flex items-center justify-between cursor-pointer"
                  >
                    <span className="truncate font-medium">{hit.name}</span>
                    <Badge variant="secondary" className="text-[10px] shrink-0">
                      {hit.tableId}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-2.5">
          <SlidingPill
            value={activeTab}
            fullWidth
            onChange={setActiveTab}
            options={[
              { value: "summary", label: "Summary" },
              { value: "table", label: "Table" },
              { value: "replan", label: "Replan" },
              {
                value: "unmet",
                label: (
                  <span className="inline-flex items-center gap-1">
                    Unmet
                    {latestPlan && latestPlan.unmetPreferences.length > 0 && (
                      <Badge className="bg-marigold/30 text-ink text-[10px] px-1.5 py-0 h-4">
                        {latestPlan.unmetPreferences.length}
                      </Badge>
                    )}
                  </span>
                ),
              },
            ]}
          />

          {/* Summary Tab */}
          <TabsContent value="summary" className="aasan-fade-up space-y-2.5">
            {latestPlan ? (
              <>
                <Card className="py-0">
                  <CardContent className="p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">Hard Rules (verify.ts)</span>
                      <Badge
                        variant={latestVerify?.valid !== false ? "secondary" : "destructive"}
                        className="gap-1 text-[11px]"
                      >
                        <CheckCircle2 className="size-3" />
                        {latestVerify?.violationCount ?? 0} violations
                      </Badge>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Solve time</span>
                      <span className="tabular-nums font-semibold text-ink">
                        {latestPlan.solveTimeMs} ms
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Score (greedy → swaps)</span>
                      <span className="tabular-nums font-semibold text-ink">
                        {latestPlan.greedyScore} → {latestPlan.finalScore}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="py-0">
                  <CardHeader className="px-3 py-2 border-b border-border">
                    <CardTitle className="text-xs font-semibold">
                      Plan &amp; Diet Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-1 text-xs text-muted-foreground">
                    {latestPlan.summary.map((s, i) => (
                      <p key={i} className="leading-snug">{s}</p>
                    ))}
                  </CardContent>
                </Card>

                <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2 text-xs">
                  <Label htmlFor="plan-heatmap" className="text-xs font-medium">
                    Warmth heatmap
                  </Label>
                  <Switch
                    id="plan-heatmap"
                    checked={colorMode === "warmth"}
                    onCheckedChange={(checked) =>
                      setColorMode(checked ? "warmth" : "role")
                    }
                  />
                </div>
              </>
            ) : (
              <Card className="py-0">
                <CardContent className="p-4 text-xs text-muted-foreground">
                  Click <strong>Generate plan</strong> to seat your guests, or click any table on
                  the floor to edit wheelchair spots, seats, and warmth.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Table Tab (Parameters + Assigned Guests) */}
          <TabsContent value="table" className="aasan-fade-up space-y-2.5">
            {selectedTable ? (
              <>
                <Card className="py-0 border-peacock/40">
                  <CardHeader className="px-3 py-2 border-b border-border flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-xs font-bold text-ink">
                      Table {selectedTable.label || selectedTable.id}
                    </CardTitle>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {selectedTable.shape ?? "round"}
                    </Badge>
                  </CardHeader>
                  <CardContent className="p-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink">Wheelchair spots</span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          aria-label="Remove wheelchair spot"
                          onClick={() =>
                            updateVenueObject(
                              clampToVenue(
                                {
                                  ...selectedTable,
                                  wheelchairSpots: Math.max(
                                    0,
                                    (selectedTable.wheelchairSpots ?? 0) - 1
                                  ),
                                },
                                venue.width,
                                venue.depth
                              )
                            )
                          }
                        >
                          <Minus className="size-3" />
                        </Button>
                        <Input
                          type="number"
                          min={0}
                          max={6}
                          value={selectedTable.wheelchairSpots ?? 0}
                          onChange={(e) =>
                            updateVenueObject(
                              clampToVenue(
                                {
                                  ...selectedTable,
                                  wheelchairSpots: Math.max(
                                    0,
                                    Math.min(6, Number(e.target.value))
                                  ),
                                },
                                venue.width,
                                venue.depth
                              )
                            )
                          }
                          className="w-12 h-7 px-1.5 text-center tabular-nums font-semibold"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-xs"
                          aria-label="Add wheelchair spot"
                          onClick={() =>
                            updateVenueObject(
                              clampToVenue(
                                {
                                  ...selectedTable,
                                  wheelchairSpots: Math.min(
                                    6,
                                    (selectedTable.wheelchairSpots ?? 0) + 1
                                  ),
                                },
                                venue.width,
                                venue.depth
                              )
                            )
                          }
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Seats</Label>
                        <Input
                          type="number"
                          min={2}
                          max={24}
                          value={selectedTable.seats ?? 10}
                          onChange={(e) => {
                            const nextSeats = Math.max(2, Math.min(24, Number(e.target.value)));
                            updateVenueObject(
                              clampToVenue(
                                {
                                  ...selectedTable,
                                  seats: nextSeats,
                                  r:
                                    selectedTable.r !== undefined
                                      ? getRoundTableRadius(nextSeats)
                                      : undefined,
                                },
                                venue.width,
                                venue.depth
                              )
                            );
                          }}
                          className="h-7 text-xs tabular-nums"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px]">Warmth override</Label>
                        <Select
                          value={selectedTable.warmthOverride ?? "auto"}
                          onValueChange={(val) => {
                            if (val) {
                              updateVenueObject({
                                ...selectedTable,
                                warmthOverride: val as WarmthOverride,
                              });
                            }
                          }}
                        >
                          <SelectTrigger className="h-7 w-full text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-card text-foreground border border-border">
                            <SelectItem value="auto">Auto</SelectItem>
                            <SelectItem value="warm">Warm</SelectItem>
                            <SelectItem value="cold">Cold</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <Label htmlFor="plan-pin" className="text-[11px]">
                        Lock table position (pin)
                      </Label>
                      <Switch
                        id="plan-pin"
                        checked={Boolean(selectedTable.pinned)}
                        onCheckedChange={(checked) =>
                          updateVenueObject({ ...selectedTable, pinned: Boolean(checked) })
                        }
                      />
                    </div>
                  </CardContent>
                </Card>

                {latestPlan && (
                  <Card className="py-0">
                    <CardHeader className="px-3 py-2 border-b border-border flex-row items-center justify-between space-y-0">
                      <CardTitle className="text-xs font-semibold">Seated Guests</CardTitle>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        Warmth:{" "}
                        {Math.round(
                          (latestPlan.tableFeatures[selectedTable.id]?.warmth ?? 0.5) * 100
                        )}
                        %
                      </span>
                    </CardHeader>
                    <CardContent className="p-3 space-y-2 text-xs">
                      {selectedGroups.length === 0 ? (
                        <p className="text-muted-foreground">No guests seated here.</p>
                      ) : (
                        selectedGroups.map((g) => {
                          const codes = latestPlan.reasonCodes[g.householdId] ?? [];
                          return (
                            <div
                              key={g.groupId}
                              className="border-t first:border-t-0 border-border pt-2 first:pt-0 space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-ink">
                                  {g.householdId} ({g.members.length})
                                </span>
                                <button
                                  type="button"
                                  disabled={explaining}
                                  onClick={() => handleExplainTable(g.householdId, codes)}
                                  className="text-[11px] text-peacock hover:underline cursor-pointer"
                                >
                                  Explain
                                </button>
                              </div>
                              <p className="text-[11px] text-muted-foreground">
                                {g.members.map((m) => m.name).join(", ")}
                              </p>
                              <p className="text-[11px] text-ink/75">
                                {explainPlacementFromTemplate(g.householdId, codes)}
                              </p>
                            </div>
                          );
                        })
                      )}
                      {aiExplanation && (
                        <div className="rounded-md bg-peacock/10 p-2 text-[11px] text-peacock">
                          {aiExplanation}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card className="py-0">
                <CardContent className="p-4 text-xs text-muted-foreground">
                  Click any table on the canvas to edit wheelchair spots, seats, warmth, or view
                  seated guests.
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Replan Tab */}
          <TabsContent value="replan" className="aasan-fade-up">
            <Card className="py-0">
              <CardHeader className="px-3 py-2 border-b border-border">
                <CardTitle className="text-xs font-semibold">Late RSVP Replan</CardTitle>
              </CardHeader>
              <CardContent className="p-3 space-y-2.5 text-xs">
                <Textarea
                  rows={3}
                  placeholder="e.g. Das family, 6 more, one is a grandmother"
                  value={replanText}
                  onChange={(e) => setReplanText(e.target.value)}
                  className="text-xs bg-ivory/40"
                />
                <Button
                  type="button"
                  disabled={!latestPlan || replanning || !replanText.trim()}
                  onClick={handleReplan}
                  className="aasan-press w-full bg-peacock text-ivory hover:bg-peacock/90"
                >
                  {replanning ? "Replanning…" : "Replan"}
                </Button>

                {replanResult && (
                  <div className="pt-2 border-t border-border space-y-1 text-[11px]">
                    <p className="font-semibold text-peacock">
                      Households moved: {replanResult.householdsMoved}
                    </p>
                    {replanResult.changes.map((c, idx) => (
                      <p key={idx} className="text-muted-foreground">
                        {c.householdId}: {c.oldTableId ?? "New"} → {c.newTableId} ({c.reason})
                      </p>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Unmet Tab */}
          <TabsContent value="unmet" className="aasan-fade-up">
            <Card className="py-0">
              <CardContent className="p-3 text-xs">
                {!latestPlan || latestPlan.unmetPreferences.length === 0 ? (
                  <p className="text-peacock font-medium">No unmet preferences.</p>
                ) : (
                  <ul className="space-y-1.5 text-[11px] text-muted-foreground">
                    {latestPlan.unmetPreferences.map((u, idx) => (
                      <li key={idx}>
                        <strong className="text-ink">{u.householdId}:</strong> wanted{" "}
                        {u.preference} (won by {u.wonByRule})
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </aside>

      {/* Canvas + Colour-by Legend Bar */}
      <div className="aasan-float-panel flex-1 flex flex-col min-w-0 min-h-[380px] overflow-hidden">
        {show3d ? (
          <div className="min-h-0 flex-1 overflow-auto p-3">
            <VenueScene />
          </div>
        ) : (
          <>
            <div className="h-10 shrink-0 border-b border-border px-4 flex flex-wrap items-center justify-between gap-2 bg-card/80 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground mr-1">Colour by:</span>
                <SlidingPill<ColorMode>
                  value={colorMode}
                  onChange={setColorMode}
                  className="p-0.5"
                  itemClassName="px-2.5 py-0.5"
                  options={[
                    { value: "role", label: "Role" },
                    { value: "side", label: "Side" },
                    { value: "friend_group", label: "Group" },
                    { value: "warmth", label: "Warmth" },
                    { value: "diet", label: "Diet" },
                  ]}
                />
              </div>
              <span className="text-[11px] text-muted-foreground">
                Icons: ♿ Wheelchair · ★ VIP · Sr Senior
              </span>
            </div>

            <VenueCanvas
              venue={venue}
              selectedId={selectedTableId}
              overlappingIds={overlappingIds}
              snapEnabled={true}
              readOnly
              planOverlay={
                latestPlan
                  ? { plan: latestPlan, showHeatmap: colorMode === "warmth" }
                  : undefined
              }
              onSelect={(id) => {
                setSelectedTableId(id);
                setAiExplanation(null);
                if (id) setActiveTab("table");
              }}
              onUpdateObject={() => {}}
              onDropNewObject={() => {}}
            />
          </>
        )}
      </div>
    </div>
  );
}
