/**
 * robot.mjs — a student at any bridge bench of the kit, working the store the interface drives. `bridgeRobot(get)` binds it to a lab's store. The verifiers use it to hold a bench
 * to the numbers a careful student should get, and then to make each mistake on purpose. (Not shipped to the browser: only the verifiers and probes import it.)
 */
import { BOX } from './bridgeKit.js';

export function bridgeRobot(get) {
  const settle = (sec = 3) => get().advance(sec);

  /** Take the plugs of the box out so that it is marked `R` ohms (greedy, largest first). Returns what could not be made. */
  function setBox(R) {
    let left = R; const order = BOX.coils.map((c, k) => [c, k]).sort((a, b) => b[0] - a[0]);
    const plugs = BOX.coils.map(() => true);
    for (const [c, k] of order) if (c <= left + 1e-9) { plugs[k] = false; left -= c; }
    for (let k = 0; k < plugs.length; k += 1) get().togglePlug('box', k, plugs[k]);
    return left;
  }

  /** The rest of the galvanometer's needle, key out. */
  function rest() { if (get().p.key.closed) get().setKey(false); get().pressJockey(false); settle(3); get().readZeros(); }

  /**
   * Find the null as a student does: lift, move, press for an instant (with the key), look at the needle, and halve the step — the protective resistor in for the first looks,
   * out for the last, then move by what the needle says until it is back at its rest. Returns the jockey's place in cm.
   */
  function findNull({ start = 50, prot = true, steps = 14 } = {}) {
    let lo = 2; let hi = 98; let x = start;
    const z = get().zeroRows.filter((r) => !r.current); const restDiv = z.length ? z.reduce((a, r) => a + r.div, 0) / z.length : 30;
    const needle = () => { get().setJockey(x); get().setKey(true); get().pressJockey(true); settle(2.5); const d = get().readDial('g').div - restDiv; get().pressJockey(false); get().setKey(false); settle(3); return d; };
    if (prot) get().setProt(true);
    for (let i = 0; i < steps; i += 1) {
      if (i === 6) get().setProt(false);
      const d = needle();
      if (Math.abs(d) < 0.15 && !get().p.g.prot) break;
      if (d > 0) hi = x; else lo = x;                       // the needle right of its rest means the jockey is to the right of the null
      x = (lo + hi) / 2;
    }
    get().setProt(false);
    for (let k = 0; k < 6; k += 1) { const d = needle(); if (Math.abs(d) < 0.4) break; x -= d / 2.4; }     // about 2.4 divisions a centimetre
    get().pressJockey(false); get().setJockey(x); get().setKey(true);
    return x;
  }

  /** One balance reading at the box setting `R`: find the null, press the jockey, wait for the needle, record, lift, plug out and let it cool. */
  function balance(R, { start = 50, eye = 'centre' } = {}) {
    get().setEye(eye); setBox(R); const x = findNull({ start, prot: true });
    get().pressJockey(true); settle(3); get().readBalance(); get().pressJockey(false); get().setKey(false); settle(20);
    return x;
  }

  /** Where the null falls with the box at `R`, as the unknown in the other gap would show it: S = R (100 − l) / l for the box on the left, R l / (100 − l) on the right. */
  function quickS(R, side = 'left') {
    setBox(R); const l = findNull({ start: 50, prot: true }); get().pressJockey(false); get().setKey(false); settle(10);
    return side === 'left' ? (R * (100 - l)) / l : (R * l) / (100 - l);
  }

  return { settle, setBox, rest, findNull, balance, quickS };
}
