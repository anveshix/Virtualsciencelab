import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { useResonance } from './engine/useResonance.js';
import { FORKS, column, resonanceAt, soundSpeed } from './engine/resonance.js';
import { TubeBench } from './three/TubeBench.jsx';
import { Meter } from './ui/Meter.jsx';

function Level({ useStore }) { const v = useStore((s) => column(s) + parallaxOf(s.eye, 0.3)); return <ScaleLens value={v} major={1} minor={0.1} span={2.5} unit="cm" title="Water level on the scale (zero at the mouth)" probe="level-lens" digits={0} />; }

const Results = makeResults({
  lines: (a) => [
    ['v', 'Speed of sound (both resonances)', Number.isFinite(a.v) ? `${a.v.toFixed(1)} m/s` : null],
    ['e', 'End correction', Number.isFinite(a.e) ? `${a.e.toFixed(2)} cm` : null],
    ['fit', 'From L against 1/f', a.fit ? `${a.fit.v.toFixed(0)} m/s, e = ${a.fit.e.toFixed(1)} cm` : null],
    ['one', 'First resonances with e = 0.6 r', Number.isFinite(a.single) ? `${a.single.toFixed(0)} m/s` : null],
  ],
  truth: (s) => [`At ${s.temp} °C sound travels at ${soundSpeed(s.temp).toFixed(1)} m/s; the end correction of this tube is ${s.hidden.e.toFixed(2)} cm. With the ${FORKS[s.fork]} Hz fork the resonances are at ${resonanceAt(s, 1).toFixed(1)} and ${resonanceAt(s, 2).toFixed(1)} cm.`],
});

export const spec = {
  code: 'XI-PHY-B10',
  title: 'Speed of sound in a resonance tube',
  subtitle: 'v = 2 f (L₂ − L₁), and the end correction e = (L₂ − 3 L₁) / 2',
  store: useResonance,
  Scene: TubeBench,
  camera: { position: [0.5, 1.55, 5.3], fov: 40, target: [0.12, 1.14, 0], min: 1.2, max: 8 },
  glow: 'rgba(34,211,238,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.tuning === 'silent') return { key: 'silent', tone: 'info', title: 'Strike the fork', detail: 'Then move the water until the note swells.' };
    return { key: 'ringing', tone: 'info', title: 'Listen for the swell', detail: 'Move the water slowly up and down past it.' };
  }),
  controls: [
    { id: 'fork', type: 'segmented', label: 'Tuning fork', get: (s) => s.fork, set: 'setFork', options: Object.entries(FORKS).map(([value, f]) => ({ value, label: `${f}` })) },
    { id: 'coarse', type: 'slider', min: 2, max: 98, step: 0.5, get: (s) => s.coarse, set: 'setCoarse', label: () => 'Air column: move the reservoir (cm)' },
    { id: 'fine', type: 'slider', min: -1, max: 1, step: 0.05, get: (s) => s.fine, set: 'setFine', label: () => 'Fine adjustment (cm)' },
    { id: 'temp', type: 'slider', min: 10, max: 45, step: 1, get: (s) => s.temp, set: 'setTemp', label: (s) => `Room temperature: ${s.temp} °C` },
    { id: 'strike', type: 'actions', items: [{ id: 'strike', label: 'Strike the fork', run: 'strike', tone: 'primary' }] },
    { id: 'mode', type: 'segmented', label: 'This level is the', get: (s) => s.resonance, set: 'setResonance', options: [{ value: 'first', label: 'first resonance' }, { value: 'second', label: 'second resonance' }] },
    eyeControl('Your eye level with the water surface, or above or below it.'),
    speedControl(),
    recordControls('Note this level'),
  ],
  instruments: [
    { type: 'custom', id: 'meter', Component: Meter },
    { type: 'custom', id: 'level', Component: Level },
    { type: 'readouts', items: [
      { id: 'r-fork', label: 'Fork', value: (s) => `${FORKS[s.fork]} Hz` },
      { id: 'r-col', label: 'Air column set', value: (s) => `${column(s).toFixed(2)} cm` },
      { id: 'r-temp', label: 'Thermometer', value: (s) => `${s.temp} °C` },
      { id: 'r-res', label: 'Noting', value: (s) => `${s.resonance} resonance` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'lf', title: 'First resonance length against 1/f', series: (s) => s.analysis.series, xLabel: '1/f / ms', yLabel: 'L / cm' },
  ],
  table: stationTable([['n', 'No.'], ['fork', 'Fork'], ['res', 'Resonance'], ['L', 'L (cm)'], ['temp', 't (°C)']], 'resonance-tube.csv', 'No levels noted yet.'),
};
