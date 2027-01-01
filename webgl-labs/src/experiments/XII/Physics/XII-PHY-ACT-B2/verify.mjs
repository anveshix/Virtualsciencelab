/** The diode-tester bench driven as a student would. Run: node src/experiments/XII/Physics/XII-PHY-ACT-B2/verify.mjs */
import { useLab } from './engine/useTester.js';
import { IDS, glowOf } from './engine/parts.js';
import { verdict, junction } from './robot.mjs';

let failed = 0; let n = 0;
const check = (ok, msg) => { n += 1; if (!ok) { failed += 1; console.log(`  ✗ ${msg}`); } };
const S = () => useLab.getState();
const fresh = () => { S().reset(); S().clearNotebook(); };
const on = (comp, func, range, polarity, fingers = false) => { S().setComp(comp); S().setFunc(func); if (range !== null) S().setRange(range); S().setPolarity(polarity); S().setFingers(fingers); if (S().probes === 'apart') S().touch(); return S().shown; };
const num = (sh) => parseFloat(sh.text);

fresh(); const h = S().hidden; const P = h.parts;
const faults = IDS.filter((i) => P[i].fault);
check(faults.length === 2 && new Set(faults.map((i) => P[i].fault)).size === 2, `two faulty parts, one open and one short: ${faults.map((i) => `${i} ${P[i].fault}`).join(', ')}`);

/* on the diode range */
for (const id of IDS) {
  const f = { ...on(id, 'diode', null, 'forward') }; const b = { ...on(id, 'diode', null, 'reverse') }; const p = P[id];
  if (p.health === 'good') {
    const lo = { silicon: 0.5, germanium: 0.18, led: 1.6 }[p.material]; const hi = { silicon: 0.72, germanium: 0.3, led: 2.15 }[p.material];
    check(!f.overload && num(f) >= lo && num(f) <= hi, `${id} (${p.material}) conducts forward at ${f.text} V`);
    check(b.overload, `${id} blocks reversed`);
  } else if (p.health === 'open') check(f.overload && b.overload, `${id} is open: OL both ways`);
  else check(!f.overload && !b.overload && num(f) < 0.02 && num(b) < 0.02, `${id} is short: ${f.text} V and ${b.text} V`);
}

/* the ohms ranges mislead */
const goodSi = IDS.find((i) => P[i].health === 'good' && P[i].material === 'silicon'); const goodLed = IDS.find((i) => P[i].health === 'good' && P[i].material === 'led'); const geId = 'd2';
for (const id of [goodSi, goodLed].filter(Boolean)) check(['forward', 'reverse'].every((pol) => on(id, 'ohm', 1, pol).overload), `${id} reads OL both ways on the 2 kΩ range: a good part that looks open`);
if (goodSi) { const f = { ...on(goodSi, 'ohm', 4, 'forward') }; const b = { ...on(goodSi, 'ohm', 4, 'reverse') }; check(!f.overload && b.overload, `on 2 MΩ the silicon diode’s leakage-level forward current shows: ${f.text} MΩ forward, OL reversed`); }
if (P.d2.health === 'good') { const f = { ...on('d2', 'ohm', 3, 'forward') }; const b = { ...on('d2', 'ohm', 3, 'reverse') }; check(!f.overload && !b.overload && num(b) > 3 * num(f), `germanium leaks: ${f.text} kΩ forward, ${b.text} kΩ reversed`); }

/* fingers */
const openId = IDS.find((i) => P[i].fault === 'open'); const shown = { ...on(openId, 'ohm', 4, 'forward', true) };
check(!shown.overload && num(shown) > 0.2 && num(shown) < 2, `fingers across the open ${openId} on 2 MΩ read ${shown.text} MΩ, not OL`);
check(on(openId, 'diode', null, 'forward', true).overload, 'but the diode range is not fooled: a body is far above 3 kΩ'); on(openId, 'diode', null, 'forward', false);

/* the LED glows on the diode range */
if (goodLed) { on(goodLed, 'diode', null, 'forward'); check(glowOf(S()) > 0, 'a working LED glows faintly on the diode range'); on(goodLed, 'diode', null, 'reverse'); check(glowOf(S()) === 0, 'not when reversed'); on(goodLed, 'ohm', 3, 'forward'); check(glowOf(S()) === 0, 'and never on an ohms range'); }
const shortLed = IDS.find((i) => P[i].fault === 'short' && i[0] === 'l'); if (shortLed) { on(shortLed, 'diode', null, 'forward'); check(glowOf(S()) === 0, 'a shorted LED does not light'); }

/* the notebook */
S().lift(); on('d1', 'diode', null, 'forward'); S().record(); check(S().message?.key === 'both-ways' && S().rows.length === 0, 'recording with no readings is refused');
S().noteIt(); check(S().reads.forward && !S().reads.reverse, 'noting stores the forward reading'); S().setPolarity('reverse'); S().noteIt(); check(S().reads.reverse, 'and then the reverse one');
S().record(); check(S().message?.key === 'no-verdict', 'a verdict is asked for');
S().setComp('d2'); check(!S().reads.forward && !S().reads.reverse && !S().claim.verdict, 'changing part clears the notes and the verdict');

const test = (id, func, range, fingers = false) => {
  on(id, func, range, 'forward', fingers); S().noteIt(); const f = S().reads.forward; on(id, func, range, 'reverse', fingers); S().noteIt(); const b = S().reads.reverse;
  const v = verdict(f, b); S().setVerdict(v); if (v === 'good') S().setJunction(junction(f)); S().record(); return S().rows.at(-1);
};
const byId = {}; for (const id of IDS) byId[id] = test(id, 'diode', null);
check(IDS.every((id) => byId[id].truth.verdictOk), 'a careful student reads every verdict right from the diode range');
check(IDS.filter((id) => P[id].health === 'good').every((id) => byId[id].truth.correct), 'and the material of every working part from its forward drop');
check(S().analysis.correct === 6 && S().analysis.oneWayDiode && S().analysis.oneWayLed && S().analysis.flags.length === 0, 'nothing is left to flag');
check(byId[goodLed ?? 'l1'].oneWay === 'yes' && byId[openId].oneWay === 'no', 'one-way flow is read from the two readings');

/* a careless one */
S().clearNotebook(); const bad = test(goodSi, 'ohm', 1); check(bad.verdict === 'open' && !bad.truth.verdictOk && bad.truth.issues.some((i) => /ohms range/.test(i)), 'the same good diode read on the ohms range is judged open, and the row says why');
const fing = test(openId, 'ohm', 4, true); check(fing.fingers && fing.truth.issues.some((i) => /fingers/.test(i)), 'a row taken with the legs in the fingers says so');
on('d1', 'diode', null, 'forward'); S().noteIt(); on('d1', 'ohm', 1, 'reverse'); S().noteIt(); S().setVerdict('good'); S().record(); check(S().rows.at(-1).truth.issues.some((i) => /different ranges/.test(i)), 'forward and reverse on different ranges are flagged');
check(S().analysis.flags.length >= 3, `${S().analysis.flags.length} flags for the careless notebook`);
S().reveal(); check(S().revealed, 'the truth is shown only after reveal');
fresh(); check(S().hidden.body === h.body && IDS.every((i) => S().hidden.parts[i].fault === P[i].fault), 'the same bench gives the same parts');

console.log(failed ? `\n${failed} of ${n} checks FAILED` : `\nXII-PHY-ACT-B2 VERIFIED\n\n${n} checks passed.`);
process.exit(failed ? 1 : 0);
