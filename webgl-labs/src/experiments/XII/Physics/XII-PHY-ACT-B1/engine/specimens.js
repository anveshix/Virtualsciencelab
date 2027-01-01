/** The eight specimens, drawn and shuffled onto the tray for each bench, and what a notebook of identifications comes to. Pure. */
export const SLOTS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
export const LABEL = Object.fromEntries(SLOTS.map((s) => [s, s.toUpperCase()]));
export const KINDS = { resistor: 'a resistor', diode: 'a diode', led: 'an LED', capacitor: 'a capacitor' };
export const KIND_SHORT = { resistor: 'resistor', diode: 'diode', led: 'LED', capacitor: 'capacitor' };

const CATALOGUE = [
  { key: 'r1k', kind: 'resistor', R: 1000, tol: 0.05, visual: { kind: 'resistor', bands: ['brown', 'black', 'red', 'gold'] }, print: '', look: 'a small cylinder with four colour bands: brown, black, red, gold' },
  { key: 'r47k', kind: 'resistor', R: 47000, tol: 0.05, visual: { kind: 'resistor', bands: ['yellow', 'violet', 'orange', 'gold'] }, print: '', look: 'a small cylinder with four colour bands: yellow, violet, orange, gold' },
  { key: 'd4007', kind: 'diode', vf1: [0.58, 0.64], n: 1.9, rs: 0.3, visual: { kind: 'diode' }, print: '1N4007', look: 'a black cylinder with one silver band at one end, printed 1N4007' },
  { key: 'd4148', kind: 'diode', vf1: [0.62, 0.68], n: 1.9, rs: 4, visual: { kind: 'diode', glass: true }, print: '', look: 'a small glass cylinder with one black band at one end; nothing is printed on it' },
  { key: 'ledR', kind: 'led', vf1: [1.72, 1.8], n: 2.0, rs: 8, visual: { kind: 'led', colour: '#ef4444' }, print: '', look: 'a clear red dome with two legs, one longer, and a flat on one side of the rim' },
  { key: 'ledG', kind: 'led', vf1: [1.96, 2.05], n: 2.1, rs: 9, visual: { kind: 'led', colour: '#22c55e' }, print: '', look: 'a clear green dome with two legs, one longer, and a flat on one side of the rim' },
  { key: 'c470', kind: 'capacitor', C: 470e-6, rleakF: 3e6, rleakR: 2e5, visual: { kind: 'cap', big: true }, print: '470 µF 16 V', look: 'a blue can with a pale stripe down one side, printed 470 µF 16 V' },
  { key: 'c22', kind: 'capacitor', C: 2.2e-6, rleakF: 2e7, rleakR: 5e5, visual: { kind: 'cap', big: false }, print: '', look: 'a small blue can with a pale stripe down one side; the print has worn off' },
];

export function drawSpecimens(rnd) {
  const order = [...CATALOGUE];
  for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const u = (a) => (2 * rnd() - 1) * a; const between = ([a, b]) => a + (b - a) * rnd();
  const specs = {};
  SLOTS.forEach((id, k) => {
    const c = order[k]; const model = {};
    if (c.kind === 'resistor') model.R = c.R * (1 + u(c.tol));
    else if (c.kind === 'capacitor') { model.C = c.C * (1 + u(0.2)); model.rleakF = c.rleakF * (1 + u(0.3)); model.rleakR = c.rleakR * (1 + u(0.3)); }
    else { model.vf1 = between(c.vf1); model.n = c.n; model.rs = c.rs; }
    specs[id] = { id, key: c.key, kind: c.kind, visual: c.visual, print: c.print, look: c.look, model };
  });
  return { specs, body: 4e5 + 8e5 * rnd() };
}

const factor = { 'Ω': 1, 'kΩ': 1e3, 'MΩ': 1e6, V: 1, mV: 1e-3 };
/** The display as a number (OL is beyond every range). */
export const valueOf = (sh) => (sh.overload ? Infinity : parseFloat(sh.text) * (factor[sh.unit] ?? 1));
/** Did the reading climb from where it began and end higher, or overload? Needs at least two samples, the first on scale. */
export function kicked(trace) {
  if (trace.length < 2 || !Number.isFinite(trace[0])) return false;
  const last = trace[trace.length - 1];
  return last === Infinity || last > 1.5 * trace[0] + 1e-9 ? last > trace[0] : false;
}

/** What the probes are on. */
export const atOf = (s) => {
  const p = s.hidden.specs[s.spec]; const rp = s.fingers ? s.hidden.body : undefined;
  if (p.kind === 'resistor') return { test: { kind: 'res', R: p.model.R, rp }, connection: 'parallel' };
  if (p.kind === 'capacitor') return { test: { kind: 'cap', C: p.model.C, rleak: s.polarity === 'forward' ? p.model.rleakF : p.model.rleakR, t: s.since, vc0: s.contact.vc0, rp }, connection: 'parallel' };
  return { test: { kind: 'device', dev: { vf1: p.model.vf1, n: p.model.n, rs: p.model.rs, rp }, polarity: s.polarity }, connection: 'parallel' };
};
export const glowOf = (s) => (s.hidden.specs[s.spec].kind === 'led' && s.polarity === 'forward' && s.func === 'diode' ? 0.4 : 0);

export const describe = (r) => (r ? `${r.overload ? 'OL' : `${r.text} ${r.unit}`}${r.kick ? ' · climbed' : ''}` : '—');

/** What a pair of readings shows, taken at face value: the evidence the student holds, whatever the part really is. */
export function readingsShow(f, b) {
  if (!f || !b) return 'nothing';
  if (f.kick || b.kick) return 'capacitor';
  const vf = valueOf(f); const vb = valueOf(b); const fin = [Number.isFinite(vf), Number.isFinite(vb)];
  if (fin[0] && fin[1]) return Math.abs(vf - vb) <= 0.08 * Math.max(Math.abs(vf), Math.abs(vb)) ? 'resistor' : 'unclear';
  if (fin[0] !== fin[1]) { const on = fin[0] ? f : b; const drop = fin[0] ? vf : vb; return on.func === 'diode' && drop >= 1.3 ? 'led' : 'diode'; }
  return 'nothing';
}

const whyWrong = (p, row) => {
  if (p.kind === 'capacitor') return row.f.kick || row.b.kick ? 'a capacitor reads OL both ways once it is charged; what gives it away is the climb from zero on the way there' : 'a capacitor charges in a time set by its size and by the range: this one was over before the meter’s first reading, so it looked open. A higher ohms range stretches the charging out so it can be watched';
  if (p.kind === 'resistor') return 'a resistor gives the same reading both ways and the reading does not climb';
  const bothDiodeRange = row.f.func === 'diode' && row.b.func === 'diode';
  if (row.identification === 'diode' || row.identification === 'led') return p.kind === 'led' ? 'the forward drop of an LED is 1.7 to 2.1 V against about 0.6 V for silicon: the diode range shows the difference, and a working LED glows on it' : 'the forward drop of a silicon diode is about 0.6 V; an LED needs 1.7 V or more';
  return `a junction conducts one way only${bothDiodeRange ? '' : ' and is shown properly only on the diode range (1 mA, 3 V): the ohms ranges drive just 0.45 V'}`;
};

export function judgeRow(h, row) {
  const p = h.specs[row.spec]; const issues = []; const kindOk = row.identification === p.kind;
  const shown = readingsShow(row.f, row.b); const grounded = shown === row.identification;
  if (!kindOk) issues.push(whyWrong(p, row));
  else if (!grounded) issues.push(shown === 'nothing' || shown === 'unclear' ? 'it is what you say, but nothing you noted shows it: that was a guess from how it looks, not a result of the test' : `it is what you say, but the readings you noted look like ${KINDS[shown]}: that was a guess from how it looks`);
  if (row.f.func !== row.b.func || row.f.range !== row.b.range) issues.push('way 1 and way 2 were read on different ranges, so they cannot be compared');
  if (row.f.fingers || row.b.fingers) issues.push('the legs were held between the fingers, putting a body in parallel with the part');
  return { kind: p.kind, kindOk, grounded, shown, correct: kindOk && grounded, issues };
}

export function analyse(rows) {
  if (!rows.length) return null;
  const flags = []; const found = new Set(rows.filter((r) => r.truth.correct).map((r) => r.truth.kind));
  for (const r of rows.filter((x) => !x.truth.kindOk)) flags.push(`${r.specLabel} was ${KINDS[r.truth.kind]}, not ${KINDS[r.identification]}: ${r.truth.issues[0]}.`);
  for (const r of rows.filter((x) => x.truth.kindOk && !x.truth.grounded)) flags.push(`${r.specLabel}: right, but not shown by the readings you noted (${r.truth.issues[0]}).`);
  const mixed = rows.filter((r) => r.truth.issues.some((i) => /different ranges/.test(i))); if (mixed.length) flags.push(`${mixed.map((r) => r.specLabel).join(', ')}: the two ways round were read on different ranges.`);
  const fing = rows.filter((r) => r.truth.issues.some((i) => /fingers/.test(i))); if (fing.length) flags.push(`${fing.map((r) => r.specLabel).join(', ')}: the legs were held in the fingers.`);
  if (found.size < 4) flags.push(`${4 - found.size === 1 ? 'One kind' : `${4 - found.size} kinds`} not yet identified from its readings: ${Object.keys(KINDS).filter((k) => !found.has(k)).map((k) => KIND_SHORT[k]).join(', ')}.`);
  return { n: rows.length, correct: rows.filter((r) => r.truth.correct).length, found: [...found], kinds: found.size, flags };
}
