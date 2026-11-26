import { qrRuns } from './geometry.js';

const colour = (shade) => {
  const channel = Math.round(shade * 255).toString(16).padStart(2, '0');
  return '#' + channel.repeat(3);
};
const number = (value) => Number(value.toFixed(5));

function markup(item) {
  const paint = colour(item.shade);
  switch (item.kind) {
    case 'line': {
      const [x1, y1] = item.from.map(number);
      const [x2, y2] = item.to.map(number);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${paint}" stroke-width="${number(item.weight)}"/>`;
    }
    case 'circle': {
      const style = item.fill ? `fill="${paint}"` : `fill="none" stroke="${paint}" stroke-width="${item.weight}"`;
      return `<circle cx="${item.x}" cy="${item.y}" r="${number(item.r)}" ${style}/>`;
    }
    case 'rect':
      return `<rect x="${number(item.x)}" y="${number(item.y)}" width="${number(item.width)}" height="${number(item.height)}" fill="${paint}"/>`;
    case 'text': {
      const halo = item.background === false ? '' : 'stroke="white" stroke-width="0.65" stroke-linejoin="round" paint-order="stroke"';
      const label = `<text x="${number(item.x)}" y="${number(item.y)}" font-size="${item.size}" text-anchor="${item.align}" fill="${paint}" ${halo}>${item.text}</text>`;
      return item.url ? `<a href="${item.url}">${label}</a>` : label;
    }
    case 'qr':
      return Array.from(qrRuns(item), run => markup({
        kind: 'rect', ...run, height: item.moduleSize, shade: 0,
      })).join('');
  }
}

export function sheetSvg({ width, height, halfWidth, halfHeight, scene }) {
  const bounds = `x="${-halfWidth}" y="${-halfHeight}" width="${2 * halfWidth}" height="${2 * halfHeight}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm"
    viewBox="${-width / 2} ${-height / 2} ${width} ${height}" font-family="Helvetica, Arial, sans-serif">
    <title>Polar grid paper</title>
    <defs><clipPath id="grid"><rect ${bounds}/></clipPath></defs>
    <rect x="${-width / 2}" y="${-height / 2}" width="${width}" height="${height}" fill="white"/>
    <g clip-path="url(#grid)">${scene.map(markup).join('')}</g>
    <rect ${bounds} fill="none" stroke="#333" stroke-width="0.22"/>
  </svg>`;
}

export function showSheet(image, sheet) {
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheetSvg(sheet));
  image.width = Math.min(740, Math.round(sheet.width / sheet.height * 540));
}
