/**
 * The six parts of the diode-tester bench and what a notebook of readings on them comes to. Pure.
 */
import { measure } from '../../../../../shared/dmm/meter.js';

export const IDS = ['d1', 'd2', 'd3', 'l1', 'l2', 'l3'];
export const LABEL = { d1: 'D1', d2: 'D2', d3: 'D3', l1: 'L1', l2: 'L2', l3: 'L3' };
export const VERDICTS = { good: 'Working: one way only', open: 'Open: blocks both ways', short: 'Short: conducts both ways' };
export const JUNCTIONS = { silicon: 'a silicon diode', germanium: 'a germanium diode', led: 'an LED' };

/** What each part really is, before its fault. vf1: drop at 1 mA. */
const BASE = {
  d1: { material: 'silicon', name: '1N4007', vf1: [0.58, 0.64], n: 1.9, rs: 0.3, visual: { kind: 'diode' } },
  d2: { material: 'germanium', name: 'OA79', vf1: [0.2, 0.26], n: 1.4, rs: 4, leakG: 1 / 90e3, visual: { kind: 'diode', glass: true, body: '#8fb9d6' } },
  d3: { material: 'silicon', name: '1N4148', vf1: [0.62, 0.68], n: 1.9, rs: 4, visual: { kind: 'diode', glass: true } },
  l1: { material: 'led', name: 'red LED', vf1: [1.72, 1.8], n: 2.0, rs: 8, visual: { kind: 'led', colour: '#ef4444' } },
  l2: { material: 'led', name: 'green LED', vf1: [1.96, 2.05], n: 2.1, rs: 9, visual: { kind: 'led', colour: '#22c55e' } },
  l3: { material: 'led', name: 'yellow LED', vf1: [1.9, 1.98], n: 2.05, rs: 8, visual: { kind: 'led', colour: '#eab308' } },
};

/** Draw the bench: the values of every part, which one is open and which is shorted, and how well the student's body conducts. */
export function drawParts(rnd) {
  const between = ([a, b]) => a + (b - a) * rnd();
  const open = IDS[Math.floor(rnd() * IDS.length)]; const rest = IDS.filter((i) => i !== open); const short = rest[Math.floor(rnd() * rest.length)];
  const parts = {};
  for (const id of IDS) {
    const b = BASE[id]; const fault = id === open ? 'open' : id === short ? 'short' : null;
    parts[id] = { id, material: b.material, name: b.name, fault, health: fault ?? 'good', visual: b.visual, model: { vf1: between(b.vf1), n: b.n, rs: b.rs, leakG: b.leakG, ...(fault === 'open' ? { open: true } : {}), ...(fault === 'short' ? { short: true, rShort: 0.3 + 2 * rnd() } : {}) } };
  }
  return { parts, body: 4e5 + 8e5 * rnd() };
}

/** What the probes are on. */
export const atOf = (s) => {
  const p = s.hidden.parts[s.comp];
  return { test: { kind: 'device', dev: { ...p.model, ...(s.fingers ? { rp: s.hidden.body } : {}) }, polarity: s.polarity }, connection: 'parallel' };
};

/** How brightly the selected LED glows: 1 mA on the diode range lights a working LED faintly; the ohms ranges never do. */
export function glowOf(s) {
  const p = s.hidden.parts[s.comp];
  if (p.material !== 'led' || s.polarity !== 'forward' || p.fault || s.func !== 'diode' || s.fuse === 'blown') return 0;
  return 0.4;
}

/** The two readings of a row, as words: does it conduct? */
const conducts = (r) => r && !r.overload && parseFloat(r.text) < 2.95 && !(r.func === 'ohm' && r.unit === 'MΩ' && parseFloat(r.text) > 1.0);
export const describe = (r) => (r ? (r.overload ? 'OL' : `${r.text} ${r.unit}`) : '—');
export const oneWay = (f, b) => (conducts(f) !== conducts(b) ? 'yes' : 'no');

/** Judge a row against the truth. */
export function judgeRow(h, row) {
  const p = h.parts[row.comp]; const issues = [];
  const verdictOk = row.verdict === p.health;
  const junctionOk = !row.junction || row.junction === 'unsaid' || (p.health === 'good' ? row.junction === p.material : false);
  const onOhms = row.fwdFunc === 'ohm' && row.revFunc === 'ohm';
  if (row.fwdFunc !== row.revFunc || row.fwdRange !== row.revRange) issues.push('forward and reverse were read on different ranges, so they cannot be compared');
  if (onOhms && p.health === 'good' && row.forward === 'OL' && row.reverse === 'OL') issues.push('both readings were taken on an ohms range and both were OL: a working silicon diode or LED reads OL both ways there, because the meter drives only 0.45 V, below the knee, so OL is no evidence of a break');
  if (row.fingers) issues.push('the legs were held between the fingers, putting a body in parallel with the part');
  if (!verdictOk) issues.push(p.health === 'good' ? `it is a working ${p.material === 'led' ? 'LED' : 'diode'}, not ${row.verdict}` : p.health === 'open' ? `the junction is open; it is not ${row.verdict === 'good' ? 'working' : 'shorted'}` : `the junction is shorted; it is not ${row.verdict === 'good' ? 'working' : 'open'}`);
  if (row.junction && row.junction !== 'unsaid' && p.health === 'good' && !junctionOk) issues.push(`the forward drop belongs to ${JUNCTIONS[p.material]}, not ${JUNCTIONS[row.junction]}`);
  return { health: p.health, material: p.material, verdictOk, junctionOk, correct: verdictOk && junctionOk, issues, forwardSilent: onOhms };
}

export function analyse(rows) {
  if (!rows.length) return null;
  const done = new Set(rows.map((r) => r.comp)); const correct = rows.filter((r) => r.truth.correct);
  const flags = [];
  const onOhms = rows.filter((r) => r.truth.issues.some((i) => /ohms range/.test(i))); const mixed = rows.filter((r) => r.truth.issues.some((i) => /different ranges/.test(i)));
  const fingers = rows.filter((r) => r.fingers); const wrong = rows.filter((r) => !r.truth.verdictOk);
  if (rows.length < 3) flags.push(`Only ${rows.length} component${rows.length === 1 ? '' : 's'} recorded: test at least three.`);
  if (onOhms.length) flags.push(`${onOhms.map((r) => r.compLabel).join(', ')}: both readings were taken on an ohms range. A good silicon diode or LED reads OL both ways there, so OL is no evidence of a break; use the diode range.`);
  if (mixed.length) flags.push(`${mixed.map((r) => r.compLabel).join(', ')}: forward and reverse were read on different ranges.`);
  if (fingers.length) flags.push(`${fingers.map((r) => r.compLabel).join(', ')}: the legs were held in the fingers, so a body was across the part.`);
  if (wrong.length) flags.push(`${wrong.map((r) => r.compLabel).join(', ')}: the verdict does not follow from the two readings, or the readings were not a fair test.`);
  const kinds = { diode: correct.some((r) => r.comp[0] === 'd' && r.truth.health === 'good'), led: correct.some((r) => r.comp[0] === 'l' && r.truth.health === 'good') };
  if (rows.length >= 3 && !(kinds.diode && kinds.led)) flags.push(`One-way flow is shown by a working diode and a working LED, each read both ways on the diode range${kinds.diode ? '' : '; no working diode has yet been correctly tested'}${kinds.led ? '' : '; no working LED has yet been correctly tested'}.`);
  const drops = rows.filter((r) => r.truth.health === 'good' && r.fwdFunc === 'diode' && r.fwdVal !== null).map((r) => ({ comp: r.compLabel, v: r.fwdVal }));
  return { n: rows.length, tested: done.size, correct: correct.length, drops, oneWayDiode: kinds.diode, oneWayLed: kinds.led, flags };
}
export { measure };
