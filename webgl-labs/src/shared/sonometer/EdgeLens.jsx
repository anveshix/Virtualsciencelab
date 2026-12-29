/** The lenses of a sonometer: each looks down on the inner edge of one bridge against the scale, from where the eye is. */
import { GLASS } from '../ui/kit.jsx';
import { parallax, X_LEFT } from './physics.js';

export const PX = 10; const HAIR = 150;
const HEAD = 'mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400';

/**
 * One bridge's edge against the scale. The edge is a line at the middle of the lens; the ticks of the scale (to the millimetre, a number at every centimetre) slide past it as the bridge
 * moves. The edge stands 24 mm above the scale, so unless the eye is straight above it, it seems to stand off to one side of where it is: the ticks shift under it by that.
 */
export function EdgeLens({ useStore, side, title }) {
  const span = useStore((s) => s.span); const eye = useStore((s) => s.eye);
  const at = side === 'left' ? X_LEFT : X_LEFT + span; const x = at + parallax(eye, at);   // m: where the edge seems to stand on the scale
  const app = x * 1000;
  const ticks = [];
  for (let mm = Math.floor(app - 16); mm <= Math.ceil(app + 16); mm += 1) {
    const px = HAIR + (mm - app) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
    ticks.push(<line key={mm} data-mm={mm} x1={px} x2={px} y1={64} y2={64 + (ten ? 30 : five ? 21 : 13)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
    if (ten) ticks.push(<text key={`t${mm}`} x={px} y={126} fontSize={19} fontWeight={600} textAnchor="middle" fill="#1b1b1b">{mm / 10}</text>);
  }
  const body = side === 'left' ? <rect x={0} y={0} width={HAIR} height={100} fill="#3a3f4a" /> : <rect x={HAIR} y={0} width={150} height={100} fill="#3a3f4a" />;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>{title}</div>
      <svg viewBox="0 0 300 140" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label={`${side} bridge edge against the scale`} data-probe={`edge-${side}`} data-hair-x={HAIR}>
        <rect x={0} y={54} width={300} height={86} fill="#e8dcb8" />
        {ticks}
        {body}
        <rect x={side === 'left' ? HAIR - 3 : HAIR} y={0} width={3} height={100} fill="#c9ced6" />
        <desc>{`${side} bridge edge at ${(app / 10).toFixed(2)} cm of the scale, eye ${eye}`}</desc>
      </svg>
    </div>
  );
}
export default EdgeLens;
