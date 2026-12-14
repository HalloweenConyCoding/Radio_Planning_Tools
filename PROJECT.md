# PROJECT.md

## Current State
Coverage Planning Tools: a static, local-first hub (`index.html`) linking radio-planning tool pages under `tools/`. Live tools: Tilt Calculator (ACTIVE = V8), MSI Plotter (ACTIVE = V4), Map Drawer (`tools/custom-tools/map_doodle.html`), Power Unit Converter.

Map Drawer got a bug-fix pass on 2026-12-08 covering its tools, colour picker, search, and distance-label placement. Only static checks have been run so far; it still needs a manual check in a browser.

## Current Goal
1. Beer to manually QA `tools/antenna-msi-plotter/ACTIVE/msi_plotter.html` with real `.msi` folders (`v3/MSI_For_Test/` and backup `.msi` folders), then decide when to update `index.html`'s MSI Version Timeline.
2. Beer to check the 2026-12-08 Map Drawer fixes by hand in a browser.

## MSI Plotter design direction · 2026-12-13

Beer wants to preserve the V4 page structure while giving the interface a more distinctive, professional look. The previous Drafting Paper palette is optional. Keep the header, controls and plot workspace in order.

The active page now uses navy and blue with a labeled 1710 MHz example. Chrome checks covered both sample folders (1 and 96 files), six bands, 12 plots, tilt controls, a manual guide line, PNG download fallback and widths from 320 to 1600 px.

## Previous Handoff / Resume Checkpoint
- **Date / Status:** `2026-12-09` — `Implemented; awaiting manual .msi folder QA`
- **Repo / Branch / Commit:** `Radio_Planning_Tools` on ordinary `main` (base commit `257921b`, `plan for implement on MSI plotter V4`)
- **`AUTO_RESUME_ELIGIBLE:`** `NO` — implementation of `tools/antenna-msi-plotter/ACTIVE/` (Option C: Drafting Paper, Variant 1 · Balanced Bench) and redirect update are complete and verified; remaining items are Beer's manual folder QA and optional `index.html` timeline update.
- **Original Objective:** Redesign MSI Plotter into a light-tone theme (`Option C: Drafting Paper`) inside a new `tools/antenna-msi-plotter/ACTIVE/` (V4) folder beside untouched `v3/`, keeping all plotting/parsing logic and `copyPlotAsWhitePng` export behavior unchanged.
- **Completed & Verified:**
  - Created `tools/antenna-msi-plotter/ACTIVE/` (`msi_plotter.html`, `css/style.css`, byte-identical `js/parser.js` & `js/script.js`, and F1 daylight-themed `js/plotter.js`) using Variant 1 · Balanced Bench; left `v1/`–`v3/` and `index.html` untouched; omitted `reference/` PNGs and `.msi` test/backup folders from `ACTIVE/`.
  - Updated `tools/antenna-msi-plotter/msi_plotter.html` redirect from `./v3/msi_plotter.html` to `./ACTIVE/msi_plotter.html`.
  - Automated verification passed: `node --check`, `cmp -s` byte parity (`parser.js`, `script.js`), `plotter.js` diff audit (5 approved theme/color hunks only), Node `vm` `copyPlotAsWhitePng` export-parity harness (clipboard + download fallback), DOM ID/CSS class/brace/forbidden-token/WCAG contrast checks, `git diff --check`.
  - Browser visual QA passed on local HTTP server (`1440×900` & `390×844`): redirect, zero console errors, Plotly/Fonts HTTP 200, empty state, Bands flyout, Tilt filter panel, Notes disclosure, zero horizontal overflow.
- **In Progress / Unfinished:** Manual browser QA with real `.msi` folders (`tools/antenna-msi-plotter/v3/MSI_For_Test/` and backup `.msi` folders) and `index.html` MSI Version Timeline update (deferred by Beer).
- **Precise Next Action:** Load a real `.msi` folder in `tools/antenna-msi-plotter/ACTIVE/msi_plotter.html` to inspect rendered polar dials, hover telemetry, manual tilt/read lines, and `Copy PNG` output; then decide whether to update `index.html` and commit.
- **Synchronization Gate:** Uncommitted working tree changes on `main` (`tools/antenna-msi-plotter/ACTIVE/`, `tools/antenna-msi-plotter/msi_plotter.html`, `PROJECT.md`, `docs/project-memory/HANDOFF.md`) await Beer's review and commit.

## Project Memory Companion Notes
Use this file as the entrypoint and summary. Keep durable detail in:

- [Detailed Handoff Checkpoint](docs/project-memory/HANDOFF.md) - MSI Plotter `ACTIVE` (V4) Drafting Paper redesign spec, tokens, F1 daylight palette, invariants, and swarm execution plan.
- [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md) - symptoms, root causes, fixes, validation, prevention.
- `docs/project-memory/DECISIONS.md` - not created yet.
- `docs/project-memory/FILE_MAP.md` - not created yet.
- `docs/project-memory/PREFERENCES_AND_UPGRADES.md` - not created yet.

## Key Decisions
- Map Drawer distance labels sit beside the segment, rotated to follow it, never on top of the line. Labels hide only when a segment is under 14 px on screen.

## Active Problems
- Map Drawer fixes have not been checked in a browser yet (organization laptop, so no headless browser).

## Architecture / Important Files
- `index.html` + `main_page_style.css` - landing hub.
- `tools/custom-tools/map_doodle.html` - Map Drawer (Leaflet 1.9.4 + Leaflet.Draw 1.0.4, Esri imagery, all in one file).
- `docs/product/PRODUCT.md`, `docs/product/DESIGN.md`, `docs/design/impeccable/` - product/design guidance.

## Preferences / Upgrade Notes
- Measurement labels must never hide the line they describe, including on very short segments.

## Workflow Rules for Agents
- Always read this file before planning or editing this project.
- Read only the companion notes relevant to the task.
- For meaningful project work, ensure both `PROJECT.md` and `docs/project-memory/ERROR_FIX_LOG.md` exist and that this file links to the error log.
- Update this file after meaningful current-state changes; keep it concise.
- Never store secrets, API keys, passwords, private tokens, or sensitive company data.

## Recent Work Log
Newest first.

- 2026-12-11 - Map Drawer distance-label font size `+` / `−` controls & multi-segment joint dots:
  - Changed: `tools/custom-tools/map_doodle.html` (added compact `−` / size readout / `+` stepper next to `Line` stepping `--label-font-size` between `8 px` and `22 px` with live `declutterLabels()`; added `addLineJointDots()` rendering 7 px white-fill / black-border dots at every internal joint of multi-segment polylines, linked to Eraser and Clear).
  - Validation: static script balance/handler/id check, `git diff --check`.
  - Next: Beer manual browser verification and GitHub Desktop review.

- 2026-12-09 - MSI Plotter `ACTIVE` (V4) Drafting Paper implementation (Variant 1 · Balanced Bench):
  - Created: `tools/antenna-msi-plotter/ACTIVE/` (`msi_plotter.html`, `css/style.css`, `js/parser.js`, `js/plotter.js`, `js/script.js`).
  - Changed: `tools/antenna-msi-plotter/msi_plotter.html` (redirect to `./ACTIVE/msi_plotter.html`), `PROJECT.md`, `docs/project-memory/HANDOFF.md`. Left `v1/`–`v3/` and `index.html` untouched.
  - Validation: `node --check`, `cmp -s` byte parity on `parser.js`/`script.js`, `plotter.js` diff audit, Node `vm` `copyPlotAsWhitePng` parity harness, DOM/CSS/WCAG contrast checks, `git diff --check`, and browser visual QA (`1440×900` & `390×844` empty state & controls).
  - Next: Manual browser QA with real `.msi` folders and optional `index.html` timeline update.
- 2026-12-09 - MSI Plotter `ACTIVE` (V4) Drafting Paper redesign planning & handoff:
  - Changed: `PROJECT.md`, `docs/project-memory/HANDOFF.md` (zero source/tool files modified).
  - Completed: read-only V3 audit, locked Option C + F1–F5 decisions, `/draw visual` 3-variant prototype, and detailed handoff checkpoint for home continuation.
- 2026-12-08 - Map Drawer bug-fix pass:
  - Changed: `tools/custom-tools/map_doodle.html` (16 fixes; see error log; committed locally in `f2c8df3`).
  - Validation: static script balance/handler/id check, `git diff --check`. Not yet checked in a browser.
  - Next: Beer checks by hand using the test steps in the error log.

## Pending Tasks
- **MSI Plotter `ACTIVE` (V4) Light Redesign (`tools/antenna-msi-plotter/ACTIVE/`):**
  - Status: Implemented (`Variant 1 · Balanced Bench`) and passed static/VM/empty-state browser QA.
  - Remaining: Beer manual browser QA with real `.msi` folders (`tools/antenna-msi-plotter/v3/MSI_For_Test/` and backup `.msi` folders) and optional `index.html` MSI Version Timeline update (`V3` + `V4 ACTIVE` nodes) when ready.
- **Map Drawer (`tools/custom-tools/map_doodle.html`):** Manual browser verification of the 2026-12-08 fixes (test steps in [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md)).

## Detailed Notes
- [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md)
