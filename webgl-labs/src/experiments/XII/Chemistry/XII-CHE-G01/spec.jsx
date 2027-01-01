import { makeSpec } from '../../../../shared/synthesis/makeSpec.jsx';
import { useLab } from './engine/useSynthesis.js';

export const spec = makeSpec({ code: 'XII-CHE-G01', title: 'Acetanilide', subtitle: 'C₆H₅NH₂ + (CH₃CO)₂O → C₆H₅NHCOCH₃ + CH₃COOH', id: 'acetanilide', store: useLab });
