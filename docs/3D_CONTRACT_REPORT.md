# 3D contract report: Phase 1, first independently testable slice

**Fact:** baseline tracked main 511bed112ab8d228278350ed69cd9c8e6b36798b.
**Fact:** no engine, API, shared types, state, CSS, layout, page or steps changed. No package/lockfile change and no install. Existing Next 16.5.3 and React 19.3.1 are used (`frontend/package.json:22–25`).
**Assumption:** per-object heights and fill colors are visual presentation defaults, not measured geometry. The overhead perspective fixture validates venue data, not standalone photographic realism.

| Data | Actual source | Read/use |
| --- | --- | --- |
| Venue bounds and objects | `frontend/src/types/venue.ts:73–76` | width, depth, objects |
| Object geometry | `frontend/src/types/venue.ts:31–54` | id, type, label, x/y (metres), rotation, facing/anchor through canonical helper, r/w/d, seats and wheelchairSpots |
| Canonical 2D references | `frontend/src/lib/venue-utils.ts:44–53,382+`; `frontend/src/components/VenueCanvas.tsx:530–540,596–611` | match editor footprint/yaw, canonical facing is separate because anchors can override orientation of the object's front |
| Routed path | `frontend/src/types/venue.ts:67–70` | kind=aisle, optional points, width w. Read existing fields, add none; no capacity for paths, no writes. Missing/no points falls back to legacy rectangular path; older venues without paths render their non-path objects identically |
| Store selectors | `frontend/src/store/useEventStore.ts:85–94`; `frontend/src/components/three/VenueScene.tsx:16–18` | venue, latestPlan, latestVerify; no actions, state writes, localStorage or API |
| Plan | `frontend/src/engine/models.ts:114–139,157–168` | tableAssignments, groups/groupId/householdId, members count only, wheelchair/VIP/senior flags, household reasonCodes, tableFeatures.warmth |
| Verification | `frontend/src/store/useEventStore.ts:94` | valid, violationCount. Only reflects upstream stored signal, not an independent verifier |

2D x/y maps to 3D x/z with height distinct; positive screen rotation -> negative Three Y yaw. Unknown types are ignored rather than crashing. The stage is not required to dominate the gate view, and no standalone fixtures change planning data. Keyboard-accessible camera and select control are discrete and animation-free. The real written route geometry for a particular wheelchair group and previous/current replan comparison aren't in the selected store contract; no fabricated route or moved-household result. Existing plan can report wheelchairRouteClear per table but that is not the route geometry.

**Scope/test:** projected native SVG is an interim dependency-free 3D data and usability harness, not a replacement for the intended WebGL render path. Scoped TypeScript, ESLint and synthetic parity tests passed. Existing frontend-wide tsc reports missing `@playwright/test` in baseline `tests-e2e/ui-parity.spec.ts`; no claim of full-app typecheck or build pass. Native Next browser capture is a separate gate. Instanced WebGL and approved 69db materials are not yet ported. Once dependency versions are reviewed and user approves install, the WebGL layer can replace only the renderer while retaining this typed adapter and test contract.

## Approved exception to protected 2D scope

Owner authorized exposing the existing manual path in the 2D palette. Commit `a199bf6` changes only `frontend/src/lib/venue-utils.ts:317–324`: visible **Path / sidewalk** under Access, existing dimensions and add/update/inspector behavior. Not a road type or new autolayout rule. `ObjectPalette.tsx:40` now includes it; `useEventStore.ts:199–238` is unchanged. Synthetic test calls the real store once per add/move/rotate/resize; checks centre, dimensions, rotation and independent persisted auto aisle in the 3D adapter. A browser interaction test is still required.

## Exact native migration work in progress

Visual baseline: delivered 69db9c5afa69a5827e743c6be25f5f1588cc2d0bfc65203e2583e2c7b02c5de5. Source marker `referenceParts.ts` near 23178 identifies four authored functions for the stage; Open corner optical plans near 119811 and 119893 add two exact authored functions. `native/acceptedRecipes.mjs` is those functions only, without React, graphics libraries, demo event, URL resolution or HTML. Planning input uses actual dimensions and perimeter corner anchors, never stock route geometry. The build log compared 58 outputs against functions parsed directly from the pinned source. Generated recipe file has TS declarations and belongs to the native renderer behind its future adapter.

Remaining native order: object recipe closure (`geometry.ts` marker 23864, `makeParts` 24939); dispatcher/instancing and authentic materials (`Scene.tsx` marker 122439, `Batch` 123532, `RenderVenue` 123684); Hall/Garden/Open envelope and lighting (`Surroundings.tsx` marker 119077, scene dispatch 121999); local Hall/garden/scene and table/chair/Flowers-or-Water styling state (`VenuePreview.tsx` marker 123921), controls mapped to the theme. Use authored asset/source segments only; omit standalone UI, bundled React/Three, hard-coded preview event and preview-only URLs. Some texture recipes and assets embedded in source must be individually inventoried and preserved, with licenses. The current goal remains real native screenshot parity in the user's Next.js UI; no unverified success is implied.

### Native renderer smoke update

WebGL is now the owned VenueScene renderer, not the earlier engineering projection. The standalone authored scene closure (322 symbols, approx. 1.4 MiB before bundler, including embedded small texture assets) uses package imports instead of any standalone HTML/webpack/browser app shell. It reads the real venue and uses no standalone or preview event. The one geometry adaptation expands persisted routed walkway points exactly for native rendering; no fixed path is manufactured. Retain authored original in the pinned 69db archive for exact replay. Matched photography realism is not yet verified in the main UI.

Approved local installs verified against Next 16.5.3 and React 19.3.1: three 0.187.0, Fiber 9.8.2 (React >=19 <19.4, three >=0.156), Drei 10.7.7 (React ^19/Fiber ^9/three >=0.159), @types/three 0.187.0. Existing package/lockfiles in original checkout unchanged. npm-generated isolated lockfile is not staged. Phase 1 component's camera/style/heatmap choices are representation state only.

Real Chrome+Next smoke ran a disposable internal route using the tracked layout and local synthetic defaults, not the Plan step mount. Six Hall/Garden/Open Day/Night views painted distinctly with no page or shader compile errors. Three.Clock and PCFSoftShadowMap dependency warnings observed; active WebGL fallback used. Separate actual 2D browser test verified exposing and editing Path / sidewalk. Remaining: matched 69db comparison on exact same synthetic venue/camera, owner-approved flagged mount in existing Plan shell, photoreal parity verdict, 42-table/392 guest performance, unavailable authoritative replan/route details, full frontend checks (baseline Playwright package absent) and reviewed screenshots before any PR. No phase completion claim.

### Recovered external asset attribution

The only embedded image-map resource family in the generated scene audit is `openOakTextures` (oak bark, bark normal, leaf alpha). **Oak Tree** by [vinish.dev](https://vinish.dev/free-3d-models/trees#oak-tree), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Independently derived offline maps retain source color/alpha except documented bark downsampling, while the in-scene scale and tone are modified. Source GLB and its credit are preserved in the earlier licensed oak checkpoint. No owner reference photo or external download is embedded by this port. Visible credit is included in the native scene controls.

### Exact matched browser witnesses

Internal synthetic venue only: original standalone 45×34 m, 42 tables, 53 objects and four paths PT1–PT4; no guests copied. Native and standalone canvas locked to 1040×520 in the same Chrome/SwiftShader environment. Hall Day overhead: 22 differing pixels after the measured one-pixel screenshot-origin crop, SSIM .999983. Hall Day entrance and Open Night entrance: both byte-for-byte pixel-equivalent (AE 0, normalized RMSE 0, SSIM 1), tested with zero page errors. Open Night initially mismatched because the port did not apply the original named preset's joint theme/setting/surface/light/role change. Restoring that local preset operation aligned the images; no geometry or lighting was changed to force a match. These are original-view parity tests, not independent realism scores or proof of every view.

Full production command `npm run build -- --webpack` compiled successfully then failed existing `frontend/tests-e2e/ui-parity.spec.ts:2` for missing `@playwright/test`. The development Chrome runner uses pre-existing cached Playwright Core, which is not a replacement for the project's test dependency. No install beyond the two approved graphics commands, no TypeScript escape hatch. Beyond existing agreed gate, flagged Plan mounting/screenshots, full click/controls comparison, replan contract and meaningful 42-table interaction benchmark remain pending.

### Seating data verification

Existing standalone 392-person synthetic solve was read in memory only. Native inspector's join agreed with all 42 table assignments, 392 seat counts, 124 reason codes and all 42 table warmth / wheelchair-route flags; input bytes were unchanged. No actual guest names or synthetic guest records are stored in source, reports or checkpoints. Reasons are explained with the existing app's local `frontend/src/lib/explain-templates.ts` helper, not any endpoint. The wheel-ability view faithfully reports the existing per-table route-clear flag; the 2D venue's persisted authored path geometry is visible, but the solver does not provide an authoritative per-household route line in the exposed store contract. Prior and current replan comparison is not exposed there either. Do not infer or mock either as delivered.
