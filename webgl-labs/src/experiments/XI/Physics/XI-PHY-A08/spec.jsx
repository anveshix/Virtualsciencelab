/** The interface for XI-PHY-A08, as data: the bobs, the length, the swing, the callipers, the balance, the stopwatch, the rule through its lens, and the notebook. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ALL_BOBS, STANDS, MEDIA } from '../../../../shared/pendulum/physics.js';
import { SPEEDS, KNOT } from '../../../../shared/pendulum/createPendulumBench.js';
import { radiusOf } from '../../../../shared/pendulum/notebook.js';
import { RuleWindow, CalliperWindow, WatchPanel, TraceView, CalBook, BalancePanel, MassBook, HEAD } from '../../../../shared/pendulum/PendulumPanels.jsx';
import { CFG, BOBS_ON_SHELF, AMP_LIMIT, REACTION } from './engine/pendulumMass.js';
import { usePendulumMass } from './engine/usePendulumMass.js';
import { MassBench } from './three/MassBench.jsx';

const SPEED_LABEL = { 0: 'Paused', 0.25: '¼×', 1: 'Real time', 10: '10×', 60: '60×' };
const cm = (m, dp = 2) => (m * 100).toFixed(dp);

/* ── What the notebook has come to ──────────────────────────────────────────────────────────────── */
function Results({ useStore }) {
  const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed);
  const tone = { warn: 'border-amber-300/30 bg-amber-400/10 text-amber-100', info: 'border-sky-300/25 bg-sky-400/10 text-sky-100' };
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className={HEAD}>What your readings come to</div>
      {a.lines.length === 0 ? <div className="text-[11px] text-slate-500">Time three or more bobs at one length: the periods, the error of your watch and what they say about the mass appear here, worked out from what you wrote down.</div> : (
        <ul className="space-y-1">
          {a.lines.map((l) => <li key={l.key} className={l.hero ? 'text-[13px] font-semibold leading-snug text-emerald-300' : 'font-mono text-[12px] text-slate-200'} data-probe={`res-${l.key}`}>{l.text}</li>)}
        </ul>
      )}
      {a.flags.length ? (
        <div className="mt-2 space-y-1.5" data-probe="flags">
          {a.flags.map((fl) => <div key={fl.key} data-flag={fl.key} className={`rounded-lg border px-2 py-1.5 text-[11px] leading-snug ${tone[fl.tone] ?? tone.info}`}>{fl.text}</div>)}
        </div>
      ) : null}
      {revealed && a.truth ? (
        <div className="mt-3 rounded-lg border border-violet-300/30 bg-violet-400/10 p-2 text-[11px] leading-snug text-violet-100" data-probe="truth">
          <div className="mb-1 font-semibold">What the bench really was</div>
          <div data-probe="truth-at">At one true length ({cm(a.truth.Lref)} cm, cork to the centre) these bobs, on the stand that held them, swing with: {a.truth.at.map((b) => `${b.label} (${b.m.toFixed(1)} g) ${b.T0.toFixed(4)} s`).join(' · ')}.
            {Number.isFinite(a.truth.spreadSame) ? ` Of the bobs of one size the periods differ by ${(a.truth.spreadSame * 1000).toFixed(2)} ms — the mass drops out of the equation; what separated them in your notebook was the length, the stand, the air and your thumb.` : ''}</div>
          <ul className="mt-1 space-y-0.5 font-mono text-[10.5px]">
            {a.truth.rows.map((r) => (
              <li key={r.n} data-truth-row={r.n}>#{r.n}: L really {cm(r.Ltrue)} cm (yours {r.dL >= 0 ? '+' : '−'}{Math.abs(r.dL).toFixed(1)} mm) · T really {r.Treal.toFixed(4)} s ({r.dT >= 0 ? '+' : '−'}{Math.abs(r.dT).toFixed(2)} %){r.notes.length ? ` — ${r.notes.join('; ')}` : ''}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** What the sheet means by the effective length, as the student's own notebook has it so far: the rule reading plus the radius from the callipers. */
function lengthNote(s) {
  if (!s.noted) return 'none yet';
  const rad = radiusOf(s.dias, s.zeros, s.bobId);
  const top = `${cm(s.noted.ell)} cm to the top of the bob`;
  return rad.r === null ? `${top} (no radius yet)` : `${top} + ${(rad.r * 100).toFixed(2)} = ${cm(s.noted.ell + rad.r)} cm`;
}

const BY_SWING = {
  held: (s) => ({ key: 'held', tone: 'info', title: `The bob is held ${(s.pull * 100).toFixed(1)} cm aside`, detail: 'Let it go gently: a push sends it round in an ellipse and the period is no longer the pendulum’s.' }),
  swinging: (s) => (s.watchRun === 'running'
    ? { key: 'timing', tone: 'info', title: `Timing: ${s.tally} counted`, detail: 'Count one each time the bob passes the middle the same way; stop the watch as it passes for the last time.' }
    : s.watchRun === 'stopped' ? STOPPED(s)
      : { key: 'swinging', tone: 'info', title: 'The bob is swinging', detail: 'Wait for it to settle into a steady swing. Start the watch as it passes the middle, and count from zero.' }),
};
function STOPPED(s) { return { key: 'stopped', tone: 'ok', title: 'Watch stopped', detail: s.tally ? `You counted ${s.tally}. If the length is noted, record the run; otherwise note it first.` : 'Count the swings you timed, then record the run.' }; }
const statusOf = (s) => {
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  const out = BY_SWING[s.swing]?.(s) ?? (s.watchRun === 'stopped' ? STOPPED(s) : null);
  if (out) return out;
  if (s.rows.length >= 4) return { key: 'four', tone: 'ok', title: `${s.rows.length} timings noted`, detail: 'Compare the periods with the error of your watch: is the difference bigger than it can explain?' };
  return { key: 'still', tone: 'info', title: 'The pendulum hangs still', detail: 'Weigh each bob, measure its diameter, hang it at the same length (the rule plus the radius), draw it a few degrees aside, let it go, and time twenty swings.' };
};

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: usePendulumMass,
  Scene: MassBench,
  camera: CFG.camera,
  fog: [14, 40],
  glow: 'rgba(251,191,36,0.06)',
  status: statusOf,

  controls: [
    {
      id: 'bob', type: 'select', label: 'Bob on the thread', get: (s) => s.bobId, set: 'setBob',
      options: BOBS_ON_SHELF.map((id) => ({ value: id, label: ALL_BOBS[id].label, hint: `${ALL_BOBS[id].label} bob, ${ALL_BOBS[id].dMm.toFixed(0)} mm` })),
      note: (s) => (s.swing === 'still' ? 'Each bob has its own hook: the thread is tied to a ring that stands a little above the sphere.' : 'Catch the bob before you change it.'),
    },
    {
      id: 'stand', type: 'segmented', label: 'Stand', get: (s) => s.standId, set: 'setStand',
      options: Object.values(STANDS).map((st) => ({ value: st.id, label: st.id === 'heavy' ? 'Heavy iron stand' : 'Light stand', hint: st.label })),
      note: (s) => (s.standId === 'heavy' ? 'Clamped to the bench: it does not move.' : 'A light stand with a hand-tight clamp: it gives under the weight, and a heavy bob pulls it further than a light one.'),
    },
    {
      id: 'medium', type: 'segmented', label: 'Air in the room', get: (s) => s.mediumId, set: 'setMedium',
      options: [{ value: 'still', label: 'Still' }, { value: 'draught', label: 'A draught', hint: MEDIA.draught.label }],
      note: (s) => (s.mediumId === 'draught' ? 'A window is open: the streamer shows which way the air is going, and the bob feels it.' : 'Doors and windows shut.'),
    },
    {
      id: 'length', type: 'group', label: 'Effective length — the same for every bob',
      children: [
        { id: 'knot', type: 'slider', min: KNOT.min * 100, max: KNOT.max * 100, step: 0.05, get: (s) => s.knot * 100, set: 'setKnot', label: () => 'Draw thread through the cork', accent: 'bg-gradient-to-r from-slate-700 to-amber-400', note: () => 'The sheet sets the effective length to 100 cm: from the cork to the centre of the bob, the rule’s reading to the top of the bob plus its radius.' },
        {
          id: 'knot-nudge', type: 'actions', items: [
            { id: 'knot-m10', label: '−1 cm', run: 'nudgeKnot', args: [-10], tone: 'ghost' }, { id: 'knot-m1', label: '−1 mm', run: 'nudgeKnot', args: [-1], tone: 'ghost' },
            { id: 'knot-p1', label: '+1 mm', run: 'nudgeKnot', args: [1], tone: 'ghost' }, { id: 'knot-p10', label: '+1 cm', run: 'nudgeKnot', args: [10], tone: 'ghost' },
          ],
        },
        { id: 'eye', type: 'segmented', label: 'Your eye', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'Left' }, { value: 'centre', label: 'Straight on' }, { value: 'right', label: 'Right' }], note: () => 'Read a scale with the eye straight in front of it: from the side the ticks seem to shift against what they measure.' },
        { id: 'length-actions', type: 'actions', items: [{ id: 'note-length', label: 'Note the length', run: 'noteLength', tone: 'primary', title: 'Reads the rule against the top of the bob, to half a millimetre' }] },
      ],
    },
    {
      id: 'swing', type: 'group', label: 'The swing',
      children: [
        { id: 'pull', type: 'slider', min: 0, max: 60, step: 0.5, get: (s) => s.pull * 100, set: 'pullAside', label: (s) => `Draw the bob aside — ${(s.pull * 100).toFixed(1)} cm`, accent: 'bg-gradient-to-r from-slate-700 to-amber-400', note: () => `The sheet keeps to swings of ${AMP_LIMIT}° or less: judge it from the paper scale on the bench, 1 cm to a mark.` },
        { id: 'style', type: 'segmented', observable: false, label: 'Letting go', get: (s) => s.style, set: 'setStyle', options: [{ value: 'gentle', label: 'Open the hand' }, { value: 'push', label: 'Give a push' }] },
        {
          id: 'swing-actions', type: 'actions', items: [
            { id: 'release', label: 'Let go', run: 'release', tone: 'good' },
            { id: 'catch', label: 'Catch the bob', run: 'catchBob', tone: 'warn' },
          ],
        },
        { id: 'speed', type: 'segmented', label: 'Clock', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: SPEED_LABEL[v] })), note: () => 'Real time is how the watch is meant to be used. Faster, the bench clock runs ahead of your thumb: your delay in starting and stopping grows with it.' },
      ],
    },
    {
      id: 'callipers', type: 'group', label: 'Vernier callipers — the bob’s diameter',
      children: [
        { id: 'cal-hold', type: 'segmented', label: 'Between the jaws', get: (s) => s.cal.hold, set: 'setHold', options: [{ value: 'none', label: 'Nothing (the zero)' }, { value: 'bob', label: 'The bob on the thread' }] },
        { id: 'cal-jaws', type: 'slider', min: 0, max: 50, step: 0.05, get: (s) => s.cal.opening, set: 'setJaws', label: () => 'Slide the jaws', accent: 'bg-gradient-to-r from-slate-700 to-slate-400', note: (s) => (s.cal.hold === 'bob' ? 'Close them until they just touch the bob, no tighter.' : 'Close them completely to find the zero error.') },
        { id: 'cal-turn', type: 'slider', when: (s) => s.cal.hold === 'bob', min: 0, max: 180, step: 5, get: (s) => s.cal.turn, set: 'turnBob', label: (s) => `Turn the bob — ${s.cal.turn}°`, accent: 'bg-gradient-to-r from-slate-700 to-slate-400' },
        {
          id: 'cal-actions', type: 'actions', items: [
            { id: 'read-cal', label: 'Record the reading', run: 'recordCal', tone: 'primary', title: 'Writes down the scales as you now see them' },
            { id: 'clear-cal', label: 'Clear these', run: 'clearCal', tone: 'ghost' },
          ],
        },
      ],
    },
    {
      id: 'balance', type: 'group', label: 'Electronic balance — the bob’s mass',
      children: [
        {
          id: 'pan', type: 'select', label: 'On the pan', get: (s) => s.pan ?? 'none', set: 'setPan',
          options: [{ value: 'none', label: 'Nothing' }, ...BOBS_ON_SHELF.map((id) => ({ value: id, label: ALL_BOBS[id].label }))],
          note: (s) => (s.pan ? 'The bob on the thread cannot be on the pan: hang another first.' : 'Tare with the pan empty, then put a bob on and wait for the stability mark.'),
        },
        {
          id: 'balance-actions', type: 'actions', items: [
            { id: 'tare', label: 'Tare', run: 'tareBalance', tone: 'ghost', title: 'Takes what is on the pan, and the balance’s own offset, off the display' },
            { id: 'record-mass', label: 'Record the mass', run: 'recordMass', tone: 'primary', title: 'Writes down the figure on the display' },
            { id: 'clear-masses', label: 'Clear these', run: 'clearMasses', tone: 'ghost' },
          ],
        },
      ],
    },
    {
      id: 'notebook-actions', type: 'actions', items: [
        { id: 'record', label: 'Record this run', run: 'recordRun', tone: 'primary', title: 'Writes the length, the time and your count in the table' },
        { id: 'drop', label: 'Drop last row', run: 'dropRow', tone: 'ghost' },
        { id: 'reveal', label: 'Compare with the bench', run: 'reveal', tone: 'warn', title: 'Shows what the pendulum really was, once you have your result' },
        { id: 'reset', label: 'New bench', run: 'reset', tone: 'ghost', title: 'Puts the stand and the bobs back as they were; your notebook stays' },
      ],
    },
  ],

  instruments: [
    { id: 'watch', type: 'custom', Component: WatchPanel },
    { id: 'rule-window', type: 'custom', Component: RuleWindow },
    { id: 'trace', type: 'custom', Component: TraceView },
    { id: 'cal-window', type: 'custom', Component: CalliperWindow },
    { id: 'balance-panel', type: 'custom', Component: BalancePanel },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-bob', label: 'Bob', value: (s) => `${ALL_BOBS[s.bobId].label} · ${STANDS[s.standId].id} stand · ${MEDIA[s.mediumId].id} air` },
        { id: 'r-noted', label: 'Length noted', value: (s) => lengthNote(s), hint: 'The rule reading to the top of the bob, and the radius from your callipers added' },
        { id: 'r-pull', label: 'Bob drawn aside', value: (s) => `${(s.pull * 100).toFixed(1)} cm` },
        { id: 'r-state', label: 'The bob is', value: (s) => ({ still: 'hanging still', held: 'held in the hand', swinging: 'swinging' })[s.swing] },
        { id: 'r-clock', label: 'Bench clock', value: (s) => `${s.t.toFixed(1)} s${s.speed === 1 ? '' : s.speed === 0 ? ' · paused' : ` · ×${s.speed}`}` },
        { id: 'r-g', label: 'Rows in the notebook', value: (s) => `${s.rows.length}` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'tg', type: 'plot', title: `T against m, each period less the mean (the grey lines are the error of the watch: ${REACTION} s ÷ the swings)`, series: (s) => s.analysis.series, xLabel: 'm / g', yLabel: 'T less mean T / ms', height: 190 },
    { id: 'cal-book', type: 'custom', Component: CalBook },
    { id: 'mass-book', type: 'custom', Component: MassBook },
  ],

  table: {
    columns: [['n', '#'], ['bob', 'Bob'], ['m', 'm / g'], ['d', 'd / mm'], ['ell', 'ℓ / cm'], ['L', 'L / cm'], ['N', 'N'], ['t', 't / s'], ['T', 'T / s'], ['T1', 'T at mean L / s'], ['ang', 'angle / °'], ['note', 'Notes']],
    select: (s) => s.analysis.table, clear: 'clearRows',
    csv: 'XI-PHY-A08-pendulum-mass.csv',
    empty: 'Weigh a bob on the balance (tare first) and measure its diameter with the callipers. Hang it, set the effective length to 100 cm against the rule, draw it a few degrees aside, let it go, start the watch as it passes the middle, count to twenty, stop, and record. Change the bob without changing the length, and repeat for four or more.',
  },
};
