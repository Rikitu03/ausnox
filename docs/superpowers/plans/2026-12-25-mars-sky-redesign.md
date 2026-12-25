# Mars Sky Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Ausnox interface around one dock, a large map and a full-width daylight strip in a light Mars palette, keeping every feature.

**Architecture:** Stores, services and the engine stay as they are, apart from the UI store's panel state. Tokens change first, then the strip, shell and panels, so the app works after every task. Colours needed outside CSS (Leaflet, Three.js, Recharts) come from one palette module.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind 4, Radix, Zustand, Leaflet, Three.js, Recharts, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-mars-sky-redesign-design.md` and the mockup beside it.

## Global Constraints

- No changes under `packages/scientific-engine/`, `scientific-pipeline/`, `public/data/`, `src/services/contracts/`, or `docs/evidence/`.
- View ids and hash addresses unchanged. View labels: Plan, Terrain, Simulate, Summary, Sources.
- Text contrast at least 4.5:1. Touch targets at least 44 px on coarse pointers. Status is never colour alone.
- Every animation has a final state under `prefers-reduced-motion: reduce`; accessible values are never animated.
- One new dependency: `@fontsource-variable/geologica` (OFL-1.1). Remove `@fontsource-variable/instrument-sans` and `@fontsource/ibm-plex-mono`. No animation library.
- Keep these strings exactly: "Feasible under selected assumptions", "Infeasible under selected assumptions", "Indeterminate", "SIMULATED", "Use nearest usable cell, …", and the engine's `MISSION_DISCLAIMER`.
- Every task ends with `npm run typecheck`, `npm run lint` and `npx vitest run` passing, then a commit.
- Browser tests here need `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test --trace off` after `npm run build`.

## Review Focus

1. A mission whose margin is negative, or that ends after midnight: the strip shows an overrun clamped to its edge, never a negative width (Task 2).
2. Editing a value while the route is still drawing: the old drawing stops and never finishes over new results (Task 5).
3. A phone in landscape (844 × 390): map, deck and sheet remain usable, nothing overlaps (Task 6).
4. Old `ausnox.panels.v1` or corrupt saved layout data: the app opens with defaults (Task 3).
5. A 48-character mission name and long stop labels: they wrap without moving controls off the dock (Task 4).

---

### Task 1: Palette, type and base controls

**Files:**
- Create: `src/theme/palette.ts`, `src/theme/__tests__/palette.test.ts`
- Modify: `src/index.css`, `src/components/ui/{button,controls,overlay}.tsx`, `src/components/layout/primitives.tsx`, `package.json`, `src/app/__tests__/App.test.tsx:116`

**Interfaces:**
- Produces: `PALETTE` (const object; keys `ground, panel, well, ink, ink2, ink3, line, dusk, hematite, butter, sand, notice, ok, bad, warn, night`, values from the spec table, `night: '#161c33'`) and `contrast(a: string, b: string): number`. CSS tokens keep today's names so existing classes work: `bg`→ground, `surface`→panel, `raised`→well, `fg/fg-2/fg-3`→inks, `accent`→dusk, `out`→dusk, `ret`→ink. New tokens: `science`→hematite, `notice`.

- [ ] **Step 1: Failing tests.** For each of `ink, ink2, ink3, dusk, ok, bad, warn` on each of `ground, panel`: `expect(contrast(PALETTE[t], PALETTE[b])).toBeGreaterThanOrEqual(4.5)`. For `ink, ink2` on `notice, well`: same. A test reads `src/index.css` and asserts each `--color-*` token equals its `PALETTE` value.
- [ ] **Step 2: Run** `npx vitest run src/theme`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the palette, tokens and font swap. Set `font-variant-numeric: tabular-nums` on `body`; `num` keeps tabular figures and drops the mono family. Restyle `Button`, `Segmented`, `Switch`, `Select`, `NumberField`, `Collapsible`, `Details`, `Dialog`, `Sheet`, `Popover`, `Tooltip` with unchanged props. `bg-white` hover and black scrims become ink-based.
- [ ] **Step 4: Fix the test that already fails**: expect "Mission cannot be calculated yet", the wording in `PlannerPanel.tsx`.
- [ ] **Step 5: Run** all checks. Expected: PASS, including the previously failing test. Search: `grep -rn "bg-black\|bg-white\|Plex\|Instrument" src` returns nothing.
- [ ] **Step 6: Commit** `feat(ui): add Mars sky palette and Geologica type`.

### Task 2: Daylight strip and deck

**Files:**
- Create: `src/components/simulation/sky.ts`, `src/components/simulation/__tests__/sky.test.ts`, `src/components/simulation/Deck.tsx`
- Modify: `src/components/simulation/{DaylightTimeline,SimControls}.tsx`

**Interfaces:**
- Produces:
  - `skyGradient(day: SolarDay): string`
  - `sunAt(day: SolarDay, ltstHours: number): { x: number; y: number; up: boolean }`, fractions 0–1, `y` 0 at the horizon and 1 at solar midpoint
  - `stripBlocks(a: MissionAssessment, startLtstHours: number): StripBlock[]`, `StripBlock = { kind: 'out' | 'science' | 'return' | 'margin' | 'overrun' | 'reserve'; left: number; width: number; label?: string }`, fractions of the sol
  - `<Deck />` replaces `<SimDock />`; region name stays "Simulated mission clock"

- [ ] **Step 1: Failing tests.** With sunrise 5.83, sunset 18.16: `sunAt` gives `y` 0 at both ends and 1 at the midpoint, and `up: false` at 3. `stripBlocks` for the sample: kinds in order `out, science, out, science, return, margin, reserve`, margin label "7 h 14 min to spare". Margin of −1200 s: an `overrun` block labelled "short by 20 min" and no `margin`. Mission end past 24 h: every `left + width <= 1` and `width >= 0`. Null `returnMarginS`: neither `margin` nor `overrun`.
- [ ] **Step 2: Run** `npx vitest run src/components/simulation`. Expected: FAIL.
- [ ] **Step 3: Implement** the helpers, strip and deck as in the mockup. Dragging and clicking call `seek`. Labels that do not fit are hidden visually but stay in the text summary. An unknown day uses `hatch` with "Daylight window unknown". `TimelineKey` gains "Sun position shows time, not height".
- [ ] **Step 4: Run** all checks. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): make the daylight strip the mission clock`.

### Task 3: Dock state and shell

**Files:**
- Create: `src/features/mission-control/Dock.tsx`
- Modify: `src/stores/uiStore.ts`, `src/features/mission-control/Workspace.tsx`, `src/components/layout/TopBar.tsx`, `src/app/App.tsx`, `src/hooks/useMediaQuery.ts`, and remaining users of the removed state: `src/components/layout/HelpDialog.tsx`, `src/components/map/{MarsMap,MapChrome}.tsx`, `src/components/ui/overlay.tsx`
- Test: `src/features/mission-control/__tests__/Workspace.test.tsx`, `src/stores/__tests__/stores.test.ts`

**Interfaces:**
- Produces in `uiStore`: `type DockTab = 'first' | 'second'`; `type Detent = 'peek' | 'half' | 'full'`; `dock: Record<MapView, { open: boolean; tab: DockTab }>`; `detent: Detent`; `revealSeq: number`; `setDockOpen(view: MapView, open: boolean): void`; `setDockTab(view: MapView, tab: DockTab): void`; `setDetent(d: Detent): void`; `calculateMission(): void`. Removes `panels`, `sheet`, `setPanel`, `setSheet`, `PanelSide`. Storage key `ausnox.dock.v2`.
- `useIsWide()` (`min-width: 1024px`) replaces `useIsDesktop` and `useIsTabletUp`.
- `calculateMission()` runs `missionStore.calculate()`. If inputs are valid it selects `second` for `control`, sets detent `half` and increments `revealSeq`. `confirmSnap()` for the sample destination does the same.

- [ ] **Step 1: Failing store tests.** Defaults are open and `first`. Corrupt JSON and a stored `ausnox.panels.v1` give defaults. `calculateMission()` with a missing habitat keeps `first` and leaves `revealSeq` unchanged; with a valid mission it selects `second`. `setStopDuration` followed by automatic recalculation does not change the tab or `revealSeq`. `startPlacement` sets detent `peek`; a refused placement sets `half` and tab `first`.
- [ ] **Step 2: Rewrite the workspace tests** for the new behaviour, keeping each guarantee: hide and show returns focus to the control; state is remembered per view and across reloads; focus map restores the exact state; Escape goes to the dialog, then placement, then sheet, then focus map; mission objects keep identity through 2D and 3D; typed values survive tab changes and sheet close.
- [ ] **Step 3: Run** both files. Expected: FAIL.
- [ ] **Step 4: Implement.** `Dock` uses Radix Tabs with `forceMount`; inactive tab content is `hidden`. Tab panels keep the accessible names "Mission planner", "Mission status", "Layers and science", "Terrain", "Mission simulation", "Mission timeline". On hide, the map takes its new size at once and the dock slides out above it; on show, the map resizes when the slide ends. The header selection pill moves by transform. Under 1024 px the dock is a bottom sheet that steps between detents with a button; Task 6 adds dragging.
- [ ] **Step 5: Run** all checks. Expected: PASS.
- [ ] **Step 6: Commit** `feat(ui): replace side panels with a single dock`.

### Task 4: Setup, Result and the placement decision

**Files:**
- Create: `src/features/mission-planner/PlacementNotice.tsx`, `src/components/ui/SettlingNumber.tsx`, `src/utils/motion.ts`
- Modify: `src/features/mission-planner/PlannerPanel.tsx`, `src/features/mission-control/MissionStatusPanel.tsx`, `src/components/planner/MissionBlocks.tsx`, `src/components/map/MapChrome.tsx` (`PlacementBanner` keeps only the "select a spot" instruction)
- Test: `src/app/__tests__/App.test.tsx`

**Interfaces:**
- Consumes: `calculateMission`, `PALETTE`.
- Produces: `tween(ms: number, onFrame: (t: number) => void, onDone?: () => void): () => void` (eased 0–1, returns cancel; under reduced motion calls `onFrame(1)` once), and `<SettlingNumber value={number | null} format={(v: number | null) => string} />`.

- [ ] **Step 1: Failing tests.** `SettlingNumber`: the accessible text equals the final formatted value on first render; a null value renders the formatter's null output. App: after Calculate the "Mission status" panel is visible; typing 240 in Activity duration keeps Setup visible and its footer status shows "Infeasible under selected assumptions"; a refused sample destination renders the notice inside "Mission planner" with all three choices; a 48-character name renders in full.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement** the itinerary, footer verdict, notice and Result order from the spec. Every control in today's planner and status panels stays: Sample, Reset, name, route preference, planning details, move, coordinates, waypoint choice, add and remove stop, durations, all assumptions, restore defaults, comparison, explanation, summary and simulate actions.
- [ ] **Step 4: Run** all checks. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): rebuild mission setup and result`.

### Task 5: Map styling and route drawing

**Files:**
- Create: `src/components/map/routeReveal.ts`, `src/components/map/__tests__/routeReveal.test.ts`
- Modify: `src/components/map/{MarsMap,MapChrome,LayerControls}.tsx`, map rules in `src/index.css`

**Interfaces:**
- Consumes: `tween`, `revealSeq`, `PALETTE`.
- Produces: `partialPath<T extends readonly [number, number]>(path: T[], fraction: number): [number, number][]`.

- [ ] **Step 1: Failing tests** for `partialPath`: fraction 0 gives the first point only; 1 gives the original points; 0.5 of `[[0,0],[10,0],[10,10]]` ends at `[10,0]`; repeated points and a one-point path do not produce `NaN`.
- [ ] **Step 2: Run** `npx vitest run src/components/map`. Expected: FAIL.
- [ ] **Step 3: Implement.** Draw outbound for 850 ms, then return for 750 ms, when `revealSeq` changes and the new route is current. A new route, an edit or unmount cancels the tween and shows the full current route. Leaflet lines are updated through refs, not React state per frame.
- [ ] **Step 4: Fix overlay order.** Give base images their own Leaflet pane below overlays, so slope and elevation stay visible over the relief fallback.
- [ ] **Step 5: Restyle** tools, legend, readout, markers and attribution from the mockup. Fit padding comes from the dock, sheet detent and tools. Keep all legend content.
- [ ] **Step 6: Add browser tests**: with `trek.nasa.gov` blocked, the slope overlay's pane has a higher `z-index` than the base pane; editing a duration within 300 ms of Calculate leaves exactly one current route pair after 2 s.
- [ ] **Step 7: Run** all checks. Expected: PASS. **Commit** `feat(map): restyle map, draw routes and fix overlay order`.

### Task 6: Phone and tablet sheet

**Files:**
- Create: `src/features/mission-control/MobileSheet.tsx`, `src/features/mission-control/sheetDetents.ts`, `src/features/mission-control/__tests__/sheetDetents.test.ts`
- Modify: `src/features/mission-control/Workspace.tsx`, `src/index.css`, `tests/browser/workspace.spec.ts`

**Interfaces:**
- Produces: `settleDetent(offsetPx: number, velocityPxPerMs: number, heights: Record<Detent, number>): Detent`.

- [ ] **Step 1: Failing tests** with heights `{peek: 74, half: 400, full: 740}`: 380 at rest gives `half`; 380 at upward velocity 0.6 gives `full`; 90 downward gives `peek`; values outside the range clamp.
- [ ] **Step 2: Run**. Expected: FAIL.
- [ ] **Step 3: Implement.** Drag from the handle and tab row with pointer events. The handle is a button named "Expand mission panel" or "Collapse mission panel" for the keyboard. In landscape under 500 px high, the sheet becomes a 340 px side panel.
- [ ] **Step 4: Browser tests** at 390 × 844, 768 × 1024 and 844 × 390: no horizontal overflow, all five views visible, the placement notice inside the viewport, the disclaimer unclipped, and at least 200 px of map height visible at `half` in portrait.
- [ ] **Step 5: Run** all checks. Expected: PASS. **Commit** `feat(ui): add draggable mission sheet`.

### Task 7: Terrain and Simulate docks

**Files:**
- Modify: `src/features/terrain-explorer/TerrainPanels.tsx`, `src/features/mission-simulation/SimulationPanels.tsx`, `src/components/provenance/Provenance.tsx`
- Test: `src/app/__tests__/App.test.tsx`

- [ ] **Step 1: Failing tests.** Selecting a map cell in Terrain opens Surface. Opening Timeline and choosing "Back at habitat" moves the clock to the event. The empty state's "Open mission planner" leads to Setup.
- [ ] **Step 2: Run**. Expected: FAIL.
- [ ] **Step 3: Implement** with existing content and controls. The current event is highlighted during playback.
- [ ] **Step 4: Run** all checks. Expected: PASS. **Commit** `feat(ui): restyle terrain and simulation`.

### Task 8: 3D view

**Files:**
- Modify: `src/components/map/three/{TerrainScene.ts,Mars3DViewer.tsx,ThreeChrome.tsx}`

- [ ] **Step 1: Replace** hard-coded colours with `PALETTE`; background and fog use `sand`; route tubes use dusk and ink with a white casing. `ThreeLegendNotes` adds "Sky colour is decorative".
- [ ] **Step 2: Run** `npx vitest run src/components/map/three`, build, then the 3D browser tests. Expected: PASS, still 80,000 triangles, one terrain download and no idle rendering.
- [ ] **Step 3: Commit** `feat(3d): match the Mars sky palette`.

### Task 9: Summary, Sources and dialogs

**Files:**
- Modify: `src/features/mission-summary/SummaryView.tsx`, `src/components/charts/Charts.tsx`, `src/features/data-sources/SourcesView.tsx`, `src/components/layout/HelpDialog.tsx`, `src/components/map/MapChrome.tsx` (coordinate dialog), `src/app/App.tsx` (loading state)

- [ ] **Step 1: Record** the page text of Summary and Sources before editing, with all disclosures open.
- [ ] **Step 2: Implement** the order and open sections from the spec. Charts take colours from `PALETTE`. Update Help wherever it names old views or panels.
- [ ] **Step 3: Compare** the page text again. Expected: no fact, citation, limitation or link missing; only view names and separators differ.
- [ ] **Step 4: Run** all checks. Expected: PASS. **Commit** `feat(ui): restyle summary, sources and help`.

### Task 10: Verification and documentation

**Files:**
- Modify: `tests/browser/*.spec.ts`, `docs/UI_UX_SPEC.md`, `docs/THIRD_PARTY_NOTICES.md`, `public/THIRD_PARTY_NOTICES.txt`, `README.md`, `docs/AI_USAGE.md`, screenshots in `docs/screenshots/`

- [ ] **Step 1: Update** the three browser tests that already fail, and any that name removed controls, keeping their guarantees.
- [ ] **Step 2: Run** unit, engine, lint, typecheck, build and browser suites. Expected: all PASS.
- [ ] **Step 3: Keyboard walkthrough** of the whole planning flow, and a reduced-motion pass that finds no running animation 100 ms after Calculate.
- [ ] **Step 4: Screenshots** of all views at 1440 × 900, 768 × 1024 and 390 × 844, each reviewed against the mockup and fixed where needed.
- [ ] **Step 5: Performance**: compare initial bundle size and Calculate-to-result time with the starting commit. Expected: no more than 5% larger, and the result shown no later.
- [ ] **Step 6: Update** docs, font notices and README screenshots. State that the walkthrough video shows the previous interface, and record the live-imagery check as NOT RUN unless `trek.nasa.gov` was reachable.
- [ ] **Step 7: Commit** `docs: record the Mars sky redesign`.
