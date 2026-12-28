/**
 * robot.mjs — a student at the XII-PHY-B09 bench, working the store the interface drives: wiring the forward circuit and the reverse circuit, noting the rest of the needles, raising the
 * divider to one current after another and recording the pair of readings, turning the diode round for the reverse run. The verifier uses it to hold the bench to the numbers a careful
 * student should get, and then to make each mistake on purpose. (Not shipped to the browser.)
 */
import { useDiode as S, junctionV, warming } from './engine/useDiode.js';

export const get = () => S.getState();

const SUPPLY_LEADS = [['bat.+', 'k1.1'], ['k1.2', 'rh.A'], ['bat.-', 'rh.B'], ['rh.A', 'pr.A']];
/** The forward circuit, with the voltmeter directly across the diode (a) or across the diode and the milliammeter together (b). */
export const FWD_A = [...SUPPLY_LEADS, ['pr.B', 'ma.+'], ['ma.-', 'd.1'], ['d.2', 'rh.C'], ['vf.+', 'd.1'], ['vf.-', 'd.2']];
export const FWD_B = [...SUPPLY_LEADS, ['pr.B', 'ma.+'], ['ma.-', 'd.1'], ['d.2', 'rh.C'], ['vf.+', 'ma.+'], ['vf.-', 'd.2']];
/** The reverse circuit: the diode turned round in its clips, the microammeter in series, the 15 V voltmeter across the diode and the microammeter together (b) or across the diode alone (a). */
export const REV_B = [...SUPPLY_LEADS, ['pr.B', 'ua.+'], ['ua.-', 'd.1'], ['d.2', 'rh.C'], ['vr.+', 'ua.+'], ['vr.-', 'd.2']];
export const REV_A = [...SUPPLY_LEADS, ['pr.B', 'ua.+'], ['ua.-', 'd.1'], ['d.2', 'rh.C'], ['vr.+', 'd.1'], ['vr.-', 'd.2']];

export const settle = (sec = 5) => get().advance(sec);
export const rewire = (leads) => { get().clearLeads(); for (const [a, b] of leads) get().connect(a, b); };
/** The two leads of the voltmeter taken off and put somewhere else. */
export function moveVoltmeter(id, plus, minus) {
  for (const l of [...get().leads]) if (l.a.startsWith(`${id}.`) || l.b.startsWith(`${id}.`)) get().disconnect(l.id);
  get().connect(`${id}.+`, plus); get().connect(`${id}.-`, minus);
}
/** The protective box turned to `v` ohms (the largest decade first). */
export function setBox(v) { let left = Math.max(0, v); [1000, 100, 10, 1].forEach((c, k) => { const d = Math.max(0, Math.min(9, Math.floor(left / c + 1e-9))); left -= d * c; get().setDial('pr', k, d); }); }
/** Wait for the needles, tap the cases of the two that are being read, wait a moment. If the junction is still warming, wait for it too. */
export function look(sec = 8) {
  settle(sec); get().tapMeter(get().am); get().tapMeter(get().vm); settle(0.4);
  for (let i = 0; i < 12 && Math.abs(warming(get())) > 0.8; i += 1) settle(5);
}
/** The rest of every needle, the plug out. */
export function rest(n = 2) { get().setK1(false); settle(4); for (let i = 0; i < n; i += 1) get().readZeros(); }

/** The slider that puts the diode at `want` amperes (forward) — bisect: the current rises as the slider goes from A to B. */
export function aimI(want) {
  let lo = 0; let hi = 1;
  for (let i = 0; i < 22; i += 1) { const x = (lo + hi) / 2; get().setSlider(x); if ((get().sol.cur['d:D'] ?? 0) + (get().sol.cur['d:leak'] ?? 0) < want) lo = x; else hi = x; }
  return get().p.rh.x;
}
/** The slider that puts `want` volts in reverse across the diode. */
export function aimV(want) {
  let lo = 0; let hi = 1;
  for (let i = 0; i < 22; i += 1) { const x = (lo + hi) / 2; get().setSlider(x); if (-junctionV(get()) < want) lo = x; else hi = x; }
  return get().p.rh.x;
}

export const CURRENTS = [0.1e-3, 0.2e-3, 0.4e-3, 0.8e-3, 1.5e-3, 2.5e-3, 4e-3, 7e-3, 10e-3, 14e-3, 18e-3, 22e-3, 26e-3, 29e-3];
/**
 * The forward run: at each current, the ranges that suit it, the voltmeter where it should be (`pos` 'a' = across the diode always, 'b' = across the diode and the milliammeter always, 'mixed' =
 * across both below 0.3 mA and across the diode alone above), the needles looked at, the pair recorded.
 */
export function forward({ currents = CURRENTS, pos = 'mixed', big = false } = {}) {
  const led = get().dk === 2;
  get().setAm('ma'); get().setVm('vf'); get().setVfRange(led ? 1 : 0); get().setK1(true); let at = null;
  for (const I of currents) {
    const want = pos === 'mixed' ? (I < 0.3e-3 ? 'b' : 'a') : pos;
    if (want !== at) { moveVoltmeter('vf', want === 'a' ? 'd.1' : 'ma.+', 'd.2'); at = want; }
    get().setMaRange(I < 2.6e-3 && !big ? 1 : 0);
    aimI(I); look(); get().readPoint();
  }
  get().setSlider(0);
}
/** The reverse run: key out, the diode turned round, the microammeter and the 15 V voltmeter, the eliminator to 12 V; then 1 V to 10 V. */
export function reverse({ volts = get().dk === 2 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], pos = 'b' } = {}) {
  get().setK1(false); get().setSlider(0); settle(2);
  if (!get().p.d.flip) get().flipDiode();
  rewire(pos === 'b' ? REV_B : REV_A); get().setAm('ua'); get().setVm('vr'); get().setVolts(3); settle(1);
  get().setK1(true);
  for (const V of volts) { aimV(V); look(); get().readPoint(); }
  get().setSlider(0); get().setK1(false);
}
/** The sheet: wire, note the rest, forward run, reverse run. Returns the analysis. */
export function careful({ diode = 0, fwd = {}, rev = {}, reverseToo = true, rests = true } = {}) {
  get().reset(); get().clearRows(); get().setSpeed(1);
  if (diode) { get().setDiode(diode); }
  get().setVolts(1); setBox(200); get().setSlider(0);
  rewire(FWD_A); if (rests) rest(); else get().setK1(false);
  forward(fwd);
  if (reverseToo) reverse(rev);
  return get().analysis;
}
