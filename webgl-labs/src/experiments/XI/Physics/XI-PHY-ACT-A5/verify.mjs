/** XI-PHY-ACT-A5 — projectile range. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useProjectile } from './engine/useProjectile.js';
import { rangeOf } from './engine/projectile.js';

const v = verifier('XI-PHY-ACT-A5');
const get = () => useProjectile.getState();
/* The integrator against the vacuum formula (drag off by making the ball very dense is not possible here, so compare the shape). */
const r30 = rangeOf(5.4, 30).R; const r60 = rangeOf(5.4, 60).R; const r45 = rangeOf(5.4, 45).R;
v.check(r45 > r30 && r45 > r60, `45° goes farthest (${r30.toFixed(2)}, ${r45.toFixed(2)}, ${r60.toFixed(2)} m)`);
v.close(r30, r60, 0.03, 'complementary angles nearly match, the air shifting them a little');
v.close(r45, (5.4 * 5.4) / 9.81, 0.07, 'and R is close to u² / g, a touch short for drag');
get().reset(); get().clearNotebook(); get().setScrew(-get().hidden.tilt);
const shoot = () => { get().fire(); get().advance(2.5); get().note(); };
get().record(); v.check(get().message.key === 'no-shot', 'nothing to write before a shot');
for (const a of [15, 30, 45, 60, 75]) { get().setAngle(a); shoot(); shoot(); }
let a = get().analysis; const g = a.groups[0];
v.check(a.n === 10 && g.angles === 5, `ten shots at five angles (${a.n})`);
v.close(g.u, get().hidden.speed[2], 0.15, 'the launch speed recovered from the ranges is the spring’s, within drag and scatter');
v.check(g.best.angle === 45 && g.pairs.length >= 1, `the longest range is at 45° and there is a complementary pair (${g.pairs.length})`);
v.check(g.means.every((m) => !(m.spread > 0.08)), 'shots at one angle scatter by a few centimetres');
v.check(!a.flags.some((f) => /level|side|complementary|Repeat|five/.test(f)), `a careful run carries no blame (${a.flags.join(' | ')})`);
get().record(); v.check(get().message.key === 'read' || get().rows.length === 10, 'the same mark is not written twice');
get().reset(); get().clearNotebook(); get().setAngle(30); shoot(); get().setAngle(60); shoot();
v.check(/not level/.test(get().analysis.flags.join(' ')), 'an unlevelled base is named');
get().fire(); get().fire();
v.check(get().message.key === 'flying', 'a second shot cannot leave while the first is in the air');
v.done();
