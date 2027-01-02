/** The two things watched while a melting point is taken: the thermometer and the capillary. */
import { ScaleLens } from '../station/lens.jsx';
import { parallaxOf } from '../station/createStation.js';
import { GLASS } from '../ui/kit.jsx';

export function ThermoLens({ useStore }) {
  const v = useStore((s) => Math.round((s.thermo + parallaxOf(s.eye, 0.5)) * 5) / 5);
  return <ScaleLens value={v} major={10} minor={1} span={26} unit="°C" title="Thermometer in the bath" probe="thermo-lens" digits={0} />;
}

const words = (melt, sinter) => (melt >= 1 ? 'a clear liquid' : melt > 0 ? 'liquid appearing' : sinter > 0.3 ? 'shrinking' : 'packed solid');
export function CapillaryLens({ useStore }) {
  const sig = useStore((s) => (s.tube ? Math.round(s.capT * 5) : -1));
  const tube = useStore((s) => (s.tube ? s.tube.onset + s.tube.impurity : -1));
  const s = useStore.getState(); const t = s.tube;
  const melt = t ? Math.min(1, Math.max(0, (s.capT - t.onset) / Math.max(0.3, t.end - t.onset))) : 0;
  const sinter = t ? Math.min(1, Math.max(0, (s.capT - (t.onset - 3)) / 3)) : 0;
  const tint = t ? Math.min(0.75, t.impurity / 40) : 0;
  const solid = t ? 70 * (1 - 0.22 * sinter) * (1 - melt) : 0; const liquid = t ? 52 * melt : 0;
  const colour = t ? `color-mix(in srgb, #7c4a1e ${Math.round(tint * 100)}%, #f3ecd8)` : '#000';
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={`${sig} ${tube}`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Capillary through a lens</div>
      <svg viewBox="0 0 120 110" className="mx-auto w-2/3 rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Melting point capillary" data-probe="capillary">
        <desc>{t ? words(melt, sinter) : 'no capillary'}</desc>
        <path d="M48 6 L48 98 Q48 106 60 106 Q72 106 72 98 L72 6" fill="none" stroke="#94a3b8" strokeWidth="2" />
        {liquid > 0 ? <rect x={50} y={104 - solid - liquid} width={20} height={liquid} fill={colour} opacity={0.45} /> : null}
        {solid > 0.5 ? <g fill={colour}>{Array.from({ length: 70 }, (_, i) => { const y = 103 - ((i * 7.3) % Math.max(1, solid)); return <circle key={i} cx={52 + ((i * 5.7) % 16)} cy={y} r={1.9 + sinter} />; })}</g> : null}
        <text x={60} y={108} textAnchor="middle" fontSize={0}>.</text>
      </svg>
    </div>
  );
}
