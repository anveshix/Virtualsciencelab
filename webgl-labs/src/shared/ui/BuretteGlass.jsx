/**
 * The burette through a hand lens: the scale on the front of the tube and the meniscus to read against it, drawn from
 * the state. A clear solution is read at the bottom of its curve; a dark one (permanganate) hides the bottom, so its
 * upper rim is read instead. Nothing in the picture says what the reading is.
 */
import { GLASS } from './kit.jsx';

const H = 280; const W = 330; const PX = 140;          // 0.1 mL is 14 px
const X0 = 40; const X1 = 200;                          // the glass
const SAG = 15;                                         // how far the middle of a clear surface hangs below its edge at the wall

/** `rim` is the mark, in mL, at which the edge to be read stands: the bottom of a clear meniscus, the upper rim of a dark one. */
export function BuretteGlass({ rim, clear = false }) {
  const centre = Math.floor(rim) + 0.5;                 // a numbered line above the meniscus and one below it
  const Y = (mL) => H / 2 + (mL - centre) * PX;
  const yRim = Y(rim); const mid = (X0 + X1) / 2;
  const lo = Math.floor((centre - H / 2 / PX) * 10); const hi = Math.ceil((centre + H / 2 / PX) * 10);
  const ticks = [];
  for (let k = lo; k <= hi; k += 1) {
    const v = k / 10; const y = Y(v); if (v < 0 || v > 50 || y < 2 || y > H - 2) continue;
    const whole = k % 10 === 0; const half = k % 5 === 0;
    ticks.push(<line key={k} data-ml={v.toFixed(1)} x1={X1 - (whole ? 62 : half ? 44 : 28)} x2={X1} y1={y} y2={y} stroke="#0f172a" strokeWidth={whole ? 1.8 : 1} />);
    if (whole) ticks.push(<text key={`t${k}`} x={X1 + 10} y={y + 5} fill="#e2e8f0" fontSize={17} fontWeight={700}>{v.toFixed(0)}</text>);
  }
  const what = clear ? 'bottom of the meniscus of the clear solution' : 'upper rim of the dark liquid';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-56 w-auto max-w-full rounded-lg border border-white/5 bg-black/40" role="img" aria-label={`The burette scale and the ${what}, through a lens`} data-probe="burette-glass" data-rim={yRim.toFixed(2)}>
      <defs>
        <linearGradient id="vl-dark" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#1a0526" /><stop offset="0.35" stopColor="#3b0f55" /><stop offset="1" stopColor="#12031c" /></linearGradient>
        <linearGradient id="vl-glass" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#dbeafe" stopOpacity="0.28" /><stop offset="0.5" stopColor="#f8fafc" stopOpacity="0.1" /><stop offset="1" stopColor="#dbeafe" stopOpacity="0.28" /></linearGradient>
      </defs>
      {clear ? (
        <>
          {/* A white card behind the tube, as at a real bench, so the curve shows dark against it. */}
          <rect x={X0} y={0} width={X1 - X0} height={H} fill="#e5e7eb" />
          <path d={`M${X0} ${yRim - SAG} Q${mid} ${yRim + SAG} ${X1} ${yRim - SAG} V${H} H${X0} Z`} fill="#93c5fd" opacity={0.42} />
          <path data-rim-line d={`M${X0} ${yRim - SAG} Q${mid} ${yRim + SAG} ${X1} ${yRim - SAG}`} fill="none" stroke="#0f172a" strokeWidth={2.6} />
        </>
      ) : (
        <>
          <rect x={X0} y={0} width={X1 - X0} height={H} fill="url(#vl-glass)" />
          <rect x={X0} y={yRim} width={X1 - X0} height={Math.max(0, H - yRim)} fill="url(#vl-dark)" />
          {/* The meniscus: the rim stands at the wall, the middle of the surface sags below it, out of sight in the dark. */}
          <path d={`M${X0} ${yRim} Q${mid} ${yRim + SAG} ${X1} ${yRim}`} fill="none" stroke="#a78bfa" strokeWidth={1.4} opacity={0.75} />
          <line data-rim-line x1={X0} x2={X1} y1={yRim} y2={yRim} stroke="#c4b5fd" strokeWidth={2.2} />
        </>
      )}
      <line x1={X0} x2={X0} y1={0} y2={H} stroke="#93c5fd" strokeWidth={1.2} opacity={0.6} />
      <line x1={X1} x2={X1} y1={0} y2={H} stroke="#93c5fd" strokeWidth={1.2} opacity={0.6} />
      {ticks}
      <desc>{`The ${what} stands at ${(Math.round(rim * 20) / 20).toFixed(2)} mL on the scale, as seen`}</desc>
    </svg>
  );
}

/** The panel for a colourless titrant. `level` is the mark the liquid stands at, in mL: the same number the 3D column is drawn from. */
export function ClearBuretteLens({ useStore, level }) {
  const mL = useStore(level);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="burette-window">
      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
        <span>The burette through a lens</span><span className="normal-case tracking-normal text-slate-500">0.1 mL divisions</span>
      </div>
      <BuretteGlass rim={mL} clear />
      <div className="mt-2 text-[11px] leading-snug text-slate-400">Read the <span className="text-sky-200">bottom of the meniscus</span> against the scale, eye level with it, to half a division. The scale runs from 0 at the top.</div>
    </div>
  );
}
