import {
  clip, endPath, grayscale, PDFDocument, PDFString, popGraphicsState, PrintScaling,
  pushGraphicsState, rectangle, StandardFonts,
} from 'pdf-lib';
import { qrRuns } from './geometry.js';

const pt = (mm) => mm * 72 / 25.4;

export async function sheetPdf({ width, height, halfWidth, halfHeight, scene }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Polar paper');
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  const page = pdf.addPage([pt(width), pt(height)]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pdfX = (x) => pt(width / 2 + x);
  const pdfY = (y) => pt(height / 2 - y);
  const point = ([x, y]) => ({ x: pdfX(x), y: pdfY(y) });
  const box = (x, y, w, h) => ({
    x: pdfX(x), y: pdfY(y + h), width: pt(w), height: pt(h),
  });
  const bounds = box(-halfWidth, -halfHeight, 2 * halfWidth, 2 * halfHeight);
  page.pushOperators(
    pushGraphicsState(), rectangle(bounds.x, bounds.y, bounds.width, bounds.height),
    clip(), endPath(),
  );

  for (const item of scene) {
    const color = grayscale(item.shade ?? 0);
    switch (item.kind) {
      case 'line':
        page.drawLine({
          start: point(item.from), end: point(item.to), thickness: pt(item.weight), color,
        });
        break;
      case 'circle':
        page.drawCircle({
          x: pdfX(item.x), y: pdfY(item.y), size: pt(item.r),
          ...(item.fill ? { color } : { borderColor: color, borderWidth: pt(item.weight) }),
        });
        break;
      case 'rect':
        page.drawRectangle({ ...box(item.x, item.y, item.width, item.height), color });
        break;
      case 'text': {
        const size = pt(item.size);
        const textWidth = font.widthOfTextAtSize(item.text, size);
        const alignment = { start: 0, middle: 0.5, end: 1 };
        const x = pdfX(item.x) - textWidth * alignment[item.align];
        const y = pdfY(item.y);
        if (item.background !== false) {
          page.drawRectangle({
            x: x - pt(0.3), y: y - pt(0.25),
            width: textWidth + pt(0.6), height: size * 0.85 + pt(0.25),
            color: grayscale(1),
          });
        }
        page.drawText(item.text, { x, y, size, font, color });
        if (item.url) {
          const annotation = pdf.context.obj({
            Type: 'Annot',
            Subtype: 'Link',
            Rect: [x, y - pt(0.3), x + textWidth, y + size],
            Border: [0, 0, 0],
            A: { S: 'URI', URI: PDFString.of(item.url) },
          });
          page.node.addAnnot(pdf.context.register(annotation));
        }
        break;
      }
      case 'qr':
        for (const run of qrRuns(item)) {
          page.drawRectangle({ ...box(run.x, run.y, run.width, item.moduleSize), color });
        }
        break;
    }
  }
  page.pushOperators(popGraphicsState());
  page.drawRectangle({ ...bounds, borderColor: grayscale(0.2), borderWidth: pt(0.22) });
  return pdf.save();
}
