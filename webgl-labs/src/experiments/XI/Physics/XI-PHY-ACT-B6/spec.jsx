import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, pointer, settledBeam, zeroKey } from './engine/beam.js';
import { useBeam } from './engine/useBeam.js';
import { BeamBench } from './three/BeamBench.jsx';

function Pointer({ useStore }) {
  const mm = useStore((s) => pointer(s));
  return <ScaleLens value={mm} major={1} minor={0.1} span={4} unit="mm" title="Pointer against the vertical scale (to 0.1 mm)" probe="pointer-lens" />;
}

const Results = makeResults({
  lines: (a) => [
    ...a.groups.map((g) => [`slope-${g.arr}-${g.L}`, `Depression per newton, ${g.arr}, ${g.L} cm`, `${g.slope.toFixed(2)} mm/N`]),
    ...a.groups.map((g) => [`E-${g.arr}-${g.L}`, `Young’s modulus from that line (${g.arr}, ${g.L} cm)`, `${(g.E / 1e9).toFixed(1)} GPa`]),
    ['E', 'Mean Young’s modulus', Number.isFinite(a.E) ? `${(a.E / 1e9).toFixed(1)} × 10⁹ N/m²` : null],
    ['ratio', 'End-loaded ÷ middle-loaded, same span', Number.isFinite(a.pair) ? a.pair.toFixed(1) : null],
  ],
  truth: (s, a) => [`The scale had E = ${(s.hidden.E / 1e9).toFixed(2)} GPa, b = ${s.hidden.b.toFixed(2)} mm and d = ${s.hidden.d.toFixed(3)} mm${Number.isFinite(a.E) ? ` — you are ${(((a.E - s.hidden.E) / s.hidden.E) * 100).toFixed(1)} % from E` : ''}.`],
});

export const spec = {
  code: CFG.code,
  title: 'Depression of a loaded metre scale',
  subtitle: 'δ = 4WL³/bd³E at the end, WL³/4bd³E at the middle — sixteen to one',
  store: useBeam,
  Scene: BeamBench,
  camera: CFG.camera,
  glow: 'rgba(253,186,116,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (!settledBeam(t)) return { key: 'ringing', tone: 'info', title: 'The scale is still ringing', detail: 'Wait for it to settle.' };
    if (!t.load) return { key: 'unloaded', tone: 'info', title: 'Unloaded', detail: t.zeros[zeroKey(t)] === undefined ? 'Note the unloaded reading for this arrangement and span.' : 'Add a load.' };
    return { key: 'loaded', tone: 'ok', title: 'Loaded and steady', detail: 'Read the pointer and record.' };
  }),
  controls: [
    { id: 'arr', type: 'segmented', label: 'Arrangement', get: (s) => s.arr, set: 'setArr', options: [{ value: 'cantilever', label: 'clamped, loaded at the end' }, { value: 'centre', label: 'two knife edges, loaded in the middle' }] },
    { id: 'span', type: 'slider', min: 40, max: 70, step: 5, get: (s) => s.span, set: 'setSpan', label: (s) => `Span: ${s.span} cm` },
    { id: 'load', type: 'select', label: 'Load on the hanger', get: (s) => s.load, set: 'setLoad', options: CFG.loads.map((g) => ({ value: g, label: g ? `${g} g` : 'none' })) },
    { id: 'measure', type: 'actions', items: [{ id: 'note-zero', label: 'Note the unloaded reading', run: 'noteZero', tone: 'primary' }, { id: 'mb', label: 'Measure breadth', run: 'measureB', tone: 'ghost' }, { id: 'md', label: 'Measure thickness', run: 'measureD', tone: 'ghost' }] },
    eyeControl('Your eye level with the pointer, or above or below it.'),
    speedControl(),
    recordControls('Record this load'),
  ],
  instruments: [
    { type: 'custom', id: 'ptr', Component: Pointer },
    { type: 'readouts', items: [
      { id: 'r-load', label: 'Load', value: (s) => `${s.load} g` },
      { id: 'r-zero', label: 'Unloaded reading', value: (s) => (s.zeros[zeroKey(s)] === undefined ? 'not noted' : `${s.zeros[zeroKey(s)].toFixed(1)} mm`) },
      { id: 'r-b', label: 'Breadth b', value: (s) => (s.mb === null ? 'not measured' : `${s.mb.toFixed(1)} mm`) },
      { id: 'r-d', label: 'Thickness d', value: (s) => (s.md === null ? 'not measured' : `${s.md.toFixed(2)} mm`) },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'dw', title: 'Depression against load', series: (s) => s.analysis.series, xLabel: 'Load / N', yLabel: 'depression / mm' },
  ],
  table: stationTable([['n', 'No.'], ['arr', 'Arrangement'], ['L', 'Span (cm)'], ['loadG', 'Load (g)'], ['N', 'Load (N)'], ['zero', 'Unloaded (mm)'], ['reading', 'Loaded (mm)'], ['y', 'Depression (mm)'], ['perN', 'mm per N']], 'depression.csv', 'No readings yet. Note the empty position, then load.'),
};
