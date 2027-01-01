import { makeResults } from '../../../../shared/station/results.jsx';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, bubbleDiv, motionNow, panGrams, threadAngle } from './engine/friction.js';
import { useFriction } from './engine/useFriction.js';
import { FrictionBench } from './three/FrictionBench.jsx';

const DEG = Math.PI / 180;
const LOOKS = { rest: ['info', 'The block is at rest', 'Add a little more, then tap the table. The least weight that keeps it moving steadily is the limiting friction.'], steady: ['ok', 'The block is creeping steadily', 'This is the weight to record — unless a smaller one would do it too.'], running: ['warn', 'The block is speeding up', 'The pull is more than the friction: take weights out.'], slowing: ['muted', 'The block is slowing', 'Not quite enough to keep it going.'] };

const Results = makeResults({
  lines: (a) => [
    ['mu', 'Slope of F against R through the origin, μ', Number.isFinite(a.mu) ? a.mu.toFixed(3) : null],
    ['lambda', 'Angle of friction λ = tan⁻¹ μ', Number.isFinite(a.mu) ? `${a.lambda.toFixed(1)}°` : null],
    ['used', 'Readings used', a.n ? `${a.n} at ${a.loads} loads` : null],
    ['intercept', 'A free line cuts the F axis at', Number.isFinite(a.intercept) ? `${a.intercept.toFixed(3)} N` : null],
    ...a.pairs.map((p) => [`face-${p.load}`, `At ${p.load} g, broad face against narrow`, `${p.broad.toFixed(3)} N · ${p.narrow.toFixed(3)} N`]),
  ],
  truth: (s, a) => [
    `The wood on the clean plank had a kinetic coefficient of ${s.hidden.mu.toFixed(3)} (narrow face ${(s.hidden.mu * s.hidden.narrow).toFixed(3)}); at rest it held up to ${(s.hidden.mu * s.hidden.stick).toFixed(3)} times R before it broke free.`,
    Number.isFinite(a.mu) ? `Your μ is ${(((a.mu - s.hidden.mu) / s.hidden.mu) * 100).toFixed(1)} % from it.` : '',
    `The block weighed ${(s.hidden.M * 1000).toFixed(1)} g, the pan ${(s.hidden.pan * 1000).toFixed(1)} g, the pulley passes on ${(CFG.eta * 100).toFixed(1)} % of the pan’s weight, and the plank stood ${(s.hidden.tilt / DEG).toFixed(2)}° off level before you touched the screw.`,
  ].filter(Boolean),
});

function Diagram() {
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <svg viewBox="0 0 320 130" className="w-full" role="img" aria-label="Forces on the block" data-probe="diagram">
        <rect x="20" y="78" width="210" height="8" fill="#7b5a34" />
        <rect x="60" y="48" width="54" height="30" fill="#a8713b" />
        <circle cx="238" cy="66" r="11" fill="none" stroke="#c0c6d0" strokeWidth="2.5" />
        <path d="M114 63 L232 55 M249 66 L249 100" stroke="#e8e2d0" fill="none" strokeWidth="1.6" />
        <rect x="238" y="100" width="22" height="12" fill="#b08a4a" />
        <g fontSize="11" fill="#cbd5e1">
          <text x="150" y="50">T = pan weight →</text><text x="20" y="66">← F</text><text x="74" y="40">R = (M + m) g ↑</text><text x="76" y="106">(M + m) g ↓</text><text x="262" y="112">P</text>
        </g>
      </svg>
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: 'Limiting friction and normal reaction',
  subtitle: 'F = μR, from the least weight that keeps a loaded block moving',
  store: useFriction,
  Scene: FrictionBench,
  camera: CFG.camera,
  glow: 'rgba(251,146,60,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.motion === 'blocked') return { key: 'blocked', tone: 'warn', title: 'The block has reached the pulley', detail: 'Bring it back, and record what you saw before you change anything.' };
    const m = motionNow(t);
    if (t.motion === 'sliding' || t.lastSlide) { const [tone, title, detail] = LOOKS[m]; return { key: m, tone, title, detail }; }
    if (!t.pan.length) return { key: 'empty', tone: 'info', title: 'Nothing is pulling the block', detail: 'Level the plank, set the pulley so the thread runs flat, wipe off the dust, weigh the block and pan. Then add weights a little at a time and tap.' };
    return { key: 'rest', tone: LOOKS.rest[0], title: LOOKS.rest[1], detail: LOOKS.rest[2] };
  }),
  controls: [
    { id: 'add', type: 'actions', items: [...CFG.weights.map((g) => ({ id: `add-${g}`, label: `+ ${g} g`, run: 'addWeight', args: [g], tone: 'primary' })), { id: 'remove-last', label: 'Take the last one out', run: 'removeWeight', tone: 'ghost' }, { id: 'empty-pan', label: 'Empty the pan', run: 'emptyPan', tone: 'ghost' }] },
    { id: 'bench-actions', type: 'actions', items: [
      { id: 'tap', label: 'Tap the table', run: 'tap', tone: 'warn' }, { id: 'back', label: 'Bring the block back', run: 'bringBack', tone: 'ghost' },
      { id: 'wipe', label: 'Wipe the plank', run: 'wipe', tone: 'ghost' }, { id: 'weigh', label: 'Weigh block and pan', run: 'weigh', tone: 'ghost' },
    ] },
    { id: 'loads', type: 'segmented', label: 'Loads on the block (100 g each)', get: (s) => s.loads, set: 'setLoads', options: [0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) })) },
    { id: 'face', type: 'segmented', label: 'Block rests on its', get: (s) => s.face, set: 'setFace', options: [{ value: 'broad', label: 'broad face' }, { value: 'narrow', label: 'narrow face' }] },
    { id: 'screw', type: 'slider', min: -1.5, max: 1.5, step: 0.05, get: (s) => s.screw, set: 'setScrew', label: () => 'Levelling screw', note: () => 'Turn until the spirit-level bubble sits in the middle.' },
    { id: 'pulley', type: 'slider', min: -2, max: 3, step: 0.1, get: (s) => s.pulleyH, set: 'setPulley', label: () => 'Pulley height above the hook', note: () => 'The thread should run parallel to the plank.' },
    speedControl(),
    recordControls('Record this weight and load'),
  ],
  instruments: [
    { type: 'custom', id: 'diagram', Component: Diagram },
    { type: 'readouts', items: [
      { id: 'r-pan', label: 'Weights in the pan', value: (s) => `${panGrams(s).toFixed(1)} g` },
      { id: 'r-load', label: 'Loads on the block', value: (s) => `${s.loads * 100} g` },
      { id: 'r-face', label: 'Resting on', value: (s) => `${s.face} face` },
      { id: 'r-weighed', label: 'Block and pan, weighed', value: (s) => (s.weighed ? `${s.weighed.block.toFixed(1)} g · ${s.weighed.pan.toFixed(1)} g` : 'not weighed') },
      { id: 'r-level', label: 'Spirit level', value: (s) => { const d = bubbleDiv(s); return Math.abs(d) < 0.5 ? 'bubble centred' : `bubble ${Math.abs(d).toFixed(1)} div — the ${d > 0 ? 'pulley' : 'far'} end is low`; } },
      { id: 'r-thread', label: 'Thread', value: (s) => { const a = threadAngle(s) / DEG; return Math.abs(a) < 0.8 ? 'runs level' : a > 0 ? `climbs to the pulley, ${a.toFixed(1)}°` : `falls to the pulley, ${Math.abs(a).toFixed(1)}°`; } },
      { id: 'r-wiped', label: 'Plank', value: (s) => (s.wiped ? 'wiped' : 'dusty') },
      { id: 'r-motion', label: 'What you see', value: (s) => (s.motion === 'blocked' ? 'at the pulley' : s.motion === 'sliding' || s.lastSlide ? { steady: 'creeping steadily', running: 'speeding up', slowing: 'slowing', rest: 'at rest' }[motionNow(s)] : 'at rest') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'fr', title: 'Limiting friction F against normal reaction R', series: (s) => s.analysis.series, xLabel: 'R / N', yLabel: 'F / N' },
  ],
  table: stationTable([['n', 'No.'], ['loadG', 'Load m (g)'], ['totalG', 'M + m (g)'], ['R', 'R (N)'], ['panG', 'Pan total (g)'], ['F', 'F (N)'], ['ratio', 'F / R'], ['face', 'Face'], ['motion', 'Seen']], 'limiting-friction.csv', 'No readings yet. Record the least weight that keeps the block moving.'),
};
