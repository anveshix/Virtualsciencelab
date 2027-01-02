/** What the travelling microscope shows: the meniscus in the tube, or the pointer touching the free surface, under the cross-wires. */
import { GLASS } from '../ui/kit.jsx';
import { FIELD } from './createCapillary.js';
import { LIQUIDS } from './physics.js';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

export function makeFieldView(kit) {
  return function FieldView({ useStore }) {
    useStore((s) => `${s.coarse}|${s.fine}|${s.h.toFixed(4)}|${s.tube}|${s.liquid}|${s.conc}`);
    const s = useStore.getState();
    const at = kit.z(s); const ppc = 110 / FIELD; const men = kit.meniscusAt(s); const liquid = LIQUIDS[kit.liquidNow(s)];
    const y = (zc) => 130 - (zc - at) * ppc;
    const seesMen = Math.abs(men - at) <= FIELD * 1.2; const seesSurf = Math.abs(s.hidden.surface - at) <= FIELD * 1.2;
    const convex = kit.liquidNow(s) === 'mercury'; const m = y(men);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={HEAD}>Through the travelling microscope</div>
        <svg viewBox="0 0 320 260" className="mx-auto w-4/5 rounded-full border border-white/10 bg-slate-950" role="img" aria-label="Microscope field" data-probe="field">
          <desc>{seesMen ? 'The meniscus is in view' : seesSurf ? 'The pointer is in view' : 'Nothing in view'}</desc>
          {seesMen ? (
            <g>
              <rect x={115} y={0} width={4} height={260} fill="#bae6fd" opacity={0.5} />
              <rect x={201} y={0} width={4} height={260} fill="#bae6fd" opacity={0.5} />
              <path data-meniscus={m} d={convex ? `M119,${m + 30} Q160,${m - 30} 201,${m + 30} L201,260 L119,260 Z` : `M119,${m - 30} Q160,${m + 30} 201,${m - 30} L201,260 L119,260 Z`} fill={liquid.colour} opacity={0.75} />
            </g>
          ) : null}
          {seesSurf ? (
            <g>
              <rect x={0} y={y(s.hidden.surface)} width={320} height={260} fill={liquid.colour} opacity={0.35} />
              <path data-pointer={y(s.hidden.surface)} d={`M150,0 L170,0 L160,${y(s.hidden.surface)} Z`} fill="#cbd5e1" />
            </g>
          ) : null}
          <line x1={0} x2={320} y1={130} y2={130} stroke="#fbbf24" strokeWidth={1} />
          <line x1={160} x2={160} y1={0} y2={260} stroke="#fbbf24" strokeWidth={0.6} />
        </svg>
      </div>
    );
  };
}
