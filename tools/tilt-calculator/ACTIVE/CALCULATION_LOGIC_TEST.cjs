const assert = require('assert/strict');
const fs = require('fs');
const vm = require('vm');

const htmlPath = __dirname + '/cell_coverage_calculator.html';
const html = fs.readFileSync(htmlPath, 'utf8');
const source = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((script) => script.includes('function calculate()'));

const base = {
  ha: '33',
  mtilt: '2',
  etilt: '3',
  vbw: '6.5',
  hbw: '66',
  bdistance: '',
  bheight: '50',
  bdepth: '30',
  bwidth: '30'
};

function makeCanvas() {
  const calls = [];
  const context = {
    calls,
    clearRect(...args) { calls.push(['clearRect', ...args]); },
    setLineDash(...args) { context.dash = args[0].slice(); calls.push(['setLineDash', ...args]); },
    beginPath(...args) { calls.push(['beginPath', ...args]); },
    moveTo(...args) { calls.push(['moveTo', ...args]); },
    lineTo(...args) { calls.push(['lineTo', ...args]); },
    stroke(...args) { calls.push(['stroke', context.strokeStyle, context.lineWidth, context.dash || [], ...args]); },
    fillRect(...args) { calls.push(['fillRect', ...args]); },
    strokeRect(...args) { calls.push(['strokeRect', ...args]); },
    arc(...args) { calls.push(['arc', ...args]); },
    fill(...args) { calls.push(['fill', context.fillStyle, ...args]); },
    fillText(...args) { calls.push(['fillText', ...args]); },
    closePath(...args) { calls.push(['closePath', ...args]); },
    save(...args) { calls.push(['save', ...args]); },
    restore(...args) { calls.push(['restore', ...args]); },
    strokeStyle: '',
    lineWidth: 1,
    createLinearGradient(...args) {
      calls.push(['createLinearGradient', ...args]);
      return { addColorStop(...stopArgs) { calls.push(['addColorStop', ...stopArgs]); } };
    }
  };
  return { width: 800, height: 500, getContext: () => context, context };
}

function run(overrides = {}, prior = '', siteType = 'Macro', showSketch = false) {
  const values = { ...base, ...overrides };
  const fields = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value: String(value) }]));
  fields.results = { innerHTML: prior };
  fields['calculation-status'] = { textContent: '', dataset: {} };
  fields.plot = makeCanvas();
  fields['show-main-lobe'] = {checked:showSketch,addEventListener() {}};
  const alerts = [];
  const document = {
    getElementById(id) { return fields[id]; },
    querySelector() { return { value: siteType }; },
    querySelectorAll() { return []; }
  };
  const context = { document, alert: (message) => alerts.push(message), console };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: htmlPath });
  const actualDraw = context.draw;
  let drawArgs = null;
  context.draw = (...args) => {
    drawArgs = args;
    return actualDraw(...args);
  };
  context.calculate();
  return { values, fields, alerts, drawArgs, canvas: fields.plot, context };
}

function textOf(result) {
  return result.fields.results.innerHTML
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function beam(result, name) {
  assert.ok(result.drawArgs, `expected a draw for ${name}`);
  return result.drawArgs[1][name];
}

function horizontalBeam(result, name) {
  assert.ok(result.drawArgs, `expected a draw for horizontal ${name}`);
  assert.ok(result.drawArgs[4], 'expected horizontal beam results');
  return result.drawArgs[4][name];
}

function assertFiniteCanvas(result, label) {
  for (const [name, call] of result.canvas.context.calls.entries()) {
    for (const value of call.slice(1)) {
      if (typeof value === 'number') assert.ok(Number.isFinite(value), `${label}: canvas call ${name} has ${value}`);
    }
  }
}

function assertCanvasInsideViewport(result, label) {
  const width = result.canvas.width;
  const height = result.canvas.height;
  const assertCoordinate = (value, minimum, maximum, call) => {
    assert.ok(value >= minimum - 1e-6 && value <= maximum + 1e-6,
      `${label}: ${call[0]} coordinate ${value} is outside ${minimum}..${maximum}`);
  };

  for (const call of result.canvas.context.calls) {
    if (call[0] === 'moveTo' || call[0] === 'lineTo' || call[0] === 'arc') {
      assertCoordinate(call[1], 0, width, call);
      assertCoordinate(call[2], 0, height, call);
    } else if (call[0] === 'fillText') {
      assertCoordinate(call[2], 0, width, call);
      assertCoordinate(call[3], 0, height, call);
    } else if (call[0] === 'fillRect' || call[0] === 'strokeRect') {
      assertCoordinate(call[1], 0, width, call);
      assertCoordinate(call[2], 0, height, call);
      assert.ok(call[1] + call[3] <= width + 1e-6,
        `${label}: ${call[0]} extends beyond canvas width`);
      assert.ok(call[2] + call[4] <= height + 1e-6,
        `${label}: ${call[0]} extends beyond canvas height`);
    }
  }
}

function canvasText(result) {
  return result.canvas.context.calls
    .filter((call) => call[0] === 'fillText')
    .map((call) => String(call[1]));
}

function assertNear(actual, expected, epsilon, label) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${label}: ${actual} ≠ ${expected}`);
}

function testBaselineAndFrontControls() {
  const baseline = run();
  assert.equal(baseline.alerts.length, 0);
  assertNear(beam(baseline, 'upper').hitPoint.x, 1080.0987026, 1e-6, 'baseline upper');
  assertNear(beam(baseline, 'main').hitPoint.x, 377.19172599, 1e-6, 'baseline main');
  assertNear(beam(baseline, 'lower').hitPoint.x, 227.603, 0.01, 'baseline lower');

  const front = run({ bdistance: '100' });
  assertNear(beam(front, 'upper').hitPoint.y, 29.9447, 1e-4, 'front upper');
  assertNear(beam(front, 'main').hitPoint.y, 24.2511, 1e-4, 'front main');
  assertNear(beam(front, 'lower').hitPoint.y, 18.5007, 1e-4, 'front lower');
  assert.match(textOf(front), /Projected face width/);
}

function testRoofAndDepth() {
  const roof = run({ ha: 30, mtilt: 30, etilt: 0, vbw: 10, hbw: 60, bdistance: 10, bheight: 20, bdepth: 20 });
  assert.equal(beam(roof, 'upper').surface, 'roof');
  assert.equal(beam(roof, 'main').surface, 'roof');
  assert.equal(beam(roof, 'lower').surface, 'roof');
  assertNear(beam(roof, 'upper').hitPoint.x, 21.4451, 1e-4, 'roof upper');
  assertNear(beam(roof, 'main').hitPoint.x, 17.3205, 1e-4, 'roof main');
  assertNear(beam(roof, 'lower').hitPoint.x, 14.2815, 1e-4, 'roof lower');

  const shallow = run({ ha: 30, mtilt: 30, etilt: 0, vbw: 10, hbw: 60, bdistance: 10, bheight: 20, bdepth: 5 });
  assert.equal(beam(shallow, 'upper').surface, 'ground');
  assert.equal(beam(shallow, 'main').surface, 'ground');
  assert.equal(beam(shallow, 'lower').surface, 'roof');
}

function testFrontHeightAndCorners() {
  const short = run({ ha: 30, mtilt: 0, etilt: 0, vbw: 30, hbw: 30, bdistance: 100, bheight: 10, bdepth: 30 });
  assert.equal(beam(short, 'upper').status, 'no_forward_hit');
  assert.equal(beam(short, 'main').status, 'no_forward_hit');
  assert.equal(beam(short, 'lower').surface, 'front');
  assertNear(beam(short, 'lower').hitPoint.y, 3.2051, 1e-4, 'short lower front');
  assert.match(textOf(short), /Projected face width at main-beam height: unavailable/);

  const tall = run({ ha: 30, mtilt: 0, etilt: 0, vbw: 30, hbw: 30, bdistance: 100, bheight: 50, bdepth: 30 });
  assert.equal(beam(tall, 'main').surface, 'front');
  assertNear(beam(tall, 'main').hitPoint.y, 30, 1e-8, 'tall horizontal front');

  const roofCorner = run({ ha: 30, mtilt: 45, etilt: 0, vbw: 1, hbw: 30, bdistance: 10, bheight: 20, bdepth: 20 });
  assert.equal(beam(roofCorner, 'main').surface, 'front');
  assertNear(beam(roofCorner, 'main').hitPoint.x, 10, 1e-8, 'front-roof corner x');
  assertNear(beam(roofCorner, 'main').hitPoint.y, 20, 1e-8, 'front-roof corner y');

  const groundCorner = run({ ha: 30, mtilt: 45, etilt: 0, vbw: 1, hbw: 30, bdistance: 30, bheight: 20, bdepth: 20 });
  assert.equal(beam(groundCorner, 'main').surface, 'front');
  assertNear(beam(groundCorner, 'main').hitPoint.y, 0, 1e-8, 'front-ground corner y');
  const before = run({ ha: 30, mtilt: 45, etilt: 0, vbw: 1, hbw: 30, bdistance: 30 - 1e-6, bheight: 20, bdepth: 20 });
  const after = run({ ha: 30, mtilt: 45, etilt: 0, vbw: 1, hbw: 30, bdistance: 30 + 1e-6, bheight: 20, bdepth: 20 });
  assert.equal(beam(before, 'main').surface, 'front');
  assert.equal(beam(after, 'main').surface, 'ground');
}

function testValidationAndClearing() {
  const invalidCases = [
    { mtilt: '', bdistance: '100' }, { vbw: '', bdistance: '100' }, { hbw: '', bdistance: '100' },
    { bheight: '', bdistance: '100' }, { bdepth: '', bdistance: '100' }, { bdistance: '-10' },
    { bdistance: '0' }, { bdistance: '100', bdepth: '-30' }, { vbw: '-6.5' },
    { bdistance: '100', hbw: '-60' }, { bdistance: '100', hbw: '180' },
    { ha: '-1' }, { bwidth: '', bdistance: '100' }, { bwidth: '0', bdistance: '100' },
    { bwidth: '-30', bdistance: '100' }, { bwidth: '1e309', bdistance: '100' }
  ];
  for (const overrides of invalidCases) {
    const result = run(overrides);
    assert.equal(result.drawArgs, null, `invalid input drew: ${JSON.stringify(overrides)}`);
    assert.equal(result.alerts.length, 0, `invalid input should not alert while typing: ${JSON.stringify(overrides)}`);
    assert.equal(result.fields.results.innerHTML, '', `invalid input retained results: ${JSON.stringify(overrides)}`);
    assert.notEqual(result.fields['calculation-status'].textContent, '', `invalid input did not show inline status: ${JSON.stringify(overrides)}`);
    assert.ok(result.canvas.context.calls.some((call) => call[0] === 'clearRect'), 'invalid input did not clear canvas');
  }

  const valid = run();
  const invalid = run({ ha: '-1' }, valid.fields.results.innerHTML);
  assert.equal(invalid.fields.results.innerHTML, '');
  assert.equal(invalid.drawArgs, null);
  assert.equal(invalid.alerts.length, 0);
}

function testBlankBuildingIsolation() {
  const baseline = run();
  const weirdIgnored = run({ bheight: '-100000000000000000000000000000000000000', bdepth: '1e309', bwidth: '1e309' });
  assert.equal(weirdIgnored.alerts.length, 0);
  for (const name of ['upper', 'main', 'lower']) {
    assert.equal(beam(weirdIgnored, name).surface, beam(baseline, name).surface);
    assertNear(beam(weirdIgnored, name).hitPoint.x, beam(baseline, name).hitPoint.x, 1e-8, `blank building ${name}`);
  }
}

function testWidthAvailability() {
  const groundFirst = run({ ha: 30, mtilt: 30, etilt: 0, vbw: 10, hbw: 60, bdistance: 100, bheight: 20, bdepth: 30 });
  assert.equal(groundFirst.drawArgs[1].main.surface, 'ground');
  assert.match(textOf(groundFirst), /Projected face width at main-beam height: unavailable/);
  assert.doesNotMatch(textOf(groundFirst), /Projected face width at main-beam height: [0-9]/);

  const validFace = run({ ha: 100, mtilt: 30, etilt: 0, vbw: 10, hbw: 60, bdistance: 100, bheight: 80, bdepth: 30 });
  assert.equal(beam(validFace, 'main').surface, 'front');
  assert.match(textOf(validFace), /Projected face width at main-beam height: /);
}

function testNoHitPlotAndDrawAdapter() {
  const upward = run({ mtilt: -10, etilt: 0, vbw: 6, bdistance: '' });
  for (const name of ['upper', 'main', 'lower']) {
    const ray = beam(upward, name);
    assert.equal(ray.hitPoint, null);
    assert.ok(ray.plotPoint && Number.isFinite(ray.plotPoint.x) && Number.isFinite(ray.plotPoint.y));
  }
  assertFiniteCanvas(upward, 'all-upward');
  const lines = upward.canvas.context.calls.filter((call) => call[0] === 'lineTo');
  assert.ok(lines.length >= 4, 'draw adapter did not draw finite clipped rays');
}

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
  assertNear(left.hitPoint.y, -right.hitPoint.y, 1e-8, 'symmetric ground y');
}

function testHorizontalEdgesUseBuildingWidth() {
  const blocked = run({
    ha: 30, mtilt: 30, etilt: 0, hbw: 60,
    bdistance: 10, bheight: 25, bdepth: 30, bwidth: 20
  });
  assert.equal(horizontalBeam(blocked, 'left').surface, 'front');
  assert.equal(horizontalBeam(blocked, 'right').surface, 'front');
  assertNear(Math.abs(horizontalBeam(blocked, 'left').hitPoint.y), 5.773503, 1e-6, 'blocked edge y');
  assert.match(textOf(blocked), /Left horizontal edge/);
  assert.match(textOf(blocked), /Right horizontal edge/);
  const labels = canvasText(blocked);
  assert.ok(labels.some((label) => label.includes('W=20m')), '3D canvas omitted building width label');
  assert.ok(labels.some((label) => /^Left -?\d+\.\d°$/.test(label)), '3D canvas omitted left edge label');
  assert.ok(labels.some((label) => /^Main -?\d+\.\d°$/.test(label)), '3D canvas omitted main beam label');
  assert.ok(labels.some((label) => /^Right -?\d+\.\d°$/.test(label)), '3D canvas omitted right edge label');

  const tooWide = run({
    ha: 30, mtilt: 30, etilt: 0, hbw: 60,
    bdistance: 10, bheight: 25, bdepth: 30, bwidth: 10
  });
  assert.equal(horizontalBeam(tooWide, 'left').surface, 'ground');
  assert.equal(horizontalBeam(tooWide, 'right').surface, 'ground');
  assert.match(textOf(tooWide), /after missing the building width/);
}

function testHorizontalEdgesNoHitAndFiniteDrawing() {
  const upward = run({ ha: 30, mtilt: -10, etilt: 0, hbw: 60, bdistance: '' });
  const backward = run({ ha: 30, mtilt: 95, etilt: 0, hbw: 60, bdistance: '' });
  for (const [label, result] of [['upward', upward], ['backward', backward]]) {
    for (const name of ['left', 'right']) {
      const ray = horizontalBeam(result, name);
      assert.equal(ray.status, 'no_forward_hit', `${label} ${name} status`);
      assert.equal(ray.surface, null, `${label} ${name} surface`);
      assert.equal(ray.hitPoint, null, `${label} ${name} hit point`);
      assert.ok(Number.isFinite(ray.plotPoint.x), `${label} ${name} plot x`);
      assert.ok(Number.isFinite(ray.plotPoint.y), `${label} ${name} plot y`);
      assert.ok(Number.isFinite(ray.plotPoint.z), `${label} ${name} plot z`);
    }
    assertFiniteCanvas(result, `${label} horizontal rays`);
  }
  assert.ok(horizontalBeam(backward, 'left').plotPoint.x < 0, 'backward left edge should clip behind antenna');
}

function testHighTiltKeepsHorizontalEdgesValid() {
  const result = run({
    ha: 500, mtilt: 75, etilt: 0, vbw: 30, hbw: 30,
    bdistance: 40, bheight: 200, bdepth: 100, bwidth: 100
  }, '', 'Small');
  assert.equal(result.alerts.length, 0);
  assert.equal(beam(result, 'lower').angle, 90);
  assert.equal(beam(result, 'lower').surface, 'ground');
  for (const name of ['left', 'right']) {
    const edge = horizontalBeam(result, name);
    assert.equal(edge.angle, 75);
    assert.equal(edge.status, 'hit');
    assert.equal(edge.surface, 'roof');
    assert.ok(Number.isFinite(edge.hitPoint.x));
    assert.ok(Number.isFinite(edge.hitPoint.y));
    assert.ok(Number.isFinite(edge.hitPoint.z));
  }
  assertFiniteCanvas(result, 'high-tilt horizontal edges');
}

function testCanvasViewFitAndReadableNoBuilding() {
  const result = run({ bdistance: '' });
  assertFiniteCanvas(result, 'rear-view no-building scene');
  assertCanvasInsideViewport(result, 'rear-view no-building scene');
  const labels = canvasText(result);
  assert.ok(labels.some((label) => label.includes('REAR VIEW')), 'canvas omitted rear-view orientation');
  assert.ok(labels.some((label) => label.includes('FORWARD')), 'canvas omitted forward direction');
  for (const label of ['Upper','Left','Main','Right','Lower']) {
    assert.ok(labels.some((text)=>new RegExp('^'+label+' -?\\d+\\.\\d°$').test(text)),
      `canvas omitted consistently formatted ${label} label`);
  }
  assert.ok(labels.every((label)=>!label.includes('-3dB')), 'canvas legend should omit -3dB');

  const nearlyLevel = run({
    ha: 30, mtilt: 0.0001, etilt: 0, vbw: 6.5, hbw: 66, bdistance: ''
  });
  assert.equal(nearlyLevel.alerts.length, 0);
  assert.ok(beam(nearlyLevel, 'main').hitPoint.x > 100000,
    'nearly level calculation should retain its actual ground distance');
  assertFiniteCanvas(nearlyLevel, 'capped no-building scene');
  assertCanvasInsideViewport(nearlyLevel, 'capped no-building scene');
  assert.ok(canvasText(nearlyLevel).some((label) => label.includes('VIEW LIMIT')),
    'capped no-building scene omitted continuation marker');
}

function testCanvasViewFitWithBuilding() {
  const result = run({
    ha: 100, mtilt: 30, etilt: 0, vbw: 10, hbw: 60,
    bdistance: 100, bheight: 80, bdepth: 30, bwidth: 40
  });
  assertFiniteCanvas(result, 'rear-view building scene');
  assertCanvasInsideViewport(result, 'rear-view building scene');
  const labels = canvasText(result);
  assert.ok(labels.some((label) => label.includes('BUILDING')), 'canvas omitted building caption');
  assert.ok(labels.some((label) => label.includes('H=80m')), 'canvas omitted building height dimension');
  assert.ok(labels.some((label) => label.includes('W=40m')), 'canvas omitted building width dimension');
  assert.ok(labels.some((label) => label.includes('D=30m')), 'canvas omitted building depth dimension');
}

function testCanvasDrawsFiveBeamPaths() {
  const result = run({
    ha: 100, mtilt: 30, etilt: 0, vbw: 10, hbw: 60,
    bdistance: 100, bheight: 80, bdepth: 30, bwidth: 40
  });
  const labels = canvasText(result);
  for (const label of ['Upper ', 'Left ', 'Main ', 'Right ', 'Lower ']) {
    assert.ok(labels.some((text) => text.startsWith(label)), `five-beam canvas omitted ${label}`);
  }
  const beamPathStrokes = result.canvas.context.calls.filter((call) =>
    call[0] === 'stroke' && (call[2] === 1.7 || call[2] === 3 || call[2] === 1.3) &&
    ['#1565c0','#7655a3','#b71c1c','#087f86','#1b6b32'].includes(call[1])
  );
  assert.equal(new Set(beamPathStrokes.map((call)=>call[1])).size, 5,
    'canvas must retain all five beam paths even when paths split at occlusion boundaries');
  assertFiniteCanvas(result, 'five-beam scene');
  assertCanvasInsideViewport(result, 'five-beam scene');

  const screenshot = run({ha:30,mtilt:0,etilt:0,vbw:30,hbw:30,bdistance:120,bheight:50,bwidth:30,bdepth:30});
  assertCanvasInsideViewport(screenshot, 'reported label-overlap case');
  assert.equal(screenshot.canvas.context.calls.filter((call)=>call[0]==='arc').length, 2,
    'only main/front and lower/ground should have physical landing dots');
  const distant = run({ha:30,mtilt:0.0001,etilt:0,vbw:6.5,hbw:66,bdistance:''});
  assert.ok(beam(distant,'main').hitPoint.x > 100000, 'display clipping changed the physical result');
  assert.equal(distant.canvas.context.calls.filter((call)=>call[0]==='arc').length, 0,
    'clipped hits and non-landing rays must show continuation arrows, not landing dots');
}

function testBuildingOcclusion() {
  const result=run({ha:30,mtilt:10,etilt:0,vbw:20,hbw:30,bdistance:100,bheight:50,bwidth:30,bdepth:30});
  const building=result.drawArgs[2];
  const origin={x:0,y:0,z:30};
  const snapshot=JSON.stringify(result.drawArgs);
  const split=(end,b=building,start=origin)=>result.context.beamVisibilitySegments(start,end,b);
  const isHidden=(segments,t)=>segments.some((s)=>s.hidden && s.t0<t && s.t1>t);
  const left=horizontalBeam(result,'left'), right=horizontalBeam(result,'right');
  assert.equal(left.surface,'ground');
  assert.equal(right.surface,'ground');
  assert.ok(split(left.hitPoint).some((s)=>s.hidden), 'far-side left edge must disappear behind the building');
  assert.ok(split(right.hitPoint).every((s)=>!s.hidden), 'near-side right edge must stay visible');
  const through=split({x:300,y:-90,z:0});
  assert.equal(through.length,3,'left ray should enter and exit the building silhouette');
  assert.equal(through[0].hidden,false);
  assert.equal(through[1].hidden,true);
  assert.equal(through[2].hidden,false);
  assert.ok(split({x:100,y:0,z:30}).every((s)=>!s.hidden), 'front landing is not behind its own face');
  assert.ok(split({x:150,y:0,z:200}).every((s)=>!s.hidden), 'ray above roof stays visible');
  assert.ok(split({x:300,y:-90,z:0},null).every((s)=>!s.hidden), 'no building means no occlusion');

  // Independent oracle: from each beam point, cast toward the observer and
  // intersect the world-space box with slab tests. Tests both overlap and depth.
  const camera={x:-Math.SQRT1_2*Math.cos(28*Math.PI/180),
    y:Math.SQRT1_2*Math.cos(28*Math.PI/180),z:Math.sin(28*Math.PI/180)};
  const oracle=(p)=>{
    let lo=0,hi=Infinity;
    for(const [axis,min,max] of [['x',100,130],['y',-15,15],['z',0,50]]) {
      const a=(min-p[axis])/camera[axis], b=(max-p[axis])/camera[axis];
      lo=Math.max(lo,Math.min(a,b)); hi=Math.min(hi,Math.max(a,b));
    }
    return hi>Math.max(lo,1e-8);
  };
  for(const end of [{x:300,y:-90,z:0},{x:150,y:60,z:0},{x:220,y:0,z:110},
    {x:120,y:-60,z:30},{x:60,y:20,z:40},{x:200,y:-10,z:0}]) {
    const segments=split(end);
    assert.equal(segments[0].t0,0);
    assert.equal(segments.at(-1).t1,1);
    for(let i=0;i<segments.length;i++) {
      assert.ok(segments[i].t1>segments[i].t0);
      if(i) assertNear(segments[i-1].t1,segments[i].t0,1e-12,'continuous visibility split');
    }
    for(let i=0;i<101;i++) {
      const t=(i+0.37)/101;
      const p={x:end.x*t,y:end.y*t,z:30+(end.z-30)*t};
      assert.equal(isHidden(segments,t),oracle(p),`occlusion differs from sight ray at ${JSON.stringify(p)}`);
    }
  }
  for(const scale of [1e-4,10000]) {
    const scaledBuilding=Object.fromEntries(Object.entries(building).map(([k,v])=>[k,typeof v==='number'?v*scale:v]));
    const scaled=split({x:300*scale,y:-90*scale,z:0},scaledBuilding,{x:0,y:0,z:30*scale});
    assert.equal(scaled.length,through.length);
    scaled.forEach((s,i)=>{
      assertNear(s.t0,through[i].t0,1e-8,'scale-invariant hidden start');
      assertNear(s.t1,through[i].t1,1e-8,'scale-invariant hidden end');
    });
  }
  assert.equal(JSON.stringify(result.drawArgs),snapshot,'occlusion changed physical calculation results');
  const labels=canvasText(result);
  assert.ok(labels.includes('REAR VIEW · 45° TURN'));
  assert.ok(labels.includes('Hidden behind building'));
  assert.ok(!labels.includes('Dashed: no landing'),'dashes must have one meaning');
  const leftStrokes=result.canvas.context.calls.filter((c)=>c[0]==='stroke' && c[1]==='#7655a3');
  const rightStrokes=result.canvas.context.calls.filter((c)=>c[0]==='stroke' && c[1]==='#087f86');
  assert.ok(leftStrokes.some((c)=>c[3].length===2),'renderer omitted hidden left dash section');
  assert.ok(leftStrokes.some((c)=>c[3].length===0),'renderer dashed the entire left ray');
  assert.ok(rightStrokes.every((c)=>c[3].length===0),'renderer hid the near-side right ray');
  assertFiniteCanvas(result,'occluded beam scene');
  assertCanvasInsideViewport(result,'occluded beam scene');
}

function testMainLobeSketch() {
  const inputs={ha:30,mtilt:10,etilt:0,vbw:20,hbw:30,bdistance:100,bheight:50,bwidth:30,bdepth:30};
  const off=run(inputs),on=run(inputs,'','Macro',true);
  assert.equal(JSON.stringify(on.drawArgs),JSON.stringify(off.drawArgs),'sketch changed authoritative beam geometry');
  assert.equal(textOf(on),textOf(off),'sketch changed result text');
  assert.ok(canvasText(on).includes('MAIN-LOBE SKETCH · ILLUSTRATIVE'));
  assert.ok(!canvasText(off).includes('MAIN-LOBE SKETCH · ILLUSTRATIVE'));
  assertFiniteCanvas(on,'sketch enabled');
  assertCanvasInsideViewport(on,'sketch enabled');
  const build=on.context.buildMainLobeSketch;
  const clearance=run({ha:100,mtilt:40,etilt:0,vbw:30,hbw:33,bdistance:50,bheight:50,bwidth:30,bdepth:30},'','Small',true);
  const slab=clearance.drawArgs[2];
  assert.ok(clearance.canvas.context.calls.some(([op,color])=>
    op==='fill' && color==='rgba(28, 137, 120, 0.44)'),'visible ground patch missing');
  const reach=clearance.context.mainLobeSketchLength({beam:beam(clearance,'main'),end:{x:60,y:0,z:50}},130,100,slab);
  const split=build(100,40,33,30,reach,slab);
  for(const side of ['left','right']) {
    const edge=horizontalBeam(clearance,side);
    assert.equal(edge.surface,'ground');
    assert.ok(split.triangles.some((tri,i)=>split.triangleSurfaces[i][0]==='ground' &&
      tri.some(p=>Math.hypot(p.x-edge.hitPoint.x,p.y-edge.hitPoint.y,p.z)<1e-6)),
      side+' lobe missed calculated ground landing');
  }
  const span=(mesh,axis)=>{
    const coords=mesh.triangles.flat().map((p)=>p[axis]);
    return Math.max(...coords)-Math.min(...coords);
  };
  const narrow=build(100,0,20,10,50,null);
  assert.ok(span(build(100,0,60,10,50,null),'y')>span(narrow,'y'),'HBW did not widen sketch');
  assert.ok(span(build(100,0,20,40,50,null),'z')>span(narrow,'z'),'VBW did not deepen sketch');
  assertNear(narrow.triangles[0][0].x,50,1e-8,'main-lobe tip direction');
  assertNear(narrow.triangles[0][0].z,100,1e-8,'main-lobe tip height');
  const tilted=build(100,30,20,10,50,null);
  assertNear(tilted.triangles[0][0].x,50*Math.cos(Math.PI/6),1e-8,'tilted lobe x');
  assertNear(tilted.triangles[0][0].z,75,1e-8,'tilted lobe z');

  const building=on.drawArgs[2];
  const mesh=build(30,10,60,40,300,building);
  const inside=(p)=>p.x>100+1e-8 && p.x<130-1e-8 && Math.abs(p.y)<15-1e-8 && p.z>1e-8 && p.z<50-1e-8;
  for(const p of mesh.triangles.flat()) {
    assert.ok(p.z>=0,'sketch crossed ground');
    assert.ok(!inside(p),'sketch vertex entered building');
  }
  const hitScenario=run({ha:100,mtilt:30,etilt:0,vbw:10,hbw:60,bdistance:50,bheight:80,bwidth:30,bdepth:30},'','Macro',true);
  const hitBuilding=hitScenario.drawArgs[2];
  const hitBeam=hitScenario.drawArgs[1].main;
  assert.equal(hitBeam.surface,'front');
  const impactMesh=build(100,hitBeam.angle,60,10,Math.hypot(hitBeam.hitPoint.x,hitBeam.hitPoint.y-100)*1.04,hitBuilding);
  const impactTip=impactMesh.triangles[0][0];
  assertNear(impactTip.x,hitBeam.hitPoint.x,1e-8,'main lobe reaches building impact x');
  assertNear(impactTip.z,hitBeam.hitPoint.y,1e-8,'main lobe reaches building impact height');
  assert.ok(impactTip.x>=hitBuilding.distance-1e-8,'main lobe stopped before building face');
  const lowerTiltCase=run({ha:100,mtilt:33,etilt:0,vbw:30,hbw:30,bdistance:50,bheight:50,bwidth:30,bdepth:30},'','Small',true);
  const lowerTiltMain=lowerTiltCase.drawArgs[1].main;
  const lowerTiltLength=lowerTiltCase.context.mainLobeSketchLength({
    beam:lowerTiltMain,
    end:{x:lowerTiltMain.hitPoint.x,y:0,z:lowerTiltMain.hitPoint.y}
  },130,100,lowerTiltCase.drawArgs[2]);
  assert.ok(lowerTiltLength>=123.5,
    'roof hit truncated the lobe before free-space continuation');
  const beyondViewLength=lowerTiltCase.context.mainLobeSketchLength({
    beam:lowerTiltMain,
    clipped:true,
    end:{x:130,y:0,z:100}
  },130,100);
  assertNear(beyondViewLength,123.5,1e-8,
    'physical hit beyond view changed the lobe display length');
  const lowerTiltSketch=lowerTiltCase.context.buildMainLobeSketch(
    100,lowerTiltMain.angle,30,30,lowerTiltLength,lowerTiltCase.drawArgs[2]
  );
  const maxLobeX=Math.max(...lowerTiltSketch.triangles.flat().map((point)=>point.x));
  const footprint=lowerTiltCase.context.groundFootprintExtent(lowerTiltSketch.triangles.flat());
  const before=lowerTiltCase.context.mainLobeSketchLength({
    beam:{angle:31.5},clipped:true,end:{x:130,y:0,z:20}
  },130,100,lowerTiltCase.drawArgs[2]);
  assert.ok(Math.abs(lowerTiltLength/before-1)<0.06,'lobe jumped across roof transition');
  assert.ok(lowerTiltSketch.contacts.some(c=>c.surface==='front'));
  assert.ok(lowerTiltSketch.contacts.some(c=>c.surface==='roof'));
  assert.ok(!lowerTiltSketch.contacts.some(c=>c.surface==='ground'),'ground must use depth-clipped triangles');
  const dots=r=>r.canvas.context.calls.filter(c=>c[0]==='arc');
  assert.deepEqual(dots(on),dots(off),'toggle moved beam landings');
  assert.ok(maxLobeX>lowerTiltCase.drawArgs[2].end,
    'regression setup did not produce a lobe continuation beyond the building');
  assert.ok(footprint.forward>=maxLobeX,
    'ground footprint stops before the displayed lobe reaches its horizon');
  for(const [distance,length] of [[40,160],[50,100]]) {
    const roofCase=run({ha:100,mtilt:35,etilt:0,vbw:30,hbw:30,bdistance:distance,bheight:50,bwidth:30,bdepth:30},'','Macro',true);
    const roofBuilding=roofCase.drawArgs[2];
    const roofMesh=roofCase.context.buildMainLobeSketch(100,35,30,30,length,roofBuilding);
    const roofPoints=roofMesh.contacts?.filter((contact)=>contact.surface==='roof')
      .flatMap((contact)=>contact.points) || [];
    assert.ok(roofPoints.length>=3,`roof lobe contact missing at building distance ${distance}`);
    assert.ok(roofPoints.every((point)=>Math.abs(point.z-roofBuilding.height)<=1e-8),
      `roof lobe contact is not flat at building distance ${distance}`);
    assert.ok(Math.max(...roofPoints.map((point)=>point.x))-Math.min(...roofPoints.map((point)=>point.x))>1e-6,
      `roof lobe contact has no surface extent at building distance ${distance}`);
    assert.ok(roofCase.canvas.context.calls.some((call)=>call[0]==='stroke' &&
      call[1]==='rgba(47, 125, 118, 0.72)'),
      `roof lobe contact overlay missing at building distance ${distance}`);
    const triangleSurfaces=roofMesh.triangleSurfaces || [];
    assert.equal(triangleSurfaces.length,roofMesh.triangles.length,
      `lobe triangle surface metadata missing at building distance ${distance}`);
    assert.ok(triangleSurfaces.every((surfaces)=>{
      const hitSurfaces=surfaces.filter(Boolean);
      return hitSurfaces.length===0 || (hitSurfaces.length===3 && new Set(hitSurfaces).size===1);
    }),`lobe bridges a hit surface to a continuation at building distance ${distance}`);
    assert.ok(triangleSurfaces.some((surfaces)=>surfaces.every((surface)=>!surface)),
      `lobe lost its continuation beyond the building at distance ${distance}`);
  }
  // Visibility oracle in world coordinates, independent of polygon clipping.
  const camera={x:-Math.SQRT1_2*Math.cos(28*Math.PI/180),
    y:Math.SQRT1_2*Math.cos(28*Math.PI/180),z:Math.sin(28*Math.PI/180)};
  const hidden=(p)=>{
    let lo=0,hi=Infinity;
    for(const [axis,min,max] of [['x',100,130],['y',-15,15],['z',0,50]]) {
      const a=(min-p[axis])/camera[axis],b=(max-p[axis])/camera[axis];
      lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    }
    return hi>Math.max(lo,1e-7)+1e-7;
  };
  const unit=300,occluders=on.context.sketchOccluders(building,unit);
  let checked=0;
  for(const tri of mesh.triangles) {
    for(const polygon of on.context.visibleSketchPolygons(tri,building,unit,occluders)) {
      const c=polygon.reduce((p,q)=>({x:p.x+q.x/polygon.length,y:p.y+q.y/polygon.length,
        depth:p.depth+q.depth/polygon.length}),{x:0,y:0,depth:0});
      const forward=c.y*Math.sin(28*Math.PI/180)+c.depth*Math.cos(28*Math.PI/180);
      const p={x:(c.x+forward)*Math.SQRT1_2*unit,y:(c.x-forward)*Math.SQRT1_2*unit,
        z:(c.y*Math.cos(28*Math.PI/180)-c.depth*Math.sin(28*Math.PI/180))*unit};
      assert.ok(!inside(p),'sketch triangle bridged through box interior');
      assert.ok(!hidden(p),`hidden sketch surface painted over building: ${JSON.stringify({p,polygon})}`);
      checked++;
    }
  }
  assert.ok(checked>100,'visibility test did not exercise rendered mesh');
  for(const overrides of [
    {mtilt:-90,vbw:1,hbw:1,bdistance:''},
    {mtilt:90,vbw:179.9,hbw:179.9,bdistance:''},
    {mtilt:95,vbw:30,hbw:60,bdistance:''},
    {ha:'3e-306',mtilt:-88,vbw:1,hbw:60,bdistance:''},
    {mtilt:0.0001,vbw:6.5,hbw:66,bdistance:''},
    {ha:30,mtilt:30,vbw:10,hbw:60,bdistance:10,bheight:20}
  ]) {
    const result=run({...inputs,...overrides},'','Macro',true);
    assert.ok(result.drawArgs,'valid extreme sketch input did not draw');
    assertFiniteCanvas(result,'extreme sketch');
    assertCanvasInsideViewport(result,'extreme sketch');
  }
  const snapshot=textOf(on);
  on.fields['show-main-lobe'].checked=false;
  on.canvas.context.calls.length=0;
  on.context.redrawBeamSketch();
  assert.ok(on.canvas.context.calls.length>0,'toggle did not redraw');
  assert.ok(!canvasText(on).includes('MAIN-LOBE SKETCH · ILLUSTRATIVE'));
  assert.equal(textOf(on),snapshot,'toggle changed results');
  on.fields.ha.value='';on.context.calculate();
  on.canvas.context.calls.length=0;
  on.fields['show-main-lobe'].checked=true;on.context.redrawBeamSketch();
  assert.equal(on.canvas.context.calls.length,0,'toggle resurrected stale drawing after invalid input');
}

function testLegendDoesNotRepeatEndpointCodes() {
  const result=run({ha:30,mtilt:10,etilt:0,vbw:20,hbw:30,bdistance:100,bheight:50,bwidth:30,bdepth:30});
  const labels=result.canvas.context.calls.filter((call)=>call[0]==='fillText');
  const rows={main:67,upper:131,lower:180,left:252,right:301};
  const names={main:'Main ',upper:'Upper ',lower:'Lower ',left:'Left ',right:'Right '};
  const codes={main:'M',upper:'U',lower:'D',left:'L',right:'R'};
  for(const [key,y] of Object.entries(rows)) {
    assert.ok(labels.some((call)=>call[1].startsWith(names[key]) && call[3]===y),`${key} legend name is missing`);
    assert.ok(!labels.some((call)=>call[1]===codes[key] && call[3]===y),
      `${key} code is repeated alongside its full legend name`);
  }
  for(const code of ['U','M','D','L','R']) assert.ok(labels.some((call)=>call[1]===code),
    `endpoint marker ${code} should remain for chart cross-reference`);
}

function testSiteTypeScalingAdapters() {
  const macro = run({}, '', 'Macro');
  const small = run({}, '', 'Small');
  assert.equal(macro.alerts.length, 0);
  assert.equal(small.alerts.length, 0);
  assertFiniteCanvas(macro, 'macro site');
  assertFiniteCanvas(small, 'small site');
  assert.equal(beam(macro, 'main').surface, beam(small, 'main').surface);
  assertNear(beam(macro, 'main').hitPoint.x, beam(small, 'main').hitPoint.x, 1e-8, 'site switch calculation');
}

function testOverflowIsInvalid() {
  const derivedAngleOverflow = run({ ha: '1e308', mtilt: '0.0000000000001', etilt: '0', vbw: '0.0000000000001', hbw: '60' });
  assert.equal(derivedAngleOverflow.drawArgs, null);
  assert.equal(derivedAngleOverflow.alerts.length, 0);

  const plotOverflow = run({ ha: '1e308', mtilt: '60', etilt: '0', vbw: '1', hbw: '60', bdistance: '100', bheight: '1.7e308', bdepth: '30' }, '', 'Small');
  assert.equal(plotOverflow.drawArgs, null);
  assert.equal(plotOverflow.alerts.length, 0);
  assert.equal(plotOverflow.fields.results.innerHTML, '');

  const groundOverflow = run({ ha: '1e308', mtilt: '1', etilt: '0', vbw: '0.1', hbw: '60' });
  assert.equal(groundOverflow.drawArgs, null);
  assert.equal(groundOverflow.alerts.length, 0);
}

function testDistantFrontTolerance() {
  const result = run({ ha: 30, mtilt: 0, etilt: 0, vbw: 6, hbw: 60, bdistance: 1000000, bheight: 29.9995, bdepth: 30 });
  assert.equal(result.alerts.length, 0);
  assert.equal(beam(result, 'main').status, 'no_forward_hit');
  assert.equal(beam(result, 'main').surface, null);
}

function testTinyHeightVerticalClip() {
  for (const siteType of ['Macro', 'Small']) {
    const result = run({ ha: '3e-306', mtilt: '-88', etilt: '0', vbw: '1', hbw: '60', bdistance: '' }, '', siteType);
    assert.equal(result.alerts.length, 0);
    assertFiniteCanvas(result, `${siteType} tiny-height clip`);
    for (const name of ['upper', 'main', 'lower']) {
      assert.equal(beam(result, name).hitPoint, null);
      assert.ok(Number.isFinite(beam(result, name).plotPoint.x));
      assert.ok(Number.isFinite(beam(result, name).plotPoint.y));
    }
  }
}

function testExactVerticalBoundaryRays() {
  const downward = run({
    ha: 500, mtilt: 75, etilt: 0, vbw: 30, hbw: 30,
    bdistance: 40, bheight: 200, bdepth: 100
  }, '', 'Small');
  assert.equal(downward.alerts.length, 0);
  const lower = beam(downward, 'lower');
  assert.equal(lower.angle, 90);
  assert.equal(lower.status, 'hit');
  assert.equal(lower.surface, 'ground');
  assertNear(lower.hitPoint.x, 0, 1e-12, 'exact downward vertical x');
  assertNear(lower.hitPoint.y, 0, 1e-12, 'exact downward vertical y');
  assertFiniteCanvas(downward, 'exact downward vertical');

  const upward = run({ ha: 30, mtilt: -75, etilt: 0, vbw: 30, hbw: 30 });
  assert.equal(upward.alerts.length, 0);
  const upper = beam(upward, 'upper');
  assert.equal(upper.angle, -90);
  assert.equal(upper.status, 'no_forward_hit');
  assert.equal(upper.hitPoint, null);
  assert.ok(Number.isFinite(upper.plotPoint.x));
  assert.ok(Number.isFinite(upper.plotPoint.y));
  assertFiniteCanvas(upward, 'exact upward vertical');

  const backward = run({ ha: 30, mtilt: 95, etilt: 0, vbw: 2, hbw: 30 });
  assert.equal(backward.alerts.length, 0);
  for (const name of ['upper', 'main', 'lower']) {
    const ray = beam(backward, name);
    assert.ok(ray.angle > 90);
    assert.equal(ray.status, 'no_forward_hit');
    assert.equal(ray.hitPoint, null);
    assert.ok(Number.isFinite(ray.plotPoint.x));
    assert.ok(Number.isFinite(ray.plotPoint.y));
    assert.ok(ray.plotPoint.x < 0, `${name} should be clipped behind the antenna`);
  }
  assert.match(textOf(backward), /points backward/);
  assertFiniteCanvas(backward, 'backward rays');
}

function testMatrixAndScaleInvariant() {
  let checked = 0;
  for (const ha of [10, 30, 50]) {
    for (const tilt of [-30, 0, 5, 30, 60]) {
      for (const distance of [5, 20, 100]) {
        for (const height of [5, 20, 40]) {
          for (const depth of [5, 30]) {
            const result = run({ ha, mtilt: tilt, etilt: 0, vbw: 10, hbw: 30, bdistance: distance, bheight: height, bdepth: depth });
            assert.equal(result.alerts.length, 0);
            for (const name of ['upper', 'main', 'lower']) {
              const ray = beam(result, name);
              assert.ok(['ground', 'front', 'roof'].includes(ray.surface) || ray.status === 'no_forward_hit');
              if (ray.hitPoint) assert.ok(Number.isFinite(ray.hitPoint.x) && Number.isFinite(ray.hitPoint.y));
            }
            assertFiniteCanvas(result, 'matrix');
            checked += 1;
          }
        }
      }
    }
  }
  assert.equal(checked, 270);

  const scaled = run({ ha: 60, mtilt: 30, etilt: 0, vbw: 10, hbw: 30, bdistance: 20, bheight: 40, bdepth: 30 });
  const original = run({ ha: 30, mtilt: 30, etilt: 0, vbw: 10, hbw: 30, bdistance: 10, bheight: 20, bdepth: 15 });
  for (const name of ['upper', 'main', 'lower']) {
    assert.equal(beam(scaled, name).surface, beam(original, name).surface);
    if (beam(original, name).hitPoint) {
      assertNear(beam(scaled, name).hitPoint.x / beam(original, name).hitPoint.x, 2, 1e-8, `${name} scale x`);
      assertNear(beam(scaled, name).hitPoint.y / beam(original, name).hitPoint.y, 2, 1e-8, `${name} scale y`);
    }
  }
}

const tests = [
  testBaselineAndFrontControls,
  testRoofAndDepth,
  testFrontHeightAndCorners,
  testValidationAndClearing,
  testBlankBuildingIsolation,
  testWidthAvailability,
  testNoHitPlotAndDrawAdapter,
  testHorizontalEdgesGround,
  testHorizontalEdgesUseBuildingWidth,
  testHorizontalEdgesNoHitAndFiniteDrawing,
  testHighTiltKeepsHorizontalEdgesValid,
  testCanvasViewFitAndReadableNoBuilding,
  testCanvasViewFitWithBuilding,
  testCanvasDrawsFiveBeamPaths,
  testBuildingOcclusion,
  testMainLobeSketch,
  testLegendDoesNotRepeatEndpointCodes,
  testSiteTypeScalingAdapters,
  testOverflowIsInvalid,
  testDistantFrontTolerance,
  testTinyHeightVerticalClip,
  testExactVerticalBoundaryRays,
  testMatrixAndScaleInvariant
];

for (const test of tests) {
  test();
  console.log(`PASS ${test.name}`);
}
console.log(`PASS ${tests.length} calculation logic suites`);
