/**
 * The pictures and controls that every metre-bridge lab shares: the circuit diagram, the scale at the jockey through the lens, the resistance box with its plugs, and the
 * galvanometer's protective resistance. Built against a lab's own store.
 */
import { GLASS } from '../ui/kit.jsx';
import { EYES } from '../circuit/meters.js';
import { BR, BOX, SCALE_PARALLAX_CM, boxMarked } from './bridgeKit.js';

const MM_PX = 26;                                               // pixels per millimetre in the lens

export function makeBridgePanels(useStore, { part = 'br', def = BR } = {}) {
  function ScaleWindow() {
    const x = useStore((s) => Math.round(s.p[part].x * 1e5) / 1e5); const down = useStore((s) => s.p[part].down); const eye = useStore((s) => s.eye);
    const pos = (x * 100 + def.scaleZero) * 10; const par = (EYES[eye] ?? 0) * SCALE_PARALLAX_CM * 10;     // mm on the scale under the jockey, and the shift of the index for the eye
    const CX = 320; const first = Math.ceil(pos - 12.5); const ticks = [];
    for (let mm = first; mm <= pos + 12.5; mm += 1) {
      const px = CX + (mm - pos) * MM_PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
      ticks.push(<line key={mm} data-mm={mm} x1={px} x2={px} y1={104} y2={104 - (ten ? 42 : five ? 30 : 18)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
      if (ten) ticks.push(<text key={`t${mm}`} x={px} y={142} fontSize={24} fontWeight={600} textAnchor="middle" fill="#cbd5e1">{mm / 10}</text>);
    }
    const ix = CX + par * MM_PX; const lift = down ? 0 : 26;
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>Scale at the jockey, through the lens (cm)</span><span>{down ? 'pressed' : 'lifted'}</span></div>
        <svg viewBox="0 0 640 160" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Bridge scale at the jockey" data-probe="jockey-window" data-index-x={ix.toFixed(1)} data-pressed={down ? '1' : '0'}>
          <rect x={0} y={50} width={640} height={62} fill="#d9c9a4" />
          {ticks}
          <rect x={ix - 20} y={6 - lift * 0.0} width={40} height={20} rx={3} fill={down ? '#a67c2e' : '#6b7280'} />
          <polygon data-pointer="tip" points={`${ix - 5},${28 - lift},${ix + 5},${28 - lift},${ix},${100 - lift * 0.6}`} fill={down ? '#dc2626' : '#9ca3af'} stroke="#450a0a" strokeWidth={0.8} />
          <desc>{`Jockey index over the scale at ${((pos + par) / 10).toFixed(3)} cm (eye ${eye}), ${down ? 'pressed' : 'lifted'}`}</desc>
        </svg>
      </div>
    );
  }

  function BoxPanel() {
    const plugs = useStore((s) => s.p.box.plugs);
    const total = boxMarked(BOX, plugs);
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="box-panel">
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>Resistance box — take a plug out to put its coil in the circuit</span><span data-probe="box-total">R = {Number(total.toFixed(1))} Ω</span></div>
        <div className="flex gap-1.5">
          {BOX.coils.map((c, k) => (
            <button key={k} type="button" data-action={`plug-${k}`} aria-pressed={!plugs[k]} onClick={() => useStore.getState().togglePlug('box', k)}
              className={`flex-1 rounded-lg border px-1 py-1.5 text-center text-[12px] transition ${plugs[k] ? 'border-white/10 bg-black/30 text-slate-500' : 'border-amber-300/60 bg-amber-300/20 text-amber-100'}`}>
              <div className="font-mono text-[13px]">{c}</div><div className="text-[9px] uppercase tracking-wide">{plugs[k] ? 'plug in' : 'out'}</div>
            </button>
          ))}
        </div>
        <div className="mt-1 text-[11px] text-slate-400">A plug that is in short-circuits its coil; the box is the sum of the coils whose plugs are out. Rated {BOX.rating} A.</div>
      </div>
    );
  }
  /** Where the galvanometer needle was found to rest with the plug out, as the student wrote it down (a * marks one taken with current flowing). */
  function Rests() {
    const z = useStore((s) => s.zeroRows);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Where the galvanometer needle rests (divisions)</div>
        <div className="font-mono text-[12px] text-slate-200" data-probe="zero-rows">{z.length ? z.map((r) => `${r.div.toFixed(2)}${r.current ? '*' : ''}`).join('  ·  ') : <span className="text-[11px] text-slate-500">None yet. With the plug out: where does the needle stand? A null is where it comes back to that, not necessarily to the middle mark.</span>}</div>
      </div>
    );
  }
  return { ScaleWindow, BoxPanel, Rests };
}

/** The circuit of the sheet: `unknown` names what is in the right gap. */
export function BridgeDiagram({ unknown = 'S' }) {
  const L = '#cbd5e1';
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">The circuit to set up</div>
      <svg viewBox="0 0 560 250" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label={`Metre bridge: resistance box R in the left gap, ${unknown} in the right gap, galvanometer between the middle strip and the jockey, cell and key across the wire`} data-probe="diagram">
        <g stroke={L} strokeWidth={1.6} fill="none">
          <path d="M60 70 H90 M250 70 H280 M280 70 H310 M470 70 H500" /><rect x={90} y={58} width={160} height={24} /><rect x={310} y={58} width={160} height={24} />
          <path d="M60 70 V160 M500 70 V160 M280 70 V112" />
          <line x1={60} y1={160} x2={500} y2={160} strokeWidth={3.4} />
          <circle cx={280} cy={128} r={16} /><path d="M280 144 L226 160" />
          <path d="M60 160 V212 H170 M210 212 H330 M366 212 H500 V160" />
          <line x1={170} y1={200} x2={170} y2={224} strokeWidth={2.4} /><line x1={182} y1={206} x2={182} y2={218} strokeWidth={4} /><line x1={182} y1={212} x2={210} y2={212} />
          <circle cx={330} cy={212} r={3} fill={L} /><circle cx={366} cy={212} r={3} fill={L} /><line x1={330} y1={212} x2={362} y2={198} />
          <polygon points="226,160 220,172 232,172" fill={L} />
        </g>
        <g fill={L} fontSize={14} textAnchor="middle">
          <text x={170} y={52}>R (resistance box)</text><text x={390} y={52}>{unknown}</text><text x={280} y={134}>G</text><text x={60} y={184}>A</text><text x={500} y={184}>B</text><text x={226} y={186}>J</text>
          <text x={143} y={184}>l</text><text x={364} y={184}>100 − l</text><text x={348} y={236}>key K</text><text x={150} y={238}>cell / eliminator</text>
        </g>
      </svg>
    </div>
  );
}
