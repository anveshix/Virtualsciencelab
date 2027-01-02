/** The spec of a pin-method bench. */
import { makeResults } from '../station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../station/spec.js';
import { stationStatus } from '../station/createStation.js';
import { PinBenchScene } from './PinBenchScene.jsx';
import { MeasureLens, PaperLens } from './PaperLens.jsx';
import { GLASSES, PRISMS, SOURCES, indexOf } from './physics.js';

const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });
const BOARD_WORD = { blank: 'blank paper', outlined: 'outline drawn', incident: 'incident pins in', looked: 'all four pins in', drawn: 'glass removed, marks joined' };
const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '—');

export function makeSpec({ code, kind, title, subtitle, store }) {
  const prism = kind === 'prism';
  const Results = makeResults({
    lines: (a) => (prism
      ? [['A', 'Refracting angle A', a.A === null ? null : `${f(a.A)}° (${a.aN ? `measured ×${a.aN}` : 'assumed'})`], ['dmin', 'Minimum deviation δm, from the parabola', Number.isFinite(a.deltaMin) ? `${f(a.deltaMin)}°` : null], ['imin', 'At incidence', Number.isFinite(a.iMin) ? `${f(a.iMin)}°` : null], ['low', 'Lowest reading taken', a.low ? `i ${a.low.i}°, e ${a.low.e}°, δ ${a.low.delta}°` : null], ['mu', 'μ = sin((A + δm)/2) / sin(A/2)', Number.isFinite(a.mu) ? f(a.mu, 3) : null]]
      : [['mu', 'μ from sin i against sin r', Number.isFinite(a.mu) ? f(a.mu, 3) : null], ['sd', 'Scatter of sin i / sin r', Number.isFinite(a.sd) ? f(a.sd, 3) : null], ['res', 'Shift against the formula, r.m.s.', Number.isFinite(a.residual) ? `${f(a.residual, 2)} mm` : null]]),
    truth: (s) => (prism
      ? [`This prism's refracting angle is really ${PRISMS[s.prism].trueA}° (marked ${PRISMS[s.prism].A}°).`, `${GLASSES[PRISMS[s.prism].glass].label} in ${SOURCES[s.source].label.toLowerCase()}: n = ${indexOf(PRISMS[s.prism].glass, s.source).toFixed(4)}.`]
      : [`${GLASSES[s.glass].label}: n = ${indexOf(s.glass, s.source).toFixed(4)}, ${s.thick} cm thick.`, `Its faces are ${GLASSES[s.glass].wedge}° out of parallel.`]),
  });
  const reads = (s) => Object.entries(s.reads).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`).join(', ') || 'none yet';
  return {
    code, title, subtitle, store, Scene: () => <PinBenchScene useStore={store} kind={kind} />,
    camera: { position: [0, 1.35, 1.5], fov: 40, target: [0, 0, 0.04], min: 0.8, max: 4 },
    glow: 'rgba(56,189,248,0.07)',
    status: (s) => stationStatus(s, (t) => {
      if (t.board === 'blank') return { key: 'outline', tone: 'info', title: 'Draw the outline of the glass', detail: prism ? 'Measure its refracting angle A as well.' : '' };
      if (t.board === 'outlined') return { key: 'pin', tone: 'info', title: 'Set the angle and fix the incident pins', detail: 'Keep them well apart.' };
      if (t.board === 'incident') return { key: 'look', tone: 'info', title: 'Look through the other face', detail: 'Fix two pins in line with the images of the first two.' };
      if (t.board === 'looked') return { key: 'join', tone: 'note', title: 'Remove the glass and join the marks', detail: '' };
      return { key: 'measure', tone: 'note', title: 'Measure, then record', detail: '' };
    }),
    controls: [
      ...(prism
        ? [{ id: 'prism', type: 'select', label: 'Prism', get: (s) => s.prism, set: 'setPrism', options: Object.entries(PRISMS).map(([value, p]) => ({ value, label: p.label })) }, seg('source', 'Light', Object.entries(SOURCES).map(([k, x]) => [k, x.label]), 'setSource')]
        : [{ id: 'glass', type: 'select', label: 'Slab', get: (s) => s.glass, set: 'setGlass', options: Object.entries(GLASSES).map(([value, x]) => ({ value, label: x.label })) }, seg('thick', 'Thickness', [[1.5, '1.5 cm'], [3, '3.0 cm'], [4.5, '4.5 cm']], 'setThick')]),
      { id: 'incidence', type: 'slider', min: prism ? 25 : 5, max: 80, step: 1, get: (s) => s.incidence, set: 'setIncidence', label: (s) => `Angle of incidence i: ${s.incidence}°` },
      { id: 'gap', type: 'slider', min: 2, max: 9, step: 0.5, get: (s) => s.gap, set: 'setGap', label: (s) => `Pins ${s.gap} cm apart in each pair` },
      { id: 'procedure', type: 'actions', items: [
        { id: 'outline', label: 'Draw the outline', run: 'outlineIt', tone: 'primary' }, { id: 'pinin', label: 'Fix the incident pins', run: 'pinIncident', tone: 'primary' },
        { id: 'pinout', label: 'Look through and fix P3, P4', run: 'pinEmergent', tone: 'primary' }, { id: 'join', label: 'Remove the glass, join the marks', run: 'joinUp', tone: 'primary' },
        { id: 'newsheet', label: 'A clean sheet', run: 'newSheet', tone: 'ghost' },
      ] },
      eyeControl('Your eye level with the pins, or off to one side.'),
      seg('measure', 'Measure', prism ? [['i', 'i'], ['e', 'e'], ['delta', 'δ'], ['A', 'A']] : [['i', 'i'], ['r', 'r'], ['par', 'parallel?'], ['shift', 'shift'], ['along', 'along face']], 'setMeasure'),
      seg('lc', 'Protractor reads to', [[1, '1°'], [0.5, '0.5°']], 'setLc'),
      ...(prism ? [] : [seg('lcRule', 'Ruler reads to', [[1, '1 mm'], [0.5, '0.5 mm'], [0.2, '0.2 mm']], 'setLcRule')]),
      { id: 'reading', type: 'actions', items: [{ id: 'read', label: 'Read it', run: 'readIt', tone: 'ghost' }] },
      recordControls('Record this row'),
    ],
    instruments: [
      { type: 'custom', id: 'paper', Component: (p) => <PaperLens {...p} /> },
      { type: 'custom', id: 'measure', Component: (p) => <MeasureLens {...p} /> },
      { type: 'readouts', items: [
        { id: 'r-set', label: 'Set up', value: (s) => `${prism ? PRISMS[s.prism].label : `${GLASSES[s.glass].label}, ${s.thick} cm`}; ${prism ? SOURCES[s.source].label : 'sodium lamp'}; looking ${s.eye}` },
        { id: 'r-sheet', label: 'Sheet', value: (s) => BOARD_WORD[s.board] },
        { id: 'r-pins', label: 'Pins', value: (s) => `i set to ${s.incidence}°, ${s.gap} cm apart${s.tir ? ' · no ray emerges' : ''}` },
        { id: 'r-reads', label: 'Read so far', value: reads },
        { id: 'r-lc', label: 'Scales', value: (s) => `protractor ${s.lc}°${prism ? '' : `, ruler ${s.lcRule} mm`}` },
      ] },
      { type: 'custom', id: 'results', Component: Results },
      { type: 'plot', id: 'curve', title: prism ? 'Deviation against angle of incidence' : 'Lateral shift against angle of incidence', series: (s) => s.analysis.series, xLabel: 'i / °', yLabel: prism ? 'δ / °' : 'shift / mm' },
    ],
    table: stationTable(prism ? [['n', 'No.'], ['what', 'Reading'], ['i', 'i (°)'], ['e', 'e (°)'], ['delta', 'δ (°)'], ['A', 'A (°)']] : [['n', 'No.'], ['thick', 't (cm)'], ['i', 'i (°)'], ['r', 'r (°)'], ['par', 'Parallel (°)'], ['shift', 'Shift (mm)']], `${code.toLowerCase()}.csv`, 'Nothing recorded yet.'),
  };
}
