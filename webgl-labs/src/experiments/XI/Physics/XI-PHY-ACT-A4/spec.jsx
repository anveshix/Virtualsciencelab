import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, SURFACES, motionNow, panGrams, threadAngle, tiltOf } from './engine/rolling.js';
import { useRolling } from './engine/useRolling.js';
import { RollingBench } from './three/RollingBench.jsx';

const DEG = Math.PI / 180;
const Results = makeResults({
  lines: (a) => [
    ...a.groups.map((g) => [`mu-${g.surface}-${g.mode}`, `Coefficient, ${g.mode} on ${SURFACES[g.surface].label} (${g.loads} loads)`, g.mu.toFixed(4)]),
    ...a.ratios.map((r) => [`ratio-${r.surface}`, `Sliding ÷ rolling on ${SURFACES[r.surface].label}`, r.ratio.toFixed(0)]),
    ['used', 'Readings used', a.n || null],
  ],
  truth: (s) => [
    ...Object.entries(SURFACES).map(([k, v]) => `On ${v.label}: rolling ${(v.roll * s.hidden.k[k]).toFixed(4)}, sliding ${(v.slide * s.hidden.k[k]).toFixed(3)}.`),
    `The roller weighed ${(s.hidden.M * 1000).toFixed(1)} g, the pan ${(s.hidden.pan * 1000).toFixed(2)} g, the pulley dragged ${((s.hidden.drag / CFG.g) * 1000).toFixed(2)} gwt and the plane stood ${(s.hidden.tilt / DEG).toFixed(3)}° off level before the screw.`,
  ],
});

export const spec = {
  code: CFG.code,
  title: 'Rolling friction of a roller',
  subtitle: 'The least pull that keeps it rolling, against what presses it down',
  store: useRolling,
  Scene: RollingBench,
  camera: CFG.camera,
  glow: 'rgba(125,211,252,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.motion === 'stopped') return { key: 'stopped', tone: 'warn', title: 'The roller has reached the pulley', detail: 'Bring it back; record what you saw before you change anything.' };
    const m = motionNow(t);
    if (t.motion === 'sliding' || t.lastSlide) return { key: m, tone: m === 'steady' ? 'ok' : m === 'running' ? 'warn' : 'muted', title: m === 'steady' ? 'Rolling steadily' : m === 'running' ? 'Speeding up' : 'Slowing', detail: m === 'steady' ? 'This may be the weight to record — would a smaller one do?' : m === 'running' ? 'Too much in the pan.' : 'Not quite enough.' };
    if (!t.pan.length) return { key: 'empty', tone: 'info', title: 'Nothing pulls the roller', detail: 'Level the plane (the spirit level to a hair), weigh roller and pan, then add the smallest weights and tap.' };
    return { key: 'rest', tone: 'info', title: 'At rest', detail: 'Add the next smallest weight and tap.' };
  }),
  controls: [
    { id: 'surface', type: 'segmented', label: 'The plane is', get: (s) => s.surface, set: 'setSurface', options: Object.entries(SURFACES).map(([value, v]) => ({ value, label: v.label })) },
    { id: 'mode', type: 'segmented', label: 'The roller', get: (s) => s.mode, set: 'setMode', options: [{ value: 'rolls', label: 'turns freely' }, { value: 'locked', label: 'is locked (slides)' }] },
    { id: 'add', type: 'actions', items: [...CFG.weights.map((g) => ({ id: `add-${g}`, label: `+ ${g} g`, run: 'addWeight', args: [g], tone: 'primary' })), { id: 'remove-last', label: 'Take the last one out', run: 'removeWeight', tone: 'ghost' }, { id: 'empty-pan', label: 'Empty the pan', run: 'emptyPan', tone: 'ghost' }] },
    { id: 'bench-actions', type: 'actions', items: [{ id: 'tap', label: 'Tap the table', run: 'tap', tone: 'warn' }, { id: 'back', label: 'Bring it back', run: 'bringBack', tone: 'ghost' }, { id: 'weigh', label: 'Weigh roller and pan', run: 'weigh', tone: 'ghost' }] },
    { id: 'loads', type: 'segmented', label: 'Loads on the roller (100 g each)', get: (s) => s.loads, set: 'setLoads', options: [0, 1, 2, 3, 4].map((n) => ({ value: n, label: String(n) })) },
    { id: 'screw', type: 'slider', min: -0.25, max: 0.25, step: 0.005, get: (s) => s.screw, set: 'setScrew', label: () => 'Fine levelling screw' },
    { id: 'pulley', type: 'slider', min: -1, max: 2, step: 0.1, get: (s) => s.pulleyH, set: 'setPulley', label: () => 'Pulley height above the axle' },
    speedControl(),
    recordControls('Record this weight and load'),
  ],
  instruments: [
    { type: 'readouts', items: [
      { id: 'r-pan', label: 'Weights in the pan', value: (s) => `${panGrams(s).toFixed(1)} g` },
      { id: 'r-load', label: 'Loads on the roller', value: (s) => `${s.loads * 100} g` },
      { id: 'r-surface', label: 'Plane', value: (s) => SURFACES[s.surface].label },
      { id: 'r-mode', label: 'Roller', value: (s) => (s.mode === 'rolls' ? 'free to turn' : 'locked') },
      { id: 'r-weighed', label: 'Roller and pan, weighed', value: (s) => (s.weighed ? `${s.weighed.roller.toFixed(1)} g · ${s.weighed.pan.toFixed(2)} g` : 'not weighed') },
      { id: 'r-level', label: 'Fine spirit level', value: (s) => { const d = tiltOf(s) / (0.02 * DEG); return Math.abs(d) < 1 ? 'bubble centred' : `bubble ${Math.abs(d).toFixed(1)} div — ${d > 0 ? 'pulley' : 'far'} end low`; } },
      { id: 'r-thread', label: 'Thread', value: (s) => { const a = threadAngle(s) / DEG; return Math.abs(a) < 0.8 ? 'runs level' : `${a > 0 ? 'climbs' : 'falls'} to the pulley, ${Math.abs(a).toFixed(1)}°`; } },
      { id: 'r-motion', label: 'What you see', value: (s) => (s.motion === 'stopped' ? 'at the pulley' : s.motion === 'sliding' || s.lastSlide ? motionNow(s) : 'at rest') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'fr', title: 'F against R', series: (s) => s.analysis.series, xLabel: 'R / N', yLabel: 'F / N' },
  ],
  table: stationTable([['n', 'No.'], ['surface', 'Plane'], ['mode', 'Roller'], ['loadG', 'Load (g)'], ['R', 'R (N)'], ['panG', 'Pan total (g)'], ['F', 'F (N)'], ['ratio', 'F / R'], ['motion', 'Seen']], 'rolling-friction.csv', 'No readings yet.'),
};
