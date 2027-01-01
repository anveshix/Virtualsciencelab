import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { makeVesselBench } from '../../../../shared/thermal/VesselBench.jsx';
import { makeThermometer } from '../../../../shared/thermal/Thermometer.jsx';
import { LIQUIDS, roomAt } from '../../../../shared/thermal/cooling.js';
import { SURFACES, heatCapacity, lossNow, useFactors } from './engine/useFactors.js';

const Scene = makeVesselBench(useFactors, { look: (s) => ({ finish: s.surface, lid: s.lid, fill: 0.2 + (s.volume / 500) * 0.75, colour: LIQUIDS[s.liquid].colour, jacket: false }) });
const clockText = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const Results = makeResults({
  lines: (a) => [
    ...a.table.map((g, i) => [`k${i}`, g.key, `k = ${(g.k * 1000).toFixed(2)} × 10⁻³ s⁻¹`]),
    ...a.fair.slice(0, 4).map((p, i) => [`f${i}`, `Changing only the ${p.factor}`, `${p.faster.key.split(', ')[['liquid', 'surface', 'cover', 'volume'].indexOf(p.factor)]} cools ${p.ratio.toFixed(2)}× faster`]),
  ],
  truth: (s) => [`As set now: ${heatCapacity(s).toFixed(0)} J/K losing ${lossNow(s).toFixed(2)} W/K, so k ≈ ${(lossNow(s) / heatCapacity(s) * 1000).toFixed(2)} × 10⁻³ s⁻¹ at the start.`],
});

export const spec = {
  code: 'XI-PHY-ACT-B5',
  title: 'What makes heat leak faster',
  subtitle: 'k = (loss per kelvin) ÷ (heat capacity)',
  store: useFactors,
  Scene,
  camera: { position: [0.25, 1.45, 3.2], fov: 40, target: [0, 0.85, 0], min: 1.2, max: 7 },
  glow: 'rgba(214,211,209,0.07)',
  status: (s) => stationStatus(s, (t) => (t.pot === 'cooling' ? { key: 'cooling', tone: 'info', title: `Cooling: ${clockText(t.clock)}`, detail: t.auto ? `A reading every ${t.auto} s.` : 'Read the thermometer when you wish.' } : { key: 'ready', tone: 'info', title: 'Choose the vessel, then pour and start', detail: 'Change one thing between runs.' })),
  controls: [
    { id: 'surface', type: 'segmented', label: 'Calorimeter surface', get: (s) => s.surface, set: 'setSurface', options: Object.entries(SURFACES).map(([value, label]) => ({ value, label })) },
    { id: 'liquid', type: 'segmented', label: 'Liquid', get: (s) => s.liquid, set: 'setLiquid', options: Object.entries(LIQUIDS).map(([value, l]) => ({ value, label: l.label })) },
    { id: 'lid', type: 'segmented', label: 'Cover', get: (s) => s.lid, set: 'setLid', options: [{ value: false, label: 'open' }, { value: true, label: 'lid on' }] },
    { id: 'volume', type: 'slider', min: 100, max: 500, step: 25, get: (s) => s.volume, set: 'setVolume', label: (s) => `Volume: ${s.volume} cm³` },
    { id: 'excess', type: 'slider', min: 10, max: 70, step: 1, get: (s) => s.startExcess, set: 'setExcess', label: (s) => `Hotter than the room by ${s.startExcess} °C` },
    { id: 'room', type: 'slider', min: 18, max: 40, step: 1, get: (s) => s.room, set: 'setRoom', label: (s) => `Room: ${s.room} °C` },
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
      { id: 'r-set', label: 'In the bench', value: (s) => `${s.volume} cm³ of ${LIQUIDS[s.liquid].label.toLowerCase()}, ${SURFACES[s.surface].toLowerCase()}, ${s.lid ? 'lidded' : 'open'}` },
      { id: 'r-auto', label: 'Readings', value: (s) => (s.auto ? `every ${s.auto} s` : 'by hand') },
      { id: 'r-how', label: 'Start', value: (s) => `${s.startExcess} °C over the room, ${s.stirred ? 'stirred' : 'not stirred'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'ln', title: 'ln(excess) against time, last run', series: (s) => s.analysis.series, xLabel: 't / s', yLabel: 'ln(θ − θ₀)' },
  ],
  table: stationTable([['n', 'No.'], ['time', 't (s)'], ['temp', 'θ (°C)'], ['excess', 'θ − θ₀'], ['ln', 'ln'], ['surface', 'Surface'], ['liquid', 'Liquid'], ['cover', 'Cover'], ['volume', 'cm³']], 'cooling-factors.csv', 'No readings yet.'),
};
