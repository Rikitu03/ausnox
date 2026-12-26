# Mars sky redesign: design

Status: approved by the owner on 2026-12-25, including the single-panel layout. Interactive mockup: [2026-12-25-mars-sky-mockup.html](2026-12-25-mars-sky-mockup.html).
The mockup covers the Plan view on desktop and phone. Its numbers and route come from a real run of the sample mission.

## Intent

Redesign the whole Ausnox interface to be modern, clean and smoothly animated without losing any feature.
Ausnox answers one question: can this walk get back before the Martian sunset, and by how much? The redesign makes that answer the most prominent thing on screen.

**Decided by the owner:** redesign everything, keep features and functionality, modern and clean, smooth motion, the light Mars sky look.

**Proposed, still open to correction:** one panel instead of two; shorter view names; the first impression (judges, portfolio visitors) is weighted slightly above repeat use, because Ausnox is a Space Apps project.

## Goals

- The first screen shows what to do next, and one click leads to a route drawing itself.
- On a 1440 px desktop the map gets at least 1040 px of width (today the clear area is about 680 px).
- The return margin can be seen on the daylight strip as well as read as a number.
- Phone and tablet are designed layouts: nothing is cut off or overlaps.

## Not changing

- The scientific engine, data adapters, terrain asset, calculations, defaults and thresholds.
- Source labels (observed, derived, simulated), limitations, the X2b notice, the disclaimer and all citations.
- Confirming before a location moves. Nothing is repositioned silently.
- View addresses (`#/control`, `#/terrain`, `#/simulation`, `#/summary`, `#/sources`).

**This fails if** it looks good but hides a warning, makes a simulated value look live, or needs more steps to plan a mission.

## Approaches considered

1. **One panel, full-width daylight strip, light Mars palette (chosen look).** Largest map, clearest story. Costs: Setup and Result are not both visible, and layout tests must be rewritten. Mitigation: Setup keeps a live verdict line in its footer, so editing still shows its effect.
2. **Keep both side panels and restyle.** Lowest risk, closest to the current demo video. The map stays cramped and the result panel stays empty at first.
3. **Refined dark version.** Suits the grey orbital imagery but looks like many other dashboards, and night and day lose contrast on the strip.

## Visual system

Colour comes from the Martian sky: butterscotch by day, blue around the low sun, dark indigo at night.

| Name | Value | Use |
| --- | --- | --- |
| Ground | `#e9ecea` | App frame, dock |
| Panel | `#f8f9f7` | Raised controls, inputs, dialogs |
| Well | `#dce1df` | Tab track, disabled fill |
| Ink / 2 / 3 | `#1a2233` / `#4a5366` / `#5b6475` | Text, primary button |
| Line | `#d5dad8` | Rules |
| Dusk blue | `#1f5fa8` | Links, focus, selection, outbound route |
| Hematite | `#a94f16` | Logo, destination, science time |
| Butterscotch / Sand | `#dfb27c` / `#cdb08b` | Day sky / map surround |
| Notice | `#f6e6cd` | A decision is needed |
| OK / Bad / Warn | `#1b7148` / `#ad2b20` / `#7a5200` | Status, always with icon and words |

- **Contrast:** every text and background pair in use is at least 4.5:1, checked by a test.
- **Routes:** outbound is solid dusk blue, return is dashed ink, both with a white outline so they read on tan relief and grey imagery.
- **Type:** Geologica only, replacing Instrument Sans and IBM Plex Mono. Tabular figures everywhere. Weight 300 for the clock and return margin, 600 for headings, 500 for values, 400 for body. Sizes 12, 13, 14, 20, 30, 46.
- **Shape:** the frame is one continuous surface with the map as a rounded window in it (18 px). Controls 9–12 px. Groups inside the dock are separated by space and single rules, not boxes.
- **Copy:** sentence case, plain words, no middle dots joining facts.

## Layout

**1024 px and wider**

```
header 56    logo, view names, simulated-mission info, help
dock 376   | map window (rest, 12 px right margin)
deck 96      play + clock | daylight strip aligned to the map window
footer 26    disclaimer
```

**Under 1024 px**

```
header 52    logo mark, five view names (all fit at 390 px)
map          fills the rest
sheet        rests above the deck: peek (74 px), half (47%), full (88%)
deck         play, clock, strip
footer       disclaimer, wraps, never clipped
```

Between 700 and 1023 px the sheet is centred at 560 px maximum width.

### Dock

| View (address) | First tab | Second tab |
| --- | --- | --- |
| Plan (`control`) | Setup: today's Mission planner | Result: today's Mission status |
| Terrain (`terrain`) | Layers: layers and science targets | Surface: terrain inspector |
| Simulate (`simulation`) | Playback: transport, speed, live figures | Timeline: event list |

Summary and Sources are full pages. The dock can be hidden, and its open state and tab are remembered per view. Focus map hides the dock and restores the exact state.

- **Setup** lists habitat, stops and destination as one connected itinerary with durations beside each stop. Coordinates and waypoint choice sit behind each item's Coordinates and Choose waypoint actions.
- **Pressing Calculate** (or accepting the sample's nearest spot) moves to Result. Automatic recalculation after an edit never switches tabs; the Setup footer shows the updated verdict and margin.
- **Result** leads with the margin, then the verdict, figures, legs and the existing disclosures.

### A location that cannot be used

The message appears at the top of Setup rather than over the map. It gives the slope, the limit and the distance to the nearest usable spot, with the existing three choices. The map still marks both points. On phones the sheet opens to half so the choice and the points are both visible. While the choice is pending, Calculate uses the quiet button style but still works and explains what is missing.

### Daylight strip (the signature element)

- One sol, midnight to midnight, coloured from the modelled sunrise and sunset.
- The sun follows an arc between them. The arc is a time indicator, not a modelled solar elevation, and the key says so.
- Mission blocks: walk out, science, walk back. Then the return margin as a labelled block ("7 h 14 min to spare"), then the hatched reserve.
- A negative margin shows the overrun past the deadline in the Bad colour with "short by …".
- An unknown daylight window shows hatching and "Daylight window unknown", never a sky.
- Clicking or dragging moves the clock. The keyboard uses the existing range control, which gains a visible place in the deck focus order.

## Motion

| Moment | Behaviour | Time |
| --- | --- | --- |
| Calculate | Outbound draws, then return; strip blocks grow in order; margin counts to its value | 1.6 s total, once |
| Automatic recalculation | Routes fade to the new line, margin counts from its old value | 200 ms / 400 ms |
| Tab change | Pages slide 40 px in the direction of travel | 340 ms |
| Dock hide and show | Dock slides; the map resizes once, not every frame | 360 ms |
| View change | Selection pill glides; dock content cross-fades | 380 ms / 200 ms |
| Phone sheet | Follows the finger, settles to the nearest stop | 420 ms |

Easing `cubic-bezier(.22,.8,.24,1)`. Results are usable at once: animation never delays a value for screen readers or blocks input. With reduced motion everything appears in its final state. No animation library is added; CSS and one small helper cover this.

## Other screens

- **3D:** same controls restyled; the background becomes Mars sand. The legend states the sky is decorative.
- **Summary:** margin and verdict first, then the large daylight strip, elevation profile, legs, stops, comparison, assumptions. Cards become open sections with rules.
- **Sources:** all content, filters and links stay; restyled with the same system.
- **Dialogs, Help, source drawer, tooltips, loading and error states:** restyled, same behaviour.

## Problems found that this fixes

- When Mars Trek imagery is unavailable, the relief fallback is drawn over the slope and elevation overlays, hiding them while their switches are on.
- On phones the placement message runs off the right edge, and the fifth view is hidden behind a sideways scroll.
- Before the redesign, 1 of 112 unit tests and 3 of 9 browser tests fail. The unit test expects old wording. The browser tests expect an older panel layout.

## Constraints

- Live Mars Trek imagery could not be loaded in the design environment. Route and marker legibility over it needs a check with network access to `trek.nasa.gov`.
- The README screenshots, walkthrough video, captions and film show the current interface. Screenshots are replaced as part of this work. Re-recording video is separate and is not included.
- `docs/evidence/` and historical reports are records and are not rewritten.

## Left to the builder

Exact spacing inside dialogs and Sources, icon choices, and the sky gradient's intermediate stops.
