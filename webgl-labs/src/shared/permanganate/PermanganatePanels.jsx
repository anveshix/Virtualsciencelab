/**
 * The burette seen through a hand lens: the scale and the dark column of permanganate, drawn from the state. A dark
 * liquid hides the bottom of its meniscus, so the number to read is where the UPPER RIM of the dark meets the scale —
 * which stands a little above the true level — and the same rim must be read at the start and at the end. An eye
 * above or below the rim sees it shifted against the scale (parallax). Nothing in the picture says what the reading is.
 */
import { GLASS } from '../ui/kit.jsx';
import { rimReading } from './permanganate.js';

const TITLE = 'mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const H = 280; const W = 330; const PX = 140;          // 0.1 mL is 14 px
const X0 = 40; const X1 = 200;                          // the glass

export const EYE_WORDS = { above: 'above the rim — the scale seems to read low', level: 'level with the rim', below: 'below the rim — the scale seems to read high' };

/** The picture: `rim` is where the upper edge of the dark stands on the scale, in mL. */
export function BuretteGlass({ rim }) {
  const centre = Math.round(rim);
  const Y = (mL) => H / 2 + (mL - centre) * PX;
  const yRim = Y(rim);
  const lo = Math.floor((centre - H / 2 / PX) * 10); const hi = Math.ceil((centre + H / 2 / PX) * 10);
  const ticks = [];
  for (let k = lo; k <= hi; k += 1) {
    const v = k / 10; const y = Y(v); if (v < 0 || v > 50 || y < 2 || y > H - 2) continue;
    const whole = k % 10 === 0; const half = k % 5 === 0;
    ticks.push(<line key={k} data-ml={v.toFixed(1)} x1={X1 - (whole ? 62 : half ? 44 : 28)} x2={X1} y1={y} y2={y} stroke="#0f172a" strokeWidth={whole ? 1.8 : 1} />);
    if (whole) ticks.push(<text key={`t${k}`} x={X1 + 10} y={y + 5} fill="#e2e8f0" fontSize={17} fontWeight={700}>{v.toFixed(0)}</text>);
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-56 w-auto max-w-full rounded-lg border border-white/5 bg-black/40" role="img" aria-label="The burette scale and the upper rim of the permanganate, through a lens" data-probe="burette-glass" data-rim={yRim.toFixed(2)}>
      <defs>
        <linearGradient id="vl-dark" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#1a0526" /><stop offset="0.35" stopColor="#3b0f55" /><stop offset="1" stopColor="#12031c" /></linearGradient>
        <linearGradient id="vl-glass" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#dbeafe" stopOpacity="0.28" /><stop offset="0.5" stopColor="#f8fafc" stopOpacity="0.1" /><stop offset="1" stopColor="#dbeafe" stopOpacity="0.28" /></linearGradient>
      </defs>
      <rect x={X0} y={0} width={X1 - X0} height={H} fill="url(#vl-glass)" />
      <rect x={X0} y={yRim} width={X1 - X0} height={Math.max(0, H - yRim)} fill="url(#vl-dark)" />
      {/* The meniscus: the rim stands at the wall, the middle of the surface sags below it, out of sight in the dark. */}
      <path d={`M${X0} ${yRim} Q${(X0 + X1) / 2} ${yRim + 15} ${X1} ${yRim}`} fill="none" stroke="#a78bfa" strokeWidth={1.4} opacity={0.75} />
      <line data-rim-line x1={X0} x2={X1} y1={yRim} y2={yRim} stroke="#c4b5fd" strokeWidth={2.2} />
      <line x1={X0} x2={X0} y1={0} y2={H} stroke="#93c5fd" strokeWidth={1.2} opacity={0.6} />
      <line x1={X1} x2={X1} y1={0} y2={H} stroke="#93c5fd" strokeWidth={1.2} opacity={0.6} />
      {ticks}
      <desc>{`The upper rim of the dark liquid stands at ${(Math.round(rim * 20) / 20).toFixed(2)} mL on the scale, as seen`}</desc>
    </svg>
  );
}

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
