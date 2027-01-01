/** shared/synthesis — the chemistry of the four preparations. */
import { verifier } from '../station/verifyKit.mjs';
import { RECIPES, molesOf, solubility } from './recipes.js';
import { filterAndWash, meltingRange, pour, recrystallise } from './physics.js';
import { createSynthesis } from './createSynthesis.js';

const v = verifier('shared/synthesis');
/** React at a fixed bath for `min`, adding each reagent over `dur` minutes. */
const react = (r, { min = 30, T = 25, dur = [], starts = [], amounts = {} } = {}) => {
  const s = Object.fromEntries(r.amounts.map((a) => [a.field, amounts[a.field] ?? a.def]));
  const n = molesOf(r, s); const y = r.charge(n); let temp = T; let peak = T; const dt = 1 / 30;
  for (let t = 0; t < min; t += dt) {
    r.adds.forEach((a, i) => {
      const from = starts[i] ?? 0; const d = dur[i] ?? a.slow;
      if (t >= from && t < from + d) for (const [k, f] of Object.entries(a.feeds)) y[k] += (n[f] * dt) / d;
    });
    const rise = r.react(y, temp, dt, n); temp = T + (temp - T) * Math.exp(-dt / 2) + rise; peak = Math.max(peak, temp);
  }
  return { y, n, peak, yieldOf: r.crude(y).product / r.product.M / r.theoretical(n) };
};
v.close(solubility(RECIPES.acetanilide.water, 25), 0.56, 1e-9, 'acetanilide in cold water');
for (const [id, r] of Object.entries(RECIPES)) {
  const opts = id === 'nitro' ? { T: 5, min: 45 } : id === 'yellow' ? { T: 2, min: 12, starts: [0, 8] } : { min: 30 };
  const run = react(r, opts);
  if (id === 'yellow') { run.y.Daab && (run.y.Dye += run.y.Daab * 0.97, run.y.Daab *= 0.03); run.yieldOf = r.crude(run.y).product / r.product.M / r.theoretical(run.n); }
  v.check(run.yieldOf > 0.8, `${r.label}: a careful run converts most of the limiting reagent (${(100 * run.yieldOf).toFixed(0)} %)`);
}
const hot = react(RECIPES.nitro, { T: 25, min: 45, dur: [0.1] }); const cold = react(RECIPES.nitro, { T: 2, min: 45 });
v.check(hot.peak > 40 && cold.peak < 15, `all at once on the bench overheats (${hot.peak.toFixed(0)} °C); dropwise in ice stays cold (${cold.peak.toFixed(0)} °C)`);
v.check(hot.y.O / (hot.y.P + hot.y.O) > 2 * (cold.y.O / (cold.y.P + cold.y.O)), 'warm nitration makes far more of the ortho isomer');
const dz = (T) => react(RECIPES.yellow, { T, min: 20, starts: [0, 14] }).y.Ph;
v.check(dz(40) > 5 * dz(2), 'a warm diazonium salt falls apart to phenol');
const short = react(RECIPES.dibenzal, { min: 6 }); const long = react(RECIPES.dibenzal, { min: 40 });
v.check(short.y.Mono > 2 * long.y.Mono, 'stopped early, the mono-condensed product remains');
const a = RECIPES.acetanilide; const solid = filterAndWash(a, pour(a, react(a).y), 20);
const first = recrystallise(a, solid, 150, 'slow');
v.check(meltingRange(a, first.solid).impurity < meltingRange(a, solid).impurity && first.solid.product < solid.product, 'recrystallising buys purity with yield');
v.check(recrystallise(a, solid, 40, 'slow').undissolved && recrystallise(a, solid, 250, 'slow').solid.product < first.solid.product, 'too little water leaves some behind; too much keeps it dissolved');
v.check(recrystallise(a, solid, 150, 'ice').solid.byproduct + recrystallise(a, solid, 150, 'ice').solid.start >= first.solid.byproduct + first.solid.start, 'crash cooling traps more');
const wet = meltingRange(a, { ...solid, moisture: solid.product }); const dried = meltingRange(a, { ...solid, moisture: 0 });
v.check(wet.onset < dried.onset - 5, 'a damp solid melts low');
v.check(createSynthesis({ code: 'XII-CHE-G01', id: 'acetanilide', seed: 1 }).useStore.getState().y.An > 0.05, 'the store charges the flask');
v.done();
