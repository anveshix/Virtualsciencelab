/** The interface for XII-PHY-A05, as data: the bench, the wiring, the working, the shunt board and the box, the standard meters, the notebook and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeGalvPanels } from '../../../../shared/galv/GalvPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { decMarked } from '../../../../shared/circuit/parts.js';
import { GALVS, CELLS, RB, DIVS } from '../../../../shared/galv/galvKit.js';
import { CFG, DEFS, SPOOLS, SPOOL_IDS, AM_RANGES, VM_RANGES, plan, convertedAs } from './engine/conversion.js';
import { useConversion, BENCH } from './engine/useConversion.js';
import { ConversionBench } from './three/ConversionBench.jsx';

const GalvoDial = makeDial(useConversion, DEFS, 'g');
const AmDial = makeDial(useConversion, DEFS, 'sa');
const VmDial = makeDial(useConversion, DEFS, 'sv');
const LeadList = makeLeadList(useConversion, DEFS);
const { BoxesPanel } = makeGalvPanels(useConversion, { boxes: [['rb', RB, 'High resistance box R (the series resistance of a voltmeter)', 0]] });
const SPEEDS = [0, 1, 4, 10, 30];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const SW = DEFS.find((d) => d.id === 'sw');
const rangeWord = (mode, v) => (mode === 'ammeter' ? (v < 0.01 ? `${v * 1000} mA` : `${v} A`) : `${v} V`);

/* ── The circuits to set up ───────────────────────────────────────────────────────────────────────── */
const Dot = ({ x, y }) => <circle cx={x} cy={y} r={3} fill="#cbd5e1" />;
function Diagram() {
  const mode = useConversion((s) => s.mode); const L = '#cbd5e1';
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The test circuit — {mode === 'ammeter' ? 'the converted ammeter in series with the standard one' : 'the converted voltmeter in parallel with the standard one'}</div>
      {mode === 'ammeter' ? (
        <svg viewBox="0 0 560 190" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Cell, key K1, protective resistor and rheostat in series with the standard ammeter; then the galvanometer with the shunt board in parallel across it">
          <g stroke={L} strokeWidth={1.6} fill="none" strokeLinecap="round">
            <path d="M40 40 H88 M112 40 H150 M200 40 H236 M330 40 H374 M406 40 H520" /><path d="M88 40 L110 24" />
            <rect x={150} y={30} width={50} height={20} /><rect x={236} y={30} width={94} height={20} /><path d="M283 12 V30 M277 21 L283 30 L289 21" /><circle cx={390} cy={40} r={16} />
            <path d="M450 40 V92 M450 128 V150 M520 40 V92 M520 128 V150" /><circle cx={450} cy={110} r={18} /><rect x={506} y={92} width={28} height={36} />
            <path d="M40 40 V98 M40 108 V150 H520" /><path d="M26 98 H54" strokeWidth={2.4} /><path d="M32 108 H48" strokeWidth={4} />
          </g>
          <Dot x={88} y={40} /><Dot x={112} y={40} /><Dot x={450} y={40} /><Dot x={450} y={150} />
          <g fill={L} fontSize={12.5} textAnchor="middle"><text x={100} y={64}>K1</text><text x={175} y={64}>2 Ω</text><text x={283} y={64}>rheostat A–C</text><text x={390} y={45}>A</text><text x={390} y={72}>standard</text><text x={450} y={115}>G</text><text x={520} y={114}>S</text><text x={485} y={172}>shunt board across G</text><text x={22} y={134}>cell</text></g>
        </svg>
      ) : (
        <svg viewBox="0 0 560 210" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Cell and key K1 across the whole rheostat, used as a potential divider; the standard voltmeter and the galvanometer with the box R in series, both across the slider and the end B">
          <g stroke={L} strokeWidth={1.6} fill="none" strokeLinecap="round">
            <path d="M40 40 H88 M112 40 H150 M300 40 H330 V180 H40 V128 M40 118 V40" /><path d="M88 40 L110 24" /><path d="M26 118 H54" strokeWidth={2.4} /><path d="M32 128 H48" strokeWidth={4} />
            <rect x={150} y={30} width={150} height={20} /><path d="M250 100 V52 M244 62 L250 52 L256 62" /><path d="M250 100 H470" />
            <path d="M390 100 V124 M390 156 V180" /><circle cx={390} cy={140} r={16} />
            <path d="M470 100 V112 M470 132 V144 M470 172 V180" /><rect x={456} y={112} width={28} height={20} /><circle cx={470} cy={158} r={14} /><path d="M330 180 H470" />
          </g>
          <Dot x={88} y={40} /><Dot x={112} y={40} /><Dot x={250} y={100} /><Dot x={390} y={100} />
          <g fill={L} fontSize={12.5} textAnchor="middle"><text x={100} y={64}>K1</text><text x={225} y={22}>rheostat A — B</text><text x={262} y={90} textAnchor="start">C</text><text x={390} y={145}>V</text><text x={420} y={196} textAnchor="start">standard</text><text x={470} y={126}>R</text><text x={470} y={162}>G</text><text x={22} y={146}>cell</text></g>
        </svg>
      )}
      <div className="mt-1 text-[11px] text-slate-400">{mode === 'ammeter' ? 'Put the shunt board across the two terminals of the galvanometer before the plug goes in. The rheostat’s whole winding, from the end A to the slider, is in series with everything else.' : 'The rheostat is a potential divider: both its ends across the cell, and the standard voltmeter and the galvanometer with its box across the slider and the end B. Begin with the slider at the end B, which gives no voltage.'}</div>
    </div>
  );
}

/* ── The sheet's arithmetic, from the student's own G and k ─────────────────────────────────────── */
const g3 = (x) => (Number.isFinite(x) ? Number(x.toPrecision(3)).toString() : '—');
function Working() {
  const mode = useConversion((s) => s.mode); const target = useConversion((s) => s.target); const G = useConversion((s) => s.gIn); const k = useConversion((s) => s.kIn); const which = useConversion((s) => s.p.sw.which);
  const p = plan({ mode, target, G, kuA: k }); const perM = SPOOLS[which].perM;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="working">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The working, from the G and k that you give it</div>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-slate-200">
        <div>Current for full scale, Ig = n k</div><div className="font-mono text-sky-200" data-probe="w-Ig">{(p.Ig * 1e3).toFixed(3)} mA</div>
        <div>{mode === 'ammeter' ? 'Range asked for, I' : 'Range asked for, V'}</div><div className="font-mono" data-probe="w-target">{rangeWord(mode, target)}</div>
        <div>{mode === 'ammeter' ? 'Shunt S = Ig G / (I − Ig)' : 'Series resistance R = V/Ig − G'}</div><div className={`font-mono ${p.ok ? 'text-sky-200' : 'text-rose-300'}`} data-probe="w-need">{mode === 'ammeter' ? `${g3(p.need)} Ω` : `${g3(p.need)} Ω`}</div>
        <div>The finished meter’s own resistance</div><div className="font-mono" data-probe="w-meter">{p.ok ? `${g3(p.Rmeter)} Ω` : '—'}</div>
        {mode === 'ammeter' && p.ok ? <><div className="text-slate-400">That much of the spool, at its label ({perM.toFixed(3)} Ω/m)</div><div className="font-mono text-slate-300" data-probe="w-length">{g3((p.need / perM) * 100)} cm</div></> : null}
      </div>
      {!p.ok ? <div className="mt-2 text-[12px] text-rose-200" data-probe="w-impossible">{mode === 'ammeter' ? `A range of ${rangeWord(mode, target)} is less than the ${(p.Ig * 1e3).toFixed(2)} mA that the galvanometer takes for itself at full scale: the formula gives a negative shunt, and nothing in parallel can make it read more.` : `A range of ${rangeWord(mode, target)} is less than the ${(p.Ig * 1e3 * G).toFixed(1)} mV that the coil alone gives at full scale: the formula gives a negative resistance, and nothing in series can make it read less.`}</div> : null}
      <div className="mt-1 text-[11px] text-slate-400">G and k are the numbers on the two sliders, which start where a careful half-deflection run leaves them: set them to the ones you found.</div>
    </div>
  );
}

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const f = (x, dp = 2) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
const pc = (x) => (Number.isFinite(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)} %` : '—');
const cell = 'px-2 py-0.5 font-mono';
const off = (found, actual) => `${found >= actual ? '+' : '−'}${(Math.abs((found - actual) / actual) * 100).toFixed(1)} %`;

function Results() {
  const a = useConversion((s) => s.analysis); const revealed = useConversion((s) => s.revealed); const mode = useConversion((s) => s.mode); const target = useConversion((s) => s.target);
  const gIn = useConversion((s) => s.gIn); const kIn = useConversion((s) => s.kIn);
  const key = useConversion((s) => `${s.rows.length}|${s.galv}|${s.cellK}|${s.p.sw.cm}|${s.p.sw.which}`);
  const truth = useMemo(() => (revealed ? useConversion.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = a.best;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to — {mode === 'ammeter' ? 'ammeter' : 'voltmeter'} of range {rangeWord(mode, target)}</div>
      {a.groups.length ? (
        <table className="mt-1 w-full text-left text-[11.5px] text-slate-200" data-probe="res-groups">
          <thead className="text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-2 py-0.5 font-medium">Set-up</th><th className="px-2 py-0.5 font-medium">Points</th><th className="px-2 py-0.5 font-medium">Converted ÷ standard</th><th className="px-2 py-0.5 font-medium">Worst point, of the range</th></tr></thead>
          <tbody>{a.groups.map((g) => <tr key={g.setup} className={g === best ? '' : 'text-slate-500'}><td className="px-2 py-0.5">{g.label}</td><td className={cell}>{g.rows.length}</td><td className={cell}>{f(g.slope, 3)} ({pc(g.pct)})</td><td className={cell}>{f(g.maxDevPct, 1)} %</td></tr>)}</tbody>
        </table>
      ) : <div className="mt-1 text-[12px] text-slate-400">Make the meter, put it in the test circuit beside the standard one, and record pairs of readings along the range.</div>}
      {best ? <div className="mt-1 text-[12px] text-slate-200" data-probe="res-best">Latest set-up: the converted {mode} reads <span className="font-mono text-sky-200">{f(best.slope, 3)}</span> times the standard ({pc(best.pct)}), the worst point {f(best.maxDevPct, 1)} % of the range.</div> : null}
      <div className="mt-1 text-[11px] text-slate-400">Each reading is the galvanometer’s divisions, less its rest, × {rangeWord(mode, target)} / {DIVS}, against the standard meter less its zero. The line goes through the origin.</div>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((x) => <li key={x}>{x}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was ({truth.which})</div>
          <div>G was {truth.G.toFixed(2)} Ω (you gave {gIn.toFixed(1)}, {off(gIn, truth.G)}); k was {(truth.k * 1e6).toFixed(2)} µA a division (you gave {kIn.toFixed(1)}, {off(kIn, truth.k * 1e6)}), so Ig was {(truth.Ig * 1e3).toFixed(3)} mA.</div>
          {mode === 'ammeter' ? (
            <div>The shunt that the real galvanometer needs for {rangeWord(mode, target)}: {truth.shuntNeed(target).toFixed(4)} Ω. The branch on the board was {truth.shuntNow.toFixed(4)} Ω: {truth.shuntWire.toFixed(4)} Ω of wire ({(truth.perMTrue).toFixed(4)} Ω/m, the label says {truth.perMLabel.toFixed(3)}), and {truth.branchExtra.toFixed(4)} Ω of clamps, strips and leads that no formula knows about — {off(truth.shuntNow, truth.shuntNeed(target))} against what it needed.</div>
          ) : (
            <div>The series resistance that the real galvanometer needs for {rangeWord(mode, target)}: {truth.seriesNeed(target).toFixed(1)} Ω. The box said {truth.boxMarked} Ω and was really {truth.boxNow.toFixed(2)} Ω.</div>
          )}
          <div>The standard meters were not perfect either: zero errors {truth.zeroA.toFixed(2)} and {truth.zeroV.toFixed(2)} divisions, scales {((truth.gainA - 1) * 100).toFixed(1)} % and {((truth.gainV - 1) * 100).toFixed(1)} % off. Nothing you compare with is exact.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useConversion,
  Scene: ConversionBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(190,242,100,0.05)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-7; const g = s.p.g; const as = convertedAs(s.leads);
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Work out what the conversion asks for, make it, and wire the test circuit that the diagram shows. Never put current through the galvanometer without its shunt or its series resistance.' };
    if (g.burnt) return { key: 'burnt', tone: 'bad', title: 'The galvanometer has burnt out', detail: 'It had far more current than it can take: it was in the circuit with no shunt across it, or no resistance in series. Take the plug out, correct the wiring, and replace it.' };
    if (s.p.k1.closed && !live) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The circuit is broken somewhere: a lead is missing or on the wrong post.' };
    if (!s.p.k1.closed) return { key: 'k1-out', tone: 'info', title: 'The plug is out', detail: 'Note where each needle rests with no current. Check the shunt is across the galvanometer (or the box is in series with it) and the rheostat is where it limits the current. Then put the plug in.' };
    if (!as) return { key: 'not-converted', tone: 'warn', title: 'The galvanometer is neither an ammeter nor a voltmeter yet', detail: 'An ammeter has the shunt board across the galvanometer’s two terminals; a voltmeter has the box in series with it, the other end of the box free.' };
    if (g.theta >= 0.97 * DIVS) return { key: 'off-scale', tone: 'warn', title: 'The galvanometer needle is against the far stop', detail: 'The current or the voltage is beyond what this meter was made for. Turn the rheostat back.' };
    return { key: 'live', tone: 'ok', title: `Current flows; wired as a${as === 'ammeter' ? 'n ammeter' : ' voltmeter'}`, detail: 'Move the rheostat, wait for the needles, and record the pair of readings: the standard meter and this one, at a number of places along the range.' };
  },

  controls: [
    { id: 'galv', type: 'segmented', label: 'Galvanometer to convert', get: (s) => s.galv, set: 'setGalvo', options: GALVS.map((g, k) => ({ value: k, label: `${k + 1}` })), note: (s) => `${GALVS[s.galv].label}. Change it only with the plug out; the sliders below take up the G and k that a careful half-deflection run gives for it.` },
    { id: 'mode', type: 'segmented', label: 'I am making', get: (s) => s.mode, set: 'setMode', options: [{ value: 'ammeter', label: 'An ammeter' }, { value: 'voltmeter', label: 'A voltmeter' }] },
    { id: 'am-target', type: 'segmented', label: 'Range of the ammeter', when: (s) => s.mode === 'ammeter', get: (s) => s.target, set: 'setTarget', options: AM_RANGES.map((v) => ({ value: v, label: `0–${rangeWord('ammeter', v)}` })), note: () => 'The standard ammeter goes to 1 A. A range below the galvanometer’s own full-scale current cannot be made.' },
    { id: 'vm-target', type: 'segmented', label: 'Range of the voltmeter', when: (s) => s.mode === 'voltmeter', get: (s) => s.target, set: 'setTarget', options: VM_RANGES.map((v) => ({ value: v, label: `0–${rangeWord('voltmeter', v)}` })), note: () => 'The standard voltmeter goes to 3 V. A range below the voltage the coil itself takes at full scale cannot be made.' },
    { id: 'gin', type: 'slider', min: 1, max: 300, step: 0.1, get: (s) => s.gIn, set: 'setG', accent: 'bg-gradient-to-r from-slate-700 to-lime-400', label: (s) => `G, as you found it — ${s.gIn.toFixed(1)} Ω`, note: () => 'The resistance of the galvanometer, from the half-deflection run.' },
    { id: 'kin', type: 'slider', min: 5, max: 100, step: 0.1, get: (s) => s.kIn, set: 'setK', accent: 'bg-gradient-to-r from-slate-700 to-lime-400', label: (s) => `k, as you found it — ${s.kIn.toFixed(1)} µA per division`, note: () => 'The current for one division, from the same run.' },
    { id: 'spool', type: 'segmented', label: 'Wire on the shunt board', when: (s) => s.mode === 'ammeter', get: (s) => s.p.sw.which, set: 'setSpool', options: SPOOL_IDS.map((id) => ({ value: id, label: SPOOLS[id].label.replace(' ', '\u00a0') })), note: (s) => `${SPOOLS[s.p.sw.which].label}: the label says ${SPOOLS[s.p.sw.which].perM.toFixed(3)} Ω per metre, so the screw gauge of the resistivity lab is not needed here. Change it only with the plug out. Copper warms and changes its resistance; manganin hardly does.` },
    { id: 'cm', type: 'slider', min: 0, max: 50, step: 0.1, when: (s) => s.mode === 'ammeter', get: (s) => s.p.sw.cm, set: 'setShuntCm', accent: 'bg-gradient-to-r from-slate-700 to-amber-400', label: (s) => `Sliding clamp at ${s.p.sw.cm.toFixed(1)} cm on the board's scale`, note: () => 'The length of wire between the clamps is where you put the sliding clamp, read on the ruler.' },
    { id: 'k1', type: 'segmented', label: 'Plug key', get: (s) => (s.p.k1.closed ? 'closed' : 'open'), set: 'setK1', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    { id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400', label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % from end A`, note: () => '10 Ω, rated 2 A. In series (ends A and the slider) it sets the current; across the cell (ends A and B, the slider as the output) it divides the voltage.' },
    { id: 'sa-range', type: 'segmented', label: 'Standard ammeter range', when: (s) => s.mode === 'ammeter', get: (s) => s.p.sa.range, set: 'setSaRange', options: DEFS.find((d) => d.id === 'sa').ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), note: () => 'Fifty divisions on either range.' },
    { id: 'cellk', type: 'segmented', label: 'Cell', get: (s) => s.cellK, set: 'setCell', options: CELLS.map((c, k) => ({ value: k, label: `${c.nominal} V` })), note: (s) => `${CELLS[s.cellK].label}. Change it only with the plug out.` },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and each needle seems to move against its scale.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `The needles settle in a few seconds of bench time (now ×${s.speed}).`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note where the needles rest', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does each needle stand with no current?' },
        { id: 'read-pair', label: 'Record both readings', run: 'readPair', tone: 'good', title: 'Writes down the standard meter and the galvanometer, as they stand' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table: a slip of the pen, a reading you do not trust' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new, the first galvanometer; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'working', type: 'custom', Component: Working },
    { id: 'dial-g', type: 'custom', Component: GalvoDial },
    { id: 'dial-sa', type: 'custom', when: (s) => s.mode === 'ammeter', Component: AmDial },
    { id: 'dial-sv', type: 'custom', when: (s) => s.mode === 'voltmeter', Component: VmDial },
    { id: 'boxes', type: 'custom', when: (s) => s.mode === 'voltmeter', Component: BoxesPanel },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-galv', label: 'Galvanometer', value: (s) => GALVS[s.galv].label },
        { id: 'r-mode', label: 'Making', value: (s) => `${s.mode === 'ammeter' ? 'an ammeter' : 'a voltmeter'} of 0–${rangeWord(s.mode, s.target)}` },
        { id: 'r-cell', label: 'Cell', value: (s) => CELLS[s.cellK].label },
        { id: 'r-k1', label: 'Plug key', value: (s) => (s.p.k1.closed ? 'plug in' : 'plug out') },
        { id: 'r-rh', label: 'Rheostat slider', value: (s) => `${Math.round(s.p.rh.x * 100)} % from end A` },
        { id: 'r-R', label: 'Box R is marked', value: (s) => `${decMarked(RB, s.p.rb.digits)} Ω` },
        { id: 'r-wire', label: 'Wire on the board', value: (s) => `${SPOOLS[s.p.sw.which].label}, ${s.p.sw.cm.toFixed(1)} cm` },
        { id: 'r-wired', label: 'Galvanometer is wired as', value: (s) => convertedAs(s.leads) ?? 'neither' },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'cs', type: 'plot', title: 'Converted reading against standard reading (the line through the origin is fitted to your points)', series: (s) => s.analysis.series, xLabel: 'standard meter', yLabel: 'converted meter', height: 190 },
  ],

  table: {
    columns: [['n', '#'], ['mode', 'Meter'], ['setupLabel', 'Set-up'], ['std', 'Standard'], ['unit', 'Unit'], ['g', 'Galvanometer / div'], ['conv', 'Converted'], ['diff', 'Converted − standard'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-A05-conversion.csv',
    empty: 'Wire the test circuit and note where the needles rest with the plug out. Make the shunt (or the series resistance), put the plug in, and at several places along the range record the standard meter against the converted one. If they disagree at every point, the set-up is not the one the arithmetic described.',
  },
};

export default spec;
