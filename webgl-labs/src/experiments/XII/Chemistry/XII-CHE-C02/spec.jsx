import { makeSpec } from '../../../../shared/calorimetry/makeSpec.jsx';
import { useLab } from './engine/useNeutralisation.js';

export const spec = makeSpec({ code: 'XII-CHE-C02', mode: 'neutralisation', title: 'Enthalpy of neutralisation', subtitle: 'H⁺ + OH⁻ → H₂O ;  ΔH = −q / n(water)', store: useLab });
