/** The results panel of XII-PHY-A06: what the rows come to, the flags they raise, and — after `reveal` — what the mains and the wire really were. */
import { makeResults } from '../../../../shared/sonometer/ResultsPanel.jsx';
import { WIRES } from '../../../../shared/sonometer/physics.js';

const EMPTY_TEXT = 'Switch on through the transformer, slide the bridge until the rider is thrown, read both bridge edges and record; do it for four loads. The driven frequency from each, the mains frequency once you divide, its error against 50 Hz and the same frequency from the graph appear here, worked out from what you wrote down.';

function Truth({ a, t, wireId }) {
  return (
    <>
      <div data-probe="truth-mains">The mains was {t.mainsMean.toFixed(2)} Hz on average while you took your readings (between {t.mainsMin.toFixed(2)} and {t.mainsMax.toFixed(2)}: the grid wanders by a tenth of a hertz or so){Number.isFinite(a.mains) ? `; yours is ${a.mains.toFixed(1)}, ${Math.abs(a.mains - t.mainsMean).toFixed(2)} Hz ${a.mains >= t.mainsMean ? 'high' : 'low'}` : ''}.</div>
      <div className="mt-1" data-probe="truth-mu">The wire’s diameter was {t.d.toFixed(3)} mm, not the {t.dMarked.toFixed(2)} mm marked on the reel, so {(t.mu * 1000).toFixed(3)} g m⁻¹ of {WIRES[wireId].label.toLowerCase()} lay on the box where the marked diameter says {(t.muMarked * 1000).toFixed(3)}: your frequencies, worked out with the marked one, are {(100 * (Math.sqrt(t.mu / t.muMarked) - 1)).toFixed(2)} % {t.mu >= t.muMarked ? 'high' : 'low'} for that alone.</div>
    </>
  );
}
export const Results = makeResults({ empty: EMPTY_TEXT, Truth });
