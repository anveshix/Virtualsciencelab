/** The interface for XII-PHY-A02, as data: the bench, the wiring, the jockey and its scale, the box, the galvanometer, the screw gauge, the board scale, the notebook. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeWirePanels, wireControls } from '../../../../shared/circuit/WirePanels.jsx';
import { makeBridgePanels, BridgeDiagram } from '../../../../shared/bridge/BridgePanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { WIRES, WIRE_IDS } from '../../../../shared/circuit/wireKit.js';
import { BRIDGE_PARTS, BR, BOX, boxMarked } from '../../../../shared/bridge/bridgeKit.js';
import { CFG, DEFS } from './engine/metrebridge.js';
import { useMetreBridge, BENCH } from './engine/useMetreBridge.js';
import { MetreBridgeBench } from './three/MetreBridgeBench.jsx';

const GalvoDial = makeDial(useMetreBridge, DEFS, 'g');
const LeadList = makeLeadList(useMetreBridge, DEFS);
const { GaugeWindow, LengthWindow, GaugeNotebook } = makeWirePanels(useMetreBridge, (s) => s.p.w.which);
const { ScaleWindow, BoxPanel } = makeBridgePanels(useMetreBridge);
const SPEEDS = [0, 1, 4, 10, 30];
const VOLTS = BRIDGE_PARTS.bat.volts;
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const Diagram = () => <BridgeDiagram unknown="S (the wire)" />;

/* ── The notebook beyond the table ────────────────────────────────────────────────────────────────── */
function Rests() {
  const z = useMetreBridge((s) => s.zeroRows);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Where the galvanometer needle rests (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.div.toFixed(2)}${r.current ? '*' : ''}`).join('  ·  ') : <span className="text-[11px] text-slate-500">None yet. With the plug out: where does the needle stand? A null is where it comes back to that, not necessarily to the middle mark.</span>}</div>
    </div>
  );
}

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const sci = (x, dp = 2) => (Number.isFinite(x) ? `${(x * 1e7).toFixed(dp)} × 10⁻⁷` : '—');
const f2 = (x, dp = 2) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
function Results() {
  const a = useMetreBridge((s) => s.analysis); const revealed = useMetreBridge((s) => s.revealed); const key = useMetreBridge((s) => `${s.rows.length}|${s.p.w.which}`);
  const truth = useMemo(() => (revealed ? useMetreBridge.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const pc = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
        <li>S with the box in the left gap: <span className="font-mono" data-probe="res-SL">{f2(a.SL)} Ω</span> · in the right gap: <span className="font-mono" data-probe="res-SR">{f2(a.SR)} Ω</span></li>
        <li>Resistance S {a.byInterchange ? '(mean of the two: the end resistances cancel)' : '(one arrangement only)'}: <span className="font-mono text-sky-200" data-probe="res-S">{Number.isFinite(a.S) ? `${a.S.toFixed(2)} ± ${f2(a.dS)} Ω` : '—'}</span> <span className="text-slate-500">from {a.used} balance{a.used === 1 ? '' : 's'}</span></li>
        <li>R against l/(100 − l), left-gap rows: slope <span className="font-mono" data-probe="res-slope">{f2(a.slope)} Ω</span>, intercept <span className="font-mono" data-probe="res-icpt">{f2(a.intercept)} Ω</span></li>
        <li>Diameter D: <span className="font-mono" data-probe="res-D">{Number.isFinite(a.Dmm) ? `${a.Dmm.toFixed(3)} ± ${a.dD.toFixed(3)} mm` : '—'}</span> <span className="text-slate-500">from {a.nD} reading{a.nD === 1 ? '' : 's'}</span></li>
        <li>Length L: <span className="font-mono" data-probe="res-L">{Number.isFinite(a.L) ? `${a.L.toFixed(1)} ± ${a.dL.toFixed(1)} mm` : '—'}</span></li>
        <li>Resistivity ρ = S π D² / 4L: <span className="font-mono text-sky-200" data-probe="res-rho">{Number.isFinite(a.rho) ? `${sci(a.rho)} ± ${(a.drho * 1e7).toFixed(2)} × 10⁻⁷ Ω m` : '—'}</span></li>
      </ul>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          <div>Wire resistance at 20 °C {truth.S20.toFixed(3)} Ω{Number.isFinite(a.S) ? ` → you found ${a.S.toFixed(2)} (${pc(a.S, truth.S20)})` : ''}. Two leads in the gap add about 0.04 Ω to whatever stands in it.</div>
          <div>End resistances: {(truth.endL / (truth.Rw / 100)).toFixed(2)} cm of wire at the left, {(truth.endR / (truth.Rw / 100)).toFixed(2)} cm at the right; the scale reads {truth.scaleZero.toFixed(2)} cm high; the 10 Ω plug of the box adds {BOX.dirty[4].toFixed(2)} Ω when it is in; the jockey scraped the wire {truth.scars} time{truth.scars === 1 ? '' : 's'}.</div>
          <div>Resistivity {sci(truth.rho)} Ω m → you found {Number.isFinite(a.rho) ? `${sci(a.rho)} (${pc(a.rho, truth.rho)})` : 'nothing yet'} · D {truth.d.toFixed(3)} mm{Number.isFinite(a.Dmm) ? ` → ${pc(a.Dmm, truth.d)}` : ''} · L {truth.L.toFixed(1)} mm{Number.isFinite(a.L) ? ` → ${pc(a.L, truth.L)}` : ''}.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useMetreBridge,
  Scene: MetreBridgeBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(52,211,153,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-6;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Cell and key across the two outer posts of the bridge; the box in the left gap, the wire in the right gap; the galvanometer from the middle strip to the jockey. Click a binding post on the bench, then another — or choose the two ends in the wiring panel.' };
    if (!live && s.p.key.closed) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The circuit is broken somewhere: a lead is missing or on the wrong post. Follow it round from the red terminal of the eliminator.' };
    if (!live) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Note where the galvanometer needle rests with no current. Then take a plug or two out of the box so that R is about what you expect S to be, put the plug in, and press the jockey for an instant.' };
    if (s.p.br.T > 60) return { key: 'hot', tone: 'warn', title: 'The bridge wire is hot', detail: 'Its resistance is rising, and the unknown’s with it. Take the plug out, let it cool, and use less voltage.' };
    if (!s.p.br.down) return { key: 'jockey-up', tone: 'info', title: 'Current flows; the jockey is lifted', detail: 'Press it at the left end of the wire, then at the right end: the needle should go opposite ways, so a null lies between. Never drag it while it is pressed.' };
    if (s.p.g.prot) return { key: 'prot-in', tone: 'ok', title: 'Protective resistance in: the needle is coarse', detail: 'Good for finding roughly where the null is. For the final setting take the protective resistance out, lift and press the jockey again.' };
    return { key: 'pressed', tone: 'ok', title: 'The jockey is pressed', detail: 'Wait for the needle to stop. Is it back at its rest? If it is to the right, the null is to the left of the jockey; to the left, the other way.' };
  },

  controls: [
    {
      id: 'wire', type: 'segmented', label: 'Wire on the board', get: (s) => s.p.w.which, set: 'setWire',
      options: WIRE_IDS.map((id) => ({ value: id, label: WIRES[id].label, hint: `SWG ${WIRES[id].swg}` })),
      note: (s) => `${WIRES[s.p.w.which].label} wire, SWG ${WIRES[s.p.w.which].swg}. Change it only with the plug out.`,
    },
    { id: 'supply', type: 'segmented', label: 'Eliminator output', get: (s) => VOLTS[s.p.bat.k], set: 'setSupply', options: VOLTS.map((v) => ({ value: v, label: `${v} V` })), note: () => 'Fused at 2 A. A larger voltage heats the wire and the coils — and changes nothing about where the null is.' },
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    {
      id: 'jockey-group', type: 'group', label: 'Jockey',
      children: [
        { id: 'jockey', type: 'slider', min: 0, max: 100, step: 0.5, get: (s) => Math.round(s.p.br.x * 200) / 2, set: 'setJockey', label: () => 'Jockey carriage', accent: 'bg-gradient-to-r from-slate-700 to-emerald-400', note: () => 'Read the place on the scale in the lens, not off this slider. Move it with the jockey lifted.' },
        { id: 'jockey-nudge', type: 'actions', items: [
          { id: 'nudge-l1', label: '◀ 1 cm', run: 'nudgeJockey', args: [-1], tone: 'ghost' }, { id: 'nudge-l01', label: '◀ 1 mm', run: 'nudgeJockey', args: [-0.1], tone: 'ghost' },
          { id: 'nudge-r01', label: '1 mm ▶', run: 'nudgeJockey', args: [0.1], tone: 'ghost' }, { id: 'nudge-r1', label: '1 cm ▶', run: 'nudgeJockey', args: [1], tone: 'ghost' },
        ] },
        { id: 'jockey-press', type: 'segmented', label: 'Jockey is', get: (s) => (s.p.br.down ? 'down' : 'up'), set: 'pressJockey', options: [{ value: 'up', label: 'Lifted' }, { value: 'down', label: 'Pressed' }] },
      ],
    },
    { id: 'prot', type: 'segmented', label: 'Galvanometer protective resistance', get: (s) => (s.p.g.prot ? 'in' : 'out'), set: 'setProt', options: [{ value: 'in', label: `In (${BRIDGE_PARTS.g.prot} Ω)` }, { value: 'out', label: 'Out (shorted)' }], note: (s) => (s.p.g.prot ? 'The needle will move only a little for a wrong setting: safe, and coarse.' : 'Full sensitivity — and a needle that a wrong setting can slam against its stop.') },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and the jockey’s index seems to slide over the scale, and the needle over its dial. The mirror strip shows when you are straight on.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed} times faster than the clock on the wall: a wire warms and cools in real time.`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    ...wireControls,
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note where the needle rests', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does the galvanometer needle stand with no current?' },
        { id: 'read-balance', label: 'Record the balance point', run: 'readBalance', tone: 'good', title: 'Writes down R from the box, l from the scale and the needle, as they stand' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'dial-g', type: 'custom', Component: GalvoDial },
    { id: 'jockey-window', type: 'custom', Component: ScaleWindow },
    { id: 'box-panel', type: 'custom', Component: BoxPanel },
    { id: 'gauge-window', type: 'custom', Component: GaugeWindow },
    { id: 'length-window', type: 'custom', Component: LengthWindow },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-wire', label: 'Wire', value: (s) => `${WIRES[s.p.w.which].label}, SWG ${WIRES[s.p.w.which].swg}` },
        { id: 'r-supply', label: 'Eliminator', value: (s) => `${VOLTS[s.p.bat.k]} V${s.p.bat.blown ? ' — fuse blown' : ''}` },
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-jockey', label: 'Jockey', value: (s) => (s.p.br.down ? 'pressed on the wire' : 'lifted'), hint: 'Where it stands is read on the scale' },
        { id: 'r-box', label: 'Box is marked', value: (s) => `${Number(boxMarked(BOX, s.p.box.plugs).toFixed(1))} Ω` },
        { id: 'r-prot', label: 'Protective resistance', value: (s) => (s.p.g.prot ? `in (${BRIDGE_PARTS.g.prot} Ω)` : 'out') },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
        { id: 'r-gauge', label: 'Screw gauge', value: (s) => `${s.gauge.inJaws ? 'wire' : 'no wire'} · place ${s.gauge.place + 1} · ${s.gauge.angle}° · ratchet ${s.gauge.ratchet ? 'on' : 'off'}` },
        { id: 'r-clamp', label: 'Scale shows', value: (s) => `the ${s.clamp === 'A' ? 'left' : 'right'} clamp` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'lr', type: 'plot', title: 'Balance length l against R (box in the left gap)', series: (s) => s.analysis.series, xLabel: 'R / Ω', yLabel: 'l / cm', height: 170 },
    { id: 'notebook', type: 'custom', Component: GaugeNotebook },
    { id: 'rests', type: 'custom', Component: Rests },
  ],

  table: {
    columns: [['n', '#'], ['unknown', 'Unknown'], ['gap', 'Box in'], ['R', 'R / Ω'], ['l', 'l / cm'], ['S', 'S = R(100−l)/l / Ω'], ['g', 'Needle / div'], ['dev', 'From rest / div'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-A02-metre-bridge.csv',
    empty: 'Wire the bridge and note where the galvanometer needle rests with the plug out. Take plugs out of the box so that R is near what you expect S to be, plug in the key, press the jockey for an instant at several places, and find where the needle returns to its rest. Record R and l; then interchange the box and the wire and do it again. Then the diameter with the screw gauge (its zero error first) and the length against the board scale.',
  },
};

export default spec;
void BR;
