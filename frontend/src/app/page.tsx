"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ObjectPalette } from "@/components/ObjectPalette";
import { PropertiesPanel } from "@/components/PropertiesPanel";
import { GuestsStep } from "@/components/GuestsStep";
import { TablesStep } from "@/components/TablesStep";
import { RulesStep } from "@/components/RulesStep";
import { PlanStep } from "@/components/PlanStep";
import { detectOverlaps } from "@/lib/venue-utils";
import { detectAutoTableConflicts } from "@/lib/table-layout";
import { useEventStore, WorkflowStep } from "@/store/useEventStore";

const VenueCanvas = dynamic(
  () => import("@/components/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false }
);

const STEPS: { id: WorkflowStep; label: string; description: string }[] = [
  { id: "venue", label: "Venue", description: "Draw the floor plan, tables, gates, and heaters." },
  { id: "guests", label: "Guests", description: "Import guest CSV or generate synthetic guests." },
  { id: "tables", label: "Tables", description: "Calculate tables needed and auto-arrange seating on the floor." },
  { id: "rules", label: "Rules", description: "Configure avoid pairs, pins, and soft weights." },
  { id: "plan", label: "Plan", description: "Run the solver, inspect warmth heatmap, and replan." },
];

export default function VenueEditorPage() {
  const activeStep = useEventStore((s) => s.activeStep);
  const venue = useEventStore((s) => s.venue);
  const guests = useEventStore((s) => s.guests);
  const guestErrors = useEventStore((s) => s.guestErrors);
  const guestWarnings = useEventStore((s) => s.guestWarnings);
  const draft = useEventStore((s) => s.draft);
  const clearances = useEventStore((s) => s.clearances);
  const history = useEventStore((s) => s.history);
  const future = useEventStore((s) => s.future);
  const selectedId = useEventStore((s) => s.selectedId);
  const snapEnabled = useEventStore((s) => s.snapEnabled);
  const reflowNotice = useEventStore((s) => s.reflowNotice);

  const setActiveStep = useEventStore((s) => s.setActiveStep);
  const setSelectedId = useEventStore((s) => s.setSelectedId);
  const setSnapEnabled = useEventStore((s) => s.setSnapEnabled);
  const updateVenueObject = useEventStore((s) => s.updateVenueObject);
  const addVenueObject = useEventStore((s) => s.addVenueObject);
  const duplicateVenueObject = useEventStore((s) => s.duplicateVenueObject);
  const deleteVenueObject = useEventStore((s) => s.deleteVenueObject);
  const updateVenueSize = useEventStore((s) => s.updateVenueSize);
  const clearVenue = useEventStore((s) => s.clearVenue);
  const undo = useEventStore((s) => s.undo);
  const redo = useEventStore((s) => s.redo);
  const setGuests = useEventStore((s) => s.setGuests);
  const appendGuests = useEventStore((s) => s.appendGuests);
  const setHasUnknownHinglishCount = useEventStore((s) => s.setHasUnknownHinglishCount);
  const loadDemo = useEventStore((s) => s.loadDemo);
  const cloudEventId = useEventStore((s) => s.cloudEventId);
  const cloudVersion = useEventStore((s) => s.cloudVersion);
  const rules = useEventStore((s) => s.rules);
  const latestPlan = useEventStore((s) => s.latestPlan);
  const setCloudMeta = useEventStore((s) => s.setCloudMeta);
  const loadFromCloudRecord = useEventStore((s) => s.loadFromCloudRecord);
  const reflowConflicts = useEventStore((s) => s.reflowConflicts);
  const dismissReflowNotice = useEventStore((s) => s.dismissReflowNotice);
  const exportEventJson = useEventStore((s) => s.exportEventJson);
  const importEventJson = useEventStore((s) => s.importEventJson);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const overlappingIds = useMemo(() => detectOverlaps(venue.objects), [venue.objects]);
  const conflictingAutoIds = useMemo(
    () => detectAutoTableConflicts(venue, clearances),
    [venue, clearances]
  );

  const selectedObject = useMemo(
    () => venue.objects.find((o) => o.id === selectedId) ?? null,
    [venue.objects, selectedId]
  );

  const stats = useMemo(() => {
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

  function handleExportJson() {
    const json = exportEventJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aasan-event.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (importEventJson(parsed)) {
          setStatusMessage("Loaded");
          setTimeout(() => setStatusMessage(null), 2000);
        } else {
          setStatusMessage("Invalid JSON");
          setTimeout(() => setStatusMessage(null), 2500);
        }
      } catch {
        setStatusMessage("Invalid JSON");
        setTimeout(() => setStatusMessage(null), 2500);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function handleSaveCloud() {
    setStatusMessage("Saving…");
    try {
      if (cloudEventId && cloudVersion !== null) {
        const res = await fetch(`/api/events/${cloudEventId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            version: cloudVersion,
            venue,
            guests,
            rules,
            latestPlan,
          }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          message?: string;
          event?: { eventId: string; version: number };
        };
        if (!res.ok || !data.event) {
          setStatusMessage(data.message ?? "Save failed");
          setTimeout(() => setStatusMessage(null), 3000);
          return;
        }
        setCloudMeta(data.event.eventId, data.event.version);
        setStatusMessage(`Saved v${data.event.version}`);
      } else {
        const res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ venue, guests, rules, latestPlan }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          message?: string;
          event?: { eventId: string; version: number };
        };
        if (!res.ok || !data.event) {
          setStatusMessage(data.message ?? "Save failed");
          setTimeout(() => setStatusMessage(null), 3000);
          return;
        }
        setCloudMeta(data.event.eventId, data.event.version);
        const url = new URL(window.location.href);
        url.searchParams.set("event", data.event.eventId);
        window.history.replaceState({}, "", url.toString());
        setStatusMessage("Saved to DynamoDB");
      }
      setTimeout(() => setStatusMessage(null), 2500);
    } catch {
      setStatusMessage("Cloud save failed");
      setTimeout(() => setStatusMessage(null), 2500);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const eventId = params.get("event");
    if (!eventId) return;
    fetch(`/api/events/${eventId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && data.event) {
          loadFromCloudRecord(data.event);
          setStatusMessage(`Loaded v${data.event.version}`);
          setTimeout(() => setStatusMessage(null), 2000);
        }
      })
      .catch(() => {});
  }, [loadFromCloudRecord]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        deleteVenueObject(selectedId);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, selectedId, deleteVenueObject]);

  return (
    <div className="h-screen flex flex-col bg-ivory text-ink overflow-hidden">
      {/* Top Bar */}
      <header className="h-14 shrink-0 border-b border-ink/15 px-4 flex items-center justify-between gap-4 bg-ivory">
        <div className="flex items-center gap-4">
          <div className="flex items-baseline gap-2">
            <h1 className="text-base font-bold tracking-tight text-ink">Aasan</h1>
            <span className="text-xs text-ink/60">Venue Editor</span>
          </div>

          <div className="h-4 w-px bg-ink/15" />

          <div className="flex items-center gap-3 text-xs tabular-nums text-ink/80">
            <span>{venue.width}m × {venue.depth}m</span>
            <span>{stats.tables} tables</span>
            <span>{stats.seats} seats</span>
            <span>{guests.length} guests</span>
            <span>{stats.wheelchair} WC</span>
            {conflictingAutoIds.size > 0 ? (
              <span className="px-2 py-0.5 rounded bg-rani/15 text-rani font-medium">
                {conflictingAutoIds.size} table{" "}
                {conflictingAutoIds.size === 1 ? "conflict" : "conflicts"} (overlap or clearance)
              </span>
            ) : (
              overlappingIds.size > 0 && (
                <span className="px-2 py-0.5 rounded bg-rani/15 text-rani font-medium">
                  {overlappingIds.size} objects overlapping
                </span>
              )
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className="text-xs font-medium text-peacock mr-2">{statusMessage}</span>
          )}

          <button
            type="button"
            onClick={() => {
              loadDemo();
              setStatusMessage("Demo loaded (392 guests)");
              setTimeout(() => setStatusMessage(null), 2000);
            }}
            className="px-2.5 py-1.5 rounded border border-marigold bg-marigold/15 hover:bg-marigold/25 text-xs font-semibold text-ink cursor-pointer"
          >
            Load demo
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled(!snapEnabled)}
            className={`px-2.5 py-1.5 rounded border text-xs font-medium cursor-pointer transition-colors ${
              snapEnabled
                ? "border-peacock bg-peacock/10 text-peacock"
                : "border-ink/20 bg-white text-ink/70"
            }`}
          >
            Snap 0.5m
          </button>

          <button
            type="button"
            disabled={history.length === 0}
            onClick={undo}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-xs font-medium text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Undo
          </button>

          <button
            type="button"
            disabled={future.length === 0}
            onClick={redo}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-xs font-medium text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Redo
          </button>

          <button
            type="button"
            disabled={venue.objects.length === 0}
            onClick={clearVenue}
            className="px-2.5 py-1.5 rounded border border-rani/30 bg-rani/10 hover:bg-rani/20 text-xs font-medium text-rani disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white hover:border-peacock text-xs font-medium text-ink cursor-pointer"
          >
            Load JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white hover:border-peacock text-xs font-medium text-ink cursor-pointer"
          >
            Export JSON
          </button>

          <button
            type="button"
            onClick={handleSaveCloud}
            className="px-3 py-1.5 rounded bg-peacock hover:bg-peacock/90 text-xs font-semibold text-ivory cursor-pointer"
          >
            {cloudEventId ? `Save (v${cloudVersion ?? 1})` : "Save to Cloud"}
          </button>
        </div>
      </header>

      {/* Top Stepper */}
      <nav
        aria-label="Workflow steps"
        className="h-10 shrink-0 border-b border-ink/15 px-4 flex items-center gap-2 bg-white/70"
      >
        {STEPS.map((step, index) => {
          const isActive = activeStep === step.id;
          const showDraftBadge = step.id === "tables" && draft !== null;
          return (
            <React.Fragment key={step.id}>
              {index > 0 && <span className="text-ink/30 text-xs">›</span>}
              <button
                type="button"
                onClick={() => setActiveStep(step.id)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? "bg-peacock text-ivory"
                    : "text-ink/75 hover:bg-ink/5 hover:text-ink"
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold ${
                    isActive ? "bg-ivory/20 text-ivory" : "bg-ink/10 text-ink/70"
                  }`}
                >
                  {index + 1}
                </span>
                {step.label}
                {showDraftBadge && (
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-marigold text-ink text-[10px] font-semibold">
                    Unapplied preview
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Auto-table Conflict / Re-flow Banner */}
      {activeStep === "venue" && conflictingAutoIds.size > 0 && (
        <div
          role="alert"
          className="shrink-0 border-b border-rani/30 bg-rani/10 px-4 py-2 flex items-center justify-between text-xs text-rani"
        >
          <span className="font-medium">
            {conflictingAutoIds.size}{" "}
            {conflictingAutoIds.size === 1 ? "table" : "tables"} now conflict (overlap or clearance). Re-flow auto tables?
          </span>
          <button
            type="button"
            onClick={reflowConflicts}
            className="px-3 py-1 rounded bg-rani text-ivory font-semibold cursor-pointer hover:bg-rani/90"
          >
            Re-flow
          </button>
        </div>
      )}

      {activeStep === "venue" && reflowNotice && (
        <div className="shrink-0 border-b border-peacock/30 bg-peacock/10 px-4 py-2 flex items-center justify-between text-xs text-peacock">
          <span className="font-medium">{reflowNotice}</span>
          <button
            type="button"
            onClick={dismissReflowNotice}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Workspace */}
      {activeStep === "venue" ? (
        <div className="flex-1 flex min-h-0">
          <ObjectPalette onAddObject={(item) => addVenueObject(item)} />
          <VenueCanvas
            venue={venue}
            selectedId={selectedId}
            overlappingIds={overlappingIds}
            snapEnabled={snapEnabled}
            onSelect={setSelectedId}
            onUpdateObject={updateVenueObject}
            onDropNewObject={addVenueObject}
          />
          <PropertiesPanel
            venue={venue}
            selectedObject={selectedObject}
            isOverlapping={selectedObject ? overlappingIds.has(selectedObject.id) : false}
            onUpdateVenueSize={updateVenueSize}
            onUpdateObject={updateVenueObject}
            onDuplicateObject={duplicateVenueObject}
            onDeleteObject={deleteVenueObject}
          />
        </div>
      ) : activeStep === "guests" ? (
        <GuestsStep
          guests={guests}
          errors={guestErrors}
          warnings={guestWarnings}
          venueSeats={stats.seats}
          onChangeGuests={setGuests}
          onAppendGuests={appendGuests}
          onSetUnknownCountBlocked={setHasUnknownHinglishCount}
          onLoadDemo={loadDemo}
        />
      ) : activeStep === "tables" ? (
        <TablesStep />
      ) : activeStep === "rules" ? (
        <RulesStep />
      ) : (
        <PlanStep />
      )}
    </div>
  );
}
