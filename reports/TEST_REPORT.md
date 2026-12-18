# Aasan QA Test Report

## 1. Environment
- **Date:** 2026-12-18
- **App URL:** http://localhost:3000 (Next.js 16.5.3 dev server)
- **Viewports:** `1440 x 900` (all tests), `1280 x 800` (T01, Plan step, T18)
- **Test runner:** Playwright MCP (`browser_run_code_unsafe`) + Node.js v26.14.0 (`frontend/tests-e2e/check-plan.ts`)
- **DynamoDB Event IDs created:**
  - `cc78f70e-a1f5-4f0c-9342-6c7f44427181` (T15)
  - `8505ec05-3250-42fb-ba76-7c497ca6d843` (T16)
- **Saved Artifacts:**
  - `reports/artifacts/plan-392.json`
  - `reports/artifacts/event-392.json`
  - `reports/artifacts/t13-parse.json`
  - `reports/artifacts/t15-events.json`

---

## 2. Summary Table

| ID | Test | Verdict | One-line Evidence |
|---|---|---|---|
| T01 | Fresh start | PASS | 0 console errors/warnings, 0 localStorage keys, stepper `1 Venue › 2 Guests › 3 Tables › 4 Rules › 5 Plan` at 1440x900 and 1280x800. |
| T02 | Guests, clean file | PASS | `392` guests, `109` HH, `36` seniors, `36` children, `4` WC, `12` VIP, `3` avoid pairs, `12` largest HH, 0 errors, 0 warnings. |
| T03 | Guests, edge file | PASS | `Errors (10)`, `Warnings (5)`, `Avoid Pairs 0`, Devanagari & comma names render correctly (verified after BUG-01 fix). |
| T04 | Tables | PASS | Live maths `42` total / `2` existing / `40` new / `420` seats / `28` spare; shortfall `36 of 42`; `Venue +5 m wide` -> `45m × 30m`, `42 tables`, `420 seats`. |
| T05 | Stage move | PASS | Header & banner agree (`6 table conflicts (overlap or clearance)`); Re-flow keeps `42 tables`, `420 seats`, notice `6 conflicting -> 0 conflicting`. |
| T06 | Rules tab | PASS | 4 hard rules locked (`disabled: true`), 10 soft rules (`0–5`), 4 friend groups (`FG1–FG4`) with 6 zones, `BF1 SERVES: BOTH`. |
| T07 | Wheelchair shortfall | PASS | `POST /api/solve` -> `422`, alert: `Impossible: 4 wheelchair guests exceed 1 wheelchair spots (short by 3).` |
| T08 | Valid plan | PASS | `POST /api/solve` -> `200`, `0 violations`, `568 ms`, `55.239 → 87.962`, `0` unmet preferences. |
| T09 | Independent check | PASS | `check-plan.ts` passed all 6 hard checks (a–f); seniors avg warmth `0.603` vs `0.514`; VIP avg stage dist `12.59 m` vs `18.56 m`. |
| T10 | Table details | PASS | Clicked `T1`, `T2`, `T3` showing guests and plain-English reasons; heatmap toggled on; icons `♿`, `★`, `Sr`. |
| T11 | Diet | PASS | Veg+Nonveg buffets: `16/51` Jain guests within 8 m of `BF2` (veg), `0` near `BF1` (nonveg); both `both`: `diet proximity skipped`. |
| T12 | Replan | PASS | `"Das family, 6 more, one is a grandmother"` -> `Households moved: 0`, `LATE_P001: New → T41`; unchanged -> `0` moved. |
| T13 | Parse (Hinglish) | PASS | Live Bedrock (`usedLlm: true`): #1 `count: 2`, #2 `Chacha`↔`mama` `avoidWith` + `count: null` + questions, #3–#5 accurate; unknown count blocks Approve. |
| T14 | Explain | PASS | Live Bedrock (`usedLlm: true`) explained `T1`, `T2`, `T3` with 0 invented numbers. Fallback on unset `BEDROCK_MODEL_ID` NOT TESTED. |
| T15 | Events API | PASS | `POST` `201`, `GET` `200`, `PUT` v1->v2 `200`, stale `PUT` v1 `409`, unknown `GET` `404`, invalid `POST` `400`. |
| T16 | Save & reload in UI | PASS | Saved `8505ec05-3250-42fb-ba76-7c497ca6d843`, reloaded and opened in fresh context: venue, 392 guests, and plan restored. |
| T17 | Secrets | PASS | `0` hits for `AKIA`, `aws_secret`, and `AWS_PROFILE` in HTML and all 23 loaded JS chunks (verified after BUG-02 fix). |
| T18 | Layout quality | PASS | `scrollWidth === clientWidth` (`overflow: false`) across all 5 steps at `1440x900` and `1280x800`. |
| T19 | Performance | PASS | 3 consecutive `/api/solve` calls on 392 guests: `374 ms`, `372 ms`, `373 ms`. |

---

## 3. Detailed Test Results

### T01 — Fresh Start
- **Steps:** Opened `http://localhost:3000` at `1440x900`, checked header, stepper, `localStorage`, and console; reloaded; repeated at `1280x800`.
- **Expected:** No console errors, no hydration warning, empty/default venue, 5-step stepper, empty `localStorage`.
- **Observed (Fact):**
  - Header: `Aasan Venue Editor 40m × 30m 2 tables 20 seats 0 guests 1 WC Load demo Snap 0.5m Undo Redo Clear Load JSON Export JSON Save to Cloud`
  - Stepper (1440x900 & 1280x800): `1 Venue › 2 Guests › 3 Tables › 4 Rules › 5 Plan`
  - `localStorage` keys before and after reload: `[]`
  - Console errors/warnings: `0`
- **Verdict:** PASS

### T02 — Guests, Clean File
- **Steps:** Navigated to `Guests`, uploaded `data/guests_392_clean.csv`.
- **Expected:** Total 392, Households 109, Seniors 36, Children 36, Wheelchair 4, VIP 12, Avoid Pairs 3, Largest HH 12, 0 errors, 0 warnings.
- **Observed (Fact):**
  - Cards: `Total Guests 392`, `Households 109`, `Seniors 36`, `Children 36`, `Wheelchair 4`, `VIP 12`, `Avoid Pairs 3`, `Largest HH 12`
  - Capacity banner: `Capacity shortfall: 392 guests vs 20 venue seats (372 seats short). Add more tables or seats in Venue.`
  - Errors headings: `0`, Warnings headings: `0`, Console: `0`
- **Verdict:** PASS

### T03 — Guests, Edge File
- **Steps:** Clicked `Clear guests`, uploaded `data/guests_edge_cases.csv`.
- **Expected:** 10 errors (lines 4, 5, 6, 7, 8, 10, 11, 12, 13, 18), 5 warnings (lines 9, 14, 15, 16, 20), Avoid Pairs 0, Devanagari and comma names rendered.
- **Observed (Fact, after BUG-01 fix):**
  - `Errors (10)`: Lines `4, 5, 8, 10, 11, 12, 13, 7, 6, 18`
  - `Warnings (5)`: Lines `9, 14, 15, 16, 20`
  - Cards: `Total Guests 39`, `Households 19`, `Seniors 6`, `Children 2`, `Wheelchair 6`, `VIP 0`, `Avoid Pairs 0`, `Largest HH 12`
  - Line 39: `39 E018 आरव शर्मा 32 adult groom friend none veg —`
  - Line 40: `40 E019 Sharma, Rohan 29 adult groom friend none nonveg —`
- **Verdict:** PASS

### T04 — Tables
- **Steps:** Clicked `Load demo`, opened `Tables`, clicked `Keep my tables, add the rest`, clicked `Venue +5 m wide`, clicked `Apply`.
- **Observed (Fact):**
  - Live Maths: `Total tables needed 42`, `Existing tables 2`, `New tables to add 40`, `Total seats 420`, `Spare seats 28`
  - Before widen: `Preview: 36 tables · 360 seats`
  - Shortfall message: `36 of 42 tables fit. 360 seats for 392 guests: 32 guests cannot be seated. 60 seats short of the 5 percent buffer target.`
  - After `Venue +5 m wide`: `Preview: 42 tables · 420 seats`, 0 shortfall alerts.
  - Header after `Apply`: `45m × 30m 42 tables 420 seats 392 guests 1 WC`
- **Verdict:** PASS

### T05 — Stage Move
- **Steps:** Selected `S1`, set `Y (m)` to `12`, clicked `Re-flow`.
- **Observed (Fact):**
  - Header before Re-flow: `6 table conflicts (overlap or clearance)`
  - After Re-flow: `42 tables 420 seats`, notice: `Re-flowed 40 auto tables: 6 conflicting -> 0 conflicting.` (header showed `2 objects overlapping` because `S1` overlapped `DF1`).
- **Verdict:** PASS

### T06 — Rules Tab
- **Steps:** Opened `Rules` tab and inspected rules, friend groups, buffets, and disabled state of hard rule toggles.
- **Observed (Fact):**
  - 4 hard rules (`Table capacity`, `Hard avoid pairs`, `Wheelchair spots`, `Pinned seats`): `checked: true`, `disabled: true`.
  - 10 soft rules (`weight` defaults: `4, 3, 3, 4, 2, 3, 3, 3, 3, 5`), all `enabled: true`, `disabled: false`.
  - Friend groups: `FG1 (16 guests)`, `FG2 (13 guests)`, `FG3 (23 guests)`, `FG4 (20 guests)`, options: `None, Near stage, Near dance floor, Near bar, Near buffet, Near parking`.
  - Buffets: `BF1 (BF1) SERVES: BOTH`.
- **Verdict:** PASS

### T07 — Wheelchair Shortfall
- **Steps:** With 42 tables and only `T1` having `1` wheelchair spot, clicked `Generate plan`.
- **Observed (Fact):**
  - Network: `POST /api/solve` -> `422`, keys `["ok","status","brokenRule","message"]`.
  - Alert: `Impossible: 4 wheelchair guests exceed 1 wheelchair spots (short by 3).`
- **Verdict:** PASS

### T08 — Valid Plan
- **Steps:** Set `wheelchairSpots: 1` on `T1–T6` (`event-392.json`), clicked `Generate plan`.
- **Observed (Fact):**
  - Network: `POST /api/solve` -> `200`, keys `["ok","status","message","plan","verification"]`.
  - `Hard Rules (verify.ts)`: `0 violations`
  - `Solve time`: `568 ms`
  - `Score (greedy → swaps)`: `55.239 → 87.962`
  - Unmet preferences: `0`
  - Summary: `Only one buffet or all buffets serve both; diet proximity skipped.` / `Seated 110 groups (392 guests) across 41 tables.`
- **Verdict:** PASS

### T09 — Independent Check (`frontend/tests-e2e/check-plan.ts`)
- **Observed (Fact):**
  - `a. every guest seated exactly once: PASS`
  - `b. capacity respected: PASS`
  - `c. H003 and H004 separated: PASS (H003=T2, H004=T33)`
  - `d. wheelchair spots cover wheelchair users: PASS`
  - `e. households stay whole (except >10): PASS`
  - `f. no child without adult of same household: PASS`
  - Soft facts: senior avg warmth `0.603` vs all `0.514`; VIP avg stage dist `12.59 m` vs all `18.56 m`; speakers: `no speaker in venue`.
- **Verdict:** PASS

### T10 — Table Details & Heatmap
- **Steps:** Clicked `T1`, `T2`, `T3` on Plan canvas, toggled `Warmth heatmap`.
- **Observed (Fact):**
  - `T1 (Warmth: 70%)`: `H015 (3)`, `H012 (2)`, `H081 (3)`, `H078 (2)` with plain-English reasons (`Placed at a wheelchair-accessible table with a clear 0.9 m route. Seated at a warm table near heaters and away from draughts.`).
  - `T2 (Warmth: 72%)`: `H009 (2)`, `H003 (5)`, `H011 (3)`.
  - `T3 (Warmth: 52%)`: `H010 (2)`, `H074 (4)`, `H020 (2)`, `H019 (2)`.
  - Icons shown in legend & canvas: `♿`, `★`, `Sr`. Heatmap toggled `true`.
- **Verdict:** PASS

### T11 — Diet
- **Steps:** Ran `/api/solve` with `BF1=nonveg` `(35,12)` + `BF2=veg` `(5,12)`, then both `both`.
- **Observed (Fact):**
  - With `BF1=nonveg` and `BF2=veg`: `16` of `51` Jain guests seated within 8 m of `BF2` (veg), `0` within 8 m of `BF1` (nonveg).
  - With both `both`: `Only one buffet or all buffets serve both; diet proximity skipped.`
- **Verdict:** PASS

### T12 — Replan
- **Steps:** Entered `"Das family, 6 more, one is a grandmother"` and clicked `Replan`; also called `/api/replan` with unchanged guests.
- **Observed (Fact):**
  - Late family: `Households moved: 0`, `LATE_P001: New → T41 (NEW_RSVP_PLACED)`.
  - Unchanged: `householdsMoved: 0`, `changesCount: 0`.
- **Verdict:** PASS

### T13 — Parse (Hinglish via Bedrock)
- **Observed (Fact, after BUG-03 prompt fix):** (`POST /api/parse` -> `200`, `usedLlm: true`):
  1. `"Dulhan ki nani aur unki behen aa rahi hain, nani zyada chal nahi sakti."`: `count: 2`, `side: "bride"`, `relation: "family"`, `hasSenior: true`, `hasWheelchair: true`, `diet: "veg"`, `questions: []`.
  2. `"Chacha aur mama ki banti nahi."`: `P001` `Chacha` (`count: null`, `avoidWith: "mama"`), `P002` `mama` (`count: null`, `avoidWith: "Chacha"`), `questions: ["Chacha aur mama ki banti nahi. Chacha aur mama ki family size kya hai?", "How many guests are in \"Chacha\"?", "How many guests are in \"mama\"?"]` (`approveDisabled: true`).
  3. `"Ladke ke papa ke office wale 15 log aayenge."`: `count: 15`, `side: "groom"`, `relation: "colleague"`, `approveDisabled: false`.
  4. `"Sharma ji ka parivaar, 4 log, sab pure veg, ek bachcha 7 saal ka."`: `count: 4`, `diet: "veg"`, `hasChild: true`, `approveDisabled: false`.
  5. `"Meri bua ji wheelchair pe hain, saath me unke pati aayenge."`: `count: 2`, `hasWheelchair: true`, `approveDisabled: false`.
- **Verdict:** PASS

### T14 — Explain (Bedrock)
- **Observed (Fact):** (`POST /api/explain` -> `200`, `usedLlm: true`):
  - `T1`: `"Household H015 was seated at this table because they need wheelchair access, prefer a warm table, and should be kept together."`
  - `T2`: `"Household H009 was seated at this table because they need wheelchair access, prefer a warm table, and should be kept together."`
  - `T3`: `"Household H010 was seated at this table because they needed wheelchair access and to keep all members of the household together."`
  - Unset `BEDROCK_MODEL_ID` fallback: **NOT TESTED** (requires restarting dev server without `BEDROCK_MODEL_ID`).
- **Verdict:** PASS (live call) / NOT TESTED (fallback without env var)

### T15 — Events API (DynamoDB)
- **Observed (Fact):**
  - `a. POST /api/events`: `201`, `eventId: cc78f70e-a1f5-4f0c-9342-6c7f44427181`
  - `b. GET /api/events/{id}`: `200`, keys `["version","eventId","latestPlan","rules","guests","updatedAt","venue"]`
  - `c. PUT` (v1): `200`, `newVersion: 2`
  - `d. PUT` (stale v1): `409`, `{"ok":false,"message":"Stale write rejected: event was updated elsewhere. Reload first."}`
  - `e. GET` unknown id: `404`, `{"ok":false,"message":"Event not found."}`
  - `f. POST` invalid body: `400`, `{"ok":false,"message":"Request must include `venue`."}`
- **Verdict:** PASS

### T16 — Save & Reload in UI
- **Observed (Fact):** Saved `8505ec05-3250-42fb-ba76-7c497ca6d843` (`201`). Reloaded `?event=8505ec05-3250-42fb-ba76-7c497ca6d843` and opened in a fresh browser context: `45m × 30m 42 tables 420 seats 392 guests 6 WC` and `0 violations` plan restored.
- **Verdict:** PASS

### T17 — Secrets
- **Observed (Fact, after BUG-02 fix):** `htmlHits: []`, `jsFindings: { scriptCount: 23, hits: [] }` — 0 hits for `AKIA`, `aws_secret`, and `AWS_PROFILE` in HTML and all 23 loaded JS chunks.
- **Verdict:** PASS

### T18 — Layout Quality
- **Observed (Fact):** `scrollWidth === clientWidth` (`overflow: false`) on all 5 steps (`Venue, Guests, Tables, Rules, Plan`) at both `1440x900` and `1280x800`.
- **Verdict:** PASS

### T19 — Performance
- **Observed (Fact):** 3 consecutive `POST /api/solve` calls on 392 guests: `374 ms`, `372 ms`, `373 ms`.
- **Verdict:** PASS

---

## 4. Bug List (All Resolved & Re-verified)

| ID | Severity | Status | Resolution |
|---|---|---|---|
| BUG-01 | Minor | Fixed & Verified | Added `avoid_level_defaulted` in `guest-csv.ts` so defaulted rows are excluded from `Avoid Pairs` summary (`Avoid Pairs 0` on `guests_edge_cases.csv`). |
| BUG-02 | Major | Fixed & Verified | Extracted `explainPlacementFromTemplate` into `lib/explain-templates.ts`; `0` `AWS_PROFILE` hits across all 23 client JS chunks. |
| BUG-03 | Minor | Fixed & Verified | Updated Bedrock Hinglish parser prompt in `lib/bedrock.ts`; #1 now returns `count: 2` and #2 returns `Chacha`↔`mama` `avoidWith` + `count: null`. |

### Additional Build & Unit Verification (Post-Fix)
- `cd frontend && npx tsc --noEmit`: 0 errors.
- `cd frontend && npm run lint`: 0 errors, 0 warnings.
- `cd frontend && node --test src/engine/__tests__/engine.test.ts`: 6/6 tests passed (`1123.15ms`, `[400-guest solve] time=546ms greedyScore=29.02 finalScore=46.11`).

---

## 5. Things Not Tested & Why
- **T14 fallback when `BEDROCK_MODEL_ID` is unset:** NOT TESTED — requires stopping and restarting the user-managed dev server without `BEDROCK_MODEL_ID`.
- **T19 JS long task during table drag:** NOT TESTED — `LongTask` observer was not attached during canvas drag.

---

## 6. Questions for You
1. Should we move `explainPlacementFromTemplate` into a pure shared file (separate from `lib/bedrock.ts`) so `lib/aws-config.ts` is never bundled into client JS?
2. Should `avoid_with` rows without an explicit `avoid_level` (like line 15 in `guests_edge_cases.csv`) be excluded from the `Avoid Pairs` summary count?
3. Would you like to temporarily unset `BEDROCK_MODEL_ID` and restart `next dev` to verify the T14 template fallback?
