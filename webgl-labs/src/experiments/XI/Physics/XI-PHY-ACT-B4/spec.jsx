import { makeCapillarySpec } from '../../../../shared/capillary/makeSpec.jsx';
import { TUBES, detergent } from './engine/useDetergent.js';

export const spec = makeCapillarySpec(detergent, {
  title: 'Detergent and surface tension',
  subtitle: 'How much does a little detergent lower T?',
  extra: [
    { id: 'conc', type: 'slider', min: 0, max: 0.4, step: 0.01, get: (s) => s.conc, set: 'setConc', label: (s) => `Detergent: ${s.conc.toFixed(2)} g per litre` },
    { id: 'tube', type: 'segmented', label: 'Capillary tube (marked radius)', get: (s) => s.tube, set: 'setTube', options: Object.entries(TUBES).map(([value, r]) => ({ value, label: `${(r * 10).toFixed(2)} mm` })) },
    { id: 'temp', type: 'slider', min: 15, max: 50, step: 1, get: (s) => s.temp, set: 'setTemp', label: (s) => `Temperature: ${s.temp} °C` },
    { id: 'grease', type: 'segmented', label: 'The bore is', get: (s) => s.tubeState, set: 'setTubeState', options: [{ value: 'clean', label: 'clean' }, { value: 'greasy', label: 'greasy' }] },
  ],
  columns: [['n', 'No.'], ['conc', 'Detergent (g/L)'], ['radiusMm', 'r (mm)'], ['hMm', 'Rise (mm)'], ['productMm', 'r × h (mm²)'], ['T', 'T (mN/m)']],
  csv: 'detergent.csv',
  plot: { title: 'Surface tension against concentration', xLabel: 'detergent / g per litre', yLabel: 'T / mN/m' },
});
