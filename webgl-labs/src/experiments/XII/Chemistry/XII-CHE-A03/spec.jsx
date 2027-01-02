import { WatchFace } from '../../../../shared/station/lens.jsx';
import { makeResults } from '../../../../shared/station/results.jsx';
import { recordControls, stationTable } from '../../../../shared/station/spec.js';
import { stationStatus } from '../../../../shared/station/createStation.js';
import { useEmulsion, LC } from './engine/useEmulsion.js';
import { AGENTS, OILS, separationS, typeOf } from './engine/emulsion.js';
import { EmulsionBench } from './three/EmulsionBench.jsx';

const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });
function Watch({ useStore }) {
  const seconds = useStore((s) => (s.watchS !== null ? s.watchS : s.standS)); const running = useStore((s) => s.tube === 'standing'); const digits = useStore((s) => (s.scale === 'w1' ? 0 : 1));
  return <WatchFace seconds={seconds} running={running} probe="watch" digits={digits} title="Stopwatch" />;
}
const Results = makeResults({
  lines: (a) => (a.parts ?? []).map((p) => [`ratio-${p.n}`, `Stabilisation ratio, ${p.label}`, p.ratio.toFixed(1)]),
  truth: (s) => [
    ...Object.entries(AGENTS).map(([key, a]) => `${a.label}: about ${separationS({ ...s, agent: key, pct: key === 'none' ? 0 : s.pct }).toFixed(0)} s to the first oil film${typeOf(key, s.pct) === 'neither' ? '' : `, ${a.type}`}.`),
  ],
});
const seen = (s, liquid) => {
  if (!s.dropped) return 'not tried';
  const type = typeOf(s.agent, s.agent === 'none' ? 0 : s.pct);
  return (type === 'oil-in-water' && liquid === 'water') || (type === 'water-in-oil' && liquid === 'oil') ? 'the drop spreads out' : 'the drop stays in a bead';
};

export const spec = {
  code: 'XII-CHE-A03',
  title: 'Emulsifying agents',
  subtitle: 'Smaller droplets rise more slowly: v = 2r²Δρg / 9η',
  store: useEmulsion,
  Scene: EmulsionBench,
  camera: { position: [0.25, 1.05, 2.9], fov: 40, target: [0.2, 0.55, 0], min: 1.2, max: 7 },
  glow: 'rgba(250,204,21,0.07)',
  status: (s) => stationStatus(s, (t) => {
    if (t.tube === 'empty') return { key: 'fill', tone: 'info', title: 'Fill the tube', detail: '' };
    if (t.tube === 'filled') return { key: 'shake', tone: 'info', title: 'Shake it', detail: 'The same way every time.' };
    if (t.tube === 'standing') return { key: 'watch', tone: 'info', title: 'Watch the top', detail: 'Stop at the first film of oil.' };
    return { key: 'record', tone: 'note', title: 'Record the tube', detail: '' };
  }),
  controls: [
    seg('oil', 'Oil', Object.entries(OILS).map(([k, o]) => [k, o.label]), 'setOil'),
    { id: 'agent', type: 'select', label: 'Emulsifying agent', get: (s) => s.agent, set: 'setAgent', options: Object.entries(AGENTS).map(([value, a]) => ({ value, label: a.label })) },
    { id: 'pct', type: 'slider', min: 0.5, max: 5, step: 0.5, get: (s) => s.pct, set: 'setPct', label: (s) => `Agent: ${s.pct} % of the water` },
    { id: 'shake', type: 'slider', min: 10, max: 60, step: 10, get: (s) => s.shake, set: 'setShake', label: (s) => `Shaken for ${s.shake} s` },
    { id: 'procedure', type: 'actions', items: [
      { id: 'fill', label: 'Fill the tube', run: 'fill', tone: 'primary' }, { id: 'doshake', label: 'Shake and stand', run: 'shakeTube', tone: 'primary' },
      { id: 'stop', label: 'Stop the watch', run: 'stopWatch', tone: 'primary' }, { id: 'droptest', label: 'Drop test', run: 'dropTest', tone: 'ghost' }, { id: 'newtube', label: 'A clean tube', run: 'newTube', tone: 'ghost' },
    ] },
    seg('called', 'Your verdict on the type', [['unsaid', 'not yet'], ['oil-in-water', 'oil in water'], ['water-in-oil', 'water in oil'], ['neither', 'neither']], 'setCalled'),
    seg('scale', 'Stopwatch reads to', [['w1', '1 s'], ['w05', '0.5 s'], ['w01', '0.1 s']], 'setScale'),
    { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: [0, 1, 10, 60].map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })) },
    recordControls('Record this tube'),
  ],
  instruments: [
    { type: 'custom', id: 'watch', Component: Watch },
    { type: 'readouts', items: [
      { id: 'r-set', label: 'Set up', value: (s) => `${OILS[s.oil].label}, ${s.agent === 'none' ? 'no emulsifier' : `${s.pct} % ${AGENTS[s.agent].label}`}, shaken ${s.shake} s` },
      { id: 'r-tube', label: 'Tube', value: (s) => ({ empty: 'empty', filled: 'oil floating on water', standing: 'shaken and standing', timed: 'timed' })[s.tube] },
      { id: 'r-water', label: 'Drop in water', value: (s) => seen(s, 'water') },
      { id: 'r-oil', label: 'Drop in oil', value: (s) => seen(s, 'oil') },
      { id: 'r-called', label: 'Your verdict', value: (s) => s.called },
      { id: 'r-scale', label: 'Watch reads to', value: (s) => `${LC[s.scale]} s` },
    ] },
    { type: 'custom', id: 'results', Component: Results },
    { type: 'plot', id: 'amount', title: 'Time to separate against amount of agent', series: (s) => s.analysis.series, xLabel: 'agent / %', yLabel: 't / s' },
  ],
  table: stationTable([['n', 'No.'], ['oil', 'Oil'], ['agent', 'Agent'], ['pct', '%'], ['shake', 'Shaken (s)'], ['timeS', 'First film (s)'], ['type', 'Type']], 'emulsions.csv', 'No tubes recorded yet.'),
};
