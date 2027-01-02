/** The interface for XII-PHY-A03, as data: the bench, the wiring, the jockey and its scale, the box, the galvanometer, the notebook and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeBridgePanels, BridgeDiagram } from '../../../../shared/bridge/BridgePanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { BRIDGE_PARTS, BOX, boxMarked } from '../../../../shared/bridge/bridgeKit.js';
import { CFG, DEFS, PAIRS, LABELS, WORD } from './engine/combination.js';
import { useCombination, BENCH } from './engine/useCombination.js';
import { CombinationBench } from './three/CombinationBench.jsx';

const GalvoDial = makeDial(useCombination, DEFS, 'g');
const LeadList = makeLeadList(useCombination, DEFS);
const { ScaleWindow, BoxPanel, Rests } = makeBridgePanels(useCombination);
const SPEEDS = [0, 1, 4, 10, 30];
const VOLTS = BRIDGE_PARTS.bat.volts;
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const Diagram = () => <BridgeDiagram unknown="S (coil, or two coils)" />;

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const f2 = (x, dp = 2) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
const found = (g) => (Number.isFinite(g.S) ? `${g.S.toFixed(2)}${Number.isFinite(g.dS) ? ` ± ${g.dS.toFixed(2)}` : ''} Ω` : '—');
const pct = (x) => (Number.isFinite(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)} %` : '—');
const cell = 'px-2 py-0.5 font-mono';

function Results() {
  const a = useCombination((s) => s.analysis); const revealed = useCombination((s) => s.revealed); const key = useCombination((s) => `${s.rows.length}|${s.pair}`);
  const truth = useMemo(() => (revealed ? useCombination.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = a.groups; const both = Number.isFinite(a.SA) && Number.isFinite(a.SB);
  const off = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <table className="mt-1 w-full text-left text-[12px] text-slate-200">
        <thead className="text-[10px] uppercase tracking-wide text-slate-500"><tr><th className="px-2 py-0.5 font-medium">Arrangement</th><th className="px-2 py-0.5 font-medium">S found</th><th className="px-2 py-0.5 font-medium">From the law</th><th className="px-2 py-0.5 font-medium">Difference</th></tr></thead>
        <tbody>
          <tr><td className="px-2 py-0.5">Coil A</td><td className={cell} data-probe="res-A">{found(g.A)}</td><td className={cell}>—</td><td className={cell}>—</td></tr>
          <tr><td className="px-2 py-0.5">Coil B</td><td className={cell} data-probe="res-B">{found(g.B)}</td><td className={cell}>—</td><td className={cell}>—</td></tr>
          <tr><td className="px-2 py-0.5">Series</td><td className={`${cell} text-sky-200`} data-probe="res-series">{found(g.series)}</td><td className={cell} data-probe="pred-series">{both ? `${f2(a.pSeries)} ± ${f2(a.dpSeries)} Ω` : '—'}</td><td className={cell} data-probe="diff-series">{pct(a.diffSeries)}</td></tr>
          <tr><td className="px-2 py-0.5">Parallel</td><td className={`${cell} text-sky-200`} data-probe="res-parallel">{found(g.parallel)}</td><td className={cell} data-probe="pred-parallel">{both ? `${f2(a.pParallel)} ± ${f2(a.dpParallel)} Ω` : '—'}</td><td className={cell} data-probe="diff-parallel">{pct(a.diffParallel)}</td></tr>
        </tbody>
      </table>
      <div className="mt-1 text-[11px] text-slate-400">From the law: series R₁ + R₂, parallel R₁R₂/(R₁ + R₂), with R₁ and R₂ the S you found for each coil alone.</div>
      {both && Number.isFinite(g.series.S) ? <div className="mt-1 text-[12px] text-slate-200" data-probe="res-order">Series {g.series.S > Math.max(a.SA, a.SB) ? 'is greater than' : 'is NOT greater than'} each coil alone{Number.isFinite(g.parallel.S) ? `; parallel ${g.parallel.S < Math.min(a.SA, a.SB) ? 'is smaller than' : 'is NOT smaller than'} each` : ''}.</div> : null}
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was ({PAIRS[useCombination.getState().pair].label})</div>
          <div>Coil A {truth.A.toFixed(3)} Ω{Number.isFinite(g.A.S) ? ` → you found ${f2(g.A.S)} (${off(g.A.S, truth.aGap)} of the ${truth.aGap.toFixed(2)} Ω that stood in the gap with its two leads)` : ''} · coil B {truth.B.toFixed(3)} Ω{Number.isFinite(g.B.S) ? ` → ${f2(g.B.S)} (${off(g.B.S, truth.bGap)})` : ''}.</div>
          <div>True series {truth.series.toFixed(3)} Ω, parallel {truth.parallel.toFixed(3)} Ω; in the gap, with the leads that join them, {truth.seriesGap.toFixed(3)} and {truth.parallelGap.toFixed(3)} Ω{Number.isFinite(g.series.S) ? ` → you found ${f2(g.series.S)} (${off(g.series.S, truth.seriesGap)})` : ''}{Number.isFinite(g.parallel.S) ? ` and ${f2(g.parallel.S)} (${off(g.parallel.S, truth.parallelGap)})` : ''}.</div>
          <div>What pulls every S down by about a tenth of an ohm: the box is a little more than it is marked (its plugs add a few milliohms each and the 10 Ω plug is dirty, {BOX.dirty[4]} Ω), and so are the two leads that bring it to the bridge. The end resistances ({(truth.endL / (truth.Rw / 100)).toFixed(2)} cm of wire at the left, {(truth.endR / (truth.Rw / 100)).toFixed(2)} cm at the right) are what interchanging takes out. The scale reads {truth.scaleZero.toFixed(2)} cm high{truth.scars ? `; you scraped the wire ${truth.scars} time${truth.scars === 1 ? '' : 's'}` : ''}.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useCombination,
  Scene: CombinationBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,146,60,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-6;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Cell and key across the two outer posts of the bridge; the box in the left gap; coil A, coil B, or the two joined, in the right gap; the galvanometer from the middle strip to the jockey post. Click one binding post, then another.' };
    if (!live && s.p.key.closed) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The circuit is broken somewhere: a lead is missing or on the wrong post. Follow it round from the red terminal of the eliminator.' };
    if (!live) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Note where the galvanometer needle rests with no current. Then take plugs out of the box so that R is about what you expect S to be — the sheet says to choose it so that the null falls near the middle — put the plug in, and press the jockey for an instant.' };
    if (s.p.br.T > 60) return { key: 'hot', tone: 'warn', title: 'The bridge wire is hot', detail: 'Its resistance is rising, and the unknown’s with it. Take the plug out, let it cool, and use less voltage.' };
    if (!s.p.br.down) return { key: 'jockey-up', tone: 'info', title: 'Current flows; the jockey is lifted', detail: 'Press it at the left end of the wire, then at the right end: the needle should go opposite ways, so a null lies between. Never drag it while it is pressed.' };
    if (s.p.g.prot) return { key: 'prot-in', tone: 'ok', title: 'Protective resistance in: the needle is coarse', detail: 'Good for finding roughly where the null is. For the final setting take the protective resistance out, lift and press the jockey again.' };
    return { key: 'pressed', tone: 'ok', title: 'The jockey is pressed', detail: 'Wait for the needle to stop. Is it back at its rest? If it is to the right, the null is to the left of the jockey; to the left, the other way.' };
  },

  controls: [
    { id: 'pair', type: 'segmented', label: 'Coils on the bench', get: (s) => s.pair, set: 'setPair', options: PAIRS.map((p, k) => ({ value: k, label: p.label })), note: () => 'Change them only with the plug out. The rows you wrote under another pair stay in the table; what the notebook comes to is for the pair on the bench.' },
    { id: 'label', type: 'segmented', label: 'Write the next row as', get: (s) => s.label, set: 'setLabel', options: LABELS.map((k) => ({ value: k, label: WORD[k] })), note: () => 'What you believe is in the gap. If the leads say otherwise, the row will say so.' },
    { id: 'supply', type: 'segmented', label: 'Eliminator output', get: (s) => VOLTS[s.p.bat.k], set: 'setSupply', options: VOLTS.map((v) => ({ value: v, label: `${v} V` })), note: () => 'Fused at 2 A. A larger voltage heats the wire and changes nothing about where the null is.' },
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    {
      id: 'jockey-group', type: 'group', label: 'Jockey',
      children: [
        { id: 'jockey', type: 'slider', min: 0, max: 100, step: 0.5, get: (s) => Math.round(s.p.br.x * 200) / 2, set: 'setJockey', label: () => 'Jockey carriage', accent: 'bg-gradient-to-r from-slate-700 to-orange-400', note: () => 'Read the place on the scale in the lens, not off this slider. Move it with the jockey lifted.' },
        { id: 'jockey-nudge', type: 'actions', items: [
          { id: 'nudge-l1', label: '◀ 1 cm', run: 'nudgeJockey', args: [-1], tone: 'ghost' }, { id: 'nudge-l01', label: '◀ 1 mm', run: 'nudgeJockey', args: [-0.1], tone: 'ghost' },
          { id: 'nudge-r01', label: '1 mm ▶', run: 'nudgeJockey', args: [0.1], tone: 'ghost' }, { id: 'nudge-r1', label: '1 cm ▶', run: 'nudgeJockey', args: [1], tone: 'ghost' },
        ] },
        { id: 'jockey-press', type: 'segmented', label: 'Jockey is', get: (s) => (s.p.br.down ? 'down' : 'up'), set: 'pressJockey', options: [{ value: 'up', label: 'Lifted' }, { value: 'down', label: 'Pressed' }] },
      ],
    },
    { id: 'prot', type: 'segmented', label: 'Galvanometer protective resistance', get: (s) => (s.p.g.prot ? 'in' : 'out'), set: 'setProt', options: [{ value: 'in', label: `In (${BRIDGE_PARTS.g.prot} Ω)` }, { value: 'out', label: 'Out (shorted)' }], note: (s) => (s.p.g.prot ? 'Coarse: the needle moves a fiftieth as far for the same error. Good for the first look.' : 'Full sensitivity — and a needle that a wrong setting can slam against its stop.') },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and the jockey’s index seems to slide over the scale, and the needle over its dial. The mirror strip shows when you are straight on.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed} times faster than a clock: a wire warms and cools in seconds.`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note where the needle rests', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does the galvanometer needle stand with no current?' },
        { id: 'read-balance', label: 'Record the balance point', run: 'readBalance', tone: 'good', title: 'Writes down R from the box, l from the scale and the needle, as they stand, under the heading above' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table: a slip of the pen, a reading you do not trust' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new, the first pair of coils; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'dial-g', type: 'custom', Component: GalvoDial },
    { id: 'jockey-window', type: 'custom', Component: ScaleWindow },
    { id: 'box-panel', type: 'custom', Component: BoxPanel },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-pair', label: 'Coils fitted', value: (s) => PAIRS[s.pair].label },
        { id: 'r-label', label: 'Next row is written as', value: (s) => WORD[s.label] },
        { id: 'r-supply', label: 'Eliminator', value: (s) => `${VOLTS[s.p.bat.k]} V${s.p.bat.blown ? ' — fuse blown' : ''}` },
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-jockey', label: 'Jockey', value: (s) => (s.p.br.down ? 'pressed on the wire' : 'lifted'), hint: 'Where it stands is read on the scale' },
        { id: 'r-box', label: 'Box is marked', value: (s) => `${Number(boxMarked(BOX, s.p.box.plugs).toFixed(1))} Ω` },
        { id: 'r-prot', label: 'Protective resistance', value: (s) => (s.p.g.prot ? `in (${BRIDGE_PARTS.g.prot} Ω)` : 'out') },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'lr', type: 'plot', title: 'Balance length l against R (box in the left gap), each arrangement', series: (s) => s.analysis.series, xLabel: 'R / Ω', yLabel: 'l / cm', height: 170 },
    { id: 'rests', type: 'custom', Component: Rests },
  ],

  table: {
    columns: [['n', '#'], ['unknown', 'Written as'], ['set', 'Coils'], ['gap', 'Box in'], ['R', 'R / Ω'], ['l', 'l / cm'], ['S', 'S = R(100−l)/l / Ω'], ['dev', 'From rest / div'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-A03-combination-of-resistances.csv',
    empty: 'Wire the bridge with coil A alone in the right gap and the box in the left, and note where the galvanometer needle rests with the plug out. Take plugs out of the box so that R is near what you expect S to be, plug in the key, press the jockey for an instant, and find where the needle returns to its rest. Record R and l under “Coil A”; then the same for coil B, for the two joined in series, and in parallel — choosing R again each time so that the null stays near the middle — and compare each combination with R₁ + R₂ and R₁R₂/(R₁ + R₂).',
  },
};

export default spec;
