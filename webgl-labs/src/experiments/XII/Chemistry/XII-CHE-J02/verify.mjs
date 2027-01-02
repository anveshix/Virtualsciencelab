/**
 * verify.mjs — XII-CHE-J02, KMnO₄ against standard Mohr's salt.
 *
 * Fe²⁺ is not oxalate: it reacts at once, in the cold, and its product is yellow. What is checked here is the practical a student does
 * through the store — acidify, clear the tip, read the rim, run it in swirling, call a tinge on a yellow flask that lasts half a
 * minute — against arithmetic that does not use it (N₁V₁ = 5 M V, the bottle's real 0.02043 M), and what the acid and the hot plate
 * cost: HCl lets permanganate oxidise chloride as well; no acid leaves brown MnO₂; warming a Fe²⁺ flask is the wrong thing to do.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as P from '../../../../shared/permanganate/permanganate.js';
import { makeRobot } from '../../../../shared/permanganate/robot.mjs';
import { createPermanganate } from '../../../../shared/permanganate/createPermanganate.js';
import { CFG, KMNO4_M, useKmno4Mohr as S, ENGINE as E } from './engine/kmno4Mohr.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const R = makeRobot(S, E); const get = R.get;
const fresh = () => { get().reset(); get().setTimeScale(4); get().clearRows(); get().setHeater('off'); };
const rows = () => get().log.filter((r) => r.kind === 'trial');
const trial = (opts = {}, runOpts = {}, finishOpts = {}) => { R.prepare({ heat: false, ...opts }); const log = R.run(runOpts); const row = R.finish(finishOpts); return { row, log }; };
const yellow = (c) => c.srgb[2] < c.srgb[0] - 0.08 && c.srgb[2] < c.srgb[1] - 0.08;

/* ── 1 · Three good titrations, cold ───────────────────────────────────────────── */
fresh();
assert.equal(E.statusOf(get()).key, 'ready', 'the bench starts ready');
near(E.veqIdeal(get()), 0.1 * 20 / (5 * KMNO4_M), 0.05, 'for 20 mL of 0.1 N Mohr’s salt the permanganate needs N₁V₁/(5 M) = 19.6 mL');
const good = [];
for (let i = 0; i < 3; i += 1) { const t = trial(); good.push(t); assert.ok(!t.row.note, `trial ${i + 1} is clean: ${t.row.note}`); near(t.row.used, E.veqIdeal(get()), 0.12, `trial ${i + 1} against its flask's ideal`); }
const used = rows().map((r) => r.used);
assert.ok(Math.max(...used) - Math.min(...used) <= 0.2 + 1e-9, `${used.join(', ')} are concordant`);
near(get().analysis.N, 5 * KMNO4_M, 0.004 * 5 * KMNO4_M * 2, 'the normality from the mean titre');
near(get().analysis.M, KMNO4_M, 0.0004, 'the molarity');
get().reveal(); near(get().analysis.actual.N, 5 * KMNO4_M, 1e-12, 'the bottle holds 0.10215 N'); assert.ok(Math.abs(get().analysis.actual.errPct) < 0.8, `${get().analysis.actual.errPct.toFixed(2)} % from the truth`);
ok.push(`three cold titrations: ${used.map((u) => u.toFixed(2)).join(', ')} mL (ideal ${E.veqIdeal(get()).toFixed(2)}) → N = ${get().analysis.N.toFixed(4)} against the bottle’s ${(5 * KMNO4_M).toFixed(4)} (${get().analysis.actual.errPct.toFixed(2)} %), M = ${get().analysis.M.toFixed(5)}`);

/* ── 2 · What a student sees: instant fading, a yellow flask, a tinge ───────────────────────── */
fresh(); R.prepare({ heat: false });
const clear = get().world.colour; assert.ok(!yellow(clear) && clear.dE === 0, `the Fe²⁺ flask is not yellow (${clear.hex})`);
get().addDrop(); get().swirl(); R.settle(1); const first = R.fade(60);
assert.ok(first <= 3, `a drop fades in ${first} s`);
get().setStirrer('on'); get().addMl(10); R.settle(8); const mid = get().world.colour;
assert.ok(R.fade(30) <= 8 && yellow(get().world.colour), `half way the flask is yellow (${get().world.colour.hex}), the Fe³⁺`);
assert.equal(E.statusOf(get()).key, 'titrating', 'the bench says titrating');
get().addMl(E.veqIdeal(get()) - get().liquid - 0.5); R.settle(20);
for (let i = 0; i < 20 && !R.seen(); i += 1) { get().addDrop(); R.settle(2); }
R.settle(31); const end = get().world;
assert.ok(R.seen() && end.dE < 40 && yellow({ srgb: end.colour.bare.srgb }), `at the end a tinge (ΔE ${end.dE.toFixed(0)}) on a yellow flask (${end.colour.bare.hex})`);
assert.equal(E.statusOf(get()).key, 'held', 'held for 30 s the bench says so');
ok.push(`Fe²⁺ takes a drop at once (${first} s), the flask goes yellow (${mid.hex} → ${end.colour.bare.hex}) and at ${get().liquid.toFixed(2)} mL a tinge (ΔE ${end.dE.toFixed(0)}) stays: the bench says it has held`);

/* ── 3 · Hydrochloric acid ───────────────────────────────────────────────────────── */
fresh(); const sulph = trial({ acid: 'h2so4' }); const hcl = trial({ acid: 'hcl' });
const extra = (hcl.row.used / sulph.row.used - 1) * 100;
assert.ok(extra > 3.5 && extra < 9 && /chloride was oxidised/.test(hcl.row.note), `HCl: ${extra.toFixed(1)} % more — ${hcl.row.note}`);
ok.push(`HCl for H₂SO₄: ${hcl.row.used.toFixed(2)} mL against ${sulph.row.used.toFixed(2)} (+${extra.toFixed(1)} %), and the notebook says “${hcl.row.note}”`);

/* ── 4 · Warming a flask that needs no warming ───────────────────────────────────────── */
fresh(); const cool = trial(); const warmed = trial({ heat: true, band: [58, 62] });
assert.ok(/warmed/.test(warmed.row.note), `warmed: ${warmed.row.note}`);
assert.ok(warmed.row.used <= cool.row.used + 1e-9, 'and Fe²⁺ lost to the air can only make the titre smaller');
ok.push(`warming: ${warmed.row.used.toFixed(2)} mL against ${cool.row.used.toFixed(2)} cold, “${warmed.row.note}”`);

/* ── 5 · No acid, and too little ──────────────────────────────────────────────────────── */
fresh(); const none = trial({ acid: 'none' }, { lumpTo: 1.5 * 19.6, maxDrops: 900 });
assert.ok(/MnO₂/.test(none.row.note) && none.row.used > 1.4 * 19.6, `no acid: ${none.row.used.toFixed(2)} mL — ${none.row.note}`);
get().setAcid('none'); R.prepare({ heat: false }); get().addMl(2); get().setStirrer('on'); R.settle(20); assert.equal(E.statusOf(get()).key, 'brown', 'the bench calls the brown cloud');
fresh(); const few = trial({ acidMl: 2 }, { lumpTo: 1.1 * 19.6, maxDrops: 300 });
assert.ok(few.row.used > 1.05 * 19.6, `2 mL of acid: ${few.row.used.toFixed(2)} mL — ${few.row.note}`);
ok.push(`too little acid: none gives ${none.row.used.toFixed(2)} mL (ideal 19.6) and a brown flask the bench calls; 2 mL gives ${few.row.used.toFixed(2)} mL (“${few.row.note.split(';')[0]}”)`);

/* ── 6 · Past the end point ───────────────────────────────────────────────────────────── */
fresh(); const over = (() => { R.prepare({ heat: false }); R.run({ lumpTo: E.veqIdeal(get()) + 1.4 }); return R.finish(); })();
assert.ok(/overshot by/.test(over.note), `past the end point: ${over.note}`);
fresh(); R.prepare({ heat: false }); get().addMl(1); assert.equal(E.statusOf(get()).key, 'swirl', 'a fallen mL that has not been swirled in');
ok.push(`overshooting: “${over.note}”; an unswirled mL is called by the bench`);

/* ── 7 · Determinism ───────────────────────────────────────────────────────────────────── */
const session = () => {
  const bench = createPermanganate(CFG); const r = makeRobot(bench.useStore, bench.engine); const st = () => bench.useStore.getState();
  st().setTimeScale(4); r.prepare({ heat: false }); r.run(); r.finish(); r.prepare({ heat: false }); r.run(); r.finish();
  return JSON.stringify(st().log.map(({ id, ...row }) => row));
};
assert.equal(session(), session(), 'the same actions give the same notebook');
ok.push('two benches given the same actions write the same notebook, to the last digit');

console.log(`\n${CFG.code} VERIFIED\n`);
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
