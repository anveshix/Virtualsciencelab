import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { DmmPanel } from '../../../../shared/dmm/DmmPanel.jsx';
import { dmmControls, dmmProbeActions } from '../../../../shared/dmm/bench.js';
import { fullName } from '../../../../shared/dmm/meter.js';
import { LdrBench } from './three/LdrBench.jsx';
import { useLab } from './engine/useLdr.js';
import { BULBS, CELLS, DISTANCE, PARALLAX, REFS, ROOMS, pointerAt } from './engine/ldr.js';

const NONE = [];
const seg = (id, label, options, get, set, extra = {}) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text, hint]) => ({ value, label: text, ...(hint ? { hint } : {}) })), ...extra });

const fmt = (v, unit) => (v === Infinity ? 'OL' : v >= 1e6 ? `${(v / 1e6).toPrecision(3)} MΩ` : v >= 1e3 ? `${(v / 1e3).toPrecision(3)} kΩ` : `${v.toPrecision(3)} ${unit}`);
const history = (t) => (t.length ? t.slice(-8).map((v) => fmt(v, 'Ω')).join(' → ') : '—');

/** The metre rule at the lamp's pointer, seen through a lens: what the student reads d from. */
function RuleLens({ useStore }) {
  const value = useStore((s) => pointerAt(s) + parallaxOf(s.eye, PARALLAX));
  const ref = useStore((s) => s.ref);
  return <ScaleLens value={value} span={10} major={1} minor={0.1} unit="cm" digits={0} title={`The ${ref === 'centre' ? 'green' : 'red'} pointer on the metre rule`} probe="rule-lens" note={`Reading the ${REFS[ref]}: red is the front of the bulb, green its centre. The rule begins at the holder’s front face.`} />;
}

const Results = makeResults({
  lines: (a) => [
    ['used', 'Readings fitted', `${a.used} of ${a.n} · d from ${a.dmin} to ${a.dmax} cm (×${a.factor.toFixed(1)})`],
    ['slope', 'Slope of log R against log d', a.slope === undefined ? null : `${a.slope.toFixed(3)}${a.slopeSE ? ` ± ${a.slopeSE.toFixed(3)}` : ''}`],
    ['gamma', 'γ = slope / 2', a.gamma === undefined ? null : `${a.gamma.toFixed(3)}${a.gammaSE ? ` ± ${a.gammaSE.toFixed(3)}` : ''}`],
    ['r2', 'How straight the line is (R²)', a.r2 === undefined ? null : a.r2.toFixed(4)],
    ['offset', 'If d is short of the true separation by a constant x₀', a.offset ? `x₀ ${a.offset.x0.toFixed(1)} cm (${a.offset.lo.toFixed(1)} to ${a.offset.hi.toFixed(1)}), γ ${a.offset.gamma.toFixed(3)}` : null],
  ],
  truth: (s, a) => {
    const h = s.hidden; const c = h.cells[s.cell]; const b = h.bulbs[s.bulb];
    const lines = [`${CELLS[s.cell].full}: γ = ${c.gamma.toFixed(3)}, ${(c.R10 / 1000).toFixed(1)} kΩ at 10 lux, ${(c.dark / 1e6).toFixed(2)} MΩ in the dark; its face sits ${c.face.toFixed(1)} cm behind the holder’s front.`,
      `${BULBS[s.bulb].full}: ${b.I.toFixed(1)} lux·m²; the filament is ${(BULBS[s.bulb].radius + b.eps).toFixed(1)} cm behind the front of the bulb (${b.eps >= 0 ? '+' : ''}${b.eps.toFixed(1)} cm from its centre).`,
      `Room light at the cell: ${h.rooms.lit.toFixed(0)} lux with the lights on, ${h.rooms.dim.toFixed(1)} with the curtains part drawn, ${h.rooms.dark.toFixed(2)} blacked out.`,
      'The mains drift by 1.2 % rms on a time of 14 s; a filament’s light goes as V^3.4, so it moves the lamp by 4 % and the cell’s resistance by 3 %.'];
    if (a?.gamma !== undefined) {
      const off = (h.bulbs[a.bulb].eps + h.cells[a.cell].face) + (a.ref === 'front' ? BULBS[a.bulb].radius : 0);
      lines.push(`Your marks fall ${off.toFixed(2)} cm short of the true separation (${a.ref === 'front' ? 'bulb radius + filament + cell face' : 'filament + cell face'}); your γ is ${((a.gamma / h.cells[a.cell].gamma - 1) * 100).toFixed(1)} % from the cell’s ${h.cells[a.cell].gamma.toFixed(3)}.`);
    }
    return lines;
  },
});

export const spec = {
  code: 'XII-PHY-ACT-B3', title: 'LDR and light intensity', subtitle: 'E = I/d² · R ∝ E^−γ · slope of log R against log d = 2γ',
  store: useLab,
  Scene: () => <LdrBench useStore={useLab} />,
  camera: { position: [0.0, 1.15, 1.75], fov: 40, target: [0, 0.02, 0.1], min: 0.6, max: 4 },
  glow: 'rgba(251,191,36,0.05)',
  status: (s) => stationStatus(s, (t) => {
    const sh = t.shown;
    if (t.func === 'off') return { key: 'off', tone: 'info', title: 'The meter is off', detail: 'The cell is a resistor: set the dial to an ohms range and clip the meter on it. The room light is on it already.' };
    if (t.probes !== 'touching') return { key: 'apart', tone: 'info', title: `${fullName(t.func, t.range)}: not clipped on`, detail: 'Clip the meter on the cell.' };
    if (t.func !== 'ohm') return { key: 'wrong-function', tone: 'warn', title: 'Not on an ohms range', detail: 'A light-dependent resistor is read in ohms.' };
    if (Math.abs(t.aim - t.pos) > 1e-4) return { key: 'sliding', tone: 'note', title: 'The lamp is sliding', detail: 'Wait for the carriage to stop, and for the cell to answer: it lags the light.' };
    if (sh.overload) return { key: 'ol', tone: 'note', title: 'OL', detail: t.lamp === 'off' ? 'With the lamp off the cell is nearly dark and its resistance is above this range: turn the dial up.' : 'The resistance is above this range: turn the dial up to the next.' };
    if (t.lamp === 'off') return { key: 'lamp-off', tone: 'info', title: `${sh.text} ${sh.unit} with the lamp off`, detail: 'That is the cell in the light of the room alone. Switch the lamp on to take readings.' };
    return { key: 'reads', tone: 'ok', title: `${sh.text} ${sh.unit}`, detail: 'The cell answers slowly, and more slowly when it goes darker: watch the display stop creeping before you record. Use the range that shows the most digits.' };
  }),
  controls: [
    { id: 'distance', type: 'slider', label: 'Slide the lamp along the rule', min: DISTANCE.min, max: DISTANCE.max, step: DISTANCE.step, get: (s) => Math.round(s.aim * 1000) / 10, set: 'setDistance' },
    { id: 'lamp-acts', type: 'actions', items: [{ id: 'lamp-switch', label: (s) => (s.lamp === 'on' ? 'Switch the lamp off' : 'Switch the lamp on'), run: 'switchLamp', tone: 'primary' }] },
    seg('ref', 'Read the rule at the pointer on the', [['front', 'front of the bulb', 'red pointer: the glass nearest the cell'], ['centre', 'centre of the bulb', 'green pointer: over the middle of the bulb']], (s) => s.ref, 'setRef'),
    seg('room', 'Room lighting', Object.entries(ROOMS).map(([k, r]) => [k, r.label]), (s) => s.room, 'setRoom'),
    seg('bulb', 'Lamp (off to change)', Object.entries(BULBS).map(([k, b]) => [k, b.label]), (s) => s.bulb, 'setBulb'),
    seg('cell', 'Cell in the holder', Object.entries(CELLS).map(([k, c]) => [k, c.label]), (s) => s.cell, 'setCell'),
    ...dmmControls(),
    dmmProbeActions('Clip the meter on the cell'),
    eyeControl('The pointer stands a couple of millimetres above the rule: look straight down on it.'),
    speedControl('Bench time'),
    recordControls('Record d and R'),
  ],
  instruments: [
    { type: 'custom', id: 'rule-lens', Component: RuleLens },
    { type: 'custom', id: 'dmm-panel', Component: DmmPanel },
    { type: 'readouts', items: [
      { id: 'r-bench', label: 'The bench', value: (s) => `${CELLS[s.cell].full} · ${BULBS[s.bulb].full}, ${s.lamp === 'on' ? 'on' : 'off'} · ${ROOMS[s.room].full} · pointer at the ${REFS[s.ref]}` },
      { id: 'r-history', label: 'The display over the last few seconds', value: (s) => history(s.trace) },
    ] },
    { type: 'plot', id: 'loglog', title: 'Log R against log d', series: (s) => s.analysis?.series ?? NONE, xLabel: 'log (d / cm)', yLabel: 'log (R / Ω)' },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'No.'], ['setup', 'Cell · lamp · room · mark'], ['d', 'd (cm)'], ['RText', 'R'], ['logD', 'log d'], ['logR', 'log R']], 'xii-phy-act-b3.csv', 'No readings yet.'),
};
