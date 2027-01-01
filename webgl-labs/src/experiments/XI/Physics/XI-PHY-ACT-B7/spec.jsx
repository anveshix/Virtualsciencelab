import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, THROATS, VALVE, airDrawn, settledLevels, shown } from './engine/venturi.js';
import { useVenturi } from './engine/useVenturi.js';
import { VenturiBench } from './three/VenturiBench.jsx';

function Wide({ useStore }) { const h = useStore((s) => shown(s).hw); return <ScaleLens value={h} major={5} minor={1} span={20} unit="mm" title="Standpipe on the wide part (mm)" probe="wide-lens" />; }
function Narrow({ useStore }) { const h = useStore((s) => shown(s).ht); return <ScaleLens value={h} major={5} minor={1} span={20} unit="mm" title="Standpipe on the throat (mm)" probe="throat-lens" />; }

const Results = makeResults({
  lines: (a) => a.groups.map((g) => [`rho-${g.key}`, `Density of the liquid from ΔP against Q², throat ${g.label} (${g.n})`, `${Math.round(g.rho)} kg/m³`]),
  truth: (s) => [`The water was 997 kg/m³. Friction in the Venturi added ${(s.hidden.k * 100).toFixed(0)} % to every pressure drop, and the bubble, while it was there, shifted the throat standpipe by ${Math.abs(s.hidden.bubble).toFixed(0)} mm.`],
});

export const spec = {
  code: CFG.code,
  title: 'Pressure falls where the water runs faster',
  subtitle: 'p + ½ρv² = constant — read from two standpipes',
  store: useVenturi,
  Scene: VenturiBench,
  camera: CFG.camera,
  glow: 'rgba(56,189,248,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (airDrawn(t)) return { key: 'air', tone: 'bad', title: 'Air is being sucked in at the throat', detail: 'The pressure there is below the atmosphere. Close the valve a little.' };
    if (t.cylinder === 'filling') return { key: 'catching', tone: 'info', title: `Catching the water: ${Math.min(t.caught, CFG.collectSeconds).toFixed(0)} s`, detail: '' };
    if (!settledLevels(t)) return { key: 'moving', tone: 'info', title: 'The surfaces are moving', detail: 'Wait for them to settle.' };
    if (!t.opening) return { key: 'closed', tone: 'info', title: 'Valve closed', detail: 'Both standpipes should stand at the same height. If not, there is a bubble.' };
    return { key: 'flowing', tone: 'ok', title: 'Steady flow', detail: t.collected === null ? 'Catch the water to measure the flow rate.' : 'Read the two standpipes and record.' };
  }),
  controls: [
    { id: 'throat', type: 'select', label: 'Throat fitted', get: (s) => s.throat, set: 'setThroat', options: Object.entries(THROATS).map(([value, t]) => ({ value, label: t.label })) },
    { id: 'valve', type: 'select', label: 'Valve opening (marks on the valve)', get: (s) => s.opening, set: 'setOpening', options: VALVE.map((v) => ({ value: v, label: v ? `${v}` : 'closed' })) },
    { id: 'manometer', type: 'segmented', label: 'Pressure gauge', get: (s) => s.manometer, set: 'setManometer', options: [{ value: 'water', label: 'water standpipes' }, { value: 'mercury', label: 'mercury U-tube' }] },
    { id: 'do', type: 'actions', items: [{ id: 'clear', label: 'Tap the tubing to clear bubbles', run: 'clear', tone: 'warn' }, { id: 'collect', label: 'Catch the water for 10 s', run: 'collect', tone: 'primary' }] },
    eyeControl('Your eye level with each surface, or above or below it.'),
    speedControl(),
    recordControls('Record both standpipes'),
  ],
  instruments: [
    { type: 'custom', id: 'wide', Component: Wide },
    { type: 'custom', id: 'narrow', Component: Narrow },
    { type: 'readouts', items: [
      { id: 'r-cyl', label: 'Measuring cylinder', value: (s) => (s.cylinder === 'empty' ? 'empty' : `${Math.round(s.volume)} cm³`) },
      { id: 'r-q', label: 'Flow rate', value: (s) => (s.collected === null ? 'not measured' : `${s.collected.toFixed(1)} cm³/s`) },
      { id: 'r-throat', label: 'Throat area', value: (s) => THROATS[s.throat].label },
      { id: 'r-gauge', label: 'Gauge', value: (s) => (s.manometer === 'water' ? 'water' : 'mercury') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'pq', title: 'Pressure difference against Q²', series: (s) => s.analysis.series, xLabel: 'Q² / (cm³/s)²', yLabel: 'ΔP / Pa' },
  ],
  table: stationTable([['n', 'No.'], ['throat', 'Throat'], ['Q', 'Q (cm³/s)'], ['Q2', 'Q²'], ['v1', 'v₁ (m/s)'], ['v2', 'v₂ (m/s)'], ['wide', 'Wide (mm)'], ['narrow', 'Throat (mm)'], ['mm', 'Difference (mm)'], ['dP', 'ΔP (Pa)']], 'venturi.csv', 'No readings yet.'),
};
