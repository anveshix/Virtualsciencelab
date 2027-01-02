/** The results panel of a sonometer lab: what the rows come to, the flags they raise, and — after `reveal` — what the wire really was (the lab's own account of it, `Truth`). */
import { GLASS } from '../ui/kit.jsx';
import { HEAD } from '../pendulum/PendulumPanels.jsx';

const TONE = { warn: 'border-amber-300/30 bg-amber-400/10 text-amber-100', info: 'border-sky-300/25 bg-sky-400/10 text-sky-100' };
export const sgn = (x) => (x >= 0 ? '+' : '−');

export function makeResults({ empty, Truth }) {
  return function Results({ useStore }) {
    const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed); const wireId = useStore((s) => s.wireId);
    const t = a.truth;
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="results">
        <div className={HEAD}>What your readings come to</div>
        {a.lines.length === 0 ? <div className="text-[11px] text-slate-500">{empty}</div> : (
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
            <Truth a={a} t={t} wireId={wireId} />
            <ul className="mt-1 space-y-0.5 font-mono text-[10.5px]">
              {t.rows.map((r) => (<li key={r.n} data-truth-row={r.n}>#{r.n}: {r.notes.join('; ')}</li>))}
            </ul>
          </div>
        ) : null}
      </div>
    );
  };
}
