/** The pictures and the results panel of XI-PHY-B02, each a component of `{ useStore }` as SpecHUD's `custom` entries are. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { HEAD } from '../../../../shared/pendulum/PendulumPanels.jsx';
import { EYE_SIGN, PARALLAX } from './engine/spring.js';

export const PX = 10; const CY = 125; const EDGE = 150;

/**
 * The pointer's tip against the scale, through a lens that follows the pointer down: ticks to the millimetre on the scale at the right, a number at every centimetre, and the needle coming
 * in from the left. The reading is the tick the tip is level with, to half a millimetre. Seen from above or below the tip stands off the scale, and seems lower or higher on it than it is
 * (parallax); while the pointer swings the ticks stream past it, and while it creeps they drift.
 */
export function PointerLens({ useStore }) {
  const y = useStore((s) => s.ptr); const eye = useStore((s) => s.eye); const r0 = useStore((s) => s.hidden.r0);
  const app = (r0 + y + EYE_SIGN[eye] * PARALLAX) * 1000;                               // where the tip seems to stand on the scale, mm from its zero
  const ticks = [];
  for (let mm = Math.floor(app - 13); mm <= Math.ceil(app + 13); mm += 1) {
    const py = CY + (mm - app) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
    ticks.push(<line key={mm} data-mm={mm} x1={EDGE} x2={EDGE + (ten ? 44 : five ? 30 : 17)} y1={py} y2={py} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
    if (ten) ticks.push(<text key={`t${mm}`} x={EDGE + 70} y={py + 7} fontSize={21} fontWeight={600} textAnchor="middle" fill="#1b1b1b">{mm / 10}</text>);
  }
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The pointer against the scale, through a lens that follows it (cm)</div>
      <svg viewBox="0 0 300 250" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Pointer against the scale" data-probe="pointer-window" data-hair-y={CY}>
        <defs><clipPath id="pointer-view"><rect x={0} y={0} width={300} height={250} /></clipPath></defs>
        <g clipPath="url(#pointer-view)">
          <rect x={EDGE} y={0} width={150} height={250} fill="#d9c9a4" />
          {ticks}
          <polygon points={`0,${CY - 5} ${EDGE - 6},${CY - 1} ${EDGE},${CY} ${EDGE - 6},${CY + 1} 0,${CY + 5}`} fill="#cbd5e1" stroke="#475569" strokeWidth={0.8} />
          <rect x={0} y={CY - 9} width={26} height={18} rx={3} fill="#94a3b8" />
        </g>
        <desc>{`Pointer tip at ${(app / 10).toFixed(2)} cm of the scale, eye ${eye}`}</desc>
      </svg>
    </div>
  );
}

const TONE = { warn: 'border-amber-300/30 bg-amber-400/10 text-amber-100', info: 'border-sky-300/25 bg-sky-400/10 text-sky-100' };
const sgn = (x) => (x >= 0 ? '+' : '−');

/** What the notebook has come to, the flags the readings raise, and — after `reveal` — what the spring really was. */
export function Results({ useStore }) {
  const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed);
  const t = a.truth;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className={HEAD}>What your readings come to</div>
      {a.lines.length === 0 ? <div className="text-[11px] text-slate-500">Read the pointer with the hanger alone, then with weights on it, each time it has stopped moving: the force constant appears here, worked out from what you wrote down.</div> : (
        <ul className="space-y-1">
          {a.lines.map((l) => <li key={l.key} className={l.hero ? 'text-[13px] font-semibold leading-snug text-emerald-300' : 'font-mono text-[12px] text-slate-200'} data-probe={`res-${l.key}`}>{l.text}</li>)}
        </ul>
      )}
      {a.flags.length ? (
        <div className="mt-2 space-y-1.5" data-probe="flags">
          {a.flags.map((fl) => <div key={fl.key} data-flag={fl.key} className={`rounded-lg border px-2 py-1.5 text-[11px] leading-snug ${TONE[fl.tone] ?? TONE.info}`}>{fl.text}</div>)}
        </div>
      ) : null}
      {revealed && t ? (
        <div className="mt-3 rounded-lg border border-violet-300/30 bg-violet-400/10 p-2 text-[11px] leading-snug text-violet-100" data-probe="truth">
          <div className="mb-1 font-semibold">What the spring really was</div>
          <div data-probe="truth-k">Its force constant, at rest, was {t.k1.toFixed(2)} N m⁻¹{Number.isFinite(a.k) ? `: yours ${a.k.toFixed(2)}, ${(100 * Math.abs(a.k / t.k1 - 1)).toFixed(1)} % ${a.k >= t.k1 ? 'high' : 'low'}` : ''}. The marked 50 g with the pointer’s true resting places would have given {Number.isFinite(t.kMarked) ? t.kMarked.toFixed(2) : '—'}: the weights are each a little off their marks.</div>
          <div className="mt-1" data-probe="truth-after">It is slightly anelastic: a sudden load stretches it to {(100 * (1 - t.k1 / t.kInst)).toFixed(1)} % short of its final extension, and the rest comes over some {t.tau.toFixed(0)} s (the elastic after-effect), as slowly on the way back. Its wire yields at {t.Fy.toFixed(2)} N: {t.yieldG < 600 ? `with ${t.yieldG.toFixed(0)} g on the hanger, so the graph bends there` : `${t.yieldG.toFixed(0)} g on the hanger, more than this bench can put on it`}.{t.yp > 0.5 ? ` It now stands ${t.yp.toFixed(1)} mm longer for good.` : ''}</div>
          <div className="mt-1 font-mono text-[10.5px]" data-probe="truth-weights">hanger {t.hanger.toFixed(2)} g, weights {t.weights.map((w) => w.toFixed(2)).join(' ')} g; the spring’s own mass {t.ms.toFixed(1)} g</div>
          <ul className="mt-1 space-y-0.5 font-mono text-[10.5px]">
            {t.rows.map((r) => (
              <li key={r.n} data-truth-row={r.n}>#{r.n}: {sgn(r.dev)}{Math.abs(r.dev).toFixed(1)} mm from where the pointer finally came to rest{r.notes.length ? ` — ${r.notes.join('; ')}` : ''}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
