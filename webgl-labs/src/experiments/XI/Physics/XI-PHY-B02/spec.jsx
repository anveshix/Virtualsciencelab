/** The interface for XI-PHY-B02, as data: the spring on the stand, the hanger, the weights and how they go on, the pointer through its lens, the readings and the graph of load against extension. */
import { SPRINGS, SPRING_IDS, SPEEDS, N_WEIGHTS } from './engine/spring.js';
import { CFG, MIN_LOADS, WEIGHT_G } from './engine/helicalSpring.js';
import { useHelicalSpring } from './engine/useHelicalSpring.js';
import { SpringBench } from './three/SpringBench.jsx';
import { PointerLens, Results } from './panels.jsx';

const SPEED_LABEL = { 0: 'Paused', 1: 'Real time', 10: '10×', 60: '60×' };
const SPRING_NOTE = {
  steel: 'The sheet’s spring: a steel wire, fine coils. It rings for a minute or so after a weight goes on, and hardly creeps.',
  brass: 'A softer brass spring. It creeps for a couple of minutes after each change of load (the elastic after-effect), and its wire yields within the weights: watch the graph.',
  stiff: 'A thick steel wire: stiff, so the extensions are small and the reading error counts for more. Use all the weights.',
};
const waitOf = (s) => s.t - s.last.t;
const loadText = (s) => `${s.nW * WEIGHT_G} g`;

const BY_LOAD = {
  bare: () => ({ key: 'bare', tone: 'info', title: 'The bare spring hangs by itself', detail: 'Hang the hanger on it: weights go on the hanger. Read the zero the same way as every load, with the hanger on.' }),
  hung: (s) => (s.rows.length ? { key: 'hung', tone: 'info', title: 'The hanger hangs with no weights on it', detail: 'This is the zero position. Put a weight on, wait until the pointer is still, and read the scale.' } : { key: 'zero', tone: 'info', title: 'The hanger hangs from the spring', detail: 'With no weights on it, read the pointer against the scale: the zero reading. Then add 50 g at a time.' }),
  loaded: (s) => ({ key: 'loaded', tone: 'info', title: `${s.nW} weight${s.nW === 1 ? '' : 's'}, ${loadText(s)}, on the hanger`, detail: 'The pointer swings and then creeps to its place: read it when it has stopped.' }),
};
const statusOf = (s) => {
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  const a = s.analysis;
  if (a.fit && a.nLin >= MIN_LOADS) return { key: 'done', tone: 'ok', title: `k = ${a.k.toFixed(2)} N m⁻¹ from ${a.nLin} loads`, detail: 'Is the graph a straight line through the origin, and does the spring come back when the weights go off?' };
  return BY_LOAD[s.load](s);
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useHelicalSpring,
  Scene: SpringBench,
  camera: CFG.camera,
  fog: [12, 36],
  glow: 'rgba(251,191,36,0.05)',
  status: statusOf,

  controls: [
    {
      id: 'spring', type: 'select', label: 'Spring on the stand', get: (s) => s.springId, set: 'setSpring',
      options: SPRING_IDS.map((id) => ({ value: id, label: SPRINGS[id].label, hint: SPRINGS[id].wire })),
      note: (s) => SPRING_NOTE[s.springId],
    },
    {
      id: 'hanger', type: 'segmented', label: 'Hanger', get: (s) => (s.load === 'bare' ? 'off' : 'on'), set: 'setHanger',
      options: [{ value: 'on', label: 'On the spring' }, { value: 'off', label: 'Off' }],
      note: (s) => (s.load === 'bare' ? 'The bare spring, with only its pointer. The hanger weighs 50 g.' : s.load === 'loaded' ? 'Take the weights off before the hanger.' : 'The hanger (50 g) hangs from the spring: the zero reading is with it on.'),
    },
    {
      id: 'weights', type: 'group', label: 'The slotted weights',
      children: [
        { id: 'load', type: 'slider', min: 0, max: N_WEIGHTS * WEIGHT_G, step: WEIGHT_G, get: (s) => s.nW * WEIGHT_G, set: 'setLoad', label: (s) => `Weights on the hanger — ${loadText(s)}`, accent: 'bg-gradient-to-r from-slate-700 to-amber-400', note: () => 'Fifty grams each, twelve on the tray.' },
        { id: 'style', type: 'segmented', observable: false, label: 'Putting them on', get: (s) => s.style, set: 'setStyle', options: [{ value: 'gentle', label: 'Lower them gently' }, { value: 'drop', label: 'Let them drop on' }], note: (s) => (s.style === 'gentle' ? 'A hand lowers the weight until the spring has it: a little swing is left.' : 'Let go of the weight on the hanger: the spring is jerked down and rings.') },
        {
          id: 'weight-actions', type: 'actions', items: [
            { id: 'add', label: 'Add 50 g', run: 'addWeight', tone: 'good' },
            { id: 'remove', label: 'Take off 50 g', run: 'removeWeight', tone: 'warn' },
            { id: 'unload', label: 'Take them all off', run: 'unloadAll', tone: 'ghost', title: 'Every weight off at once, the way an impatient hand does' },
            { id: 'steady', label: 'Steady with a finger', run: 'steady', tone: 'ghost', title: 'Lay a finger on the hanger for a moment to stop the swinging' },
          ],
        },
        { id: 'speed', type: 'segmented', label: 'Clock', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: SPEED_LABEL[v] })), note: () => 'A spring that creeps for minutes is waited out with 10× or 60×; slow the clock to read.' },
      ],
    },
    {
      id: 'reading', type: 'group', label: 'Reading the pointer',
      children: [
        { id: 'eye', type: 'segmented', label: 'Your eye', get: (s) => s.eye, set: 'setEye', options: [{ value: 'above', label: 'Above' }, { value: 'level', label: 'Level' }, { value: 'below', label: 'Below' }], note: () => 'The tip stands off the scale: from above it seems lower on it, from below higher, by about 1.5 mm. Read every reading from one place.' },
        { id: 'read-actions', type: 'actions', items: [{ id: 'read', label: 'Read the pointer', run: 'read', tone: 'primary', title: 'Writes down where the tip stands against the scale this moment' }] },
      ],
    },
    {
      id: 'notebook-actions', type: 'actions', items: [
        { id: 'drop-row', label: 'Drop last row', run: 'dropRow', tone: 'ghost' },
        { id: 'reveal', label: 'Compare with the spring', run: 'reveal', tone: 'warn', title: 'Shows what the spring really was, once you have your result' },
        { id: 'new-spring', label: 'Fit a new spring', run: 'newSpring', tone: 'ghost', title: 'A new spring of this kind, with nothing in the notebook' },
      ],
    },
  ],

  instruments: [
    { id: 'pointer-window', type: 'custom', Component: PointerLens },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-spring', label: 'Spring', value: (s) => `${SPRINGS[s.springId].label} · hanger ${s.load === 'bare' ? 'off' : 'on'}` },
        { id: 'r-load', label: 'On the hanger', value: (s) => `${loadText(s)} of weights` },
        { id: 'r-wait', label: 'Since the load last changed', value: (s) => `${waitOf(s).toFixed(0)} s` },
        { id: 'r-clock', label: 'Bench clock', value: (s) => `${s.t.toFixed(0)} s${s.speed === 1 ? '' : s.speed === 0 ? ' · paused' : ` · ×${s.speed}`}` },
        { id: 'r-rows', label: 'Readings in the notebook', value: (s) => `${s.rows.length}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'fx', type: 'plot', title: 'Load against extension: the slope is the force constant', series: (s) => s.analysis.series, xLabel: 'Extension x (m)', yLabel: 'Load F (N)', height: 230 },
  ],

  table: {
    columns: [['n', '#'], ['m', 'm / g'], ['F', 'F = mg / N'], ['wait', 'wait / s'], ['dir', 'Branch'], ['r', 'Reading / cm'], ['x', 'x / cm'], ['xm', 'x / m'], ['note', 'Notes']],
    select: (s) => s.analysis.table, clear: 'clearRows',
    csv: 'XI-PHY-B02-helical-spring.csv',
    empty: 'With the hanger on and no weights, wait for the pointer to be still and read the scale at its tip: that is the zero. Add 50 g, wait until the pointer has stopped swinging and creeping, read again, and so on up the weights; then take them off in the same steps and read again. Extension is each reading less the zero; load is the mass times g = 9.79 m s⁻². At least five loads.',
  },
};
