/**
 * The beam balance's pictures: the scale seen through the lens with the pointer over it, the spirit level, the weight box, the turning
 * points noted so far, and what the notebook comes to.
 */
import { useMemo } from 'react';
import { GLASS } from '../ui/kit.jsx';
import { OPTICS, EYE, PARALLAX_DIV, WEIGHTS, WEIGHT, SCALE_END, restingPoint, plainMean } from './beam.js';

const INK = '#cbd5e1'; const DIM = '#64748b'; const ACCENT = '#fbbf24'; const CYAN = '#38bdf8';
const PX = 27; const CX = 320;                       // 27 pixels to the division in the lens
const clampX = (x) => Math.max(8, Math.min(632, x));

/** The scale and the pointer. The pointer is drawn where the EYE sees it: shifted by parallax if the eye is to one side. */
export function makeScaleWindow(useStore) {
  return function ScaleWindow() {
    const r = useStore((s) => Math.round(s.theta * OPTICS * 50) / 50);       // a number, so it re-renders only when the pointer has moved a fiftieth of a division
    const eye = useStore((s) => s.eye);
    const arrest = useStore((s) => s.arrest);
    const seen = r + (EYE[eye] ?? 0) * PARALLAX_DIV;
    const px = clampX(CX + seen * PX);
    const ticks = [];
    for (let k = -2 * SCALE_END; k <= 2 * SCALE_END; k += 1) {
      const d = k / 2; const whole = k % 2 === 0; const five = d % 5 === 0;
      const x = CX + d * PX;
      ticks.push(<line key={k} data-div={d} x1={x} x2={x} y1={112} y2={112 - (five ? 54 : whole ? 38 : 22)} stroke="#1b1b1b" strokeWidth={five ? 2.6 : whole ? 1.8 : 1.2} />);
      if (five) ticks.push(<text key={`t${k}`} x={x} y={146} fill={INK} fontSize={26} fontWeight={600} textAnchor="middle">{d === 0 ? '0' : Math.abs(d)}</text>);
    }
    const off = Math.abs(r) > SCALE_END;
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          <span>The pointer over the scale, through the lens</span>
          <span className={arrest === 'free' ? 'text-emerald-300' : 'text-amber-300'}>{arrest === 'free' ? 'beam free' : arrest === 'half' ? 'half-released' : 'beam arrested'}</span>
        </div>
        <svg viewBox="0 0 640 154" className="w-full rounded-xl border border-white/5 bg-black/40" role="img" aria-label="Pointer over the scale" data-probe="scale-window" data-pointer-x={px.toFixed(2)}>
          <rect x={CX - (SCALE_END + 0.6) * PX} y={36} width={2 * (SCALE_END + 0.6) * PX} height={84} rx={5} fill="#efe9d6" />
          <line x1={CX} x2={CX} y1={30} y2={124} stroke="#b45309" strokeWidth={0.9} strokeDasharray="3 3" />
          {ticks}
          <polygon data-pointer="tip" points={`${px - 4},2 ${px + 4},2 ${px},112`} fill={off ? '#fb7185' : '#dc2626'} stroke="#450a0a" strokeWidth={0.8} />
          <desc>{`Pointer at ${(Math.round(seen * 20) / 20).toFixed(2)} divisions as seen from your position`}</desc>
          <text x={8} y={20} fill={DIM} fontSize={15}>divisions</text>
          {off ? <text x={CX} y={24} fill="#fb7185" fontSize={16} fontWeight={600} textAnchor="middle">off the scale</text> : null}
        </svg>
      </div>
    );
  };
}

/** The spirit level on the base: the bubble lies off-centre when the balance is not level. */
export function makeLevelPanel(useStore) {
  return function LevelPanel() {
    const mm = useStore((s) => Math.round(((s.feet.R - s.feet.L) / 280 * 1000 / 1.5) * 20) / 20);
    const x = 150 + Math.max(-9.6, Math.min(9.6, mm)) * 14;
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Spirit level on the base</div>
        <svg viewBox="0 0 300 40" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Spirit level" data-probe="level" data-bubble={mm.toFixed(2)}>
          <rect x={6} y={10} width={288} height={20} rx={10} fill="#bfe8c8" opacity={0.28} stroke="#86efac" strokeWidth={0.8} />
          <line x1={150 - 10} x2={150 - 10} y1={6} y2={34} stroke={INK} strokeWidth={1} /><line x1={150 + 10} x2={150 + 10} y1={6} y2={34} stroke={INK} strokeWidth={1} />
          <ellipse cx={x} cy={20} rx={12} ry={7} fill="#f7fbe8" opacity={0.92} data-cx={x.toFixed(1)} />
        </svg>
        <div className="mt-1 text-[11px] text-slate-400">{Math.abs(mm) < 0.7 ? 'bubble between the lines: level' : `bubble ${Math.abs(mm).toFixed(1)} mm to the ${mm < 0 ? 'left' : 'right'} of centre`}</div>
      </div>
    );
  };
}

/** The weight box: click a weight to lift it (with forceps, or with fingers if you chose them) into the pan chosen, or back. */
export function makeWeightBox(useStore) {
  return function WeightBox() {
    const where = useStore((s) => WEIGHTS.map((w) => (s.pans.L.weights.includes(w.id) ? 'L' : s.pans.R.weights.includes(w.id) ? 'R' : '-')).join(''));
    const greasy = useStore((s) => WEIGHTS.map((w) => (s.box.grease[w.id] > 0 ? 'g' : '-')).join(''));
    const side = useStore((s) => s.weightSide);
    const place = WEIGHTS.map((w, i) => ({ w, at: where[i], greasy: greasy[i] === 'g' }));
    const total = (p) => place.filter((x) => x.at === p).reduce((a, x) => a + x.w.nominal, 0);
    const pick = (id) => useStore.getState().toggleWeight(id);
    const row = (items) => (
      <div className="mb-1 flex flex-wrap gap-1">
        {items.map(({ w, at, greasy: gr }) => (
          <button
            key={w.id} type="button" data-weight={w.id} data-at={at} aria-pressed={at !== '-'} onClick={() => pick(w.id)}
            title={`${w.label}${gr ? ' — greasy from fingers' : ''}${at !== '-' ? ` — in the ${at === 'L' ? 'left' : 'right'} pan; click to take it out` : ` — click to put it in the ${side === 'L' ? 'left' : 'right'} pan`}`}
            className={`relative h-8 min-w-[2.6rem] rounded-lg border px-2 font-mono text-[11px] transition ${at === '-' ? 'border-amber-300/30 bg-amber-300/10 text-amber-100 hover:bg-amber-300/20' : 'border-sky-300/50 bg-sky-400/15 text-sky-100'} ${w.nominal < 1 ? 'border-slate-300/30 bg-slate-300/10 text-slate-200' : ''}`}
          >
            {w.label.replace(' ', '\u2009')}
            {at !== '-' ? <span className="absolute -right-1 -top-1 rounded-full bg-sky-500 px-1 text-[9px] font-bold leading-4 text-slate-950">{at}</span> : null}
            {gr ? <span className="absolute -bottom-1 -right-1 h-2 w-2 rounded-full bg-amber-300" /> : null}
          </button>
        ))}
      </div>
    );
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="weight-box">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Weight box — new weights go in the {side === 'L' ? 'left' : 'right'} pan</div>
        {row(place.filter((x) => x.w.nominal >= 1))}
        {row(place.filter((x) => x.w.nominal < 1))}
        <div className="mt-1 font-mono text-[12px] text-slate-200" data-probe="weights-total">left {total('L').toFixed(3)} g · right {total('R').toFixed(3)} g</div>
      </div>
    );
  };
}

/** The turning points noted for this series, and the resting point they give. */
export function makeMarksPanel(useStore) {
  return function MarksPanel() {
    const key = useStore((s) => s.marks.map((m) => `${m.r}${m.off ? '!' : ''}`).join('|'));
    const marks = useMemo(() => (key ? key.split('|').map((x) => ({ r: Number(x.replace('!', '')), off: x.endsWith('!') })) : []), [key]);
    const full = marks.length === 5;
    const R = full ? restingPoint(marks.map((m) => m.r)) : null;
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="marks">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Turning points noted</div>
        <div className="grid grid-cols-5 gap-1 text-center font-mono text-[12px]">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} data-mark={i + 1} className={`rounded-lg border px-1 py-1 ${marks[i] ? (marks[i].off ? 'border-rose-400/40 bg-rose-400/10 text-rose-100' : 'border-sky-300/30 bg-sky-400/10 text-sky-100') : 'border-white/10 bg-white/[0.03] text-slate-500'}`}>
              <div className="text-[9px] uppercase tracking-wider text-slate-400">T.P.{i + 1}</div>
              {marks[i] ? marks[i].r.toFixed(2) : '—'}
            </div>
          ))}
        </div>
        {full ? (
          <div className="mt-2 text-[12px] text-slate-200" data-probe="resting">
            R = ½ [ (T₁+T₃+T₅)/3 + (T₂+T₄)/2 ] = <span className="font-mono text-sky-200">{R.toFixed(3)}</span> div
            <span className="ml-2 text-slate-500">(the plain mean of five would say {plainMean(marks.map((m) => m.r)).toFixed(2)})</span>
          </div>
        ) : <div className="mt-2 text-[11px] text-slate-500">Note the pointer at the end of each swing — three on one side, two on the other.</div>}
      </div>
    );
  };
}

/** The numbers and what they say. */
export function makeBeamResults(useStore) {
  return function BeamResults() {
    const analysis = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed);
    if (!analysis.summary.length) return null;
    const n = analysis.notes;
    const flags = [
      n.sameSide ? `${n.sameSide} with two turning points on one side` : null, n.moving ? `${n.moving} noted while the pointer was moving` : null, n.off ? `${n.off} with the pointer off the scale` : null,
      n.open ? `${n.open} with the case open (draughts)` : null, n.unlevelled ? `${n.unlevelled} on a balance that was not level` : null, n.borrowed ? `${n.borrowed} using a sensitivity found at a different load` : null,
      n.noZero ? 'no zero found with the pans empty' : null, n.eyes ? 'your eye moved between readings (parallax)' : null,
    ].filter(Boolean);
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="results">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What the weighings say</div>
        <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
          {analysis.summary.map((r) => (
            <li key={r.key ?? r.label}>{r.label}: <span className="font-mono">{r.value.toFixed(r.dp ?? 3)} {r.unit}</span>{r.err ? <span className="text-slate-400"> ± {r.err.toFixed(r.dp ?? 3)}</span> : null}{revealed && r.actual !== undefined ? <span className="text-sky-300"> — actual {r.actual.toFixed(r.dp ?? 3)}</span> : null}</li>
          ))}
        </ul>
        {flags.length ? <div className="mt-2 text-[12px] text-amber-200">Of these weighings: {flags.join('; ')}.</div> : null}
      </div>
    );
  };
}

void WEIGHT;
