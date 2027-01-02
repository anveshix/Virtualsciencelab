/**
 * robot.mjs — a student at the XII-PHY-ACT-A6 bench, working the store the interface drives. The verifier uses it to hold the whole lab to what a systematic student should
 * get, and then to take every shortcut the sheet warns about.
 */
import { useFaults as S } from './engine/useFaults.js';
import { FAULTS, explains } from './engine/faults.js';

export const get = () => S.getState();
export const settle = (sec = 4) => get().advance(sec);
export const leadId = (a, b) => get().leads.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))?.id;

/** A fresh table: the first deal, nothing written down, board 1 on the bench. */
export function fresh() { S.setState({ deal: -1 }); get().reshuffle(); get().setSpeed(1); }
export function deal(n) { S.setState({ deal: n - 1 }); get().reshuffle(); get().setSpeed(1); }

/** What the sheet says to do with a board: read it as found, slide the rheostat — to the safe end first, and to the other only if no needle is pegged — and open the key. */
export function look(k, { slider = true, plugOut = true } = {}) {
  get().loadBoard(k); get().readMeters();
  const first = get().rows.at(-1); const pegged = Boolean(first.stopA || first.stopV);
  if (slider) {
    get().setSlider(0.9); settle(3); get().readMeters();
    if (!pegged) { get().setSlider(0.1); settle(3); get().readMeters(); }
    get().setSlider(0.5); settle(3);
  }
  if (plugOut) { get().setKey(false); settle(3); get().readMeters(); get().setKey(true); settle(3); }
  return get().rows.filter((r) => r.board === k);
}

/** The faults that account for every reading of this board, as the student reasons from the notebook alone. */
export function candidates(k) {
  const mine = get().rows.filter((r) => r.board === k && !r.edited && !r.burnt);
  return FAULTS.map((f) => f.id).filter((id) => mine.length && mine.every((r) => explains(id, r)));
}
export function diagnose(fault) { get().setDiagnosis(fault); get().diagnose(); return get().records[get().board]; }

/** Put a board right, the way its fault says: take the wrong leads off and fix the right ones. For a broken lead, the leads of the loop are swapped for new ones until it flows. */
const OFF = {
  ammeterParallel: [['rh.C', 'load.A'], ['am.+', 'load.A'], ['am.-', 'load.B']],
  voltmeterSeries: [['am.-', 'vm.+'], ['vm.-', 'load.A']],
  cellReversed: [['cell.-', 'key.1'], ['load.B', 'cell.+']],
  keyShorted: [['key.1', 'key.2']],
  rheostatFull: [['rh.B', 'am.+']],
};
const ON = {
  ammeterParallel: [['rh.C', 'am.+'], ['am.-', 'load.A']],
  voltmeterSeries: [['am.-', 'load.A'], ['vm.+', 'load.A'], ['vm.-', 'load.B']],
  cellReversed: [['cell.+', 'key.1'], ['load.B', 'cell.-']],
  keyShorted: [],
  rheostatFull: [['rh.C', 'am.+']],
};
export function mend(fault) {
  if (fault === 'openLead') {
    let swaps = 0;
    for (const [a, b] of get().leads.slice(0, 5).map((l) => [l.a, l.b])) {
      const id = leadId(a, b); get().disconnect(id); get().connect(a, b); swaps += 1;
      if (get().phase === 'working') break;
    }
    return swaps;
  }
  for (const [a, b] of OFF[fault]) get().disconnect(leadId(a, b));
  for (const [a, b] of ON[fault]) get().connect(a, b);
  return 0;
}

/** The whole sheet for one board: look, decide from the notebook alone (taking the test that is missing if it cannot), write it down, mend it. */
export function work(k) {
  look(k, { plugOut: true });
  const c = candidates(k);
  const fault = c.length === 1 ? c[0] : c[0];
  const rec = diagnose(fault);
  const swaps = mend(fault);
  return { k, fault, rec: get().records[k], swaps, candidates: c };
}
