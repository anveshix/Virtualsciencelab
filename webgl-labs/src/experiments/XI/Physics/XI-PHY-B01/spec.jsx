import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, WIRES, level, reading, settled } from './engine/searle.js';
import { useSearle } from './engine/useSearle.js';
import { SearleBench } from './three/SearleBench.jsx';
import { Micrometer, Vial } from './ui/Level.jsx';

const Results = makeResults({
  lines: (a) => [
    ['slope', 'Extension per newton (straight part)', a.slope ? `${a.slope.toFixed(4)} mm/N` : null],
    ['Y', 'Young’s modulus', a.Y ? `${(a.Y / 1e11).toFixed(2)} × 10¹¹ N/m²` : null],
    ['limit', 'Elastic limit passed at', a.limit ? `${a.limit.load} kg` : null],
  ],
  truth: (s) => [`This ${WIRES[s.material].label.toLowerCase()} wire: Y = ${(s.hidden.Y[s.material] / 1e11).toFixed(3)} × 10¹¹ N/m², mean diameter ${s.hidden.d[s.material].toFixed(3)} mm, length ${s.hidden.L.toFixed(3)} m; the gauge had ${s.hidden.gaugeZero >= 0 ? '+' : ''}${s.hidden.gaugeZero.toFixed(2)} mm zero error.`],
});

export const spec = {
  code: CFG.code,
  title: "Young's modulus by Searle's apparatus",
  subtitle: 'Y = FL / Al — from the micrometer and the spirit level',
  store: useSearle,
  Scene: SearleBench,
  camera: CFG.camera,
  glow: 'rgba(212,212,216,0.06)',
  status: (s) => stationStatus(s, (t) => {
    if (t.wire === 'snapped') return { key: 'snapped', tone: 'bad', title: 'The wire has snapped', detail: 'Fit a new wire and stay within its limit.' };
    if (!settled(t)) return { key: 'moving', tone: 'info', title: 'The frame is settling', detail: '' };
    if (!level(t)) return { key: 'tilted', tone: 'info', title: 'Bubble off centre', detail: 'Turn the micrometer screw until the bubble sits between the lines.' };
    return { key: 'level', tone: 'ok', title: 'Level', detail: 'Read the sleeve and the thimble, then record.' };
  }),
  controls: [
    { id: 'material', type: 'select', label: 'Experimental wire', get: (s) => s.material, set: 'setMaterial', options: Object.entries(WIRES).map(([value, w]) => ({ value, label: w.label })) },
    { id: 'load', type: 'select', label: 'Added load (on the 1 kg dead load)', get: (s) => s.load, set: 'setLoad', options: CFG.loads.map((m) => ({ value: m, label: `${m} kg` })) },
    { id: 'screw', type: 'slider', min: 0, max: 8, step: 0.01, get: (s) => s.screw, set: 'setScrew', label: () => 'Micrometer screw' },
    { id: 'fine', type: 'actions', items: [{ id: 'down', label: 'Back one division', run: 'down', tone: 'ghost' }, { id: 'up', label: 'On one division', run: 'up', tone: 'ghost' }] },
    { id: 'wire', type: 'actions', items: [{ id: 'length', label: 'Measure the length', run: 'measureL', tone: 'ghost' }, { id: 'gauge', label: 'Gauge the diameter here', run: 'gauge', tone: 'ghost' }, { id: 'gauge-zero', label: 'Close the gauge on nothing', run: 'gaugeShut', tone: 'ghost' }, { id: 'new-wire', label: 'Fit a fresh wire', run: 'freshWire', tone: 'warn' }] },
    speedControl(),
    recordControls('Record this load'),
  ],
  instruments: [
    { type: 'custom', id: 'vial', Component: Vial },
    { type: 'custom', id: 'micrometer', Component: Micrometer },
    { type: 'readouts', items: [
      { id: 'r-load', label: 'Load', value: (s) => (s.wire === 'snapped' ? 'fallen' : `${s.load} kg added`) },
      { id: 'r-reading', label: 'Screw', value: (s) => `${reading(s).toFixed(2)} mm` },
      { id: 'r-length', label: 'Length', value: (s) => (s.L === null ? 'not measured' : `${s.L.toFixed(3)} m`) },
      { id: 'r-dia', label: 'Diameter readings', value: (s) => (s.gauges.length ? s.gauges.map((x) => x.toFixed(2)).join(' ') : 'none') },
      { id: 'r-zero', label: 'Gauge zero', value: (s) => (s.zeroGauge === null ? 'not noted' : `${s.zeroGauge.toFixed(2)} mm`) },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'fl', title: 'Extension against load', series: (s) => s.analysis.series, xLabel: 'load / N', yLabel: 'extension / mm' },
  ],
  table: stationTable([['n', 'No.'], ['material', 'Wire'], ['load', 'Load (kg)'], ['F', 'F (N)'], ['reading', 'Screw (mm)'], ['ext', 'Extension (mm)'], ['stress', 'Stress (MPa)'], ['way', 'Way']], 'youngs-modulus.csv', 'No readings yet. Start with no added load.'),
};
