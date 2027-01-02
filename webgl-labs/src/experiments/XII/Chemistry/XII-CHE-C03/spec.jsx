import { makeSpec } from '../../../../shared/calorimetry/makeSpec.jsx';
import { useLab } from './engine/useMixing.js';

export const spec = makeSpec({ code: 'XII-CHE-C03', mode: 'mixing', title: 'Mixing acetone and chloroform', subtitle: 'ΔH = −q / (n₁ + n₂), greatest at equal numbers of molecules', store: useLab });
