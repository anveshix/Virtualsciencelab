/** The interface for XII-PHY-B09, as data: the bench, the wiring, the two circuits, the meters, the notebook and the characteristic it draws. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { makeGalvPanels } from '../../../../shared/galv/GalvPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { decMarked } from '../../../../shared/circuit/parts.js';
import { connected, voltmeterPosition } from '../../../../shared/diode/diodeKit.js';
import { CFG, DEFS, DIODES, SUPPLY, VT, iMax, meterDef } from './engine/diode.js';
import { useDiode, BENCH, junctionV } from './engine/useDiode.js';
import { DiodeBench } from './three/DiodeBench.jsx';

const MaDial = makeDial(useDiode, DEFS, 'ma');
const UaDial = makeDial(useDiode, DEFS, 'ua');
const VfDial = makeDial(useDiode, DEFS, 'vf');
const VrDial = makeDial(useDiode, DEFS, 'vr');
const LeadList = makeLeadList(useDiode, DEFS);
const PR = DEFS.find((d) => d.id === 'pr');
const { BoxesPanel } = makeGalvPanels(useDiode, { boxes: [['pr', PR, 'Protective resistor R', 0]] });
const SPEEDS = [0, 1, 4, 10, 30];
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const POS_WORD = { diode: 'the diode alone', 'diode+meter': 'the diode and the ammeter', other: 'more than that', none: 'nothing yet' };
const f = (x, dp = 2) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
const pinned = (s, id) => { const n = meterDef(id).ranges[s.p[id].range].div; const th = s.p[id].theta; return th >= 0.97 * n ? 'high' : th <= 0.03 * n ? 'low' : null; };
const vposOf = (s) => voltmeterPosition(s.leads, s.vm, [s.am]);

/* ── The two circuits ─────────────────────────────────────────────────────────────────────────────── */
const Dot = ({ x, y }) => <circle cx={x} cy={y} r={3} fill="#cbd5e1" />;
function Diagram() {
  const bias = useDiode((s) => s.bias); const rev = bias === 'reverse'; const L = '#cbd5e1';
  const tri = rev ? '316,128 316,152 286,140' : '286,128 286,152 316,140'; const bar = rev ? 286 : 316;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="diagram">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The {bias} circuit — the divider sets the voltage; the protective resistor keeps the diode alive</div>
      <svg viewBox="0 0 480 236" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label={`Eliminator, key K and the rheostat across it as a potential divider; from end A to the slider, the protective resistor, the ${rev ? 'microammeter' : 'milliammeter'} and the diode in series, ${rev ? 'turned round so that its band is at the positive side' : 'its band at the negative side'}; the voltmeter across ${rev ? 'the diode and the microammeter together' : 'the diode alone'}`}>
        <g stroke={L} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 40 H84 M108 40 H150 M300 40 H424 V204 H36 V110 M36 40 V92" /><path d="M84 40 L106 24" /><path d="M24 96 H48" /><path d="M30 106 H42" strokeWidth={4} />
          <rect x={150} y={30} width={150} height={20} /><path d="M235 86 V52 M229 62 L235 52 L241 62" />
          <path d="M126 40 V140 H146 M206 140 H224 M256 140 H286" /><rect x={146} y={130} width={60} height={20} /><circle cx={240} cy={140} r={16} />
          <path d={`M${bar} 126 V154`} strokeWidth={2.4} /><path d="M316 140 H342 H390 V86 H235" /><polygon points={tri} fill="rgba(203,213,225,0.15)" />
          {rev ? <path d="M224 140 V186 H300 M328 186 H342 V140" /> : <path d="M286 140 V186 H300 M328 186 H342 V140" />}<circle cx={314} cy={186} r={14} />
        </g>
        <Dot x={84} y={40} /><Dot x={108} y={40} /><Dot x={126} y={40} />{rev ? <Dot x={224} y={140} /> : <Dot x={286} y={140} />}<Dot x={342} y={140} />
        <g fill={L} fontSize={17} textAnchor="middle">
          <text x={96} y={62}>K</text><text x={225} y={20}>rheostat</text><text x={146} y={68}>A</text><text x={304} y={68}>B</text><text x={246} y={86} textAnchor="start">C</text>
          <text x={176} y={172}>R</text><text x={240} y={146}>{rev ? 'µA' : 'mA'}</text><text x={314} y={191}>V</text><text x={rev ? 286 : 316} y={118}>band</text>
          <text x={36} y={228} textAnchor="start">+ eliminator −</text>
        </g>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">{rev
        ? 'Turn the diode round (or swap its two leads) and change to the microammeter: a reverse diode passes microamperes, and the voltmeter that reads to 15 V goes across the diode and the microammeter together — across the diode alone it would pass more current than the diode does.'
        : 'The positive side goes to the diode’s p end (the one without the band). The milliammeter is in series; the voltmeter goes directly across the diode, because a forward diode is a small resistance. Start with the slider at A and everything on its largest range.'}</div>
    </div>
  );
}

/* ── What the set-up allows, and what the meters are ──────────────────────────────────────────────── */
function Working() {
  const dk = useDiode((s) => s.dk); const E = useDiode((s) => SUPPLY[s.p.bat.k]); const R = useDiode((s) => decMarked(PR, s.p.pr.digits)); const bias = useDiode((s) => s.bias);
  const o = DIODES[dk]; const I = iMax({ E, R, dk }); const rev = bias === 'reverse';
  const over = rev ? Boolean(o.bv) && E > 0.95 * o.bv : I > 0.03 || I > o.rating;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="working">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What this set-up allows — {bias}</div>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-slate-200">
        <div>Supply and protective resistor</div><div className="font-mono text-sky-200" data-probe="w-supply">{E} V, {R} Ω</div>
        {rev ? (
          <>
            <div>Most voltage the divider could put across the diode</div><div className={`font-mono ${over ? 'text-rose-300' : 'text-sky-200'}`} data-probe="w-imax">{E} V</div>
            <div>The {o.label} in reverse</div><div className="font-mono text-slate-300" data-probe="w-rating">{o.bv ? `breaks down near ${o.bv} V` : 'blocks far beyond 15 V'}</div>
          </>
        ) : (
          <>
            <div>Most current the divider could force through the diode</div><div className={`font-mono ${over ? 'text-rose-300' : 'text-sky-200'}`} data-probe="w-imax">{f(I * 1e3, 1)} mA</div>
            <div>What the {o.label} is made for</div><div className="font-mono text-slate-300" data-probe="w-rating">{f(o.rating * 1e3, 0)} mA forward</div>
          </>
        )}
      </div>
      {over ? <div className="mt-1 text-[12px] text-rose-200" data-probe="w-warn">{rev ? `The ${o.label} fails in reverse a little above ${o.bv} V, and everything in the loop takes the current: set the eliminator lower, or stop the slider short.` : `${I > o.rating ? `With the divider at its top that is more than the ${o.label} is made for` : 'That is more than the milliammeter reads'}: raise the protective resistor, or lower the supply, before the plug goes in.`}</div> : null}
      <div className="mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What is printed on the meters</div>
      <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px] text-slate-300" data-probe="w-meters">
        <div>Milliammeter 0–30 mA</div><div className="font-mono">30 divisions, 3.3 Ω</div>
        <div>Milliammeter 0–3 mA</div><div className="font-mono">30 divisions, 33 Ω</div>
        <div>Microammeter 0–50 µA</div><div className="font-mono">50 divisions, 2000 Ω</div>
        <div>Voltmeters</div><div className="font-mono">10 kΩ per volt: 10 kΩ on 1 V, 30 kΩ on 3 V, 150 kΩ on 15 V</div>
        <div>Thermal voltage kT/q, room temperature</div><div className="font-mono">{f(VT * 1e3, 1)} mV</div>
      </div>
    </div>
  );
}

/* ── The characteristic, on one pair of axes ──────────────────────────────────────────────────────── */
const VMAX_F = { si: 1, ge: 0.8, led: 2.5 };
function Characteristic() {
  const a = useDiode((s) => s.analysis); const id = useDiode((s) => DIODES[s.dk].id);
  const W = 340; const H = 252; const x0 = 112; const y0 = 150; const vF = VMAX_F[id]; const pxF = (W - 12 - x0) / vF; const pxR = (x0 - 24) / 12; const mA = 4.5; const uA = 9.5;
  const X = (V, rev) => x0 + (rev ? -V * pxR : V * pxF);
  const Y = (I, rev) => Math.min(H - 6, Math.max(6, rev ? y0 + I * 1e6 * uA : y0 - I * 1e3 * mA));
  const ax = '#64748b'; const tx = '#94a3b8';
  const path = (pts, rev) => pts.filter(([V]) => V <= (rev ? 12 : vF)).map(([V, I]) => `${X(V, rev).toFixed(1)},${Y(I, rev).toFixed(1)}`).join(' ');
  const k = a.knee;
  return (
    <div className="mb-3" data-probe="iv-wrap">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">Your characteristic: forward current in mA above the axis, reverse current in µA below it (note the two scales)</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-white/5 bg-black/20" role="img" aria-label="Current against voltage for the diode, forward bias to the right and above, reverse bias to the left and below" data-probe="iv-plot">
        <line x1={20} x2={W - 8} y1={y0} y2={y0} stroke={ax} /><line x1={x0} x2={x0} y1={6} y2={H - 6} stroke={ax} />
        {[10, 20, 30].map((m) => <g key={m}><line x1={x0 - 3} x2={x0 + 3} y1={Y(m * 1e-3, false)} y2={Y(m * 1e-3, false)} stroke={ax} /><text x={x0 - 6} y={Y(m * 1e-3, false) + 3} textAnchor="end" fontSize="9" fill={tx}>{m}</text></g>)}
        {[5, 10].map((u) => <g key={u}><line x1={x0 - 3} x2={x0 + 3} y1={Y(u * 1e-6, true)} y2={Y(u * 1e-6, true)} stroke={ax} /><text x={x0 - 6} y={Y(u * 1e-6, true) + 3} textAnchor="end" fontSize="9" fill={tx}>−{u}</text></g>)}
        {(id === 'led' ? [0.5, 1, 1.5, 2, 2.5] : id === 'ge' ? [0.2, 0.4, 0.6, 0.8] : [0.25, 0.5, 0.75, 1]).map((v) => <g key={v}><line y1={y0 - 3} y2={y0 + 3} x1={X(v, false)} x2={X(v, false)} stroke={ax} /><text x={X(v, false)} y={y0 - 6} textAnchor="middle" fontSize="9" fill={tx}>{v}</text></g>)}
        {[4, 8, 12].map((v) => <g key={v}><line y1={y0 - 3} y2={y0 + 3} x1={X(v, true)} x2={X(v, true)} stroke={ax} /><text x={X(v, true)} y={y0 - 6} textAnchor="middle" fontSize="9" fill={tx}>−{v}</text></g>)}
        <text x={W - 10} y={y0 + 14} textAnchor="end" fontSize="9.5" fill="#cbd5e1">V (volts)</text><text x={x0 + 6} y={14} fontSize="9.5" fill="#cbd5e1">I (mA)</text><text x={x0 + 6} y={H - 8} fontSize="9.5" fill="#cbd5e1">I (µA)</text>
        {a.model ? <><polyline fill="none" stroke="#34d399" strokeOpacity="0.7" strokeDasharray="4 3" strokeWidth="1.3" points={path(a.model.fwd, false)} /><polyline fill="none" stroke="#34d399" strokeOpacity="0.7" strokeDasharray="4 3" strokeWidth="1.3" points={path(a.model.rev, true)} /></> : null}
        {k ? <><line x1={X(k.V, false)} y1={y0} x2={X(k.Vmax, false)} y2={Y(k.a + k.b * k.Vmax, false)} stroke="#38bdf8" strokeOpacity="0.6" strokeDasharray="4 3" strokeWidth="1.2" /><path d={`M${X(k.V, false)} ${y0 - 5} l4 5 l-4 5 l-4 -5 z`} fill="#fde047" data-probe="knee-mark" /></> : null}
        {a.fwd.map((p, i) => <circle key={`f${i}`} data-q="fwd" cx={X(p.V, false)} cy={Y(p.I, false)} r={3} fill="#38bdf8" />)}
        {a.rev.map((p, i) => <circle key={`r${i}`} data-q="rev" cx={X(p.V, true)} cy={Y(p.I, true)} r={3} fill="#fbbf24" />)}
      </svg>
    </div>
  );
}

/* ── What the notebook comes to ───────────────────────────────────────────────────────────────────── */
const eng = (x, unit) => { const ax = Math.abs(x); return ax >= 1 ? `${f(x, 2)} ${unit}` : ax >= 1e-3 ? `${f(x * 1e3, 2)} m${unit}` : ax >= 1e-7 ? `${f(x * 1e6, 2)} µ${unit}` : `${f(x * 1e9, 1)} n${unit}`; };
const SHORT = { ma: 'milliammeter', ua: 'microammeter', vf: '1 V / 3 V voltmeter', vr: '15 V voltmeter' };
function Results() {
  const a = useDiode((s) => s.analysis); const revealed = useDiode((s) => s.revealed); const dk = useDiode((s) => s.dk);
  const key = useDiode((s) => `${s.rows.length}|${s.dk}|${s.analysis.fwd.length}`);
  const truth = useMemo(() => (revealed ? useDiode.getState().truth() : null), [revealed, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const o = DIODES[dk]; const zs = Object.entries(a.zeros);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to — {o.label}</div>
      {a.used ? (
        <div className="mt-1 space-y-0.5 text-[12px] text-slate-200">
          <div data-probe="res-counts">{a.fwd.length} forward and {a.rev.length} reverse readings used{a.left ? `, ${a.left} left out` : ''}{a.other ? `, ${a.other} for another diode` : ''}.</div>
          {a.knee ? <div data-probe="res-knee">Knee, by running the steep part ({a.knee.n} readings, {f(a.knee.Imin * 1e3, 1)} to {f(a.knee.Imax * 1e3, 1)} mA) back to the voltage axis: <span className="font-mono text-amber-200">{f(a.knee.V, 3)} V</span>.</div> : <div className="text-slate-400">The knee needs three forward readings on the steep part, above 5 mA.</div>}
          {a.op ? <div data-probe="res-op">At {f(a.op.I * 1e3, 2)} mA, {f(a.op.V, 3)} V: static resistance V ÷ I = <span className="font-mono text-sky-200">{f(a.op.rdc, 1)} Ω</span>; dynamic resistance ΔV ÷ ΔI across its neighbours = <span className="font-mono text-sky-200">{f(a.op.rac, 1)} Ω</span>.{a.op.th ? <span className="text-slate-400"> The junction alone is n V<sub>T</sub> ÷ I = {f(a.op.th, 1)} Ω with your n{a.op.rac - a.op.th > 0.4 ? `; the other ${f(a.op.rac - a.op.th, 1)} Ω is the bulk of the crystal and its contacts` : '; nothing is left over for the bulk of the crystal that you can see'}.</span> : null}</div> : null}
          {a.eta ? <div data-probe="res-eta">The bend ({a.eta.pts} readings, {f(a.eta.lo * 1e3, 2)} to {f(a.eta.hi * 1e3, 2)} mA): ln I rises {f(a.eta.b, 1)} per volt, so the ideality factor n = 1 ÷ (slope × {f(VT * 1e3, 1)} mV) = <span className="font-mono text-violet-200">{f(a.eta.n, 2)}</span>, and I<sub>0</sub> = <span className="font-mono text-violet-200">{eng(a.eta.I0, 'A')}</span>.</div> : null}
          {a.revAt ? <div data-probe="res-rev">Reverse: {eng(a.revAt.I, 'A')} at {f(a.revAt.V, 1)} V.</div> : null}
          {zs.length ? <div className="text-slate-400" data-probe="res-zeros">Rests taken off: {zs.map(([m, z]) => `${SHORT[m]} ${eng(z, meterDef(m).kind === 'voltmeter' ? 'V' : 'A')}`).join('; ')}.</div> : null}
        </div>
      ) : <div className="mt-1 text-[12px] text-slate-400">Wire the circuit, note where the needles rest with the key out, then record pairs of readings from nothing up to 30 mA, and from nothing down to about −10 V.</div>}
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((x) => <li key={x}>{x}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was ({truth.diode.label})</div>
          <div>Ideality factor n = {truth.diode.n}, saturation current {eng(truth.diode.is, 'A')} at 25 °C, bulk resistance {truth.diode.rs} Ω, a leakage of {eng(truth.diode.leak, 'Ω')} across the junction. At the last reading it was at {f(truth.T, 1)} °C.</div>
          {truth.kneeModel && a.knee ? <div>The same extrapolation, on the diode itself at the currents of your readings, gives {f(truth.kneeModel.V, 3)} V (you got {f(a.knee.V, 3)} V): the knee is a construction, not a point, and it moves with the choice of line.</div> : null}
          {truth.etaModel && a.eta ? <div>The same fit on the diode itself gives n = {f(truth.etaModel.n, 2)} where the junction has {truth.diode.n}: the bulk resistance ({truth.diode.rs} Ω) adds I·R to the voltage and makes the bend look less steep.</div> : null}
          <div>The meters were not perfect: zero errors {['ma', 'ua', 'vf', 'vr'].map((m) => `${f(truth.meters[m].zero, 2)}`).join(', ')} divisions on the milliammeter, microammeter, 1/3 V and 15 V voltmeters; scales {['ma', 'ua', 'vf', 'vr'].map((m) => `${f((truth.meters[m].gain - 1) * 100, 1)} %`).join(', ')} off. The protective box was really {f(truth.protect, 1)} Ω.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useDiode,
  Scene: DiodeBench,
  camera: CFG.camera,
  fog: [22, 46],
  glow: 'rgba(251,113,133,0.05)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'Wire the circuit that the diagram shows: the eliminator through the key to the whole rheostat, a divider; from end A to the slider the protective resistor, the milliammeter and the diode in series; the voltmeter across the diode. Then check the slider is at A.' };
    if (!s.p.k1.closed) return { key: 'k1-out', tone: 'info', title: 'The plug is out', detail: 'Note where each needle rests. Check the slider is at end A, the protective resistor is not zero, the diode faces the way you mean it to (the band is its negative end), and both meters are on their largest range. Then put the plug in.' };
    const Vd = junctionV(s); const Id = Math.abs((s.sol.cur['d:D'] ?? 0) + (s.sol.cur['d:leak'] ?? 0));
    if (s.sol.src < 1e-6 || (Math.abs(Vd) < 1e-3 && Id < 1e-9)) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but nothing reaches the diode', detail: 'Either the slider is at zero, or the circuit is broken somewhere: a lead is missing or on the wrong post.' };
    const wa = connected(s.leads, s.am); const wv = connected(s.leads, s.vm);
    if (wa && pinned(s, s.am) === 'high') return { key: 'a-off', tone: 'warn', title: 'The ammeter needle is against its far stop', detail: 'More current than the meter is made for: turn the slider back, or raise the protective resistor. A needle slammed against the stop bends.' };
    if (wv && pinned(s, s.vm) === 'high') return { key: 'v-off', tone: 'warn', title: 'The voltmeter needle is against its far stop', detail: 'More voltage than its range: use the larger range (or the 15 V meter) — never the smaller one first.' };
    if ((wa && pinned(s, s.am) === 'low' && (s.sol.cur[`${s.am}:R`] ?? 0) < -1e-7) || (wv && pinned(s, s.vm) === 'low' && (s.sol.node[`${s.vm}.+`] ?? 0) - (s.sol.node[`${s.vm}.-`] ?? 0) < -0.01)) return { key: 'backwards', tone: 'warn', title: 'A meter is connected the wrong way round', detail: 'Its needle is pressing against the zero stop. Current enters an ammeter at the red terminal; the red terminal of a voltmeter goes to the higher potential.' };
    if (Vd >= 0) return { key: 'forward', tone: 'ok', title: `Forward bias: ${Id > 5e-3 ? 'the diode is conducting' : Id > 1e-4 ? 'the diode is just beginning to conduct' : 'hardly any current yet'}`, detail: 'Raise the slider a little at a time and wait for the needles to settle. Take many readings where the current starts to rise, and go up to about 30 mA — never beyond it.' };
    return { key: 'reverse', tone: 'ok', title: 'Reverse bias: the diode blocks', detail: 'Only a trickle of current. Use the microammeter, the voltmeter that reads to 15 V across the diode and the microammeter together, and go up to about 10 V — an LED will not take much more than 5 V.' };
  },

  controls: [
    { id: 'diode', type: 'segmented', label: 'Diode in the holder', get: (s) => s.dk, set: 'setDiode', options: DIODES.map((o, k) => ({ value: k, label: o.short.replace(' ', '\u00a0') })), note: (s) => `${DIODES[s.dk].label.replace(/^./, (c) => c.toUpperCase())}. Change it, or replace a failed one, only with the key out.` },
    { id: 'bias', type: 'segmented', label: 'I am working on', get: (s) => s.bias, set: 'setBias', options: [{ value: 'forward', label: 'Forward bias' }, { value: 'reverse', label: 'Reverse bias' }], note: () => 'This chooses the diagram and the limits shown beside it; you wire the bench yourself.' },
    { id: 'volts', type: 'segmented', label: 'Battery eliminator', get: (s) => s.p.bat.k, set: 'setVolts', options: SUPPLY.map((v, k) => ({ value: k, label: `${v} V` })), note: () => 'Fused at 1.5 A. The knee of a silicon diode is a few tenths of a volt; an LED’s is nearly two.' },
    { id: 'slider', type: 'slider', min: 0, max: 1, step: 0.0025, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-rose-400', label: (s) => `Divider slider — ${(s.p.rh.x * 100).toFixed(1)} % from end A`, note: () => '50 Ω, rated 1.5 A. At end A the output is zero; at B it is the whole supply.' },
    { id: 'k1', type: 'segmented', label: 'Plug key', get: (s) => (s.p.k1.closed ? 'closed' : 'open'), set: 'setK1', options: [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }] },
    { id: 'am', type: 'segmented', label: 'Read the ammeter', get: (s) => s.am, set: 'setAm', options: [{ value: 'ma', label: 'Milliammeter' }, { value: 'ua', label: 'Microammeter' }], note: () => 'The notebook takes the reading of the one you choose here: it has to be the one in your circuit.' },
    { id: 'ma-range', type: 'segmented', label: 'Milliammeter range', when: (s) => s.am === 'ma', get: (s) => s.p.ma.range, set: 'setMaRange', options: [{ value: 0, label: '0–30 mA' }, { value: 1, label: '0–3 mA' }], note: () => '3.3 Ω on the larger range, 33 Ω on the smaller.' },
    { id: 'vm', type: 'segmented', label: 'Read the voltmeter', get: (s) => s.vm, set: 'setVm', options: [{ value: 'vf', label: '1 V / 3 V' }, { value: 'vr', label: '15 V' }] },
    { id: 'vf-range', type: 'segmented', label: 'Voltmeter range', when: (s) => s.vm === 'vf', get: (s) => s.p.vf.range, set: 'setVfRange', options: [{ value: 0, label: '0–1 V' }, { value: 1, label: '0–3 V' }], note: () => '10 kΩ on 1 V, 30 kΩ on 3 V. A needle slammed against the stop bends.' },
    { id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye', options: [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], note: () => 'Look from the side and each needle seems to move against its scale.' },
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Needles settle in a few seconds; a junction takes ten or twenty seconds to warm (now ×${s.speed}).`) },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'flip', label: 'Turn the diode round', run: 'flipDiode', tone: 'ghost', title: 'With the key out: the band, which marks the negative end, goes to the other clip' },
        { id: 'read-zeros', label: 'Note where the needles rest', run: 'readZeros', tone: 'ghost', title: 'With the plug out: where does each needle stand with no current?' },
        { id: 'read-point', label: 'Record both readings', run: 'readPoint', tone: 'good', title: 'Writes down the voltmeter and the ammeter you have chosen, as they stand' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table' },
        { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Every lead off, every part as new; your notebook stays' },
        { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    { id: 'diagram', type: 'custom', Component: Diagram },
    { id: 'working', type: 'custom', Component: Working },
    { id: 'dial-ma', type: 'custom', when: (s) => s.am === 'ma', Component: MaDial },
    { id: 'dial-ua', type: 'custom', when: (s) => s.am === 'ua', Component: UaDial },
    { id: 'dial-vf', type: 'custom', when: (s) => s.vm === 'vf', Component: VfDial },
    { id: 'dial-vr', type: 'custom', when: (s) => s.vm === 'vr', Component: VrDial },
    { id: 'boxes', type: 'custom', Component: BoxesPanel },
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-diode', label: 'Diode', value: (s) => DIODES[s.dk].label },
        { id: 'r-orient', label: 'Band (the negative end) at', value: (s) => (s.p.d.burnt ? 'failed' : s.p.d.flip ? 'the left clip' : 'the right clip') },
        { id: 'r-bias', label: 'Working on', value: (s) => `${s.bias} bias` },
        { id: 'r-supply', label: 'Eliminator', value: (s) => `${SUPPLY[s.p.bat.k]} V` },
        { id: 'r-slider', label: 'Divider slider', value: (s) => `${(s.p.rh.x * 100).toFixed(1)} % from end A` },
        { id: 'r-R', label: 'Protective box is marked', value: (s) => `${decMarked(PR, s.p.pr.digits)} Ω` },
        { id: 'r-k1', label: 'Plug key', value: (s) => (s.p.k1.closed ? 'plug in' : 'plug out') },
        { id: 'r-am', label: 'Reading the ammeter', value: (s) => `the ${s.am === 'ma' ? 'milliammeter' : 'microammeter'}${connected(s.leads, s.am) ? '' : ' (not wired)'}` },
        { id: 'r-vm', label: 'Reading the voltmeter', value: (s) => `the ${s.vm === 'vf' ? '1 V / 3 V' : '15 V'} voltmeter${connected(s.leads, s.vm) ? '' : ' (not wired)'}` },
        { id: 'r-ma-range', label: 'Milliammeter range', value: (s) => (s.p.ma.range === 0 ? '0–30 mA' : '0–3 mA') },
        { id: 'r-vf-range', label: '1 V / 3 V voltmeter range', value: (s) => (s.p.vf.range === 0 ? '0–1 V' : '0–3 V') },
        { id: 'r-vpos', label: 'The voltmeter is across', value: (s) => POS_WORD[vposOf(s)] },
        { id: 'r-temp', label: 'Diode temperature', value: (s) => `${s.p.d.T.toFixed(1)} °C` },
        { id: 'r-zeros', label: 'Rests noted', value: (s) => { const n = s.zeroRows.length / 4; return `${n} ${n === 1 ? 'set' : 'sets'}`; } },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-sel', label: 'Lead being set up', value: (s) => (s.sel.a || s.sel.b ? `${NAME[s.sel.a] ?? '…'} to ${NAME[s.sel.b] ?? '…'}` : 'none chosen') },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'iv', type: 'custom', Component: Characteristic },
    { id: 'semi', type: 'plot', title: 'ln (I / mA) against V — the bend of the forward curve; the line is fitted to your readings from 0.1 to 3 mA', series: (s) => s.analysis.semiSeries, xLabel: 'V (volts)', yLabel: 'ln (I / mA)', height: 170 },
    { id: 'results', type: 'custom', Component: Results },
  ],

  table: {
    columns: [['n', '#'], ['label', 'Diode'], ['dir', 'Bias'], ['V', 'V / volt'], ['Itxt', 'I'], ['rdc', 'V ÷ I / Ω'], ['vposLabel', 'Voltmeter across'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-B09-diode.csv',
    empty: 'Wire the forward circuit and note where the needles rest with the plug out. Raise the slider a little at a time and, after the needles have settled, record the voltmeter and the milliammeter together: many readings where the current starts to rise, up to 30 mA. Then turn the diode round, change to the microammeter and the 15 V voltmeter, and go down to about −10 V.',
  },
};

export default spec;
