import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, LCS, OBJECTS, POINTS } from './engine/paper.js';
import { usePaper } from './engine/usePaper.js';
import { PaperBench } from './three/PaperBench.jsx';
import PaperLens from './ui/PaperLens.jsx';

const Results = makeResults({
  lines: (a) => a.groups.map((g) => [`mean-${g.object}-${g.lc}`, `${g.object}, ${g.lc} cm scale (${g.n})`, `${g.mean.toFixed(2)} ± ${(g.lc / 2).toFixed(2)} cm — ${g.pct.toFixed(1)} %`]),
  truth: (s) => [...new Set(s.rows.map((r) => r.truth.key))].map((k) => `The ${OBJECTS[k].label.toLowerCase()} was ${s.hidden.lengths[k].toFixed(2)} cm long.`),
});

export const spec = {
  code: CFG.code,
  title: 'A paper scale of a given least count',
  subtitle: 'Rule it, check it, measure with it',
  store: usePaper,
  Scene: PaperBench,
  camera: CFG.camera,
  glow: 'rgba(163,230,53,0.06)',
  status: (s) => stationStatus(s, (t) => {
    if (!t.marks) return { key: 'blank', tone: 'info', title: 'A blank strip', detail: 'Choose the least count and the pencil, then rule the divisions.' };
    return { key: 'ruled', tone: 'ok', title: 'Lay the object along the strip', detail: 'Read the mark nearest its far end, then record.' };
  }),
  controls: [
    { id: 'lc', type: 'segmented', label: 'Least count to rule', get: (s) => s.lc, set: 'setLc', options: Object.entries(LCS).map(([value, d]) => ({ value, label: `${d} cm` })) },
    { id: 'point', type: 'segmented', label: 'Pencil point', get: (s) => s.point, set: 'setPoint', options: Object.entries(POINTS).map(([value, p]) => ({ value, label: p.label })) },
    { id: 'flat', type: 'segmented', label: 'The strip lies', get: (s) => s.flat, set: 'setFlat', options: [{ value: 'flat', label: 'flat' }, { value: 'curled', label: 'curled up' }] },
    { id: 'make', type: 'actions', items: [{ id: 'rule', label: 'Rule the divisions', run: 'ruleScale', tone: 'primary' }, { id: 'check', label: 'Compare with the metre rule', run: 'check', tone: 'ghost' }] },
    { id: 'object', type: 'select', label: 'Object to measure', get: (s) => s.object, set: 'setObject', options: Object.entries(OBJECTS).map(([value, o]) => ({ value, label: o.label })) },
    { id: 'start', type: 'segmented', label: 'Its near end is set at', get: (s) => s.start, set: 'setStart', options: [{ value: 'zero', label: 'the zero mark' }, { value: 'edge', label: 'the edge of the paper' }] },
    eyeControl('Your eye straight above the end of the object, or to one side.'),
    recordControls('Measure and record'),
  ],
  instruments: [
    { type: 'custom', id: 'lens', Component: PaperLens },
    { type: 'readouts', items: [
      { id: 'r-strip', label: 'Strip', value: (s) => (s.marks ? `${s.marks.length - 1} divisions` : `blank — ${LCS[s.lc]} cm chosen`) },
      { id: 'r-start', label: 'Object set at', value: (s) => (s.start === 'edge' ? 'the paper edge' : 'the zero mark') },
      { id: 'r-point', label: 'Pencil', value: (s) => POINTS[s.point].label },
      { id: 'r-check', label: 'Worst mark', value: (s) => (s.checked === null ? 'not checked' : `${s.checked.toFixed(2)} cm`) },
      { id: 'r-lie', label: 'Strip lies', value: (s) => s.flat },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'err', title: 'Percentage error against least count', series: (s) => s.analysis.series, xLabel: 'least count / cm', yLabel: 'error / %' },
  ],
  table: stationTable([['n', 'No.'], ['object', 'Object'], ['lc', 'L.C. (cm)'], ['divisions', 'Divisions'], ['reading', 'Length (cm)'], ['maxError', 'Max error (cm)'], ['pct', '% error']], 'paper-scale.csv', 'Nothing measured yet.'),
};
