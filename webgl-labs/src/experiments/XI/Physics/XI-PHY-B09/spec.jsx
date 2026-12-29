/** The interface for XI-PHY-B09, as data: the sonometer, one fork on its pad, the hanger and weights up to 8 kg and the pulley, the movable bridge and the rider, both bridge edges through lenses, the notebook and the graph of l against √T. */
import { WIRES, WIRE_IDS, FORKS, FORK_IDS, SPEEDS, SPAN } from '../../../../shared/sonometer/physics.js';
import { EdgeLens } from '../../../../shared/sonometer/EdgeLens.jsx';
import { SonometerScene } from '../../../../shared/sonometer/SonometerScene.jsx';
import { CFG, MIN_LOADS } from './engine/lawOfTension.js';
import { useSonometerTension } from './engine/useSonometerTension.js';
import { Results } from './panels.jsx';

const SPEED_LABEL = { 0: 'Paused', 0.25: 'Slow', 1: 'Real time' };
const HANGER = 0.5; const WEIGHT = 0.5; const MAX_W = 15;
const massOf = (s) => HANGER + s.nW * WEIGHT;
const age = (s) => (s.strike ? s.t - s.strike.t : NaN);
const WIRE_NOTE = {
  steel: 'The sheet’s wire: fine steel that takes the sheet’s 8 kg, but only just: its elastic limit is near there.',
  brass: 'Brass: lighter for its size and softer. Its elastic limit is lower, near 7 kg: watch what the wire does at the heavy end.',
  steelThick: 'A thick steel wire: stiff, so at the lightest loads it is sharper than a string. Its elastic limit is far beyond 8 kg.',
};

const Scene = () => <SonometerScene useStore={useSonometerTension} drive="fork" />;

const statusOf = (s) => {
  if (s.wireState === 'stretched') return { key: 'stretched', tone: 'warn', title: 'The wire is stretching', detail: 'The load is past its elastic limit: the wire creeps longer and thinner and the resonant length drifts. Take the weights off; it will not come back. Fit a new wire.' };
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  const a = s.analysis;
  if (s.riderState === 'thrown') return { key: 'thrown', tone: 'ok', title: 'The rider is off the wire', detail: 'Resonance: about the right length. Read both bridge edges, and find where it is thrown from the other side too.' };
  if (s.driveState === 'driving') return { key: 'ringing', tone: 'info', title: `The ${FORKS[s.forkId]} Hz fork is ringing`, detail: 'Slide the movable bridge slowly. The rider dances as the wire comes into resonance and leaps off at it. A fork rings down in about half a minute.' };
  if (a.n >= MIN_LOADS) return { key: 'done', tone: 'ok', title: `l/√T = ${a.ratio.toFixed(2)} cm/√N over ${a.n} loads`, detail: 'Is the graph of l against √T a straight line through the origin, and does a fourfold load double the length?' };
  return { key: 'idle', tone: 'info', title: 'Strike the fork on the rubber pad', detail: 'Then press its stem on the box and bring the bridge to where the rider is thrown. Use the same fork for every load.' };
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useSonometerTension,
  Scene,
  camera: CFG.camera,
  fog: [12, 36],
  glow: 'rgba(52,211,153,0.05)',
  status: statusOf,

  controls: [
    {
      id: 'wire', type: 'select', label: 'Wire on the box', get: (s) => s.wireId, set: 'setWire',
      options: WIRE_IDS.map((id) => ({ value: id, label: WIRES[id].label, hint: `marked ${WIRES[id].mark}` })),
      note: (s) => WIRE_NOTE[s.wireId],
    },
    {
      id: 'fork-group', type: 'group', label: 'The tuning fork (one for every load)',
      children: [
        { id: 'fork', type: 'segmented', label: 'Fork', get: (s) => s.forkId, set: 'setFork', options: FORK_IDS.map((id) => ({ value: id, label: `${FORKS[id]}` })), note: () => 'Frequency in hertz, as marked on the fork. The law of tension is for one frequency.' },
        { id: 'surface', type: 'segmented', label: 'Strike it on', get: (s) => s.surface, set: 'setSurface', options: [{ value: 'pad', label: 'Rubber pad' }, { value: 'bench', label: 'The bench' }], note: (s) => (s.surface === 'pad' ? 'The usual way: a clean tone that rings for half a minute.' : 'Louder and harsher: a clang of overtones rides on it.') },
        { id: 'fork-actions', type: 'actions', items: [{ id: 'strike', label: 'Strike the fork and press it on the box', run: 'strikeFork', tone: 'primary', title: 'Strikes the fork and presses its stem on the sonometer box' }] },
      ],
    },
    {
      id: 'load-group', type: 'group', label: 'Tension: the hanger and weights',
      children: [
        { id: 'load', type: 'slider', min: 0, max: MAX_W, step: 1, get: (s) => s.nW, set: 'setLoad', label: (s) => `Weights on the hanger — ${s.nW} (${massOf(s).toFixed(1)} kg hanging with the hanger)`, accent: 'bg-gradient-to-r from-slate-700 to-emerald-400', note: () => 'The hanger weighs 0.5 kg and each slotted weight 0.5 kg: up to 8 kg in all.' },
        {
          id: 'weight-actions', type: 'actions', items: [
            { id: 'add', label: 'Add a weight', run: 'addWeight', tone: 'good' },
            { id: 'remove', label: 'Take a weight off', run: 'removeWeight', tone: 'warn' },
            { id: 'oil', label: 'Oil the pulley', run: 'oil', tone: 'ghost', title: 'A little oil on the pulley’s axle: it holds the wire back much less' },
            { id: 'tap', label: 'Tap the pulley', run: 'tap', tone: 'ghost', title: 'A tap lets the wire slip over the pulley to where the weights pull it' },
          ],
        },
        { id: 'count', type: 'segmented', observable: false, label: 'Mass written down as the tension’s', get: (s) => s.count, set: 'setCount', options: [{ value: 'weights', label: 'Weights only' }, { value: 'both', label: 'Weights and hanger' }], note: (s) => (s.count === 'both' ? 'The hanger (0.5 kg) hangs on the wire too: T = Mg for the whole of it.' : 'Only the slotted weights. The hanger hangs on the wire too.') },
      ],
    },
    {
      id: 'bridge-group', type: 'group', label: 'The movable bridge and the rider',
      children: [
        { id: 'span', type: 'slider', min: SPAN.min * 100, max: SPAN.max * 100, step: SPAN.step * 100, get: (s) => s.span * 100, set: 'setSpan', label: () => 'Movable bridge (coarse): read the scale through the lenses', accent: 'bg-gradient-to-r from-slate-700 to-amber-400', note: () => 'The scale is read at the inner edge of each bridge. Move it in small steps as the rider begins to dance.' },
        {
          id: 'bridge-actions', type: 'actions', items: [
            { id: 'bm5', label: '−5 mm', run: 'nudgeSpan', args: [-5], tone: 'ghost' },
            { id: 'bm1', label: '−1 mm', run: 'nudgeSpan', args: [-1], tone: 'ghost' },
            { id: 'bm05', label: '−0.5 mm', run: 'nudgeSpan', args: [-0.5], tone: 'ghost' },
            { id: 'bp05', label: '+0.5 mm', run: 'nudgeSpan', args: [0.5], tone: 'ghost' },
            { id: 'bp1', label: '+1 mm', run: 'nudgeSpan', args: [1], tone: 'ghost' },
            { id: 'bp5', label: '+5 mm', run: 'nudgeSpan', args: [5], tone: 'ghost' },
          ],
        },
        { id: 'rider', type: 'slider', min: 0.05, max: 0.95, step: 0.01, get: (s) => s.riderX, set: 'setRider', label: (s) => `Rider along the wire — ${Math.round(s.riderX * 100)} % from the fixed bridge`, accent: 'bg-gradient-to-r from-slate-700 to-rose-300', note: () => 'A paper rider sits best at an antinode: the middle of the wire for the first resonance.' },
        { id: 'rider-actions', type: 'actions', items: [{ id: 'new-rider', label: 'New rider at the middle', run: 'centreRider', tone: 'ghost', title: 'Put a fresh paper rider on the middle of the wire' }] },
      ],
    },
    {
      id: 'reading', type: 'group', label: 'Reading the scale',
      children: [
        { id: 'eye', type: 'segmented', label: 'Your eye', get: (s) => s.eye, set: 'setEye', options: [{ value: 'each', label: 'Over each edge in turn' }, { value: 'fixed', label: 'One place for both' }], note: (s) => (s.eye === 'each' ? 'Straight above each bridge edge as it is read: the edge is read against the scale it stands over.' : 'The head stays over the middle of the bed. A bridge’s top edge stands 2.4 cm above the scale, so from one place the scale seems stretched about the head, and the farther edge seems to be farther along it.') },
        { id: 'speed', type: 'segmented', label: 'Clock', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: SPEED_LABEL[v] })), note: () => 'The fork rings down in half a minute: slow the clock to sweep the bridge through the resonance.' },
        { id: 'read-actions', type: 'actions', items: [{ id: 'record', label: 'Record the length', run: 'record', tone: 'primary', title: 'Reads both bridge edges against the scale and writes the length and the load in the notebook' }] },
      ],
    },
    {
      id: 'notebook-actions', type: 'actions', items: [
        { id: 'drop-row', label: 'Drop last row', run: 'dropRow', tone: 'ghost' },
        { id: 'reveal', label: 'Compare with the wire', run: 'reveal', tone: 'warn', title: 'Shows what the wire really was, once you have your result' },
        { id: 'new-wire', label: 'Fit a new wire', run: 'newWire', tone: 'ghost', title: 'A new wire of this kind, with nothing in the notebook' },
      ],
    },
  ],

  instruments: [
    { id: 'lens-left', type: 'custom', Component: ({ useStore }) => <EdgeLens useStore={useStore} side="left" title="Left bridge, inner edge against the scale (cm)" /> },
    { id: 'lens-right', type: 'custom', Component: ({ useStore }) => <EdgeLens useStore={useStore} side="right" title="Movable bridge, inner edge against the scale (cm)" /> },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-wire', label: 'Wire', value: (s) => `${WIRES[s.wireId].label}, marked ${WIRES[s.wireId].mark}${s.wireState === 'stretched' ? ', stretching' : ''}` },
        { id: 'r-load', label: 'Hanging', value: (s) => `${massOf(s).toFixed(1)} kg with the hanger` },
        { id: 'r-fork', label: 'Fork', value: (s) => `${FORKS[s.forkId]} Hz, ${s.driveState === 'driving' ? `rung ${age(s).toFixed(0)} s ago` : 'silent'}` },
        { id: 'r-surface', label: 'Struck on', value: (s) => (s.surface === 'pad' ? 'the rubber pad' : 'the bench') },
        { id: 'r-rider', label: 'Rider', value: (s) => (s.riderState === 'thrown' ? 'thrown off' : `on the wire, ${Math.round(s.riderX * 100)} % along`) },
        { id: 'r-pulley', label: 'Pulley', value: (s) => `${s.oiled ? 'oiled' : 'dry'}${s.pulley === 'free' ? ', freed by a tap' : ''}` },
        { id: 'r-clock', label: 'Bench clock', value: (s) => `${s.t.toFixed(0)} s${s.speed === 1 ? '' : s.speed === 0 ? ' · paused' : ` · ×${s.speed}`}` },
        { id: 'r-rows', label: 'Readings in the notebook', value: (s) => `${s.rows.length}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'lt', type: 'plot', title: 'Resonant length against √T: a straight line through the origin', series: (s) => s.analysis.series, xLabel: '√T (√N)', yLabel: 'l (cm)', height: 230 },
  ],

  table: {
    columns: [['n', '#'], ['M', 'M / kg'], ['T', 'T = Mg / N'], ['x', '√T / √N'], ['l', 'l / cm'], ['ratio', 'l/√T / cm per √N'], ['note', 'Notes']],
    select: (s) => s.analysis.table, clear: 'clearRows',
    csv: 'XI-PHY-B09-law-of-tension.csv',
    empty: 'Choose one fork and keep it. With the lightest load, strike the fork on the rubber pad and press its stem on the box; slide the movable bridge until the rider dances and is thrown off. Read the left and right bridge edges against the scale through the lenses and record the length, from both sides of the place. Add weights, tap the pulley, and do it again for at least five loads up to 8 kg. Write down the whole mass that hangs: the hanger hangs on the wire too.',
  },
};
