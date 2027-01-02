import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { useBimetal } from './engine/useBimetal.js';
import { PAIRS, ROOM, SCALES, dAlpha, tipNow } from './engine/bimetal.js';
import { StripBench } from './three/StripBench.jsx';

function Tip({ useStore }) {
  const lc = useStore((s) => SCALES[s.scale]); const v = useStore((s) => tipNow(s) + parallaxOf(s.eye, SCALES[s.scale]));
  return <ScaleLens value={v} major={lc === 0.1 ? 1 : lc === 0.5 ? 5 : 10} minor={lc} span={lc === 0.1 ? 2 : lc === 0.5 ? 8 : 16} unit="mm" title="Millimetre scale at the tip" probe="tip-lens" digits={0} />;
}
function Thermo({ useStore }) { const v = useStore((s) => s.th); return <ScaleLens value={v} major={10} minor={2} span={40} unit="°C" title="Thermometer on the strip" probe="strip-temp" digits={0} />; }

const Results = makeResults({
  lines: (a) => [
    ['slope', 'Deflection per kelvin', Number.isFinite(a.slope) ? `${a.slope.toFixed(4)} mm/K` : null],
    ['da', 'Difference of expansivities', Number.isFinite(a.dAlpha) ? `${(a.dAlpha * 1e6).toFixed(1)} × 10⁻⁶ per K` : null],
  ],
  truth: (s) => [`${PAIRS[s.pair].label}: the two expansivities differ by ${(dAlpha(s.pair) * 1e6).toFixed(1)} × 10⁻⁶ per K.`, `(The simple formula δ = 3 Δα ΔT L² / 4d ignores the metals' different stiffness, which matters by a per cent or so.)`],
});

export const spec = {
  code: 'XI-PHY-ACT-B2',
  title: 'The bimetallic strip',
  subtitle: 'δ ≈ 3 (α₁ − α₂) ΔT L² / 4d',
  store: useBimetal,
  Scene: StripBench,
  camera: { position: [0.15, 1.2, 3.3], fov: 40, target: [0.02, 0.85, 0], min: 1.2, max: 7 },
  glow: 'rgba(250,204,21,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.zero === null) return { key: 'zero', tone: 'info', title: 'Note where the cold tip is', detail: 'Before any flame.' };
    if (t.burner === 'lit') return { key: 'heating', tone: 'info', title: 'Heating', detail: 'Read the deflection once the thermometer is steady.' };
    return { key: 'light', tone: 'info', title: 'Light the burner', detail: '' };
  }),
  controls: [
    { id: 'pair', type: 'select', label: 'The two metals', get: (s) => s.pair, set: 'setPair', options: Object.entries(PAIRS).map(([value, p]) => ({ value, label: p.label })) },
    { id: 'length', type: 'slider', min: 40, max: 160, step: 5, get: (s) => s.length, set: 'setLength', label: (s) => `Free length: ${s.length} mm` },
    { id: 'thick', type: 'slider', min: 0.4, max: 1.6, step: 0.1, get: (s) => s.thickness, set: 'setThickness', label: (s) => `Total thickness: ${s.thickness.toFixed(1)} mm` },
    { id: 'scale', type: 'segmented', label: 'Scale', get: (s) => s.scale, set: 'setScale', options: [{ value: 'mm1', label: '1 mm' }, { value: 'mm05', label: '0.5 mm' }, { value: 'mm01', label: '0.1 mm' }] },
    { id: 'flame', type: 'slider', min: 0, max: 260, step: 5, get: (s) => s.flame, set: 'setFlame', label: (s) => `Flame brings it to ${s.flame} °C above the room` },
    { id: 'go', type: 'actions', items: [{ id: 'zero', label: 'Note the cold tip', run: 'noteZero', tone: 'primary' }, { id: 'light', label: 'Light', run: 'light', tone: 'ghost' }, { id: 'douse', label: 'Put it out', run: 'douse', tone: 'ghost' }] },
    eyeControl('Your eye level with the tip, or above or below it.'),
    speedControl(),
    recordControls('Record the deflection'),
  ],
  instruments: [
    { type: 'custom', id: 'tip', Component: Tip },
    { type: 'custom', id: 'strip-thermo', Component: Thermo },
    { type: 'readouts', items: [
      { id: 'r-zero', label: 'Cold position', value: (s) => (s.zero ? `${s.zero.pos.toFixed(1)} mm` : 'not noted') },
      { id: 'r-room', label: 'Room', value: () => `${ROOM} °C` },
      { id: 'r-set', label: 'Strip', value: (s) => `${PAIRS[s.pair].label}, ${s.length} × ${s.thickness.toFixed(1)} mm` },
      { id: 'r-flame', label: 'Flame', value: (s) => `${s.burner === 'lit' ? 'on' : 'out'}, set for +${s.flame} °C` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'dvt', title: 'Deflection against temperature rise', series: (s) => s.analysis.series, xLabel: 'ΔT / K', yLabel: 'δ / mm' },
  ],
  table: stationTable([['n', 'No.'], ['pair', 'Pair'], ['dT', 'ΔT (K)'], ['length', 'L (mm)'], ['thickness', 'd (mm)'], ['deflection', 'δ (mm)'], ['perK', 'δ/ΔT']], 'bimetal.csv', 'No readings yet.'),
};
