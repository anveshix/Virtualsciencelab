/**
 * robot.mjs — a student at any galvanometer bench of the kit, working the store the interface drives. `galvRobot(get)` binds it to a lab's store. The verifiers use it to hold a bench
 * to the numbers a careful student should get, and then to make each mistake on purpose. (Not shipped to the browser: only the verifiers and probes import it.)
 */
import { RB, SB } from './galvKit.js';

/** The circuit of the sheet: the cell, K1, the high box and the galvanometer in one loop; the low box with K2 across the galvanometer. */
export const LOOP = [['cell.+', 'k1.1'], ['k1.2', 'rb.A'], ['rb.B', 'g.+'], ['g.-', 'cell.-']];
export const SHUNT = [['sb.A', 'k2.1'], ['k2.2', 'g.+'], ['sb.B', 'g.-']];

export function galvRobot(get) {
  const settle = (sec = 5) => get().advance(sec);
  const wireUp = (leads) => { for (const [a, b] of leads) get().connect(a, b); };
  const rewire = (leads) => { get().clearLeads(); wireUp(leads); };

  /** A box turned to `v`: each dial to its digit, the largest decade first (what is below the last decade is lost). */
  function setBox(id, v) {
    const dec = (id === 'rb' ? RB : SB).decades; let left = Math.max(0, v);
    dec.forEach((c, k) => { const d = Math.max(0, Math.min(9, Math.floor(left / c + 1e-9))); left -= d * c; get().setDial(id, k, d); });
  }
  /** The needle as read once it has settled and the case has been tapped (the pivots stick within a tenth of a division). */
  function look() { settle(5); get().tapMeter('g'); settle(0.3); return get().readDial('g').div; }

  /** The rest of the needle, both keys out. */
  function rest(n = 2) { get().setK1(false); get().setK2(false); settle(4); for (let i = 0; i < n; i += 1) get().readZeros(); }
  const zeroNoted = () => { const z = get().zeroRows.filter((r) => !r.current && r.gal === get().galv); return z.length ? z.reduce((a, r) => a + r.div, 0) / z.length : 0; };

  /** R from the cell: raise it until the needle is where the sheet says (20 to 25 divisions), K2 out. Returns the R that was settled on. */
  function chooseR(target = 22, R = 3000) {
    get().setK2(false);
    for (let i = 0; i < 6; i += 1) {
      setBox('rb', R); get().setK1(true); const th = look() - zeroNoted();
      if (Math.abs(th - target) < 1.2) return R;
      R = Math.max(10, Math.round((R * th) / target / 10) * 10);
    }
    return R;
  }
  /** One unshunted reading at the R that stands on the box, written down. */
  function open() { get().setK2(false); get().setK1(true); look(); get().readReading(); return get().rows.at(-1); }
  /** The shunt across, S found by halving the step until the needle stands at half of what it stood at (less its rest), and written down. Returns S. */
  function halve(base, { tol = 0.12, steps = 14 } = {}) {
    const half = (base.raw + zeroNoted()) / 2; get().setK2(true); let lo = 0; let hi = 600; let S = 60;
    for (let i = 0; i < steps; i += 1) {
      setBox('sb', S); const d = look() - half;
      if (Math.abs(d) <= tol) break;
      if (d > 0) hi = S; else lo = S;
      S = Math.round(((lo + hi) / 2) * 10) / 10;
    }
    get().readReading(); return S;
  }
  /** A whole pair at R: the reading without the shunt and the reading with it at half. */
  function pair(R) { setBox('rb', R); const o = open(); const S = halve(o); get().setK2(false); return { o, S }; }

  /** The sheet: wire, note the rest, choose R, take pairs at three values of R about it. */
  function careful({ gal = 0, cell = 0, spread = 300, n = 3 } = {}) {
    get().reset(); get().clearRows(); get().setSpeed(1);
    if (gal) get().setGalvo(gal); if (cell) get().setCell(cell);
    rewire([...LOOP, ...SHUNT]); rest();
    const R0 = chooseR(22, 3000 * (1 + cell) * (gal === 1 ? 1.5 : gal === 2 ? 0.65 : 1));
    const Rs = Array.from({ length: n }, (_, k) => Math.round(R0 + (k - (n - 1) / 2) * spread));
    for (const R of Rs) pair(R);
    get().setK1(false); return get().analysis;
  }
  return { settle, wireUp, rewire, setBox, look, rest, zeroNoted, chooseR, open, halve, pair, careful };
}
