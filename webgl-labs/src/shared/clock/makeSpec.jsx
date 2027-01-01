/** The spec of a clock-reaction bench. */
import { makeResults } from '../station/results.jsx';
import { WatchFace } from '../station/lens.jsx';
import { recordControls, speedControl, stationTable } from '../station/spec.js';
import { stationStatus } from '../station/createStation.js';
import { GLASS } from '../ui/kit.jsx';
import { ClockBench } from './ClockBench.jsx';
import { IODINE, THIO, VANISHED, blueness, totalMl, visibility } from './physics.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const seg = (id, label, options, set) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: options.map(([value, text]) => ({ value, label: text })) });
const slider = (id, field, min, max, step, set, label) => ({ id, type: 'slider', min, max, step, get: (s) => s[field], set, label });

function Watch({ useStore }) {
  const seconds = useStore((s) => +s.elapsed.toFixed(1)); const running = useStore((s) => s.flask === 'running');
  return <WatchFace seconds={seconds} running={running} digits={1} />;
}
/** Looking down into the flask at the cross beneath it. */
function TopView({ useStore }) {
  const v = useStore((s) => +visibility(s).toFixed(3)); const clean = useStore((s) => (s.cross === 'faint' ? 0.35 : 1));
  const cloud = 1 - Math.min(1, v / clean);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>Looking down at the cross</div>
      <svg viewBox="0 0 200 150" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="The cross seen through the flask" data-probe="topview">
        <desc>{`Cross visibility ${v}`}</desc>
        <circle cx={100} cy={75} r={68} fill="#f8fafc" />
        <g stroke="#111827" strokeWidth={13} opacity={v < VANISHED ? 0 : Math.min(1, v)}><line x1={70} y1={45} x2={130} y2={105} /><line x1={130} y1={45} x2={70} y2={105} /></g>
        <circle cx={100} cy={75} r={68} fill="#fef3c7" opacity={cloud * 0.93} />
      </svg>
    </div>
  );
}

function results(kind) {
  return makeResults({
    lines: (a) => [
      ['order', 'Order (slope of ln(1/t) against ln c)', Number.isFinite(a.order) ? a.order.toFixed(2) : null],
      ['slope', '1/t per mol/L', Number.isFinite(a.slope) ? `${a.slope.toFixed(2)} L mol⁻¹ s⁻¹` : null],
      ['ea', 'Activation energy', Number.isFinite(a.Ea) ? `${a.Ea.toFixed(1)} kJ/mol` : null],
    ],
    truth: () => (kind === 'thio'
      ? ['First order in thiosulphate (with the acid in large excess).', `The activation energy is ${THIO.Ea / 1000} kJ/mol: the rate nearly doubles for every 10 °C.`]
      : ['First order in iodide and first order in hydrogen peroxide.', `The activation energy is ${IODINE.Ea / 1000} kJ/mol.`]),
  });
}

export function makeSpec({ code, kind, title, subtitle, store }) {
  const Scene = () => <ClockBench useStore={store} />;
  const thio = kind === 'thio';
  return {
    code, title, subtitle, store, Scene,
    camera: { position: [0.25, 1.45, 2.75], fov: 40, target: [0.08, 0.28, 0], min: 1.1, max: 6 },
    glow: thio ? 'rgba(250,204,21,0.07)' : 'rgba(99,102,241,0.08)',
    status: (s) => stationStatus(s, (t) => {
      if (t.flask === 'running') return { key: 'run', tone: 'info', title: thio ? 'Watch the cross' : 'Watch the colour', detail: 'Stop the watch the moment it happens.' };
      if (t.flask === 'used') return { key: 'used', tone: 'note', title: 'Record the time, then wash the flask', detail: '' };
      return { key: 'ready', tone: 'info', title: thio ? 'Add the acid and start the watch' : 'Add the peroxide and start the watch', detail: '' };
    }),
    controls: [
      ...(thio
        ? [
          slider('thio', 'thio', 10, 50, 5, 'setThio', (s) => `Sodium thiosulphate (0.15 M): ${s.thio} mL`),
          slider('water', 'water', 0, 40, 5, 'setWater', (s) => `Water: ${s.water} mL`),
          slider('acid', 'acid', 5, 10, 1, 'setAcid', (s) => `Dilute HCl: ${s.acid} mL`),
          slider('target', 'target', 15, 65, 5, 'setTarget', (s) => `Bath warms the thiosulphate to ${s.target} °C`),
          seg('cross', 'The cross on the paper', [['bold', 'bold'], ['faint', 'faint']], 'setCross'),
        ]
        : [
          slider('ki', 'ki', 2, 20, 2, 'setKi', (s) => `Potassium iodide (0.1 M): ${s.ki} mL`),
          slider('water', 'water', 0, 18, 2, 'setWater', (s) => `Water: ${s.water} mL`),
          slider('h2o2', 'h2o2', 5, 15, 5, 'setH2o2', (s) => `Hydrogen peroxide (0.2 M): ${s.h2o2} mL`),
          slider('target', 'target', 15, 45, 5, 'setTarget', (s) => `Bath warms both solutions to ${s.target} °C`),
          seg('starch', 'Starch solution', [['fresh', 'made today'], ['stale', 'a week old']], 'setStarch'),
        ]),
      { id: 'go', type: 'actions', items: [
        { id: 'start', label: thio ? 'Add the acid, start the watch' : 'Add the peroxide, start the watch', run: 'start', tone: 'primary' },
        { id: 'stop', label: 'Stop the watch', run: 'stop', tone: 'primary' },
        { id: 'wash', label: 'Wash the flask', run: 'wash', tone: 'ghost' },
      ] },
      speedControl(),
      recordControls('Record the time'),
    ],
    instruments: [
      { type: 'custom', id: 'watch', Component: Watch },
      ...(thio ? [{ type: 'custom', id: 'topview', Component: TopView }] : []),
      { type: 'readouts', items: [
        { id: 'r-vol', label: 'In the flask', value: (s) => (thio ? `${s.thio} + ${s.water} mL, then ${s.acid} mL acid: ${totalMl(s)} mL` : `KI ${s.ki} + water ${s.water} + H₂O₂ ${s.h2o2} + 10 mL thiosulphate and starch: ${totalMl(s)} mL`) },
        { id: 'r-temp', label: 'Thermometer', value: (s) => `${(Math.round(s.th * 2) / 2).toFixed(1)} °C` },
        { id: 'r-bath', label: 'Bath set to', value: (s) => `${s.target} °C` },
        { id: 'r-flask', label: 'Flask', value: (s) => ({ clean: 'clean', running: 'reacting', used: 'used: wash it' })[s.flask] },
        thio ? { id: 'r-cross', label: 'Cross', value: (s) => `${s.cross}` } : { id: 'r-starch', label: 'Colour', value: (s) => `${blueness(s) > 0.05 ? 'blue-black' : 'colourless'} (starch ${s.starch === 'stale' ? 'stale' : 'fresh'})` },
      ] },
      { type: 'custom', id: 'results', Component: results(kind) },
      { type: 'plot', id: 'order', title: '1/t against concentration', series: (s) => s.analysis.series, xLabel: thio ? '[S₂O₃²⁻] / mol L⁻¹' : '[I⁻] / mol L⁻¹', yLabel: '1/t / s⁻¹' },
      { type: 'plot', id: 'arrhenius', title: 'Arrhenius: ln(1/t) against 1000/T', series: (s) => s.analysis.arrSeries, xLabel: '1000/T', yLabel: 'ln(1/t)' },
    ],
    table: stationTable(
      thio ? [['n', 'No.'], ['thioVolume', 'Thio (mL)'], ['waterVolume', 'Water (mL)'], ['conc', '[S₂O₃²⁻] (M)'], ['tempC', 'T (°C)'], ['time', 't (s)'], ['rate', '1/t (s⁻¹)']]
        : [['n', 'No.'], ['kiVolume', 'KI (mL)'], ['waterVolume', 'Water (mL)'], ['conc', '[I⁻] (M)'], ['tempC', 'T (°C)'], ['time', 't (s)'], ['rate', '1/t (s⁻¹)']],
      `${code.toLowerCase()}.csv`, 'No times recorded yet.'),
  };
}
