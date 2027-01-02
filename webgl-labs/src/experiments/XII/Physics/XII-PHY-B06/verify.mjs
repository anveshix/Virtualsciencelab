/** XII-PHY-B06 — travelling microscope on a slab, on the store. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { MICRO, SLABS, apparentDepth, blurOf, follow, lowest, muOf, thicknessAt, view } from './engine/microscope.js';
import { useLab } from './engine/useMicroscope.js';
import { careful, focus } from './robot.mjs';

const v = verifier('XII-PHY-B06');
const get = () => useLab.getState();

/* The optics: what the rays do puts the image of the cross at the top face minus the apparent depth. */
for (const k of Object.keys(SLABS)) { const mu = muOf(k); const t = thicknessAt(k, 2); v.close(t / apparentDepth(t, mu), mu, 0.005, `${k}: real over apparent depth gives μ = ${mu.toFixed(3)} to half a per cent`); }
v.check(blurOf(0, 0.006) < blurOf(0.003, 0.006) + 1e-9 && blurOf(0.003, 0.006) < 0.5 && blurOf(0.012, 0.006) > 2 && blurOf(0.05, 0.006) === 16, 'blur is flat over the depth of field and grows beyond it');
v.check(follow(5, 5.002, 0.004) === 5 && follow(5, 5.01, 0.004) === 5.006 && follow(5, 4.99, 0.004) === 4.99, 'the carriage lags the screw by the slack when the direction reverses');

/* The bench. */
get().reset(); get().clearNotebook();
v.check(get().record() === null && get().message.key === 'noreads', 'nothing to record before anything is read');
get().setTarget('b'); get().readIt(); v.check(get().message.key === 'nolayer', 'the cross through the slab cannot be read with no slab on');
get().setTarget('c'); get().readIt(); v.check(get().reads[2].c === null, 'nor the powder before it is dusted');
get().dust(); v.check(get().setup === 'bare' && get().message.key === 'dust', 'dusting needs the slab on first');
get().setStep(1); for (let k = 0; k < 12; k += 1) get().move(-1);
v.check(get().objective === 'marked' && get().message.key === 'bump', 'winding down without looking puts the objective on the paper and marks it');
const lim = lowest(get()); v.close(get().c, lim, 1e-9, 'and the carriage stops at the paper');
get().reset(); get().setStep(1); while (get().c > lowest(get()) + 0.2) get().move(-1); get().place(); v.check(get().setup === 'bare' && get().message.key === 'clearance', 'a slab cannot be laid under an objective that is too low');

/* Slack: reversing does nothing for the first few thousandths. */
get().reset(); get().setStep(0.1); while (get().c > 5) get().move(-1); get().setStep(0.001);
const c0 = get().c; get().move(1); v.check(get().c === c0, 'the first press after reversing does not move the carriage');
for (let k = 0; k < 8; k += 1) get().move(1); v.check(get().c > c0 + 0.001, 'and a few more take up the slack and move it');

/* Focus: the flat top of the blur, and the layers. */
get().reset(); get().setStep(1); while (get().c > 6) get().move(-1);
const cA = focus(get(), 'a'); v.check(view(get()).a.off < 0.62, `a centred focus on the cross is inside the flat top (${view(get()).a.off.toFixed(2)} of the depth of field)`);
get().readIt(); const Ra = get().reads[2].a; v.close(Ra, cA, 0.0011, 'the vernier reads where the carriage is, to its least count');
get().setStep(1); get().move(1); get().place(); v.check(get().setup === 'covered', 'the slab goes on with the objective clear');
v.check(view(get()).a.here === false && view(get()).b.here === true, 'the cross is now seen through the slab');
const cB = focus(get(), 'b'); v.check(cB > cA + 0.25 && cB < cA + 0.5, `the cross seen through 1 cm of crown glass is raised by about a third of a centimetre (${(cB - cA).toFixed(3)} cm)`);

/* Careful work, three points. */
let a = careful(get);
v.check(a.used === 3 && !a.flags.length, `a careful run gives three clean sets (${a.flags.join(' | ')})`);
v.close(a.mu, 1.5176, 0.015, `μ for the crown slab (${a.mu.toFixed(3)})`);
v.close(a.rise, 1 - 1 / 1.5176, 0.01, `the mark rises by a third of the thickness (${a.rise.toFixed(3)})`);
v.check(a.kind === 'crown', 'and the notebook calls it crown');
a = careful(get, { slab: 'flint10' }); v.close(a.mu, 1.622, 0.02, `flint glass reads higher (${a.mu.toFixed(3)})`); v.check(a.kind === 'flint', 'and flint');
a = careful(get, { slab: 'crown15' }); v.close(a.mu, 1.5176, 0.02, `a thicker slab of the same glass gives the same μ (${a.mu.toFixed(3)})`);
v.check(Math.abs(get().rows[0].real - 1.5) < 0.02, `and a real thickness of 1.5 cm (${get().rows[0].real})`);
a = careful(get, { micro: 'lc01' }); v.check(a.flags.some((f) => /reads only to 0.01 cm/.test(f)), 'the coarse vernier is named');
a = careful(get, { powder: 'heavy' }); v.check(a.flags.some((f) => /thick dusting/.test(f)) && a.mu < 1.512, `a heavy dusting pulls μ towards 1 (${a.mu.toFixed(3)} against 1.518)`);
a = careful(get, { points: [2] }); v.check(a.flags.some((f) => /Only 1 complete set/.test(f)), 'one set is too few');
a = careful(get, { points: [2], passes: 3 }); v.check(a.n === 3 && a.flags.some((f) => /same point/.test(f)), 'three sets at one point are named');

/* A mix-up: reading the powder as the cross. */
get().reset(); get().clearNotebook(); get().setStep(1); while (get().c > 6) get().move(-1); focus(get(), 'a'); get().readIt(); get().setStep(1); get().move(1); get().place(); focus(get(), 'b'); get().readIt(); get().setStep(1); get().move(1); get().dust();
focus(get(), 'b'); get().setTarget('c'); get().readIt(); get().record(); v.check(get().rows[0].ok === false && get().analysis.flags.some((f) => /wrong layer/.test(f)), 'a reading of the cross passed off as the powder breaks the order and is left out');
v.done();
