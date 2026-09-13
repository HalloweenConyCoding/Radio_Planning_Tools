# Tilt Calculator 3D Horizontal Beam Geometry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** Extend the ACTIVE Tilt Calculator from a side-view drawing to a perspective 3D building and horizontal -3 dB beam-edge model, while preserving the existing vertical-beam calculation contract.

**Architecture:** Add a lateral building-width input and a small 3D ray-intersection layer to the existing inline calculator. The current upper/main/lower vertical results remain available for VBW and the map preview; new left/right horizontal edge results use the main vertical tilt and HBW and feed the first canvas. Render the 3D scene with the existing 800x500 2D canvas using a deterministic perspective projection, so no third-party 3D dependency is required.

**Tech Stack:** Existing static HTML, inline JavaScript, Canvas 2D, existing calculator regression harness in Node.js, existing CSS and presentation motion.

**Spec:** User-approved geometry in this conversation; the current model and historical evidence are recorded in tools/tilt-calculator/ACTIVE/PROJECT_NOTES.md.

## Global Constraints

- Work only in tools/tilt-calculator/ACTIVE and the plan file unless a directly related shared test needs an update.
- Add Building Width (m); keep Building Distance, Building Depth, and Building Height as separate dimensions.
- Center the building footprint on the main-beam axis: lateral coordinates run from (-width/2) to (+width/2).
- Use the current positive-downward tilt convention and the current flat-ground datum.
- The main beam keeps the current total tilt: mechanical tilt + electrical tilt.
- Left and right -3 dB edge rays use the main beam tilt and horizontal offsets -HBW/2 and +HBW/2.
- A ray must choose its nearest valid ground, front, side, or roof intersection; an edge outside the building footprint continues to ground when a forward ground intersection exists.
- Preserve existing upper, main, and lower vertical results, VBW behavior, map preview inputs, IDs, site switch behavior, and the intrinsic 800x500 canvas.
- Do not add Three.js, a build step, or a remote runtime dependency.
- Use the existing calculation test harness and add tests before implementing new geometry.
- Do not dispatch agents or commit the shared worktree automatically; inspect the resulting diff and leave existing user changes intact.

## Geometry contract

Use world coordinates (x, y, z):

- x: forward distance from the antenna toward the building.
- y: left/right lateral position, with the main beam at y=0.
- z: height above ground.
- Antenna origin: (0, 0, HA).
- Building box: D <= x <= D+depth, -width/2 <= y <= width/2, 0 <= z <= height.

For vertical angle theta and horizontal edge offset phi:

~~~text
dx = cos(theta) * cos(phi)
dy = cos(theta) * sin(phi)
dz = -sin(theta)
point(t) = (dx * t, dy * t, HA + dz * t), t >= 0
~~~

Use phi = -HBW/2 for Left and phi = +HBW/2 for Right. A horizontal edge result must contain:

~~~js
{
  angle: number, azimuth: number,
  direction: { x: number, y: number, z: number },
  status: 'hit' | 'no_forward_hit',
  surface: 'ground' | 'front' | 'side-left' | 'side-right' | 'roof' | null,
  hitPoint: { x: number, y: number, z: number } | null,
  plotPoint: { x: number, y: number, z: number },
  rayParameter: number | null,
  reason: string
}
~~~

Candidate rules:

- Ground: t=(0-HA)/dz when dz<0, then accept finite t >= 0.
- Front: t=(D-0)/dx when dx>0, then accept the point only when y is within the building width and z is within the building height.
- Side-left/right: intersect y=+/- width/2 when the ray moves toward that side, then accept only when x is within the building depth interval and z is within the building height.
- Roof: t=(height-HA)/dz when dz is nonzero, then accept only when x and y are inside the building footprint.
- Choose the smallest non-negative candidate with the existing scale-aware tolerance and deterministic surface priority.
- If the edge misses the building footprint but reaches ground, its selected surface is ground; this is the beam too wide for the building outcome.
- If the ray points backward or continues upward without a finite forward surface, return no_forward_hit with a finite direction-only plot point and no physical hit point.

### Review updates before implementation

- User decision: add a dedicated `Building Width (m)` input and preserve the existing building inputs.
- User decision: add left/right horizontal results while keeping the existing upper/main/lower vertical result rows and map-preview contract.
- Intersection candidates must be accepted only with explicit finite checks (`Number.isFinite(t) && t >= 0`). Do not use an `inside(..., Infinity)` shortcut, because non-finite values must never reach the renderer.
- No-hit horizontal rays must use a concrete finite clipping helper based on returned plot bounds. The helper caps forward distance, lateral distance, and upward height, then returns a point with finite coordinates while leaving `hitPoint` null.
- The building is centered on the main-beam axis. An outward edge that is already outside the building width at the front plane is not promoted to a side hit before the front plane; the nearest valid candidate determines whether the edge lands on ground, roof, a building face, or no forward surface.

## File map

- Modify tools/tilt-calculator/ACTIVE/cell_coverage_calculator.html: add the width control, read and validate it, compute horizontal edge rays, publish their statuses, and render the perspective scene.
- Modify tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs: extend fixtures and regression coverage for width-dependent 3D intersections and finite drawing coordinates.
- Modify tools/tilt-calculator/ACTIVE/MAP_PREVIEW_TEST.cjs only if the calculator input snapshot or preserved vertical-result contract requires a static assertion update.
- Modify tools/tilt-calculator/ACTIVE/PROJECT_NOTES.md: record the new geometry contract, current test evidence, and any browser-rendering limitation.
- Do not create another stage-specific Markdown file.

---

### Task 1: Extend regression fixtures and write failing horizontal-edge tests

**Files:**
- Modify: tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs
- Test: tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs

**Interfaces:**
- Consumes: existing run(overrides, prior, siteType), beam(result, name), and canvas recorder.
- Produces: a horizontalBeam(result, name) helper that reads the fifth draw argument (`result.drawArgs[4][name]`), plus named regression cases for left/right geometry.

- [x] **Step 1: Add the new width fixture and accessor**

Add bwidth: '30' to the base object and add this helper after beam():

~~~js
function horizontalBeam(result, name) {
  assert.ok(result.drawArgs, 'expected a draw for horizontal ' + name);
  assert.ok(result.drawArgs[4], 'expected horizontal beam results');
  return result.drawArgs[4][name];
}
~~~

- [x] **Step 2: Add the width validation cases**

Extend the invalid input list with missing, zero, negative, and overflowing enabled-building width cases:

~~~js
{ bwidth: '', bdistance: '100' },
{ bwidth: '0', bdistance: '100' },
{ bwidth: '-30', bdistance: '100' },
{ bwidth: '1e309', bdistance: '100' },
~~~

Keep a blank-building case where invalid width is ignored when bdistance is empty, matching the existing blank-building isolation policy.

- [x] **Step 3: Add a ground-edge geometry test**

Add a test that uses HA=30, main tilt 30 degrees, HBW=60 degrees, and no building:

~~~js
function testHorizontalEdgesGround() {
  const result = run({ ha: 30, mtilt: 30, etilt: 0, hbw: 60, bdistance: '' });
  const left = horizontalBeam(result, 'left');
  const right = horizontalBeam(result, 'right');

  assert.equal(left.angle, 30);
  assert.equal(right.angle, 30);
  assert.equal(left.azimuth, -30);
  assert.equal(right.azimuth, 30);
  assert.equal(left.surface, 'ground');
  assert.equal(right.surface, 'ground');
  assertNear(left.hitPoint.x, 45, 1e-8, 'left ground x');
  assertNear(right.hitPoint.x, 45, 1e-8, 'right ground x');
  assertNear(Math.abs(left.hitPoint.y), 25.980762, 1e-6, 'left/right ground y');
  assertNear(left.hitPoint.z, 0, 1e-12, 'left ground z');
  assertNear(right.hitPoint.z, 0, 1e-12, 'right ground z');
}
~~~

- [x] **Step 4: Add wide-building and too-wide-building tests**

Add two cases with the same ray setup, a building at D=10, height=25, depth=30, and widths 20 and 10:

~~~js
function testHorizontalEdgesUseBuildingWidth() {
  const blocked = run({
    ha: 30, mtilt: 30, etilt: 0, hbw: 60,
    bdistance: 10, bheight: 25, bdepth: 30, bwidth: 20
  });
  assert.equal(horizontalBeam(blocked, 'left').surface, 'front');
  assert.equal(horizontalBeam(blocked, 'right').surface, 'front');

  const tooWide = run({
    ha: 30, mtilt: 30, etilt: 0, hbw: 60,
    bdistance: 10, bheight: 25, bdepth: 30, bwidth: 10
  });
  assert.equal(horizontalBeam(tooWide, 'left').surface, 'ground');
  assert.equal(horizontalBeam(tooWide, 'right').surface, 'ground');
}
~~~

- [x] **Step 5: Add no-hit and draw-finiteness coverage**

Use an upward main tilt and a backward main tilt to assert that each horizontal edge has a finite plotPoint, a null hitPoint, and the correct no_forward_hit status. Extend assertFiniteCanvas coverage through the returned horizontal beams.

- [x] **Step 6: Register the new tests and run them before implementation**

Add the new test functions to the tests array and run:

~~~text
/Users/beer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs
~~~

At the pre-implementation checkpoint, the existing 13 suites passed and the newly added suites failed because bwidth and horizontalBeams did not yet exist. The implementation was then restored and completed against the same tests.

### Task 2: Add Building Width to the calculator input and validation contract

**Files:**
- Modify: tools/tilt-calculator/ACTIVE/cell_coverage_calculator.html
- Modify: tools/tilt-calculator/ACTIVE/cell_coverage_calculator_style.css only if the new field requires a responsive grid rule

**Interfaces:**
- Consumes: existing input grid, readInputNumber(), calculatorInputSnapshot(), and validateInputs().
- Produces: finite inputs.bwidth and building.width available to geometry and rendering.

- [x] **Step 1: Add the semantic input**

Place the new control beside the other building dimensions:

~~~html
<div class="input-group">
    <label for="bwidth">Building Width (m)</label>
    <input id="bwidth" value="30" type="number" step="1">
</div>
~~~

The width means the left-to-right dimension of the building front. Keep bdepth as the front-to-back dimension.

- [x] **Step 2: Include width in snapshots and calculation reads**

Update both arrays/objects so map staleness and calculation use the same input set:

~~~js
// calculatorInputSnapshot()
['ha', 'mtilt', 'etilt', 'vbw', 'hbw',
 'bdistance', 'bheight', 'bwidth', 'bdepth']

// calculate()
bheight: readInputNumber('bheight'),
bwidth: readInputNumber('bwidth'),
bdepth: readInputNumber('bdepth')
~~~

- [x] **Step 3: Validate width only for an enabled building**

Inside the existing raw.bdistance !== null branch, require finite positive width and store it:

~~~js
if (!Number.isFinite(raw.bwidth) || raw.bwidth <= 0) {
    return { valid: false, error: "Building width must be a finite positive number when a building is enabled." };
}
const buildingEnd = raw.bdistance + raw.bdepth;
const halfWidth = raw.bwidth / 2;
if (!Number.isFinite(buildingEnd) || !Number.isFinite(halfWidth)) {
    return { valid: false, error: "Building geometry is too large to represent safely." };
}
building = {
    distance: raw.bdistance,
    height: raw.bheight,
    width: raw.bwidth,
    halfWidth,
    depth: raw.bdepth,
    end: buildingEnd
};
~~~

When bdistance is blank, do not validate or use width, height, or depth.

- [x] **Step 4: Verify input-level behavior**

Run the existing harness. Expected result: old vertical cases continue to pass, width-specific tests remain red until Task 3, and invalid enabled-building widths clear results without drawing.

### Task 3: Implement 3D horizontal edge intersections

**Files:**
- Modify: tools/tilt-calculator/ACTIVE/cell_coverage_calculator.html
- Test: tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs

**Interfaces:**
- Consumes: inputs.ha, inputs.hbw, validation.building, and the existing localTolerance() / finite clipping conventions.
- Produces: calculateHorizontalRayIntersection(ha, angle, azimuth, building) and horizontalBeams: { left, right }.

- [x] **Step 1: Implement the direction helper**

Add this inline helper before calculateCoverage():

~~~js
function horizontalRayDirection(angle, azimuth) {
    const angleRadians = toRadians(angle);
    const azimuthRadians = toRadians(azimuth);
    return {
        x: Math.cos(angleRadians) * Math.cos(azimuthRadians),
        y: Math.cos(angleRadians) * Math.sin(azimuthRadians),
        z: -Math.sin(angleRadians)
    };
}
~~~

- [x] **Step 2: Implement the candidate builder**

The function must reject backward rays when angle < -90 || angle > 90, then build finite candidates using the vector parameter:

~~~js
function pointAt(t, direction, ha) {
    return {
        x: direction.x * t,
        y: direction.y * t,
        z: ha + direction.z * t
    };
}
~~~

For each candidate, require finite t >= 0 and use local, dimension-scaled tolerance for inclusive boundaries. Candidate objects use { t, point, surface }.

- [x] **Step 3: Implement front, side, roof, and ground checks**

Use these exact checks:

~~~js
const groundT = -ha / direction.z;
if (direction.z < 0 && Number.isFinite(groundT) && groundT >= 0) {
    const point = pointAt(groundT, direction, ha);
    candidates.push({ t: groundT, point, surface: 'ground' });
}

if (building && direction.x > 0) {
    const frontT = building.distance / direction.x;
    const front = pointAt(frontT, direction, ha);
    if (inside(front.y, -building.halfWidth, building.halfWidth) &&
        inside(front.z, 0, building.height)) {
        candidates.push({ t: frontT, point: front, surface: 'front' });
    }
}

if (building && direction.y !== 0) {
    const sideY = direction.y < 0 ? -building.halfWidth : building.halfWidth;
    const sideT = sideY / direction.y;
    const side = pointAt(sideT, direction, ha);
    if (Number.isFinite(sideT) && sideT >= 0 &&
        inside(side.x, building.distance, building.end) &&
        inside(side.z, 0, building.height)) {
        candidates.push({
            t: sideT,
            point: side,
            surface: direction.y < 0 ? 'side-left' : 'side-right'
        });
    }
}

if (building && direction.z !== 0) {
    const roofT = (building.height - ha) / direction.z;
    const roof = pointAt(roofT, direction, ha);
    if (Number.isFinite(roofT) && roofT >= 0 &&
        inside(roof.x, building.distance, building.end) &&
        inside(roof.y, -building.halfWidth, building.halfWidth)) {
        candidates.push({ t: roofT, point: roof, surface: 'roof' });
    }
}
~~~

The inside(value, min, max) helper must use the existing scale-aware tolerance and must never turn a non-finite value into an accepted boundary.

For a ray with no accepted candidate, use an explicit finite endpoint helper. The exact helper is:

~~~js
function finiteHorizontalPlotPoint(ha, direction, plotBounds) {
    const { maxX, maxAbsY, maxZ } = plotBounds;
    const candidates = [plotBounds.clipDistance];
    if (direction.x > 0 && Number.isFinite(maxX)) candidates.push(maxX / direction.x);
    if (direction.y !== 0 && Number.isFinite(maxAbsY)) {
        candidates.push(maxAbsY / Math.abs(direction.y));
    }
    if (direction.z > 0 && Number.isFinite(maxZ)) {
        candidates.push((maxZ - ha) / direction.z);
    }
    const positiveFinite = candidates.filter((value) => Number.isFinite(value) && value > 0);
    const distance = Math.max(positiveFinite.length ? Math.min(...positiveFinite) : 1, 1e-9);
    return pointAt(distance, direction, ha);
}
~~~

`plotBounds.clipDistance` must be finite and positive (for example, twice the largest finite scene extent with a fixed finite fallback). The implementation must ensure the resulting `plotPoint.x`, `plotPoint.y`, and `plotPoint.z` are finite; it must not choose a negative or zero endpoint merely because the ray points backward or upward.

- [x] **Step 4: Choose the nearest candidate and define no-hit output**

Return the nearest candidate with deterministic priority front, side-left, side-right, roof, ground for equal t. For no candidate, return status: no_forward_hit, surface: null, and a finite direction-only plotPoint produced by a separate 3D clip helper.

- [x] **Step 5: Build the left/right result pair**

Inside calculateCoverage(inputs), retain the existing vertical beams and add:

~~~js
const horizontalBeams = {
    left: {
        angle: validation.angles.main,
        azimuth: -inputs.hbw / 2,
        color: 'blue'
    },
    right: {
        angle: validation.angles.main,
        azimuth: inputs.hbw / 2,
        color: 'green'
    }
};
for (const edge of Object.values(horizontalBeams)) {
    const intersection = calculateHorizontalRayIntersection(
        inputs.ha, edge.angle, edge.azimuth, validation.building
    );
    if (!intersection.valid) return intersection;
    Object.assign(edge, intersection);
}
result.horizontalBeams = horizontalBeams;
~~~

Keep result.beams.main as the existing vertical main beam for VBW and map-preview compatibility. Do not replace the existing vertical keys.

- [x] **Step 6: Include finite horizontal endpoints in plot bounds**

Include the horizontal hit or clip points when deriving the canvas extent. Track `maxX`, `maxAbsY`, and `maxZ` from the building and every vertical/horizontal endpoint, plus a finite positive `clipDistance`; pass these as `result.plotBounds`. Reject the result if any required bound is non-finite. Use the same bounds when creating no-hit horizontal `plotPoint` values so the renderer receives finite coordinates.

- [x] **Step 7: Run the geometry tests**

Run the bundled Node command from Task 1. Expected result: all existing suites and the new ground, building-width, too-wide, no-hit, and finite-output suites pass.

### Task 4: Render the perspective building and left/right beams

**Files:**
- Modify: tools/tilt-calculator/ACTIVE/cell_coverage_calculator.html
- Modify: tools/tilt-calculator/ACTIVE/cell_coverage_calculator_style.css only when the new width label or canvas needs an existing responsive adjustment
- Test: tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs

**Interfaces:**
- Consumes: result.beams, result.horizontalBeams, result.building, and finite plot bounds.
- Produces: a readable first-canvas scene with a mast, antenna, centered 3D building box, and center/left/right beam lines.

- [x] **Step 1: Change the draw adapter to accept horizontal beams**

Use optional arguments to keep direct callers safe while updating the production call:

~~~js
function draw(HA, beams, building, maxX, horizontalBeams = {}, plotBounds = null) {
    // clear and render the perspective scene
}
~~~

Update the call to:

~~~js
draw(inputs.ha, result.beams, result.building, result.plotExtent, result.horizontalBeams, result.plotBounds);
~~~

- [x] **Step 2: Add a deterministic perspective projection**

Use a single projection for all world points and consume `result.plotBounds` when choosing its frame:

~~~js
function projectPoint3D(point, frame) {
    return {
        x: frame.baseX + (point.x + point.y * frame.lateralSkew) * frame.scale,
        y: frame.baseY - point.z * frame.scale - point.y * frame.verticalSkew * frame.scale
    };
}
~~~

Compute frame.scale from `plotBounds.maxX`, `plotBounds.maxAbsY`, and `plotBounds.maxZ`, including building width/depth. Keep the existing Macro/Small input defaults and switching behavior, while using one final scale for x, y, and z so the box remains proportionate.

- [x] **Step 3: Draw the ground and building box**

Draw a restrained ground grid first. Draw the building faces in back-to-front order using the eight corners of the box. Use distinct translucent fills for front, side, and roof, and label the box with H=, W=, and D= values. The building width must be visible in the drawing.

- [x] **Step 4: Draw tower and antenna**

Draw the mast from (0,0,0) to (0,0,HA), then the antenna head at (0,0,HA). Keep the antenna origin clear because all three beam lines start there.

- [x] **Step 5: Draw center, left, and right beam lines**

- Center line: use the existing vertical main result converted to {x: hitPoint.x, y: 0, z: hitPoint.y}, or its finite clip point when there is no hit.
- Left/right lines: use each horizontal beam’s 3D hitPoint or finite 3D plotPoint.
- Draw end dots only for physical hits. Draw no dot for no_forward_hit.
- Label them Left -3dB, Main, and Right -3dB, including each beam’s angle and surface outcome where there is room.
- Add a translucent beam wedge only when its projected endpoints are finite; the three line paths remain the authoritative geometry.

- [x] **Step 6: Update result text for the new edge outcomes**

Keep the existing Upper/Main/Lower result rows for VBW. Add a clearly separated horizontal edge block using the existing result container and an explicit surface message for ground, front, roof, side-left, side-right, and no_forward_hit. The block must include each edge angle and signed azimuth, and must say when the edge continues to ground after missing the building width.

- [x] **Step 7: Extend the canvas recorder and run drawing checks**

If the renderer uses closePath(), save(), restore(), or fill(), add those methods to makeCanvas() in the regression harness. Assert every recorded numeric canvas argument is finite and assert that the draw calls contain a building width label plus three beam labels.

### Task 5: Update project notes and perform final verification

**Files:**
- Modify: tools/tilt-calculator/ACTIVE/PROJECT_NOTES.md
- Modify: tools/tilt-calculator/ACTIVE/MAP_PREVIEW_TEST.cjs only if static contracts require it

**Interfaces:**
- Consumes: final calculation behavior and test output.
- Produces: one current documentation record with the 3D geometry decision, test evidence, and review limitations.

- [x] **Step 1: Update the current-status section**

Record that the ACTIVE calculator now has a centered 3D building box, a Building Width input, and horizontal -3 dB left/right edge intersections using the main tilt.

- [x] **Step 2: Record the exact surface and miss behavior**

Document that edge rays first test the nearest building/ground/no-hit outcome. If an edge lies outside the building width, the building does not block it and the selected outcome becomes the forward ground landing when one exists.

- [x] **Step 3: Record compatibility decisions**

Document that VBW still controls the existing upper/main/lower vertical result set and the map preview continues to consume that set; HBW now additionally controls the left/right first-canvas edges.

- [x] **Step 4: Run the complete verification set**

Run:

~~~text
/Users/beer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node tools/tilt-calculator/ACTIVE/CALCULATION_LOGIC_TEST.cjs
/Users/beer/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node tools/tilt-calculator/ACTIVE/MAP_PREVIEW_TEST.cjs
git diff --check
~~~

Expected result: all calculation suites pass, the map preview beam-segment contract passes, and the diff has no whitespace errors.

- [x] **Step 5: Run static contract checks**

Verify that:

- id="bwidth" and its label exist exactly once.
- bwidth is read by calculate(), included in calculatorInputSnapshot(), and validated only when a building is enabled.
- horizontalBeams.left and horizontalBeams.right are created with the main angle and opposite HBW offsets.
- The canvas keeps width="800" and height="500".
- Existing vertical keys and map-preview helpers remain present.
- No external 3D dependency or perpetual animation loop was introduced.

- [x] **Step 6: Perform a browser smoke check when the local page can be rendered**

Open the ACTIVE calculator and verify these exact scenarios:

- No building, downward main tilt: left/right land symmetrically on ground.
- Wide building: both edges hit the building when their lateral points are inside its width.
- Narrow building: the edge rays miss the building footprint and continue to ground.
- Upward and backward cases show finite direction-only lines without fake landing dots.
- Existing Macro/Small switching and map preview still operate.

If the local-file browser policy prevents visual inspection, record that limitation in PROJECT_NOTES.md and rely on the instrumented canvas assertions without claiming visual verification.

## Self-review

- Spec coverage: Tasks 1-3 cover the input, vector formulas, nearest-surface logic, building-width gate, and no-hit behavior. Task 4 covers the 3D scene and result messaging. Task 5 covers documentation, compatibility, and verification.
- Placeholder scan: every implementation step names a file, function, property, or assertion and includes concrete code or exact behavior.
- Type consistency: horizontalBeams is produced by calculateCoverage(), passed as the fifth optional draw() argument, and read by the test helper and renderer. building.width and building.halfWidth are produced by validation and consumed by geometry and rendering.
