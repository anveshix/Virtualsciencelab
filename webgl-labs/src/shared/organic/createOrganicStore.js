/**
 * The store of an organic-tests lab: the shared tube bench, and on top of it what a chemist does with an unknown that is not a reagent — look at it, smell the tube,
 * dip a strip of litmus, shake a tube (which is what mixes two liquids that do not mix), empty one — and the answer. Each of them reads the tube's solved state and writes
 * its own line in the notebook.
 */
import { createTubeStore } from '../tubes/createTubeStore.js';
import { observe, emptyContent, shake as shakeContent, smellOf, describeTube } from './chemistry.js';
import { litmusColour } from '../qualitative/devices.js';
import { activeOf } from './createOrganicEngine.js';

const extra = () => ({ acts: 0, message: null, answers: {}, verdicts: {}, tries: 0, revealed: false, paper: null, nose: null, spots: [], paperAt: 'air' });

const litmusWord = (frac, kind) => (frac < 0.3 ? `${kind} litmus turns red` : frac > 0.7 ? `${kind} litmus stays blue` : `${kind} litmus turns purple`);

export function createOrganicStore(engine) {
  const { CFG, BOTTLES, CLASSES, compoundOfBottle, compoundIdOfBottle, appearanceOf, doneTo, analyse, advice, PARTS, check: gradeAnswer, answerText, rowOfSpot, makeSpot, dryStep, airOver, hasPaper } = engine;
  const S = createTubeStore(CFG);
  const get = () => S.getState();
  const set = (p) => S.setState(p);

  const note = (s, row) => {
    const log = [...s.log, { id: `${s.log.length}`, trial: s.log.length + 1, bottle: s.ctx.bottle, positive: null, faults: [], note: '', ...row }];
    return { log, analysis: analyse(log) };
  };

  function installBase() {
    const base = get();
    const wrap = (name) => { const orig = base[name]; set({ [name]: (...a) => { orig(...a); set((s) => ({ acts: s.acts + 1, message: null })); } }); };
    ['dose', 'select', 'setBath', 'fresh', 'setPlate'].forEach(wrap);
    /* The strip of filter paper dries with the clock: the air over it is the room, or the warm air over the water bath */
    const tick = base.tick;
    if (hasPaper) set({ tick: (dtRaw) => {
      tick(dtRaw);
      const s = get();
      if (!s.spots.some((x) => x.waterMg > 0)) return;
      const dt = Math.min(dtRaw, 1 / 20) * s.timeScale; const air = airOver(s.paperAt, Number(s.opts.plate));
      set({ spots: s.spots.map((x) => dryStep(x, dt, air)) });
    } });
    const reset = base.reset; const setCtx = base.setCtx;
    set({
      reset: () => { reset(); set(extra()); },
      setBottle: (n) => { setCtx({ bottle: Math.max(1, Math.min(BOTTLES, Math.round(Number(n)))) }); set((s) => ({ acts: s.acts + 1, message: null, paper: null, nose: null, revealed: s.revealed })); },
    });
  }

  const actions = {
    /** Pour the tube away and leave it dry. */
    tip: () => set((s) => {
      const id = s.active; const c = emptyContent();
      return { tubes: s.tubes.map((x) => (x.id === id ? { ...x, content: c, doses: {}, last: null, dry: true, obs: observe(c, x.tempC), obsT: x.tempC, doseAt: s.elapsed, gasAt: -1e6 } : x)), acts: s.acts + 1, message: { at: s.acts + 1, key: 'tipped', tone: 'info', title: `Tube ${id} emptied and dried`, detail: 'A clean, dry tube: for a test that must not begin in water.' } };
    }),

    look: () => set((s) => ({ ...note(s, { tube: '—', kind: 'appearance', test: 'Appearance of the unknown', observation: appearanceOf(compoundIdOfBottle(s.ctx.bottle)) }), acts: s.acts + 1, message: null })),

    /** Shake the active tube: two liquids that do not mix are mixed for a while. */
    shake: () => set((s) => {
      const t = activeOf(s);
      const c = shakeContent(t.content);
      const empty = !Object.values(t.doses).some((n) => n > 0);
      return {
        tubes: s.tubes.map((x) => (x.id === t.id ? { ...x, content: c, obs: observe(c, x.tempC, x.obs), obsT: x.tempC, gasAt: s.elapsed } : x)), acts: s.acts + 1,
        message: { at: s.acts + 1, key: 'shaken', tone: 'info', title: empty ? `Tube ${t.id} shaken (it is empty)` : `Tube ${t.id} shaken`, detail: t.obs.layer ? 'The two liquids are broken into droplets, so that they meet over a far larger surface; they settle again in a few seconds.' : 'A solution mixes of itself; shaking is for a tube with two layers.' },
      };
    }),

    /** Waft the air over the active tube towards the nose. */
    smell: () => set((s) => {
      const t = activeOf(s); const r = smellOf(t.content, t.tempC);
      return {
        ...note(s, { tube: t.id, kind: 'smell', test: `Smell, wafted, over tube ${t.id} (${doneTo(t)})`, observation: r.text }),
        nose: { tube: t.id, text: r.text, hazard: r.hazard, at: s.elapsed }, acts: s.acts + 1,
        message: { at: s.acts + 1, key: r.hazard ? 'smell-hazard' : 'smell', tone: r.hazard ? 'bad' : 'info', title: r.text[0].toUpperCase() + r.text.slice(1), detail: r.hazard ? 'Never sniff a reagent or its vapour directly: waft it towards you with a hand, and keep your face back.' : 'Wafted, not sniffed: the safe way to smell anything.' },
      };
    }),

    /** A strip of litmus dipped in the liquid of the active tube. */
    dipLitmus: (kind = 'blue') => set((s) => {
      const t = activeOf(s); const o = t.obs; const wet = o.volumeMl > 0.01;
      const lit = litmusColour(o.pH);
      const text = !wet ? `${kind} litmus: no water in the tube for the paper to read` : `${litmusWord(lit.frac, kind)} (pH about ${o.pH.toFixed(1)})`;
      const acid = wet && o.pH < 4.5;
      return {
        ...note(s, { tube: t.id, kind: 'litmus', test: `${kind[0].toUpperCase()}${kind.slice(1)} litmus dipped in tube ${t.id} (${doneTo(t)})`, observation: text, positive: wet ? acid : null, faults: wet ? [] : ['the tube has no water for the paper'], note: wet ? (acid ? 'positive: strongly acid' : 'negative') : 'inconclusive: the tube has no water for the paper' }),
        paper: { kind, tube: t.id, at: s.elapsed, hex: wet ? lit.hex : (kind === 'blue' ? '#4558c8' : '#dc3850'), text }, acts: s.acts + 1,
        message: { at: s.acts + 1, key: 'litmus', tone: acid ? 'ok' : 'info', title: text[0].toUpperCase() + text.slice(1), detail: acid ? 'The liquid is acidic enough to turn litmus red (below about pH 4.5). Several weak acids and phenols are not.' : 'A neutral, weakly acidic or non-aqueous sample leaves litmus alone or turns it faintly purple.' },
      };
    }),

    setAnswer: (v) => set((s) => ({ answers: { ...s.answers, [s.ctx.bottle]: v }, acts: s.acts + 1, message: null })),

    /** The grease-spot test: a drop of the unknown on the paper, and a look at the paper against the light. */
    blot: () => set((s) => {
      const spot = makeSpot(compoundOfBottle(s.ctx.bottle), s.ctx.bottle, s.elapsed);
      return { spots: [...s.spots, spot].slice(-3), acts: s.acts + 1, message: { at: s.acts + 1, key: 'blotted', tone: 'info', title: 'A drop of the unknown on the filter paper', detail: 'Water makes paper translucent while it is there; it dries away. Warm the paper over the water bath to hurry it, and look when it is dry.' } };
    }),
    setPaperAt: (v) => set((s) => ({ paperAt: v === 'hot' ? 'hot' : 'air', acts: s.acts + 1, message: null })),
    readSpot: () => set((s) => {
      const spot = [...s.spots].reverse().find((x) => x.bottle === s.ctx.bottle);
      if (!spot) return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'no-spot', tone: 'warn', title: 'No drop on the paper', detail: 'Put a drop of the unknown on the filter paper first.' } };
      const row = rowOfSpot(spot, s.elapsed);
      return { ...note(s, row), acts: s.acts + 1, message: { at: s.acts + 1, key: 'spot-read', tone: row.faults.length ? 'warn' : 'info', title: 'The paper against the light', detail: row.note } };
    }),

    /** The conclusion for this bottle. */
    check: () => set((s) => {
      const b = s.ctx.bottle; const answer = s.answers[b];
      const g = gradeAnswer(b, answer);
      if (!g.complete) return { acts: s.acts + 1, message: { at: s.acts + 1, key: 'answer-incomplete', tone: 'warn', title: PARTS ? 'Answer for every constituent' : 'Choose a functional group', detail: PARTS ? 'Say present or absent for each constituent, then check.' : 'Choose the group you think is in this bottle, then check.' } };
      const ok = g.ok;
      const result = { ok, answer };
      const row = note(s, { tube: '—', kind: 'conclusion', test: 'Conclusion', observation: `Bottle ${b}: ${g.text} — ${ok ? 'correct' : 'not correct'}` });
      const lines = advice({ log: s.log, bottle: b, answer, result });
      return {
        ...row, verdicts: { ...s.verdicts, [b]: result }, tries: s.tries + 1, acts: s.acts + 1,
        message: { at: s.acts + 1, key: ok ? 'right' : 'wrong', tone: ok ? 'ok' : 'warn', title: ok ? `Bottle ${b}: ${g.text} is right` : `Bottle ${b} is not as you say: ${g.text}`, detail: [ok ? '' : 'Go back to your notebook: which observation have you not yet explained?', ...lines].filter(Boolean).join(' ') },
      };
    }),

    /** After an attempt: what each standard test shows for the compound on the bench, from the same solver. */
    reveal: () => set((s) => (s.tries > 0 ? { revealed: true, acts: s.acts + 1 } : { acts: s.acts + 1, message: { at: s.acts + 1, key: 'reveal-early', tone: 'warn', title: 'Try an answer first', detail: 'The model tests are shown after an attempt.' } })),
  };

  /* A yes or no for each constituent, one setter apiece (a control calls its setter with the value only) */
  for (const p of PARTS ?? []) actions[`setAns_${p.id}`] = (v) => set((s) => ({ answers: { ...s.answers, [s.ctx.bottle]: { ...(s.answers[s.ctx.bottle] ?? {}), [p.id]: v } }, acts: s.acts + 1, message: null }));
  void CLASSES; void answerText;

  installBase();
  set({ ...extra(), ...actions });
  void describeTube;
  return S;
}
