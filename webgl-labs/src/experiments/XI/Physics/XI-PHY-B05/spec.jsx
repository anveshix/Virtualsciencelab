import { WatchFace } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { useStokes } from './engine/useStokes.js';
import { BALLS, LIQUIDS, etaOf } from './engine/stokes.js';
import { JarBench } from './three/JarBench.jsx';
import { Gauge, MarkWindow } from './ui/Windows.jsx';

function Watch({ useStore }) { const seconds = useStore((s) => s.elapsed); const running = useStore((s) => s.watch === 'running'); return <WatchFace seconds={seconds} running={running} probe="watch" digits={1} title="Stopwatch (least count 0.1 s)" />; }

const Results = makeResults({
  lines: (a) => [
    ['eta', 'Mean viscosity', Number.isFinite(a.eta) ? `${a.eta.toFixed(3)} Pa·s` : null],
    ['slope', 'From the slope of v against r²', Number.isFinite(a.slopeEta) ? `${a.slopeEta.toFixed(3)} Pa·s` : null],
  ],
  truth: (s) => [`${LIQUIDS[s.liquid].label} at ${s.temp} °C has a viscosity of ${etaOf(s.liquid, s.temp).toFixed(3)} Pa·s.`],
});

export const spec = {
  code: 'XI-PHY-B05',
  title: 'Viscosity by terminal velocity',
  subtitle: 'η = 2 r² (ρ_s − ρ_l) g / 9 v, corrected for the walls of the jar',
  store: useStokes,
  Scene: JarBench,
  camera: { position: [0.3, 1.25, 4.4], fov: 40, target: [0, 1.0, 0], min: 1.2, max: 8 },
  glow: 'rgba(245,158,11,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.drop === 'floating') return { key: 'floats', tone: 'warn', title: 'The sphere floats', detail: 'Choose a denser sphere.' };
    if (t.watch === 'running') return { key: 'timing', tone: 'info', title: 'Timing', detail: 'Stop the watch as the sphere passes the lower band.' };
    if (t.drop === 'falling') return { key: 'falling', tone: 'info', title: 'Falling', detail: 'Start the watch as it passes the upper band.' };
    if (t.watch === 'stopped') return { key: 'timed', tone: 'ok', title: 'Timed', detail: 'Record this fall, or zero the watch and drop again.' };
    return { key: 'set', tone: 'info', title: 'Measure the sphere, then release it', detail: '' };
  }),
  controls: [
    { id: 'liquid', type: 'segmented', label: 'Liquid in the jar', get: (s) => s.liquid, set: 'setLiquid', options: Object.entries(LIQUIDS).map(([value, l]) => ({ value, label: l.label })) },
    { id: 'ball', type: 'select', label: 'Sphere', get: (s) => s.ball, set: 'setBall', options: Object.entries(BALLS).map(([value, b]) => ({ value, label: b.label })) },
    { id: 'tube', type: 'segmented', label: 'Jar', get: (s) => s.tube, set: 'setTube', options: [{ value: 'wide', label: 'wide (12 cm)' }, { value: 'narrow', label: 'narrow (3 cm)' }] },
    { id: 'upper', type: 'slider', min: 2, max: 30, step: 1, get: (s) => s.upper, set: 'setUpper', label: (s) => `Upper band: ${s.upper} cm below the surface` },
    { id: 'fall', type: 'slider', min: 20, max: 60, step: 1, get: (s) => s.fall, set: 'setFall', label: (s) => `Fall between the bands: ${s.fall} cm` },
    { id: 'temp', type: 'slider', min: 10, max: 35, step: 1, get: (s) => s.temp, set: 'setTemp', label: (s) => `Temperature of the liquid: ${s.temp} °C` },
    { id: 'where', type: 'segmented', label: 'Release', get: (s) => s.release, set: 'setRelease', options: [{ value: 'axis', label: 'on the axis' }, { value: 'wall', label: 'near the wall' }] },
    { id: 'prep', type: 'segmented', label: 'The sphere', get: (s) => s.prep, set: 'setPrep', options: [{ value: 'wet', label: 'wetted first' }, { value: 'dry', label: 'dropped dry' }] },
    { id: 'do', type: 'actions', items: [{ id: 'gauge', label: 'Measure the sphere', run: 'screwGauge', tone: 'ghost' }, { id: 'drop', label: 'Release the sphere', run: 'letGo', tone: 'primary' }] },
    { id: 'watch-buttons', type: 'actions', items: [{ id: 'start', label: 'Start watch', run: 'startWatch', tone: 'primary' }, { id: 'stop', label: 'Stop watch', run: 'stopWatch', tone: 'primary' }, { id: 'zero', label: 'Zero it', run: 'zeroWatch', tone: 'ghost' }] },
    eyeControl('Your eye level with the band, or above or below it.'),
    speedControl(),
    recordControls('Record this fall'),
  ],
  instruments: [
    { type: 'custom', id: 'band', Component: MarkWindow },
    { type: 'custom', id: 'watch-view', Component: Watch },
    { type: 'custom', id: 'gauge-view', Component: Gauge },
    { type: 'readouts', items: [
      { id: 'r-ball', label: 'Sphere label', value: (s) => `${BALLS[s.ball].label}` },
      { id: 'r-bands', label: 'Bands below the surface', value: (s) => `${s.upper} cm and ${s.upper + s.fall} cm` },
      { id: 'r-temp', label: 'Thermometer', value: (s) => `${s.temp} °C` },
      { id: 'r-eye', label: 'Your eye', value: (s) => ({ left: 'above the band', centre: 'level with the band', right: 'below the band' })[s.eye] },
      { id: 'r-how', label: 'Release', value: (s) => `${s.release === 'axis' ? 'on the axis' : 'near the wall'}, ${s.prep === 'wet' ? 'wetted' : 'dry'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'vr2', title: 'v against r² (steel)', series: (s) => s.analysis.series, xLabel: 'r² / mm²', yLabel: 'v / cm s⁻¹' },
  ],
  table: stationTable([['n', 'No.'], ['ball', 'Sphere'], ['radius', 'r (mm)'], ['r2', 'r² (mm²)'], ['distance', 'Fall (cm)'], ['time', 't (s)'], ['v', 'v (cm/s)'], ['vInf', 'v corrected'], ['eta', 'η (Pa·s)']], 'viscosity.csv', 'No falls timed yet.'),
};
