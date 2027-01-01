import { makeSpec } from '../../../../shared/chromatography/makeSpec.jsx';
import { useLab } from './engine/useStrip.js';

export const spec = makeSpec({ code: 'XII-CHE-E02', title: 'Two cations on paper', subtitle: 'Rf and the colour each ion gives with its reagent', samples: ['copperIron', 'nickelCobalt'], store: useLab });
