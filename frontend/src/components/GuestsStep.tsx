"use client";

import React, { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { GuestRow, GuestValidationError, GuestValidationWarning } from "@/types/guest";
import type { ParsedDraftHousehold } from "@/lib/bedrock";
import {
  buildGuestTemplateCsv,
  computeGuestSummary,
  generateSyntheticGuests,
  GUEST_CSV_HEADERS,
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

const PAGE_SIZE = 25;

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
  const [dragging, setDragging] = useState(false);
  const [lastFileName, setLastFileName] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterSide, setFilterSide] = useState("all");
  const [filterRelation, setFilterRelation] = useState("all");
  const [filterNeeds, setFilterNeeds] = useState("all");
  const [page, setPage] = useState(1);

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

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (filterSide !== "all" && g.side !== filterSide) return false;
      if (filterRelation !== "all" && g.relation !== filterRelation) return false;
      if (filterNeeds !== "all" && g.needs !== filterNeeds) return false;
      if (q) {
        const match =
          g.name.toLowerCase().includes(q) ||
          g.household_id.toLowerCase().includes(q) ||
          g.friend_group.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [guests, search, filterSide, filterRelation, filterNeeds]);

  const totalPages = Math.max(1, Math.ceil(filteredGuests.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedGuests = filteredGuests.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function processFile(file: File) {
    setLastFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const result = parseAndValidateGuestsCsv(text);
      onChangeGuests(result.guests, result.errors, result.warnings);
      setPage(1);
      if (result.errors.length > 0) {
        toast.warning(`Loaded ${file.name} with ${result.errors.length} errors`);
      } else {
        toast.success(`Loaded ${result.guests.length} guests from ${file.name}`);
      }
    };
    reader.readAsText(file);
  }

  function handleUploadCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    processFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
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
    toast.success("Downloaded aasan-guests-template.csv");
  }

  function handleGenerateSynthetic() {
    const synthetic = generateSyntheticGuests(400);
    setLastFileName("400 synthetic guests");
    onChangeGuests(synthetic, [], []);
    setPage(1);
    toast.success("Generated 400 synthetic guests");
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
    } catch {
      toast.error("Failed to parse Hinglish text");
    } finally {
      setParsingHinglish(false);
    }
  }

  function handleApproveHinglishDraft() {
    if (!hinglishDraft) return;
    if (hinglishDraft.households.some((h) => h.count === null || h.count <= 0)) return;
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
    toast.success(`Added ${newRows.length} confirmed guests`);
  }

  return (
    <main className="flex-1 overflow-y-auto bg-ivory p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-ink">Guests</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload a CSV, drop a file below, or add families in Hinglish.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Sheet>
              <SheetTrigger
                render={
                  <Button type="button" variant="ghost" size="sm" className="aasan-press" />
                }
              >
                <HelpCircle className="size-3.5" />
                What this file needs
              </SheetTrigger>
              <SheetContent className="bg-card text-foreground">
                <SheetHeader>
                  <SheetTitle>CSV Format Guide</SheetTitle>
                  <SheetDescription>
                    Parsed entirely in your browser. Nothing is silently skipped.
                  </SheetDescription>
                </SheetHeader>
                <div className="p-4 space-y-3 text-xs">
                  <p className="font-semibold text-ink">Columns</p>
                  <div className="flex flex-wrap gap-1.5">
                    {GUEST_CSV_HEADERS.map((col) => (
                      <Badge key={col} variant="outline" className="font-mono text-[11px]">
                        {col}
                      </Badge>
                    ))}
                  </div>
                  <div className="space-y-1.5 text-muted-foreground pt-2">
                    <p><strong className="text-ink">side:</strong> bride, groom, both</p>
                    <p><strong className="text-ink">age_group:</strong> child (≤12), adult (13–59), senior (≥60). Derived from age if blank.</p>
                    <p><strong className="text-ink">relation:</strong> family, friend, colleague, vip</p>
                    <p><strong className="text-ink">needs:</strong> wheelchair, low_mobility, none</p>
                    <p><strong className="text-ink">diet:</strong> veg, nonveg, jain</p>
                  </div>
                </div>
              </SheetContent>
            </Sheet>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
              className="aasan-press"
            >
              <Download className="size-3.5" />
              Download template
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onLoadDemo}
              className="aasan-press"
            >
              <Database className="size-3.5" />
              Load demo
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGenerateSynthetic}
              className="aasan-press"
            >
              Generate 400 synthetic guests
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="aasan-press font-semibold"
            >
              <Upload className="size-3.5" />
              Upload CSV
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleUploadCsv}
              className="hidden"
            />
          </div>
        </div>

        {/* CSV Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`aasan-press rounded-xl border-2 border-dashed px-6 py-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
            dragging
              ? "border-peacock bg-peacock/10"
              : "border-border bg-card/70 hover:border-peacock/50"
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-peacock/10 text-peacock">
              <FileSpreadsheet className="size-4" />
            </div>
            <div className="text-xs">
              <p className="font-semibold text-ink">
                {lastFileName
                  ? `${lastFileName} (${guests.length} rows)`
                  : "Drag & drop your guest CSV here, or click to browse"}
              </p>
              <p className="text-muted-foreground">
                Supports UTF-8 Devanagari names and quoted commas
              </p>
            </div>
          </div>
          {guests.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={(e) => {
                e.stopPropagation();
                setLastFileName(null);
                onChangeGuests([], [], []);
                setPage(1);
              }}
              className="text-rani hover:text-rani"
            >
              <Trash2 className="size-3" />
              Clear guests
            </Button>
          )}
        </div>

        {/* Capacity Check Alert */}
        {summary.totalGuests > 0 && shortfall > 0 && (
          <Alert variant="destructive" className="aasan-fade-up border-rani/40 bg-rani/10 text-rani">
            <AlertCircle className="size-4" />
            <AlertTitle>Capacity shortfall</AlertTitle>
            <AlertDescription className="text-rani/90">
              Capacity shortfall: {summary.totalGuests} guests vs {venueSeats} venue seats (
              <strong>{shortfall}</strong> seats short). Add more tables or seats in Venue.
            </AlertDescription>
          </Alert>
        )}

        {summary.totalGuests > 0 && shortfall <= 0 && (
          <Alert className="aasan-fade-up border-peacock/30 bg-peacock/10 text-peacock">
            <CheckCircle2 className="size-4" />
            <AlertTitle>Capacity OK</AlertTitle>
            <AlertDescription className="text-peacock/90">
              {summary.totalGuests} guests fit within {venueSeats} venue seats (
              {venueSeats - summary.totalGuests} spare).
            </AlertDescription>
          </Alert>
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
            <Card key={stat.label} className="aasan-card-hover py-0">
              <CardContent className="px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">{stat.label}</p>
                <p className="text-lg font-bold tabular-nums text-ink mt-0.5">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Hinglish Text Parser + Confirm Screen */}
        <Card className="py-0">
          <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-ink">
                Add Guests in Hinglish (Bedrock Nova)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Draft is reviewed and confirmed before reaching the solver.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={parsingHinglish || !hinglishText.trim()}
              onClick={handleParseHinglish}
              className="aasan-press shrink-0 bg-peacock text-ivory hover:bg-peacock/90"
            >
              {parsingHinglish ? "Parsing…" : "Parse Hinglish"}
            </Button>
          </div>
          <CardContent className="p-4 space-y-3">
            <Textarea
              rows={2}
              placeholder="e.g. Sharma uncle ki family 4 log, nani wheelchair pe hain, Verma ji se alag rakhna"
              value={hinglishText}
              onChange={(e) => setHinglishText(e.target.value)}
              className="text-xs bg-card"
            />

            {hinglishDraft && (
              <div className="aasan-fade-up rounded-lg border border-marigold/60 bg-marigold/10 p-3 space-y-2 text-xs">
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-card p-2 border border-border"
                  >
                    <span className="font-medium">
                      {h.householdId}: {h.label} ({h.side}, {h.diet}
                      {h.hasSenior ? ", senior" : ""}
                      {h.hasWheelchair ? ", wheelchair" : ""})
                    </span>
                    <label className="flex items-center gap-1.5 text-[11px]">
                      Count:
                      <Input
                        type="number"
                        min={1}
                        max={50}
                        value={h.count ?? ""}
                        placeholder="?"
                        onChange={(e) => {
                          const val = e.target.value
                            ? Math.max(1, Number(e.target.value))
                            : null;
                          const next = hinglishDraft.households.map((item, i) =>
                            i === idx ? { ...item, count: val } : item
                          );
                          setHinglishDraft({ ...hinglishDraft, households: next });
                          onSetUnknownCountBlocked(
                            next.some((item) => item.count === null || item.count <= 0)
                          );
                        }}
                        className={`w-16 h-7 px-2 text-xs tabular-nums ${
                          h.count === null ? "border-rani bg-rani/10" : ""
                        }`}
                      />
                    </label>
                  </div>
                ))}
                {hinglishDraft.households.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={hinglishDraft.households.some(
                      (h) => h.count === null || h.count <= 0
                    )}
                    onClick={handleApproveHinglishDraft}
                    className="aasan-press font-semibold"
                  >
                    Approve &amp; Add Guests
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tabs: Preview / Errors / Warnings */}
        <Tabs defaultValue="preview" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="bg-surface-muted">
              <TabsTrigger value="preview" className="text-xs">
                Preview
                <Badge variant="secondary" className="ml-1 tabular-nums text-[10px]">
                  {guests.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="errors" className="text-xs">
                Errors ({errors.length})
                {errors.length > 0 && (
                  <Badge variant="destructive" className="ml-1 tabular-nums text-[10px]">
                    {errors.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="warnings" className="text-xs">
                Warnings ({warnings.length})
                {warnings.length > 0 && (
                  <Badge className="ml-1 bg-marigold/30 text-ink tabular-nums text-[10px]">
                    {warnings.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search guest or HH…"
                  className="h-8 pl-8 w-44 text-xs bg-card"
                />
              </div>

              <Select
                value={filterSide}
                onValueChange={(v) => {
                  setFilterSide(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-32 text-xs bg-card">
                  <span className="truncate">
                    {filterSide === "all"
                      ? "All sides"
                      : filterSide.charAt(0).toUpperCase() + filterSide.slice(1)}
                  </span>
                </SelectTrigger>
                <SelectContent className="bg-card text-foreground border border-border">
                  <SelectItem value="all">All sides</SelectItem>
                  <SelectItem value="bride">Bride</SelectItem>
                  <SelectItem value="groom">Groom</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={filterRelation}
                onValueChange={(v) => {
                  setFilterRelation(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-36 text-xs bg-card">
                  <span className="truncate">
                    {filterRelation === "all"
                      ? "All relations"
                      : filterRelation === "vip"
                      ? "VIP"
                      : filterRelation.charAt(0).toUpperCase() + filterRelation.slice(1)}
                  </span>
                </SelectTrigger>
                <SelectContent className="bg-card text-foreground border border-border">
                  <SelectItem value="all">All relations</SelectItem>
                  <SelectItem value="family">Family</SelectItem>
                  <SelectItem value="friend">Friend</SelectItem>
                  <SelectItem value="colleague">Colleague</SelectItem>
                  <SelectItem value="vip">VIP</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={filterNeeds}
                onValueChange={(v) => {
                  setFilterNeeds(v ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-36 text-xs bg-card">
                  <span className="truncate">
                    {filterNeeds === "all"
                      ? "All needs"
                      : filterNeeds === "low_mobility"
                      ? "Low mobility"
                      : filterNeeds.charAt(0).toUpperCase() + filterNeeds.slice(1)}
                  </span>
                </SelectTrigger>
                <SelectContent className="bg-card text-foreground border border-border">
                  <SelectItem value="all">All needs</SelectItem>
                  <SelectItem value="wheelchair">Wheelchair</SelectItem>
                  <SelectItem value="low_mobility">Low mobility</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <TabsContent value="preview" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {guests.length === 0 ? (
                <div className="p-10 text-center text-xs text-muted-foreground">
                  No guests loaded yet. Drop a CSV above, upload a file, or click{" "}
                  <strong>Load demo</strong>.
                </div>
              ) : (
                <>
                  <div className="max-h-[420px] overflow-auto">
                    <Table>
                      <TableHeader className="sticky top-0 bg-ivory">
                        <TableRow>
                          <TableHead className="text-[11px]">Line</TableHead>
                          <TableHead className="text-[11px]">Household</TableHead>
                          <TableHead className="text-[11px]">Name</TableHead>
                          <TableHead className="text-[11px]">Age</TableHead>
                          <TableHead className="text-[11px]">Age group</TableHead>
                          <TableHead className="text-[11px]">Side</TableHead>
                          <TableHead className="text-[11px]">Relation</TableHead>
                          <TableHead className="text-[11px]">Needs</TableHead>
                          <TableHead className="text-[11px]">Diet</TableHead>
                          <TableHead className="text-[11px]">Avoid</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pagedGuests.map((g) => (
                          <TableRow
                            key={`${g.line}-${g.name}-${g.household_id}`}
                            className={errorLines.has(g.line) ? "bg-rani/10" : ""}
                          >
                            <TableCell className="tabular-nums text-xs text-muted-foreground">
                              {g.line}
                            </TableCell>
                            <TableCell className="text-xs font-medium tabular-nums">
                              {g.household_id || <span className="text-rani">Missing</span>}
                            </TableCell>
                            <TableCell className="text-xs font-medium">
                              {g.name || <span className="text-rani">Missing</span>}
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">{g.age ?? "—"}</TableCell>
                            <TableCell className="text-xs">{g.age_group || "—"}</TableCell>
                            <TableCell className="text-xs">{g.side || "—"}</TableCell>
                            <TableCell className="text-xs">{g.relation || "—"}</TableCell>
                            <TableCell className="text-xs">{g.needs}</TableCell>
                            <TableCell className="text-xs">{g.diet}</TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {g.avoid_with
                                ? `${g.avoid_with}${g.avoid_level ? ` (${g.avoid_level})` : ""}`
                                : "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="px-4 py-2.5 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      Showing {filteredGuests.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
                      {Math.min(safePage * PAGE_SIZE, filteredGuests.length)} of{" "}
                      {filteredGuests.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="size-3.5" />
                      </Button>
                      <span className="tabular-nums px-1.5">
                        {safePage} / {totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Next page"
                      >
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="errors" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {errors.length === 0 ? (
                <div className="p-8 text-center text-xs text-peacock font-medium">
                  No validation errors found.
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-rani/10">
                    <TableRow>
                      <TableHead className="text-[11px] text-rani">Line</TableHead>
                      <TableHead className="text-[11px] text-rani">Field</TableHead>
                      <TableHead className="text-[11px] text-rani">Message</TableHead>
                      <TableHead className="text-[11px] text-rani">Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {errors.map((err, idx) => (
                      <TableRow key={`${err.line}-${err.field}-${idx}`}>
                        <TableCell className="tabular-nums text-xs font-semibold text-rani">
                          Line {err.line}
                        </TableCell>
                        <TableCell className="text-xs font-mono">{err.field}</TableCell>
                        <TableCell className="text-xs text-rani">{err.message}</TableCell>
                        <TableCell className="text-[11px] text-muted-foreground">
                          Fix before solving
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>

          <TabsContent value="warnings" className="aasan-fade-up">
            <Card className="py-0 overflow-hidden">
              {warnings.length === 0 ? (
                <div className="p-8 text-center text-xs text-peacock font-medium">
                  No warnings found.
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-marigold/15">
                    <TableRow>
                      <TableHead className="text-[11px]">Line</TableHead>
                      <TableHead className="text-[11px]">Field</TableHead>
                      <TableHead className="text-[11px]">Message</TableHead>
                      <TableHead className="text-[11px]">Note</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {warnings.map((w, idx) => (
                      <TableRow key={`${w.line}-${w.field}-${idx}`}>
                        <TableCell className="tabular-nums text-xs font-semibold flex items-center gap-1">
                          <AlertTriangle className="size-3 text-marigold" />
                          Line {w.line}
                        </TableCell>
                        <TableCell className="text-xs font-mono">{w.field}</TableCell>
                        <TableCell className="text-xs">{w.message}</TableCell>
                        <TableCell className="text-[11px] text-muted-foreground">
                          Fix later
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
