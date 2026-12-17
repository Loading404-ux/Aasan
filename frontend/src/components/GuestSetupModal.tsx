"use client";

import React, { useState } from "react";

export interface GuestSummary {
  mode: "total" | "detailed";
  total: number;
  normal: number;
  special: number;
  vip: number;
}

interface GuestSetupModalProps {
  initialValue: GuestSummary;
  onConfirm: (summary: GuestSummary) => void;
  onClose: () => void;
}

export function GuestSetupModal({
  initialValue,
  onConfirm,
  onClose,
}: GuestSetupModalProps) {
  const [mode, setMode] = useState<"total" | "detailed">(initialValue.mode);
  const [total, setTotal] = useState<number>(initialValue.total);
  const [normal, setNormal] = useState<number>(initialValue.normal);
  const [special, setSpecial] = useState<number>(initialValue.special);
  const [vip, setVip] = useState<number>(initialValue.vip);

  const detailedSum = normal + special + vip;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "total") {
      onConfirm({
        mode: "total",
        total: Math.max(0, total),
        normal: Math.max(0, total),
        special: 0,
        vip: 0,
      });
    } else {
      onConfirm({
        mode: "detailed",
        total: detailedSum,
        normal: Math.max(0, normal),
        special: Math.max(0, special),
        vip: Math.max(0, vip),
      });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4">
      <div className="w-full max-w-md rounded-md border border-ink/20 bg-ivory shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-ink/10 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Guest Count Setup</h2>
            <p className="text-xs text-ink/65 mt-0.5">
              Set how many guests you are planning for.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-ink/60 hover:text-ink px-2 py-1 rounded cursor-pointer"
          >
            Skip
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Toggle Bar */}
          <div className="grid grid-cols-2 rounded border border-ink/15 bg-white p-1">
            <button
              type="button"
              onClick={() => setMode("total")}
              className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                mode === "total"
                  ? "bg-peacock text-ivory"
                  : "text-ink/70 hover:text-ink"
              }`}
            >
              Total Guests Only
            </button>
            <button
              type="button"
              onClick={() => setMode("detailed")}
              className={`py-1.5 rounded text-xs font-medium transition-colors cursor-pointer ${
                mode === "detailed"
                  ? "bg-peacock text-ivory"
                  : "text-ink/70 hover:text-ink"
              }`}
            >
              By Guest Type
            </button>
          </div>

          {mode === "total" ? (
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink/80">
              Total Number of Guests
              <input
                type="number"
                min={0}
                max={5000}
                value={total}
                onChange={(e) => setTotal(Math.max(0, Number(e.target.value)))}
                className="px-3 py-2 rounded border border-ink/20 bg-white text-base font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
                autoFocus
              />
            </label>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1.5 p-2.5 rounded border border-ink/15 bg-white text-xs font-medium text-ink">
                  <span>Normal</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={normal}
                    onChange={(e) => setNormal(Math.max(0, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-ink/20 bg-ivory/50 text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-peacock"
                  />
                </label>

                <label className="flex flex-col gap-1.5 p-2.5 rounded border border-marigold/50 bg-marigold/5 text-xs font-medium text-ink">
                  <span>Special</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={special}
                    onChange={(e) => setSpecial(Math.max(0, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-marigold/40 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-marigold"
                  />
                </label>

                <label className="flex flex-col gap-1.5 p-2.5 rounded border border-rani/40 bg-rani/5 text-xs font-medium text-rani">
                  <span>VIP</span>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    value={vip}
                    onChange={(e) => setVip(Math.max(0, Number(e.target.value)))}
                    className="w-full px-2 py-1.5 rounded border border-rani/30 bg-white text-sm font-semibold tabular-nums text-ink focus:outline-none focus:border-rani"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between text-xs text-ink/70 px-1">
                <span>Total guests</span>
                <span className="font-semibold tabular-nums text-ink">{detailedSum}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-ink/10">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded border border-ink/20 bg-white text-xs font-medium text-ink hover:border-peacock cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer"
            >
              Save Guest Count
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
