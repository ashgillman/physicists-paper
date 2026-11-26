import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { makeSheet } from '../src/polar/geometry.js';
import { sheetPdf } from '../src/polar/pdf.js';
import { defaults, parseAngles, parseFieldSizes } from '../src/polar/settings.js';

const sheet = options => makeSheet({ ...defaults, attribution: false, dot: false, centreCircleRadius: 0, offsets: false, printCheck: false, major: 10, ...options });
const circles = options => sheet(options).scene.filter(item => item.kind === 'circle');
const closeTo = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≈ ${expected}`);
const delta = (a, b) => a.map((value, index) => value - b[index]);
const length = point => Math.hypot(...point);

test('Cartesian rulings use the chosen pitch centred on the sheet', () => {
  const rulings = scene => scene.filter(item => item.kind === 'line' && item.shade === 0.83);
  assert.equal(rulings(sheet({}).scene).length, 0);
  const source = sheet({ gridSpacing: 12.5 });
  const lines = rulings(source.scene);
  const vertical = lines.filter(item => item.from[0] === item.to[0]);
  assert.deepEqual(vertical.slice(0, 3).map(item => item.from[0]), [-137.5, -125, -112.5]);
  assert.ok(vertical.some(item => item.from[0] === 0 && item.from[1] === -source.halfHeight));
});

test('field sides have a normal centimetre at each corner followed inward by 1 mm and 0.5 mm pairs', () => {
  const source = sheet({ fields: [10], fieldAngle: 45 });
  const segment = (from, to) => source.scene.filter(item => item.kind === 'line'
    && item.from[1] === from && item.to[1] === to && item.from[0] === item.to[0]);
  assert.deepEqual(segment(-50, -40).map(item => item.from[0]), [50]);
  assert.deepEqual(segment(-40, -30).map(item => item.from[0]), [50, 51, 49]);
  assert.deepEqual(segment(-30, -20).map(item => item.from[0]), [50, 50.5, 49.5]);
  assert.deepEqual(segment(20, 30).map(item => item.from[0]), [50, 50.5, 49.5]);
  assert.deepEqual(segment(30, 40).map(item => item.from[0]), [50, 51, 49]);
  assert.deepEqual(segment(40, 50).map(item => item.from[0]), [50]);
});

test('square-field outlines have exact side lengths and deduplicate quarter turns', () => {
  const fields = parseFieldSizes('10x10, 20, 10, 1000');
  assert.deepEqual(fields, [10, 20, 1000]);
  assert.throws(() => parseFieldSizes('10x15'));
  const source = sheet({ fields, fieldAngle: 45 });
  const normal = source.scene.filter(item => item.kind === 'line' && item.weight === 0.26);
  const edges = normal.filter(item => length(delta(item.to, item.from)) > 10.1);
  assert.equal(edges.length, 16);
  for (const [index, edge] of edges.entries()) {
    const [x, y] = edge.from.map((value, axis) => (value + edge.to[axis]) / 2);
    closeTo(length(delta(edge.to, edge.from)) + 60, index < 8 ? 100 : 200);
    closeTo(Math.hypot(x, y), index < 8 ? 50 : 100);
    closeTo(Math.sin(4 * Math.atan2(y, x)), 0);
  }
  assert.deepEqual(source.omittedFields, [1000]);
  assert.ok(normal.slice(36).some(edge => Math.abs(edge.from[0]) > source.halfWidth));
  assert.ok(!source.scene.some(item => item.kind === 'text'));
});

test('angular steps are ordered and shared spokes use their coarsest tier', () => {
  assert.deepEqual(parseAngles('5, 90°, 30 90'), [90, 30, 5]);
  assert.throws(() => parseAngles('0, 4'));
  for (const throughCentre of [false, true]) {
    const options = { angles: [90, 30, 5], throughCentre };
    const spokes = sheet(options).scene.filter(item => item.kind === 'line');
    assert.equal(spokes.length, 72);
    const across = spokes.find(line => line.to[0] > 0 && line.to[1] === 0);
    const angled = spokes.find(line => line.to[0] > 0 && Math.abs(line.to[1] / line.to[0] + Math.tan(Math.PI / 6)) < 1e-8);
    closeTo(length(across.from), throughCentre ? 0 : 10);
    closeTo(length(angled.from), throughCentre ? 0 : 20);
    assert.ok(across.weight > angled.weight && across.shade < angled.shade);
  }
});

test('minor rings skip the first major interval and duplicate radii', () => {
  const rings = circles({});
  assert.equal(rings.filter(item => item.r <= 10).length, 1);
  assert.equal(rings.filter(item => item.r === 20).length, 1);
  assert.ok(rings.some(item => item.r === 11));
  assert.ok(circles({ major: 0 }).some(item => item.r === 1));
  assert.equal(circles({ minor: 0, major: 0 }).length, 0);
  assert.deepEqual(circles({ minor: 0, major: 0, dot: true, centreCircleRadius: 1 }).map(item => item.r), [1, 0.22]);
});

test('cardinal lines alternate centred and offset over 10 mm intervals', () => {
  for (const throughCentre of [false, true]) {
    const start = throughCentre ? 0 : 10;
    const { scene } = sheet({ angles: [90], offsets: true, throughCentre });
    const east = scene.filter(item => item.kind === 'line' && item.from[0] >= start && item.to[0] > item.from[0]);
    const at = offset => east.filter(item => item.from[0] === start + offset);
    assert.deepEqual(at(0).map(item => item.from[1]), [0]);
    assert.deepEqual(at(10).map(item => item.from[1]), [0, -0.5, 0.5]);
    assert.deepEqual(at(20).map(item => item.from[1]), [0]);
    assert.deepEqual(at(30).map(item => item.from[1]), [0, -1, 1]);
    for (const line of east.filter(item => item.from[0] < start + 40)) {
      assert.equal(line.to[0] - line.from[0], 10);
    }
    assert.ok(at(10)[1].shade < at(10)[0].shade);
  }
});

test('four circled print-check points span the largest whole-centimetre 3–4–5 rectangle', () => {
  const cases = [
    [{}, 27, 36, 45],
    [{ width: 420, height: 297 }, 36, 27, 45],
    [{ width: 210, height: 297 }, 18, 24, 30],
    [{ width: 90.5, height: 85.2 }, 4, 3, 5],
    [{ width: 102.2, height: 82.2 }, 4, 3, 5],
  ];
  for (const [options, xCm, yCm, diagCm] of cases) {
    const { scene, printCheck, halfWidth, halfHeight } = sheet({ ...options, printCheck: true, attribution: true });
    const dots = scene.filter(item => item.kind === 'circle' && item.fill && item.r === 0.22);
    const points = dots.map(({ x, y }) => [x, y]);
    const [topLeft, topRight, bottomLeft, bottomRight] = points;
    const label = `(${xCm}-${yCm}-${diagCm} cm)`;
    assert.equal(printCheck.label, label);
    assert.equal(points.length, 4);
    assert.equal(length(delta(topRight, topLeft)), 10 * xCm);
    assert.equal(length(delta(bottomRight, topRight)), 10 * yCm);
    assert.equal(length(delta(bottomRight, topLeft)), 10 * diagCm);
    assert.equal(length(delta(bottomLeft, topRight)), 10 * diagCm);
    const credit = scene.find(item => item.kind === 'rect');
    for (const [x, y] of points) {
      assert.ok(Math.abs(x) + 1.12 <= halfWidth && Math.abs(y) + 1.12 <= halfHeight);
      assert.ok(scene.some(item => item.kind === 'circle' && !item.fill && item.r === 1 && item.x === x && item.y === y));
      assert.ok(y + 2 <= credit.y || y - 2 >= credit.y + credit.height);
    }
    assert.equal(scene.filter(item => item.text === label).length, 4);
  }
  assert.equal(sheet({}).printCheck, null);
});

test('the PDF has one page with the requested exact size and print scaling preference', async () => {
  for (const dimensions of [{ width: 420, height: 297 }, { width: 193.2, height: 262.4 }]) {
    const source = sheet({ ...dimensions, printCheck: true, attribution: true, offsets: true });
    assert.ok(source.scene.some(item => item.kind === 'qr'));
    assert.ok(!sheet(dimensions).scene.some(item => item.kind === 'rect' || item.kind === 'qr'));
    const pdf = await PDFDocument.load(await sheetPdf(source));
    assert.equal(pdf.getPageCount(), 1);
    const page = pdf.getPage(0);
    const { width, height } = page.getSize();
    closeTo(width * 25.4 / 72, dimensions.width);
    closeTo(height * 25.4 / 72, dimensions.height);
    assert.equal(pdf.catalog.getViewerPreferences().getPrintScaling(), 'None');
    assert.equal(page.node.Annots().size(), 1);
  }
});
