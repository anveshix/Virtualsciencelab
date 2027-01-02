/** The sound-level meter: what the ear would judge, made visible. */
import { GLASS } from '../../../../../shared/ui/kit.jsx';
import { useResonance } from '../engine/useResonance.js';
import { loudness } from '../engine/resonance.js';

const HEAD = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

export function Meter() {
  const level = useResonance(loudness);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>Loudness at your ear</div>
      <div className="flex items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-amber-400" style={{ width: `${level}%` }} /></div>
        <span className="w-10 text-right font-mono text-lg text-slate-100" data-probe="loudness">{level}</span>
      </div>
    </div>
  );
}
