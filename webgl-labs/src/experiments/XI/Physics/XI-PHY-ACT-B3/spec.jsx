import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { parallaxOf, stationStatus } from '../../../../shared/station/createStation.js';
import { waterRho } from '../../../../shared/capillary/physics.js';
import { useExpansion } from './engine/useExpansion.js';
import { LIQUIDS, ROOM, STEMS, STEM_MM, VESSELS, levelMm } from './engine/expansion.js';
import { FlaskBench } from './three/FlaskBench.jsx';

function Level({ useStore }) { const v = useStore((s) => Math.min(STEM_MM, levelMm(s)) + parallaxOf(s.eye, 1)); return <ScaleLens value={v} major={10} minor={1} span={16} unit="mm" title="Liquid level on the stem" probe="level-lens" digits={0} />; }
function Bath({ useStore }) { const v = useStore((s) => s.th); return <ScaleLens value={v} major={5} minor={0.5} span={8} unit="°C" title="Bath thermometer (0.5 °C)" probe="bath-lens" digits={0} />; }

const gammaWater = (t) => (waterRho(t - 0.5) / waterRho(t + 0.5) - 1);
const Results = makeResults({
  lines: (a) => [
    ['app', 'Apparent expansivity (liquid in this flask)', Number.isFinite(a.apparent) ? `${(a.apparent * 1e4).toFixed(2)} × 10⁻⁴ per K` : null],
    ['real', 'Real expansivity of the liquid', Number.isFinite(a.real) ? `${(a.real * 1e4).toFixed(2)} × 10⁻⁴ per K` : null],
  ],
  truth: (s) => (s.liquid === 'water'
    ? [`Water's expansivity is ${(gammaWater(20) * 1e4).toFixed(2)} × 10⁻⁴ per K at 20 °C and ${(gammaWater(50) * 1e4).toFixed(2)} × 10⁻⁴ at 50 °C: it rises with temperature.`]
    : [`${LIQUIDS[s.liquid].label} has a cubical expansivity of ${(LIQUIDS[s.liquid].gamma * 1e4).toFixed(2)} × 10⁻⁴ per K; ${VESSELS[s.vessel].label.toLowerCase()} adds ${(3 * VESSELS[s.vessel].alpha * 1e4).toFixed(2)} × 10⁻⁴.`]),
});

export const spec = {
  code: 'XI-PHY-ACT-B3',
  title: 'Liquid level on heating',
  subtitle: 'What you see is the liquid’s expansion less the flask’s',
  store: useExpansion,
  Scene: FlaskBench,
  camera: { position: [0.25, 1.55, 4.1], fov: 40, target: [0, 1.25, 0], min: 1.2, max: 8 },
  glow: 'rgba(96,165,250,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.spilled) return { key: 'spill', tone: 'danger', title: 'Overflowing', detail: 'The liquid has reached the top of the stem.' };
    if (t.zero === null) return { key: 'zero', tone: 'info', title: 'Note the cold level', detail: 'Before the burner is lit.' };
    if (t.flask === 'in') return { key: 'in', tone: 'info', title: 'In the bath', detail: 'Wait until the level stops moving.' };
    if (t.bath === 'heating') return { key: 'heating', tone: 'info', title: 'Heating the bath', detail: 'When it is hot, lower the flask in.' };
    return { key: 'light', tone: 'info', title: 'Light the burner', detail: '' };
  }),
  controls: [
    { id: 'liquid', type: 'segmented', label: 'Liquid', get: (s) => s.liquid, set: 'setLiquid', options: Object.entries(LIQUIDS).map(([value, l]) => ({ value, label: l.label })) },
    { id: 'vessel', type: 'segmented', label: 'Flask', get: (s) => s.vessel, set: 'setVessel', options: Object.entries(VESSELS).map(([value, x]) => ({ value, label: x.label })) },
    { id: 'stem', type: 'segmented', label: 'Stem', get: (s) => s.stem, set: 'setStem', options: Object.entries(STEMS).map(([value, x]) => ({ value, label: x.label })) },
    { id: 'volume', type: 'slider', min: 100, max: 500, step: 25, get: (s) => s.volume, set: 'setVolume', label: (s) => `Volume filled: ${s.volume} cm³` },
    { id: 'rise', type: 'slider', min: 0, max: 80, step: 5, get: (s) => s.rise, set: 'setRise', label: (s) => `Burner set to raise the bath by ${s.rise} °C` },
    { id: 'go', type: 'actions', items: [{ id: 'zero', label: 'Note the cold level', run: 'noteLevel', tone: 'primary' }, { id: 'light', label: 'Light the burner', run: 'heat', tone: 'ghost' }, { id: 'lower', label: 'Lower the flask in', run: 'lower', tone: 'primary' }, { id: 'lift', label: 'Lift it out', run: 'lift', tone: 'ghost' }, { id: 'cool', label: 'Put it out', run: 'coolBath', tone: 'ghost' }] },
    { id: 'correct', type: 'segmented', label: 'The flask’s expansion', get: (s) => s.correct, set: 'setCorrect', options: [{ value: true, label: 'allowed for' }, { value: false, label: 'ignored' }] },
    eyeControl('Your eye level with the meniscus, or above or below it.'),
    speedControl(),
    recordControls('Record the level'),
  ],
  instruments: [
    { type: 'custom', id: 'level', Component: Level },
    { type: 'custom', id: 'bath', Component: Bath },
    { type: 'readouts', items: [
      { id: 'r-zero', label: 'Cold level', value: (s) => (s.zero ? `${s.zero.mm} mm` : 'not noted') },
      { id: 'r-room', label: 'Room', value: () => `${ROOM} °C` },
      { id: 'r-set', label: 'Flask', value: (s) => `${s.volume} cm³ ${LIQUIDS[s.liquid].label.toLowerCase()} in ${VESSELS[s.vessel].label.toLowerCase()}, ${STEMS[s.stem].label}` },
      { id: 'r-corr', label: 'Flask’s own expansion', value: (s) => (s.correct ? 'allowed for' : 'ignored') },
      { id: 'r-burner', label: 'Burner', value: (s) => `${s.bath === 'heating' ? 'lit' : 'out'}, +${s.rise} °C` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'frac', title: 'ΔV/V against ΔT (× 10⁻³)', series: (s) => s.analysis.series, xLabel: 'ΔT / K', yLabel: 'ΔV/V × 10³' },
  ],
  table: stationTable([['n', 'No.'], ['liquid', 'Liquid'], ['dT', 'ΔT (K)'], ['volume', 'V (cm³)'], ['rise', 'Rise (mm)'], ['dV', 'ΔV (cm³)']], 'liquid-expansion.csv', 'No levels yet.'),
};
