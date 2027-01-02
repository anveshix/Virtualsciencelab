/** The interface for XII-PHY-ACT-A3, as data: the circuit of the sheet, the bench, the wiring, switches, bulbs, fuse and heater, two meters, a tester and a hand, the notebook and what it comes to. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { makeDial, makeLeadList, wiringControls } from '../../../../shared/circuit/CircuitPanels.jsx';
import { benchStatus } from '../../../../shared/circuit/status.js';
import { COLD } from '../../../../shared/circuit/household.js';
import { CFG, DEFS, AM, VM, FUSE, HEATER, LAMPS, LAMP, FLEX, MAINS, topology, isLit, lampNo, num } from './engine/house.js';
import { useHousehold, BENCH } from './engine/useHousehold.js';
import { HouseBench } from './three/HouseBench.jsx';

const AmDial = makeDial(useHousehold, DEFS, 'am');
const VmDial = makeDial(useHousehold, DEFS, 'vm');
const LeadList = makeLeadList(useHousehold, DEFS);
const SPEEDS = [0, 1, 4, 10];
const stateWord = { dead: 'dead — nothing flowing', live: 'live — current flows', tripped: 'tripped — something has failed' };
const onOff = (v) => (v ? 'on' : 'off');
const seg = (id, label, options, get, set, extra = {}) => ({ id, type: 'segmented', label, get, set, options, ...extra });
const SWITCH_OPTS = [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }];
const WATT_OPTS = LAMP.watts.map((w, k) => ({ value: k, label: `${w} W` }));
const DEFECTS = ['no defect', 'the insulation has worn', 'a live wire touches the case'];
const probes = [{ value: '', label: '— choose a point —' }, ...BENCH.terminals.map((t) => ({ value: t.value, label: t.label, group: DEFS.find((d) => d.id === t.part).name }))];

/* ── The circuit of the sheet ────────────────────────────────────────────────────────────────── */
function Diagram() {
  const L = '#cbd5e1'; const LIVE = '#f87171'; const NEU = '#60a5fa'; const EARTH = '#4ade80';
  const branch = (x, k) => (
    <g key={k}>
      <path d={`M${x} 56 V82`} stroke={LIVE} /><circle cx={x} cy={82} r={3} fill={L} /><circle cx={x} cy={108} r={3} fill={L} /><line x1={x} y1={82} x2={x + 17} y2={97} stroke={L} />
      <path d={`M${x} 108 V128`} stroke={LIVE} /><circle cx={x} cy={150} r={22} stroke={L} /><path d={`M${x - 15} 135 L${x + 15} 165 M${x + 15} 135 L${x - 15} 165`} stroke={L} /><path d={`M${x} 172 V230`} stroke={NEU} />
      <text x={x + 25} y={100} fontSize={13} fill={L} stroke="none">S{k}</text><text x={x + 28} y={154} fontSize={13} fill={L} stroke="none">L{k}</text>
    </g>
  );
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 620 290" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Household circuit: a fuse in the live line, three lamps in parallel each with a switch in the live line, the neutral returning, and the earth lead to the heater's metal case" data-probe="diagram">
        <g fill="none" strokeWidth={1.7}>
          <circle cx={50} cy={140} r={24} stroke={L} />
          <path d="M50 116 V56 H96" stroke={LIVE} /><rect x={96} y={42} width={58} height={28} stroke={L} /><path d="M154 56 H520" stroke={LIVE} />
          {[200, 320, 440].map((x, i) => branch(x, i + 1))}
          <path d="M540 56 H575 V100" stroke={LIVE} /><rect x={560} y={100} width={30} height={66} stroke={L} /><rect x={530} y={88} width={90} height={92} strokeDasharray="5 4" stroke={L} /><path d="M575 166 V230" stroke={NEU} />
          <path d="M50 164 V230 H600" stroke={NEU} />
          <path d="M50 262 H545 V180" stroke={EARTH} strokeDasharray="6 4" />
          <path d="M30 262 H50 M34 270 H46" stroke={EARTH} />
        </g>
        <g fill={L} fontSize={13} textAnchor="middle">
          <text x={50} y={145}>~</text><text x={50} y={190} fontSize={11}>mains</text><text x={125} y={36} fontSize={12}>fuse</text><text x={125} y={86} fontSize={10} fill={LIVE}>live</text>
          <text x={150} y={246} fontSize={10} fill={NEU}>neutral</text><text x={575} y={80} fontSize={11}>heater</text><text x={575} y={200} fontSize={10}>metal case</text><text x={300} y={282} fontSize={10} fill={EARTH}>earth</text>
        </g>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">The live line runs through the fuse and then through each switch to its lamp; the neutral comes back. The metal case of the heater has its own lead to the earth terminal.</div>
    </div>
  );
}

function Zeros() {
  const z = useHousehold((s) => s.zeroRows);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Zero of each meter (divisions)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.meter === 'am' ? 'A' : 'V'}${r.range + 1} ${r.div.toFixed(2)}${r.current ? '*' : ''}`).join(' · ') : 'none noted'}</div>
    </div>
  );
}

function Tests() {
  const t = useHousehold((s) => s.tests); const revealed = useHousehold((s) => s.revealed);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="tests">
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Tests with the tester and the hand</div>
      {t.length === 0 ? <div className="text-[12px] text-slate-400" data-probe="tests-empty">None yet. Pick a point under “Test a point”: the neon tester costs nothing, a hand is a risk.</div> : (
        <ul className="space-y-0.5 text-[12px] text-slate-200" data-probe="tests-list">
          {t.slice(-8).map((x) => (
            <li key={x.id}>
              <span className="text-slate-500">#{x.id}</span> {x.kind === 'neon' ? 'Tester' : 'Hand'} on {x.where}:{' '}
              {x.kind === 'neon' ? <span className={x.glow ? 'text-amber-200' : 'text-slate-300'}>{x.glow ? 'glows' : 'dark'}</span> : <span className={x.mA >= 5 ? 'text-rose-300' : 'text-slate-300'}>{x.mA.toFixed(x.mA < 1 ? 2 : 1)} mA</span>}
              {revealed ? <span className="text-slate-500"> ({x.V.toFixed(0)} V above earth)</span> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────── */
const pct = (found, actual) => `${(((found - actual) / actual) * 100).toFixed(1)} %`;
const LEVEL = { bad: 'text-rose-300', warn: 'text-amber-200', ok: 'text-emerald-300', info: 'text-slate-300' };
const MARK = { bad: '✗', warn: '!', ok: '✓', info: '·' };

function truthLines(truth, rows, a) {
  const out = []; const m = truth.mains;
  out.push(`The supply was ${m.V.toFixed(1)} V at ${m.f.toFixed(2)} Hz: the board says ${MAINS.V} V and ${MAINS.f} Hz.`);
  for (const l of truth.now.lamps) {
    if (l.P < 0.5) continue;
    const Rc = (LAMP.Vr * LAMP.Vr) / l.Pr / COLD;
    out.push(`Lamp ${lampNo(l.id)} (${l.Pr} W bulb) had ${l.V.toFixed(1)} V across it and took ${l.I.toFixed(3)} A: ${l.P.toFixed(1)} W, a filament of ${l.Rf.toFixed(0)} Ω hot. Cold it is ${Rc.toFixed(0)} Ω — at the moment of switching on it takes ${COLD} times the current, which is why a fuse is chosen above the working current and not at it.`);
  }
  const ser = rows.find((r) => r.arr === 'series' && r.ok);
  if (ser && a.series) {
    const ls = ser.truth.lamps.filter((l) => l.V > 5);
    if (ls.length >= 2) out.push(`In series the ${ls.length} lamps had ${ls.map((l) => `${l.V.toFixed(0)} V`).join(', ')} across them and gave ${ls.map((l) => `${l.P.toFixed(1)} W`).join(', ')} — ${ls.map((l) => `${((l.P / l.Pr) * 100).toFixed(0)} %`).join(', ')} of their ratings. With a constant resistance the share would be ${(100 / ls.length ** 2).toFixed(0)} % (P ∝ V²); a cooler filament has the lower resistance, so it takes more.`);
    const unequal = new Set(ls.map((l) => l.Pr)).size > 1; if (unequal) out.push('Lamps of different ratings in series do not share the voltage equally: the one of lower rating has the higher resistance, takes the larger share, and is the brighter.');
  }
  return out;
}

function Results() {
  const a = useHousehold((s) => s.analysis); const insp = useHousehold((s) => s.inspection); const revealed = useHousehold((s) => s.revealed); const rows = useHousehold((s) => s.rows);
  const leadsKey = useHousehold((s) => s.leads.map((l) => `${l.a}>${l.b}`).sort().join(' '));
  const truth = useMemo(() => (revealed ? useHousehold.getState().truth() : null), [revealed, rows.length]);          // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What your notebook comes to</div>
      {a.n === 0 ? <div className="mt-1 text-[12px] text-slate-400" data-probe="res-empty">Nothing yet. Switch lamps on one at a time and record V across each and I in the main line.</div> : (
        <ul className="mt-1 space-y-1 text-[12px] text-slate-200" data-probe="res-lamps">
          {a.lamps.map((l) => <li key={`${l.lamp}-${l.watts}`}><span className="text-slate-400">Lamp {l.lamp} ({l.watts} W bulb), alone</span> <span className="font-mono text-amber-200">V = {num(l.V, 1)} V · I = {num(l.I, 3)} A · P = V·I = {num(l.P, 1)} W · R = V/I = {num(l.R, 0)} Ω</span><span className="text-slate-500"> · {l.n} reading{l.n === 1 ? '' : 's'}</span></li>)}
          {a.totals ? a.totals.map((t) => <li key={t.n}><span className="text-slate-400">Reading {t.n}, lamps {t.lit.join(' + ')} lit</span> <span className="font-mono text-amber-200">I = {num(t.I, 3)} A</span><span className="text-slate-500">{Number.isFinite(t.expect) ? ` · the lamps alone add to ${num(t.expect, 3)} A (${(t.diff * 100).toFixed(1)} %)` : ' · record each of these lamps alone to compare'}</span></li>) : null}
          {a.series ? a.series.rows.map((r) => <li key={r.n}><span className="text-slate-400">Reading {r.n}, lamps in series</span> <span className="font-mono text-amber-200">lamp {r.lamp}: V = {num(r.V, 1)} V{Number.isFinite(r.P) ? ` · P = ${num(r.P, 1)} W (of ${r.W} W)` : ''}</span></li>) : null}
          {a.supply ? <li><span className="text-slate-400">The supply, read directly</span> <span className="font-mono text-amber-200">{num(a.supply.V, 1)} V</span></li> : null}
          {!a.lamps.length && !a.totals && !a.series && !a.supply ? <li className="text-slate-400">Recorded, but no row yet has one lamp alone with the voltmeter across it and the ammeter in the main line.</li> : null}
        </ul>
      )}
      {a.flags.length ? <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[12px] text-amber-200" data-probe="res-flags">{a.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
      {insp ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px]" data-probe="inspection">
          <div className="font-semibold text-sky-200">The electrician’s report: <span data-probe="verdict" className={insp.verdict === 'safe' ? 'text-emerald-300' : insp.verdict === 'unsafe' ? 'text-rose-300' : 'text-amber-200'}>{insp.verdict}</span>{insp.leads !== leadsKey ? <span className="ml-2 font-normal text-slate-500">(you have changed the wiring since)</span> : null}</div>
          <div className="text-slate-500">Loads rated for {insp.Iw.toFixed(2)} A together; the fuse in is {insp.In} A; the flex is {FLEX} A.</div>
          <ul className="mt-1 space-y-0.5">{insp.findings.map((f) => <li key={f.key} className={LEVEL[f.level]}>{MARK[f.level]} {f.text}</li>)}</ul>
        </div>
      ) : null}
      {truth ? (
        <div className="mt-2 border-t border-white/10 pt-2 text-[12px] text-slate-200" data-probe="res-truth">
          <div className="font-semibold text-sky-200">The bench, as it really was</div>
          {truthLines(truth, rows, a).map((t) => <div key={t} className="mt-0.5">{t}</div>)}
          <div className="mt-0.5">The ammeter’s own zero was {truth.zeroA.toFixed(2)} div, the voltmeter’s {truth.zeroV.toFixed(2)} div.</div>
        </div>
      ) : null}
    </div>
  );
}

export const spec = {
  code: CFG.code,
  title: CFG.title,
  subtitle: CFG.subtitle,
  store: useHousehold,
  Scene: HouseBench,
  camera: CFG.camera,
  fog: [26, 54],
  glow: 'rgba(251,191,36,0.05)',

  status: (s) => {
    const b = benchStatus(s); if (b) return b;
    if (!s.leads.length) return { key: 'bare', tone: 'info', title: 'Nothing is connected', detail: 'The mains board has a live (red), a neutral (blue) and an earth (green) terminal. Click a binding post on the bench, then another, and a lead joins them. Keep every switch off while you wire.' };
    const am = s.p.am; const vm = s.p.vm; const na = AM.ranges[am.range].div; const nv = VM.ranges[vm.range].div;
    const lit = LAMPS.filter((id) => isLit(s, id)).length;
    if (s.sol.src < 0.003 && !s.p.ht.on) return { key: 'no-current', tone: 'info', title: 'Nothing is drawing current', detail: lit ? 'Only the voltmeter.' : 'Every switch may be off, or the loop from the live terminal through a lamp to the neutral terminal is not complete. Switch a lamp on and see.' };
    if (am.theta >= 0.96 * na) return { key: 'am-stop', tone: 'warn', title: 'The ammeter needle is against the far stop', detail: 'More than that range holds: a needle slammed there is bent. Use a larger range.' };
    if (vm.theta >= 0.96 * nv) return { key: 'vm-stop', tone: 'warn', title: 'The voltmeter needle is against the far stop', detail: 'Use a larger range.' };
    if (!am.still || !vm.still) return { key: 'settling', tone: 'info', title: 'A needle is still moving', detail: 'Wait until both have stopped: a reading taken now is a reading of a moving needle.' };
    if (am.theta < 0.2 * na && s.sol.src > 0.003 || vm.theta < 0.2 * nv && s.sol.src > 0.003) return { key: 'small', tone: 'note', title: 'A needle is under a fifth of its scale', detail: 'A smaller range reads more digits of it.' };
    const t = topology(s.leads);
    return { key: 'reading', tone: 'ok', title: `${lit} lamp${lit === 1 ? ' is' : 's are'} lit${s.p.ht.on ? ', the heater is on' : ''}`, detail: t.arr === 'series' ? 'Read the voltmeter across one lamp, and the current in the loop.' : 'Read both needles from straight on, record, then switch the next lamp on.' };
  },

  controls: [
    seg('sw-1', 'Switch 1', SWITCH_OPTS, (s) => onOff(s.p.s1.on), 'setSw1', { note: () => 'A knife switch: the blade up is open. You can also click the red knob on the bench.' }),
    seg('sw-2', 'Switch 2', SWITCH_OPTS, (s) => onOff(s.p.s2.on), 'setSw2'),
    seg('sw-3', 'Switch 3', SWITCH_OPTS, (s) => onOff(s.p.s3.on), 'setSw3'),
    seg('w-1', 'Bulb in holder 1', WATT_OPTS, (s) => s.p.l1.k, 'setW1', { note: (s) => `A new bulb goes in cold: its filament then has 1/${COLD} of the resistance it has when hot (${(s.p.l1.Rf).toFixed(0)} Ω now).` }),
    seg('w-2', 'Bulb in holder 2', WATT_OPTS, (s) => s.p.l2.k, 'setW2'),
    seg('w-3', 'Bulb in holder 3', WATT_OPTS, (s) => s.p.l3.k, 'setW3'),
    seg('fuse', 'Fuse in the holder', FUSE.ratings.map((r, k) => ({ value: k, label: `${r}` })), (s) => s.p.fu.k, 'setFuse', { note: (s) => (s.p.fu.blown ? 'Blown: choosing a cartridge puts in a new one.' : `A ${FUSE.ratings[s.p.fu.k]} A cartridge, amperes. It carries its rating for ever and blows at about 1.6 times it. The flex is rated for ${FLEX} A.`) }),
    seg('heater-on', 'Heater (metal case)', [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }], (s) => onOff(s.p.ht.on), 'setHeaterOn', { note: () => 'It has a terminal on its metal case. Wire it between the live and neutral bars, with or without an earth lead.' }),
    seg('heater-w', 'Heater rating', HEATER.watts.map((w, k) => ({ value: k, label: `${w} W` })), (s) => s.p.ht.k, 'setHeaterW'),
    seg('defect', 'Defect inside the heater', DEFECTS.map((l, k) => ({ value: k, label: k === 0 ? 'None' : k === 1 ? 'Worn' : 'Touching' })), (s) => s.p.ht.fault, 'setDefect', { note: (s) => `${DEFECTS[s.p.ht.fault]}. Wire it and switch it on first: the defect is at one end of the element, and whether that end is live depends on how you wired it.` }),
    seg('defect-end', 'Defect is at element terminal', [{ value: 1, label: '1' }, { value: 2, label: '2' }], (s) => s.p.ht.end, 'setDefectEnd', { when: (s) => s.p.ht.fault !== 0 }),
    seg('am-range', 'Ammeter range', AM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} A` })), (s) => s.p.am.range, 'setAmRange', { note: (s) => `${AM.ranges[s.p.am.range].div} divisions of ${(AM.ranges[s.p.am.range].fs / AM.ranges[s.p.am.range].div).toFixed(3)} A; it has ${AM.ranges[s.p.am.range].r} Ω of its own. Moving iron: it reads alternating current as a root-mean-square.` }),
    seg('vm-range', 'Voltmeter range', VM.ranges.map((r, k) => ({ value: k, label: `0–${r.fs} V` })), (s) => s.p.vm.range, 'setVmRange', { note: (s) => `${VM.ranges[s.p.vm.range].div} divisions of ${(VM.ranges[s.p.vm.range].fs / VM.ranges[s.p.vm.range].div).toFixed(0)} V; ${VM.rPerV} Ω for every volt of its range.` }),
    seg('eye', 'Your eye is', [{ value: 'left', label: 'to the left' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the right' }], (s) => s.eye, 'setEye', { note: () => 'Look from straight on: from one side a needle seems to stand half a division away from where it is.' }),
    seg('speed', 'Bench time', SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })), (s) => s.speed, 'setSpeed', { observable: false, note: (s) => (s.speed === 0 ? 'Time is stopped.' : `Time runs ${s.speed}× faster than the clock: needles settle sooner, a flex carrying too much current cooks sooner.`) }),
    {
      id: 'probe', type: 'group', label: 'Test a point',
      children: [
        { id: 'probe-point', type: 'select', label: 'Point', get: (s) => s.probe, set: 'setProbe', options: probes },
        { id: 'probe-actions', type: 'actions', items: [
          { id: 'neon', label: 'Touch it with the neon tester', run: 'neon', tone: 'ghost', title: 'A tester screwdriver: it glows when the point is well above earth. It passes a microampere.' },
          { id: 'touch', label: 'Touch it with your hand', run: 'touch', tone: 'warn', title: 'Bare hand, standing on the floor: how much current would go through you' },
        ] },
      ],
    },
    ...wiringControls(BENCH.terminals, DEFS, LeadList),
    {
      id: 'record-actions', type: 'actions', items: [
        { id: 'read-zeros', label: 'Note the zeros of both meters', run: 'readZeros', tone: 'ghost', title: 'With nothing flowing (every switch off): where does each needle stand, on the range it is on?' },
        { id: 'read-meters', label: 'Record V and I', run: 'readMeters', tone: 'good', title: 'Reads both needles at this instant' },
        { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost', title: 'Crosses out the last line of the table' },
        { id: 'inspect', label: 'Ask an electrician to inspect it', run: 'inspect', tone: 'primary', title: 'A written report on what is wired: what works, and what is unsafe' },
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
        { id: 'r-switches', label: 'Switches', value: (s) => `1 ${onOff(s.p.s1.on)} · 2 ${onOff(s.p.s2.on)} · 3 ${onOff(s.p.s3.on)}` },
        { id: 'r-bulbs', label: 'Bulbs in the holders', value: (s) => `${LAMP.watts[s.p.l1.k]} W · ${LAMP.watts[s.p.l2.k]} W · ${LAMP.watts[s.p.l3.k]} W` },
        { id: 'r-fuse', label: 'Fuse', value: (s) => `${FUSE.ratings[s.p.fu.k]} A cartridge${s.p.fu.blown ? ' — blown' : ''}` },
        { id: 'r-heater', label: 'Heater', value: (s) => `${onOff(s.p.ht.on)}, ${HEATER.watts[s.p.ht.k]} W${s.p.ht.fault ? `, defect at terminal ${s.p.ht.end}: ${s.p.ht.fault === 1 ? 'worn' : 'touching'}` : ''}` },
        { id: 'r-ranges', label: 'Meters set to', value: (s) => `ammeter 0–${AM.ranges[s.p.am.range].fs} A · voltmeter 0–${VM.ranges[s.p.vm.range].fs} V` },
        { id: 'r-probe', label: 'Point to test', value: (s) => (s.probe ? BENCH.terminals.find((t) => t.value === s.probe)?.label ?? s.probe : 'none chosen') },
        { id: 'r-leads', label: 'Leads fixed', value: (s) => `${s.leads.length}` },
        { id: 'r-bench', label: 'Bench', value: (s) => stateWord[s.power] },
        { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'left of the line of sight', centre: 'straight on', right: 'right of the line of sight' })[s.eye] },
      ],
    },
    { id: 'results', type: 'custom', Component: Results },
    { id: 'tests', type: 'custom', Component: Tests },
    { id: 'iw', type: 'plot', title: 'Main-line current against the lamps lit', series: (s) => s.analysis.plot, xLabel: 'rated power of the lamps lit / W', yLabel: 'I / A', height: 170 },
    { id: 'zeros', type: 'custom', Component: Zeros },
  ],

  table: {
    columns: [['n', '#'], ['arr', 'Lamps'], ['sw', 'Switches'], ['fuse', 'Fuse'], ['earth', 'Casing'], ['heater', 'Heater'], ['lit', 'Lit'], ['vAt', 'V across'], ['fsV', 'V range / V'], ['vd', 'Voltmeter / div'], ['V', 'V / V'], ['aAt', 'A in'], ['fsA', 'A range / A'], ['ia', 'Ammeter / div'], ['I', 'I / A'], ['note', 'Notes']],
    select: (s) => s.rows, clear: 'clearRows',
    csv: 'XII-PHY-ACT-A3-household.csv',
    empty: 'Note the zeros of the meters with every switch off, then switch the lamps on one at a time and record V across the lamp and I in the main line each time. Do it again with the lamps wired in series. P = V·I and R = V/I for one lamp; the current with all three lit is the sum of the three.',
  },
};

export default spec;
