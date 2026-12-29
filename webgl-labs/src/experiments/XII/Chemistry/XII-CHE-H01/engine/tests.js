/**
 * The tests of XII-CHE-H01, as data: what a student does for each (the standard procedure), what the tube has to look like for the test to be called positive (read from the tube's
 * state, never from which compound is in the bottle), what makes a run of it untrustworthy, and what the textbook says each compound gives (EXPECT, which verify.mjs holds to the
 * solver: the table is not trusted, it is checked).
 */
import { solidMg, leftOf, given } from '../../../../../shared/organic/createOrganicEngine.js';

const HZ = ['hz_ald', 'hz_acetone', 'hz_bza'];
const FOREIGN_LAYER = ['hexene', 'hexane', 'bza', 'aniline'];
const oil = (t, ...ids) => ids.reduce((a, id) => a + (t.obs.sp.oil[id] ?? 0), 0);
const NO_SHAKE = (t, pos) => !pos && Boolean(t.obs.layer) && t.obs.layer.pos !== 'all' && !(t.content.shaken > 0) && 'two liquids and no shaking: they react only where they touch';

export const TESTS = [
  {
    id: 'br2', name: 'Bromine water', uses: ['br2'], allow: ['water'],
    standard: [['sample', 5], ['pour', 'br2', 20], ['shake'], ['wait', 60]],
    seeing: 'the orange colour of the bromine is gone from the water layer, and no coloured layer is left',
    positive: (t) => leftOf(t, 'br2', 'Br2') < 0.12,
    faults: (t, c, pos) => [t.doses.br2 < 8 && 'too little bromine water: a few drops lose their colour to almost anything', c.age > 240 && 'left standing too long: slow side-reactions use up bromine too', NO_SHAKE(t, pos)],
  },
  {
    id: 'baeyer', name: "Baeyer's reagent", uses: ['baeyer'], allow: ['water'],
    standard: [['sample', 5], ['pour', 'baeyer', 20], ['shake'], ['wait', 60]],
    seeing: 'the purple of the permanganate is lost, with a brown precipitate of MnO₂',
    positive: (t) => leftOf(t, 'baeyer', 'MnO4') < 0.5,
    faults: (t, c, pos) => [t.doses.baeyer < 8 && 'too little reagent to judge by colour', c.age > 240 && 'left standing too long: slow oxidations fade the purple too', NO_SHAKE(t, pos)],
  },
  {
    id: 'can', name: 'Ceric ammonium nitrate', uses: ['can'], allow: ['water'],
    standard: [['pour', 'can', 20], ['sample', 5], ['shake'], ['wait', 60]],
    seeing: 'the orange-yellow reagent turns red',
    positive: (t) => t.obs.sp.CeOR / Math.max(1e-9, given(t, 'can', 'Ce4')) > 0.15,
    faults: (t, c, pos) => [t.doses.can < 8 && 'too little reagent to judge by colour', NO_SHAKE(t, pos)],
  },
  {
    id: 'lucas', name: "Lucas' reagent", uses: ['lucas'], allow: ['water'],
    standard: [['pour', 'lucas', 20], ['sample', 5], ['shake'], ['wait', 300]],
    seeing: 'the clear solution turns cloudy as an oily chloride separates',
    positive: (t) => oil(t, 'ipaCl', 'etCl') > 0.04,
    faults: (t, c, pos) => [
      !pos && c.age < 150 && t.content.maxT < 40 && 'looked too soon: a secondary alcohol takes some minutes to turn cloudy',
      oil(t, ...FOREIGN_LAYER) > 0.05 && 'a layer of the unknown itself lies on the reagent: that is not the cloudiness of a product',
    ],
  },
  {
    id: 'fecl3', name: 'Neutral ferric chloride', uses: ['fecl3'], allow: ['water'],
    standard: [['pour', 'water', 40], ['sample', 5], ['pour', 'fecl3', 3], ['shake'], ['wait', 10]],
    seeing: 'a violet colour',
    positive: (t) => t.obs.sp.FePh / Math.max(1e-9, given(t, 'fecl3', 'Fe3')) > 0.2,
    faults: (t, c, pos) => [!pos && t.obs.volumeMl > 0.01 && t.obs.pH < 2 && 'the tube is strongly acid: the violet complex needs a nearly neutral solution', NO_SHAKE(t, pos)],
  },
  {
    id: 'tollens', name: "Tollens' reagent", uses: ['agno3', 'nh3'], key: ['agno3'], allow: ['water', 'naoh'],
    standard: [['pour', 'agno3', 40], ['pour', 'naoh', 1], ['clear', 'nh3'], ['sample', 5], ['shake'], ['T', 60], ['wait', 150]],
    seeing: 'silver deposits: a mirror on the glass, or a black precipitate',
    positive: (t) => solidMg(t.obs, 'Ag') > 0.4,
    faults: (t, c, pos) => [
      !(t.doses.nh3 > 0) && 'no ammonia: silver nitrate and alkali give only the brown oxide, and silver nitrate alone is not the reagent',
      t.doses.nh3 > 0 && solidMg(t.obs, 'Ag2O') > 0.3 && 'brown silver oxide is still in the tube: ammonia must be added until it has just dissolved',
      !pos && t.content.maxT < 35 && c.age < 120 && 'not warmed, and read soon: warm the tube gently (50–60 °C) and give it a few minutes',
      NO_SHAKE(t, pos),
    ],
  },
  {
    id: 'fehling', name: "Fehling's solution", uses: ['fehA', 'fehB'], key: ['fehA', 'fehB'], allow: ['water'],
    standard: [['pour', 'fehA', 20], ['pour', 'fehB', 20], ['sample', 5], ['shake'], ['T', 96], ['wait', 120]],
    seeing: 'a brick-red precipitate of copper(I) oxide',
    positive: (t) => solidMg(t.obs, 'Cu2O') > 0.8,
    faults: (t, c, pos) => [
      !pos && t.content.maxT < 60 && 'not heated: Fehling’s solution is reduced only on warming',
      !(t.doses.fehA > 0 && t.doses.fehB > 0) && 'Fehling’s A and B have to be mixed (the tartrate and the alkali are in B)',
      t.obs.volumeMl > 0.01 && t.obs.pH < 11.5 && 'the sample used up the alkali of Fehling’s B (the solution is no longer alkaline)',
      solidMg(t.obs, 'CuOH2') > 0.5 && 'blue copper(II) hydroxide has come out: no tartrate to hold the copper',
      NO_SHAKE(t, pos),
    ],
  },
  {
    id: 'dnp', name: '2,4-Dinitrophenylhydrazine', uses: ['dnp'], allow: ['water'],
    standard: [['pour', 'dnp', 20], ['sample', 5], ['shake'], ['wait', 60]],
    seeing: 'a yellow to orange crystalline precipitate (a hydrazone)',
    positive: (t) => solidMg(t.obs, ...HZ) > 0.8,
    faults: (t, c, pos) => [NO_SHAKE(t, pos)],
  },
  {
    id: 'iodoform', name: 'Iodoform test', uses: ['iodine', 'naoh'], key: ['iodine'], allow: ['water'],
    standard: [['sample', 5], ['pour', 'iodine', 20], ['pour', 'naoh', 22], ['shake'], ['T', 60], ['wait', 180]],
    seeing: 'a pale yellow precipitate of iodoform',
    positive: (t) => solidMg(t.obs, 'chi3') > 0.8,
    faults: (t, c, pos) => [
      t.obs.volumeMl > 0.01 && t.obs.pH < 9 && 'the tube is not alkaline: the hypoiodite that does the work is made only in alkali',
      !pos && (t.content.n.I2 ?? 0) > 0.02 && 'iodine is still there (brown): add alkali until its colour just fades',
      !pos && t.content.maxT < 35 && c.age < 150 && 'not warmed, and read soon: warm gently (60 °C) and give it a few minutes',
      NO_SHAKE(t, pos),
    ],
  },
  {
    id: 'nahco3', name: 'Sodium hydrogencarbonate', uses: ['nahco3'], allow: ['water'],
    standard: [['pour', 'nahco3', 20], ['sample', 5], ['wait', 20]],
    seeing: 'effervescence of a colourless gas',
    positive: (t) => (t.content.gasTotal?.CO2 ?? 0) > 0.04,
    faults: (t, c, pos) => [t.doses.nahco3 < 6 && 'too little hydrogencarbonate: it has to be in excess of any acid'],
  },
  {
    id: 'azo', name: 'Diazotisation and coupling', uses: ['nano2', 'hcl', 'naphthol'], key: ['nano2'], allow: ['water'],
    standard: [['sample', 1], ['pour', 'hcl', 25], ['T', 2], ['wait', 60], ['pour', 'nano2', 9], ['wait', 60], ['pour', 'naphthol', 25], ['shake'], ['wait', 20]],
    seeing: 'an orange-red precipitate (an azo dye)',
    positive: (t) => solidMg(t.obs, 'azo') > 0.3,
    faults: (t, c, pos) => [
      !(t.doses.hcl > 0) && 'no acid: nitrous acid, which diazotises, is made from the nitrite only in acid',
      !(t.doses.naphthol > 0) && 'no β-naphthol added: the diazonium salt has nothing to couple with',
      solidMg(t.obs, 'dzam') > 0.3 && 'a yellow diazoamino compound: there was too little acid, so unreacted amine coupled with the diazonium',
      (t.content.gasTotal?.N2 ?? 0) > 0.08 && 'nitrogen bubbled off: the diazonium decomposed because the tube was too warm',
      NO_SHAKE(t, pos),
    ],
  },
];

export const CLASSES = {
  alkene: 'an alkene (C=C, unsaturation)',
  alkane: 'a saturated hydrocarbon (no functional group)',
  alcohol: 'an alcohol (–OH on carbon)',
  phenol: 'a phenol (–OH on a benzene ring)',
  aldehyde: 'an aldehyde (–CHO)',
  ketone: 'a ketone (C=O between two carbons)',
  acid: 'a carboxylic acid (–COOH)',
  amine: 'a primary aromatic amine (–NH₂ on a ring)',
};

export const BOTTLE_IDS = ['hexene', 'hexane', 'ethanol', 'ipa', 'phenol', 'ald', 'bza', 'acetone', 'acetic', 'aniline'];
export const CLASS_OF = { hexene: 'alkene', hexane: 'alkane', ethanol: 'alcohol', ipa: 'alcohol', phenol: 'phenol', ald: 'aldehyde', bza: 'aldehyde', acetone: 'ketone', acetic: 'acid', aniline: 'amine' };

export const SHELF = ['water', 'br2', 'baeyer', 'can', 'lucas', 'fecl3', 'agno3', 'naoh', 'nh3', 'fehA', 'fehB', 'dnp', 'iodine', 'nahco3', 'nano2', 'hcl', 'naphthol'];

/** What the textbook gives. [br2, baeyer, can, lucas, fecl3, tollens, fehling, dnp, iodoform, nahco3, azo, litmus (red below pH 4.5)] */
const ROW = (v) => Object.fromEntries(['br2', 'baeyer', 'can', 'lucas', 'fecl3', 'tollens', 'fehling', 'dnp', 'iodoform', 'nahco3', 'azo', 'litmus'].map((k, i) => [k, Boolean(v[i])]));
export const EXPECT = {
  hexene: ROW([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  hexane: ROW([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  ethanol: ROW([0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0]),
  ipa: ROW([0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0]),
  phenol: ROW([1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]),
  ald: ROW([0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0]),
  bza: ROW([0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0]),
  acetone: ROW([0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0]),
  acetic: ROW([0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1]),
  aniline: ROW([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]),
};
