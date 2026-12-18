"use client";

import React from "react";
import { BuffetServes, VenueData, VenueObject, WarmthOverride } from "@/types/venue";
import { clampToVenue, getRoundTableRadius, PALETTE_ITEMS } from "@/lib/venue-utils";

interface PropertiesPanelProps {
  venue: VenueData;
  selectedObject: VenueObject | null;
  isOverlapping: boolean;
  onUpdateVenueSize: (width: number, depth: number) => void;
  onUpdateObject: (obj: VenueObject, commitHistory?: boolean) => void;
  onDuplicateObject: (obj: VenueObject) => void;
  onDeleteObject: (id: string) => void;
}

export function PropertiesPanel({
  venue,
  selectedObject,
  isOverlapping,
  onUpdateVenueSize,
  onUpdateObject,
  onDuplicateObject,
  onDeleteObject,
}: PropertiesPanelProps) {
  if (!selectedObject) {
    return (
      <aside className="w-72 shrink-0 border-l border-ink/15 bg-ivory p-4 flex flex-col gap-4 overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-ink">Venue</h2>
          <p className="text-xs text-ink/60 mt-0.5">Dimensions in metres</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Width (m)
            <input
              type="number"
              min={10}
              max={120}
              step={1}
              value={venue.width}
              onChange={(e) => onUpdateVenueSize(Number(e.target.value) || 40, venue.depth)}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums text-ink focus:outline-none focus:border-peacock"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Depth (m)
            <input
              type="number"
              min={10}
              max={120}
              step={1}
              value={venue.depth}
              onChange={(e) => onUpdateVenueSize(venue.width, Number(e.target.value) || 30)}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums text-ink focus:outline-none focus:border-peacock"
            />
          </label>
        </div>

        <div className="mt-2 p-3 rounded border border-ink/10 bg-white text-xs text-ink/75 space-y-1.5">
          <p className="font-medium text-ink">Tips</p>
          <p>Select any object on the floor to move, resize, rotate, or edit its seats.</p>
        </div>
      </aside>
    );
  }

  function updateField(patch: Partial<VenueObject>) {
    if (!selectedObject) return;
    const next = clampToVenue({ ...selectedObject, ...patch }, venue.width, venue.depth);
    onUpdateObject(next, true);
  }

  const paletteDescription = PALETTE_ITEMS.find(
    (item) =>
      item.type === selectedObject.type &&
      (item.shape === undefined || item.shape === selectedObject.shape)
  )?.description;

  const description =
    selectedObject.type === "table" && selectedObject.shape !== "seat"
      ? `${selectedObject.shape === "rect" ? "Rectangular" : "Circular"} ${
          selectedObject.seats ?? 4
        }-seat table.${
          selectedObject.wheelchairSpots
            ? ` ${selectedObject.wheelchairSpots} wheelchair ${
                selectedObject.wheelchairSpots === 1 ? "spot" : "spots"
              }.`
            : ""
        }`
      : paletteDescription;

  return (
    <aside className="w-72 shrink-0 border-l border-ink/15 bg-ivory p-4 flex flex-col gap-4 overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-ink">{selectedObject.label || selectedObject.id}</h2>
          <p className="text-xs text-ink/60 capitalize">
            {selectedObject.id} · {selectedObject.type.replace("_", " ")}
          </p>
        </div>
        {isOverlapping && (
          <span className="px-2 py-0.5 rounded bg-rani/15 text-rani text-xs font-medium">
            Overlap
          </span>
        )}
      </div>

      <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
        Name / Label
        <input
          type="text"
          placeholder={selectedObject.id}
          value={selectedObject.label ?? ""}
          onChange={(e) => updateField({ label: e.target.value })}
          className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm text-ink focus:outline-none focus:border-peacock"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
          X (m)
          <input
            type="number"
            step={0.5}
            value={selectedObject.x}
            onChange={(e) => updateField({ x: Number(e.target.value) })}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
          Y (m)
          <input
            type="number"
            step={0.5}
            value={selectedObject.y}
            onChange={(e) => updateField({ y: Number(e.target.value) })}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
          />
        </label>
      </div>

      {selectedObject.r !== undefined ? (
        <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
          Radius (m)
          <input
            type="number"
            min={0.4}
            step={0.1}
            value={selectedObject.r}
            onChange={(e) => updateField({ r: Math.max(0.4, Number(e.target.value)) })}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
          />
        </label>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Width (m)
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={selectedObject.w ?? 2}
              onChange={(e) => updateField({ w: Math.max(0.5, Number(e.target.value)) })}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Depth (m)
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={selectedObject.d ?? 2}
              onChange={(e) => updateField({ d: Math.max(0.5, Number(e.target.value)) })}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
            />
          </label>
        </div>
      )}

      <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
        Rotation (deg)
        <input
          type="number"
          step={15}
          value={selectedObject.rotation ?? 0}
          onChange={(e) => updateField({ rotation: ((Number(e.target.value) % 360) + 360) % 360 })}
          className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
        />
      </label>

      {selectedObject.type === "table" && (
        <div className="space-y-3 pt-2 border-t border-ink/10">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Seats
              <input
                type="number"
                min={1}
                max={24}
                value={selectedObject.seats ?? 10}
                onChange={(e) => {
                  const nextSeats = Math.max(1, Number(e.target.value));
                  const patch: Partial<VenueObject> = { seats: nextSeats };
                  if (selectedObject.r !== undefined) {
                    patch.r = getRoundTableRadius(nextSeats);
                  }
                  updateField(patch);
                }}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Wheelchair
              <input
                type="number"
                min={0}
                max={6}
                value={selectedObject.wheelchairSpots ?? 0}
                onChange={(e) => updateField({ wheelchairSpots: Math.max(0, Number(e.target.value)) })}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums focus:outline-none focus:border-peacock"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Warmth Override
            <select
              value={selectedObject.warmthOverride ?? "auto"}
              onChange={(e) =>
                updateField({ warmthOverride: e.target.value as WarmthOverride })
              }
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm text-ink focus:outline-none focus:border-peacock"
            >
              <option value="auto">Auto</option>
              <option value="warm">Warm</option>
              <option value="cold">Cold</option>
            </select>
          </label>
        </div>
      )}

      {(selectedObject.type === "gate" || selectedObject.type === "open_side") && (
        <label className="flex items-center gap-2 pt-2 border-t border-ink/10 text-xs font-medium text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(selectedObject.draught)}
            onChange={(e) => updateField({ draught: e.target.checked })}
            className="accent-peacock"
          />
          Cold draught source
        </label>
      )}

      {selectedObject.type === "buffet" && (
        <label className="flex flex-col gap-1 pt-2 border-t border-ink/10 text-xs font-medium text-ink/80">
          Serves
          <select
            value={selectedObject.serves ?? "both"}
            onChange={(e) => updateField({ serves: e.target.value as BuffetServes })}
            className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm text-ink focus:outline-none focus:border-peacock"
          >
            <option value="both">Both (Veg &amp; Non-veg)</option>
            <option value="veg">Veg</option>
            <option value="nonveg">Non-veg</option>
          </select>
        </label>
      )}

      <div className="mt-auto pt-4 border-t border-ink/10 flex flex-col gap-3">
        {description && (
          <div className="p-2.5 rounded border border-ink/10 bg-white/80">
            <p className="text-[11px] leading-snug text-ink/75">{description}</p>
          </div>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onDuplicateObject(selectedObject)}
            className="flex-1 px-3 py-1.5 rounded border border-ink/20 bg-white hover:border-peacock text-xs font-medium text-ink cursor-pointer"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => onDeleteObject(selectedObject.id)}
            className="flex-1 px-3 py-1.5 rounded border border-rani/30 bg-rani/10 hover:bg-rani/20 text-xs font-medium text-rani cursor-pointer"
          >
            Delete
          </button>
        </div>
      </div>
    </aside>
  );
}
