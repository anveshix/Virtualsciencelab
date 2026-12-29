/** The results panel of XI-PHY-B08: what the rows come to, the flags they raise, and — after `reveal` — what the wire really was. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { HEAD } from '../../../../shared/pendulum/PendulumPanels.jsx';
import { WIRES } from '../../../../shared/sonometer/physics.js';

const TONE = { warn: 'border-amber-300/30 bg-amber-400/10 text-amber-100', info: 'border-sky-300/25 bg-sky-400/10 text-sky-100' };
const sgn = (x) => (x >= 0 ? '+' : '−');

export function Results({ useStore }) {
  const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed); const wireId = useStore((s) => s.wireId);
  const t = a.truth;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className={HEAD}>What your readings come to</div>
      {a.lines.length === 0 ? <div className="text-[11px] text-slate-500">Strike a fork, slide the bridge until the rider is thrown, read both bridge edges and record: f × l, the wave speed and the wire’s mass per unit length appear here, worked out from what you wrote down.</div> : (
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
          <div className="mb-1 font-semibold">What the wire really was</div>
          <div data-probe="truth-v">Waves ran along it at {t.v.toFixed(1)} m s⁻¹ (yours {Number.isFinite(a.v) ? a.v.toFixed(1) : '—'}{Number.isFinite(a.v) ? `: ${(100 * Math.abs(a.v / t.v - 1)).toFixed(1)} % ${a.v >= t.v ? 'high' : 'low'}` : ''}), so f × l should have been {t.flHalf.toFixed(0)} Hz cm for it.</div>
          <div className="mt-1" data-probe="truth-mu">Its diameter was {t.d.toFixed(3)} mm, not the {t.dMarked.toFixed(2)} mm marked on the reel, so {(t.mu * 1000).toFixed(3)} g m⁻¹ of {WIRES[wireId].label.toLowerCase()} lay on the box, where the marked diameter says {(t.muMarked * 1000).toFixed(3)}{Number.isFinite(a.mu) ? `; your reading gave ${(a.mu * 1000).toFixed(3)}` : ''}. The tension was {t.T.toFixed(3)} N for a nominal {t.Tnominal.toFixed(3)} N (the weights are each a little off their mark, and a dry pulley holds the wire back).</div>
          <ul className="mt-1 space-y-0.5 font-mono text-[10.5px]">
            {t.rows.map((r) => (
              <li key={r.n} data-truth-row={r.n}>#{r.n}: {r.notes.join('; ')}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
