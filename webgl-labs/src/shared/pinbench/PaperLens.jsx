/** The sheet from above, and the protractor or ruler laid on it. The drawn lines are the ones the pins made; what is read is where one line crosses a scale. */
import { GLASS } from '../ui/kit.jsx';
import { DEG, LABEL, SIGMA, isRuler, trueReading } from './physics.js';

const INK = '#cbd5e1'; const DIM = '#64748b'; const ACC = '#fbbf24'; const PENCIL = '#94a3b8';
const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const P = 16; const W = 30; const H = 18;                                    // pixels per centimetre, the part of the sheet shown, cm
const X = (x) => (x + W / 2) * P; const Y = (y) => (H / 2 - y) * P;
const poly = (pts) => pts.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
const sideOf = (eye) => ({ left: -1, right: 1 })[eye] ?? 0;

export function PaperLens({ useStore }) {
  const sig = useStore((s) => `${s.board}|${s.incidence}|${s.gap}|${s.prism}|${s.glass}|${s.thick}|${s.source}|${s.acts}`);
  const s = useStore.getState(); const { outline, pins, lines: L } = s;
  const ext = (p, d, a, b) => [[p[0] + d[0] * a, p[1] + d[1] * a], [p[0] + d[0] * b, p[1] + d[1] * b]];
  const items = [];
  if (outline) items.push(<polygon key="o" points={poly(outline)} fill="none" stroke={PENCIL} strokeWidth={2} />);
  if (L) {
    const meetPt = (() => { const a = L.dIn; const b = L.dOut; const den = a[0] * b[1] - a[1] * b[0]; if (Math.abs(den) < 1e-6) return null; const t = ((L.exit[0] - L.entry[0]) * b[1] - (L.exit[1] - L.entry[1]) * b[0]) / den; return [L.entry[0] + a[0] * t, L.entry[1] + a[1] * t]; })();
    items.push(<polyline key="inc" points={poly([pins.p1, L.entry])} fill="none" stroke="#fca5a5" strokeWidth={2} />);
    items.push(<polyline key="out" points={poly([L.exit, pins.p4])} fill="none" stroke="#93c5fd" strokeWidth={2} />);
    if (s.board === 'drawn') {
      items.push(<polyline key="ref" points={poly([L.entry, L.exit])} fill="none" stroke="#fde68a" strokeWidth={2} strokeDasharray="4 3" />);
      if (meetPt && Math.hypot(meetPt[0] - L.exit[0], meetPt[1] - L.exit[1]) < 40) {
        items.push(<polyline key="ext1" points={poly([L.entry, meetPt])} fill="none" stroke="#fca5a5" strokeWidth={1.4} strokeDasharray="2 3" />);
        items.push(<polyline key="ext2" points={poly([meetPt, L.exit])} fill="none" stroke="#93c5fd" strokeWidth={1.4} strokeDasharray="2 3" />);
      }
      for (const [k, N, c] of [['n1', L.n1, L.entry], ['n2', L.n2, L.exit]]) items.push(<polyline key={k} points={poly(ext(c, N, -3, 3))} fill="none" stroke={DIM} strokeWidth={1} strokeDasharray="5 3" />);
    }
  }
  if (pins) for (const [k, p, c] of [['P1', pins.p1, '#ef4444'], ['P2', pins.p2, '#ef4444'], ['P3', pins.p3, '#3b82f6'], ['P4', pins.p4, '#3b82f6']]) {
    if (!p) continue;
    items.push(<circle key={k} cx={X(p[0])} cy={Y(p[1])} r={4} fill={c} />);
    items.push(<text key={`t${k}`} x={X(p[0]) + 6} y={Y(p[1]) - 5} fontSize={13} fill={INK}>{k}</text>);
  }
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
      <div className={HEAD}>The sheet, from above</div>
      <svg viewBox={`0 0 ${W * P} ${H * P}`} className="w-full rounded-xl border border-white/5 bg-[#f4f1e8]/10" role="img" aria-label="Drawing paper" data-probe="paper">
        <desc>{`${s.board}; pins ${pins ? Object.values(pins).filter(Boolean).length : 0}; ${L ? 'lines joined' : 'no lines yet'}`}</desc>
        {items}
      </svg>
    </div>
  );
}

export function MeasureLens({ useStore }) {
  const sig = useStore((s) => `${s.measure}|${s.board}|${s.lc}|${s.lcRule}|${s.eye}|${s.acts}|${s.incidence}|${s.gap}`);
  const s = useStore.getState(); const what = s.measure;
  let L = s.lines;
  if (what === 'A' && s.outline) { const [BL, T, BR] = s.outline; L = { apex: T, face1: [BL, T], face2: [T, BR], n1: [0, 0] }; }
  const ready = what === 'A' ? Boolean(s.outline && L.apex) : s.board === 'drawn' && L;
  const par = sideOf(s.eye) * SIGMA.eyeRead;
  const title = `${isRuler(what) ? 'Ruler laid across the lines' : 'Protractor laid on the lines'}: ${LABEL[what]}`;
  if (!ready) {
    return (
      <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
        <div className={HEAD}>{title}</div>
        <div className="rounded-xl border border-white/5 bg-black/30 p-4 text-center text-xs text-slate-400" data-probe="measure-lens">Nothing to read yet: {what === 'A' ? 'draw the outline first.' : 'join the marks on the sheet first.'} Then read the {LABEL[what]}.<desc>{`eye ${s.eye}, none`}</desc></div>
      </div>
    );
  }
  if (isRuler(what)) {
    const mm = trueReading(what, L) + par; const lc = s.lcRule; const max = Math.max(15, Math.ceil(mm / 5) * 5 + 5);
    const px = 380 / max; const ticks = [];
    for (let k = 0; k * lc <= max + 1e-9; k += 1) {
      const v = k * lc; const big = Math.abs(v / 10 - Math.round(v / 10)) < 1e-6; const five = Math.abs(v / 5 - Math.round(v / 5)) < 1e-6; const one = Math.abs(v - Math.round(v)) < 1e-6;
      ticks.push(<line key={k} x1={20 + v * px} x2={20 + v * px} y1={78} y2={78 - (big ? 34 : five ? 26 : one ? 18 : 11)} stroke={INK} strokeWidth={big ? 1.6 : 1} />);
      if (one && (big || five)) ticks.push(<text key={`t${k}`} x={20 + v * px} y={104} fontSize={15} fill={INK} textAnchor="middle">{Math.round(v)}</text>);
    }
    return (
      <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
        <div className={HEAD}>{title}</div>
        <svg viewBox="0 0 420 126" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Ruler" data-probe="measure-lens">
          <desc>{`${what}; eye ${s.eye}; the second line crosses at ${mm.toFixed(2)} mm`}</desc>
          <rect x={14} y={78} width={396} height={28} fill="#1c2535" />
          {ticks}
          <line x1={20} x2={20} y1={6} y2={78} stroke="#fca5a5" strokeWidth={1.6} />
          <line x1={20 + mm * px} x2={20 + mm * px} y1={6} y2={78} stroke="#93c5fd" strokeWidth={1.6} />
          <text x={25} y={18} fontSize={14} fill="#fca5a5">incident ray: 0</text>
          <text x={Math.min(26 + mm * px, 300)} y={36} fontSize={14} fill="#93c5fd">emergent ray</text>
          <text x={396} y={120} fontSize={12} fill={DIM} textAnchor="end">mm</text>
        </svg>
      </div>
    );
  }
  const theta = trueReading(what, L) + par; const lc = s.lc;
  const R = 150; const cx = 170; const cy = 168; const ticks = [];
  for (let k = 0; k * lc <= 180 + 1e-9; k += 1) {
    const a = k * lc; const big = a % 10 === 0; const five = a % 5 === 0; const whole = Math.abs(a - Math.round(a)) < 1e-6;
    const len = big ? 16 : five ? 12 : whole ? 8 : 5; const rad = a * DEG;
    ticks.push(<line key={k} x1={cx + R * Math.cos(rad)} y1={cy - R * Math.sin(rad)} x2={cx + (R - len) * Math.cos(rad)} y2={cy - (R - len) * Math.sin(rad)} stroke={INK} strokeWidth={big ? 1.4 : 0.8} />);
    if (big) ticks.push(<text key={`t${k}`} x={cx + (R - 28) * Math.cos(rad)} y={cy - (R - 28) * Math.sin(rad) + 4} fontSize={11} fill={INK} textAnchor="middle">{a}</text>);
  }
  const t = theta * DEG;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
      <div className={HEAD}>{title}</div>
      <svg viewBox="0 0 340 186" className="mx-auto w-full max-w-[420px] rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Protractor" data-probe="measure-lens">
        <desc>{`${what}; eye ${s.eye}; the second line crosses the scale at ${theta.toFixed(2)} degrees`}</desc>
        <path d={`M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} Z`} fill="#1c2535" stroke={DIM} />
        {ticks}
        <line x1={cx - R - 10} x2={cx + R + 10} y1={cy} y2={cy} stroke="#fca5a5" strokeWidth={2} />
        <line x1={cx} y1={cy} x2={cx + (R + 8) * Math.cos(t)} y2={cy - (R + 8) * Math.sin(t)} stroke={ACC} strokeWidth={1.3} />
        <circle cx={cx} cy={cy} r={2.5} fill={ACC} />
        <text x={6} y={180} fontSize={11} fill={DIM}>degrees · reads to {lc}°</text>
      </svg>
    </div>
  );
}
