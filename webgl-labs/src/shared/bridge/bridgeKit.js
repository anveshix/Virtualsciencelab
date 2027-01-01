/**
 * bridgeKit — the metre bridge as every lab that uses one shares it. Pure (the store's actions are built from the bench's `set/get/say/rnd`).
 *
 * The parts are the circuit kit's: an eliminator, a plug key, a plug-type resistance box, the bridge itself (a metre of wire between copper strips, a jockey), a centre-zero
 * galvanometer with a protective resistance. What this module adds is what the STUDENT does with them and what the notebook comes to:
 *   · the jockey — its place, pressed or lifted, dragged along the wire (which scrapes it);
 *   · which gap each resistance is in, worked out from the leads on the bench, and what is in the unknown's gap (one coil, two in series, two in parallel);
 *   · a row of the notebook: R as marked on the box, l as read on the scale (with parallax), the needle, and whatever was wrong about the moment it was taken;
 *   · S from the rows: R (100 − l) / l, the interchange that takes out the end resistances, the line R against l / (100 − l) whose intercept is the connecting wires.
 */
import { EYES } from '../circuit/meters.js';
import { gaussian, linearFit } from '../numerics.js';

export const SCALE_PARALLAX_CM = 0.05;                     // a jockey index a centimetre above the scale: the eye to one side moves it by half a millimetre

/* ── The bench ───────────────────────────────────────────────────────────────────────────────── */
export const COILS = [1, 2, 2, 5, 10, 20, 20, 50];
export const BRIDGE_PARTS = {
  bat: { id: 'bat', kind: 'eliminator', name: 'Battery eliminator', at: [-1.85, -1.05], volts: [2, 4, 6], r: 0.6, fuse: 2 },
  key: { id: 'key', kind: 'plugkey', name: 'Plug key', at: [-1.25, -0.2], contact: 0.02 },
  box: { id: 'box', kind: 'resbox', name: 'Resistance box', at: [-1.2, 0.8], coils: COILS, rating: 0.5, dirty: [0, 0, 0, 0, 0.06, 0, 0, 0] },
  br: {
    id: 'br', kind: 'bridge', name: 'Metre bridge', at: [0.5, -0.8], span: 1.2, upm: 1.2, Rw: 3.2, endL: 0.034, endR: 0.019, contact: 0.15, uneven: 0.004, alpha: 1e-5,
    d: 0.44e-3, L: 1, h: 15, eps: 0.3, rhoM: 8900, cp: 390, rating: 0.8, scaleZero: 0.1,
  },
  g: { id: 'g', kind: 'galvo', name: 'Galvanometer', at: [1.95, -0.7], Rg: 60, perDiv: 100e-6, prot: 500, ranges: [{ div: 60, fs: 30, centre: true }], zero: 0.15 },
};
export const BR = BRIDGE_PARTS.br; export const BOX = BRIDGE_PARTS.box; export const G = BRIDGE_PARTS.g;

/* ── Which gap, and what is in it, from the leads on the bench ───────────────────────────────── */
const STRIP = { 'br.L1': 'L', 'br.L2': 'L', 'br.M1': 'M', 'br.M2': 'M', 'br.M3': 'M', 'br.R1': 'R', 'br.R2': 'R' };
/** Union-find over the posts the leads join (and the strips, which are one conductor each). */
export function pointsOf(leads) {
  const up = new Map(); const find = (a) => { if (!up.has(a)) up.set(a, a); let r = a; while (up.get(r) !== r) r = up.get(r); up.set(a, r); return r; };
  const join = (a, b) => { const x = find(a); const y = find(b); if (x !== y) up.set(x, y); };
  for (const [name, strip] of Object.entries(STRIP)) join(name, `strip.${strip}`);
  for (const l of leads) join(l.a, l.b);
  const at = (strip) => find(`strip.${strip}`);
  return { find, L: at('L'), M: at('M'), R: at('R') };
}
/** The gap a two-terminal part (terminals A and B) sits in: 'left' (between L and M), 'right' (between M and R), or null. */
export function gapOf(leads, id) {
  const P = pointsOf(leads); const a = P.find(`${id}.A`); const b = P.find(`${id}.B`);
  const is = (x, y) => (a === x && b === y) || (a === y && b === x);
  if (a === b) return null;
  return is(P.L, P.M) ? 'left' : is(P.M, P.R) ? 'right' : null;
}
/** What the coils `ids` make between two points (`from`, `to` as strips): 'A', 'B' (one of them), 'series', 'parallel', or null. */
export function comboBetween(leads, ids, from, to) {
  const P = pointsOf(leads); const ends = ids.map((id) => [P.find(`${id}.A`), P.find(`${id}.B`)]);
  const F = P[from]; const T = P[to]; const spans = (e) => (e[0] === F && e[1] === T) || (e[0] === T && e[1] === F);
  if (F === T) return null;                                          // leads have joined the two strips: the gap is short-circuited, nothing stands in it
  const onF = ends.map((e) => spans(e));
  if (onF.every(Boolean)) return 'parallel';
  if (onF.filter(Boolean).length === 1 && ids.length === 2) return `only:${ids[onF.indexOf(true)]}`;
  if (ids.length === 2) {
    const [a, b] = ends; const shared = [a[0], a[1]].find((x) => x === b[0] || x === b[1]);
    if (shared && shared !== F && shared !== T) {
      const aOther = a[0] === shared ? a[1] : a[0]; const bOther = b[0] === shared ? b[1] : b[0];
      if ((aOther === F && bOther === T) || (aOther === T && bOther === F)) return 'series';
    }
  }
  return null;
}

/** What the box is marked as, with these plugs: the sum of the coils whose plugs are out. */
export const boxMarked = (def, plugs) => def.coils.reduce((a, c, k) => a + (plugs[k] ? 0 : c), 0);

/** What the student reads on the scale for a jockey at fraction x of the wire: to half a millimetre, a little unsure, off by parallax if the eye is not square on. */
export function readScale(def, x, eye, rng) {
  const raw = x * 100 + def.scaleZero + (EYES[eye] ?? 0) * SCALE_PARALLAX_CM + 0.03 * gaussian(rng);
  return Math.round(raw * 20) / 20;
}
/** S from a row: the box in the left gap gives R (100 − l) / l; in the right gap, R l / (100 − l). */
export const sOf = (gap, R, l) => (gap === 'left' ? (R * (100 - l)) / l : gap === 'right' ? (R * l) / (100 - l) : NaN);

/* ── The store's extra state and the actions every bridge lab has ───────────────────────────── */
export const bridgeFresh = () => ({ rows: [], zeroRows: [], revealed: false });

/**
 * The jockey of a wire on a board (part `id`: a metre bridge's, or a potentiometer wire): where it stands, in cm of the wire, and whether it is pressed. Moving it while it is pressed drags
 * it along the wire and scrapes it: a step in the wire's resistance where the contact went over it, in proportion to how far it was dragged (scrapes close together make one), kept on
 * the wire that was on the board (`which`, if the part has several).
 */
export function jockeyActions({ get, commit, rnd }, id = 'br') {
  return {
    setJockey: (cm) => {
      const s = get(); const ps = s.p[id]; const x = Math.min(0.995, Math.max(0.005, Number(cm) / 100));
      if (ps.down && Math.abs(x - ps.x) > 0.002) {
        const mid = (x + ps.x) / 2; const dk = Math.min(0.003, 0.00025 * Math.abs(x - ps.x) * 100 * (0.5 + rnd())); const mine = (c) => c.w === ps.which;
        const near = ps.scars.findIndex((c) => mine(c) && Math.abs(c.x - mid) < 0.01);
        const scars = near >= 0 ? ps.scars.map((c, i) => (i === near ? { ...c, k: Math.min(0.006, c.k + dk) } : c)) : [...ps.scars.slice(-39), { x: mid, k: dk, w: ps.which }];
        return commit({ p: { ...s.p, [id]: { ...ps, x, scars, drag: ps.drag + 1 } } }, { key: 'scraped', tone: 'warn', title: 'You dragged the jockey along the wire', detail: 'Pressed, it scraped the wire: the wire is no longer uniform there. Lift the jockey, move it, then press it for an instant.' });
      }
      return get().setPart(id, { x });
    },
    nudgeJockey: (dcm) => get().setJockey(get().p[id].x * 100 + Number(dcm)),
    pressJockey: (down) => get().setPart(id, { down: down === true || down === 'down' }),
  };
}

/**
 * `unknown(s)` says what the unknown is, now: `{ label, gap, note?, none?, extra? }` — the label written in the row ('wire', 'A', 'series'…), the gap it sits in (null: in none), a note
 * for the row, what to say when it is in none, and any further fields for the row. `renew()` is called when the notebook changes.
 */
export function bridgeActions({ set, get, commit, say, rnd }, { unknown, renew, truthOf }) {
  return {
    /* the circuit */
    setKey: (closed) => get().setPart('key', { closed: closed === true || closed === 'closed' }),
    setSupply: (volts) => { const k = BRIDGE_PARTS.bat.volts.indexOf(Number(volts)); if (k >= 0) get().setPart('bat', { k }); },
    setProt: (inn) => get().setPart('g', { prot: inn === true || inn === 'in' }),
    ...jockeyActions({ get, commit, rnd }),
    /* the notebook */
    readZeros: () => {
      const s = get(); const r = get().readDial('g');
      set((st) => ({ zeroRows: [...st.zeroRows, { id: `z${st.zeroRows.length + 1}`, div: Number(r.div.toFixed(2)), current: s.sol.src > 1e-6, key: s.p.key.closed }], acts: st.acts + 1, message: null }));
      renew();
    },
    readBalance: () => {
      const s = get(); const ps = s.p.br; const gd = get().readDial('g'); const notes = [];
      const R = boxMarked(BOX, s.p.box.plugs); const l = readScale(BR, ps.x, s.eye, rnd);
      const u = unknown(s); const boxGap = gapOf(s.leads, 'box');
      const zeros = s.zeroRows.filter((z) => !z.current); const rest = zeros.length ? zeros.reduce((a, z) => a + z.div, 0) / zeros.length : gd.n / 2;
      const dev = Number((gd.div - rest).toFixed(2));
      const live = s.sol.src > 1e-6;
      if (!s.p.key.closed) notes.push('plug out'); else if (!live) notes.push('no current');
      if (!ps.down) notes.push('jockey lifted');
      if (s.p.g.prot) notes.push('protective resistance in');
      if (gd.moving) notes.push('needle still moving');
      if (Math.abs(dev) > 1) notes.push(`needle ${Math.abs(dev).toFixed(1)} div ${dev > 0 ? 'right' : 'left'} of its rest`);
      if (gd.stop) notes.push('needle against a stop');
      if (!boxGap) notes.push('the box is not in a gap'); else if (u.gap && u.gap === boxGap) notes.push('both in the same gap');
      if (!u.gap) notes.push(u.none ?? 'the unknown is not in a gap');
      if (u.note) notes.push(u.note);
      if (ps.T > 55) notes.push('bridge wire hot');
      if (ps.drag) notes.push(`jockey dragged while pressed ${ps.drag}×: wire scraped`);
      const ok = live && ps.down && !gd.stop && !gd.moving && Math.abs(dev) <= 1.0 && Boolean(boxGap) && Boolean(u.gap) && u.gap !== boxGap && R > 0 && l > 0 && l < 100;
      const n = s.rows.length + 1; const row = {
        id: `${n}`, n, unknown: u.label, gap: boxGap, R: Number(R.toFixed(2)), l, rest: Number(rest.toFixed(2)), g: Number(gd.div.toFixed(2)), dev, prot: s.p.g.prot, ok, note: notes.join('; '),
        S: ok ? Number(sOf(boxGap, R, l).toFixed(3)) : null, warm: ps.T > 55,
        ...(u.extra ?? {}), truth: { x: ps.x, T: ps.T, ...truthOf(s) },
      };
      set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null }));
      renew();
    },
    clearRows: () => { set((s) => ({ rows: [], zeroRows: [], acts: s.acts + 1, message: null })); renew(); },
    /** Cross out the last line of the table: a slip of the pen, a reading not trusted. */
    dropRow: () => { set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})); renew(); },
    reveal: () => {
      const s = get();
      if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some balance points first.' });
      return set({ revealed: true, acts: s.acts + 1, message: null });
    },
  };
}

/* ── What a group of rows comes to ──────────────────────────────────────────────────────────── */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));
export const EMPTY_BALANCE = { n: 0, used: 0, SL: NaN, SR: NaN, S: NaN, dS: NaN, byInterchange: false, ends: NaN, slope: NaN, intercept: NaN, flags: [], series: [] };

/** S from rows of one unknown: the left-gap rows and the right-gap rows each averaged, then the two averaged (which takes out the end resistances to first order). */
export function analyseBalance(rows, label = 'l against R') {
  const flags = [];
  const used = rows.filter((r) => r.ok && Number.isFinite(r.S));
  const left = used.filter((r) => r.gap === 'left'); const right = used.filter((r) => r.gap === 'right');
  const bad = rows.length - used.length;
  if (bad) flags.push(`${bad} row${bad === 1 ? ' was' : 's were'} left out: ${[...new Set(rows.filter((r) => !r.ok).flatMap((r) => r.note.split('; ')).filter(Boolean))].slice(0, 3).join(', ') || 'not a balance'}.`);
  const SL = left.length ? mean(left.map((r) => r.S)) : NaN; const SR = right.length ? mean(right.map((r) => r.S)) : NaN;
  const byInterchange = left.length > 0 && right.length > 0;
  const S = byInterchange ? (SL + SR) / 2 : Number.isFinite(SL) ? SL : SR;
  const groups = [left, right].filter((g) => g.length > 1);
  const sdev = groups.length ? Math.sqrt(groups.reduce((a, g) => a + sd(g.map((r) => r.S)) ** 2, 0) / groups.length) : NaN;          // the scatter within an arrangement
  const dS = byInterchange ? Math.max(Math.abs(SL - SR) / 2, (sdev || 0) / Math.sqrt(used.length)) : used.length > 1 ? sdev / Math.sqrt(used.length) : NaN;
  if (used.length && !byInterchange) flags.push('Every reading has the box in the same gap: the resistance of the strips and clamps (the end corrections) is still in S. Interchange the box and the unknown and take the mean.');
  if (used.some((r) => r.l < 30 || r.l > 70)) flags.push('A balance point nearer an end than 30 cm: a millimetre matters more there. Change R so that the null falls near the middle.');
  if (used.some((r) => r.prot)) flags.push('A reading was taken with the protective resistance in: the needle is that much less sensitive, and the null is only good to a centimetre or two. Take it out for the final setting.');
  if (rows.some((r) => /scraped/.test(r.note))) flags.push('The jockey was dragged along the wire while it was pressed: the wire is scraped and no longer uniform there. Lift it, move it, press it for an instant.');
  if (rows.some((r) => r.warm)) flags.push('A reading was taken with the bridge wire hot: its resistance had risen, and the unknown’s with it. Keep the plug out except for an instant, and use a smaller voltage.');
  if (used.length >= 3 && sdev / S > 0.012) flags.push(`The readings of S scatter by ${((sdev / S) * 100).toFixed(1)} %: a loose or dirty plug, a scraped wire or a careless null.`);
  /* R against l / (100 − l) for the box in the left gap: a line of slope S, whose intercept is the resistance of the leads and plugs. */
  let slope = NaN; let intercept = NaN;
  if (left.length >= 3 && new Set(left.map((r) => r.R)).size >= 3) {
    const f = linearFit(left.map((r) => [r.l / (100 - r.l), r.R])); slope = f.slope; intercept = f.intercept;
  }
  const Rs = used.map((r) => r.R); const Rmax = Rs.length ? Math.max(...Rs) * 1.15 : 0;
  const curve = Number.isFinite(S) && S > 0 && Rmax ? [[0, 0], [Rmax * 0.25, (100 * Rmax * 0.25) / (Rmax * 0.25 + S)], [Rmax * 0.5, (100 * Rmax * 0.5) / (Rmax * 0.5 + S)], [Rmax, (100 * Rmax) / (Rmax + S)]] : undefined;
  const series = used.length ? [{ name: label, points: used.filter((r) => r.gap === 'left').map((r) => [r.R, r.l]), line: curve }] : [];
  return { n: rows.length, used: used.length, SL, SR, S, dS, byInterchange, ends: byInterchange ? (SL - SR) / 2 : NaN, slope, intercept, flags, series };
}
