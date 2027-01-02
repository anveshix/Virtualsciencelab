import { makeSpec } from '../../../../shared/synthesis/makeSpec.jsx';
import { useLab } from './engine/useSynthesis.js';

export const spec = makeSpec({ code: 'XII-CHE-G03', title: 'p-Nitroacetanilide', subtitle: 'Acetanilide + HNO₃ (conc. H₂SO₄) → p-nitroacetanilide, mostly', id: 'nitro', store: useLab });
