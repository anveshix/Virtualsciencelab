import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { useMixtures } from './engine/useMixtures.js';
import { CALS, SOLIDS } from './engine/mixtures.js';
import { MixturesBench } from './three/MixturesBench.jsx';

function Heater({ useStore }) { const v = useStore((s) => s.th + parallaxOf(s.eye, 0.5)); return <ScaleLens value={v} major={5} minor={0.5} span={8} unit="°C" title="Heater thermometer (0.5 °C)" probe="heater-lens" digits={0} />; }
function Water({ useStore }) { const v = useStore((s) => s.twr + parallaxOf(s.eye, 0.1)); return <ScaleLens value={v} major={1} minor={0.1} span={2} unit="°C" title="Calorimeter thermometer (0.1 °C)" probe="water-lens" digits={0} />; }

const Results = makeResults({
  lines: (a) => [
    ['s', 'Specific heat capacity', Number.isFinite(a.mean) ? `${Math.round(a.mean)} J/kg/K (${a.solid})` : null],
    ['cal', 'In calories', Number.isFinite(a.mean) ? `${(a.mean / 4186).toFixed(3)} cal/g/°C` : null],
  ],
  truth: (s) => [`${SOLIDS[s.solid].label} has a specific heat capacity of ${SOLIDS[s.solid].c} J/kg/K.`],
});

export const spec = {
  code: 'XI-PHY-B07',
  title: 'Specific heat by the method of mixtures',
  subtitle: 's = (m_w s_w + W)(θ − θ₁) / m (θ₂ − θ)',
  store: useMixtures,
  Scene: MixturesBench,
  camera: { position: [0.15, 1.45, 3.4], fov: 40, target: [0, 0.75, 0], min: 1.2, max: 7 },
  glow: 'rgba(248,113,113,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.block === 'cold') return { key: 'cold', tone: 'info', title: 'Heat the block in the steam heater', detail: 'Note the water temperature before the block goes in.' };
    if (t.block === 'heating') return { key: 'heating', tone: 'info', title: 'Heating', detail: 'When the heater thermometer stops rising, move the block across.' };
    if (t.block === 'moving') return { key: 'moving', tone: 'info', title: 'Across to the calorimeter', detail: '' };
    return { key: 'mixing', tone: 'info', title: 'Stir and watch for the highest temperature', detail: 'Note it, then record.' };
  }),
  controls: [
    { id: 'solid', type: 'segmented', label: 'Solid', get: (s) => s.solid, set: 'setSolid', options: Object.entries(SOLIDS).map(([value, x]) => ({ value, label: x.label })) },
    { id: 'cal', type: 'segmented', label: 'Calorimeter with stirrer', get: (s) => s.cal, set: 'setCal', options: Object.entries(CALS).map(([value, x]) => ({ value, label: x.label })) },
    { id: 'msolid', type: 'slider', min: 50, max: 200, step: 5, get: (s) => s.solidMass, set: 'setSolidMass', label: (s) => `Block: ${s.solidMass} g` },
    { id: 'mwater', type: 'slider', min: 80, max: 200, step: 5, get: (s) => s.waterMass, set: 'setWaterMass', label: (s) => `Water: ${s.waterMass} g` },
    { id: 'heater', type: 'slider', min: 50, max: 100, step: 1, get: (s) => s.heater, set: 'setHeater', label: (s) => `Steam heater at ${s.heater} °C` },
    { id: 'wstart', type: 'slider', min: 15, max: 60, step: 1, get: (s) => s.waterStart, set: 'setWaterStart', label: (s) => `Water poured at ${s.waterStart} °C` },
    { id: 'go', type: 'actions', items: [{ id: 'heat', label: 'Heat the block', run: 'heat', tone: 'ghost' }, { id: 'nwater', label: 'Note the water', run: 'noteWater', tone: 'primary' }, { id: 'move', label: 'Move it across', run: 'move', tone: 'primary' }, { id: 'nhigh', label: 'Note the highest', run: 'noteHighest', tone: 'primary' }, { id: 'again', label: 'New run', run: 'again', tone: 'ghost' }] },
    { id: 'transfer', type: 'segmented', label: 'Transfer', get: (s) => s.transfer, set: 'setTransfer', options: [{ value: 'quick', label: 'quick' }, { value: 'slow', label: 'dawdle' }] },
    { id: 'stir', type: 'segmented', label: 'Stirring', get: (s) => s.stirred, set: 'setStirred', options: [{ value: true, label: 'stirred' }, { value: false, label: 'left alone' }] },
    { id: 'we', type: 'segmented', label: 'Calorimeter’s water equivalent', get: (s) => s.useWE, set: 'setUseWE', options: [{ value: true, label: 'included' }, { value: false, label: 'left out' }] },
    eyeControl('Your eye level with the top of the thread, or above or below it.'),
    speedControl(),
    recordControls('Work out this run'),
  ],
  instruments: [
    { type: 'custom', id: 'heater-view', Component: Heater },
    { type: 'custom', id: 'water-view', Component: Water },
    { type: 'readouts', items: [
      { id: 'r-masses', label: 'On the balance', value: (s) => `block ${s.solidMass.toFixed(0)} g, water ${s.waterMass.toFixed(0)} g` },
      { id: 'r-cal', label: 'Calorimeter', value: (s) => `${CALS[s.cal].label}, ${s.useWE ? 'counted' : 'ignored'}` },
      { id: 'r-notes', label: 'Noted', value: (s) => `θ₁ ${s.theta1 ? s.theta1.v.toFixed(1) : '—'}, θ₂ ${s.theta2 ? s.theta2.v.toFixed(1) : '—'}, θ ${s.thetaF ? s.thetaF.v.toFixed(1) : '—'}` },
      { id: 'r-set', label: 'Set up', value: (s) => `heater at ${s.heater} °C, water poured at ${s.waterStart} °C` },
      { id: 'r-how', label: 'Method', value: (s) => `${s.transfer} transfer, ${s.stirred ? 'stirred' : 'not stirred'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'No.'], ['solid', 'Solid'], ['ms', 'Block (g)'], ['mw', 'Water (g)'], ['t2', 'θ₂'], ['t1', 'θ₁'], ['tf', 'θ'], ['rise', 'Rise'], ['s', 's (J/kg/K)']], 'specific-heat.csv', 'No runs yet.'),
};
