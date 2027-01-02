/** The spec of a paper-chromatography bench. */
import { makeResults } from '../station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../station/spec.js';
import { stationStatus } from '../station/createStation.js';
import { ChromaBench } from './ChromaBench.jsx';
import { StripLens } from './StripLens.jsx';
import { PAPER, SAMPLES, SOLVENTS, SPOTTING, SPRAYS, front, seenFront } from './physics.js';

const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });

const Results = makeResults({
  lines: (a) => (a.parts ?? []).map((p, i) => [`rf-${i}`, `Rf of ${p.name} (${p.n})`, p.rf.toFixed(2)]),
  truth: (s) => SAMPLES[s.sample].parts.map((p) => `${p.name}: Rf ${p.rf[s.solvent].toFixed(2)} in ${SOLVENTS[s.solvent].label}.`),
});

export function makeSpec({ code, title, subtitle, samples, store }) {
  const Scene = () => <ChromaBench useStore={store} />;
  const cations = samples.some((k) => SAMPLES[k].kind === 'cation');
  return {
    code, title, subtitle, store, Scene,
    camera: { position: [0.15, 1.05, 3.1], fov: 40, target: [0.1, 0.82, 0], min: 1.2, max: 7 },
    glow: 'rgba(132,204,22,0.07)',
    status: (s) => stationStatus(s, (t) => {
      if (t.strip === 'plain') return { key: 'spot', tone: 'info', title: 'Rule the line and spot the strip', detail: '' };
      if (t.strip === 'spotted') return { key: 'hang', tone: 'info', title: 'Hang it in the jar', detail: 'The spot must stay above the solvent.' };
      if (t.strip === 'running') return { key: 'run', tone: 'info', title: 'Let the solvent climb', detail: 'Lift the strip before the front reaches the top.' };
      return { key: 'out', tone: 'note', title: t.pencil === null ? 'Mark the front now' : 'Dry, then measure', detail: '' };
    }),
    controls: [
      { id: 'sample', type: 'select', label: 'Sample', get: (s) => s.sample, set: 'setSample', options: samples.map((k) => ({ value: k, label: SAMPLES[k].label })) },
      { id: 'solvent', type: 'select', label: 'Solvent in the jar', get: (s) => s.solvent, set: 'setSolvent', options: Object.entries(SOLVENTS).map(([value, x]) => ({ value, label: x.label })) },
      { id: 'level', type: 'slider', min: 0.5, max: 3, step: 0.25, get: (s) => s.level, set: 'setLevel', label: (s) => `Solvent depth: ${s.level} cm` },
      { id: 'spotLine', type: 'slider', min: 0.5, max: 3, step: 0.25, get: (s) => s.spotLine, set: 'setSpotLine', label: (s) => `Pencil line ${s.spotLine} cm above the foot` },
      seg('spotting', 'Spot with', Object.entries(SPOTTING).map(([k, x]) => [k, x.label]), 'setSpotting'),
      seg('lid', 'Lid of the jar', [['on', 'on'], ['off', 'off']], 'setLid', (s) => (s.lidOpen ? 'off' : 'on')),
      { id: 'procedure', type: 'actions', items: [
        { id: 'spot', label: 'Spot the strip', run: 'spot', tone: 'primary' }, { id: 'hang', label: 'Hang it in', run: 'hang', tone: 'primary' }, { id: 'lift', label: 'Lift it out', run: 'lift', tone: 'primary' },
        { id: 'mark', label: 'Pencil the front', run: 'mark', tone: 'primary' }, { id: 'dry', label: 'Dry it', run: 'dryStrip', tone: 'ghost' }, { id: 'new', label: 'A fresh strip', run: 'newStrip', tone: 'ghost' },
      ] },
      ...(cations ? [
        seg('spray', 'Spray bottle', [['none', 'none'], ...Object.entries(SPRAYS)], 'setSpray'),
        { id: 'spraying', type: 'actions', items: [{ id: 'spraynow', label: 'Spray', run: 'sprayStrip', tone: 'ghost' }] },
      ] : []),
      { id: 'cursor', type: 'slider', min: 0, max: 14, step: 0.05, get: (s) => s.cursor, set: 'setCursor', label: () => 'Slide the ruler cursor' },
      seg('scale', 'Ruler marked in', [['mm', '1 mm'], ['half', '0.5 mm']], 'setScale'),
      { id: 'reading', type: 'actions', items: [{ id: 'front', label: 'Read the front here', run: 'readFront', tone: 'ghost' }] },
      eyeControl('Your eye directly over the cursor, or to one side.'),
      { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: [0, 1, 16, 60, 240].map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })) },
      recordControls('Record this band'),
    ],
    instruments: [
      { type: 'custom', id: 'strip', Component: StripLens },
      { type: 'readouts', items: [
        { id: 'r-run', label: 'In the solvent', value: (s) => `${(s.runS / 60).toFixed(1)} min${s.strip === 'running' ? `, front ${(front(s) - s.spotLine).toFixed(1)} cm past the line` : ''}` },
        { id: 'r-strip', label: 'Strip', value: (s) => ({ plain: 'plain', spotted: 'spotted', running: 'in the jar', out: s.dry ? 'out, dry' : 'out, wet' })[s.strip] },
        { id: 'r-jar', label: 'Jar', value: (s) => `${SOLVENTS[s.solvent].label}, ${s.level} cm deep, lid ${s.lidOpen ? 'off' : 'on'}` },
        { id: 'r-set', label: 'Set up', value: (s) => `${SAMPLES[s.sample].label}; line ${s.spotLine} cm; ${SPOTTING[s.spotting].label}; ruler ${s.scale === 'mm' ? '1 mm' : '0.5 mm'}` },
        { id: 'r-front', label: 'Front read', value: (s) => (s.frontRead === null ? 'not yet' : `${s.frontRead} cm`) },
        ...(cations ? [{ id: 'r-spray', label: 'Sprayed', value: (s) => s.sprays.join(', ') || `bottle: ${s.spray}` }] : []),
      ] },
      { type: 'custom', id: 'results', Component: Results },
    ],
    table: stationTable([['n', 'No.'], ['sample', 'Sample'], ['component', 'Component'], ['distance', 'Band (cm)'], ['front', 'Front (cm)'], ['rf', 'Rf']], `${code.toLowerCase()}.csv`, 'No bands measured yet.'),
  };
}
export { PAPER, seenFront };
