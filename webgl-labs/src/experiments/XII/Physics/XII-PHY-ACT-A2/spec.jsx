import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { DmmPanel } from '../../../../shared/dmm/DmmPanel.jsx';
import { dmmControls, dmmProbeActions } from '../../../../shared/dmm/bench.js';
import { FUNC_NAMES, fullName } from '../../../../shared/dmm/meter.js';
import { MeterBench } from './three/MeterBench.jsx';
import { useLab, CONNECTIONS } from './engine/useMeter.js';
import { POINTS, labelOf, truthOf, testsOf } from './engine/points.js';

const f = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—');

const Results = makeResults({
  lines: (a) => [
    ['functions', 'Functions of the meter used correctly', `${a.functions} (${a.used.map((u) => FUNC_NAMES[u]).join(', ') || 'none'})`],
    ['valid', 'Readings that measured what they set out to', `${a.valid} of ${a.n}`],
    ['wrong', 'Readings that could not mean what they seem to', String(a.wrong)],
    ['blows', 'Fuse blown', a.blows ? `${a.blows} time${a.blows === 1 ? '' : 's'}` : 'never'],
  ],
  truth: (s) => {
    const h = s.hidden; const T = truthOf(h); const c = h.cal;
    return [
      `Resistor A is really ${f(h.R1, 1)} Ω, resistor B ${f(h.R2 / 1000, 2)} kΩ (the gold band allows 5 %); the leads add ${f(c.lead, 2)} Ω to every resistance the meter reads, which is why a good lead shows ${f(h.wire + c.lead, 2)} Ω rather than ${f(h.wire, 2)} Ω.`,
      `The dry cell is ${f(T.battery.V, 3)} V, the DC supply ${f(T.supplyDc.V, 2)} V, the AC supply ${f(T.supplyAc.V, 2)} V r.m.s.; the lamp circuit carries ${f(T.lampCircuit.I * 1000, 0)} mA (${f(T.lampCircuit.V, 2)} V across the lamp) before the meter is put in it.`,
      `The suspect lead (lead 1) is broken inside its insulation; lead 2 is sound.`,
      `This meter’s own errors: gain ${Object.entries(c.gain).filter(([k]) => k !== 'cont' && k !== 'diode').map(([k, v]) => `${FUNC_NAMES[k]} ${(v * 100).toFixed(2)} %`).join(', ')}; zero ${Object.entries(c.zero).filter(([k]) => k !== 'cont' && k !== 'diode').map(([k, v]) => `${FUNC_NAMES[k]} ${v} count${Math.abs(v) === 1 ? '' : 's'}`).join(', ')}.`,
    ];
  },
});

export const spec = {
  code: 'XII-PHY-ACT-A2', title: 'Use of a multimeter', subtitle: 'resistance · voltage · current · continuity',
  store: useLab, Scene: () => <MeterBench useStore={useLab} />,
  camera: { position: [0.02, 0.58, 0.9], fov: 40, target: [0, 0.02, -0.03], min: 0.4, max: 3 },
  glow: 'rgba(251,191,36,0.06)',
  status: (s) => stationStatus(s, (t) => {
    const sh = t.shown;
    if (t.fuse === 'blown') return { key: 'blown', tone: 'bad', title: 'The fuse is blown', detail: 'The current ranges read nothing now, and in line the meter is a break. Fit a new fuse to go on with current.' };
    if (t.func === 'off') return { key: 'off', tone: 'info', title: 'The meter is off', detail: 'Choose what you are going to test, then set the dial BEFORE the probes touch anything.' };
    if (t.probes !== 'touching') return { key: 'apart', tone: 'info', title: `${fullName(t.func, t.range)}: probes in the air`, detail: 'Check the dial, the range and the red lead’s socket against what you are about to measure, then touch the probes to it.' };
    if (sh.live) return { key: 'live', tone: 'warn', title: 'A live circuit on a resistance range', detail: 'The meter drives its own small current through whatever it touches; with the circuit live its reading means nothing. Measure resistance with the circuit dead.' };
    if (sh.overload) return { key: 'ol', tone: 'warn', title: 'OL: the reading is above this range', detail: 'Step up a range. OL is not a value and is not worth writing down.' };
    return { key: 'ok', tone: 'ok', title: `${sh.text} ${sh.unit}`, detail: 'The last digit will flutter a little. Write down the display, with its unit, and the range it came from.' };
  }),
  controls: [
    { id: 'target', type: 'select', label: 'Test point', get: (s) => s.target, set: 'setTarget', options: POINTS.map((p) => ({ value: p.id, label: p.label })) },
    ...dmmControls(),
    { id: 'connection', type: 'segmented', label: 'Probes to be put', get: (s) => s.connection, set: 'setConnection', options: Object.entries(CONNECTIONS).map(([value, label]) => ({ value, label })) },
    dmmProbeActions(),
    recordControls('Record this reading'),
  ],
  instruments: [
    { type: 'custom', id: 'dmm-panel', Component: DmmPanel },
    { type: 'readouts', items: [
      { id: 'r-point', label: 'Test point', value: (s) => `${labelOf(s.target)} · ${CONNECTIONS[s.connection].toLowerCase()}` },
      { id: 'r-meter', label: 'The meter', value: (s) => (s.fuse === 'blown' ? 'fuse blown' : `${s.func === 'off' ? 'off' : fullName(s.func, s.range)} · lead in ${s.jack}`) },
      { id: 'r-display', label: 'Display', value: (s) => (s.func === 'off' ? '—' : s.probes === 'touching' ? `${s.shown.text} ${s.shown.unit}${s.shown.beep ? ' · buzzer' : ''}` : 'probes apart') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'Reading'], ['targetLabel', 'Test point'], ['funcLabel', 'Function'], ['rangeLabel', 'Range'], ['connLabel', 'Probes'], ['reading', 'Display']], 'xii-phy-act-a2.csv', 'Nothing recorded yet.'),
};
