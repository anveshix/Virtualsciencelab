/** The specimen under the lens: its body, bands and print, drawn from the same descriptor as the part in the 3D scene. It never says what the part is. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { BANDS } from '../../../../shared/dmm/JigBench.jsx';
import { LABEL } from './engine/specimens.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

export function SpecimenLens({ useStore }) {
  const spec = useStore((s) => s.spec); const visual = useStore((s) => JSON.stringify(s.hidden.specs[s.spec].visual)); const print = useStore((s) => s.hidden.specs[s.spec].print); const look = useStore((s) => s.hidden.specs[s.spec].look);
  const v = JSON.parse(visual); const ink = '#e5e7eb';
  const body = (() => {
    switch (v.kind) {
      case 'resistor': return (<g><rect x={112} y={40} width={106} height={36} rx={16} fill="#d9c8a0" />{v.bands.map((b, k) => <rect key={k} x={128 + k * 22} y={40} width={9} height={36} fill={BANDS[b]} />)}</g>);
      case 'diode': return (<g><rect x={120} y={44} width={90} height={28} rx={4} fill={v.glass ? '#e0a060' : '#161616'} stroke={v.glass ? '#7c4a1d' : 'none'} /><rect x={192} y={44} width={12} height={28} fill={v.glass ? '#0a0a0a' : '#e5e7eb'} />{print ? <text x={150} y={63} fontSize={12} fill={ink} textAnchor="middle" fontFamily="monospace">{print}</text> : null}</g>);
      case 'led': return (<g><path d="M140 70 V50 a25 25 0 0 1 50 0 V70 Z" fill={v.colour} opacity={0.85} /><rect x={134} y={70} width={62} height={7} fill={v.colour} opacity={0.7} /><rect x={188} y={66} width={8} height={11} fill="#0b1220" opacity={0.5} /><line x1={150} y1={77} x2={150} y2={108} stroke="#cfd3d8" strokeWidth={3} /><line x1={180} y1={77} x2={180} y2={96} stroke="#cfd3d8" strokeWidth={3} /></g>);
      default: return (<g><rect x={116} y={28} width={v.big ? 100 : 78} height={v.big ? 56 : 44} rx={6} fill="#1d4ed8" /><rect x={v.big ? 192 : 170} y={28} width={16} height={v.big ? 56 : 44} fill="#e5e7eb" opacity={0.9} />{print ? <text x={150} y={62} fontSize={12} fill="#fff" textAnchor="middle" fontFamily="monospace">{print}</text> : null}<text x={v.big ? 200 : 178} y={v.big ? 60 : 54} fontSize={14} fill="#1d4ed8" textAnchor="middle" fontWeight={700}>− −</text></g>);
    }
  })();
  const legs = v.kind === 'led' ? null : <line x1={10} y1={58} x2={320} y2={58} stroke="#cfd3d8" strokeWidth={3} />;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>Under the lens · specimen {LABEL[spec]}</div>
      <svg viewBox="0 0 330 116" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label={`Specimen ${LABEL[spec]}`} data-probe="specimen-lens">
        <desc>{`Specimen ${LABEL[spec]}: ${look}`}</desc>
        {legs}{body}
      </svg>
      <div className="mt-1 text-[11px] text-slate-400" data-probe="specimen-look">{look}</div>
    </div>
  );
}
