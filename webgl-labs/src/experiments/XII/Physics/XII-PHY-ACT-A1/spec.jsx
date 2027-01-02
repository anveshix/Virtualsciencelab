/** The interface for XII-PHY-ACT-A1, as data: the circuit of the sheet, the bench, the wiring, the two supplies and the coil with its core, the two meters, the notebook of V and I and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { CFG, DEFS, COILS, DC, AC, AM, VM, CORE_NAMES, closest, supplyOf, fNominal, groupLabel, coreName } from './engine/coilbench.js';
import { useInductor, BENCH } from './engine/useInductor.js';
import { CoilBench } from './three/CoilBench.jsx';

const AmDial = makeDial(useInductor, DEFS, 'am');
const VmDial = makeDial(useInductor, DEFS, 'vm');
const LeadList = makeLeadList(useInductor, DEFS);
const SPEEDS = [0, 1, 4, 10, 30];
const AM_RH = DEFS.find((d) => d.id === 'rh').R;
const NAME = Object.fromEntries(BENCH.terminals.map((t) => [t.value, t.label.split(' — ')[0] + ' ' + t.value.split('.')[1].replace('-', '−')]));
const stateWord = { dead: 'dead — nothing flows', live: 'live — current flows', tripped: 'tripped — something has failed' };
const warmWord = (T) => (T > 70 ? 'too hot to hold' : T > 45 ? 'hot to the touch' : T > 33 ? 'warm' : 'cool');
const seg = (id, label, options, get, set, extra = {}) => ({ id, type: 'segmented', label, get, set, options, ...extra });

/* ── The circuit of the sheet, as a diagram ──────────────────────────────────────────────────── */
function Diagram() {
  const L = '#cbd5e1'; const W = 1.6;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 620 262" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Circuit diagram: a supply, key, optional rheostat and ammeter in series with the coil; a voltmeter across the coil" data-probe="diagram">
        <g stroke={L} strokeWidth={W} fill="none">
          <path d="M50 116 V60 H110 M150 60 H190 M290 60 H354 M386 60 H470 V100 M470 180 V220 H50 V164" />
          <path d="M470 100 H560 V124 M470 180 H560 V156" />
          <circle cx={50} cy={140} r={24} />
          <circle cx={110} cy={60} r={3} fill={L} /><circle cx={150} cy={60} r={3} fill={L} /><line x1={110} y1={60} x2={146} y2={44} />
          <rect x={190} y={48} width={100} height={24} strokeDasharray="5 4" />
          <circle cx={370} cy={60} r={16} /><circle cx={560} cy={140} r={16} />
          <path d="M470 100 a9 9 0 0 1 0 18 a9 9 0 0 1 0 18 a9 9 0 0 1 0 18 a9 9 0 0 1 0 8" strokeWidth={2.2} />
          <circle cx={470} cy={100} r={3.2} fill={L} /><circle cx={470} cy={180} r={3.2} fill={L} />
          <path d="M506 104 V176" strokeDasharray="2 5" strokeWidth={5} opacity={0.5} />
        </g>
        <g fill={L} fontSize={14} textAnchor="middle">
          <text x={50} y={137}>DC</text><text x={50} y={154}>or AC</text><text x={50} y={190} fontSize={12}>supply</text>
          <text x={130} y={34}>key K</text><text x={240} y={88}>rheostat</text><text x={240} y={104} fontSize={11}>(optional)</text><text x={370} y={65}>A</text><text x={370} y={36} fontSize={12}>ammeter</text>
          <text x={560} y={145}>V</text><text x={560} y={112} fontSize={12}>voltmeter</text><text x={524} y={145} fontSize={12}>coil</text><text x={524} y={162} fontSize={11}>+ core?</text>
        </g>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">Changing over to the other supply is two leads: the same loop works for both. The voltmeter is across the coil only, not across the ammeter as well.</div>
    </div>
  );
}

function Zeros() {
  const z = useInductor((s) => s.zeroRows);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Zero of each meter (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.meter === 'am' ? 'A' : 'V'}${r.range + 1} ${r.div.toFixed(2)}${r.current ? '*' : ''}`).join(' · ') : 'none noted'}</div>
    </div>
  );
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────── */
const pct = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
const meanOf = (rows, f) => rows.reduce((t, r) => t + f(r), 0) / rows.length;

/** What the bench really was for the readings of a group, and how each thing that was not in the sheet moved what the notebook found. */
function truthLines(g, rows) {
  const mine = rows.filter((r) => r.ok && (r.supply === 'dc' || r.supply === 'ac') && `${r.supply === 'dc' ? 'dc' : 'ac'}|${r.coil}` === `${g.supply}|${g.coil}` && (g.supply === 'dc' ? true : r.f === g.f) && coreName(g.core) === r.coreText);
  if (!mine.length) return [];
  const T = (f) => meanOf(mine, (r) => r.truth[f]); const out = [];
  const mA = (x) => `${(x * 1000).toFixed(x < 0.01 ? 2 : 1)} mA`;
  const place = g.at === 'coil'
    ? `The voltmeter took ${mA(T('Vvm') / T('Rv'))} through its ${T('Rv').toFixed(0)} Ω beside the coil’s ${mA(T('I'))}; the ammeter read ${mA(T('Iam'))}.`
    : g.at === 'am+coil' ? `The voltmeter read ${T('Vvm').toFixed(2)} V against the coil’s own ${T('V').toFixed(2)} V: the ammeter’s ${T('Ram').toFixed(2)} Ω${T('Xam') > 0.05 ? ` and ${T('Xam').toFixed(2)} Ω of reactance` : ''} were inside it.` : '';
  if (g.supply === 'dc') {
    out.push(`${groupLabel(g)}: the copper was ${T('R').toFixed(2)} Ω at ${T('T').toFixed(0)} °C${Number.isFinite(g.Z) ? ` → you found ${g.Z.toFixed(2)} (${pct(g.Z, T('R'))}). ${place}` : '.'}`);
  } else {
    const fr = T('f'); const w = 2 * Math.PI * fr;
    out.push(`${groupLabel(g)}: the coil was Z = ${T('Z').toFixed(2)} Ω: R = ${T('R').toFixed(2)} Ω, iron loss ${T('Rloss').toFixed(1)} Ω in series, X_L = ${(w * T('L')).toFixed(1)} Ω, so L = ${T('L').toFixed(4)} H at ${fr.toFixed(2)} Hz (the supply’s panel says ${g.f}).${Number.isFinite(g.Z) ? ` You found Z = ${g.Z.toFixed(2)} (${pct(g.Z, T('Z'))})${g.L ? ` and L = ${g.L.toFixed(4)} (${pct(g.L, T('L'))})` : ''}. ${place}` : ''}`);
    if (g.L) {
      const R = T('R'); const lArith = (g.Z - R) / (2 * Math.PI * g.f);
      out.push(`Had Z − R been subtracted as plain numbers the inductance would have come out ${lArith.toFixed(4)} H (${pct(lArith, T('L'))}): the two are at right angles and add in quadrature.`);
      if (T('Rloss') > 1) out.push(`The iron’s loss of ${T('Rloss').toFixed(1)} Ω rides on R in your Z, and it is not in the R you took from direct current: your X_L is ${pct(g.X, w * T('L'))} from the coil’s own ωL here (the meters’ shares counted in too).`);
    }
  }
  return out;
}

function Results() {
  const a = useInductor((s) => s.analysis); const revealed = useInductor((s) => s.revealed); const rows = useInductor((s) => s.rows);
  const truth = useMemo(() => (revealed ? useInductor.getState().truth() : null), [revealed, rows.length]);          // eslint-disable-line react-hooks/exhaustive-deps
  const order = [...a.groups].sort((p, q) => p.coil.localeCompare(q.coil) || (p.supply === q.supply ? p.f - q.f || p.core.localeCompare(q.core) : p.supply === 'dc' ? -1 : 1));
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      {order.length === 0 ? <div className="mt-1 text-[12px] text-slate-400" data-probe="res-empty">Nothing yet. A line of V against I for each supply, coil and core, with the zeros of the meters taken off.</div> : (
        <ul className="mt-1 space-y-1 text-[12px] text-slate-200" data-probe="res-groups">
          {order.map((g) => (
            <li key={g.key} data-group={g.key}>
              <span className="text-slate-400">{groupLabel(g)}</span>{' '}
              {g.supply === 'dc'
                ? <span className="font-mono text-sky-200">R = {Number.isFinite(g.Z) ? g.Z.toFixed(2) : '—'}{Number.isFinite(g.dZ) ? ` ± ${g.dZ.toFixed(2)}` : ''} Ω</span>
                : <span className="font-mono text-sky-200">Z = {Number.isFinite(g.Z) ? g.Z.toFixed(2) : '—'}{Number.isFinite(g.dZ) ? ` ± ${g.dZ.toFixed(2)}` : ''} Ω{g.L ? ` → X_L = ${g.X.toFixed(1)} Ω → L = ${g.L.toFixed(g.L < 0.1 ? 4 : 3)}${Number.isFinite(g.dL) ? ` ± ${g.dL.toFixed(g.L < 0.1 ? 4 : 3)}` : ''} H` : ''}</span>}
              <span className="text-slate-500"> · {g.n} reading{g.n === 1 ? '' : 's'}, I {g.Imin.toFixed(3)}–{g.Imax.toFixed(3)} A</span>
              {g.vsAir && g.vsAir > 1.02 ? <span className="text-amber-200"> · ×{g.vsAir.toFixed(1)} the empty coil</span> : null}
              {g.supply === 'dc' && g.vsAir && g.vsAir < 1.02 && g.vsAir > 0.98 ? <span className="text-emerald-200"> · the same as the empty coil</span> : null}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 text-[11px] text-slate-500">f is taken from the AC supply’s setting. L = √(Z² − R²) / 2πf, with R from your direct-current readings of the same coil.</div>
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          {order.flatMap((g) => truthLines(g, rows)).map((t) => <div key={t} className="mt-0.5">{t}</div>)}
          <div className="mt-0.5">The mains were {(AC.freqs[0] * (1 + useInductor.getState().p.ac.ferr[0])).toFixed(2)} Hz, not 50; the other positions are an oscillator whose dial is good to 1–2 %. Every value of L above goes with f.</div>
          <div className="mt-0.5">The coils were {Object.entries(truth.k).map(([n, k]) => `${COILS[n].name}: R ×${k.R.toFixed(3)}, L ×${k.L.toFixed(3)} of the label`).join('; ')}. The ammeter’s own zero was {truth.zeroA.toFixed(2)} div, the voltmeter’s {truth.zeroV.toFixed(2)} div.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useInductor,
  Scene: CoilBench,
  camera: CFG.camera,
  fog: [24, 50],
  glow: 'rgba(56,189,248,0.06)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'The coil in series with the ammeter, the key and one of the supplies (the rheostat is optional), with the voltmeter across the coil. Click a binding post on the bench, then another. Keep the plug out while you work and the supply on a low tap.' };
    const c = closest(s.leads);
    if (!c.same) {
      const m = c.missing[0]; const x = c.extra[0];
      return { key: 'wiring', tone: 'info', title: `Not yet the circuit of the sheet for the ${c.supply === 'dc' ? 'direct' : 'alternating'} supply`, detail: `${c.missing.length ? `${c.missing.length} lead${c.missing.length === 1 ? '' : 's'} missing, for instance ${NAME[m[0]] ?? m[0]} to ${NAME[m[1]] ?? m[1]}` : ''}${c.missing.length && c.extra.length ? '; ' : ''}${c.extra.length ? `${c.extra.length} that the sheet does not have, for instance ${NAME[x[0]] ?? x[0]} to ${NAME[x[1]] ?? x[1]}` : ''}. Leads are joined at posts, so a post that is already at the right point will do.` };
    }
    if (!s.p.key.closed) return { key: 'plug-out', tone: 'info', title: 'The plug is out', detail: 'Note the zero of each meter on the ranges you will use, with nothing flowing. Set the supply to a low tap, then put the plug in; the coil opposes any change, so give the needles a moment.' };
    if (s.sol.src < 1e-6) return { key: 'no-current', tone: 'warn', title: 'The plug is in, but no current flows', detail: 'The loop is broken somewhere, or the supply has cut out. Plug out, and follow the loop round from the supply.' };
    const am = s.p.am; const vm = s.p.vm; const na = AM.ranges[am.range].div; const nv = VM.ranges[vm.range].div; const T = s.p.coil.T[s.p.coil.which];
    if (am.theta >= 0.96 * na) return { key: 'am-stop', tone: 'warn', title: 'The ammeter needle is against the far stop', detail: 'More than that range holds: a needle slammed there is bent. Turn the supply down, or use a larger range.' };
    if (vm.theta >= 0.96 * nv) return { key: 'vm-stop', tone: 'warn', title: 'The voltmeter needle is against the far stop', detail: 'Use a larger range, or a lower tap.' };
    if (T > 45) return { key: 'hot', tone: 'warn', title: `The winding is ${warmWord(T)}`, detail: 'Its resistance is rising with it (0.39 % per kelvin). Plug out and let it cool between readings, or use a lower voltage.' };
    if (!am.still || !vm.still) return { key: 'settling', tone: 'info', title: 'A needle is still moving', detail: 'Wait until both have stopped: a reading taken now is a reading of a moving needle.' };
    if (am.theta < 0.2 * na || vm.theta < 0.2 * nv) return { key: 'small', tone: 'note', title: 'A needle is under a fifth of its scale', detail: 'A smaller range reads more digits of it. The iron-cored coil passes little current: the 0.1 A range is for that.' };
    const sup = supplyOf(s);
    return { key: 'reading', tone: 'ok', title: sup === 'ac' ? `Alternating current at ${fNominal(s)} Hz flows` : sup === 'dc' ? 'Direct current flows' : 'Current flows', detail: 'Read both needles from straight on, record, then turn the tap to the next value. Turn the supply down before you open the key.' };
  },

  controls: [
    seg('key', 'Plug key', [{ value: 'open', label: 'Plug out' }, { value: 'closed', label: 'Plug in' }], (s) => (s.p.key.closed ? 'closed' : 'open'), 'setKey', { note: () => 'Open the key with the supply turned down: a coil that has current in it keeps it going, through a spark if need be.' }),
    seg('dc-tap', 'Direct supply, volts (no load)', DC.volts.map((v, k) => ({ value: k, label: `${v}` })), (s) => s.p.dc.k, 'setDcTap', { note: (s) => `A battery eliminator: ${DC.volts[s.p.dc.k]} V behind ${DC.r} Ω, with a ${DC.fuse} A fuse. The coil sees less than the tap says.` }),
    seg('ac-tap', 'Alternating supply, volts rms (no load)', AC.volts.map((v, k) => ({ value: k, label: `${v}` })), (s) => s.p.ac.k, 'setAcTap', { note: (s) => `A step-down transformer: ${AC.volts[s.p.ac.k]} V rms behind ${AC.r} Ω and ${AC.Ls * 1000} mH, cutting out above ${AC.fuse} A. Loaded, it gives less than the tap says.` }),
    seg('ac-freq', 'Alternating supply, frequency (Hz)', AC.freqs.map((v, k) => ({ value: k, label: k === 0 ? '50 mains' : `${v}` })), (s) => s.p.ac.fk, 'setAcFreq', { note: (s) => (s.p.ac.fk === 0 ? 'The mains: what the supply panel says is a nominal 50 Hz.' : 'From an oscillator and amplifier: the dial is good to a per cent or two.') }),
    {
      id: 'slider', type: 'slider', min: 0, max: 1, step: 0.005, get: (s) => s.p.rh.x, set: 'setSlider', accent: 'bg-gradient-to-r from-slate-700 to-amber-400',
      label: (s) => `Rheostat slider — ${Math.round(s.p.rh.x * 100)} % of the 30 Ω in the circuit`,
      note: () => 'Only if you wire it in (A and the slider rod). It takes voltage off the coil as well as current out of the loop. Rated 1.5 A.',
    },
    seg('coil', 'Coil on the board', Object.values(COILS).map((c) => ({ value: c.id, label: c.name })), (s) => s.p.coil.which, 'setCoil', { note: (s) => `${COILS[s.p.coil.which].name} of the same wire on the same bobbin. A coil you put back is as warm as you left it. It is ${warmWord(s.p.coil.T[s.p.coil.which])} now.` }),
    seg('core', 'Core', Object.keys(CORE_NAMES).map((k) => ({ value: k, label: k === 'air' ? 'none' : k === 'rod' ? 'solid rod' : 'laminated' })), (s) => s.p.coil.core, 'setCore', { note: (s) => (s.p.coil.core === 'air' ? 'No iron: the coil is air.' : `${CORE_NAMES[s.p.coil.core]}: push it in with the slider below.`) }),
    {
      id: 'core-x', type: 'slider', min: 0, max: 1, step: 0.01, get: (s) => s.p.coil.x, set: 'setCoreX', accent: 'bg-gradient-to-r from-slate-700 to-sky-400', when: (s) => s.p.coil.core !== 'air',
      label: (s) => `Core — ${Math.round(s.p.coil.x * 100)} % of the way in`,
      note: () => 'Iron adds to the inductance as it goes in, and not at all to the copper’s resistance.',
    },
    seg('am-range', 'Ammeter range', AM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), (s) => s.p.am.range, 'setAmRange', { note: (s) => `${AM.ranges[s.p.am.range].div} divisions of ${(AM.ranges[s.p.am.range].fs / AM.ranges[s.p.am.range].div).toFixed(3)} A; it has ${AM.ranges[s.p.am.range].r} Ω of its own. Moving iron: it reads direct and alternating current alike, as a root-mean-square.` }),
    seg('vm-range', 'Voltmeter range', VM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })), (s) => s.p.vm.range, 'setVmRange', { note: (s) => `${VM.ranges[s.p.vm.range].div} divisions of ${(VM.ranges[s.p.vm.range].fs / VM.ranges[s.p.vm.range].div).toFixed(2)} V; ${VM.rPerV} Ω for every volt of its range (${(VM.rPerV * VM.ranges[s.p.vm.range].fs).toFixed(0)} Ω).` }),
    seg('eye', 'Your eye is', [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], (s) => s.eye, 'setEye', { note: () => 'Look from straight on: from one side a needle seems to stand half a division away from where it is.' }),
    seg('speed', 'Bench time', SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), (s) => s.speed, 'setSpeed', { observable: false, note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed}× faster than the clock: needles settle sooner, a winding with current in it warms sooner.`) }),
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note the zeros of both meters', run: 'readZeros', tone: 'ghost', title: 'With nothing flowing (plug out): where does each needle stand, on the range it is on?' },
        { id: 'read-meters', label: 'Record V and I', run: 'readMeters', tone: 'good', title: 'Reads both needles at this instant' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table' },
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
    {
      id: 'bench', type: 'readouts',
      items: [
        { id: 'r-key', label: 'Plug key', value: (s) => (s.p.key.closed ? 'plug in' : 'plug out') },
        { id: 'r-dc', label: 'Direct supply set to', value: (s) => `${DC.volts[s.p.dc.k]} V tap` },
        { id: 'r-ac', label: 'Alternating supply set to', value: (s) => `${AC.volts[s.p.ac.k]} V tap at ${fNominal(s)} Hz${s.p.ac.fk === 0 ? ' (mains)' : ''}` },
        { id: 'r-supply', label: 'Supply in the circuit', value: (s) => ({ dc: 'direct', ac: 'alternating', both: 'both at once', none: 'none delivering' })[supplyOf(s)], hint: 'Which one you have wired' },
        { id: 'r-rh', label: 'Rheostat slider', value: (s) => `${Math.round(s.p.rh.x * 100)} % (${(AM_RH * s.p.rh.x).toFixed(1)} Ω between A and the slider rod)` },
        { id: 'r-coil', label: 'Coil', value: (s) => `${COILS[s.p.coil.which].name}, ${s.p.coil.core === 'air' ? 'no core' : `${CORE_NAMES[s.p.coil.core]} ${Math.round(s.p.coil.x * 100)} % in`}; ${warmWord(s.p.coil.T[s.p.coil.which])}` },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${AM.ranges[s.p.am.range].fs} A · voltmeter 0–${VM.ranges[s.p.vm.range].fs} V` },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'vi', type: 'plot', title: 'V against I (zero errors taken off)', series: (s) => s.analysis.series, xLabel: 'I / A', yLabel: 'V / V', height: 170 },
    { id: 'zeros', type: 'custom', Component: Zeros },
  ],

  table: {
    columns: [['n', '#'], ['coil', 'Coil'], ['coreText', 'Core'], ['supply', 'Supply'], ['tap', 'Tap / V'], ['f', 'f / Hz'], ['fsA', 'A range / A'], ['ia', 'Ammeter / div'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['I', 'I / A'], ['V', 'V / V'], ['ratio', 'V/I / Ω'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-ACT-A1-inductor.csv',
    empty: 'Note the zeros of the meters, wire the direct supply with the plug out, and take V and I at four or five taps, the supply turned down before the key is opened. Change over to the alternating supply and do the same; then push a core in and do both again. Z is V/I on alternating current, R is V/I on direct, and X_L = √(Z² − R²).',
  },
};

export default spec;
