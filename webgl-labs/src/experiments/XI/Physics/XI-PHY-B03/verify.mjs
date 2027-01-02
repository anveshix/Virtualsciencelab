/** XI-PHY-B03 — Boyle's law. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useBoyle } from './engine/useBoyle.js';
import { CFG, column, difference, levels } from './engine/boyle.js';

const v = verifier('XI-PHY-B03');
const get = () => useBoyle.getState();
const at = (limb) => { get().setLimb(limb); get().advance(20); get().wait(); get().record(); };
get().reset(); get().clearNotebook(); const h = get().hidden;
const l = levels(get());
v.close((h.H + l.h) * (CFG.top - l.closed) * CFG.area, h.K, 1e-6, 'the mercury settles where PV = K exactly');
v.check(difference(get(), 100) > 40 && difference(get(), 40) < -25, 'raising the open limb compresses, lowering it expands');
get().readBarometer();
for (const limb of [40, 50, 60, 70, 82, 92, 100]) at(limb);
const a = get().analysis;
v.check(a.n === 7, 'seven readings');
v.close(a.mean, h.K, h.K * 0.012, 'the mean PV is the gas constant of the trapped air');
v.check(a.spread < 2.5, `PV holds to ${a.spread.toFixed(1)} %`);
v.close(a.slope, h.K, h.K * 0.015, 'and P against 1/V is a line of that slope through the origin');
v.check(!a.flags.some((f) => /barometer|temperature|above or below|Spread|six/.test(f)), `a careful run is not faulted (${a.flags.join(' | ')})`);
/* Quick compression. */
get().setLimb(40); get().advance(20); get().wait(); get().setMove('quickly'); get().setLimb(95); get().advance(1.2);
const L1 = column(get()); get().record(); get().wait(); const L2 = column(get());
v.check(get().rows.at(-1).truth.warm > 0.02 && L1 - L2 > 0.15, `squeezed quickly the gas is warm and the column still creeping (${L1.toFixed(2)} → ${L2.toFixed(2)} cm)`);
v.check(/temperature/.test(get().analysis.flags.join(' ')), 'and the notebook says so');
get().clearNotebook(); get().reset(); get().record();
v.check(/barometer/.test(get().analysis.flags.join(' ')), 'an unread barometer is named');
v.done();
