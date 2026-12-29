/**
 * What the organic bench knows: its compounds, its reagents, what they look like, and what reacts with what, how fast.
 *
 * Nothing here says "this compound gives that observation". A compound is a molar mass, a density, a solubility, a pKa and a smell; a reagent is a
 * list of what is in a millilitre of it; a reaction is a rate law with an activation energy and a stoichiometry. The colour of a tube is the Beer–Lambert
 * spectrum of what is in it (the bands below), the precipitate is the mass of the solid the reactions have made, and "positive" is the student's word for
 * a tube that looks a certain way. So a test fails the way it fails in a laboratory: because the reagent was too little, too cold, too acid, too young or
 * read too soon.
 *
 * Amounts are mmol, volumes mL, concentrations mol/L, temperatures °C, times s. `make` keys that start with `s:` are solids, `g:` are gases that leave the tube; `Na`
 * and `Xs` are the strong cation and strong-anion equivalents that the proton balance (ph.js) is made of — they are bookkeeping for the ions a reaction leaves behind.
 */
import { BANDS as ION_BANDS } from '../qualitative/ions.js';

export const R_GAS = 8.314;
/** Arrhenius factor relative to 25 °C for an activation energy in kJ/mol. */
export const arr = (T, Ea) => Math.exp(((Ea * 1000) / R_GAS) * (1 / 298.15 - 1 / (T + 273.15)));

export const DROP_ML = 0.05;

/* ── What is seen: absorption bands (nm, M⁻¹ cm⁻¹, nm) of the dissolved species ──────────────────────────────────────────────────────────────────────── */
export const BAND = {
  Br2: [{ l0: 395, eps: 90, sigma: 48 }, { l0: 450, eps: 34, sigma: 55 }, { l0: 300, eps: 120, sigma: 30 }],
  MnO4: ION_BANDS.MnO4,
  Ce4: [{ l0: 385, eps: 330, sigma: 55 }],
  CeOR: [{ l0: 470, eps: 800, sigma: 62 }],
  Fe3: [{ l0: 355, eps: 3500, sigma: 40 }, { l0: 410, eps: 420, sigma: 40 }],
  FePh: [{ l0: 545, eps: 600, sigma: 75 }],
  FeAc: [{ l0: 440, eps: 750, sigma: 80 }],
  CuT: [{ l0: 725, eps: 62, sigma: 120 }],
  CuNH3: ION_BANDS.CuNH3_4,
  Cu2: ION_BANDS.Cu,
  DNPH: [{ l0: 360, eps: 1500, sigma: 50 }, { l0: 430, eps: 90, sigma: 65 }],
  I2: [{ l0: 355, eps: 24000, sigma: 33 }, { l0: 460, eps: 650, sigma: 75 }],
  Azo: [{ l0: 485, eps: 9000, sigma: 42 }],
  Nitrite: [],
  /* Food tests: the starch–iodine helix (per mmol of I₂ in it), the violet condensation product of furfural and α-naphthol and the brown that α-naphthol makes in acid on its own, the copper–peptide complex of the biuret reaction (per Cu), nitrated tyrosine (acid and phenolate forms) */
  IS: [{ l0: 605, eps: 6000, sigma: 70 }, { l0: 470, eps: 800, sigma: 90 }],
  Furf: [{ l0: 565, eps: 9000, sigma: 62 }],
  NaphBr: [{ l0: 470, eps: 2500, sigma: 95 }],
  CuBi: [{ l0: 545, eps: 130, sigma: 65 }],
  NitroH: [{ l0: 360, eps: 2800, sigma: 45 }, { l0: 420, eps: 350, sigma: 55 }],
  NitroA: [{ l0: 430, eps: 4400, sigma: 52 }],
  Olive: [{ l0: 425, eps: 1, sigma: 45 }],
};
/** The molar absorptivity of a list of Gaussian bands at `nm` (M⁻¹ cm⁻¹). */
export const epsAt = (bands, nm) => bands.reduce((a, b) => a + b.eps * Math.exp(-0.5 * ((nm - b.l0) / b.sigma) ** 2), 0);

/** Solids: how they look, what they weigh, how fast they settle. */
export const SOLID_INFO = {
  tbp: { M: 330.8, hex: '#fbf9f3', look: 'white', texture: 'curdy', tau: 18, name: '2,4,6-tribromophenol' },
  tba: { M: 329.8, hex: '#fbf9f3', look: 'white', texture: 'curdy', tau: 18, name: '2,4,6-tribromoaniline' },
  MnO2: { M: 86.9, hex: '#4a2f1b', look: 'brown', texture: 'gelatinous', tau: 40, name: 'manganese dioxide' },
  anox: { M: 93.1, hex: '#26402f', look: 'dark green', texture: 'flocculent', tau: 25, name: 'oxidised aniline' },
  phox: { M: 94.1, hex: '#5b3d26', look: 'brown', texture: 'flocculent', tau: 25, name: 'oxidised phenol' },
  Ag: { M: 107.87, hex: '#cfd4dc', look: 'silvery', texture: 'fine', tau: 30, name: 'silver' },
  Ag2O: { M: 231.7, hex: '#5e3b22', look: 'dark brown', texture: 'fine', tau: 25, name: 'silver oxide' },
  Cu2O: { M: 143.1, hex: '#b3331b', look: 'brick-red', texture: 'crystalline', tau: 12, name: 'copper(I) oxide' },
  CuOH2: { M: 97.56, hex: '#79a6e3', look: 'pale blue', texture: 'gelatinous', tau: 40, name: 'copper(II) hydroxide' },
  hz_ald: { M: 224.2, hex: '#f0c21c', look: 'yellow', texture: 'crystalline', tau: 8, name: 'ethanal 2,4-dinitrophenylhydrazone' },
  hz_acetone: { M: 238.2, hex: '#f3b51d', look: 'yellow', texture: 'crystalline', tau: 8, name: 'propanone 2,4-dinitrophenylhydrazone' },
  hz_bza: { M: 286.2, hex: '#ee8b1d', look: 'orange', texture: 'crystalline', tau: 8, name: 'benzaldehyde 2,4-dinitrophenylhydrazone' },
  chi3: { M: 393.7, hex: '#f5e460', look: 'pale yellow', texture: 'crystalline', tau: 15, name: 'iodoform' },
  tip: { M: 471.8, hex: '#d9c9bd', look: 'off-white', texture: 'flocculent', tau: 25, name: '2,4,6-triiodophenol' },
  tia: { M: 470.8, hex: '#cfc3b4', look: 'off-white', texture: 'flocculent', tau: 25, name: '2,4,6-triiodoaniline' },
  azo: { M: 248.3, hex: '#e4501e', look: 'orange-red', texture: 'fine', tau: 14, name: '1-phenylazo-2-naphthol' },
  dzam: { M: 197.2, hex: '#f1cf1f', look: 'yellow', texture: 'fine', tau: 20, name: 'diazoaminobenzene' },
  char: { M: 12.01, hex: '#14120f', look: 'black', texture: 'fine', tau: 30, name: 'carbon (charred sugar)' },
  curd: { M: 110, hex: '#f3efe3', look: 'white', texture: 'curdy', tau: 18, name: 'coagulated protein' },
  Cu2Ostale: { M: 143.1, hex: '#a8381f', look: 'brick-red', texture: 'crystalline', tau: 12, name: 'copper(I) oxide left in an old reagent' },
};

/* ── Compounds ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/**
 * kind: 'miscible' (a liquid that mixes with water), 'immiscible' (it forms its own layer beyond `sol` mol/L), 'solution' (what is in the bottle is already
 * a solution, `mmolPerMl`). `pvap` is the vapour pressure of the pure liquid at 25 °C (kPa), `gamma` the activity coefficient at infinite dilution in water, and
 * `thr`/`irr` the concentration in air (ppm) at which the smell is noticed and at which it is too much to sniff.
 */
export const COMPOUNDS = {
  hexene: { id: 'hexene', name: 'hex-1-ene', formula: 'C₆H₁₂', M: 84.16, rho: 0.673, kind: 'immiscible', sol: 6e-4, pvap: 24.8, gamma: 1e5, thr: 5, irr: 500, smell: 'a sweetish, petrol-like smell', look: 'a colourless, mobile liquid', dense: 'top' },
  hexane: { id: 'hexane', name: 'hexane', formula: 'C₆H₁₄', M: 86.18, rho: 0.659, kind: 'immiscible', sol: 1.1e-4, pvap: 20.2, gamma: 1e6, thr: 130, irr: 1000, smell: 'a petrol-like smell', look: 'a colourless, mobile liquid', dense: 'top' },
  ethanol: { id: 'ethanol', name: 'ethanol', formula: 'C₂H₅OH', M: 46.07, rho: 0.789, kind: 'miscible', pvap: 7.9, gamma: 3.7, thr: 84, irr: 5000, smell: 'a spirituous smell', look: 'a colourless, mobile liquid' },
  ipa: { id: 'ipa', name: 'propan-2-ol', formula: '(CH₃)₂CHOH', M: 60.1, rho: 0.785, kind: 'miscible', pvap: 6.0, gamma: 14, thr: 40, irr: 400, smell: 'the smell of rubbing alcohol', look: 'a colourless, mobile liquid' },
  phenol: { id: 'phenol', name: 'phenol', formula: 'C₆H₅OH', M: 94.11, kind: 'solution', mmolPerMl: 0.53, pvap: 0.047, gamma: 60, thr: 0.04, irr: 5, smell: 'a carbolic, hospital smell', look: 'a colourless solution (a 5 % solution; the crystals are caustic)' },
  ald: { id: 'ald', name: 'ethanal', formula: 'CH₃CHO', M: 44.05, kind: 'solution', mmolPerMl: 4.54, pvap: 120, gamma: 4.5, thr: 0.2, irr: 50, smell: 'a pungent, fruity, suffocating smell', look: 'a colourless solution (20 % in water)' },
  bza: { id: 'bza', name: 'benzaldehyde', formula: 'C₆H₅CHO', M: 106.12, rho: 1.044, kind: 'immiscible', sol: 0.03, pvap: 0.17, gamma: 1e3, thr: 0.04, irr: 20, smell: 'the smell of bitter almonds', look: 'a colourless, oily liquid', dense: 'bottom' },
  acetone: { id: 'acetone', name: 'propanone', formula: 'CH₃COCH₃', M: 58.08, rho: 0.784, kind: 'miscible', pvap: 30.6, gamma: 6.7, thr: 20, irr: 1000, smell: 'a sweet, sharp smell, like nail-varnish remover', look: 'a colourless, mobile liquid' },
  acetic: { id: 'acetic', name: 'ethanoic acid', formula: 'CH₃COOH', M: 60.05, kind: 'solution', mmolPerMl: 2.0, pvap: 2.1, gamma: 1, thr: 0.3, irr: 25, smell: 'a sharp smell of vinegar', look: 'a colourless solution (2 M)' },
  /* Food samples (XII-CHE-I01). `contents` is what a mL of the bottle holds (mmol of each component; carbohydrates by their molar mass, protein as peptide bonds, ring amino acids that can be nitrated, and the residues that coagulate), `perMl` what a drop leaves on paper (mg per mL). */
  glucose: { id: 'glucose', name: 'glucose solution', kind: 'mixture', contents: { glucose: 0.2775 }, perMl: { water: 950, fat: 0, dry: 50 }, look: 'a clear, colourless solution' },
  sucrose: { id: 'sucrose', name: 'sucrose solution', kind: 'mixture', contents: { sucrose: 0.1461 }, perMl: { water: 950, fat: 0, dry: 50 }, look: 'a clear, colourless solution' },
  starch: { id: 'starch', name: 'starch solution', kind: 'mixture', contents: { starch: 0.0617 }, perMl: { water: 990, fat: 0, dry: 10 }, look: 'a faintly opalescent, colourless liquid' },
  oil: { id: 'oil', name: 'olive oil', formula: 'triolein', M: 885.4, rho: 0.913, kind: 'immiscible', sol: 0, perMl: { water: 0, fat: 913, dry: 0 }, pvap: 2e-5, gamma: 1, thr: 0.5, irr: 50, smell: 'a faint, fruity smell', look: 'a pale golden-green, slow-moving oily liquid', dense: 'top' },
  albumin: { id: 'albumin', name: 'egg albumin solution', kind: 'mixture', contents: { peptide: 0.4545, arom: 0.0155, coag: 0.4545 }, perMl: { water: 950, fat: 0, dry: 50 }, look: 'a clear, very pale yellow solution that froths when it is shaken' },
  gelatin: { id: 'gelatin', name: 'gelatin solution', kind: 'mixture', contents: { peptide: 0.5435, arom: 0.0016 }, perMl: { water: 950, fat: 0, dry: 50 }, look: 'a clear, colourless, slightly sticky solution' },
  milk: { id: 'milk', name: 'milk', kind: 'mixture', contents: { lactose: 0.1402, milkfat: 0.0395, peptide: 0.30, arom: 0.021, coag: 0.24 }, perMl: { water: 870, fat: 35, dry: 81 }, look: 'a white, opaque liquid' },
  potato: { id: 'potato', name: 'potato extract', kind: 'mixture', contents: { starch: 0.0925 }, perMl: { water: 975, fat: 0, dry: 15 }, look: 'a cloudy, grey-white liquid with a pale sediment' },
  aniline: { id: 'aniline', name: 'aniline', formula: 'C₆H₅NH₂', M: 93.13, rho: 1.022, kind: 'immiscible', sol: 0.39, pvap: 0.089, gamma: 130, thr: 0.6, irr: 5, smell: 'a rank, fishy, oily smell', look: 'a colourless to brownish, oily liquid', dense: 'bottom' },
};

/** The organic liquids that can form a layer of their own: molar mass, density, how much water holds of each (mol/L), and `product` for one that a reaction makes (it comes out as fine droplets, not as the sample's own layer). */
export const LIQUIDS = {
  hexene: { M: 84.16, rho: 0.673, sol: 6e-4 },
  hexane: { M: 86.18, rho: 0.659, sol: 1.1e-4 },
  bza: { M: 106.12, rho: 1.044, sol: 0.03 },
  aniline: { M: 93.13, rho: 1.022, sol: 0.39, base: true },
  dbh: { M: 243.97, rho: 1.59, sol: 0, product: true },                    // 1,2-dibromohexane
  ipaCl: { M: 78.54, rho: 0.86, sol: 0.08, product: true },                // 2-chloropropane
  etCl: { M: 64.51, rho: 0.89, sol: 0.1, product: true },
  oil: { M: 885.4, rho: 0.913, sol: 0, tint: { bands: BAND.Olive, conc: 0.35 } },    // triolein: olive oil
  ofa: { M: 282.5, rho: 0.895, sol: 0, product: true },                                // oleic acid, what is left of a fat when its glycerol has gone as acrolein
  h2so4c: { M: 98.08, rho: 1.84, sol: 0, strat: true },                                // concentrated sulfuric acid: a heavy layer until it is mixed, and then it is dissolved (chemistry.js shake)
};

/** Vapour pressures of what a tube can give off, beyond the compounds' own: bromine, nitrogen dioxide, iodoform's antiseptic smell, phenol from a decomposed diazonium. */
export const PARTITION_BR2 = 27;     // Br₂ in a hydrocarbon layer over Br₂ in water

/* ── Reagents ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** `conc` is mmol per mL (= mol/L) of each component. `maxUnits`: most drops that can be added in one go. */
export const REAGENTS = {
  water: { id: 'water', short: 'H₂O', formula: 'distilled water', conc: {}, swatch: '#cfe8ff', maxUnits: 60 },
  br2: { id: 'br2', short: 'Br₂', formula: 'bromine water (0.05 M)', conc: { Br2: 0.05 }, swatch: '#f59e0b', maxUnits: 60 },
  baeyer: { id: 'baeyer', short: 'KMnO₄', formula: "Baeyer's reagent: 0.01 M KMnO₄ + 0.5 M Na₂CO₃", conc: { MnO4: 0.01, carbonate: 0.5, Na: 1.0 }, swatch: '#7b1fa2' },
  can: { id: 'can', short: 'CAN', formula: 'ceric ammonium nitrate, 0.1 M in 0.4 M HNO₃', conc: { Ce4: 0.1, Xs: 0.4 }, swatch: '#f0a830' },
  lucas: { id: 'lucas', short: 'ZnCl₂', formula: "Lucas reagent: 6 M ZnCl₂ in 5.6 M HCl", conc: { Zn2: 6.0, Xs: 5.6 }, swatch: '#dfe9f2' },
  fecl3: { id: 'fecl3', short: 'FeCl₃', formula: 'neutral FeCl₃ (0.05 M)', conc: { Fe3: 0.05 }, swatch: '#c88a2a' },
  agno3: { id: 'agno3', short: 'AgNO₃', formula: '0.1 M AgNO₃', conc: { Ag: 0.1 }, swatch: '#e8edf2' },
  naoh: { id: 'naoh', short: 'NaOH', formula: '2 M NaOH', conc: { Na: 2.0 }, swatch: '#cfe0f5', maxUnits: 40 },
  nh3: { id: 'nh3', short: 'NH₃', formula: '2 M ammonia', conc: { ammonia: 2.0 }, swatch: '#d7e9f7' },
  fehA: { id: 'fehA', short: 'Fehl. A', formula: "Fehling's A: 0.28 M CuSO₄", conc: { Cu2: 0.278 }, swatch: '#3b82f6', maxUnits: 60 },
  fehB: { id: 'fehB', short: 'Fehl. B', formula: "Fehling's B: 1.2 M tartrate in 2.5 M NaOH", conc: { Tart: 1.23, Na: 4.96, Xs: 2.46 }, swatch: '#cdd7e6', maxUnits: 60 },
  dnp: { id: 'dnp', short: 'DNP', formula: '2,4-dinitrophenylhydrazine, 0.05 M', conc: { DNPH: 0.05, Xs: 0.3 }, swatch: '#ef6a1b' },
  iodine: { id: 'iodine', short: 'I₂', formula: 'iodine in KI, 0.1 M', conc: { I2: 0.1 }, swatch: '#7a4a1a' },
  nahco3: { id: 'nahco3', short: 'NaHCO₃', formula: '0.6 M NaHCO₃', conc: { carbonate: 0.6, Na: 0.6 }, swatch: '#eef3f8' },
  nano2: { id: 'nano2', short: 'NaNO₂', formula: '10 % NaNO₂ (1.45 M)', conc: { nitrite: 1.45, Na: 1.45 }, swatch: '#f3f1e6', maxUnits: 40 },
  hcl: { id: 'hcl', short: 'HCl', formula: '2 M HCl', conc: { Xs: 2.0 }, swatch: '#f3efc4', maxUnits: 60 },
  molisch: { id: 'molisch', short: 'α-naph.', formula: "Molisch's reagent: 5 % α-naphthol in ethanol", conc: { anaph: 0.35 }, swatch: '#d9c9a8', maxUnits: 20 },
  h2so4c: { id: 'h2so4c', short: 'H₂SO₄', formula: 'concentrated sulfuric acid (98 %, 18.4 M)', conc: { h2so4c: 18.4 }, layer: true, swatch: '#e8e4d0', maxUnits: 40 },
  fehOld: { id: 'fehOld', short: 'Fehl. mix', formula: "Fehling's solution, A and B ready-mixed three weeks ago (a red deposit has settled in the bottle)", conc: { Cu2: 0.132, Tart: 0.615, Na: 2.48, Xs: 1.23 }, solids: { Cu2Ostale: 0.0035 }, swatch: '#5b7fb5', maxUnits: 60 },
  naohc: { id: 'naohc', short: 'NaOH 40%', formula: '40 % NaOH (10 M)', conc: { Na: 10 }, swatch: '#cfe0f5', maxUnits: 60 },
  iodineD: { id: 'iodineD', short: 'I₂/KI', formula: 'iodine solution, 0.005 M in potassium iodide', conc: { I2: 0.005 }, swatch: '#b8862c', maxUnits: 40 },
  khso4: { id: 'khso4', short: 'KHSO₄', formula: 'potassium hydrogensulfate crystals (a pinch is about 0.1 g)', conc: { khso4: 0.74 }, unit: 'pinch', mlPer: 0, swatch: '#f2f2ee', maxUnits: 6 },
  cuso4: { id: 'cuso4', short: 'CuSO₄', formula: '1 % copper(II) sulfate (0.04 M)', conc: { Cu2: 0.04 }, swatch: '#4a90e2', maxUnits: 40 },
  hno3: { id: 'hno3', short: 'HNO₃', formula: 'concentrated nitric acid (15.8 M)', conc: { Xs: 15.8, HNO3: 15.8 }, swatch: '#f5e9a8', maxUnits: 40 },
  naphthol: { id: 'naphthol', short: 'β-naph.', formula: 'β-naphthol, 0.7 M in 2.5 M NaOH', conc: { naphthol: 0.7, Na: 2.5 }, swatch: '#e7dcc8', maxUnits: 60 },
};

/* ── Reactions ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/**
 * `eat`/`make`: stoichiometry of one extent of reaction. `rate(x)` is the rate in mmol of extent per second at the state x = { c, T, pH, Vt, mixf, sp }, where
 * c(id) is the concentration of component id in the whole liquid (mol/L), sp the speciation (free ammonia, [HNO₂], the silver and copper complexes …), mixf how
 * well a layer is mixed in. `het` marks a reaction that happens at the surface of a separate layer and so needs the tube to be shaken. `cap(x)` caps the extent
 * the species allow, for a reagent that is only partly available (the copper that is in the tartrate complex).
 */
const second = (A, B, k25, Ea, gate) => (x) => k25 * arr(x.T, Ea) * x.c(A) * x.c(B) * x.Vt * (gate ? gate(x) : 1);
const FAST = 1e7;

export const REACTIONS = [
  /* Bromine water */
  { id: 'br-alkene', eat: { Br2: 1, hexene: 1 }, make: { dbh: 1 }, het: true, rate: second('Br2', 'hexene', 0.3, 30) },
  { id: 'br-phenol', eat: { Br2: 3, phenol: 1 }, make: { 's:tbp': 1, Xs: 3 }, rate: second('Br2', 'phenol', FAST, 10) },
  { id: 'br-aniline', eat: { Br2: 3, aniline: 1 }, make: { 's:tba': 1, Xs: 3 }, rate: second('Br2', 'aniline', FAST, 10) },
  { id: 'br-ald', eat: { Br2: 1, ald: 1 }, make: { acetic: 1, Xs: 2 }, rate: second('Br2', 'ald', 0.01, 40) },
  { id: 'br-bza', eat: { Br2: 1, bza: 1 }, make: { Xs: 2 }, het: true, rate: second('Br2', 'bza', 0.004, 40) },
  { id: 'br-acetone', eat: { Br2: 1, acetone: 1 }, make: { Xs: 2 }, rate: second('Br2', 'acetone', 5e-5, 60) },
  { id: 'br-ethanol', eat: { Br2: 1, ethanol: 1 }, make: { ald: 1, Xs: 2 }, rate: second('Br2', 'ethanol', 2e-5, 60) },
  { id: 'br-ipa', eat: { Br2: 1, ipa: 1 }, make: { acetone: 1, Xs: 2 }, rate: second('Br2', 'ipa', 6e-5, 60) },

  /* Baeyer's reagent (cold, dilute, alkaline permanganate): 2 MnO₄⁻ per 3 two-electron donors; the K⁺ it leaves behind is counted in Na */
  { id: 'mn-alkene', eat: { MnO4: 2, hexene: 3 }, make: { 's:MnO2': 2, Na: 2 }, het: true, rate: second('MnO4', 'hexene', 0.5, 45) },
  { id: 'mn-ald', eat: { MnO4: 2, ald: 3 }, make: { 's:MnO2': 2, acetic: 3, Na: 1 }, rate: second('MnO4', 'ald', 0.15, 45) },
  { id: 'mn-bza', eat: { MnO4: 2, bza: 3 }, make: { 's:MnO2': 2, Xs: 3, Na: 2 }, het: true, rate: second('MnO4', 'bza', 0.1, 45) },
  { id: 'mn-phenol', eat: { MnO4: 2, phenol: 3 }, make: { 's:MnO2': 2, Na: 2 }, rate: second('MnO4', 'phenol', 3, 45) },
  { id: 'mn-aniline', eat: { MnO4: 2, aniline: 3 }, make: { 's:MnO2': 2, Na: 2 }, het: true, rate: second('MnO4', 'aniline', 0.3, 45) },
  { id: 'mn-ethanol', eat: { MnO4: 2, ethanol: 3 }, make: { 's:MnO2': 2, acetic: 3, Na: 1 }, rate: second('MnO4', 'ethanol', 3e-4, 50) },
  { id: 'mn-ipa', eat: { MnO4: 2, ipa: 3 }, make: { 's:MnO2': 2, acetone: 3, Na: 2 }, rate: second('MnO4', 'ipa', 2.5e-4, 50) },

  /* Ceric ammonium nitrate: phenols are oxidised at once, alcohols only slowly (the red complex fades over many minutes); the nitrate left by Ce⁴⁺ → Ce³⁺ is free acid */
  { id: 'ce-phenol', eat: { Ce4: 2, phenol: 1 }, make: { 's:phox': 1, Ce3: 2, Xs: 2 }, rate: second('Ce4', 'phenol', 5, 30) },
  { id: 'ce-aniline', eat: { Ce4: 1, aniline: 1 }, make: { 's:anox': 1, Ce3: 1, Xs: 1 }, het: true, rate: second('Ce4', 'aniline', 1, 30) },
  { id: 'ce-ethanol', eat: { Ce4: 2, ethanol: 1 }, make: { ald: 1, Ce3: 2, Xs: 2 }, rate: second('Ce4', 'ethanol', 4e-4, 55) },
  { id: 'ce-ipa', eat: { Ce4: 2, ipa: 1 }, make: { acetone: 1, Ce3: 2, Xs: 2 }, rate: second('Ce4', 'ipa', 8e-4, 55) },

  /* Lucas: ROH + HCl → RCl through the carbocation: tertiary at once, secondary in minutes, primary not at all. A layer of alkyl chloride is what makes the tube cloudy */
  { id: 'lucas-ipa', eat: { ipa: 1, Xs: 1 }, make: { ipaCl: 1 }, rate: second('ipa', 'Zn2', 1.5e-5, 85, (x) => x.c('Xs')) },
  { id: 'lucas-ethanol', eat: { ethanol: 1, Xs: 1 }, make: { etCl: 1 }, rate: second('ethanol', 'Zn2', 1.5e-9, 85, (x) => x.c('Xs')) },

  /* Tollens': the diamminesilver ion is the oxidant (x.sp.AgC mmol of it); aldehydes give silver, a mirror on a clean tube warm, a black powder hot */
  { id: 'ag-ald', eat: { ald: 1, Ag: 2 }, make: { 's:Ag': 2, acetic: 1, Xs: 2 }, rate: (x) => 0.004 * arr(x.T, 70) * x.c('ald') * (x.sp.AgC / x.Vt) * x.Vt, cap: (x) => x.sp.AgC / 2 },
  { id: 'ag-bza', eat: { bza: 1, Ag: 2 }, make: { 's:Ag': 2, Xs: 3 }, het: true, rate: (x) => 0.002 * arr(x.T, 70) * x.c('bza') * (x.sp.AgC / x.Vt) * x.Vt, cap: (x) => x.sp.AgC / 2 },

  /* Fehling's: the copper that is in the tartrate complex, in hot alkali, takes an aliphatic aldehyde to its acid. Aromatic aldehydes are not strong enough. */
  { id: 'feh-ald', eat: { ald: 1, Cu2: 2 }, make: { 's:Cu2O': 1, acetic: 1, Xs: 4 }, rate: (x) => 1.5e-4 * arr(x.T, 80) * x.c('ald') * (x.sp.CuT / x.Vt) * x.Vt, cap: (x) => x.sp.CuT / 2 },

  /* 2,4-dinitrophenylhydrazine: an addition–elimination at C=O, acid catalysed: fast with an aldehyde, slower with a ketone, not at all with the carboxyl C=O of an acid */
  { id: 'dnp-ald', eat: { DNPH: 1, ald: 1 }, make: { 's:hz_ald': 1 }, rate: second('DNPH', 'ald', 0.5, 30) },
  { id: 'dnp-acetone', eat: { DNPH: 1, acetone: 1 }, make: { 's:hz_acetone': 1 }, rate: second('DNPH', 'acetone', 0.12, 30) },
  { id: 'dnp-bza', eat: { DNPH: 1, bza: 1 }, make: { 's:hz_bza': 1 }, het: true, rate: second('DNPH', 'bza', 0.1, 30) },

  /* Iodoform: iodine in alkali is hypoiodite at once; ethanol and propan-2-ol are oxidised to a methyl carbonyl compound; that is iodinated three times at the CH₃ and cleaved */
  { id: 'io-form', eat: { I2: 1 }, make: { IO: 1, Xs: 2 }, rate: (x) => FAST * x.Vt * x.c('I2') * x.sp.fIO, cap: (x) => Math.max(0, x.sp.baseMmol / 2) },
  { id: 'io-ethanol', eat: { IO: 1, ethanol: 1 }, make: { ald: 1, Xs: 0 }, rate: second('IO', 'ethanol', 2e-3, 60) },
  { id: 'io-ipa', eat: { IO: 1, ipa: 1 }, make: { acetone: 1 }, rate: second('IO', 'ipa', 6e-3, 60) },
  { id: 'haloform-ald', eat: { ald: 1, IO: 3 }, make: { 's:chi3': 1, formate: 1, Xs: -2 }, rate: (x) => 20 * arr(x.T, 50) * x.c('ald') * x.sp.oh * x.Vt },
  { id: 'haloform-acetone', eat: { acetone: 1, IO: 3 }, make: { 's:chi3': 1, acetic: 1, Xs: -2 }, rate: (x) => 0.25 * arr(x.T, 55) * x.c('acetone') * x.sp.oh * x.Vt },
  { id: 'iodinate-phenol', eat: { phenol: 1, IO: 3 }, make: { 's:tip': 1, Xs: -3 }, rate: second('phenol', 'IO', FAST, 20) },
  { id: 'iodinate-aniline', eat: { aniline: 1, IO: 3 }, make: { 's:tia': 1, Xs: -3 }, rate: second('aniline', 'IO', FAST, 20) },

  /* Diazotisation and coupling */
  { id: 'diazotise', eat: { aniline: 1, nitrite: 1 }, make: { ArN2: 1 }, rate: (x) => 1.4e5 * arr(x.T, 60) * x.sp.anFree * x.sp.hno2 * x.sp.h * x.Vt },
  { id: 'diazo-decompose', eat: { ArN2: 1 }, make: { phenol: 1, 'g:N2': 1 }, rate: (x) => 4.6e-4 * Math.exp(-(110000 / R_GAS) * (1 / (x.T + 273.15) - 1 / 303.15)) * x.c('ArN2') * x.Vt },
  { id: 'diazoamino', eat: { ArN2: 1, aniline: 1 }, make: { 's:dzam': 1 }, rate: (x) => 1 * x.sp.anFree * x.c('ArN2') * x.Vt },
  { id: 'azo-couple', eat: { ArN2: 1, naphthol: 1 }, make: { 's:azo': 1 }, rate: (x) => 2e3 * x.sp.naphtholate * x.c('ArN2') * x.sp.diazoniumFrac * x.Vt },
  { id: 'hno2-decompose', eat: { nitrite: 2 }, make: { 'g:NOx': 1 }, rate: (x) => 5e-3 * arr(x.T, 70) * x.sp.hno2 ** 2 * x.Vt },
];


/* ── Food chemistry (XII-CHE-I01) ───────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/**
 * The carbohydrates, with what is different between them: `ring` how fast conc. sulfuric acid turns them to furfurals that α-naphthol condenses with (ketoses and sucrose, which has
 * fructose in it, fastest), `char` how fast the same acid chars them, `feh` the rate of the copper(II) reduction of Fehling's solution at 25 °C (zero for a sugar that has no free
 * carbonyl: sucrose, and starch whose one reducing end in thousands does not count).
 */
export const CARB = {
  glucose: { name: 'glucose', ring: 1.0, char: 0.6, feh: 6.2e-4 },
  fructose: { name: 'fructose', ring: 2.5, char: 1.0, feh: 1.3e-3 },
  sucrose: { name: 'sucrose', ring: 2.0, char: 1.2, feh: 0 },
  lactose: { name: 'lactose', ring: 0.6, char: 0.5, feh: 3.5e-4 },
  starch: { name: 'starch', ring: 1.0, char: 0.6, feh: 0 },
};
const FATS = ['oil', 'milkfat'];
const carbRx = (make) => Object.entries(CARB).flatMap(([k, c]) => make(k, c) ?? []);

REACTIONS.push(
  /* Molisch: at the junction of the water and the acid, sugars dehydrate to furfurals that condense with α-naphthol to a violet dye; α-naphthol alone goes brown. ringOn is 1 at an interface, the share of acid mixed in otherwise */
  ...carbRx((k, c) => ({ id: `molisch-${k}`, eat: { [k]: 1, anaph: 1 }, make: { ringV: 1 }, rate: (x) => 0.1 * c.ring * arr(x.T, 50) * x.ca(k) * x.ca('anaph') * x.sp.V * x.sp.ringOn })),
  { id: 'naph-brown', eat: { anaph: 1 }, make: { nbr: 1 }, rate: (x) => 0.002 * arr(x.T, 50) * x.ca('anaph') * x.sp.V * x.sp.ringOn },
  /* Hot, strong sulfuric acid takes the water out of a sugar and leaves carbon (six carbons a molecule); dry KHSO₄ at flame heat does the same, and a dry sugar in the flame chars on its own, a quarter as fast */
  ...carbRx((k, c) => ({ id: `char-${k}`, eat: { [k]: 1 }, make: { 's:char': 6 }, rate: (x) => 5e-3 * c.char * arr(x.T, 75) * x.ca(k) * Math.max(x.sp.V, 1e-3) * (x.sp.aH ** 2 + 0.8 * x.sp.khso4Dry + (x.sp.dry ? 0.25 : 0)) })),

  /* Fehling's: five Cu²⁺ a sugar molecule (the empirical Fehling factor), taken from the tartrate complex, in hot alkali */
  ...carbRx((k, c) => (c.feh ? { id: `feh-${k}`, eat: { [k]: 1, Cu2: 5 }, make: { 's:Cu2O': 2.5, acetic: 1, Xs: 10 }, rate: (x) => c.feh * arr(x.T, 80) * x.c(k) * (x.sp.CuT / x.Vt) * x.Vt, cap: (x) => x.sp.CuT / 5 } : null)),

  /* Hydrolysis in acid: the glycosidic bond goes by a proton-catalysed path, sucrose in minutes at 96 °C, starch far more slowly */
  { id: 'hyd-sucrose', eat: { sucrose: 1 }, make: { glucose: 1, fructose: 1 }, rate: (x) => 2e-4 * arr(x.T, 108) * x.sp.h * x.c('sucrose') * x.Vt },
  { id: 'hyd-starch', eat: { starch: 1 }, make: { glucose: 1 }, rate: (x) => 4e-7 * arr(x.T, 120) * x.sp.h * x.c('starch') * x.Vt },

  /* Proteins in strong acid come out of solution as a white curd; the ring amino acids (tyrosine, tryptophan) are nitrated by hot concentrated nitric acid, a third of them to the yellow nitro compound; sugars are oxidised to brown fumes */
  { id: 'coagulate', eat: { coag: 1 }, make: { 's:curd': 1 }, rate: (x) => 0.5 * x.c('coag') * x.Vt / (1 + 10 ** (x.pH - 1)) },
  { id: 'nitrate-arom', eat: { arom: 1, HNO3: 1 }, make: { nitro: 0.35 }, rate: (x) => 4.8e-6 * arr(x.T, 70) * x.c('arom') * x.c('HNO3') ** 2 * x.Vt },
  ...carbRx((k) => ({ id: `hno3-${k}`, eat: { [k]: 1, HNO3: 6 }, make: { 'g:NOx': 6 }, rate: (x) => 3e-6 * arr(x.T, 80) * x.c(k) * x.c('HNO3') * x.Vt })),

  /* A fat heated with KHSO₄ loses its glycerol as acrolein: the acid dehydrates it from about 150 °C (half a minute to make most of it at 200 °C, nothing in boiling water); with no acid it takes the heat of the flame itself, and then only slowly */
  ...FATS.map((f) => ({ id: `acrolein-${f}`, eat: { [f]: 1 }, make: { 'g:acrolein': 1, ofa: 3 }, rate: (x) => (1.8e-10 * arr(x.T, 145) * Math.min(1, x.n('khso4') / 0.3) + 1.7e-19 * arr(x.T, 190)) * x.n(f) })),
);

/** What the notebook calls each reagent, and which tube dosing makes which test. */
export const TEST_OF = {
  br2: 'bromine water', baeyer: "Baeyer's reagent", can: 'ceric ammonium nitrate', lucas: "Lucas reagent", fecl3: 'neutral ferric chloride', dnp: '2,4-DNP',
  nahco3: 'sodium hydrogencarbonate', iodine: 'iodoform (I₂/NaOH)', agno3: "Tollens' reagent", fehA: "Fehling's solution", fehB: "Fehling's solution",
  nano2: 'diazotisation', naphthol: 'coupling with β-naphthol',
  molisch: "Molisch's reagent", h2so4c: 'concentrated sulfuric acid', fehOld: "Fehling's solution (old)", naohc: 'concentrated alkali', iodineD: 'iodine solution', khso4: 'potassium hydrogensulfate', cuso4: 'copper(II) sulfate', hno3: 'concentrated nitric acid',
};
