/** The interface for XII-PHY-ACT-A4, as data: the diagram, the bench, the wiring, the two meters, the check against the diagram, the notebook and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { termShort } from '../../../../shared/circuit/parts.js';
import { CFG, DEFS, DIAGRAM, MARKED } from './engine/assembly.js';
import { useAssembly, BENCH } from './engine/useAssembly.js';
import { AssemblyBench } from './three/AssemblyBench.jsx';

const AmDial = makeDial(useAssembly, DEFS, 'am');
const VmDial = makeDial(useAssembly, DEFS, 'vm');
const LeadList = makeLeadList(useAssembly, DEFS);
const SPEEDS = [0, 1, 4, 10, 30];
const AM = DEFS[3]; const VM = DEFS[4];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const nameOf = (post) => { const dot = post.indexOf('.'); const d = DEFS.find((x) => x.id === post.slice(0, dot)); return d ? termShort(d, post.slice(dot + 1)) : post; };

/* ── The circuit of the sheet, as a diagram ──────────────────────────────────────────────────── */
function Diagram() {
  const L = '#cbd5e1'; const W = 1.6;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 560 250" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Circuit diagram: battery, key, rheostat, ammeter and resistor in series, voltmeter across the resistor" data-probe="diagram">
        <g stroke={L} strokeWidth={W} fill="none">
          <path d="M40 50 H100 M150 50 H190 M290 50 H334 M366 50 H410 M490 50 H520 V200 H40 V132 M40 100 V50" />
          <path d="M410 50 V120 H434 M490 50 V120 H466" />
          <line x1={28} x2={52} y1={100} y2={100} strokeWidth={2.4} /><line x1={34} x2={46} y1={116} y2={116} strokeWidth={4} />
          <circle cx={100} cy={50} r={3} fill={L} /><circle cx={150} cy={50} r={3} fill={L} /><line x1={100} y1={50} x2={146} y2={34} />
          <rect x={190} y={38} width={100} height={24} /><path d="M215 8 L232 32 M226 24 L232 32 L222 31" strokeWidth={1.3} /><path d="M232 32 V38" />
          <circle cx={350} cy={50} r={16} /><circle cx={450} cy={120} r={16} /><rect x={410} y={38} width={80} height={24} />
        </g>
        <g fill={L} fontSize={14} textAnchor="middle">
          <text x={350} y={55}>A</text><text x={450} y={125}>V</text>
          <text x={60} y={96}>+</text><text x={60} y={128}>−</text>
          <text x={125} y={80}>key K</text><text x={240} y={84}>rheostat</text><text x={350} y={82}>ammeter</text><text x={450} y={30}>resistor, 22 Ω</text><text x={450} y={152}>voltmeter</text><text x={95} y={225}>battery</text>
        </g>
      </svg>
    </div>
  );
}

/* ── The last check against the diagram ───────────────────────────────────────────────────────── */
function Check() {
  const c = useAssembly((s) => s.check);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="check">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Leads against the diagram</div>
      {!c ? <div className="text-[12px] text-slate-400">Not checked yet. With the plug out, compare every lead with the diagram.</div> : (
        <ul className="space-y-0.5 text-[12px]">
          {DIAGRAM.map(([a, b]) => { const miss = c.missing.some((m) => m[0] === a && m[1] === b); return <li key={`${a}${b}`} className={miss ? 'text-amber-200' : 'text-emerald-200'}>{miss ? '✗' : '✓'} {nameOf(a)} to {nameOf(b)}</li>; })}
          {c.extra.map(([a, b]) => <li key={`x${a}${b}`} className="text-rose-200">✗ not in the diagram: {nameOf(a)} to {nameOf(b)}</li>)}
        </ul>
      )}
    </div>
  );
}

function Zeros() {
  const z = useAssembly((s) => s.zeroRows);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Zeros of the meters (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.meter === 'am' ? 'A' : 'V'}${r.range + 1} ${r.div.toFixed(2)}${r.current ? '*' : ''}`).join(' · ') : 'none noted'}</div>
    </div>
  );
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────── */
function Results() {
  const a = useAssembly((s) => s.analysis); const revealed = useAssembly((s) => s.revealed); const key = useAssembly((s) => `${s.rows.length}|${s.p.vm.range}`);
  const truth = useMemo(() => (revealed ? useAssembly.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const pc = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
        <li>Resistance of the load {a.byFit ? '(slope of V against I)' : '(mean of V/I)'}: <span className="font-mono text-sky-200" data-probe="res-R">{Number.isFinite(a.R) ? `${a.R.toFixed(2)} ± ${Number.isFinite(a.dR) ? a.dR.toFixed(2) : '—'} Ω` : '—'}</span></li>
        <li>Marked on the resistor: <span className="font-mono">{MARKED} Ω ± 5 %</span>{Number.isFinite(a.vsMarked) ? <span className="text-slate-400"> · yours is {(a.vsMarked * 100).toFixed(1)} % from it</span> : null}</li>
        <li>Readings used: <span className="font-mono" data-probe="res-used">{a.used}</span> of {a.n}, at <span className="font-mono" data-probe="res-settings">{a.settings}</span> setting{a.settings === 1 ? '' : 's'} of the slider{Number.isFinite(a.intercept) ? <span className="text-slate-400"> · the line cuts the V axis at {(a.intercept * 1000).toFixed(0)} mV</span> : null}</li>
      </ul>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          <div>The resistor was {truth.R.toFixed(2)} Ω (marked {truth.marked}){Number.isFinite(a.R) ? ` → you found ${a.R.toFixed(2)} (${pc(a.R, truth.R)})` : ''}.</div>
          <div>A voltmeter on this range has {(truth.Rv / 1000).toFixed(1)} kΩ, so it takes a little of the current too: V/I of the resistor and the voltmeter together is {truth.loaded.toFixed(2)} Ω, {pc(truth.loaded, truth.R)} from the resistor alone.</div>
          <div>Zero errors: ammeter {truth.zeroA.toFixed(2)} div · voltmeter {truth.zeroV.toFixed(2)} div. Scale factors: ammeter {truth.gainA.toFixed(3)}, voltmeter {truth.gainV.toFixed(3)}. The battery was {truth.E} V with {truth.r} Ω inside.</div>
        </div>
      ) : null}
    </div>
  );
}

const rheoWord = (x) => (x > 0.97 ? 'the whole winding' : x < 0.03 ? 'almost none of it' : `${Math.round(x * 100)} % of the winding`);

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useAssembly,
  Scene: AssemblyBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,191,36,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-6; const a = s.p.am; const v = s.p.vm;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Join the parts as the diagram shows: battery, key, rheostat, ammeter and resistor in one loop, the voltmeter across the resistor. Click a binding post on the bench, then another — and keep the plug out while you work.' };
    if (!s.p.key.closed) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Check every lead against the diagram, the rheostat at its largest resistance and the larger meter ranges; note the zero of each meter. Then put the plug in.' };
    if (!live) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The loop is broken somewhere: a lead is missing or on the wrong post. Take the plug out and follow the loop round from the red terminal of the battery.' };
    if (a.theta <= -0.4) return { key: 'am-back', tone: 'warn', title: 'The ammeter needle is pressing the left-hand stop', detail: 'Current is entering it at the black terminal. Plug out, and change the two leads on the ammeter.' };
    if (v.theta <= -0.4) return { key: 'vm-back', tone: 'warn', title: 'The voltmeter needle is pressing the left-hand stop', detail: 'Its red terminal is on the lower-potential side. Plug out, and change the two leads on the voltmeter.' };
    if (a.theta >= 0.96 * AM.ranges[a.range].div || v.theta >= 0.96 * VM.ranges[v.range].div) return { key: 'off-scale', tone: 'warn', title: 'A needle is against the far stop', detail: 'More than that range holds: a needle slammed there is bent. Plug out; a larger range, or look again at how the meters are connected.' };
    return { key: 'live', tone: 'ok', title: 'Current is flowing', detail: 'Wait until both needles stop and read each from straight on. Then move the slider and read again — at least three settings.' };
  },

  controls: [
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    {
      id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % from end A`,
      note: () => 'Between end A and the slider is the part of the winding in the circuit if you wire A and the slider rod. 30 Ω, rated 1.5 A.',
    },
    { id: 'am-range', type: 'segmented', label: 'Ammeter range', get: (s) => s.p.am.range, set: 'setAmRange', options: AM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), note: (s) => `${AM.ranges[s.p.am.range].div} divisions of ${(AM.ranges[s.p.am.range].fs / AM.ranges[s.p.am.range].div).toFixed(3)} A; it has ${AM.ranges[s.p.am.range].r} Ω of its own.` },
    { id: 'vm-range', type: 'segmented', label: 'Voltmeter range', get: (s) => s.p.vm.range, set: 'setVmRange', options: VM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })), note: (s) => `${VM.ranges[s.p.vm.range].div} divisions of ${(VM.ranges[s.p.vm.range].fs / VM.ranges[s.p.vm.range].div).toFixed(2)} V; ${VM.rPerV} Ω for every volt of its range.` },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from straight on: from one side a needle seems to stand half a division away from where it is.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed}× faster than the clock: needles settle sooner, and a cell runs down sooner too.`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'check-diagram', label: 'Check the leads against the diagram', run: 'checkDiagram', tone: 'primary', title: 'Compares every lead on the bench with the joins of the diagram: what is still to be made and what is there that should not be' },
        { id: 'read-zeros', label: 'Note the zero of each meter', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does each needle stand with no current?' },
        { id: 'read-meters', label: 'Record I and V', run: 'readMeters', tone: 'good', title: 'Reads both needles at this instant' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table: a slip of the pen, a reading you do not trust' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'check', type: 'custom', Component: Check },
    { id: 'dial-am', type: 'custom', Component: AmDial },
    { id: 'dial-vm', type: 'custom', Component: VmDial },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-slider', label: 'Rheostat', value: (s) => `slider has ${rheoWord(s.p.rh.x)} on its A side`, hint: 'Which terminals you have wired decides what that means' },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${AM.ranges[s.p.am.range].fs} A · voltmeter 0–${VM.ranges[s.p.vm.range].fs} V` },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'iv', type: 'plot', title: 'V against I (corrected for the zeros you found)', series: (s) => s.analysis.series, xLabel: 'I / A', yLabel: 'V / V', height: 170 },
    { id: 'zeros', type: 'custom', Component: Zeros },
  ],

  table: {
    columns: [['n', '#'], ['slider', 'Slider'], ['fsA', 'A range / A'], ['ia', 'Ammeter / div'], ['I', 'I / A'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['V', 'V / V'], ['ratio', 'V/I / Ω'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-ACT-A4-assembly.csv',
    empty: 'Make the circuit with the plug out and check it against the diagram. Note the zero of each meter. Put the plug in with the rheostat at its largest resistance, wait for the needles, and record I and V; move the slider and do it again, at three settings at least.',
  },
};

export default spec;
