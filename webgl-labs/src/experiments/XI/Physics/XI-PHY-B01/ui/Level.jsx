/** The spirit level across the two frames, and the micrometer under it: main scale and thimble. */
import { DialLens, ScaleLens } from '../../../../../shared/station/lens.jsx';
import { GLASS } from '../../../../../shared/ui/kit.jsx';
import { bubble, reading } from '../engine/searle.js';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

export function Vial({ useStore }) {
  const b = useStore((s) => Math.round(bubble(s) * 100) / 100);
  const cx = 160 + b * 14;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>Spirit level — centre the bubble between the lines</div>
      <svg viewBox="0 0 320 64" className="w-full" role="img" aria-label="Spirit level" data-probe="vial">
        <desc>{`Bubble ${Math.abs(b) < 0.4 ? 'centred' : b > 0 ? 'to the right' : 'to the left'}`}</desc>
        <rect x={20} y={14} width={280} height={36} rx={18} fill="#0f3d2e" stroke="#5eead4" strokeOpacity={0.4} />
        <ellipse data-bubble="1" cx={cx} cy={32} rx={20} ry={11} fill="#d1fae5" opacity={0.9} />
        <line x1={138} x2={138} y1={10} y2={54} stroke="#fbbf24" strokeWidth={2} />
        <line x1={182} x2={182} y1={10} y2={54} stroke="#fbbf24" strokeWidth={2} />
      </svg>
    </div>
  );
}
export function Micrometer({ useStore }) {
  const r = useStore((s) => reading(s));
  const main = Math.floor(r * 2 + 1e-9) / 2; const div = Math.round((r - main) * 100);
  return (
    <>
      <ScaleLens value={r} major={1} minor={0.5} span={5} unit="mm" title="Micrometer: sleeve scale (half millimetres)" probe="sleeve-lens" digits={0} />
      <DialLens value={div} min={0} max={50} major={5} minor={1} sweep={360} unit="× 0.01 mm" title="Micrometer: thimble (50 divisions)" probe="thimble-lens" />
    </>
  );
}
