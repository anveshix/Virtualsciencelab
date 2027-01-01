/** XII-PHY-ACT-B7 — the lens-combination bench, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { SHELF, TARGETS, powerOf, predicted } from './engine/combo.js';
import { useLab } from './engine/useCombo.js';
import { MARKS, focus, pick, take } from './robot.mjs';

const v = verifier('XII-PHY-ACT-B7');
const get = () => useLab.getState();
const fresh = () => { get().reset(); get().clearNotebook(); };

fresh();
v.check(get().mount === 'loose' && get().rows.length === 0 && get().target === 8.57, 'a fresh bench: the lenses loose in the holder, target 8.57 cm');
get().seat(); v.check(get().mount === 'seated', 'seating the lenses'); get().setA('c10'); v.check(get().mount === 'loose', 'changing a lens unseats the pair'); get().seat(); get().setGap(2); v.check(get().mount === 'loose', 'and so does opening a gap');
get().setGap(0); get().setA('c15'); get().seat();

/* The arithmetic: every target can be made from the shelf, by the powers adding. */
for (const t of TARGETS) { const p = pick(t); v.check(p.e < 0.02, `${t} cm: ${SHELF[p.a].label} with ${SHELF[p.b].label} (powers ${powerOf(p.a).toFixed(2)} and ${powerOf(p.b).toFixed(2)} D add to ${(powerOf(p.a) + powerOf(p.b)).toFixed(2)} D)`); }
v.close(100 / (powerOf('c15') + powerOf('c20')), 8.571, 0.001, '+15 and +20: 6.67 + 5.00 = 11.67 D, 8.57 cm');

/* A concave lens in the pair; a diverging pair makes no picture. */
get().setA('d20'); get().setB('d30'); get().seat(); get().setV(20); get().readIt();
v.check(get().record() === null && get().message.key === 'noimage', 'two concave lenses make no real picture, and the notebook says why');

/* Focus and reading. */
fresh(); get().setA('c15'); get().setB('c20'); get().seat(); get().setRuler(0.1);
const vs = focus(get(), null); const V0 = get().sees({ v: vs }).V;
v.close(vs + get().hidden.dv, V0.real.v, 0.4, `the sharp stretch is centred at ${vs.toFixed(2)} on the rule (true card position ${V0.real.v.toFixed(2)}, index error ${get().hidden.dv.toFixed(2)})`);
get().setV(vs + 0.8); get().readIt(); v.check(get().sees().V.mean > get().sees().V.best + 0.01, 'a centimetre off, the picture is visibly soft'); get().setV(vs); get().readIt();
v.check(get().sees().V.sig.red !== get().sees().V.sig.blue, 'red, green and blue come to their focus at different places: the fringes');
let row = get().record(); v.check(row && row.F === get().reads.v.v && row.P === +(100 / row.F).toFixed(2), `F = ${row?.F} cm, P = ${row?.P} D`);
v.close(row.F, 8.57, 0.35, `the chosen pair gives ${row.F} cm against the specified 8.57`);

/* Careful work: three pairs, in contact, seated. */
fresh(); let a;
for (const t of [8.57, 6, 20]) { const p = pick(t); get().setTarget(t); const r = take(get, { a: p.a, b: p.b }); v.check(r && Math.abs(r.F - t) <= Math.max(0.06 * t, 0.4), `target ${t} cm with ${p.a} + ${p.b}: measured ${r?.F} cm (${(((r?.F - t) / t) * 100).toFixed(1)} %)`); }
get().setTarget(8.57); a = get().analysis;
v.check(a.pairs === 3 && a.n === 3 && a.hits >= 1, `three different pairs, ${a.hits} within tolerance of 8.57`);
v.close(a.add, 1, 0.05, `power of the pair ÷ sum of the marked powers: ${a.add.toFixed(3)} (the marks are only nominal, and the lenses are not thin)`);
v.check(!a.flags.some((f) => /seated|window|least count|apart|sharp/.test(f)), `no avoidable fault named (${a.flags.join(' | ')})`);

/* A gap weakens. */
fresh(); get().setTarget(8.57);
const r0 = take(get, { a: 'c15', b: 'c20', gap: 0 }); const r3 = take(get, { a: 'c15', b: 'c20', gap: 3 });
v.check(r3.F > r0.F + 0.25, `a 3 cm gap moves the focus from ${r0.F} to ${r3.F} cm`); a = get().analysis;
v.check(a.gapShift > 0.25 && a.flags.some((f) => /held apart/.test(f)), `the notebook reports a shift of ${a.gapShift?.toFixed(2)} cm and names the gap`);
v.close(predicted('c15', 'c20', 3), 1 / (1 / 15 + 1 / 20 - 3 / 300), 1e-9, 'the textbook value for the gap uses the marks');

/* Loose lenses. */
fresh(); const loose = take(get, { a: 'c10', b: 'c15', seat: false }); v.check(loose && loose.truth.loose && get().analysis.flags.some((f) => /not seated/.test(f)), 'readings with the lenses loose are named');
const yLoose = get().sees().V.cards.green.y; get().seat(); const ySeated = get().sees().V.cards.green.y;
v.check(Math.abs(yLoose) > 0.15 && Math.abs(ySeated) < 0.03, `loose lenses throw the picture ${yLoose.toFixed(2)} cm off the axis; seated, ${ySeated.toFixed(3)}`);

/* A window that is not far enough away. */
fresh(); get().setTarget(60);
const p60 = pick(60); const near = take(get, { a: p60.a, b: p60.b, object: 'window' }); const far = take(get, { a: p60.a, b: p60.b, object: 'tree' });
v.check(near.F > far.F + 1.5 && near.truth.near && !far.truth.near, `for a long F the window reads ${near.F} cm and the tree ${far.F} cm: the window is not at infinity`);
v.check(get().analysis.flags.some((f) => /at infinity/.test(f)), 'and the notebook says so');

/* A coarse rule. */
fresh(); const coarse = take(get, { a: 'c10', b: 'c15', ruler: 0.5 }); v.check(coarse.truth.coarse === true && get().analysis.flags.some((f) => /least count/.test(f)), 'a 0.5 cm rule on a 6 cm distance is named');
v.check(MARKS.c10 === 10 && Object.keys(SHELF).length === 6, 'six lenses on the shelf');
v.done();
