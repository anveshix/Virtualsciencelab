/** XI-PHY-A06 — parallelogram law. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useGravesand } from './engine/useGravesand.js';
import { lean, resultantOf, solveKnot, status, threadAngles } from './engine/gravesand.js';

const v = verifier('XI-PHY-A06');
const get = () => useGravesand.getState();
const fresh = () => { get().reset(); get().clearNotebook(); };
const settle = () => get().advance(3);
fresh(); const W = get().hidden.W;
const t = solveKnot(120, 140, W);
v.close(resultantOf(120, 140, t.alpha + t.beta), W, 1e-6, 'the knot’s two angles close the parallelogram exactly on the weight');
v.close(lean(120, 140, t.alpha, t.beta), 0, 1e-9, 'and its diagonal is vertical');
v.check(solveKnot(50, 50, 150) === null && solveKnot(250, 50, 150) === null, 'no knot rests when the triangle will not close');
const pairs = [[100, 120], [140, 100], [120, 150], [90, 130]];
for (const [P, Q] of pairs) { get().setP(P); get().setQ(Q); settle(); get().tap(); settle(); get().mark(); get().record(); }
get().weigh();
const a = get().analysis;
v.check(a.n === 4 && status(get()) === 'balanced', `four independent settings (${a.n})`);
v.close(a.mean, W, 3, 'the mean diagonal is the weight of the body');
v.check(a.balance !== null && Math.abs(a.balance - W) < 3, 'the spring balance agrees');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
/* Untapped and unmirrored. */
fresh(); get().setMirror('off'); get().setEye('left'); get().setP(100); get().setQ(140); settle(); get().mark(); get().record();
const f = get().analysis.flags.join(' ');
v.check(/not tapped/.test(f) && /mirror/.test(f), 'skipping the tap and the mirror are both named');
/* Pulley friction leaves the knot elsewhere. */
fresh(); get().setP(110); get().setQ(130); settle(); const a1 = threadAngles(get()).alpha; get().pull(); settle(); const a2 = threadAngles(get()).alpha;
v.check(Math.abs(a1 - a2) > 0.05, `pulled and let go, the knot settles somewhere a little different (${a1.toFixed(2)}° → ${a2.toFixed(2)}°)`);
get().record();
v.check(get().message.key === 'unmarked' && get().rows.length === 0, 'nothing is written without marks');
get().setP(50); get().setQ(50); settle(); get().mark();
v.check(get().marks === null && status(get()) === 'dragged-down', 'too little on both sides: the body drags the knot down and nothing can be marked');
v.done();
