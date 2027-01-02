import { makeCapillarySpec } from '../../../../shared/capillary/makeSpec.jsx';
import { LIQUIDS } from '../../../../shared/capillary/physics.js';
import { TUBES, rise } from './engine/useRise.js';

export const spec = makeCapillarySpec(rise, {
  title: 'Surface tension by capillary rise',
  subtitle: 'T = r ρ g (h + r/3) / 2 cos θ',
  extra: [
    { id: 'tube', type: 'segmented', label: 'Capillary tube (marked radius)', get: (s) => s.tube, set: 'setTube', options: Object.entries(TUBES).map(([value, r]) => ({ value, label: `${(r * 10).toFixed(2)} mm` })) },
    { id: 'liquid', type: 'segmented', label: 'Liquid in the beaker', get: (s) => s.liquid, set: 'setLiquid', options: ['water', 'soapy', 'mercury'].map((k) => ({ value: k, label: LIQUIDS[k].label })) },
    { id: 'temp', type: 'slider', min: 10, max: 60, step: 1, get: (s) => s.temp, set: 'setTemp', label: (s) => `Temperature: ${s.temp} °C` },
    { id: 'grease', type: 'segmented', label: 'The bore is', get: (s) => s.tubeState, set: 'setTubeState', options: [{ value: 'clean', label: 'clean' }, { value: 'greasy', label: 'greasy' }] },
  ],
  columns: [['n', 'No.'], ['liquid', 'Liquid'], ['tube', 'Tube'], ['radiusCm', 'r (cm)'], ['invR', '1/r (cm⁻¹)'], ['h', 'h (cm)'], ['product', 'r × h (cm²)'], ['temp', 't (°C)'], ['T', 'T (mN/m)']],
  csv: 'capillary-rise.csv',
  plot: { title: 'h against 1/r (water)', xLabel: '1/r / cm⁻¹', yLabel: 'h / cm' },
});
