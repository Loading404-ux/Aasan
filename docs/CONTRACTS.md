# Samaroh Venue & Layout Contracts

This document defines the geometric conventions shared by the 2D canvas, auto-layout/reflow engine, and future 3D view.

## 1. Coordinate System & Units
- Units are **metres (m)**.
- Origin `(0, 0)` is the **top-left corner** of the venue floor.
- `+X` points **right** (east); `+Y` points **down** (south).
- Venue bounds are `[0, venue.width] × [0, venue.depth]`.

## 2. Facing Convention (`facing` & `rotation`)
- All angles are **degrees clockwise** in screen coordinates (`0..360`).
- **`0°` faces `+Y` (down / south)** toward the interior when placed on the top wall.
  - `0°` → unit vector `(0, +1)` (down / south)
  - `90°` → unit vector `(-1, 0)` (left / west)
  - `180°` → unit vector `(0, -1)` (up / north)
  - `270°` → unit vector `(+1, 0)` (right / east)
- Formula:
  - `front = (-sin(rad), cos(rad))`
  - `right = (cos(rad), sin(rad))`
- Local coordinates `(lx, ly)` relative to object centre `(x, y)` rotated by `rad`:
  - `lx` is along object width (`w`), positive to local right.
  - `ly` is along object depth (`d`), **positive toward the object's front** (`+ly`).
- Precedence for `getObjectFacing(obj)`:
  1. Explicit `obj.facing` (degrees) if defined.
  2. If `obj.anchor` is set, the inward wall normal:
     - `wall: "top"` → `0°` (`+Y`)
     - `wall: "right"` → `90°` (`-X`)
     - `wall: "bottom"` → `180°` (`-Y`)
     - `wall: "left"` → `270°` (`+X`)
  3. Fallback to `obj.rotation ?? 0`.
- This matches the existing `worldToLocal()` convention in `frontend/src/lib/table-layout.ts` and the draught indicator in `frontend/src/components/VenueCanvas.tsx`.

## 3. Wall-Anchored Objects (`anchor`)
- Wall object types: `gate`, `washroom`, `open_side`, `parking`.
- Schema:
  ```ts
  anchor?: {
    wall: "top" | "bottom" | "left" | "right";
    from: "start" | "end";
    offset: number; // metres along the wall from the chosen corner
  }
  ```
- Corner definition (`from`):
  - `"top"` / `"bottom"` walls: `start` = left corner (`x = 0`), `end` = right corner (`x = venue.width`).
  - `"left"` / `"right"` walls: `start` = top corner (`y = 0`), `end` = bottom corner (`y = venue.depth`).
- `offset` is measured from the corner to the **object's centre** along the wall, clamped inside `[halfSpan, wallLength - halfSpan]`.
- The object is always **centred on the wall edge** (e.g., `top` → `y = 0`, `bottom` → `y = venue.depth`, `left` → `x = 0`, `right` → `x = venue.width`) and faces inward.
- Default placement for new wall objects: `offset = 3 m` from the nearest corner (`from: "start"` unless placed near the far end).
- On venue resize:
  - Anchored objects stay centred on their wall at the same `offset` from `from`.
  - Unanchored objects keep their `(x, y)` coordinates and are flagged **Out of bounds** if they fall outside the new venue bounds (never moved silently).
- On legacy JSON load (no `anchor`):
  - Wall objects touching a wall (within `0.5 m` of an edge) are auto-anchored and reported in a user-visible notice.

## 4. Oriented Clearance Rectangles (Assumptions, editable)
All clearances are **oriented rectangles** relative to the object's facing direction (round speakers use a circular radius).

| Object type | Front | Back | Left / Right | Notes |
| --- | --- | --- | --- | --- |
| `washroom` | `3.5 m` | `0 m` | `1.0 m` | Door clearance rectangle |
| `gate` | `4.0 m` | `0 m` | `2.0 m` | Entry clearance rectangle |
| `bar` | `2.5 m` | `1.0 m` | `1.0 m` | Queue in front |
| `buffet` | `2.5 m` | `2.5 m` | `1.0 m` | Front & back service |
| `speaker` (rect / DJ) | `8.0 m` | `0.0 m` | `4.0 m` | Sound throw zone |
| `speaker` (round) | `5.0 m` radius | — | — | Circular fallback |
| `stage` | `2.0 m` | `0.0 m` | `1.5 m` | Performance buffer (0 m back) |
| `dance_floor` | `1.5 m` | `1.5 m` | `1.5 m` | All sides |
| `open_side` | `1.0 m` | `1.0 m` | `1.0 m` | Draught buffer |
| `heater` | `0.0 m` | — | — | Body only |

## 5. Aisles & Walking Paths
- Main aisles: `2.0 m` from each `gate` to each `stage`; `1.5 m` from each `gate` to each `buffet`.
- Walking paths: `1.5 m` from each `washroom` door and each `gate` to the nearest main aisle (or centreline if no main aisle exists).
- No table footprint (`radius + chairDepth`) may intersect any oriented clearance or aisle.

## 6. Out-of-Bounds & Zones
- Out-of-bounds checks flag any object, table footprint (`r + chairDepth`), or seat-badge margin (`0.8 m` below table bottom) extending beyond `[0, width] × [0, depth]`.
- Auto-placed tables receive an optional semantic `zone`:
  - `"front"` — nearest the stage
  - `"lively"` — near dance floor or speaker
  - `"buffet"` — adjacent to buffet access aisle
  - `"quiet"` — farthest from speakers
  - `"general"` — remaining seated area

## 6. Solver Refinement Optional Fields (Additive)
- `TableFeatures` (`frontend/src/engine/models.ts`):
  - `stageDistanceRank?: number` — deterministic rank from nearest to farthest table relative to `stage` (`1` = closest, ties broken by table `id`).
  - `sideCoord?: number` — signed lateral distance (metres) relative to the stage's `right` axis (`< 0` = left half, `>= 0` = right half).
  - `zone?: "front" | "middle" | "back" | "lively" | "quiet"` — deterministic room zone tag.
- `RulePack` (`frontend/src/engine/models.ts`):
  - `sideLayout?: "mixed" | "split_left_right"` — when `"split_left_right"`, prefers assigning each side to its half of the room relative to `sideCoord`.
  - `tiers?: TierRule[]` — data-driven tier definitions (defaults in `DEFAULT_TIER_RULES`).
- `SolvePlan` (`frontend/src/engine/models.ts`):
  - `householdExplanations?: Record<string, HouseholdExplanation>` — per-household `tier`, `tierLabel`, `zone`, `stageDistanceRank`, `satisfaction` (`0..1`), `helpedBy`, `lostBy`, and optional `whyNotCloserToStage`.
  - `worstOffHouseholds?: string[]` — up to 5 lowest-satisfaction household IDs.
