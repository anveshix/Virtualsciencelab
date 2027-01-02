/** The component-identification bench driven as a student would. Run: node src/experiments/XII/Physics/XII-PHY-ACT-B1/verify.mjs */
import { useLab } from './engine/useComponents.js';
import { SLOTS, glowOf, kicked, readingsShow } from './engine/specimens.js';
import { ATTEMPTS, WAIT, settled } from './robot.mjs';

let failed = 0; let n = 0;
const check = (ok, msg) => { n += 1; if (!ok) { failed += 1; console.log(`  ✗ ${msg}`); } };
const S = () => useLab.getState();
const fresh = () => { S().reset(); S().clearNotebook(); };
const watch = (sec) => { for (let t = 0; t < sec - 1e-9; t += 0.4) S().advance(0.4); };
const set = (spec, func, range, polarity, fingers = false) => { S().setSpec(spec); S().setFunc(func); if (func !== 'off' && S().range !== range && range !== null) S().setRange(range); S().setPolarity(polarity); S().setFingers(fingers); };
const clip = (...a) => { set(...a); if (S().probes === 'apart') S().touch(); };
const num = (sh) => (sh.overload ? Infinity : parseFloat(sh.text));
const idOf = (kind, key) => SLOTS.find((i) => S().hidden.specs[i].key === key && S().hidden.specs[i].kind === kind);

fresh(); const H = S().hidden; const P = H.specs;
const kinds = SLOTS.map((i) => P[i].kind); const count = (k) => kinds.filter((x) => x === k).length;
check(SLOTS.length === 8 && ['resistor', 'diode', 'led', 'capacitor'].every((k) => count(k) === 2), `two of each kind on the tray: ${kinds.join(' ')}`);
const r1 = idOf('resistor', 'r1k'); const r47 = idOf('resistor', 'r47k'); const dSi = idOf('diode', 'd4007'); const dSi2 = idOf('diode', 'd4148'); const lR = idOf('led', 'ledR'); const lG = idOf('led', 'ledG'); const cB = idOf('capacitor', 'c470'); const cS = idOf('capacitor', 'c22');
check([r1, r47, dSi, dSi2, lR, lG, cB, cS].every(Boolean), 'all eight specimens are on the tray');

/* resistors */
clip(r1, 'diode', null, 'forward'); watch(1.2); const a = { ...S().shown }; set(r1, 'diode', null, 'reverse'); watch(1.2); const b = { ...S().shown };
check(Math.abs(num(a) - 1) < 0.06 && Math.abs(num(a) / num(b) - 1) < 0.01, `1 kΩ on the diode range: ${a.text} V one way, ${b.text} V the other (1 mA through it)`);
clip(r47, 'diode', null, 'forward'); watch(1.2); check(S().shown.overload, '47 kΩ on the diode range is OL: 1 mA would need 47 V');
set(r47, 'ohm', 3, 'forward'); watch(1.2); check(Math.abs(num(S().shown) / 47 - 1) < 0.08 && S().shown.unit === 'kΩ', `but 47 kΩ reads ${S().shown.text} ${S().shown.unit} on the 200 kΩ range`);
check(!kicked(S().trace), 'a resistor’s reading does not climb');

/* lag: the display keeps the old reading until the next sample */
S().lift(); watch(0.8); const air = S().shown.text; S().setSpec(r1); S().setFunc('ohm'); S().setRange(1); S().touch();
check(S().shown.text === air || S().shown.overload, 'right after the clips go on the display has not changed yet'); watch(0.4); check(!S().shown.overload && Math.abs(num(S().shown) - 1) < 0.08, `and 0.4 s later it shows ${S().shown.text} ${S().shown.unit}`);
S().lift();

/* diodes and LEDs */
for (const id of [dSi, dSi2]) { clip(id, 'diode', null, 'forward'); watch(1.2); const f = num(S().shown); set(id, 'diode', null, 'reverse'); watch(1.2); check(f > 0.52 && f < 0.72 && S().shown.overload, `${id}: silicon, ${f.toFixed(3)} V forward, OL reversed`); }
for (const id of [lR, lG]) { clip(id, 'diode', null, 'forward'); watch(1.2); const f = num(S().shown); check(f > 1.6 && f < 2.15 && glowOf(S()) > 0, `${id}: LED, ${f.toFixed(3)} V forward and it glows`); set(id, 'diode', null, 'reverse'); watch(1.2); check(S().shown.overload && glowOf(S()) === 0, `${id}: OL and dark reversed`); set(id, 'ohm', 4, 'forward'); watch(1.2); check(S().shown.overload && glowOf(S()) === 0, `${id}: the ohms ranges turn on neither the LED nor its light`); }
set(dSi, 'ohm', 1, 'forward'); watch(1.2); check(S().shown.overload, 'a silicon diode reads OL forward on the 2 kΩ range: 0.45 V is below its knee');
set(dSi, 'ohm', 4, 'forward'); watch(1.2); const f2m = S().shown; set(dSi, 'ohm', 4, 'reverse'); watch(1.2);
check(!f2m.overload && S().shown.overload, `on 2 MΩ the forward leakage shows: ${f2m.text} ${f2m.unit} forward, OL reversed`);

/* capacitors */
S().discharge(); clip(cB, 'diode', null, 'forward'); watch(0.4); const first = num(S().shown); watch(1.2);
check(first > 0.4 && first < 1.4, `470 µF on the diode range starts at ${first.toFixed(2)} V (1 mA / 470 µF = 2.1 V/s)`);
watch(2.4); check(S().shown.overload && kicked(S().trace), 'it climbs to OL, and the climb is on record');
set(cB, 'diode', null, 'reverse'); watch(0.4); check(num(S().shown) < 0, `turned round it starts negative (${S().shown.text} V): it still holds its charge`);
watch(4.8); check(S().shown.overload, 'and climbs through zero to OL again');
S().lift(); S().discharge(); clip(cB, 'diode', null, 'forward'); watch(0.4); check(num(S().shown) < 1.5, 'after a discharge it starts from zero again');
watch(3.6); S().lift(); clip(cB, 'diode', null, 'forward'); watch(0.8); check(S().shown.overload && !kicked(S().trace), 'charged and clipped on again the same way: OL at once, no climb');
S().lift(); S().discharge();
clip(cS, 'diode', null, 'forward'); watch(1.2); check(S().shown.overload && !kicked(S().trace), '2.2 µF on the diode range is over before the first display: OL, no climb, looks open');
set(cS, 'ohm', 3, 'forward'); watch(1.6); check(S().shown.overload, 'and on 200 kΩ as well');
S().lift(); S().discharge(); set(cS, 'ohm', 4, 'forward'); S().touch(); watch(0.4); const c1 = S().shown;
check(!c1.overload, `on the 2 MΩ range the first reading is on scale: ${c1.text} ${c1.unit}`); watch(6); check(S().shown.overload && kicked(S().trace), 'and it climbs off scale: the charging of a capacitor, seen');
S().lift(); S().discharge();

/* fingers */
set(r47, 'ohm', 3, 'forward', false); S().touch(); watch(1.2); const clean = num(S().shown); S().setFingers(true); watch(1.2); const held = num(S().shown);
check(held < clean * 0.97 && held > clean * 0.8, `fingers across 47 kΩ pull the reading down: ${clean.toFixed(1)} → ${held.toFixed(1)} kΩ`);
set(lR, 'ohm', 4, 'forward', true); watch(1.2); check(!S().shown.overload, `fingers across an LED make it read ${S().shown.text} ${S().shown.unit} on 2 MΩ: a body, not a junction`); S().lift(); S().setFingers(false);

/* evidence */
const R = (text, unit, { ol = false, func = 'diode', kick = false } = {}) => ({ text, unit, overload: ol, func, range: 0, kick });
check(readingsShow(R('1.00', 'V'), R('1.00', 'V')) === 'resistor' && readingsShow(R('0.61', 'V'), R('', 'V', { ol: true })) === 'diode' && readingsShow(R('1.80', 'V'), R('', 'V', { ol: true })) === 'led' && readingsShow(R('', 'V', { ol: true }), R('', 'V', { ol: true })) === 'nothing' && readingsShow(R('0.85', 'V', { kick: true }), R('', 'V', { ol: true })) === 'capacitor', 'what readings show: resistor, diode, LED, nothing, capacitor');

/* the notebook */
S().lift(); fresh(); clip(r1, 'diode', null, 'forward'); S().noteIt(); check(S().message?.key === 'settling' && !S().reads.forward, 'noting before the display has settled is refused');
watch(1.2); S().noteIt(); check(S().reads.forward && !S().reads.forward.kick, 'noted once it has'); S().record(); check(S().message?.key === 'both-ways', 'one way is not enough');
S().setPolarity('reverse'); watch(1.2); S().noteIt(); S().record(); check(S().message?.key === 'no-id', 'and it asks what the student says it is');
S().setSpec(r47); check(!S().reads.forward && !S().reads.reverse && !S().claim && S().probes === 'touching', 'changing the specimen clears the notes and keeps the clips on');

const identify = (id) => {
  for (const [func, range] of ATTEMPTS) {
    if (S().probes === 'touching') S().lift(); S().setSpec(id); S().discharge(); S().setFunc(func); if (func !== 'diode') S().setRange(range); S().setFingers(false);
    S().setPolarity('forward'); if (S().probes === 'apart') S().touch(); watch(WAIT[func]); S().noteIt();
    S().setPolarity('reverse'); watch(WAIT[func]); S().noteIt(); const f = S().reads.forward; const b = S().reads.reverse;
    if (f && b && settled(f, b)) { S().setIdentification(readingsShow(f, b)); S().record(); return S().rows.at(-1); }
  }
  return null;
};
fresh(); const rows = SLOTS.map(identify);
check(rows.every(Boolean), 'the careful method settles every specimen');
check(rows.every((r) => r?.truth.correct), `every identification is right and grounded: ${rows.map((r) => `${r.specLabel}=${r.idLabel}`).join(' ')}`);
check(S().analysis.kinds === 4 && S().analysis.flags.length === 0, 'four kinds found, nothing to flag');

/* careless */
S().clearNotebook(); clip(dSi, 'ohm', 1, 'forward'); watch(1.2); S().noteIt(); set(dSi, 'ohm', 1, 'reverse'); watch(1.2); S().noteIt();
S().setIdentification('diode'); S().record(); let row = S().rows.at(-1);
check(row.truth.kindOk && !row.truth.grounded && !row.truth.correct && /guess/.test(row.truth.issues[0]), 'the right answer from two OLs is a guess, and the row says so');
S().setIdentification('resistor'); S().record(); row = S().rows.at(-1); check(!row.truth.kindOk && /one way only/.test(row.truth.issues[0]), 'the wrong one says what a junction does');
clip(cS, 'diode', null, 'forward'); watch(1.2); S().noteIt(); set(cS, 'diode', null, 'reverse'); watch(1.2); S().noteIt(); S().setIdentification('resistor'); S().record(); row = S().rows.at(-1);
check(!row.truth.kindOk && /before the meter/.test(row.truth.issues[0]), 'the small capacitor called a resistor: the row explains the timing');
set(lG, 'diode', null, 'forward'); watch(1.2); S().noteIt(); set(lG, 'ohm', 2, 'reverse'); watch(1.2); S().noteIt(); S().setIdentification('led'); S().record(); row = S().rows.at(-1);
check(row.truth.issues.some((i) => /different ranges/.test(i)), 'the two ways read on different ranges are flagged');
check(S().analysis.flags.length >= 4, `${S().analysis.flags.length} flags for the careless notebook`);
S().reveal(); check(S().revealed, 'the truth is shown only after reveal');
fresh(); check(SLOTS.every((i) => S().hidden.specs[i].key === P[i].key), 'the same bench puts the same parts in the same slots');

console.log(failed ? `\n${failed} of ${n} checks FAILED` : `\nXII-PHY-ACT-B1 VERIFIED\n\n${n} checks passed.`);
process.exit(failed ? 1 : 0);
