"use client";

import React, { useState } from "react";
import { SeatPriority } from "@/types/venue";

interface ChairSetupModalProps {
  onConfirm: (config: {
    count: number;
    rows: number;
    cols: number;
    priority: SeatPriority;
  }) => void;
  onClose: () => void;
}

export function ChairSetupModal({ onConfirm, onClose }: ChairSetupModalProps) {
  const [count, setCount] = useState(4);
  const [rows, setRows] = useState(1);
  const [cols, setCols] = useState(4);
  const [priority, setPriority] = useState<SeatPriority>("normal");

  function handleCountChange(nextCount: number) {
    const safe = Math.max(1, Math.min(100, nextCount));
    setCount(safe);
    setCols(Math.ceil(safe / Math.max(1, rows)));
  }

  function handleRowsChange(nextRows: number) {
    const safe = Math.max(1, Math.min(20, nextRows));
    setRows(safe);
    setCols(Math.ceil(count / safe));
  }

  function handleColsChange(nextCols: number) {
    const safe = Math.max(1, Math.min(20, nextCols));
    setCols(safe);
    setRows(Math.ceil(count / safe));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onConfirm({ count, rows, cols, priority });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4">
      <div className="w-full max-w-sm rounded-md border border-ink/20 bg-ivory shadow-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-ink/10 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-ink">Add Chairs</h2>
            <p className="text-xs text-ink/65 mt-0.5">
              Place square chairs in a row or grid sequence.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-ink/60 hover:text-ink px-2 py-1 rounded cursor-pointer"
          >
            Cancel
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Number of Chairs
            <input
              type="number"
              min={1}
              max={100}
              value={count}
              onChange={(e) => handleCountChange(Number(e.target.value))}
              className="px-3 py-1.5 rounded border border-ink/20 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Rows
              <input
                type="number"
                min={1}
                max={20}
                value={rows}
                onChange={(e) => handleRowsChange(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums text-ink focus:outline-none focus:border-peacock"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
              Columns
              <input
                type="number"
                min={1}
                max={20}
                value={cols}
                onChange={(e) => handleColsChange(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm tabular-nums text-ink focus:outline-none focus:border-peacock"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-medium text-ink/80">
            Priority
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as SeatPriority)}
              className="px-2.5 py-1.5 rounded border border-ink/20 bg-white text-sm text-ink focus:outline-none focus:border-peacock"
            >
              <option value="normal">Normal</option>
              <option value="special">Special</option>
              <option value="vip">VIP</option>
            </select>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-ink/10">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded border border-ink/20 bg-white text-xs font-medium text-ink hover:border-peacock cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer"
            >
              Add {count} {count === 1 ? "Chair" : "Chairs"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
