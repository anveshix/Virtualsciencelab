import { makeSpec } from '../../../../shared/calorimetry/makeSpec.jsx';
import { useLab } from './engine/useDissolution.js';

export const spec = makeSpec({ code: 'XII-CHE-C01', mode: 'dissolution', title: 'Enthalpy of dissolution', subtitle: 'q = (m + w) c ΔT ;  ΔH = −q / n', store: useLab });
