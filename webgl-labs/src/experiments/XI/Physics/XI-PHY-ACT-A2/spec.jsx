import { makeResults } from '../../../../shared/station/results.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { eyeControl, recordControls, speedControl, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { CFG, endDrop, lensOf, level, moment } from './engine/moments.js';
import { useMoments } from './engine/useMoments.js';
import { MomentsBench } from './three/MomentsBench.jsx';

function Lens({ useStore }) {
  const value = useStore((s) => lensOf(s));
  const which = useStore((s) => s.which);
  const title = which === 'knife' ? 'Knife edge on the rule, through a lens' : which === 'unknown' ? 'Loop of the unknown body, through a lens' : 'Loop of the known mass, through a lens';
  return <ScaleLens value={value} major={1} minor={0.1} span={4} unit="cm" digits={0} title={title} probe="rule-lens" />;
}

const Results = makeResults({
  lines: (a) => [
    ['mass', 'Mass of the unknown, m = M·d₂/d₁', Number.isFinite(a.mean) ? `${a.mean.toFixed(1)} g` : null],
    ['spread', 'Spread between balances', Number.isFinite(a.sd) ? `± ${a.sd.toFixed(2)} g` : null],
    ['used', 'Level balances used', a.n || null],
  ],
  truth: (s, a) => [
    `The unknown body had a mass of ${s.hidden.unknownG.toFixed(2)} g${Number.isFinite(a.mean) ? ` — you are ${(a.mean - s.hidden.unknownG).toFixed(2)} g from it` : ''}.`,
    `The rule weighed ${s.hidden.ruleG.toFixed(1)} g with its centre of gravity at ${s.hidden.cg.toFixed(2)} cm; each thread loop weighed ${s.hidden.loopG.toFixed(2)} g.`,
  ],
});

export const spec = {
  code: CFG.code,
  title: 'Mass of a body by the principle of moments',
  subtitle: 'Balance the rule: M d₂ = m d₁',
  store: useMoments,
  Scene: MomentsBench,
  camera: CFG.camera,
  glow: 'rgba(167,139,250,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (level(t)) return { key: 'level', tone: 'ok', title: 'The rule lies level', detail: t.hang === 'none' ? 'Note this place: it is the centre of gravity.' : 'Read both loops through the lens and record.' };
    const d = moment(t) > 0 ? 'right' : 'left';
    return { key: 'tipped', tone: 'info', title: `The ${d} end goes down`, detail: t.hang === 'none' ? 'Slide the knife edge towards that end until the rule is level.' : 'Slide a loop to even the moments.' };
  }),
  controls: [
    { id: 'hang', type: 'segmented', label: 'On the rule', get: (s) => s.hang, set: 'setHang', options: [{ value: 'none', label: 'nothing' }, { value: 'unknown', label: 'unknown' }, { value: 'known', label: 'known' }, { value: 'both', label: 'both' }] },
    { id: 'known', type: 'segmented', label: 'Known mass', get: (s) => s.knownG, set: 'setKnown', options: CFG.known.map((g) => ({ value: g, label: `${g} g` })) },
    { id: 'knife', type: 'slider', min: 40, max: 60, step: 0.1, get: (s) => s.knife, set: 'setKnife', label: () => 'Knife edge under the rule' },
    { id: 'xu', type: 'slider', min: 0, max: 100, step: 0.1, get: (s) => s.xu, set: 'setUnknownAt', label: () => 'Slide the unknown’s loop' },
    { id: 'xk', type: 'slider', min: 0, max: 100, step: 0.1, get: (s) => s.xk, set: 'setKnownAt', label: () => 'Slide the known mass’s loop' },
    { id: 'which', type: 'segmented', label: 'The lens looks at', get: (s) => s.which, set: 'setWhich', options: [{ value: 'knife', label: 'knife edge' }, { value: 'unknown', label: 'unknown' }, { value: 'known', label: 'known' }] },
    { id: 'nudge', type: 'actions', items: [{ id: 'l1', label: '◀ 1 cm', run: 'nudge', args: [-1], tone: 'ghost' }, { id: 'r1', label: '1 cm ▶', run: 'nudge', args: [1], tone: 'ghost' }, { id: 'l01', label: '◀ 1 mm', run: 'nudge', args: [-0.1], tone: 'ghost' }, { id: 'r01', label: '1 mm ▶', run: 'nudge', args: [0.1], tone: 'ghost' }] },
    eyeControl('Your eye straight above the loop, or to one side.'),
    speedControl(),
    recordControls('Record this balance', [{ id: 'note-cg', label: 'Note the centre of gravity', run: 'noteCg', tone: 'primary' }]),
  ],
  instruments: [
    { type: 'custom', id: 'lens', Component: Lens },
    { type: 'readouts', items: [
      { id: 'r-level', label: 'The right end is', value: (s) => { const d = endDrop(s); return Math.abs(d) < 1.5 && Math.abs(s.omega) < 0.05 ? 'level' : `${Math.abs(d).toFixed(0)} mm ${d > 0 ? 'low' : 'high'}`; } },
      { id: 'r-cg', label: 'Centre of gravity noted', value: (s) => (s.cgNoted === null ? 'not yet' : `${s.cgNoted.toFixed(1)} cm`) },
      { id: 'r-known', label: 'Known mass', value: (s) => `${s.knownG} g` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'dd', title: 'd₂ against d₁', series: (s) => s.analysis.series, xLabel: 'd₁ / cm', yLabel: 'd₂ / cm' },
  ],
  table: stationTable([['n', 'No.'], ['knownG', 'Known M (g)'], ['d1', 'd₁ (cm)'], ['d2', 'd₂ (cm)'], ['mass', 'm (g)'], ['level', 'Rule']], 'moments.csv', 'No balances yet. Find the centre of gravity, then balance with both bodies.'),
};
