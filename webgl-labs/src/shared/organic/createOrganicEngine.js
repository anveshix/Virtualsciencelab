/**
 * The engine of an organic-tests bench, as a factory: give it the bottles (the compounds, which are all that differs from one lab to the next), the classes a student may name, the
 * tests that tell them apart, and the shelf, and it gives back the bench — what a tube holds, what is on the shelf, what the notebook says, the status line, the model evidence.
 * Pure: no React, no three, no store (the store is createOrganicStore.js).
 *
 * What a tube looks like is not looked up: a dose goes into the tube's composition (shared/organic/chemistry.js), and the rate laws, the equilibria and the optics do the rest. This file
 * adds what a student does around that — a numbered bottle, a notebook — and, for the notebook, what each test means. A test's reading (positive or not) is taken from the STATE of
 * the tube the student recorded (is the bromine used up? is there silver? is the layer cloudy?), never from which compound is in the bottle; a test that was run in a way that cannot
 * be trusted (read too soon, not heated, too little acid) is flagged in the notebook as inconclusive, with the reason, and is not counted as evidence.
 */
import { emptyContent, pour, pourSample, shake as shakeContent, react, observe, describeTube, smellOf, PATH_CM } from './chemistry.js';
import { COMPOUNDS, REAGENTS, DROP_ML } from './library.js';
import { mulberry32 } from '../numerics.js';
import { makeSpot, dryStep, spotLooks, airOver } from './paper.js';

export { DROP_ML };
export const TUBE_IDS = ['A', 'B', 'C', 'D', 'E', 'F'];
const TAGS = { A: '#38bdf8', B: '#fbbf24', C: '#34d399', D: '#f472b6', E: '#a78bfa', F: '#fb923c' };
export const SAMPLE = { id: 'sample', short: 'Unknown', formula: 'the unknown liquid', conc: {}, kind: 'sample', maxUnits: 40, swatch: '#caa86a' };
export const PLATES = [40, 60, 80, 96];

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /(ch|sh|s|x)$/.test(w) ? 'es' : 's'}`;

/** Let a tube stand `seconds` at `tempC`, in steps small enough that the clock rate does not matter. */
export function advance(content, tempC, seconds, dt = 2) {
  let c = content;
  for (let t = 0; t < seconds - 1e-9; t += dt) c = react(c, tempC, Math.min(dt, seconds - t));
  return c;
}

export const activeOf = (s) => s.tubes.find((t) => t.id === s.active);
export const tubeOf = (s, id) => s.tubes.find((t) => t.id === id);

/** Mass (mg) of a solid in an observation, or of a family of them. */
export const solidMg = (obs, ...ids) => obs.allSolids.filter((s) => ids.includes(s.id)).reduce((a, s) => a + s.mg, 0);
/** How much of a component the tube has been given by a reagent, and what share of that is still there. */
export const given = (t, reagent, species) => (t.doses[reagent] ?? 0) * DROP_ML * (REAGENTS[reagent]?.conc[species] ?? 0);
export const leftOf = (t, reagent, species) => (t.content.n[species] ?? 0) / Math.max(1e-12, given(t, reagent, species));

/** The gases a tube can give off, as a student would describe them. */
export const GAS_WORDS = { CO2: 'colourless, odourless bubbles of gas', N2: 'bubbles of a colourless gas', NOx: 'brown fumes', acrolein: 'white, choking fumes rising from the tube' };

/** What the tube shows, in words: the contents, and the gas if it is still coming off (`elapsed` is the store's clock; without it, whatever gas the observation has). */
export function observationText(tube, elapsed) {
  const o = tube.obs;
  const parts = [describeTube(o)];
  const live = elapsed === undefined ? o.gas : o.gas * Math.exp(-Math.max(0, elapsed - Math.max(0, tube.gasAt ?? 0)) / (o.gasTau || 1));
  if (live > 0.05) parts.push(GAS_WORDS[o.gasKind] ?? 'bubbles of gas');
  return parts.join('; ');
}

/**
 * The bench for a given set of bottles.
 *   bottles    ids of compounds (library.js COMPOUNDS), in the order the seeded shuffle picks from
 *   classes    { id: label }, what a student may answer;   classOf { compoundId: classId }
 *   tests      [{ id, name, uses: [reagent ids that make it this test], key?: [the ones that say which test it is, default all of uses], allow?: [others that may be in the tube], standard: [steps], seeing, positive(t, c), faults(t, c, positive) }]
 *   expect     { compoundId: { testId: boolean } }   what the textbook gives, kept so that the notebook can say what a result rules out (verify.mjs holds it to the solver)
 *   shelf      reagent ids in shelf order
 *   flame      the tubes may be held in a burner's flame (hot enough, once the water has boiled away, for a dry-heating test)
 *   paper      a strip of filter paper for the grease-spot test (shared/organic/paper.js)
 *   grading    { parts: [{ id, label, tests }], truth: { compoundId: [part ids] }, advice(…) → [lines] }: the answer is a yes or no for each of several constituents, not one class
 */
export function createOrganicEngine({ bottles, seed, classes = {}, classOf = {}, expect = {}, tests, shelf, shelfPitch = 0.185, devices = true, plates = PLATES, defaultPlate = 60, flame = false, paper = false, grading = null }) {
  const N = bottles.length;
  const ORDER = (() => {
    const rng = mulberry32(seed);
    const a = bottles.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  const compoundIdOfBottle = (n) => bottles[ORDER[Math.max(1, Math.min(N, n)) - 1]];
  const compoundOfBottle = (n) => COMPOUNDS[compoundIdOfBottle(n)];
  const classOfBottle = (n) => classOf[compoundIdOfBottle(n)];
  const TEST = Object.fromEntries(tests.map((t) => [t.id, t]));
  const REAGENT = { sample: SAMPLE, ...Object.fromEntries(shelf.map((id) => [id, REAGENTS[id]])) };
  const shelfReagents = [SAMPLE, ...shelf.map((id) => REAGENTS[id])];
  const bathTemp = (s, name, tube) => { const b = CFG.baths[name] ?? CFG.baths.air; return b.T === 'room' ? 25 : typeof b.T === 'function' ? b.T(s, tube) : b.T; };

  const CFG = {
    tubes: TUBE_IDS.map((id) => ({ id, label: id, tag: TAGS[id] })),
    roomC: 25,
    baths: { air: { T: 'room', tau: 150 }, ice: { T: 2, tau: 40 }, hot: { T: (s) => Number(s.opts.plate), tau: 55 }, ...(flame ? { flame: { T: (s, tube) => (tube && tube.content.volumeMl > 0.02 ? 100.4 : 340), tau: 9 } } : {}) },
    options: { plate: { default: String(defaultPlate), values: plates.map(String) } },
    pathCm: PATH_CM,
    shelfPitch,
    reagents: shelfReagents,
    ctx: { bottle: 1 },
    volume: (c, o) => (o ? o.totalMl : c.volumeMl),
    initial: () => emptyContent(),
    add: (content, reagent, mL, c) => (reagent.kind === 'sample' ? pourSample(content, compoundOfBottle(c.lab.bottle), c.units, c.tempC) : pour(content, REAGENTS[reagent.id], mL, c.tempC, c.units)),
    observe: (content, T) => observe(content, T),
    settle: (content, T, dt) => react(content, T, dt),
    row: (a) => rowFor(a),
    analyse: (log) => analyse(log),
  };

  /* ── What a test means ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

  /** Which test the doses in a tube make, if the unknown is in it: the one whose key reagent is there, and of those the one with most of its reagents (a test begun and not finished is still that test). */
  const detect = (doses) => {
    if (!(doses.sample > 0)) return null;
    const has = (id) => (doses[id] ?? 0) > 0;
    return tests.filter((t) => (t.key ?? t.uses).some(has)).sort((a, b) => b.uses.filter(has).length - a.uses.filter(has).length)[0] ?? null;
  };

  /** The reading of a tube for a test: positive or not, and what is wrong with the way it was run. */
  const evaluate = (test, t, c) => {
    const faults = [];
    const extras = Object.keys(t.doses ?? {}).filter((id) => t.doses[id] > 0 && id !== 'sample' && id !== 'water' && !test.uses.includes(id) && !(test.allow ?? []).includes(id));
    if (extras.length) faults.push(`${extras.map((id) => REAGENT[id].short).join(', ')} from another test is in this tube`);
    const raw = test.positive(t, c);
    const positive = raw === null ? null : Boolean(raw);                      // null: a result that is neither a clear positive nor a clear negative
    faults.push(...(test.faults ? test.faults(t, c, positive) : []).filter(Boolean));
    return { positive, faults };
  };

  /** The notebook line for the grease-spot test: a drop of the unknown on filter paper, read now. */
  const rowOfSpot = (spot, elapsed) => {
    const test = TEST.grease; const age = Math.max(0, elapsed - spot.at);
    const looks = spotLooks(spot);
    const v = evaluate(test, { spot, doses: {} }, { age, elapsed });
    const note = v.faults.length ? `inconclusive: ${v.faults.join('; ')}` : v.positive === null ? 'weak' : v.positive ? `positive: ${test.seeing}` : 'negative';
    return { tube: '—', kind: test.id, test: `${test.name}: a drop of the unknown on filter paper`, observation: `${looks.text} (${age < 120 ? `${Math.round(age)} s` : `${(age / 60).toFixed(1)} min`} after the drop)`, positive: v.positive, faults: v.faults, note };
  };

  /** What was done to a tube, in the words of a notebook. */
  const doneTo = (tube) => {
    const bits = Object.entries(tube.doses).filter(([, n]) => n > 0).map(([id, n]) => (id === 'sample' ? `${plural(n, 'drop')} of the unknown` : `${plural(n, REAGENT[id].unit ?? 'drop')} ${REAGENT[id].short}`));
    if (!bits.length) return tube.dry ? 'dry tube' : 'empty tube';
    if (tube.content.shaken > 0) bits.push(`shaken${tube.content.shaken > 1 ? ` ×${tube.content.shaken}` : ''}`);
    if (tube.content.maxT > 40) bits.push(`${tube.content.maxT > 130 ? 'heated' : 'warmed'} (up to ${Math.round(tube.content.maxT)} °C)`);
    else if (tube.bath === 'ice') bits.push('in ice');
    else if (tube.bath === 'flame') bits.push('in the flame');
    return bits.join(' + ');
  };

  const rowFor = ({ tube, ctx }) => {
    const age = Math.max(0, ctx.elapsed - tube.doseAt);
    const test = detect(tube.doses);
    const t = { content: tube.content, obs: tube.obs, doses: tube.doses, tempC: tube.tempC };
    const verdict = test ? evaluate(test, t, { age, elapsed: ctx.elapsed }) : null;
    const reading = verdict ? (verdict.positive === null ? `weak: ${test.weak ?? 'neither a clear positive nor a clear negative'}` : verdict.positive ? `positive: ${test.seeing}` : 'negative') : '';
    return {
      bottle: ctx.lab?.bottle ?? '—', tube: tube.id, kind: test?.id ?? (Object.values(tube.doses).some((n) => n > 0) ? 'other' : 'blank'),
      test: test ? `${test.name}: ${doneTo(tube)}` : doneTo(tube),
      observation: `${observationText(tube, ctx.elapsed)}${age > 1 ? ` (${age < 120 ? `${Math.round(age)} s` : `${(age / 60).toFixed(1)} min`} after the last addition)` : ''}`,
      positive: verdict ? verdict.positive : null, faults: verdict ? verdict.faults : [],
      note: verdict ? (verdict.faults.length ? `inconclusive: ${verdict.faults.join('; ')}` : reading) : '',
      doses: { ...tube.doses }, tempC: Math.round(tube.tempC), ageS: Math.round(age),
    };
  };

  /* ── The notebook and what it says ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

  const conclusive = (r) => r.positive !== null && r.positive !== undefined && !(r.faults?.length) && (TEST[r.kind] || r.kind === 'litmus');
  function analyse(log) {
    const byBottle = {};
    for (const r of log) {
      if (r.kind === 'conclusion') continue;
      const b = byBottle[r.bottle] ?? { rows: 0, ids: [], inconclusive: 0 };
      b.rows += 1;
      if (conclusive(r) && !b.ids.includes(r.kind)) b.ids = [...b.ids, r.kind];
      if (r.faults?.length) b.inconclusive += 1;
      byBottle[r.bottle] = b;
    }
    const counted = Object.fromEntries(Object.entries(byBottle).map(([k, b]) => [k, { rows: b.rows, ids: b.ids, tests: b.ids.length, inconclusive: b.inconclusive }]));
    return { rows: log.length, byBottle: counted };
  }

  /** Which classes can still be the answer, given the conclusive rows of this bottle: a class stays if one of its compounds gives every recorded reading. */
  const consistentClasses = (rows) => {
    const evidence = rows.filter(conclusive);
    return Object.keys(classes).filter((cl) => bottles.some((cid) => classOf[cid] === cl && evidence.every((r) => expect[cid]?.[r.kind] === r.positive)));
  };

  /** The tests whose result would separate at least some of the classes that are still open. */
  const separating = (open, rows) => {
    const done = new Set(rows.filter(conclusive).map((r) => r.kind));
    return tests.filter((t) => !done.has(t.id)).filter((t) => {
      const vals = new Set(open.flatMap((cl) => bottles.filter((cid) => classOf[cid] === cl).map((cid) => expect[cid]?.[t.id])));
      return vals.size > 1;
    });
  };

  /** A short list of tests that, run together, would tell all the open classes apart: a greedy cover of the pairs of classes (a class is split from another by a test only if every compound in it agrees). */
  const plan = (open, rows) => {
    const cand = separating(open, rows);
    const val = (cl, t) => new Set(bottles.filter((cid) => classOf[cid] === cl).map((cid) => expect[cid]?.[t.id]));
    const splits = (t, a, b) => { const va = val(a, t); const vb = val(b, t); return va.size === 1 && vb.size === 1 && [...va][0] !== [...vb][0]; };
    let pairs = open.flatMap((a, i) => open.slice(i + 1).map((b) => [a, b]));
    const out = [];
    while (pairs.length && out.length < 3) {
      let best = null; let bestN = 0;
      for (const t of cand) { const k = pairs.filter(([a, b]) => splits(t, a, b)).length; if (k > bestN) { best = t; bestN = k; } }
      if (!best) break;
      out.push(best); pairs = pairs.filter(([a, b]) => !splits(best, a, b));
    }
    return out.length ? out : cand.slice(0, 1);
  };

  function advice({ log, bottle, answer, result }) {
    const rows = log.filter((r) => r.bottle === bottle && r.kind !== 'conclusion' && r.kind !== 'appearance');
    const evidence = rows.filter(conclusive);
    const bad = rows.filter((r) => r.faults?.length);
    if (grading) {
      const out = grading.advice({ rows, evidence, answer, result, TEST, plural });
      if (bad.length) out.push(`${plural(bad.length, 'row')} ${bad.length === 1 ? 'was' : 'were'} flagged inconclusive in the notebook (${[...new Set(bad.flatMap((r) => r.faults))].slice(0, 2).join('; ')}).`);
      return out;
    }
    const open = consistentClasses(rows);
    const out = [];
    if (result.ok) {
      if (evidence.length < 3) out.push(`Only ${plural(evidence.length, 'conclusive test')} ${evidence.length === 1 ? 'stands' : 'stand'} behind this: a conclusion rests on several lines of evidence.`);
      else if (open.length > 1) out.push(`Your notebook alone could not yet tell ${open.map((c) => classes[c]).join(' from ')}; to separate them, run ${plan(open, rows).map((t) => t.name).join(', then ') || 'another test'}.`);
    } else if (!evidence.length) out.push('There are no conclusive tests recorded for this bottle yet: run a test, then press Record.');
    else if (answer && !open.includes(answer)) {
      const clash = evidence.find((r) => !bottles.some((cid) => classOf[cid] === answer && expect[cid]?.[r.kind] === r.positive));
      if (clash) out.push(`Your row for “${TEST[clash.kind]?.name ?? 'litmus'}” is ${clash.positive ? 'positive' : 'negative'}, and that is not what ${classes[answer]} gives. Look at it again.`);
    } else if (answer && open.includes(answer) && open.length > 1) {
      const sep = plan(open, rows);
      out.push(`Your notebook is consistent with ${open.map((c) => classes[c]).join(', ')}.${sep.length ? ` To tell them apart, run ${sep.map((x) => x.name).join(', then ')}.` : ''}`);
    }
    if (bad.length) out.push(`${plural(bad.length, 'row')} ${bad.length === 1 ? 'was' : 'were'} flagged inconclusive in the notebook (${[...new Set(bad.flatMap((r) => r.faults))].slice(0, 2).join('; ')}).`);
    return out;
  }

  /* ── The answer: one class, or a yes or no for each constituent ────────────────────────────────────────────────────────────────────────── */

  const PARTS = grading?.parts ?? null;
  const truthOf = (bottle) => new Set(grading?.truth[compoundIdOfBottle(bottle)] ?? []);
  /** Whether an answer is complete, whether it is right, and what it says in words. */
  const check = (bottle, answer) => {
    if (!PARTS) return { complete: Boolean(answer), ok: answer === classOfBottle(bottle), text: classes[answer] ?? '' };
    const complete = PARTS.every((p) => answer?.[p.id] === 'yes' || answer?.[p.id] === 'no');
    const t = truthOf(bottle);
    return { complete, ok: complete && PARTS.every((p) => (answer[p.id] === 'yes') === t.has(p.id)), text: answerText(answer) };
  };
  const answerText = (answer) => {
    if (!PARTS) return classes[answer] ?? '?';
    const yes = PARTS.filter((p) => answer?.[p.id] === 'yes').map((p) => p.label);
    const unset = PARTS.filter((p) => !answer?.[p.id]).length;
    return `${yes.length ? yes.join(', ') : 'none of the constituents'}${unset ? ` (${unset} not answered)` : ''}`;
  };
  /** What a bottle holds, in words: the class, or its constituents. */
  const classText = (cid) => (PARTS ? `contains ${PARTS.filter((p) => grading.truth[cid]?.includes(p.id)).map((p) => p.label).join(', ') || 'none of the constituents'}` : classes[classOf[cid]]);

  /* ── The standard tests, run on a compound by the same solver ────────────────────────────────────────────────────────────────────────────── */

  /** Run a test's standard procedure on a compound: what is seen, and what the notebook would read. Each step acts on the run's state { c, T, doses, lines, waited, elapsed }. */
  const STEP = {
    sample: (r, a) => { r.c = pourSample(r.c, r.comp, a, r.T); r.doses.sample = (r.doses.sample ?? 0) + a; r.lines.push(`${plural(a, 'drop')} of the unknown`); r.waited = 0; },
    pour: (r, a, b) => { const g = REAGENTS[a]; r.c = pour(r.c, g, g.unit === 'pinch' ? 0 : b * DROP_ML, r.T, b); r.doses[a] = (r.doses[a] ?? 0) + b; r.lines.push(`${plural(b, g.unit ?? 'drop')} ${g.formula}`); r.waited = 0; },
    clear: (r, a) => {
      let k = 0;
      while (k < 80 && observe(r.c, r.T).allSolids.some((s) => s.id === 'Ag2O' && s.mg > 0.05)) { r.c = pour(r.c, REAGENTS[a], DROP_ML, r.T); r.doses[a] = (r.doses[a] ?? 0) + 1; k += 1; }
      r.lines.push(`${plural(k, 'drop')} ${REAGENTS[a].short}, until the brown precipitate just dissolves`); r.waited = 0;
    },
    shake: (r) => { r.c = shakeContent(r.c); r.lines.push('shake the tube'); },
    T: (r, a) => { r.T = a; r.lines.push(a < 10 ? `in an ice bath (${a} °C)` : `in a water bath at ${a} °C`); },
    flame: (r, a) => {
      for (let t = 0; t < a; t += 1) { r.T += ((r.c.volumeMl > 0.02 ? 100.4 : 340) - r.T) * (1 - Math.exp(-1 / 9)); r.c = react(r.c, r.T, 1); }
      r.elapsed += a; r.waited += a; r.lines.push(`heat in the flame for ${a} s`);
    },
    spot: (r) => { r.spot = makeSpot(r.comp, 1, 0); r.lines.push('a drop of the unknown on filter paper'); r.waited = 0; },
    dry: (r, a) => { r.spot = dryStep(r.spot, a, 25); r.elapsed += a; r.waited += a; r.lines.push(`let the paper dry ${Math.round(a / 60)} min`); },
    wait: (r, a) => { r.c = advance(r.c, r.T, a); r.elapsed += a; r.waited += a; r.lines.push(`stand ${a < 120 ? `${a} s` : `${Math.round(a / 60)} min`}`); },
  };

  function runStandard(compoundId, test) {
    const r = { comp: COMPOUNDS[compoundId], c: emptyContent(), T: 25, doses: {}, lines: [], waited: 0, elapsed: 0 };
    for (const [kind, a, b] of test.standard) STEP[kind](r, a, b);
    const obs = observe(r.c, r.T);
    const verdict = evaluate(test, { content: r.c, obs, doses: r.doses, tempC: r.T, spot: r.spot }, { age: r.waited, elapsed: r.elapsed });
    /* The gas that came off during the procedure is part of what was seen, even when it has gone by the end of it */
    const base = r.spot ? spotLooks(r.spot).text : observationText({ obs, gasAt: 0 });
    const gave = Object.entries(r.c.gasTotal ?? {}).filter(([k, v]) => v > 0.003 && GAS_WORDS[k] && !base.includes(GAS_WORDS[k])).map(([k]) => GAS_WORDS[k]);
    const text = gave.length ? `${base}; it gave off ${gave.join(' and ')}` : base;
    return { test, lines: r.lines, obs, text, positive: verdict.positive, faults: verdict.faults, procedure: r.lines.join(', then ') };
  }

  const modelEvidence = (compoundId) => tests.map((t) => runStandard(compoundId, t));

  /** The compound's own character, as a student gets it from the bottle: colour and form, then the smell above a tube of it. */
  const appearanceOf = (compoundId) => COMPOUNDS[compoundId].look;
  const smellOfCompound = (compoundId, T = 25) => smellOf(pourSample(emptyContent(), COMPOUNDS[compoundId], 10, T), T);

  const statusOf = (s) => {
    const t = activeOf(s);
    const o = t.obs;
    if (t.content.spilledMl > 0) return { key: 'spilled', tone: 'warn', title: `Tube ${t.id} was overfilled`, detail: `${t.content.spilledMl.toFixed(1)} mL ran over the rim, taking its share of everything with it. Take a fresh tube.` };
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
    if (Math.abs(t.tempC - bathTemp(s, t.bath, t)) > 1.5) return { key: 'changing', tone: 'info', title: `Tube ${t.id}: ${t.tempC.toFixed(0)} °C and still changing`, detail: 'A tube takes about a minute to come to the bath. Several of these tests need the heat; some, kept warm, spoil.' };
    if (!Object.values(t.doses).some((n) => n > 0)) return { key: 'rest', tone: 'info', title: `Tube ${t.id}: empty`, detail: `Choose a reagent and a number of drops. The unknown is on the shelf as well — a few drops of it go into the tube like any other reagent. A drop is 0.05 mL.` };
    const age = Math.max(0, s.elapsed - t.doseAt);
    const when = age < 2 ? 'just now' : age < 120 ? `${Math.round(age)} s after the last addition` : `${(age / 60).toFixed(1)} min after the last addition`;
    return { key: 'seen', tone: 'ok', title: `Tube ${t.id}: ${describeTube(o)}`, detail: `${doneTo(t)}; ${when}. Some tests need a few minutes — look again before you write it down.` };
  };

  return {
    BOTTLES: N, ORDER, bottles, compoundIdOfBottle, compoundOfBottle, classOfBottle, CLASSES: classes, classOf, expect, TESTS: tests, TEST, REAGENT, CFG, shelf, bathTemp, doneTo, statusOf, detect, evaluate,
    PARTS, truthOf, check, answerText, classText, rowOfSpot, hasPaper: paper, hasFlame: flame, spotLooks, makeSpot, dryStep, airOver,
    runStandard, modelEvidence, appearanceOf, smellOfCompound, analyse, advice, consistentClasses, separating, plan, conclusive, plates,
  };
}
