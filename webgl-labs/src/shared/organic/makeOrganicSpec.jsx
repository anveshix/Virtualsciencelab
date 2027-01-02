/**
 * The interface of an organic-tests lab, as data. SpecHUD renders it and the generic render check sweeps every control in it. Getters are total (SpecHUD reads a control's value
 * even while it is hidden) and return primitives. Everything that differs between labs — the bottles, the classes, the shelf, the tests — comes from the engine.
 */
import { useMemo } from 'react';
import { GLASS } from '../ui/kit.jsx';
import { solidWords } from './chemistry.js';
import { SAMPLE, activeOf, PLATES, GAS_WORDS } from './createOrganicEngine.js';

const obsOf = (s) => activeOf(s).obs;
const gasWord = (s) => {
  const t = activeOf(s); const o = t.obs;
  const live = o.gas * Math.exp(-Math.max(0, s.elapsed - Math.max(0, t.gasAt ?? 0)) / (o.gasTau || 1));
  if ((t.gasAt ?? -1e6) < -1e5 || live < 0.04) return 'none seen';
  return GAS_WORDS[o.gasKind] ?? 'a gas is coming off';
};
const layerWord = (o) => {
  if (!o.layer) return 'none';
  if (o.layer.pos === 'all') return 'the only liquid in the tube';
  const first = `${o.layer.mL.toFixed(2)} mL, ${o.layer.colourless ? 'colourless' : o.layer.name}, ${o.layer.pos === 'bottom' ? 'below the water' : 'above the water'}${o.scatter > 0.2 ? ' (cloudy)' : ''}`;
  return o.layer2 ? `${first}; and ${o.layer2.mL.toFixed(2)} mL of the acid, colourless, below the water` : first;
};
const cap = (w) => w[0].toUpperCase() + w.slice(1);
const lastRows = (s, kind) => s.log.filter((r) => r.bottle === s.ctx.bottle && r.kind === kind).at(-1)?.observation ?? 'not tried';

export function makeOrganicSpec({ code, title, subtitle, engine, store: useStore, Scene, camera = { position: [0, 1.55, 6.6], fov: 38, target: [0, 0.78, 0], min: 2, max: 10, polar: [0.35, Math.PI / 2.05] }, fog = [9, 22], glow = 'rgba(251,146,60,0.07)', answerLabel = 'The functional group is', classNote = '' }) {
  const { CFG, REAGENT, statusOf, compoundIdOfBottle, compoundOfBottle, modelEvidence, BOTTLES, PARTS, answerText, classText, hasPaper, hasFlame, spotLooks } = engine;
  const reagentOf = (s) => REAGENT[s.reagent] ?? SAMPLE;
  const hasRing = CFG.reagents.some((r) => r.layer);                                                    // a reagent that lies under the water: a ring can form where they meet
  const doseWord = (s) => (reagentOf(s).unit === 'pinch' ? `${s.drops} pinch${s.drops === 1 ? '' : 'es'} of crystals` : `${s.drops} drop${s.drops === 1 ? '' : 's'} · ${(s.drops * 0.05).toFixed(2)} mL`);

  /** The standard tests, from the solver, after an attempt: each test's procedure on the compound that is on the bench, and what it gave. */
  function ModelTests({ useStore: use }) {
    const bottle = use((s) => s.ctx.bottle);
    const revealed = use((s) => s.revealed);
    const ev = useMemo(() => (revealed ? modelEvidence(compoundIdOfBottle(bottle)) : null), [bottle, revealed]);
    if (!ev) return null;
    const comp = compoundOfBottle(bottle);
    return (
      <div className={`${GLASS} max-h-[40vh] overflow-y-auto p-3`} data-probe="model-tests">
        <div className="text-sm font-semibold text-slate-50">Bottle {bottle}: {comp.name}</div>
        <div className="text-[12px] text-slate-300">{cap(classText(comp.id))}. The standard procedures, each on a fresh tube or strip, as the solver gives them:</div>
        <ul className="mt-2 space-y-1.5 text-[12px] leading-snug text-slate-200">
          {ev.map((e) => (
            <li key={e.test.id}>
              <span className="font-semibold text-slate-50">{e.test.name}</span> — {e.positive === null ? 'weak' : e.positive ? 'positive' : 'negative'}: {e.text}
              <div className="text-[11px] text-slate-400">{e.procedure}</div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return {
    code, title, subtitle, store: useStore, Scene, camera, fog, glow,
    status: statusOf,

    controls: [
      {
        id: 'bottle', type: 'segmented', label: 'Unknown, bottle', get: (s) => String(s.ctx.bottle), set: 'setBottle',
        options: Array.from({ length: BOTTLES }, (_, i) => ({ value: String(i + 1), label: String(i + 1), hint: `Bottle ${i + 1}: the label does not say what is in it` })),
        note: () => 'Each bottle holds a different liquid. Changing bottle gives you six clean tubes again; your notebook stays.',
      },
      { id: 'look', type: 'actions', items: [{ id: 'look-unknown', label: 'Look at the unknown', run: 'look', tone: 'ghost', title: 'Its colour and appearance, from the bottle' }] },
      {
        id: 'tube', type: 'segmented', label: 'Tube', get: (s) => s.active, set: 'select',
        options: CFG.tubes.map((d) => ({ value: d.id, label: d.id, hint: `Tube ${d.id}` })),
        note: () => 'Six clean tubes, a tube holds 15 mL. One test per tube: reagents from another test spoil the result, and the notebook says so.',
      },
      {
        id: 'reagent', type: 'select', label: 'Reagent', get: (s) => s.reagent, set: 'setReagent',
        options: CFG.reagents.map((r) => ({ value: r.id, label: r.kind === 'sample' ? 'The unknown (from the bottle)' : `${r.short} — ${r.formula}` })),
      },
      {
        id: 'drops', type: 'slider', min: 1, max: (s) => reagentOf(s).maxUnits ?? 20, step: 1, get: (s) => s.drops, set: 'setDrops',
        label: (s) => (reagentOf(s).unit === 'pinch' ? `${s.drops} pinch${s.drops === 1 ? '' : 'es'} of crystals` : `${s.drops} drop${s.drops === 1 ? '' : 's'} — ${(s.drops * 0.05).toFixed(2)} mL`),
        accent: 'bg-gradient-to-r from-slate-700 to-orange-500',
        note: () => 'A drop is 0.05 mL. Most tests want about 1 mL of reagent and a few drops of the unknown. Add in steps and look after each.',
      },
      { id: 'dose-actions', type: 'actions', items: [
        { id: 'add', label: (s) => `Add to tube ${s.active}`, run: 'addPicked', tone: 'primary' },
        { id: 'shake', label: (s) => `Shake tube ${s.active}`, run: 'shake', tone: 'ghost', title: 'Mixes two liquids that do not mix; they settle again in seconds' },
        { id: 'fresh', label: (s) => `Fresh tube ${s.active}`, run: 'fresh', tone: 'ghost', title: 'Pour it away and take a clean tube' },
        { id: 'tip', label: (s) => `Empty tube ${s.active}`, run: 'tip', tone: 'ghost', title: 'A dry tube' },
      ] },
      {
        id: 'bath', type: 'segmented', label: (s) => `Tube ${s.active} stands`, get: (s) => activeOf(s).bath, set: 'setBath',
        options: [
          { value: 'air', label: 'In the rack', hint: 'Room temperature' },
          { value: 'ice', label: 'Ice bath', hint: '2 °C' },
          { value: 'hot', label: 'Water bath', hint: 'At the temperature set below' },
          ...(hasFlame ? [{ value: 'flame', label: 'Burner flame', hint: 'Held in the flame: a tube with water in it cannot pass the boil; a dry one goes past 300 °C' }] : []),
        ],
        note: () => 'A tube takes about a minute to come to a bath. Some tests need the heat; some reagents and products do not survive it.',
      },
      {
        id: 'plate', type: 'segmented', label: 'Water bath temperature', get: (s) => s.opts.plate, set: 'setPlate',
        options: PLATES.map((T) => ({ value: String(T), label: `${T} °C`, hint: T === 96 ? 'Boiling water bath' : `A water bath held at ${T} °C` })),
        note: (s) => `The water bath is at ${s.opts.plate} °C; tubes put in it approach that temperature with a time constant of about a minute.`,
      },
      ...(hasPaper ? [{
        id: 'paper', type: 'group', label: 'Filter paper',
        children: [
          { id: 'paper-actions', type: 'actions', items: [
            { id: 'blot', label: 'Drop the unknown on the paper', run: 'blot', tone: 'ghost', title: 'One drop of the unknown on a clean strip of filter paper' },
            { id: 'read-spot', label: 'Look at the paper', run: 'readSpot', tone: 'ghost', title: 'Hold the paper to the light and write down what the spot looks like' },
          ] },
          {
            id: 'paper-at', type: 'segmented', label: 'The paper is', get: (s) => s.paperAt, set: 'setPaperAt',
            options: [{ value: 'air', label: 'On the bench', hint: 'Dries at room temperature, in several minutes' }, { value: 'hot', label: 'Over the water bath', hint: 'Held in the warm air over the water bath: dries far faster' }],
            note: () => 'Water makes paper translucent while it is there. Wait for the spot to dry, or warm it, before you judge.',
          },
        ],
      }] : []),
      { id: 'device-actions', type: 'actions', items: [
        { id: 'litmus-blue', label: 'Blue litmus', run: 'dipLitmus', args: ['blue'], tone: 'ghost', title: 'Dip a strip of blue litmus in the tube' },
        { id: 'litmus-red', label: 'Red litmus', run: 'dipLitmus', args: ['red'], tone: 'ghost', title: 'Dip a strip of red litmus in the tube' },
        { id: 'smell', label: 'Smell (waft)', run: 'smell', tone: 'ghost', title: 'Waft the air over the tube towards the nose — never sniff directly' },
      ] },
      ...(PARTS ? [{
        id: 'answer', type: 'group', label: answerLabel,
        children: [
          ...PARTS.map((p) => ({
            id: `answer-${p.id}`, type: 'segmented', label: cap(p.label), get: (s) => s.answers[s.ctx.bottle]?.[p.id] ?? '', set: `setAns_${p.id}`,
            options: [{ value: 'yes', label: 'present', hint: `${cap(p.label)} is in this bottle` }, { value: 'no', label: 'absent', hint: `${cap(p.label)} is not in this bottle` }],
          })),
          { id: 'answer-note', type: 'note', text: () => classNote },
        ],
      }] : [{
        id: 'answer', type: 'select', label: answerLabel, get: (s) => s.answers[s.ctx.bottle] ?? '', set: 'setAnswer',
        options: [{ value: '', label: '— choose —' }, ...Object.entries(engine.CLASSES).map(([k, v]) => ({ value: k, label: v }))],
        note: () => classNote,
      }]),
      { id: 'answer-actions', type: 'actions', items: [
        { id: 'check', label: 'Check my answer', run: 'check', tone: 'good' },
        { id: 'reveal', label: 'Show the standard tests', run: 'reveal', tone: 'ghost', title: 'After an attempt: what each standard test shows for this compound', disabled: (s) => s.tries === 0 },
      ] },
      {
        id: 'clock', type: 'segmented', label: 'Clock', observable: false, get: (s) => String(s.timeScale), set: 'setTimeScaleStr',
        options: [{ value: '1', label: '×1' }, { value: '4', label: '×4' }, { value: '10', label: '×10' }, { value: '30', label: '×30' }],
      },
      { id: 'record-actions', type: 'actions', items: [
        { id: 'record', label: (s) => `Record tube ${s.active}`, run: 'record', tone: 'good' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost' },
      ] },
    ],

    instruments: [
      {
        id: 'dropper', type: 'readouts',
        items: [
          { id: 'dropper-bottle', label: 'Reagent', value: (s) => (reagentOf(s) === SAMPLE ? `the unknown, bottle ${s.ctx.bottle}` : reagentOf(s).formula) },
          { id: 'next-dose', label: 'Next dose', value: doseWord },
          { id: 'done-so-far', label: 'Done to this tube', value: (s) => Object.entries(activeOf(s).doses).filter(([, n]) => n > 0).map(([id, n]) => `${n}× ${REAGENT[id].short}`).join(', ') || 'nothing yet' },
        ],
      },
      {
        id: 'tube-colour', type: 'swatch', label: 'Water layer', hex: (s) => (obsOf(s).volumeMl > 0.01 ? obsOf(s).colour.hex : '#f4f6fa'),
        sub: (s) => `Tube ${s.active}: ${obsOf(s).dry ? 'empty' : obsOf(s).totalMl < 0.01 ? 'empty' : obsOf(s).volumeMl > 0.01 ? (obsOf(s).colourless ? 'colourless' : obsOf(s).name) : 'no water in the tube'}`,
      },
      {
        id: 'tube-view', type: 'readouts',
        items: [
          { id: 'view-solution', label: 'Water layer', value: (s) => (obsOf(s).volumeMl > 0.01 ? (obsOf(s).colourless ? 'colourless' : obsOf(s).name) : 'none') },
          { id: 'view-layer', label: 'Second liquid', value: (s) => layerWord(obsOf(s)) },
          { id: 'view-precipitate', label: 'Solid', value: (s) => [solidWords(obsOf(s)), obsOf(s).mirror ? 'a silver mirror on the glass' : ''].filter((x) => x && x !== 'no precipitate').join('; ') || 'none' },
          ...(hasRing ? [{ id: 'view-ring', label: 'Ring at the junction', value: (s) => (obsOf(s).ring ? `${obsOf(s).ring.name}` : 'none'), hint: 'Where the water meets the liquid under it' }] : []),
          { id: 'view-gas', label: 'Gas', value: gasWord },
          { id: 'view-ph', label: 'pH (universal paper)', value: (s) => (obsOf(s).volumeMl > 0.01 ? String(Math.round(obsOf(s).pH)) : '—'), hint: 'A strip of universal indicator paper reads to about a whole unit' },
          { id: 'view-temp', label: 'Temperature', value: (s) => `${(activeOf(s).tempC + (activeOf(s).content.dT ?? 0)).toFixed(0)} °C` },
          { id: 'view-bath', label: 'Water bath', value: (s) => `${s.opts.plate} °C`, hint: 'The thermometer in the water bath; set it with the dial above' },
          { id: 'view-volume', label: 'In the tube', value: (s) => `${obsOf(s).totalMl.toFixed(2)} mL` },
        ],
      },
      {
        id: 'devices', type: 'readouts',
        items: [
          { id: 'litmus-last', label: 'Litmus (this bottle)', value: (s) => lastRows(s, 'litmus') },
          { id: 'smell-last', label: 'Smell (this bottle)', value: (s) => lastRows(s, 'smell') },
          { id: 'look-last', label: 'Appearance (this bottle)', value: (s) => lastRows(s, 'appearance') },
        ],
      },
      {
        id: 'notebook', type: 'readouts',
        items: [
          { id: 'tests-run', label: 'Conclusive tests, this bottle', dp: 0, value: (s) => s.analysis.byBottle[s.ctx.bottle]?.tests ?? 0, hint: 'A conclusion rests on more than one line of evidence: at least three tests that were run properly' },
          { id: 'tests-bad', label: 'Rows flagged inconclusive', dp: 0, value: (s) => s.analysis.byBottle[s.ctx.bottle]?.inconclusive ?? 0, hint: 'A test read too soon, run cold, or in a tube with another test’s reagents proves nothing' },
          { id: 'your-answer', label: 'Your answer, this bottle', value: (s) => (s.answers[s.ctx.bottle] ? answerText(s.answers[s.ctx.bottle]) : '?') },
          { id: 'verdict', label: 'Verdict', value: (s) => (s.verdicts[s.ctx.bottle] ? (s.verdicts[s.ctx.bottle].ok ? 'correct' : 'not correct') : 'not yet checked') },
          { id: 'bottles-done', label: 'Bottles identified', dp: 0, value: (s) => Object.values(s.verdicts).filter((v) => v.ok).length },
        ],
      },
      ...(hasPaper ? [{
        id: 'paper-view', type: 'readouts',
        items: [{ id: 'spot-state', label: 'Filter paper', value: (s) => { const sp = [...s.spots].reverse().find((x) => x.bottle === s.ctx.bottle); return `${s.paperAt === 'hot' ? 'over the water bath' : 'on the bench'}; ${sp ? (spotLooks(sp).wet ? `spot wet, ${sp.waterMg.toFixed(0)} mg of water left` : 'spot dry') : 'no drop yet'}`; } }],
      }] : []),
      { id: 'model', type: 'custom', Component: ModelTests, when: (s) => s.revealed },
    ],

    table: {
      columns: [['bottle', 'Bottle'], ['tube', 'Tube'], ['test', 'Test'], ['observation', 'Observation'], ['note', 'Reading']],
      csv: `${code}-organic-tests.csv`,
      empty: 'Look at the unknown, then run tests in the tubes and record what you see — after you have waited long enough to see it. A test run badly is marked inconclusive in the Reading column, and says why.',
    },
  };
}
