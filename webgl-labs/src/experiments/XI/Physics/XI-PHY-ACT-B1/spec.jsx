import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { makeVesselBench } from '../../../../shared/thermal/VesselBench.jsx';
import { makeThermometer } from '../../../../shared/thermal/Thermometer.jsx';
import { THERMOMETERS, WAXES, looks, useWax } from './engine/useWax.js';

const COLOUR = { 'clear liquid': '#fcd34d', clouding: '#fde68a', solid: '#f8fafc' };
const Scene = makeVesselBench(useWax, { tube: true, look: (s) => ({ finish: 'glass', lid: false, fill: 0.6, colour: COLOUR[looks(s.solid)], liquidColour: COLOUR[looks(s.solid)], jacket: false }) });
const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const Results = makeResults({
  lines: (a) => [
    ['plateau', 'Plateau in your readings', Number.isFinite(a.plateau) ? `${a.plateau.toFixed(1)} °C over ${a.points} readings` : null],
    ['tm', 'So the melting point is about', Number.isFinite(a.plateau) ? `${Math.round(a.plateau)} °C` : null],
  ],
  truth: (s) => [`${WAXES[s.wax].label} melts at ${WAXES[s.wax].Tm} °C and gives out ${(WAXES[s.wax].latent / 1000).toFixed(0)} kJ per kilogram as it sets.`],
});

export const spec = {
  code: 'XI-PHY-ACT-B1',
  title: 'Cooling of molten wax',
  subtitle: 'While it sets, the temperature stays put: the latent heat is coming out',
  store: useWax,
  Scene,
  camera: { position: [0.25, 1.5, 3.1], fov: 40, target: [0, 1.0, 0], min: 1.2, max: 7 },
  glow: 'rgba(251,191,36,0.07)',
  status: (s) => stationStatus(s, (t) => (t.pot === 'cooling' ? { key: 'cooling', tone: 'info', title: `${clockText(t.clock)}: ${looks(t.solid)}`, detail: `A reading every ${t.auto || t.interval} s.` } : { key: 'ready', tone: 'info', title: 'Warm the tube, then start the run', detail: 'Start above the melting point to see it set.' })),
  controls: [
    { id: 'wax', type: 'segmented', label: 'Wax', get: (s) => s.wax, set: 'setWax', options: Object.entries(WAXES).map(([value, w]) => ({ value, label: w.label })) },
    { id: 'start', type: 'slider', min: 40, max: 100, step: 1, get: (s) => s.startTemp, set: 'setStart', label: (s) => `Warmed to ${s.startTemp} °C` },
    { id: 'room', type: 'slider', min: 20, max: 70, step: 1, get: (s) => s.room, set: 'setRoom', label: (s) => `Room: ${s.room} °C` },
    { id: 'thermo', type: 'segmented', label: 'Thermometer', get: (s) => s.thermo, set: 'setThermometer', options: Object.entries(THERMOMETERS).map(([value, lc]) => ({ value, label: `${lc} °C` })) },
    { id: 'interval', type: 'segmented', label: 'Read it every', get: (s) => s.interval, set: 'setInterval', options: [{ value: 30, label: '30 s' }, { value: 60, label: 'minute' }, { value: 300, label: '5 min' }] },
    { id: 'stir', type: 'segmented', label: 'Stirring', get: (s) => s.stirred, set: 'setStirred', options: [{ value: true, label: 'stirred' }, { value: false, label: 'left alone' }] },
    { id: 'go', type: 'actions', items: [{ id: 'begin', label: 'Take it out and start', run: 'begin', tone: 'primary' }] },
    eyeControl('Your eye level with the top of the thread, or above or below it.'),
    speedControl(),
    recordControls('Read it now'),
  ],
  instruments: [
    { type: 'custom', id: 'thermo-view', Component: makeThermometer((s) => THERMOMETERS[s.thermo]) },
    { type: 'readouts', items: [
      { id: 'r-clock', label: 'Stop clock', value: (s) => clockText(s.clock) },
      { id: 'r-look', label: 'The wax looks', value: (s) => looks(s.solid) },
      { id: 'r-set', label: 'Run', value: (s) => `${WAXES[s.wax].label.toLowerCase()}, from ${s.startTemp} °C, room ${s.room} °C` },
      { id: 'r-how', label: 'Readings', value: (s) => `every ${s.interval} s, ${s.stirred ? 'stirred' : 'not stirred'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'curve', title: 'Temperature against time', series: (s) => s.analysis.series, xLabel: 't / min', yLabel: 'θ / °C' },
  ],
  table: stationTable([['n', 'No.'], ['time', 't (s)'], ['min', 't (min)'], ['temp', 'θ (°C)'], ['excess', 'θ − θ₀'], ['state', 'The wax']], 'wax-cooling.csv', 'No readings yet.'),
};
