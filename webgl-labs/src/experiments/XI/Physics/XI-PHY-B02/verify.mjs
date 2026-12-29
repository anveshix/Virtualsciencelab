/**
 * verify.mjs — XI-PHY-B02, force constant of a helical spring.
 *
 * Two layers. The spring (engine/spring.js) is held to what a spring does: k = G·d⁴/(8·D³·N) from its wire, the period of the ringing 2π√(M/k) with a third of the spring's own mass in M,
 * the decay of the ringing by its damping, the first overshoot of a weight dropped on, the elastic after-effect of a Zener solid (the instant stretch, the creep to the full one with the
 * time constant it has, the same on the way back), and the yield of the wire (the slope after the elastic limit, the permanent set, an elastic way back and an elastic way up again).
 * Then the notebook is held to the student: a scripted student works the sheet — hanger on, the zero read, weights added one at a time, each read when the pointer has stopped, then taken
 * off — and must find the force constant the spring really had, for each spring; and each way of being misled is made on purpose and must change the numbers as the physics says: an
 * eye in another place, a reading taken early (swinging, creeping), a zero without the hanger, no zero, a load past the elastic limit, a run too short or too small.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import * as S from './engine/spring.js';
import { straightPart, analyseSpring, MIN_LOADS, TOL_MM, WEIGHT_G } from './engine/helicalSpring.js';
import { useHelicalSpring as store, loadMachine, conditionMachine, reseed } from './engine/useHelicalSpring.js';
import { linearFit } from '../../../../shared/numerics.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const has = (a, key) => a.flags.some((f) => f.key === key);
const flagKeys = (a) => a.flags.map((f) => f.key).join(', ') || 'none';
const nominal = { kScale: 1, dkScale: 1, tauScale: 1, zScale: 1, fyScale: 1, r0: 0.34, hanger: 0.05, w: Array(12).fill(0.05) };
const truth = () => get().analysis.truth;
const reveal = () => { get().reveal(); return truth(); };
/** The slope of load against extension that the readings give if each is shifted by what `shift(row)` says (m): the prediction for a systematic error. */
const kWith = (a, shift) => {
  const zero = a.rows.filter((r) => r.dir === 'start' && r.loadG === 0 && r.hanger);
  const z = zero.reduce((s, r) => s + r.hidden.yRel + shift(r), 0) / zero.length;
  const pts = a.rows.filter((r) => r.dir === 'up' && r.loadG > 0).map((r) => [r.hidden.yRel + shift(r) - z, r.loadG / 1000 * S.G]);
  return linearFit(pts).slope;
};

/* ── 1 · The spring from its wire ─────────────────────────────────────────────────────────────── */
{
  const out = [];
  for (const id of S.SPRING_IDS) {
    const sp = S.SPRINGS[id]; const P = S.derive(id, nominal);
    rel(P.k1, (sp.Gmod * sp.d ** 4) / (8 * sp.D ** 3 * sp.N), 1e-12, `${id}: k = G d⁴ / 8 D³ N`);
    rel(P.ms, sp.rho * (Math.PI * sp.d ** 2 / 4) * (Math.PI * sp.D * sp.N), 1e-12, `${id}: the mass of the wire`);
    near(P.Kw, (4 * P.C - 1) / (4 * P.C - 4) + 0.615 / P.C, 1e-12, `${id}: Wahl's factor`); assert.ok(P.Kw > 1.05 && P.Kw < 1.12);
    rel(P.Fy0, (sp.tauY * Math.PI * sp.d ** 3) / (8 * sp.D * P.Kw), 1e-12, `${id}: the force at which the wire's shear stress 8 F D K / π d³ reaches the yield stress`);
    near(P.k2 / P.k1, sp.dk, 1e-12); near(P.Mbase, S.POINTER_KG + P.ms / 3, 1e-12, 'a third of the spring’s own mass moves with the weights');
    out.push(`${id} k = ${P.k1.toFixed(1)} N m⁻¹, yields at ${((P.Fy0 / S.G - S.HANGER_KG) * 1000).toFixed(0)} g`);
  }
  near(S.derive('steel', nominal).k1, 24.5, 0.2, 'the sheet’s spring has the sheet’s 24.5 N m⁻¹');
  const yg = (id) => (S.derive(id, nominal).Fy0 / S.G - S.HANGER_KG) * 1000;
  assert.ok(yg('brass') > 300 && yg('brass') < 400, 'the brass wire yields among the weights'); assert.ok(yg('steel') > 700 && yg('stiff') > 700, 'the steel ones do not');
  ok.push(`the three springs are what their wires make them: k = G d⁴ / 8 D³ N to 10⁻¹², the wire's mass, Wahl's stress factor and the yield force from the yield stress (${out.join('; ')}); the sheet's steel spring has 24.5 N m⁻¹`);
}

/* ── 2 · It rings as an oscillator does ───────────────────────────────────────────────────────── */
{
  /** the turning points of the pointer after `F` is let go on it at rest at `y0` (the first and third are a period apart) */
  const ring = (id, nW, T) => {
    const P = S.derive(id, nominal); const kg = S.HANGER_KG + nW * S.WEIGHT_KG; const M = P.Mbase + kg; const F = kg * S.G;
    const st = S.newState(); st.y = (S.HANGER_KG * S.G) / P.k1; st.q = st.y; const y0 = st.y;
    const peaks = []; const ys = [st.y]; const dt = S.DT; const n = Math.round(T / dt);
    for (let i = 0; i < n; i += 1) { S.advance(st, P, M, F, dt); ys.push(st.y); }
    for (let i = 1; i < ys.length - 1; i += 1) {                                    // turning points, to a fraction of a step by a parabola through three samples
      if ((ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0) { const d = ys[i - 1] - 2 * ys[i] + ys[i + 1]; const off = (0.5 * (ys[i - 1] - ys[i + 1])) / d; peaks.push({ t: (i + off) * dt, y: ys[i] - 0.25 * (ys[i - 1] - ys[i + 1]) * off }); }
    }
    return { P, M, F, peaks, y0 };
  };
  const rows = [];
  for (const [id, nW] of [['steel', 2], ['steel', 8], ['stiff', 4]]) {
    const { P, M, F, peaks, y0 } = ring(id, nW, 40); const kk = P.k1 + P.k2; const yS = F / P.k1;
    const Td = peaks.length >= 3 ? peaks[2].t - peaks[0].t : NaN; const w0 = Math.sqrt(kk / M); const wd = w0 * Math.sqrt(1 - P.zeta ** 2);
    rel(Td, (2 * Math.PI) / wd, 0.004, `${id} ${nW}: the period of the ringing is 2π√(M/k) with M = weights + hanger + pointer + a third of the spring`);
    /* the first peak after a weight is let go on it: twice the static step, less a little of it to damping and the anelastic part */
    const step = yS - y0; const over = peaks[0].y - y0; rel(over, step * (1 + Math.exp((-Math.PI * P.zeta) / Math.sqrt(1 - P.zeta ** 2))), 0.012, `${id} ${nW}: the first overshoot of a weight dropped on is 1 + e^(−πζ/√(1−ζ²)) of its static step`);
    /* two turning points a period apart: the amplitude falls by e^(−ζω₀T) */
    const a0 = peaks[0].y - yS; const a2 = peaks[2].y - yS; rel(a2 / a0, Math.exp(-P.zeta * w0 * Td), 0.04, `${id} ${nW}: the ringing dies as e^(−ζω₀t)`);
    rows.push(`${id} ${nW * 50} g: T = ${Td.toFixed(3)} s`);
  }
  const T2 = (nW) => { const { peaks, P } = ring('steel', nW, 30); return (peaks[2].t - peaks[0].t) ** 2 * (P.k1 + P.k2); };
  const m1 = (S.HANGER_KG + 2 * S.WEIGHT_KG); const m2 = (S.HANGER_KG + 10 * S.WEIGHT_KG);
  const slope = (T2(10) - T2(2)) / (m2 - m1); near(slope, 4 * Math.PI ** 2, 0.5, 'T²·k against the mass is 4π²: the period tells the mass');
  const P0 = S.derive('steel', nominal); const off = (T2(2) / (4 * Math.PI ** 2)) - m1; near(off, P0.Mbase, 0.002, 'and its intercept is the pointer and a third of the spring');
  /* a spring taken in a hand and lowered gently settles in its place: the weights come to rest at F/k */
  const P = S.derive('steel', nominal); const st = S.newState(); const F = 0.25 * S.G; st.y = 0; S.lower(st, P, F); st.q = F / P.k1; S.advance(st, P, P.Mbase + 0.25, F, 600);
  rel(st.y, F / P.k1, 1e-4, 'at rest under 250 g the pointer is F/k below the bare spring');
  ok.push(`the spring rings as an oscillator: periods ${rows.join(', ')} are 2π√(M/k) with the third of the spring's mass in M to 0.4 %; a weight dropped on overshoots by 1 + e^(−πζ/√(1−ζ²)) of its step (1.2 %), the swing dies as e^(−ζωt) (4 %), T²k against mass has slope 4π² (to 0.5 in 39.5) with an intercept that is the pointer and a third of the spring, and it comes to rest at F/k`);
}

/* ── 3 · The elastic after-effect ─────────────────────────────────────────────────────────────── */
{
  const P = S.derive('brass', nominal); const F1 = 0.2 * S.G; const F0 = S.HANGER_KG * S.G;
  const st = S.newState(); st.y = F0 / P.k1; st.q = st.y;
  S.lower(st, P, F1); const y0 = st.y; const yInf = S.relaxedEq(P, st, F1);
  near(yInf, F1 / P.k1, 1e-12, 'in the end the pointer stands at F/k'); const x0 = y0 - F0 / P.k1; const xInf = yInf - F0 / P.k1;
  rel(x0 / xInf, 1 / (1 + P.dk), 1e-3 + 1e-9, 'a load put on gently stretches it to 1/(1+Δ) of the full extension at once');
  const M = P.Mbase + 0.2; let worst = 0; const samples = [];
  for (const t of [10, 30, 45, 90, 180]) {
    const s2 = { ...st }; S.advance(s2, P, M, F1, t);
    const want = yInf - (yInf - y0) * Math.exp(-t / P.tau); worst = Math.max(worst, Math.abs(s2.y - want) / (yInf - y0)); samples.push(`${t} s: ${((s2.y - y0) * 1000).toFixed(2)} mm`);
  }
  assert.ok(worst < 0.02, `the creep is x∞ − (x∞ − x₀)·e^(−t/τ): off by ${worst * 100} % of it`);
  assert.ok(creepOk(P, st, F1), 'the notebook knows how much creep is left');
  /* and the same, as slowly, on the way back: every weight off a pointer that has crept to its place goes up by 1 − 1/(1+Δ) of the way and then creeps the rest */
  const back = { ...st }; S.advance(back, P, M, F1, 600); const yFull = back.y; near(yFull, yInf, 1e-5, 'after ten minutes it has crept all the way');
  S.lower(back, P, F0); const yBack0 = back.y; const rest = F0 / P.k1;
  const above = yBack0 - rest; rel(above, (F1 - F0) / P.k1 * (P.dk / (1 + P.dk)), 0.03, 'taken off, it stands Δ/(1+Δ) of its stretch beyond its place (the pointer lower on the scale)');
  const b2 = { ...back }; S.advance(b2, P, P.Mbase + 0.05, F0, 90); near(b2.y - rest, above * Math.exp(-90 / P.tau), above * 0.03 + 1e-5, 'and comes back with the same time constant');
  ok.push(`the elastic after-effect of a Zener solid: a load put on gently stretches the brass spring to ${(100 / (1 + P.dk)).toFixed(1)} % of its extension at once and the rest comes as x∞ − (x∞ − x₀)e^(−t/τ) (τ = ${P.tau} s; ${samples.join(', ')}); taken off, it stands ${(above * 1000).toFixed(1)} mm lower than its place and comes back with the same τ`);
  function creepOk(PP, ss, FF) { return Math.abs(S.creepMm(PP, ss, FF) - 1000 * (yInf - y0)) < 1e-6; }
}

/* ── 4 · It yields ────────────────────────────────────────────────────────────────────────────── */
{
  const P = S.derive('brass', nominal); const F0 = S.HANGER_KG * S.G; const Fy = P.Fy0;
  const st = S.newState(); st.y = F0 / P.k1; st.q = st.y;
  const settle = (F, drop = false) => { const kg = F / S.G; if (!drop) S.lower(st, P, F); S.advance(st, P, P.Mbase + kg, F, 1500); return st.y; };
  const ys = [0.3, 0.35, 0.4, 0.45, 0.5].map((m) => [m * S.G, settle((S.HANGER_KG + m) * S.G)]);
  const elastic = ys.slice(0, 2); const slope = (a, b) => (b[0] - a[0]) / (b[1] - a[1]);
  rel(slope(...elastic), P.k1, 1e-3, 'below the yield force the load–extension graph has the slope k');
  const plastic = ys.slice(2); const sAfter = slope(plastic[0], plastic[2]); rel(sAfter, (P.k1 * P.Kh) / (P.k1 + P.Kh), 2e-3, 'beyond it the slope is k·K/(k+K): the spring in series with the wire’s hardening');
  assert.ok(sAfter < 0.6 * P.k1, 'a bend of 40 % or more');
  const yp = st.yp; const Fmax = (S.HANGER_KG + 0.5) * S.G; rel(yp, (Fmax - Fy) / P.Kh, 1e-3, 'the permanent set is (F − F_y)/K, from the force it was loaded to');
  /* every weight off: it comes back along the elastic slope and stands y_p above where it began */
  const mid = settle((S.HANGER_KG + 0.2) * S.G); const low = settle(F0);
  rel(slope([(S.HANGER_KG + 0.2) * S.G, mid], [F0, low]), P.k1, 2e-3, 'unloading is along the elastic slope again'); near(low - F0 / P.k1, yp, 1e-4, 'and with the hanger alone the pointer stands y_p below its first place');
  /* loaded again to the same load it goes up the elastic slope and sets no further */
  const again = settle((S.HANGER_KG + 0.5) * S.G); near(st.yp, yp, 5e-5, 'a second loading to the same load adds no set (to 0.05 mm of 69)'); near(again - low, (Fmax - F0) / P.k1, 2e-4, 'and its extension is elastic');
  const gently = yp;
  const hard = S.newState(); hard.y = F0 / P.k1; hard.q = hard.y; S.advance(hard, P, P.Mbase + S.HANGER_KG + 0.5, Fmax, 1500);
  assert.ok(hard.yp > gently * 1.02, `weights let drop on stretch it for good by more than ones lowered by hand (${(hard.yp * 1000).toFixed(1)} mm against ${(gently * 1000).toFixed(1)} mm)`);
  /* the coils meet: every weight off a steel spring at once, and the pointer comes up to where its coils touch and no higher */
  const Ps = S.derive('steel', nominal); const s2 = S.newState(); const FL = (S.HANGER_KG + 0.6) * S.G; s2.y = FL / Ps.k1; s2.q = s2.y; let top = Infinity; let hit = 0;
  for (let t = 0; t < 12; t += 0.004) { S.advance(s2, Ps, Ps.Mbase + S.HANGER_KG, F0, 0.004); top = Math.min(top, s2.y); if (s2.y - s2.yp < 1e-9) hit += 1; }
  assert.ok(top >= s2.yp - 1e-12 && hit > 0, `the pointer comes up to the bare spring and stops there (${hit} steps on its stops, highest ${top * 1000} mm)`);
  /* the machines */
  store.getState().setSpring('brass'); assert.equal(conditionMachine.state, 'sound'); get().setStyle('gentle');
  for (let i = 1; i <= 10; i += 1) { get().addWeight(); get().advance(20); }
  assert.equal(conditionMachine.state, 'stretched', 'a load past the elastic limit leaves the spring stretched'); assert.equal(get().cond, 'stretched'); get().unloadAll(); get().advance(60); assert.equal(conditionMachine.state, 'stretched', 'taking the weights off does not undo it');
  get().newSpring(); assert.equal(conditionMachine.state, 'sound', 'only a new spring does'); assert.equal(get().st.yp, 0);
  ok.push(`the wire yields: below F_y the slope is k, beyond it k·K/(k+K) (${sAfter.toFixed(2)} N m⁻¹ against ${P.k1.toFixed(2)}), the permanent set after ${(Fmax / S.G * 1000).toFixed(0)} g is (F − F_y)/K = ${(yp * 1000).toFixed(1)} mm, unloading and reloading are elastic, weights dropped on set it ${((hard.yp / gently - 1) * 100).toFixed(0)} % deeper than ones lowered gently, the coils stop the pointer at the bare spring, and the condition machine goes sound → stretched and back only with a new spring`);
}

/* ── 5 · The notebook: where the graph bends ──────────────────────────────────────────────────── */
{
  const line = (n, k, noise) => Array.from({ length: n }, (_, i) => { const F = 0.49 * (i + 1); return { F, x: F / k + noise * Math.sin(7 * i) , r: { n: i } }; });
  assert.equal(straightPart(line(8, 20, 0.0004)).broke, false, 'a straight line with a half-millimetre of scatter has no bend');
  const pts = line(10, 20, 0.0004); for (let i = 6; i < 10; i += 1) pts[i].x += 0.004 * (i - 5);
  const sp = straightPart(pts); assert.equal(sp.broke, true); assert.equal(sp.n, 6, `the bend is found at the sixth load (${sp.n})`);
  assert.equal(straightPart(line(4, 20, 0)).broke, false, 'four points cannot show a bend'); assert.equal(TOL_MM, 3);
  const one = line(9, 20, 0.0004); one[8].x += 0.02; assert.equal(straightPart(one).broke, true, 'a last point that stands off the line is a bend');
  const lone = line(9, 20, 0.0004); lone[5].x += 0.01; assert.equal(straightPart(lone).broke, false, 'one wild point in the middle is not');
  ok.push('the bend is found where it is: a straight line with half-millimetre scatter has none, a line that leaves at the sixth point has its straight part found as six, four points cannot show one, a last point off the line is one, and a single wild point among good ones is not');
}

/* ── 6 · The careful student, for each spring ─────────────────────────────────────────────────── */
let base;
{
  const lines = [];
  for (const [spring, up] of [['steel', 8], ['brass', 6], ['stiff', 12]]) {
    const a = R.careful({ spring, up }); const t = reveal();
    assert.ok(!a.flags.length, `${spring}: a careful student has nothing flagged (${flagKeys(a)})`);
    near(a.k, t.k1, Math.max(4 * a.sek, 0.015 * t.k1), `${spring}: the force constant from the slope is the spring's`); assert.ok(a.fit.r2 > 0.9995, `${spring}: r² = ${a.fit.r2}`);
    near(a.icpt, 0, Math.max(3 * a.seIcpt, 0.03), `${spring}: the line goes through the origin`); assert.equal(a.nLin, up, 'every load is on the straight line');
    near(t.kMarked, t.k1, 0.02 * t.k1, `${spring}: with the true resting places and the marked weights`);
    assert.equal(a.rows.filter((r) => r.dir === 'start').length, 1); assert.equal(a.table.length, up + 1); assert.equal(a.truth, null, 'nothing about the spring is shown before the reveal'); assert.ok(t.k1 > 0);
    for (const r of a.rows) { near(r.hidden.dev, 0, 1.6, `${spring} row ${r.n}: a reading is where the pointer finally came to rest, to a millimetre or so`); assert.ok(r.hidden.amp < 1 && r.hidden.creep < 1, `${spring} row ${r.n}: it had stopped`); }
    lines.push(`${spring} ${a.k.toFixed(2)} ± ${a.sek.toFixed(2)} (true ${t.k1.toFixed(2)})`);
    if (spring === 'steel') base = a;
  }
  /* the table is what the student wrote: m, F = mg with g = 9.79, the reading, the extension */
  const t0 = base.table[3]; assert.deepEqual(Object.keys(t0), ['id', 'n', 'm', 'F', 'wait', 'dir', 'r', 'x', 'xm', 'note']);
  for (const [i, r] of base.rows.entries()) { const row = base.table[i]; near(Number(row.F), (r.loadG / 1000) * 9.79, 6e-4, 'F = m g'); near(Number(row.x), r.xcm, 0.006, 'x'); near(Number(row.xm) * 100, Number(row.x), 0.006, 'in metres too'); }
  assert.equal(base.table[0].dir, 'zero'); assert.equal(base.table[1].dir, 'loading');
  ok.push(`a careful student (hanger on, the zero read, weights one at a time, each read when the pointer has stopped) finds the force constant of each spring to 1.5 %: ${lines.join('; ')}; the line goes through the origin, r² > 0.9995 and nothing is flagged; each reading is where the pointer finally came to rest, to a millimetre or so`);
}

/* ── 7 · Each way of being misled ─────────────────────────────────────────────────────────────── */
{
  /* an eye that is not in one place */
  const eyes = R.careful({ spring: 'steel', up: 8, eye: (i) => (i < 5 ? 'above' : 'below') }); const te = reveal();       // the head moved half way up the run
  assert.ok(has(eyes, 'eye'), flagKeys(eyes)); near(eyes.k, kWith(eyes, (r) => r.hidden.shift / 1000), Math.max(4 * eyes.sek, 0.02 * te.k1), 'with the eye above for the first half and below for the second, k is what the ±1.5 mm shifts give');
  assert.ok(Math.abs(eyes.k - te.k1) > 3 * eyes.sek || Math.abs(eyes.k - te.k1) > 0.02 * te.k1, `and it is not the true one (${eyes.k.toFixed(2)} against ${te.k1.toFixed(2)})`); assert.ok(eyes.rows.some((r) => r.hidden.shift > 0) && eyes.rows.some((r) => r.hidden.shift < 0));
  const same = R.careful({ spring: 'steel', up: 8, eye: 'above' }); const ts = reveal(); assert.ok(!has(same, 'eye'));
  near(same.k, ts.k1, Math.max(4 * same.sek, 0.015 * ts.k1), 'from one place — whatever it is — the parallax cancels out of every extension'); assert.ok(same.rows.every((r) => Math.abs(r.hidden.dev - 1.5) < 1.6), 'though every reading is 1.5 mm off the pointer’s place');
  /* a pointer read before it has crept to its place: the brass spring, a finger on the hanger to stop the swing, read 12 s after each load */
  const early = R.careful({ spring: 'brass', up: 6, wait: 12, steady: true }); const tc = reveal(); assert.ok(has(early, 'creep'), flagKeys(early));
  near(early.k, kWith(early, (r) => -r.hidden.creep / 1000), Math.max(4 * early.sek, 0.02 * tc.k1), 'read 12 s after each load, k is what the creep still to come gives'); assert.ok(early.k > tc.k1, 'the readings are short of the final extension, so the spring seems stiffer');
  assert.ok(early.rows.some((r) => r.hidden.creep > 1.2), 'by more than a millimetre at the heavier loads');
  /* weights dropped on, read at once */
  const swing = R.careful({ spring: 'steel', up: 8, style: 'drop', wait: 6 }); const tw = reveal(); assert.ok(has(swing, 'moving'), flagKeys(swing));
  assert.ok(Math.abs(swing.k - tw.k1) > 3 * swing.sek || swing.sek > 0.02 * tw.k1 || swing.fit.r2 < 0.999, `the pointer was swinging: k = ${swing.k.toFixed(2)} ± ${swing.sek.toFixed(2)} against ${tw.k1.toFixed(2)}`);
  for (const r of swing.rows.filter((q) => q.dir === 'up')) assert.ok(Math.abs(r.hidden.dev) <= r.hidden.amp + r.hidden.creep + 1.6, `row ${r.n}: a reading is off by no more than the swing and the creep still to come (${r.hidden.dev.toFixed(1)} mm of ${r.hidden.amp.toFixed(1)} + ${r.hidden.creep.toFixed(1)})`);
  assert.ok(swing.rows.some((r) => r.hidden.amp > 5), 'by as much as several millimetres');
  /* a finger on the hanger stops it */
  const fin = R.careful({ spring: 'steel', up: 8, style: 'drop', wait: 5, steady: true }); assert.ok(!has(fin, 'moving'), `a finger laid on the hanger: ${flagKeys(fin)}`);
  const tf = reveal(); near(fin.k, tf.k1, Math.max(4 * fin.sek, 0.02 * tf.k1), 'and then it can be read at once');
  /* the zero read without the hanger */
  const off = R.careful({ spring: 'steel', up: 8, zero: false, hangerOff: true }); const to = reveal(); assert.ok(has(off, 'hanger') && has(off, 'intercept'), flagKeys(off));
  near(off.k, to.k1, Math.max(4 * off.sek, 0.015 * to.k1), 'the slope is still the force constant'); near(off.icpt, -to.hanger / 1000 * S.G, 0.03, 'and the line cuts the load axis at minus the hanger’s weight');
  assert.ok(Math.abs(off.k0 - to.k1) > 0.03 * to.k1, `forced through the origin it is not (${off.k0.toFixed(2)} against ${to.k1.toFixed(2)})`); assert.ok(off.lines.some((l) => l.key === 'ko'));
  /* no zero at all */
  const nz = R.careful({ spring: 'steel', up: 8, zero: false }); const tn = reveal(); assert.ok(has(nz, 'no-zero')); near(nz.k, tn.k1, Math.max(4 * nz.sek, 0.02 * tn.k1), 'with no zero reading the differences between loads still give k');
  assert.equal(nz.rows.filter((r) => r.dir === 'start').length, 0);
  ok.push(`an eye that is above for the first half of the run and below for the second shifts the extensions by ±1.5 mm and k to ${eyes.k.toFixed(2)} against ${te.k1.toFixed(2)} (what those shifts give), flagged; from one place it cancels; a brass spring read 12 s after each load (the swing stopped with a finger) reads ${(100 * (early.k / tc.k1 - 1)).toFixed(1)} % stiff, by the creep still to come; weights dropped on and read at once give k = ${swing.k.toFixed(1)} ± ${swing.sek.toFixed(1)} and each reading is off by no more than the swing, flagged; a finger on the hanger stops it; a zero without the hanger puts the line at ${off.icpt.toFixed(2)} N and the origin-forced k at ${off.k0.toFixed(1)}; with no zero the differences still give k`);
}

/* ── 8 · Past the elastic limit, and the way back ─────────────────────────────────────────────── */
{
  const a = R.careful({ spring: 'brass', up: 12, back: true }); const t = reveal();
  assert.ok(has(a, 'limit') && has(a, 'set'), flagKeys(a));
  const yg = t.yieldG; assert.ok(a.limitG <= yg && a.limitG >= yg - WEIGHT_G - 1, `the bend is found at the last load below the yield (${a.limitG} g; the wire yields at ${yg.toFixed(0)} g)`);
  near(a.k, t.k1, Math.max(4 * a.sek, 0.02 * t.k1), 'the straight part gives the force constant'); assert.ok(a.kAll < 0.85 * t.k1, `and the line through all the points is pulled down (${a.kAll.toFixed(2)})`);
  near(a.retMm, t.yp, 3, 'with every weight off the pointer stands as far below its first place as the spring was stretched for good');
  assert.ok(a.afterMm > 20, `the way back stands below the way up by ${a.afterMm.toFixed(0)} mm`); assert.equal(a.table.filter((r) => r.note.includes('off the line')).length, 12 - a.limitG / WEIGHT_G);
  assert.ok(t.yp > 50, `${t.yp.toFixed(0)} mm of set`); assert.ok(a.series.some((s) => /past the straight part/.test(s.name)) && a.series.some((s) => /unloading/.test(s.name)));
  /* a spring that only creeps comes back: the brass spring loaded to 300 g, taken off with time to spare */
  const soft = R.careful({ spring: 'brass', up: 6, back: true, backWait: 300 }); const ts = reveal(); assert.ok(!has(soft, 'limit') && !has(soft, 'set'), `a spring loaded within its limit comes back (${flagKeys(soft)})`);
  assert.ok(Math.abs(soft.retMm) < 1.5, `to within ${soft.retMm.toFixed(2)} mm`); assert.ok(ts.yp < 0.5);
  /* in a hurry it does not come back at once: the after-effect (a fixed spring, so the numbers are the same each time) */
  reseed(3); const hurry = R.careful({ spring: 'brass', up: 6, back: true, wait: 150, backWait: 8 }); const th = reveal();
  const dev = (r) => r.hidden.dev; const matched = hurry.rows.filter((r) => r.dir === 'down' && r.loadG > 0).map((r) => dev(r) - dev(hurry.rows.find((u) => u.dir === 'up' && u.loadG === r.loadG)));
  near(hurry.afterMm, matched.reduce((s, v) => s + v, 0) / matched.length, 1e-6, 'the notebook’s way-back offset is the mean, load by load, of how far the way back stands from the way up');
  const owed = hurry.rows.filter((r) => r.dir === 'down' && r.loadG > 0); near(hurry.afterMm, owed.reduce((s, r) => s + r.hidden.creep, 0) / owed.length, 0.8, 'and it is the creep each reading still had to come: the pointer had not got back');
  assert.ok(hurry.afterMm > 1.2, `unloading read 8 s after each removal stands ${hurry.afterMm.toFixed(1)} mm below the loading readings (more stretched)`); assert.ok(hurry.retMm > 1.5, `and with every weight off it is still ${hurry.retMm.toFixed(1)} mm below where it began`);
  assert.ok(has(hurry, 'set'), 'which the notebook flags, with both of its explanations'); assert.ok(th.yp < 0.5, 'though the spring has not been stretched for good'); assert.ok(/after-effect/.test(hurry.flags.find((f) => f.key === 'set').text) && /permanent|stretched for good|elastic limit/.test(hurry.flags.find((f) => f.key === 'set').text));
  ok.push(`all twelve weights on the brass spring: the bend is found after ${a.limitG} g (the wire yields at ${yg.toFixed(0)} g), the straight part gives k = ${a.k.toFixed(2)} against ${t.k1.toFixed(2)} and the line through every point ${a.kAll.toFixed(2)}, the way back stands ${a.afterMm.toFixed(0)} mm below the way up (more stretched) and ends ${a.retMm.toFixed(0)} mm below the first zero — the ${t.yp.toFixed(0)} mm of permanent set; the same spring loaded within its limit comes back to within ${Math.abs(soft.retMm).toFixed(1)} mm, and read 8 s after each removal stands ${hurry.afterMm.toFixed(1)} mm lower on the way back (the creep it still owes), ${hurry.retMm.toFixed(1)} mm short of its zero, with no set`);
}

/* ── 9 · A run too short, too small ───────────────────────────────────────────────────────────── */
{
  const few = R.careful({ spring: 'steel', up: 3 }); assert.ok(has(few, 'few') && MIN_LOADS === 5, flagKeys(few));
  const small = R.careful({ spring: 'stiff', up: 4 }); assert.ok(has(small, 'small'), flagKeys(small)); assert.ok(small.sek > 0.01 * small.k, 'a stiff spring on a few light loads has a poor slope');
  const wide = R.careful({ spring: 'stiff', up: 12 }); assert.ok(!has(wide, 'small') && wide.sek < small.sek, 'with all the weights it is better');
  ok.push(`three loads are too few (the sheet asks for ${MIN_LOADS}); the stiff spring on four light loads stretches under 4 cm, flagged, with k good to ${(100 * small.sek / small.k).toFixed(1)} % where twelve weights give ${(100 * wide.sek / wide.k).toFixed(1)} %`);
}

/* ── 10 · The bench: guards, machines, the notebook ───────────────────────────────────────────── */
{
  get().setSpring('steel'); get().clearRows(); get().setStyle('gentle');
  assert.equal(loadMachine.state, 'hung'); get().removeWeight(); assert.equal(get().message.key, 'none-on'); get().unloadAll(); assert.equal(get().message.key, 'none-on');
  get().unhang(); assert.equal(loadMachine.state, 'bare'); assert.equal(get().load, 'bare'); get().addWeight(); assert.equal(get().message.key, 'no-hanger'); assert.equal(get().nW, 0); get().setLoad(100); assert.equal(get().message.key, 'no-hanger');
  near(get().st.y, S.derive('steel', get().hidden).ms * 0 + 0, 0.003, 'with the hanger off the pointer is where the bare spring hangs'); get().read(); assert.equal(get().rows.at(-1).hanger, false); assert.equal(get().rows.at(-1).dir, 'start');
  get().hang(); assert.equal(loadMachine.state, 'hung'); get().addWeight(); assert.equal(loadMachine.state, 'loaded'); get().unhang(); assert.equal(get().message.key, 'hanger-loaded'); assert.equal(loadMachine.state, 'loaded');
  get().setLoad(600); assert.equal(get().nW, 12); get().addWeight(); assert.equal(get().message.key, 'all-on'); get().setLoad(300); assert.equal(get().nW, 6); get().setLoad(0); assert.equal(loadMachine.state, 'hung'); assert.equal(get().nW, 0);
  get().setLoad(120); assert.equal(get().nW, 2, 'the load goes in whole weights, the nearest'); get().setLoad(130); assert.equal(get().nW, 3); get().setLoad(0); get().setHanger('off'); assert.equal(get().load, 'bare'); get().setHanger('on'); assert.equal(get().load, 'hung');
  assert.deepEqual(Object.keys(get().machines()), ['load', 'condition']); assert.ok(loadMachine.events().includes('UNHANG') && !loadMachine.events().includes('REMOVE'));
  /* the direction of a reading is that of the last change; hanging the hanger is not a load */
  get().setSpring('steel'); get().read(); get().addWeight(); get().advance(5); get().read(); get().removeWeight(); get().advance(5); get().read(); const d = get().rows.map((r) => r.dir); assert.deepEqual(d, ['start', 'up', 'down']);
  assert.ok(get().rows[1].wait >= 5 && get().rows[1].wait < 5.5, 'the wait is the time since the load last changed');
  get().clearRows(); get().reveal(); assert.equal(get().message.key, 'nothing-yet'); assert.equal(get().revealed, false);
  /* the notebook: one object until it changes; a new spring starts it again; nothing about the spring before the reveal */
  R.careful({ spring: 'steel', up: 5 }); const ref = get().analysis; get().setEye('below'); get().setSpeed(10); assert.equal(get().analysis, ref, 'the analysis is the same object until the notebook changes'); get().setSpeed(1); get().setEye('level'); assert.equal(ref.truth, null);
  get().reveal(); assert.notEqual(get().analysis, ref); assert.ok(get().analysis.truth); const b = get().bench; get().setSpring('brass'); assert.equal(get().rows.length, 0); assert.equal(get().revealed, false); assert.equal(get().bench, b + 1); assert.equal(get().springId, 'brass');
  get().setSpring('nothing'); assert.equal(get().springId, 'brass', 'a spring that is not on the shelf is ignored');
  assert.equal(analyseSpring({ rows: [] }).empty, true);
  /* the same session twice is the same notebook */
  const run = () => { reseed(); const a = R.careful({ spring: 'brass', up: 5 }); return { table: a.table, k: a.k }; };
  assert.deepEqual(run(), run(), 'the same seed gives the same spring, the same weights, the same thumbs and the same table');
  /* a steady finger kills the swing and leaves a little unsteadiness */
  get().setSpring('steel'); get().setStyle('drop'); get().addWeight(); get().addWeight(); const amp0 = S.swingMm(get().sp, get().params().M, get().params().F, get().st); assert.ok(amp0 > 10, `${amp0} mm`); get().steady(); const amp1 = S.swingMm(get().sp, get().params().M, get().params().F, get().st); assert.ok(amp1 < 0.1 * amp0, `${amp1} mm`);
  ok.push('the hanger and the weights obey their machine (bare → hung → loaded and back; the hanger cannot come off under weights, weights cannot go on without it, none can come off that are not on, twelve is the most, a load is in whole weights); a reading is a start, up or down reading by the last change, with its wait; the analysis is one object until the notebook changes, a new spring starts it again, a spring that is not on the shelf is ignored; the same seed gives the same table; a finger laid on the hanger takes more than nine tenths of the swing');
}

void store;
console.log('XI-PHY-B02 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
