"use client";

import React from "react";
import {
  Armchair,
  Car,
  Circle,
  DoorOpen,
  Flame,
  Music,
  Presentation,
  RectangleHorizontal,
  UtensilsCrossed,
  Volume2,
  Waves,
  Wine,
  Bath,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PALETTE_ITEMS } from "@/lib/venue-utils";
import { PaletteItem } from "@/types/venue";

interface ObjectPaletteProps {
  onAddObject: (item: PaletteItem) => void;
}

const GROUPS: PaletteItem["group"][] = [
  "Seating",
  "Event",
  "Access",
  "Climate and noise",
];

const GROUPED_ITEMS = GROUPS.map((group) => ({
  group,
  items: PALETTE_ITEMS.filter((i) => i.group === group && !i.hidden),
}));

function getItemIcon(item: PaletteItem) {
  if (item.type === "table") {
    return item.shape === "rect" ? (
      <RectangleHorizontal className="size-3.5 text-peacock" />
    ) : (
      <Circle className="size-3.5 text-peacock" />
    );
  }
  switch (item.type) {
    case "stage":
      return <Presentation className="size-3.5 text-marigold" />;
    case "dance_floor":
      return <Music className="size-3.5 text-rani" />;
    case "bar":
      return <Wine className="size-3.5 text-rani" />;
    case "buffet":
      return <UtensilsCrossed className="size-3.5 text-peacock" />;
    case "gate":
      return <DoorOpen className="size-3.5 text-frost" />;
    case "washroom":
      return <Bath className="size-3.5 text-ink/70" />;
    case "parking":
      return <Car className="size-3.5 text-ink/60" />;
    case "heater":
      return <Flame className="size-3.5 text-marigold" />;
    case "open_side":
      return <Waves className="size-3.5 text-frost" />;
    case "speaker":
      return <Volume2 className="size-3.5 text-ink/80" />;
    default:
      return <Armchair className="size-3.5 text-ink/70" />;
  }
}

export const ObjectPalette = React.memo(function ObjectPalette({
  onAddObject,
}: ObjectPaletteProps) {
  return (
    <aside className="aasan-float-panel w-full md:w-60 shrink-0 flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-border bg-ivory/40">
        <h2 className="text-xs font-bold uppercase tracking-wider text-ink/80">Objects</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5">
          Drag onto floor or click to add
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {GROUPED_ITEMS.map(({ group, items }) => {
          return (
            <div key={group} className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                {group}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {items.map((item) => (
                  <Tooltip key={`${item.type}-${item.shape ?? "default"}`}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/aasan-palette",
                              JSON.stringify(item)
                            );
                          }}
                          onClick={() => onAddObject(item)}
                          className="aasan-press flex flex-col items-start gap-1.5 text-left px-2.5 py-2.5 rounded-lg border border-border bg-card hover:border-peacock/50 hover:bg-peacock/5 transition-colors text-xs font-medium text-ink cursor-grab active:cursor-grabbing"
                        />
                      }
                    >
                      {getItemIcon(item)}
                      <span className="leading-tight">{item.name}</span>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-52">
                      {item.description}
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
});
