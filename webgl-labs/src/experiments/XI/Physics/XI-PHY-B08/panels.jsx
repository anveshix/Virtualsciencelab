/** The results panel of XI-PHY-B08: what the rows come to, the flags they raise, and — after `reveal` — what the wire really was. */
import { makeResults } from '../../../../shared/sonometer/ResultsPanel.jsx';
import { WIRES } from '../../../../shared/sonometer/physics.js';

const EMPTY_TEXT = 'Strike a fork, slide the bridge until the rider is thrown, read both bridge edges and record: f × l, the wave speed and the wire’s mass per unit length appear here, worked out from what you wrote down.';

function Truth({ a, t, wireId }) {
  return (
    <>
      <div data-probe="truth-v">Waves ran along it at {t.v.toFixed(1)} m s⁻¹ (yours {Number.isFinite(a.v) ? a.v.toFixed(1) : '—'}{Number.isFinite(a.v) ? `: ${(100 * Math.abs(a.v / t.v - 1)).toFixed(1)} % ${a.v >= t.v ? 'high' : 'low'}` : ''}), so f × l should have been {t.flHalf.toFixed(0)} Hz cm for it.</div>
      <div className="mt-1" data-probe="truth-mu">Its diameter was {t.d.toFixed(3)} mm, not the {t.dMarked.toFixed(2)} mm marked on the reel, so {(t.mu * 1000).toFixed(3)} g m⁻¹ of {WIRES[wireId].label.toLowerCase()} lay on the box, where the marked diameter says {(t.muMarked * 1000).toFixed(3)}{Number.isFinite(a.mu) ? `; your reading gave ${(a.mu * 1000).toFixed(3)}` : ''}. The tension was {t.T.toFixed(3)} N for a nominal {t.Tnominal.toFixed(3)} N (the weights are each a little off their mark, and a dry pulley holds the wire back).</div>
    </>
  );
}
export const Results = makeResults({ empty: EMPTY_TEXT, Truth });
