/** The pictures and the results panel of XI-PHY-ACT-A7, each a component of `{ useStore }` as SpecHUD's `custom` entries are. */
import { GLASS } from '../../../../shared/ui/kit.jsx';
import { ALL_BOBS, PARALLAX, appears } from '../../../../shared/pendulum/physics.js';
import { WatchPanel, HEAD } from '../../../../shared/pendulum/PendulumPanels.jsx';

const PX = 13; const CX = 320;

/** The stopwatch, without the count of swings (this sheet does not count them). */
export const ClockPanel = (props) => <WatchPanel {...props} tally={false} />;

/**
 * The metre scale below the bob, through a lens that follows the bob along it: ticks to the millimetre, a number at every centimetre, the lowest part of the bob above, and a hair dropped
 * from the lowest point of the bob to the ticks. The reading is the number under the hair. Seen from where the eye is: from the side the bob seems to stand a little along the scale
 * (parallax), the same way at both ends of the swing. At the end of a swing the ticks stand still under the hair for a moment; at any other moment they race past.
 */
export function ScaleLens({ useStore }) {
  const x = useStore((s) => s.sw.x); const eye = useStore((s) => s.eye); const place = useStore((s) => s.place); const bobId = useStore((s) => s.bobId);
  const R = (ALL_BOBS[bobId].dMm / 2) * PX;
  const xa = appears(0.5 + place + x, { eye, par: PARALLAX.scale }) * 1000;                // where the bob seems to stand against the scale, mm from its zero
  const ticks = [];
  for (let mm = Math.floor(xa - 26); mm <= Math.ceil(xa + 26); mm += 1) {
    const px = CX + (mm - xa) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
    ticks.push(<line key={mm} data-mm={mm} x1={px} x2={px} y1={104} y2={104 - (ten ? 36 : five ? 26 : 16)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
    if (ten) ticks.push(<text key={`t${mm}`} x={px} y={140} fontSize={22} fontWeight={600} textAnchor="middle" fill="#cbd5e1">{mm / 10}</text>);
  }
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The scale below the bob, through a lens that follows it (cm)</div>
      <svg viewBox="0 0 640 150" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Scale against the bob" data-probe="scale-window" data-hair-x={CX}>
        <defs><clipPath id="scale-strip"><rect x={0} y={0} width={640} height={44} /></clipPath></defs>
        <g clipPath="url(#scale-strip)"><circle cx={CX} cy={40 - R} r={R} fill="#7b8696" stroke="#334155" strokeWidth={1.2} /></g>
        <rect x={0} y={46} width={640} height={62} fill="#d9c9a4" />
        {ticks}
        <line x1={CX} x2={CX} y1={40} y2={104} stroke="#ef4444" strokeWidth={1.5} data-hair="true" />
        <desc>{`Bob at ${(xa / 10).toFixed(2)} cm of the scale, eye ${eye}`}</desc>
      </svg>
    </div>
  );
}

const TONE = { warn: 'border-amber-300/30 bg-amber-400/10 text-amber-100', info: 'border-sky-300/25 bg-sky-400/10 text-sky-100' };
const PCT = (x) => `${(x * 100).toFixed(0)} %`;

/** What the notebook has come to, the flags the readings raise, and — after `reveal` — what the pendulum really did. */
export function Results({ useStore }) {
  const a = useStore((s) => s.analysis); const revealed = useStore((s) => s.revealed);
  const t = a.truth;
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="results">
      <div className={HEAD}>What your readings come to</div>
      {a.lines.length === 0 ? <div className="text-[11px] text-slate-500">Read the rest position, let the bob swing with the watch running, and read the scale at the end of a swing at regular intervals: the decay constant and the half-life appear here, worked out from what you wrote down.</div> : (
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
          <div className="mb-1 font-semibold">What the pendulum really did</div>
          <div data-probe="truth-b">With the real amplitudes at the times you read them, the same line gives b = {Number.isFinite(t.bTrue) ? t.bTrue.toFixed(5) : '—'}{Number.isFinite(t.seTrue) ? ` ± ${t.seTrue.toFixed(5)}` : ''} s⁻¹: what is left of the difference from yours is in your readings.</div>
          {t.shares ? (
            <div className="mt-1" data-probe="truth-where">The decay constant was not one number: {t.b1.toFixed(5)} s⁻¹ at {t.A1.toFixed(1)} cm, {t.b2.toFixed(5)} s⁻¹ at {t.A2.toFixed(1)} cm. At the middle of your run the energy went: {PCT(t.shares.bob)} to the air dragging the bob (as the square of its speed), {PCT(t.shares.thread)} to the air on the thread, {PCT(t.shares.pivot)} to the stand and the cork, {PCT(t.shares.stokes)} to the air’s viscosity.</div>
          ) : null}
          <ul className="mt-1 space-y-0.5 font-mono text-[10.5px]">
            {t.rows.map((r) => (
              <li key={r.n} data-truth-row={r.n}>#{r.n}: A really {r.Atrue.toFixed(2)} cm (yours {r.dA >= 0 ? '+' : '−'}{Math.abs(r.dA).toFixed(1)} mm){r.notes.length ? ` — ${r.notes.join('; ')}` : ''}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
