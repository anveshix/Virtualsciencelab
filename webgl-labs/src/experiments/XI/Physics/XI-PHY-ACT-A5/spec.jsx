import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, shownAngle, tapeReading } from './engine/projectile.js';
import { useProjectile } from './engine/useProjectile.js';
import { ProjectileBench } from './three/ProjectileBench.jsx';

function Angle({ useStore }) { const a = useStore((s) => shownAngle(s)); return <ScaleLens value={a} major={5} minor={0.5} span={16} unit="degrees" title="The launcher’s angle scale" probe="angle-lens" />; }
function Tape({ useStore }) {
  const r = useStore((s) => tapeReading(s)); const any = useStore((s) => s.shots.length > 0);
  if (!any) return null;
  return <ScaleLens value={r} major={5} minor={0.5} span={14} unit="cm along the tape" title="The latest mark on the carbon paper, against the tape" probe="tape-lens" />;
}

const Results = makeResults({
  lines: (a) => a.groups.flatMap((g) => [
    [`u-${g.spring}`, `Launch speed from R = u² sin 2θ / g, spring ${g.spring}`, Number.isFinite(g.u) ? `${g.u.toFixed(2)} m/s` : null],
    [`best-${g.spring}`, `Longest mean range, spring ${g.spring}`, `${g.best.R.toFixed(2)} m at ${g.best.angle}°`],
    ...g.pairs.map((p) => [`pair-${g.spring}-${p.low.angle}`, `${p.low.angle}° against ${p.high.angle}°`, `${p.low.R.toFixed(2)} m · ${p.high.R.toFixed(2)} m`]),
  ]),
  truth: (s) => [`The springs gave ${Object.entries(s.hidden.speed).map(([k, v]) => `${k}: ${v.toFixed(2)} m/s`).join(', ')}; the air took a little off every range, and the base stood ${s.hidden.tilt.toFixed(2)}° off level before the screw.`],
});

export const spec = {
  code: CFG.code,
  title: 'Range of a projectile and the angle of projection',
  subtitle: 'R = u² sin 2θ / g — and what the air and the bench do to it',
  store: useProjectile,
  Scene: ProjectileBench,
  camera: CFG.camera,
  glow: 'rgba(248,113,113,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.launch === 'flying') return { key: 'flying', tone: 'ok', title: 'In flight', detail: '' };
    if (!t.shots.length) return { key: 'ready', tone: 'info', title: 'Loaded and ready', detail: 'Level the base, set the spring and the angle, then fire.' };
    return { key: 'landed', tone: 'note', title: 'A mark on the paper', detail: t.read >= t.shots.at(-1).id ? 'Already written down — fire again.' : 'Read it on the tape and record it.' };
  }),
  controls: [
    { id: 'spring', type: 'segmented', label: 'Spring setting', get: (s) => s.spring, set: 'setSpring', options: [1, 2, 3].map((n) => ({ value: n, label: `${n}` })) },
    { id: 'angle', type: 'slider', min: 10, max: 80, step: 1, get: (s) => s.angle, set: 'setAngle', label: (s) => `Angle dial: ${s.angle}°` },
    { id: 'screw', type: 'slider', min: -1.5, max: 1.5, step: 0.05, get: (s) => s.screw, set: 'setScrew', label: () => 'Levelling screw' },
    { id: 'go', type: 'actions', items: [{ id: 'fire', label: 'Fire', run: 'fire', tone: 'warn' }, { id: 'paper', label: 'Lay fresh paper', run: 'clearMarks', tone: 'ghost' }] },
    eyeControl('Your eye square to the scales, or to one side.'),
    speedControl(),
    { id: 'record-actions', type: 'actions', items: [{ id: 'record', label: 'Write down this mark', run: 'note', tone: 'good' }, { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost' }, { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost' }, { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost' }, { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' }] },
  ],
  instruments: [
    { type: 'custom', id: 'angle-scale', Component: Angle },
    { type: 'custom', id: 'tape', Component: Tape },
    { type: 'readouts', items: [
      { id: 'r-level', label: 'Spirit level', value: (s) => { const d = (s.hidden.tilt + s.screw) / 0.1; return Math.abs(d) < 2.5 ? 'bubble centred' : `bubble ${Math.abs(d).toFixed(0)} div off`; } },
      { id: 'r-spring', label: 'Spring', value: (s) => `plunger in notch ${s.spring}` },
      { id: 'r-shots', label: 'Marks on the paper', value: (s) => String(s.shots.length) },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'rt', title: 'Range against angle', series: (s) => s.analysis.series, xLabel: 'θ / degrees', yLabel: 'R / m' },
  ],
  table: stationTable([['n', 'No.'], ['angle', 'θ (°)'], ['spring', 'Spring'], ['R', 'R (m)'], ['sin2', 'sin 2θ'], ['time', 'Flight (s)'], ['apex', 'Highest (m)']], 'projectile.csv', 'No shots written down yet.'),
};
