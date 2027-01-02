/**
 * The permanganate burette through a lens. The dark liquid hides the bottom of its meniscus, so the number to read is
 * where the UPPER RIM of the dark meets the scale — which stands a little above the true level — and the same rim must be
 * read at the start and at the end. An eye above or below the rim sees it shifted against the scale (parallax).
 */
import { GLASS } from '../ui/kit.jsx';
import { BuretteGlass } from '../ui/BuretteGlass.jsx';
import { rimReading } from './permanganate.js';

const TITLE = 'mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

export const EYE_WORDS = { above: 'above the rim — the scale seems to read low', level: 'level with the rim', below: 'below the rim — the scale seems to read high' };

export function makePermanganatePanels(useStore) {
  function BuretteWindow() {
    const level = useStore((s) => s.r0 + s.delivered); const eye = useStore((s) => s.eye);
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="burette-window">
        <div className={TITLE}><span>The burette through a lens</span><span className="normal-case tracking-normal text-slate-500">0.1 mL divisions</span></div>
        <BuretteGlass rim={rimReading(level, eye)} />
        <div className="mt-2 space-y-1 text-[11px] leading-snug text-slate-400">
          <div>Read the <span className="text-violet-200">upper rim</span> of the dark liquid against the scale, to half a division. The bottom of the meniscus is hidden.</div>
          <div className="text-slate-300" data-probe="eye-caption">Your eye is {EYE_WORDS[eye]}.</div>
          <div className="text-slate-500">Read the initial and the final reading the same way.</div>
        </div>
      </div>
    );
  }
  return { BuretteWindow };
}
