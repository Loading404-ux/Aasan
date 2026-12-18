"use client";

import React, { useEffect, useRef, useState } from "react";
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
import { PaletteItem, VenueData, VenueObject } from "@/types/venue";
import type { SolvePlan } from "@/engine/models";
import { clampToVenue, getRoundTableRadius, snapToGrid } from "@/lib/venue-utils";

interface VenueCanvasProps {
  venue: VenueData;
  selectedId: string | null;
  overlappingIds: Set<string>;
  snapEnabled: boolean;
  readOnly?: boolean;
  planOverlay?: {
    plan: SolvePlan;
    showHeatmap: boolean;
  };
  onSelect: (id: string | null) => void;
  onUpdateObject: (obj: VenueObject, commitHistory?: boolean) => void;
  onDropNewObject: (item: PaletteItem, x: number, y: number) => void;
}

const PX_PER_M = 24;

function getObjectColors(obj: VenueObject, isSelected: boolean, isOverlap: boolean) {
  if (isOverlap) {
    return {
      fill: "#B0185A22",
      stroke: "#B0185A",
      text: "#B0185A",
    };
  }
  switch (obj.type) {
    case "table":
      if (obj.priority === "vip") {
        return {
          fill: isSelected ? "#B0185A22" : "#B0185A10",
          stroke: isSelected ? "#0F6E73" : "#B0185A",
          text: "#B0185A",
        };
      }
      if (obj.priority === "special") {
        return {
          fill: isSelected ? "#E8A31726" : "#E8A31714",
          stroke: isSelected ? "#0F6E73" : "#E8A317",
          text: "#1E1B2E",
        };
      }
      return {
        fill: isSelected ? "#0F6E731A" : "#FFFFFF",
        stroke: isSelected ? "#0F6E73" : "#1E1B2E",
        text: "#1E1B2E",
      };
    case "stage":
      return {
        fill: "#E8A31724",
        stroke: isSelected ? "#0F6E73" : "#1E1B2E",
        text: "#1E1B2E",
      };
    case "dance_floor":
      return {
        fill: "#B0185A14",
        stroke: isSelected ? "#0F6E73" : "#B0185A",
        text: "#1E1B2E",
      };
    case "heater":
      return {
        fill: "#E8A317",
        stroke: isSelected ? "#0F6E73" : "#1E1B2E",
        text: "#1E1B2E",
      };
    case "gate":
    case "open_side":
      return {
        fill: obj.draught ? "#7BA7C744" : "#1E1B2E14",
        stroke: isSelected ? "#0F6E73" : obj.draught ? "#7BA7C7" : "#1E1B2E",
        text: "#1E1B2E",
      };
    case "parking":
      return {
        fill: "#1E1B2E0A",
        stroke: isSelected ? "#0F6E73" : "#1E1B2E66",
        text: "#1E1B2E99",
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
  snapEnabled,
  readOnly = false,
  planOverlay,
  onSelect,
  onUpdateObject,
  onDropNewObject,
}: VenueCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const shapeRefs = useRef<Record<string, Konva.Group | null>>({});
  const [zoom, setZoom] = useState(0.85);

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
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#F3EDE0]">
      {/* Zoom Controls Bar (outside canvas area) */}
      <div className="h-9 shrink-0 border-b border-ink/10 px-3 flex items-center justify-end gap-1 bg-ivory/90 text-xs font-medium text-ink">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.15) * 100) / 100))}
          className="px-2 py-0.5 rounded hover:bg-ink/10 cursor-pointer"
          title="Zoom out"
        >
          −
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.15) * 100) / 100))}
          className="px-2 py-0.5 rounded hover:bg-ink/10 cursor-pointer"
          title="Zoom in"
        >
          +
        </button>
        <div className="h-3.5 w-px bg-ink/15 mx-0.5" />
        <button
          type="button"
          onClick={fitToScreen}
          className="px-2 py-0.5 rounded hover:bg-ink/10 cursor-pointer"
          title="Fit venue to screen"
        >
          Fit
        </button>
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
              fill="#FBF7EF"
              stroke="#1E1B2E"
              strokeWidth={2}
            />
            {verticalLines.map((x) => {
              const isMajor = x % 1 === 0;
              if (!isMajor && zoom < 0.9) return null;
              return (
                <Line
                  key={`v-${x}`}
                  points={[x * PX_PER_M, 0, x * PX_PER_M, stageHeight]}
                  stroke="#1E1B2E"
                  opacity={isMajor ? 0.1 : 0.04}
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
                  stroke="#1E1B2E"
                  opacity={isMajor ? 0.1 : 0.04}
                  strokeWidth={isMajor ? 1 : 0.75}
                />
              );
            })}
          </Layer>

          {/* Objects Layer */}
          <Layer>
            {venue.objects.map((obj) => {
              const isSelected = obj.id === selectedId;
              const isOverlap = overlappingIds.has(obj.id);
              let colors = getObjectColors(obj, isSelected, isOverlap);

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
                  draggable={!readOnly}
                  onClick={() => onSelect(obj.id)}
                  onTap={() => onSelect(obj.id)}
                  onDragStart={() => onSelect(obj.id)}
                  onDragEnd={(e) => {
                    const nextX = snapToGrid(e.target.x() / PX_PER_M, snapEnabled);
                    const nextY = snapToGrid(e.target.y() / PX_PER_M, snapEnabled);
                    const clamped = clampToVenue(
                      { ...obj, x: nextX, y: nextY },
                      venue.width,
                      venue.depth
                    );
                    e.target.position({
                      x: clamped.x * PX_PER_M,
                      y: clamped.y * PX_PER_M,
                    });
                    onUpdateObject(clamped, true);
                  }}
                  onTransformEnd={(e) => {
                    const node = e.target;
                    const scaleX = node.scaleX();
                    const scaleY = node.scaleY();
                    node.scaleX(1);
                    node.scaleY(1);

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
                        w: nextW,
                        d: nextD,
                      };
                    }

                    const clamped = clampToVenue(updated, venue.width, venue.depth);
                    onUpdateObject(clamped, true);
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

                  {/* Draught zone indicator */}
                  {(obj.type === "gate" || obj.type === "open_side") && obj.draught && (
                    <Rect
                      x={-((obj.w ?? 3) * PX_PER_M) / 2}
                      y={-((obj.d ?? 0.5) * PX_PER_M) / 2}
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

                  {/* ID / Custom Label */}
                  <Text
                    text={
                      planIcons
                        ? `${obj.label?.trim() ? obj.label : obj.id} ${planIcons}`
                        : obj.label?.trim()
                        ? obj.label
                        : obj.id
                    }
                    x={-((effectiveR ? effectiveR * 2 : obj.w ?? 2) * PX_PER_M) / 2}
                    y={-5}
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
                padding={10}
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
