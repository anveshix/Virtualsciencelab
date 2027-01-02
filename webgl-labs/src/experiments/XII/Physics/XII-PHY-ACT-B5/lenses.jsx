/** The screen and the ruler: the pattern as it looks in this room, the two cursors, and a lens on the ruler at the cursor being read. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { parallaxOf } from '../../../../shared/station/createStation.js';
import { N_PIX, ROOMS, SOURCES, cursorAt, frame, profile, visibility } from './engine/slit.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
const W = 340; const H = 120;

export function PatternScreen({ useStore }) {
  const key = useStore((s) => `${s.source}|${s.slit}|${s.dist}|${s.room}`);
  const cur = useStore((s) => `${s.curL}|${s.curR}|${s.which}`);
  const s = useStore.getState(); const fr = frame(s); const src = SOURCES[s.source];
  const bars = useMemo(() => profile(useStore.getState()).map((b, i) => <rect key={i} x={(i * W) / N_PIX} y={0} width={W / N_PIX + 0.6} height={78} fill={`rgb(${src.rgb.map((c) => Math.round(c * b)).join(',')})`} />), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = NICE.find((q) => fr.span / q <= 9) ?? 100; const ticks = [];
  for (let m = Math.ceil(fr.xl / step) * step; m <= fr.xl + fr.span; m += step) {
    const x = ((m - fr.xl) / fr.span) * W;
    ticks.push(<line key={m} x1={x} x2={x} y1={78} y2={86} stroke="#cbd5e1" strokeWidth={1} />, <text key={`t${m}`} x={x} y={99} fill="#94a3b8" fontSize={10} textAnchor="middle">{+m.toFixed(2)}</text>);
  }
  const L = ((cursorAt(s, 'L') - fr.xl) / fr.span) * W; const R = ((cursorAt(s, 'R') - fr.xl) / fr.span) * W;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-cur={cur.length}>
      <div className={HEAD}>The screen, {ROOMS[s.room].label.toLowerCase()}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-white/5 bg-black" role="img" aria-label="Diffraction pattern on the screen" data-probe="screen">
        <desc>{`${src.label}; slit ${s.slit}; screen at ${s.dist} m; ${ROOMS[s.room].label}; window ${fr.span.toFixed(1)} mm; cursors at ${cursorAt(s, 'L').toFixed(2)} and ${cursorAt(s, 'R').toFixed(2)} mm; fringes ${visibility(s.source, s.room) > 1.3 ? 'visible' : 'lost in stray light'}`}</desc>
        {bars}
        <rect x={0} y={78} width={W} height={42} fill="#1c2535" />{ticks}
        <text x={W - 4} y={114} fill="#64748b" fontSize={10} textAnchor="end">mm on the screen’s ruler</text>
        {[['L', L], ['R', R]].map(([k, x]) => <g key={k}><line x1={x} x2={x} y1={0} y2={86} stroke={s.which === k ? '#fbbf24' : '#94a3b8'} strokeWidth={s.which === k ? 1.6 : 1} strokeDasharray={s.which === k ? '' : '4 3'} /><text x={x + 3} y={12} fill={s.which === k ? '#fbbf24' : '#94a3b8'} fontSize={11}>{k}</text></g>)}
      </svg>
    </div>
  );
}

export function RulerLens({ useStore }) {
  const v = useStore((s) => cursorAt(s, s.which) + parallaxOf(s.eye, 0.4 * s.ruler));
  const ruler = useStore((s) => s.ruler); const which = useStore((s) => s.which);
  return <ScaleLens value={v} major={ruler * 10} minor={ruler} span={ruler * 16} unit="mm" title={`The ruler at the ${which === 'L' ? 'left' : 'right'} cursor (reads to ${ruler} mm)`} probe="ruler-lens" digits={ruler < 1 ? 1 : 0} />;
}
