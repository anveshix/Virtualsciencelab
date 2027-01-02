/**
 * The capillary's mouth through a hand lens. Siwoloboff's reading is an event seen there — the bubbles stop and
 * the liquid runs back up the capillary — so it is drawn large from the engine's own numbers: the bubble rate,
 * how far the liquid has run back in, and how much liquid is left.
 */
const W = 260; const MOUTH = 150; const TUBE = [70, 190]; const CAP = [121, 139];
const rgb = (c) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v))).join(',')})`;

export function FusionTubeLens({ rate, intrusion, level, colour, streamed }) {
  const surface = MOUTH - 96 * level;
  /* A chain of n bubbles, each taking `period` to reach the surface, emits n / period a second: the rate. */
  const steady = Math.round(rate * 2) / 2;
  const n = steady > 0 ? Math.min(14, Math.max(1, Math.ceil(steady * 0.9))) : 0;
  const period = n ? n / steady : 0;
  const run = Math.min(1, Math.max(0, intrusion)) * 108;
  const state = n === 0 ? (intrusion <= 0.02 ? 'no bubbles' : streamed ? 'no bubbles — liquid has run back into the capillary' : 'no bubbles yet — liquid stands in the capillary')
    : steady < 2 ? 'an occasional bubble' : 'a rapid, continuous stream';
  return (
    <div className="mb-3 rounded-xl border border-white/5 bg-black/20 p-3">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">The capillary mouth through a lens</div>
      <svg viewBox={`0 0 ${W} 180`} className="h-36 w-full" role="img" aria-label="The capillary mouth in the fusion tube, magnified" data-probe="fusion-lens">
        {/* Out of the mouth, round the rim and up past the outside of the capillary to the surface. */}
        <style>{[-1, 1].map((side) => `@keyframes fl-rise${side > 0 ? 'r' : 'l'} { 0% { transform: translate(0px, 0px); } 16% { transform: translate(${side * 15}px, -5px); } 100% { transform: translate(${side * 19}px, ${surface - MOUTH - 3}px); } }`).join(' ')}</style>
        <rect x={0} y={0} width={W} height={180} rx={10} fill="#3b3320" />
        <path d={`M${TUBE[0]} ${surface} H${TUBE[1]} V158 q${-(TUBE[1] - TUBE[0]) / 2} 22 ${-(TUBE[1] - TUBE[0])} 0 Z`} fill={rgb(colour)} opacity={0.22} />
        <line x1={TUBE[0]} x2={TUBE[1]} y1={surface} y2={surface} stroke="#f1f5f9" strokeWidth={1.6} opacity={0.75} />
        <path d={`M${TUBE[0]} 6 V158 q${(TUBE[1] - TUBE[0]) / 2} 22 ${TUBE[1] - TUBE[0]} 0 V6`} fill="none" stroke="#cbd5e1" strokeWidth={2.5} opacity={0.7} />
        {run > 0.5 && <rect x={CAP[0] + 2} y={MOUTH - run} width={CAP[1] - CAP[0] - 4} height={run} fill={rgb(colour)} opacity={0.7} />}
        <path d={`M${CAP[0]} ${MOUTH} V20 q9 -12 18 0 V${MOUTH}`} fill="none" stroke="#f8fafc" strokeWidth={2.2} opacity={0.9} />
        {Array.from({ length: n }, (_, k) => (
          <circle key={`${n}-${k}`} cx={130} cy={MOUTH + 3} r={4.2} fill="#e0f2fe" fillOpacity={0.35} stroke="#f0f9ff" strokeWidth={1.4}
            style={{ animation: `fl-rise${k % 2 ? 'r' : 'l'} ${period}s linear ${-(k * period) / n}s infinite` }} />
        ))}
        <desc>{`Capillary mouth: ${state}; ${steady} bubbles a second`}</desc>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">{state}</div>
    </div>
  );
}
