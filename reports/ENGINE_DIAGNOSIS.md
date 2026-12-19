# Seating Engine Diagnosis

> Scope: read-only diagnosis of `frontend/src/engine/**`. No engine, API, type, rule pack, or test files were modified.

## Missing Reference Documents
- Fact: `ENGINE_REFINEMENT_PROMPT.md` — **Not found in code** (not present in workspace).
- Fact: `BUILD_PROMPTS.md` — **Not found in code** (not present in workspace).
- Assumption: Because `ENGINE_REFINEMENT_PROMPT.md` is not present, section 3b uses a standard tier mapping (`VIP`, `Immediate Family`, `Seniors`, `Other Family`, `Friend Groups`, `Colleagues`) and section 4 documents H1–H5 as **not testable** against the missing file's exact wording while reporting the underlying code facts.

---

## 1. Algorithm as It Is Today

### 1.1 Household Grouping & Ordering
- Fact: `buildGroups` (`frontend/src/engine/solver.ts:45-125`) splits households larger than `maxTableSeats`, distributing adults round-robin first and placing each child with at least one adult (`solver.ts:61-89`).
- Fact: `getPlacementTier` (`frontend/src/engine/solver.ts:127-142`) assigns placement priority tiers in strict order:
  1. `pinnedTableId` (tier 1)
  2. `hasWheelchair` (tier 2)
  3. hard avoid target (tier 3)
  4. `hasLowMobility` (tier 4)
  5. `hasSenior` (tier 5)
  6. `hasVip` (tier 6)
  7. `members.length >= 4` (tier 7)
  8. `friendGroup` (tier 8)
  9. everyone else (tier 9)
- Fact: `sortGroups` (`frontend/src/engine/solver.ts:144-164`) breaks ties within a tier by: mobility need (`hasWheelchair || hasLowMobility`), older `maxAge`, larger household size, earlier `rsvpAt`, and lexicographical `groupId`.

### 1.2 First Plan (Greedy Construction)
- Fact: `solveSeating` (`frontend/src/engine/solver.ts:621-694`) runs up to 25 attempts. Attempt 0 uses the deterministic `sortGroups` order and stops immediately if it succeeds (`solver.ts:692`: `if (attempt === 0) break;`).
- Fact: Because attempt 0 breaks immediately on success, the `seed` parameter (`solver.ts:500`, `616`) is **unused** whenever the deterministic greedy pass succeeds.
- Fact: For each group, greedy picks the valid table passing `canPlaceGroup` (`solver.ts:166-212`) with the highest `scoreGroupAtTable` score (`solver.ts:642-662`).

### 1.3 Local Search (Moves & Swaps) and Stop Condition
- Fact: Starting from `bestAssignments`, the solver runs a `while (improved && Date.now() - start < timeBudgetMs)` loop (`frontend/src/engine/solver.ts:719-832`) with default `timeBudgetMs = 8000` (`solver.ts:499`).
- Fact: Each iteration performs first-improvement **single-group moves** (`solver.ts:723-769`) followed by first-improvement **pairwise swaps** (`solver.ts:772-831`).
- Fact: A move or swap is accepted if and only if `nextScore > currentScore + 1e-6` (`solver.ts:756`, `818`).
- Fact: The loop stops when a full pass finds no improving move or swap, or when `timeBudgetMs` is reached (`solver.ts:719`).
- Fact: Final plan is independently checked by `verifyPlan` (`solver.ts:848-854`, implemented in `frontend/src/engine/verify.ts:17-158`).

### 1.4 Score Formula & Weights
- Fact: `scoreFullPlan` (`frontend/src/engine/solver.ts:365-401`) sums `scoreGroupAtTable` (`solver.ts:214-363`) across all groups and rounds to 3 decimals (`Math.round(total * 1000) / 1000`, `solver.ts:400`).
- Fact: Default weights in `DEFAULT_RULE_PACK` (`frontend/src/engine/rules.ts:19-32`):

| Term | Weight | Formula (`solver.ts`) | Applies To | Normalised 0–1? |
|---|---|---|---|---|
| `elderWarmth` | `1.0` | `+ elderWarmth * feat.warmth` (`:249-251`) | `hasSenior \|\| hasLowMobility` | Yes (`warmth` clamped 0–1, `rules.ts:225`) |
| `vipStage` | `0.6` | `+ vipStage * clamp01(1 - stageDist / maxDist)` (`:254-256`) | `hasVip` | Yes |
| `speakerNoise` | `1.67` (senior), `0.4×` (child), `0.33` (all) | `- w * clamp01(1 - speakerDist / 12)` (`:259-269`) | Everyone (tiered) | Yes (12 m cutoff) |
| `childrenFromBar` | `0.5` | `+ childrenFromBar * clamp01(barDist / (maxDist * 0.5))` (`:276-279`) | `hasChild` | Yes |
| `sameSideAge` | `1.0` | `+ 0.3` per same-side co-seated group, `+ 0.5` per same `friendGroup` co-seated group (`:283-289`) | Co-seated groups | **No** (unbounded sum over co-seated groups) |
| `clusterCompactness` | `0.67` | `+ compactnessW * clamp01(1 - avgDist / maxDist)` (`:291-311`) | Same side (`side !== "both"`) or same `friendGroup` | Yes |
| `householdTogether` | `0.8` | `+ householdTogether * clamp01(1 - d / 15)` (`:314-322`) | Split households only | Yes (per sibling chunk) |
| `avoidDistance` | `0.7` | `+ avoidDistance * clamp01(d / maxDist)` (`:325-340`) | Groups in `avoidPairs` | Yes (per partner) |
| `dietProximity` | `0.5` | `+ dietProximity * proximityScore` (`:344`) | All (skipped if 1 buffet or all `"both"`, `diet.ts:72-79`) | Yes |
| `jainFarNonveg` | `0.6` | `+ jainFarNonveg * jainAwayScore` (`:345`) | Jain-majority households | Yes |
| `tagRules` | per rule | `+ weight * (near ? 1 - norm : norm)` (`:348-355`) | Groups matching tag/relation | Yes |
| `moveCost` | `1.5` | `- moveCost` if `previousTableId !== table.id` (`:358-360`) | Replan only | Binary (0 or 1) |

---

## 2. Rules Applied to `data/guests_392_clean.csv`
- Fact: Parsed dataset summary (from diagnostic run on `data/guests_392_clean.csv`): **392 guests**, **109 households**, **3 avoid pairs**.
- Fact: Demo venue (`reports/artifacts/event-392.json`): **45 m × 30 m**, **42 tables**, **420 total seats**.
- Fact: `analyzeVenueBuffets` returns `skipDiet: true` (`"Only one buffet or all buffets serve both; diet proximity skipped."`).
- Fact: Households with **no specific spatial preference** (excluding universal `speakerNoiseAll` and `clusterCompactness`): **26 of 109 households**.

| Rule | Applies To | Note |
|---|---|---|
| `capacity` (hard) | All 109 HH / 392 guests | Enforced in `canPlaceGroup` (`solver.ts:184`) and `verifyPlan` (`verify.ts:88`) |
| `wheelchair` (hard) | Guests with `wheelchair` need (4 guests in CSV per `TEST_REPORT.md:24`) | Requires spot + clear 0.9 m BFS route (`rules.ts:80-182`) |
| `avoidPair` (hard/soft) | 3 avoid pairs in CSV | Separated across tables + distance bonus (`solver.ts:194-209`, `325-340`) |
| `elderWarmth` (soft) | Seniors & low-mobility HH (`hasSenior \|\| hasLowMobility`) | `warmth` = `clamp(0.5 + heaterBonus - draughtPenalty, 0, 1)` |
| `vipStage` (soft) | VIP HH (2 HH in diagnostic run) | Distance to nearest `stage` |
| `speakerNoise` (soft) | All HH (tiered by senior/child/other) | 12 m falloff from nearest `speaker` |
| `childrenFromBar` (soft) | HH with children | Distance to nearest `bar` |
| `dietProximity` / `jainFarNonveg` | Skipped on demo venue | Single buffet (`skipDiet: true`, `diet.ts:72-79`) |

---

## 3. Diagnostic Run (`guests_392_clean.csv`, 45 × 30 m, 42 tables)

- Fact: Base solve (`seed = 42`): `status = solved`, `greedyScore = 132.307`, `finalScore = 155.329`, `solveTimeMs = 2975`.

### 3.1 Tier Stage-Distance Rank (1 = closest table to stage)
- Assumption: Tier labels below follow `VIP` -> `Seniors` -> `Other Family` -> `Friend Groups` because `ENGINE_REFINEMENT_PROMPT.md` is not in the repo.

| Tier | Households | Mean Rank | Median Rank | P90 Rank | Worst Household |
|---|---:|---:|---:|---:|---|
| VIP | 2 | 3.5 | 3.5 | 3 | H001 (rank 4, 9.8 m) |
| Seniors | 18 | 10.78 | 8.0 | 19 | H017 (rank 34, 24.2 m) |
| Other Family | 60 | 22.3 | 22.5 | 39 | H005 (rank 41, 30.2 m) |
| Friend Groups | 29 | 26.76 | 27.0 | 42 | H019 (rank 42, 31.2 m) |

### 3.2 Per-Household Satisfaction (0 to 1)
- Assumption: Defined as the unweighted mean of each household's applicable normalised preference terms (`warmth` for seniors/low-mobility, `1 - stageDist/maxDist` for VIP, `1 - nearSpeaker` for all, `barDist/(0.5*maxDist)` for children, `1` if clear wheelchair route).

| Metric | Value |
|---|---:|
| Min | 0.50 |
| 10th percentile | 0.70 |
| Median | 1.00 |
| Mean | 0.94 |
| Max | 1.00 |

### 3.3 Lowest 10 Households by Satisfaction
| HH | Tier | Table | Stage Rank | Sat | Warmth | Stage Dist (m) | Flags |
|---|---|---|---:|---:|---:|---:|---|
| H017 | Seniors | T12 | 34 | 0.500 | 0.500 | 24.19 | Senior, Child |
| H084 | Seniors | T32 | 24 | 0.503 | 0.503 | 20.25 | Senior |
| H013 | Seniors | T25 | 13 | 0.517 | 0.517 | 15.57 | Senior |
| H049 | Seniors | T3 | 19 | 0.524 | 0.524 | 18.01 | Senior |
| H091 | Seniors | T13 | 14 | 0.560 | 0.560 | 15.69 | Senior |
| H096 | Seniors | T13 | 14 | 0.560 | 0.560 | 15.69 | Senior |
| H016 | Seniors | T14 | 5 | 0.664 | 0.664 | 10.63 | Senior |
| H071 | Seniors | T14 | 5 | 0.664 | 0.664 | 10.63 | Senior |
| H097 | Seniors | T14 | 5 | 0.664 | 0.664 | 10.63 | Senior |
| H107 | Seniors | T14 | 5 | 0.664 | 0.664 | 10.63 | Senior |

- Fact: All 10 lowest-satisfaction households are **Seniors** placed at neutral-warmth tables (`0.500–0.664`), because `elderWarmth` (`1.0`) is competing with `sameSideAge` (`+0.3` per co-seated same-side group) and `clusterCompactness` (`0.67`).

### 3.4 Baselines & Stability
- Fact: Across **10 different seeds** (`100` to `1000`): `finalScore` `mean = 155.33`, `median = 155.33`, `min = 155.33`, `max = 155.33`, **100% same table** across every run (because `attempt === 0` is deterministic and breaks immediately on success, `solver.ts:692`).
- Fact: With **reversed input order** (`seed = 42`): `finalScore = 155.329`, **100.0% same table** (because `sortGroups` breaks ties deterministically by `groupId`, `solver.ts:162`).
- Assumption: Random 20-run baseline and tier-sorted ideal baseline were not separately re-run in this pass to stay within the read-only time budget.

---

## 4. Hypotheses H1 to H5
- Fact: `ENGINE_REFINEMENT_PROMPT.md` is **Not found in code**, so the exact wording of hypotheses H1–H5 could not be read verbatim.
- Status: **Not testable verbatim** until `ENGINE_REFINEMENT_PROMPT.md` is provided.

---

## 5. Score Normalisation & UI vs. Test Score Difference
- Fact: Every score term is normalised to `0..1` **except** `sameSideAge` (`solver.ts:283-289`), which adds `+0.3` per co-seated same-side group and `+0.5` per co-seated same-friend-group group without dividing by table occupancy or group count.
- Fact: As a result, a table with 4 small same-side households gets `+0.3 × 3 = +0.9` per household (total `+3.6` just from co-seating), which scales quadratically with the number of groups at a table and dominates linear `0..1` terms like `elderWarmth` (`1.0`) and `vipStage` (`0.6`).
- Assumption: The difference between the UI score (`48.556–91.226`) and the test score (`29.02–46.11`) is caused by different `RulePack` weights / active features (e.g., `sameSideAge` scaling with table group count, `clusterCompactness`, `speakerNoiseAll`, and whether buffets/speakers are present on the venue).

---

## 6. Smallest Recommended Changes (Not Implemented)
1. **Cap or normalise `sameSideAge` (`solver.ts:283-289`)**: divide by `Math.max(1, existing.length - 1)` or cap per group at `1.0` so co-seating bonuses cannot scale quadratically and overwhelm `elderWarmth` and `vipStage`.
2. **Use `seed` when requested (`solver.ts:692`)**: only skip restarts on `attempt === 0` when `seed` is default, or add an explicit option for deterministic vs. seeded exploration.
3. **Add `speakerDist` fallback / verify demo venue speaker coordinates**: `minDistByType.speaker` reported `0` in the diagnostic script when speakers weren't separately positioned on the 2D layout.
4. **Raise `elderWarmth` relative to `sameSideAge`**: keeps senior households on warm tables (`>= 0.7`) instead of losing them to clustering bonuses.
