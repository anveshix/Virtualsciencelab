/**
 * The eight test points of the multimeter bench, what each really is, and what a reading of it means. Pure.
 */
import { OPEN, RANGES, FUNC_NAMES, rangeOf, measure } from '../../../../../shared/dmm/meter.js';

export const POINTS = [
  { id: 'resistor', label: 'Resistor A · yellow, violet, brown', short: 'Resistor A' },
  { id: 'resistorHigh', label: 'Resistor B · yellow, violet, orange', short: 'Resistor B' },
  { id: 'battery', label: 'Dry cell · 1.5 V', short: 'Dry cell' },
  { id: 'supplyDc', label: 'DC supply · 9 V', short: 'DC supply' },
  { id: 'supplyAc', label: 'AC supply · 12 V', short: 'AC supply' },
  { id: 'lampCircuit', label: 'Lamp on the AC supply', short: 'Lamp circuit' },
  { id: 'brokenWire', label: 'Lead 1 · suspect', short: 'Lead 1' },
  { id: 'goodWire', label: 'Lead 2', short: 'Lead 2' },
];
export const TILE = Object.fromEntries(POINTS.map((p, k) => [p.id, k]));
export const labelOf = (id) => POINTS.find((p) => p.id === id)?.short ?? id;

/** The bench's own values, drawn once. */
export function drawPoints(rnd) {
  const u = (a) => (2 * rnd() - 1) * a;
  return {
    R1: 470 * (1 + u(0.04)), R2: 47000 * (1 + u(0.04)),
    cellE: 1.5 + 0.08 * rnd(), cellR: 0.3 + 0.3 * rnd(),
    dcE: 9.0 + 0.4 * rnd(), dcR: 0.5 + 0.5 * rnd(),
    acE: 12.0 + 0.5 * rnd(), acR: 0.15 + 0.1 * rnd(),
    lampE: 12.1 + 0.3 * rnd(), lampRs: 1.0 + 0.4 * rnd(), lampR: 46 + 4 * rnd(),
    wire: 0.18 + 0.12 * rnd(),
  };
}
export const testsOf = (h) => ({
  resistor: { kind: 'res', R: h.R1 }, resistorHigh: { kind: 'res', R: h.R2 },
  battery: { kind: 'source', E: h.cellE, R: h.cellR }, supplyDc: { kind: 'source', E: h.dcE, R: h.dcR }, supplyAc: { kind: 'source', E: h.acE, R: h.acR, ac: true },
  lampCircuit: { kind: 'loop', E: h.lampE, Rs: h.lampRs, R: h.lampR, ac: true },
  brokenWire: { kind: 'wire', R: OPEN }, goodWire: { kind: 'wire', R: h.wire },
});
/** What the probes are on, for the meter model. */
export const atOf = (s) => ({ test: testsOf(s.hidden)[s.target], connection: s.connection });

/** The true values. */
export const truthOf = (h) => ({
  resistor: { R: h.R1 }, resistorHigh: { R: h.R2 }, battery: { V: h.cellE }, supplyDc: { V: h.dcE }, supplyAc: { V: h.acE },
  lampCircuit: { I: h.lampE / (h.lampRs + h.lampR), V: (h.lampE * h.lampR) / (h.lampRs + h.lampR) }, goodWire: { R: h.wire }, brokenWire: { R: Infinity },
});

/** How brightly the lamp burns, 0…1: dark when the circuit is open at the link, or broken by the meter, or shorted by the meter's shunt. */
export function lampLevel(s) {
  const on = s.target === 'lampCircuit';
  if (!on || s.probes !== 'touching') return on && s.connection === 'series' ? 0 : 1;
  const inLine = s.connection === 'series';
  if (inLine) return s.func === 'aac' && s.jack === 'A' && s.fuse !== 'blown' ? 1 : 0;
  const { test } = atOf(s); const full = test.E / (test.Rs + test.R);
  const out = measure({ func: s.func, range: s.range, jack: s.jack, cal: s.hidden.cal, noise: 0, blown: s.fuse === 'blown' }, test, 'parallel');
  return out.amps > 2 * full ? 0 : 1;
}

const valueOf = (row) => (row.overload || row.text === '' ? null : parseFloat(row.text) * (row.unit === 'kΩ' ? 1e3 : row.unit === 'MΩ' ? 1e6 : row.unit === 'mA' ? 1e-3 : 1));

/** What a reading of a test point comes to, given the truth. `row`: the function, range, jack, connection and display the student had. */
export function judgeRow(h, row) {
  const T = truthOf(h)[row.target]; const v = valueOf(row); const fail = (issue) => ({ valid: false, use: row.func, issue });
  const r = rangeOf(row.func, row.range); const lower = (RANGES[row.func] ?? []).slice(0, Math.min(row.range, (RANGES[row.func]?.length ?? 1) - 1));
  const coarse = (val) => val > 0 && r.lc / val > 0.015 && lower.some((q) => val <= q.max * q.lc);                 // too few digits, when a lower range would have held the value
  const ok = (quantity, truth, tol) => {
    if (v === null) return fail(`the display said OL: ${row.func === 'ohm' ? 'the resistance is above this range' : 'the value is beyond this range'}`);
    const err = (v - truth) / truth; const bad = Math.abs(err) > tol; const crs = coarse(v);
    const off = `${(err * 100).toFixed(1)} % from the true ${quantity}`;
    return { valid: !bad, use: row.func, quantity, truth, err, coarse: crs, issue: bad ? (crs ? `the range is far above the value, most of the digits are lost, and the reading is ${off}` : `the reading is ${off}`) : crs ? 'valid, but the range is too high: most of the digits are lost' : null };
  };
  if (row.fuse === 'blown' && row.func === 'aac') return fail('the fuse was blown: a current range reads zero however much flows');
  if (row.live) return fail('resistance measured with the circuit live: the meter’s own test voltage is swamped and the reading means nothing');
  switch (row.target) {
    case 'resistor': case 'resistorHigh':
      if (row.func === 'ohm') return ok('resistance', T.R, 0.035);
      if (row.func === 'cont') return { valid: true, use: 'cont', quantity: 'continuity', truth: null, issue: row.beep ? null : 'valid: a resistor is not a short, so the buzzer stays silent' };
      return fail(`${FUNC_NAMES[row.func]} cannot measure the resistance of a component that has nothing across it`);
    case 'battery': case 'supplyDc':
      if (row.func === 'vdc') return row.connection === 'series' ? fail('a voltage is read across the source, not in line') : ok('voltage', T.V, 0.035);
      if (row.func === 'vac') return fail(`V∼ on a direct source reads ${row.text}: the meter does not see a steady voltage`);
      return fail(`${FUNC_NAMES[row.func]} is the wrong function for a source of voltage`);
    case 'supplyAc':
      if (row.func === 'vac') return ok('voltage', T.V, 0.04);
      if (row.func === 'vdc') return fail(`V⎓ on an alternating supply reads ${row.text}: it is not dead, the meter cannot read it`);
      return fail(`${FUNC_NAMES[row.func]} is the wrong function for an alternating supply`);
    case 'lampCircuit':
      if (row.func === 'aac') return row.connection === 'series' && row.jack === 'A' ? ok('current', T.I, 0.09) : fail('a current must be read by putting the meter in line, with the red lead in the A socket');
      if (row.func === 'vac') return row.connection === 'parallel' ? ok('voltage', T.V, 0.04) : fail('in line, a voltage range is a break in the circuit');
      return fail(`${FUNC_NAMES[row.func]} is the wrong function for a lamp that is switched on`);
    case 'brokenWire': case 'goodWire':
      if (row.func === 'cont') { const broken = row.target === 'brokenWire'; return { valid: true, use: 'cont', quantity: 'continuity', truth: null, wrongVerdict: broken ? row.beep : !row.beep, issue: null }; }
      if (row.func === 'ohm') return { valid: true, use: 'ohm', quantity: 'resistance', truth: T.R, issue: row.target === 'brokenWire' ? null : 'valid, but the continuity range is the quicker test' };
      return fail(`${FUNC_NAMES[row.func]} cannot test a lead with nothing through it`);
    default: return fail('unknown test point');
  }
}

export function analyse(rows, s) {
  if (!rows.length) return null;
  const good = rows.filter((r) => r.truth.valid); const used = [...new Set(good.map((r) => r.truth.use))];
  const flags = [];
  const wrongFn = rows.filter((r) => !r.truth.valid && /wrong function|cannot|does not see|not dead|not read/.test(r.truth.issue ?? ''));
  const live = rows.filter((r) => r.live);
  const ol = rows.filter((r) => r.overload);
  const coarse = rows.filter((r) => r.truth.coarse);
  const wrongSetup = rows.filter((r) => !r.truth.valid && /in line|socket|break/.test(r.truth.issue ?? ''));
  if (rows.length < 4) flags.push(`Only ${rows.length} reading${rows.length === 1 ? '' : 's'} taken: the activity asks for at least four.`);
  if (used.length < 3) flags.push(`Only ${used.length} function${used.length === 1 ? '' : 's'} used correctly: use at least three different ones.`);
  if (live.length) flags.push(`Reading ${live.map((r) => r.n).join(', ')}: resistance measured on a live circuit, which means nothing (and can damage a meter).`);
  if (wrongFn.length) flags.push(`Reading ${wrongFn.map((r) => r.n).join(', ')}: the function cannot see that kind of source. A near-zero display is not a dead supply.`);
  if (wrongSetup.length) flags.push(`Reading ${wrongSetup.map((r) => r.n).join(', ')}: a current is read in line, with the red lead in the A socket.`);
  if (ol.length) flags.push(`Reading ${ol.map((r) => r.n).join(', ')} is OL. That is not a value: step up a range and read again.`);
  if (coarse.length) flags.push(`Reading ${coarse.map((r) => r.n).join(', ')}: the range was far above the value and most of the digits were lost. Step down for a finer reading.`);
  const off = good.filter((r) => r.truth.issue && /from the true/.test(r.truth.issue) && !r.truth.coarse);
  if (off.length) flags.push(`Reading ${off.map((r) => r.n).join(', ')} is further from the true value than the meter’s accuracy allows: look again at the range and the way it is connected.`);
  if ((s?.blows ?? 0) > 0) flags.push(`The fuse blew ${s.blows === 1 ? 'once' : `${s.blows} times`}: a current range is a short length of wire, and it goes in line, never across a supply.`);
  return { n: rows.length, valid: good.length, used, functions: used.length, wrong: rows.length - good.length, ol: ol.length, coarse: coarse.length, blows: s?.blows ?? 0, flags };
}
