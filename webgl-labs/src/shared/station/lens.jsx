/**
 * lens.jsx — the instruments a station bench reads by eye. Each draws the physical position (parallax and zero error already in it) on a real scale, so that
 * what the student writes down is what can be seen, no more precisely than the scale allows.
 */
import { GLASS } from '../ui/kit.jsx';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const INK = '#cbd5e1'; const DIM = '#64748b'; const ACC = '#fbbf24';
const near = (v, step) => Math.abs(v / step - Math.round(v / step)) < 1e-6;

/** A linear scale seen through a lens: the pointer stays in the middle, the scale slides past it. `span` units are visible. */
export function ScaleLens({ value, major = 1, minor = 0.1, span = 5, unit = '', title, probe = 'scale-lens', digits = 0, vertical = false, note }) {
  const L = vertical ? 260 : 640; const ppu = L / span; const mid = L / 2;
  const first = Math.ceil((value - span / 2) / minor - 1e-9);
  const ticks = [];
  for (let k = first; k * minor <= value + span / 2 + 1e-9; k += 1) {
    const v = k * minor; const big = near(v, major); const half = near(v, major / 2);
    const p = mid + (v - value) * ppu * (vertical ? -1 : 1);
    const len = big ? 38 : half ? 28 : 18;
    const key = Math.round(v * 1e6);
    if (vertical) {
      ticks.push(<line key={key} data-v={v.toFixed(6)} y1={p} y2={p} x1={150} x2={150 - len} stroke={INK} strokeWidth={big ? 2 : 1} />);
      if (big) ticks.push(<text key={`t${key}`} x={100} y={p + 6} fill={INK} fontSize={18} textAnchor="end">{v.toFixed(digits)}</text>);
    } else {
      ticks.push(<line key={key} data-v={v.toFixed(6)} x1={p} x2={p} y1={88} y2={88 - len} stroke={INK} strokeWidth={big ? 2 : 1} />);
      if (big && p > 24 && p < 616) ticks.push(<text key={`t${key}`} x={p} y={114} fill={INK} fontSize={22} textAnchor="middle">{v.toFixed(digits)}</text>);
    }
  }
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      {title ? <div className={HEAD}>{title}</div> : null}
      <svg viewBox={vertical ? '0 0 260 260' : '0 0 640 130'} className={`${vertical ? 'mx-auto w-2/3' : 'w-full'} rounded-xl border border-white/5 bg-black/30`} role="img" aria-label={title ?? 'Scale'} data-probe={probe} data-at={mid} data-ppu={ppu.toFixed(6)} data-vertical={vertical ? 'true' : 'false'}>
        <desc>{`Pointer at ${value.toFixed(3)} ${unit}`}</desc>
        {ticks}
        {vertical ? <path d={`M215 ${mid} L175 ${mid - 10} L175 ${mid + 10} Z`} fill={ACC} /> : <path d={`M${mid} 44 L${mid - 9} 16 L${mid + 9} 16 Z`} fill={ACC} />}
        {vertical ? <line x1={150} x2={180} y1={mid} y2={mid} stroke={ACC} strokeWidth={1.5} /> : <line x1={mid} x2={mid} y1={40} y2={90} stroke={ACC} strokeWidth={1.5} />}
        <text x={8} y={vertical ? 16 : 128} fill={DIM} fontSize={13}>{unit}</text>
      </svg>
      {note ? <div className="mt-1 text-[11px] text-slate-400">{note}</div> : null}
    </div>
  );
}

/** A round dial: spring balance, protractor, pressure gauge. Angles are measured from straight up, clockwise. */
export function DialLens({ value, min = 0, max, major, minor, unit = '', title, probe = 'dial-lens', sweep = 270, digits = 0 }) {
  const full = sweep >= 300; const cx = 160; const cy = full ? 150 : 165; const R = full ? 132 : 140; const H = full ? 300 : 240;     // a full circle needs the room below
  const angle = (v) => ((-sweep / 2 + ((v - min) / (max - min)) * sweep) * Math.PI) / 180;
  const pt = (v, r) => [cx + r * Math.sin(angle(v)), cy - r * Math.cos(angle(v))];
  const ticks = [];
  const n = Math.round((max - min) / minor);
  for (let k = 0; k <= n; k += 1) {
    const v = min + k * minor; const big = near(v - min, major);
    const [x1, y1] = pt(v, R - (big ? 18 : 9)); const [x2, y2] = pt(v, R);
    ticks.push(<line key={k} data-v={v.toFixed(6)} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={big ? 2 : 1} />);
    if (big && !(sweep >= 360 && k === n)) { const [tx, ty] = pt(v, R - 34); ticks.push(<text key={`t${k}`} x={tx} y={ty + 5} fill={INK} fontSize={15} textAnchor="middle">{v.toFixed(digits)}</text>); }
  }
  const [nx, ny] = pt(Math.max(min, Math.min(max, value)), R - 12);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      {title ? <div className={HEAD}>{title}</div> : null}
      <svg viewBox={`0 0 320 ${H}`} className={`mx-auto ${full ? 'w-3/5' : 'w-4/5'} rounded-xl border border-white/5 bg-black/30`} role="img" aria-label={title ?? 'Dial'} data-probe={probe} data-cx={cx} data-cy={cy}>
        <desc>{`Needle at ${value.toFixed(3)} ${unit}`}</desc>
        {ticks}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={ACC} strokeWidth={2.5} />
        <circle data-pointer="tip" cx={nx} cy={ny} r={2.5} fill={ACC} />
        <circle cx={cx} cy={cy} r={7} fill={DIM} />
        <text x={cx} y={cy + 40} fill={DIM} fontSize={15} textAnchor="middle">{unit}</text>
      </svg>
    </div>
  );
}

/** A stopwatch face: what the display shows, to its own least count. */
export function WatchFace({ seconds, running, probe = 'watch', digits = 2, title = 'Stop watch' }) {
  const m = Math.floor(seconds / 60); const s = (seconds % 60).toFixed(digits).padStart(digits ? digits + 3 : 2, '0');
  return (
    <div className={`${GLASS} mb-3 flex items-baseline justify-between p-3`}>
      <div className={HEAD}>{title}</div>
      <div data-probe={probe} data-running={running ? 'true' : 'false'} className={`font-mono text-2xl tabular-nums ${running ? 'text-emerald-300' : 'text-slate-200'}`}>{m}:{s}</div>
    </div>
  );
}
