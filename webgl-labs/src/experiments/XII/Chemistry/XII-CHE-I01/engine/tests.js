/**
 * The tests of XII-CHE-I01, as data: what a student does for each (the standard procedure), what the tube has to look like for the test to be called positive (read from the tube's state —
 * the violet ring's product, the starch–iodine complex, the copper–peptide complex, the nitrated ring, the copper(I) oxide, the acrolein that left — never from which sample is in the bottle),
 * what makes a run of it untrustworthy, and what the textbook says each sample gives (EXPECT, which verify.mjs holds to the solver). A result that is neither a clear positive nor a clear
 * negative is `null`: weak, and not counted as evidence either way.
 */
import { solidMg, given } from '../../../../../shared/organic/createOrganicEngine.js';
import { BAND, epsAt } from '../../../../../shared/organic/library.js';
import { PATH_CM } from '../../../../../shared/organic/chemistry.js';
import { WET_MG } from '../../../../../shared/organic/paper.js';

/** How strongly the tube absorbs at 420 nm (per path of the tube): the colour of the nitrated ring amino acids, yellow in acid and orange in alkali. */
export const nitroAbsorbance = (t) => {
  const sp = t.obs.sp; const V = Math.max(t.content.volumeMl, 0.05);
  return ((sp.nitroH * epsAt(BAND.NitroH, 420) + sp.nitroA * epsAt(BAND.NitroA, 420)) / V) * PATH_CM;
};
const layered = (t) => (t.obs.sp.oil.h2so4c ?? 0) > 1e-6;
const NOT_HEATED = (pos, t, c, T, what) => !pos && t.content.maxT < T && what;

export const TESTS = [
  {
    id: 'molisch', name: "Molisch's test", uses: ['molisch', 'h2so4c'], key: ['molisch', 'h2so4c'], allow: ['water'],
    standard: [['sample', 20], ['pour', 'molisch', 2], ['pour', 'h2so4c', 20], ['wait', 90]],
    seeing: 'a violet ring at the junction of the water and the acid below it',
    positive: (t) => { const v = t.content.n.ringV ?? 0; const b = t.content.n.nbr ?? 0; return layered(t) && v > 0.002 && v > 2 * b; },
    faults: (t, c, pos) => [
      !(t.doses.molisch > 0) && 'no α-naphthol: sulfuric acid alone gives only a brown ring',
      !(t.doses.h2so4c > 0) && 'no concentrated sulfuric acid: it is the acid that turns the sugar into the furfural that α-naphthol colours',
      (t.content.n.H2SO4m ?? 0) > 0 && 'the tube was shaken after the acid went in: it mixed, heated the tube and charred whatever organic matter was there — the acid has to stay a layer under the water',
      !pos && layered(t) && c.age < 25 && 'looked too soon: the ring takes some seconds to form',
    ],
  },
  {
    id: 'fehling', name: "Fehling's test", uses: ['fehA', 'fehB', 'fehOld'], key: ['fehA', 'fehB', 'fehOld'], allow: ['water'],
    standard: [['pour', 'fehA', 20], ['pour', 'fehB', 20], ['sample', 5], ['shake'], ['T', 96], ['wait', 180]],
    seeing: 'a brick-red precipitate of copper(I) oxide',
    positive: (t) => solidMg(t.obs, 'Cu2O') > 0.8,
    faults: (t, c, pos) => [
      NOT_HEATED(pos, t, c, 60, 'not heated: Fehling’s solution is reduced only on warming'),
      !(t.doses.fehOld > 0) && !(t.doses.fehA > 0 && t.doses.fehB > 0) && 'Fehling’s A and B have to be mixed (the tartrate and the alkali are in B)',
      solidMg(t.obs, 'Cu2Ostale') > 0.3 && 'the reagent already holds a red deposit of its own (it was mixed weeks ago): the red may not be the sample’s — run a blank, or mix fresh A and B',
      t.obs.volumeMl > 0.01 && t.obs.pH < 11.5 && 'the sample used up the alkali of Fehling’s B (the solution is no longer alkaline)',
      solidMg(t.obs, 'CuOH2') > 0.5 && 'blue copper(II) hydroxide has come out: no tartrate to hold the copper',
    ],
  },
  {
    id: 'invert', name: "Fehling's test after boiling with acid", uses: ['hcl', 'naoh', 'fehA', 'fehB', 'fehOld'], key: ['hcl'], allow: ['water'],
    standard: [['sample', 10], ['pour', 'hcl', 5], ['T', 96], ['wait', 300], ['pour', 'naoh', 5], ['pour', 'fehA', 20], ['pour', 'fehB', 20], ['wait', 240]],
    seeing: 'a brick-red precipitate once the sugar has been broken into reducing sugars',
    positive: (t) => solidMg(t.obs, 'Cu2O') > 0.8,
    faults: (t, c, pos) => [
      !(t.doses.fehA > 0 && t.doses.fehB > 0) && !(t.doses.fehOld > 0) && 'Fehling’s solution has not been added: boiling with acid is only the first half of this test',
      t.doses.hcl > 0 && (t.content.acidS ?? 0) < 60 && 'not boiled with the acid: the glycosidic bond breaks only while the acid is hot — about a minute at the boil, far longer if it is merely warm — and Fehling’s solution has to wait until the acid is neutralised',
      !(t.doses.naoh > 0) && 'the acid was not neutralised before Fehling’s solution was added',
      t.obs.volumeMl > 0.01 && t.obs.pH < 11.5 && !pos && 'acid is left in the tube and has used up the alkali of Fehling’s B',
      solidMg(t.obs, 'Cu2Ostale') > 0.3 && 'the reagent already holds a red deposit of its own (it was mixed weeks ago)',
      NOT_HEATED(pos, t, c, 60, 'Fehling’s solution was not heated after it was added'),
      !pos && t.doses.fehA > 0 && c.age < 120 && t.content.maxT >= 60 && t.tempC < 85 && 'the tube has not been in the boiling water bath long since Fehling’s solution went in',
    ],
  },
  {
    id: 'iodine', name: 'Iodine test', uses: ['iodineD'], key: ['iodineD'], allow: ['water'],
    standard: [['sample', 20], ['pour', 'iodineD', 2], ['wait', 10]],
    seeing: 'a deep blue-black colour',
    positive: (t) => { const f = t.obs.sp.IS / Math.max(1e-9, given(t, 'iodineD', 'I2')); return f > 0.5 ? true : f < 0.1 ? false : null; },
    weak: 'only a little of the iodine has gone blue: the colour is patchy and pale',
    faults: (t, c, pos) => [
      pos !== true && t.tempC > 45 && 'the tube is warm: the starch–iodine blue fades above about 60 °C and comes back on cooling — read it cold',
      t.obs.volumeMl > 0.01 && t.obs.pH > 9 && 'the tube is alkaline: iodine is changed to colourless iodide and hypoiodite there',
    ],
  },
  {
    id: 'grease', name: 'Grease-spot test', uses: [], standard: [['spot'], ['dry', 900]],
    seeing: 'a translucent spot that stays when the paper is dry',
    positive: (t) => t.spot.fatMg >= 0.4,
    faults: (t) => [t.spot.waterMg > WET_MG && 'the spot is still wet: water makes paper translucent too — let it dry, or warm the paper over the water bath, and look again'],
  },
  {
    id: 'acrolein', name: 'Acrolein test', uses: ['khso4'], key: ['khso4'], allow: [],
    standard: [['pour', 'khso4', 1], ['sample', 5], ['flame', 90]],
    seeing: 'irritating white fumes and a pungent, tear-making smell as the fat is heated',
    positive: (t) => (t.content.gasTotal?.acrolein ?? 0) > 0.003,
    faults: (t, c, pos) => [
      !pos && (t.doses.sample ?? 0) < 3 && 'hardly any of the sample went in: a trace of fat gives too little acrolein to notice',
      t.obs.volumeMl > 0.05 && 'there is still water in the tube: it cannot get hotter than boiling water — keep it in the flame until the water has boiled away',
      !pos && t.content.maxT < 160 && !(t.obs.volumeMl > 0.05) && 'not hot enough: acrolein comes from the glycerol of a fat only above about 150–200 °C — hold the tube in the burner flame, not the water bath',
    ],
  },
  {
    id: 'biuret', name: 'Biuret test', uses: ['naoh', 'cuso4'], key: ['cuso4'], allow: ['water'],
    standard: [['sample', 10], ['pour', 'naoh', 20], ['pour', 'cuso4', 2], ['shake'], ['wait', 30]],
    seeing: 'a violet to pink colour',
    positive: (t) => t.obs.sp.CuBi / Math.max(1e-9, given(t, 'cuso4', 'Cu2')) > 0.5,
    faults: (t, c, pos) => [
      !(t.doses.naoh > 0) && 'no alkali: the copper–peptide complex forms only in strong alkali',
      !(t.doses.cuso4 > 0) && 'no copper(II) sulfate',
      t.obs.volumeMl > 0.01 && t.obs.pH < 12 && 'the tube is not strongly alkaline (pH below 12)',
      pos !== false && solidMg(t.obs, 'CuOH2') > 0.6 && 'too much copper sulfate for this much protein: pale blue copper(II) hydroxide comes out and hides the violet — add it a drop at a time',
    ],
  },
  {
    id: 'xanthoproteic', name: 'Xanthoproteic test', uses: ['hno3', 'naohc'], key: ['hno3'], allow: ['water'],
    standard: [['sample', 10], ['pour', 'hno3', 10], ['T', 96], ['wait', 150], ['T', 25], ['wait', 60], ['pour', 'naohc', 30]],
    seeing: 'a yellow colour on heating that turns orange with alkali',
    positive: (t) => { const a = nitroAbsorbance(t); return a > 2 ? true : a < 0.2 ? false : null; },
    weak: 'only a pale yellow: little of it has been nitrated',
    faults: (t, c, pos) => [
      !(t.doses.hno3 > 0) && 'no nitric acid',
      pos !== true && t.content.maxT < 50 && 'not warmed: the ring is nitrated slowly in the cold — warm the tube in the water bath',
      pos === null && t.content.maxT >= 50 && t.content.heatS < 120 && 'warmed only briefly: the ring is nitrated slowly even in hot acid — keep the tube in the hot bath for a couple of minutes',
    ],
  },
];

/** What a student may answer: a yes or no for each of these. `tests` are the ones whose rows bear on it. */
export const PARTS = [
  { id: 'carb', label: 'a carbohydrate', tests: ['molisch'] },
  { id: 'reducing', label: 'a reducing sugar', tests: ['fehling'] },
  { id: 'starch', label: 'starch', tests: ['iodine'] },
  { id: 'fat', label: 'fat or oil', tests: ['grease', 'acrolein'] },
  { id: 'protein', label: 'protein', tests: ['biuret', 'xanthoproteic'] },
];

export const BOTTLE_IDS = ['glucose', 'sucrose', 'starch', 'oil', 'albumin', 'gelatin', 'milk', 'potato'];
export const TRUTH = {
  glucose: ['carb', 'reducing'], sucrose: ['carb'], starch: ['carb', 'starch'], oil: ['fat'], albumin: ['protein'], gelatin: ['protein'],
  milk: ['carb', 'reducing', 'fat', 'protein'], potato: ['carb', 'starch'],
};

export const SHELF = ['water', 'molisch', 'h2so4c', 'fehA', 'fehB', 'fehOld', 'hcl', 'naoh', 'naohc', 'iodineD', 'khso4', 'cuso4', 'hno3'];

/** What the textbook gives. [molisch, fehling, invert, iodine, grease, acrolein, biuret, xanthoproteic]; null is weak. */
const IDS = ['molisch', 'fehling', 'invert', 'iodine', 'grease', 'acrolein', 'biuret', 'xanthoproteic'];
const ROW = (v) => Object.fromEntries(IDS.map((k, i) => [k, v[i] === null ? null : Boolean(v[i])]));
export const EXPECT = {
  glucose: ROW([1, 1, 1, 0, 0, 0, 0, 0]),
  sucrose: ROW([1, 0, 1, 0, 0, 0, 0, 0]),
  starch: ROW([1, 0, 1, 1, 0, 0, 0, 0]),
  oil: ROW([0, 0, 0, 0, 1, 1, 0, 0]),
  albumin: ROW([0, 0, 0, 0, 0, 0, 1, 1]),
  gelatin: ROW([0, 0, 0, 0, 0, 0, 1, null]),
  milk: ROW([1, 1, 1, 0, 1, 1, 1, 1]),
  potato: ROW([1, 0, 1, 1, 0, 0, 0, 0]),
};
