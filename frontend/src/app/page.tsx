"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ObjectPalette } from "@/components/ObjectPalette";
import { PropertiesPanel } from "@/components/PropertiesPanel";
import { GuestSetupModal, GuestSummary } from "@/components/GuestSetupModal";
import { ChairSetupModal } from "@/components/ChairSetupModal";

const VenueCanvas = dynamic(
  () => import("@/components/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false }
);
import {
  clampToVenue,
  DEFAULT_VENUE,
  detectOverlaps,
  generateNextId,
} from "@/lib/venue-utils";
import { PaletteItem, SeatPriority, VenueData, VenueObject } from "@/types/venue";

const STORAGE_KEY = "aasan-venue-v1";
const GUEST_STORAGE_KEY = "aasan-guests-v1";

const DEFAULT_GUESTS: GuestSummary = {
  mode: "detailed",
  total: 400,
  normal: 320,
  special: 50,
  vip: 30,
};

export default function VenueEditorPage() {
  const [venue, setVenue] = useState<VenueData>(DEFAULT_VENUE);
  const [history, setHistory] = useState<VenueData[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [guests, setGuests] = useState<GuestSummary>(DEFAULT_GUESTS);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [showChairModal, setShowChairModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as VenueData;
        if (parsed && Array.isArray(parsed.objects)) {
          setVenue(parsed);
        }
      }
      const savedGuests = localStorage.getItem(GUEST_STORAGE_KEY);
      if (savedGuests) {
        setGuests(JSON.parse(savedGuests) as GuestSummary);
      } else {
        setShowGuestModal(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const overlappingIds = useMemo(() => detectOverlaps(venue.objects), [venue.objects]);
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

  function pushHistory(prev: VenueData) {
    setHistory((h) => [...h.slice(-29), prev]);
  }

  function handleUndo() {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setVenue(previous);
      return h.slice(0, -1);
    });
  }

  function handleUpdateObject(updated: VenueObject, commitHistory = true) {
    setVenue((prev) => {
      if (commitHistory) pushHistory(prev);
      return {
        ...prev,
        objects: prev.objects.map((o) => (o.id === updated.id ? updated : o)),
      };
    });
  }

  function handleAddChairsGrid(config: {
    count: number;
    rows: number;
    cols: number;
    priority: SeatPriority;
  }) {
    setVenue((prev) => {
      pushHistory(prev);
      const nextObjects = [...prev.objects];
      const spacing = 0.8;
      const startX = prev.width / 2 - ((config.cols - 1) * spacing) / 2;
      const startY = prev.depth / 2 - ((config.rows - 1) * spacing) / 2;

      let lastId: string | null = null;
      for (let i = 0; i < config.count; i++) {
        const r = Math.floor(i / config.cols);
        const c = i % config.cols;
        const id = generateNextId("table", nextObjects);
        lastId = id;
        nextObjects.push(
          clampToVenue(
            {
              id,
              type: "table",
              shape: "seat",
              x: startX + c * spacing,
              y: startY + r * spacing,
              rotation: 0,
              w: 0.6,
              d: 0.6,
              seats: 1,
              wheelchairSpots: 0,
              priority: config.priority,
            },
            prev.width,
            prev.depth
          )
        );
      }
      if (lastId) setSelectedId(lastId);
      return { ...prev, objects: nextObjects };
    });
    setShowChairModal(false);
  }

  function handleAddObject(item: PaletteItem, x?: number, y?: number) {
    setVenue((prev) => {
      pushHistory(prev);
      const id = generateNextId(item.type, prev.objects);
      const newObj: VenueObject = clampToVenue(
        {
          id,
          type: item.type,
          shape: item.shape,
          x: x ?? prev.width / 2,
          y: y ?? prev.depth / 2,
          rotation: 0,
          r: item.defaultR,
          w: item.defaultW,
          d: item.defaultD,
          seats: item.defaultSeats,
          wheelchairSpots: item.defaultWheelchairSpots,
          draught: item.defaultDraught,
        },
        prev.width,
        prev.depth
      );
      setSelectedId(id);
      return { ...prev, objects: [...prev.objects, newObj] };
    });
  }

  function handleDuplicateObject(obj: VenueObject) {
    setVenue((prev) => {
      pushHistory(prev);
      const id = generateNextId(obj.type, prev.objects);
      const copy = clampToVenue(
        { ...obj, id, x: obj.x + 1.5, y: obj.y + 1.5 },
        prev.width,
        prev.depth
      );
      setSelectedId(id);
      return { ...prev, objects: [...prev.objects, copy] };
    });
  }

  function handleDeleteObject(id: string) {
    setVenue((prev) => {
      pushHistory(prev);
      return { ...prev, objects: prev.objects.filter((o) => o.id !== id) };
    });
    if (selectedId === id) setSelectedId(null);
  }

  function handleUpdateVenueSize(width: number, depth: number) {
    setVenue((prev) => {
      pushHistory(prev);
      return {
        width,
        depth,
        objects: prev.objects.map((o) => clampToVenue(o, width, depth)),
      };
    });
  }

  function handleSave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(venue));
    setStatusMessage("Saved");
    setTimeout(() => setStatusMessage(null), 2000);
  }

  function handleClearCanvas() {
    if (venue.objects.length === 0) return;
    pushHistory(venue);
    setVenue((prev) => ({ ...prev, objects: [] }));
    setSelectedId(null);
    setStatusMessage("Cleared");
    setTimeout(() => setStatusMessage(null), 2000);
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify({ venue }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aasan-venue.json";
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
        const nextVenue: VenueData = parsed.venue ?? parsed;
        if (nextVenue && Array.isArray(nextVenue.objects)) {
          pushHistory(venue);
          setVenue(nextVenue);
          setSelectedId(null);
          setStatusMessage("Loaded");
          setTimeout(() => setStatusMessage(null), 2000);
        }
      } catch {
        setStatusMessage("Invalid JSON");
        setTimeout(() => setStatusMessage(null), 2500);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        handleDeleteObject(selectedId);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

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
            <span>{stats.wheelchair} WC</span>
            {overlappingIds.size > 0 && (
              <span className="px-2 py-0.5 rounded bg-rani/15 text-rani font-medium">
                {overlappingIds.size} overlapping
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {statusMessage && (
            <span className="text-xs font-medium text-peacock mr-2">{statusMessage}</span>
          )}

          <button
            type="button"
            onClick={() => setShowGuestModal(true)}
            className="px-2.5 py-1.5 rounded border border-peacock/40 bg-peacock/10 hover:bg-peacock/15 text-xs font-medium text-peacock tabular-nums cursor-pointer"
          >
            Guests: {guests.total}
          </button>

          <button
            type="button"
            onClick={() => setSnapEnabled((s) => !s)}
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
            onClick={handleUndo}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-xs font-medium text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Undo
          </button>

          <button
            type="button"
            disabled={venue.objects.length === 0}
            onClick={handleClearCanvas}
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
            onClick={handleSave}
            className="px-3.5 py-1.5 rounded bg-marigold hover:bg-marigold/90 text-ink text-xs font-semibold cursor-pointer"
          >
            Save Layout
          </button>
        </div>
      </header>

      {/* 3-Pane Workspace */}
      <div className="flex-1 flex min-h-0">
        <ObjectPalette
          onAddObject={(item) => {
            if (item.shape === "seat") {
              setShowChairModal(true);
            } else {
              handleAddObject(item);
            }
          }}
        />
        <VenueCanvas
          venue={venue}
          selectedId={selectedId}
          overlappingIds={overlappingIds}
          snapEnabled={snapEnabled}
          onSelect={setSelectedId}
          onUpdateObject={handleUpdateObject}
          onDropNewObject={handleAddObject}
        />
        <PropertiesPanel
          venue={venue}
          selectedObject={selectedObject}
          isOverlapping={selectedObject ? overlappingIds.has(selectedObject.id) : false}
          onUpdateVenueSize={handleUpdateVenueSize}
          onUpdateObject={handleUpdateObject}
          onDuplicateObject={handleDuplicateObject}
          onDeleteObject={handleDeleteObject}
        />
      </div>

      {showGuestModal && (
        <GuestSetupModal
          initialValue={guests}
          onConfirm={(summary) => {
            setGuests(summary);
            localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(summary));
            setShowGuestModal(false);
          }}
          onClose={() => setShowGuestModal(false)}
        />
      )}
      {showChairModal && (
        <ChairSetupModal
          onConfirm={handleAddChairsGrid}
          onClose={() => setShowChairModal(false)}
        />
      )}
    </div>
  );
}
