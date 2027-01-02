/** The spec of an organic preparation bench. */
import { makeResults } from '../station/results.jsx';
import { eyeControl, recordControls, stationTable } from '../station/spec.js';
import { stationStatus } from '../station/createStation.js';
import { SynthesisBench } from './SynthesisBench.jsx';
import { CapillaryLens, ThermoLens } from './lenses.jsx';
import { BATHS, RECIPES, molesOf } from './recipes.js';

const seg = (id, label, options, set, get = (s) => s[id]) => ({ id, type: 'segmented', label, get, set, options: options.map(([value, text]) => ({ value, label: text })) });
const slider = (id, label, min, max, step, set, text, get = (s) => s[id]) => ({ id, type: 'slider', min, max, step, get, set, label: (s) => text(s) });

const Results = makeResults({
  lines: (a) => [
    ['crude-yield', 'Crude yield', a.crude ? `${a.crude.yieldPct} %` : null], ['crude-mp', 'Crude melts', a.crude ? `${a.crude.melts} °C` : null],
    ['pure-yield', 'Yield after recrystallising', a.pure ? `${a.pure.yieldPct} %` : null], ['pure-mp', 'Recrystallised melts', a.pure ? `${a.pure.melts} °C` : null],
    ['cost', 'Lost in recrystallising', a.crude && a.pure ? `${(a.crude.yieldPct - a.pure.yieldPct).toFixed(1)} % of theory` : null],
  ],
  truth: (s) => {
    const recipe = RECIPES[s.recipeId]; const theory = recipe.theoretical(molesOf(recipe, s)) * recipe.product.M;
    return [`${recipe.label} melts at ${recipe.product.mp} °C when pure, sharply, within a degree or two.`, `From these amounts at most ${theory.toFixed(2)} g could form.`];
  },
});
const colourWords = (s) => {
  if (!s.solid) return '—';
  const total = s.solid.product + s.solid.byproduct + s.solid.start + s.solid.tar + s.solid.acid; const dirt = total > 0 ? 1 - s.solid.product / total : 0;
  return `${dirt > 0.2 ? 'discoloured' : dirt > 0.07 ? 'slightly off colour' : 'clean'} ${s.purified ? 'crystals' : 'solid'}, ${s.solid.moisture > 0.04 * (total + s.solid.moisture) ? 'damp' : 'dry'}`;
};

export function makeSpec({ code, title, subtitle, id, store }) {
  const recipe = RECIPES[id];
  const Scene = () => <SynthesisBench useStore={store} recipe={recipe} />;
  return {
    code, title, subtitle, store, Scene,
    camera: { position: [0.17, 1.55, 3.85], fov: 42, target: [0.12, 0.35, 0], min: 1.5, max: 8 },
    glow: 'rgba(251,146,60,0.07)',
    status: (s) => stationStatus(s, (t) => {
      if (t.prep === 'ready') return { key: 'ready', tone: 'info', title: 'Measure out, choose a bath, then add', detail: '' };
      if (t.prep === 'reacting') return { key: 'react', tone: 'info', title: 'Reacting', detail: 'Watch the temperature; pour into ice water when done.' };
      if (t.prep === 'poured') return { key: 'filter', tone: 'note', title: 'Filter off the solid', detail: '' };
      return { key: 'after', tone: 'note', title: 'Dry, weigh, take the melting point', detail: 'Then recrystallise and do it again.' };
    }),
    controls: [
      ...recipe.amounts.map((a) => slider(a.field, a.label, a.min, a.max, a.step, `set${a.field.toUpperCase()}`, (s) => `${a.label}: ${s[a.field]} ${a.unit}`)),
      seg('bath', 'The flask stands', Object.entries(BATHS).map(([k, b]) => [k, b.label]), 'setBath'),
      seg('pace', 'Reagent goes in', [['drop', 'drop by drop'], ['all', 'all at once']], 'setPace'),
      { id: 'synth', type: 'actions', items: [
        ...recipe.adds.map((a) => ({ id: a.id, label: a.label, run: a.id, tone: 'primary' })),
        { id: 'pour', label: 'Pour into ice water', run: 'pourIce', tone: 'primary' }, { id: 'filter', label: 'Filter and wash', run: 'filterIt', tone: 'primary' },
        { id: 'weigh', label: 'Weigh it', run: 'weigh', tone: 'ghost' }, { id: 'newbatch', label: 'A new batch', run: 'newBatch', tone: 'ghost' },
      ] },
      slider('wash', 'Wash', 0, 40, 5, 'setWash', (s) => `Wash with ${s.washMl} mL cold water`, (s) => s.washMl),
      slider('solventMl', 'Hot solvent', recipe.solvent.min, recipe.solvent.max, 5, 'setSolventMl', (s) => `Recrystallise from ${s.solventMl} mL ${recipe.solvent.name}`),
      seg('cooling', 'Let it cool', [['slow', 'slowly'], ['ice', 'crash in ice']], 'setCooling'),
      { id: 'recryst', type: 'actions', items: [{ id: 'purify', label: 'Recrystallise', run: 'purify', tone: 'primary' }] },
      seg('rate', 'Bunsen flame', [['fast', 'fast'], ['slow', 'slow']], 'setRate'),
      { id: 'mp', type: 'actions', items: [
        { id: 'load', label: 'Load a capillary', run: 'loadTube', tone: 'ghost' }, { id: 'heat', label: 'Heat / stop', run: 'heat', tone: 'ghost' },
        { id: 'low', label: 'First drop seen', run: 'markLow', tone: 'ghost' }, { id: 'high', label: 'All liquid', run: 'markHigh', tone: 'ghost' },
      ] },
      eyeControl('Your eye level with the thermometer thread, or above or below it.'),
      { id: 'speed', type: 'segmented', label: 'Bench time', get: (s) => s.speed, set: 'setSpeed', observable: false, options: [0, 1, 10, 60, 240].map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })) },
      recordControls('Record in the notebook'),
    ],
    instruments: [
      { type: 'custom', id: 'thermo', Component: ThermoLens },
      { type: 'custom', id: 'capillary', Component: CapillaryLens },
      { type: 'readouts', items: [
        { id: 'r-reagents', label: 'Measured out', value: (s) => recipe.amounts.map((a) => `${s[a.field]} ${a.unit} ${a.label.toLowerCase()}`).join('; ') },
        { id: 'r-flask', label: 'Flask thermometer', value: (s) => `${s.T.toFixed(0)} °C, ${BATHS[s.bath].label}` },
        { id: 'r-pace', label: 'Addition', value: (s) => (s.pace === 'all' ? 'all at once' : 'drop by drop') },
        { id: 'r-solid', label: 'The solid', value: colourWords },
        { id: 'r-balance', label: 'Balance', value: (s) => (s.weighed === null ? '0.00 g (tared)' : `${s.weighed.toFixed(2)} g`) },
        { id: 'r-work', label: 'Work-up', value: (s) => `wash ${s.washMl} mL; ${s.solventMl} mL, cool ${s.cooling === 'ice' ? 'in ice' : 'slowly'}; flame ${s.rate}` },
        { id: 'r-mp', label: 'Melting point tube', value: (s) => ({ empty: 'empty', loaded: 'loaded', heating: 'heating', stopped: 'stopped' })[s.mpt] },
        { id: 'r-marks', label: 'Your marks', value: (s) => (s.low === null ? 'none yet' : `${s.low} to ${s.high ?? '…'} °C`) },
      ] },
      { type: 'custom', id: 'results', Component: Results },
    ],
    table: stationTable([['n', 'No.'], ['stage', 'Sample'], ['mass', 'Mass (g)'], ['yieldPct', 'Yield (%)'], ['melts', 'Melts (°C)']], `${code.toLowerCase()}.csv`, 'Nothing recorded yet.'),
  };
}
