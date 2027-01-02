/**
 * galvKit — the galvanometer bench as every lab that uses one shares it. Pure (the store's actions are built from the bench's `set/get/commit/say`).
 *
 * The parts are the circuit kit's: an accumulator (a choice of three), two plug keys, a high-resistance decade box (series R), a low-resistance decade box (the shunt S), and a
 * moving-coil galvanometer taken from a shelf of three, each with a resistance and a current per division of its own, a zero error and a scale error. What this module adds is what the
 * STUDENT does with them:
 *   · which galvanometer and which cell are on the bench (changed only with the key out);
 *   · the dials of a box, turned one step at a time;
 *   · a row of the notebook: R as the box says, S as the box says (if the shunt is across the galvanometer), the needle as read, and whatever was wrong about the moment it was taken;
 *   · what the rows come to: G from every shunted reading and the unshunted one before it, the figure of merit, the current for full scale, and the deflection against R.
 */
import { decMarked } from '../circuit/parts.js';

export const DIVS = 30;
/** The shelf. Hidden from the student: only the circuit can say what they are. `zero` and `gain` are the pointer's zero error (divisions) and the scale's error. */
export const GALVS = [
  { id: 'g1', label: 'Galvanometer 1', Rg: 60, perDiv: 26e-6, zero: 0.3, gain: 1.004 },
  { id: 'g2', label: 'Galvanometer 2', Rg: 120, perDiv: 20e-6, zero: -0.25, gain: 0.996 },
  { id: 'g3', label: 'Galvanometer 3', Rg: 35, perDiv: 50e-6, zero: 0.15, gain: 1.01 },
];
/** The cells: what is written on them, and what they really are when fresh (a lead accumulator is a little over 2 V). */
export const CELLS = [
  { nominal: 2, e: 2.06, r: 0.12, label: '2 V accumulator' },
  { nominal: 3, e: 3.03, r: 0.2, label: '3 V (two cells)' },
  { nominal: 4, e: 4.11, r: 0.3, label: '4 V (two accumulators)' },
];

export const GALV_PARTS = {
  cell: { id: 'cell', kind: 'cell', name: 'Accumulator', at: [-2.05, -0.75], options: CELLS.map((c) => ({ e: c.e, r: c.r })), Q: 3.6e5 },
  k1: { id: 'k1', kind: 'plugkey', name: 'Key K1', at: [-1.3, -0.55], contact: 0.02 },
  rb: { id: 'rb', kind: 'decbox', name: 'High resistance box', at: [-0.9, 0.95], decades: [1000, 100, 10, 1], rating: [0.022, 0.07, 0.22, 0.7], contact: 0.004, base: 0.01 },
  g: { id: 'g', kind: 'galvo', name: 'Galvanometer', at: [0.45, -0.5], Rg: GALVS[0].Rg, perDiv: GALVS[0].perDiv, zero: GALVS[0].zero, gain: GALVS[0].gain, prot: 0, ranges: [{ div: DIVS, fs: DIVS }] },
  k2: { id: 'k2', kind: 'plugkey', name: 'Key K2', at: [1.7, -0.5], contact: 0.02 },
  sb: { id: 'sb', kind: 'decbox', name: 'Low resistance box (shunt)', at: [1.0, 0.95], decades: [100, 10, 1, 0.1], rating: [0.07, 0.22, 0.7, 2.2], contact: 0.012, dirty: [0, 0, 0, 0.03], base: 0.01 },
};
export const RB = GALV_PARTS.rb; export const SB = GALV_PARTS.sb;

/** Is the shunt box, through K2, across the galvanometer's two terminals? From the leads alone. */
export function shuntAcross(leads, closed) {
  const up = new Map(); const find = (a) => { if (!up.has(a)) up.set(a, a); let r = a; while (up.get(r) !== r) r = up.get(r); up.set(a, r); return r; };
  const join = (a, b) => { const x = find(a); const y = find(b); if (x !== y) up.set(x, y); };
  for (const l of leads) join(l.a, l.b);
  if (closed) join('k2.1', 'k2.2');
  const a = find('sb.A'); const b = find('sb.B'); const p = find('g.+'); const m = find('g.-');
  return a !== b && p !== m && ((a === p && b === m) || (a === m && b === p));
}

/* ── The store's extra state and the actions every galvanometer lab has ──────────────────────── */
export const galvFresh = () => ({ rows: [], zeroRows: [], revealed: false, galv: 0, cellK: 0 });

export function galvActions({ set, get, commit, say }, { renew }) {
  const swap = (what) => say({ key: 'key-first', tone: 'warn', title: 'Take the plug out first', detail: `Change ${what} only with the key K1 open.` });
  const noteDial = (id, k, nv) => { const s = get(); const ps = s.p[id]; return commit({ p: { ...s.p, [id]: { ...ps, digits: ps.digits.map((x, i) => (i === k ? nv : x)) } } }); };
  return {
    setK1: (closed) => get().setPart('k1', { closed: closed === true || closed === 'closed' }),
    setK2: (closed) => get().setPart('k2', { closed: closed === true || closed === 'closed' }),
    /** One dial of a box, a step at a time (a dial that goes past 9 comes round to 0). */
    stepDial: (id, k, dv) => { const ps = get().p[id]; if (ps?.digits) get().setDial(id, k, (((ps.digits[k] + Number(dv)) % 10) + 10) % 10); },
    setDial: (id, k, v) => {
      const ps = get().p[id]; const nv = Math.max(0, Math.min(9, Math.round(Number(v))));
      if (!ps?.digits || ps.digits[k] === nv) return undefined;
      return noteDial(id, k, nv);
    },
    /** Take another galvanometer from the shelf (key out): its own resistance, figure of merit, zero error. */
    setGalvo: (k) => {
      const s = get(); const G = GALVS[Number(k)]; if (!G || s.galv === Number(k)) return undefined;
      if (s.p.k1.closed) return swap('the galvanometer');
      const g = { ...s.p.g, Rg: G.Rg, perDiv: G.perDiv, zero: G.zero, gain: G.gain, theta: G.zero, vel: 0, target: G.zero, over: 0, hit: false, burnt: false, still: true };
      commit({ p: { ...s.p, g }, galv: Number(k) }); return renew();
    },
    setCell: (k) => {
      const s = get(); if (!CELLS[Number(k)] || s.cellK === Number(k)) return undefined;
      if (s.p.k1.closed) return swap('the cell');
      commit({ p: { ...s.p, cell: { ...s.p.cell, k: Number(k), used: 0 } }, cellK: Number(k) }); return renew();
    },
    /** Where the needle stands with the key out (the zero error): a student writes it down. */
    readZeros: () => {
      const s = get(); const r = s.readDial('g');
      set((st) => ({ zeroRows: [...st.zeroRows, { id: `z${st.zeroRows.length + 1}`, gal: s.galv, div: Number(r.div.toFixed(2)), current: s.sol.src > 1e-7, t: s.t }], acts: st.acts + 1, message: null }));
      renew();
    },
    clearRows: () => { set((s) => ({ rows: [], zeroRows: [], revealed: false, acts: s.acts + 1, message: null })); renew(); },
    dropRow: () => { set((s) => (s.rows.length ? { rows: s.rows.slice(0, -1), acts: s.acts + 1, message: null } : {})); renew(); },
    reveal: () => {
      const s = get();
      if (!s.rows.length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Record some readings first.' });
      return set({ revealed: true, acts: s.acts + 1, message: null });
    },
  };
}

/** The reading of the half-deflection sheet: R as the high box says, S as the low box says if it is across the galvanometer, the needle as read. */
export function halfActions({ set, get }, { renew }) {
  return {
    readReading: () => {
      const s = get(); const gd = s.readDial('g'); const notes = [];
      const live = s.sol.src > 1e-7; const shunted = live && shuntAcross(s.leads, s.p.k2.closed);
      const R = decMarked(RB, s.p.rb.digits); const S = decMarked(SB, s.p.sb.digits);
      const inLoop = Math.abs(s.sol.cur['rb:R'] ?? 0) > 1e-9;
      if (!s.p.k1.closed) notes.push('key K1 out'); else if (!live) notes.push('no current');
      if (live && !inLoop) notes.push('the high-resistance box carries no current');
      if (s.p.k2.closed && !shunted && live) notes.push('K2 is in but the shunt is not across the galvanometer');
      if (gd.moving) notes.push('needle still moving');
      if (gd.stop) notes.push(`needle against the ${gd.stop === 'low' ? 'zero' : 'far'} stop`);
      if (s.p.g.burnt) notes.push('galvanometer burnt out');
      const ok = live && inLoop && !gd.moving && !gd.stop && !s.p.g.burnt && R > 0 && (!s.p.k2.closed || shunted);
      const n = s.rows.length + 1;
      const row = { id: `${n}`, n, kind: !live ? 'none' : shunted ? 'shunt' : 'open', what: !live ? 'no current' : shunted ? 'S across G' : 'no shunt', R: Number(R.toFixed(1)), S: shunted ? Number(S.toFixed(2)) : null, raw: Number(gd.div.toFixed(2)), gal: s.galv, cell: s.cellK, g: GALVS[s.galv].label, t: s.t, ok, note: notes.join('; ') };
      set((st) => ({ rows: [...st.rows, row], acts: st.acts + 1, message: null }));
      renew();
    },
  };
}

/* ── What a notebook comes to ──────────────────────────────────────────────────────────────── */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sdOf = (a) => (a.length > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)) : NaN);
const HALF = 0.03;                                                         // how near a half the shunted deflection must be, as a fraction of the unshunted one

export const EMPTY_HALF = { pairs: [], nOpen: 0, G: NaN, dG: NaN, Gcrude: NaN, Gexact: NaN, k: NaN, dk: NaN, Ig: NaN, zero: NaN, flags: [], series: [] };

/**
 * G from each shunted reading and the unshunted one at the same R before it. With the shunt S across G, a fraction ρ = θs/θ0 of the first deflection remains, and exactly
 *      G = S R (1 − ρ) / (ρ R + ρ S − S),        which for ρ = ½ is  G = S R / (R − S),   and is S only when R is infinite.
 * The sheet's G = S R/(R − S) is used for every pair that is within three per cent of a half (the others are listed, and left out); the pair table also gives G ≈ S and the exact value for the ρ that was
 * really got. Then k = E / ((R + G) θ0) for each unshunted reading, the current for full scale n k, and the deflection against R with the curve the student's own G and k make.
 */
export function analyseHalf(nb, ctx) {
  const flags = [];
  const mine = nb.rows.filter((r) => r.gal === ctx.gal && r.cell === ctx.cell); const elsewhere = nb.rows.length - mine.length;
  if (elsewhere) flags.push(`${elsewhere} row${elsewhere === 1 ? ' was' : 's were'} taken with another galvanometer or cell, and ${elsewhere === 1 ? 'is' : 'are'} not used here.`);
  const zAll = nb.zeroRows.filter((z) => z.gal === ctx.gal && !z.current); const zs = ctx.bentAt != null ? zAll.filter((z) => z.t > ctx.bentAt) : zAll;
  const zero = zs.length ? mean(zs.map((z) => z.div)) : 0;
  const good = mine.filter((r) => r.ok); const bad = mine.filter((r) => !r.ok);
  if (bad.length) flags.push(`${bad.length} row${bad.length === 1 ? ' was' : 's were'} left out: ${[...new Set(bad.flatMap((r) => r.note.split('; ')).filter(Boolean))].slice(0, 3).join(', ') || 'not a reading'}.`);
  const pairs = []; const opens = []; const lastOpen = new Map();
  for (const r of good) {
    const th = r.raw - zero;
    if (r.kind === 'open') { lastOpen.set(r.R, r); if (th >= 3) opens.push({ ...r, th }); continue; }
    if (r.kind !== 'shunt') continue;
    const o = lastOpen.get(r.R);
    if (!o) { flags.push(`Row ${r.n} has the shunt across the galvanometer, but there is no reading without it at the same R before it.`); continue; }
    const th0 = o.raw - zero; const ths = r.raw - zero;
    if (th0 < 3 || ths <= 0) { flags.push(`Row ${r.n}: a deflection too small to be read to a percent.`); continue; }
    const rho = ths / th0; const den = rho * r.R + rho * r.S - r.S;
    if (r.R <= r.S || !(den > 0)) { flags.push(`Row ${r.n}: S is not smaller than R, so G cannot come from it.`); continue; }
    pairs.push({ n: r.n, R: r.R, S: r.S, th0, ths, rho, Gcrude: r.S, Ghalf: (r.S * r.R) / (r.R - r.S), Gexact: (r.S * r.R * (1 - rho)) / den, ok: Math.abs(rho - 0.5) <= HALF });
  }
  const used = pairs.filter((p) => p.ok);
  for (const p of pairs) if (!p.ok) flags.push(`Row ${p.n}: the shunted deflection is ${(100 * p.rho).toFixed(0)} % of the unshunted one, not a half — adjust S until it is. (This pair is not used.)`);
  const G = used.length ? mean(used.map((p) => p.Ghalf)) : NaN; const dG = sdOf(used.map((p) => p.Ghalf)) / Math.sqrt(used.length);
  const Gcrude = used.length ? mean(used.map((p) => p.Gcrude)) : NaN; const Gexact = used.length ? mean(used.map((p) => p.Gexact)) : NaN;
  const ks = Number.isFinite(G) ? opens.map((o) => ctx.E / ((o.R + G) * o.th)) : []; const k = ks.length ? mean(ks) : NaN; const dk = sdOf(ks) / Math.sqrt(ks.length);
  const Ig = k * DIVS;
  /* the deflection against R, unshunted; and the curve θ = E / (k (R + G)) that the student's own G and k make — it passes through the points only as well as the notebook agrees with itself */
  const pts = opens.map((o) => [o.R, o.th]); let series = [];
  if (pts.length) {
    const lo = Math.min(...pts.map((p) => p[0])); const hi = Math.max(...pts.map((p) => p[0])); const curve = [];
    if (Number.isFinite(G) && Number.isFinite(k) && k > 0) for (let i = 0; i <= 8; i += 1) { const R = lo * 0.85 + ((hi * 1.15 - lo * 0.85) * i) / 8; curve.push([R, ctx.E / (k * (R + G))]); }
    series = [{ name: 'θ against R', points: pts, line: curve.length ? curve : undefined }];
  }
  /* what would make the notebook worse */
  if (ctx.bentAt != null && !zs.length) flags.push('The needle was slammed against its stop and bent: its zero has moved. Note where it rests now, with the key out.');
  else if (good.length && !zs.length) flags.push(`The rest of the needle was not noted with the key out: a zero error of a fifth of a division is 1 % of a 20-division deflection, and 2 % of 10.`);
  if (nb.zeroRows.some((z) => z.gal === ctx.gal && z.current)) flags.push('A galvanometer “zero” was read with current flowing: it is not the zero.');
  if (opens.some((o) => o.th < 12 || o.th > 28)) flags.push('An unshunted deflection under about 12 divisions (or past 28) is a poor start: make it large, but on the scale — 20 to 25 divisions — by the choice of R.');
  if (pairs.length && new Set(pairs.map((p) => p.R)).size < 2) flags.push('Every pair used the same R: repeat for two or three different values of R.');
  if (used.length >= 3 && dG / G > 0.03) flags.push(`The values of G scatter by ${((dG / G) * 100).toFixed(1)} % (standard error): a careless half, a loose plug or a drifting cell.`);
  return { pairs, nOpen: opens.length, G, dG, Gcrude, Gexact, k, dk, Ig, zero: zs.length ? zero : NaN, flags, series };
}
