import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { ComboBench } from './three/ComboBench.jsx';
import { CardMagnifier, RuleLens } from './lenses.jsx';
import { useLab } from './engine/useCombo.js';
import { OBJECTS, SHELF, TARGETS, look, seen } from './engine/combo.js';

const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const seg = (id, label, options, set, extra = {}) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: options.map(([value, text]) => ({ value, label: text })), ...extra });
const shelf = Object.entries(SHELF).map(([k, x]) => [k, x.label]);
const nudges = (tag, action) => ({ id: `${tag}-nudge`, type: 'actions', items: [[-1, '− 1 cm'], [-0.1, '− 1 mm'], [0.1, '+ 1 mm'], [1, '+ 1 cm']].map(([d, label]) => ({ id: `${tag}${d}`, label, run: action, args: [d], tone: 'ghost' })) });

const Results = makeResults({
  lines: (a) => [
    ['best', 'Closest to the specified F', a.best ? `row ${a.best.n}: F = ${f(a.best.F, 2)} cm, power ${f(a.best.P, 2)} D` : null],
    ['hits', 'Rows within tolerance of it', a.n ? String(a.hits) : null],
    ['pairs', 'Different pairs tried', a.n ? String(a.pairs) : null],
    ['add', 'Power of a pair in contact ÷ sum of the marked powers', Number.isFinite(a.add) ? f(a.add, 3) : null],
    ['gap', 'A gap moved the focus by', Number.isFinite(a.gapShift) ? `${f(a.gapShift, 2)} cm (away from the lenses)` : null],
  ],
  truth: (s) => {
    const V = look(s); const A = SHELF[s.a]; const B = SHELF[s.b];
    return [`The first lens (${A.label}) is really ${A.def.f} cm, the second (${B.label}) ${B.def.f} cm; the marks are only nominal.`,
      `The card’s pointer is ${s.hidden.dv > 0 ? 'long' : 'short'} by ${Math.abs(s.hidden.dv).toFixed(2)} cm, so every distance read is off by that. ${OBJECTS[s.object].label} is ${(V.D / 100).toFixed(1)} m away, not at infinity.`,
      V.real ? `This pair’s sharpest picture is ${V.real.v.toFixed(2)} cm from the middle of the holder (red light ${V.ch.red.real?.v.toFixed(2)}, blue ${V.ch.blue.real?.v.toFixed(2)}).` : 'This pair makes no real picture.'];
  },
});

export const spec = {
  code: 'XII-PHY-ACT-B7', title: 'Lens combination', subtitle: '1/F = 1/f₁ + 1/f₂ (in contact)',
  store: useLab, Scene: () => <ComboBench useStore={useLab} />,
  camera: { position: [0.6, 0.3, 1.5], fov: 36, target: [0.6, 0.08, 0], min: 0.5, max: 6 },
  glow: 'rgba(56,189,248,0.06)',
  status: (s) => stationStatus(s, (t) => {
    const V = look(t);
    if (!V.real) return { key: 'none', tone: 'warn', title: 'This pair makes no real picture', detail: 'Powers add: 1/F = 1/f₁ + 1/f₂ with a concave lens counted negative. A total of zero or less never brings the window to a focus.' };
    if (t.mount !== 'seated') return { key: 'loose', tone: 'info', title: 'The lenses are loose in the holder', detail: 'Seat them on one axis before judging the focus; a lens off the axis throws the picture sideways and smears it.' };
    if (!seen(V)) return { key: 'glow', tone: 'info', title: 'Only a glow on the card', detail: 'Slide the card towards the lenses or away until the window’s frame appears.' };
    return V.mean - V.best > 0.015 ? { key: 'soft', tone: 'info', title: 'The picture is not at its sharpest', detail: 'The edges are coloured because blue and red come to different places: stop where they are thinnest and least coloured.' } : { key: 'sharp', tone: 'ok', title: 'The window is as sharp as it will go', detail: 'Read the distance from the lenses to the card: that is the focal length of the pair. Record it.' };
  }),
  controls: [
    seg('target', 'Specified focal length F', TARGETS.map((t) => [t, `${t} cm`]), 'setTarget'),
    seg('a', 'First lens (towards the window)', shelf, 'setA'),
    seg('b', 'Second lens', shelf, 'setB'),
    { id: 'gap', type: 'slider', min: 0, max: 5, step: 0.1, get: (s) => s.gap, set: 'setGap', label: (s) => (s.gap === 0 ? 'Lenses in contact' : `Lenses ${s.gap.toFixed(1)} cm apart`) },
    { id: 'seat-act', type: 'actions', items: [{ id: 'seat', label: 'Seat the lenses on one axis', run: 'seat', tone: 'primary' }] },
    seg('object', 'Look at', Object.entries(OBJECTS).map(([k, x]) => [k, x.label]), 'setObject'),
    { id: 'v', type: 'slider', min: 2, max: 90, step: 0.05, get: (s) => s.v, set: 'setV', label: (s) => `Card ${s.v.toFixed(2)} cm behind the lenses (by the rule)` },
    nudges('v', 'nudgeV'),
    seg('ruler', 'Rule reads to', [[0.5, '5 mm'], [0.2, '2 mm'], [0.1, '1 mm']], 'setRuler'),
    eyeControl('Your eye, when you read the rule.'),
    { id: 'reading', type: 'actions', items: [{ id: 'read', label: 'Read the rule', run: 'readIt', tone: 'ghost' }] },
    recordControls('Record this pair'),
  ],
  instruments: [
    { type: 'custom', id: 'card', Component: (p) => <CardMagnifier {...p} /> },
    { type: 'custom', id: 'rule', Component: (p) => <RuleLens {...p} /> },
    { type: 'readouts', items: [
      { id: 'r-target', label: 'The specified focal length', value: (s) => `F = ${s.target} cm` },
      { id: 'r-set', label: 'In the holder', value: (s) => `${SHELF[s.a].label} then ${SHELF[s.b].label}, ${s.gap === 0 ? 'in contact' : `${s.gap.toFixed(1)} cm apart`}, ${s.mount}; facing ${OBJECTS[s.object].label}` },
      { id: 'r-read', label: 'Read so far', value: (s) => `${s.reads.v ? `${s.reads.v.v} cm` : '—'} (rule reads to ${s.ruler} cm)` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'Trial'], ['aLabel', 'First lens'], ['bLabel', 'Second lens'], ['F', 'Combined F (cm)'], ['P', 'Combined power (D)'], ['d', 'Separation d (cm)']], 'xii-phy-act-b7.csv', 'Nothing recorded yet.'),
};
