import { makeSpec } from '../../../../shared/clock/makeSpec.jsx';
import { useLab } from './engine/useThio.js';

export const spec = makeSpec({ code: 'XII-CHE-B01', kind: 'thio', title: 'The vanishing cross', subtitle: 'rate ∝ 1/t = k [S₂O₃²⁻]', store: useLab });
