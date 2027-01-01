/** XI-PHY-ACT-A2 — principle of moments. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useMoments } from './engine/useMoments.js';
import { endDrop, level, moment } from './engine/moments.js';

const v = verifier('XI-PHY-ACT-A2');
const get = () => useMoments.getState();
const settle = () => get().advance(8);
/** Slide `key` until the rule lies level, by halving. */
const balance = (setter, key, lo, hi) => {
  let a = lo; let b = hi;
  for (let i = 0; i < 24; i += 1) { const m = +((a + b) / 2).toFixed(2); get()[setter](m); if (moment(get()) > 0) { if (key === 'knife') a = m; else b = m; } else if (key === 'knife') b = m; else a = m; }
  const mid = (a + b) / 2;
  const best = [mid - 0.1, mid - 0.05, mid, mid + 0.05, mid + 0.1].map((x) => { get()[setter](+x.toFixed(1)); return [Math.abs(moment(get())), +x.toFixed(1)]; }).sort((p, q) => p[0] - q[0])[0][1];
  get()[setter](best); settle();
};
get().reset(); get().clearNotebook();
const h = get().hidden;
settle();
v.check(!level(get()) && Math.sign(endDrop(get())) === Math.sign(h.cg - 50), 'with the edge at 50 cm the bare rule tips to the side of its centre of gravity');
balance('setKnife', 'knife', 45, 55);
v.close(get().knife, h.cg, 0.16, 'balanced, the edge stands at the centre of gravity');
v.check(level(get()), 'and the rule is level');
get().noteCg();
v.close(get().cgNoted, h.cg, 0.16, 'the noted place is the centre of gravity');
get().setHang('both');
const rows = [[50, 30], [100, 20], [20, 40], [100, 10]];
for (const [M, xu] of rows) {
  get().setKnown(M); get().setUnknownAt(xu); balance('setKnownAt', 'xk', get().knife + 0.5, 100); get().record();
}
const a = get().analysis;
v.check(a.n === 4, `four level balances (${a.n}; rows ${get().rows.map((r) => r.level).join(',')})`);
v.close(a.mean, h.unknownG, 1.2, 'the mean of M d2 / d1 is the unknown’s mass, within the loops and the reading');
v.check(!a.flags.some((f) => /centre of gravity|50 cm|side/.test(f)), 'a careful run carries no blame');
/* Wrong knife edge. */
get().clearNotebook(); get().setKnown(100); get().setKnife(h.cg + 4); get().setUnknownAt(30); balance('setKnownAt', 'xk', get().knife + 0.5, 100); get().record();
v.check(/not at the centre of gravity/.test(get().analysis.flags.join(' ')), 'moving the edge off the centre of gravity is named');
v.check(Math.abs(get().analysis.mean - h.unknownG) > 2, `and it spoils the mass (${get().analysis.mean.toFixed(1)} g)`);
/* Tilted rule is not a balance. */
get().clearNotebook(); get().setKnife(h.cg); get().setKnownAt(95); get().setUnknownAt(45); settle(); get().record();
v.check(get().rows[0]?.level === 'tilted' && get().analysis.n === 0, 'a tilted rule gives a row that is not used');
get().clearNotebook(); get().setHang('unknown'); get().record();
v.check(get().rows.length === 0 && get().message.key === 'hang', 'one body alone is not a balance');
v.done();
