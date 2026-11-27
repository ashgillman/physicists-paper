import { makeSheet } from './polar/geometry.js';
import { defaults } from './polar/settings.js';
import { showSheet } from './polar/svg.js';

showSheet(document.querySelector('#sample'), makeSheet({
  ...defaults,
  gridSpacing: 10,
  fields: [10, 20],
  fieldAngle: 45,
}));
