/**
 * The engine of a salt-analysis bench, as a factory: give it the bottles (the salts, which are all that differs from one lab to the next), the cations and anions a student may name,
 * the tests that show each of them, and the shelf, and it gives back the bench — what a tube holds, what is on the shelf, what the notebook says, the status line, the model evidence.
 * Pure: no React, no three, no store (the store is createSaltStore.js).
 *
 * Each bottle holds a salt whose name is not on the label. A bottle's contents go into the tubes as a 0.1 M (in the cation) "original solution", and from there it is the student's to do
 * with what they like: acids, bases, ammonia, the confirmatory reagents, a wire in the flame, a strip of litmus at the mouth of a tube, a delivery tube to lime water, the bath. What a
 * tube then looks like is solved, not looked up: the speciation solver puts the ions, the complexes and the solids that are over their solubility products together
 * (shared/qualitative), and the flame is an emission spectrum put through the colour-matching functions. The identity of the salt is used in exactly one place — the contents of the tube.
 */
import { emptyContent, pour, observe, describe, describeSolids, describeSolution, addReagent, addSolid, mixLayer, settle, degas, TUBE_MAX_ML } from '../qualitative/chemistry.js';
import { REAGENTS, LIME_WATER } from '../qualitative/ions.js';
import { flame } from '../qualitative/flame.js';
import { smellOf, litmusAtMouth } from '../qualitative/devices.js';
import { mulberry32 } from '../numerics.js';


export const OS_ML = 3;
export const OS_M = 0.1;
/** The original solution: 0.1 M in the cation (about 0.25 g to 10 mL), in a 3 mL portion. A salt that hydrolyses (iron) is made up in a little acid, as it is on the bench. */
export function osContent(salt, mL = OS_ML) {
  const n = salt.per[salt.catKey];
  const conc = {};
  for (const [k, v] of Object.entries(salt.per)) conc[k] = (OS_M * v) / n;
  for (const [k, v] of Object.entries(salt.acid ?? {})) conc[k] = (conc[k] ?? 0) + v;
  return pour(emptyContent(), conc, mL);
}
export const limeContent = () => pour(emptyContent(), LIME_WATER, 2);

/** A pinch of the solid: about 0.1 g, which is what a spatula tip is. It goes in dry, or dissolves in whatever liquid is in the tube. */
export const SAMPLE = { id: 'sample', label: 'A pinch of the given salt', short: 'Salt', formula: 'a pinch (0.1 g) of the salt', conc: {}, kind: 'sample', mlPer: 0, unit: 'pinch', maxUnits: 5, swatch: '#f1f1ee' };
export const PINCH_MG = 100;
export const sampleOf = (salt, units = 1) => {
  const mg = PINCH_MG * units; const mmolSalt = mg / salt.M;
  return { mg, look: salt.look, hex: salt.hex, mmol: Object.fromEntries(Object.entries(salt.per).map(([k, v]) => [k, v * mmolSalt])) };
};


const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const DROP_ML = 0.05;

export const TUBE_IDS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function observationText(tube) {
  const o = tube.obs;
  const parts = [describe(o)];
  if (o.gas > 0.05 && tube.gasAt > -1e5) parts.push(o.gasKind === 'CO2' ? 'a colourless, odourless gas bubbles off' : 'a gas comes off');
  return parts.join('; ');
}

/* ── The wire, the paper, the nose ─────────────────────────────────────── */

/** Which distinct tests the student has run. A lab with more to say about its notebook (what was warm, what was acidified) passes its own `analyse` to the factory and builds on this. */
export const analyseKinds = (log) => {
  const kinds = new Set(log.map((r) => r.kind).filter((k) => k && k !== 'O.S.' && k !== 'conclusion'));
  return { rows: log.length, kinds: [...kinds], tests: kinds.size };
};

/** Let a tube stand: the solver's own time, in steps of a quarter second, looking again whenever something worth looking at has moved. */
export function advance(content, tempC, seconds, dt = 0.25) {
  let c = content; let o = observe(c, tempC); const drift = {};
  for (let t = 0; t < seconds; t += dt) {
    const n = settle(c, tempC, Math.min(dt, seconds - t), o, drift);
    if (n !== c) { c = n; o = observe(c, tempC, o); }
  }
  return c;
}

export const FLAME_SECONDS = 14;
/** The flame the student sees now: the wire in it (if it is) or the flame alone. */
export function flameNow(s) {
  const l = s.loop;
  const t = s.elapsed - l.t0;
  const inFlame = l.t0 >= 0 && t >= 0 && t < FLAME_SECONDS;
  return { inFlame, ...flame({ loaded: inFlame ? l.loaded : {}, t: inFlame ? t : 0, filter: l.filter }) };
}

export const activeOf = (s) => s.tubes.find((t) => t.id === s.active);
export const tubeOf = (s, id) => s.tubes.find((t) => t.id === id);

/** The carbon dioxide from a tube, led through lime water: milky, then — if there is enough of it — clear again. */
export function limeWaterTest(mmolCO2) {
  const c = limeContent();
  const o = observe({ ...c, mmol: { ...c.mmol, CO3: (c.mmol.CO3 ?? 0) + mmolCO2 } }, 25);
  return { obs: o, text: describe(o).replace('solution', 'lime water') };
}

/** The bench for a given set of bottles. `shelf` is what stands on the reagent shelf besides the pinch of salt; `baths` the baths (the rack draws `ice` and `hot`). */
export function createSaltEngine({ salts, seed, cations, anions, cationTests, anionTests, shelf = REAGENTS, analyse = analyseKinds, advice = () => [], rowExtra = () => ({}), shelfPitch = 0.2, baths = { air: { T: 'room', tau: 150 }, ice: { T: 2, tau: 40 }, hot: { T: 96, tau: 55 } } }) {
  const BOTTLES = salts.length;
  /** Which salt is in which bottle: a fixed shuffle, so bottle 1 is not always the same kind of salt as the list's first. */
  const ORDER = (() => {
    const rng = mulberry32(seed);
    const a = salts.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  const saltOfBottle = (n) => salts[ORDER[Math.max(1, Math.min(BOTTLES, n)) - 1]];
  const REAGENT = { sample: SAMPLE, ...Object.fromEntries(shelf.map((r) => [r.id, r])) };
  const bathTemp = (name) => { const T = (baths[name] ?? baths.air).T; return T === 'room' ? 25 : T; };

  const CFG = {
    tubes: [
      { id: 'A', label: 'A', tag: '#38bdf8' }, { id: 'B', label: 'B', tag: '#fbbf24' }, { id: 'C', label: 'C', tag: '#34d399' },
      { id: 'D', label: 'D', tag: '#f472b6' }, { id: 'E', label: 'E', tag: '#a78bfa' }, { id: 'F', label: 'F', tag: '#fb923c' },
      { id: 'L', label: 'L', tag: '#a3e635' },
    ],
    roomC: 25,
    baths,
    pathCm: 1.4,
    shelfPitch,
    reagents: [SAMPLE, ...shelf],
    ctx: { bottle: 1 },
    volume: (c) => c.volumeMl + (c.layer?.mL ?? 0),
    initial: (def, ctx) => (def.id === 'L' ? limeContent() : osContent(saltOfBottle(ctx.bottle))),
    add: (content, reagent, mL, c) => (reagent.kind === 'sample' ? addSolid(content, sampleOf(saltOfBottle(c.lab.bottle), c.units), c.tempC) : addReagent(content, reagent, mL, c.tempC)),
    observe,
    settle,
    row: (a) => rowFor(a),
    analyse: (log) => analyse(log),
  };

  const rowFor = ({ tube, ctx }) => {
    return { bottle: ctx.lab?.bottle ?? '—', tube: tube.id, kind: Object.keys(tube.doses).filter((k) => tube.doses[k] > 0).at(-1) ?? 'O.S.', test: doneTo(tube), observation: observationText(tube), doses: { ...tube.doses }, tempC: Math.round(tube.tempC), dry: !!tube.dry, ...rowExtra(tube, ctx) };
  };

  /** What was done to a tube, in the words of a notebook. */
  const doneTo = (tube) => {
    const doses = Object.entries(tube.doses).filter(([, n]) => n > 0).map(([id, n]) => (id === 'sample' ? `${plural(n, 'pinch')} of the salt` : `${plural(n, 'drop')} ${REAGENT[id].formula}${id === 'h2so4c' ? ' (down the side)' : ''}`));
    const bits = [tube.dry ? 'dry tube' : 'O.S.', ...doses];
    if (tube.bath !== 'air' && tube.tempC > 40) bits.push(`heated (${tube.tempC.toFixed(0)} °C)`);
    return bits.length === 1 ? (tube.dry ? 'dry tube' : 'O.S. alone') : bits.join(' + ');
  };

  const statusOf = (s) => {
    const t = activeOf(s);
    const o = t.obs;
    if (t.content.spilledMl > 0) return { key: 'spilled', tone: 'warn', title: `Tube ${t.id} was overfilled`, detail: `${t.content.spilledMl.toFixed(1)} mL ran over the rim, taking its share of every ion with it. Take a fresh tube.` };
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    if (t.content.layer) {
      return o.ring
        ? { key: 'ring', tone: 'ok', title: `Tube ${t.id}: a brown ring at the junction`, detail: 'Concentrated acid lies under the solution. Where the two meet, nitrate is reduced by iron(II) and the NO that is made is caught by Fe²⁺ as a brown complex. Do not shake the tube: the ring is a thing of the interface.' }
        : { key: 'layer', tone: 'info', title: `Tube ${t.id}: a layer of concentrated acid lies under the solution`, detail: 'Nothing at the junction yet. The ring appears only if there is nitrate and iron(II) above the acid.' };
    }
    if (Math.abs(t.tempC - bathTemp(t.bath)) > 1.5) return { key: 'changing', tone: 'info', title: `Tube ${t.id}: ${t.tempC.toFixed(0)} °C and still changing`, detail: 'A tube takes about a minute to come to the bath. Wait before you look: some tests need the heat, and some precipitates dissolve only when hot.' };
    const text = describe(o);
    if (!Object.values(t.doses).some((n) => n > 0)) return { key: 'rest', tone: 'info', title: `Tube ${t.id}: the original solution`, detail: `${text}. Choose a reagent, a number of drops, and add it — one test at a time, and write down what you see.` };
    return { key: 'seen', tone: 'ok', title: `Tube ${t.id}: ${text}`, detail: `${doneTo(t)}. ${o.gas > 0.05 ? 'Gas is coming off. ' : ''}Add more of the same to see whether it is soluble in excess; record what you see.` };
  };

  /** Run one group of tests on a fresh portion of the salt, each on the result of the last, and say what is seen after each. A step may carry `T` (the tube is at that temperature from here on) and `wait` (it stands that many seconds before it is looked at). */
  const runTests = (salt, group, { hot = false } = {}) => {
    let c = group[0]?.[0] === 'sample' ? emptyContent() : osContent(salt);
    const steps = [];
    let T = hot ? 96 : 25;
    for (const [id, n, opt = {}] of group) {
      if (opt.T !== undefined) T = opt.T;
      c = id === 'sample' ? addSolid(c, sampleOf(salt, n), T) : addReagent(c, REAGENT[id], n * (REAGENT[id].mlPer ?? DROP_ML), T);
      if (opt.wait) c = advance(c, T, opt.wait);
      const o = observe(c, T);
      const smell = smellOf(o); const litmus = litmusAtMouth(o, 'red');
      const extras = [
        c.event?.kind === 'CO2' ? 'effervescence: a colourless, odourless gas' : null,
        opt.fizz && c.event?.kind !== 'CO2' ? 'no effervescence' : null,
        opt.gas && smell.ppm > 3 ? `${smell.text}; ${litmus.text}` : null,
      ].filter(Boolean);
      const when = opt.wait ? ` (tube at ${T} °C, ${opt.wait < 120 ? `${opt.wait} s` : `${Math.round(opt.wait / 60)} min`} later)` : '';
      steps.push({ reagent: id, drops: n, obs: o, event: c.event, text: `${id === 'sample' ? plural(n, 'pinch') + ' of the salt' : plural(n, 'drop') + ' ' + REAGENT[id].formula}${when}: ${describe(o)}${extras.length ? `; ${extras.join('; ')}` : ''}` });
    }
    return steps;
  };

  const identity = (salt) => ({ cation: cations[salt.cation], anion: anions[salt.anion], name: salt.name, formula: salt.formula });

  const modelEvidence = (salt) => ({ cation: cationTests[salt.cation].map((g) => runTests(salt, g)), anion: anionTests[salt.anion].map((g) => runTests(salt, g)) });

  return { SALTS: salts, BOTTLES, ORDER, saltOfBottle, REAGENT, CFG, bathTemp, doneTo, statusOf, runTests, identity, modelEvidence, analyse, advice, CATIONS: cations, ANIONS: anions, CATION_TESTS: cationTests, ANION_TESTS: anionTests };
}

export { observe, describe, describeSolids, describeSolution, mixLayer, degas, TUBE_MAX_ML };
