"use client";

import React, { useMemo } from "react";
import { computeGuestSummary } from "@/lib/guest-csv";
import { FriendZone, useEventStore } from "@/store/useEventStore";

const ZONE_OPTIONS: { value: FriendZone; label: string }[] = [
  { value: "none", label: "None" },
  { value: "stage", label: "Near stage" },
  { value: "dance_floor", label: "Near dance floor" },
  { value: "bar", label: "Near bar" },
  { value: "buffet", label: "Near buffet" },
  { value: "parking", label: "Near parking" },
];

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

  return (
    <main className="flex-1 overflow-y-auto bg-ivory p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Rules</h2>
            <p className="text-xs text-ink/65 mt-0.5">
              Configure seating rule weights, friend group zones, and review buffet settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveStep("plan")}
            className="px-4 py-1.5 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer"
          >
            Continue to Plan
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Seniors", value: summary.seniors },
            { label: "Wheelchair", value: summary.wheelchair },
            { label: "Avoid Pairs", value: summary.avoidPairs },
            { label: "Groups (Households)", value: summary.households },
          ].map((item) => (
            <div key={item.label} className="rounded border border-ink/15 bg-white px-3.5 py-2.5">
              <p className="text-[11px] text-ink/60">{item.label}</p>
              <p className="text-lg font-bold tabular-nums text-ink">{item.value}</p>
            </div>
          ))}
        </div>

        {/* Editable Rule Pack Table */}
        <div className="rounded-md border border-ink/15 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-ink/10">
            <h3 className="text-xs font-semibold text-ink">Rule Pack</h3>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-ivory border-b border-ink/15 text-[11px] text-ink/75">
              <tr>
                <th className="px-4 py-2 font-semibold">Rule</th>
                <th className="px-4 py-2 font-semibold">Type</th>
                <th className="px-4 py-2 font-semibold">Weight (0–5)</th>
                <th className="px-4 py-2 font-semibold">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {rules.rows.map((row) => {
                const isHard = row.type === "hard";
                return (
                  <tr key={row.id} className="hover:bg-ivory/50">
                    <td className="px-4 py-2 font-medium text-ink">{row.label}</td>
                    <td className="px-4 py-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          isHard
                            ? "bg-rani/15 text-rani"
                            : "bg-peacock/15 text-peacock"
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {isHard ? (
                        <span className="text-ink/50 text-[11px]">Fixed</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={0}
                            max={5}
                            step={1}
                            disabled={!row.enabled}
                            value={row.weight}
                            onChange={(e) =>
                              updateRuleRow(row.id, { weight: Number(e.target.value) })
                            }
                            className="w-24 accent-peacock"
                          />
                          <span className="w-4 tabular-nums font-semibold">{row.weight}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        disabled={isHard}
                        onChange={(e) =>
                          updateRuleRow(row.id, { enabled: e.target.checked })
                        }
                        className="accent-peacock cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Friend Groups */}
          <div className="rounded-md border border-ink/15 bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-ink/10">
              <h3 className="text-xs font-semibold text-ink">
                Friend Groups ({friendGroups.length})
              </h3>
            </div>
            {friendGroups.length === 0 ? (
              <p className="p-4 text-xs text-ink/60">
                No `friend_group` values found in the current guest list.
              </p>
            ) : (
              <div className="divide-y divide-ink/10">
                {friendGroups.map(([group, count]) => (
                  <div
                    key={group}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-medium text-ink">{group}</span>
                      <span className="ml-2 text-ink/60 tabular-nums">({count} guests)</span>
                    </div>
                    <select
                      value={rules.friendGroupZones[group] ?? "none"}
                      onChange={(e) =>
                        setFriendGroupZone(group, e.target.value as FriendZone)
                      }
                      className="px-2.5 py-1 rounded border border-ink/20 bg-white text-xs text-ink focus:outline-none focus:border-peacock"
                    >
                      {ZONE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Buffets */}
          <div className="rounded-md border border-ink/15 bg-white overflow-hidden">
            <div className="px-4 py-2.5 border-b border-ink/10">
              <h3 className="text-xs font-semibold text-ink">
                Buffets ({buffets.length})
              </h3>
            </div>
            {buffets.length === 0 ? (
              <p className="p-4 text-xs text-ink/60">
                No buffets in the venue. Diet proximity rules will be skipped.
              </p>
            ) : (
              <div className="divide-y divide-ink/10">
                {buffets.map((b) => (
                  <div
                    key={b.id}
                    className="px-4 py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-ink">
                      {b.label || b.id}{" "}
                      <span className="text-ink/50 font-normal">({b.id})</span>
                    </span>
                    <span className="px-2 py-0.5 rounded bg-peacock/10 text-peacock font-semibold uppercase text-[10px]">
                      Serves: {b.serves ?? "both"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
