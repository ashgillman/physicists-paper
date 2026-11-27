export const paperSizes = {
  a2: [594, 420],
  a3: [420, 297],
  a4: [297, 210],
  letter: [279.4, 215.9],
  tabloid: [431.8, 279.4],
};

export const defaults = {
  width: 297,
  height: 420,
  margin: 10,
  angles: [90, 45, 30, 10, 5, 1],
  throughCentre: false,
  dot: true,
  centreCircleRadius: 1,
  offsets: true,
  printCheck: true,
  attribution: true,
  major: 5,
  minor: 1,
  gridSpacing: 10,
  fields: [10, 20],
  fieldAngle: 45,
};

export function parseAngles(value) {
  const steps = value.trim().split(/[\s,°]+/u).filter(Boolean).map(Number);
  if (!steps.length || steps.some(step => !Number.isInteger(step) || step < 1 || step > 180)) {
    throw new Error('Enter angle steps from 1° to 180° as whole numbers.');
  }
  return [...new Set(steps)].sort((a, b) => b - a);
}

export function parseFieldSizes(value) {
  const sizes = value.split(',').map(entry => {
    const sides = entry.trim().split(/\s*[x×]\s*/iu).map(Number);
    return sides.length <= 2 && sides.every(side => side === sides[0]) ? sides[0] : NaN;
  });
  if (sizes.some(size => !Number.isFinite(size) || size <= 0)) {
    throw new Error('Enter positive square-field sizes in centimetres, separated by commas.');
  }
  return [...new Set(sizes)].sort((a, b) => a - b);
}
