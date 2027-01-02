/**
 * record.js — what writing a timed run in the notebook does, for every pendulum lab that times swings: the length noted, the time on the watch, the swings counted; and, out of sight
 * under `hidden`, what the bench really did (how long the pendulum really was, how many swings it really made, whether it was held, drawn too wide, sent round an ellipse), which
 * the lab reads only after `reveal`. A run is refused, with the reason, until it has a time, a length and a count.
 */
import { ALL_BOBS, watchText, meanPeriod } from './physics.js';

/**
 * @param api the bench's own handles (`set get say watch paramsOf`)
 * @param opts `ampLimit` the sheet's limit on the swing, degrees; `extra(s, p, bob)` more of what the bench really was, for the lab's own truth
 */
export function recordTimedRun({ set, get, say, watch, paramsOf }, { ampLimit, extra = () => ({}) }) {
  const s = get(); const run = s.lastRun;
  if (s.watchRun !== 'stopped' || !run) return say({ key: 'no-time', tone: 'info', title: 'Time a run first', detail: 'Start the watch as the bob passes the middle, count the swings, stop it — then record.' });
  if (!s.noted) return say({ key: 'no-length', tone: 'info', title: 'Note the length first', detail: 'Read the rule against the top of the bob and note it; the callipers give the radius to add.' });
  if (s.tally < 1) return say({ key: 'no-count', tone: 'info', title: 'You have not counted any swings', detail: 'Count one each time the bob passes the middle the same way, then record.' });
  const p = paramsOf(s); const b = ALL_BOBS[s.bobId];
  const Treal = meanPeriod(s.log.cross, run.from - 0.5 * p.T0, run.to + 0.5 * p.T0);
  const th = Math.asin(Math.min(1, run.ampStart / p.L)) * (180 / Math.PI);
  const n = s.rows.length + 1; const t = Number(watchText(run.span));
  const row = {
    id: `${n}`, n, bob: s.bobId, bobLabel: b.label, ell: s.noted.ell, N: s.tally, t, pull: s.pull, speed: run.maxSpeed,
    hidden: {
      Ltrue: p.L, Treal: Number.isFinite(Treal) ? Treal : p.T0, span: run.span, crossings: run.crossings, ampStart: th, ampOver: th > ampLimit, side: run.side,
      stale: s.noted.knot !== s.knot || s.noted.bobId !== s.bobId, held: run.held, idle: !run.swinging && run.crossings < 2, droop: p.droop, dMm: b.dMm, mTrue: p.m, ...extra(s, p, b),
    },
  };
  watch.send('RESET');
  set((st) => ({ rows: [...st.rows, row], tally: 0, watchRun: watch.state, w0: 0, w1: 0, lastRun: null, acts: st.acts + 1, message: null }));
  return undefined;
}
