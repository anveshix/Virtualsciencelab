/**
 * The store of XII-PHY-ACT-A6: the circuit kit's bench with a board put on it — the leads of whichever of the six boards is on the table — the notebook of readings, the
 * diagnoses the student has written down, and the bench test of a mended board. Nothing is told to the student: `judge` answers a diagnosis with right or wrong and advice drawn
 * from the student's own rows, and the true faults are given only after `reveal`.
 *
 * The board is a machine, `faulty ⇄ working`, driven by the physics: after every change to the leads the bench test (faults.js) is solved on the circuit as it now stands.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { createMachine } from '../../../../../shared/machine/machine.js';
import { meterActions } from '../../../../../shared/circuit/meterKit.js';
import { termShort } from '../../../../../shared/circuit/parts.js';
import { DEFS, AM, VM, CFG, AS_FOUND, FAULT, FAULTS, dealBoards, boardLeads, judge, benchTest, analyse, EMPTY_ANALYSIS, labelOf } from './faults.js';

export const BOARD = {
  id: 'fault-board',
  initial: 'faulty',
  states: { faulty: { on: { MEND: 'working' } }, working: { on: { BREAK: 'faulty' } } },
  on: { LOAD: 'faulty' },
};
export const boardMachine = createMachine(BOARD, { warn: () => {} });

const NOTEBOOK = ['rows', 'records', 'deal', 'revealed', 'analysis'];
const nb = (s) => ({ rows: s.rows, records: s.records });
const nameOf = (post) => { const dot = post.indexOf('.'); const d = DEFS.find((x) => x.id === post.slice(0, dot)); return d ? termShort(d, post.slice(dot + 1)) : post; };
let loading = false;                                                  // while a board is being put on the table its leads are not "changes"

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0xac7a0006, defs: DEFS, speed: 4, keep: NOTEBOOK,
  fresh: () => ({ board: 1, edits: 0, phase: 'faulty', test: null, diagnosis: '', rows: [], records: {}, deal: 0, revealed: false, analysis: EMPTY_ANALYSIS }),
  extend: (api) => {
    const { set, get, commit, say } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s)) }));
    const boardNow = () => dealBoards(get().deal)[get().board - 1];
    return {
      setKey: (closed) => get().setPart('key', { closed: closed === true || closed === 'closed' }),
      setSlider: (x) => get().setPart('rh', { x: Math.min(1, Math.max(0, Number(x))) }),
      setAmRange: (k) => get().setRange('am', k),
      setVmRange: (k) => get().setRange('vm', k),
      setDiagnosis: (v) => set({ diagnosis: String(v) }),
      renew,

      /* ── a board on the table, as it was found: the leads, the plug in, the slider half way, the needles settled ── */
      loadBoard: (k) => {
        const n = Math.min(6, Math.max(1, Math.round(Number(k)) || 1));
        loading = true;
        try {
          get().reset();                                                // the same instruments every time, nothing wired, the notebook kept
          const leads = boardLeads(dealBoards(get().deal)[n - 1]); const s = get();
          boardMachine.send('LOAD');
          commit({
            leads, leadSeq: leads.length + 1, board: n, edits: 0, phase: boardMachine.state, test: null, diagnosis: '',
            p: { ...s.p, key: { ...s.p.key, closed: true }, rh: { ...s.p.rh, x: AS_FOUND.x } },
          }, null);
          get().advance(5);
        } finally { loading = false; }
      },
      restart: () => get().loadBoard(get().board),
      reshuffle: () => {
        set((s) => ({ deal: s.deal + 1, rows: [], records: {}, revealed: false, analysis: EMPTY_ANALYSIS }));
        get().loadBoard(1);
        say({ key: 'dealt', tone: 'info', title: 'The boards are dealt again', detail: 'Each board has a different fault now, and the notebook is empty.' });
      },

      /* ── the notebook: both meters at one instant, on the board as it stands ──────────────────────── */
      ...meterActions(api, { AM, VM, renew, extra: (s) => ({ board: s.board, closed: s.p.key.closed, plug: s.p.key.closed ? 'in' : 'out', slider: Number(s.p.rh.x.toFixed(3)), edited: s.edits > 0 }), noteExtra: (s) => (s.edits > 0 ? ['after changes to the leads'] : []) }),

      /* ── the diagnosis ──────────────────────────────────────────────────────────────────────────── */
      diagnose: () => {
        const s = get(); const fault = s.diagnosis;
        if (!FAULT[fault]) return say({ key: 'choose', tone: 'info', title: 'Decide what is wrong first', detail: 'Choose from the list what you think this board has wrong with it, from what the meters did.' });
        const board = boardNow(); const v = judge(board, fault, s.rows); const prev = s.records[s.board] ?? { k: s.board, attempts: [], editsBefore: null, right: false, ambiguous: false, mended: false };
        const attempts = [...prev.attempts, { fault, right: v.right, at: s.acts + 1 }];
        const rec = { ...prev, attempts, right: attempts.some((a) => a.right), editsBefore: prev.editsBefore ?? s.edits, ambiguous: v.right ? v.ambiguous : prev.ambiguous };
        set((st) => ({ records: { ...st.records, [s.board]: rec }, acts: st.acts + 1 }));
        renew();
        const k = s.board;
        if (v.right) return say({ key: 'right', tone: 'ok', title: `Board ${k}: that is what is wrong with it`, detail: `Now put it right and see sensible readings come back.${v.ambiguous ? ' What you had written down fitted another fault as well: next time settle it with a reading.' : ''}` });
        return say({ key: 'wrong', tone: 'warn', title: `Board ${k}: that is not what this board shows`, detail: v.advice.length ? v.advice.join(' ') : 'Look again at what each needle did, with the plug in, with the slider moved and with the plug out.' });
      },

      reveal: () => {
        const s = get();
        if (!s.rows.length && !Object.keys(s.records).length) return say({ key: 'nothing-yet', tone: 'info', title: 'Nothing to compare yet', detail: 'Look at a board and write down what the meters do first.' });
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the boards really have. Never shown until `reveal`; the verifier reads it. */
      truth: () => dealBoards(get().deal).map((b) => {
        const lead = b.brk === null ? null : FAULT.openLead.leads(b.brk)[b.brk];
        return { k: b.k, fault: b.fault, label: FAULT[b.fault].label, lead: lead ? `${nameOf(lead[0])} to ${nameOf(lead[1])}` : null };
      }),
      clearNotebook: () => { set((s) => ({ rows: [], records: {}, revealed: false, acts: s.acts + 1, message: null })); renew(); },
    };
  },
});

export const useFaults = BENCH.useStore;
export const machine = BENCH.machine;

/* A lead put on or taken off is a change to the board: it is counted, and the bench test is run on what is left. */
useFaults.subscribe((s, prev) => {
  if (loading || s.bench !== prev.bench || s.leads === prev.leads) return;
  const test = benchTest(s.leads); const was = boardMachine.matches('working');
  if (test.sound && !was) boardMachine.send('MEND'); else if (!test.sound && was) boardMachine.send('BREAK');
  useFaults.setState((st) => {
    const rec = st.records[st.board];
    const records = test.sound && rec && !rec.mended ? { ...st.records, [st.board]: { ...rec, mended: true } } : st.records;
    const told = Boolean(rec?.attempts.length); const turned = test.sound !== was;
    const say = !turned || !told ? null : test.sound
      ? { key: 'mended', tone: 'ok', title: `Board ${st.board} now behaves like the circuit of the sheet`, detail: 'The bench test passes: current goes the right way through the ammeter, the voltmeter is on the resistor, the slider matters and the plug switches it off.' }
      : { key: 'unmended', tone: 'warn', title: `Board ${st.board} fails the bench test again`, detail: 'Something you have just changed has undone it.' };
    return { edits: st.edits + 1, phase: boardMachine.state, test, records, ...(say ? { acts: st.acts + 1, message: { ...say, at: st.acts + 1 } } : {}) };
  });
  if (test.sound) s.renew();
});

useFaults.getState().loadBoard(1);
export { FAULTS, labelOf };
