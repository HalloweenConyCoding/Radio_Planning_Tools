# PROJECT.md

## Current State
Coverage Planning Tools: a static, local-first hub (`index.html`) linking radio-planning tool pages under `tools/`. Live tools: Tilt Calculator (ACTIVE = V8), MSI Plotter, Map Drawer (`tools/custom-tools/map_doodle.html`), Power Unit Converter.

Map Drawer got a bug-fix pass on 2026-12-08 covering its tools, colour picker, search, and distance-label placement. Only static checks have been run so far; it still needs a manual check in a browser.

## Current Goal
Beer to check the Map Drawer fixes by hand in a browser, then review and commit in GitHub Desktop.

## Project Memory Companion Notes
Use this file as the entrypoint and summary. Keep durable detail in:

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

- 2026-12-08 - Map Drawer bug-fix pass:
  - Changed: `tools/custom-tools/map_doodle.html` (16 fixes; see error log).
  - Validation: static script balance/handler/id check, `git diff --check`. Not yet checked in a browser.
  - Next: Beer checks by hand using the test steps in the error log.

## Pending Tasks
- None recorded.

## Detailed Notes
- [Error and Fix Log](docs/project-memory/ERROR_FIX_LOG.md)
