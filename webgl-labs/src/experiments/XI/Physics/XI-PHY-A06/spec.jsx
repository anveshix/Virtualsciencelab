import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, protractor, status } from './engine/gravesand.js';
import { useGravesand } from './engine/useGravesand.js';
import { GravesandBench } from './three/GravesandBench.jsx';

function Angle({ useStore }) {
  const theta = useStore((s) => protractor(s));
  const marked = useStore((s) => !!s.marks);
  if (!marked) return null;
  return <ScaleLens value={theta} major={5} minor={0.5} span={16} unit="degrees" title="Protractor on the two marks (to half a degree)" probe="protractor" />;
}

const Results = makeResults({
  lines: (a) => [
    ['R', 'Mean resultant R of P and Q', Number.isFinite(a.mean) ? `${a.mean.toFixed(1)} gwt = ${((a.mean / 1000) * 9.81).toFixed(3)} N` : null],
    ['spread', 'Spread between settings', Number.isFinite(a.sd) ? `± ${a.sd.toFixed(1)} gwt` : null],
    ['balance', 'Spring balance', a.balance === null ? null : `${a.balance} gwt`],
    ['diff', 'Difference from the balance', a.balance !== null && Number.isFinite(a.mean) ? `${(((a.mean - a.balance) / a.balance) * 100).toFixed(1)} %` : null],
  ],
  truth: (s, a) => [`The body weighed ${s.hidden.W.toFixed(1)} gwt${Number.isFinite(a.mean) ? ` — your parallelogram is ${(a.mean - s.hidden.W).toFixed(1)} gwt from it` : ''}. Each pulley could hold back about 1.8 % of the tension until the board was tapped.`],
});

export const spec = {
  code: CFG.code,
  title: 'The parallelogram law of vectors',
  subtitle: 'Weigh a body with two known forces and an angle',
  store: useGravesand,
  Scene: GravesandBench,
  camera: CFG.camera,
  glow: 'rgba(251,113,133,0.07)',
  status: (s) => stationStatus(s, (t) => {
    const k = status(t);
    if (k === 'dragged-down') return { key: k, tone: 'bad', title: 'The body drags the knot down to the table', detail: 'P + Q is less than the weight: the triangle cannot close. Add to both.' };
    if (k === 'to-pulley') return { key: k, tone: 'bad', title: 'The knot has run up to a pulley', detail: 'One side pulls harder than the other and the weight together. Even them out.' };
    return { key: 'balanced', tone: 'ok', title: 'The knot rests', detail: t.marks ? 'Read the angle between the marks, then record.' : 'Tap the board, then mark the directions of all three threads.' };
  }),
  controls: [
    { id: 'P', type: 'select', label: 'Weight P on the left hanger', get: (s) => s.P, set: 'setP', options: CFG.steps.map((g) => ({ value: g, label: `${g} gwt` })) },
    { id: 'Q', type: 'select', label: 'Weight Q on the right hanger', get: (s) => s.Q, set: 'setQ', options: CFG.steps.map((g) => ({ value: g, label: `${g} gwt` })) },
    { id: 'mirror', type: 'segmented', label: 'Mirror strip under the thread', get: (s) => s.mirror, set: 'setMirror', options: [{ value: 'on', label: 'used' }, { value: 'off', label: 'not used' }] },
    { id: 'knot', type: 'actions', items: [{ id: 'pull', label: 'Pull the knot and let go', run: 'pull', tone: 'ghost' }, { id: 'tap', label: 'Tap the board', run: 'tap', tone: 'warn' }, { id: 'mark', label: 'Mark the threads', run: 'mark', tone: 'primary' }, { id: 'weigh', label: 'Check on a spring balance', run: 'weigh', tone: 'ghost' }] },
    eyeControl('Your eye square to the board, or to one side of the thread.'),
    speedControl(),
    recordControls('Record P, Q and θ'),
  ],
  instruments: [
    { type: 'custom', id: 'angle', Component: Angle },
    { type: 'readouts', items: [
      { id: 'r-p', label: 'P', value: (s) => `${s.P} gwt` },
      { id: 'r-q', label: 'Q', value: (s) => `${s.Q} gwt` },
      { id: 'r-knot', label: 'Knot', value: (s) => ({ balanced: 'at rest in the field', 'dragged-down': 'on the table', 'to-pulley': 'at a pulley' })[status(s)] },
      { id: 'r-marks', label: 'Marks', value: (s) => (s.marks ? 'drawn' : 'none') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'rt', title: 'R from each setting against θ', series: (s) => s.analysis.series, xLabel: 'θ / degrees', yLabel: 'R / gwt' },
  ],
  table: stationTable([['n', 'No.'], ['P', 'P (gwt)'], ['Q', 'Q (gwt)'], ['theta', 'θ (°)'], ['R', 'R (gwt)'], ['lean', 'R off vertical (°)'], ['tapped', 'Tapped'], ['mirror', 'Mirror']], 'parallelogram.csv', 'No readings yet. Balance, tap, mark, measure.'),
};
