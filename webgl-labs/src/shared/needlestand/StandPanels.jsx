/**
 * The gauge of the needle stand (XII-PHY-B08): the stand's scale seen at the clamp's index line, drawn from the state — a strip of boxwood with millimetre ticks
 * that slides past a fixed red line as the clamp is raised and lowered, so the reading is made from the picture, not printed. Also the layer of liquid in words.
 */
import { GLASS } from '../ui/kit.jsx';
import { MIRRORS, LIQUIDS, coverDepth } from './stand.js';
import { layerWord } from './createMirrorStandBench.js';

const INK = '#cbd5e1';
const TITLE = 'mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const LPX = 50;                                   // pixels per cm in the window: a millimetre is 5 px
const LH = 220; const LWD = 150;

/** The scale under the clamp's index line: marks rise up the window; the line is at its middle. */
export function Gauge({ mark, probe = 'scale-clamp', label = 'Clamp on the stand’s scale' }) {
  const lo = Math.floor((mark - LH / 2 / LPX) * 10); const hi = Math.ceil((mark + LH / 2 / LPX) * 10);
  const ticks = [];
  for (let k = lo; k <= hi; k += 1) {
    const p = k / 10; const y = LH / 2 - (p - mark) * LPX;
    const cm = k % 10 === 0; const half = k % 5 === 0; const len = cm ? 30 : half ? 21 : 13;
    ticks.push(<line key={k} data-cm={p.toFixed(1)} x1={46} x2={46 + len} y1={y} y2={y} stroke="#1b1b1b" strokeWidth={cm ? 1.8 : half ? 1.3 : 0.9} />);
    if (cm && y > 10 && y < LH - 10) ticks.push(<text key={`t${k}`} x={92} y={y + 4.5} fill="#1b1b1b" fontSize={13} fontWeight={700}>{p.toFixed(0)}</text>);
  }
  return (
    <svg viewBox={`0 0 ${LWD} ${LH}`} className="mx-auto h-56 rounded-lg border border-white/5 bg-black/40" role="img" aria-label={`${label}: the stand's scale under the index line`} data-probe={probe}>
      <rect x={40} y={0} width={86} height={LH} fill="#efe9d6" />
      {ticks}
      <line x1={14} x2={LWD - 10} y1={LH / 2} y2={LH / 2} stroke="#dc2626" strokeWidth={1.1} />
      <polygon points={`2,${LH / 2 - 6} 2,${LH / 2 + 6} 14,${LH / 2}`} fill="#dc2626" />
      <desc>{`The index line of the clamp is at ${(Math.round(mark * 20) / 20).toFixed(2)} cm on the stand's scale, as seen`}</desc>
    </svg>
  );
}

export function makeStandPanels(useStore) {
  return function StandPanel() {
    const mark = useStore((s) => s.clamp); const slide = useStore((s) => s.slide); const mirrorId = useStore((s) => s.mirrorId);
    const liquidId = useStore((s) => s.liquidId); const depth = useStore((s) => s.depth);
    const cover = coverDepth(MIRRORS[mirrorId].R, MIRRORS[mirrorId].ap);
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="gauge">
        <div className={TITLE}><span>The stand’s scale at the clamp</span><span className="normal-case tracking-normal text-slate-500">1 mm divisions</span></div>
        <div className="flex items-center gap-3">
          <Gauge mark={mark} />
          <div className="flex-1 space-y-1 text-[11px] text-slate-400">
            <div>Read where the red line crosses the scale. Half a division is as fine as the eye can go.</div>
            <div className="text-slate-300" data-probe="layer">Liquid in the mirror: <span className="text-sky-200">{depth > 0 ? `${LIQUIDS[liquidId].label}, ${layerWord(depth, cover)}` : 'none — the mirror is dry'}</span></div>
            <div className="text-slate-500" data-probe="slide">The stand’s slide reads {slide.toFixed(2)} cm.</div>
          </div>
        </div>
      </div>
    );
  };
}
