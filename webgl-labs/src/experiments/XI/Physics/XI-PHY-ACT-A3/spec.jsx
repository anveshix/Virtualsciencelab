import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, DATASETS, pageRows, ruler, scales } from './engine/graph.js';
import { useGraph } from './engine/useGraph.js';
import { GraphBoard } from './three/GraphBoard.jsx';

const Results = makeResults({
  lines: (a, s) => {
    const d = DATASETS[s.dataset]; const r = a.result;
    return [
      ['used', 'Share of the paper the points span', a.used === null ? null : `${Math.round(a.used * 100)} %`],
      ['slope', `Slope (${d.y.unit} per ${d.x.unit})`, r ? r.slope.toPrecision(3) : null],
      ['intercept', `Line at ${d.x.name.toLowerCase()} = 0 (${d.y.unit})`, r ? r.intercept.toPrecision(3) : null],
      ['within', 'Points within their error bars of the line', r ? `${r.within} of ${r.n}` : null],
    ];
  },
  truth: (s) => [`These readings came from ${DATASETS[s.dataset].law}, with random scatter added.`],
  empty: 'Plot the points, lay the ruler, then read the slope.',
});

const scaleOptions = [{ value: 'fill', label: 'fills the paper' }, { value: 'half', label: 'uses half' }, { value: 'quarter', label: 'a quarter' }];

export const spec = {
  code: CFG.code,
  title: 'A graph with proper scales and error bars',
  subtitle: 'Spread the points, bar the errors, read the slope off the line',
  store: useGraph,
  Scene: GraphBoard,
  camera: CFG.camera,
  glow: 'rgba(129,140,248,0.06)',
  status: (s) => stationStatus(s, (t) => {
    const n = pageRows(t).length; const all = DATASETS[t.dataset].xs.length;
    if (n < all) return { key: 'plotting', tone: 'info', title: `${n} of ${all} points plotted`, detail: 'Choose the scales, then plot each reading with its error bar.' };
    if (!t.result) return { key: 'ruling', tone: 'info', title: 'Lay the ruler', detail: 'Move its two ends until the line passes as close to all the points as it can, then read the slope.' };
    return { key: 'read', tone: 'ok', title: 'Slope read', detail: 'Try another scale, another method or another data set.' };
  }),
  controls: [
    { id: 'dataset', type: 'select', label: 'Readings to plot', get: (s) => s.dataset, set: 'setDataset', options: Object.entries(DATASETS).map(([value, d]) => ({ value, label: d.label })) },
    { id: 'xscale', type: 'segmented', label: 'Horizontal scale', get: (s) => s.xScale, set: 'setXScale', options: scaleOptions },
    { id: 'yscale', type: 'segmented', label: 'Vertical scale', get: (s) => s.yScale, set: 'setYScale', options: scaleOptions },
    { id: 'bars', type: 'segmented', label: 'Error bars', get: (s) => s.bars, set: 'setBars', options: [{ value: 'drawn', label: 'drawn' }, { value: 'omitted', label: 'left out' }] },
    { id: 'left', type: 'slider', min: 0, max: 12, step: 0.05, get: (s) => s.left, set: 'setLeft', label: () => 'Ruler: height at the left edge (cm)' },
    { id: 'right', type: 'slider', min: 0, max: 14, step: 0.05, get: (s) => s.right, set: 'setRight', label: () => 'Ruler: height at the right edge (cm)' },
    { id: 'origin', type: 'segmented', label: 'The line must pass through the origin', get: (s) => s.origin, set: 'setOrigin', options: [{ value: 'free', label: 'no' }, { value: 'forced', label: 'yes, force it' }] },
    { id: 'method', type: 'segmented', label: 'Slope taken from', get: (s) => s.method, set: 'setMethod', options: [{ value: 'line', label: 'two far points on the line' }, { value: 'ends', label: 'first and last readings' }] },
    { id: 'slope', type: 'actions', items: [{ id: 'take-slope', label: 'Read the slope', run: 'takeSlope', tone: 'primary' }] },
    recordControls('Plot the next point'),
  ],
  instruments: [
    { type: 'readouts', items: [
      { id: 'r-x', label: 'Across', value: (s) => `1 cm = ${+scales(s).ux.toFixed(3)} ${DATASETS[s.dataset].x.unit}` },
      { id: 'r-y', label: 'Up', value: (s) => `1 cm = ${+scales(s).uy.toFixed(3)} ${DATASETS[s.dataset].y.unit}` },
      { id: 'r-ruler', label: 'Ruler ends (cm)', value: (s) => `${ruler(s).yl.toFixed(2)} and ${ruler(s).yr.toFixed(2)}` },
      { id: 'r-bars', label: 'Error bars', value: (s) => (s.bars === 'drawn' ? 'drawn' : 'left out') },
      { id: 'r-method', label: 'Slope from', value: (s) => (s.method === 'line' ? 'the line' : 'two readings') },
    ] },
    { type: 'custom', id: 'results', Component: Results },
  ],
  table: stationTable([['n', 'No.'], ['x', 'x'], ['y', 'y'], ['err', 'Error ±'], ['yMin', 'Lowest y'], ['yMax', 'Highest y']], 'graph-points.csv', 'No points plotted yet.'),
};
