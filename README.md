# Aasan (आसन)

**Shaadi Seating Solver & Venue Planner** — plan seating for winter weddings with a 2D drag-and-drop venue editor, guest parsing (CSV & Hinglish text via Amazon Bedrock), constraint-based seating solver, and an interactive read-only 3D walkthrough.

*Aasan (आसन) means seat, and sounds like aasaan (आसान), easy.*

## Features

- **2D Venue Editor (`Konva` / `react-konva`)**
  - Drag, drop, move, resize, rotate, duplicate, rename, and delete venue objects: round & rectangular tables (with attached square seat boxes and per-seat `Normal` / `Special` / `VIP` priorities), single chairs (row/column grid placement), stage, dance floor, buffet (`Veg` = green, `Non-veg` = red, `Both` = orange), bar, gate, open side (draught source), washroom, heater, speaker, parking, and customizable walkways/paths.
  - `0.5 m` grid snap, undo/redo, clear canvas, overlap highlighting, venue boundary clamping, JSON import/export, and `localStorage` persistence.
- **Guest Entry & Parsing**
  - Guest count setup modal (total count or Normal / Special / VIP breakdown).
  - CSV import and Hinglish text parsing powered by **Amazon Bedrock** (`src/lib/bedrock.ts`), with a planner confirmation screen so nothing reaches the solver unapproved.
- **Seating Rules & Solver**
  - **Hard rules:** table capacity, avoid pairs, wheelchair spot & clear route access, pinned seats.
  - **Soft preferences:** warmth for elders (near heaters, away from draughts/speakers), VIP/family near stage, household grouping, same side/age proximity, replan with minimal moves.
  - **Independent verifier:** rechecks every hard rule on generated plans.
- **Interactive 3D View (`Three.js` / WebGL)**
  - Enabled via `NEXT_PUBLIC_ENABLE_3D=true`.
  - Orbit, Top, and **Entrance (Walk)** modes built from the same venue JSON.
  - **Full Screen** mode with game-style mouse look (click inside viewport for Pointer Lock; `ESC` to exit).
  - Smooth `requestAnimationFrame` movement with **W/A/S/D** or Arrow keys, **Q** to turn, and **E** to **sit** at a nearby table/seat or **stand up**.
  - 3D dietary plaque on buffet counters (`Veg`, `Non-veg`, `Both`).

## Project Structure

```text
Aasan/
├── frontend/               # Next.js 16 + React 19 + TypeScript + Tailwind CSS app
│   └── src/
│       ├── app/            # App Router pages & styles
│       ├── components/     # 2D editor, modals, steps, UI primitives
│       │   └── three/      # 3D WebGL viewer & native scene modules
│       ├── engine/         # Seating rules, solver, verifier & tests
│       ├── lib/            # Venue utils, AWS config, Bedrock, DynamoDB
│       ├── store/          # Zustand event store
│       └── types/          # Shared TypeScript types
├── data/                   # Sample guest CSVs & edge cases
├── docs/                   # Additional documentation
├── reports/                # Test reports & UI parity audit artifacts
├── DESIGN.md               # Architecture, data model & visual tokens
├── PROJECT.md              # Scope, seating rules & demo plan
└── WORKFLOW.md             # End-to-end planner workflow
```

## Getting Started

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Configure environment variables

Create `frontend/.env` (or `frontend/.env.local`) with your AWS credentials and feature flags:

```env
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
BEDROCK_MODEL_ID=global.amazon.nova-2-lite-v1:0
DYNAMODB_TABLE_NAME=aasan-events
NEXT_PUBLIC_ENABLE_3D=true
```

> **Note:** Next.js loads `.env` / `.env.local` from inside `frontend/`. Never commit real AWS keys to git.

### 3. Run the development server

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build & Typecheck

```bash
cd frontend
npx tsc --noEmit
npm run build
```

## 3D Walkthrough Controls

| Control | Action |
|---|---|
| `Orbit` / `Top` / `Entrance` | Switch camera mode |
| `Full Screen` | Expand 3D view to fullscreen |
| Click inside fullscreen | Enable mouse look (Pointer Lock) |
| `W` `A` `S` `D` / Arrow keys | Walk smoothly |
| `Q` | Turn left |
| `E` | Sit at nearest table / Stand up |
| `ESC` | Exit fullscreen & release mouse |

## Documentation

- [PROJECT.md](./PROJECT.md) — Problem statement, scope, hard/soft rules, and timeline
- [DESIGN.md](./DESIGN.md) — Architecture diagram, venue JSON schema, solver design, and color tokens
- [WORKFLOW.md](./WORKFLOW.md) — Hinglish planner workflow and LLM vs. code boundaries
