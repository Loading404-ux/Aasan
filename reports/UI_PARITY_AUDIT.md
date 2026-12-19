# UI Parity Audit Report

- **Date**: 2026-12-19
- **Baseline commit**: `21cd539` (`Stage V1 completed`) — Note: tag `pre-3d-baseline` does not exist in this repository; `21cd539` is the commit immediately preceding `72d57aa` (`ui-updated`).
- **Current branch**: `main` (working tree includes post-`72d57aa` fixes for wall anchors, oriented clearances, performance, and HD sound).
- **Spec note**: `BUILD_PROMPTS.md` is not present in this repository. Spec comparisons below use the rule targets stated in your prompt.

---

## 1. Rules Parity Table

Comparison of `DEFAULT_RULE_PACK` in [rules.ts](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/engine/rules.ts#L9-L31), old UI (`21cd539:frontend/src/components/RulesStep.tsx`), and current UI ([RulesStep.tsx](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/components/RulesStep.tsx#L36-L57) backed by `DEFAULT_RULE_ROWS` in [useEventStore.ts](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/store/useEventStore.ts#L31-L48)).

| Rule ID (engine) | UI Row ID | Type | In Engine | In Old UI (`21cd539`) | In New UI (`RulesStep`) | Default Weight (Engine `rules.ts`) | Default Weight (UI `0–5`) | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `hard.capacity` | `hard_capacity` | hard | Yes (`rules.ts:11`) | Yes (`useEventStore.ts:32`) | Yes (`Elders and access`, `RulesStep.tsx:37`) | `true` (locked) | Fixed / locked ON | Kept (moved to tab) |
| `hard.avoidPair` | `hard_avoid` | hard | Yes (`rules.ts:12`) | Yes (`useEventStore.ts:33`) | Yes (`Families and groups`, `RulesStep.tsx:45`) | `true` (locked) | Fixed / locked ON | Kept (moved to tab) |
| `hard.wheelchair` | `hard_wheelchair` | hard | Yes (`rules.ts:13`) | Yes (`useEventStore.ts:34`) | Yes (`Elders and access`, `RulesStep.tsx:38`) | `true` (locked) | Fixed / locked ON | Kept (moved to tab) |
| `hard.lockedPin` | `hard_pin` | hard | Yes (`rules.ts:14`) | Yes (`useEventStore.ts:35`) | Yes (`Elders and access`, `RulesStep.tsx:39`) | `true` (locked) | Fixed / locked ON | Kept (moved to tab) |
| `soft.elderWarmth` | `soft_elder_warmth` | soft | Yes (`rules.ts:17`) | Yes | Yes (`Elders and access`, `RulesStep.tsx:40`) | `1.0` | `4` (scale mismatch vs `×3 = 3`) | Weight changed |
| `soft.avoidDistance` | `soft_avoid_dist` | soft | Yes (`rules.ts:18`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:46`) | `0.7` | `3` (vs `×3 = 2.1`) | Weight changed |
| `soft.vipStage` | `soft_vip_stage` | soft | Yes (`rules.ts:19`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:47`) | `0.6` | `3` (vs `×3 = 1.8`) | Weight changed |
| `soft.householdTogether` | `soft_hh_together` | soft | Yes (`rules.ts:20`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:48`) | `0.8` | `4` (vs `×3 = 2.4`) | Weight changed |
| `soft.sameSideAge` | `soft_same_side` | soft | Yes (`rules.ts:21`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:49`) | `1.0` | `3` (`×3 = 3.0`) | Kept |
| `soft.childrenFromBar` | `soft_children_bar` | soft | Yes (`rules.ts:22`) | Yes | Yes (`Venue and food`, `RulesStep.tsx:54`) | `0.5` | `3` (vs `×3 = 1.5`) | Weight changed |
| `soft.dietProximity` | `soft_diet_prox` | soft | Yes (`rules.ts:23`) | Yes | Yes (`Venue and food`, `RulesStep.tsx:55`) | `0.5` | `3` (vs `×3 = 1.5`) | Weight changed |
| `soft.jainFarNonveg` | `soft_jain_nonveg` | soft | Yes (`rules.ts:24`) | Yes | Yes (`Venue and food`, `RulesStep.tsx:56`) | `0.6` | `3` (vs `×3 = 1.8`) | Weight changed |
| `soft.speakerNoise` | `soft_speaker` | soft | Yes (`rules.ts:25`) | Yes | Yes (`Elders and access`, `RulesStep.tsx:41`) | `1.67` | `5` (`×3 = 5.01`) | Kept |
| `soft.speakerNoiseAll` | `soft_speaker_all` | soft | Yes (`rules.ts:26`) | Yes | Yes (`Elders and access`, `RulesStep.tsx:42`) | `0.33` | `1` (`×3 = 0.99`) | Kept |
| `soft.clusterCompactness` | `soft_compactness` | soft | Yes (`rules.ts:27`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:50`) | `0.67` | `2` (`×3 = 2.01`) | Kept |
| `soft.moveCost` | `soft_move_cost` | soft | Yes (`rules.ts:28`) | Yes | Yes (`Families and groups`, `RulesStep.tsx:51`) | `1.5` | `5` (vs `×3 = 4.5`) | Weight changed |

**Note**: `RulesStep.tsx` currently filters a hard-coded `rules.rows` list in the store using three hard-coded ID sets (`ELDERS_IDS`, `FAMILIES_IDS`, `VENUE_IDS`) rather than dynamically rendering directly from `DEFAULT_RULE_PACK`.

---

## 2. Settings and Controls Parity Table

| Area | Control / Readout | Old `file:line` (`21cd539`) | New `file:line` (`HEAD`) | Status |
| --- | --- | --- | --- | --- |
| Header | Tables count | `page.tsx:240` | `page.tsx:346` (`{stats.tables}t`) | Kept (abbreviated) |
| Header | Seats count | `page.tsx:241` | `page.tsx:346` (`{stats.seats}s`) | Kept (abbreviated) |
| Header | Guests count | `page.tsx:242` | `page.tsx:346` (`{guests.length}g`) | Kept (abbreviated) |
| Header | Wheelchair spots count (`WC`) | `page.tsx:243` (`{stats.wheelchair} WC`) | Not found in code | **Removed** |
| Header | Overlap / conflict badge | `page.tsx:244-253` | `page.tsx:349-361` | Kept |
| Header | Out-of-bounds badge | Not in old UI | `page.tsx:362-367` | Added |
| Header | Load demo button | `page.tsx:273` | `page.tsx:481` (icon + tooltip) | Kept (moved to icon) |
| Header | Load JSON | `page.tsx:320` | `page.tsx:517` (inside Actions menu) | Kept (moved to menu) |
| Header | Export JSON | `page.tsx:335` | `page.tsx:524` (inside Actions menu) | Kept (moved to menu) |
| Header | Clear venue | `page.tsx:312` | `page.tsx:546` (inside Actions menu) | Kept (moved to menu) |
| Header | Save to Cloud | `page.tsx:343` | `page.tsx:572` (icon + tooltip) | Kept (moved to icon) |
| Header | Undo / Redo | `page.tsx:294, 303` | `VenueCanvas.tsx:227, 247` + Actions menu `page.tsx:529, 537` | Kept (moved to toolbar + menu) |
| Header | Snap 0.5 m | `page.tsx:278-285` | `VenueCanvas.tsx:270-283` | Kept (moved to toolbar) |
| Venue | Venue width & depth | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:56-79` | Kept |
| Venue | Inspector: Position (X, Y, Rotation) | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:154-187` | Kept |
| Venue | Inspector: Facing (deg) | Not in old UI | `PropertiesPanel.tsx:194-209` | Added |
| Venue | Inspector: Attach to wall (Wall, From, Offset) | Not in old UI | `PropertiesPanel.tsx:212-320` | Added |
| Venue | Inspector: Size (Radius / Width, Depth) | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:324-366` | Kept |
| Venue | Inspector: Seats & Wheelchair spots | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:375-408` | Kept |
| Venue | Inspector: Warmth override | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:411-428` | Kept |
| Venue | Inspector: Pin / lock table | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:470-478` | Kept |
| Venue | Inspector: Buffet `serves` | `PropertiesPanel.tsx` | `PropertiesPanel.tsx:450-467` | Kept |
| Venue | Clearance overlay legend on canvas | Not in old UI | Not found in code | **Missing** |
| Venue | Gate label clipped on thin wall-anchored rect | N/A | `VenueCanvas.tsx:660-680` | **Bug** |
| Guests | Upload CSV & Download template | `GuestsStep.tsx` | `GuestsStep.tsx:301, 332` | Kept |
| Guests | Generate 400 synthetic guests | `GuestsStep.tsx` | `GuestsStep.tsx:322` | Kept |
| Guests | Load demo & Clear guests | `GuestsStep.tsx` | `GuestsStep.tsx:312, 388` | Kept |
| Guests | Capacity shortfall banner | `GuestsStep.tsx` | `GuestsStep.tsx:394-403` | Kept |
| Guests | Hinglish parser + confirm flow | `GuestsStep.tsx` | `GuestsStep.tsx:437+` | Kept |
| Tables | Guests input (prefilled from CSV) | `TablesStep.tsx` | `TablesStep.tsx:211-224` | Kept |
| Tables | Clearance editor (editable fields) | `TablesStep.tsx` | `TablesStep.tsx:321-368` | Kept |
| Tables | Layout style (`Tidy rows` / `Compact`) | `TablesStep.tsx` | `TablesStep.tsx:252-275` | Kept |
| Tables | What-if buttons | `TablesStep.tsx` | `TablesStep.tsx` (in shortfall Alert) | Kept |
| Tables | Out-of-bounds list | Not in old UI | `TablesStep.tsx` | Added |
| Tables | Apply disabled when no draft | `TablesStep.tsx` | `TablesStep.tsx:552` (`disabled={!draft}`) | Kept |
| Rules | Rule presets (`Seniors first`, `Balanced`, `Social`) | Not in old UI | `RulesStep.tsx:201-227` | Added |
| Rules | Hard rules locked ON | `RulesStep.tsx:106` | `RulesStep.tsx:130-135, 176` | Kept |
| Rules | Friend group zone dropdowns (all 6 zones) | `RulesStep.tsx:7-14` | `RulesStep.tsx:27-34, 315-332` | Kept |
| Rules | Buffet `serves` display | `RulesStep.tsx` | `RulesStep.tsx:351-364` | Kept |
| Rules | Inner `Continue to Plan` disabled when 0 guests | Not disabled | `RulesStep.tsx:228-235` (always enabled) | **Gap** |
| Plan | Colour-by modes (`Role`, `Side`, `Group`, `Warmth`, `Diet`) | `PlanStep.tsx` | `PlanStep.tsx` (`SlidingPill`) | Kept |
| Plan | Replan text box + result | `PlanStep.tsx` | `PlanStep.tsx:218-343, 462` | Kept |
| Plan | Explain button | `PlanStep.tsx` | `PlanStep.tsx:360-375` | Kept |
| Plan | Unmet preferences tab | `PlanStep.tsx` | `PlanStep.tsx:467` | Kept |
| Plan | Hard-rule verification badge | `PlanStep.tsx` | `PlanStep.tsx:205-206` | Kept |
| Plan | Solve time & scores | `PlanStep.tsx` | `PlanStep.tsx:498` | Kept |
| Footer | Bottom bar padding for dev badge | N/A | `page.tsx:786` (`px-4`) | **Gap** (needs right padding per request) |

---

## 3. Engine Rule Pack vs Spec (`Prompt A` targets)

| Spec Rule | Engine Status (`frontend/src/engine/rules.ts`) | Notes |
| --- | --- | --- |
| Same side (`3`) | Implemented (`sameSideAge: 1.0` → `3.0` at `×3`) | Present |
| Friend cohesion (`3`) | **Combined** with `sameSideAge` (no separate `friendCohesion` key) | Not separate in `DEFAULT_RULE_PACK` |
| Cluster compactness (`2`) | Implemented (`clusterCompactness: 0.67` → `2.01` at `×3`) | Present |
| Speaker noise for all (`1`) | Implemented (`speakerNoiseAll: 0.33` → `0.99` at `×3`) | Present |
| Children far from bar | Implemented (`childrenFromBar: 0.5`) | Present |
| Children far from DJ/speaker | **Not implemented as a dedicated rule** | Covered only generally by `speakerNoiseAll` |
| Diet rules | Implemented (`dietProximity: 0.5`, `jainFarNonveg: 0.6`) | Present |
| Hard avoid pairs | Implemented (`hard.avoidPair: true`) | Present |
| Children with an adult | **Not in `DEFAULT_RULE_PACK`** | Enforced implicitly only when splitting oversized households in `solver.ts`, not a configurable rule in `rules.ts` |

---

## 4. Planned Step 2 Fixes (Awaiting Your "go")
1. Restore `{stats.wheelchair} WC` in the header in [page.tsx](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/app/page.tsx).
2. Drive [RulesStep.tsx](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/components/RulesStep.tsx) directly from `DEFAULT_RULE_PACK` (imported from `@/engine/rules`), map every rule id to exactly one tab, show plain-language names, tooltips, type badges, weight sliders `0–5`, and locked hard switches, and align UI default display weights (`Math.round(packWeight * 3)`).
3. Disable the inner `Continue to Plan` button in `RulesStep.tsx` when `guests.length === 0` with a tooltip explaining why, and add right padding (`pr-16`) to the floating bottom bar in `page.tsx`.
4. Add a compact clearance overlay legend to [VenueCanvas.tsx](file:///home/swyra/Desktop/Projects/Aasan/frontend/src/components/VenueCanvas.tsx) and offset wall-anchored gate labels inward so `G1` is never clipped by the wall.
5. Add Playwright guard test `frontend/tests-e2e/ui-parity.spec.ts`.
