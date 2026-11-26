import { makeSheet } from './geometry.js';
import { paperSizes, parseAngles, parseFieldSizes } from './settings.js';
import { sheetSvg, showSheet } from './svg.js';

const form = document.querySelector('#settings');
const inputs = form.elements;
const figure = document.querySelector('#preview');
const preview = document.querySelector('#sheet');
const info = document.querySelector('#sheet-info');
const error = document.querySelector('#error');
const pdfButton = document.querySelector('#pdf');
const svgButton = document.querySelector('#svg');

let currentSheet;
let exporting = false;

function readSettings() {
  const custom = inputs.paper.value === 'custom';
  document.querySelector('#orientation').hidden = custom;
  document.querySelector('#dimensions').hidden = !custom;
  inputs.orientation.disabled = custom;
  inputs.width.disabled = !custom;
  inputs.height.disabled = !custom;
  inputs.radius.disabled = !inputs.circle.checked;
  inputs.major.disabled = !inputs.hasMajor.checked;
  inputs.minor.disabled = !inputs.hasMinor.checked;
  inputs.gridSpacing.disabled = !inputs.hasGrid.checked;
  inputs.fieldSizes.disabled = !inputs.hasFields.checked;
  inputs.fieldAngle.disabled = !inputs.hasFields.checked;

  const invalid = Array.from(inputs).find(input => input.willValidate && !input.validity.valid);
  if (invalid) throw new Error(`${invalid.labels[0].textContent.trim()}. ${invalid.validationMessage}`);

  const value = name => inputs[name].valueAsNumber;
  let [width, height] = custom ? [value('width'), value('height')] : paperSizes[inputs.paper.value];
  if (!custom && inputs.orientation.value === 'portrait') [width, height] = [height, width];

  const margin = value('margin');
  if (width - 2 * margin < 65 || height - 2 * margin < 50) {
    throw new Error('Use a smaller margin or larger sheet to leave at least 65 × 50 mm for the grid.');
  }
  const major = inputs.hasMajor.checked ? value('major') : 0;
  const minor = inputs.hasMinor.checked ? value('minor') : 0;
  if (major && minor && minor >= major) {
    throw new Error('Choose a minor ring spacing smaller than the major ring spacing.');
  }

  return {
    width, height, margin, major, minor,
    angles: parseAngles(inputs.angles.value),
    throughCentre: inputs.throughCentre.checked,
    dot: inputs.dot.checked,
    centreCircleRadius: inputs.circle.checked ? value('radius') : 0,
    offsets: inputs.offsets.checked,
    printCheck: inputs.printCheck.checked,
    attribution: inputs.attribution.checked,
    gridSpacing: inputs.hasGrid.checked ? value('gridSpacing') : 0,
    fields: inputs.hasFields.checked ? parseFieldSizes(inputs.fieldSizes.value) : [],
    fieldAngle: value('fieldAngle'),
  };
}

function update() {
  try {
    const settings = readSettings();
    currentSheet = makeSheet(settings);
    const { printCheck, width, height, omittedFields } = currentSheet;
    let description = `${width} × ${height} mm`;
    if (printCheck) {
      description += ` · Print check ${printCheck.label}`;
    } else if (settings.printCheck) {
      description += ' · Increase the sheet size or reduce its margin to fit the print-check points.';
    }
    if (omittedFields.length) {
      const sizes = omittedFields.map(size => `${size} × ${size} cm`).join(', ');
      description += ` · No square outlines fit for ${sizes}.`;
    }
    info.textContent = description;
    showSheet(preview, currentSheet);
    error.hidden = true;
  } catch (problem) {
    currentSheet = undefined;
    info.textContent = '';
    error.textContent = problem.message;
    error.hidden = false;
  }
  figure.hidden = !currentSheet;
  pdfButton.disabled = !currentSheet || exporting;
  svgButton.disabled = !currentSheet;
}

function download(blob, { width, height }, extension) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `polar-paper-${width}x${height}mm.${extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

form.addEventListener('submit', event => event.preventDefault());
let pendingUpdate;
form.addEventListener('input', () => {
  cancelAnimationFrame(pendingUpdate);
  pendingUpdate = requestAnimationFrame(update);
});

svgButton.addEventListener('click', () => {
  update();
  if (currentSheet) {
    download(new Blob([sheetSvg(currentSheet)], { type: 'image/svg+xml' }), currentSheet, 'svg');
  }
});

pdfButton.addEventListener('click', async () => {
  update();
  const sheet = currentSheet;
  if (!sheet || exporting) return;
  exporting = true;
  pdfButton.disabled = true;
  pdfButton.textContent = 'Preparing PDF…';
  try {
    const { sheetPdf } = await import('./pdf.js');
    download(new Blob([await sheetPdf(sheet)], { type: 'application/pdf' }), sheet, 'pdf');
  } catch (problem) {
    console.error(problem);
    error.textContent = 'The PDF could not be generated. Try downloading it again.';
    error.hidden = false;
  } finally {
    exporting = false;
    pdfButton.disabled = !currentSheet;
    pdfButton.textContent = 'Download PDF';
  }
});

update();
