/** XI-PHY-ACT-A3 — graphs with error bars. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useGraph } from './engine/useGraph.js';
import { bestRuler, scales } from './engine/graph.js';

const v = verifier('XI-PHY-ACT-A3');
const get = () => useGraph.getState();
const plot = (dataset) => { get().clearNotebook(); get().setDataset(dataset); for (let i = 0; i < 6; i += 1) get().record(); };
const lay = () => { const b = bestRuler(get()); get().setLeft(Math.max(0, b.left)); get().setRight(b.right); };

get().reset(); plot('springLoad');
v.check(get().rows.length === 6, 'six points go on the paper');
get().record();
v.check(get().rows.length === 6 && get().message.key === 'all', 'and no seventh');
v.check(scales(get()).ux === 20 && scales(get()).uy === 0.5, `sensible scales: ${scales(get()).ux} g and ${scales(get()).uy} cm to the cm`);
v.check(get().analysis.used > 0.5, `a filling scale spreads the points (${(get().analysis.used * 100).toFixed(0)} %)`);
lay(); get().takeSlope();
const r = get().analysis.result;
v.close(r.slope, 0.0182, 0.0008, 'the slope read off the best line is the spring’s');
v.check(r.within === 6, `the line passes within every error bar (${r.within}/6)`);
get().setYScale('quarter');
v.check(get().analysis.used < 0.5 && /corner/.test(get().analysis.flags.join(' ')), 'a cramped scale is named');
get().setYScale('fill'); get().setMethod('ends'); get().takeSlope();
v.check(/two of your measurements/.test(get().analysis.flags.join(' ')), 'a slope from two readings is named');
get().setMethod('line');
plot('resistance'); lay(); get().takeSlope();
v.close(get().analysis.result.slope, 4.7, 0.2, 'resistance from the free line');
v.check(get().analysis.result.intercept > 0.08, `and the voltmeter’s zero error shows as the intercept (${get().analysis.result.intercept.toFixed(3)} V)`);
const free = get().analysis.result.slope;
get().setOrigin('forced'); lay(); get().takeSlope();
v.check(/forcing/.test(get().analysis.flags.join(' ')), 'forcing it through zero is named');
v.check(get().right > 0 && free > 0, 'both lines drawn');
get().setOrigin('free'); plot('thermistor'); lay(); get().takeSlope();
v.check(/curved/.test(get().analysis.flags.join(' ')) && get().analysis.result.within < 5, `a straight line cannot fit the thermistor (${get().analysis.result.within}/6 within bars)`);
get().setDataset('pendulum'); get().record();
v.check(get().message.key === 'mixed', 'a second data set needs a fresh sheet');
plot('pendulum'); lay(); get().takeSlope();
v.close((4 * Math.PI ** 2) / get().analysis.result.slope, 9.8, 0.4, 'g from the slope of T² against L');
v.done();
