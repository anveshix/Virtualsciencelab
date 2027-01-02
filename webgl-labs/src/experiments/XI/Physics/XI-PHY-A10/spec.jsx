import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, motionNow, panGrams, shownAngle, trueAngle } from './engine/incline.js';
import { useIncline } from './engine/useIncline.js';
import { InclineBench } from './three/InclineBench.jsx';

function Protractor({ useStore }) {
  const angle = useStore((s) => shownAngle(s));
  return <ScaleLens value={angle} major={5} minor={0.5} span={16} unit="degrees" digits={0} title="Protractor through a lens (read to half a degree)" probe="protractor" />;
}

const Results = makeResults({
  lines: (a) => [
    ['weight', 'Slope of F against sin θ through the origin: weight of the roller', Number.isFinite(a.W) ? `${a.W.toFixed(0)} gwt = ${a.weightN.toFixed(3)} N` : null],
    ['used', 'Balanced readings used', a.n ? `${a.n} at ${a.angles} inclinations` : null],
    ['intercept', 'A free line cuts the force axis at', Number.isFinite(a.intercept) ? `${a.intercept.toFixed(1)} gwt` : null],
    ['r2', 'r²', Number.isFinite(a.r2) ? a.r2.toFixed(4) : null],
  ],
  truth: (s, a) => [
    `The roller weighed ${(s.hidden.M * 1000).toFixed(1)} g${Number.isFinite(a.W) ? ` — you are ${(((a.W - s.hidden.M * 1000) / (s.hidden.M * 1000)) * 100).toFixed(1)} % from it` : ''}.`,
    `The pan weighed ${(s.hidden.pan * 1000).toFixed(1)} g, the protractor read ${s.hidden.zero >= 0 ? 'high' : 'low'} by ${Math.abs(s.hidden.zero).toFixed(2)}°, the base stood ${s.hidden.tilt.toFixed(2)}° off level, the roller’s rolling friction was ${s.hidden.mur.toFixed(4)} and the pulley dragged about ${(s.hidden.drag / CFG.g * 1000).toFixed(1)} gwt.`,
  ],
});

export const spec = {
  code: CFG.code,
  title: 'The force along an inclined plane',
  subtitle: 'F = W sin θ: balance the roller, plot, and take the weight from the slope',
  store: useIncline,
  Scene: InclineBench,
  camera: CFG.camera,
  glow: 'rgba(52,211,153,0.07)',
  status: (s) => stationStatus(s, (t) => {
    const m = motionNow(t);
    if (m === 'held') return { key: 'held', tone: 'info', title: 'You are holding the roller', detail: 'Set the angle and the weights, then let go and see which way it wants to roll.' };
    if (t.motion === 'stopped') return { key: 'stopped', tone: 'warn', title: m === 'down' ? 'The roller ran down to the foot' : 'The roller was dragged up to the pulley', detail: 'Bring it back to the middle, change the weights, and try again.' };
    if (t.motion === 'sliding') return { key: m, tone: 'warn', title: m === 'down' ? 'The roller is rolling down' : 'The roller is being dragged up', detail: m === 'down' ? 'Not enough in the pan.' : 'Too much in the pan.' };
    return { key: 'rest', tone: 'info', title: 'The roller is still', detail: 'A tap tells you whether it is truly balanced or only held by friction. Record it, then find the other edge of the range.' };
  }),
  controls: [
    { id: 'add', type: 'actions', items: [...CFG.weights.map((g) => ({ id: `add-${g}`, label: `+ ${g} g`, run: 'addWeight', args: [g], tone: 'primary' })), { id: 'remove-last', label: 'Take the last one out', run: 'removeWeight', tone: 'ghost' }, { id: 'empty-pan', label: 'Empty the pan', run: 'emptyPan', tone: 'ghost' }] },
    { id: 'bench-actions', type: 'actions', items: [
      { id: 'tap', label: 'Tap the plank', run: 'tap', tone: 'warn' }, { id: 'back', label: 'Roller back to the middle', run: 'bringBack', tone: 'ghost' }, { id: 'weigh', label: 'Weigh the pan', run: 'weigh', tone: 'ghost' },
    ] },
    { id: 'hand', type: 'segmented', label: 'The roller is', get: (s) => (s.held ? 'held' : 'free'), set: 'setHand', options: [{ value: 'held', label: 'held in your hand' }, { value: 'free', label: 'let go' }] },
    { id: 'angle', type: 'slider', min: 5, max: 65, step: 1, get: (s) => s.angle, set: 'setAngle', label: () => 'Tilt the plane', note: () => 'Read the angle on the protractor, not off this slider.' },
    { id: 'screw', type: 'slider', min: -1.5, max: 1.5, step: 0.05, get: (s) => s.screw, set: 'setScrew', label: () => 'Levelling screw under the base' },
    { id: 'thread', type: 'slider', min: -6, max: 8, step: 0.5, get: (s) => s.thread, set: 'setThread', label: () => 'Pulley bracket: thread angle to the plane', note: () => 'The thread should run parallel to the plane.' },
    eyeControl('Your eye level with the protractor’s scale, or to one side of it.'),
    speedControl(),
    recordControls('Record this balance'),
  ],
  instruments: [
    { type: 'custom', id: 'protractor', Component: Protractor },
    { type: 'readouts', items: [
      { id: 'r-pan', label: 'Weights in the pan', value: (s) => `${panGrams(s).toFixed(0)} g` },
      { id: 'r-weighed', label: 'Pan, weighed', value: (s) => (s.weighed ? `${s.weighed.pan.toFixed(1)} g` : 'not weighed') },
      { id: 'r-level', label: 'Spirit level on the base', value: (s) => { const d = (s.hidden.tilt + s.screw) / 0.1; return Math.abs(d) < 1 ? 'bubble centred' : `bubble ${Math.abs(d).toFixed(0)} div off`; } },
      { id: 'r-thread', label: 'Thread', value: (s) => (Math.abs(s.thread) < 0.8 ? 'parallel to the plane' : `${Math.abs(s.thread).toFixed(1)}° ${s.thread > 0 ? 'above' : 'below'} the plane`) },
      { id: 'r-roller', label: 'The roller', value: (s) => ({ held: 'in your hand', rest: 'is still', up: 'rolled up', down: 'rolled down' })[motionNow(s)] },
      { id: 'r-angle', label: 'Plane (rough guide)', value: (s) => `about ${Math.round(trueAngle(s) / 5) * 5}°` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'fs', title: 'Force along the plane against sin θ', series: (s) => s.analysis.series, xLabel: 'sin θ', yLabel: 'F / gwt' },
  ],
  table: stationTable([['n', 'No.'], ['angle', 'Angle θ (°)'], ['sin', 'sin θ'], ['panGwt', 'Force F (gwt)'], ['force', 'F (N)'], ['state', 'Seen']], 'inclined-plane.csv', 'No readings yet. Balance the roller and record.'),
};
