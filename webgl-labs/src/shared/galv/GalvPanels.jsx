/**
 * GalvPanels — the parts of a galvanometer bench's interface that every lab on it shares: the two decade boxes (a column of ▲ digit ▼ for each decade), and the circuit of the sheet.
 * `makeGalvPanels(useStore)` binds them to a lab's store.
 */
import { GLASS } from '../ui/kit.jsx';
import { decMarked } from '../circuit/parts.js';
import { RB, SB } from './galvKit.js';

const fmt = (x, dp) => (dp > 0 ? x.toFixed(dp) : String(Math.round(x)));

export function makeGalvPanels(useStore, { boxes = [['rb', RB, 'High resistance box R', 0], ['sb', SB, 'Low resistance box S (the shunt)', 1]] } = {}) {
  function Decades({ id, def, title, dp }) {
    const digits = useStore((s) => s.p[id].digits.join('')).split('').map(Number);
    const total = decMarked(def, digits);
    const step = (k, dv) => useStore.getState().stepDial(id, k, dv);
    return (
      <div className="mb-2 last:mb-0" data-probe={`${id}-box`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>{title}</span><span className="font-mono normal-case tracking-normal text-slate-200" data-probe={`${id}-total`}>{fmt(total, dp)} Ω</span></div>
        <div className="flex gap-1.5">
          {def.decades.map((c, k) => (
            <div key={k} className="flex-1 rounded-lg border border-white/10 bg-black/30 px-1 py-1 text-center">
              <div className="text-[9px] uppercase tracking-wide text-slate-500">×{c}</div>
              <button type="button" data-action={`${id}-up-${k}`} aria-label={`${title}: ×${c} up`} onClick={() => step(k, 1)} className="block w-full rounded text-[11px] leading-4 text-slate-300 hover:bg-white/10">▲</button>
              <div className="font-mono text-[15px] text-amber-100" data-probe={`${id}-d${k}`}>{digits[k]}</div>
              <button type="button" data-action={`${id}-down-${k}`} aria-label={`${title}: ×${c} down`} onClick={() => step(k, -1)} className="block w-full rounded text-[11px] leading-4 text-slate-300 hover:bg-white/10">▼</button>
            </div>
          ))}
        </div>
      </div>
    );
  }
  function BoxesPanel() {
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="boxes-panel">
        {boxes.map(([id, def, title, dp]) => <Decades key={id} id={id} def={def} title={title} dp={dp} />)}
        <div className="mt-1 text-[11px] text-slate-400">Each dial puts that many coils of its decade in the circuit. The boxes are only as good as their plugs and dials: a few milliohms at each contact.</div>
      </div>
    );
  }
  return { BoxesPanel };
}

/** The circuit of the sheet: the cell, K1 and R in series with the galvanometer; the shunt S and K2 across it. */
export function GalvDiagram({ shunt = true }) {
  const L = '#cbd5e1';
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 560 220" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Cell, key K1 and a high resistance R in series with the galvanometer G; a low resistance S with key K2 across the galvanometer">
        <g stroke={L} strokeWidth={1.6} fill="none">
          <path d={`M60 50 H110 M160 50 H200 M340 50 H${shunt ? 500 : 420}${shunt ? ' V80' : ''}`} /><rect x={200} y={38} width={140} height={24} />
          <circle cx={110} cy={50} r={3} fill={L} /><circle cx={160} cy={50} r={3} fill={L} /><line x1={110} y1={50} x2={156} y2={34} />
          <path d={`M60 50 V88 M60 100 V180 H${shunt ? 500 : 420}${shunt ? ' V160' : ''}`} /><line x1={46} y1={88} x2={74} y2={88} /><line x1={53} y1={100} x2={67} y2={100} strokeWidth={4} />
          <path d="M420 50 V90 M420 130 V180" /><circle cx={420} cy={110} r={20} /><circle cx={420} cy={50} r={3} fill={L} /><circle cx={420} cy={180} r={3} fill={L} />
          {shunt ? <g><circle cx={500} cy={80} r={3} fill={L} /><circle cx={500} cy={106} r={3} fill={L} /><line x1={500} y1={80} x2={486} y2={103} /><path d="M500 106 V120" /><rect x={488} y={120} width={24} height={40} /></g> : null}
        </g>
        <g fill={L} fontSize={14} textAnchor="middle">
          <text x={270} y={30}>R (high resistance box)</text><text x={135} y={26}>K1</text><text x={26} y={98}>cell</text><text x={86} y={92}>+</text><text x={420} y={115}>G</text>
          {shunt ? <g><text x={534} y={98}>K2</text><text x={534} y={146}>S</text></g> : null}
        </g>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">{shunt ? 'K2 and the low resistance box S go across the two terminals of the galvanometer. ' : ''}Never connect a galvanometer straight to a cell.</div>
    </div>
  );
}
