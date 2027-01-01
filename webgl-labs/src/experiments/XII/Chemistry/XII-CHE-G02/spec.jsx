import { makeSpec } from '../../../../shared/synthesis/makeSpec.jsx';
import { useLab } from './engine/useSynthesis.js';

export const spec = makeSpec({ code: 'XII-CHE-G02', title: 'Dibenzalacetone', subtitle: '2 C₆H₅CHO + CH₃COCH₃ → (C₆H₅CH=CH)₂CO + 2 H₂O', id: 'dibenzal', store: useLab });
