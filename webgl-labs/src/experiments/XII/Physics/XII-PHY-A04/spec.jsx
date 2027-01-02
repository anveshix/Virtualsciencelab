/** The interface for XII-PHY-A04, as data: the bench, the wiring, the two boxes, the keys, the galvanometer, the notebook and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeGalvPanels, GalvDiagram } from '../../../../shared/galv/GalvPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { decMarked } from '../../../../shared/circuit/parts.js';
import { GALVS, CELLS, RB, SB, DIVS } from '../../../../shared/galv/galvKit.js';
import { CFG, DEFS } from './engine/halfdeflection.js';
import { useHalfDeflection, BENCH } from './engine/useHalfDeflection.js';
import { HalfDeflectionBench } from './three/HalfDeflectionBench.jsx';

const GalvoDial = makeDial(useHalfDeflection, DEFS, 'g');
const LeadList = makeLeadList(useHalfDeflection, DEFS);
const { BoxesPanel } = makeGalvPanels(useHalfDeflection);
const SPEEDS = [0, 1, 4, 10, 30];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const Diagram = () => <GalvDiagram />;

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const f = (x, dp = 2) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
const uA = (x, dp = 2) => (Number.isFinite(x) ? `${(x * 1e6).toFixed(dp)} µA` : '—');
const off = (found, actual) => `${found >= actual ? '+' : '−'}${(Math.abs((found - actual) / actual) * 100).toFixed(1)} %`;
const cell = 'px-2 py-0.5 font-mono';

function Results() {
  const a = useHalfDeflection((s) => s.analysis); const revealed = useHalfDeflection((s) => s.revealed); const key = useHalfDeflection((s) => `${s.rows.length}|${s.galv}|${s.cellK}`);
  const truth = useMemo(() => (revealed ? useHalfDeflection.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const E = CELLS[useHalfDeflection.getState().cellK].nominal;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      {a.pairs.length ? (
        <table className="mt-1 w-full text-left text-[11.5px] text-slate-200" data-probe="res-pairs">
          <thead className="text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-2 py-0.5 font-medium">Row</th><th className="px-2 py-0.5 font-medium">R / Ω</th><th className="px-2 py-0.5 font-medium">S / Ω</th><th className="px-2 py-0.5 font-medium">θ₀</th><th className="px-2 py-0.5 font-medium">θ_s</th><th className="px-2 py-0.5 font-medium">θ_s/θ₀</th><th className="px-2 py-0.5 font-medium">G = SR/(R−S)</th></tr></thead>
          <tbody>{a.pairs.map((p) => <tr key={p.n} className={p.ok ? '' : 'text-slate-500'}><td className="px-2 py-0.5">{p.n}</td><td className={cell}>{p.R}</td><td className={cell}>{p.S}</td><td className={cell}>{f(p.th0, 1)}</td><td className={cell}>{f(p.ths, 1)}</td><td className={cell}>{f(p.rho, 3)}</td><td className={cell}>{f(p.Ghalf, 2)}{p.ok ? '' : ' (not used)'}</td></tr>)}</tbody>
        </table>
      ) : <div className="mt-1 text-[12px] text-slate-400">Record a reading without the shunt, then one with it across the galvanometer at the same R, and the pair gives G.</div>}
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-slate-200">
        <div>G (half-deflection)</div><div className="font-mono text-sky-200" data-probe="res-G">{Number.isFinite(a.G) ? `${f(a.G, 2)}${Number.isFinite(a.dG) ? ` ± ${f(a.dG, 2)}` : ''} Ω` : '—'}</div>
        <div className="text-slate-400">G taken as S</div><div className="font-mono text-slate-300" data-probe="res-Gcrude">{Number.isFinite(a.Gcrude) ? `${f(a.Gcrude, 2)} Ω` : '—'}</div>
        <div>k = E/((R + G)θ₀), E = {E} V</div><div className="font-mono text-sky-200" data-probe="res-k">{Number.isFinite(a.k) ? `${uA(a.k)} per div${Number.isFinite(a.dk) ? ` ± ${uA(a.dk)}` : ''}` : '—'}</div>
        <div>Current for full scale, {DIVS} div</div><div className="font-mono text-sky-200" data-probe="res-Ig">{Number.isFinite(a.Ig) ? `${(a.Ig * 1e3).toFixed(3)} mA` : '—'}</div>
        <div className="text-slate-400">Needle rest (zero)</div><div className="font-mono text-slate-300" data-probe="res-zero">{Number.isFinite(a.zero) ? `${f(a.zero, 2)} div` : 'not noted'}</div>
      </div>
      <div className="mt-1 text-[11px] text-slate-400">G = SR/(R − S) holds when the shunted needle is exactly at half. θ is the needle less its rest. A shunted deflection more than three per cent off a half is listed but left out.</div>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((x) => <li key={x}>{x}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was ({truth.which})</div>
          <div>G was {truth.G.toFixed(2)} Ω{Number.isFinite(a.G) ? ` → you found ${f(a.G, 2)} (${off(a.G, truth.G)})` : ''}; with G taken as S it would be {Number.isFinite(a.Gcrude) ? `${f(a.Gcrude, 2)} (${off(a.Gcrude, truth.G)})` : 'not found'}.</div>
          <div>Current per division was {uA(truth.k, 3)}{Number.isFinite(a.k) ? ` → you found ${uA(a.k, 3)} (${off(a.k, truth.k)})` : ''}. The cell is marked {truth.nominal} V and was really {truth.E.toFixed(3)} V ({off(truth.nominal, truth.E)} for the label): k carries that whole error, because it is E/((R + G)θ₀).</div>
          <div>The needle’s true rest was {truth.zero >= 0 ? '' : '−'}{Math.abs(truth.zero).toFixed(2)} div and its scale was {((truth.gain - 1) * 100).toFixed(1)} % off. The contacts of the dials add {truth.rbExtra.toFixed(3)} Ω to R and {truth.sbExtra.toFixed(3)} Ω to S (the ×0.1 dial is dirty): nothing at G ≈ {truth.G.toFixed(0)} Ω.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useHalfDeflection,
  Scene: HalfDeflectionBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,191,36,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-7; const g = s.p.g; const th = g.theta;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Cell, key K1, the high-resistance box and the galvanometer in one loop. Then the low-resistance box and key K2, together, across the two terminals of the galvanometer.' };
    if (g.burnt) return { key: 'burnt', tone: 'bad', title: 'The galvanometer has burnt out', detail: 'Far too much current went through its coil. Take K1 out, rewire with a high resistance in series, and replace it.' };
    if (s.p.k1.closed && !live) return { key: 'no-current', tone: 'warn', title: 'K1 is in, but no current flows', detail: 'The loop is broken somewhere: a lead is missing or on the wrong post. Follow it from the red terminal of the cell through K1, the box and the galvanometer back to the black terminal.' };
    if (!s.p.k1.closed) return { key: 'k1-out', tone: 'info', title: 'K1 is out', detail: 'Note where the needle rests with no current. Then set R — a few thousand ohms — and put the plug in K1 with K2 out.' };
    if (th >= 0.97 * DIVS) return { key: 'off-scale', tone: 'warn', title: 'The needle is against the far stop', detail: 'More current than the scale holds: slamming a needle on the stop bends it. Take K1 out and raise R until the deflection is 20 to 25 divisions.' };
    if (th <= 0.5 && live && s.p.k2.closed === false) return { key: 'zero-stop', tone: 'warn', title: 'The needle does not move', detail: 'Either the current is far too small, or it enters the galvanometer at the black terminal. Check the leads on the galvanometer.' };
    if (s.p.k2.closed) return { key: 'shunted', tone: 'ok', title: 'The shunt is across the galvanometer', detail: 'Turn the dials of S until the needle stands at half of the deflection you had with K2 out, and wait for it to settle before you read.' };
    return { key: 'live', tone: 'ok', title: 'Current flows', detail: 'The deflection should be 20 to 25 divisions. Read it once the needle has stopped, record it, then put K2 in and bring the shunt down until the needle is at half.' };
  },

  controls: [
    { id: 'galv', type: 'segmented', label: 'Galvanometer on the bench', get: (s) => s.galv, set: 'setGalvo', options: GALVS.map((g, k) => ({ value: k, label: `${k + 1}` })), note: (s) => `${GALVS[s.galv].label}. Change it only with K1 out: each has its own resistance, its own current per division and its own rest.` },
    { id: 'cellk', type: 'segmented', label: 'Cell', get: (s) => s.cellK, set: 'setCell', options: CELLS.map((c, k) => ({ value: k, label: `${c.nominal} V` })), note: (s) => `${CELLS[s.cellK].label}. Change it only with K1 out; R must follow it, to keep the needle on the scale.` },
    { id: 'k1', type: 'segmented', label: 'Key K1', get: (s) => (s.p.k1.closed ? 'closed' : 'open'), set: 'setK1', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    { id: 'k2', type: 'segmented', label: 'Key K2 (the shunt)', get: (s) => (s.p.k2.closed ? 'closed' : 'open'), set: 'setK2', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and the needle seems to move against the scale; the mirror strip behind it tells you when your eye is straight on.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `The needle settles in a few seconds of bench time (now ×${s.speed}).`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note where the needle rests', run: 'readZeros', tone: 'ghost', title: 'With K1 out: where does the needle stand with no current?' },
        { id: 'read-reading', label: 'Record the reading', run: 'readReading', tone: 'good', title: 'Writes down R, S (if the shunt is across the galvanometer) and the needle, as they stand' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table: a slip of the pen, a reading you do not trust' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new, the first galvanometer and cell; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'dial-g', type: 'custom', Component: GalvoDial },
    { id: 'boxes', type: 'custom', Component: BoxesPanel },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-galv', label: 'Galvanometer', value: (s) => GALVS[s.galv].label },
        { id: 'r-cell', label: 'Cell', value: (s) => CELLS[s.cellK].label },
        { id: 'r-k1', label: 'Key K1', value: (s) => (s.p.k1.closed ? 'plug in' : 'plug out') },
        { id: 'r-k2', label: 'Key K2', value: (s) => (s.p.k2.closed ? 'plug in' : 'plug out') },
        { id: 'r-R', label: 'R is marked', value: (s) => `${decMarked(RB, s.p.rb.digits)} Ω` },
        { id: 'r-S', label: 'S is marked', value: (s) => `${decMarked(SB, s.p.sb.digits).toFixed(1)} Ω` },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'lr', type: 'plot', title: 'Deflection against R, no shunt (dashed: the curve your own G and k make)', series: (s) => s.analysis.series, xLabel: 'R / Ω', yLabel: 'θ / div', height: 170 },
  ],

  table: {
    columns: [['n', '#'], ['g', 'Galvanometer'], ['what', 'Reading'], ['R', 'R / Ω'], ['S', 'S / Ω'], ['raw', 'Needle / div'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-A04-half-deflection.csv',
    empty: 'Wire the circuit and note where the needle rests with K1 out. Set R to a few thousand ohms, plug in K1 with K2 out, and record the deflection. Then plug in K2, bring S down until the needle is at half, and record again. Repeat for two more values of R.',
  },
};

export default spec;
