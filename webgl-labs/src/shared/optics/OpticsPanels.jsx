/**
 * The optical bench's pictures: the three scale lenses with the index marks of the uprights, the white card with what falls on it,
 * the image pin seen from the two head positions, and what the notebook comes to. Every picture is drawn from the traced state
 * (createOpticalBench.js); none of them prints the answer.
 */
import { useId } from 'react';
import { GLASS } from '../ui/kit.jsx';
import { ART, WINDOW_ART, CARD, HEAD, contrast } from './optics.js';

const INK = '#cbd5e1'; const DIM = '#64748b';
const TITLE = 'mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

/* ── The scale under each index mark ───────────────────────────────────────────────────────────────────────────────────── */

const LPX = 50;                                   // pixels per cm in a lens: a millimetre is 5 px
const LW = 220;

/** One lens over the bench scale: the scale slides under a fixed index line, as the upright is moved along the bench. */
export function Lens({ label, mark, probe, badge }) {
  const lo = Math.floor((mark - LW / 2 / LPX) * 10); const hi = Math.ceil((mark + LW / 2 / LPX) * 10);
  const ticks = [];
  for (let k = lo; k <= hi; k += 1) {
    const p = k / 10; const x = LW / 2 + (p - mark) * LPX;
    const cm = k % 10 === 0; const half = k % 5 === 0;
    ticks.push(<line key={k} data-cm={p.toFixed(1)} x1={x} x2={x} y1={58} y2={58 - (cm ? 30 : half ? 21 : 13)} stroke="#1b1b1b" strokeWidth={cm ? 1.8 : half ? 1.3 : 0.9} />);
    if (cm && x > 12 && x < LW - 12) ticks.push(<text key={`t${k}`} x={x} y={74} fill={INK} fontSize={13} fontWeight={600} textAnchor="middle">{p.toFixed(0)}</text>);
  }
  return (
    <div className="mb-1.5">
      <div className="flex items-center justify-between text-[10px] text-slate-400"><span>{label}</span>{badge ? <span className="text-amber-300">{badge}</span> : null}</div>
      <svg viewBox={`0 0 ${LW} 80`} className="w-full rounded-lg border border-white/5 bg-black/40" role="img" aria-label={`${label}: bench scale under the index mark`} data-probe={probe}>
        <rect x={0} y={26} width={LW} height={34} fill="#efe9d6" />
        {ticks}
        <line x1={LW / 2} x2={LW / 2} y1={4} y2={62} stroke="#dc2626" strokeWidth={1.1} />
        <polygon points={`${LW / 2 - 5},2 ${LW / 2 + 5},2 ${LW / 2},12`} fill="#dc2626" />
        <desc>{`Index mark of the ${label.toLowerCase()} at ${(Math.round(mark * 20) / 20).toFixed(2)} cm on the scale, as seen`}</desc>
      </svg>
    </div>
  );
}

export function makeScalePanel(useStore, { key = 'mirror', label = 'Mirror upright', probe = 'mir' } = {}) {
  return function ScalePanel() {
    const o = useStore((s) => s.objectX); const m = useStore((s) => s[`${key}X`]); const c = useStore((s) => s.screenX);
    const needle = useStore((s) => s.needle); const win = useStore((s) => s.object === 'window'); const pin = useStore((s) => s.screenKind === 'pin');
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={TITLE}><span>The bench scale under each index mark</span><span className="normal-case tracking-normal text-slate-500">1 mm divisions</span></div>
        {win ? <div className="mb-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1 text-[11px] text-slate-400" data-probe="scale-obj">Object: the distant window — no lamp on the bench</div> : <Lens label="Lamp upright" mark={o} probe="scale-obj" badge={needle === 'u' ? 'needle in place' : null} />}
        <Lens label={label} mark={m} probe={`scale-${probe}`} badge={needle ? 'needle in place' : null} />
        <Lens label={pin ? 'Pin upright' : 'Screen upright'} mark={c} probe="scale-scr" badge={needle === 'v' ? 'needle in place' : null} />
      </div>
    );
  };
}

/* ── The white card ──────────────────────────────────────────────────────────────────────────────────────────────────── */

const CPX = 40;                                   // pixels per cm on the card
const CW = CARD.w * CPX; const CH = CARD.h * CPX;

/** What falls on the card: the lit figure, blurred by σ, its contrast taken from how a line of that width survives the blur. */
export function makeScreenPanel(useStore, { from = 'mirror' } = {}) {
  return function ScreenPanel() {
    const vw = useStore((s) => s.vw); const object = useStore((s) => s.object);
    const uid = useId().replace(/:/g, '');
    const k = vw.scale; const sg = vw.sigma; const lamp = object === 'lamp';
    const glow = Math.max(0.25, Math.min(1, Math.sqrt(vw.bright)));
    const segs = lamp ? ART : WINDOW_ART;
    const P = (x, y) => [CW / 2 + k * x * CPX, CH / 2 - (k * y + vw.off) * CPX];
    const half = (lamp ? 1 : 0.06) * Math.abs(k); const hh = (lamp ? 1 : 0.045) * Math.abs(k);
    const [cx, cy] = P(0, 0);
    const state = !vw.real && lamp ? 'no image' : sg > 0.07 ? 'blurred' : sg > 0.04 ? 'soft' : 'sharp';
    const lines = vw.real || !lamp ? segs.map((s, i) => {
      const [x1, y1] = P(s[0], s[1]); const [x2, y2] = P(s[2], s[3]);
      const w = s[4] * Math.abs(k); const stroke = Math.hypot(w, 2.355 * sg);
      return <line key={i} data-img={s[4] >= 0.07 || !lamp ? 'wire' : 'gauze'} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1f2937" strokeWidth={Math.max(0.6, stroke * CPX)} strokeOpacity={contrast(w, sg) * 0.95} />;
    }) : null;
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={TITLE}><span>The white card, seen from the {from}</span><span className={state === 'sharp' ? 'text-emerald-300' : state === 'no image' ? 'text-rose-300' : 'text-amber-300'}>{state}</span></div>
        <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full rounded-xl border border-white/5" role="img" aria-label="White card with the picture on it" data-probe="screen" data-sigma={sg.toFixed(4)} data-state={state}>
          <defs>
            <clipPath id={`${uid}c`}><rect x={0} y={0} width={CW} height={CH} /></clipPath>
            <filter id={`${uid}b`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={Math.max(0.4, sg * CPX)} /></filter>
            <radialGradient id={`${uid}g`}><stop offset="0" stopColor="#fff3cf" stopOpacity="0.55" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" /></radialGradient>
          </defs>
          <rect x={0} y={0} width={CW} height={CH} fill="#8b909b" />
          {Array.from({ length: CARD.w - 1 }, (_, i) => <line key={`gx${i}`} x1={(i + 1) * CPX} x2={(i + 1) * CPX} y1={0} y2={CH} stroke="rgba(255,255,255,0.10)" strokeWidth={1} />)}
          {Array.from({ length: CARD.h - 1 }, (_, i) => <line key={`gy${i}`} y1={(i + 1) * CPX} y2={(i + 1) * CPX} x1={0} x2={CW} stroke="rgba(255,255,255,0.10)" strokeWidth={1} />)}
          <g clipPath={`url(#${uid}c)`}>
            {vw.real || !lamp ? <rect x={cx - half * CPX} y={cy - hh * CPX} width={2 * half * CPX} height={2 * hh * CPX} fill="#fff3cf" opacity={glow} filter={`url(#${uid}b)`} data-img="lit" /> : null}
            {!vw.real && lamp ? <circle cx={CW / 2} cy={CH / 2 - vw.off * CPX} r={Math.min(300, Math.max(10, vw.spot.rho * CPX))} fill={`url(#${uid}g)`} opacity={Math.min(0.9, 0.25 + vw.bright * 0.15)} data-img="glow" /> : null}
            {lines}
          </g>
          <line x1={CW / 2 - 7} x2={CW / 2 + 7} y1={CH / 2} y2={CH / 2} stroke="#b45309" strokeWidth={1} /><line y1={CH / 2 - 7} y2={CH / 2 + 7} x1={CW / 2} x2={CW / 2} stroke="#b45309" strokeWidth={1} />
          <text x={6} y={14} fill="#e5e7eb" fontSize={11}>1 cm squares</text>
          <desc>{!vw.real && lamp ? 'No image: the light spreads over the card as a glow' : `Picture on the card is ${state}${lamp ? `, ${(Math.abs(k) * 2).toFixed(1)} cm tall, inverted` : ', the window upside down'}, ${Math.abs(vw.off) < 0.2 ? 'in the middle of the card' : `${(Math.round(Math.abs(vw.off) * 5) / 5).toFixed(1)} cm ${vw.off > 0 ? 'above' : 'below'} the middle`}`}</desc>
        </svg>
      </div>
    );
  };
}

/* ── The pin ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const PPX = 140; const PW = 250; const PH = 190;   // pixels per cm in the pin view

/** The pin and the real image in the air, from two head positions: the pin that is at the image does not move against it. */
export function makePinPanel(useStore, { title = 'The pin against the image in the air', thing = 'pin', hint = 'If the pin seems to move against the image when you change sides, it is not at the image: move it to where it stays put.' } = {}) {
  return function PinPanel() {
    const pin = useStore((s) => s.pin); const vw = useStore((s) => s.vw);
    const m = Math.abs(vw.scale);
    const view = (i, head) => {
      const shift = pin.shifts[i]; const seen = pin.seen[i];
      const cx = PW / 2; const cy = 78;
      const px = cx + shift * PPX; const py = cy + vw.off * PPX;
      const w = Math.min(7, Math.max(2.4, 0.07 * m * PPX));
      const said = !pin.real ? 'no real image' : !seen ? 'the image is lost from here' : Math.abs(shift * PPX) < 0.9 ? `the ${thing} seems to be on the image` : shift < 0 ? `the ${thing} seems to the left of the image` : `the ${thing} seems to the right of the image`;
      return (
        <div key={i} className="flex-1">
          <div className="mb-0.5 text-center text-[10px] text-slate-400">{head}</div>
          <svg viewBox={`0 0 ${PW} ${PH}`} className="w-full rounded-lg border border-white/5 bg-black/60" role="img" aria-label={`Pin and image seen with the head ${head}`} data-probe={`pin-${i ? 'right' : 'left'}`}>
            {pin.real && seen ? (
              <g>
                <line data-cross="v" x1={cx} x2={cx} y1={0} y2={PH} stroke="#fde68a" strokeWidth={w} strokeOpacity={0.9} />
                <line data-cross="h" y1={cy} y2={cy} x1={0} x2={PW} stroke="#fde68a" strokeWidth={w} strokeOpacity={0.9} />
                <polygon data-pin="tip" points={`${px - 3.5},${PH} ${px + 3.5},${PH} ${px},${py}`} fill="#d1d5db" stroke="#0f172a" strokeWidth={0.8} />
              </g>
            ) : <text x={PW / 2} y={PH / 2} fill={DIM} fontSize={12} textAnchor="middle">{pin.real ? 'the eye is outside the beam: no image from here' : 'no real image to see'}</text>}
          </svg>
          <div className="mt-0.5 text-center text-[10px] text-slate-500">{said}</div>
        </div>
      );
    };
    const tip = (i) => (pin.real && pin.seen[i] ? Math.round(pin.shifts[i] * PPX) : null);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={TITLE}><span>{title}</span><span className="normal-case tracking-normal text-slate-500">head {(pin.e ?? HEAD).toFixed(1)} cm either way</span></div>
        <div className="flex gap-2" data-probe="pin" data-tip-left={tip(0) ?? ''} data-tip-right={tip(1) ?? ''}>{view(0, 'head to the left')}{view(1, 'head to the right')}</div>
        <div className="mt-1 text-[11px] text-slate-500">{hint}</div>
      </div>
    );
  };
}

/* ── What the notebook comes to ──────────────────────────────────────────────────────────────────────────────────────── */

export function makeOpticsResults(useStore) {
  return function OpticsResults() {
    const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed);
    if (!a.summary.length) return null;
    const n = a.notes ?? {};
    const flags = a.flags ?? [
      n.noIndex ? `${n.noIndex} without an index correction` : null, n.noImage ? `${n.noImage} with no real image (not counted)` : null,
      n.blurred ? `${n.blurred} with a soft or blurred image` : null, n.heights ? `${n.heights} with the mirror off the lamp’s height` : null,
      n.near ? `${n.near} with the lamp too near the focus` : null, n.far ? `${n.far} with the lamp very far, where the image is small and faint` : null,
      n.parallax ? `${n.parallax} with parallax left in the pin` : null, n.spreadFlag ? 'the values of f differ by more than the readings can explain' : null,
    ].filter(Boolean);
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="results">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">What the readings say</div>
        <ul className="mt-1 space-y-0.5 text-[12px] text-slate-200">
          {a.summary.map((r) => (
            <li key={r.key ?? r.label}>{r.label}: <span className="font-mono">{r.value.toFixed(r.dp ?? 2)} {r.unit}</span>{r.err ? <span className="text-slate-400"> ± {r.err.toFixed(r.dp ?? 2)}</span> : null}{revealed && r.actual !== undefined && r.actual !== null ? <span className="text-sky-300"> — actual {Number(r.actual).toFixed(r.dp ?? 2)}</span> : null}</li>
          ))}
        </ul>
        {flags.length ? <div className="mt-2 text-[12px] text-amber-200">Of these readings: {flags.join('; ')}.</div> : null}
      </div>
    );
  };
}
