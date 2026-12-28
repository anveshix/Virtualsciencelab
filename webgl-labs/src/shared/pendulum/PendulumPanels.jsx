/**
 * The pendulum bench's pictures for the panel, drawn from the state of the bench: the metre rule through a hand lens (where the top of the bob stands against the ticks, seen from
 * where the eye is), the vernier callipers on the bob, the stopwatch and the count the student keeps, and the bob's path seen from above. A lab puts them in its `instruments`.
 * Each is a component of `{ useStore }`, as SpecHUD's `custom` entries are.
 */
import { useMemo } from 'react';
import { GLASS, Action } from '../ui/kit.jsx';
import { VernierSVG } from '../measure/ReadingWindow.jsx';
import { VERNIER } from './createPendulumBench.js';
import { ALL_BOBS, PARALLAX, EYE_SIDE, appears, watchText } from './physics.js';
import { balanceOf } from './balanceKit.js';

export const HEAD = 'mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const PX = 26; const CX = 320;

/** The rule beside the thread, through a lens: ticks to the millimetre, the thread above them, and the top of the bob against the ticks. The rule is laid on its side, zero to the left. */
export function RuleWindow({ useStore }) {
  const key = useStore((s) => `${s.bobId}|${s.knot}|${s.eye}|${s.hidden.ruleZero}`);
  const v = useMemo(() => {
    const s = useStore.getState(); const b = ALL_BOBS[s.bobId];
    const ellMm = appears(s.ell(), { zeroErr: s.hidden.ruleZero, eye: s.eye, par: PARALLAX.rule }) * 1000;
    return { ellMm, eyeMm: b.eyeMm, rMm: b.dMm / 2, eye: s.eye };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, useStore]);
  const centre = Math.round(v.ellMm / 10) * 10; const ex = CX + (v.ellMm - centre) * PX;
  const ticks = [];
  for (let mm = centre - 12; mm <= centre + 12; mm += 1) {
    const x = CX + (mm - centre) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
    ticks.push(<line key={mm} data-mm={mm} x1={x} x2={x} y1={104} y2={104 - (ten ? 36 : five ? 26 : 16)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
    if (ten) ticks.push(<text key={`t${mm}`} x={x} y={140} fontSize={22} fontWeight={600} textAnchor="middle" fill="#cbd5e1">{mm / 10}</text>);
  }
  const knot = ex - v.eyeMm * PX; const R = v.rMm * PX;
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The rule beside the thread, through a lens (cm from the cork)</div>
      <svg viewBox="0 0 640 150" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Rule against the top of the bob" data-probe="length-window" data-end-x={ex.toFixed(1)}>
        <defs><clipPath id="rule-strip"><rect x={0} y={0} width={640} height={44} /></clipPath></defs>
        <g clipPath="url(#rule-strip)">
          <line x1={0} x2={knot} y1={22} y2={22} stroke="#ece6d6" strokeWidth={3} />
          <circle cx={knot + 3} cy={22} r={9} fill="none" stroke="#cfd5de" strokeWidth={3} />
          <circle data-bob="top" cx={ex + R} cy={22} r={R} fill="#7b8696" stroke="#334155" strokeWidth={1.2} />
        </g>
        <rect x={0} y={46} width={640} height={62} fill="#d9c9a4" />
        {ticks}
        <desc>{`Top of the bob seen at ${(v.ellMm / 10).toFixed(2)} cm of the rule, eye ${v.eye}`}</desc>
      </svg>
    </div>
  );
}

/** The vernier callipers on the bob (or closed on nothing, to find the zero error), through a lens. */
export function CalliperWindow({ useStore }) {
  const key = useStore((s) => `${s.cal.opening}|${s.cal.hold}|${s.cal.turn}|${s.bobId}|${s.eye}`);
  const v = useMemo(() => useStore.getState().calView(), [key, useStore]);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>Vernier callipers through a lens (L.C. 0.1 mm)</div>
      <VernierSVG inst={VERNIER} pos={v.display.pos} parallax={v.parallax} />
    </div>
  );
}

/** The stopwatch and the tally the student keeps while the bob swings. */
export function WatchPanel({ useStore, tally: counting = true }) {
  const text = useStore((s) => watchText(s.watchRun === 'running' ? Math.max(0, s.t - s.w0) : s.watchRun === 'stopped' ? Math.max(0, s.w1 - s.w0) : 0));
  const run = useStore((s) => s.watchRun); const tally = useStore((s) => s.tally);
  const st = useStore.getState();
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>{counting ? 'Stopwatch (0.01 s) and your count of swings' : 'Stopwatch (0.01 s)'}</div>
      <div className="flex items-end justify-between gap-3">
        <div className="rounded-lg border border-white/10 bg-black/50 px-3 py-2 font-mono text-3xl tracking-wider text-emerald-300" data-probe="watch" data-run={run}>{text}</div>
        {counting ? (
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">counted</div>
            <div className="font-mono text-2xl text-sky-200" data-probe="tally">{tally}</div>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Action id="watch-start" tone="good" disabled={run !== 'idle'} onClick={() => st.watchStart()} title="Press the start button with your thumb">Start</Action>
        <Action id="watch-stop" tone="warn" disabled={run !== 'running'} onClick={() => st.watchStop()} title="Press it again to stop">Stop</Action>
        <Action id="watch-reset" tone="ghost" disabled={run === 'idle'} onClick={() => st.watchReset()}>Reset</Action>
        {counting ? <Action id="tally-up" tone="primary" onClick={() => st.tallyUp()} title="Click once each time the bob passes the middle the same way">Count one</Action> : null}
        {counting ? <Action id="tally-zero" tone="ghost" onClick={() => st.tallyReset()}>Count: zero</Action> : null}
      </div>
    </div>
  );
}

/** The bob's path seen from above: the last few seconds of where it has been, in centimetres. A swing in one straight line is a line; one let go with a push is an ellipse. */
export function TraceView({ useStore }) {
  const pts = useStore((s) => s.trailSnap); const held = useStore((s) => s.swing);
  const ext = useMemo(() => {
    let m = 6; for (const [x, y] of pts) m = Math.max(m, Math.abs(x), Math.abs(y));
    return [6, 10, 15, 20, 30, 40, 60, 100].find((e) => e >= m * 1.1) ?? 100;
  }, [pts]);
  const S = 110 / ext; const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(130 + x * S).toFixed(1)} ${(130 - y * S).toFixed(1)}`).join('');
  const last = pts.at(-1);
  return (
    <div className={`${GLASS} mb-3 p-3`}>
      <div className={HEAD}>The bob seen from above (the last few seconds of its path)</div>
      <div className="mb-1 font-mono text-[11px] text-slate-300" data-probe="trace-pos">{last ? `now x = ${last[0].toFixed(1)} cm, y = ${last[1].toFixed(1)} cm` : 'at rest'}</div>
      <svg viewBox="0 0 260 260" className="mx-auto w-56 rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Path of the bob seen from above" data-probe="trace" data-held={held} data-extent={ext}>
        <g stroke="#334155" strokeWidth={1}><line x1={130} x2={130} y1={10} y2={250} /><line x1={10} x2={250} y1={130} y2={130} /><rect x={20} y={20} width={220} height={220} fill="none" /></g>
        <text x={246} y={125} fontSize={10} fill="#64748b" textAnchor="end">x</text><text x={134} y={20} fontSize={10} fill="#64748b">y</text>
        <text x={240} y={254} fontSize={10} fill="#64748b" textAnchor="end">±{ext} cm</text>
        <path d={path} fill="none" stroke="#38bdf8" strokeWidth={1.6} strokeLinejoin="round" opacity={0.9} />
        {last ? <circle cx={130 + last[0] * S} cy={130 - last[1] * S} r={4.5} fill="#fbbf24" /> : null}
      </svg>
    </div>
  );
}

/** The callipers readings as written: the zero error and the diameters. */
export function CalBook({ useStore }) {
  const zeros = useStore((s) => s.zeros); const dias = useStore((s) => s.dias);
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const z = mean(zeros.map((r) => r.obs));
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="cal-book">
      <div className={HEAD}>Callipers: zero error and diameters (mm)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="cal-zeros">
        {zeros.length ? `zero: ${zeros.map((r) => r.obs.toFixed(1)).join('  ')}  → mean ${z.toFixed(2)}` : <span className="text-[11px] text-slate-500">No zero error yet: close the jaws on nothing, read the scales, record.</span>}
      </div>
      <div className="mt-1 font-mono text-[12px] text-slate-200" data-probe="cal-dias">
        {dias.length ? `diameter: ${dias.map((r) => `${ALL_BOBS[r.bob].label} ${r.obs.toFixed(1)}`).join('  ·  ')}` : <span className="text-[11px] text-slate-500">No diameters yet: put the bob between the jaws and bring them to rest on it.</span>}
      </div>
    </div>
  );
}

/** The electronic balance: its figure (which rings for a moment after the pan changes), the stability mark, and what is on the pan. */
export function BalancePanel({ useStore }) {
  const text = useStore((s) => balanceOf(s).text); const stable = useStore((s) => balanceOf(s).stable); const pan = useStore((s) => s.pan);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="balance">
      <div className={HEAD}>Electronic balance (0.01 g)</div>
      <div className="flex items-center gap-3">
        <div className="min-w-[8.5rem] rounded-lg border border-white/10 bg-[#0c1710] px-3 py-1.5 text-right font-mono text-[28px] tracking-widest text-emerald-300" data-probe="balance-display" data-stable={stable ? 'yes' : 'no'}>{text}</div>
        <span className="text-sm text-slate-300">g</span>
        <span className={`text-[11px] ${stable ? 'text-emerald-400' : 'text-slate-600'}`} data-probe="balance-stable">{stable ? '● stable' : '○ settling'}</span>
      </div>
      <div className="mt-1 text-[11px] text-slate-400" data-probe="balance-pan">{pan ? `${ALL_BOBS[pan].label} on the pan` : 'the pan is empty'}</div>
    </div>
  );
}

/** The weighings as written. */
export function MassBook({ useStore }) {
  const weighs = useStore((s) => s.weighs);
  return (
    <div className={`${GLASS} mb-3 p-3`} data-probe="mass-book">
      <div className={HEAD}>Balance: the weighings you wrote down (g)</div>
      <div className="font-mono text-[12px] text-slate-200" data-probe="masses">
        {weighs.length ? weighs.map((w) => `${ALL_BOBS[w.bob].label} ${w.obs.toFixed(2)}`).join('  ·  ') : <span className="text-[11px] text-slate-500">Nothing weighed yet: put a bob on the pan, wait for the stability mark, record.</span>}
      </div>
    </div>
  );
}

export { EYE_SIDE };
