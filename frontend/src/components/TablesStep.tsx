"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { clampToVenue, detectOverlaps } from "@/lib/venue-utils";
import { ClearanceConfig } from "@/lib/table-layout";
import { useEventStore } from "@/store/useEventStore";

const VenueCanvas = dynamic(
  () => import("@/components/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false }
);

export function TablesStep() {
  const venue = useEventStore((s) => s.venue);
  const csvGuestCount = useEventStore((s) => s.guests.length);
  const draft = useEventStore((s) => s.draft);
  const storeClearances = useEventStore((s) => s.clearances);
  const generateDraft = useEventStore((s) => s.generateDraft);
  const discardDraft = useEventStore((s) => s.discardDraft);
  const applyDraft = useEventStore((s) => s.applyDraft);
  const updateVenueSize = useEventStore((s) => s.updateVenueSize);
  const setActiveStep = useEventStore((s) => s.setActiveStep);

  const [guestCount, setGuestCount] = useState<number>(
    draft?.guestCount ?? csvGuestCount
  );
  const [seatsPerTable, setSeatsPerTable] = useState<number>(
    draft?.seatsPerTable ?? 10
  );
  const [bufferPercent, setBufferPercent] = useState<number>(
    draft?.bufferPercent ?? 5
  );
  const [clearances, setClearances] = useState<ClearanceConfig>(
    draft?.clearances ?? storeClearances
  );
  const [showClearances, setShowClearances] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const activeMode = draft?.mode ?? "keep";
  const previewVenue = draft?.venue ?? venue;

  const existingStats = useMemo(() => {
    let tables = 0;
    let seats = 0;
    let wheelchair = 0;
    for (const obj of venue.objects) {
      if (obj.type === "table") {
        tables++;
        seats += obj.seats ?? 0;
        wheelchair += obj.wheelchairSpots ?? 0;
      }
    }
    return { tables, seats, wheelchair };
  }, [venue.objects]);

  const safeSeats = Math.max(2, seatsPerTable);
  const safeGuests = Math.max(0, guestCount);
  const safeBuffer = Math.max(0, bufferPercent);

  const totalTablesNeeded = Math.ceil((safeGuests * (1 + safeBuffer / 100)) / safeSeats);
  const newTablesToAdd =
    activeMode === "keep"
      ? Math.max(0, totalTablesNeeded - existingStats.tables)
      : totalTablesNeeded;
  const plannedTotalSeats =
    activeMode === "keep"
      ? existingStats.seats + newTablesToAdd * safeSeats
      : totalTablesNeeded * safeSeats;
  const spareSeats = plannedTotalSeats - safeGuests;

  const previewStats = useMemo(() => {
    let tables = 0;
    let seats = 0;
    for (const obj of previewVenue.objects) {
      if (obj.type === "table") {
        tables++;
        seats += obj.seats ?? 0;
      }
    }
    return { tables, seats };
  }, [previewVenue.objects]);

  const overlappingIds = useMemo(
    () => detectOverlaps(previewVenue.objects),
    [previewVenue.objects]
  );

  function runLayout(
    targetMode: "keep" | "replace",
    overrides?: {
      seats?: number;
      shape?: "round" | "rect";
      nextClearances?: ClearanceConfig;
      widerBy?: number;
      deeperBy?: number;
    }
  ) {
    setConfirmReplace(false);
    const nextSeats = overrides?.seats ?? safeSeats;
    const nextClearances = overrides?.nextClearances ?? clearances;
    const nextShape = overrides?.shape ?? draft?.tableShape ?? "round";

    if (overrides?.seats) setSeatsPerTable(overrides.seats);
    if (overrides?.nextClearances) setClearances(overrides.nextClearances);

    let nextVenueBase = venue;
    if (overrides?.widerBy || overrides?.deeperBy) {
      const nextWidth = venue.width + (overrides?.widerBy ?? 0);
      const nextDepth = venue.depth + (overrides?.deeperBy ?? 0);
      updateVenueSize(nextWidth, nextDepth);
      nextVenueBase = {
        width: nextWidth,
        depth: nextDepth,
        objects: venue.objects.map((o) => clampToVenue(o, nextWidth, nextDepth)),
      };
    }

    generateDraft({
      mode: targetMode,
      guestCount: safeGuests,
      seatsPerTable: nextSeats,
      bufferPercent: safeBuffer,
      tableShape: nextShape,
      clearances: nextClearances,
      venueOverride: nextVenueBase,
    });
  }

  return (
    <div className="flex-1 flex min-h-0 bg-ivory">
      {/* Left Control Panel */}
      <aside className="w-80 shrink-0 border-r border-ink/15 bg-ivory p-4 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-ink">Tables</h2>
            <p className="text-xs text-ink/65 mt-0.5">
              Calculate tables needed and place them around existing venue objects.
            </p>
          </div>
          {draft && (
            <span className="shrink-0 px-2 py-0.5 rounded bg-marigold/25 text-ink text-[10px] font-semibold">
              Unapplied
            </span>
          )}
        </div>

        {/* Existing venue tables */}
        <div className="rounded border border-ink/15 bg-white p-3 space-y-1">
          <p className="text-[11px] font-semibold text-ink/65 uppercase tracking-wide">
            Existing in Venue
          </p>
          <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div>
              <span className="text-ink/60 block text-[11px]">Tables</span>
              <span className="font-bold text-ink">{existingStats.tables}</span>
            </div>
            <div>
              <span className="text-ink/60 block text-[11px]">Seats</span>
              <span className="font-bold text-ink">{existingStats.seats}</span>
            </div>
            <div>
              <span className="text-ink/60 block text-[11px]">Wheelchair</span>
              <span className="font-bold text-ink">{existingStats.wheelchair}</span>
            </div>
          </div>
        </div>

        {/* Inputs */}
        <div className="space-y-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Guests {csvGuestCount > 0 ? `(from CSV: ${csvGuestCount})` : "(manual)"}
            <input
              type="number"
              min={0}
              max={5000}
              value={guestCount}
              onChange={(e) => setGuestCount(Math.max(0, Number(e.target.value)))}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Seats / table
              <input
                type="number"
                min={2}
                max={24}
                value={seatsPerTable}
                onChange={(e) => setSeatsPerTable(Math.max(2, Number(e.target.value)))}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Buffer (%)
              <input
                type="number"
                min={0}
                max={50}
                value={bufferPercent}
                onChange={(e) => setBufferPercent(Math.max(0, Number(e.target.value)))}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
              />
            </label>
          </div>
        </div>

        {/* Live Maths */}
        <div className="rounded border border-ink/15 bg-white p-3 space-y-1.5 text-xs">
          <p className="text-[11px] font-semibold text-ink/65 uppercase tracking-wide mb-1">
            Live Maths
          </p>
          <div className="flex justify-between">
            <span className="text-ink/70">Total tables needed</span>
            <span className="font-bold tabular-nums">{totalTablesNeeded}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/70">Existing tables</span>
            <span className="font-semibold tabular-nums">{existingStats.tables}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/70">New tables to add</span>
            <span className="font-bold tabular-nums text-peacock">{newTablesToAdd}</span>
          </div>
          <div className="flex justify-between border-t border-ink/10 pt-1.5">
            <span className="text-ink/70">Total seats</span>
            <span className="font-bold tabular-nums">{plannedTotalSeats}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink/70">Spare seats</span>
            <span className="font-semibold tabular-nums">{spareSeats}</span>
          </div>
        </div>

        {/* Editable Clearances */}
        <div className="border-t border-ink/10 pt-2">
          <button
            type="button"
            onClick={() => setShowClearances((s) => !s)}
            className="text-xs font-medium text-peacock hover:underline cursor-pointer"
          >
            {showClearances ? "Hide clearances (m)" : "Edit clearances (m)"}
          </button>

          {showClearances && (
            <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
              {(
                [
                  ["stageFront", "Stage (all sides)"],
                  ["danceFloor", "Dance floor"],
                  ["buffet", "Buffet"],
                  ["bar", "Bar"],
                  ["gate", "Gate"],
                  ["washroom", "Washroom"],
                  ["tableAisle", "Table aisle"],
                  ["chairDepth", "Chair depth"],
                  ["wallMargin", "Wall margin"],
                ] as [keyof ClearanceConfig, string][]
              ).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-0.5 text-ink/75">
                  {label}
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.1}
                    value={clearances[key]}
                    onChange={(e) =>
                      setClearances((prev) => ({
                        ...prev,
                        [key]: Math.max(0, Number(e.target.value)),
                      }))
                    }
                    className="px-2 py-1 rounded border border-ink/20 bg-white text-xs tabular-nums"
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2 border-t border-ink/10">
          <button
            type="button"
            onClick={() => runLayout("keep")}
            className="w-full px-3 py-2 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer"
          >
            Keep my tables, add the rest
          </button>

          {!confirmReplace ? (
            <button
              type="button"
              onClick={() => setConfirmReplace(true)}
              className="w-full px-3 py-2 rounded border border-rani/30 bg-rani/10 hover:bg-rani/20 text-xs font-medium text-rani cursor-pointer"
            >
              Replace all tables
            </button>
          ) : (
            <div className="rounded border border-rani/40 bg-rani/10 p-2.5 space-y-2">
              <p className="text-[11px] font-medium text-rani">
                Replace all {existingStats.tables} existing tables with {totalTablesNeeded} new
                tables?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => runLayout("replace")}
                  className="flex-1 px-2 py-1 rounded bg-rani text-ivory text-xs font-semibold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReplace(false)}
                  className="flex-1 px-2 py-1 rounded border border-ink/20 bg-white text-xs font-medium text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {draft?.fitMessage && (
          <div
            role="alert"
            className="rounded border border-rani bg-rani/15 p-3 space-y-2 text-xs text-rani"
          >
            <p className="font-semibold">{draft.fitMessage}</p>
            <div className="space-y-1">
              <p className="text-[11px] text-ink/75 font-medium">Try what-if:</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { seats: 12 })}
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-[11px] font-medium text-ink hover:border-peacock cursor-pointer"
                >
                  12 seats / table
                </button>
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { shape: "rect" })}
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-[11px] font-medium text-ink hover:border-peacock cursor-pointer"
                >
                  Rectangular tables
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runLayout(activeMode, {
                      nextClearances: { ...clearances, tableAisle: 1.2 },
                    })
                  }
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-[11px] font-medium text-ink hover:border-peacock cursor-pointer"
                >
                  Aisle 1.2 m
                </button>
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { widerBy: 5 })}
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-[11px] font-medium text-ink hover:border-peacock cursor-pointer"
                >
                  Venue +5 m wide
                </button>
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { deeperBy: 5 })}
                  className="px-2 py-1 rounded border border-ink/20 bg-white text-[11px] font-medium text-ink hover:border-peacock cursor-pointer"
                >
                  Venue +5 m deep
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer Apply / Discard / Back */}
        <div className="mt-auto pt-3 border-t border-ink/10 space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!draft}
              onClick={discardDraft}
              className="flex-1 px-3 py-2 rounded border border-ink/20 bg-white hover:border-rani text-xs font-medium text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={!draft}
              onClick={applyDraft}
              className="flex-1 px-3 py-2 rounded bg-peacock hover:bg-peacock/90 text-xs font-semibold text-ivory disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Apply ({previewStats.seats} seats)
            </button>
          </div>
          <button
            type="button"
            onClick={() => setActiveStep("venue")}
            className="w-full px-3 py-1.5 rounded border border-ink/20 bg-white hover:border-peacock text-xs font-medium text-ink cursor-pointer"
          >
            Back to Venue
          </button>
        </div>
      </aside>

      {/* Canvas Preview */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-9 shrink-0 border-b border-ink/10 px-4 flex items-center justify-between bg-white/60 text-xs text-ink/75">
          <span>
            Preview: <strong>{previewStats.tables}</strong> tables ·{" "}
            <strong>{previewStats.seats}</strong> seats
            {overlappingIds.size > 0 && (
              <span className="ml-2 text-rani font-medium">
                ({overlappingIds.size} overlapping)
              </span>
            )}
          </span>
          <span>
            {draft
              ? "Unapplied preview — click Apply to commit to Venue."
              : "Generate a layout on the left to preview."}
          </span>
        </div>
        <VenueCanvas
          venue={previewVenue}
          selectedId={null}
          overlappingIds={overlappingIds}
          snapEnabled={true}
          onSelect={() => {}}
          onUpdateObject={() => {}}
          onDropNewObject={() => {}}
        />
      </div>
    </div>
  );
}
