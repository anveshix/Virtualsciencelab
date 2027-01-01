/** The interface for XII-PHY-ACT-A5, as data: the circuit of the sheet, the bench, the wiring, the jockey and its scale, the two meters, the notebook of l and V and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeBridgePanels } from '../../../../shared/bridge/BridgePanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { CFG, DEFS, WIRES, PW, AM, VM, voltmeterEnds } from './engine/potential.js';
import { usePotential, BENCH } from './engine/usePotential.js';
import { PotBench } from './three/PotBench.jsx';

const AmDial = makeDial(usePotential, DEFS, 'am');
const VmDial = makeDial(usePotential, DEFS, 'vm');
const LeadList = makeLeadList(usePotential, DEFS);
const { ScaleWindow } = makeBridgePanels(usePotential, { part: 'pw', def: PW });
const SPEEDS = [0, 1, 4, 10, 30];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const rheoWord = (x) => (x > 0.97 ? 'the whole winding' : x < 0.03 ? 'almost none of it' : `${Math.round(x * 100)} % of the winding`);
const sci = (x) => { const e = Math.floor(Math.log10(x)); return `${(x / 10 ** e).toFixed(2)}×10${String(e).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])}`; };

/* ── The circuit of the sheet, as a diagram ──────────────────────────────────────────────────── */
function Diagram() {
  const L = '#cbd5e1'; const W = 1.6;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 560 250" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Circuit diagram: battery, key, rheostat and ammeter in series with the whole potentiometer wire AB; a voltmeter between the end terminal A and the jockey" data-probe="diagram">
        <g stroke={L} strokeWidth={W} fill="none">
          <path d="M40 50 H100 M150 50 H190 M290 50 H334 M366 50 H410 V130 M520 130 V212 H40 V120 M40 100 V50" />
          <path d="M410 82 H449 M481 82 H490 V112" />
          <line x1={28} x2={52} y1={100} y2={100} strokeWidth={2.4} /><line x1={34} x2={46} y1={116} y2={116} strokeWidth={4} />
          <circle cx={100} cy={50} r={3} fill={L} /><circle cx={150} cy={50} r={3} fill={L} /><line x1={100} y1={50} x2={146} y2={34} />
          <rect x={190} y={38} width={100} height={24} /><path d="M215 8 L232 32 M226 24 L232 32 L222 31" strokeWidth={1.3} /><path d="M232 32 V38" />
          <circle cx={350} cy={50} r={16} /><circle cx={465} cy={82} r={16} />
          <rect x={410} y={118} width={110} height={24} />
          <path d="M490 118 L484 104 H496 Z" fill={L} />
          <circle cx={410} cy={82} r={3} fill={L} /><circle cx={410} cy={130} r={3.5} fill={L} /><circle cx={520} cy={130} r={3.5} fill={L} />
        </g>
        <g fill={L} fontSize={14} textAnchor="middle">
          <text x={350} y={55}>A</text><text x={465} y={87}>V</text>
          <text x={60} y={96}>+</text><text x={60} y={128}>−</text>
          <text x={125} y={80}>key K</text><text x={240} y={84}>rheostat</text><text x={350} y={82}>ammeter</text>
          <text x={394} y={146}>A</text><text x={536} y={146}>B</text><text x={465} y={160}>wire AB, 100 cm</text><text x={532} y={100}>jockey J</text><text x={465} y={62}>voltmeter</text><text x={95} y={232}>battery</text>
        </g>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">The ammeter is only there to show that the current stays steady. The voltmeter’s red terminal goes to the end at the higher potential.</div>
    </div>
  );
}

function Zeros() {
  const z = usePotential((s) => s.zeroRows);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Zero of the voltmeter (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `V${r.range + 1} ${r.div.toFixed(2)}${r.current ? '*' : ''}`).join(' · ') : 'none noted'}</div>
    </div>
  );
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────── */
function Results() {
  const a = usePotential((s) => s.analysis); const revealed = usePotential((s) => s.revealed); const key = usePotential((s) => `${s.rows.length}|${s.p.pw.which}|${s.p.vm.range}`);
  const truth = useMemo(() => (revealed ? usePotential.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = usePotential((s) => s.rows);
  const m = a.main; const pc = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
  const meanTruth = (which, f) => { const r = rows.filter((x) => x.ok && x.wire === which); return r.length ? r.reduce((t, x) => t + x.truth[f], 0) / r.length : NaN; };
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
        <li>Potential gradient k (slope of V against l){m ? ` on the ${m.label} wire` : ''}: <span className="font-mono text-sky-200" data-probe="res-k">{m && Number.isFinite(m.k) ? `${m.k.toFixed(3)} ± ${Number.isFinite(m.dk) ? m.dk.toFixed(3) : '—'} V/m` : '—'}</span></li>
        <li>The line cuts the V axis at: <span className="font-mono" data-probe="res-c">{m && Number.isFinite(m.c) ? `${(m.c * 1000).toFixed(0)} ± ${Number.isFinite(m.dc) ? (m.dc * 1000).toFixed(0) : '—'} mV` : '—'}</span> · r² = <span className="font-mono" data-probe="res-r2">{m && Number.isFinite(m.r2) ? m.r2.toFixed(4) : '—'}</span></li>
        <li>Readings used: <span className="font-mono" data-probe="res-used">{a.used}</span> of {a.n}{m ? <span className="text-slate-400"> · over {m.span.toFixed(0)} cm of the wire</span> : null}</li>
        {m && Number.isFinite(m.kPerI) ? <li>k / I = <span className="font-mono text-sky-200" data-probe="res-kpi">{m.kPerI.toFixed(2)} Ω/m</span> <span className="text-slate-400">(I = {m.I.toFixed(2)} A from the ammeter) · ρ/A from the tables and the spool’s label: {m.kTable.toFixed(2)} Ω/m</span></li> : null}
      </ul>
      {a.byWire.length > 1 ? (
        <div className="mt-2 text-[12px] text-slate-200" data-probe="res-wires">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Wire against wire</div>
          {a.byWire.map((g) => <div key={g.which}>{g.label}: {Number.isFinite(g.k) ? `k = ${g.k.toFixed(3)} V/m` : 'one reading'}{Number.isFinite(g.kPerI) ? ` · k/I = ${g.kPerI.toFixed(2)} Ω/m` : ''}</div>)}
        </div>
      ) : null}
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          {a.byWire.map((g) => { const kt = meanTruth(g.which, 'k'); return <div key={g.which}>{g.label}: the gradient was {kt.toFixed(3)} V/m{Number.isFinite(g.k) ? ` → you found ${g.k.toFixed(3)} (${pc(g.k, kt)})` : ''}.</div>; })}
          <div>This wire was {truth.wire.rho.toExponential(2)} Ω·m and {(truth.wire.d * 1000).toFixed(3)} mm thick ({truth.ohmPerM.toFixed(3)} Ω per metre); the tables give {truth.wire.rhoTable.toExponential(1)} and the spool says {(truth.wire.dMarked * 1000).toFixed(2)} mm.</div>
          <div>The end clamp at A has {truth.endA} Ω in it: with the {Number.isFinite(meanTruth(a.main?.which, 'I')) ? meanTruth(a.main.which, 'I').toFixed(2) : '—'} A in your readings that is {Number.isFinite(meanTruth(a.main?.which, 'I')) ? (meanTruth(a.main.which, 'I') * truth.endA * 1000).toFixed(0) : '—'} mV added to every reading — the intercept of the line. The board’s scale reads {truth.scaleZero} cm high, which moves the line by only {((truth.scaleZero / 100) * (a.main?.k ?? 0) * 1000).toFixed(1)} mV.</div>
          <div>Voltmeter on this range: zero {truth.zeroV.toFixed(2)} div, scale factor {truth.gainV.toFixed(3)}, {(truth.Rv / 1000).toFixed(1)} kΩ — it takes a little current from the wire. The battery was {truth.E} V with {truth.r} Ω inside. The jockey scraped this wire {truth.scars} time{truth.scars === 1 ? '' : 's'}.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: usePotential,
  Scene: PotBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,191,36,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-6; const v = s.p.vm; const ps = s.p.pw;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Battery, key, rheostat and the whole length of the wire in one loop (the ammeter is there to show that the current is steady); the voltmeter between the end terminal and the jockey. Click a binding post on the bench, then another — and keep the plug out while you work.' };
    if (!s.p.key.closed) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Check the leads against the diagram, the rheostat at its largest resistance and the voltmeter on its largest range; note the voltmeter’s zero. Then put the plug in.' };
    if (!live) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The loop is broken somewhere: a lead is missing or on the wrong post. Plug out, and follow the loop round from the red terminal of the battery.' };
    const e = voltmeterEnds(s.leads);
    if (!e) return { key: 'vm-place', tone: 'warn', title: 'The voltmeter is not between an end terminal of the wire and the jockey', detail: 'The sheet asks for the p.d. across the length tapped off: one lead on the end terminal, the other on the jockey post.' };
    if (v.theta <= -0.4) return { key: 'vm-back', tone: 'warn', title: 'The voltmeter needle is pressing the left-hand stop', detail: 'Its red terminal is on the lower-potential side, or the jockey is not touching. Plug out, and look at which way the current runs through the wire.' };
    if (!ps.down) return { key: 'jockey-up', tone: 'info', title: 'Current flows; the jockey is lifted', detail: 'The voltmeter reads nothing with the jockey off the wire. Move it to the length you want with it lifted, then press it for an instant.' };
    if (v.theta >= 0.96 * VM.ranges[v.range].div) return { key: 'off-scale', tone: 'warn', title: 'The voltmeter needle is against the far stop', detail: 'More than that range holds: a needle slammed there is bent. Plug out; a larger range, or less current.' };
    return { key: 'pressed', tone: 'ok', title: 'The jockey is pressed', detail: 'Wait until the needle stops, read it from straight on and the jockey’s place on the scale, record both — then lift the jockey and take the plug out until the next reading.' };
  },

  controls: [
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }], note: () => 'The sheet keeps the plug out except while a reading is taken: the wire warms with the current, and the battery runs down.' },
    {
      id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % from end A`,
      note: () => 'Set it once and leave it: the current must stay steady. Between end A and the slider is the part of the 30 Ω winding in the circuit if you wire A and the slider rod. Rated 1.5 A.',
    },
    {
      id: 'wire', type: 'select', label: 'Wire on the board', get: (s) => s.p.pw.which, set: 'setWire', options: Object.values(WIRES).map((w) => ({ value: w.id, label: w.label })),
      note: (s) => { const w = WIRES[s.p.pw.which]; return `Spool label: ${(w.dMarked * 1000).toFixed(2)} mm. Resistivity from the tables: ${sci(w.rhoTable)} Ω·m. Rated ${w.rating} A. A new wire is cold and unscored.`; },
    },
    { id: 'am-range', type: 'segmented', label: 'Ammeter range', get: (s) => s.p.am.range, set: 'setAmRange', options: AM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), note: (s) => `${AM.ranges[s.p.am.range].div} divisions of ${(AM.ranges[s.p.am.range].fs / AM.ranges[s.p.am.range].div).toFixed(3)} A; it has ${AM.ranges[s.p.am.range].r} Ω of its own.` },
    { id: 'vm-range', type: 'segmented', label: 'Voltmeter range', get: (s) => s.p.vm.range, set: 'setVmRange', options: VM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })), note: (s) => `${VM.ranges[s.p.vm.range].div} divisions of ${(VM.ranges[s.p.vm.range].fs / VM.ranges[s.p.vm.range].div).toFixed(2)} V; ${VM.rPerV} Ω for every volt of its range.` },
    {
      id: 'jockey-group', type: 'group', label: 'Jockey',
      children: [
        { id: 'jockey', type: 'slider', min: 0, max: 100, step: 0.5, get: (s) => Math.round(s.p.pw.x * 200) / 2, set: 'setJockey', label: () => 'Jockey carriage', accent: 'bg-gradient-to-r from-slate-700 to-emerald-400', note: () => 'Read the place on the scale in the lens, not off this slider. Move it with the jockey lifted.' },
        { id: 'jockey-nudge', type: 'actions', items: [
          { id: 'nudge-l1', label: '◀ 1 cm', run: 'nudgeJockey', args: [-1], tone: 'ghost' }, { id: 'nudge-l01', label: '◀ 1 mm', run: 'nudgeJockey', args: [-0.1], tone: 'ghost' },
          { id: 'nudge-r01', label: '1 mm ▶', run: 'nudgeJockey', args: [0.1], tone: 'ghost' }, { id: 'nudge-r1', label: '1 cm ▶', run: 'nudgeJockey', args: [1], tone: 'ghost' },
        ] },
        { id: 'jockey-press', type: 'segmented', label: 'Jockey is', get: (s) => (s.p.pw.down ? 'down' : 'up'), set: 'pressJockey', options: [{ value: 'up', label: 'Lifted' }, { value: 'down', label: 'Pressed' }], note: () => 'Press it, do not drag it: dragged along the wire while pressed it scores the wire and makes it non-uniform for everyone after you.' },
      ],
    },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from straight on: from one side a needle seems to stand half a division away from where it is, and the jockey’s index slides over the scale.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed}× faster than the clock: needles settle sooner, a wire with current in it warms sooner, a battery runs down sooner.`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zero', label: 'Note the voltmeter’s zero', run: 'readZero', tone: 'ghost', title: 'With no p.d. across it (the jockey lifted, or the plug out): where does the needle stand?' },
        { id: 'read-v', label: 'Record l and V', run: 'readPotential', tone: 'good', title: 'Reads the jockey’s place on the scale and the voltmeter’s needle at this instant' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table: a slip of the pen, a reading you do not trust' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'dial-vm', type: 'custom', Component: VmDial },
    { id: 'dial-am', type: 'custom', Component: AmDial },
    { id: 'jockey-window', type: 'custom', Component: ScaleWindow },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-slider', label: 'Rheostat', value: (s) => `slider has ${rheoWord(s.p.rh.x)} on its A side`, hint: 'Which terminals you have wired decides what that means' },
        { id: 'r-wire', label: 'Wire on the board', value: (s) => WIRES[s.p.pw.which].label },
        { id: 'r-jockey', label: 'Jockey', value: (s) => (s.p.pw.down ? 'pressed on the wire' : 'lifted'), hint: 'Where it stands is read on the scale' },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${AM.ranges[s.p.am.range].fs} A · voltmeter 0–${VM.ranges[s.p.vm.range].fs} V` },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'vl', type: 'plot', title: 'V against l (zero of the voltmeter taken off)', series: (s) => s.analysis.series, xLabel: 'l / cm', yLabel: 'V / V', height: 170 },
    { id: 'zeros', type: 'custom', Component: Zeros },
  ],

  table: {
    columns: [['n', '#'], ['wireName', 'Wire'], ['pos', 'Jockey at / cm'], ['l', 'l / cm'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['V', 'V / V'], ['I', 'I / A'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-ACT-A5-potential-drop.csv',
    empty: 'Make the circuit with the plug out: loop of battery, key, rheostat, ammeter and the whole wire, the voltmeter between the end terminal and the jockey. Note the voltmeter’s zero, set the rheostat once, plug in, and press — never drag — the jockey at 10, 25, 40, 55, 70, 85 and 100 cm, recording l and V each time.',
  },
};

export default spec;
