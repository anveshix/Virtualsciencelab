/** The interface for XII-PHY-ACT-A6, as data: six boards, the bench with the board's leads on it, the two meters, the notebook, the diagnosis, and the bench test of a mended board. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { CFG, DEFS, FAULTS, labelOf } from './engine/faults.js';
import { useFaults, BENCH } from './engine/useFaults.js';
import { FaultBench } from './three/FaultBench.jsx';

const AmDial = makeDial(useFaults, DEFS, 'am');
const VmDial = makeDial(useFaults, DEFS, 'vm');
const LeadList = makeLeadList(useFaults, DEFS);
const SPEEDS = [0, 1, 4, 10, 30];
const AM = DEFS[3]; const VM = DEFS[4];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, `${t.label.split(' — ')[0]} ${t.value.split('.')[1].replace('-', '−')}`]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const BOARD_OPTIONS = [1, 2, 3, 4, 5, 6].map((k) => ({ value: k, label: `${k}` }));

/* ── The six boards ──────────────────────────────────────────────────────────────────────────── */
function Boards() {
  const a = useFaults((s) => s.analysis); const here = useFaults((s) => s.board);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="boards">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The six boards</div>
      <ul className="space-y-0.5 text-[12px]">
        {a.boards.map((b) => {
          const said = b.rec?.attempts.length ? `${labelOf(b.said)} — ${b.rec.right ? '✓' : '✗'}${b.rec.attempts.length > 1 ? ` (${b.rec.attempts.length} tries)` : ''}` : (b.rows ? `${b.rows} reading${b.rows === 1 ? '' : 's'}, not diagnosed` : 'not looked at');
          return (
            <li key={b.k} className={`flex justify-between gap-2 rounded-md px-2 py-0.5 ${b.k === here ? 'bg-sky-400/10 text-sky-100' : 'text-slate-300'}`}>
              <span>Board {b.k}{b.k === here ? ' · on the bench' : ''}</span>
              <span className={b.rec?.attempts.length ? (b.rec.right ? 'text-emerald-200' : 'text-amber-200') : 'text-slate-500'}>{said}{b.rec?.mended ? ' · mended' : ''}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ── The bench test of a board, shown once a diagnosis has been written down ─────────────────────── */
function BenchTest() {
  const test = useFaults((s) => s.test); const told = useFaults((s) => (s.records[s.board]?.attempts.length ? 1 : 0)); const phase = useFaults((s) => s.phase);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="bench-test">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Bench test of this board</div>
      {!told ? <div className="text-[12px] text-slate-400">Written down what is wrong with this board? Then change the leads to put it right, and this tests it the way a technician would. Repairing before you have decided teaches nothing: the sheet asks for the diagnosis first.</div>
        : !test ? <div className="text-[12px] text-slate-400">Nothing has been changed yet: the board is as it was found.</div> : (
          <>
            <ul className="space-y-0.5 text-[12px]">{test.checks.map((c) => <li key={c.id} className={c.ok ? 'text-emerald-200' : 'text-amber-200'}>{c.ok ? '✓' : '✗'} {c.said}</li>)}</ul>
            <div className={`mt-1 text-[12px] font-semibold ${phase === 'working' ? 'text-emerald-300' : 'text-amber-300'}`} data-probe="board-phase">{phase === 'working' ? 'This board behaves like the circuit of the sheet.' : 'Not yet: the board still fails a test.'}</div>
          </>
        )}
    </div>
  );
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────── */
function Results() {
  const a = useFaults((s) => s.analysis); const revealed = useFaults((s) => s.revealed); const deal = useFaults((s) => s.deal);
  const truth = useMemo(() => (revealed ? useFaults.getState().truth() : null), [revealed, deal]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
        <li>Boards looked at: <span className="font-mono" data-probe="res-examined">{a.examined}</span> · diagnosed: <span className="font-mono" data-probe="res-diagnosed">{a.diagnosed}</span> · right: <span className="font-mono" data-probe="res-correct">{a.correct}</span> · first time: <span className="font-mono">{a.firstTry}</span></li>
        <li>Diagnostic accuracy: <span className="font-mono text-sky-200" data-probe="res-accuracy">{Number.isFinite(a.accuracy) ? `${Math.round(a.accuracy * 100)} %` : '—'}</span> · boards put right: <span className="font-mono" data-probe="res-mended">{a.mended}</span></li>
      </ul>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">What the boards really had</div>
          <ul className="space-y-0.5">{truth.map((b) => <li key={b.k}>Board {b.k}: {b.label}{b.lead ? ` — the break was in the lead from ${b.lead}` : ''}</li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}

const faultOptions = [{ value: '', label: '— not decided yet —' }, ...FAULTS.map((f) => ({ value: f.id, label: f.label }))];

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useFaults,
  Scene: FaultBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,113,133,0.05)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const mine = s.analysis.boards[s.board - 1]; const told = Boolean(s.records[s.board]?.attempts.length);
    if (told && s.phase === 'working') return { key: 'working', tone: 'ok', title: `Board ${s.board} now behaves like the circuit of the sheet`, detail: 'The bench test passes. Go on to another board: at least three, since one right answer could be a guess.' };
    if (told && !s.records[s.board].attempts.at(-1).right) return { key: 'again', tone: 'warn', title: `Board ${s.board}: that was not its fault`, detail: 'Go back to your notebook: which reading have you not taken — the slider at its other end, the plug out? Then write down another diagnosis.' };
    if (told) return { key: 'mend', tone: 'info', title: `Board ${s.board}: diagnosed`, detail: 'Now put the board right by changing its leads. The bench test beside it says what still fails.' };
    if (!mine.rows) return { key: 'look', tone: 'info', title: `Board ${s.board}, as it was found`, detail: 'Something is wrong with it. Read both meters, move the slider from end to end, open the key — and write down what each needle did. Decide from that, before you touch a lead.' };
    return { key: 'decide', tone: 'info', title: 'What is wrong with it?', detail: 'Choose from the list what the symptoms point to and write it down. Not sure? Look for the test you have not made: the slider, the key.' };
  },

  controls: [
    { id: 'board', type: 'segmented', label: 'Board on the bench', get: (s) => s.board, set: 'loadBoard', options: BOARD_OPTIONS, note: () => 'Each board is wired wrongly in its own way, with the plug in and the slider half way. Putting another on the bench gives it back as it was found.' },
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    {
      id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % from end A`,
      note: () => 'Move it from one end to the other and watch whether the readings change. A short circuit has a price: the ammeter burns well below the end of the winding.',
    },
    { id: 'am-range', type: 'segmented', label: 'Ammeter range', get: (s) => s.p.am.range, set: 'setAmRange', options: AM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })) },
    { id: 'vm-range', type: 'segmented', label: 'Voltmeter range', get: (s) => s.p.vm.range, set: 'setVmRange', options: VM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })) },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }] },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })) },
    { id: 'diagnosis', type: 'select', label: 'What is wrong with this board?', get: (s) => s.diagnosis, set: 'setDiagnosis', observable: false, options: faultOptions, note: () => 'Decide from the symptoms, then write it down. Wrong answers are told what in your notebook does not fit — never the fault.' },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-meters', label: 'Write down both readings', run: 'readMeters', tone: 'good', title: 'Reads both needles now, with the plug and the slider as they are' },
        { id: 'diagnose', label: 'Write down my diagnosis', run: 'diagnose', tone: 'primary', title: 'Answers for the board that is on the bench' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost' },
        { id: 'restart', label: 'Put this board back as found', run: 'restart', tone: 'ghost', title: 'Every lead as it was, the plug in, the slider half way; your notebook stays' },
        { id: 'reshuffle', label: 'Deal the boards again', run: 'reshuffle', tone: 'ghost', title: 'A different fault on each board, and an empty notebook' },
        { id: 'reveal', label: 'Show what the boards had', run: 'reveal', tone: 'ghost', title: 'After your diagnoses' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'dial-am', type: 'custom', Component: AmDial },
    { id: 'dial-vm', type: 'custom', Component: VmDial },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-board', label: 'Board', value: (s) => `${s.board} of 6` },
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-slider', label: 'Rheostat slider', value: (s) => `${Math.round(s.p.rh.x * 100)} % from end A` },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${AM.ranges[s.p.am.range].fs} A · voltmeter 0–${VM.ranges[s.p.vm.range].fs} V` },
        { id: 'r-leads', label: 'Leads on the board', value: (s) => `${s.leads.length}${s.edits ? ` · changed ${s.edits} time${s.edits === 1 ? '' : 's'}` : ' · as found'}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'boards', type: 'custom', Component: Boards },
    { id: 'bench-test', type: 'custom', Component: BenchTest },
    { id: 'results', type: 'custom', Component: Results },
  ],

  table: {
    columns: [['n', '#'], ['board', 'Board'], ['plug', 'Plug'], ['slider', 'Slider'], ['fsA', 'A range / A'], ['ia', 'Ammeter / div'], ['I', 'I / A'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['V', 'V / V'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-ACT-A6-faults.csv',
    empty: 'Look at the board on the bench. With the plug in, write down both readings. Move the slider and write them down again; take the plug out and write them down once more. Then decide what is wrong, before you touch a lead.',
  },
};

export default spec;
