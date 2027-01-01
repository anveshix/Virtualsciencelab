/** The multimeter as the student sees its face: the display, the dial and which socket the red lead is in. Draws what the model says the display shows, nothing more. */
import { GLASS } from '../ui/kit.jsx';
import { CELL, SEG, GLYPHS, lcdCells, pointsOf, polar } from './face.js';
import { FUNC_NAMES, POSITIONS, fullName, positionOf } from './meter.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const GROUPS = [['V⎓', 2], ['V∼', 5], ['A∼', 7.5], ['Ω', 11]];

export function Lcd({ text, x = 0, y = 0, cells = 5, on = '#162018', off = '#aebc9a' }) {
  const list = lcdCells(text, cells); const step = CELL.w + CELL.gap;
  return (
    <g transform={`translate(${x} ${y})`}>
      {list.map((c, i) => (
        <g key={i} transform={`translate(${i * step} 0)`}>
          {Object.entries(SEG).map(([k, poly]) => <polygon key={k} points={pointsOf(poly)} fill={GLYPHS[c.ch].includes(k) ? on : off} />)}
          <circle cx={CELL.w + 1} cy={CELL.h - 5} r={3.2} fill={c.dot ? on : off} />
        </g>
      ))}
    </g>
  );
}

export function DmmLens({ view, title = 'The multimeter', probe = 'dmm' }) {
  const { text = '', unit = '', func = 'off', range = 0, jack = 'VΩ', beep = false, touching = false } = view;
  const idx = positionOf(func, range); const cx = 165; const cy = 204;
  const flip = (a) => (a > 90 && a < 270 ? a - 180 : a);
  const ac = func === 'vac' || func === 'aac'; const dc = func === 'vdc';
  const label = func === 'off' ? 'blank' : `${text || '—'} ${unit}`.trim();
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>{title}</div>
      <svg viewBox="0 0 330 316" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label={title} data-probe={probe} data-display={func === 'off' ? '' : text} data-dial={fullName(func, range)}>
        <desc>{`Display ${label}; dial at ${fullName(func, range)}; red lead in the ${jack} socket; probes ${touching ? 'on the test point' : 'apart'}${beep ? '; buzzer sounding' : ''}`}</desc>
        <rect x={6} y={4} width={318} height={308} rx={26} fill="#d59a1f" /><rect x={14} y={10} width={302} height={292} rx={20} fill="#1f2937" />
        <rect x={22} y={16} width={286} height={94} rx={10} fill="#b9c7a5" stroke="#0b1220" strokeWidth={3} />
        {func === 'off' ? null : <Lcd text={text} x={60} y={22} />}
        <g fontFamily="system-ui, sans-serif" fontSize={13} fontWeight={700} fill="#162018">
          {func === 'off' ? null : <text x={30} y={40}>{ac ? 'AC' : dc ? 'DC' : ''}</text>}
          {func === 'off' ? null : <text x={30} y={102} fontSize={16}>{unit}</text>}
          {beep ? <text x={262} y={102} fontSize={16}>•))</text> : null}
        </g>
        <circle cx={cx} cy={cy} r={30} fill="#0b1220" stroke="#475569" strokeWidth={3} />
        {POSITIONS.map((p) => { const [lx, ly] = polar(cx, cy, 55, p.angle); return <text key={p.k} x={lx} y={ly + 3.5} textAnchor="middle" fontSize={10.5} fontFamily="system-ui, sans-serif" fontWeight={p.k === idx ? 800 : 500} fill={p.k === idx ? '#fbbf24' : '#cbd5e1'} transform={`rotate(${flip(p.angle)} ${lx} ${ly})`}>{p.label}</text>; })}
        {GROUPS.map(([g, k]) => { const [gx, gy] = polar(cx, cy, 83, k * 22.5); return <text key={g} x={gx} y={gy + 5} textAnchor="middle" fontSize={13} fontFamily="system-ui, sans-serif" fontWeight={700} fill="#7dd3fc">{g}</text>; })}
        <line x1={cx} y1={cy} x2={polar(cx, cy, 27, POSITIONS[idx].angle)[0]} y2={polar(cx, cy, 27, POSITIONS[idx].angle)[1]} stroke="#fbbf24" strokeWidth={5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={6} fill="#475569" />
        <g fontFamily="system-ui, sans-serif" fontSize={11} fill="#94a3b8">
          <text x={24} y={294}>red lead: <tspan fill={jack === 'A' ? '#fca5a5' : '#cbd5e1'} fontWeight={700}>{jack} socket</tspan></text>
          <text x={306} y={294} textAnchor="end">probes {touching ? 'on it' : 'apart'}</text>
        </g>
      </svg>
      <div className="mt-1 font-mono text-[11px] text-slate-400" data-probe={`${probe}-dial`}>{FUNC_NAMES[func]}{func === 'off' ? '' : ` · ${fullName(func, range)}`}</div>
    </div>
  );
}
