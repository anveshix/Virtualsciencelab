/** The two things the student looks through: the eyepiece (the picture blurs from where the focal plane really is) and a hand lens on the vernier. */
import { useMemo } from 'react';
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { parallaxOf } from '../../../../shared/station/createStation.js';
import { mulberry32 } from '../../../../shared/numerics.js';
import { MICRO, readVernier, view } from './engine/microscope.js';

const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const INK = '#cbd5e1'; const DIM = '#64748b'; const ACC = '#fbbf24';

const scatter = (seed, n, r, make) => { const rnd = mulberry32(seed); return Array.from({ length: n }, (_, k) => { const a = rnd() * 6.283; const d = Math.sqrt(rnd()) * r; return make(170 + d * Math.cos(a), 125 + d * Math.sin(a), rnd, k); }); };

export function MicroView({ useStore }) {
  const sig = useStore((st) => `${st.c}|${st.setup}|${st.point}|${st.slab}|${st.powder}|${st.objective}|${st.acts}`);
  const s = useStore.getState(); const v = view(s);
  const fibres = useMemo(() => scatter(40 + s.point, 150, 112, (x, y, rnd) => { const a = rnd() * 3.14; const l = 5 + rnd() * 9; return { x1: x, y1: y, x2: x + l * Math.cos(a), y2: y + l * Math.sin(a), o: 0.18 + rnd() * 0.22 }; }), [s.point]);
  const grains = useMemo(() => scatter(7, s.powder === 'heavy' ? 190 : 70, 108, (x, y, rnd) => ({ x, y, r: 2.6 + rnd() * 2.4, o: 0.75 + rnd() * 0.25 })), [s.powder]);
  const scratches = useMemo(() => scatter(99, 7, 100, (x, y, rnd) => ({ x1: x - 30, y1: y - 6 + rnd() * 12, x2: x + 30, y2: y - 20 + rnd() * 40 })), []);
  const under = s.setup === 'bare' ? 'a' : 'b';
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
      <div className={HEAD}>The eyepiece</div>
      <svg viewBox="0 0 340 250" className="mx-auto w-full max-w-[420px] rounded-xl border border-white/5 bg-black" role="img" aria-label="Microscope field" data-probe="microscope-view">
        <desc>{`a: ${v.a.here ? v.a.blur.toFixed(1) : '-'} px; b: ${v.b.here ? v.b.blur.toFixed(1) : '-'} px; c: ${v.c.here ? v.c.blur.toFixed(1) : '-'} px; ${s.setup}; point ${s.point}`}</desc>
        <defs>
          {['a', 'b', 'c'].map((k) => <filter key={k} id={`mv-${k}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={v[k].blur} /></filter>)}
          <clipPath id="mv-field"><circle cx={170} cy={125} r={118} /></clipPath>
        </defs>
        <g clipPath="url(#mv-field)">
          <rect x={52} y={7} width={236} height={236} fill={under === 'b' ? '#cfd3cc' : '#e2ded0'} />
          <g filter={`url(#mv-${under})`}>
            {fibres.map((f, k) => <line key={k} x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} stroke="#8a8676" strokeWidth={1} opacity={f.o} />)}
            <line x1={118} y1={125} x2={222} y2={125} stroke="#141a2b" strokeWidth={4} /><line x1={170} y1={73} x2={170} y2={177} stroke="#141a2b" strokeWidth={4} />
          </g>
          {s.setup === 'dusted' ? <g filter="url(#mv-c)">{grains.map((g, k) => <circle key={k} cx={g.x} cy={g.y} r={g.r} fill="#e3cf6a" stroke="#a68f2a" strokeWidth={0.8} opacity={g.o} />)}</g> : null}
          {s.objective === 'marked' ? scratches.map((l, k) => <line key={k} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#fff" strokeWidth={0.6} opacity={0.35} />) : null}
        </g>
        <circle cx={170} cy={125} r={118} fill="none" stroke="#334155" strokeWidth={6} />
        <line x1={52} y1={125} x2={288} y2={125} stroke="#ef4444" strokeWidth={0.7} opacity={0.7} /><line x1={170} y1={7} x2={170} y2={243} stroke="#ef4444" strokeWidth={0.7} opacity={0.7} />
      </svg>
    </div>
  );
}

const W = 640; const PX = (inst) => (inst.n > 20 ? 87 : 29);
/** The vernier of the microscope's pillar, through a lens. The lens rides on the slide; a strong lens sees a few millimetres at a time, and the student moves it along. */
export function VernierLens({ useStore }) {
  const sig = useStore((st) => `${st.c}|${st.micro}|${st.lens}|${st.eye}|${st.acts}`);
  const s = useStore.getState(); const inst = MICRO[s.micro]; const r = readVernier(s, parallaxOf(s.eye, inst.par));
  const par = parallaxOf(s.eye, inst.par);
  const px = PX(inst); const pos = s.c * 10; const at = inst.n > 20 ? s.lens : 0; const x0 = pos + at - 2.5; const X = (mm) => (mm - x0) * px;
  const ticks = [];
  for (let k = Math.ceil(x0 / inst.msd - 1e-9); k * inst.msd <= x0 + W / px; k += 1) {
    const m = k * inst.msd; const cm = Number.isInteger(m / 10); const five = Number.isInteger(m / 5); const mm = Number.isInteger(m);
    ticks.push(<line key={`m${k}`} x1={X(m)} x2={X(m)} y1={70} y2={70 - (cm ? 28 : five ? 22 : mm ? 15 : 9)} stroke={INK} strokeWidth={cm ? 1.6 : 1.1} />);
    if (cm) ticks.push(<text key={`t${k}`} x={X(m)} y={36} fill={INK} fontSize={25} textAnchor="middle">{m / 10}</text>);
  }
  const vern = [];
  for (let k = 0; k <= inst.n; k += 1) {
    const x = X(pos + k * (inst.msd - inst.lc) + par * inst.lc); if (x < -12 || x > W + 12) continue;
    const big = k % 5 === 0;
    vern.push(<line key={`v${k}`} x1={x} x2={x} y1={80} y2={80 + (big ? 22 : 13)} stroke={ACC} strokeWidth={big ? 1.6 : 1.1} />);
    if (big) vern.push(<text key={`vt${k}`} x={x} y={121} fill={ACC} fontSize={23} textAnchor="middle">{k}</text>);
  }
  return (
    <div className={`${GLASS} mb-3 p-3`} data-sig={sig.length}>
      <div className={HEAD}>The vernier through a lens ({inst.label})</div>
      <svg viewBox={`0 0 ${W} 130`} className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Magnified vernier and main scale" data-probe="reading-window">
        <desc>{`reading ${r.cm.toFixed(inst.dp)} cm, lens ${at.toFixed(1)} mm along, eye ${s.eye}`}</desc>
        <rect x={0} y={14} width={W} height={58} fill="#1c2535" /><rect x={0} y={76} width={W} height={52} fill="#273247" />
        <line x1={0} x2={W} y1={73} y2={73} stroke={DIM} strokeWidth={1} />
        {ticks}{vern}
        <text x={6} y={11} fill={DIM} fontSize={15}>cm · {inst.n} divisions{inst.n > 20 ? ` · strong lens, ${at.toFixed(1)} mm along` : ''}</text>
      </svg>
    </div>
  );
}
