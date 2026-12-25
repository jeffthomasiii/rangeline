# Changelog
## v0.1 — 2026-12-24
- Two-way coverage planner with generic equipment presets and custom RF parameters.
- Geocoding, coordinate entry, browser location and draggable map.
- Flat-ground and optional sampled terrain calculation, distinct failure status and three modeled signal contours.
- No radio programming, TacFreq promotion, private repeater data or household addresses.

## v0.2 — 2026-12-24
Illustrated equipment and surroundings buttons, optional technical controls, simpler explanations, separate map fills, interpolated thresholds and horizon clipping. Example moved closer to central Moreno Valley. No private data or radio programming. Browser preview checked radio changes, height edits and terrain sampling. Rollback via Site version 1.

## 0.3 | 2026-12-24
Replaced the single-screen planner with the approved RangeLine desktop identity and responsive views. Added shared quick and advanced settings, terrain profile and clearance, two-setup comparisons, local field records, JSON export and a searchable guide. Added alternate elevation tiles. No user radio or registry changes. Preview checked both modes, path movement, comparisons, field record persistence and guide. Mobile device testing pending. Rollback to Sites version 2, commit 517c2a7199123afbb29eb56839621704a37b1373. Export records first.

## 0.3.1 (2026-12-24)

Log a test opens immediately with map selection and manual coordinates. Existing browser logs remain compatible. Verified saving and refreshing in the desktop preview.

## 0.3.2 (2026-12-24)

Added contextual How it works panels with setup-specific calculations and optional formulas. Shared environment constants and directional budgets with the existing estimator. No changes to storage or model parameters. Verified all five views in calculation checks and Coverage and Path Analysis in the desktop preview.

## 0.4.0 (2026-12-24)

Added versioned first-use terms, a decline screen, About and a replayable nine-step tour. Map and elevation requests wait for acceptance. Acceptance stays in this browser. Existing planner records and model unchanged. Desktop simulation covered decline, returning visits, Back, Finish, Replay and Skip. Physical phone testing pending. Rollback to Sites version 5.

## GitHub Pages (2026-12-24)

Added a root entry point for the existing v0.4.0 app and a PolyForm Noncommercial 1.0.0 notice with additional permission for hosted use. The planner and its data format are unchanged. Browser records remain on their original domain.

## 0.5.0 (2026-12-25)

- Added Light, Dark and System Default with a persistent browser preference. The default follows device appearance.
- Restyled setup, navigation, results, map layers, technical details, field logs and onboarding. Added scalable logo and equipment artwork.
- Fit the outer coverage contour above the result panel and show a map scale. The propagation model, radio presets, existing records and terms version remain unchanged.
- Checked both themes in a desktop preview and at 390 px, plus tour targets, radio settings and map controls. Physical phone testing pending.
- Roll back by reverting this release commit. No data migration is required.

## 0.6.0 (2026-12-25)

- Quick, Advanced and Path Analysis share radio selectors. Manpack reuses the current station values for review before saving.
- Added device artwork to A and B markers. Compare edits independent station copies, holds the other radio fixed and lists differences.
- Clarified surroundings with examples and renamed City to Dense urban. Existing saved environment keys and propagation parameters are unchanged.
- Added optional antenna placement and nearby obstacles to local field records and JSON exports.
- Expanded Map Guide with US licensing, myGMRS, rules and frequency references. No transmit settings are programmed.
- Verified radio selection, Compare, channel table and local record persistence in a desktop preview. Export logs before rollback, since an older editor could drop newer fields.

## v0.7.0 · 2026-12-25

- Added Direct and Via Repeater modes, a browser-local repeater library, tower markers and optional published radius overlays.
- Added separate uplink and downlink estimates for both stations, terrain profiles and side-by-side route comparisons. Missing site inputs leave estimates incomplete.
- Added repeater observations, signal reports and the option to log an unknown remote location without placing a map pin.
- Updated Map Guide and the tour. Limited comparison rendering to the two active maps after a location picker closes.
