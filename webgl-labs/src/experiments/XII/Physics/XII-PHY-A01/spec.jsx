/** The interface for XII-PHY-A01, as data: the bench, the wiring, the meters, the screw gauge, the board's scale, the notebook. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ScrewSVG } from '../../../../shared/measure/ReadingWindow.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { EYES, PARALLAX_DIV } from '../../../../shared/circuit/meters.js';
import { CFG, DEFS, WIRES, WIRE_IDS, GAUGE, CLAMP_MM, feel, gaugeView } from './engine/resistivity.js';
import { useResistivity, BENCH } from './engine/useResistivity.js';
import { ResistivityBench } from './three/ResistivityBench.jsx';

const AmDial = makeDial(useResistivity, DEFS, 'am');
const VmDial = makeDial(useResistivity, DEFS, 'vm');
const LeadList = makeLeadList(useResistivity, DEFS);
const SPEEDS = [0, 1, 4, 10, 30];
const VOLTS = DEFS[0].volts;
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };

/* ── The circuit of the sheet, as a diagram ─────────────────────────────────────────────────────── */
function Diagram() {
  const L = '#cbd5e1'; const W = 1.6;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 560 250" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Circuit diagram: eliminator, key, rheostat, ammeter and wire in series, voltmeter across the wire" data-probe="diagram">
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
          <text x={125} y={80}>key K</text><text x={240} y={84}>rheostat</text><text x={350} y={82}>ammeter</text><text x={450} y={30}>wire, length L</text><text x={450} y={152}>voltmeter</text><text x={280} y={222}>battery eliminator</text>
        </g>
      </svg>
    </div>
  );
}

/* ── The screw gauge, through the hand lens ─────────────────────────────────────────────────────── */
function GaugeWindow() {
  const key = useResistivity((s) => `${s.p.w.which}|${s.gauge.opening}|${s.gauge.place}|${s.gauge.angle}|${s.gauge.ratchet}|${s.gauge.inJaws}|${s.gauge.side}|${s.eye}`);
  const v = useMemo(() => { const s = useResistivity.getState(); return gaugeView(s.p.w.which, s.gauge, s.eye); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = useResistivity.getState().gauge; const eye = useResistivity((s) => s.eye);
  const jaws = !g.inJaws ? (v.rest.closed ? 'closed on nothing' : 'open, nothing between them') : v.rest.gripped ? 'closed on the wire' : 'loose round the wire';
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>Screw gauge, through the hand lens</span><span>{GAUGE.pitch} mm pitch · {GAUGE.n} divisions</span></div>
      <ScrewSVG inst={GAUGE} pos={v.disp.pos} parallax={(EYES[eye] ?? 0) * PARALLAX_DIV} label="screw gauge" rim="thimble" />
      <div className="mt-1 text-[11px] text-slate-400" data-probe="gauge-state">Jaws {jaws} · place {g.place + 1} · turned {g.angle}° · ratchet {g.ratchet ? 'on' : 'off'}</div>
    </div>
  );
}

/* ── The board's scale ────────────────────────────────────────────────────────────────────────────── */
function LengthWindow() {
  const clamp = useResistivity((s) => s.clamp); const eye = useResistivity((s) => s.eye);
  const centre = CLAMP_MM[clamp]; const par = (EYES[eye] ?? 0) * PARALLAX_DIV; const PX = 26; const CX = 320;
  const first = Math.ceil(centre - 12.5); const ticks = [];
  for (let mm = first; mm <= centre + 12.5; mm += 1) {
    const x = CX + (mm - centre) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
    ticks.push(<line key={mm} data-mm={mm} x1={x} x2={x} y1={92} y2={92 - (ten ? 42 : five ? 30 : 18)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
    if (ten) ticks.push(<text key={`t${mm}`} x={x} y={132} fontSize={24} fontWeight={600} textAnchor="middle" fill="#cbd5e1">{mm / 10}</text>);
  }
  const wx = CX + par * PX;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Board scale at the {clamp === 'A' ? 'left' : 'right'} clamp, through the lens (cm)</div>
      <svg viewBox="0 0 640 150" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Board scale" data-probe="length-window" data-end-x={wx.toFixed(1)}>
        <rect x={0} y={40} width={640} height={60} fill="#d9c9a4" />
        {ticks}
        <rect x={clamp === 'A' ? wx - 160 : wx} y={14} width={160} height={22} rx={3} fill="#a67c2e" />
        <polygon data-pointer="tip" points={`${wx - 5},36 ${wx + 5},36 ${wx},96`} fill="#dc2626" stroke="#450a0a" strokeWidth={0.8} />
        <desc>{`Wire end seen at ${(centre + par).toFixed(2)} mm of the scale (${clamp} clamp), eye ${eye}`}</desc>
      </svg>
    </div>
  );
}

/* ── The notebook beyond the table ────────────────────────────────────────────────────────────────── */
function Notebook() {
  const g = useResistivity((s) => s.gaugeRows); const l = useResistivity((s) => s.lengthRows); const z = useResistivity((s) => s.zeroRows);
  const th = 'px-1.5 py-1 text-left font-semibold text-slate-400'; const td = 'px-1.5 py-0.5 font-mono text-slate-300';
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="notebook">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Screw gauge readings</div>
      {g.length === 0 ? <div className="text-[11px] text-slate-500">None yet. First the zero error, with the jaws closed on nothing; then the wire.</div> : (
        <table className="w-full text-[11px]"><thead><tr><th className={th}>#</th><th className={th}>what</th><th className={th}>place</th><th className={th}>turn</th><th className={th}>P.S.R.</th><th className={th}>H.S.R.</th><th className={th}>mm</th><th className={th}>note</th></tr></thead>
          <tbody>{g.map((r, i) => <tr key={r.id}><td className={td}>{i + 1}</td><td className={td}>{r.kind === 'zero' ? 'zero' : r.kind}</td><td className={td}>{r.kind === 'wire' ? r.place : '—'}</td><td className={td}>{r.kind === 'wire' ? `${r.angle}°` : '—'}</td><td className={td}>{r.psr.toFixed(1)}</td><td className={td}>{r.csr}</td><td className={td}>{r.obs.toFixed(2)}</td><td className="px-1.5 py-0.5 text-amber-200">{r.note}</td></tr>)}</tbody></table>
      )}
      <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Board scale readings (mm)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="length-rows">{l.length ? l.map((r) => `${r.clamp} ${r.mm.toFixed(1)}`).join('  ·  ') : <span className="text-[11px] text-slate-500">None yet. Read each clamp: where the wire enters it.</span>}</div>
      <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Zeros of the meters (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.meter === 'am' ? 'A' : 'V'}${r.range + 1} ${r.div.toFixed(2)}${r.current ? '*' : ''}`).join('  ·  ') : <span className="text-[11px] text-slate-500">None yet. With the plug out, read what each needle says.</span>}</div>
    </div>
  );
}

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const sci = (x, dp = 2) => (Number.isFinite(x) ? `${(x * 1e7).toFixed(dp)} × 10⁻⁷` : '—');
function Results() {
  const a = useResistivity((s) => s.analysis); const revealed = useResistivity((s) => s.revealed); const key = useResistivity((s) => `${s.rows.length}|${s.p.w.which}`);
  const truth = useMemo(() => (revealed ? useResistivity.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const rowsOf = useMemo(() => (revealed ? useResistivity.getState().rows.filter((r) => r.wire === useResistivity.getState().p.w.which) : []), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const meanT = rowsOf.length ? rowsOf.reduce((x, r) => x + r.truth.T, 0) / rowsOf.length : NaN;
  const pc = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
        <li>Resistance R {a.byFit ? '(slope of V against I)' : '(mean of V/I)'}: <span className="font-mono" data-probe="res-R">{Number.isFinite(a.R) ? `${a.R.toFixed(2)} ± ${Number.isFinite(a.dR) ? a.dR.toFixed(2) : '—'} Ω` : '—'}</span> <span className="text-slate-500">from {a.used} reading{a.used === 1 ? '' : 's'}</span></li>
        <li>Diameter D: <span className="font-mono" data-probe="res-D">{Number.isFinite(a.Dmm) ? `${a.Dmm.toFixed(3)} ± ${a.dD.toFixed(3)} mm` : '—'}</span> <span className="text-slate-500">from {a.nD} reading{a.nD === 1 ? '' : 's'}{Number.isFinite(a.zeroG) ? `, zero error ${a.zeroG >= 0 ? '+' : '−'}${Math.abs(a.zeroG).toFixed(2)} mm` : ', no zero error taken'}</span></li>
        <li>Length L: <span className="font-mono" data-probe="res-L">{Number.isFinite(a.L) ? `${a.L.toFixed(1)} ± ${a.dL.toFixed(1)} mm` : '—'}</span></li>
        <li>Resistivity ρ = R π D² / 4L: <span className="font-mono text-sky-200" data-probe="res-rho">{Number.isFinite(a.rho) ? `${sci(a.rho)} ± ${(a.drho * 1e7).toFixed(2)} × 10⁻⁷ Ω m` : '—'}</span></li>
      </ul>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          <div>Resistivity {sci(truth.rho)} Ω m → you found {Number.isFinite(a.rho) ? `${sci(a.rho)} (${pc(a.rho, truth.rho)})` : 'nothing yet'}.</div>
          <div>Diameter {truth.d.toFixed(3)} mm{Number.isFinite(a.Dmm) ? ` → ${pc(a.Dmm, truth.d)}, which is ${pc(a.Dmm ** 2, truth.d ** 2)} in D²` : ''} · length {truth.L.toFixed(1)} mm{Number.isFinite(a.L) ? ` → ${pc(a.L, truth.L)}` : ''}.</div>
          <div>R at 20 °C {truth.R20.toFixed(2)} Ω{Number.isFinite(a.R) ? ` → ${pc(a.R, truth.R20)}` : ''}; the wire averaged {Number.isFinite(meanT) ? meanT.toFixed(0) : '—'} °C during your readings (α = {truth.alpha.toExponential(1)} per K).</div>
          <div>Zero errors: gauge {truth.zeroGauge >= 0 ? '+' : '−'}{Math.abs(truth.zeroGauge).toFixed(2)} mm · ammeter {truth.zeroA.toFixed(2)} div · voltmeter {truth.zeroV.toFixed(2)} div. Scale factors: ammeter {truth.gainA.toFixed(3)}, voltmeter {truth.gainV.toFixed(3)}.</div>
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
  store: useResistivity,
  Scene: ResistivityBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,191,36,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    const live = s.sol.src > 1e-6;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Join the parts as the diagram shows: eliminator, key, rheostat, ammeter and wire in series, the voltmeter across the wire. Click a binding post on the bench, then another — or choose the two ends in Wiring.' };
    if (!live && s.p.key.closed) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The circuit is broken somewhere: a lead is missing or on the wrong post. Follow it round from the red terminal of the eliminator.' };
    if (!live) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Before you put it in: the largest ranges, the rheostat at its largest resistance, and the leads against the diagram. Note the zero of each meter now.' };
    if (s.p.w.T > 60) return { key: 'hot', tone: 'warn', title: 'The wire is getting hot', detail: 'Its resistance is rising with its temperature, and V/I with it. Take the plug out between readings and let it cool.' };
    return { key: 'live', tone: 'ok', title: 'Current is flowing', detail: 'Wait until the needles stop, read each from straight on (the needle and its image in the mirror strip together), then take the plug out.' };
  },

  controls: [
    {
      id: 'wire', type: 'segmented', label: 'Wire on the board', get: (s) => s.p.w.which, set: 'setWire',
      options: WIRE_IDS.map((id) => ({ value: id, label: WIRES[id].label, hint: `SWG ${WIRES[id].swg}` })),
      note: (s) => `${WIRES[s.p.w.which].label} wire, SWG ${WIRES[s.p.w.which].swg}. Change it only with the plug out.`,
    },
    { id: 'supply', type: 'segmented', label: 'Eliminator output', get: (s) => VOLTS[s.p.bat.k], set: 'setSupply', options: VOLTS.map((v) => ({ value: v, label: `${v} V` })), note: () => 'Fused at 2 A. A larger voltage gives a larger current — and a hotter wire.' },
    { id: 'key', type: 'segmented', label: 'Plug key', get: (s) => (s.p.key.closed ? 'closed' : 'open'), set: 'setKey', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    {
      id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % from end A`,
      note: () => 'Between end A and the slider is the part of the winding in the circuit if you wire A and the slider rod. 30 Ω, rated 1.5 A.',
    },
    { id: 'am-range', type: 'segmented', label: 'Ammeter range', get: (s) => s.p.am.range, set: 'setAmRange', options: DEFS[3].ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), note: (s) => `${DEFS[3].ranges[s.p.am.range].div} divisions on the scale in use; its coil has a resistance of its own.` },
    { id: 'vm-range', type: 'segmented', label: 'Voltmeter range', get: (s) => s.p.vm.range, set: 'setVmRange', options: DEFS[4].ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })), note: (s) => `${DEFS[4].ranges[s.p.vm.range].div} divisions on the scale in use; ${DEFS[4].rPerV / 1000} kΩ per volt.` },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and a needle seems to slide over its scale: parallax. The mirror strip shows when you are straight on.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed} times faster than the clock on the wall: a wire takes about 20 s to warm.`), observable: false },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'gauge', type: 'group', label: 'Screw gauge',
      children: [
        { id: 'gauge-wire', type: 'segmented', label: 'Between the jaws', get: (s) => (s.gauge.inJaws ? 'wire' : 'out'), set: 'setInJaws', options: [{ value: 'out', label: 'Nothing' }, { value: 'wire', label: 'The wire' }] },
        { id: 'gauge-opening', type: 'slider', min: 0, max: 1.2, step: 0.005, get: (s) => s.gauge.opening, set: 'setOpening', label: () => 'Thimble', accent: 'bg-gradient-to-r from-slate-700 to-slate-400', note: () => 'Turn it in until the ratchet clicks. Turning it back first and then in again is not the same as stopping short.' },
        { id: 'gauge-ratchet', type: 'segmented', label: 'Ratchet', get: (s) => (s.gauge.ratchet ? 'on' : 'off'), set: 'setRatchet', options: [{ value: 'on', label: 'Use it' }, { value: 'off', label: 'Turn by the thimble' }] },
        { id: 'gauge-place', type: 'segmented', label: 'Place along the wire', get: (s) => s.gauge.place, set: 'setPlace', options: [0, 1, 2, 3].map((k) => ({ value: k, label: `${k + 1}` })) },
        { id: 'gauge-angle', type: 'segmented', label: 'Wire turned to', get: (s) => s.gauge.angle, set: 'setAngle', options: [{ value: 0, label: '0°' }, { value: 90, label: '90°' }], note: () => 'A wire is not exactly round, nor the same all along.' },
        { id: 'gauge-actions', type: 'actions', items: [
          { id: 'gauge-close', label: 'Close the jaws', run: 'closeJaws', tone: 'ghost' },
          { id: 'read-gauge', label: 'Record the reading', run: 'readGauge', tone: 'primary', title: 'Writes down the two scales as you now see them' },
          { id: 'clear-gauge', label: 'Clear these', run: 'clearGauge', tone: 'ghost' },
        ] },
      ],
    },
    {
      id: 'length', type: 'group', label: 'Length of the wire',
      children: [
        { id: 'length-clamp', type: 'segmented', label: 'Read the scale at the', get: (s) => s.clamp, set: 'setClamp', options: [{ value: 'A', label: 'left clamp' }, { value: 'B', label: 'right clamp' }] },
        { id: 'length-actions', type: 'actions', items: [
          { id: 'read-length', label: 'Record the reading', run: 'readLength', tone: 'primary', title: 'Where the wire enters the clamp, to half a millimetre' },
          { id: 'clear-lengths', label: 'Clear these', run: 'clearLengths', tone: 'ghost' },
        ] },
      ],
    },
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note the zero of each meter', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does each needle stand with no current?' },
        { id: 'read-meters', label: 'Record I and V', run: 'readMeters', tone: 'good', title: 'Reads both needles at this instant' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'dial-am', type: 'custom', Component: AmDial },
    { id: 'dial-vm', type: 'custom', Component: VmDial },
    { id: 'gauge-window', type: 'custom', Component: GaugeWindow },
    { id: 'length-window', type: 'custom', Component: LengthWindow },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-wire', label: 'Wire', value: (s) => `${WIRES[s.p.w.which].label}, SWG ${WIRES[s.p.w.which].swg}` },
        { id: 'r-supply', label: 'Eliminator', value: (s) => `${VOLTS[s.p.bat.k]} V${s.p.bat.blown ? ' — fuse blown' : ''}` },
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-slider', label: 'Rheostat', value: (s) => `slider has ${rheoWord(s.p.rh.x)} on its A side`, hint: 'Which terminals you have wired decides what that means' },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${DEFS[3].ranges[s.p.am.range].fs} A · voltmeter 0–${DEFS[4].ranges[s.p.vm.range].fs} V` },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-feel', label: 'The wire feels', value: (s) => feel(s.p.w.T), hint: 'A finger on it tells you what a thermometer would' },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
        { id: 'r-gauge', label: 'Screw gauge', value: (s) => `${s.gauge.inJaws ? 'wire' : 'no wire'} · place ${s.gauge.place + 1} · ${s.gauge.angle}° · ratchet ${s.gauge.ratchet ? 'on' : 'off'}` },
        { id: 'r-clamp', label: 'Scale shows', value: (s) => `the ${s.clamp === 'A' ? 'left' : 'right'} clamp` },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'iv', type: 'plot', title: 'V against I (corrected for the zeros you found)', series: (s) => s.analysis.series, xLabel: 'I / A', yLabel: 'V / V', height: 170 },
    { id: 'notebook', type: 'custom', Component: Notebook },
  ],

  table: {
    columns: [['n', '#'], ['wire', 'Wire'], ['fsA', 'A range / A'], ['ia', 'Ammeter / div'], ['I', 'I / A'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['V', 'V / V'], ['ratio', 'V/I / Ω'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-A01-resistivity.csv',
    empty: 'Wire the circuit and note the zero of each meter with the plug out. Put the plug in, set the rheostat, wait for the needles, and record I and V; take the plug out between readings. Then the diameter with the screw gauge (its zero error first) and the length against the board scale.',
  },
};

export default spec;
