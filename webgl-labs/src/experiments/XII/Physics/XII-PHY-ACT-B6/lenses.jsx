/** What the student looks at: the card and the picture on it, the candle with its own small ruler (and what is seen through the lens), and the rule for the reading. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ScaleLens } from '../../../../shared/station/lens.jsx';
import { parallaxOf } from '../../../../shared/station/createStation.js';
import { CARD } from '../../../../shared/imaging/physics.js';
import { EDGE, FLAME_SIZE, PX, ROOM, RANGE, itemOf, look } from './engine/bench.js';
import { CANDLE_BASE, cursorCm, flameNow, pictureEnds } from './engine/useImage.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const W = CARD.w * PX; const H = CARD.h * PX;

/** A flame of height h, middle at the origin, tip up; the wick at the foot. */
function Flame({ h, glow = 1 }) {
  const w = h * FLAME_SIZE;
  return (
    <g>
      <path d={`M0 ${-h / 2} C ${w * 1.1} ${-h * 0.12}, ${w * 1.2} ${h * 0.34}, 0 ${h / 2} C ${-w * 1.2} ${h * 0.34}, ${-w * 1.1} ${-h * 0.12}, 0 ${-h / 2} Z`} fill="url(#flame-fill)" opacity={glow} />
      <path d={`M0 ${h * 0.5} C ${w * 0.8} ${h * 0.38}, ${w * 0.8} ${h * 0.18}, 0 ${h * 0.05} C ${-w * 0.8} ${h * 0.18}, ${-w * 0.8} ${h * 0.38}, 0 ${h * 0.5} Z`} fill="#4a72ff" opacity={0.55 * glow} />
      <line x1={0} x2={0} y1={h * 0.5} y2={h * 0.5 + h * 0.16} stroke="#2a1d12" strokeWidth={Math.max(1, h * 0.04)} />
    </g>
  );
}
const Defs = ({ blur = 0, id = 'card-blur' }) => (
  <defs>
    <filter id={id} x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={blur} /></filter>
    <linearGradient id="flame-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3b0" /><stop offset="0.45" stopColor="#ffc24a" /><stop offset="1" stopColor="#ff8a1f" /></linearGradient>
  </defs>
);

/** A ruler's ticks along an edge: every 1 mm faint, every 5 mm longer, every cm labelled. */
function Ticks({ len, x, ink }) {
  const out = [];
  for (let k = 0; k <= len * 10; k += 1) {
    const big = k % 10 === 0; const half = k % 5 === 0; const y = H - (k / 10) * PX;
    out.push(<line key={k} x1={x} x2={x + (big ? 13 : half ? 9 : 5)} y1={y} y2={y} stroke={ink} strokeWidth={big ? 1.4 : 0.7} />);
    if (big && k > 0) out.push(<text key={`t${k}`} x={x + 16} y={y + 4} fill={ink} fontSize={11}>{k / 10}</text>);
  }
  return out;
}

export function CardPicture({ useStore }) {
  useStore((s) => s.acts); useStore((s) => s.t);
  const s = useStore.getState(); const V = look(s); const ends = pictureEnds(s); const dark = s.room === 'dark';
  const sig = Number.isFinite(V.sigma) ? Math.min(60, V.sigma * PX) : 60;
  const visible = s.candle === 'lit' && V.card;
  const h = V.card ? Math.abs(V.card.scale) * flameNow(s) * PX : 0;
  const glow = visible ? ROOM[s.room] / (1 + (sig / Math.max(6, h * 0.3)) ** 2 * 0.6) : 0;
  const cy = ends ? H - ends.centre * PX : H / 2; const flip = V.card && V.card.scale < 0 ? -1 : 1;
  const ink = dark ? '#8d93a0' : '#59606c';
  const cur = (which, col) => <g key={which}><line x1={0} x2={W} y1={H - cursorCm(s, which) * PX} y2={H - cursorCm(s, which) * PX} stroke={col} strokeWidth={which === s.which ? 1.6 : 1} strokeDasharray={which === s.which ? '' : '5 4'} /><text x={W - 16} y={H - cursorCm(s, which) * PX - 3} fill={col} fontSize={11}>{which}</text></g>;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The card, {dark ? 'dark room' : 'room lit'}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-white/5" role="img" aria-label="The card with the flame's picture" data-probe="card">
        <desc>{`${itemOf(s).label}; flame ${s.u.toFixed(1)} cm away; card ${s.v.toFixed(1)} cm; heights lens ${(s.hidden.ly + s.lensH).toFixed(2)} card ${(s.hidden.sy + s.screenH).toFixed(2)}; ${dark ? 'dark' : 'lit'} room; candle ${s.candle}; air ${s.air}; ${visible ? `picture ${V.card.scale < 0 ? 'inverted' : 'erect'} ${(h / PX).toFixed(2)} cm tall, blur ${V.sigma.toFixed(3)} cm` : 'no picture'}`}</desc>
        <Defs blur={sig} />
        <rect width={W} height={H} fill={dark ? '#1c1b18' : '#ecebe4'} />
        {visible ? <g transform={`translate(${W / 2} ${cy}) scale(1 ${flip})`} filter="url(#card-blur)"><Flame h={Math.max(2, h)} glow={glow} /></g> : null}
        <Ticks len={CARD.h} x={0} ink={ink} />
        {s.measure === 'hi' ? [cur('T', '#fbbf24'), cur('B', '#38bdf8')] : null}
        <rect width={W} height={H} fill="none" stroke={ink} strokeWidth={1} />
      </svg>
    </div>
  );
}

const CW = 130; const CH = RANGE.ho * PX;
export function CandleView({ useStore }) {
  useStore((s) => s.acts); useStore((s) => s.t);
  const s = useStore.getState(); const V = look(s); const lit = s.candle === 'lit'; const fh = flameNow(s) * PX; const ink = '#9aa3b2';
  const virt = lit && V.img.virtual; const vh = virt ? Math.abs(V.img.virtual.m) * fh : 0;
  const cur = (which, col) => <g key={which}><line x1={0} x2={CW} y1={CH - cursorCm(s, which) * PX} y2={CH - cursorCm(s, which) * PX} stroke={col} strokeWidth={which === s.which ? 1.6 : 1} strokeDasharray={which === s.which ? '' : '5 4'} /><text x={CW - 14} y={CH - cursorCm(s, which) * PX - 3} fill={col} fontSize={11}>{which}</text></g>;
  const R = 62;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The candle, and looking through the {s.element === 'lens' ? 'lens' : 'mirror'}</div>
      <svg viewBox={`0 0 ${CW + 200} ${CH}`} className="w-full rounded-xl border border-white/5 bg-[#15161a]" role="img" aria-label="The candle and what is seen through the lens" data-probe="candle">
        <desc>{`Candle ${s.candle}, flame ${lit ? (flameNow(s)).toFixed(2) : '0'} cm tall; ${virt ? `looking through the ${s.element}: an ${V.img.virtual.m > 0 ? 'erect' : 'inverted'} flame ${Math.abs(V.img.virtual.m).toFixed(2)} times as tall` : `looking through the ${s.element}: nothing steady is seen`}`}</desc>
        <Defs id="candle-blur" />
        {Array.from({ length: RANGE.ho * 10 + 1 }, (_, k) => { const y = CH - (k / 10) * PX; const big = k % 10 === 0; const half = k % 5 === 0; return <g key={k}><line x1={0} x2={big ? 13 : half ? 9 : 5} y1={y} y2={y} stroke={ink} strokeWidth={big ? 1.4 : 0.7} />{big && k > 0 ? <text x={16} y={y + 4} fill={ink} fontSize={11}>{k / 10}</text> : null}</g>; })}
        <rect x={70} y={CH - CANDLE_BASE * PX + 2} width={22} height={CANDLE_BASE * PX - 2} fill="#e8e2d0" rx={2} />
        {lit ? <g transform={`translate(81 ${CH - CANDLE_BASE * PX - fh / 2})`}><Flame h={fh} /></g> : <line x1={81} x2={81} y1={CH - CANDLE_BASE * PX} y2={CH - CANDLE_BASE * PX - 6} stroke="#2a1d12" strokeWidth={1.5} />}
        {s.measure === 'ho' ? [cur('T', '#fbbf24'), cur('B', '#38bdf8')] : null}
        <g transform={`translate(${CW + 100} ${CH / 2})`}>
          <clipPath id="eye-clip"><circle r={R} /></clipPath>
          <circle r={R + 2} fill="#0d0e11" stroke="#5b6472" strokeWidth={2} />
          <g clipPath="url(#eye-clip)">{virt ? <g transform={`translate(0 ${vh > 2 * R ? 0 : 0}) scale(1 ${V.img.virtual.m < 0 ? -1 : 1})`}><Flame h={Math.min(vh, 5 * R)} /></g> : <circle r={R} fill="#191a1e" />}</g>
          <text y={R + 16} fill="#8d93a0" fontSize={11} textAnchor="middle">seen through the {s.element === 'lens' ? 'lens' : 'mirror'}</text>
        </g>
      </svg>
    </div>
  );
}

export function RuleLens({ useStore }) {
  useStore((st) => `${st.measure}|${st.u}|${st.v}|${st.from}|${st.ruler}|${st.eye}|${st.which}|${st.curT}|${st.curB}`);
  const st = useStore.getState(); const m = st.measure; const lc = st.ruler; const par = parallaxOf(st.eye, 0.4 * lc);
  const v = m === 'u' || m === 'v' ? st[m] + (st.from === 'edge' ? EDGE : 0) + par : cursorCm(st) + par;
  const title = m === 'u' ? `Rule from the candle’s holder to the ${st.element}’s (reads to ${lc} cm)` : m === 'v' ? `Rule from the ${st.element}’s holder to the card’s (reads to ${lc} cm)` : `Ruler at the ${st.which === 'T' ? 'top' : 'bottom'} cursor on the ${m === 'ho' ? 'flame' : 'card'} (reads to ${lc} cm)`;
  return <ScaleLens value={v} major={lc * 10} minor={lc} span={lc * 16} unit="cm" title={title} probe="rule-lens" digits={lc < 0.1 ? 2 : 1} />;
}
