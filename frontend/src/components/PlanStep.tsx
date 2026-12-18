"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { clampToVenue, detectOverlaps, getRoundTableRadius } from "@/lib/venue-utils";
import { useEventStore } from "@/store/useEventStore";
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

function guestsToEngine(rows: GuestRow[]): EngineGuest[] {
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
    avoidWith: r.avoid_with ? [r.avoid_with] : [],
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

  const [solving, setSolving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  const [replanText, setReplanText] = useState("");
  const [replanning, setReplanning] = useState(false);
  const [replanResult, setReplanResult] = useState<{
    householdsMoved: number;
    changes: ReplanChange[];
  } | null>(null);

  const overlappingIds = useMemo(() => detectOverlaps(venue.objects), [venue.objects]);

  function buildRulePack(): RulePack {
    const soft: RulePack["soft"] = {
      elderWarmth: 1.0,
      avoidDistance: 0.7,
      vipStage: 0.6,
      householdTogether: 0.8,
      sameSideAge: 0.3,
      childrenFromBar: 0.5,
      dietProximity: 0.5,
      jainFarNonveg: 0.6,
      speakerNoise: 0.5,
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

    return {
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
          venue,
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
        return;
      }

      setLatestPlan(data.plan, {
        valid: data.verification?.valid ?? true,
        violationCount: data.verification?.violations?.length ?? 0,
      });
    } catch {
      setErrorMessage("Failed to call /api/solve.");
    } finally {
      setSolving(false);
    }
  }

  async function handleReplan() {
    if (!latestPlan || !replanText.trim()) return;
    setReplanning(true);
    setErrorMessage(null);

    try {
      // Try /api/parse first, fall back to simple regex if Bedrock not configured
      let addedGuests: GuestRow[] = [];
      const parseRes = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replanText }),
      });
      const parseData = (await parseRes.json()) as {
        ok?: boolean;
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
        // Deterministic local fallback for late RSVP phrases like "Das family, 6 more, one is a grandmother"
        const numMatch = replanText.match(/\b(\d+)\b/);
        if (!numMatch) {
          setErrorMessage("Could not determine guest count. Include a number (e.g. 'Das family, 6 more').");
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
          venue,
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
    } catch {
      setErrorMessage("Failed to run replan.");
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
    <div className="flex-1 flex min-h-0 bg-ivory">
      {/* Left Control Panel */}
      <aside className="w-88 shrink-0 border-r border-ink/15 bg-ivory p-4 flex flex-col gap-4 overflow-y-auto">
        <div>
          <h2 className="text-sm font-bold text-ink">Seating Plan</h2>
          <p className="text-xs text-ink/65 mt-0.5">
            Run the solver, inspect table assignments, and replan late RSVPs.
          </p>
        </div>

        <button
          type="button"
          disabled={solving}
          onClick={handleGeneratePlan}
          className="w-full px-3 py-2 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer disabled:opacity-50"
        >
          {solving ? "Solving…" : "Generate plan"}
        </button>

        {errorMessage && (
          <div role="alert" className="rounded border border-rani bg-rani/15 p-2.5 text-xs text-rani font-medium">
            {errorMessage}
          </div>
        )}

        {/* Selected Table Parameters (always editable from Plan page) */}
        {selectedTable ? (
          <div className="rounded border border-peacock/40 bg-white p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink">
                Table {selectedTable.label || selectedTable.id}
              </h3>
              <span className="text-[11px] text-ink/60 capitalize">
                {selectedTable.shape ?? "round"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-ink/80">Wheelchair spots</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateVenueObject(
                      clampToVenue(
                        {
                          ...selectedTable,
                          wheelchairSpots: Math.max(0, (selectedTable.wheelchairSpots ?? 0) - 1),
                        },
                        venue.width,
                        venue.depth
                      )
                    )
                  }
                  className="w-6 h-6 rounded border border-ink/20 bg-ivory hover:border-peacock font-bold cursor-pointer"
                  aria-label="Remove wheelchair spot"
                >
                  −
                </button>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={selectedTable.wheelchairSpots ?? 0}
                  onChange={(e) =>
                    updateVenueObject(
                      clampToVenue(
                        {
                          ...selectedTable,
                          wheelchairSpots: Math.max(0, Math.min(6, Number(e.target.value))),
                        },
                        venue.width,
                        venue.depth
                      )
                    )
                  }
                  className="w-12 px-1.5 py-1 rounded border border-ink/20 text-center tabular-nums font-semibold"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateVenueObject(
                      clampToVenue(
                        {
                          ...selectedTable,
                          wheelchairSpots: Math.min(6, (selectedTable.wheelchairSpots ?? 0) + 1),
                        },
                        venue.width,
                        venue.depth
                      )
                    )
                  }
                  className="w-6 h-6 rounded border border-ink/20 bg-ivory hover:border-peacock font-bold cursor-pointer"
                  aria-label="Add wheelchair spot"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-medium text-ink/80">
                Seats
                <input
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
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-xs tabular-nums"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-medium text-ink/80">
                Warmth override
                <select
                  value={selectedTable.warmthOverride ?? "auto"}
                  onChange={(e) =>
                    updateVenueObject({
                      ...selectedTable,
                      warmthOverride: e.target.value as WarmthOverride,
                    })
                  }
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-xs text-ink"
                >
                  <option value="auto">Auto</option>
                  <option value="warm">Warm</option>
                  <option value="cold">Cold</option>
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-[11px] font-medium text-ink/80 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={Boolean(selectedTable.pinned)}
                onChange={(e) =>
                  updateVenueObject({ ...selectedTable, pinned: e.target.checked })
                }
                className="accent-peacock"
              />
              Lock table position (pin)
            </label>
          </div>
        ) : (
          <p className="rounded border border-ink/10 bg-white/70 px-3 py-2 text-[11px] text-ink/65">
            Click any table on the floor to add/remove wheelchair spots or edit seats and warmth.
          </p>
        )}

        {latestPlan && (
          <>
            {/* Verify & Timing */}
            <div className="rounded border border-ink/15 bg-white p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">Hard Rules (verify.ts)</span>
                <span
                  className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                    latestVerify?.valid !== false
                      ? "bg-peacock/15 text-peacock"
                      : "bg-rani/15 text-rani"
                  }`}
                >
                  {latestVerify?.violationCount ?? 0} violations
                </span>
              </div>
              <div className="flex justify-between text-ink/70">
                <span>Solve time</span>
                <span className="tabular-nums font-medium">{latestPlan.solveTimeMs} ms</span>
              </div>
              <div className="flex justify-between text-ink/70">
                <span>Score (greedy → swaps)</span>
                <span className="tabular-nums font-medium">
                  {latestPlan.greedyScore} → {latestPlan.finalScore}
                </span>
              </div>
            </div>

            {/* Heatmap toggle */}
            <label className="flex items-center justify-between rounded border border-ink/15 bg-white px-3 py-2 text-xs font-medium text-ink cursor-pointer">
              <span>Warmth heatmap</span>
              <input
                type="checkbox"
                checked={showHeatmap}
                onChange={(e) => setShowHeatmap(e.target.checked)}
                className="accent-marigold"
              />
            </label>

            {/* Summary & Diet */}
            <div className="rounded border border-ink/15 bg-white p-3 space-y-1 text-xs">
              <p className="font-semibold text-ink">Plan &amp; Diet Summary</p>
              {latestPlan.summary.map((s, i) => (
                <p key={i} className="text-ink/75 leading-snug">
                  {s}
                </p>
              ))}
            </div>

            {/* Selected Table Details */}
            {selectedTableId && (
              <div className="rounded border border-peacock/40 bg-white p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-ink">Table {selectedTableId}</h3>
                  <span className="text-ink/60 tabular-nums">
                    Warmth: {Math.round((latestPlan.tableFeatures[selectedTableId]?.warmth ?? 0.5) * 100)}%
                  </span>
                </div>

                {selectedGroups.length === 0 ? (
                  <p className="text-ink/60">No guests seated here.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedGroups.map((g) => {
                      const codes = latestPlan.reasonCodes[g.householdId] ?? [];
                      return (
                        <div key={g.groupId} className="border-t border-ink/10 pt-2 space-y-1">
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
                          <p className="text-[11px] text-ink/75">
                            {g.members.map((m) => m.name).join(", ")}
                          </p>
                          <p className="text-[11px] text-ink/65">
                            {explainPlacementFromTemplate(g.householdId, codes)}
                          </p>
                        </div>
                      );
                    })}
                    {aiExplanation && (
                      <div className="rounded bg-peacock/10 p-2 text-[11px] text-peacock">
                        {aiExplanation}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Unmet Preferences */}
            {latestPlan.unmetPreferences.length > 0 && (
              <div className="rounded border border-marigold/50 bg-white p-3 space-y-1 text-xs">
                <p className="font-semibold text-ink">
                  Unmet Preferences ({latestPlan.unmetPreferences.length})
                </p>
                <ul className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-ink/75">
                  {latestPlan.unmetPreferences.map((u, idx) => (
                    <li key={idx}>
                      {u.householdId}: wanted {u.preference} (won by {u.wonByRule})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Replan */}
            <div className="rounded border border-ink/15 bg-white p-3 space-y-2 text-xs">
              <p className="font-semibold text-ink">Late RSVP Replan</p>
              <textarea
                rows={2}
                placeholder="e.g. Das family, 6 more, one is a grandmother"
                value={replanText}
                onChange={(e) => setReplanText(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-ink/20 bg-ivory/40 text-xs text-ink focus:outline-none focus:border-peacock"
              />
              <button
                type="button"
                disabled={replanning || !replanText.trim()}
                onClick={handleReplan}
                className="w-full px-3 py-1.5 rounded bg-peacock hover:bg-peacock/90 text-xs font-semibold text-ivory disabled:opacity-40 cursor-pointer"
              >
                {replanning ? "Replanning…" : "Replan"}
              </button>

              {replanResult && (
                <div className="pt-2 border-t border-ink/10 space-y-1 text-[11px]">
                  <p className="font-semibold text-peacock">
                    Households moved: {replanResult.householdsMoved}
                  </p>
                  {replanResult.changes.map((c, idx) => (
                    <p key={idx} className="text-ink/75">
                      {c.householdId}: {c.oldTableId ?? "New"} → {c.newTableId} ({c.reason})
                    </p>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </aside>

      {/* Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-9 shrink-0 border-b border-ink/10 px-4 flex items-center justify-between bg-white/60 text-xs text-ink/75">
          <span>
            Click any table to inspect seated guests and reason codes. Icons: ♿ Wheelchair · ★ VIP · Sr Senior
          </span>
        </div>
        <VenueCanvas
          venue={venue}
          selectedId={selectedTableId}
          overlappingIds={overlappingIds}
          snapEnabled={true}
          readOnly
          planOverlay={latestPlan ? { plan: latestPlan, showHeatmap } : undefined}
          onSelect={(id) => {
            setSelectedTableId(id);
            setAiExplanation(null);
          }}
          onUpdateObject={() => {}}
          onDropNewObject={() => {}}
        />
      </div>
    </div>
  );
}
