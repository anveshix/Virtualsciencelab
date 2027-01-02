/** The strip laid flat beside a ruler: read the front and each band with the cursor. Heights in cm above the pencil line. */
import { GLASS } from '../ui/kit.jsx';
import { parallaxOf } from '../station/createStation.js';
import { PAPER, bands, seenFront } from './physics.js';

const PX = 28; const BASE = 440;
export function StripLens({ useStore }) {
  const sig = useStore((s) => `${s.strip}|${s.spotLine}|${s.level}|${s.sample}|${s.solvent}|${s.spotting}|${Math.round(s.runS / 5)}|${s.pencil}|${Math.round(s.outS / 5)}|${s.dry}|${s.sprays.join()}|${s.smear}|${s.cursor}|${s.frontRead}|${s.eye}|${s.scale}`);
  const s = useStore.getState(); const y = (cm) => BASE - cm * PX; const out = s.strip === 'out';
  const front = s.strip === 'running' || out ? seenFront(s) : null;
  const list = bands(s);
  const lc = s.scale === 'half' ? 0.05 : 0.1; const p = parallaxOf(s.eye, lc); const reading = Math.round((s.cursor + p) / lc) * lc;   // an eye off the line sees the ruler slid against the paper
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The strip against the ruler (cm above the pencil line)</div>
      <svg viewBox="0 0 240 460" className="mx-auto w-3/4 rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Chromatography strip and ruler" data-probe="strip">
        <desc>{`${list.map((b) => `${b.name} at ${b.d.toFixed(2)}`).join('; ')}; cursor reads ${reading.toFixed(2)}`}</desc>
        <rect x={50} y={y(PAPER)} width={80} height={PAPER * PX} fill="#faf7ef" />
        {front !== null && !s.dry ? <rect x={50} y={y(front)} width={80} height={front * PX} fill="#93c5fd" opacity={0.16} /> : null}
        <line x1={50} x2={130} y1={y(s.spotLine)} y2={y(s.spotLine)} stroke="#475569" strokeDasharray="3 2" />
        {s.pencil !== null ? <line x1={52} x2={128} y1={y(s.pencil)} y2={y(s.pencil)} stroke="#334155" strokeWidth={1.5} /> : null}
        {list.map((b) => <ellipse key={b.name} cx={90} cy={y(b.y)} rx={15} ry={Math.max(2, (b.width * PX) / 2)} fill={b.colour} opacity={b.opacity} />)}
        {Array.from({ length: Math.round((PAPER - s.spotLine) * 10) + 1 }, (_, i) => {
          const cm = i / 10; const big = i % 10 === 0; const mid = i % 5 === 0;
          return <g key={i}><line x1={140} x2={big ? 158 : mid ? 152 : 147} y1={y(s.spotLine + cm - p)} y2={y(s.spotLine + cm - p)} stroke="#cbd5e1" strokeWidth={big ? 1.4 : 0.6} />{big ? <text x={170} y={y(s.spotLine + cm - p) + 4} fontSize={11} fill="#cbd5e1">{cm}</text> : null}</g>;
        })}
        <line x1={40} x2={162} y1={y(s.spotLine + s.cursor)} y2={y(s.spotLine + s.cursor)} stroke="#fbbf24" strokeWidth={1.2} />
        <text x={36} y={y(s.spotLine + s.cursor) + 4} fontSize={11} textAnchor="end" fill="#fbbf24">{reading.toFixed(lc === 0.05 ? 2 : 1)}</text>
      </svg>
    </div>
  );
}
export default StripLens;
