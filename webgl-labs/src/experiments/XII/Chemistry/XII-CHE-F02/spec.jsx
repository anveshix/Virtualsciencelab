/** The interface for XII-CHE-F02, as data. SpecHUD renders it and the generic render check sweeps every control in it. Getters are total: SpecHUD reads a control's value and label even while it is hidden. */
import { useFerriBench, ENGINE } from './engine/useFerriBench.js';
import { REAGENTS, WASHES, COOLINGS, LIGHTS, LOOKS, SPOON, CLOCKS, PLATE_MAX } from './engine/useFerri.js';
import { sHyd, MM } from './engine/ferri.js';
import { FerriBench } from './three/FerriBench.jsx';

const f2 = (x) => x.toFixed(2);
const weighing = (s) => s.stage === 'weighing';
const inBeaker = (s) => s.stage === 'beaker';
const onBath = (s) => s.stage === 'onBath';
const bathStage = (s) => s.stage === 'onBath' || s.stage === 'standing';
const cake = (s) => s.stage === 'cake';
const res = (s) => s.analysis;
const nm = (v, d = 2) => (v === null || v === undefined ? '—' : v.toFixed(d));

/** What can be told about the crystals in a dish by looking: never a mass. */
const crystalsSeen = (g) => (g < 0.05 ? 'no crystals' : g < 0.5 ? 'a sprinkling of green crystals' : g < 2 ? 'a layer of green crystals on the bottom' : 'a thick bed of green crystals');
const cloudWord = (t) => (t < 0.04 ? 'clear' : t < 0.25 ? 'slightly cloudy' : t < 0.6 ? 'cloudy' : 'opaque');
const solidsLook = (v) => {
  if (!v) return '—';
  const y = v.yellowMmol > 0.15; const b = v.brownMmol > 0.15;
  const solid = y && b ? 'yellow solid and brown flocs' : y ? (v.bedG > 0.05 ? 'yellow precipitate on the bottom' : 'yellow precipitate') : b ? 'brown flocs' : 'no solid';
  return `${cloudWord(v.turbid)} · ${solid}`;
};
const frothWord = (f) => (f < 0.02 ? 'none' : f < 0.3 ? 'a few bubbles' : f < 0.8 ? 'froth rising' : 'over the rim');
const lastPh = (s) => [...s.log].reverse().find((r) => r.kind === 'ph' && r.bench === s.benchNo) ?? null;
const vesselLook = (s) => {
  if (s.beaker) {
    const v = s.world.bview;
    return `${v.green > 4 ? 'green' : v.green > 0.5 ? 'pale green' : v.yellowMmol > 0.5 ? 'yellowish' : 'pale blue-green'} liquid · ${solidsLook(v)}`;
  }
  const v = s.world.dview;
  if (!v && s.stage === 'cake') return 'emptied onto the funnel and rinsed';
  if (!v) return `${s.loaded.mohr > 0 || s.loaded.oxA > 0 || s.loaded.kox > 0 ? 'solids weighed into their beakers' : 'nothing weighed yet'} · water for Mohr’s salt ${s.water} mL`;
  return `${cloudWord(v.turbid)}, deep green · ${crystalsSeen(v.crystalG)}`;
};

/* The handbook curve the student is given: an anchor and a slope, drawn, with the reasoning in engine/ferri.js. */
const SOLUBILITY = [{ name: 'K₃[Fe(C₂O₄)₃]·3H₂O', points: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((t) => [t, Number(sHyd(t).toFixed(1))]) }];

export const spec = {
  code: 'XII-CHE-F02',
  title: 'Preparation of potassium ferric oxalate',
  subtitle: 'Mohr’s salt → FeC₂O₄ → K₃[Fe(C₂O₄)₃]·3H₂O · precipitate, wash, oxidise near 40 °C, dissolve the brown in oxalic acid, filter, crystallise in the dark',
  store: useFerriBench,
  Scene: FerriBench,
  camera: { position: [0.0, 2.35, 4.3], fov: 40, target: [0.0, 0.3, 0.3], min: 1.6, max: 9 },
  fog: [9, 24],
  glow: 'rgba(132,204,22,0.07)',

  status: ENGINE.statusOf,

  controls: [
    {
      id: 'reagent', type: 'segmented', label: 'Solid to scoop', get: (s) => s.reagent, set: 'setReagent', when: weighing,
      options: Object.values(REAGENTS).map((r) => ({ value: r.id, label: r.label, hint: r.name })),
    },
    {
      id: 'spoon', type: 'slider', min: SPOON.min, max: SPOON.max, step: 0.05, when: weighing,
      label: (s) => `Spatula — about ${f2(s.spoon)} g a scoop`, get: (s) => s.spoon, set: 'setSpoon',
      note: () => 'A scoop is never exactly the same: take big ones until you are close, small ones to finish.',
      accent: 'bg-gradient-to-r from-slate-700 to-emerald-500',
    },
    {
      id: 'balance', type: 'actions', when: weighing, items: [
        { id: 'boat', label: (s) => (s.pan.includes('boat') ? 'Take the boat off' : 'Boat on the pan'), run: 'toggleBoat', tone: 'ghost' },
        { id: 'tare', label: 'Tare', run: 'tare', tone: 'ghost', title: 'Zero the display with the boat on the pan' },
        { id: 'scoop', label: 'Scoop into the boat', run: 'scoop', tone: 'primary' },
        { id: 'tip-in', label: 'Note the mass · tip it in', run: 'tipIn', tone: 'good', title: 'Writes the mass on the display in your notebook, then tips the boat into its beaker' },
        { id: 'tip-back', label: 'Tip back into the jar', run: 'tipBack', tone: 'ghost' },
      ],
    },
    {
      id: 'water', type: 'slider', min: 10, max: 30, step: 1, when: weighing,
      label: (s) => `Water for Mohr’s salt — ${s.water} mL`, get: (s) => s.water, set: 'setWater',
      note: () => 'With five drops of dilute sulphuric acid. The less water, the more concentrated everything that follows.',
      accent: 'bg-gradient-to-r from-slate-700 to-sky-500',
    },
    {
      id: 'plate', type: 'slider', min: 0, max: PLATE_MAX, step: 5,
      label: (s) => `Hot plate — ${s.plate === 0 ? 'off' : `set to ${s.plate} °C`}`, get: (s) => s.plate, set: 'setPlate',
      note: () => 'A thermostat holds the plate at the setting. The beaker follows it, late. Water boils on a plate set a little above 100 °C; at 200 °C it boils dry in minutes.',
      accent: 'bg-gradient-to-r from-slate-700 to-orange-500',
    },
    { id: 'make', type: 'actions', when: weighing, items: [{ id: 'dissolve', label: 'Dissolve Mohr’s salt in the beaker', run: 'dissolve', tone: 'primary', disabled: (s) => !ENGINE.canDissolve(s), title: 'Needs all three solids weighed' }] },

    {
      id: 'pour', type: 'actions', when: inBeaker, items: [
        { id: 'pour-oxA', label: 'Pour in the oxalic acid solution', run: 'pourBottle', args: ['oxA'], tone: 'primary', disabled: (s) => !s.beaker || s.beaker.bottles.oxA.used },
        { id: 'pour-kox', label: 'Pour in the potassium oxalate solution', run: 'pourBottle', args: ['kox'], tone: 'primary', disabled: (s) => !s.beaker || s.beaker.bottles.kox.used },
      ],
    },
    {
      id: 'liquids', type: 'actions', when: inBeaker, items: [
        { id: 'water-hot', label: '+ 20 mL hot water', run: 'addHotWater', args: [20], tone: 'ghost', title: 'To wash the precipitate: add, let it settle, decant' },
        { id: 'decant', label: 'Decant: pour off the liquid', run: 'decant', tone: 'warn', title: 'Leaves the settled solid and a few mL behind' },
        { id: 'h2o2-1', label: '+ 1 mL hydrogen peroxide (20 vol)', run: 'addH2O2', args: [1], tone: 'primary' },
        { id: 'h2o2-3', label: '+ 3 mL', run: 'addH2O2', args: [3], tone: 'ghost' },
        { id: 'satox-1', label: '+ 1 mL saturated oxalic acid', run: 'addSatOx', args: [1], tone: 'primary' },
        { id: 'satox-3', label: '+ 3 mL', run: 'addSatOx', args: [3], tone: 'ghost' },
        { id: 'ph-paper', label: 'Dip a pH paper', run: 'phPaper', tone: 'ghost', title: 'Read against the chart to the nearest half unit; written in the notebook' },
      ],
    },
    {
      id: 'beaker-waits', type: 'actions', when: inBeaker, items: [
        { id: 'bwait-30', label: '+ 30 s', run: 'wait', args: [0.5], tone: 'ghost' },
        { id: 'bwait-1', label: '+ 1 min', run: 'wait', args: [1], tone: 'ghost' },
        { id: 'bwait-5', label: '+ 5 min', run: 'wait', args: [5], tone: 'ghost' },
      ],
    },
    {
      id: 'to-dish', type: 'actions', when: inBeaker, items: [
        { id: 'to-dish-filter', label: 'Filter hot into the dish', run: 'toDish', args: [true], tone: 'good', title: 'Through a fluted paper: undissolved solid stays on it, a little liquor is lost in the folds' },
        { id: 'to-dish-pour', label: 'Pour straight into the dish', run: 'toDish', args: [false], tone: 'ghost', title: 'Solid and liquid together' },
      ],
    },

    { id: 'place-lift', type: 'actions', when: bathStage, items: [
      { id: 'place', label: 'Put the dish back on the bath', run: 'place', tone: 'primary', when: (s) => s.stage === 'standing' },
      { id: 'lift', label: 'Take the dish off the bath', run: 'lift', tone: 'warn', when: onBath },
    ] },
    {
      id: 'tools', type: 'actions', when: bathStage, items: [
        { id: 'rod', label: 'Dip the glass rod', run: 'rodTest', tone: 'primary', title: 'Lift a drop out on the rod and watch it for fifteen seconds' },
        { id: 'scratch', label: 'Scratch the dish', run: 'scratch', tone: 'ghost', title: 'Helps a clear supersaturated solution start' },
        { id: 'add-water', label: '+ 5 mL water', run: 'addWaterDish', args: [5], tone: 'ghost' },
        { id: 'add-ethanol', label: '+ 5 mL ethanol', run: 'addEthanol', args: [5], tone: 'ghost', title: 'The salt is much less soluble in ethanol' },
      ],
    },
    {
      id: 'cooling', type: 'segmented', label: 'How it cools', get: (s) => s.cooling, set: 'setCooling', when: bathStage,
      options: Object.values(COOLINGS).map((c) => ({ value: c.id, label: c.label, hint: c.hint })),
      note: () => 'Chosen when the dish comes off the bath.',
    },
    {
      id: 'light', type: 'segmented', label: 'Where the dish and the crystals stand', get: (s) => s.light, set: 'setLight', when: (s) => bathStage(s) || cake(s),
      options: Object.values(LIGHTS).map((c) => ({ value: c.id, label: c.label, hint: c.hint })),
      note: () => 'The tris(oxalato)ferrate(III) ion absorbs blue and ultraviolet light and is reduced by it. How much does the room matter?',
    },
    {
      id: 'waits', type: 'actions', when: (s) => s.stage !== 'weighing' && s.stage !== 'beaker', items: [
        { id: 'wait-1', label: '+ 1 min', run: 'wait', args: [1], tone: 'ghost' },
        { id: 'wait-10', label: '+ 10 min', run: 'wait', args: [10], tone: 'ghost' },
        { id: 'wait-60', label: '+ 1 h', run: 'wait', args: [60], tone: 'ghost' },
        { id: 'wait-night', label: 'Leave overnight', run: 'wait', args: [480], tone: 'ghost', title: 'Eight hours' },
      ],
    },
    {
      id: 'clock', type: 'segmented', label: 'Clock', observable: false, get: (s) => String(s.timeScale), set: 'setTimeScaleStr',
      options: Object.entries(CLOCKS).map(([value, label]) => ({ value, label })),
    },
    { id: 'filter', type: 'actions', when: (s) => s.stage === 'standing', items: [{ id: 'filter', label: 'Filter through the Buchner funnel', run: 'filter', tone: 'primary' }] },
    {
      id: 'wash-kind', type: 'select', label: 'Wash the crystals with', get: (s) => s.washKind, set: 'setWashKind', when: cake,
      options: Object.values(WASHES).map((w) => ({ value: w.id, label: w.label, hint: w.hint })),
    },
    {
      id: 'wash-ml', type: 'slider', min: 1, max: 30, step: 1, when: cake,
      label: (s) => `Wash — ${s.washMl} mL`, get: (s) => s.washMl, set: 'setWashMl',
      accent: 'bg-gradient-to-r from-slate-700 to-cyan-500',
    },
    {
      id: 'isolate', type: 'actions', when: cake, items: [
        { id: 'wash', label: 'Wash the crystals', run: 'wash', tone: 'primary' },
        { id: 'press', label: 'Press between filter paper', run: 'press', tone: 'ghost' },
        { id: 'oven', label: '10 min in the oven (100 °C)', run: 'oven', args: [10], tone: 'warn' },
      ],
    },
    {
      id: 'weigh-product', type: 'actions', when: cake, items: [
        { id: 'glass', label: (s) => (s.pan.includes('glass') ? 'Take the watch glass off' : 'Watch glass on the pan'), run: 'toggleGlass', tone: 'ghost' },
        { id: 'tare-glass', label: 'Tare', run: 'tare', tone: 'ghost' },
        { id: 'transfer', label: 'Spread the crystals on it', run: 'transfer', tone: 'primary' },
        { id: 'note-product', label: 'Note the mass', run: 'noteProduct', tone: 'good' },
      ],
    },
    {
      id: 'notebook', type: 'actions', items: [
        { id: 'reveal', label: 'Open the results', run: 'reveal', tone: 'warn', title: 'After the crystals are weighed: what the masses and the beaker really were' },
        { id: 'clear-rows', label: 'Clear notebook', run: 'clearRows', tone: 'ghost' },
        { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost' },
      ],
    },
  ],

  instruments: [
    {
      id: 'balance', type: 'hero', label: 'Balance', unit: 'g', value: (s) => ENGINE.display(s).text,
      sub: (s) => `${ENGINE.display(s).stable ? 'steady' : 'settling'} · tare ${f2(s.bal.tareG)} g · ${s.pan.length ? `on the pan: ${s.pan.join(', ')}` : 'pan empty'}${weighing(s) ? ` · jar: ${REAGENTS[s.reagent].label}` : ''}`,
    },
    {
      id: 'vessel-temp', type: 'hero', label: (s) => (s.beaker ? 'Thermometer in the beaker' : s.dish ? 'Thermometer in the dish' : 'Thermometer'), unit: '°C',
      value: (s) => (s.beaker ? String(Math.round(s.beaker.bulbC)) : s.dish ? String(Math.round(s.dish.bulbC)) : '—'),
      sub: (s) => `plate ${Math.round(s.plateC)} °C, ${s.plate === 0 ? 'off' : `set ${s.plate}`} · bath ${Math.round(s.bathC)} °C`,
    },
    { id: 'vessel-colour', type: 'swatch', label: (s) => (s.beaker ? 'The beaker' : 'The dish'), hex: (s) => (s.world.view ? s.world.view.colour.hex : '#d9e2ea'), sub: vesselLook },
    {
      id: 'bench', type: 'readouts', items: [
        { id: 'jar', label: 'Jar in use', value: (s) => (weighing(s) ? REAGENTS[s.reagent].label : '—') },
        { id: 'water-measured', label: 'Water for Mohr’s salt', value: (s) => `${s.water} mL`, hint: 'Read at the bottom of the meniscus in a measuring cylinder' },
        { id: 'plate', label: 'Hot plate', value: (s) => (s.plate === 0 ? 'off' : `set to ${s.plate} °C`) },
        { id: 'clock', label: 'Bench clock', value: (s) => `${Math.floor(s.elapsed / 3600)} h ${Math.floor((s.elapsed % 3600) / 60)} min` },
      ],
    },
    {
      id: 'beaker', type: 'readouts', when: inBeaker, items: [
        { id: 'level', label: 'Level in the beaker', value: (s) => `about ${ENGINE.beakerLevelMl(s)} mL`, hint: 'Judged against the marks on the beaker' },
        { id: 'solids', label: 'What is in it', value: (s) => solidsLook(s.world.bview) },
        { id: 'froth', label: 'Froth', value: (s) => frothWord(s.world.bview ? s.world.bview.foam : 0) },
        { id: 'ph', label: 'pH paper (last)', value: (s) => { const r = lastPh(s); return r ? `${r.reading.toFixed(1)} — ${r.appearance}` : 'not tried yet'; } },
        { id: 'peroxide', label: 'Hydrogen peroxide added', value: (s) => `${s.beaker ? s.beaker.added.h2o2 : 0} mL` },
        { id: 'oxalic', label: 'Saturated oxalic acid added', value: (s) => `${s.beaker ? s.beaker.added.satOx : 0} mL` },
        { id: 'decants', label: 'Decanted', value: (s) => `${s.beaker ? s.beaker.decants : 0} time${s.beaker && s.beaker.decants === 1 ? '' : 's'}` },
      ],
    },
    {
      id: 'dish', type: 'readouts', when: bathStage, items: [
        { id: 'level-dish', label: 'Level in the dish', value: (s) => (s.dish ? `about ${ENGINE.levelMl(s)} mL` : '—'), hint: 'Judged against the marks on the dish' },
        { id: 'xtals', label: 'Crystals in the dish', value: (s) => (s.world.dview ? crystalsSeen(s.world.dview.crystalG) : '—') },
        { id: 'on-bath', label: 'Time on the bath', value: (s) => (s.dish ? `${Math.round(s.dish.bathS / 60)} min` : '—') },
        { id: 'rod', label: 'Glass rod', value: (s) => (!s.dish ? '—' : s.rod ? LOOKS[s.rod.look] : 'not tried yet') },
        { id: 'ethanol', label: 'Ethanol added', value: (s) => `${s.ethAdded} mL` },
      ],
    },
    {
      id: 'paper', type: 'readouts', when: cake, items: [
        { id: 'look', label: 'Crystals on the paper', value: (s) => (s.world.cake ? s.world.cake.words : '—') },
        { id: 'wet', label: 'Wet or dry', value: (s) => (s.world.cake ? (s.world.cake.wetFrac > 0.03 ? 'wet' : 'dry') : '—') },
        { id: 'treated', label: 'Washed with', value: (s) => (s.washes.length ? s.washes.map((w) => `${w.ml} mL ${WASHES[w.kind].label.toLowerCase()}`).join(', ') : 'nothing yet') },
        { id: 'dried', label: 'Dried by', value: (s) => [s.pressed ? 'pressing' : '', s.ovenMin ? `oven ${s.ovenMin} min` : '', 'air'].filter(Boolean).join(' and ') },
        { id: 'lit', label: 'Standing', value: (s) => LIGHTS[s.light].label.toLowerCase() },
      ],
    },
    { id: 'solubility', type: 'plot', title: 'Solubility of potassium ferric oxalate (handbook)', series: () => SOLUBILITY, xLabel: 'temperature / °C', yLabel: 'g of trihydrate per 100 g of water' },
    {
      id: 'result', type: 'readouts', items: [
        { id: 'mohr-noted', label: 'Mohr’s salt noted', value: (s) => (res(s).mohr === null ? '—' : `${f2(res(s).mohr)} g`) },
        { id: 'oxa-noted', label: 'Oxalic acid noted', value: (s) => (res(s).oxA === null ? '—' : `${f2(res(s).oxA)} g`) },
        { id: 'kox-noted', label: 'Potassium oxalate noted', value: (s) => (res(s).kox === null ? '—' : `${f2(res(s).kox)} g`) },
        { id: 'limiting', label: 'Limiting reagent', value: (s) => res(s).limiting ?? '—', hint: 'One mole of iron needs 1.5 mol of K₂C₂O₄: three potassium per complex' },
        { id: 'theory', label: 'Theoretical yield', value: (s) => (res(s).theory === null ? '—' : `${f2(res(s).theory)} g`), hint: `${MM.prod} g/mol, from the limiting reagent` },
        { id: 'product', label: 'Crystals weighed', value: (s) => (res(s).product === null ? '—' : `${f2(res(s).product)} g`) },
        { id: 'yield', label: 'Percentage yield', value: (s) => (res(s).yieldPct === null ? '—' : `${nm(res(s).yieldPct, 1)} %`) },
      ],
    },
    {
      id: 'truth', type: 'readouts', when: (s) => s.revealed, items: [
        { id: 'true-mohr', label: 'Mohr’s salt really weighed', value: (s) => (res(s).truth ? `${f2(res(s).truth.mohr)} g` : '—') },
        { id: 'true-kox', label: 'K₂C₂O₄·H₂O really weighed', value: (s) => (res(s).truth ? `${f2(res(s).truth.kox)} g` : '—') },
        { id: 'true-theory', label: 'Theoretical yield, true masses', value: (s) => (res(s).truth ? `${f2(res(s).truth.theory)} g` : '—') },
        { id: 'true-product', label: 'Ferrioxalate in your product', value: (s) => (res(s).truth ? `${f2(res(s).truth.prod)} g of ${f2(res(s).truth.total)} g` : '—') },
        { id: 'true-purity', label: 'Purity of the product', value: (s) => (res(s).truth ? `${nm(100 * res(s).truth.purity, 1)} %` : '—') },
        { id: 'true-size', label: 'Mean crystal size', value: (s) => (res(s).truth ? `${f2(res(s).truth.sizeMm)} mm` : '—') },
      ],
    },
    { id: 'loss', type: 'callout', when: (s) => s.revealed, tone: () => 'info', text: (s) => lossText(s) },
  ],

  table: {
    columns: [['bench', 'Bench'], ['what', 'Item'], ['reading', 'Mass / g or pH'], ['appearance', 'Appearance'], ['conditions', 'Conditions'], ['note', 'Notes']],
    csv: 'XII-CHE-F02-potassium-ferric-oxalate.csv',
    clear: 'clearRows',
    empty: 'Weigh the three solids, test the pH when you want to know it, then weigh the crystals. The notebook writes down what the balance and the paper showed, and what went wrong beside it.',
  },
};

/** Where the iron went, one line: each row is signed grams of the salt. */
function lossText(s) {
  const t = res(s).truth;
  if (!t) return '';
  return t.loss.map(([label, g]) => `${label} ${g >= 0 ? '' : '− '}${f2(Math.abs(g))} g`).join(' · ');
}

export default spec;
