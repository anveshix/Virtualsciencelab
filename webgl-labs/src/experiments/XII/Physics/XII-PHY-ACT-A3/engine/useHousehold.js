/**
 * The store of XII-PHY-ACT-A3: the circuit kit's bench (wiring, parts, the alternating solution, meters, the machine) with a household on it — switches, bulbs, a fuse tray, a heater whose
 * insulation can fail — and the notebook of V and I. Nothing is worked out for the student: `analysis` is what their own notebook comes to, `inspection` is what an electrician writes when asked,
 * and each row carries the bench's truth for the reveal.
 */
import { createCircuitBench } from '../../../../../shared/circuit/createCircuitBench.js';
import { meterActions } from '../../../../../shared/circuit/meterKit.js';
import { solveBench } from '../../../../../shared/circuit/net.js';
import { LEAD_R } from '../../../../../shared/circuit/parts.js';
import { lampCold, lampSteady } from '../../../../../shared/circuit/household.js';
import { DEFS, D, CFG, AM, VM, FUSE, HEATER, LAMPS, R_BODY, NEON_V, topology, vmPlace, inspect, analyse, EMPTY_ANALYSIS, truthOf, potential, isLit, ratedW, lampNo, mainsTrue } from './house.js';

const NOTEBOOK = ['rows', 'zeroRows', 'analysis', 'revealed', 'tests'];
const nb = (s) => ({ rows: s.rows, zeroRows: s.zeroRows });
const SCHEME = { none: 'no switches', each: 'one to each lamp', common: 'one for all', some: 'not every lamp' };

export const BENCH = createCircuitBench({
  code: CFG.code, seed: 0xa3a30001, defs: DEFS, speed: 1, maxStep: 0.02, keep: NOTEBOOK,
  fresh: () => ({ rows: [], zeroRows: [], analysis: EMPTY_ANALYSIS, revealed: false, tests: [], probe: '', inspection: null }),
  extend: (api) => {
    const { set, get, say, label } = api;
    const renew = () => set((s) => ({ analysis: analyse(nb(s)) }));
    const kit = meterActions(api, {
      AM, VM, renew, truthOf,
      extra: (s) => {
        const t = topology(s.leads); const lit = LAMPS.filter((id) => isLit(s, id));
        const earth = !t.heater.wired ? 'no heater' : t.heater.earthed ? 'earthed' : 'not earthed';
        return {
          arr: t.arr, sw: `${SCHEME[t.scheme]}${t.swSide === 'none' ? '' : `, in the ${t.swSide}`}`, swSide: t.swSide, fuseA: FUSE.ratings[s.p.fu.k], fuseAt: t.fuse.side, fuse: t.fuse.used ? `${FUSE.ratings[s.p.fu.k]} A, in the ${t.fuse.side}` : 'none', earth,
          heater: s.p.ht.on ? `on ${HEATER.watts[s.p.ht.k]} W` : 'off', lit: lit.map(lampNo).join(','), litW: lit.reduce((a, id) => a + ratedW(s, id), 0), watts: LAMPS.map((id) => ratedW(s, id)),
          vAt: vmPlace(s.leads), aAt: t.am.at, switchesOn: ['s1', 's2', 's3'].filter((id) => s.p[id].on).map((id) => id.slice(1)).join(','),
        };
      },
      noteExtra: (s) => {
        const notes = []; if (s.power === 'tripped') notes.push('something has failed');
        if (LAMPS.some((id) => { const p = s.p[id]; const St = lampSteady(D[id], p.k, p.V); return p.V > 5 && Math.abs(p.Rf / St - 1) > 0.05; })) notes.push('a filament is still heating');
        return notes;
      },
    });
    const note = (key, tone, title, detail) => ({ key, tone, title, detail });
    const record = (tst, msg, incident = null) => set((s) => ({
      tests: [...s.tests, { id: s.tests.length + 1, ...tst, t: Math.round(s.t) }], acts: s.acts + 1, message: { ...msg, at: s.acts + 1 },
      ...(incident ? { incidents: [...s.incidents.filter((i) => i.key !== incident.key), { key: incident.key, text: incident.text, t: s.t, trip: false }] } : {}),
    }));
    const per = Object.fromEntries([1, 2, 3].flatMap((k) => [[`setSw${k}`, (v) => get().setSwitch(`s${k}`, v)], [`setW${k}`, (v) => get().setWatts(`l${k}`, v)]]));
    return {
      ...kit, ...per,
      setSwitch: (id, on) => { const v = on === true || on === 'on'; get().setPart(id, { on: v }); },
      toggleSwitch: (id) => get().setPart(id, { on: !get().p[id].on }),
      setWatts: (id, k) => { const d = D[id]; const i = Math.min(d.watts.length - 1, Math.max(0, Number(k))); if (get().p[id].k !== i) get().setPart(id, { k: i, Rf: lampCold(d, i), V: 0, I: 0, P: 0, light: 0 }); },
      /** A new cartridge goes in (a blown one is replaced): the rating is the tray's, the fuse is cold. */
      setFuse: (k) => {
        const i = Math.min(FUSE.ratings.length - 1, Math.max(0, Number(k)));
        if (get().p.fu.blown) get().replace();
        get().setPart('fu', { k: i, T: 0, blown: false });
      },
      setHeaterOn: (on) => get().setPart('ht', { on: on === true || on === 'on' }),
      setHeaterW: (k) => get().setPart('ht', { k: Math.min(HEATER.watts.length - 1, Math.max(0, Number(k))) }),
      setDefect: (f) => { const v = Number(f); get().setPart('ht', { fault: v }, v ? note('defect', 'warn', 'The heater has a defect', 'Something inside it has gone wrong — you cannot see what. Switch it on, and find out with a tester what the casing is doing.') : null); },
      setDefectEnd: (e) => get().setPart('ht', { end: Number(e) === 2 ? 2 : 1 }),
      setAmRange: (k) => get().setRange('am', Number(k)),
      setVmRange: (k) => get().setRange('vm', Number(k)),
      setProbe: (post) => set((s) => ({ probe: post, acts: s.acts + 1, message: null })),
      /** A neon tester on a post: it glows when the post is well above earth's potential. It takes a microampere. */
      neon: () => {
        const s = get(); const post = s.probe; if (!post) return say(note('no-probe', 'info', 'Choose a point first', 'Pick the point to test in the list under “Test a point”.'));
        const V = potential(s.sol, post); const glow = V > NEON_V; const where = label(post);
        return record({ kind: 'neon', post, where, V, glow },
          glow ? note('neon-glow', 'warn', 'The tester glows', `${where}: it stands at about ${V.toFixed(0)} V above earth — it is live. Do not touch it.`) : note('neon-dark', 'info', 'The tester stays dark', `${where}: about ${V.toFixed(V < 10 ? 1 : 0)} V above earth, not enough to light it.`));
      },
      /** A bare hand on a post, standing on the floor: the current that would go through the body (1.5 kΩ). The bench is solved again with a body joined from the post to earth. */
      touch: () => {
        const s = get(); const post = s.probe; if (!post) return say(note('no-probe', 'info', 'Choose a point first', 'Pick the point to touch in the list under “Test a point”.'));
        const sol = solveBench(DEFS, s.p, [...s.leads, { id: 'body', a: post, b: 'mains.N', r: R_BODY }], LEAD_R); const ac = sol.ac;
        const I = ac ? Math.hypot(ac.cur.leadbody ?? 0, ac.cim.leadbody ?? 0) : 0; const mA = I * 1000; const where = label(post);
        const verdict = mA < 0.5 ? 'You feel nothing.' : mA < 5 ? 'A tingle.' : mA < 10 ? 'A painful shock: you pull away.' : mA < 30 ? 'The muscles lock: you could not let go.' : 'This current can stop the heart.';
        return record({ kind: 'touch', post, where, V: potential(s.sol, post), mA },
          mA >= 5 ? note('shock', 'bad', 'You were shocked', `${where}: ${mA.toFixed(0)} mA would go through you. ${verdict}`) : note('touch-safe', 'info', 'Touched', `${where}: ${mA.toFixed(mA < 1 ? 2 : 1)} mA through you. ${verdict}`),
          mA >= 5 ? { key: 'shock', text: `A hand on ${where} would have had ${mA.toFixed(0)} mA through it.` } : null);
      },
      /** The electrician's report on what is wired now. */
      inspect: () => {
        const s = get(); const r = inspect(s);
        if (r.verdict === 'nothing') return say(note('nothing-built', 'info', 'Nothing to inspect', 'Wire something first.'));
        return set({ inspection: { verdict: r.verdict, findings: r.findings, Iw: r.Iw, In: r.In, leads: s.leads.map((l) => `${l.a}>${l.b}`).sort().join(' '), defect: s.p.ht.fault, on: s.p.ht.on }, acts: s.acts + 1, message: null });
      },
      renew,
      clearNotebook: () => { set((s) => ({ rows: [], zeroRows: [], tests: [], inspection: null, revealed: false, acts: s.acts + 1, message: null })); renew(); },
      reveal: () => {
        const s = get();
        if (!s.rows.length && !s.tests.length) return say(note('nothing-yet', 'info', 'Nothing to compare yet', 'Record some readings of V and I first.'));
        return set({ revealed: true, acts: s.acts + 1, message: null });
      },
      /** What the bench really is. The verifier and the results panel read it after `reveal`. */
      truth: () => { const s = get(); return { now: truthOf(s), mains: mainsTrue(s), zeroA: s.p.am.zero, gainA: s.p.am.gain, zeroV: s.p.vm.zero, gainV: s.p.vm.gain, casing: potential(s.sol, 'ht.m') }; },
    };
  },
});

export const useHousehold = BENCH.useStore;
export const machine = BENCH.machine;
