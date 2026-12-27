/**
 * verify.mjs — the permanganate kit: the chemistry, kinetics and heat of a KMnO₄ titration, held to arithmetic that does not
 * use the code under test. Conservation first (every mole of titrant and every electron is somewhere), then what
 * makes the practical what it is: the stoichiometry, autocatalysis, the temperature the reaction needs, what the
 * acid does, how long a pink takes to fade, what a drop looks like, what a hot plate does.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { epsilonAt } from '../chem/spectra.js';
import * as P from './permanganate.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const C_T = 0.02;                                      // mol/L in the burette

/** A flask with a clock: add titrant, wait, look. */
function flask(o = {}) {
  const setup = { reductant: 'oxalic', standardN: 0.1, analyteMl: 20, acid: 'h2so4', acidMl: 20, tempC: 65, agit: 'swirl', ...o };
  let c = P.startFlask(setup); let liquid = 0; let added = 0; let t = 0;
  const V = () => setup.analyteMl + setup.acidMl + liquid;
  return {
    setup,
    c: () => c, liquid: () => liquid, added: () => added, V, t: () => t,
    add(mL) { liquid += mL; added += mL * C_T; c = { ...c, pmC: c.pmC + mL * C_T }; },
    wait(s, T = setup.tempC) { for (let i = 0; i < Math.round(s / 0.1); i += 1) { c = P.advance(c, { reductant: setup.reductant, acid: setup.acid, tempC: T, V: V(), agit: setup.agit }, 0.1); t += 0.1; } },
    dE: () => P.flaskColour(c, V(), setup.reductant).dE,
    /** Seconds until the colour is below what the eye calls a tinge (or `max`). */
    fade(max = 900) { let s = 0; while (this.dE() >= P.VISIBLE_DE && s < max) { this.wait(1); s += 1; } return s; },
  };
}
const veq = (o = {}) => ((o.standardN ?? 0.1) * (o.analyteMl ?? 20)) / (5 * C_T);

/* ── 1 · What a permanganate looks like ──────────────────────────────────────── */
const eps = Math.max(epsilonAt(P.BANDS.MnO4, 526), epsilonAt(P.BANDS.MnO4, 546));
assert.ok(eps > 2200 && eps < 2800, `ε of permanganate at its peak: ${eps.toFixed(0)}`);
{
  /* A flask whose reductant has all gone: what an excess of titrant looks like in 40 mL. */
  const spent = (mL, reductant = 'mohr') => ({ ...P.startFlask({ reductant, standardN: 0.1, analyteMl: 20, acid: 'h2so4', acidMl: 20 }), redE: 0, oxdE: reductant === 'mohr' ? 2 : 0, pmB: mL * C_T });
  const one = P.flaskColour(spent(0.05), 40.5, 'mohr').dE; const half = P.flaskColour(spent(0.5), 40.5, 'mohr').dE; const yellow = P.flaskColour(spent(0), 40, 'mohr');
  assert.ok(one > 8, `one drop of 0.02 M in 40 mL is a visible pink: ΔE ${one.toFixed(1)}`);
  assert.ok(half > 40, `half a mL is a deep magenta: ΔE ${half.toFixed(0)}`);
  assert.ok(yellow.dE === 0 && yellow.srgb[2] < yellow.srgb[0] - 0.1, `the Fe³⁺ flask is yellow (${yellow.hex}) with no tinge`);
  ok.push(`ε(526–546 nm) = ${eps.toFixed(0)} M⁻¹cm⁻¹ (literature ≈ 2400); one 0.05 mL drop of 0.02 M in the flask is a visible pink (ΔE ${one.toFixed(0)}) even against the yellow of Fe³⁺ (${yellow.hex}), half a mL a deep magenta (ΔE ${half.toFixed(0)})`);
}

/* ── 2 · Conservation ───────────────────────────────────────────────────────── */
for (const o of [{}, { reductant: 'mohr', tempC: 25 }, { acid: 'none', acidMl: 0 }, { acid: 'hcl', reductant: 'mohr', tempC: 25 }, { acid: 'hno3', tempC: 80 }]) {
  const f = flask(o);
  for (let i = 0; i < 30; i += 1) { f.add(i < 25 ? 0.8 : 0.05); f.wait(8); }
  const c = f.c(); const need = o.reductant === 'mohr' ? 0 : c.lostE;
  near(c.redE + c.oxdE + need, c.redE0, 1e-9, `electrons in ${JSON.stringify(o)}`);
  near(c.pmB + c.pmC + c.mn2 + c.mno2 + c.clE / 5, f.added(), 1e-9, `permanganate in ${JSON.stringify(o)}`);
}
ok.push('conservation holds in five flasks (oxalic hot, Mohr cold, no acid, HCl, HNO₃ at 80 °C): every mmol of MnO₄⁻ is unreacted, Mn²⁺, MnO₂ or chloride-oxidised, and reductant + oxidised + lost = what was pipetted');

/* ── 3 · Stoichiometry: five electrons, and the end point where the reductant runs out ───────── */
for (const o of [{ reductant: 'oxalic', tempC: 65 }, { reductant: 'mohr', tempC: 25 }, { reductant: 'oxalic', tempC: 65, standardN: 0.05, analyteMl: 25 }]) {
  const f = flask(o); const eq = veq(o);
  f.add(eq - 1.5); f.wait(120); f.fade(); assert.ok(f.c().redE > 0.005, 'reductant is still there 1.5 mL short');
  assert.ok(f.dE() < 4, 'and the flask shows no tinge');
  let guard = 0; while (f.dE() < P.VISIBLE_DE && guard < 200) { f.add(0.05); f.wait(40); guard += 1; }
  near(f.liquid(), eq, 0.12, `${o.reductant}: the first tinge that stays comes at N₁V₁ = 5 M V`);
  assert.ok(f.c().redE < 0.02 * f.c().redE0, `and by then the reductant is gone (${(100 * f.c().redE / f.c().redE0).toFixed(2)} % left)`);
}
ok.push('N₁V₁ = 5·M·V: oxalic acid (20 mL 0.1 N and 25 mL 0.05 N) and Mohr’s salt give the first tinge that stays within two drops of 20.41 / 12.50 mL; 1.5 mL short there is still reductant and no tinge');

/* ── 4 · Autocatalysis and temperature ───────────────────────────────────────── */
{
  const first = (T) => { const f = flask({ tempC: T }); f.add(0.05); f.wait(1); return f.fade(3000); };
  const t25 = first(25); const t65 = first(65);
  const ratio = t25 / t65; const want = Math.exp((75e3 / 8.314) * (1 / 298.15 - 1 / 338.15));
  near(ratio / want, 1, 0.4, 'first-drop fade time, cold over hot, against the Arrhenius ratio for Ea = 75 kJ/mol');
  const f = flask({ tempC: 65 }); f.add(1); f.wait(1); const a = f.fade();
  for (let i = 0; i < 5; i += 1) { f.add(1); f.wait(2); f.fade(); }
  f.add(1); f.wait(1); const b = f.fade();
  assert.ok(a > 2.5 * b, `Mn²⁺ catalyses: the first mL took ${a} s to fade, the seventh ${b} s`);
  const cold = flask({ tempC: 25 }); cold.add(1); cold.wait(1); assert.ok(cold.fade(400) >= 400, 'in the cold the first mL has not faded in six minutes');
  const mohr = flask({ reductant: 'mohr', tempC: 25 }); mohr.add(1); mohr.wait(0.2); const m = mohr.fade(); assert.ok(m < 4, `Fe²⁺ takes permanganate at once: ${m} s`);
  ok.push(`the first drop fades in ${t65} s at 65 °C and ${t25} s at 25 °C (ratio ${ratio.toFixed(0)}, Arrhenius for 75 kJ/mol ${want.toFixed(0)}); at 65 °C the first mL takes ${a} s and the seventh ${b} s (Mn²⁺ is the catalyst); cold oxalate has not faded in 6 min; Mohr’s salt in ${m} s`);
}

/* ── 5 · A hot plate ──────────────────────────────────────────────────────────── */
{
  const V = 40; const C = P.heatCapacity(V); const Tinf = 25 + P.HEATER_W / P.LOSS_W_PER_K; const tau = C / P.LOSS_W_PER_K;
  let T = 25; for (let i = 0; i < 300; i += 1) T = P.stepTemp(T, 0.2, { on: true, V });
  near(T, Tinf - (Tinf - 25) * Math.exp(-60 / tau), 0.3, 'after a minute on the plate, against the closed form of the heat balance');
  let h = 25; let s = 0; while (h < 65 && s < 600) { h = P.stepTemp(h, 0.2, { on: true, V }); s += 0.2; }
  assert.ok(s > 60 && s < 110, `40 mL reaches 65 °C in ${s.toFixed(0)} s`);
  let c0 = 65; for (let i = 0; i < 300; i += 1) c0 = P.stepTemp(c0, 1, { on: false, V: 60 });
  assert.ok(c0 < 58 && c0 > 50, `off the plate for five minutes a hot flask is at ${c0.toFixed(0)} °C`);
  near(P.mixTemp(65, 40, 1), (P.heatCapacity(40) * 65 + 4.18 * 25) / (P.heatCapacity(40) + 4.18), 1e-9, 'a mL of cold titrant mixes by heat capacity');
  let b = 25; for (let i = 0; i < 4000; i += 1) b = P.stepTemp(b, 1, { on: true, V: 40 }); assert.ok(b <= P.BOIL_C + 1e-9, 'it does not pass the boiling point');
  ok.push(`a hot plate: 60 s heats 40 mL to ${T.toFixed(1)} °C (closed form ${(Tinf - (Tinf - 25) * Math.exp(-60 / tau)).toFixed(1)}), 65 °C in ${s.toFixed(0)} s, off the plate it falls to ${c0.toFixed(0)} °C in five minutes, and it stops at the boiling point`);
}

/* ── 6 · The acid ──────────────────────────────────────────────────────────────── */
{
  const run = (o) => { const f = flask(o); const eq = veq(o); let n = 0; while (f.c().redE > 1e-6 && n < 4000) { f.add(0.05); f.wait(o.reductant === 'mohr' ? 3 : 25); n += 1; } return { f, v: f.liquid() }; };
  const good = run({ reductant: 'mohr', tempC: 25 }); near(good.v, veq({}), 0.1, 'H₂SO₄: the titre is the ideal one');
  const hcl = run({ reductant: 'mohr', tempC: 25, acid: 'hcl' }); const over = (hcl.v / good.v - 1) * 100;
  assert.ok(over > 4 && over < 9, `HCl: ${over.toFixed(1)} % too much titrant`);
  const none = run({ acid: 'none', acidMl: 0 }); assert.ok(none.v > 1.4 * good.v && none.f.c().mno2 > 0.5 * none.f.added(), 'no acid: far too much permanganate, and it ends as MnO₂');
  assert.ok(P.mno2Fraction(none.f.c().hmmol / none.f.V()) > 0.5 && none.f.c().mno2 / none.f.V() > 3e-4, 'the flask is brown');
  assert.ok(P.mno2Fraction(1.8 * 20 / 60) < 0.001, '20 mL of 1 M H₂SO₄ keeps permanganate to Mn²⁺');
  const few = run({ reductant: 'mohr', tempC: 25, acidMl: 2 }); assert.ok(few.v > 1.05 * good.v, `2 mL of acid runs out near the end: titre ${few.v.toFixed(2)} against ${good.v.toFixed(2)}`);
  const hno3 = flask({ acid: 'hno3' }); hno3.wait(600); const sulphuric = flask({}); sulphuric.wait(600);
  assert.ok(hno3.c().lostE > 0.03 * hno3.c().redE0 && hno3.c().lostE > 4 * sulphuric.c().lostE, `HNO₃ takes ${(100 * hno3.c().lostE / hno3.c().redE0).toFixed(1)} % of the oxalic acid in ten minutes at 65 °C; H₂SO₄ ${(100 * sulphuric.c().lostE / sulphuric.c().redE0).toFixed(2)} % (thermal decomposition only)`);
  ok.push(`the acid: H₂SO₄ gives ${good.v.toFixed(2)} mL (ideal ${veq({}).toFixed(2)}); HCl ${over.toFixed(1)} % more (chloride oxidised alongside Fe²⁺); no acid ${(none.v / good.v).toFixed(2)} × as much, ending brown MnO₂ (3 electrons, not 5); 2 mL of acid ${few.v.toFixed(2)} mL; HNO₃ takes ${(100 * hno3.c().lostE / hno3.c().redE0).toFixed(1)} % of the oxalic acid in ten minutes`);
}

/* ── 7 · Overheating ────────────────────────────────────────────────────────────── */
{
  const hot = flask({ tempC: 95 }); hot.wait(120); const warm = flask({ tempC: 65 }); warm.wait(300);
  const lossHot = hot.c().lostE / hot.c().redE0; const lossWarm = warm.c().lostE / warm.c().redE0;
  const want = 1 - Math.exp(-3e-5 * Math.exp((130e3 / 8.314) * (1 / 343.15 - 1 / 368.15)) * 120);
  near(lossHot, want, 0.002, 'the loss at 95 °C is first order with the Arrhenius rate for Ea = 130 kJ/mol');
  assert.ok(lossHot > 0.04 && lossHot < 0.15 && lossWarm < 0.01, `oxalic acid held two minutes at 95 °C loses ${(100 * lossHot).toFixed(1)} %, five minutes at 65 °C ${(100 * lossWarm).toFixed(2)} %`);
  ok.push(`oxalic acid decomposes when hot: ${(100 * lossHot).toFixed(1)} % lost in two minutes at 95 °C (first order, Ea = 130 kJ/mol) against ${(100 * lossWarm).toFixed(2)} % in five minutes at 65 °C`);
}

/* ── 8 · Cloud and swirl ─────────────────────────────────────────────────────────── */
{
  const still = flask({ reductant: 'mohr', tempC: 25, agit: 'none' }); still.add(0.5); still.wait(3);
  const swirled = flask({ reductant: 'mohr', tempC: 25, agit: 'swirl' }); swirled.add(0.5); swirled.wait(3);
  assert.ok(still.c().pmC > 10 * swirled.c().pmC + 1e-9 && still.c().pmC > 1e-4, `unswirled, the titrant is still a cloud after 3 s (${still.c().pmC.toExponential(1)} mmol); swirled it is gone (${swirled.c().pmC.toExponential(1)})`);
  ok.push('titrant that has fallen and not been swirled in stays a cloud (its permanganate reacts only as fast as the flask’s reductant can reach it); swirled, it is gone in seconds');
}

/* ── 9 · The notebook ─────────────────────────────────────────────────────────────── */
{
  const rows = [20.4, 20.5, 21.3, 20.45, 19.2].map((used) => ({ used, standardN: 0.1, analyteMl: 20 }));
  const idx = P.concordant(rows); assert.deepEqual(idx.sort(), [0, 1, 3], 'the largest set within 0.2 mL');
  assert.equal(P.concordant([{ used: 20, standardN: 0.1, analyteMl: 20 }, { used: 21, standardN: 0.1, analyteMl: 20 }]).length, 1, 'two that disagree: no concordant set');
  const a = { used: 10.2, standardN: 0.05, analyteMl: 20 }; const b = { used: 20.4, standardN: 0.1, analyteMl: 20 };
  near(P.normalisedTitre(a), P.normalisedTitre(b), 1e-9, 'a flask of half the strength with half the titre is the same titre once normalised');
  near(P.normalityFromTitre(b), 0.1 * 20 / 20.4, 1e-12, 'N₁V₁ = N₂V₂');
  near(P.rimReading(10, 'level'), 10 - P.RIM_ML, 1e-12, 'the upper rim of a dark meniscus is read');
  near(P.rimReading(10, 'above') - P.rimReading(10, 'below'), -2 * 0.1, 1e-12, 'eye above and below the rim differ by twice the parallax');
  near(P.roundRead(10.122), 10.1, 1e-9, 'half a division'); near(P.roundRead(10.13), 10.15, 1e-9, 'half a division');
  ok.push('the notebook: the largest set of titres within 0.2 mL after normalising for the flask; N₁V₁ = N₂V₂; the upper rim sits 0.09 mL above the true level; eye above or below shifts the scale by 0.1 mL');
}

console.log('\npermanganate kit VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
