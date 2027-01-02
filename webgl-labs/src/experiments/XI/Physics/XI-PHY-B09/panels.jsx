/** The results panel of XI-PHY-B09: what the rows come to, the flags they raise, and — after `reveal` — what the wire really was. */
import { makeResults } from '../../../../shared/sonometer/ResultsPanel.jsx';
import { WIRES } from '../../../../shared/sonometer/physics.js';

const EMPTY_TEXT = 'Strike the fork, slide the bridge until the rider is thrown, read both bridge edges and record; then change the load and do it again. l/√T, the line through the origin, the exponent of the law and the wire’s mass per unit length appear here, worked out from what you wrote down.';

function Truth({ a, t, wireId }) {
  const pct = (x, y) => `${(100 * Math.abs(x / y - 1)).toFixed(1)} % ${x >= y ? 'high' : 'low'}`;
  return (
    <>
      <div data-probe="truth-mu">Its diameter was {t.d.toFixed(3)} mm, not the {t.dMarked.toFixed(2)} mm marked on the reel, so {(t.mu * 1000).toFixed(3)} g m⁻¹ of {WIRES[wireId].label.toLowerCase()} lay on the box, where the marked diameter says {(t.muMarked * 1000).toFixed(3)}{Number.isFinite(a.mu) ? `; from your slope ${(a.mu * 1000).toFixed(3)} (${pct(a.mu, t.mu)})` : ''}.</div>
      <div className="mt-1" data-probe="truth-slope">For this wire at this fork l/√T was {t.slope.toFixed(3)} cm/√N{Number.isFinite(a.slope) ? `; your line through the origin gave ${a.slope.toFixed(3)} (${pct(a.slope, t.slope)})` : ''}. The hanger really weighed {t.hanger.toFixed(0)} g.</div>
      <div className="mt-1" data-probe="truth-yield">It yields at a tension of {t.Ty.toFixed(1)} N, a total load of {t.yieldKg.toFixed(2)} kg: beyond that it creeps longer and thinner and does not come back.</div>
    </>
  );
}
export const Results = makeResults({ empty: EMPTY_TEXT, Truth });
