/**
 * The sample through a hand lens. The column is 3 mm tall — a dot at bench distance — and it is what the whole
 * experiment is about, so it is drawn large from the same engine numbers as the 3D capillary: sintering is the
 * solid shrinking away from the wall, the first drop is liquid at the seal, and the last crystal leaves a clear
 * column with a meniscus.
 */
import { LIQUID_VISIBLE_FRACTION, SINTER_FRACTION } from '../engine/compounds.js';

const X = 104; const BORE = 52; const SEAL = 160; const FULL = 112;
const rgb = (c) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v))).join(',')})`;
const frac = (v) => v - Math.floor(v);
/* Fixed grain positions: powder that is not melting does not crawl. */
const GRAINS = Array.from({ length: 80 }, (_, i) => [frac(Math.sin(i * 127.1 + 1) * 43758.5453), frac(Math.sin(i * 311.7 + 2) * 24634.6345)]);
const GRAIN = { flake: [4.2, 1.6], needle: [1.3, 5], prism: [2.8, 2.6] };

export function CapillaryLens({ melted, loss, colour, habit }) {
  const top = FULL * (1 - loss);
  const sintered = melted >= SINTER_FRACTION;
  const pull = sintered && melted < 0.999 ? Math.min(6, 2 + melted * 8) : 0;
  const liquid = melted >= 0.999 ? top : top * melted;
  const solid = Math.max(0, top - liquid) * (sintered ? 0.94 : 1);
  const state = top < 2 ? 'empty — the sample has sublimed away'
    : melted >= 0.999 ? 'a clear liquid — the last crystal has gone'
    : melted >= LIQUID_VISIBLE_FRACTION ? 'liquid at the seal, solid above'
      : sintered ? 'sintering — shrinking from the wall' : 'dry powder';
  const [rx, ry] = GRAIN[habit] ?? GRAIN.prism;
  const surface = SEAL - liquid;
  const base = surface - solid;
  return (
    <div className="mb-3 rounded-xl border border-white/5 bg-black/20 p-3">
      <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">The capillary through a lens</div>
      <svg viewBox="0 0 260 180" className="h-36 w-full" role="img" aria-label="The sample in the capillary, magnified" data-probe="capillary-lens">
        <rect x={0} y={0} width={260} height={180} rx={10} fill="#3b3320" />
        {liquid > 0.5 && (
          <path d={`M${X} ${surface} q${BORE / 2} ${Math.min(9, liquid / 3)} ${BORE} 0 V${SEAL} q${-BORE / 2} ${BORE / 2.6} ${-BORE} 0 Z`} fill="#e8d9a2" opacity={0.55} stroke="#fff6d5" strokeWidth={1.4} />
        )}
        {solid > 0.5 && (
          <g>
            <rect x={X + pull} y={base} width={BORE - 2 * pull} height={solid} rx={sintered ? 9 : 2} fill={rgb(colour)} opacity={sintered ? 0.82 : 1} />
            {GRAINS.map(([a, b], i) => (
              <ellipse key={i} cx={X + pull + 4 + a * (BORE - 2 * pull - 8)} cy={base + 3 + b * Math.max(0, solid - 6)} rx={rx} ry={ry}
                fill="#7c7a6d" opacity={sintered ? 0.14 : 0.34} />
            ))}
          </g>
        )}
        {loss > 0.005 && <rect x={X} y={22} width={BORE} height={10} fill="#f8fafc" opacity={Math.min(0.85, 0.15 + loss * 2)} />}
        <path d={`M${X} 6 V${SEAL} q${BORE / 2} ${BORE / 2.6} ${BORE} 0 V6`} fill="none" stroke="#cbd5e1" strokeWidth={3} opacity={0.85} />
        <line x1={X + 7} x2={X + 7} y1={10} y2={SEAL} stroke="#ffffff" strokeWidth={2.5} opacity={0.28} />
        <desc>{`Capillary: ${state}, ${Math.round(melted * 100)} % melted`}</desc>
      </svg>
      <div className="mt-1 text-[11px] text-slate-400">{state}</div>
    </div>
  );
}
