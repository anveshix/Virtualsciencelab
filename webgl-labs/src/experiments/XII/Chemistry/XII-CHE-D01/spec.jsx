import { makeResults } from '../../../../shared/station/results.jsx';
import { DialLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { useNernst } from './engine/useNernst.js';
import { CONCS, F, METALS, METERS, R, electrons, standardEmf } from './engine/nernst.js';
import { CellBench } from './three/CellBench.jsx';

function Voltmeter({ useStore }) {
  const meter = useStore((s) => s.meter);
  const v = useStore((s) => +s.V.toFixed(4)); const eye = useStore((s) => s.eye);
  if (meter === 'coil') return <DialLens value={v + parallaxOf(eye, METERS.coil.lc)} min={0} max={2} major={0.5} minor={0.02} unit="volt" title="Moving-coil voltmeter" probe="voltmeter" sweep={90} digits={1} />;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Digital voltmeter</div>
      <div data-probe="voltmeter" className="rounded-xl bg-emerald-950/70 py-2 text-center font-mono text-3xl tabular-nums text-emerald-300">{v.toFixed(3)} V</div>
    </div>
  );
}
const concSeg = (id, label, set) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: CONCS.map((c) => ({ value: c, label: `${c} M` })) });
const metalSeg = (id, label, set) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: Object.entries(METALS).map(([value, m]) => ({ value, label: m.label })) });
const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });

const Results = makeResults({
  lines: (a) => [
    ['slope', 'Change per tenfold ratio', Number.isFinite(a.slope) ? `${(a.slope * 1000).toFixed(1)} mV` : null],
    ['e0', 'E at ratio 1 (intercept)', Number.isFinite(a.E0) ? `${a.E0.toFixed(3)} V` : null],
    ['n', 'Electrons from the slope', Number.isFinite(a.electrons) ? a.electrons.toFixed(2) : null],
  ],
  truth: (s) => {
    const n = electrons(s.anode, s.cathode);
    return [`E° of ${METALS[s.anode].label.toLowerCase()} | ${METALS[s.cathode].label.toLowerCase()} is ${standardEmf({ ...s, T: s.T }).toFixed(3)} V at this temperature.`, `n = ${n}, so the e.m.f. should fall by ${((2.303 * R * (s.T + 273.15)) / (n * F) * 1000).toFixed(1)} mV for each tenfold rise in the ratio.`];
  },
});

export const spec = {
  code: 'XII-CHE-D01',
  title: 'The Nernst equation',
  subtitle: 'E = E° − (2.303 RT / nF) log₁₀ ([anode ion] / [cathode ion])',
  store: useNernst,
  Scene: CellBench,
  camera: { position: [0, 1.2, 2.6], fov: 40, target: [0, 0.42, 0], min: 1.1, max: 6 },
  glow: 'rgba(34,211,238,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.bridge === 'out') return { key: 'bridge', tone: 'warn', title: 'Circuit open', detail: 'Put the salt bridge in.' };
    return { key: 'read', tone: 'info', title: 'Read the steady value', detail: 'Then change one concentration and read again.' };
  }),
  controls: [
    metalSeg('anode', 'Negative electrode (anode)', 'setAnode'),
    metalSeg('cathode', 'Positive electrode (cathode)', 'setCathode'),
    concSeg('anodeConc', 'Salt of the anode metal', 'setAnodeConc'),
    concSeg('cathodeConc', 'Salt of the cathode metal', 'setCathodeConc'),
    seg('medium', 'Solutions made up in', [['kno3', '1 M KNO₃'], ['water', 'plain water']], 'setMedium'),
    seg('bridge', 'Salt bridge', [['out', 'out'], ['in', 'in']], 'setBridge', (s) => s.bridge),
    seg('strips', 'The metal strips are', [['cleaned', 'cleaned with emery'], ['tarnished', 'as found']], 'setStrips'),
    seg('meter', 'Voltmeter', [['digital', 'digital'], ['coil', 'moving coil']], 'setMeter'),
    { id: 'target', type: 'slider', min: 15, max: 45, step: 5, get: (s) => s.target, set: 'setTarget', label: (s) => `Water bath holds the cell at ${s.target} °C` },
    eyeControl('For the moving-coil meter: look straight down the needle.'),
    speedControl(),
    recordControls('Record the e.m.f.'),
  ],
  instruments: [
    { type: 'custom', id: 'meter', Component: Voltmeter },
    { type: 'readouts', items: [
      { id: 'r-cell', label: 'Cell', value: (s) => `${METALS[s.anode].label} | ${METALS[s.anode].ion} (${s.anodeConc} M) ‖ ${METALS[s.cathode].ion} (${s.cathodeConc} M) | ${METALS[s.cathode].label}` },
      { id: 'r-med', label: 'Made up in', value: (s) => (s.medium === 'kno3' ? '1 M KNO₃ throughout' : 'plain water') },
      { id: 'r-bridge', label: 'Salt bridge', value: (s) => s.bridge },
      { id: 'r-strips', label: 'Strips', value: (s) => s.strips },
      { id: 'r-meter', label: 'Meter', value: (s) => METERS[s.meter].label },
      { id: 'r-temp', label: 'Temperature', value: (s) => `${s.T.toFixed(1)} °C` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'nernst', title: 'E against log₁₀(ratio)', series: (s) => s.analysis.series, xLabel: 'log₁₀ ratio', yLabel: 'E / V' },
  ],
  table: stationTable([['n', 'No.'], ['cellText', 'Cell'], ['anodeConc', 'Anode salt (M)'], ['cathodeConc', 'Cathode salt (M)'], ['ratio', 'Ratio'], ['logRatio', 'log ratio'], ['emf', 'E (V)'], ['tempC', 'T (°C)']], 'nernst.csv', 'No readings yet.'),
};
