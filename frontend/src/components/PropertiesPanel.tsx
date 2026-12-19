"use client";

import React from "react";
import { Copy, Trash2 } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  AnchorFrom,
  BuffetServes,
  VenueData,
  VenueObject,
  WallSide,
  WarmthOverride,
} from "@/types/venue";
import { findDjBooth } from "@/lib/dj-layout";
import {
  applyWallAnchor,
  clampToVenue,
  getObjectFacing,
  getRoundTableRadius,
  PALETTE_ITEMS,
  snapPointToWallAnchor,
} from "@/lib/venue-utils";

interface PropertiesPanelProps {
  venue: VenueData;
  selectedObject: VenueObject | null;
  isOverlapping: boolean;
  onUpdateVenueSize: (width: number, depth: number) => void;
  onUpdateObject: (obj: VenueObject, commitHistory?: boolean) => void;
  onDuplicateObject: (obj: VenueObject) => void;
  onDeleteObject: (id: string) => void;
}

export const PropertiesPanel = React.memo(function PropertiesPanel({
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
      <aside className="aasan-float-panel w-full md:w-72 shrink-0 p-4 flex flex-col gap-4 overflow-y-auto">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink/80">Venue</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">Dimensions in metres</p>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3">
          <div className="space-y-1">
            <Label htmlFor="venue-width" className="text-xs">Width (m)</Label>
            <Input
              id="venue-width"
              type="number"
              min={10}
              max={120}
              step={1}
              value={venue.width}
              onChange={(e) => onUpdateVenueSize(Number(e.target.value) || 40, venue.depth)}
              className="tabular-nums h-8"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="venue-depth" className="text-xs">Depth (m)</Label>
            <Input
              id="venue-depth"
              type="number"
              min={10}
              max={120}
              step={1}
              value={venue.depth}
              onChange={(e) => onUpdateVenueSize(venue.width, Number(e.target.value) || 30)}
              className="tabular-nums h-8"
            />
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground space-y-1.5">
          <p className="font-semibold text-ink">Tips</p>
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

  const combinedDj = selectedObject.type === "dance_floor" && !!findDjBooth(venue.objects, selectedObject.id);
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
      : selectedObject.type === "dance_floor" && !combinedDj
        ? "Sangeet / dance area. Kept clear of seating."
        : paletteDescription;

  return (
    <aside className="aasan-float-panel w-full md:w-72 shrink-0 min-h-0 flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-start justify-between gap-2 px-4 pt-4 pb-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink truncate">
            {selectedObject.label || selectedObject.id}
          </h2>
          <p className="text-xs text-muted-foreground capitalize">
            {selectedObject.id} · {selectedObject.type.replace("_", " ")}
          </p>
        </div>
        {isOverlapping && (
          <Badge variant="destructive" className="shrink-0">Overlap</Badge>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-3 space-y-3">
        <div className="space-y-1">
          <Label htmlFor="obj-label" className="text-xs">Name / Label</Label>
          <Input
            id="obj-label"
            type="text"
            placeholder={selectedObject.id}
            value={selectedObject.label ?? ""}
            onChange={(e) => updateField({ label: e.target.value })}
            className="h-8 text-xs bg-card"
          />
        </div>

        <Accordion
          multiple
          defaultValue={["position", "size", "seating", "advanced"]}
          className="shrink-0 overflow-visible rounded-none border-0 space-y-2"
        >
          <AccordionItem value="position" className="overflow-hidden rounded-xl border border-border bg-card">
          <AccordionTrigger className="py-2.5 text-xs font-semibold">Position</AccordionTrigger>
          <AccordionContent className="pb-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="obj-x" className="text-[11px]">X (m)</Label>
                <Input
                  id="obj-x"
                  type="number"
                  step={0.5}
                  value={selectedObject.x}
                  onChange={(e) => updateField({ x: Number(e.target.value) })}
                  className="h-8 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="obj-y" className="text-[11px]">Y (m)</Label>
                <Input
                  id="obj-y"
                  type="number"
                  step={0.5}
                  value={selectedObject.y}
                  onChange={(e) => updateField({ y: Number(e.target.value) })}
                  className="h-8 text-xs tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="obj-rot" className="text-[11px]">Rotation (deg)</Label>
              <Input
                id="obj-rot"
                type="number"
                step={15}
                value={selectedObject.rotation ?? 0}
                onChange={(e) =>
                  updateField({ rotation: ((Number(e.target.value) % 360) + 360) % 360 })
                }
                className="h-8 text-xs tabular-nums"
              />
            </div>

            {(selectedObject.type === "washroom" ||
              selectedObject.type === "gate" ||
              selectedObject.type === "bar" ||
              selectedObject.type === "buffet" ||
              selectedObject.type === "speaker" ||
              selectedObject.type === "stage") && (
              <div className="space-y-1">
                <Label htmlFor="obj-facing" className="text-[11px]">
                  Facing (deg, 0 = south)
                </Label>
                <Input
                  id="obj-facing"
                  type="number"
                  step={90}
                  value={getObjectFacing(selectedObject)}
                  onChange={(e) =>
                    updateField({
                      facing: ((Number(e.target.value) % 360) + 360) % 360,
                    })
                  }
                  className="h-8 text-xs tabular-nums"
                />
              </div>
            )}

            <div className="pt-2 border-t border-border/60 space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="obj-wall-anchor" className="text-xs">
                  Attach to wall
                </Label>
                <Switch
                  id="obj-wall-anchor"
                  disabled={combinedDj}
                  checked={Boolean(selectedObject.anchor)}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      const anchor = snapPointToWallAnchor(
                        selectedObject.x,
                        selectedObject.y,
                        selectedObject,
                        venue.width,
                        venue.depth
                      );
                      onUpdateObject(
                        applyWallAnchor({ ...selectedObject, anchor, facing: undefined }, venue.width, venue.depth),
                        true
                      );
                    } else {
                      onUpdateObject({ ...selectedObject, anchor: undefined }, true);
                    }
                  }}
                />
              </div>

              {selectedObject.anchor && (
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-[10px] text-muted-foreground">Wall</Label>
                    <Select
                      value={selectedObject.anchor.wall}
                      onValueChange={(val) => {
                        if (!val || !selectedObject.anchor) return;
                        onUpdateObject(
                          applyWallAnchor(
                            {
                              ...selectedObject,
                              facing: undefined,
                              anchor: { ...selectedObject.anchor, wall: val as WallSide },
                            },
                            venue.width,
                            venue.depth
                          ),
                          true
                        );
                      }}
                    >
                      <SelectTrigger className="h-7 w-full px-2 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card text-foreground border border-border">
                        <SelectItem value="top">Top</SelectItem>
                        <SelectItem value="bottom">Bottom</SelectItem>
                        <SelectItem value="left">Left</SelectItem>
                        <SelectItem value="right">Right</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <Label className="text-[10px] text-muted-foreground">From</Label>
                    <Select
                      value={selectedObject.anchor.from}
                      onValueChange={(val) => {
                        if (!val || !selectedObject.anchor) return;
                        onUpdateObject(
                          applyWallAnchor(
                            {
                              ...selectedObject,
                              anchor: { ...selectedObject.anchor, from: val as AnchorFrom },
                            },
                            venue.width,
                            venue.depth
                          ),
                          true
                        );
                      }}
                    >
                      <SelectTrigger className="h-7 w-full px-2 text-[11px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-card text-foreground border border-border">
                        <SelectItem value="start">Start</SelectItem>
                        <SelectItem value="end">End</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="obj-anchor-offset" className="text-[10px] text-muted-foreground">
                      Offset (m)
                    </Label>
                    <Input
                      id="obj-anchor-offset"
                      type="number"
                      min={0}
                      step={0.5}
                      value={selectedObject.anchor.offset}
                      onChange={(e) => {
                        if (!selectedObject.anchor) return;
                        onUpdateObject(
                          applyWallAnchor(
                            {
                              ...selectedObject,
                              anchor: {
                                ...selectedObject.anchor,
                                offset: Math.max(0, Number(e.target.value)),
                              },
                            },
                            venue.width,
                            venue.depth
                          ),
                          true
                        );
                      }}
                      className="h-7 w-full px-2 text-[11px] tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="size" className="overflow-hidden rounded-xl border border-border bg-card">
          <AccordionTrigger className="py-2.5 text-xs font-semibold">Size</AccordionTrigger>
          <AccordionContent className="pb-3">
            {selectedObject.r !== undefined ? (
              <div className="space-y-1">
                <Label htmlFor="obj-r" className="text-[11px]">Radius (m)</Label>
                <Input
                  id="obj-r"
                  type="number"
                  min={0.4}
                  step={0.1}
                  value={selectedObject.r}
                  onChange={(e) => updateField({ r: Math.max(0.4, Number(e.target.value)) })}
                  className="h-8 text-xs tabular-nums"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="obj-w" className="text-[11px]">{combinedDj ? "Floor width" : "Width"} (m)</Label>
                  <Input
                    id="obj-w"
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={selectedObject.w ?? 2}
                    onChange={(e) => updateField({ w: Math.max(0.5, Number(e.target.value)) })}
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="obj-d" className="text-[11px]">{combinedDj ? "Floor depth" : "Depth"} (m)</Label>
                  <Input
                    id="obj-d"
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={selectedObject.d ?? 2}
                    onChange={(e) => updateField({ d: Math.max(0.5, Number(e.target.value)) })}
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>

        {selectedObject.type === "table" && (
          <AccordionItem value="seating" className="overflow-hidden rounded-xl border border-border bg-card">
            <AccordionTrigger className="py-2.5 text-xs font-semibold">Seating</AccordionTrigger>
            <AccordionContent className="pb-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="obj-seats" className="text-[11px]">Seats</Label>
                  <Input
                    id="obj-seats"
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
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="obj-wc" className="text-[11px]">Wheelchair</Label>
                  <Input
                    id="obj-wc"
                    type="number"
                    min={0}
                    max={6}
                    value={selectedObject.wheelchairSpots ?? 0}
                    onChange={(e) =>
                      updateField({ wheelchairSpots: Math.max(0, Number(e.target.value)) })
                    }
                    className="h-8 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px]">Warmth Override</Label>
                <Select
                  value={selectedObject.warmthOverride ?? "auto"}
                  onValueChange={(val) => {
                    if (val) updateField({ warmthOverride: val as WarmthOverride });
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-card text-foreground border border-border">
                    <SelectItem value="auto">Auto</SelectItem>
                    <SelectItem value="warm">Warm</SelectItem>
                    <SelectItem value="cold">Cold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </AccordionContent>
          </AccordionItem>
        )}

        {(selectedObject.type === "gate" ||
          selectedObject.type === "open_side" ||
          selectedObject.type === "buffet" ||
          selectedObject.type === "table") && (
          <AccordionItem value="advanced" className="overflow-hidden rounded-xl border border-border bg-card">
            <AccordionTrigger className="py-2.5 text-xs font-semibold">Advanced</AccordionTrigger>
            <AccordionContent className="pb-3 space-y-2.5">
              {(selectedObject.type === "gate" || selectedObject.type === "open_side") && (
                <div className="flex items-center justify-between">
                  <Label htmlFor="obj-draught" className="text-xs">Cold draught source</Label>
                  <Switch
                    id="obj-draught"
                    checked={Boolean(selectedObject.draught)}
                    onCheckedChange={(checked) => updateField({ draught: Boolean(checked) })}
                  />
                </div>
              )}

              {selectedObject.type === "buffet" && (
                <div className="space-y-1">
                  <Label className="text-[11px]">Serves</Label>
                  <Select
                    value={selectedObject.serves ?? "both"}
                    onValueChange={(val) => {
                      if (val) updateField({ serves: val as BuffetServes });
                    }}
                  >
                    <SelectTrigger className="h-8 w-full text-xs">
                      <SelectValue>
                        {(() => {
                          const s = selectedObject.serves ?? "both";
                          if (s === "veg") {
                            return (
                              <span className="inline-flex items-center gap-1.5 text-green-700 font-medium">
                                <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-green-600">
                                  <span className="size-1.5 rounded-full bg-green-600" />
                                </span>
                                Veg
                              </span>
                            );
                          }
                          if (s === "nonveg") {
                            return (
                              <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                                <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-red-600">
                                  <span className="size-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent border-b-red-600" />
                                </span>
                                Non-veg
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center gap-1.5 text-orange-600 font-medium">
                              <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-orange-500 gap-[1px]">
                                <span className="size-1 rounded-full bg-green-600" />
                                <span className="size-1 rounded-full bg-red-600" />
                              </span>
                              Both (Veg &amp; Non-veg)
                            </span>
                          );
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-card text-foreground border border-border">
                      <SelectItem value="both">
                        <span className="inline-flex items-center gap-2">
                          <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-orange-500 gap-[1px]">
                            <span className="size-1 rounded-full bg-green-600" />
                            <span className="size-1 rounded-full bg-red-600" />
                          </span>
                          <span className="text-orange-600 font-medium">Both (Veg &amp; Non-veg)</span>
                        </span>
                      </SelectItem>
                      <SelectItem value="veg">
                        <span className="inline-flex items-center gap-2">
                          <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-green-600">
                            <span className="size-1.5 rounded-full bg-green-600" />
                          </span>
                          <span className="text-green-700 font-medium">Veg</span>
                        </span>
                      </SelectItem>
                      <SelectItem value="nonveg">
                        <span className="inline-flex items-center gap-2">
                          <span className="inline-flex size-3.5 items-center justify-center rounded-[2px] border border-red-600">
                            <span className="size-0 border-l-[3.5px] border-r-[3.5px] border-b-[6px] border-l-transparent border-r-transparent border-b-red-600" />
                          </span>
                          <span className="text-red-700 font-medium">Non-veg</span>
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {selectedObject.type === "table" && (
                <div className="flex items-center justify-between">
                  <Label htmlFor="obj-pinned" className="text-xs">Pin table position</Label>
                  <Switch
                    id="obj-pinned"
                    checked={Boolean(selectedObject.pinned)}
                    onCheckedChange={(checked) => updateField({ pinned: Boolean(checked) })}
                  />
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        )}
      </Accordion>
      </div>

      <div className="shrink-0 px-4 py-3 border-t border-border bg-card/40 flex flex-col gap-2.5">
        {description && (
          <p className="rounded-lg border border-border bg-card/80 px-2.5 py-2 text-[11px] leading-snug text-muted-foreground">
            {description}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDuplicateObject(selectedObject)}
            className="aasan-press flex-1"
          >
            <Copy className="size-3.5" />
            Duplicate
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => onDeleteObject(selectedObject.id)}
            className="aasan-press flex-1"
          >
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        </div>
      </div>
    </aside>
  );
});
