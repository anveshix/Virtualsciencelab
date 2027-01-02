/**
 * verify.mjs — XII-CHE-J01, KMnO₄ against standard oxalic acid.
 *
 * The chemistry and the heat are the kit's (shared/permanganate/verify.mjs). What is checked here is the practical a student
 * does through the store — warm, clear the tip, read the rim, titrate, call a pink that lasts half a minute — against
 * arithmetic that does not use it: the equivalence volume N₁V₁ = 5 M V, the bottle's real 0.01958 M, and what each wrong
 * thing a student can do costs and writes beside the row.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as P from '../../../../shared/permanganate/permanganate.js';
import { makeRobot } from '../../../../shared/permanganate/robot.mjs';
import { createPermanganate } from '../../../../shared/permanganate/createPermanganate.js';
import { CFG, KMNO4_M, useKmno4Oxalic as S, ENGINE as E } from './engine/kmno4Oxalic.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const R = makeRobot(S, E); const get = R.get;
const fresh = () => { get().reset(); get().setTimeScale(4); get().clearRows(); get().setHeater('off'); };
const rows = () => get().log.filter((r) => r.kind === 'trial');
const trial = (opts = {}, runOpts = {}, finishOpts = {}) => { R.prepare(opts); const log = R.run(runOpts); const row = R.finish(finishOpts); return { row, log }; };

/* ── 1 · The bench before anything is done ──────────────────────────────────────── */
fresh();
assert.equal(E.statusOf(get()).key, 'ready', 'the bench starts ready to titrate');
assert.ok(get().r0 > 0 && get().r0 < 1, `a new fill starts at ${get().r0.toFixed(2)} mL, not 0.00`);
assert.ok(get().bubble > 0.05, `and the first fill has ${get().bubble.toFixed(2)} mL of air in the tip`);
near(E.veqIdeal(get()), (0.1 * (20 + (get().chem.redE0 / 0.1 - 20))) / (5 * KMNO4_M), 1e-9, 'the equivalence volume is N₁V₁/(5 M) for what the pipette really delivered');
near(E.veqIdeal(get()), 20.43, 0.1, 'for 20 mL of 0.1 N oxalic acid it is 20.4 mL');
assert.ok(Math.abs(get().chem.redE0 / 0.1 - 20) < 0.031 && get().chem.redE0 !== 2, 'a pipette delivers 20 mL to within 0.03, and not exactly');
ok.push(`bench starts ready, initial reading ${get().r0.toFixed(2)} mL and ${get().bubble.toFixed(2)} mL of air in the tip; for 20 mL of 0.1 N oxalic acid 5·${KMNO4_M} M needs ${E.veqIdeal(get()).toFixed(2)} mL (the pipette delivered ${(get().chem.redE0 / 0.1).toFixed(3)} mL)`);

/* ── 2 · Three good titrations ──────────────────────────────────────────────────── */
fresh();
const good = [];
for (let i = 0; i < 3; i += 1) { const t = trial(); good.push(t); assert.ok(!t.row.note, `trial ${i + 1} is clean: ${t.row.note}`); near(t.row.used, E.veqIdeal(get()), 0.12, `trial ${i + 1} titre against the flask's ideal`); }
const used = rows().map((r) => r.used); const spread = Math.max(...used) - Math.min(...used);
assert.ok(spread <= 0.2 + 1e-9, `three titres ${used.join(', ')} are concordant`);
assert.equal(get().analysis.good, 3, 'and the notebook sees three concordant titres');
near(get().analysis.N, 5 * KMNO4_M, 0.003 * 5 * KMNO4_M * 2, 'the normality of the permanganate from the mean titre');
near(get().analysis.M, KMNO4_M, 0.0004, 'and its molarity');
ok.push(`three hot titrations (flask at 62–68 °C, tip cleared, upper rim read): ${used.map((u) => u.toFixed(2)).join(', ')} mL — concordant; mean ${get().analysis.meanTitre.toFixed(2)} mL → N = ${get().analysis.N.toFixed(4)} (bottle: ${(5 * KMNO4_M).toFixed(4)}), M = ${get().analysis.M.toFixed(5)}`);

/* ── 3 · The bottle stays shut until it has been earned ─────────────────────────────── */
fresh(); get().reveal();
assert.equal(get().revealed, false, 'nothing opens with an empty notebook');
assert.equal(E.statusOf(get()).key, 'need-rows', 'and the bench says why');
trial(); trial(); get().reveal(); assert.equal(get().revealed, false, 'two titrations are not enough');
trial(); assert.equal(get().analysis.actual, null, 'the true normality is not in the analysis'); get().reveal();
assert.equal(get().revealed, true, 'three, two of them concordant, open it');
near(get().analysis.actual.N, 5 * KMNO4_M, 1e-12, 'the bottle holds what it holds'); assert.ok(Math.abs(get().analysis.actual.errPct) < 0.7, `the student's N is ${get().analysis.actual.errPct.toFixed(2)} % from it`);
ok.push(`the bottle opens only after three titrations with two concordant (${get().analysis.actual.N.toFixed(4)} N against the student's ${get().analysis.N.toFixed(4)}, ${get().analysis.actual.errPct.toFixed(2)} %)`);

/* ── 4 · The first drop and the seventh ───────────────────────────────────────────────── */
fresh(); R.prepare();
get().addDrop(); get().swirl(); R.settle(2); const first = R.fade(900);
for (let i = 0; i < 6; i += 1) { get().addMl(1); get().swirl(); R.settle(2); R.fade(900); }
get().addMl(1); get().swirl(); R.settle(2); const later = R.fade(900);
assert.ok(first > 10 && first < 90, `the first drop at 65 °C takes ${first} s to fade`);
assert.ok(later < first / 2 + 5 || later < 10, `after 6 mL a whole mL fades in ${later} s: Mn²⁺ is the catalyst`);
ok.push(`autocatalysis through the bench: the first drop takes ${first} s to fade at 65 °C, the seventh mL ${later} s`);

/* ── 5 · A flask that was never warmed ─────────────────────────────────────────────────── */
fresh();
const cold = trial({ heat: false }, { patience: 35 });
assert.ok(/stopped|almost no permanganate/.test(cold.row.note) && /started at 25 °C/.test(cold.row.note), `cold: ${cold.row.note}`);
assert.ok(cold.row.used < 0.5 * E.veqIdeal(get()), `the pink held for 35 s after ${cold.row.used.toFixed(2)} mL — a long way short of ${E.veqIdeal(get()).toFixed(2)}`);
ok.push(`a cold flask: the tinge of the first mL holds 35 s, the student calls it at ${cold.row.used.toFixed(2)} mL (should be ${E.veqIdeal(get()).toFixed(2)}) — and the notebook says “${cold.row.note}”`);

/* ── 6 · A flask that was too hot ──────────────────────────────────────────────────────── */
fresh(); const normal = trial();
const hot = trial({ band: [92, 98] });
assert.ok(/decomposed/.test(hot.row.note), `hot: ${hot.row.note}`);
assert.ok(hot.row.used < 0.99 * normal.row.used, `at 95 °C the titre is ${hot.row.used.toFixed(2)} against ${normal.row.used.toFixed(2)}`);
const stat = (() => { fresh(); R.prepare({ heat: false }); get().setHeater('on'); while (get().tempC < 78) R.settle(1); get().addDrop(); get().swirl(); R.settle(1); return E.statusOf(get()).key; })();
assert.equal(stat, 'hot', 'and the bench warns at 78 °C');
ok.push(`too hot: at 92–98 °C the titre falls to ${hot.row.used.toFixed(2)} mL from ${normal.row.used.toFixed(2)} and the notebook says “${hot.row.note.split(';').find((n) => /decomposed/.test(n)).trim()}”; the bench warns at 78 °C`);

/* ── 7 · Too little acid, none, the wrong acid ───────────────────────────────────────────── */
fresh();
const none = trial({ acid: 'none' }, { lumpTo: 1.45 * 20.43, maxDrops: 700 });
assert.ok(/MnO₂/.test(none.row.note) && none.row.used > 1.3 * 20.43, `no acid: ${none.row.used.toFixed(2)} mL — ${none.row.note}`);
fresh(); const hno3 = trial({ acid: 'hno3' }); const sulphuric = trial({ acid: 'h2so4' });
assert.ok(/nitric acid oxidised/.test(hno3.row.note) && hno3.row.used < sulphuric.row.used - 0.2, `HNO₃: ${hno3.row.used.toFixed(2)} against ${sulphuric.row.used.toFixed(2)}`);
fresh(); const hcl = trial({ acid: 'hcl' }); const sulph2 = trial({ acid: 'h2so4' });
assert.ok(hcl.row.used > sulph2.row.used + 0.2, `HCl: ${hcl.row.used.toFixed(2)} against ${sulph2.row.used.toFixed(2)}`);
ok.push(`the acid: none gives ${none.row.used.toFixed(2)} mL (ideal 20.4) and a brown flask; HNO₃ ${hno3.row.used.toFixed(2)} against ${sulphuric.row.used.toFixed(2)} for H₂SO₄ (“${hno3.row.note.split(';')[0]}”); HCl ${hcl.row.used.toFixed(2)} against ${sulph2.row.used.toFixed(2)}`);

/* ── 8 · The burette ──────────────────────────────────────────────────────────────────────── */
fresh();
const air = trial({ clear: false });
assert.ok(/air in the tip/.test(air.row.note), `an uncleared tip: ${air.row.note}`);
near(air.row.used - air.row.liquid, 0.13, 0.1, 'the reading moved by more than the liquid that left');
fresh(); const eyes = (() => { R.prepare({ eye: 'above' }); R.run(); return R.finish({ eye: 'below' }); })();
assert.ok(/readings are too far apart/.test(eyes.note), `eye above, then below: ${eyes.note}`);
fresh(); const rim = (() => { R.prepare(); R.run(); return R.finish({ offset: P.RIM_ML }); })();
assert.ok(/readings are too far apart/.test(rim.note) && rim.used > rim.liquid + 0.05, `the rim at the start and the bottom of the meniscus at the end: ${rim.note}`);
fresh(); R.prepare({ eye: 'above' }); R.run(); const same = R.finish();
assert.ok(!/readings/.test(same.note) && Math.abs(same.used - same.liquid) < 0.1, 'the same wrong eye at both ends cancels');
ok.push(`reading the burette: an uncleared tip adds ${(air.row.used - air.row.liquid).toFixed(2)} mL of air to the titre (“air in the tip”); eye above then below, or the rim then the bottom of the meniscus, is flagged; the same eye at both ends is not`);

/* ── 9 · Stopping short and overshooting ───────────────────────────────────────────────────── */
fresh(); R.prepare(); get().setStirrer('on'); get().addMl(8); R.settle(200);
const early = R.finish(); assert.ok(/stopped \d+ % short/.test(early.note), `8 mL of 20: ${early.note}`);
fresh(); const over = (() => { R.prepare(); R.run({ lumpTo: E.veqIdeal(get()) + 1.4 }); return R.finish(); })();
assert.ok(/overshot by/.test(over.note), `past the end point: ${over.note}`);
assert.equal(E.statusOf(get()).key, 'noted', 'the bench confirms the row');
fresh(); R.prepare(); get().setStirrer('on'); get().addMl(25); R.settle(200); assert.equal(E.statusOf(get()).key, 'deep', 'a deep magenta is called past the end point');
ok.push(`calling it early or late: 8 mL of 20 is “${early.note.split(' — ')[0]}”, a titre 1.4 mL long is “${over.note.split(';').find((n) => /overshot/.test(n)).trim()}”; 25 mL in is a deep magenta`);

/* ── 10 · Rules of the bench ───────────────────────────────────────────────────────────────── */
fresh(); get().setAnalyteMl(25); get().setStandardN(0.2);
assert.ok(get().standardN <= 0.17 + 1e-9, `25 mL cannot be 0.2 N: the burette would be empty (${get().standardN} N)`);
get().setAnalyteMl(10); get().setStandardN(0.2); near(get().standardN, 0.2, 1e-12, 'but 10 mL of 0.2 N needs only 20 mL');
R.prepare({ heat: false, note: false }); get().addMl(1); get().setStandardN(0.05); near(get().standardN, 0.2, 1e-12, 'the standard is fixed once titrating');
get().refill(); assert.equal(E.statusOf(get()).key, 'refill-no', 'a refill in the middle of a titration is refused');
get().noteInitial(); assert.equal(E.statusOf(get()).key, 'init-late', 'and so is an initial reading after the first drop');
fresh(); get().noteFinal(); assert.equal(E.statusOf(get()).key, 'need-initial', 'a final reading with no initial one');
get().setEntry(0.2); get().noteInitial(); get().noteFinal(); assert.equal(E.statusOf(get()).key, 'need-drops', 'and one with nothing run in');
fresh(); R.prepare({ heat: false }); get().addMl(1); assert.equal(E.statusOf(get()).key, 'swirl', 'a fallen mL that has not been swirled in');
ok.push('the bench: 25 mL of 0.2 N needs more than 50 mL, so it is refused; the standard is fixed once the first drop is out; no refill mid-titration; no initial reading after the first drop; no final reading without an initial one or without titrant');

/* ── 11 · The same hands give the same notebook ────────────────────────────────────────────── */
const session = () => {
  const bench = createPermanganate(CFG); const r = makeRobot(bench.useStore, bench.engine); const st = () => bench.useStore.getState();
  st().setTimeScale(4); r.prepare(); r.run(); r.finish(); r.prepare(); r.run(); r.finish();
  return JSON.stringify(st().log.map(({ id, ...row }) => row));
};
assert.equal(session(), session(), 'the same actions give the same notebook');
ok.push('two benches given the same actions write the same notebook, to the last digit');

console.log(`\n${CFG.code} VERIFIED\n`);
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
