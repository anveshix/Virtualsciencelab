/** The interface for XI-PHY-ACT-A7, as data: the bob, the stand, the air, the length, the swing, the stopwatch, the scale through its lens, the readings and their graphs. */
import { ALL_BOBS, STANDS, MEDIA } from '../../../../shared/pendulum/physics.js';
import { SPEEDS } from '../../../../shared/pendulum/createPendulumBench.js';
import { TraceView } from '../../../../shared/pendulum/PendulumPanels.jsx';
import { CFG, BOBS_USED, MIN_ROWS } from './engine/pendulumDamping.js';
import { usePendulumDamping } from './engine/usePendulumDamping.js';
import { DampingBench } from './three/DampingBench.jsx';
import { ClockPanel, ScaleLens, Results } from './panels.jsx';

const SPEED_LABEL = { 0: 'Paused', 0.25: '¼×', 1: 'Real time', 10: '10×', 60: '60×' };
const BOB_NOTE = {
  brass: 'Dense and compact: for its mass the air drags it very little, and its swing lasts for many minutes. Use the 60× clock and wait.',
  steel: 'About as dense as brass: its swing, too, lasts for many minutes.',
  wood: 'A third of a brass bob’s weight at the same size: the air takes its swing in minutes.',
  pith: 'A big ball and almost no mass: the air drags it so hard that the swing is gone in under a minute.',
};
const lengthCm = (s) => { const b = ALL_BOBS[s.bobId]; return Math.round((s.knot * 100 + (b.dMm / 2 + b.eyeMm) / 10) * 10) / 10; };
const restText = (s) => {
  const rs = s.rest.filter((r) => r.bench === s.bench);
  return rs.length ? `${((rs.reduce((a, r) => a + r.x, 0) / rs.length) * 100).toFixed(2)} cm (${rs.length} note${rs.length === 1 ? '' : 's'})` : 'not read yet';
};

const BY_SWING = {
  held: (s) => ({ key: 'held', tone: 'info', title: `The bob is held ${(s.pull * 100).toFixed(1)} cm aside`, detail: 'Let it go gently, and start the watch as you do. A push sends it round in an ellipse.' }),
  swinging: (s) => (s.watchRun === 'running'
    ? { key: 'reading', tone: 'info', title: `Swinging: ${s.rows.length} reading${s.rows.length === 1 ? '' : 's'} taken`, detail: 'At each interval, wait for an end of the swing and read the scale there. The 60× clock gets through a long wait; slow it to read.' }
    : { key: 'swinging', tone: 'info', title: 'The bob is swinging and the watch is not running', detail: 'Start the stopwatch: every reading needs its time.' }),
};
const STILL = (s) => (s.rest.some((r) => r.bench === s.bench)
  ? { key: 'still', tone: 'info', title: 'The pendulum hangs still', detail: 'Draw the bob aside, let it go gently, start the watch as it goes, and read the scale at an end of the swing at regular intervals.' }
  : { key: 'rest', tone: 'info', title: 'The pendulum hangs still', detail: 'Read the scale against the bob while it hangs, and note it: amplitudes are measured from the rest position.' });
const statusOf = (s) => {
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  if (s.rows.length >= MIN_ROWS && s.swing === 'still') return { key: 'done', tone: 'ok', title: `${s.rows.length} readings noted`, detail: 'Is A² against t a curve, and ln A² a straight line? Read b from the slope.' };
  return (BY_SWING[s.swing] ?? STILL)(s);
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: usePendulumDamping,
  Scene: DampingBench,
  camera: CFG.camera,
  fog: [14, 40],
  glow: 'rgba(56,189,248,0.06)',
  status: statusOf,

  controls: [
    {
      id: 'bob', type: 'select', label: 'Bob on the thread', get: (s) => s.bobId, set: 'setBob',
      options: BOBS_USED.map((id) => ({ value: id, label: ALL_BOBS[id].label, hint: `${ALL_BOBS[id].label}, ${ALL_BOBS[id].dMm.toFixed(0)} mm` })),
      note: (s) => (s.swing === 'still' ? BOB_NOTE[s.bobId] : 'Catch the bob before you change it.'),
    },
    {
      id: 'stand', type: 'segmented', label: 'Stand', get: (s) => s.standId, set: 'setStand',
      options: Object.values(STANDS).map((st) => ({ value: st.id, label: st.id === 'heavy' ? 'Rigid stand' : 'Light stand', hint: st.label })),
      note: (s) => (s.standId === 'heavy' ? 'Clamped firmly to the bench: it takes no energy from the swing.' : 'A light stand with a hand-tight clamp: it sways a little, and the energy it takes is lost to the swing.'),
    },
    {
      id: 'medium', type: 'segmented', label: 'Air in the room', get: (s) => s.mediumId, set: 'setMedium',
      options: [{ value: 'still', label: 'Still' }, { value: 'draught', label: 'A draught', hint: MEDIA.draught.label }],
      note: (s) => (s.mediumId === 'draught' ? 'A window is open: the streamer shows which way the air is going, and the bob feels it.' : 'Doors and windows shut.'),
    },
    { id: 'length', type: 'slider', min: 60, max: 120, step: 1, get: lengthCm, set: 'setLen', label: (s) => `Length of the pendulum — ${lengthCm(s).toFixed(1)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-400', note: () => 'From the cork to the centre of the bob.' },
    {
      id: 'swing', type: 'group', label: 'The swing',
      children: [
        { id: 'pull', type: 'slider', min: 0, max: 20, step: 0.5, get: (s) => s.pull * 100, set: 'pullAside', label: (s) => `Draw the bob aside — ${(s.pull * 100).toFixed(1)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-sky-400', note: () => 'The initial amplitude: a few centimetres to twenty, read against the scale below.' },
        { id: 'style', type: 'segmented', observable: false, label: 'Letting go', get: (s) => s.style, set: 'setStyle', options: [{ value: 'gentle', label: 'Open the hand' }, { value: 'push', label: 'Give a push' }] },
        {
          id: 'swing-actions', type: 'actions', items: [
            { id: 'release', label: 'Let go', run: 'release', tone: 'good' },
            { id: 'catch', label: 'Catch the bob', run: 'catchBob', tone: 'warn' },
          ],
        },
        { id: 'speed', type: 'segmented', label: 'Clock', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: SPEED_LABEL[v] })), note: () => 'A long decay is waited out with 60×: a minute of bench time each second. Slow it down to read the scale.' },
      ],
    },
    {
      id: 'reading', type: 'group', label: 'The scale below the bob',
      children: [
        { id: 'eye', type: 'segmented', label: 'Your eye', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'Left' }, { value: 'centre', label: 'Straight on' }, { value: 'right', label: 'Right' }], note: () => 'Read the scale from one place for the rest position and for every end of the swing: from the side the bob seems to stand a little along the scale.' },
        {
          id: 'read-actions', type: 'actions', items: [
            { id: 'note-rest', label: 'Note the rest position', run: 'noteRest', tone: 'ghost', title: 'Reads the scale against the bob while it hangs still' },
            { id: 'read-end', label: 'Read at the next end of the swing', run: 'readEnd', tone: 'primary', title: 'Waits for the bob to turn back, and reads the scale there, with the time on the watch' },
            { id: 'read-now', label: 'Read the scale now', run: 'readNow', tone: 'ghost', title: 'Reads wherever the bob happens to be this instant' },
          ],
        },
      ],
    },
    {
      id: 'notebook-actions', type: 'actions', items: [
        { id: 'drop', label: 'Drop last row', run: 'dropRow', tone: 'ghost' },
        { id: 'reveal', label: 'Compare with the pendulum', run: 'reveal', tone: 'warn', title: 'Shows what the pendulum really did, once you have your result' },
        { id: 'reset', label: 'New bench', run: 'reset', tone: 'ghost', title: 'Puts the stand and the scale back as they were; your notebook stays' },
      ],
    },
  ],

  instruments: [
    { id: 'watch', type: 'custom', Component: ClockPanel },
    { id: 'scale-window', type: 'custom', Component: ScaleLens },
    { id: 'trace', type: 'custom', Component: TraceView },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-bob', label: 'Bob', value: (s) => `${ALL_BOBS[s.bobId].label} · ${STANDS[s.standId].id} stand · ${MEDIA[s.mediumId].id} air` },
        { id: 'r-rest', label: 'Rest position on the scale', value: (s) => restText(s), hint: 'Where the scale reads with the bob hanging still' },
        { id: 'r-pull', label: 'Bob drawn aside', value: (s) => `${(s.pull * 100).toFixed(1)} cm` },
        { id: 'r-state', label: 'The bob is', value: (s) => ({ still: 'hanging still', held: 'held in the hand', swinging: 'swinging' })[s.swing] },
        { id: 'r-clock', label: 'Bench clock', value: (s) => `${s.t.toFixed(1)} s${s.speed === 1 ? '' : s.speed === 0 ? ' · paused' : ` · ×${s.speed}`}` },
        { id: 'r-rows', label: 'Readings in the notebook', value: (s) => `${s.rows.length}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'sq', type: 'plot', title: 'A² against t — the energy dies away as a curve, not a line', series: (s) => s.analysis.sq, xLabel: 't / s', yLabel: 'A² / cm²', height: 190 },
    { id: 'ln', type: 'plot', title: 'ln A² against t — the slope is −2b', series: (s) => s.analysis.ln, xLabel: 't / s', yLabel: 'ln(A² / cm²)', height: 190 },
  ],

  table: {
    columns: [['n', '#'], ['t', 't / s'], ['end', 'End'], ['x', 'x / cm'], ['A', 'A / cm'], ['A2', 'A² / cm²'], ['lnA2', 'ln(A²)'], ['u', '± in ln(A²)'], ['E', 'E / E₁ (%)'], ['note', 'Notes']],
    select: (s) => s.analysis.table, clear: 'clearRows',
    csv: 'XI-PHY-ACT-A7-pendulum-damping.csv',
    empty: 'Let the bob hang and read the scale against it (the rest position). Draw it aside, let it go gently, and start the watch as you do. At regular intervals wait for an end of the swing and read the scale there: at least six readings, until the amplitude has fallen appreciably. The amplitude is the distance of each reading from the rest position.',
  },
};
