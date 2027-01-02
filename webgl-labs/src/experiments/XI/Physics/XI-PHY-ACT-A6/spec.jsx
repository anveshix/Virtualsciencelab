import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, TRACKS, seenMark, seenTop } from './engine/incline2.js';
import { useIncline2 } from './engine/useIncline2.js';
import { DoubleInclineBench } from './three/DoubleInclineBench.jsx';

function MarkLens({ useStore }) {
  const at = useStore((s) => seenMark(s));
  return <ScaleLens value={at} major={5} minor={1} span={14} unit="cm along the release board" title="The release mark, on the near scale" probe="mark-lens" />;
}

function TopLens({ useStore }) {
  const top = useStore((s) => seenTop(s));
  if (top === null) return null;
  return <ScaleLens value={top} major={5} minor={1} span={14} unit="cm along the far board" title="Where the ball turned, on the far scale" probe="top-lens" />;
}

const Results = makeResults({
  lines: (a) => [
    ...a.byTrack.map((g) => [`ratio-${g.track}`, `Height regained ÷ height released, ${g.track} track (${g.n})`, g.ratio.toFixed(3)]),
    ...a.byTrack.filter((g) => Number.isFinite(g.spread)).map((g) => [`spread-${g.track}`, `Range of that ratio, ${g.track}`, g.spread.toFixed(3)]),
  ],
  truth: (s) => [
    `Rolling resistance: ${TRACKS.polished.label} ${s.hidden.mu.polished.toFixed(4)}, ${TRACKS.rough.label} ${s.hidden.mu.rough.toFixed(4)}; the jolt at the join took ${(s.hidden.jolt * 100).toFixed(1)} % of the energy each time the ball crossed.`,
    `The base stood ${s.hidden.tilt.toFixed(2)}° off level before the screw; the ball weighed ${(s.hidden.mass * 1000).toFixed(2)} g.`,
  ],
});

export const spec = {
  code: CFG.code,
  title: 'Energy on a double inclined plane',
  subtitle: 'How high does the ball climb on the far side, and where did the rest go?',
  store: useIncline2,
  Scene: DoubleInclineBench,
  camera: CFG.camera,
  glow: 'rgba(34,211,238,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.ball === 'held') return { key: 'held', tone: 'info', title: `The ball is held at ${t.mark} cm`, detail: 'Level the base, then let it go without a push.' };
    if (t.ball === 'rolling') return { key: 'rolling', tone: 'ok', title: 'Rolling', detail: 'Watch the far board for the highest point.' };
    return { key: 'rest', tone: 'note', title: 'It has come to rest at the join', detail: 'Read where it turned, record, and hold it again.' };
  }),
  controls: [
    { id: 'track', type: 'segmented', label: 'Track', get: (s) => s.track, set: 'setTrack', options: Object.entries(TRACKS).map(([value, v]) => ({ value, label: v.label })) },
    { id: 'theta1', type: 'slider', min: 8, max: 25, step: 1, get: (s) => s.theta1, set: 'setTheta1', label: () => 'Release board angle (°)' },
    { id: 'theta2', type: 'slider', min: 8, max: 25, step: 1, get: (s) => s.theta2, set: 'setTheta2', label: () => 'Far board angle (°)' },
    { id: 'mark', type: 'slider', min: 15, max: 55, step: 1, get: (s) => s.mark, set: 'setMark', label: (s) => `Release mark: ${s.mark} cm up the board` },
    { id: 'screw', type: 'slider', min: -1.5, max: 1.5, step: 0.05, get: (s) => s.screw, set: 'setScrew', label: () => 'Levelling screw under the base' },
    { id: 'gentle', type: 'segmented', label: 'How you let go', get: (s) => s.gentle, set: 'setGentle', options: [{ value: 'gentle', label: 'gently' }, { value: 'pushed', label: 'with a push' }] },
    { id: 'go', type: 'actions', items: [{ id: 'release', label: 'Let the ball go', run: 'let', tone: 'primary' }, { id: 'hold', label: 'Hold it at the mark', run: 'hold', tone: 'ghost' }, { id: 'weigh', label: 'Weigh the ball', run: 'weigh', tone: 'ghost' }] },
    eyeControl('Your eye level with the turning point, or to one side.'),
    speedControl(),
    recordControls('Record this release'),
  ],
  instruments: [
    { type: 'custom', id: 'mark', Component: MarkLens },
    { type: 'custom', id: 'lens', Component: TopLens },
    { type: 'readouts', items: [
      { id: 'r-level', label: 'Spirit level on the base', value: (s) => { const d = (s.hidden.tilt + s.screw) / 0.1; return Math.abs(d) < 1.5 ? 'bubble centred' : `bubble ${Math.abs(d).toFixed(0)} div — ${d > 0 ? 'far' : 'release'} end high`; } },
      { id: 'r-mass', label: 'Ball', value: (s) => (s.weighed === null ? 'not weighed' : `${s.weighed.toFixed(2)} g`) },
      { id: 'r-top', label: 'Highest point seen', value: (s) => (s.top === null ? '—' : `${seenTop(s).toFixed(1)} cm`) },
      { id: 'r-hand', label: 'Your hand', value: (s) => (s.gentle === 'gentle' ? 'will let go gently' : 'will push') },
      { id: 'r-ball', label: 'Ball', value: (s) => ({ held: 'held', rolling: 'rolling', rest: 'at rest' })[s.ball] },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'hh', title: 'h₂ against h₁', series: (s) => s.analysis.series, xLabel: 'h₁ / cm', yLabel: 'h₂ / cm' },
  ],
  table: stationTable([['n', 'No.'], ['track', 'Track'], ['s1', 'Release (cm)'], ['s2', 'Reached (cm)'], ['h1', 'h₁ (cm)'], ['h2', 'h₂ (cm)'], ['ratio', 'h₂ / h₁'], ['lost', 'Lost (mJ)']], 'double-incline.csv', 'No releases recorded yet.'),
};
