/**
 * createBeamBalance — the store of a beam-balance bench. The state is physical: which balance, what is on each pan, how the beam is
 * held (arrested, half-released, swinging), the angle and angular velocity of the beam, the friction of its knife edges, the
 * levelling feet, the draughts, how the weights have been handled. What the pointer reads and where it will come to rest follow from
 * it (beam.js). The student does the rest: level, find the zero, balance, watch the swing, note the turning points, find the resting
 * point, the sensitivity, the mass.
 */
import { create } from 'zustand';
import { mulberry32 } from '../numerics.js';
import {
  BALANCES, BODIES, WEIGHT, OPTICS, SCALE_END, EYE, PARALLAX_DIV, WEAR0, advance, beamState, bubbleMm, edgeCondition, jolt, makeBox,
  mean, noted, nominalOn, restingPoint, tiltOf, panLoad, airFactor, RHO_REF, RIDER_MAX,
} from './beam.js';

export const SEED = 20260905;
export const SPEEDS = [0, 1, 2, 4, 8];
const TRACE_EVERY = 0.25; const TRACE_KEEP = 240;
const MAX_MARKS = 5;
const MOVING = 0.3;                              // |v| / (ω₀ A): a pointer more than ~17° of its swing short of the end is still moving
const r4 = (x) => Number(x.toFixed(4));
const r2 = (x) => Number(x.toFixed(2));
const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));
const bodyOn = (s) => s.pans.L.body ?? s.pans.R.body ?? null;
const bodyPanOf = (s) => (s.pans.L.body ? 'L' : s.pans.R.body ? 'R' : null);
const loadKey = (s) => `${s.balance}|${s.pans.L.body ?? ''}:${s.pans.L.weights.join(',')}|${s.pans.R.body ?? ''}:${s.pans.R.weights.join(',')}|${s.rider.mg}${s.rider.side}`;
const describe = (s) => {
  const side = (p, k) => [p.body ? BODIES[p.body].short : null, ...p.weights.map((id) => WEIGHT[id].label), s.rider.mg > 0 && s.rider.side === k ? `rider ${s.rider.mg} mg` : null].filter(Boolean).join(' + ') || 'empty';
  return { left: side(s.pans.L, 'L'), right: side(s.pans.R, 'R') };
};

/** What the notebook comes to: the zero, the sensitivity at each load, and each body's mass — by single weighing and, if both arrangements were weighed, by double weighing. */
export function analyse(log) {
  const rows = log.filter((r) => r.kind === 'series');
  const out = { summary: [], notes: {}, n: rows.length, R0: null, S: {}, bodies: {}, series: [] };
  if (!rows.length) return out;
  const bal = rows.at(-1).balance; const mine = rows.filter((r) => r.balance === bal);
  const empties = mine.filter((r) => !r.body && r.wL === 0 && r.wR === 0);
  const R0 = empties.length ? mean(empties.map((r) => r.R)) : null;
  out.R0 = R0;
  if (R0 !== null) out.summary.push({ label: 'Zero of the balance, R₀ (both pans empty)', value: R0, unit: 'div', dp: 2, err: empties.length > 1 ? sd(empties.map((r) => r.R)) / Math.sqrt(empties.length) : 0, actual: mean(empties.map((r) => r.zeroTrue)), n: empties.length });

  /* The sensitivity at each load: how far the resting point moves for a milligram, from two weighings of the same load that differ by 5 to 300 mg. */
  const groups = {};
  for (const r of mine) (groups[`${r.body ?? '-'}|${r.bodyPan ?? '-'}`] ??= []).push(r);
  for (const [k, rs] of Object.entries(groups)) {
    const ss = [];
    for (let i = 0; i < rs.length; i += 1) {
      for (let j = i + 1; j < rs.length; j += 1) {
        const d = Math.round((rs[j].wL - rs[j].wR - (rs[i].wL - rs[i].wR)) * 1e6) / 1000;          // mg, free of the rounding of the grams it was added up in
        if (Math.abs(d) >= 5 && Math.abs(d) <= 300 && Math.abs(rs[i].R) <= SCALE_END && Math.abs(rs[j].R) <= SCALE_END) ss.push((rs[j].R - rs[i].R) / d);
      }
    }
    if (ss.length) out.S[k] = { value: mean(ss), n: ss.length, actual: mean(rs.map((r) => r.sensTrue)), body: rs[0].body, load: mean(rs.map((r) => r.total)) };
  }
  const anyS = Object.values(out.S).sort((a, b) => b.load - a.load)[0] ?? null;
  for (const [k, v] of Object.entries(out.S)) {
    out.summary.push({ label: v.body ? `Sensitivity S with ${BODIES[v.body].short} on the pan (divisions per mg)` : 'Sensitivity S, no load (divisions per mg)', value: v.value, unit: 'div/mg', dp: 3, actual: v.actual, n: v.n, key: k });
  }

  /* The mass of each body: weights in the pans plus what the pointer's offset from the zero comes to. */
  const borrowed = [];
  const byBody = {}; const perRow = {};
  for (const r of mine.filter((x) => x.body)) (byBody[r.body] ??= { L: [], R: [] })[r.bodyPan].push(r);
  for (const [id, sides] of Object.entries(byBody)) {
    const b = BODIES[id];
    const mass = (r) => {
      const own = out.S[`${r.body}|${r.bodyPan}`] ?? anyS; const S = own ? own.value : null;
      if (S !== null && !out.S[`${r.body}|${r.bodyPan}`]) borrowed.push(r.trial);
      const adj = S === null ? 0 : (r.R - (R0 ?? 0)) / (1000 * S);
      return r.bodyPan === 'L' ? r.wR - r.wL + adj : r.wL - r.wR - adj;
    };
    const ML = sides.L.map(mass); const MR = sides.R.map(mass);
    perRow[id] = [...sides.L.map((r, i) => [r.trial, ML[i]]), ...sides.R.map((r, i) => [r.trial, MR[i]])].sort((a, b) => a[0] - b[0]);
    const both = ML.length && MR.length;
    const all = [...ML, ...MR];
    const M = both ? Math.sqrt(mean(ML) * mean(MR)) : mean(all);
    const err = Math.hypot(sd(both ? [mean(ML), mean(MR)] : all) / Math.sqrt(both ? 2 : all.length), 0.0005);
    const corrected = (M * airFactor(RHO_REF)) / airFactor(b.rho);
    out.bodies[id] = { M, ML, MR, both: Boolean(both), n: all.length, err, corrected };
    out.summary.push({ label: `Mass of body ${b.short} by weighing in air${both ? ' (double weighing: √(M₁M₂))' : ML.length ? ' (body on the left pan)' : ' (body on the right pan)'}`, value: M, unit: 'g', dp: 4, err, n: all.length, key: `m-${id}` });
    if (both && mean(MR) > 0) {
      const ratio = Math.sqrt(mean(ML) / mean(MR));
      out.summary.push({ label: `Ratio of the arms a₁/a₂ = √(M₁/M₂), body ${b.short}`, value: ratio, unit: '', dp: 5, actual: BALANCES[bal].aL / BALANCES[bal].aR, key: `arm-${id}` });
    }
    out.summary.push({ label: `Mass of body ${b.short} corrected for the air it displaces (its density ${b.rho} g/cm³; the weights are referred to ${RHO_REF})`, value: corrected, unit: 'g', dp: 4, err, actual: b.vac, key: `mv-${id}` });
  }
  out.notes = {
    moving: mine.filter((r) => r.flags.moving).length, sameSide: mine.filter((r) => r.flags.sameSide).length, off: mine.filter((r) => r.flags.off).length,
    open: mine.filter((r) => r.doors === 'open').length, unlevelled: mine.filter((r) => Math.abs(r.tiltMrad) > 1.5).length,
    borrowed: new Set(borrowed).size, noZero: Object.keys(byBody).length && R0 === null ? 1 : 0, eyes: new Set(mine.map((r) => r.eye)).size > 1 ? 1 : 0,
  };
  out.series = Object.entries(perRow).map(([id, points]) => ({ name: `body ${BODIES[id].short}: mass / g`, points: points.map(([t, m]) => [t, r4(m)]), connect: false }));
  return out;
}

const INITIAL = (rng) => {
  const box = makeBox(rng);
  return {
    balance: 'standard', arrest: 'arrested', theta: 0, omega: 0, drive: 0, t: 0, tFree: 0, speed: 4,
    pans: { L: { body: null, weights: [] }, R: { body: null, weights: [] } }, rider: { mg: 0, side: 'R' }, bodyId: 'bodyA', weightSide: 'R', grip: 'forceps', doors: 'open', eye: 'centre',
    feet: { L: r2(0.6 + 1.2 * rng()), R: r2(-1.3 + 1.2 * rng()) }, box, warm: {}, wearMg: WEAR0,
    marks: [], trace: [], traceSeries: [], lastTrace: 0, message: null, acts: 0, revealed: false,
  };
};

export function createBeamBalance() {
  let rng = mulberry32(SEED);
  return create((set, get) => {
    const act = (patch, m = null) => set((s) => ({ ...patch, acts: s.acts + 1, message: m ? { ...m, at: s.acts + 1 } : null }));
    const say = (m) => set((s) => ({ acts: s.acts + 1, message: { ...m, at: s.acts + 1 } }));

    /** Changing what is on a pan: with the beam not arrested the pan lands on its knife edge with a jolt, and the edge is damaged for good. */
    const loadChange = (s, deltaG, patch) => {
      const j = jolt(s.arrest, deltaG);
      const base = { ...patch, marks: [], traceSeries: seriesOf({ ...s, marks: [] }) };
      if (!j) return { patch: base, message: null };
      const wearMg = Math.min(6, s.wearMg + j);
      return {
        patch: { ...base, wearMg },
        message: s.arrest === 'half'
          ? { key: 'jolt-half', tone: 'warn', title: 'The beam was only half-released', detail: 'The pan was changed with the beam half-raised: a smaller jolt, but still a jolt on the knife edges. Arrest the beam completely before touching a pan.' }
          : { key: 'jolt', tone: 'bad', title: 'The beam was swinging when the pan was changed', detail: 'The pan came down on its knife edge with a jolt. A knocked edge never recovers: the beam is stickier and a little less sensitive from now on. Always arrest the beam before you touch a pan.' },
      };
    };
    const grease = (s, ids) => {
      if (s.grip !== 'fingers') return s.box;
      const g = { ...s.box.grease };
      for (const id of ids) g[id] = r4(Math.min(2, g[id] + 0.15 + 0.3 * rng()));
      return { ...s.box, grease: g };
    };
    const traced = (s, patch, seconds) => {
      // sample the pointer for the trace as time goes by
      let { trace, lastTrace, tFree } = s;
      if (s.arrest === 'free') {
        tFree += seconds;
        if (tFree - lastTrace >= TRACE_EVERY - 1e-9) { trace = [...trace, [r2(tFree), r2(OPTICS * patch.theta)]].slice(-TRACE_KEEP); lastTrace = tFree; }
      }
      return { ...patch, trace, lastTrace, tFree };
    };
    /** Bench time passes: in steps of a quarter second (so the trace has its samples), but as ONE change of state, so a frame renders once. */
    const advanceBy = (seconds) => set((s0) => {
      let s = s0; let left = seconds;
      while (left > 1e-9) { const h = Math.min(left, TRACE_EVERY); left -= h; s = { ...s, ...traced(s, advance(s, h, rng), h) }; }
      return { theta: s.theta, omega: s.omega, drive: s.drive, t: s.t, warm: s.warm, tFree: s.tFree, trace: s.trace, lastTrace: s.lastTrace, traceSeries: s.trace !== s0.trace ? seriesOf(s) : s0.traceSeries };
    });
    const seriesOf = (s) => {
      const marks = s.marks.map((m) => [m.tFree, m.r]);
      return [{ name: 'pointer / div', points: s.trace, connect: true }, ...(marks.length ? [{ name: 'noted', points: marks, connect: false }] : [])];
    };

    return {
      ...INITIAL(rng), log: [], analysis: analyse([]), bench: 0,
      tick: (dt) => { const s = get(); if (!s.speed) return; advanceBy(Math.min(dt, 0.1) * s.speed); },
      advanceBy,
      setSpeed: (v) => set({ speed: Number(v) }),

      setBalance: (id) => set((s) => ({ ...INITIAL(rng), balance: id, bodyId: s.bodyId, grip: s.grip, eye: s.eye, speed: s.speed, log: s.log, analysis: s.analysis, bench: s.bench, acts: s.acts + 1, message: null, box: s.box, feet: s.feet })),
      setBody: (id) => set((s) => {
        const side = bodyPanOf(s);
        if (!side) return { bodyId: id, acts: s.acts + 1, message: null };
        const pans = { ...s.pans, [side]: { ...s.pans[side], body: id } };
        const c = loadChange(s, BODIES[id].vac, { bodyId: id, pans });
        return { ...c.patch, acts: s.acts + 1, message: c.message ? { ...c.message, at: s.acts + 1 } : null };
      }),
      placeBody: (side) => set((s) => {
        const id = s.bodyId; const was = bodyPanOf(s);
        if ((was ?? null) === (side ?? null) && (!side || s.pans[side].body === id)) return { acts: s.acts + 1, message: null };
        const pans = { L: { ...s.pans.L, body: s.pans.L.body === id ? null : s.pans.L.body }, R: { ...s.pans.R, body: s.pans.R.body === id ? null : s.pans.R.body } };
        if (side) pans[side] = { ...pans[side], body: id };
        const warm = side && s.grip === 'fingers' ? { ...s.warm, [id]: Math.min(3, (s.warm[id] ?? 0) + 0.8) } : s.warm;
        const c = loadChange(s, BODIES[id].vac, { pans, warm });
        const m = c.message ?? (side && s.grip === 'fingers' ? { key: 'warm', tone: 'warn', title: 'You handled it with your fingers', detail: 'The body is a little warmer than the case. Warm air rising from it lightens the pan; the reading creeps as it cools. Use forceps or a cloth.' } : null);
        return { ...c.patch, acts: s.acts + 1, message: m ? { ...m, at: s.acts + 1 } : null };
      }),
      toggleWeight: (id) => set((s) => {
        const side = s.pans.L.weights.includes(id) ? 'L' : s.pans.R.weights.includes(id) ? 'R' : null;
        const pans = { L: { ...s.pans.L, weights: s.pans.L.weights.filter((x) => x !== id) }, R: { ...s.pans.R, weights: s.pans.R.weights.filter((x) => x !== id) } };
        if (!side) pans[s.weightSide] = { ...pans[s.weightSide], weights: [...pans[s.weightSide].weights, id] };
        const box = grease(s, [id]);
        const c = loadChange(s, WEIGHT[id].nominal, { pans, box });
        const m = c.message ?? (s.grip === 'fingers' ? { key: 'grease', tone: 'warn', title: 'Fingers leave grease on a weight', detail: `The ${WEIGHT[id].label} now carries a film of moisture and grease and reads a little heavy — for good, and for whoever uses this box next. Use the forceps.` } : null);
        return { ...c.patch, acts: s.acts + 1, message: m ? { ...m, at: s.acts + 1 } : null };
      }),
      setSide: (side) => set((s) => ({ weightSide: side, rider: { ...s.rider, side }, marks: s.rider.mg > 0 && s.rider.side !== side ? [] : s.marks, acts: s.acts + 1, message: null })),
      /** The rider rides on the graduated arm of the side chosen for the weights: 0 to 10 mg. */
      setRider: (mg) => set((s) => ({ rider: { mg: Math.max(0, Math.min(RIDER_MAX, Number(mg))), side: s.weightSide }, marks: [], traceSeries: seriesOf({ ...s, marks: [] }), acts: s.acts + 1, message: null })),
      setGrip: (g) => act({ grip: g }),
      setDoors: (d) => act({ doors: d }),
      setEye: (e) => act({ eye: e }),
      setFootL: (mm) => get().setFeet('L', mm),
      setFootR: (mm) => get().setFeet('R', mm),
      setFeet: (which, mm) => set((s) => ({ feet: { ...s.feet, [which]: Number(mm) }, marks: [], acts: s.acts + 1, message: null })),
      /** Swap the contents of the two pans: the body goes where the weights were, and the weights where the body was (for the double weighing). */
      interchange: () => set((s) => {
        const c = loadChange(s, panLoad(s, 'L') + panLoad(s, 'R'), { pans: { L: s.pans.R, R: s.pans.L }, rider: { ...s.rider, side: s.rider.side === 'L' ? 'R' : 'L' }, weightSide: s.weightSide === 'L' ? 'R' : 'L' });
        return { ...c.patch, acts: s.acts + 1, message: c.message ? { ...c.message, at: s.acts + 1 } : { at: s.acts + 1, key: 'swapped', tone: 'ok', title: 'The pans are interchanged', detail: 'Body and weights have changed sides. Balance it again: the weights needed now differ from the first weighing by twice the effect of any inequality of the arms.' } };
      }),

      /** The beam-raising lever: arrested (beam and pans held), half-released (the beam can move a little), free. */
      setArrest: (mode) => set((s) => {
        if (mode === s.arrest) return { acts: s.acts + 1, message: null };
        if (mode === 'arrested') return { arrest: 'arrested', theta: 0, omega: 0, marks: [], tFree: 0, lastTrace: 0, trace: [], traceSeries: [], acts: s.acts + 1, message: null };
        const kick = (mode === 'free' ? 1 + 0.8 * rng() : 0.5) * (rng() < 0.5 ? -1 : 1) / OPTICS;
        const from = s.arrest === 'arrested';
        return { arrest: mode, ...(from ? { theta: 0, omega: kick } : {}), marks: mode === 'free' && from ? [] : s.marks, acts: s.acts + 1, message: null };
      }),
      /** A gentle push on a pan sets a beam that has hardly moved swinging, about 3 divisions either way. */
      swing: () => set((s) => {
        if (s.arrest !== 'free') return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'no-swing', tone: 'warn', title: 'The beam is not free', detail: 'Release the beam with the lever first; then a gentle push on a pan sets it swinging.' } };
        const b = beamState(s);
        return { omega: s.omega + ((rng() < 0.5 ? -1 : 1) * 3 * b.omega0) / OPTICS, acts: s.acts + 1, message: null };
      }),

      /** Note where the pointer is — at a turning point, if the student has caught one. */
      notePoint: () => set((s) => {
        if (s.arrest !== 'free') return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'no-swing', tone: 'warn', title: 'The pointer is not swinging', detail: s.arrest === 'half' ? 'With the beam half-released the pointer is held near the middle. Release it fully and let it swing.' : 'Release the beam first; turning points are the ends of the pointer’s swing.' } };
        if (s.marks.length >= MAX_MARKS) return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'enough', tone: 'info', title: 'That is five turning points', detail: 'Record the resting point, or clear these and start again.' } };
        const b = beamState(s); const r = OPTICS * s.theta;
        const n = noted(r, s.eye, rng);
        const A = Math.hypot(r - b.rEq, (s.omega * OPTICS) / b.omega0);
        const moving = A > 0.02 && Math.abs(s.omega * OPTICS) / (b.omega0 * A) > MOVING;
        const mark = { n: s.marks.length + 1, r: n.value, tFree: r2(s.tFree), t: s.t, moving, hi: r > b.rEq, off: n.off, eye: s.eye, doors: s.doors, key: loadKey(s) };
        const marks = [...s.marks, mark];
        const m = n.off ? { key: 'off', tone: 'warn', title: 'The pointer is off the scale', detail: 'You can only estimate where it is. Bring the pans nearer to balance so the swing stays on the scale.' } : null;
        return { marks, traceSeries: seriesOf({ ...s, marks }), acts: s.acts + 1, message: m ? { ...m, at: s.acts + 1 } : null };
      }),
      clearMarks: () => set((s) => ({ marks: [], traceSeries: seriesOf({ ...s, marks: [] }), acts: s.acts + 1, message: null })),

      /** File the five turning points, with what was on the pans, as one line of the notebook. */
      recordSeries: () => set((s) => {
        if (s.marks.length !== MAX_MARKS) return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'few', tone: 'warn', title: `Five turning points are needed — you have ${s.marks.length}`, detail: 'Watch the pointer and note it at each end of its swing: three on one side and two on the other.' } };
        const tps = s.marks.map((m) => m.r); const R = r4(restingPoint(tps));
        const sameSide = s.marks.some((m, i) => i > 0 && m.hi === s.marks[i - 1].hi);
        const flags = { sameSide, moving: s.marks.some((m) => m.moving), off: s.marks.some((m) => m.off), changed: s.marks.some((m) => m.key !== loadKey(s)) };
        const b = beamState(s); const d = describe(s);
        const empty = { ...s, pans: { L: { body: null, weights: [] }, R: { body: null, weights: [] } } };
        const row = {
          id: `${s.log.length}`, trial: s.log.filter((r) => r.kind === 'series').length + 1, kind: 'series', balance: s.balance, body: bodyOn(s), bodyPan: bodyPanOf(s),
          left: d.left, right: d.right, wL: r4(nominalOn(s, 'L')), wR: r4(nominalOn(s, 'R')), tp1: tps[0], tp2: tps[1], tp3: tps[2], tp4: tps[3], tp5: tps[4], tps, R,
          eye: s.marks.some((m) => m.eye !== s.marks[0].eye) ? 'mixed' : s.marks[0].eye, doors: s.marks.some((m) => m.doors === 'open') ? 'open' : 'closed', tiltMrad: r2(tiltOf(s) * 1000), sensTrue: b.sens, total: b.total, zeroTrue: beamState(empty).rEq + (EYE[s.marks[0].eye] ?? 0) * PARALLAX_DIV,
          flags, wear: edgeCondition(s.wearMg),
        };
        row.note = [flags.sameSide ? 'two turning points on one side' : null, flags.moving ? 'noted while the pointer was moving' : null, flags.off ? 'pointer off the scale' : null, flags.changed ? 'the load changed during the series' : null, row.doors === 'open' ? 'case open: draughts' : null, Math.abs(row.tiltMrad) > 1.5 ? 'not level' : null].filter(Boolean).join('; ');
        const log = [...s.log, row];
        return {
          log, analysis: analyse(log), marks: [], traceSeries: seriesOf({ ...s, marks: [] }), acts: s.acts + 1,
          message: flags.sameSide || flags.moving || flags.off || flags.changed
            ? { at: s.acts + 1, key: 'series-flagged', tone: 'warn', title: `Recorded, R = ${R.toFixed(2)} — but the series is not clean`, detail: row.note.split('; ').filter(Boolean).slice(0, 2).join('; ') || 'Look at the notes in the notebook.' }
            : { at: s.acts + 1, key: 'series', tone: 'ok', title: `Resting point R = ${R.toFixed(2)} divisions`, detail: 'R = ½ [mean of turning points 1, 3, 5 + mean of 2, 4]. The odd count on one side and the even on the other cancels the steady decay of the swing.' },
        };
      }),

      peek: () => { const s = get(); const b = beamState(s); return { ...b, r: OPTICS * s.theta, v: s.omega * OPTICS, bubble: bubbleMm(s), tilt: tiltOf(s), condition: edgeCondition(s.wearMg) }; },
      clearLog: () => set({ log: [], analysis: analyse([]) }),
      reveal: () => set((s) => (s.analysis.n >= 3 ? { revealed: true, acts: s.acts + 1 } : { acts: s.acts + 1, message: { at: s.acts + 1, key: 'reveal-early', tone: 'warn', title: 'Record at least three resting points first', detail: 'The true values are shown once there is something to compare.' } })),
      /** A fresh bench: the weights clean, the knife edges as new, the case set up again. The notebook stays. */
      reset: () => { rng = mulberry32(SEED); set((s) => ({ ...INITIAL(rng), log: s.log, analysis: s.analysis, bench: s.bench + 1, speed: s.speed })); },
    };
  });
}

export { BALANCES, BODIES, WEIGHT, EYE, SCALE_END };
