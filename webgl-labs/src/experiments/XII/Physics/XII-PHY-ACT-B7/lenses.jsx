/** What the student looks at: the card through a magnifier (the window's picture in three colours), and the rule. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { parallaxOf } from '../../../../shared/station/createStation.js';
import { BANDS } from '../../../../shared/imaging/physics.js';
import { EYE, OBJECTS, PX, SHELF, WINDOW_H, look, seen } from './engine/combo.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const W = EYE.w * PX; const H = EYE.h * PX;
/** The window's bright panes in cm, about its middle: a frame 100 × 130 with a cross-bar, and a dark bracket in the upper left pane so the picture's way up can be seen. */
const PANES = [[-46, -61, 43, 58], [3, -61, 43, 58], [-46, 3, 43, 58], [3, 3, 43, 58]];
const WIN_W = 100;

export function CardMagnifier({ useStore }) {
  useStore((s) => s.acts);
  const s = useStore.getState(); const V = look(s); const ok = seen(V);
  const chans = Object.entries(BANDS).map(([name, band]) => ({ name, band, c: V.cards[name], sig: V.sig[name] }));
  const layer = ({ name, band, c, sig }) => {
    if (!c || !Number.isFinite(sig)) return null;
    const k = c.scale * PX * (WINDOW_H / 130);       // card px per window cm
    return (
      <g key={name} style={{ mixBlendMode: 'screen' }} filter={`url(#blur-${name})`} transform={`translate(${W / 2} ${H / 2 - c.y * PX}) scale(${k} ${k})`}>
        {PANES.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={band.rgb} opacity={0.92} />)}
      </g>
    );
  };
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The card, through a magnifier · {OBJECTS[s.object].label}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-white/5" role="img" aria-label="The window's picture on the card" data-probe="card">
        <desc>{`${SHELF[s.a].label} with ${SHELF[s.b].label}, gap ${s.gap.toFixed(1)} cm, ${s.mount}; ${OBJECTS[s.object].label}; card ${s.v.toFixed(2)} cm from the lenses; ${ok ? `picture ${V.cards.green ? Math.abs(V.cards.green.scale * WINDOW_H).toFixed(2) : '—'} cm tall, ${V.cards.green.y >= 0 ? '+' : ''}${V.cards.green.y.toFixed(2)} cm off the axis, blur red ${V.sig.red.toFixed(3)} green ${V.sig.green.toFixed(3)} blue ${V.sig.blue.toFixed(3)} cm` : V.real ? 'only a glow' : 'no picture, the card stays dark'}`}</desc>
        <defs>{chans.map(({ name, sig }) => <filter key={name} id={`blur-${name}`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={Number.isFinite(sig) ? Math.min(90, sig * PX) : 0} /></filter>)}</defs>
        <rect width={W} height={H} fill="#1b1c20" />
        {V.real ? chans.map(layer) : <circle cx={W / 2} cy={H / 2} r={70} fill="rgba(255,255,255,0.05)" />}
        {Array.from({ length: EYE.w * 10 + 1 }, (_, k) => <line key={k} x1={(k * PX) / 10} x2={(k * PX) / 10} y1={H} y2={H - (k % 10 === 0 ? 12 : k % 5 === 0 ? 8 : 4)} stroke="#7b8494" strokeWidth={k % 10 === 0 ? 1.4 : 0.7} />)}
        <line x1={W / 2} x2={W / 2} y1={0} y2={9} stroke="#475569" /><line x1={0} x2={9} y1={H / 2} y2={H / 2} stroke="#475569" />
        <text x={W - 6} y={H - 16} fill="#7b8494" fontSize={11} textAnchor="end">1 cm ticks · the axis is the small marks</text>
      </svg>
    </div>
  );
}

export function RuleLens({ useStore }) {
  useStore((s) => `${s.v}|${s.ruler}|${s.eye}`);
  const s = useStore.getState(); const lc = s.ruler; const v = s.v + parallaxOf(s.eye, 0.4 * lc);
  return <ScaleLens value={v} major={lc * 10} minor={lc} span={lc * 16} unit="cm" title={`Rule from the middle of the holder to the card (reads to ${lc} cm)`} probe="rule-lens" digits={lc < 0.2 ? 1 : 1} />;
}
