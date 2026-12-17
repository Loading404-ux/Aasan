# Aasan: Shaadi Seating Solver

*Aasan (आसन) means seat, and sounds like aasaan (आसान), easy. Name and domain availability not checked.*

Status: proposal. Nothing is built or tested.

## 1. Problem
Seat 400 guests at a winter wedding. Keep grandparents out of the draught, leave space for wheelchairs, keep two uncles at separate tables, give a workable plan when everyone wants the warm tables, and adjust it when a family RSVPs late.

## 2. User
The person running the seating: a family member or a wedding planner. Guests do not use the app.

## 3. Scope

### Must ship by Sun 20 Dec
- **Phase 1, venue editor (2D):** drag, drop, move, rotate and delete tables, stage, dance floor, buffet, bar, gate, washroom, heater, open side (draught source), parking.
- **Phase 2, rules and solver:** seats per table, age groups, special categories, VIP family, wheelchair seats, avoid pairs, tie-breaks, replan after late RSVP.
- Guest entry by CSV or form. Hinglish text parsing with a confirm screen.

### Stretch, only after the above works end to end
- **Phase 3, 3D view:** read-only render of the same venue data, simple shapes, orbit camera, walkways, colour by category.

### Not building
Login, payments, vendor booking, invitations, parking allocation (parking is scenery), photoreal models, editing in 3D.

## 4. Seating rules

### Hard (never broken)
| Rule | Check |
|---|---|
| Capacity | Seated guests ≤ table seats |
| Avoid pair | The two named people or households never share a table |
| Wheelchair | Table has a free wheelchair position and a clear route from the gate and to the washroom |
| Locked seat | Planner's pinned assignments do not move |

### Soft (scored, weights editable)
| Rule | Preference |
|---|---|
| Elder / grandparent | Warm table: far from draught sources, near heaters, away from speakers |
| Avoid pair | As far apart as possible |
| VIP / close family | Near stage |
| Household | Same table; if too big, adjacent tables |
| Same side, same age group | Near each other |
| Children | Near parents, away from bar |
| Replan | Move as few households as possible |

Elder warmth gets the highest soft weight. If every warm table is full, the app says who missed out and why.

### Tie-break for equal priority
When two relatives have the same rank and want the same spot:
1. Medical or mobility need
2. Older age
3. Better fit for the venue (table size matches household, shorter walk)
4. Earlier RSVP
5. Stable ID, so the same input gives the same plan

The planner can override any result by pinning a seat. The app shows which step decided it.

## 5. Where the LLM is used
| Task | Owner |
|---|---|
| Turn Hinglish text into guest data | LLM |
| Ask about missing counts or ambiguous people | LLM |
| Approve parsed data | Planner |
| Assign tables, check rules | Code |
| Explain a placement | Template filled from solver facts |

Nothing from the LLM reaches the solver without planner approval. A household with an unknown count blocks solving.

## 6. Success tests
| Test | Pass condition |
|---|---|
| 400 guests, about 50 tables | 0 hard violations |
| Solve time | Under 30 s (target) |
| Late family of 6 | Valid replan; report households moved |
| Impossible input (too few seats) | Clear failure message with the shortfall |
| 20 messy Hinglish sentences | Publish the real number correct, including failures |
| Greedy vs greedy + swaps | Publish both scores |
| One real planner or relative | One session, record what confused them |

## 7. Timeline
| Day | Work | Exit gate |
|---|---|---|
| Thu 17 | Data model, solver as a plain Python script | 400 synthetic guests, 0 hard violations |
| Fri 18 | 2D editor, API, deploy | Deployed app produces a plan from CSV |
| Sat 19 | Text parsing, confirm screen, replan | Full flow works on the deployed URL |
| Sun 20 | Tests, video under 3 min, write-up | Submitted by 8 pm, not midnight |

3D starts only if Saturday's gate is met, capped at 4 hours.

Cut order: 3D, share link, text parsing polish, extra venue objects. Never cut: hard rules, warm-table scoring, wheelchair space, replan.

## 8. Demo script (under 3 min)
1. Problem: 400 guests, cold nani, two uncles (20 s)
2. Build the venue, mark the draughty gate and heaters (30 s)
3. Add guests in Hinglish, confirm (40 s)
4. Solve, show warmth heatmap and reasons (40 s)
5. Late family RSVPs, only the affected households move (35 s)
6. Architecture and test numbers (15 s)

## 9. Risks and open questions
- Do the judging rules require Step Functions? The problem card tags it. Check today.
- Heuristic search can fail to find a plan that exists. Say "no valid plan found", not "impossible", unless a counting check proves it.
- Warmth is an estimate from layout distance, not measured temperature.
- Guest data includes health needs. Use synthetic data in the demo; do not log raw text.
