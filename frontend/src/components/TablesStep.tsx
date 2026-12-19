"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { AlertCircle, Check, LayoutGrid, Plus, SlidersHorizontal } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { applyWallAnchor, detectOverlaps } from "@/lib/venue-utils";
import { ClearanceConfig, detectOutOfBounds, LayoutStyle } from "@/lib/table-layout";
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
  const [layoutStyle, setLayoutStyle] = useState<LayoutStyle>(
    draft?.layoutStyle ?? "tidy"
  );
  const [showClearances, setShowClearances] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [showAisles, setShowAisles] = useState(true);
  const [autoAisles, setAutoAisles] = useState(true);

  const activeMode = draft?.mode ?? "keep";
  const previewVenue = draft?.venue ?? venue;

  useEffect(() => {
    if (!draft && csvGuestCount > 0) {
      generateDraft({
        mode: "keep",
        guestCount: csvGuestCount,
        seatsPerTable,
        bufferPercent,
        layoutStyle,
        clearances,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [csvGuestCount]);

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

  const outOfBoundsItems = useMemo(
    () => detectOutOfBounds(previewVenue, clearances),
    [previewVenue, clearances]
  );
  const outOfBoundsIds = useMemo(
    () => new Set(outOfBoundsItems.map((i) => i.id)),
    [outOfBoundsItems]
  );

  function runLayout(
    targetMode: "keep" | "replace",
    overrides?: {
      seats?: number;
      shape?: "round" | "rect";
      style?: LayoutStyle;
      nextClearances?: ClearanceConfig;
      widerBy?: number;
      deeperBy?: number;
      nextAutoAisles?: boolean;
    }
  ) {
    setConfirmReplace(false);
    const nextSeats = overrides?.seats ?? safeSeats;
    const nextClearances = overrides?.nextClearances ?? clearances;
    const nextShape = overrides?.shape ?? draft?.tableShape ?? "round";
    const nextStyle = overrides?.style ?? layoutStyle;
    const nextAutoAisles = overrides?.nextAutoAisles ?? autoAisles;

    if (overrides?.seats) setSeatsPerTable(overrides.seats);
    if (overrides?.style) setLayoutStyle(overrides.style);
    if (overrides?.nextClearances) setClearances(overrides.nextClearances);
    if (overrides?.nextAutoAisles !== undefined) setAutoAisles(overrides.nextAutoAisles);

    let nextVenueBase = venue;
    if (overrides?.widerBy || overrides?.deeperBy) {
      const nextWidth = venue.width + (overrides?.widerBy ?? 0);
      const nextDepth = venue.depth + (overrides?.deeperBy ?? 0);
      updateVenueSize(nextWidth, nextDepth);
      nextVenueBase = {
        width: nextWidth,
        depth: nextDepth,
        objects: venue.objects.map((o) =>
          o.anchor ? applyWallAnchor(o, nextWidth, nextDepth) : o
        ),
      };
    }

    generateDraft({
      mode: targetMode,
      guestCount: safeGuests,
      seatsPerTable: nextSeats,
      bufferPercent: safeBuffer,
      tableShape: nextShape,
      layoutStyle: nextStyle,
      clearances: nextClearances,
      venueOverride: nextVenueBase,
      autoAisles: nextAutoAisles,
    });
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 min-h-0 bg-ivory overflow-y-auto md:overflow-hidden">
      {/* Left Control Column */}
      <aside className="aasan-float-panel w-full md:w-84 shrink-0 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <LayoutGrid className="size-4 text-peacock" />
                Tables
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Auto-place tables around clearances and main aisles.
              </p>
            </div>
            {draft && (
              <Badge className="bg-marigold/25 text-ink text-[10px]">
                Unapplied
              </Badge>
            )}
          </div>

          {/* Existing venue tables */}
          <Card className="py-0">
            <CardContent className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Existing in Venue
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-muted-foreground block text-[11px]">Tables</span>
                  <span className="font-bold text-ink text-sm">{existingStats.tables}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Seats</span>
                  <span className="font-bold text-ink text-sm">{existingStats.seats}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Wheelchair</span>
                  <span className="font-bold text-ink text-sm">{existingStats.wheelchair}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Inputs Card */}
          <Card className="py-0">
            <CardHeader className="px-3 py-2.5 border-b border-border">
              <CardTitle className="text-xs font-semibold">Layout Inputs</CardTitle>
            </CardHeader>
            <CardContent className="p-3 space-y-3">
              <div className="space-y-1">
                <Label htmlFor="tbl-guests" className="text-xs">
                  Guests {csvGuestCount > 0 ? `(from CSV: ${csvGuestCount})` : "(manual)"}
                </Label>
                <Input
                  id="tbl-guests"
                  type="number"
                  min={0}
                  max={5000}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Math.max(0, Number(e.target.value)))}
                  className="h-8 font-semibold tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label htmlFor="tbl-seats" className="text-xs">Seats / table</Label>
                  <Input
                    id="tbl-seats"
                    type="number"
                    min={2}
                    max={24}
                    value={seatsPerTable}
                    onChange={(e) => setSeatsPerTable(Math.max(2, Number(e.target.value)))}
                    className="h-8 font-semibold tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tbl-buffer" className="text-xs">Buffer (%)</Label>
                  <Input
                    id="tbl-buffer"
                    type="number"
                    min={0}
                    max={50}
                    value={bufferPercent}
                    onChange={(e) => setBufferPercent(Math.max(0, Number(e.target.value)))}
                    className="h-8 font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 rounded-full border border-border bg-surface-muted p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { style: "tidy" })}
                  className={`py-1 rounded-full font-medium cursor-pointer transition-all ${
                    layoutStyle === "tidy"
                      ? "bg-peacock text-ivory shadow-xs"
                      : "text-ink/70 hover:text-ink"
                  }`}
                >
                  Tidy rows
                </button>
                <button
                  type="button"
                  onClick={() => runLayout(activeMode, { style: "compact" })}
                  className={`py-1 rounded-full font-medium cursor-pointer transition-all ${
                    layoutStyle === "compact"
                      ? "bg-peacock text-ivory shadow-xs"
                      : "text-ink/70 hover:text-ink"
                  }`}
                >
                  Compact
                </button>
              </div>

              <div className="pt-2 border-t border-border/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="tbl-auto-aisles" className="text-xs">Auto aisles</Label>
                  <Switch
                    id="tbl-auto-aisles"
                    checked={autoAisles}
                    onCheckedChange={(checked) =>
                      runLayout(activeMode, { nextAutoAisles: Boolean(checked) })
                    }
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="tbl-show-aisles" className="text-xs">Show aisles</Label>
                  <Switch
                    id="tbl-show-aisles"
                    checked={showAisles}
                    onCheckedChange={(checked) => setShowAisles(Boolean(checked))}
                  />
                </div>
                {draft && (
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    Aisle area: <strong className="text-ink">{draft.aisleAreaShare}%</strong> ·{" "}
                    With aisles: <strong className="text-ink">{draft.tablesWithAisles}</strong> ·{" "}
                    Without: <strong className="text-ink">{draft.tablesWithoutAisles}</strong>
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Live Maths Card */}
          <Card className="py-0">
            <CardContent className="p-3 space-y-1.5 text-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Live Maths
              </p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total tables needed</span>
                <span className="font-bold tabular-nums">{totalTablesNeeded}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Existing tables</span>
                <span className="font-semibold tabular-nums">{existingStats.tables}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">New tables to add</span>
                <span className="font-bold tabular-nums text-peacock">{newTablesToAdd}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5">
                <span className="text-muted-foreground">Total seats</span>
                <span className="font-bold tabular-nums">{plannedTotalSeats}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Spare seats</span>
                <span className="font-semibold tabular-nums">{spareSeats}</span>
              </div>
            </CardContent>
          </Card>

          {/* Editable Clearances */}
          <div className="space-y-2">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setShowClearances((s) => !s)}
              className="text-peacock gap-1 px-1"
            >
              <SlidersHorizontal className="size-3" />
              {showClearances ? "Hide clearances (m)" : "Edit clearances (m)"}
            </Button>

            {showClearances && (
              <Card className="aasan-fade-up py-0">
                <CardContent className="p-3 grid grid-cols-2 gap-2 text-[11px]">
                  {(
                    [
                      ["speakerSide", "Speaker side"],
                      ["speakerFront", "Speaker front"],
                      ["speakerBack", "Speaker back"],
                      ["speakerRoundRadius", "Speaker round r"],
                      ["barFront", "Bar front"],
                      ["barSide", "Bar side"],
                      ["barBack", "Bar back"],
                      ["buffetFront", "Buffet front"],
                      ["buffetBack", "Buffet back"],
                      ["buffetSide", "Buffet side"],
                      ["danceFloor", "Dance floor"],
                      ["stageFront", "Stage front"],
                      ["stageSide", "Stage side"],
                      ["stageBack", "Stage back"],
                      ["gateFront", "Gate front"],
                      ["gateSide", "Gate side"],
                      ["washroomFront", "Washroom front"],
                      ["washroomSide", "Washroom side"],
                      ["openSide", "Open side"],
                      ["heater", "Heater"],
                      ["mainAisleStage", "Aisle gate→stage"],
                      ["mainAisleBuffet", "Aisle gate→buffet"],
                      ["accessPathWidth", "Access path"],
                      ["crossAisle", "Cross aisle"],
                      ["tableAisle", "Table aisle"],
                      ["chairDepth", "Chair depth"],
                      ["wallMargin", "Wall margin"],
                    ] as [keyof ClearanceConfig, string][]
                  ).map(([key, label]) => (
                    <label key={key} className="flex flex-col gap-0.5 text-muted-foreground">
                      {label}
                      <Input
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
                        className="h-7 px-2 text-xs tabular-nums"
                      />
                    </label>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>

          {outOfBoundsItems.length > 0 && (
            <Alert variant="destructive" className="py-2.5">
              <AlertCircle className="size-4" />
              <AlertTitle className="text-xs font-semibold">
                {outOfBoundsItems.length} out of bounds
              </AlertTitle>
              <AlertDescription className="text-[11px] space-y-1">
                {outOfBoundsItems.slice(0, 6).map((item) => (
                  <div key={item.id}>
                    <span className="font-semibold">{item.label}</span>: {item.reason}
                  </div>
                ))}
                {outOfBoundsItems.length > 6 && (
                  <div>+{outOfBoundsItems.length - 6} more</div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {draft && draft.orphanIds.length > 0 && (
            <Alert className="py-2.5 border-marigold/40 bg-marigold/10">
              <AlertCircle className="size-4 text-marigold" />
              <AlertTitle className="text-xs font-semibold">
                {draft.orphanIds.length} isolated{" "}
                {draft.orphanIds.length === 1 ? "table" : "tables"}
              </AlertTitle>
              <AlertDescription className="text-[11px]">
                {draft.orphanIds.join(", ")} had fewer than 2 neighbours within 6 m.
              </AlertDescription>
            </Alert>
          )}

          {/* Actions */}
          <div className="space-y-2">
            <Button
              type="button"
              onClick={() => runLayout("keep")}
              className="aasan-press w-full font-semibold"
            >
              <Plus className="size-3.5" />
              Keep my tables, add the rest
            </Button>

            {!confirmReplace ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setConfirmReplace(true)}
                className="aasan-press w-full"
              >
                Replace all tables
              </Button>
            ) : (
              <Card className="aasan-fade-up border-rani/40 bg-rani/10 py-0">
                <CardContent className="p-2.5 space-y-2">
                  <p className="text-[11px] font-medium text-rani">
                    Replace all {existingStats.tables} existing tables with {totalTablesNeeded} new tables?
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => runLayout("replace")}
                      className="flex-1 bg-rani text-ivory hover:bg-rani/90"
                    >
                      Confirm
                    </Button>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      onClick={() => setConfirmReplace(false)}
                      className="flex-1 bg-card"
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Shortfall Alert + What-ifs */}
          {draft?.fitMessage && (
            <Alert variant="destructive" className="aasan-fade-up border-rani bg-rani/10 text-rani">
              <AlertCircle className="size-4" />
              <AlertTitle className="text-xs font-bold">Shortfall</AlertTitle>
              <AlertDescription className="space-y-2 text-xs text-rani">
                <p>{draft.fitMessage}</p>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => runLayout(activeMode, { seats: 12 })}
                    className="bg-card text-ink text-[11px]"
                  >
                    12 seats / table
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => runLayout(activeMode, { shape: "rect" })}
                    className="bg-card text-ink text-[11px]"
                  >
                    Rectangular tables
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      runLayout(activeMode, {
                        nextClearances: { ...clearances, tableAisle: 1.2 },
                      })
                    }
                    className="bg-card text-ink text-[11px]"
                  >
                    Aisle 1.2 m
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => runLayout(activeMode, { widerBy: 5 })}
                    className="bg-card text-ink text-[11px]"
                  >
                    Venue +5 m wide
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => runLayout(activeMode, { deeperBy: 5 })}
                    className="bg-card text-ink text-[11px]"
                  >
                    Venue +5 m deep
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Sticky Apply / Discard / Back */}
        <div className="shrink-0 p-3 border-t border-border bg-card/95 backdrop-blur-sm space-y-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!draft}
              onClick={() => {
                discardDraft();
                toast.info("Preview discarded");
              }}
              className="aasan-press flex-1"
            >
              Discard
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!draft}
              onClick={() => {
                applyDraft();
                toast.success(`Applied ${previewStats.tables} tables (${previewStats.seats} seats)`);
              }}
              className="aasan-press flex-1 bg-peacock text-ivory hover:bg-peacock/90"
            >
              <Check className="size-3.5" />
              Apply ({previewStats.seats} seats)
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setActiveStep("venue")}
            className="w-full"
          >
            Back to Venue
          </Button>
        </div>
      </aside>

      {/* Canvas Preview */}
      <div className="aasan-float-panel flex-1 flex flex-col min-w-0 min-h-[380px] overflow-hidden">
        <div className="h-9 shrink-0 border-b border-border px-4 flex items-center justify-between bg-card/70 text-xs text-muted-foreground">
          <span>
            Preview: <strong className="text-ink">{previewStats.tables}</strong> tables ·{" "}
            <strong className="text-ink">{previewStats.seats}</strong> seats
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
          outOfBoundsIds={outOfBoundsIds}
          clearances={clearances}
          showClearances
          snapEnabled={true}
          aisles={draft?.aisles}
          showAisles={showAisles}
          onSelect={() => {}}
          onUpdateObject={() => {}}
          onDropNewObject={() => {}}
        />
      </div>
    </div>
  );
}
