"use client";

import React, { useMemo, useRef, useState } from "react";
import { GuestRow, GuestValidationError, GuestValidationWarning } from "@/types/guest";
import type { ParsedDraftHousehold } from "@/lib/bedrock";
import {
  buildGuestTemplateCsv,
  computeGuestSummary,
  generateSyntheticGuests,
  parseAndValidateGuestsCsv,
} from "@/lib/guest-csv";

interface GuestsStepProps {
  guests: GuestRow[];
  errors: GuestValidationError[];
  warnings: GuestValidationWarning[];
  venueSeats: number;
  onChangeGuests: (
    guests: GuestRow[],
    errors: GuestValidationError[],
    warnings: GuestValidationWarning[]
  ) => void;
  onAppendGuests: (newGuests: GuestRow[]) => void;
  onSetUnknownCountBlocked: (blocked: boolean) => void;
  onLoadDemo: () => void;
}

export function GuestsStep({
  guests,
  errors,
  warnings,
  venueSeats,
  onChangeGuests,
  onAppendGuests,
  onSetUnknownCountBlocked,
  onLoadDemo,
}: GuestsStepProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hinglishText, setHinglishText] = useState("");
  const [parsingHinglish, setParsingHinglish] = useState(false);
  const [hinglishDraft, setHinglishDraft] = useState<{
    households: ParsedDraftHousehold[];
    questions: string[];
    warning?: string;
  } | null>(null);

  const summary = useMemo(() => computeGuestSummary(guests), [guests]);
  const errorLines = useMemo(() => new Set(errors.map((e) => e.line)), [errors]);
  const shortfall = summary.totalGuests - venueSeats;

  function handleUploadCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const result = parseAndValidateGuestsCsv(text);
      onChangeGuests(result.guests, result.errors, result.warnings);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleDownloadTemplate() {
    const csv = buildGuestTemplateCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "aasan-guests-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleGenerateSynthetic() {
    const synthetic = generateSyntheticGuests(400);
    onChangeGuests(synthetic, [], []);
  }

  async function handleParseHinglish() {
    if (!hinglishText.trim()) return;
    setParsingHinglish(true);
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: hinglishText }),
      });
      const data = (await res.json()) as {
        households?: ParsedDraftHousehold[];
        questions?: string[];
        warning?: string;
      };
      const households = data.households ?? [];
      const hasUnknown = households.some((h) => h.count === null || h.count <= 0);
      onSetUnknownCountBlocked(hasUnknown);
      setHinglishDraft({
        households,
        questions: data.questions ?? [],
        warning: data.warning,
      });
    } finally {
      setParsingHinglish(false);
    }
  }

  function handleApproveHinglishDraft() {
    if (!hinglishDraft) return;
    if (hinglishDraft.households.some((h) => h.count === null || h.count <= 0)) {
      return;
    }
    let line = guests.length + 2;
    const newRows: GuestRow[] = [];
    for (const h of hinglishDraft.households) {
      const n = h.count ?? 1;
      for (let i = 0; i < n; i++) {
        const isSenior = h.hasSenior && i === 0;
        const isChild = h.hasChild && !isSenior && i === n - 1 && n > 1;
        newRows.push({
          line: line++,
          household_id: h.householdId,
          name: `${h.label} ${i + 1}`,
          age: isSenior ? 70 : isChild ? 8 : 34,
          age_group: isSenior ? "senior" : isChild ? "child" : "adult",
          side: h.side,
          relation: h.relation,
          friend_group: "",
          needs: h.hasWheelchair && i === 0 ? "wheelchair" : "none",
          diet: h.diet,
          avoid_with: i === 0 && h.avoidWith ? h.avoidWith : "",
          avoid_level: i === 0 && h.avoidWith ? "hard" : "",
          rsvp_at: new Date().toISOString(),
        });
      }
    }
    onAppendGuests(newRows);
    onSetUnknownCountBlocked(false);
    setHinglishDraft(null);
    setHinglishText("");
  }

  return (
    <main className="flex-1 overflow-y-auto bg-ivory p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-ink">Guests</h2>
            <p className="text-xs text-ink/65 mt-0.5">
              Upload a CSV or generate synthetic guests for testing. Parsed in the browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onLoadDemo}
              className="px-3 py-1.5 rounded border border-marigold bg-marigold/15 hover:bg-marigold/25 text-xs font-semibold text-ink cursor-pointer"
            >
              Load demo
            </button>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="px-3 py-1.5 rounded border border-ink/20 bg-white hover:border-peacock text-xs font-medium text-ink cursor-pointer"
            >
              Download template
            </button>

            <button
              type="button"
              onClick={handleGenerateSynthetic}
              className="px-3 py-1.5 rounded border border-peacock/40 bg-peacock/10 hover:bg-peacock/15 text-xs font-medium text-peacock cursor-pointer"
            >
              Generate 400 synthetic guests
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-1.5 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink cursor-pointer"
            >
              Upload CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleUploadCsv}
              className="hidden"
            />
          </div>
        </div>

        {/* Capacity Check Banner */}
        {summary.totalGuests > 0 && shortfall > 0 && (
          <div
            role="alert"
            className="rounded-md border border-rani bg-rani/15 px-4 py-3 text-xs font-medium text-rani flex items-center justify-between"
          >
            <span>
              Capacity shortfall: {summary.totalGuests} guests vs {venueSeats} venue seats (
              <strong>{shortfall}</strong> seats short). Add more tables or seats in Venue.
            </span>
          </div>
        )}

        {summary.totalGuests > 0 && shortfall <= 0 && (
          <div className="rounded-md border border-peacock/30 bg-peacock/10 px-4 py-2.5 text-xs font-medium text-peacock">
            Capacity OK: {summary.totalGuests} guests fit within {venueSeats} venue seats (
            {venueSeats - summary.totalGuests} spare).
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { label: "Total Guests", value: summary.totalGuests },
            { label: "Households", value: summary.households },
            { label: "Seniors", value: summary.seniors },
            { label: "Children", value: summary.children },
            { label: "Wheelchair", value: summary.wheelchair },
            { label: "VIP", value: summary.vip },
            { label: "Avoid Pairs", value: summary.avoidPairs },
            { label: "Largest HH", value: summary.largestHousehold },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded border border-ink/15 bg-white px-3 py-2.5"
            >
              <p className="text-[11px] text-ink/60">{stat.label}</p>
              <p className="text-lg font-bold tabular-nums text-ink mt-0.5">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Hinglish Text Parser + Confirm Screen */}
        <div className="rounded-md border border-ink/15 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-ink">Add Guests in Hinglish (Bedrock Nova)</h3>
              <p className="text-[11px] text-ink/60">
                Draft is reviewed and confirmed before reaching the solver.
              </p>
            </div>
            <button
              type="button"
              disabled={parsingHinglish || !hinglishText.trim()}
              onClick={handleParseHinglish}
              className="px-3 py-1.5 rounded bg-peacock hover:bg-peacock/90 text-xs font-semibold text-ivory disabled:opacity-40 cursor-pointer"
            >
              {parsingHinglish ? "Parsing…" : "Parse Hinglish"}
            </button>
          </div>
          <textarea
            rows={2}
            placeholder="e.g. Sharma uncle ki family 4 log, nani wheelchair pe hain, Verma ji se alag rakhna"
            value={hinglishText}
            onChange={(e) => setHinglishText(e.target.value)}
            className="w-full px-3 py-2 rounded border border-ink/20 bg-ivory/40 text-xs text-ink focus:outline-none focus:border-peacock"
          />

          {hinglishDraft && (
            <div className="rounded border border-marigold/60 bg-marigold/10 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-ink">Confirm Parsed Draft</span>
                <button
                  type="button"
                  onClick={() => {
                    setHinglishDraft(null);
                    onSetUnknownCountBlocked(false);
                  }}
                  className="text-[11px] text-rani hover:underline cursor-pointer"
                >
                  Discard draft
                </button>
              </div>
              {hinglishDraft.warning && (
                <p className="text-[11px] text-rani">{hinglishDraft.warning}</p>
              )}
              {hinglishDraft.questions.length > 0 && (
                <ul className="list-disc pl-4 text-[11px] text-rani">
                  {hinglishDraft.questions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              )}
              {hinglishDraft.households.map((h, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded bg-white p-2 border border-ink/10"
                >
                  <span className="font-medium">
                    {h.householdId}: {h.label} ({h.side}, {h.diet}
                    {h.hasSenior ? ", senior" : ""}
                    {h.hasWheelchair ? ", wheelchair" : ""})
                  </span>
                  <label className="flex items-center gap-1.5 text-[11px]">
                    Count:
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={h.count ?? ""}
                      placeholder="?"
                      onChange={(e) => {
                        const val = e.target.value ? Math.max(1, Number(e.target.value)) : null;
                        const next = hinglishDraft.households.map((item, i) =>
                          i === idx ? { ...item, count: val } : item
                        );
                        setHinglishDraft({ ...hinglishDraft, households: next });
                        onSetUnknownCountBlocked(
                          next.some((item) => item.count === null || item.count <= 0)
                        );
                      }}
                      className={`w-16 px-2 py-0.5 rounded border text-xs tabular-nums ${
                        h.count === null ? "border-rani bg-rani/10" : "border-ink/20"
                      }`}
                    />
                  </label>
                </div>
              ))}
              {hinglishDraft.households.length > 0 && (
                <button
                  type="button"
                  disabled={hinglishDraft.households.some(
                    (h) => h.count === null || h.count <= 0
                  )}
                  onClick={handleApproveHinglishDraft}
                  className="px-3 py-1.5 rounded bg-marigold hover:bg-marigold/90 text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer"
                >
                  Approve &amp; Add Guests
                </button>
              )}
            </div>
          )}
        </div>

        {/* Row-level Validation Errors */}
        {errors.length > 0 && (
          <div className="rounded-md border border-rani/40 bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-rani/10 border-b border-rani/20 flex items-center justify-between">
              <h3 className="text-xs font-bold text-rani">
                Errors ({errors.length})
              </h3>
              <span className="text-[11px] text-rani/80">
                All rows are shown below; fix errors before solving.
              </span>
            </div>
            <ul className="max-h-44 overflow-y-auto divide-y divide-ink/10 px-4 py-1 text-xs">
              {errors.map((err, idx) => (
                <li key={`${err.line}-${err.field}-${idx}`} className="py-1.5 text-rani">
                  <span className="font-semibold tabular-nums">Line {err.line}:</span>{" "}
                  <span>{err.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Row-level Validation Warnings */}
        {warnings.length > 0 && (
          <div className="rounded-md border border-marigold/60 bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-marigold/15 border-b border-marigold/30 flex items-center justify-between">
              <h3 className="text-xs font-bold text-ink">
                Warnings ({warnings.length})
              </h3>
              <span className="text-[11px] text-ink/70">
                Review these warnings before solving.
              </span>
            </div>
            <ul className="max-h-44 overflow-y-auto divide-y divide-ink/10 px-4 py-1 text-xs">
              {warnings.map((warn, idx) => (
                <li key={`${warn.line}-${warn.field}-${idx}`} className="py-1.5 text-ink/85">
                  <span className="font-semibold tabular-nums">Line {warn.line}:</span>{" "}
                  <span>{warn.message}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Table Preview */}
        <div className="rounded-md border border-ink/15 bg-white overflow-hidden">
          <div className="px-4 py-2.5 border-b border-ink/10 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-ink">
              Guest List Preview ({guests.length} rows)
            </h3>
            {guests.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeGuests([], [], [])}
                className="text-xs text-rani hover:underline cursor-pointer"
              >
                Clear guests
              </button>
            )}
          </div>

          {guests.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink/60">
              No guests loaded yet. Upload a CSV or click &ldquo;Generate 400 synthetic guests&rdquo;.
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-ivory border-b border-ink/15 text-[11px] text-ink/75">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Line</th>
                    <th className="px-3 py-2 font-semibold">Household</th>
                    <th className="px-3 py-2 font-semibold">Name</th>
                    <th className="px-3 py-2 font-semibold">Age</th>
                    <th className="px-3 py-2 font-semibold">Age group</th>
                    <th className="px-3 py-2 font-semibold">Side</th>
                    <th className="px-3 py-2 font-semibold">Relation</th>
                    <th className="px-3 py-2 font-semibold">Needs</th>
                    <th className="px-3 py-2 font-semibold">Diet</th>
                    <th className="px-3 py-2 font-semibold">Avoid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {guests.map((g) => {
                    const hasError = errorLines.has(g.line);
                    return (
                      <tr
                        key={`${g.line}-${g.name}-${g.household_id}`}
                        className={hasError ? "bg-rani/10" : "hover:bg-ivory/60"}
                      >
                        <td className="px-3 py-1.5 tabular-nums text-ink/60">{g.line}</td>
                        <td className="px-3 py-1.5 font-medium tabular-nums">
                          {g.household_id || <span className="text-rani">Missing</span>}
                        </td>
                        <td className="px-3 py-1.5 font-medium">
                          {g.name || <span className="text-rani">Missing</span>}
                        </td>
                        <td className="px-3 py-1.5 tabular-nums">{g.age ?? "—"}</td>
                        <td className="px-3 py-1.5">{g.age_group || "—"}</td>
                        <td className="px-3 py-1.5">{g.side || "—"}</td>
                        <td className="px-3 py-1.5">{g.relation || "—"}</td>
                        <td className="px-3 py-1.5">{g.needs}</td>
                        <td className="px-3 py-1.5">{g.diet}</td>
                        <td className="px-3 py-1.5 tabular-nums">
                          {g.avoid_with
                            ? `${g.avoid_with}${g.avoid_level ? ` (${g.avoid_level})` : ""}`
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
