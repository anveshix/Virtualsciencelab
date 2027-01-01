import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { useDialysis, LC } from './engine/useDialysis.js';
import { BAGS, MEMBRANES, tauMin } from './engine/dialysis.js';
import { DialysisBench } from './three/DialysisBench.jsx';

const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });
function Burette({ useStore }) {
  const lc = useStore((s) => LC[s.scale]); const v = useStore((s) => (s.sample ? s.sample.titre : 0) + parallaxOf(s.eye, LC[s.scale]));
  return <ScaleLens value={v} major={1} minor={lc} span={lc === 0.1 ? 3 : lc === 0.05 ? 1.6 : 0.8} unit="mL" title="AgNO₃ burette (2 mmol/L)" probe="burette-lens" digits={0} />;
}
const Results = makeResults({
  lines: (a) => [['tau', 'Time constant (−1 / slope)', Number.isFinite(a.tau) ? `${a.tau.toFixed(1)} min` : null], ['half', 'Half removed every', Number.isFinite(a.tau) ? `${(a.tau * Math.LN2).toFixed(1)} min` : null]],
  truth: (s) => [`With this membrane, bag and stirring at ${s.temp} °C the time constant is ${tauMin(s).toFixed(1)} minutes.`, 'Removal is first order: ln C falls along a straight line while the outer water stays fresh.'],
});

export const spec = {
  code: 'XII-CHE-A02',
  title: 'Dialysis',
  subtitle: 'C = C₀ e^(−t/τ) while the outer water is fresh',
  store: useDialysis,
  Scene: DialysisBench,
  camera: { position: [0.1, 1.25, 3.1], fov: 40, target: [0.08, 0.55, 0], min: 1.2, max: 7 },
  glow: 'rgba(248,113,113,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.bagState === 'filled') return { key: 'lower', tone: 'info', title: 'Lower the bag into the water', detail: '' };
    if (t.coagulated) return { key: 'clot', tone: 'danger', title: 'The sol has coagulated', detail: 'Its stabilising ions are gone.' };
    return { key: 'sample', tone: 'info', title: 'Dialysing', detail: 'Titrate a sample now and then; change the water.' };
  }),
  controls: [
    seg('membrane', 'Membrane', Object.entries(MEMBRANES).map(([k, m]) => [k, m.label]), 'setMembrane'),
    seg('bag', 'Bag', Object.entries(BAGS).map(([k, b]) => [k, b.label]), 'setBag'),
    seg('water', 'Outer water', [['beaker', 'a beaker of it'], ['running', 'running']], 'setWater'),
    seg('stirred', 'Stirring', [[true, 'stirred'], [false, 'still']], 'setStirred'),
    { id: 'temp', type: 'slider', min: 10, max: 60, step: 5, get: (s) => s.temp, set: 'setTemp', label: (s) => `Bath temperature: ${s.temp} °C` },
    { id: 'go', type: 'actions', items: [
      { id: 'lower', label: 'Lower the bag in', run: 'lower', tone: 'primary' }, { id: 'titrate', label: 'Titrate a sample', run: 'titrate', tone: 'primary' },
      { id: 'fresh', label: 'Change the water', run: 'freshWater', tone: 'ghost' }, { id: 'torch', label: 'Shine a torch', run: 'torchOn', tone: 'ghost' }, { id: 'newbag', label: 'A fresh bag', run: 'newBag', tone: 'ghost' },
    ] },
    seg('scale', 'Burette', [['c01', '0.1 mL'], ['c005', '0.05 mL'], ['c002', '0.02 mL']], 'setScale'),
    eyeControl('Your eye level with the meniscus, or above or below it.'),
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: [0, 1, 60, 600].map((v) => ({ value: v, label: v === 0 ? 'paused' : v === 60 ? '1 min/s' : v === 600 ? '10 min/s' : '×1' })) },
    recordControls('Record the titre'),
  ],
  instruments: [
    { type: 'custom', id: 'burette', Component: Burette },
    { type: 'readouts', items: [
      { id: 'r-time', label: 'Stopwatch', value: (s) => `${(s.runS / 60).toFixed(1)} min` },
      { id: 'r-set', label: 'Set up', value: (s) => `${MEMBRANES[s.membrane].label}, ${BAGS[s.bag].label} bag, ${s.stirred ? 'stirred' : 'still'}, ${s.temp} °C` },
      { id: 'r-water', label: 'Outer water', value: (s) => (s.water === 'running' ? 'running' : 'in the beaker') },
      { id: 'r-torch', label: 'Torch through the outer water', value: (s) => (s.torch ? (s.escaped > 0.15 ? 'a Tyndall cone shows: colloid outside' : 'no beam to be seen') : 'off') },
      { id: 'r-sample', label: 'Sample', value: (s) => (s.sample ? `titrated at ${s.sample.timeMin.toFixed(1)} min` : 'none waiting') },
      { id: 'r-scale', label: 'Burette reads to', value: (s) => `${LC[s.scale]} mL` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'lnc', title: 'ln C (inside) against time', series: (s) => s.analysis.series, xLabel: 't / min', yLabel: 'ln C' },
  ],
  table: stationTable([['n', 'No.'], ['timeMin', 't (min)'], ['titre', 'AgNO₃ (mL)'], ['insideMm', 'C inside (mM)'], ['lnC', 'ln C'], ['removedPct', 'Removed (%)']], 'dialysis.csv', 'No titres recorded yet.'),
};
