/** The end of the object against the hand-ruled marks, magnified: what the student reads. */
import { GLASS } from '../../../../../shared/ui/kit.jsx';
import { CFG, LCS, OBJECTS, POINTS, endAt, laid } from '../engine/paper.js';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const FILL = { pencil: '#f59e0b', eraser: '#f472b6', card: '#93c5fd', clip: '#cbd5e1', spoon: '#a8b3c4' };

export default function PaperLens({ useStore }) {
  useStore((s) => `${s.marks?.join(',') ?? ''}|${s.object}|${s.start}|${s.flat}|${s.eye}|${s.lc}|${s.point}`);
  const s = useStore.getState();
  const d = LCS[s.lc]; const e = endAt(s); const span = Math.max(1.2, 3 * d); const ppu = 320 / span; const left = e - span / 2;
  const px = (x) => (x - left) * ppu;
  const marks = laid(s);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The end of the object against your scale (magnified)</div>
      <svg viewBox="0 0 320 120" className="w-full rounded-xl border border-white/5" role="img" aria-label="Paper scale magnified" data-probe="paper-lens" data-ppu={ppu} data-left={left}>
        <desc>{`${OBJECTS[s.object].label} on the ${s.marks ? `${d} cm` : 'blank'} strip, near end at ${s.start === 'edge' ? 'the paper edge' : 'the zero mark'}, seen ${s.eye}`}</desc>
        <rect x={px(-CFG.edge)} y={40} width={Math.max(0, 320 - px(-CFG.edge))} height={80} fill="#f1ead6" />
        <rect data-end="1" x={0} y={8} width={Math.max(0, px(e))} height={36} fill={FILL[s.object]} opacity={0.92} />
        {marks.map((x, i) => {
          if (x < left - d || x > left + span + d) return null;
          const whole = Math.abs(i * d - Math.round(i * d)) < 1e-9;
          return (
            <g key={i} data-i={i}>
              <line x1={px(x)} x2={px(x)} y1={42} y2={whole ? 82 : 66} stroke="#1f2937" strokeWidth={Math.max(1, POINTS[s.point].width * ppu * (s.flat === 'flat' ? 1 : CFG.curl))} />
              {whole ? <text x={px(x)} y={100} fontSize={14} textAnchor="middle" fill="#1f2937">{Math.round(i * d)}</text> : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
