import { makeSpec } from '../../../../shared/synthesis/makeSpec.jsx';
import { useLab } from './engine/useSynthesis.js';

export const spec = makeSpec({ code: 'XII-CHE-G04', title: 'Aniline yellow', subtitle: 'ArN₂⁺Cl⁻ + C₆H₅NH₂ → diazoaminobenzene → (warm) p-aminoazobenzene', id: 'yellow', store: useLab });
