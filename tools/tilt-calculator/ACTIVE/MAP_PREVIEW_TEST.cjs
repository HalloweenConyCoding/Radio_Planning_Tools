const assert = require('assert/strict');
const fs = require('fs');
const vm = require('vm');

const htmlPath = __dirname + '/cell_coverage_calculator.html';
const html = fs.readFileSync(htmlPath, 'utf8');
const style = fs.readFileSync(__dirname + '/cell_coverage_calculator_style.css', 'utf8');
const source = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map((match) => match[1])
  .find((script) => script.includes('function calculate()'));

const elements = Object.create(null);
const document = {
  hidden: true,
  getElementById(id) {
    return elements[id] || (elements[id] = { value: '', innerHTML: '', textContent: '', addEventListener() {}, dataset: {} });
  },
  querySelector() { return { value: 'Macro' }; },
  querySelectorAll() { return []; }
};
const context = { document, alert() {}, console };
vm.createContext(context);
vm.runInContext(source, context, { filename: htmlPath });

assert.equal(typeof context.buildMapBeamSegments, 'function', 'map segment helper should be available');
assert.equal(typeof context.buildMapCoverageZones, 'function', 'coverage zones should use actual beam distances');
assert.equal(typeof context.buildMapCoverageBand, 'function', 'annular coverage band helper should be available');
assert.equal(typeof context.buildMapCoverageGradientLayers, 'undefined', 'fixed-ratio map bands should be removed');
assert.equal(typeof context.parseMapCoordinatePair, 'function', 'coordinate pair parser should be available');
assert.equal(typeof context.getTiltMapColors, 'function', 'beam-line colors should be available');
assert.equal(typeof context.setMapLayerOpacity, 'function', 'map layer transition helper should be available');
assert.equal(typeof context.createTiltDirectionIcon, 'undefined', 'separate direction triangle should not be available');
assert.ok(!source.includes('directionMarker'), 'map preview should not add a separate direction marker');
assert.ok(!style.includes('tilt-map-direction-arrow'), 'direction triangle styling should be removed');
assert.ok(!source.includes('TILT_MAP_COVERAGE_COLORS'), 'fixed-ratio coverage colors should be removed');
assert.ok(source.includes('function plotBeamPreview'), 'map renderer should remain available');
assert.ok(source.includes('buildMapCoverageZones(result.beams, maxDisplayRange)'), 'map fills should use the physical zone result');
assert.match(source, /buildMapCoverageBand\(\s*origin,\s*mapInputs\.azimuth,\s*result\.inputs\.hbw/, 'map bands should use the same HBW as the beam');
assert.ok(source.includes('fillOpacity: zone.has_ground_contact ? 0.2 : 0'), 'only ground-contact zones should be filled at 20% opacity');
assert.ok(source.includes('L.circleMarker'), 'beam endpoints should distinguish real landings from continuations');
assert.ok(source.includes("zone.surface + ' contact at '"), 'surface hits should retain their original map label');
assert.ok(source.includes('function mapZoneSummaryHtml'), 'collapsed segments should retain all beam outcomes in a grouped map legend');
assert.ok(source.includes('coverageSummaryControl'), 'the grouped map legend should be cleaned up with preview layers');
assert.ok(style.includes('.tilt-map-coverage-summary'), 'the grouped beam legend should have readable map styling');

const fadingLayer = {
  options: { opacity: 0.95, fillOpacity: 0.2 },
  setStyle(layerStyle) { this.style = layerStyle; }
};
context.setMapLayerOpacity(fadingLayer, 0.25);
context.setMapLayerOpacity(fadingLayer, 1);
assert.equal(fadingLayer.style.opacity, 0.95, 'layer transition should preserve vector opacity');
assert.equal(fadingLayer.style.fillOpacity, 0.2, 'layer transition should preserve fill opacity');
assert.match(html, /<label for="map-coordinates">Coordinates \(lat, lng\)<\/label>/, 'map should expose one coordinate-pair label');
assert.match(html, /<input id="map-coordinates" type="text"[^>]*>/, 'map should expose one text coordinate-pair field');
assert.doesNotMatch(html, /id="map-latitude"|id="map-longitude"/, 'separate latitude and longitude fields should be removed');
assert.ok(source.includes('function handleMapInputChange()'), 'map input changes should use a shared redraw handler');
assert.ok(source.includes("['map-coordinates', 'map-azimuth']"), 'coordinate pair and azimuth should be the map input controls');
assert.ok(source.includes('scrollWheelZoom: false'), 'ordinary map wheel events should remain available to the right-column scroller');
assert.ok(source.includes('function handleMapWheel(event)'), 'modified map wheel zoom should use a dedicated handler');
assert.match(html, /Hold Ctrl\/Cmd while scrolling to zoom the map\./, 'map should explain modified-wheel zoom');
assert.ok(source.includes('function createTiltSiteIcon(azimuth = 0)'), 'antenna icon should accept the map azimuth');
assert.ok(source.includes('createTiltSiteIcon(mapInputs.azimuth)'), 'antenna icon should use the rendered beam azimuth');
assert.ok(style.includes('--tilt-map-azimuth'), 'antenna icon styling should expose an azimuth rotation');

assert.equal(JSON.stringify(context.parseMapCoordinatePair('13.98937472,100.61781242')), JSON.stringify({
  latitude: 13.98937472,
  longitude: 100.61781242
}));
assert.equal(JSON.stringify(context.parseMapCoordinatePair('-13.5 100.25')), JSON.stringify({
  latitude: -13.5,
  longitude: 100.25
}));
assert.equal(JSON.stringify(context.parseMapCoordinatePair('13.5 ,100.25')), JSON.stringify({
  latitude: 13.5,
  longitude: 100.25
}));
assert.equal(JSON.stringify(context.parseMapCoordinatePair('13.5 , 100.25')), JSON.stringify({
  latitude: 13.5,
  longitude: 100.25
}));
for (const input of ['', '13.5', '13.5,', '13.5,100.25,2', 'north,100.25']) {
  assert.equal(context.parseMapCoordinatePair(input), null, `invalid coordinate pair should be rejected: ${input}`);
}

const beams = {
  lower: { color: 'green', status: 'hit', surface: 'ground', hitPoint: { x: 100, y: 0 } },
  main: { color: 'red', status: 'hit', surface: 'ground', hitPoint: { x: 240, y: 0 } },
  upper: { color: 'blue', status: 'hit', surface: 'ground', hitPoint: { x: 420, y: 0 } }
};
const zones = context.buildMapCoverageZones(beams, 500);
assert.equal(JSON.stringify(zones.map(({ key, inner_m, outer_m, ground_distance_m, has_ground_contact, clipped, fill_hex }) => ({
  key, inner_m, outer_m, ground_distance_m, has_ground_contact, clipped, fill_hex
}))), JSON.stringify([
  { key: 'lower', inner_m: 0, outer_m: 100, ground_distance_m: 100, has_ground_contact: true, clipped: false, fill_hex: '#32e875' },
  { key: 'main', inner_m: 100, outer_m: 240, ground_distance_m: 240, has_ground_contact: true, clipped: false, fill_hex: '#ffe45e' },
  { key: 'upper', inner_m: 240, outer_m: 420, ground_distance_m: 420, has_ground_contact: true, clipped: false, fill_hex: '#ff4d5a' }
]));
assert.equal(JSON.stringify(zones.map(({ endpoint_m }) => endpoint_m)), JSON.stringify([100, 240, 420]),
  'every zone should expose its actual radial endpoint');

const noGround = context.buildMapCoverageZones({
  lower: { color: 'green', status: 'hit', surface: 'ground', hitPoint: { x: 80, y: 0 } },
  main: { color: 'red', status: 'hit', surface: 'front', hitPoint: { x: 100, y: 30 } },
  upper: { color: 'blue', status: 'no_forward_hit', surface: null, hitPoint: null }
}, 250);
assert.equal(noGround[1].inner_m, 80);
assert.equal(noGround[1].outer_m, 250);
assert.equal(noGround[1].ground_distance_m, null);
assert.equal(noGround[1].surface, 'front');
assert.equal(noGround[1].surface_distance_m, 100);
assert.equal(noGround[1].has_ground_contact, false);
assert.equal(noGround[2].inner_m, 250);
assert.equal(noGround[2].outer_m, 250);
assert.equal(JSON.stringify(noGround.map(({ endpoint_m }) => endpoint_m)), JSON.stringify([80, 250, 250]));

const clipped = context.buildMapCoverageZones({
  lower: { status: 'hit', surface: 'ground', hitPoint: { x: 600000, y: 0 } },
  main: { status: 'hit', surface: 'ground', hitPoint: { x: 700000, y: 0 } },
  upper: { status: 'hit', surface: 'ground', hitPoint: { x: 800000, y: 0 } }
}, 500000);
assert.equal(clipped[0].outer_m, 500000);
assert.equal(clipped[0].ground_distance_m, 600000);
assert.equal(clipped[0].clipped, true, 'capped display must retain the true landing distance');
assert.equal(JSON.stringify(clipped.map(({ endpoint_m }) => endpoint_m)), JSON.stringify([500000, 500000, 500000]));

const macroCalculation = context.calculateCoverage({
  ha: 33, mtilt: 2, etilt: 3, vbw: 6.5, hbw: 60,
  bdistance: null, bheight: null, bwidth: null, bdepth: null
});
assert.equal(macroCalculation.valid, true);
const macroZones = context.buildMapCoverageZones(
  macroCalculation.beams,
  context.getMapDisplayRange(macroCalculation.beams)
);
for (const [index, expected] of [227.59704, 377.19173, 1080.09870].entries()) {
  assert.ok(Math.abs(macroZones[index].outer_m - expected) < 0.01, 'no-building Macro bands must follow actual ground distances');
  assert.ok(Math.abs(macroZones[index].endpoint_m - expected) < 0.01);
}

const steepCalculation = context.calculateCoverage({
  ha: 30, mtilt: 85, etilt: 0, vbw: 20, hbw: 60,
  bdistance: null, bheight: null, bwidth: null, bdepth: null
});
const steepZones = context.buildMapCoverageZones(steepCalculation.beams, 250);
for (const [index, expected] of [
  [8.038475773, 250, 250],
  [0, 2.624659906, 2.624659906],
  [2.624659906, 8.038475773, 8.038475773]
].entries()) {
  for (const [fieldIndex, field] of ['inner_m', 'outer_m', 'endpoint_m'].entries()) {
    assert.ok(Math.abs(steepZones[index][field] - expected[fieldIndex]) < 1e-6,
      'steep no-building beams must reserve space for real ground contacts');
  }
}

const verticalCalculation = context.calculateCoverage({
  ha: 30, mtilt: 90, etilt: 0, vbw: 20, hbw: 60,
  bdistance: null, bheight: null, bwidth: null, bdepth: null
});
const verticalZones = context.buildMapCoverageZones(verticalCalculation.beams, 250);
for (const [index, expected] of [
  [5.289809421, 250, 250], [0, 0, 0], [0, 5.289809421, 5.289809421]
].entries()) {
  for (const [fieldIndex, field] of ['inner_m', 'outer_m', 'endpoint_m'].entries()) {
    assert.ok(Math.abs(verticalZones[index][field] - expected[fieldIndex]) < 1e-6,
      'vertical contact ordering must not be displaced by the lower no-ground beam');
  }
}

const roofCalculation = context.calculateCoverage({
  ha: 30, mtilt: 30, etilt: 0, vbw: 10, hbw: 60,
  bdistance: 10, bheight: 20, bwidth: 30, bdepth: 20
});
assert.equal(roofCalculation.valid, true);
const roofZones = context.buildMapCoverageZones(roofCalculation.beams, 250);
assert.equal(JSON.stringify(roofZones.map(({ surface, has_ground_contact }) => [surface, has_ground_contact])),
  JSON.stringify([['roof', false], ['roof', false], ['roof', false]]),
  'the website retains roof hits as surface outcomes without ground bands');
for (const [zone, expected] of roofZones.map((zone, index) => [zone, [14.2815, 17.3205, 21.4451][index]])) {
  assert.ok(Math.abs(zone.surface_distance_m - expected) < 0.001, 'roof hit distance must remain unchanged');
  assert.equal(zone.has_ground_contact, false, 'a roof hit cannot create a ground landing');
}
assert.equal(JSON.stringify(context.buildMapBeamSegments(roofCalculation.beams, 250).map(({ label }) => label)),
  JSON.stringify([
    'roof surface at 14.3 m; no ground contact',
    'roof surface at 17.3 m; no ground contact',
    'roof surface at 21.4 m; no ground contact'
  ]), 'roof hit labels must retain their existing surface and distance');
const roofSummaryHtml = context.mapZoneSummaryHtml(roofZones, 250);
for (const distance of ['14.3', '17.3', '21.4']) {
  assert.ok(roofSummaryHtml.includes('Roof · ' + distance + ' m · no ground'));
}

const origin = { lat: 0, lng: 0 };
const lowerBand = context.buildMapCoverageBand(origin, 90, 60, 0, 100, 4);
const mainBand = context.buildMapCoverageBand(origin, 90, 60, 100, 240, 4);
assert.equal(lowerBand.length, 7, 'inner radius zero should close at the origin');
assert.equal(mainBand.length, 11, 'an annular band should contain both sampled arcs and closure');
assert.equal(JSON.stringify(lowerBand.slice(0, 5)), JSON.stringify(mainBand.slice(5, 10).reverse()), 'adjacent zones should share the exact sampled radial boundary');
const centreLine = context.segmentLatLngs(origin, 90, { startDistance: 100, endDistance: 240 });
assert.ok(Math.abs(centreLine[1][0] - mainBand[2][0]) < 1e-12);
assert.ok(Math.abs(centreLine[1][1] - mainBand[2][1]) < 1e-12, 'centreline endpoint should land on the shared-radius arc');
assert.ok(Math.abs(mainBand[0][0] - context.mapDestinationPoint(0, 0, 60, 240).lat) < 1e-12, 'the first ray should use azimuth minus half HBW');
assert.ok(Math.abs(mainBand[0][1] - context.mapDestinationPoint(0, 0, 60, 240).lng) < 1e-12);
assert.ok(Math.abs(mainBand[4][0] - context.mapDestinationPoint(0, 0, 120, 240).lat) < 1e-12, 'the second ray should use azimuth plus half HBW');
assert.ok(Math.abs(mainBand[4][1] - context.mapDestinationPoint(0, 0, 120, 240).lng) < 1e-12);
assert.equal(context.buildMapCoverageBand(origin, 90, 180, 0, 100, 24), null, 'HBW 180 should be rejected');
assert.equal(context.buildMapCoverageBand(origin, 90, 60, 100, 100, 24), null, 'zero-width bands should not draw polygons');
const datelineBand = context.buildMapCoverageBand({ lat: 0, lng: 179.999 }, 90, 60, 0, 1000, 24);
assert.ok(datelineBand.every((point) => Math.abs(point[1] - 179.999) < 1), 'dateline longitudes should be unwrapped locally');

assert.equal(JSON.stringify(context.getTiltMapColors()), JSON.stringify({
  lower: '#c7ff2f',
  main: '#ffc247',
  upper: '#35e6ff'
}));
const segments = context.buildMapBeamSegments(beams, 500);
assert.equal(JSON.stringify(segments.map(({ key, startDistance, endDistance, groundDistance, hasGroundContact }) => ({
  key, startDistance, endDistance, groundDistance, hasGroundContact
}))), JSON.stringify([
  { key: 'lower', startDistance: 0, endDistance: 100, groundDistance: 100, hasGroundContact: true },
  { key: 'main', startDistance: 100, endDistance: 240, groundDistance: 240, hasGroundContact: true },
  { key: 'upper', startDistance: 240, endDistance: 420, groundDistance: 420, hasGroundContact: true }
]));

const narrowCalculation = context.calculateCoverage({
  ha: 33, mtilt: 2, etilt: 3, vbw: 6.5, hbw: 60,
  bdistance: null, bheight: null, bwidth: null, bdepth: null
});
const wideCalculation = context.calculateCoverage({
  ha: 33, mtilt: 2, etilt: 3, vbw: 10, hbw: 60,
  bdistance: null, bheight: null, bwidth: null, bdepth: null
});
assert.equal(narrowCalculation.valid, true);
assert.equal(wideCalculation.valid, true);
const narrowZones = context.buildMapCoverageZones(narrowCalculation.beams, 5000);
const wideZones = context.buildMapCoverageZones(wideCalculation.beams, 5000);
assert.notEqual(narrowZones[2].outer_m, wideZones[2].outer_m, 'changing VBW should move actual zone limits at a fixed display range');

const calls = { polygons: [], polylines: [], circleMarkers: [], markers: [], groups: [], controls: [] };
function makeLayer(kind, geometry, options) {
  return {
    kind, geometry, options: options || {}, tooltip: '',
    bindTooltip(text) { this.tooltip = text; return this; },
    addTo(group) { this.group = group; if (group && group.layers) group.layers.push(this); return this; },
    setStyle(style) { this.style = style; },
    setOpacity(opacity) { this.opacity = opacity; }
  };
}
function makeGroup() {
  const group = {
    layers: [], cleared: false, removed: false,
    addTo(map) { this.map = map; return this; },
    eachLayer(callback) { this.layers.forEach(callback); },
    clearLayers() { this.cleared = true; this.layers = []; },
    remove() { this.removed = true; }
  };
  calls.groups.push(group);
  return group;
}
const mapStub = { fitBounds() {}, removeControl(control) { control.remove(); } };
context.L = {
  latLng(lat, lng) { return { lat, lng }; },
  latLngBounds(points) { return { points, pad() { return this; } }; },
  layerGroup: makeGroup,
  polygon(points, options) { const layer = makeLayer('polygon', points, options); calls.polygons.push(layer); return layer; },
  polyline(points, options) { const layer = makeLayer('polyline', points, options); calls.polylines.push(layer); return layer; },
  circleMarker(point, options) { const layer = makeLayer('circleMarker', point, options); calls.circleMarkers.push(layer); return layer; },
  marker(point, options) { const layer = makeLayer('marker', point, options); calls.markers.push(layer); return layer; },
  divIcon(options) { return options; },
  control(options) {
    return {
      options, removed: false,
      onAdd() {},
      addTo(map) { this.map = map; this.element = this.onAdd(map); calls.controls.push(this); return this; },
      remove() { this.removed = true; }
    };
  },
  DomUtil: {
    create(tagName, className) {
      return { tagName, className, innerHTML: '', setAttribute(name, value) { this[name] = value; } };
    }
  }
};
for (const [id, value] of Object.entries({
  'map-coordinates': '0,0', 'map-azimuth': '90',
  ha: '33', mtilt: '2', etilt: '3', vbw: '6.5', hbw: '60',
  bdistance: '', bheight: '', bwidth: '', bdepth: ''
})) elements[id].value = value;
context.firstGroup = makeGroup();
context.mapStub = mapStub;
context.mapResult = { inputs: { hbw: 60 }, beams };
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot(); tiltMapState.map = mapStub; ' +
  'tiltMapState.overlays = firstGroup; tiltMapState.hasRenderedMap = true;',
  context
);
assert.equal(context.plotBeamPreview(context.mapResult), true, 'valid map rendering should complete');
assert.equal(calls.polygons.length, 3);
assert.deepEqual(calls.polygons.map((layer) => layer.options.fillOpacity), [0.2, 0.2, 0.2]);
assert.deepEqual(calls.polygons.map((layer) => layer.options.fillColor), ['#32e875', '#ffe45e', '#ff4d5a']);
assert.equal(calls.polylines.filter((layer) => layer.options.weight === 5).length, 3);
assert.deepEqual(calls.circleMarkers.map((layer) => layer.options.fillOpacity), [1, 1, 1]);
for (const [key, lineColor, zone] of [
  ['lower', '#c7ff2f', zones[0]],
  ['main', '#ffc247', zones[1]],
  ['upper', '#35e6ff', zones[2]]
]) {
  const line = calls.polylines.find((layer) => layer.options.weight === 5 && layer.options.color === lineColor);
  const band = context.buildMapCoverageBand(origin, 90, 60, zone.inner_m, zone.outer_m, 24);
  assert.ok(Math.abs(line.geometry[1][0] - band[12][0]) < 1e-12, key + ' line endpoint latitude should match its zone radius');
  assert.ok(Math.abs(line.geometry[1][1] - band[12][1]) < 1e-12, key + ' line endpoint longitude should match its zone radius');
}
const firstRenderedGroup = calls.groups[calls.groups.length - 1];
vm.runInContext('invalidateMapPreview();', context);
assert.equal(firstRenderedGroup.layers.length, 0, 'invalidating results should remove all old Leaflet overlays');

const surfaceResult = {
  inputs: { hbw: 60 },
  beams: {
    lower: { status: 'hit', surface: 'ground', hitPoint: { x: 80, y: 0 } },
    main: { status: 'hit', surface: 'front', hitPoint: { x: 100, y: 30 } },
    upper: { status: 'no_forward_hit', surface: null, hitPoint: null }
  }
};
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
const polygonStart = calls.polygons.length;
const dotStart = calls.circleMarkers.length;
const labelStart = calls.markers.length;
assert.equal(context.plotBeamPreview(surfaceResult), true);
assert.deepEqual(calls.polygons.slice(polygonStart).map((layer) => layer.options.fillOpacity), [0.2, 0]);
assert.equal(calls.circleMarkers[dotStart + 1].options.fillOpacity, 0, 'non-ground surface endpoints must not look like landings');
assert.ok(calls.markers.slice(labelStart).some((layer) => String(layer.options.icon.html).includes('front contact at 100.0 m')));
assert.ok(calls.markers.slice(labelStart).some((layer) => String(layer.options.icon.html).includes('no ground contact; continuation shown dashed')));
const surfaceSummary = calls.controls[calls.controls.length - 1];
assert.ok(surfaceSummary, 'all beam outcomes should remain visible when the final band collapses');
assert.match(surfaceSummary.element.innerHTML, /Lower/);
assert.match(surfaceSummary.element.innerHTML, /Main/);
assert.match(surfaceSummary.element.innerHTML, /Upper/);
assert.match(surfaceSummary.element.innerHTML, /Front/);
assert.match(surfaceSummary.element.innerHTML, /No ground contact/);

const cappedResult = {
  inputs: { hbw: 60 },
  beams: {
    lower: { status: 'hit', surface: 'ground', hitPoint: { x: 600000, y: 0 } },
    main: { status: 'hit', surface: 'ground', hitPoint: { x: 700000, y: 0 } },
    upper: { status: 'hit', surface: 'ground', hitPoint: { x: 800000, y: 0 } }
  }
};
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
const cappedDotIndex = calls.circleMarkers.length;
const cappedLabelIndex = calls.markers.length;
assert.equal(context.plotBeamPreview(cappedResult), true);
assert.equal(calls.circleMarkers[cappedDotIndex].options.fillOpacity, 0, 'a clipped endpoint should use an open marker');
assert.ok(calls.markers.slice(cappedLabelIndex).some((layer) => String(layer.options.icon.html).includes('600000.0 m; map clipped at 500000.0 m')));
const cappedSummary = calls.controls[calls.controls.length - 1];
assert.match(cappedSummary.element.innerHTML, /600000\.0 m/);
assert.match(cappedSummary.element.innerHTML, /700000\.0 m/);
assert.match(cappedSummary.element.innerHTML, /800000\.0 m/);
assert.equal(calls.markers.slice(cappedLabelIndex).filter((layer) =>
  String(layer.options.icon.html).includes('Lower:')
).length, 1, 'coincident clipped outcomes should use one grouped endpoint label');
assert.equal(calls.circleMarkers.length - cappedDotIndex, 1, 'all clipped beams share one open endpoint marker');

const allNoContactResult = {
  inputs: { hbw: 60 },
  beams: {
    lower: { status: 'no_forward_hit', surface: null, hitPoint: null },
    main: { status: 'no_forward_hit', surface: null, hitPoint: null },
    upper: { status: 'no_forward_hit', surface: null, hitPoint: null }
  }
};
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
const noContactLabelsStart = calls.markers.length;
const noContactDotsStart = calls.circleMarkers.length;
assert.equal(context.plotBeamPreview(allNoContactResult), true);
const noContactLabels = calls.markers.slice(noContactLabelsStart).filter((layer) =>
  String(layer.options.icon.html).includes('Lower:')
);
assert.equal(noContactLabels.length, 1, 'all no-ground outcomes at the display cap should share one label');
for (const name of ['Lower', 'Main', 'Upper']) {
  assert.ok(String(noContactLabels[0].options.icon.html).includes(name + ': no ground contact'));
}
assert.equal(calls.circleMarkers.length - noContactDotsStart, 1);
assert.equal(calls.circleMarkers.at(-1).options.fillOpacity, 0, 'no-ground continuation uses only an open marker');

const verticalResult = {
  inputs: { hbw: 60 },
  beams: {
    lower: { status: 'no_forward_hit', surface: null, hitPoint: null },
    main: { status: 'hit', surface: 'ground', hitPoint: { x: 0, y: 0 } },
    upper: { status: 'hit', surface: 'ground', hitPoint: { x: 5.289809421, y: 0 } }
  }
};
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
const verticalLabelsStart = calls.markers.length;
const verticalDotsStart = calls.circleMarkers.length;
assert.equal(context.plotBeamPreview(verticalResult), true);
const verticalLabels = calls.markers.slice(verticalLabelsStart).filter((layer) =>
  String(layer.options.icon.html).includes('Main: ground contact at antenna site')
);
assert.equal(verticalLabels.length, 1, 'zero-distance main contact retains its outcome label');
assert.equal(calls.circleMarkers.length - verticalDotsStart, 2,
  'the origin contact must not add a landing dot over the antenna marker');

const mixedCapResult = {
  inputs: { hbw: 60 },
  beams: {
    lower: { status: 'hit', surface: 'ground', hitPoint: { x: 500000, y: 0 } },
    main: { status: 'hit', surface: 'ground', hitPoint: { x: 600000, y: 0 } },
    upper: { status: 'hit', surface: 'ground', hitPoint: { x: 700000, y: 0 } }
  }
};
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
const mixedCapLabelsStart = calls.markers.length;
const mixedCapDotsStart = calls.circleMarkers.length;
assert.equal(context.plotBeamPreview(mixedCapResult), true);
const mixedCapLabels = calls.markers.slice(mixedCapLabelsStart).filter((layer) =>
  String(layer.options.icon.html).includes('Lower: ground contact at 500000.0 m')
);
assert.equal(mixedCapLabels.length, 1, 'a real contact and clipped rays at C should share one readable label');
assert.match(String(mixedCapLabels[0].options.icon.html), /Main: ground contact at 600000\.0 m; map clipped/);
assert.match(String(mixedCapLabels[0].options.icon.html), /Upper: ground contact at 700000\.0 m; map clipped/);
assert.equal(calls.circleMarkers.length - mixedCapDotsStart, 2,
  'a true contact at C keeps a filled marker separate from the clipped open marker');
assert.deepEqual(calls.circleMarkers.slice(mixedCapDotsStart).map((layer) => layer.options.fillOpacity), [1, 0]);
vm.runInContext('invalidateMapPreview();', context);
assert.equal(cappedSummary.removed, true, 'invalidating the map should remove the grouped beam outcome legend');

const inconsistentBeams = {
  lower: { status: 'hit', surface: 'ground', hitPoint: { x: 100, y: 0 } },
  main: { status: 'hit', surface: 'ground', hitPoint: { x: 80, y: 0 } },
  upper: { status: 'hit', surface: 'ground', hitPoint: { x: 120, y: 0 } }
};
assert.throws(() => context.buildMapCoverageZones(inconsistentBeams, 250), /nondecreasing/);
vm.runInContext(
  'tiltMapState.hasValidCalculation = true; tiltMapState.isStale = false; ' +
  'tiltMapState.calculatorSnapshot = calculatorInputSnapshot();',
  context
);
assert.equal(context.plotBeamPreview(cappedResult), true, 'restore a valid overlay before testing invalid-allocation cleanup');
const staleOverlays = vm.runInContext('tiltMapState.overlays', context);
assert.ok(staleOverlays.layers.length > 0, 'test starts with existing overlays to verify invalid-allocation cleanup');
assert.doesNotThrow(() => assert.equal(context.plotBeamPreview({ inputs: { hbw: 60 }, beams: inconsistentBeams }), false));
assert.equal(staleOverlays.layers.length, 0, 'invalid zone allocation must clear the stale overlays');
assert.equal(elements['map-status'].dataset.state, 'error');

console.log('PASS map preview landing-zone and beam-line contract');
