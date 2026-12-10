# Handoff Checkpoint — MSI Plotter `ACTIVE` (V4) Drafting Paper Redesign

## 1. Checkpoint Metadata

- **Date:** 2026-12-09
- **Project / Repo:** `Radio_Planning_Tools` (Coverage Planning Tools)
- **Branch / Worktree:** `main` (ordinary `main` checkout; single worktree)
- **Base Commit:** `257921b` (`2026-12-09`, `plan for implement on MSI plotter V4`)
- **Work Status:** `Implemented (Variant 1 · Balanced Bench); awaiting manual .msi folder QA`
- **`AUTO_RESUME_ELIGIBLE:`** `NO` — Beer chose **Variant 1 · Balanced Bench**, deferred `index.html` timeline update ("not yet"), and authorized implementation on `2026-12-09`. `tools/antenna-msi-plotter/ACTIVE/` and the redirect in `tools/antenna-msi-plotter/msi_plotter.html` are implemented and verified.

---

## 2. Locked User Decisions (Confirmed 2026-12-09)

1. **Theme & Palette — Option C: Drafting Paper** (Cream Vellum light-tone):
   - Clean engineering aesthetic aligned with `docs/product/PRODUCT.md` and `docs/product/DESIGN.md`.
   - Typography: `Sora` (UI/headings) + `IBM Plex Mono` (`tabular-nums` for frequencies, angles, tilt/gain telemetry).
   - Remove all CRT scanlines, `@keyframes` animations, `steps()` transitions, `Press Start 2P` / `VT323` / `Share Tech Mono` fonts, decorative `reference/` PNGs, and thick side-stripe borders (`border-left > 1px`).
2. **F1 — Trace & Reference Colors (Daylight-Safe):**
   - `copyPlotAsWhitePng` in `plotter.js` builds export traces from `plotDiv.data`, so on-screen trace and reference-line colors flow into the copied PNG.
   - Use a daylight-safe high-contrast 10-color trace ramp (zero red collision) and `#C2410C` (Burnt Orange) for the `-3 dB` dotted ring and manual guide lines so both the cream on-screen dial and the white exported PNG are crisp and readable.
   - `copyPlotAsWhitePng` behavior, white background, `1300x1300 @ scale 2` resolution, line widths (`3` / `1.8`), no-legend layout, and clipboard/download fallback remain **100% identical**.
3. **F2 — Folder Location:**
   - Create `tools/antenna-msi-plotter/ACTIVE/` beside `v3/` (leaving `v1/`, `v2/`, and `v3/` 100% untouched).
   - Update `tools/antenna-msi-plotter/msi_plotter.html` redirect from `./v3/msi_plotter.html` to `./ACTIVE/msi_plotter.html`.
4. **F3 — Navigation Structure:**
   - Replace V3's 230 px left sidebar (which held 5 dead `href="#"` links: Dashboard, Calibration, Exports, Settings, About) with a **sticky full-width topbar** (`--bg-rail` `#EDE7DB`) containing the brand title, wired **Bands ▾** jump menu (`#frequencyNavTrigger` + `#frequencyFlyout` dropping down below the trigger), and Status / Last Scan chips.
5. **F4 — Page Title:**
   - `MSI Pattern Plotter · V4` (replacing V3's stale `MSI Beam Observatory v2`).
6. **F5 — Decorative Assets & Test Data:**
   - Do **not** copy V3's `reference/` PNGs or heavy `.msi` test/backup folders into `ACTIVE/` (`v3/` keeps them safely).

---

## 3. Drafting Paper Design System & CSS Token Spec

### `:root` Tokens (`ACTIVE/css/style.css`)

```css
:root {
  /* Surfaces */
  --bg-canvas: #F6F3EC;
  --bg-rail: #EDE7DB;
  --bg-surface: #FDFBF7;
  --bg-dial: #FAF7F0;
  --border-subtle: #DDD4C3;
  --border-strong: #B8AC96;
  --grid-dial: #D1C7B7;

  /* Ink */
  --ink: #1C2536;
  --ink-muted: #5C6470;
  --ink-faint: #8A8F98;          /* disabled/placeholder only */

  /* Accents */
  --accent: #1E3A5F;             /* Drafting Navy, primary action */
  --accent-hover: #172E4C;
  --accent-active: #11233A;
  --accent-soft: #ECF2F9;
  --brass: #B45309;              /* secondary / active band */
  --brass-soft: #FEF3C7;
  --ok: #166534;
  --ok-soft: #DCFCE7;
  --warn: #B45309;
  --warn-soft: #FEF3C7;
  --alert: #C2410C;              /* -3 dB / guide lines / alert state */
  --alert-soft: #FFEDD5;

  /* Focus */
  --focus-ring: 0 0 0 2px var(--bg-surface), 0 0 0 4px var(--accent);

  /* Type */
  --font-ui: "Sora", "Segoe UI", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", "Cascadia Mono", Consolas, monospace;

  /* Shape & depth */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 10px;
  --shadow-card: 0 1px 0 rgba(28, 37, 54, 0.04), 0 1px 3px rgba(28, 37, 54, 0.06);
  --shadow-pop: 0 8px 24px rgba(28, 37, 54, 0.12), 0 2px 6px rgba(28, 37, 54, 0.08);

  /* Spacing (4px base) */
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-5: 24px;
  --sp-6: 32px;

  /* Motion */
  --ease: cubic-bezier(0.2, 0.7, 0.2, 1);
  --dur-fast: 120ms;
  --dur: 180ms;
}
```

### Fonts, Typography & UI Guardrails

- **Google Fonts URL (`ACTIVE/msi_plotter.html`):** `family=Sora:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap` (with system/monospace fallback offline).
- **Type Scale:**
  - App title (`.brand-name`): Sora `18px/24px`, `600`.
  - Kickers / field labels (`.brand-kicker`, `.field-label`, `.chip-label`, `.summary-key`, `.meta-key`, `.manual-label`, `.last-updated-label`): Sora `11px/16px`, uppercase, `+0.06em`, `600`.
  - Body / help (`small`, `.manual-help`, `.freq-subtitle`, `.ops-note li`): Sora `13px/20px`, `400`.
  - Controls (buttons, `.toggle-row`, `.tilt-option`): Sora `13px/18px`, `500`.
  - Panel titles (`.plot-stage-title`, `.section-title`): Sora `14px/20px`, `600`.
  - Band title (`.freq-title`): IBM Plex Mono `22px/28px`, `600`, `tabular-nums`.
  - Telemetry (`.chip-value`, `.summary-value`, `.meta-value`, `.frequency-label`, `.last-updated-value`, `.folder-selection-info`, `.filter-hint`, `.scan-status-token`, number inputs): IBM Plex Mono `13px/18px`, `500`, `tabular-nums`.
- **Impeccable Side-Stripe Guardrail:** Do **not** use `border-left > 1px` on `.section-title` or `.frequency-flyout-item.is-current`. Use full `1px` borders, `--brass-soft` background tint, and an `8px` leading circle dot (`--brass` or `--alert`) instead.
- **Pure-CSS Empty State:** Place `.empty-state` immediately after `#plotsContainer` and hide it with `.plots-container:not(:empty) + .empty-state { display: none; }` (no JS edits, no `:has()`).
- **Motion & Accessibility:** Color/border/shadow transitions only at `120ms`/`180ms`; zero `@keyframes` or `steps()`; include `@media (prefers-reduced-motion: reduce)` resetting transitions to `0ms` and visible `--focus-ring` on every interactive control.
- **Responsive Breakpoints:**
  - `>=1440px`: 4-col deck (`minmax(320px,1.6fr) minmax(200px,.9fr) minmax(220px,1fr) auto`), 2-col plots, `.plot` `590px`, 4-col meta-strip, 6-col read-grid.
  - `1120–1439px`: 2-col deck (folder spans 2), 2-col plots, `.plot` `540px`, 3-col meta-strip, 3-col read-grid.
  - `760–1119px`: topbar wraps, 2-col deck, 1-col plots, `.plot` `520px`, 2-col meta-strip, 3-col read-grid.
  - `<760px`: stacked, flyout `width: min(100vw - 24px, 340px)`, 1-col deck, 1-col plots, `.plot` `420px`, 1-col meta-strip, 2-col read-grid (`1-col <480px`).

---

## 4. F1 Daylight-Safe Polar Colors & `plotter.js` Exact Hunks

Change `ACTIVE/js/plotter.js` (copied from `v3/js/plotter.js`) **only** in these places:
1. **`buildPlotData` (L100):** `theme: "dark"` → `theme: "paper"`.
2. **`buildPolarLayout` (L208–232):** replace binary `dark ? ... : ...` with a `THEMES` lookup:
   - `paper`: `{ paper: "#FDFBF7", plot: "#FAF7F0", font: "#1C2536", muted: "#5C6470", grid: "#D1C7B7", line: "#B8AC96", hoverBg: "#FDFBF7", hoverBorder: "#1E3A5F", hoverFont: "#1C2536" }`
   - `light`: keep byte-identical (`#ffffff`, `#ffffff`, `#101828`, `#334155`, `#cbd5e1`, `#94a3b8`, `#ffffff`, `#334155`, `#101828`).
   - `dark`: keep intact as fallback.
3. **Trace & Reference Colors (F1):**
   - `getTraceColor` (L357–377): 10-color daylight ramp `["#1E3A8A", "#0F766E", "#7C3AED", "#B45309", "#0369A1", "#15803D", "#A21CAF", "#4338CA", "#4D7C0F", "#334155"]`, overflow `hsl(${hue}, 70%, 38%)`.
   - `-3 dB` circle (L82): `#C2410C` (dot, width `1.2` unchanged).
   - Manual guide trace (L338): `#C2410C` (solid, width `2.2` unchanged).

---

## 5. Three `/draw visual` Refinement Variants (Pending Beer's Pick)

1. **Variant 1 · Balanced Bench *(Recommended)*:** `max-w 1520px`, `p-5` / `gap-4` rhythm, `1px #DDD4C3` borders, subtle card shadow, ivory band header (`#FDFBF7`), separate bordered meta cells (`#F6F3EC`).
2. **Variant 2 · High-Density Lab:** `max-w 1600px`, tighter `p-3` / `gap-2` spacing, crisp `1px #B8AC96` hairline borders, `#FAF7F0` tinted band header — maximizes polar chart height above the fold on 13–14" laptops.
3. **Variant 3 · Blueprint Sheet:** `max-w 1480px`, framed `2px #B8AC96` outer card border, `#EDE7DB` recessed band header strip, joined tabular metadata grid.

---

## 6. Protected Invariants & DOM/CSS Contract

- **`ACTIVE/js/parser.js`:** byte-identical copy of `v3/js/parser.js` (zero edits).
- **`ACTIVE/js/script.js`:** byte-identical copy of `v3/js/script.js` (zero edits).
- **`ACTIVE/js/plotter.js` frozen ranges:** `preparePatternData` (L4–21), trace/customdata/hovertemplate logic (L31–71), `renderPlot` (L107–126), **`copyPlotAsWhitePng` (L128–197)**, polar layout geometry/margins/domain/ticks/radial range `[-35, 0]` (L234–292), `makeAngleTicks`, `make3dBCircle`, `makeManualGuideTrace` math (L295–343), and helpers (L345–411).
- **Plotly CDN:** keep `https://cdn.plot.ly/plotly-2.35.2.min.js`. Zero new JS files or external dependencies.
- **Required DOM IDs (`script.js` contract):**
  - Static: `folderInput` (`type="file" webkitdirectory directory multiple accept=".msi,.txt"`), `rotateToggle` (`checked`), `plotBtn`, `folderSelectionInfo`, `status`, `plotsContainer`, `globalSummary`, `observatoryStatusText`, `scanSummaryText`, `scanUpdatedText`, `frequencyNavTrigger` (`aria-haspopup="menu" aria-expanded="false"`), `frequencyFlyout` (`role="menu"`, next sibling inside `.freq-nav-cluster`), `frequencyFlyoutList`, `frequencyFlyoutCount`, `sumSelected`, `sumUsed`, `sumFreq`, `sumPlots`, `sumTilt`, `tiltFilterBtn` (`aria-controls="tiltPanel"`), `tiltPanel` (starts with `.hidden`), `tiltAllBtn`, `tiltNoneBtn`, `tiltList`, `tiltHint`.
  - Dynamic (generated by `script.js`): `freq-panel-${freq}`, `manual-${freq}-${field}`.
- **Required CSS classes:**
  - New static classes: `app-shell, app-topbar, brand, brand-mark, brand-kicker, brand-name, topbar-nav, freq-nav-cluster, freq-nav-trigger, freq-nav-count, topbar-status, status-chip, scan-chip, chip-label, chip-value(.is-good/.is-warn/.is-bad), chip-subvalue, app-main, command-deck, deck-grid, deck-field(.wide/.tilt-filter-box/.action-field), field-label, folder-picker-row, folder-input-native, folder-picker-trigger, folder-selection-info, folder-access-note, toggle-row, tilt-toolbar, filter-hint, tilt-panel, tilt-panel-actions, tilt-list, small-btn, deck-readout, global-summary, scan-status-token, summary-item, summary-key, summary-value, ops-note(+summary/ul), plots-container, empty-state, empty-state-title, empty-state-body, hidden, sr-only`.
  - Frozen JS-generated classes (from `script.js`): `frequency-flyout(.is-open), frequency-flyout-head, frequency-flyout-list, frequency-flyout-item(.is-current), frequency-node, frequency-label, frequency-meta, frequency-empty, tilt-option, tilt-empty, freq-console, freq-head, freq-title-wrap, freq-star, freq-title, freq-subtitle, freq-actions, last-updated, last-updated-label, last-updated-value, plot-stage, plot-stage-panel, plot-stage-head, plot-stage-title, copy-btn, plot-wrap, plot, meta-readout, meta-strip, meta-cell, meta-key, meta-value, integrated-section, section-title, manual-tilt-grid, manual-tilt-item, manual-label, manual-tilt-input, manual-help, manual-read-grid, manual-read-item, manual-input, manual-line-rail, manual-line-actions` (`.freq-star { display: none; }`).

---

## 7. Swarm Execution & Verification Plan (Home Resume)

1. **Bootstrap:** copy `v3/js/parser.js` and `v3/js/script.js` verbatim into `tools/antenna-msi-plotter/ACTIVE/js/`, and copy `v3/js/plotter.js` into `ACTIVE/js/plotter.js` as base.
2. **Parallel non-colliding swarm workers on `main`:**
   - `markup-ux`: write `tools/antenna-msi-plotter/ACTIVE/msi_plotter.html` + update `tools/antenna-msi-plotter/msi_plotter.html` redirect to `./ACTIVE/msi_plotter.html` (and update `index.html` MSI Version Timeline only if Beer confirms).
   - `theme-css`: write `tools/antenna-msi-plotter/ACTIVE/css/style.css` implementing Drafting Paper tokens + Beer's chosen Variant (1, 2, or 3).
   - `plot-theme`: apply only the §4 color/theme hunks to `tools/antenna-msi-plotter/ACTIVE/js/plotter.js`.
   - `verifier` (read-only):
     - `node --check` on `ACTIVE/js/parser.js`, `plotter.js`, `script.js`.
     - Byte-equality check: `ACTIVE/js/parser.js` == `v3/js/parser.js` and `ACTIVE/js/script.js` == `v3/js/script.js`.
     - Diff audit on `ACTIVE/js/plotter.js` vs `v3/js/plotter.js`: only allowed theme/color hunks; zero diff in `copyPlotAsWhitePng` (L128–197).
     - Node `vm` export-parity harness comparing `v3/js/plotter.js` vs `ACTIVE/js/plotter.js` (`copyPlotAsWhitePng` layout, size, widths, and download fallback identical; only `line.color` matches F1 daylight palette).
     - DOM ID & class-contract parity check + CSS balanced-brace & forbidden-token grep (`Press Start|VT323|Share Tech|scanline|@keyframes|steps(|reference/asset_pack|#33ff66`).
     - WCAG contrast check (`>=4.5:1` text, `>=3:1` graphics) + `git diff --check`.
3. **Manual Browser QA (Beer at home):** test `ACTIVE/msi_plotter.html` against `tools/antenna-msi-plotter/v3/MSI_For_Test/` and backup `.msi` folder (empty state, auto-plot, Bands jump menu, Tilt filter, Auto tilt & manual offset, Manual read lines, hover telemetry, `Copy PNG` H/V white-background clipboard & download fallback, keyboard focus, desktop/mobile widths, reduced motion).

---

## 8. Unresolved Decisions & Home Resume Steps

1. Pick `/draw visual` variant: **1 (Balanced Bench, rec.)**, **2 (High-Density Lab)**, or **3 (Blueprint Sheet)**.
2. Confirm whether to also update `index.html` MSI Version Timeline (adding `V3` + `V4 ACTIVE` nodes) alongside `tools/antenna-msi-plotter/msi_plotter.html`.
3. Authorize swarm implementation when ready at home.
