"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Grid3x3,
  Maximize2,
  Redo2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  Circle,
  Group,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import type Konva from "konva";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PaletteItem, VenueData, VenueObject } from "@/types/venue";
import type { SolvePlan } from "@/engine/models";
import type { ClearanceConfig, MainAisle } from "@/lib/table-layout";
import { findDjBooth, findLinkedDjFloor } from "@/lib/dj-layout";
import { getVenueClearances } from "@/lib/table-layout";
import { resizePathFromSide, PATH_SIDE_ANCHORS } from "@/lib/path-resize";
import {
  applyWallAnchor,
  clampToVenue,
  getRoundTableRadius,
  snapPointToWallAnchor,
  snapToGrid,
} from "@/lib/venue-utils";

interface VenueCanvasProps {
  venue: VenueData;
  selectedId: string | null;
  overlappingIds: Set<string>;
  outOfBoundsIds?: Set<string>;
  clearances?: ClearanceConfig;
  showClearances?: boolean;
  snapEnabled: boolean;
  readOnly?: boolean;
  aisles?: MainAisle[];
  showAisles?: boolean;
  planOverlay?: {
    plan: SolvePlan;
    showHeatmap: boolean;
  };
  onSelect: (id: string | null) => void;
  onUpdateObject: (obj: VenueObject, commitHistory?: boolean) => VenueObject | void;
  onDropNewObject: (item: PaletteItem, x: number, y: number) => void;
  onToggleSnap?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}

const PX_PER_M = 24;

function getObjectColors(
  obj: VenueObject,
  isSelected: boolean,
  isOverlap: boolean,
  isDark = false
) {
  if (isOverlap) {
    return {
      fill: "#B0185A22",
      stroke: "#df4d8b",
      text: isDark ? "#f7a8c9" : "#B0185A",
    };
  }
  switch (obj.type) {
    case "table":
      if (obj.priority === "vip") {
        return {
          fill: isSelected ? "#B0185A33" : isDark ? "#B0185A22" : "#B0185A10",
          stroke: isSelected ? "#1fa2a8" : isDark ? "#df4d8b" : "#B0185A",
          text: isDark ? "#f7a8c9" : "#B0185A",
        };
      }
      if (obj.priority === "special") {
        return {
          fill: isSelected ? "#E8A31733" : isDark ? "#E8A31722" : "#E8A31714",
          stroke: isSelected ? "#1fa2a8" : "#E8A317",
          text: isDark ? "#f8df9b" : "#1E1B2E",
        };
      }
      return {
        fill: isSelected
          ? isDark
            ? "#1fa2a833"
            : "#0F6E731A"
          : isDark
          ? "#262633"
          : "#FFFFFF",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : isDark ? "#c8c3ba" : "#1E1B2E",
        text: isDark ? "#f3eee5" : "#1E1B2E",
      };
    case "buffet": {
      const serves = obj.serves ?? "both";
      if (serves === "veg") {
        return {
          fill: isSelected ? "#16A34A33" : "#16A34A22",
          stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : "#22c55e",
          text: isDark ? "#86efac" : "#15803D",
        };
      }
      if (serves === "nonveg") {
        return {
          fill: isSelected ? "#DC262633" : "#DC262622",
          stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : "#ef4444",
          text: isDark ? "#fca5a5" : "#B91C1C",
        };
      }
      return {
        fill: isSelected ? "#EA580C33" : "#EA580C22",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : "#f97316",
        text: isDark ? "#fdba74" : "#C2410C",
      };
    }
    case "stage":
      return {
        fill: isDark ? "#E8A31730" : "#E8A31724",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : isDark ? "#eab02c" : "#1E1B2E",
        text: isDark ? "#f8df9b" : "#1E1B2E",
      };
    case "dance_floor":
      return {
        fill: isDark ? "#B0185A26" : "#B0185A14",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : isDark ? "#df4d8b" : "#B0185A",
        text: isDark ? "#f7a8c9" : "#1E1B2E",
      };
    case "heater":
      return {
        fill: "#E8A317",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : isDark ? "#f8df9b" : "#1E1B2E",
        text: "#14111c",
      };
    case "gate":
    case "open_side":
      return {
        fill: obj.draught ? (isDark ? "#7BA7C733" : "#7BA7C744") : isDark ? "#ffffff18" : "#1E1B2E14",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : obj.draught ? "#8cb7d6" : isDark ? "#c8c3ba" : "#1E1B2E",
        text: isDark ? "#f3eee5" : "#1E1B2E",
      };
    case "parking":
      return {
        fill: isDark ? "#ffffff0e" : "#1E1B2E0A",
        stroke: isSelected ? (isDark ? "#1fa2a8" : "#0F6E73") : isDark ? "#f3eee566" : "#1E1B2E66",
        text: isDark ? "#f3eee599" : "#1E1B2E99",
      };
    case "path":
      return {
        fill: "#0F6E7314",
        stroke: isSelected ? "#0F6E73" : "#0F6E7388",
        text: "#0F6E73",
      };
    default:
      return {
        fill: "#1E1B2E12",
        stroke: isSelected ? "#0F6E73" : "#1E1B2E",
        text: "#1E1B2E",
      };
  }
}

export function VenueCanvas({
  venue,
  selectedId,
  overlappingIds,
  outOfBoundsIds,
  clearances,
  showClearances = false,
  snapEnabled,
  readOnly = false,
  aisles,
  showAisles = true,
  planOverlay,
  onSelect,
  onUpdateObject,
  onDropNewObject,
  onToggleSnap,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
}: VenueCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const selectedPath = venue.objects.some((obj) => obj.id === selectedId &&
    (obj.type === "path" || (obj.type === "dance_floor" && !!findDjBooth(venue.objects, obj.id))));
  const shapeRefs = useRef<Record<string, Konva.Group | null>>({});
  const [zoom, setZoom] = useState(0.85);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const check = () => setIsDark(document.documentElement.classList.contains("dark"));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const stageWidth = venue.width * PX_PER_M;
  const stageHeight = venue.depth * PX_PER_M;

  function fitToScreen() {
    const el = containerRef.current;
    if (!el) return;
    const pad = 48;
    const availW = Math.max(200, el.clientWidth - pad);
    const availH = Math.max(200, el.clientHeight - pad);
    const nextZoom = Math.min(availW / stageWidth, availH / stageHeight, 1.5);
    setZoom(Math.max(0.25, Math.round(nextZoom * 100) / 100));
  }

  useEffect(() => {
    fitToScreen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venue.width, venue.depth]);

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    const node = selectedId ? shapeRefs.current[selectedId] : null;
    if (node) {
      tr.nodes([node]);
      tr.getLayer()?.batchDraw();
    } else {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
    }
  }, [selectedId, venue.objects]);

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const raw = e.dataTransfer.getData("application/aasan-palette");
    if (!raw || !stageRef.current) return;
    try {
      const item = JSON.parse(raw) as PaletteItem;
      const containerRect = stageRef.current.container().getBoundingClientRect();
      const x = (e.clientX - containerRect.left) / (PX_PER_M * zoom);
      const y = (e.clientY - containerRect.top) / (PX_PER_M * zoom);
      onDropNewObject(item, snapToGrid(x, snapEnabled), snapToGrid(y, snapEnabled));
    } catch {
      // ignore invalid drop payload
    }
  }

  function handleWheel(e: Konva.KonvaEventObject<WheelEvent>) {
    e.evt.preventDefault();
    const factor = e.evt.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.min(3, Math.max(0.25, Math.round(z * factor * 100) / 100)));
  }

  // Precompute grid lines
  const verticalLines: number[] = [];
  for (let x = 0; x <= venue.width; x += 0.5) {
    verticalLines.push(x);
  }
  const horizontalLines: number[] = [];
  for (let y = 0; y <= venue.depth; y += 0.5) {
    horizontalLines.push(y);
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-surface-muted">
      {/* Canvas Toolbar (outside canvas area) */}
      <div className="h-10 shrink-0 border-b border-border px-3 flex items-center justify-between gap-2 bg-card/85 text-xs font-medium text-ink">
        <div className="flex items-center gap-1">
          {!readOnly && onUndo && onRedo && (
            <>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={!canUndo}
                      onClick={onUndo}
                      aria-label="Undo"
                      className="aasan-press"
                    />
                  }
                >
                  <Undo2 className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>Undo (Ctrl+Z)</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={!canRedo}
                      onClick={onRedo}
                      aria-label="Redo"
                      className="aasan-press"
                    />
                  }
                >
                  <Redo2 className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent>Redo (Ctrl+Shift+Z)</TooltipContent>
              </Tooltip>

              <div className="h-4 w-px bg-border mx-1" />
            </>
          )}

          {!readOnly && onToggleSnap && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant={snapEnabled ? "secondary" : "ghost"}
                    size="xs"
                    onClick={onToggleSnap}
                    className={`aasan-press gap-1.5 ${
                      snapEnabled ? "text-peacock border border-peacock/30" : ""
                    }`}
                  />
                }
              >
                <Grid3x3 className="size-3.5" />
                Snap 0.5m
              </TooltipTrigger>
              <TooltipContent>Toggle 0.5 m grid snapping</TooltipContent>
            </Tooltip>
          )}
        </div>

        <div className="hidden lg:flex items-center gap-3 text-[11px] text-muted-foreground">
          {showClearances && clearances && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-xs bg-[#E8A317]/50 border border-[#E8A317]" />
                Stage
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-xs bg-[#7BA7C7]/50 border border-[#7BA7C7]" />
                Gate/WC
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-xs bg-[#0F6E73]/40 border border-[#0F6E73]" />
                Bar/Buffet/DF
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-xs bg-[#B0185A]/40 border border-[#B0185A]" />
                Speaker
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.15) * 100) / 100))}
                  aria-label="Zoom out"
                  className="aasan-press"
                />
              }
            >
              <ZoomOut className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Zoom out (−)</TooltipContent>
          </Tooltip>

          <span className="w-11 text-center tabular-nums text-xs text-muted-foreground">
            {Math.round(zoom * 100)}%
          </span>

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.15) * 100) / 100))}
                  aria-label="Zoom in"
                  className="aasan-press"
                />
              }
            >
              <ZoomIn className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent>Zoom in (+)</TooltipContent>
          </Tooltip>

          <div className="h-4 w-px bg-border mx-1" />

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={fitToScreen}
                  className="aasan-press gap-1"
                />
              }
            >
              <Maximize2 className="size-3.5" />
              Fit
            </TooltipTrigger>
            <TooltipContent>Fit venue to viewport</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative flex-1 overflow-auto p-6"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
      <div className="min-w-full min-h-full flex items-center justify-center">
        <div className="shadow-sm border border-ink/20 bg-ivory shrink-0">
          <Stage
            ref={stageRef}
            width={stageWidth * zoom}
            height={stageHeight * zoom}
            scaleX={zoom}
            scaleY={zoom}
            onWheel={handleWheel}
            onMouseDown={(e) => {
              if (e.target === e.target.getStage()) {
                onSelect(null);
              }
            }}
          >
          {/* Grid Layer */}
          <Layer listening={false}>
            <Rect
              x={0}
              y={0}
              width={stageWidth}
              height={stageHeight}
              fill={isDark ? "#1a1a24" : "#FBF7EF"}
              stroke={isDark ? "rgba(243, 238, 229, 0.25)" : "#1E1B2E"}
              strokeWidth={2}
            />
            {verticalLines.map((x) => {
              const isMajor = x % 1 === 0;
              if (!isMajor && zoom < 0.9) return null;
              return (
                <Line
                  key={`v-${x}`}
                  points={[x * PX_PER_M, 0, x * PX_PER_M, stageHeight]}
                  stroke={isDark ? "#f3eee5" : "#1E1B2E"}
                  opacity={isMajor ? (isDark ? 0.08 : 0.1) : 0.035}
                  strokeWidth={isMajor ? 1 : 0.75}
                />
              );
            })}
            {horizontalLines.map((y) => {
              const isMajor = y % 1 === 0;
              if (!isMajor && zoom < 0.9) return null;
              return (
                <Line
                  key={`h-${y}`}
                  points={[0, y * PX_PER_M, stageWidth, y * PX_PER_M]}
                  stroke={isDark ? "#f3eee5" : "#1E1B2E"}
                  opacity={isMajor ? (isDark ? 0.08 : 0.1) : 0.035}
                  strokeWidth={isMajor ? 1 : 0.75}
                />
              );
            })}
          </Layer>

          {/* Objects Layer */}
          <Layer>
            {/* Oriented Clearance Overlay */}
            {showClearances &&
              clearances &&
              getVenueClearances(venue, clearances).map((shape) => {
                if (shape.kind === "circle") {
                  if (shape.r <= 0.6) return null;
                  return (
                    <Circle
                      key={`clr-${shape.objectId}`}
                      x={shape.cx * PX_PER_M}
                      y={shape.cy * PX_PER_M}
                      radius={shape.r * PX_PER_M}
                      fill="#B0185A"
                      opacity={0.07}
                      stroke="#B0185A"
                      strokeWidth={1}
                      dash={[4, 4]}
                      listening={false}
                    />
                  );
                }
                const fill =
                  shape.objectType === "speaker"
                    ? "#B0185A"
                    : shape.objectType === "gate" || shape.objectType === "washroom"
                    ? "#7BA7C7"
                    : shape.objectType === "stage"
                    ? "#E8A317"
                    : "#0F6E73";
                return (
                  <Group
                    key={`clr-${shape.objectId}`}
                    x={shape.cx * PX_PER_M}
                    y={shape.cy * PX_PER_M}
                    rotation={shape.facing}
                    listening={false}
                  >
                    <Rect
                      x={shape.minX * PX_PER_M}
                      y={shape.minY * PX_PER_M}
                      width={(shape.maxX - shape.minX) * PX_PER_M}
                      height={(shape.maxY - shape.minY) * PX_PER_M}
                      fill={fill}
                      opacity={0.09}
                      stroke={fill}
                      strokeWidth={1}
                      dash={[4, 4]}
                      cornerRadius={3}
                    />
                  </Group>
                );
              })}
            {showAisles &&
              aisles &&
              aisles.map((a) => {
                const flatPts =
                  a.points && a.points.length >= 2
                    ? a.points.flatMap((p) => [p.x * PX_PER_M, p.y * PX_PER_M])
                    : [
                        a.ax * PX_PER_M,
                        a.ay * PX_PER_M,
                        a.bx * PX_PER_M,
                        a.by * PX_PER_M,
                      ];
                return (
                  <Line
                    key={a.id}
                    points={flatPts}
                    stroke={a.kind === "access" ? "#7BA7C7" : "#0F6E73"}
                    strokeWidth={a.width * PX_PER_M}
                    opacity={a.kind === "access" ? 0.16 : 0.13}
                    lineCap="square"
                    lineJoin="miter"
                    listening={false}
                  />
                );
              })}
            {venue.objects.map((obj) => {
              if (obj.type === "path" && obj.kind === "aisle" && obj.points && obj.points.length >= 2) {
                if (!showAisles) return null;
                return (
                  <Line
                    key={obj.id}
                    points={obj.points.flatMap((p) => [p.x * PX_PER_M, p.y * PX_PER_M])}
                    stroke="#0F6E73"
                    strokeWidth={(obj.w ?? 1.5) * PX_PER_M}
                    opacity={0.12}
                    lineCap="square"
                    lineJoin="miter"
                    listening={false}
                  />
                );
              }
              const djFloor = findLinkedDjFloor(venue.objects, obj);
              const combinedFloor = obj.type === "dance_floor" && !!findDjBooth(venue.objects, obj.id);
              const isSelected = (djFloor?.id ?? obj.id) === selectedId;
              const isOverlap = overlappingIds.has(obj.id) || (outOfBoundsIds?.has(obj.id) ?? false);
              let colors = getObjectColors(obj, isSelected, isOverlap, isDark);

              let planIcons = "";
              if (planOverlay && obj.type === "table") {
                const groupIds = planOverlay.plan.tableAssignments[obj.id] ?? [];
                const groups = planOverlay.plan.groups.filter((g) =>
                  groupIds.includes(g.groupId)
                );
                const hasWc = groups.some((g) => g.hasWheelchair);
                const hasVip = groups.some((g) => g.hasVip);
                const hasSr = groups.some((g) => g.hasSenior);
                const icons: string[] = [];
                if (hasWc) icons.push("♿");
                if (hasVip) icons.push("★");
                if (hasSr) icons.push("Sr");
                planIcons = icons.join(" ");

                if (planOverlay.showHeatmap) {
                  const warmth = planOverlay.plan.tableFeatures[obj.id]?.warmth ?? 0.5;
                  colors = {
                    fill:
                      warmth >= 0.65
                        ? "#E8A31755"
                        : warmth <= 0.35
                        ? "#7BA7C755"
                        : "#FBF7EF",
                    stroke: isSelected ? "#0F6E73" : warmth >= 0.65 ? "#E8A317" : warmth <= 0.35 ? "#7BA7C7" : "#1E1B2E",
                    text: "#1E1B2E",
                  };
                } else if (groups.length > 0) {
                  colors = {
                    fill: hasVip
                      ? "#B0185A26"
                      : hasSr
                      ? "#E8A31728"
                      : hasWc
                      ? "#0F6E7324"
                      : "#1E1B2E12",
                    stroke: isSelected
                      ? "#0F6E73"
                      : hasVip
                      ? "#B0185A"
                      : hasSr
                      ? "#E8A317"
                      : "#1E1B2E",
                    text: "#1E1B2E",
                  };
                }
              }

              const effectiveR =
                obj.type === "table" && obj.r !== undefined
                  ? Math.max(obj.r, getRoundTableRadius(obj.seats ?? 4))
                  : obj.r;

              return (
                <Group
                  key={obj.id}
                  ref={(node) => {
                    shapeRefs.current[obj.id] = node;
                  }}
                  x={obj.x * PX_PER_M}
                  y={obj.y * PX_PER_M}
                  rotation={obj.rotation ?? 0}
                  draggable={!readOnly && !djFloor}
                  onClick={() => onSelect(djFloor?.id ?? obj.id)}
                  onTap={() => onSelect(djFloor?.id ?? obj.id)}
                  onDragStart={() => onSelect(obj.id)}
                  onDragEnd={(e) => {
                    const nextX = snapToGrid(e.target.x() / PX_PER_M, snapEnabled);
                    const nextY = snapToGrid(e.target.y() / PX_PER_M, snapEnabled);
                    let placed: VenueObject;
                    if (obj.anchor) {
                      const nextAnchor = snapPointToWallAnchor(
                        nextX,
                        nextY,
                        obj,
                        venue.width,
                        venue.depth
                      );
                      placed = applyWallAnchor(
                        { ...obj, anchor: nextAnchor },
                        venue.width,
                        venue.depth
                      );
                    } else {
                      placed = clampToVenue(
                        { ...obj, x: nextX, y: nextY },
                        venue.width,
                        venue.depth
                      );
                    }
                    const saved = onUpdateObject(placed, true) ?? placed;
                    e.target.position({ x: saved.x * PX_PER_M, y: saved.y * PX_PER_M });
                    e.target.rotation(saved.rotation);
                  }}
                  onTransformEnd={(e) => {
                    const node = e.target;
                    const scaleX = node.scaleX();
                    const scaleY = node.scaleY();
                    node.scaleX(1);
                    node.scaleY(1);
                    const commit = (proposed: VenueObject) => {
                      // Konva changes its position imperatively during transform. Use
                      // the exact saved normalization, even when React props didn't change.
                      const saved = onUpdateObject(proposed, true) ?? proposed;
                      node.position({ x: saved.x * PX_PER_M, y: saved.y * PX_PER_M });
                      node.rotation(saved.rotation);
                    };

                    const anchor = transformerRef.current?.getActiveAnchor();
                    if ((obj.type === "path" || combinedFloor) && anchor && PATH_SIDE_ANCHORS.some((side) => side === anchor)) {
                      const placed = resizePathFromSide(obj, anchor, scaleX, scaleY, venue, snapEnabled);
                      commit(placed);
                      return;
                    }

                    const nextRotation = ((Math.round(node.rotation()) % 360) + 360) % 360;
                    const nextX = snapToGrid(node.x() / PX_PER_M, snapEnabled);
                    const nextY = snapToGrid(node.y() / PX_PER_M, snapEnabled);

                    let updated: VenueObject;
                    if (effectiveR !== undefined) {
                      const nextR = Math.max(
                        0.4,
                        snapToGrid(effectiveR * Math.max(scaleX, scaleY), snapEnabled, 0.25)
                      );
                      updated = {
                        ...obj,
                        x: nextX,
                        y: nextY,
                        rotation: nextRotation,
                        facing: obj.facing !== undefined ? nextRotation : undefined,
                        r: nextR,
                      };
                    } else {
                      const nextW = Math.max(
                        0.5,
                        snapToGrid((obj.w ?? 2) * scaleX, snapEnabled)
                      );
                      const nextD = Math.max(
                        0.5,
                        snapToGrid((obj.d ?? 2) * scaleY, snapEnabled)
                      );
                      updated = {
                        ...obj,
                        x: nextX,
                        y: nextY,
                        rotation: nextRotation,
                        facing: obj.facing !== undefined ? nextRotation : undefined,
                        w: nextW,
                        d: nextD,
                      };
                    }

                    if (updated.anchor) {
                      const nextAnchor = snapPointToWallAnchor(
                        updated.x,
                        updated.y,
                        updated,
                        venue.width,
                        venue.depth
                      );
                      const anchored = applyWallAnchor(
                        { ...updated, anchor: nextAnchor },
                        venue.width,
                        venue.depth
                      );
                      commit(anchored);
                      return;
                    }

                    const clamped = clampToVenue(updated, venue.width, venue.depth);
                    commit(clamped);
                  }}
                >
                  {/* Heater warm radius indicator */}
                  {obj.type === "heater" && (
                    <Circle
                      radius={4 * PX_PER_M}
                      fill="#E8A317"
                      opacity={0.1}
                      stroke="#E8A317"
                      strokeWidth={1}
                      dash={[4, 4]}
                      listening={false}
                    />
                  )}

                  {/* Draught zone indicator (only rendered when clearance overlay is off to avoid double boxes) */}
                  {!showClearances && (obj.type === "gate" || obj.type === "open_side") && obj.draught && (
                    <Rect
                      x={-((obj.w ?? 3) * PX_PER_M) / 2}
                      y={((obj.d ?? 0.5) * PX_PER_M) / 2}
                      width={(obj.w ?? 3) * PX_PER_M}
                      height={3.5 * PX_PER_M}
                      fill="#7BA7C7"
                      opacity={0.15}
                      stroke="#7BA7C7"
                      strokeWidth={1}
                      dash={[4, 4]}
                      listening={false}
                    />
                  )}

                  {/* Main shape */}
                  {effectiveR !== undefined ? (
                    <Circle
                      radius={effectiveR * PX_PER_M}
                      fill={colors.fill}
                      stroke={colors.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                  ) : (
                    <Rect
                      x={-((obj.w ?? 2) * PX_PER_M) / 2}
                      y={-((obj.d ?? 2) * PX_PER_M) / 2}
                      width={(obj.w ?? 2) * PX_PER_M}
                      height={(obj.d ?? 2) * PX_PER_M}
                      cornerRadius={obj.type === "table" ? 4 : 2}
                      fill={colors.fill}
                      stroke={colors.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      dash={obj.type === "parking" ? [6, 4] : undefined}
                    />
                  )}

                  {/* ID / Custom Label (offset gate label inward so wall edge never clips it) */}
                  <Text
                    text={
                      planIcons
                        ? `${obj.label?.trim() ? obj.label : obj.id} ${planIcons}`
                        : obj.label?.trim()
                        ? obj.label
                        : obj.id
                    }
                    x={-((effectiveR ? effectiveR * 2 : obj.w ?? 2) * PX_PER_M) / 2}
                    y={
                      obj.type === "gate" && obj.anchor
                        ? ((obj.d ?? 0.5) * PX_PER_M) / 2 + 4
                        : -5
                    }
                    width={(effectiveR ? effectiveR * 2 : obj.w ?? 2) * PX_PER_M}
                    align="center"
                    fontFamily="Noto Sans, system-ui, sans-serif"
                    fontSize={obj.shape === "seat" ? 8 : 10}
                    fontStyle="bold"
                    fill={colors.text}
                    wrap="none"
                    ellipsis
                    listening={false}
                  />

                  {/* Attached square seat boxes for round & rect tables (non-detachable) */}
                  {obj.type === "table" && obj.shape !== "seat" && (() => {
                    const count = Math.max(1, obj.seats ?? 4);
                    const boxSize = 10;
                    return Array.from({ length: count }, (_, idx) => {
                      let sx = 0;
                      let sy = 0;
                      if (effectiveR !== undefined) {
                        const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
                        const dist = effectiveR * PX_PER_M + boxSize / 2 + 4;
                        sx = Math.cos(angle) * dist - boxSize / 2;
                        sy = Math.sin(angle) * dist - boxSize / 2;
                      } else {
                        const wPx = (obj.w ?? 2) * PX_PER_M;
                        const dPx = (obj.d ?? 1) * PX_PER_M;
                        const topCount = Math.ceil(count / 2);
                        const isTop = idx < topCount;
                        const rowIdx = isTop ? idx : idx - topCount;
                        const rowLen = isTop ? topCount : count - topCount;
                        const step = wPx / (rowLen + 1);
                        sx = -wPx / 2 + step * (rowIdx + 1) - boxSize / 2;
                        sy = isTop ? -dPx / 2 - boxSize - 4 : dPx / 2 + 4;
                      }
                      return (
                        <Group key={idx} x={sx} y={sy} listening={false}>
                          <Rect
                            width={boxSize}
                            height={boxSize}
                            fill="#FBF7EF"
                            stroke="#1E1B2E"
                            strokeWidth={1}
                            cornerRadius={1}
                          />
                          <Text
                            text={String(idx + 1)}
                            width={boxSize}
                            height={boxSize}
                            align="center"
                            verticalAlign="middle"
                            fontSize={7}
                            fontStyle="bold"
                            fill="#1E1B2E"
                          />
                        </Group>
                      );
                    });
                  })()}

                  {/* Table seats & wheelchair badge outside the table */}
                  {obj.type === "table" && obj.shape !== "seat" && (() => {
                    const badgeText = `${obj.seats ?? 0}s${
                      obj.wheelchairSpots ? ` · WC:${obj.wheelchairSpots}` : ""
                    }`;
                    const badgeWidth = Math.max(30, badgeText.length * 6 + 10);
                    const badgeHeight = 14;
                    const badgeY =
                      effectiveR !== undefined
                        ? effectiveR * PX_PER_M + 15
                        : ((obj.d ?? 1) * PX_PER_M) / 2 + 15;
                    return (
                      <Group x={-badgeWidth / 2} y={badgeY} listening={false}>
                        <Rect
                          width={badgeWidth}
                          height={badgeHeight}
                          fill="#FBF7EF"
                          stroke="#1E1B2E"
                          strokeWidth={1}
                          cornerRadius={4}
                        />
                        <Text
                          text={badgeText}
                          width={badgeWidth}
                          height={badgeHeight}
                          align="center"
                          verticalAlign="middle"
                          fontFamily="Noto Sans, system-ui, sans-serif"
                          fontSize={9}
                          fontStyle="bold"
                          fill="#1E1B2E"
                        />
                      </Group>
                    );
                  })()}
                </Group>
              );
            })}

            {!readOnly && (
              <Transformer
                ref={transformerRef}
                rotateEnabled
                keepRatio={!selectedPath}
                flipEnabled={!selectedPath}
                shiftBehavior={selectedPath ? "none" : "default"}
                enabledAnchors={selectedPath ? [...PATH_SIDE_ANCHORS] : undefined}
                padding={selectedPath ? 0 : 10}
                rotationSnaps={snapEnabled ? [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 345] : []}
                borderStroke="#0F6E73"
                anchorStroke="#0F6E73"
                anchorFill="#FBF7EF"
                anchorSize={8}
                boundBoxFunc={(oldBox, newBox) => {
                  if (newBox.width < 12 || newBox.height < 12) {
                    return oldBox;
                  }
                  return newBox;
                }}
              />
            )}
          </Layer>
        </Stage>
        </div>
      </div>
      </div>
    </div>
  );
}
