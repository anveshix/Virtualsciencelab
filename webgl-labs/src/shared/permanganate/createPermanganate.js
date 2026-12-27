/**
 * createPermanganate — the bench every KMnO₄ practical stands on: a burette of dark purple permanganate over a
 * conical flask of a reductant, an acid, a hot plate with a stirrer, a thermometer, a notebook.
 *
 * The lab says WHAT is titrated (which reductant, which standard, how strong the permanganate REALLY is); the
 * chemistry, kinetics and heat are shared/permanganate/permanganate.js. What the student does here:
 *
 *   choose and pipette the standard, choose the acid and how much, warm the flask (or not), clear the air from the
 *   tip, NOTE THE INITIAL READING FROM THE METER, run the titrant in, judge the end point by the colour, NOTE THE FINAL
 *   READING, repeat to concordant titres, and calculate.
 *
 * Nothing is shown that a bench would not show. The burette reading is READ — from the upper rim of a dark meniscus,
 * which no student can see the bottom of — and typed in; the true values come back only after `reveal`. What went wrong
 * (too cold, too hot, too little acid, the wrong acid, overshot, stopped early, air in the tip, a misread burette) is
 * written beside the row it spoiled.
 */
import { create } from 'zustand';
import { mulberry32 } from '../numerics.js';
import * as P from './permanganate.js';

export const { DROP_ML, BURETTE_ML, FLASK_PATH_CM, HOLD_S, VISIBLE_DE, MAX_MEQ } = P;

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const f2 = (x) => x.toFixed(2);

export function createPermanganate(cfg) {
  const red = P.REDUCTANTS[cfg.reductant];
  const trueC = cfg.titrant.trueM;                           // mol/L, what the bottle really holds
  const SEED = cfg.seed ?? 20270105;

  /* ── The burette ──────────────────────────────────────────────────────── */
  const volume = (s) => s.analyteMl + s.acidMl + s.liquid;
  const reading = (s) => s.r0 + s.delivered;                  // the true level, mL on the scale
  const remaining = (s) => Math.max(0, P.BURETTE_ML - reading(s));
  const locked = (s) => s.liquid > 0;
  const agitation = (s) => (s.stirrer === 'on' ? 'stir' : s.elapsed < s.swirlUntil ? 'swirl' : 'none');
  const fillRng = (fills, salt = 0) => mulberry32(SEED + 31 * fills + salt);
  const initialReading = (fills) => 0.05 * (1 + Math.floor(fillRng(fills)() * 16));
  const bubbleFor = (fills) => { const r = fillRng(fills, 100); const x = r(); return fills === 0 || x < 0.4 ? 0.08 + 0.1 * r() : 0; };
  /** A 20 mL pipette delivers 20 mL to within ±0.03: no two flasks hold quite the same amount. A burette drop is 0.05 mL to within 10 %. */
  const pipetteErr = (flaskNo) => (fillRng(flaskNo, 500)() - 0.5) * 0.06;
  const dropVol = (n) => P.DROP_ML * (1 + 0.2 * (fillRng(n, 900)() - 0.5));
  const chemFor = (s) => P.startFlask({ ...setupOf(s), analyteMl: s.analyteMl + pipetteErr(s.flaskNo) });
  const veqIdeal = (s) => s.chem.redE0 / (5 * trueC);   // mL of permanganate that exactly takes the flask's reductant, in perfect acid

  const setupOf = (s) => ({ reductant: cfg.reductant, standardN: s.standardN, analyteMl: s.analyteMl, acid: s.acid, acidMl: s.acidMl });
  const maxStandard = (s) => Math.min(cfg.standard.max, Math.floor((100 * MAX_MEQ) / s.analyteMl) / 100);
  const maxAnalyte = (s) => Math.min(cfg.analyteMl.max, Math.floor(MAX_MEQ / s.standardN));

  /* ── What the flask looks like ───────────────────────────────────────── */
  function computeWorld(s) {
    const V = volume(s);
    const colour = P.flaskColour(s.chem, V, cfg.reductant);
    const plume = s.unmixed > 1e-3 ? P.plumeColour(s.chem, V, s.unmixed, cfg.reductant) : null;
    return { V, colour, dE: colour.dE, plume, brown: s.chem.mno2 / V };
  }

  /* ── The notebook ─────────────────────────────────────────────────────── */
  /** What went wrong in this titration, in the words a teacher would write beside the number. */
  function flagsFor(s, used) {
    const c = s.chem; const a = P.ACIDS[s.acid]; const flags = [];
    const unreacted = c.redE / c.redE0;
    const excessMl = (c.pmB + c.pmC) / trueC;
    if (s.liquid < 0.2) flags.push('almost no permanganate added');
    else if (unreacted > 0.03) flags.push(`stopped ${(100 * unreacted).toFixed(0)} % short — the reductant was not all used, so the colour was only slow to fade`);
    else if (excessMl > 0.12) flags.push(`overshot by ${excessMl.toFixed(2)} mL`);
    if (c.mno2 / P.flaskVolume({ analyteMl: s.analyteMl, acidMl: s.acidMl, liquid: s.liquid }) > 2e-4) flags.push('brown MnO₂ — too little acid, so each MnO₄⁻ took 3 electrons, not 5');
    if (c.clE > 0.01 * c.redE0) flags.push('chloride was oxidised too — titre too large');
    if (a.oxidises && c.lostE > 0.01 * c.redE0) flags.push(`nitric acid oxidised ${(100 * c.lostE / c.redE0).toFixed(1)} % of the reductant — titre too small`);
    if (red.decomp && s.tMax > 75 && c.lostE > 0.01 * c.redE0) flags.push(`the flask reached ${s.tMax.toFixed(0)} °C — ${(100 * c.lostE / c.redE0).toFixed(1)} % of the oxalic acid decomposed`);
    if (red.needsHeat && s.tFirst < 55) flags.push(`started at ${s.tFirst.toFixed(0)} °C — oxalate reacts slowly when cold`);
    if (!red.needsHeat && s.tMax > 50) flags.push('warmed — Fe²⁺ is oxidised by air when hot');
    if (s.unmixed > 0.02) flags.push('titrant not yet swirled in');
    if (s.airTaken > 0.02) flags.push(`air in the tip: ${f2(s.airTaken)} mL of the reading was air`);
    const readErr = used - (s.delivered - s.dInit);
    if (Math.abs(readErr) > 0.07) flags.push(`the burette readings are ${readErr > 0 ? 'too far apart' : 'too close together'} by ${f2(Math.abs(readErr))} mL${s.staleInit ? ' — the initial reading was taken before the tip was cleared' : ''}`);
    return flags;
  }

  function analyse(log, revealed) {
    const rows = log.filter((r) => r.kind === 'trial');
    const idx = P.concordant(rows);
    const good = idx.length >= 2 ? idx.map((i) => rows[i]) : [];
    const out = { rows: rows.length, good: good.length, meanTitre: null, N: null, M: null, spread: null, titres: good.map((r) => r.used), revealed, actual: null };
    if (good.length) {
      out.meanTitre = mean(good.map((r) => r.used));
      out.N = mean(good.map((r) => P.normalityFromTitre(r)));
      out.M = out.N / 5;
      out.spread = Math.max(...good.map((r) => r.used)) - Math.min(...good.map((r) => r.used));
    }
    if (revealed) out.actual = { N: 5 * trueC, M: trueC, errPct: out.N === null ? null : 100 * (out.N / (5 * trueC) - 1) };
    const pts = rows.map((r) => [r.trial, r.used]);
    out.series = [{ name: 'titre', points: pts }, ...(out.meanTitre === null ? [] : [{ name: 'mean of the concordant', points: [], line: [[0.5, out.meanTitre], [rows.length + 0.5, out.meanTitre]] }])];
    return out;
  }

  /* ── Status ──────────────────────────────────────────────────────────── */
  function statusOf(s) {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone, title: s.message.title, detail: s.message.detail };
    if (s.stopcock === 'open') return { key: 'flowing', tone: 'warn', title: 'Titrant is running', detail: `${s.flow.toFixed(2)} mL/s from the open stopcock. Close it before the colour changes — a stream cannot be stopped in the middle of a drop.` };
    if (remaining(s) <= 0) return { key: 'empty', tone: 'bad', title: 'The burette is empty', detail: 'It is at the 50 mL mark. This titration is spoiled: start a fresh flask, and refill the burette first.' };
    if (s.unmixed > 0.02 && agitation(s) === 'none') return { key: 'swirl', tone: 'info', title: 'Swirl the flask', detail: 'The permanganate that has fallen has not mixed in: the cloud under the tip is a different solution from the one in the rest of the flask.' };
    if (s.liquid === 0) return { key: 'ready', tone: 'info', title: 'Ready to titrate', detail: cfg.readyText };
    if (s.world.brown > 3e-4) return { key: 'brown', tone: 'bad', title: 'A brown cloud is forming', detail: 'That is MnO₂, not Mn²⁺: the flask is not acid enough for permanganate to take all five electrons. A pink end point cannot be seen through it.' };
    if (red.decomp && s.tempC > 75) return { key: 'hot', tone: 'warn', title: `The flask is at ${s.tempC.toFixed(0)} °C`, detail: 'Oxalic acid decomposes when it is this hot: take it off the plate. 60–70 °C is what the reaction needs.' };
    const hold = s.pinkSince === null ? 0 : s.elapsed - s.pinkSince;
    if (s.world.dE >= 45) return { key: 'deep', tone: 'warn', title: 'A deep magenta', detail: 'That is a good deal more permanganate than one drop: the end point has been passed.' };
    if (s.world.dE >= P.VISIBLE_DE && hold >= P.HOLD_S) return { key: 'held', tone: 'ok', title: `The pink has held for ${Math.floor(hold)} s`, detail: 'A pale pink that lasts half a minute is the end-point test. If it came early, or faded very slowly, ask whether the flask was reacting at all.' };
    if (s.world.dE >= P.VISIBLE_DE) return { key: 'fading', tone: 'info', title: 'The pink is there', detail: 'Wait: does it fade? Swirl, and give it time before the next drop.' };
    return { key: 'titrating', tone: 'ok', title: `Titrating: ${f2(s.liquid)} mL run in`, detail: cfg.titratingText };
  }

  /* ── The store ───────────────────────────────────────────────────────── */
  const SETUP = () => ({ standardN: cfg.standard.default, analyteMl: cfg.analyteMl.default, acid: cfg.defaultAcid ?? 'h2so4', acidMl: 20, heater: 'off', stirrer: 'off', flow: 0.2, timeScale: 1, eye: 'level' });
  const BENCH = () => ({
    r0: initialReading(0), fills: 0, delivered: 0, bubble: bubbleFor(0), airTaken: 0, d0: 0, dInit: 0, staleInit: false, nDrops: 0, stopcock: 'closed', swirlUntil: 0, elapsed: 0,
    tempC: P.AMBIENT_C, tMax: P.AMBIENT_C, tFirst: P.AMBIENT_C, liquid: 0, unmixed: 0, lastAdd: 0, pinkSince: null,
    entry: 0, initialEntry: null, flaskNo: 1, message: null, acts: 0, revealed: false,
  });
  const INITIAL = { ...SETUP(), ...BENCH(), log: [] };
  INITIAL.chem = chemFor(INITIAL);
  INITIAL.world = computeWorld(INITIAL);
  INITIAL.analysis = analyse([], false);

  const refresh = (s, patch) => { const next = { ...s, ...patch }; return { ...next, world: computeWorld(next) }; };
  const say = (s, key, tone, title, detail) => ({ acts: s.acts + 1, message: { key, tone, title, detail, at: s.acts + 1 } });
  const quiet = (s) => ({ acts: s.acts + 1, message: null });

  /** Run `dv` mL of burette reading into the flask: air in the tip goes first and is not liquid. */
  function deliver(s, dv) {
    const got = Math.min(dv, remaining(s));
    if (got <= 0) return s.stopcock === 'open' ? { ...s, stopcock: 'closed' } : s;
    const air = Math.min(s.bubble, got); const liq = got - air;
    const V = volume(s);
    const first = s.liquid === 0 && liq > 0;
    const chem = { ...s.chem, pmC: s.chem.pmC + liq * trueC };
    return refresh(s, {
      delivered: s.delivered + got, bubble: s.bubble - air, airTaken: s.airTaken + air, liquid: s.liquid + liq, unmixed: s.unmixed + liq,
      chem, tempC: liq > 0 ? P.mixTemp(s.tempC, V, liq) : s.tempC, lastAdd: liq > 0 ? s.elapsed : s.lastAdd, tFirst: first ? s.tempC : s.tFirst,
      stopcock: got >= remaining(s) - 1e-12 ? 'closed' : s.stopcock,
    });
  }

  const useStore = create((set, get) => ({
    ...INITIAL,

    tick: (dtRaw) => {
      const s0 = get();
      const raw = Math.min(dtRaw, 1 / 20);
      const dt = raw * s0.timeScale;
      const s = s0.stopcock === 'open' ? deliver(s0, s0.flow * raw) : s0;
      const V = volume(s); const agit = agitation(s);
      const tempC = P.stepTemp(s.tempC, dt, { on: s.heater === 'on', V });
      const chem = P.advance(s.chem, { reductant: cfg.reductant, acid: s.acid, tempC, V, agit }, dt);
      const relaxed = s.unmixed * Math.exp(-dt / P.MIX_TAU[agit]);
      const next = { ...s, elapsed: s.elapsed + dt, tempC, tMax: Math.max(s.tMax, tempC), chem, unmixed: relaxed < 1e-5 ? 0 : relaxed };
      const world = computeWorld(next);
      set({ ...next, world, pinkSince: world.dE >= P.VISIBLE_DE ? (s.pinkSince ?? next.elapsed) : null });
    },

    /* The setup: fixed once the first drop of titrant is in the flask. */
    setStandardN: (v) => set((s) => {
      if (locked(s)) return s;
      const standardN = Math.max(cfg.standard.min, Math.min(maxStandard(s), Math.round(v * 100) / 100));
      return refresh({ ...s, ...quiet(s) }, { standardN, chem: chemFor({ ...s, standardN }) });
    }),
    setAnalyteMl: (v) => set((s) => {
      if (locked(s)) return s;
      const analyteMl = Math.max(cfg.analyteMl.min, Math.min(cfg.analyteMl.max, Math.round(v)));
      const standardN = Math.min(s.standardN, Math.floor((100 * MAX_MEQ) / analyteMl) / 100);
      return refresh({ ...s, ...quiet(s) }, { analyteMl, standardN, chem: chemFor({ ...s, analyteMl, standardN }) });
    }),
    setAcid: (acid) => set((s) => (locked(s) || !P.ACIDS[acid] ? s : refresh({ ...s, ...quiet(s) }, { acid, chem: chemFor({ ...s, acid }) }))),
    setAcidMl: (v) => set((s) => { if (locked(s)) return s; const acidMl = Math.max(0, Math.min(30, Math.round(v))); return refresh({ ...s, ...quiet(s) }, { acidMl, chem: chemFor({ ...s, acidMl }) }); }),
    setHeater: (heater) => set((s) => ({ ...s, ...quiet(s), heater })),
    setStirrer: (stirrer) => set((s) => ({ ...s, ...quiet(s), stirrer })),
    setFlow: (flow) => set({ flow: Math.max(0.05, Math.min(1.5, flow)) }),
    setTimeScaleStr: (v) => set({ timeScale: Number(v) }),
    setTimeScale: (timeScale) => set({ timeScale }),
    setEye: (eye) => set((s) => (P.PARALLAX_ML[eye] === undefined ? s : { ...s, ...quiet(s), eye })),
    setEntry: (v) => set((s) => ({ ...s, ...quiet(s), entry: Math.max(0, Math.min(50, Math.round(v * 20) / 20)) })),
    nudgeEntry: (dv) => set((s) => ({ ...s, ...quiet(s), entry: Math.max(0, Math.min(50, Math.round((s.entry + dv) * 20) / 20)) })),

    /* The hands. */
    toggleStopcock: () => set((s) => (s.stopcock === 'open' ? { ...s, ...quiet(s), stopcock: 'closed' } : remaining(s) > 0 ? { ...s, ...quiet(s), stopcock: 'open' } : s)),
    addDrop: () => set((s) => deliver({ ...s, ...quiet(s), nDrops: s.nDrops + 1 }, dropVol(s.nDrops))),
    addMl: (v) => set((s) => deliver({ ...s, ...quiet(s) }, v)),
    swirl: () => set((s) => ({ ...s, ...quiet(s), swirlUntil: s.elapsed + 3 })),
    clearTip: () => set((s) => {
      if (s.stopcock === 'open' || remaining(s) < 1) return s;
      return refresh({ ...s, ...say(s, 'tip', 'ok', s.bubble > 0 ? 'The tip is full of permanganate' : 'A little run to waste', 'The burette level has moved: read the initial reading now, not before.') }, { delivered: s.delivered + P.FLUSH_ML, bubble: 0, staleInit: s.initialEntry !== null });
    }),
    refill: () => set((s) => {
      if (locked(s)) return { ...s, ...say(s, 'refill-no', 'warn', 'Not in the middle of a titration', 'Finish this flask, or start a fresh one: a refill in the middle would break the reading.') };
      return refresh({ ...s, ...quiet(s) }, { fills: s.fills + 1, r0: initialReading(s.fills + 1), delivered: 0, d0: 0, bubble: bubbleFor(s.fills + 1), airTaken: 0, initialEntry: null, staleInit: false, stopcock: 'closed' });
    }),
    freshFlask: () => set((s) => {
      const next = { ...s, ...quiet(s), flaskNo: s.flaskNo + 1, liquid: 0, unmixed: 0, swirlUntil: 0, stopcock: 'closed', tempC: P.AMBIENT_C, tMax: P.AMBIENT_C, tFirst: P.AMBIENT_C, airTaken: 0, d0: s.delivered, initialEntry: null, staleInit: false, lastAdd: s.elapsed, pinkSince: null };
      return refresh(next, { chem: chemFor(next) });
    }),

    /* The notebook. */
    noteInitial: () => set((s) => (locked(s)
      ? { ...s, ...say(s, 'init-late', 'warn', 'The titration has begun', 'The initial reading is the one before the first drop. Start a fresh flask and read it again.') }
      : { ...s, ...say(s, 'init-ok', 'ok', `Initial reading ${f2(s.entry)} mL noted`, 'Now run the permanganate in.'), initialEntry: s.entry, dInit: s.delivered, staleInit: false })),
    noteFinal: () => set((s) => {
      if (s.initialEntry === null) return { ...s, ...say(s, 'need-initial', 'warn', 'No initial reading', 'Read the burette and note the initial reading before the first drop.') };
      if (s.liquid <= 0) return { ...s, ...say(s, 'need-drops', 'warn', 'Nothing has been run in', 'Titrate to the end point first.') };
      const used = Math.round((s.entry - s.initialEntry) * 100) / 100;
      const hold = s.pinkSince === null ? 0 : s.elapsed - s.pinkSince;
      const flags = flagsFor(s, used);
      if (s.world.dE >= P.VISIBLE_DE && hold < P.HOLD_S) flags.push(`final reading taken after the pink had held only ${Math.floor(hold)} s`);
      const row = {
        id: `${s.log.length}-t`, kind: 'trial', flask: s.flaskNo, trial: s.log.filter((r) => r.kind === 'trial').length + 1,
        initial: s.initialEntry, final: s.entry, used, standardN: s.standardN, analyteMl: s.analyteMl, acid: s.acid, acidMl: s.acidMl,
        colour: P.tingeName(s.world.dE), conditions: `${P.ACIDS[s.acid].short}${s.acid === 'none' ? '' : ` ${s.acidMl} mL`}, ${s.tFirst.toFixed(0)} °C at the start`,
        note: flags.join('; '), liquid: s.liquid,
      };
      const log = [...s.log, row];
      return { ...s, ...say(s, 'noted', 'ok', `Titre ${f2(used)} mL recorded`, 'Start a fresh flask for the next titration.'), log, analysis: analyse(log, false), revealed: false, initialEntry: null };
    }),
    reveal: () => set((s) => {
      const a = analyse(s.log, false);
      if (a.rows < 3 || a.good < 2) return { ...s, ...say(s, 'need-rows', 'warn', 'Not enough titres yet', 'Record at least three titrations, two of them concordant (within 0.2 mL), before the bottle is opened.') };
      return { ...s, ...quiet(s), revealed: true, analysis: analyse(s.log, true) };
    }),
    clearRows: () => set((s) => ({ ...s, ...quiet(s), log: [], revealed: false, analysis: analyse([], false) })),
    reset: () => set((s) => {
      const base = { ...SETUP(), ...BENCH(), log: s.log, timeScale: s.timeScale, flaskNo: s.flaskNo + 1, analysis: analyse(s.log, false) };
      return refresh(base, { chem: chemFor(base) });
    }),
  }));

  return {
    useStore,
    engine: {
      cfg, red, trueC, volume, reading, remaining, locked, agitation, veqIdeal, statusOf, flagsFor, analyse, maxStandard, maxAnalyte, computeWorld,
      rimReading: (s) => P.rimReading(reading(s), s.eye),
    },
  };
}
