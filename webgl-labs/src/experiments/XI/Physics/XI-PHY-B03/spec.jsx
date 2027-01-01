import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, barometer, moving, readClosed, readOpen } from './engine/boyle.js';
import { useBoyle } from './engine/useBoyle.js';
import { BoyleBench } from './three/BoyleBench.jsx';

function Closed({ useStore }) { const v = useStore(readClosed); return <ScaleLens value={v} major={1} minor={0.1} span={3} unit="cm" title="Mercury in the closed limb (closed end at 85.0 cm)" probe="closed-lens" digits={0} />; }
function Open({ useStore }) { const v = useStore(readOpen); return <ScaleLens value={v} major={1} minor={0.1} span={3} unit="cm" title="Mercury in the open limb" probe="open-lens" digits={0} />; }
function Baro({ useStore }) { const v = useStore(barometer); return <ScaleLens value={v} major={1} minor={0.1} span={3} unit="cm Hg" title="Fortin barometer" probe="baro-lens" digits={0} />; }

const Results = makeResults({
  lines: (a) => [
    ['mean', 'Mean P × V', Number.isFinite(a.mean) ? `${Math.round(a.mean)} cm Hg · cm³` : null],
    ['spread', 'Spread of P × V', Number.isFinite(a.spread) ? `${a.spread.toFixed(1)} %` : null],
    ['slope', 'Slope of P against 1/V', Number.isFinite(a.slope) ? `${Math.round(a.slope)} cm Hg · cm³` : null],
  ],
  truth: (s) => [`The barometer stood at ${s.hidden.H.toFixed(2)} cm; the trapped air gave PV = ${Math.round(s.hidden.K)} cm Hg · cm³ at room temperature (${s.hidden.room.toFixed(0)} °C).`],
});

export const spec = {
  code: CFG.code,
  title: "Boyle's law",
  subtitle: 'PV = constant for a fixed mass of gas at a fixed temperature',
  store: useBoyle,
  Scene: BoyleBench,
  camera: CFG.camera,
  glow: 'rgba(148,163,184,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (moving(t)) return { key: 'moving', tone: 'info', title: 'The open limb is moving', detail: '' };
    return { key: 'set', tone: 'ok', title: 'Read both levels', detail: 'Give the gas time to come back to room temperature first.' };
  }),
  controls: [
    { id: 'limb', type: 'slider', min: CFG.min, max: CFG.max, step: 0.5, get: (s) => s.aim, set: 'setLimb', label: () => 'Height of the open limb' },
    { id: 'move', type: 'segmented', label: 'Move it', get: (s) => s.move, set: 'setMove', options: [{ value: 'slowly', label: 'slowly' }, { value: 'quickly', label: 'quickly' }] },
    { id: 'do', type: 'actions', items: [{ id: 'baro', label: 'Note the barometer', run: 'readBarometer', tone: 'ghost' }, { id: 'wait', label: 'Wait a minute', run: 'wait', tone: 'ghost' }] },
    eyeControl('Your eye level with each mercury surface, or above or below it.'),
    speedControl(),
    recordControls('Record both levels'),
  ],
  instruments: [
    { type: 'custom', id: 'closed', Component: Closed },
    { type: 'custom', id: 'open', Component: Open },
    { type: 'custom', id: 'baro-view', Component: Baro },
    { type: 'readouts', items: [
      { id: 'r-baro', label: 'Barometer noted', value: (s) => (s.baro === null ? 'not yet' : `${s.baro.toFixed(1)} cm`) },
      { id: 'r-move', label: 'Moving the limb', value: (s) => s.move },
      { id: 'r-room', label: 'Room thermometer', value: (s) => `${s.hidden.room.toFixed(0)} °C` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'pv', title: 'P against 1/V', series: (s) => s.analysis.series, xLabel: '1/V / cm⁻³', yLabel: 'P / cm Hg' },
  ],
  table: stationTable([['n', 'No.'], ['h', 'h (cm)'], ['P', 'P = H + h (cm Hg)'], ['L', 'Air column (cm)'], ['V', 'V (cm³)'], ['inv', '1/V'], ['PV', 'P × V']], 'boyle.csv', 'No readings yet.'),
};
