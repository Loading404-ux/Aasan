# Aasan: Design

Proposal. Nothing is built or tested.

## 1. Architecture
```mermaid
flowchart LR
  UI[Next.js on Amplify] --> API[API Gateway]
  API --> P[Lambda: parse] --> B[Bedrock]
  API --> E[Lambda: events] --> DB[(DynamoDB)]
  API --> SF[Step Functions]
  SF --> V[Validate] --> S[Solve] --> C[Verify hard rules] --> W[Save plan]
  W --> DB
```
- Parse is one structured model call. No agent framework.
- Model ID is config. Check which models your AWS account can call in your region before Friday.
- Verify is separate code from the solver, so a solver bug cannot approve itself.
- The UI starts a solve, gets an execution ID and polls for the result.

## 2. Data model
One venue JSON drives both 2D and 3D. Units are metres.

```json
{
  "venue": {
    "width": 40, "depth": 30,
    "objects": [
      {"id": "T1", "type": "table", "x": 8, "y": 6, "r": 0.9, "seats": 10, "wheelchairSpots": 1},
      {"id": "G1", "type": "gate", "x": 0, "y": 15, "w": 3, "d": 0.3, "draught": true},
      {"id": "H1", "type": "heater", "x": 10, "y": 8},
      {"id": "S1", "type": "stage", "x": 20, "y": 0, "w": 8, "d": 4}
    ]
  },
  "households": [
    {"id": "h1", "label": "Nani + behen", "side": "bride", "rsvpAt": "2026-12-10T10:00:00+05:30",
     "members": [
       {"id": "g1", "ageGroup": "senior", "needs": ["low_mobility"], "priority": 1},
       {"id": "g2", "ageGroup": "senior", "needs": [], "priority": 1}
     ]}
  ],
  "avoid": [["g14", "g22"]],
  "pins": []
}
```
Object types: table, stage, dance_floor, buffet, bar, gate, open_side, washroom, heater, speaker, parking. A wheelchair user takes one wheelchair spot and one seat of capacity.

Age groups: child, adult, senior. Special categories are tags on a member, each mapped to a weight.

## 3. Solver (Python)
1. **Pre-check:** total seats, total wheelchair spots, household counts known. Fail early with numbers.
2. **Group:** keep households whole; split only those larger than a table, keeping dependants with a caregiver.
3. **Order:** pins, then wheelchair users, avoid pairs, high priority, large households, everyone else.
4. **Greedy:** give each group the best-scoring table that passes all hard rules. If stuck, restart with a new seeded order.
5. **Improve:** move or swap groups, accept only valid and better plans, stop at a time limit or no gain.
6. **Verify:** recheck every hard rule.

Use a fixed seed and an iteration limit so runs are repeatable.

**Warmth score per table**, 0 to 1:
`warmth = clamp(0.5 + heater_bonus - draught_penalty, 0, 1)`, where both terms fall off with distance. Planner can override a table as warm or cold.

**Score (higher is better):**
`sum(priority × warmth) + family_together + stage_closeness + avoid_distance - speaker_noise - households_moved × move_cost`

Normalise each term to 0–1 before weighting, or one term will swamp the others.

**Replan:** start from the current plan, place only new or changed groups, then allow limited moves with a high move cost. Show old table, new table and reason.

## 4. API
| Route | Purpose |
|---|---|
| `POST /events` | Create event |
| `PUT /events/{id}/venue` | Save layout |
| `POST /events/{id}/parse` | Text to draft guest JSON |
| `PUT /events/{id}/guests` | Save approved guests |
| `POST /events/{id}/solve` | Start plan or replan |
| `GET /events/{id}/plans/{planId}` | Status and result |

Store a `version` on each event and reject stale writes. With no login, use unguessable event IDs, and treat anyone holding the link as having access.

## 5. Screens
1. **Venue:** left palette, centre canvas with grid and snap, right properties panel.
2. **Guests:** table plus text box. Unconfirmed or unknown fields highlighted.
3. **Plan:** map with seats filled, warmth heatmap toggle, table list with reasons, violations and unmet preferences.
4. **Changes:** before and after.
5. **3D (stretch).**

## 6. Visual direction
A winter wedding floor plan at night, readable first.

| Token | Value | Use |
|---|---|---|
| Ink | `#1E1B2E` | Text, outlines |
| Ivory | `#FBF7EF` | Canvas |
| Marigold | `#E8A317` | Warm zones, primary action |
| Rani | `#B0185A` | VIP and family |
| Peacock | `#0F6E73` | Selection, links |
| Frost | `#7BA7C7` | Draught zones |

Never use colour alone: add an icon or label for wheelchair, VIP and senior. One clean sans font with Devanagari support, such as Noto Sans.

## 7. Phase 3: 3D
- react-three-fiber on the same venue JSON. No separate 3D data.
- Boxes and cylinders only: stage as raised block, tables as cylinders, buffet and bar as counters.
- Orbit, zoom, top view. Colour by category. Click a table to see guests.
- Reuse one geometry for chairs (instancing), since there are 400+.

**Walking space** is calculated in 2D, then drawn in 3D: inflate each object by half the required aisle width on a grid, then check a path exists from the gate to every wheelchair table and on to the washroom. Defaults (design assumption, editable, not a legal standard): main aisle 1.5 m, other routes 0.9 m, plus room for pulled-out chairs.

## 8. Tests
- Unit test each hard rule.
- 100 random seeded guest lists: verifier finds 0 violations in every returned plan.
- Edge cases: household larger than a table, too few wheelchair spots, two avoid people in one household, blocked route.
- Replan: unchanged input moves nobody.
