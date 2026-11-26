import QRCode from 'qrcode';

const siteUrl = 'https://ashgillman.github.io/physicists-paper/';
const qr = QRCode.create(siteUrl, { errorCorrectionLevel: 'M' }).modules;
const ink = 0.12;
const white = 1;
const markerRadius = 1;
const markerWeight = 0.24;

const ray = (angle) => {
  const radians = angle * Math.PI / 180;
  return [Math.cos(radians), -Math.sin(radians)].map(value =>
    Math.abs(value) < 1e-12 ? 0 : value,
  );
};

const at = ([x, y], distance, offset = 0) => [
  x * distance - y * offset,
  y * distance + x * offset,
];

function addRings(scene, { major, minor }, radius) {
  for (let i = 1; minor && i * minor <= radius; i++) {
    const r = i * minor;
    const ratio = r / major;
    if (major && (r < major || Math.abs(ratio - Math.round(ratio)) < 1e-8)) continue;
    scene.push({ kind: 'circle', x: 0, y: 0, r, shade: 0.78, weight: 0.075 });
  }
  for (let i = 1; major && i * major <= radius; i++) {
    scene.push({ kind: 'circle', x: 0, y: 0, r: i * major, shade: 0.34, weight: 0.17 });
  }
}

function addOffsets(scene, labels, direction, start, radius, shade, weight) {
  const segment = 10;
  for (let index = 0; start + index * segment < radius; index++) {
    const from = start + index * segment;
    const to = Math.min(radius, from + segment);
    if (index % 2 === 0) {
      scene.push({ kind: 'line', from: at(direction, from), to: at(direction, to), shade, weight });
      continue;
    }
    const gap = index % 4 === 1 ? 0.5 : 1;
    scene.push({ kind: 'line', from: at(direction, from), to: at(direction, to), shade: 0.72, weight: 0.13 });
    for (const offset of [-gap, gap]) {
      scene.push({
        kind: 'line', from: at(direction, from, offset), to: at(direction, to, offset),
        shade: ink, weight: 0.19,
      });
    }
    const labelAt = Math.min((from + to) / 2, radius - 3);
    const [x, y] = at(direction, labelAt, 2.8 + gap + (direction[1] ? 0.9 : 0));
    labels.push({ kind: 'text', x, y, size: 1.65, shade: ink, text: `±${gap}`, align: 'middle' });
  }
}

function addSpokes(scene, labels, settings, halfWidth, halfHeight) {
  const angles = settings.offsets
    ? [...new Set([...settings.angles, 90])].sort((a, b) => b - a)
    : settings.angles;
  const families = new Map();
  const colours = [0.10, 0.24, 0.36, 0.46, 0.55, 0.63];
  const weights = [0.32, 0.23, 0.16, 0.115, 0.085, 0.07];

  angles.forEach((step, index) => {
    for (let angle = 0; angle < 180; angle += step) {
      // The hierarchy describes full axes, including when a step does not divide 180°.
      if (!families.has(angle)) families.set(angle, index);
    }
  });

  for (const [axis, index] of [...families].reverse()) {
    const shade = colours[index] ?? 0.63 + 0.27 * (1 - 0.88 ** (index - 5));
    const weight = weights[index] ?? 0.07 - 0.03 * (1 - 0.88 ** (index - 5));
    const start = settings.throughCentre ? 0 : 10 * (index + 1);
    for (const angle of [axis, axis + 180]) {
      const direction = ray(angle);
      const radius = Math.min(halfWidth / Math.abs(direction[0]), halfHeight / Math.abs(direction[1]));
      if (radius <= start) continue;
      if (settings.offsets && axis % 90 === 0) {
        addOffsets(scene, labels, direction, start, radius, shade, weight);
      } else {
        scene.push({ kind: 'line', from: at(direction, start), to: at(direction, radius), shade, weight });
      }
    }
  }
}

function printCheckRectangle(halfWidth, halfHeight) {
  const inset = markerRadius + markerWeight / 2;
  const [xRatio, yRatio] = halfWidth >= halfHeight ? [4, 3] : [3, 4];
  // A centimetre scale factor keeps both sides and the diagonal whole.
  const scale = Math.floor(Math.min(
    (halfWidth - inset) / (5 * xRatio),
    (halfHeight - inset) / (5 * yRatio),
  ));
  if (scale < 1) return null;
  const xCm = xRatio * scale;
  const yCm = yRatio * scale;
  const label = `(${xCm}-${yCm}-${5 * scale} cm)`;
  return { x: 5 * xCm, y: 5 * yCm, label };
}

function addPrintCheck(scene, check) {
  for (const [xSign, ySign] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = xSign * check.x;
    const y = ySign * check.y;
    scene.push(
      { kind: 'circle', x, y, r: markerRadius, shade: white, fill: true },
      { kind: 'circle', x, y, r: markerRadius, shade: ink, weight: markerWeight },
      { kind: 'circle', x, y, r: 0.22, shade: ink, fill: true },
      {
        kind: 'text', x: x - 2.8 * xSign, y: y + 0.7, size: 2.2, shade: ink,
        text: check.label, align: xSign === 1 ? 'end' : 'start',
      },
    );
  }
}

function addAttribution(scene, halfWidth, halfHeight, check) {
  const moduleSize = 0.33;
  const qrSide = (qr.size + 8) * moduleSize;
  const x = halfWidth - qrSide - 1.5;
  let y = halfHeight - qrSide - 1.5;
  // Keep the credit clear of the markers and labels along the bottom row.
  if (check && y < check.y + 2 && y + qrSide > check.y - 2) {
    y = check.y - 2 - qrSide;
  }
  scene.push({ kind: 'rect', x: x - 46, y, width: 46 + qrSide, height: qrSide, shade: white });
  const lines = ['Physicists Paper · CC BY 4.0', 'Copyright Ashley Gillman 2026', siteUrl.slice(8, -1)];
  lines.forEach((text, index) => {
    scene.push({
      kind: 'text', x: x - 0.7, y: y + 3.5 + index * 2.65, size: 1.95,
      shade: ink, text, align: 'end', background: false,
      url: index === 2 ? siteUrl : undefined,
    });
  });
  scene.push({ kind: 'qr', x: x + 4 * moduleSize, y: y + 4 * moduleSize, moduleSize, modules: qr });
}

export function makeSheet(settings) {
  const halfWidth = settings.width / 2 - settings.margin;
  const halfHeight = settings.height / 2 - settings.margin;
  const scene = [];
  const labels = [];
  addRings(scene, settings, Math.hypot(halfWidth, halfHeight));
  addSpokes(scene, labels, settings, halfWidth, halfHeight);
  scene.push(...labels);

  if (settings.centreCircleRadius) {
    scene.push({ kind: 'circle', x: 0, y: 0, r: settings.centreCircleRadius, shade: ink, weight: 0.23 });
  }
  if (settings.dot) {
    scene.push({ kind: 'circle', x: 0, y: 0, r: 0.22, shade: ink, fill: true });
  }
  const printCheck = settings.printCheck ? printCheckRectangle(halfWidth, halfHeight) : null;
  if (printCheck) addPrintCheck(scene, printCheck);
  if (settings.attribution) addAttribution(scene, halfWidth, halfHeight, printCheck);

  return { width: settings.width, height: settings.height, halfWidth, halfHeight, scene, printCheck };
}

export function* qrRuns({ x, y, modules, moduleSize }) {
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (!modules.get(row, column)) continue;
      const start = column;
      while (column + 1 < modules.size && modules.get(row, column + 1)) column++;
      yield { x: x + start * moduleSize, y: y + row * moduleSize, width: (column - start + 1) * moduleSize };
    }
  }
}
