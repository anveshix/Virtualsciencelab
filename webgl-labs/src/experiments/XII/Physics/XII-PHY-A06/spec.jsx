/** The interface for XII-PHY-A06, as data: the sonometer on the mains through a transformer, the magnets, the rheostat, the hanger and weights, the movable bridge and the rider, both bridge edges through lenses, the notebook and the graph of l against √T. */
import { WIRES, SPEEDS, SPAN } from '../../../../shared/sonometer/physics.js';
import { EdgeLens } from '../../../../shared/sonometer/EdgeLens.jsx';
import { SonometerScene } from '../../../../shared/sonometer/SonometerScene.jsx';
import { CFG, MIN_LOADS } from './engine/acMains.js';
import { useSonometerMains } from './engine/useSonometerMains.js';
import { Results } from './panels.jsx';

const SPEED_LABEL = { 0: 'Paused', 0.25: 'Slow', 1: 'Real time' };
const HANGER = 0.25; const WEIGHT = 0.25; const MAX_W = 11;
const massOf = (s) => HANGER + s.nW * WEIGHT;
const WIRE_NOTE = {
  brass: 'Brass: not magnetic, so only a current in it across a magnet’s field can move it. The sheet’s wire for the horseshoe magnet.',
  steel: 'Soft iron (steel): an electromagnet attracts it. In a horseshoe magnet’s field it answers in a mixed way.',
};
const DRIVER_NOTE = {
  permanentMagnet: 'The wire carries the current across the magnet’s field: the force reverses with the current, so the wire is pushed up, then down, once every cycle.',
  electromagnet: 'The coil is under the wire and fed from the same supply. It attracts an iron wire whichever way the current flows: twice every cycle.',
};

const Scene = () => <SonometerScene useStore={useSonometerMains} drive="mains" />;

const statusOf = (s) => {
  if (s.wireState === 'burnt') return { key: 'burnt', tone: 'warn', title: 'The wire has burnt through', detail: 'It was connected to the mains. Fit a new wire, and use the step-down transformer.' };
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  const a = s.analysis;
  if (s.supply === 'off') return a.n >= MIN_LOADS ? { key: 'done', tone: 'ok', title: `mains ${a.mains.toFixed(1)} Hz from ${a.n} loads`, detail: 'Is the frequency the same at every load, and have you divided by the right number for the magnet you used?' } : { key: 'idle', tone: 'info', title: 'The supply is off', detail: 'Connect through the step-down transformer, choose the magnet and the wire that go together, and switch on.' };
  if (s.driver === 'electromagnet' && !WIRES[s.wireId].ferro) return { key: 'no-pull', tone: 'warn', title: 'The electromagnet does nothing to a brass wire', detail: 'It attracts only iron, so a brass wire is not pulled at all and no length will resonate. Fit the steel wire, or use the horseshoe magnet.' };
  if (s.riderState === 'thrown') return { key: 'thrown', tone: 'ok', title: 'The rider is off the wire', detail: 'Resonance: about the right length. Read both bridge edges, and find where it is thrown from the other side too.' };
  return { key: 'driving', tone: 'info', title: 'The wire is being driven by the mains', detail: 'Slide the movable bridge slowly. The rider dances as the wire comes into resonance and leaps off at it. The grid wanders by a tenth of a hertz or so: sweep steadily.' };
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useSonometerMains,
  Scene,
  camera: CFG.camera,
  fog: [12, 36],
  glow: 'rgba(251,191,36,0.05)',
  status: statusOf,

  controls: [
    {
      id: 'wire', type: 'select', label: 'Wire on the box', get: (s) => s.wireId, set: 'setWire',
      options: ['brass', 'steel'].map((id) => ({ value: id, label: WIRES[id].label, hint: `marked ${WIRES[id].mark}` })),
      note: (s) => WIRE_NOTE[s.wireId],
    },
    {
      id: 'supply-group', type: 'group', label: 'The supply and the magnet',
      children: [
        { id: 'source', type: 'segmented', label: 'The wire is connected to', get: (s) => s.source, set: 'setSource', options: [{ value: 'transformer', label: 'Step-down transformer (6–8 V)' }, { value: 'mains', label: 'The 230 V mains' }], note: (s) => (s.source === 'transformer' ? 'A low, safe voltage at the same frequency.' : 'Dangerous: 230 V on a thin wire. Never do this.') },
        { id: 'driver', type: 'segmented', label: 'How the wire is driven', get: (s) => s.driver, set: 'setDriver', options: [{ value: 'permanentMagnet', label: 'Horseshoe magnet' }, { value: 'electromagnet', label: 'Electromagnet' }], note: (s) => DRIVER_NOTE[s.driver] },
        { id: 'magnet', type: 'slider', min: 0.05, max: 0.95, step: 0.01, get: (s) => s.magnetX, set: 'setMagnet', label: (s) => `Magnet along the wire — ${Math.round(s.magnetX * 100)} % from the fixed bridge`, accent: 'bg-gradient-to-r from-slate-700 to-rose-400', note: () => 'At the middle it drives the loop’s biggest swing.' },
        { id: 'amps', type: 'slider', min: 0.1, max: 2, step: 0.1, get: (s) => s.amps, set: 'setAmps', label: (s) => `Rheostat: ${s.amps.toFixed(1)} A through the coil or the wire`, accent: 'bg-gradient-to-r from-slate-700 to-orange-400', note: () => 'Too little and the rider only dances; the more current, the bigger the swing.' },
        { id: 'power-actions', type: 'actions', items: [{ id: 'on', label: 'Switch on', run: 'switchOn', tone: 'primary' }, { id: 'off', label: 'Switch off', run: 'switchOff', tone: 'ghost' }] },
      ],
    },
    {
      id: 'load-group', type: 'group', label: 'Tension: the hanger and weights',
      children: [
        { id: 'load', type: 'slider', min: 0, max: MAX_W, step: 1, get: (s) => s.nW, set: 'setLoad', label: (s) => `Weights on the hanger — ${s.nW} (${massOf(s).toFixed(2)} kg hanging with the hanger)`, accent: 'bg-gradient-to-r from-slate-700 to-sky-400', note: () => 'The hanger weighs 0.25 kg and each slotted weight 0.25 kg: up to 3 kg in all. The bed is 90 cm long and the resonant length grows as √T: a heavy load can resonate beyond the end of it.' },
        {
          id: 'weight-actions', type: 'actions', items: [
            { id: 'add', label: 'Add a weight', run: 'addWeight', tone: 'good' },
            { id: 'remove', label: 'Take a weight off', run: 'removeWeight', tone: 'warn' },
            { id: 'oil', label: 'Oil the pulley', run: 'oil', tone: 'ghost', title: 'A little oil on the pulley’s axle: it holds the wire back much less' },
            { id: 'tap', label: 'Tap the pulley', run: 'tap', tone: 'ghost', title: 'A tap lets the wire slip over the pulley to where the weights pull it' },
          ],
        },
        { id: 'count', type: 'segmented', observable: false, label: 'Mass written down as the tension’s', get: (s) => s.count, set: 'setCount', options: [{ value: 'weights', label: 'Weights only' }, { value: 'both', label: 'Weights and hanger' }], note: (s) => (s.count === 'both' ? 'The hanger (0.25 kg) hangs on the wire too: T = Mg for the whole of it.' : 'Only the slotted weights. The hanger hangs on the wire too.') },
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
      id: 'reading', type: 'group', label: 'Reading the scale, and the answer',
      children: [
        { id: 'eye', type: 'segmented', label: 'Your eye', get: (s) => s.eye, set: 'setEye', options: [{ value: 'each', label: 'Over each edge in turn' }, { value: 'fixed', label: 'One place for both' }], note: (s) => (s.eye === 'each' ? 'Straight above each bridge edge as it is read: the edge is read against the scale it stands over.' : 'The head stays over the middle of the bed. A bridge’s top edge stands 2.4 cm above the scale, so from one place the scale seems stretched about the head.') },
        { id: 'mult', type: 'segmented', label: 'Divide the driven frequency by', get: (s) => s.mult, set: 'setMult', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }], note: () => 'The mains frequency is the frequency the wire is driven at, divided by the number of times the arrangement drives it in a cycle.' },
        { id: 'speed', type: 'segmented', label: 'Clock', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: SPEED_LABEL[v] })), note: () => 'Slow the clock to sweep the bridge through the resonance.' },
        { id: 'read-actions', type: 'actions', items: [{ id: 'record', label: 'Record the length', run: 'record', tone: 'primary', title: 'Reads both bridge edges against the scale and writes the length and the load in the notebook' }] },
      ],
    },
    {
      id: 'notebook-actions', type: 'actions', items: [
        { id: 'drop-row', label: 'Drop last row', run: 'dropRow', tone: 'ghost' },
        { id: 'reveal', label: 'Compare with the mains', run: 'reveal', tone: 'warn', title: 'Shows what the mains and the wire really were, once you have your result' },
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
        { id: 'r-wire', label: 'Wire', value: (s) => `${WIRES[s.wireId].label}, marked ${WIRES[s.wireId].mark}${s.wireState === 'burnt' ? ', burnt through' : ''}` },
        { id: 'r-supply', label: 'Supply', value: (s) => `${s.supply === 'on' ? 'on' : 'off'}, ${s.source === 'transformer' ? 'through the transformer' : 'straight from the mains'}` },
        { id: 'r-driver', label: 'Driver', value: (s) => `${s.driver === 'permanentMagnet' ? 'horseshoe magnet' : 'electromagnet'} at ${Math.round(s.magnetX * 100)} %, ${s.amps.toFixed(1)} A` },
        { id: 'r-load', label: 'Hanging', value: (s) => `${massOf(s).toFixed(2)} kg with the hanger` },
        { id: 'r-rider', label: 'Rider', value: (s) => (s.riderState === 'thrown' ? 'thrown off' : `on the wire, ${Math.round(s.riderX * 100)} % along`) },
        { id: 'r-pulley', label: 'Pulley', value: (s) => `${s.oiled ? 'oiled' : 'dry'}${s.pulley === 'free' ? ', freed by a tap' : ''}` },
        { id: 'r-mult', label: 'Your divisor', value: (s) => `driven frequency ÷ ${s.mult}` },
        { id: 'r-clock', label: 'Bench clock', value: (s) => `${s.t.toFixed(0)} s${s.speed === 1 ? '' : s.speed === 0 ? ' · paused' : ` · ×${s.speed}`}` },
        { id: 'r-rows', label: 'Readings in the notebook', value: (s) => `${s.rows.length}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'lt', type: 'plot', title: 'Resonant length against √T: the slope gives the frequency', series: (s) => s.analysis.series, xLabel: '√T (√N)', yLabel: 'l (cm)', height: 230 },
  ],

  table: {
    columns: [['n', '#'], ['M', 'M / kg'], ['T', 'T = Mg / N'], ['x', '√T / √N'], ['l', 'l / cm'], ['fd', 'f = (1/2l)√(T/μ) / Hz'], ['note', 'Notes']],
    select: (s) => s.analysis.table, clear: 'clearRows',
    csv: 'XII-PHY-A06-ac-mains-frequency.csv',
    empty: 'Connect the wire through the step-down transformer, choose the magnet that goes with the wire, put it at the middle and switch on. With a small load, slide the movable bridge until the rider dances and is thrown off; read the left and right bridge edges against the scale through the lenses and record the length, from both sides of the place. Add weight and do it again for at least four loads. Work out the driven frequency from each, take the mean and divide it by the right number.',
  },
};
