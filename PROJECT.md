# PROJECT.md

## Current State
Coverage Planning Tools: a static, local-first hub (`index.html`) linking radio-planning tool pages under `tools/`. Live tools: Tilt Calculator (ACTIVE = V8), MSI Plotter, Map Drawer (`tools/custom-tools/map_doodle.html`), Power Unit Converter.

Map Drawer got a bug-fix pass on 2026-12-08 covering its tools, colour picker, search, and distance-label placement. Only static checks have been run so far; it still needs a manual check in a browser.

## Current Goal
1. Complete the MSI Plotter `ACTIVE` (V4) Drafting Paper light-tone redesign at home (pick Variant 1/2/3 + confirm `index.html` timeline scope, then run implementation swarm per [Detailed Handoff Checkpoint](docs/project-memory/HANDOFF.md)).
2. Beer to check the 2026-12-08 Map Drawer fixes by hand in a browser.

## Latest Handoff / Resume Checkpoint
- **Date / Status:** `2026-12-09` — `Idle; project unfinished` (safe to resume on home laptop after pull)
- **Repo / Branch / Commit:** `Radio_Planning_Tools` on ordinary `main` (base commit `f2c8df3`, `update drawing logic`)
- **`AUTO_RESUME_ELIGIBLE:`** `NO` — design planning and the `/draw visual` prototype are finished, but Beer has not yet chosen Variant 1/2/3, confirmed `index.html` timeline scope, or given explicit execution authorization to create `tools/antenna-msi-plotter/ACTIVE/`.
- **Original Objective:** Redesign MSI Plotter into a light-tone theme (`Option C: Drafting Paper`) inside a new `tools/antenna-msi-plotter/ACTIVE/` (V4) folder beside untouched `v3/`, keeping all plotting/parsing logic and `copyPlotAsWhitePng` export behavior unchanged.
- **Completed & Verified:**
  - Read-only audit of `tools/antenna-msi-plotter/v3/` and CONY/Impeccable guidelines.
  - Locked Option C (Drafting Paper palette, `Sora` + `IBM Plex Mono`) + F1–F5 decisions (daylight-safe trace palette + `#C2410C` `-3 dB`/guides; `ACTIVE/` beside `v3/` + root redirect update; sticky topbar + wired Bands menu; title `MSI Pattern Plotter · V4`; omit V3 `reference/` & `.msi` test folders from `ACTIVE/`).
  - Delivered interactive `/draw visual` prototype with 3 variants (Balanced Bench, High-Density Lab, Blueprint Sheet) — zero code or tool files modified in repo.
- **In Progress / Unfinished:** `tools/antenna-msi-plotter/ACTIVE/` has not been created yet; Variant 1/2/3 choice and `index.html` timeline decision remain open.
- **Precise Next Action (at home):** Pull `main`, review [Detailed Handoff Checkpoint](docs/project-memory/HANDOFF.md), pick Variant 1/2/3 + `index.html` timeline choice, and authorize launching the implementation swarm (`markup-ux`, `theme-css`, `plot-theme`, `verifier`).
- **Synchronization Gate:** Review, commit, and push `PROJECT.md` and `docs/project-memory/HANDOFF.md` in GitHub Desktop on the office laptop before pulling on the home laptop.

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

- 2026-12-09 - MSI Plotter `ACTIVE` (V4) Drafting Paper redesign planning & handoff:
  - Changed: `PROJECT.md`, `docs/project-memory/HANDOFF.md` (zero source/tool files modified).
  - Completed: read-only V3 audit, locked Option C + F1–F5 decisions, `/draw visual` 3-variant prototype, and detailed handoff checkpoint for home continuation.
- 2026-12-08 - Map Drawer bug-fix pass:
  - Changed: `tools/custom-tools/map_doodle.html` (16 fixes; see error log; committed locally in `f2c8df3`).
  - Validation: static script balance/handler/id check, `git diff --check`. Not yet checked in a browser.
  - Next: Beer checks by hand using the test steps in the error log.

## Pending Tasks
- **MSI Plotter `ACTIVE` (V4) Light Redesign (`tools/antenna-msi-plotter/ACTIVE/`):**
  - Status: Planned & prototyped; awaiting Beer's Variant 1/2/3 pick, `index.html` timeline scope choice, and explicit execution authorization at home (plan saved in [Detailed Handoff Checkpoint](docs/project-memory/HANDOFF.md); saved plan does not authorize execution).
  - Scope: Create `ACTIVE/` (`msi_plotter.html`, `css/style.css`, `js/parser.js`, `js/plotter.js`, `js/script.js`), update `tools/antenna-msi-plotter/msi_plotter.html` redirect, keep `v3/` and all plotting/`copyPlotAsWhitePng` behavior intact.
  - Validation: `node --check`, byte-parity for `parser.js`/`script.js`, Node `vm` export-parity harness for `copyPlotAsWhitePng`, DOM/CSS/contrast checks, `git diff --check`, and manual browser QA.
- **Map Drawer (`tools/custom-tools/map_doodle.html`):** Manual browser verification of the 2026-12-08 fixes (test steps in [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md)).

## Detailed Notes
- [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md)
