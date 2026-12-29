/**
 * XII-PHY-ACT-A6 — six boards, each carrying one fault in a circuit the student knows (battery, key, rheostat, ammeter, a resistor with the voltmeter across it). Pure.
 *
 * A board is a list of leads on the circuit kit's bench. What the meters do on it is not scripted: the kit solves whatever is wired. What this file adds is
 *   · the six faults and which board has which (dealt from a seed, so that "board 3" is not the same fault for everyone who asks for another deal),
 *   · HYPOTHESES: what each fault would make the meters read at any plug, slider and range, found by solving the circuit that fault makes — so the notebook can be held against
 *     every fault at once, and the advice after a wrong answer comes from the student's own readings and never names the fault,
 *   · the bench test of a mended board: the checks a technician runs (does it flow, the right way, through the ammeter, with the voltmeter on the resistor, does the slider
 *     matter, does it go dead with the plug out), each solved on the circuit as it stands.
 */
import { KINDS } from '../../../../../shared/circuit/parts.js';
import { solveBench } from '../../../../../shared/circuit/net.js';
import { mulberry32 } from '../../../../../shared/numerics.js';
import { mean } from '../../../../../shared/circuit/meterKit.js';

export const CFG = {
  code: 'XII-PHY-ACT-A6',
  title: 'Finding the fault in a circuit',
  subtitle: 'Six boards, each wired wrongly in its own way: read the meters, name the fault, mend it',
  camera: { position: [0.2, 4.9, 5.7], fov: 42, target: [0, 0, 0.15], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

export const R_LOAD = 21.6;
/** The bench of ACT-A4, with the sheet's 0–20 Ω rheostat. The two meters have a small zero error each (in divisions) — fixed, so that a needle at rest is never mistaken for one pressing its pin. */
export const DEFS = [
  { id: 'cell', kind: 'cell', name: 'Battery, two dry cells', at: [-1.5, -1.05], e: 3.0, r: 0.6, Q: 3000 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [-0.4, -0.85], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [1.05, -1.1], R: 20, rating: 1.5, x0: 1, contact: 0.05 },
  { id: 'am', kind: 'ammeter', name: 'Ammeter', at: [-1.5, 0.95], zero: -0.25, ranges: [{ fs: 0.2, div: 40, r: 1.2 }, { fs: 1, div: 50, r: 0.3 }] },
  { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [-0.65, 0.95], zero: 0.2, rPerV: 1000, ranges: [{ fs: 3, div: 30 }, { fs: 10, div: 50 }] },
  { id: 'load', kind: 'coil', name: 'Resistor, 22 Ω', at: [0.75, 0.9], R: R_LOAD },
];
export const AM = DEFS[3]; export const VM = DEFS[4];
export const AS_FOUND = { x: 0.5, rangeA: 0, rangeV: 0 };

/* ── The six faults ──────────────────────────────────────────────────────────────────────────────── */
export const STANDARD = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
/** The leads of the main loop: a break in the voltmeter's own leads would not stop the current, so a "broken lead" board breaks one of these. */
export const LOOP = [0, 1, 2, 3, 4];

export const FAULTS = [
  { id: 'ammeterParallel', label: 'The ammeter is across the resistor', short: 'ammeter across the resistor', leads: () => [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'load.A'], ['load.B', 'cell.-'], ['am.+', 'load.A'], ['am.-', 'load.B'], ['vm.+', 'load.A'], ['vm.-', 'load.B']] },
  { id: 'voltmeterSeries', label: 'The voltmeter is in the path of the current', short: 'voltmeter in the path', leads: () => [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'vm.+'], ['vm.-', 'load.A'], ['load.B', 'cell.-']] },
  { id: 'cellReversed', label: 'The battery is the wrong way round', short: 'battery reversed', leads: () => [['cell.-', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.+'], ['vm.+', 'load.A'], ['vm.-', 'load.B']] },
  { id: 'keyShorted', label: 'A wire goes round the key', short: 'wire round the key', leads: () => [...STANDARD, ['key.1', 'key.2']] },
  { id: 'rheostatFull', label: 'The rheostat is joined by its two ends', short: 'rheostat joined end to end', leads: () => STANDARD.map(([a, b]) => (a === 'rh.C' ? ['rh.B', b] : [a, b])) },
  { id: 'openLead', label: 'A lead has a break in it', short: 'a broken lead', leads: (brk) => STANDARD.map(([a, b], i) => (i === brk ? [a, b, true] : [a, b])) },
];
export const FAULT = Object.fromEntries(FAULTS.map((f) => [f.id, f]));
export const labelOf = (id) => FAULT[id]?.short ?? 'nothing';

const asLeads = (pairs) => pairs.map(([a, b, broken], i) => ({ id: i + 1, a, b, ...(broken ? { broken: true } : {}) }));

/** Which fault is on which board, for a deal: a shuffle by the seed, and for the broken lead, which of the five loop leads has the break. */
export function dealBoards(deal = 0) {
  const rng = mulberry32(0xfa17 + 7919 * deal);
  const order = FAULTS.map((f) => f.id);
  for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const brk = LOOP[Math.floor(rng() * LOOP.length)];
  return order.map((fault, i) => ({ k: i + 1, fault, brk: fault === 'openLead' ? brk : null }));
}
/** The leads on a board, as the bench's lead list holds them. */
export const boardLeads = (board) => asLeads(FAULT[board.fault].leads(board.brk));

/* ── What a hypothesis predicts ──────────────────────────────────────────────────────────────────── */
const nominal = () => Object.fromEntries(DEFS.map((d) => [d.id, KINDS[d.kind].init(d, () => 0.5)]));
const lcOf = (def, k) => def.ranges[k].fs / def.ranges[k].div;

/** What the ammeter would carry and the voltmeter would have across it, in this circuit, with the plug where it is and the slider where it is. */
export function predict(pairs, { closed, x, rangeA = 0, rangeV = 0 }) {
  const P = nominal(); P.key.closed = closed; P.rh.x = x; P.am.range = rangeA; P.vm.range = rangeV;
  const sol = solveBench(DEFS, P, asLeads(pairs));
  return { I: sol.cur['am:R'] ?? 0, V: (sol.node['vm.+'] ?? 0) - (sol.node['vm.-'] ?? 0), Iload: sol.cur['load:R'] ?? 0, src: sol.src, ok: sol.ok };
}
const hypLeads = (id) => FAULT[id].leads(0);

/** Does this fault account for what the student read? A needle against a stop says the current was at least that large, or backwards; otherwise within the reading's own scatter
 *  plus `rel` of the value — tight (6 %) to ask whether a row contradicts a claim, wide (35 %) to ask what a student who does not know the bench's resistances could not rule out. */
const fitsOne = (pred, read, stop, fs, lc, rel) => {
  if (stop === 'high') return pred >= 0.9 * fs;
  if (stop === 'low') return pred <= -0.01 * fs;                      // pressed against the pin: the current was backwards, not merely zero
  return Math.abs(pred - read) <= 1.6 * lc + rel * Math.max(Math.abs(read), Math.abs(pred)) && pred <= 1.02 * fs && pred >= -0.03 * fs;
};
export function explains(id, row, rel = 0.06) {
  const p = predict(hypLeads(id), { closed: row.closed, x: row.slider, rangeA: row.rangeA, rangeV: row.rangeV });
  return fitsOne(p.I, row.I, row.stopA, AM.ranges[row.rangeA].fs, lcOf(AM, row.rangeA), rel) && fitsOne(p.V, row.V, row.stopV, VM.ranges[row.rangeV].fs, lcOf(VM, row.rangeV), rel);
}
const asFoundRows = (rows, k) => rows.filter((r) => r.board === k && !r.edited && !r.burnt);

const TESTS = [
  { id: 'plug-out', say: 'with the plug out', at: { closed: false, x: 0.5 }, done: (r) => !r.closed },
  { id: 'slider-low', say: 'with the slider moved to one end', at: { closed: true, x: 0.9 }, done: (r) => r.closed && r.slider >= 0.8 },
  { id: 'slider-high', say: 'with the slider moved to the other end', at: { closed: true, x: 0.1 }, done: (r) => r.closed && r.slider <= 0.2 },
];
/** Would this test have told the claimed fault from the other, on the bench's own meters? */
const tellsApart = (a, b, test) => {
  const pa = predict(hypLeads(a), { ...test.at, rangeA: 0, rangeV: 0 }); const pb = predict(hypLeads(b), { ...test.at, rangeA: 0, rangeV: 0 });
  const fa = AM.ranges[0].fs; const fv = VM.ranges[0].fs;
  const sa = (q) => Math.max(-0.1 * fa, Math.min(q, fa)); const sv = (q) => Math.max(-0.1 * fv, Math.min(q, fv));
  return Math.abs(sa(pa.I) - sa(pb.I)) > 0.08 * fa || Math.abs(sv(pa.V) - sv(pb.V)) > 0.08 * fv;
};

/**
 * The verdict on a claimed fault for a board. `right` is the truth; `advice` is from the student's own rows alone (the readings taken on the board as it was found) and never
 * names the fault: a row the claim cannot explain, or the test that would tell the claim from the faults the notebook cannot rule out.
 */
export function judge(board, claimed, rows) {
  const mine = asFoundRows(rows, board.k); const ids = FAULTS.map((f) => f.id);
  const fitsAll = (id, rel) => mine.length > 0 && mine.every((r) => explains(id, r, rel));
  const tight = Object.fromEntries(ids.map((id) => [id, fitsAll(id, 0.06)])); const wide = Object.fromEntries(ids.map((id) => [id, fitsAll(id, 0.35)]));
  const missingFor = (rivals) => TESTS.filter((t) => !mine.some(t.done) && rivals.some((id) => tellsApart(claimed, id, t)));
  const advice = [];
  if (!mine.some((r) => r.closed)) advice.push('Nothing in your notebook for this board was read with the plug in: close the key and read both meters before you decide.');
  else if (!tight[claimed]) {
    const bad = mine.find((r) => !explains(claimed, r));
    const p = predict(hypLeads(claimed), { closed: bad.closed, x: bad.slider, rangeA: bad.rangeA, rangeV: bad.rangeV });
    const fmt = (q, unit) => `${q.toFixed(unit === 'A' ? 3 : 2)} ${unit}`;
    advice.push(`Your row ${bad.n} (plug ${bad.closed ? 'in' : 'out'}, slider at ${Math.round(bad.slider * 100)} %) does not fit that: a board with ${labelOf(claimed)} would show about ${fmt(Math.max(0, p.I), 'A')} and ${fmt(Math.max(0, p.V), 'V')} there${p.I < -1e-4 ? ' (both needles backwards)' : ''}; you read ${fmt(bad.I, 'A')} and ${fmt(bad.V, 'V')}.`);
  } else {
    const rivals = ids.filter((id) => id !== claimed && tight[id]);
    if (rivals.length) { const m = missingFor(rivals); advice.push(`What you have written down fits that, and fits another fault too.${m.length ? ` A reading ${m.map((t) => t.say).join(', or ')} would tell them apart.` : ''}`); }
  }
  const wideRivals = ids.filter((id) => id !== claimed && wide[id]);
  return { right: claimed === board.fault, advice: advice.slice(0, 2), ambiguous: wide[claimed] && missingFor(wideRivals).length > 0, fits: tight };
}

/* ── The bench test of a mended board ────────────────────────────────────────────────────────────── */
/** The checks a technician makes on a board: each is solved on the circuit as it is wired now, and none names a fault. */
export function benchTest(leads) {
  const run = (o) => { const P = nominal(); P.key.closed = o.closed; P.rh.x = o.x; P.am.range = 0; P.vm.range = 0; const s = solveBench(DEFS, P, leads); return { I: s.cur['am:R'] ?? 0, V: (s.node['vm.+'] ?? 0) - (s.node['vm.-'] ?? 0), Il: s.cur['load:R'] ?? 0, ok: s.ok }; };
  const mid = run({ closed: true, x: 0.5 }); const lo = run({ closed: true, x: 0.1 }); const hi = run({ closed: true, x: 0.9 }); const off = run({ closed: false, x: 0.5 });
  const fsA = AM.ranges[0].fs; const fsV = VM.ranges[0].fs;
  const checks = [
    { id: 'flows', ok: mid.ok && mid.I > 0.005 && mid.V > 0.05, said: 'with the plug in, current goes the right way through the ammeter and the voltmeter reads forwards' },
    { id: 'onscale', ok: mid.I > 0 && mid.I < 0.95 * fsA && mid.V > 0 && mid.V < 0.95 * fsV && lo.I < 0.95 * fsA, said: 'both needles stay on their scales, even with the slider near the end that gives most current' },
    { id: 'series', ok: mid.Il > 0 && Math.abs(mid.I - mid.Il) <= 0.05 * mid.Il, said: 'the ammeter carries the whole of the current that goes through the resistor' },
    { id: 'across', ok: mid.Il > 0 && Math.abs(mid.V - mid.Il * R_LOAD) <= 0.03 * Math.max(mid.V, 0.01), said: 'the voltmeter reads the potential difference across the resistor itself' },
    { id: 'slider', ok: mid.I > 0 && lo.I > 1.4 * hi.I && hi.I > 0, said: 'moving the slider along the rheostat changes the current a good deal' },
    { id: 'dead', ok: Math.abs(off.I) < 1e-6 && Math.abs(off.V) < 1e-3, said: 'with the plug out both meters fall to zero' },
  ];
  return { sound: checks.every((c) => c.ok), checks };
}

/* ── What a notebook comes to ────────────────────────────────────────────────────────────────────── */
/** From the student's own rows and the records of what they said about each board. */
export function analyse(nb) {
  const boards = []; const flags = [];
  for (let k = 1; k <= 6; k += 1) {
    const rows = nb.rows.filter((r) => r.board === k); const found = rows.filter((r) => !r.edited);
    const closed = found.filter((r) => r.closed); const open = found.filter((r) => !r.closed);
    const places = new Set(closed.map((r) => Math.round(r.slider * 20))).size;
    const rec = nb.records[k] ?? null;
    boards.push({ k, rows: rows.length, closed: closed.length, open: open.length, places, rec, said: rec && rec.attempts.length ? rec.attempts[rec.attempts.length - 1].fault : null });
    if (!rec || !rec.attempts.length) continue;
    if (!closed.length) flags.push(`Board ${k}: diagnosed with no reading taken with the plug in.`);
    if (rec.editsBefore > 0) flags.push(`Board ${k}: ${rec.editsBefore} lead${rec.editsBefore === 1 ? ' was' : 's were'} changed before the diagnosis was written down — the evidence of the fault went with them.`);
    if (rec.attempts.length >= 3 && !rec.right) flags.push(`Board ${k}: ${rec.attempts.length} guesses and still wrong: read what the two needles did, one step at a time.`);
    else if (rec.attempts.length >= 2) flags.push(`Board ${k}: it took ${rec.attempts.length} tries.`);
    if (rec.right && rec.ambiguous) flags.push(`Board ${k}: right, but what you had written down fitted another fault as well — a lucky choice does not show it.`);
    if (rec.mended && !rec.attempts.length) flags.push(`Board ${k}: mended without a diagnosis.`);
  }
  const diagnosed = boards.filter((b) => b.rec?.attempts.length);
  const correct = diagnosed.filter((b) => b.rec.right).length; const firstTry = diagnosed.filter((b) => b.rec.attempts[0].right).length;
  const examined = boards.filter((b) => b.rows > 0 || b.rec?.attempts.length).length;
  if (diagnosed.length && diagnosed.length < 3) flags.push(`${diagnosed.length === 1 ? 'One board' : `${diagnosed.length} boards`} diagnosed: the sheet asks for at least three, since one right answer could be a guess.`);
  const mended = boards.filter((b) => b.rec?.mended).length;
  return { boards, examined, diagnosed: diagnosed.length, correct, firstTry, mended, accuracy: diagnosed.length ? correct / diagnosed.length : NaN, flags };
}
/** What an empty notebook comes to: six boards, none looked at. */
export const EMPTY_ANALYSIS = analyse({ rows: [], records: {} });
export { mean };
