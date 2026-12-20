"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  Database,
  Download,
  Loader2,
  Moon,
  MoreHorizontal,
  Redo2,
  Sun,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ObjectPalette } from "@/components/ObjectPalette";
import { PropertiesPanel } from "@/components/PropertiesPanel";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { detectOverlaps, isRoutedAisle } from "@/lib/venue-utils";
import { detectAutoTableConflicts, detectOutOfBounds, findConflictingPaths } from "@/lib/table-layout";
import {
  isSoundMuted,
  playClick,
  playPillSlide,
  playSave,
  setSoundMuted,
  subscribeSoundMuted,
} from "@/lib/sound";
import { useEventStore, WorkflowStep } from "@/store/useEventStore";

function CanvasSkeleton() {
  return (
    <div className="flex-1 flex items-center justify-center bg-surface-muted/35 p-6">
      <div className="w-full max-w-2xl space-y-3 animate-pulse">
        <div className="h-4 w-40 rounded-md bg-surface-muted" />
        <div className="h-64 w-full rounded-xl bg-surface-muted/80 border border-border/50" />
      </div>
    </div>
  );
}

function StepSkeleton() {
  return (
    <div className="flex-1 p-3 flex gap-3 min-h-0">
      <div className="aasan-float-panel w-72 shrink-0 p-4 space-y-3 animate-pulse hidden md:block">
        <div className="h-4 w-28 rounded-md bg-surface-muted" />
        <div className="h-9 w-full rounded-lg bg-surface-muted/80" />
        <div className="h-24 w-full rounded-xl bg-surface-muted/70" />
        <div className="h-24 w-full rounded-xl bg-surface-muted/60" />
      </div>
      <div className="aasan-float-panel flex-1 p-6 space-y-4 animate-pulse">
        <div className="h-5 w-44 rounded-md bg-surface-muted" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="h-20 rounded-xl bg-surface-muted/80" />
          <div className="h-20 rounded-xl bg-surface-muted/80" />
          <div className="h-20 rounded-xl bg-surface-muted/80" />
          <div className="h-20 rounded-xl bg-surface-muted/80" />
        </div>
        <div className="h-64 rounded-xl bg-surface-muted/65 border border-border/40" />
      </div>
    </div>
  );
}

const VenueCanvas = dynamic(
  () => import("@/components/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false, loading: () => <CanvasSkeleton /> }
);

const GuestsStep = dynamic(
  () => import("@/components/GuestsStep").then((mod) => mod.GuestsStep),
  { ssr: false, loading: () => <StepSkeleton /> }
);

const TablesStep = dynamic(
  () => import("@/components/TablesStep").then((mod) => mod.TablesStep),
  { ssr: false, loading: () => <StepSkeleton /> }
);

const RulesStep = dynamic(
  () => import("@/components/RulesStep").then((mod) => mod.RulesStep),
  { ssr: false, loading: () => <StepSkeleton /> }
);

const PlanStep = dynamic(
  () => import("@/components/PlanStep").then((mod) => mod.PlanStep),
  { ssr: false, loading: () => <StepSkeleton /> }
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
  const hasUnknownHinglishCount = useEventStore((s) => s.hasUnknownHinglishCount);
  const draft = useEventStore((s) => s.draft);
  const clearances = useEventStore((s) => s.clearances);
  const history = useEventStore((s) => s.history);
  const future = useEventStore((s) => s.future);
  const selectedId = useEventStore((s) => s.selectedId);
  const snapEnabled = useEventStore((s) => s.snapEnabled);
  const reflowNotice = useEventStore((s) => s.reflowNotice);
  const venueGrowOffer = useEventStore((s) => s.venueGrowOffer);
  const cloudEventId = useEventStore((s) => s.cloudEventId);
  const cloudVersion = useEventStore((s) => s.cloudVersion);
  const rules = useEventStore((s) => s.rules);
  const latestPlan = useEventStore((s) => s.latestPlan);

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
  const setCloudMeta = useEventStore((s) => s.setCloudMeta);
  const loadFromCloudRecord = useEventStore((s) => s.loadFromCloudRecord);
  const reflowConflicts = useEventStore((s) => s.reflowConflicts);
  const dismissReflowNotice = useEventStore((s) => s.dismissReflowNotice);
  const dismissVenueGrowOffer = useEventStore((s) => s.dismissVenueGrowOffer);
  const exportEventJson = useEventStore((s) => s.exportEventJson);
  const importEventJson = useEventStore((s) => s.importEventJson);

  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const muted = useSyncExternalStore(subscribeSoundMuted, isSoundMuted, () => false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function toggleMute() {
    const next = !muted;
    setSoundMuted(next);
    if (!next) playClick();
  }

  function toggleTheme() {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  }

  // Sliding pill measurement for wizard stepper (primitive deps + resize-safe + no mount jump)
  const stepperRef = useRef<HTMLDivElement | null>(null);
  const stepBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const hasDraft = draft !== null;
  const hasGuestErrors = guestErrors.length > 0;
  const hasPlan = latestPlan !== null;

  const overlappingIds = useMemo(() => detectOverlaps(venue.objects), [venue.objects]);
  const conflictingAutoIds = useMemo(
    () => detectAutoTableConflicts(venue, clearances),
    [venue, clearances]
  );
  const conflictCount = conflictingAutoIds.size;
  const conflictingPaths = useMemo(
    () => findConflictingPaths(venue, conflictingAutoIds, clearances),
    [venue, conflictingAutoIds, clearances]
  );
  const editableConflictPath = conflictingPaths.find((path) => !isRoutedAisle(path));
  const outOfBoundsItems = useMemo(
    () => detectOutOfBounds(venue, clearances),
    [venue, clearances]
  );
  const outOfBoundsIds = useMemo(
    () => new Set(outOfBoundsItems.map((i) => i.id)),
    [outOfBoundsItems]
  );

  useEffect(() => {
    function measure() {
      const activeEl = stepBtnRefs.current[activeStep];
      const parentEl = stepperRef.current;
      if (!activeEl || !parentEl) return;
      const parentRect = parentEl.getBoundingClientRect();
      const btnRect = activeEl.getBoundingClientRect();
      setPillStyle({
        left: btnRect.left - parentRect.left,
        width: btnRect.width,
        ready: true,
      });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeStep, hasDraft, hasGuestErrors, hasPlan, conflictCount]);

  const handleToggleSnap = useCallback(() => {
    setSnapEnabled(!snapEnabled);
  }, [setSnapEnabled, snapEnabled]);

  const handleLoadDemo = useCallback(() => {
    loadDemo();
    toast.success("Loaded demo venue & 392 synthetic guests");
  }, [loadDemo]);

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
    a.download = "samaroh-event.json";
    a.click();
    URL.revokeObjectURL(url);
    playSave();
    toast.success("Exported samaroh-event.json");
  }

  function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (importEventJson(parsed)) {
          toast.success(`Loaded ${file.name}`);
        } else {
          toast.error("Invalid event JSON format");
        }
      } catch {
        toast.error("Could not parse JSON file");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function handleSaveCloud() {
    setSaving(true);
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
          toast.error(data.message ?? "Save failed");
          return;
        }
        setCloudMeta(data.event.eventId, data.event.version);
        setLastSavedAt("just now");
        playSave();
        toast.success(`Saved to cloud (v${data.event.version})`);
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
          toast.error(data.message ?? "Save failed");
          return;
        }
        setCloudMeta(data.event.eventId, data.event.version);
        setLastSavedAt("just now");
        const url = new URL(window.location.href);
        url.searchParams.set("event", data.event.eventId);
        window.history.replaceState({}, "", url.toString());
        playSave();
        toast.success("Saved to cloud — shareable URL updated");
      }
    } catch {
      toast.error("Cloud save failed");
    } finally {
      setSaving(false);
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
          setLastSavedAt(`v${data.event.version}`);
          toast.success(`Loaded event v${data.event.version} from cloud`);
        }
      })
      .catch(() => {
        toast.error("Failed to load event from URL");
      });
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

  const currentIndex = STEPS.findIndex((s) => s.id === activeStep);
  const prevStep = currentIndex > 0 ? STEPS[currentIndex - 1] : null;
  const nextStep = currentIndex < STEPS.length - 1 ? STEPS[currentIndex + 1] : null;

  let continueDisabledReason: string | null = null;
  if ((activeStep === "guests" || activeStep === "rules") && guests.length === 0) {
    continueDisabledReason = "Upload guests or load demo to continue";
  } else if (activeStep === "guests" && hasUnknownHinglishCount) {
    continueDisabledReason = "Confirm unknown guest counts before continuing";
  }

  function getStepStatus(stepId: WorkflowStep): {
    done: boolean;
    issueCount: number;
  } {
    switch (stepId) {
      case "venue":
        return {
          done: venue.objects.length > 0 && conflictingAutoIds.size === 0,
          issueCount: conflictingAutoIds.size,
        };
      case "guests":
        return {
          done: guests.length > 0 && guestErrors.length === 0 && !hasUnknownHinglishCount,
          issueCount: guestErrors.length + (hasUnknownHinglishCount ? 1 : 0),
        };
      case "tables":
        return {
          done: stats.tables > 0 && stats.seats >= guests.length && guests.length > 0 && !draft,
          issueCount: draft ? 1 : 0,
        };
      case "rules":
        return { done: guests.length > 0 && stats.tables > 0, issueCount: 0 };
      case "plan":
        return { done: latestPlan !== null, issueCount: 0 };
    }
  }

  return (
    <AppErrorBoundary>
      <div className="h-screen flex flex-col bg-ivory text-ink overflow-hidden">
        {/* Modern Floating Navbar with Centered Sliding Pill Stepper */}
        <header className="mx-3 mt-2.5 shrink-0 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[0_8px_24px_-16px_rgba(26,24,38,0.22)] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex size-8 items-center justify-center rounded-xl bg-peacock shadow-xs shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/swyra-micro-white.svg"
                alt="Samaroh logo"
                className="size-5 object-contain"
              />
            </div>
            <div className="leading-tight">
              <h1 className="text-sm font-bold tracking-tight text-ink">Samaroh</h1>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {venue.width}×{venue.depth}m · {stats.tables}t · {stats.seats}s · {guests.length}g · {stats.wheelchair} WC
              </p>
            </div>
            {conflictingAutoIds.size > 0 ? (
              <Badge variant="destructive" className="gap-1 ml-1">
                <AlertTriangle className="size-3" />
                {conflictingAutoIds.size} conflict{conflictingAutoIds.size === 1 ? "" : "s"}
              </Badge>
            ) : (
              overlappingIds.size > 0 && (
                <Badge variant="destructive" className="gap-1 ml-1">
                  <AlertTriangle className="size-3" />
                  {overlappingIds.size} overlap
                </Badge>
              )
            )}
            {outOfBoundsItems.length > 0 && (
              <Badge variant="destructive" className="gap-1 ml-1">
                <AlertTriangle className="size-3" />
                {outOfBoundsItems.length} out of bounds
              </Badge>
            )}
          </div>

          {/* Center: Sliding Pill Stepper */}
          <nav
            aria-label="Workflow steps"
            className="flex items-center justify-center order-3 xl:order-2 w-full xl:w-auto overflow-x-auto"
          >
            <div
              ref={stepperRef}
              className="relative inline-flex items-center gap-0.5 rounded-full bg-surface-muted p-1 border border-border/60"
            >
              <div
                aria-hidden
                className={`aasan-pill-indicator absolute top-1 bottom-1 left-0 rounded-full bg-peacock shadow-xs pointer-events-none ${
                  pillStyle.ready ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  transform: `translateX(${pillStyle.left}px)`,
                  width: `${pillStyle.width}px`,
                }}
              />

              {STEPS.map((step, index) => {
                const isActive = activeStep === step.id;
                const status = getStepStatus(step.id);
                const showDraftBadge = step.id === "tables" && draft !== null;

                return (
                  <button
                    key={step.id}
                    ref={(el) => {
                      stepBtnRefs.current[step.id] = el;
                    }}
                    type="button"
                    onClick={() => {
                      if (activeStep !== step.id) {
                        playPillSlide(index > currentIndex ? 1 : -1);
                      }
                      setActiveStep(step.id);
                    }}
                    className={`relative z-10 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring/40 flex items-center gap-1.5 whitespace-nowrap ${
                      isActive ? "text-ivory" : "text-ink/75 hover:text-ink"
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center size-4 rounded-full text-[10px] font-bold transition-colors ${
                        isActive
                          ? "bg-ivory/25 text-ivory"
                          : status.done
                          ? "bg-peacock/15 text-peacock"
                          : "bg-ink/10 text-ink/70"
                      }`}
                    >
                      {status.done && !isActive ? (
                        <Check className="size-2.5 stroke-[3]" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span>{step.label}</span>
                    {showDraftBadge ? (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-marigold text-[#1a1826] text-[10px] font-semibold">
                        Draft
                      </span>
                    ) : (
                      status.issueCount > 0 && (
                        <span
                          className={`ml-0.5 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full text-[10px] font-bold ${
                            isActive ? "bg-ivory text-rani" : "bg-rani/15 text-rani"
                          }`}
                        >
                          {status.issueCount}
                        </span>
                      )
                    )}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right: Compact Icon Actions with Tooltips */}
          <div className="flex items-center gap-1.5 order-2 xl:order-3">
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    className={`mr-1 size-2 rounded-full ${
                      lastSavedAt ? "bg-peacock" : "bg-marigold"
                    }`}
                    aria-label={lastSavedAt ? `Saved ${lastSavedAt}` : "Unsaved changes"}
                  />
                }
              />
              <TooltipContent>
                {lastSavedAt ? `Saved to cloud ${lastSavedAt}` : "Unsaved changes"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleMute}
                    aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
                    className="aasan-press"
                  />
                }
              >
                {muted ? <VolumeX className="size-4 text-muted-foreground" /> : <Volume2 className="size-4" />}
              </TooltipTrigger>
              <TooltipContent>
                {muted ? "Unmute sound effects" : "Mute sound effects"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggleTheme}
                    aria-label="Toggle dark mode"
                    className="aasan-press"
                  />
                }
              >
                {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </TooltipTrigger>
              <TooltipContent>
                {isDark ? "Switch to light mode" : "Switch to dark mode"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={handleLoadDemo}
                    aria-label="Load demo"
                    className="aasan-press"
                  />
                }
              >
                <Database className="size-4" />
              </TooltipTrigger>
              <TooltipContent>Load demo (venue + 392 guests)</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <DropdownMenuTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          className="aasan-press"
                          aria-label="More actions"
                        />
                      }
                    />
                  }
                >
                  <MoreHorizontal className="size-4" />
                </TooltipTrigger>
                <TooltipContent>Actions (JSON, Undo, Redo, Clear)</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer"
                >
                  <Upload className="size-3.5" />
                  Load JSON
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleExportJson} className="cursor-pointer">
                  <Download className="size-3.5" />
                  Export JSON
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={history.length === 0}
                  onClick={undo}
                  className="cursor-pointer"
                >
                  <Undo2 className="size-3.5" />
                  Undo
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={future.length === 0}
                  onClick={redo}
                  className="cursor-pointer"
                >
                  <Redo2 className="size-3.5" />
                  Redo
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabled={venue.objects.length === 0}
                  onClick={() => {
                    clearVenue();
                    toast.info("Canvas cleared");
                  }}
                  className="cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                  Clear venue
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    size="icon-sm"
                    disabled={saving}
                    onClick={handleSaveCloud}
                    aria-label="Save to Cloud"
                    className="aasan-press bg-peacock text-[#fbf9f5] hover:bg-peacock/90"
                  />
                }
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Cloud className="size-4" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {saving
                  ? "Saving to cloud…"
                  : cloudEventId
                  ? `Save to Cloud (v${cloudVersion ?? 1})`
                  : "Save to Cloud"}
              </TooltipContent>
            </Tooltip>
          </div>
        </header>

        {/* Auto-table Conflict / Re-flow Banner */}
        {activeStep === "venue" && conflictingAutoIds.size > 0 && (
          <div
            role="alert"
            className="aasan-fade-up mx-3 mt-2 shrink-0 rounded-xl border border-rani/35 bg-rani/12 px-4 py-2 flex items-center justify-between text-xs text-rani"
          >
            <span className="font-medium flex items-center gap-1.5">
              <AlertTriangle className="size-3.5" />
              {conflictingAutoIds.size}{" "}
              {conflictingAutoIds.size === 1 ? "table" : "tables"} now conflict (overlap or clearance). Re-flow auto tables?
            </span>
            <button
              type="button"
              onClick={reflowConflicts}
              className="aasan-press px-3 py-1 rounded-lg bg-[#b0185a] text-white hover:bg-[#93144a] font-semibold cursor-pointer"
            >
              Re-flow
            </button>
          </div>
        )}

        {activeStep === "venue" && venueGrowOffer && conflictingAutoIds.size === 0 && (
          <div className="aasan-fade-up mx-3 mt-2 shrink-0 rounded-xl border border-peacock/35 bg-peacock/10 px-4 py-2 flex items-center justify-between text-xs text-peacock">
            <span className="font-medium">
              Venue grew. Re-flow auto tables into the extra space?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dismissVenueGrowOffer}
                className="text-xs underline cursor-pointer"
              >
                Keep as is
              </button>
              <button
                type="button"
                onClick={reflowConflicts}
                className="aasan-press px-3 py-1 rounded-lg bg-peacock text-ivory hover:bg-peacock/90 font-semibold cursor-pointer"
              >
                Re-flow
              </button>
            </div>
          </div>
        )}

        {activeStep === "venue" && reflowNotice && (
          <div
            role="status"
            className={`aasan-fade-up mx-3 mt-2 shrink-0 rounded-xl border px-4 py-2 text-xs ${conflictCount > 0 ? "border-rani/35 bg-rani/12 text-rani" : "border-peacock/30 bg-peacock/12 text-peacock"}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{reflowNotice}</span>
              <button
                type="button"
                onClick={dismissReflowNotice}
                className="text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            {conflictCount > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                <span>
                  {conflictingPaths.length > 0
                    ? `Conflicting paths: ${conflictingPaths.map((path) => path.label?.trim() || path.id).join(", ")}. ${editableConflictPath ? "Move an editable path or enlarge the venue" : "Regenerate auto aisles in Tables or enlarge the venue"}, then re-flow again.`
                    : "Check pinned tables and clearances, or make more space before trying again."}
                </span>
                {editableConflictPath && (
                  <button type="button" onClick={() => setSelectedId(editableConflictPath.id)} className="font-semibold underline underline-offset-2">
                    Inspect {editableConflictPath.label?.trim() || editableConflictPath.id}
                  </button>
                )}
                <button type="button" onClick={() => updateVenueSize(venue.width + 5, venue.depth)} className="font-semibold underline underline-offset-2">
                  Venue +5 m wide
                </button>
                <button type="button" onClick={() => updateVenueSize(venue.width, venue.depth + 5)} className="font-semibold underline underline-offset-2">
                  Venue +5 m deep
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Workspace */}
        <div key={activeStep} className="aasan-fade-up flex-1 flex min-h-0">
          {activeStep === "venue" ? (
            <div className="flex-1 flex flex-col md:flex-row gap-3 p-3 min-h-0 overflow-y-auto md:overflow-hidden">
              <ObjectPalette onAddObject={addVenueObject} />
              <div className="aasan-float-panel flex-1 flex flex-col min-w-0 min-h-[380px] overflow-hidden">
                <VenueCanvas
                  venue={venue}
                  selectedId={selectedId}
                  overlappingIds={overlappingIds}
                  outOfBoundsIds={outOfBoundsIds}
                  clearances={clearances}
                  showClearances
                  snapEnabled={snapEnabled}
                  onSelect={setSelectedId}
                  onUpdateObject={updateVenueObject}
                  onDropNewObject={addVenueObject}
                  onToggleSnap={handleToggleSnap}
                  onUndo={undo}
                  onRedo={redo}
                  canUndo={history.length > 0}
                  canRedo={future.length > 0}
                />
              </div>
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
              onLoadDemo={handleLoadDemo}
            />
          ) : activeStep === "tables" ? (
            <TablesStep />
          ) : activeStep === "rules" ? (
            <RulesStep />
          ) : (
            <PlanStep />
          )}
        </div>

        {/* Modern Floating Footer */}
        <footer className="mx-3 mb-2.5 h-12 shrink-0 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[0_8px_24px_-16px_rgba(26,24,38,0.22)] pl-4 pr-16 flex items-center justify-between">
          <div>
            {prevStep && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveStep(prevStep.id)}
                className="aasan-press"
              >
                <ArrowLeft className="size-3.5" />
                Back: {prevStep.label}
              </Button>
            )}
          </div>

          <span className="text-[11px] text-muted-foreground hidden sm:inline">
            Step {currentIndex + 1} of {STEPS.length} — {STEPS[currentIndex]?.description}
          </span>

          <div>
            {nextStep && (
              continueDisabledReason ? (
                <Tooltip>
                  <TooltipTrigger
                    render={<span className="inline-flex" />}
                  >
                    <Button
                      type="button"
                      size="sm"
                      disabled
                      className="aasan-press"
                    >
                      Continue: {nextStep.label}
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{continueDisabledReason}</TooltipContent>
                </Tooltip>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveStep(nextStep.id)}
                  className="aasan-press bg-marigold text-ink hover:bg-marigold/90 font-semibold"
                >
                  Continue: {nextStep.label}
                  <ArrowRight className="size-3.5" />
                </Button>
              )
            )}
          </div>
        </footer>
      </div>
    </AppErrorBoundary>
  );
}
