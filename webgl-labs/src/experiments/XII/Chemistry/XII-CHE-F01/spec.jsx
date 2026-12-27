/** The interface for XII-CHE-F01, as data. SpecHUD renders it and the generic render check sweeps every control in it. Getters are total: SpecHUD reads a control's value and label even while it is hidden. */
import { useMohrBench, ENGINE } from './engine/useMohrBench.js';
import { REAGENTS, WASHES, COOLINGS, LOOKS, SPOON, CLOCKS } from './engine/useMohr.js';
import { sHex, MM } from './engine/mohr.js';
import { MohrBench } from './three/MohrBench.jsx';

const f2 = (x) => x.toFixed(2);
const weighing = (s) => s.stage === 'weighing';
const onBath = (s) => s.stage === 'onBath';
const bathStage = (s) => s.stage === 'onBath' || s.stage === 'standing';
const cake = (s) => s.stage === 'cake';
const res = (s) => s.analysis;
const nm = (v, d = 2) => (v === null || v === undefined ? '—' : v.toFixed(d));

/** What can be told about the crystals in a dish by looking: never a mass. */
const crystalsSeen = (g) => (g < 0.05 ? 'no crystals' : g < 0.5 ? 'a sprinkling of crystals' : g < 2 ? 'a layer of crystals on the bottom' : 'a thick slurry of crystals');
const dishLook = (s) => {
  const v = s.world.view;
  if (!v && s.stage === 'cake') return 'emptied onto the funnel and rinsed';
  if (!v) return `${s.loaded.fe > 0 || s.loaded.as > 0 ? 'salts in the dish, dry' : 'nothing in the dish yet'} · measuring cylinder ${s.water} mL · acid ready: ${s.acidDrops} drop${s.acidDrops === 1 ? '' : 's'}`;
  const cloud = v.turbid < 0.04 ? 'clear' : v.turbid < 0.2 ? 'slightly cloudy' : 'cloudy and brown';
  const tint = v.fe3SolM > 0.02 ? 'yellowish' : 'pale blue-green';
  return `${cloud}, ${tint} · ${crystalsSeen(v.crystalG)}`;
};

/* The handbook curve the student is given: an anchor and a slope, drawn, with the reasoning in engine/mohr.js. */
const SOLUBILITY = [{ name: 'Mohr’s salt hexahydrate', points: [0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((t) => [t, Number(sHex(t).toFixed(1))]) }];

export const spec = {
  code: 'XII-CHE-F01',
  title: 'Preparation of Mohr’s salt',
  subtitle: 'FeSO₄·7H₂O + (NH₄)₂SO₄ → FeSO₄·(NH₄)₂SO₄·6H₂O · weigh, dissolve, concentrate, crystallise, filter, wash, dry, weigh',
  store: useMohrBench,
  Scene: MohrBench,
  camera: { position: [0.1, 2.55, 4.5], fov: 40, target: [0.0, 0.3, 0.25], min: 1.6, max: 9 },
  fog: [9, 24],
  glow: 'rgba(52,211,153,0.07)',

  status: ENGINE.statusOf,

  controls: [
    {
      id: 'reagent', type: 'segmented', label: 'Salt to scoop', get: (s) => s.reagent, set: 'setReagent', when: weighing,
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
        { id: 'tip-in', label: 'Note the mass · tip into the dish', run: 'tipIn', tone: 'good', title: 'Writes the mass on the display in your notebook, then tips the boat into the dish' },
        { id: 'tip-back', label: 'Tip back into the jar', run: 'tipBack', tone: 'ghost' },
      ],
    },
    {
      id: 'water', type: 'slider', min: 5, max: 40, step: 1, when: weighing,
      label: (s) => `Water in the dish — ${s.water} mL`, get: (s) => s.water, set: 'setWater',
      note: () => 'The less water, the sooner it crystallises; too little and the salts will not dissolve even hot.',
      accent: 'bg-gradient-to-r from-slate-700 to-sky-500',
    },
    {
      id: 'acid', type: 'slider', min: 0, max: 20, step: 1, when: weighing,
      label: (s) => `Dilute sulphuric acid — ${s.acidDrops} drop${s.acidDrops === 1 ? '' : 's'}`, get: (s) => s.acidDrops, set: 'setAcidDrops',
      note: () => 'Fe²⁺ is oxidised by the air, hot and in water. What does acid do to that?',
      accent: 'bg-gradient-to-r from-slate-700 to-amber-500',
    },
    {
      id: 'plate', type: 'segmented', label: 'Hot plate under the water bath', get: (s) => s.plate, set: 'setPlate',
      options: [{ value: 'off', label: 'Off' }, { value: 'on', label: 'On', hint: 'The beaker of water comes to the boil in about four minutes' }],
      note: () => 'Warm the bath while you weigh: it takes a few minutes.',
    },
    {
      id: 'bath', type: 'actions', when: (s) => weighing(s) || s.stage === 'standing', items: [
        { id: 'place', label: (s) => (s.stage === 'standing' ? 'Put the dish back on the bath' : 'Put the dish on the bath'), run: 'place', tone: 'primary', disabled: (s) => weighing(s) && !ENGINE.canPlace(s) },
      ],
    },
    { id: 'lift', type: 'actions', when: onBath, items: [{ id: 'lift', label: 'Take the dish off the bath', run: 'lift', tone: 'warn' }] },
    {
      id: 'tools', type: 'actions', when: bathStage, items: [
        { id: 'rod', label: 'Dip the glass rod', run: 'rodTest', tone: 'primary', title: 'Lift a drop out on the rod and watch it for fifteen seconds' },
        { id: 'scratch', label: 'Scratch the dish', run: 'scratch', tone: 'ghost', title: 'Helps a clear supersaturated solution start' },
        { id: 'hot-filter', label: 'Filter hot', run: 'hotFilter', tone: 'ghost', when: onBath, title: 'Through a fluted paper, to take out a cloudy precipitate' },
        { id: 'add-water', label: '+ 5 mL water', run: 'addWater', args: [5], tone: 'ghost' },
      ],
    },
    {
      id: 'cooling', type: 'segmented', label: 'How it cools', get: (s) => s.cooling, set: 'setCooling', when: bathStage,
      options: Object.values(COOLINGS).map((c) => ({ value: c.id, label: c.label, hint: c.hint })),
      note: () => 'Chosen when the dish comes off the bath.',
    },
    {
      id: 'waits', type: 'actions', when: (s) => s.stage !== 'weighing', items: [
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
        { id: 'reveal', label: 'Open the results', run: 'reveal', tone: 'warn', title: 'After the crystals are weighed: what the masses and the dish really were' },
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
      id: 'dish-temp', type: 'hero', label: 'Thermometer in the dish', unit: '°C', value: (s) => (s.dish ? String(Math.round(s.dish.bulbC)) : '—'),
      sub: (s) => `bath ${Math.round(s.bathC)} °C · ${s.plate === 'on' ? 'plate on' : 'plate off'}`,
    },
    { id: 'dish-colour', type: 'swatch', label: 'The dish', hex: (s) => (s.world.view ? s.world.view.colour.hex : '#d9e2ea'), sub: dishLook },
    {
      id: 'bench', type: 'readouts', items: [
        { id: 'jar', label: 'Jar in use', value: (s) => (weighing(s) ? REAGENTS[s.reagent].label : '—') },
        { id: 'water-measured', label: 'Water measured out', value: (s) => `${s.water} mL`, hint: 'Read at the bottom of the meniscus in a measuring cylinder' },
        { id: 'acid-measured', label: 'Dilute H₂SO₄', value: (s) => `${s.acidDrops} drop${s.acidDrops === 1 ? '' : 's'}` },
        { id: 'level', label: 'Level in the dish', value: (s) => (s.dish ? `about ${ENGINE.levelMl(s)} mL` : '—'), hint: 'Judged against the marks on the dish' },
        { id: 'xtals', label: 'Crystals in the dish', value: (s) => (s.world.view ? crystalsSeen(s.world.view.crystalG) : '—') },
        { id: 'on-bath', label: 'Time on the bath', value: (s) => (s.dish ? `${Math.round(s.dish.bathS / 60)} min` : '—') },
        { id: 'rod', label: 'Glass rod', value: (s) => (!s.dish ? '—' : s.rod ? LOOKS[s.rod.look] : 'not tried yet') },
        { id: 'plate', label: 'Hot plate', value: (s) => (s.plate === 'on' ? 'on' : 'off') },
        { id: 'clock', label: 'Bench clock', value: (s) => `${Math.floor(s.elapsed / 3600)} h ${Math.floor((s.elapsed % 3600) / 60)} min` },
      ],
    },
    {
      id: 'paper', type: 'readouts', when: cake, items: [
        { id: 'look', label: 'Crystals on the paper', value: (s) => (s.world.cake ? s.world.cake.words : '—') },
        { id: 'wet', label: 'Wet or dry', value: (s) => (s.world.cake ? (s.world.cake.wetFrac > 0.03 ? 'wet' : 'dry') : '—') },
        { id: 'treated', label: 'Washed with', value: (s) => (s.washes.length ? s.washes.map((w) => `${w.ml} mL ${WASHES[w.kind].label.toLowerCase()}`).join(', ') : 'nothing yet') },
        { id: 'dried', label: 'Dried by', value: (s) => [s.pressed ? 'pressing' : '', s.ovenMin ? `oven ${s.ovenMin} min` : '', 'air'].filter(Boolean).join(' and ') },
      ],
    },
    { id: 'solubility', type: 'plot', title: 'Solubility of Mohr’s salt (handbook)', series: () => SOLUBILITY, xLabel: 'temperature / °C', yLabel: 'g of hexahydrate per 100 g of water' },
    {
      id: 'result', type: 'readouts', items: [
        { id: 'fe-noted', label: 'FeSO₄·7H₂O noted', value: (s) => (res(s).fe === null ? '—' : `${f2(res(s).fe)} g`) },
        { id: 'as-noted', label: '(NH₄)₂SO₄ noted', value: (s) => (res(s).as === null ? '—' : `${f2(res(s).as)} g`) },
        { id: 'limiting', label: 'Limiting reagent', value: (s) => res(s).limiting ?? '—', hint: 'One mole of each gives one mole of Mohr’s salt' },
        { id: 'theory', label: 'Theoretical yield', value: (s) => (res(s).theory === null ? '—' : `${f2(res(s).theory)} g`), hint: `${MM.mohr} g/mol, from the limiting reagent` },
        { id: 'product', label: 'Crystals weighed', value: (s) => (res(s).product === null ? '—' : `${f2(res(s).product)} g`) },
        { id: 'yield', label: 'Percentage yield', value: (s) => (res(s).yieldPct === null ? '—' : `${nm(res(s).yieldPct, 1)} %`) },
      ],
    },
    {
      id: 'truth', type: 'readouts', when: (s) => s.revealed, items: [
        { id: 'true-fe', label: 'FeSO₄·7H₂O really in the dish', value: (s) => (res(s).truth ? `${f2(res(s).truth.fe)} g` : '—') },
        { id: 'true-as', label: '(NH₄)₂SO₄ really in the dish', value: (s) => (res(s).truth ? `${f2(res(s).truth.as)} g` : '—') },
        { id: 'true-theory', label: 'Theoretical yield, true masses', value: (s) => (res(s).truth ? `${f2(res(s).truth.theory)} g` : '—') },
        { id: 'true-mohr', label: 'Mohr’s salt in your product', value: (s) => (res(s).truth ? `${f2(res(s).truth.mohr)} g of ${f2(res(s).truth.total)} g` : '—') },
        { id: 'true-purity', label: 'Purity of the product', value: (s) => (res(s).truth ? `${nm(100 * res(s).truth.purity, 1)} %` : '—') },
        { id: 'true-size', label: 'Mean crystal size', value: (s) => (res(s).truth ? `${f2(res(s).truth.sizeMm)} mm` : '—') },
      ],
    },
    { id: 'loss', type: 'callout', when: (s) => s.revealed, tone: () => 'info', text: (s) => lossText(s) },
  ],


  table: {
    columns: [['bench', 'Bench'], ['what', 'Item'], ['reading', 'Mass / g'], ['appearance', 'Appearance'], ['conditions', 'Conditions'], ['note', 'Notes']],
    csv: 'XII-CHE-F01-mohrs-salt.csv',
    clear: 'clearRows',
    empty: 'Weigh the salts, then the crystals. The notebook writes down what the balance showed when you noted it, and what went wrong beside it.',
  },
};

/** Where the theoretical yield went, one line: each row is signed grams of Mohr’s salt. */
function lossText(s) {
  const t = res(s).truth;
  if (!t) return '';
  return t.loss.map(([label, g]) => `${label} ${g >= 0 ? '' : '− '}${f2(Math.abs(g))} g`).join(' · ');
}

export default spec;
