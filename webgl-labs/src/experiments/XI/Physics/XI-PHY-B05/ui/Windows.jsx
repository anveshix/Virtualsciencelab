/** The close view of the band being watched, and the screw gauge. */
import { GLASS } from '../../../../../shared/ui/kit.jsx';
import { DialLens, ScaleLens } from '../../../../../shared/station/lens.jsx';
import { parallaxOf } from '../../../../../shared/station/createStation.js';
import { LIQUIDS, lowerDepth, upperDepth } from '../engine/stokes.js';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const HALF = 3;                                                                                     // cm shown above and below the band

/** Where the ball appears in the window: cm below the watched band, the eye's offset included. */
export const seenOffset = (s) => {
  const mark = s.watch === 'zero' ? upperDepth(s) : lowerDepth(s);
  return (s.y - mark) * 100 + parallaxOf(s.eye, 0.3);
};

export function MarkWindow({ useStore }) {
  useStore((s) => `${s.y.toFixed(4)}|${s.watch}|${s.drop}|${s.upper}|${s.fall}|${s.eye}|${s.liquid}|${s.ball}`);
  const s = useStore.getState(); const off = seenOffset(s); const near = s.released && s.drop !== 'floating' && Math.abs(off) <= HALF;
  const Y = 80 + (off / HALF) * 75; const which = s.watch === 'zero' ? 'upper' : 'lower';
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>At the {which} band</div>
      <svg viewBox="0 0 320 160" className="w-full rounded-lg border border-white/10 bg-slate-950" role="img" aria-label="Band window" data-probe="band-window">
        <desc>{near ? `The sphere is ${off < 0 ? 'above' : 'below'} the band` : 'No sphere near the band'}</desc>
        <rect x={60} y={0} width={200} height={160} fill={LIQUIDS[s.liquid].colour} opacity={0.18} />
        <line x1={60} x2={60} y1={0} y2={160} stroke="#94a3b8" strokeWidth={2} />
        <line x1={260} x2={260} y1={0} y2={160} stroke="#94a3b8" strokeWidth={2} />
        <rect x={56} y={77} width={208} height={6} fill="#f59e0b" opacity={0.85} />
        {near ? <circle cx={s.release === 'wall' ? 86 : 160} cy={Y} r={9} fill="#e2e8f0" stroke="#475569" data-off={off.toFixed(3)} /> : null}
        <text x={12} y={14} fontSize={11} fill="#94a3b8">−{HALF} cm</text>
        <text x={12} y={154} fontSize={11} fill="#94a3b8">+{HALF} cm</text>
      </svg>
    </div>
  );
}

export function Gauge({ useStore }) {
  const v = useStore((s) => s.gauge);
  if (v === null) return <div className={`${GLASS} mb-3 p-3 text-xs text-slate-400`} data-probe="gauge">Screw gauge: press the button to close it on the sphere.</div>;
  const sleeve = Math.floor(v * 2 + 1e-9) / 2; const thimble = Math.round((v - sleeve) * 100);
  return (
    <div data-probe="gauge">
      <ScaleLens value={sleeve} major={1} minor={0.5} span={2} unit="mm" title="Screw gauge sleeve" probe="sleeve-lens" digits={0} />
      <DialLens value={thimble} min={0} max={50} major={5} minor={1} unit="× 0.01 mm" title="Thimble" probe="thimble-lens" sweep={360} digits={0} />
    </div>
  );
}
