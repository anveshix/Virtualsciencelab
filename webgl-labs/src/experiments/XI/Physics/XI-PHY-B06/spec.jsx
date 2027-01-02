import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { makeVesselBench } from '../../../../shared/thermal/VesselBench.jsx';
import { makeThermometer } from '../../../../shared/thermal/Thermometer.jsx';
import { roomAt } from '../../../../shared/thermal/cooling.js';
import { VESSELS, heatCapacity, lossNow, useCoolingCurve } from './engine/useCoolingCurve.js';

const Scene = makeVesselBench(useCoolingCurve, { look: (s) => ({ finish: s.vessel, lid: s.lid, fill: 0.25 + (s.massG / 300) * 0.65, colour: '#38bdf8', jacket: true }) });
const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const Results = makeResults({
  lines: (a) => [
    ['k', 'Cooling constant k', Number.isFinite(a.k) ? `${a.k.toFixed(5)} s⁻¹` : null],
    ['half', 'Excess halves every', Number.isFinite(a.half) ? `${(a.half / 60).toFixed(1)} min` : null],
    ['r2', 'Straightness of the log graph', Number.isFinite(a.r2) ? `R² = ${a.r2.toFixed(4)}` : null],
    ['bend', 'Early k over late k', a.bend ? `${a.bend.toFixed(2)}` : null],
  ],
  truth: (s) => [`This vessel holds ${heatCapacity(s).toFixed(0)} J/K and loses about ${lossNow(s, s.startTemp).toFixed(2)} W/K at ${s.startTemp} °C: k starts near ${(lossNow(s, s.startTemp) / heatCapacity(s)).toFixed(5)} s⁻¹ and eases as it cools.`],
});

export const spec = {
  code: 'XI-PHY-B06',
  title: "Newton's law of cooling",
  subtitle: 'dθ/dt = −k (θ − θ₀), so ln(θ − θ₀) falls in a straight line',
  store: useCoolingCurve,
  Scene,
  camera: { position: [0.25, 1.45, 3.2], fov: 40, target: [0, 0.85, 0], min: 1.2, max: 7 },
  glow: 'rgba(251,146,60,0.07)',
  status: (s) => stationStatus(s, (t) => (t.pot === 'cooling' ? { key: 'cooling', tone: 'info', title: `Cooling: ${clockText(t.clock)}`, detail: t.auto ? `A reading every ${t.auto} s.` : 'Read the thermometer when you wish.' } : { key: 'ready', tone: 'info', title: 'Set the vessel up, then pour and start', detail: '' })),
  controls: [
    { id: 'vessel', type: 'segmented', label: 'Calorimeter', get: (s) => s.vessel, set: 'setVessel', options: Object.entries(VESSELS).map(([value, label]) => ({ value, label })) },
    { id: 'mass', type: 'slider', min: 50, max: 300, step: 10, get: (s) => s.massG, set: 'setMass', label: (s) => `Water poured in: ${s.massG} g` },
    { id: 'start', type: 'slider', min: 50, max: 95, step: 1, get: (s) => s.startTemp, set: 'setStart', label: (s) => `Water at the start: ${s.startTemp} °C` },
    { id: 'room', type: 'slider', min: 15, max: 35, step: 1, get: (s) => s.room, set: 'setRoom', label: (s) => `Room: ${s.room} °C` },
    { id: 'lid', type: 'segmented', label: 'Lid', get: (s) => s.lid, set: 'setLid', options: [{ value: false, label: 'off' }, { value: true, label: 'on' }] },
    { id: 'stir', type: 'segmented', label: 'Stirring', get: (s) => s.stirred, set: 'setStirred', options: [{ value: true, label: 'stirred' }, { value: false, label: 'left alone' }] },
    { id: 'go', type: 'actions', items: [{ id: 'begin', label: 'Pour and start the clock', run: 'begin', tone: 'primary' }] },
    { id: 'auto', type: 'segmented', label: 'Readings', get: (s) => s.auto, set: 'setAuto', options: [{ value: 0, label: 'by hand' }, { value: 30, label: 'every 30 s' }, { value: 60, label: 'every minute' }] },
    eyeControl('Your eye level with the top of the thread, or above or below it.'),
    speedControl(),
    recordControls('Read the thermometer'),
  ],
  instruments: [
    { type: 'custom', id: 'thermo', Component: makeThermometer(() => 0.5) },
    { type: 'readouts', items: [
      { id: 'r-clock', label: 'Stop clock', value: (s) => clockText(s.clock) },
      { id: 'r-room', label: 'Room thermometer', value: (s) => `${(Math.round(roomAt(s.room, s.clock) * 2) / 2).toFixed(1)} °C` },
      { id: 'r-vessel', label: 'Vessel', value: (s) => `${VESSELS[s.vessel]}, ${s.lid ? 'lidded' : 'open'}` },
      { id: 'r-auto', label: 'Readings', value: (s) => (s.auto ? `every ${s.auto} s` : 'by hand') },
      { id: 'r-fill', label: 'Filled with', value: (s) => `${s.massG} g at ${s.startTemp} °C, ${s.stirred ? 'stirred' : 'not stirred'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'ln', title: 'ln(θ − θ₀) against time', series: (s) => s.analysis.series, xLabel: 't / s', yLabel: 'ln(θ − θ₀)' },
    { type: 'plot', id: 'curve', title: 'Cooling curve', series: (s) => s.analysis.curve, xLabel: 't / s', yLabel: 'θ / °C' },
  ],
  table: stationTable([['n', 'No.'], ['time', 't (s)'], ['min', 't (min)'], ['temp', 'θ (°C)'], ['room', 'θ₀ (°C)'], ['excess', 'θ − θ₀'], ['ln', 'ln(θ − θ₀)'], ['vessel', 'Vessel']], 'cooling-curve.csv', 'No readings yet.'),
};
