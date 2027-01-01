/** The results panel of a station bench: the student's analysis, the faults it names, and the true values once asked. */
import { GLASS } from '../ui/kit.jsx';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

/**
 * `lines(analysis, state)` → [[key, label, value]] rows (rendered with data-probe="res-<key>"); `truth(state)` → [string] shown only after reveal.
 * Returns the component and the `instruments` entry.
 */
export function makeResults({ lines, truth, empty = 'Record readings; what they come to is worked out here.' }) {
  return function Results({ useStore }) {
    const a = useStore((s) => s.analysis);
    const revealed = useStore((s) => s.revealed);
    const state = useStore((s) => s.rows);
    const shown = a ? lines(a, useStore.getState()).filter((l) => l && l[2] !== undefined && l[2] !== null) : [];
    const flags = a?.flags ?? [];
    const t = revealed && truth ? truth(useStore.getState(), a) : [];
    return (
      <div className={`${GLASS} mb-3 p-3 text-xs leading-relaxed text-slate-200`} data-probe="results" data-rows={state.length}>
        <div className={HEAD}>What your notebook comes to</div>
        {shown.length ? shown.map(([k, label, value]) => <div key={k}><span className="text-slate-400">{label}: </span><span className="font-mono text-sky-200" data-probe={`res-${k}`}>{value}</span></div>) : <div className="text-slate-400" data-probe="res-empty">{empty}</div>}
        {flags.length ? <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-200" data-probe="res-flags">{flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
        {t.length ? <div className="mt-2 border-t border-white/10 pt-2 text-slate-300" data-probe="res-truth"><div className="font-semibold text-sky-200">The bench, as it really was</div>{t.map((l) => <div key={l}>{l}</div>)}</div> : null}
      </div>
    );
  };
}
