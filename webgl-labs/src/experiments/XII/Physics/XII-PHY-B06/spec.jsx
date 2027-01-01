import { makeResults } from '../../../../shared/station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { MicroscopeBench } from './three/MicroscopeBench.jsx';
import { MicroView, VernierLens } from './lenses.jsx';
import { useLab } from './engine/useMicroscope.js';
import { LAYERS, MICRO, SLABS, STEPS, muOf, thicknessAt } from './engine/microscope.js';

const f = (v, d = 3) => (Number.isFinite(v) ? v.toFixed(d) : '—');
const seg = (id, label, options, set, extra = {}) => ({ id, type: 'segmented', label, get: (s) => s[id], set, options: options.map(([value, text]) => ({ value, label: text })), ...extra });
const Results = makeResults({
  lines: (a) => [['mu', `μ = real / apparent, mean of ${a.used} set${a.used === 1 ? '' : 's'}`, Number.isFinite(a.mu) ? f(a.mu) : null], ['sd', 'Scatter between sets', Number.isFinite(a.sd) && a.used > 1 ? f(a.sd) : null],
    ['rise', 'The mark rose by this fraction of the thickness', Number.isFinite(a.rise) ? f(a.rise) : null], ['kind', 'Nearer to', a.kind ? `${a.kind} glass (crown ≈ 1.52, flint ≈ 1.62)` : null]],
  truth: (s) => [`${SLABS[s.slab].label}: μ = ${muOf(s.slab).toFixed(4)} for this light.`, `Its thickness at the three crosses is ${[1, 2, 3].map((p) => thicknessAt(s.slab, p).toFixed(4)).join(', ')} cm: the faces are not quite parallel.`, `A reading that lands inside the depth of field (about 0.006 cm in air, more through glass) is as good as any other in it.`],
});
const done = (s) => Object.values(s.reads[s.point]).filter((v) => typeof v === 'number').length;

export const spec = {
  code: 'XII-PHY-B06', title: 'Real and apparent thickness', subtitle: 'μ = real thickness / apparent thickness', store: useLab, Scene: () => <MicroscopeBench useStore={useLab} />,
  camera: { position: [1.55, 1.0, 2.0], fov: 40, target: [0, 0.52, -0.05], min: 0.8, max: 5 },
  glow: 'rgba(251,191,36,0.06)',
  status: (s) => stationStatus(s, (t) => {
    if (done(t) === 3) return { key: 'set', tone: 'note', title: 'All three readings are in for this point', detail: 'Record the set.' };
    if (t.setup === 'bare') return { key: 'a', tone: 'info', title: 'Wind the microscope down and focus on the cross', detail: 'Read the vernier.' };
    if (t.setup === 'covered') return { key: 'b', tone: 'info', title: 'Wind up until the cross, seen through the slab, is sharp', detail: 'Then dust the top face.' };
    return { key: 'c', tone: 'info', title: 'Focus on the grains, then on the cross, as you need', detail: 'Three readings per point.' };
  }),
  controls: [
    { id: 'slab', type: 'select', label: 'Slab', get: (s) => s.slab, set: 'setSlab', options: Object.entries(SLABS).map(([value, x]) => ({ value, label: x.label })) },
    seg('micro', 'Vernier of the microscope', Object.entries(MICRO).map(([k, m]) => [k, m.label.split(' (')[0]]), 'setMicro'),
    seg('point', 'Microscope over', [[1, 'left cross'], [2, 'middle cross'], [3, 'right cross']], 'setPoint'),
    { id: 'stage', type: 'actions', items: [{ id: 'lift', label: 'Lift the slab off', run: 'lift', tone: 'ghost' }, { id: 'place', label: 'Lay the slab on', run: 'place', tone: 'primary' }, { id: 'dust', label: 'Dust the top face', run: 'dust', tone: 'primary' }] },
    seg('powder', 'Lycopodium', [['light', 'a light dusting'], ['heavy', 'a thick layer']], 'setPowder'),
    seg('step', 'Focusing step', STEPS.map((x) => [x, `${x} cm`]), 'setStep'),
    { id: 'wind', type: 'actions', items: [{ id: 'up', label: 'Wind up', run: 'move', args: [1], tone: 'primary' }, { id: 'down', label: 'Wind down', run: 'move', args: [-1], tone: 'primary' }] },
    { id: 'lens', type: 'slider', min: 0, max: 24.5, step: 0.5, get: (s) => s.lens, set: 'setLens', when: (s) => MICRO[s.micro].n > 20, label: (s) => `Lens ${s.lens} mm along the vernier` },
    eyeControl('Your eye, when you read the vernier.'),
    seg('target', 'What you have focused on', Object.entries(LAYERS).map(([k, l]) => [k, l.replace('the ', '')]), 'setTarget'),
    { id: 'reading', type: 'actions', items: [{ id: 'read', label: 'Read the vernier', run: 'readIt', tone: 'ghost' }] },
    recordControls('Record this set'),
  ],
  instruments: [
    { type: 'custom', id: 'eyepiece', Component: (p) => <MicroView {...p} /> },
    { type: 'custom', id: 'vernier', Component: (p) => <VernierLens {...p} /> },
    { type: 'readouts', items: [
      { id: 'r-stage', label: 'Stage', value: (s) => `${SLABS[s.slab].label.split(',')[0]}; ${({ bare: 'cross on bare paper', covered: 'slab on the cross', dusted: 'slab dusted with powder' })[s.setup]}; over the ${['left', 'middle', 'right'][s.point - 1]} cross; lycopodium to hand: ${s.powder === 'light' ? 'a light dusting' : 'a thick layer'}` },
      { id: 'r-target', label: 'The next reading is filed as', value: (s) => LAYERS[s.target] },
      { id: 'r-reads', label: 'Read at this point', value: (s) => ['a', 'b', 'c'].map((k, i) => `${['cross', 'cross through slab', 'powder'][i]} ${s.reads[s.point][k] === null ? '—' : s.reads[s.point][k].toFixed(MICRO[s.micro].dp)}`).join(' · ') },
      { id: 'r-step', label: 'Screw', value: (s) => `step ${s.step} cm; last wound ${s.dir > 0 ? 'up' : s.dir < 0 ? 'down' : 'not yet'}` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'mu', title: 'μ for each set', series: (s) => s.analysis.series, xLabel: 'set', yLabel: 'μ' },
  ],
  table: stationTable([['n', 'No.'], ['point', 'Point'], ['R1', 'Cross (cm)'], ['R2', 'Through slab (cm)'], ['R3', 'Top face (cm)'], ['real', 'Real t (cm)'], ['apparent', 'Apparent (cm)'], ['mu', 'μ']], 'xii-phy-b06.csv', 'Nothing recorded yet.'),
};
