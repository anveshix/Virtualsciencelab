import { makeSpec } from '../../../../shared/clock/makeSpec.jsx';
import { useLab } from './engine/useIodine.js';

export const spec = makeSpec({ code: 'XII-CHE-B02', kind: 'iodine', title: 'The iodine clock', subtitle: '1/t ∝ k [I⁻][H₂O₂]', store: useLab });
