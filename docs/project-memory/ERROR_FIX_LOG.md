# Error and Fix Log

## Purpose

Track errors, root causes, fixes, validation, and prevention notes so repeated mistakes do not recur across sessions.

## Rules

- Record meaningful bugs, workflow errors, failed assumptions, and fixes.
- Prefer root cause over symptom-only notes.
- Keep entries concise and link larger evidence only when needed.
- Do not store secrets, credentials, private tokens, or sensitive company data.

## Error / Fix Entries

Newest first.

### 2026-12-08 - Map Drawer: close parallel lines had swapped / inner-side labels

- Owner / agent: CONY (direct execution)
- Status: fixed (static checks only; awaiting browser reload)
- Symptom: when two lines were drawn close together, the first line's label sat between the two lines (or on top of the second line) and the second line's label flipped across to the opposite side, making the two labels visually swapped relative to their lines.
- Root cause: `declutterLabels()` placed labels greedily oldest-first starting from `side = +1` (above) without checking where neighboring line segments lay or penalizing label-over-line intersections; the first line's label locked onto the inner gap before the second line existed and never yielded on a second pass.
- Fix: upgraded `declutterLabels()` to: (1) compute each segment's natural **outer side** (`preferredOuterSide`) away from nearby segments within 90 px, (2) heavily penalize candidates whose bounding box intersects any other drawn line segment (`rectHitsSegment`), and (3) run a 2-pass relaxation over all labels together whenever a line is added, erased, or zoomed so earlier lines automatically flip outward when a new line is drawn beside them.
- Manual test: draw a lower line first, then draw a parallel upper line right above it — the lower line's label flips below its own line and the upper line's label stays above its own line (no swapped labels, no label sitting on top of the other cyan line).

### 2026-12-08 - Map Drawer: nearby line distance labels overlapping each other

- Owner / agent: CONY (direct execution)
- Status: fixed (static checks only; not yet checked in a browser)
- Symptom: drawing multiple lines close together caused their distance labels to stack on top of one another and become unreadable.
- Root cause: every label used the exact same fixed offset (`-50% - 5px`) on one side of its segment midpoint with no collision check against existing labels.
- Fix: added `declutterLabels()` with CSS custom properties (`--seg-side`, `--seg-push`, `--seg-slide`). Labels are placed oldest-first and test candidate positions around their segment (flipping above/below the line, sliding up to 30% / 40 px along the segment, and stepping outward by `0, 8, 16, 26, 38 px`) until keeping a 3 px gap (`LABEL_GAP_PX`) from placed labels (or picking minimum overlap). Re-runs on line creation, zoom change, and eraser deletion.
- Manual test: draw two or three parallel lines very close together; their labels should alternate sides or step outward so none overlap, and snap back closer if one line is erased.

### 2026-12-08 - Map Drawer: no way to finish a line; right-click opened the browser menu

- Owner / agent: CONY (direct execution)
- Status: fixed (static checks only; not yet checked in a browser)
- Symptom: in Line mode every click adds a point and there was no visible way to finish. Right-click showed Chrome's context menu (reported with a screenshot), and it also dropped an extra point.
- Root cause: Leaflet.Draw finishes a line only by clicking the last vertex (there's no toolbar here), it ignores which mouse button was pressed, and the page never handled `contextmenu`.
- Fix: capture-phase `contextmenu` handler, active only while a tool is selected. Line with 2+ points: `completeShape()`, then the tool re-arms for the next line. Line with 1 point: that point is dropped. Nothing in progress (or Pen/Eraser): the tool is deselected. Right-button `mousedown`/`mouseup` are stopped in the capture phase so they never add a point. Status bar hint: "right-click to finish". With no tool selected, the browser menu is unchanged.
- Manual test: Line, click 3 points, right-click (line finishes with labels, no menu); right-click again (Line tool deselected); with no tool, right-click (normal browser menu).

### 2026-12-08 - Map Drawer tool glitches and distance labels covering lines

- Owner / agent: CONY (direct execution; the runtime could not honor the `gpt-6-luna` worker spawn)
- Status: fixed (static checks only; not yet checked in a browser)
- File: `tools/custom-tools/map_doodle.html`
- Symptoms, root causes and fixes:
  1. Distance label covers a short line. The label sat on the midpoint, and Leaflet's default 12 px icon box pushed it off-centre (down and right). Fix: a zero-size anchor at the midpoint; the label is centred, rotated along the segment (kept upright), and offset to the side. It hides when the segment is under 14 px on screen (rechecked on zoom).
  2. Labels blocked clicks while drawing. Fix: labels ignore the pointer except in Eraser mode.
  3. Color picked before arming Line was ignored. `applyColor` only updated the drawer when Line was active. Fix: always update it, and recolour the line being drawn.
  4. Esc killed the Line tool but the button stayed highlighted. Leaflet.Draw's Esc cancel disables the handler. Fix: re-arm on `draw:drawstop` while Line is selected. Esc once cancels the line being drawn; Esc again deselects the tool.
  5. Vertices could be dragged mid-draw. The `_createMarker` override set `draggable: true`: the dot moved but the line did not, and the click that finishes the line was lost. Fix: vertices are no longer draggable.
  6. A single Pen tap left an invisible one-point line that could not be erased. Fix: strokes with fewer than 2 points are dropped.
  7. Pen did not work on touch screens (mouse events only). Fix: pointer events with pointer capture, plus `touch-action: none` in Pen/Eraser mode.
  8. Eraser did not work on touch screens. Fix: a `click` handler for tap-to-erase.
  9. Shift+drag while drawing with Pen started a box zoom. Fix: box zoom is disabled while any tool is active.
  10. Search pins piled up, could not be erased, and Clear left them. Fix: a dedicated layer with one pin; the Eraser and Clear both remove it.
  11. Bad search input threw an "Invalid LatLng" error or broke the map (e.g. `13.9, abc`, `200, 100`). Fix: input is validated (lat within ±90, lng within ±180, exactly 2 numbers); a red border and a status message show on error.
  12. Enter did not trigger search. Fix: Enter now runs the search.
  13. Typed RGB values were not clamped (R=300 gave a garbage colour), and the RGB and hex fields fell out of sync. Fix: values are clamped to 0-255, the other field updates, the field is tidied on blur, and 3-digit hex is accepted.
  14. Colour picker did not work on touch, and its 1 px border made the 150 px canvas measure 152 px. Fix: pointer events, and `box-sizing: border-box`.
  15. The lock button said "Unlock Map" while the map was unlocked. Fix: the label now names the action ("Lock Map" / "Unlock Map"), with `aria-pressed`.
  16. On narrow screens the toolbar overlapped the lock button. Fix: a media query at 640 px or narrower.
- Validation: tokenizer check (brackets, strings, regex, all onclick handlers and element ids resolve), and `git diff --check` is clean. No browser check yet (organization laptop rule). Manual test steps: draw a short 2-click line at zoom 19 (label sits beside the line); pick red, then click Line (line is red); click Line, place 2 points, press Esc, then click the map (tool still works); tap with Pen and no drag, then Eraser over the spot (no ghost); search `13.9, abc` (red border, no error).
- Prevention note: Leaflet.Draw handlers can turn themselves off (Esc, finishing a shape). Keep the UI in sync with `draw:drawstop`, not with assumptions in our own code.
- Related files / commands: `tools/custom-tools/map_doodle.html`
