import { makeSpec } from '../../../../shared/chromatography/makeSpec.jsx';
import { useLab } from './engine/useStrip.js';

export const spec = makeSpec({ code: 'XII-CHE-E01', title: 'Leaf and flower pigments', subtitle: 'Rf = distance moved by the band / distance moved by the solvent front', samples: ['spinach', 'marigold', 'hibiscus'], store: useLab });
