"use client";

import React from "react";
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

export function ObjectPalette({ onAddObject }: ObjectPaletteProps) {
  return (
    <aside className="w-60 shrink-0 border-r border-ink/15 bg-ivory flex flex-col">
      <div className="px-4 py-3 border-b border-ink/10">
        <h2 className="text-sm font-semibold text-ink">Objects</h2>
        <p className="text-xs text-ink/60 mt-0.5">Drag onto floor or click to add</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {GROUPS.map((group) => {
          const items = PALETTE_ITEMS.filter((i) => i.group === group && !i.hidden);
          return (
            <div key={group}>
              <h3 className="text-xs font-medium text-ink/65 mb-2 px-1">{group}</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {items.map((item) => (
                  <button
                    key={`${item.type}-${item.shape ?? "default"}`}
                    type="button"
                    draggable
                    title={item.description}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/aasan-palette", JSON.stringify(item));
                    }}
                    onClick={() => onAddObject(item)}
                    className="text-left px-2.5 py-2 rounded border border-ink/15 bg-white hover:border-peacock hover:bg-peacock/5 transition-colors text-xs font-medium text-ink cursor-grab active:cursor-grabbing"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
