/**
 * useMohr — the bench store for XII-CHE-F01. The chemistry is mohr.js, the heat is shared/prep/thermal.js, the weighing is shared/balance;
 * what lives here is what the student DOES and what the bench shows of it.
 *
 *   weigh the two salts (boat on the pan, tare, spatula, note the mass and tip it in), measure the water, count the drops of acid,
 *   put the dish on the boiling bath, dip the glass rod to find the crystallisation point, take the dish off, let it cool (or plunge it in ice),
 *   filter it, wash it, dry it, weigh the crystals, and calculate the yield from the masses written down.
 *
 * Where the dish IS is a machine (shared/machine): weighing → onBath ⇄ standing → cake. An action that does not belong to the stage you are in is
 * refused with an explanation, never half done; `window.__vlab.snapshot()` says which events it would accept now.
 *
 * Nothing is shown that a bench would not show. There is no concentration, no supersaturation, no purity: there is the level in the dish, the thermometer,
 * the rod, the colour, the crystals on the paper, and the balance. What the masses and the dish REALLY were comes back only after `reveal`.
 */
import { create } from 'zustand';
import { createMachine } from '../../../../../shared/machine/machine.js';
import { BALANCES, newBalance, stepBalance, readout, tare as tareBalance } from '../../../../../shared/balance/balance.js';
import { freshObjects, panItems, addSample, spatulaPortion, sampleOf } from '../../../../../shared/balance/objects.js';
import { equilibriumCrystals } from '../../../../../shared/prep/crystalliser.js';
import { stepBath, ROOM_C } from '../../../../../shared/prep/thermal.js';
import * as M from './mohr.js';

const CATALOGUE = {
  boat: { label: 'weighing boat', parts: [{ id: 'boat', label: 'weighing boat', m: 1.62, rho: 1.2 }] },
  glass: { label: 'watch glass', parts: [{ id: 'glass', label: 'watch glass', m: 21.4, rho: 2.5 }] },
};
export const REAGENTS = {
  fe7: { id: 'fe7', label: 'FeSO₄·7H₂O', name: 'ferrous sulphate', M: M.MM.fe7, rho: 1.9, target: 7, key: 'fe' },
  as: { id: 'as', label: '(NH₄)₂SO₄', name: 'ammonium sulphate', M: M.MM.as, rho: 1.77, target: 3.5, key: 'as' },
};
export const WASHES = {
  ethanol: { id: 'ethanol', label: 'Ethanol', hint: 'Mohr’s salt is almost insoluble in it, and it dries off in minutes' },
  icewater: { id: 'icewater', label: 'Ice-cold water', hint: 'Dissolves some of the crystals as it goes' },
  water: { id: 'water', label: 'Water at room temperature', hint: 'Dissolves a good deal of the product' },
};
export const COOLINGS = {
  bench: { id: 'bench', label: 'On the bench', hint: 'About forty minutes to come to room temperature' },
  slow: { id: 'slow', label: 'Covered, left to stand', hint: 'Hours: few nuclei and large crystals' },
  ice: { id: 'ice', label: 'Plunged into ice', hint: 'Minutes, to about 1 °C: a shower of tiny crystals' },
};
export const LOOKS = {
  none: 'the drop stayed clear for a minute',
  faint: 'a faint film of crystals after about half a minute',
  crystals: 'crystals on the rod within seconds',
};
const LOOK_RANK = { none: 0, faint: 1, crystals: 2 };
export const SPOON = { min: 0.05, max: 1.0 };
export const CLOCKS = { 1: '×1', 10: '×10', 60: '×60' };

const MACHINE = (canPlace) => ({
  id: 'mohr',
  initial: 'weighing',
  on: { RESET: 'weighing' },
  states: {
    weighing: { on: { PLACE: { target: 'onBath', guard: (ctx, p) => canPlace(p) } } },
    onBath: { on: { LIFT: 'standing' } },
    standing: { on: { PLACE: 'onBath', FILTER: { target: 'cake', guard: (ctx, p) => Boolean(p?.crystals) } } },
    cake: { on: {} },
  },
});

const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);
const pct = (x) => `${(100 * x).toFixed(0)} %`;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

export function createMohr({ seed = 20270301, register = true } = {}) {
  const machine = createMachine(MACHINE((p) => Boolean(p && p.fe > 0 && p.as > 0)), { register, warn: () => {} });

  /* ── Derived ─────────────────────────────────────────────────────────── */
  const crystalsG = (s) => (s.dish ? s.dish.nC * M.MM.mohr : 0);
  const display = (s) => readout(s.bal);
  const onPan = (s, id) => s.pan.includes(id);
  const boatSample = (s) => s.objects.boat.parts.find((p) => p.id === 'sample') ?? null;
  const reagentOfBoat = (s) => { const p = boatSample(s); return p && p.m > 0 ? p.reagent : null; };
  const canPlace = (s) => s.loaded.fe > 0 && s.loaded.as > 0;
  const heated = (s) => Boolean(s.dish) && s.stage === 'onBath';
  const liquorMl = (s) => (s.dish ? M.view(s.dish).liquidMl : 0);
  const daysIn = (s) => s.elapsed / 86400;

  const SETUP = () => ({ spoon: 0.4, reagent: 'fe7', water: 20, acidDrops: 5, plate: 'off', cooling: 'bench', washKind: 'ethanol', washMl: 5 });
  const BENCH = () => ({
    stage: 'weighing', elapsed: 0, bathC: ROOM_C, bal: { ...newBalance('top2', { seed, onFor: 4000 }), calErr: 1.5e-5, tilt: 0.04 },
    objects: freshObjects(CATALOGUE), pan: [], adds: 0, loaded: { fe: 0, as: 0 }, dish: null, cake: null, onGlass: false,
    rod: null, rods: 0, rodBest: 'none', lifted: null, filtered: null, washes: [], ovenMin: 0, pressed: 0, hotFiltered: 0, addedWater: 0, scratched: false,
    message: null, acts: 0, revealed: false, truth: null,
  });

  /* ── What the bench shows ────────────────────────────────────────────── */
  function cakeView(cake) {
    const ct = M.contents(cake);
    return { hex: M.crystalHex(cake), sizeMm: cake.sizeMm, words: M.crystalWords(cake), grams: ct.total, wetFrac: ct.wet / Math.max(ct.total, 1e-6) };
  }
  function computeWorld(s) {
    const v = s.dish ? M.view(s.dish) : null;
    const cake = s.cake;
    return {
      view: v,
      cake: cake ? cakeView(cake) : null,
      liquorMl: v ? v.liquidMl : 0,
      boiling: s.bathC > 98.5 && s.plate === 'on',
    };
  }
  const finish = (s) => ({ ...s, world: computeWorld(s) });

  const say = (s, key, tone, title, detail) => ({ acts: s.acts + 1, message: { key, tone, title, detail, at: s.acts + 1 } });
  const quiet = (s) => ({ acts: s.acts + 1, message: null });
  const refuse = (s, key, title, detail) => finish({ ...s, ...say(s, key, 'warn', title, detail) });

  /** The water level estimated by eye against the marks on the dish: a whole mL, because nobody reads a dish better. */
  const levelMl = (s) => Math.round(liquorMl(s));

  /* ── Time ────────────────────────────────────────────────────────────── */
  function stepBench(s, dt, { balance = true } = {}) {
    const bathC = stepBath(s.bathC, s.plate === 'on', dt);
    let { dish, cake } = s;
    if (dish && s.stage !== 'cake') dish = M.advance(dish, { bathC, onBath: s.stage === 'onBath', cooling: s.cooling, roomC: ROOM_C }, dt);
    if (cake) cake = M.dryCake(cake, 'air', dt / 60);
    let objects = s.objects;
    if (s.onGlass && cake) {
      const g = objects.glass;
      const total = M.contents(cake).total;
      objects = { ...objects, glass: { ...g, parts: [g.parts[0], { id: 'sample', label: 'crystals', m: total, rho: 1.9, gain: 0 }] } };
    }
    const bal = balance ? stepBalance(s.bal, panItems(objects, s.pan), Math.min(dt, 0.5)) : s.bal;
    return { ...s, bathC, dish, cake, objects, bal, elapsed: s.elapsed + dt };
  }

  /** What went wrong in this preparation, in the words a teacher would write beside the number. Needs the truth, which is why it is only written into the notebook. */
  function flagsFor(s) {
    const flags = []; const f = s.filtered; const d = f?.dish; const c = s.cake;
    if (!d || !c) return flags;
    const feTrue = s.loaded.fe; const asTrue = s.loaded.as;
    const nFe = feTrue / M.MM.fe7; const nAS = asTrue / M.MM.as;
    const ratio = nAS / nFe;
    if (ratio < 0.88) flags.push(`not equimolar: ${f1(100 * (1 - ratio))} % short of (NH₄)₂SO₄ — FeSO₄ is left over, and it oxidises`);
    else if (ratio > 1.12) flags.push(`not equimolar: ${f1(100 * (ratio - 1))} % too much (NH₄)₂SO₄ — it lowers the solubility and raises the yield, but is it the right ratio?`);
    const loggedBoat = s.log.filter((r) => r.kind === 'reagent' && r.bench === s.benchNo && r.tareG === 0);
    if (loggedBoat.length) flags.push('the weighing boat was not tared — its mass was counted as reagent');
    if (s.acidDrops < 1) flags.push(`no acid — ${f1(100 * d.ox / d.nFe0)} % of the Fe²⁺ was oxidised to Fe³⁺ (yellow-brown, hydrolysed): the iron was lost from the product`);
    else if (d.ox / d.nFe0 > 0.02) flags.push(`${f1(100 * d.ox / d.nFe0)} % of the Fe²⁺ was oxidised to Fe³⁺`);
    if (f.rodAtLift === 'none') flags.push('lifted off the bath before the crystallisation point: the rod test was still negative, so much of the salt stayed dissolved');
    else if (f.crystalsHotS > 60) flags.push(`crystals were already forming in the hot dish for ${Math.round(f.crystalsHotS / 60)} min — it was evaporated too far: they come out fine, and dehydrate on the dish`);
    if (f.dehHot > 0.03) flags.push(`${pct(f.dehHot)} of the crystals' water was driven off by heating a dish that had run dry`);
    if (f.hotFiltered > 0 && f.turbid < 0.02) flags.push('filtered hot although the solution was clear: some liquor stayed in the folds of the paper');
    if (f.leftG > 0.4) flags.push(`filtered while the dish was still ${f1(f.tC)} °C: about ${f1(f.leftG)} g more would have come out if it had been left`);
    if (c.sizeMm < 0.25) flags.push(`very fine crystals (${f2(c.sizeMm)} mm): cooled too fast or evaporated too far — they hold mother liquor and are hard to wash`);
    for (const w of s.washes) {
      if (w.kind === 'water') flags.push(`washed with ${w.ml} mL of water at room temperature — it dissolved ${f2(w.lossG)} g of the product`);
      else if (w.kind === 'icewater' && w.lossG > 0.15) flags.push(`${w.ml} mL of ice-cold water dissolved ${f2(w.lossG)} g of the product: use a few mL, or ethanol`);
    }
    if (!s.washes.length && f.mother.liquorG > 0 && c.sizeMm < 1.5) flags.push('not washed — the crystals are wet with mother liquor, which carries the acid and any iron(III)');
    const ct = M.contents(c);
    if (ct.wet / Math.max(ct.total, 1e-6) > 0.03) flags.push(`weighed while still wet: ${f2(ct.wet)} g of the reading was solvent — the yield looks higher than it is`);
    if (c.dehFrac > 0.03) flags.push(`${pct(c.dehFrac)} of the water of crystallisation was lost${s.ovenMin ? ` in the oven (${s.ovenMin} min at 100 °C)` : ''}: the crystals are no longer Mohr’s salt hexahydrate`);
    if (c.oxFrac > 0.05 || ct.residue.fe3 + ct.residue.ppt > 0.01 * ct.solids) flags.push('the crystals are tinged yellow-brown: iron(III) is in them');
    return flags;
  }

  /* ── The notebook ────────────────────────────────────────────────────── */
  function analyse(log, revealed, truth) {
    const fe = [...log].reverse().find((r) => r.kind === 'reagent' && r.reagent === 'fe7') ?? null;
    const as = [...log].reverse().find((r) => r.kind === 'reagent' && r.reagent === 'as') ?? null;
    const prod = [...log].reverse().find((r) => r.kind === 'product') ?? null;
    const nFe = fe ? fe.reading / M.MM.fe7 : null; const nAS = as ? as.reading / M.MM.as : null;
    const limiting = nFe === null || nAS === null ? null : (nFe <= nAS ? REAGENTS.fe7.label : REAGENTS.as.label);
    const theory = nFe === null || nAS === null ? null : Math.min(nFe, nAS) * M.MM.mohr;
    const out = { fe: fe?.reading ?? null, as: as?.reading ?? null, nFe, nAS, limiting, theory, product: prod?.reading ?? null, yieldPct: null, revealed, truth: null };
    if (theory !== null && prod) out.yieldPct = (100 * prod.reading) / theory;
    if (revealed && truth) out.truth = truth;
    out.series = [{ name: 'recorded yield', points: log.filter((r) => r.kind === 'product').map((r, i) => [i + 1, theory ? (100 * r.reading) / theory : 0]) }];
    return out;
  }

  /* ── The status line: what the bench is saying now ───────────────────── */
  function statusOf(s) {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone, title: s.message.title, detail: s.message.detail };
    const d = s.dish;
    if (s.stage === 'weighing') {
      if (!canPlace(s)) {
        const need = s.loaded.fe === 0 && s.loaded.as === 0 ? 'Weigh the two salts' : s.loaded.fe === 0 ? 'Weigh the ferrous sulphate' : 'Weigh the ammonium sulphate';
        return { key: 'weigh', tone: 'info', title: need, detail: 'About 7 g of FeSO₄·7H₂O and 3.5 g of (NH₄)₂SO₄ make one mole of Mohr’s salt per mole of each. Boat on the pan, tare it, scoop until the display is right, then note the mass and tip it into the dish.' };
      }
      return { key: 'ready', tone: 'ok', title: 'Both salts are in the dish', detail: `Choose the water (${s.water} mL) and the acid (${s.acidDrops} drop${s.acidDrops === 1 ? '' : 's'}), light the plate if it is not warm, and put the dish on the bath.` };
    }
    if (s.stage === 'cake') {
      const c = s.cake; const ct = M.contents(c);
      if (s.onGlass) return { key: 'on-glass', tone: 'info', title: 'The crystals are on the watch glass', detail: 'The display drifts down while there is solvent in them. Note the mass when it has stopped, not before.' };
      if (ct.wet / Math.max(ct.total, 1e-6) > 0.03) return { key: 'wet', tone: 'warn', title: 'The crystals are wet', detail: 'Wash them once with a little cold solvent, then dry them: press them between filter paper and leave them in the air. Weigh them dry.' };
      return { key: 'dry', tone: 'ok', title: 'The crystals are dry', detail: 'Tare the watch glass on the balance, transfer the crystals to it, and note the mass.' };
    }
    const v = M.view(d);
    if (s.stage === 'onBath') {
      if (d.nC * M.MM.mohr > 0.05 && d.tC < 75) return { key: 'dissolving', tone: 'info', title: 'The salts are dissolving', detail: `${f1(d.nC * M.MM.mohr)} g of Mohr’s salt has come down already in the cold and goes back into solution as the dish warms. Thermometer ${Math.round(d.bulbC)} °C.` };
      if (d.nC * M.MM.mohr > 0.3) return { key: 'crust', tone: 'bad', title: 'Crystals are forming in the hot dish', detail: 'It has been evaporated further than the crystallisation point: add a little water, or take it off the bath now.' };
      if (v.turbid > 0.05) return { key: 'turbid', tone: 'warn', title: 'The solution has gone cloudy and yellowish', detail: 'That is iron(III), made by the air from iron(II). Filter it hot to take it out — it will not go back.' };
      if (s.plate === 'off' && s.bathC < 70) return { key: 'cold-bath', tone: 'info', title: 'The plate is off', detail: 'The bath has cooled to below 70 °C and the dish will stop evaporating.' };
      return { key: 'heating', tone: 'ok', title: `Concentrating: ${f1(d.bathS / 60)} min on the bath`, detail: `About ${levelMl(s)} mL left. Dip the glass rod from time to time: take the dish off when crystals appear on it within seconds.` };
    }
    if (d.nC * M.MM.mohr > 0.05) return { key: 'growing', tone: 'ok', title: `Crystals: ${f2(d.nC * M.MM.mohr)} g so far`, detail: 'They are still growing while the dish cools. Leave it until the dish is at room temperature.' };
    return { key: 'cooling', tone: 'info', title: `The dish is cooling: ${Math.round(d.bulbC)} °C`, detail: 'Nothing has crystallised yet: a solution can stay clear and supersaturated for a while. Be patient, or scratch the dish with the rod.' };
  }

  const INITIAL = finish({ ...SETUP(), ...BENCH(), timeScale: 1, benchNo: 1, log: [], analysis: analyse([], false, null) });

  /* ── The store ───────────────────────────────────────────────────────── */
  const useStore = create((set, get) => {
    const commit = (s) => finish({ ...s, stage: machine.state });

    return {
      ...INITIAL,

      tick: (dtRaw) => {
        const s = get();
        const raw = Math.min(dtRaw, 1 / 20);
        const dt = raw * s.timeScale;
        set(finish(stepBench(s, dt)));
      },

      /* Setup. */
      setSpoon: (g) => set((s) => ({ ...s, ...quiet(s), spoon: Math.max(SPOON.min, Math.min(SPOON.max, Math.round(g * 20) / 20)) })),
      setReagent: (reagent) => set((s) => (REAGENTS[reagent] ? { ...s, ...quiet(s), reagent } : s)),
      setWater: (v) => set((s) => (s.stage === 'weighing' ? finish({ ...s, ...quiet(s), water: Math.max(5, Math.min(40, Math.round(v))) }) : s)),
      setAcidDrops: (v) => set((s) => (s.stage === 'weighing' ? finish({ ...s, ...quiet(s), acidDrops: Math.max(0, Math.min(20, Math.round(v))) }) : s)),
      setPlate: (plate) => set((s) => finish({ ...s, ...quiet(s), plate })),
      setCooling: (cooling) => set((s) => (COOLINGS[cooling] ? finish({ ...s, ...quiet(s), cooling }) : s)),
      setTimeScaleStr: (v) => set({ timeScale: Number(v) }),
      setWashKind: (washKind) => set((s) => (WASHES[washKind] ? { ...s, ...quiet(s), washKind } : s)),
      setWashMl: (v) => set((s) => ({ ...s, ...quiet(s), washMl: Math.max(1, Math.min(30, Math.round(v))) })),

      /* The balance. */
      toggleBoat: () => set((s) => {
        if (onPan(s, 'boat')) return finish({ ...s, ...quiet(s), pan: s.pan.filter((x) => x !== 'boat') });
        return finish({ ...s, ...quiet(s), pan: [...s.pan, 'boat'] });
      }),
      toggleGlass: () => set((s) => {
        if (onPan(s, 'glass')) return finish({ ...s, ...quiet(s), pan: s.pan.filter((x) => x !== 'glass') });
        return finish({ ...s, ...quiet(s), pan: [...s.pan, 'glass'] });
      }),
      tare: () => set((s) => finish({ ...s, ...quiet(s), bal: tareBalance(s.bal) })),
      scoop: () => set((s) => {
        if (s.stage !== 'weighing') return refuse(s, 'scoop-late', 'The salts are already in the dish', 'Weighing is done: use a fresh bench to start again.');
        if (!onPan(s, 'boat')) return refuse(s, 'scoop-no-boat', 'Put the boat on the pan first', 'The solid goes into the boat, on the balance, so that the display shows how much has gone in.');
        const have = reagentOfBoat(s);
        if (have && have !== s.reagent) return refuse(s, 'scoop-mixed', `The boat already holds ${REAGENTS[have].label}`, 'Tip it into the dish first: with two salts in one boat you cannot say how much of each there is.');
        const r = REAGENTS[s.reagent];
        if (s.loaded[r.key] > 0) return refuse(s, 'scoop-twice', `${r.label} is already in the dish`, 'One weighing of each salt. Start a fresh bench to weigh again.');
        const g = spatulaPortion(s.spoon, seed, s.adds);
        const boat = addSample(s.objects.boat, g, { label: r.name, rho: r.rho });
        boat.parts = boat.parts.map((p) => (p.id === 'sample' ? { ...p, reagent: s.reagent } : p));
        return finish({ ...s, ...quiet(s), objects: { ...s.objects, boat }, adds: s.adds + 1 });
      }),
      /** Note the mass on the display and tip the boat into the dish. */
      tipIn: () => set((s) => {
        const have = reagentOfBoat(s);
        if (!have) return refuse(s, 'tip-empty', 'Nothing in the boat', 'Put the boat on the pan and scoop some of the salt into it.');
        if (!onPan(s, 'boat')) return refuse(s, 'tip-off-pan', 'Note the mass with the boat on the pan', 'Put it back on the pan, wait for the display to settle, then note the mass and tip it.');
        const r = REAGENTS[have]; const rd = display(s); const o = s.objects.boat;
        const g = sampleOf(o) * 0.997;                                         // a little stays on the boat
        const row = { id: `${s.log.length}-${have}`, bench: s.benchNo, kind: 'reagent', reagent: have, what: r.label, reading: rd.value, tareG: Number(s.bal.tareG.toFixed(2)), stable: rd.stable, note: [!rd.stable ? 'display not settled when noted' : '', s.bal.tareG === 0 ? 'boat not tared' : ''].filter(Boolean).join('; ') };
        const log = [...s.log, row];
        const boat = { ...o, parts: o.parts.filter((p) => p.id !== 'sample') };
        return finish({
          ...s, ...say(s, 'tipped', 'ok', `${r.label}: ${f2(rd.value)} g noted and tipped into the dish`, have === 'fe7' ? 'Now the ammonium sulphate: tare the boat again.' : 'Both salts are in. Set the water and acid.'),
          log, analysis: analyse(log, false, null), objects: { ...s.objects, boat }, pan: s.pan.filter((x) => x !== 'boat'), loaded: { ...s.loaded, [r.key]: s.loaded[r.key] + g },
        });
      }),
      tipBack: () => set((s) => {
        const o = s.objects.boat;
        if (!reagentOfBoat(s)) return s;
        return finish({ ...s, ...quiet(s), objects: { ...s.objects, boat: { ...o, parts: o.parts.filter((p) => p.id !== 'sample') } } });
      }),

      /* The bath and the dish. */
      place: () => set((s) => {
        if (s.stage === 'onBath') return s;
        if (s.stage === 'cake') return refuse(s, 'place-late', 'The solution has been filtered', 'The crystals are on the paper. Use a fresh bench to start again.');
        if (s.stage === 'weighing') {
          if (!canPlace(s)) return refuse(s, 'place-early', 'Weigh both salts first', 'There is nothing in the dish to heat yet.');
          if (!machine.send('PLACE', { fe: s.loaded.fe, as: s.loaded.as })) return s;
          const dish = M.newDish({ feG: s.loaded.fe, asG: s.loaded.as, waterMl: s.water, acidDrops: s.acidDrops });
          return commit({ ...s, ...say(s, 'placed', 'ok', 'The dish is on the bath', s.plate === 'off' ? 'The plate is off. Light it.' : 'The salts dissolve as it warms.'), dish });
        }
        if (!machine.send('PLACE')) return s;
        return commit({ ...s, ...quiet(s), lifted: null });
      }),
      lift: () => set((s) => {
        if (s.stage !== 'onBath') return refuse(s, 'lift-no', 'The dish is not on the bath', 'Put it on first.');
        if (!machine.send('LIFT')) return s;
        const rod = M.rodTest(s.dish);
        return commit({ ...s, ...say(s, 'lifted', 'ok', 'The dish is off the bath', 'Choose how it cools, and leave it. Crystals take time.'), lifted: { look: rod.look, tC: s.dish.tC, evapMl: s.dish.evapKg * 1000, at: s.elapsed } });
      }),
      /** Dip the glass rod, lift it out, watch the drop for fifteen seconds. */
      rodTest: () => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'rod-no', 'There is no dish to test', 'Put the dish on the bath first.');
        const r = M.rodTest(s.dish);
        const x = stepBench(s, 15);
        const best = LOOK_RANK[r.look] > LOOK_RANK[s.rodBest] ? r.look : s.rodBest;
        const t = r.tFirst === null ? null : Math.max(5, Math.round(r.tFirst / 5) * 5);
        const text = r.look === 'none' ? 'The drop stayed clear.' : r.look === 'faint' ? `A faint film of crystals showed after about ${t} s.` : `Crystals appeared on the rod after about ${t} s.`;
        return finish({
          ...x, ...say(s, `rod-${r.look}`, r.look === 'crystals' ? 'ok' : 'info', `Glass-rod test: ${LOOKS[r.look]}`, `${text} ${r.look === 'crystals' ? 'That is the crystallisation point: take the dish off the bath.' : 'Keep heating, and try again in a minute or two.'}`),
          rod: { look: r.look, t, at: x.elapsed, tDish: s.dish.tC }, rods: s.rods + 1, rodBest: best,
        });
      }),
      scratch: () => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'scratch-no', 'There is no dish to scratch', 'Put the dish on the bath first.');
        if (s.dish.nC > 1e-6) return refuse(s, 'scratch-have', 'There are crystals in the dish already', 'Scratching only matters in a clear solution that is supersaturated and will not start.');
        return finish({ ...s, ...say(s, 'scratched', 'info', 'The dish is scratched with the glass rod', 'The rough glass is a surface for the first crystal to form on.'), dish: M.scratch(s.dish), scratched: true });
      }),
      hotFilter: () => set((s) => {
        if (s.stage !== 'onBath') return refuse(s, 'hf-no', 'Filter it while it is hot', 'The dish has to be on the bath, with everything dissolved.');
        if (s.dish.nC > 1e-6) return refuse(s, 'hf-crystals', 'There are crystals in the dish', 'They would stay on the paper. Warm it until they have dissolved first.');
        const dish = M.hotFilter(s.dish);
        const x = stepBench({ ...s, dish }, 30);
        return finish({ ...x, ...say(s, 'hot-filtered', 'ok', 'Filtered through a fluted paper, hot', 'The iron(III) precipitate stays on the paper. A little liquor is lost in the folds.'), hotFiltered: s.hotFiltered + 1 });
      }),
      addWater: (ml) => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'water-no', 'There is no dish to add water to', 'Put the dish on the bath first.');
        const dish = M.addWater(s.dish, ml);
        return finish({ ...s, ...say(s, 'watered', 'info', `${ml} mL of water added`, 'Crystals in the hot dish dissolve again, and the dish evaporates it all over.'), dish, addedWater: s.addedWater + ml });
      }),
      /** Leave the bench alone for `min` minutes. */
      wait: (min) => set((s) => {
        if (s.stage === 'weighing') return refuse(s, 'wait-no', 'Nothing is happening yet', 'Weigh the salts and put the dish on the bath first.');
        let x = { ...s, ...quiet(s) }; let left = min * 60; const h = s.stage === 'onBath' ? 5 : 30;
        while (left > 1e-9) { const d = Math.min(h, left); left -= d; x = stepBench(x, d, { balance: false }); }
        x = { ...x, bal: stepBalance(x.bal, panItems(x.objects, x.pan), 0.5) };
        return finish(x);
      }),

      /* Isolation. */
      filter: () => set((s) => {
        if (s.stage === 'onBath') return refuse(s, 'filter-hot', 'Take the dish off the bath first', 'Crystals come out as it cools; filtering the hot liquor would take nothing.');
        if (s.stage !== 'standing') return refuse(s, 'filter-no', 'There is no dish to filter', 'Put the dish on the bath first.');
        if (s.dish.nC * M.MM.mohr < 0.02) return refuse(s, 'filter-empty', 'There are no crystals to filter', 'The dish holds a clear solution. Leave it to cool, scratch it with the rod, or put it back on the bath if it is too dilute.');
        const live = { Fe: s.dish.tot.Fe - s.dish.nC, NH4: s.dish.tot.NH4 - 2 * s.dish.nC, SO4: s.dish.tot.SO4 - 2 * s.dish.nC };
        const eqG = equilibriumCrystals(M.MOHR, s.dish.tot, s.dish.W0, ROOM_C) * M.MM.mohr;
        if (!machine.send('FILTER', { crystals: true })) return s;
        const cake = M.filterCake(s.dish);
        const v = M.view(s.dish);
        const filtered = {
          dish: s.dish, tC: s.dish.tC, leftG: Math.max(0, eqG - s.dish.nC * M.MM.mohr), mother: cake.mother, turbid: v.turbid, crystalsHotS: s.dish.crystalsHotS, dehHot: s.dish.dehHot,
          rodAtLift: s.lifted?.look ?? 'none', hotFiltered: s.hotFiltered, live,
        };
        return commit({ ...s, ...say(s, 'filtered', 'ok', 'Filtered through the Buchner funnel', `${cake.crystalG.toFixed(2)} g of crystals on the paper, wet with mother liquor. Wash them with a little cold solvent.`), cake, filtered, dish: null, washes: [], ovenMin: 0, pressed: 0, onGlass: false });
      }),
      wash: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'wash-no', 'There are no crystals on the paper', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'wash-glass', 'The crystals are on the watch glass', 'Wash them on the paper, before they are weighed.');
        const before = s.cake.crystalG;
        const cake = M.washCake(s.cake, s.washKind, s.washMl);
        const w = { kind: s.washKind, ml: s.washMl, lossG: before - cake.crystalG };
        return finish({ ...s, ...say(s, 'washed', 'ok', `Washed with ${s.washMl} mL of ${WASHES[s.washKind].label.toLowerCase()}`, 'Suck it dry, then press the crystals between filter paper.'), cake, washes: [...s.washes, w] });
      }),
      press: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'press-no', 'There are no crystals to press', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'press-glass', 'The crystals are on the watch glass', 'Press them on the paper, before they are weighed.');
        return finish({ ...s, ...say(s, 'pressed', 'ok', 'Pressed between folds of filter paper', 'Most of the liquid is taken up by the paper. Leave the crystals in the air to dry the rest.'), cake: M.dryCake(s.cake, 'press'), pressed: s.pressed + 1 });
      }),
      oven: (min) => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'oven-no', 'There are no crystals to dry', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'oven-glass', 'The crystals are on the watch glass', 'Dry them on the paper, before they are weighed.');
        return finish({ ...s, ...say(s, 'ovened', 'warn', `${min} min in the oven at 100 °C`, 'Dry, quickly — and what else did the heat do to them?'), cake: M.dryCake(s.cake, 'oven', min), ovenMin: s.ovenMin + min, elapsed: s.elapsed + min * 60 });
      }),
      /** Spread the crystals on the watch glass that is on the pan. */
      transfer: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'transfer-no', 'There are no crystals to weigh', 'Filter the dish first.');
        if (!onPan(s, 'glass')) return refuse(s, 'transfer-no-glass', 'Put the watch glass on the pan first', 'Tare it, then spread the crystals on it, so the display shows the crystals alone.');
        const g = s.objects.glass; const total = M.contents(s.cake).total;
        const objects = { ...s.objects, glass: { ...g, parts: [g.parts[0], { id: 'sample', label: 'crystals', m: total, rho: 1.9, gain: 0 }] } };
        return finish({ ...s, ...say(s, 'transferred', 'ok', 'The crystals are on the watch glass', 'Let the display settle.'), onGlass: true, objects });
      }),
      noteProduct: () => set((s) => {
        if (!s.onGlass || !onPan(s, 'glass')) return refuse(s, 'note-no', 'Nothing to note', 'Spread the crystals on the watch glass on the pan first.');
        const rd = display(s);
        const flags = flagsFor(s);
        if (!rd.stable) flags.unshift('the display had not settled when the mass was noted');
        const c = s.cake; const f = s.filtered;
        const how = [`${s.acidDrops} drop${s.acidDrops === 1 ? '' : 's'} of acid`, `${f1(f.dish.bathS / 60)} min on the bath`, f.rodAtLift === 'crystals' ? 'rod test positive' : f.rodAtLift === 'faint' ? 'rod test faint' : 'rod test negative', COOLINGS[s.cooling].label.toLowerCase(), s.washes.length ? s.washes.map((w) => `${w.ml} mL ${WASHES[w.kind].label.toLowerCase()}`).join(' + ') : 'not washed', s.ovenMin ? `oven ${s.ovenMin} min` : 'air-dried'].join(', ');
        const row = { id: `${s.log.length}-p`, bench: s.benchNo, kind: 'product', what: 'crystals', reading: rd.value, appearance: M.crystalWords(c), conditions: how, note: flags.join('; '), stable: rd.stable };
        const log = [...s.log, row];
        return finish({ ...s, ...say(s, 'noted-product', 'ok', `${f2(rd.value)} g noted`, 'Calculate the theoretical yield and the percentage yield from the masses in the notebook.'), log, analysis: analyse(log, false, null), revealed: false, truth: null });
      }),

      /* The notebook. */
      reveal: () => set((s) => {
        const prod = [...s.log].reverse().find((r) => r.kind === 'product');
        if (!prod || !s.cake) return finish({ ...s, ...say(s, 'need-product', 'warn', 'Nothing to open yet', 'Weigh the crystals and note the mass first.') });
        const f = s.filtered; const c = s.cake; const ct = M.contents(c);
        const nFe = s.loaded.fe / M.MM.fe7; const nAS = s.loaded.as / M.MM.as;
        const theory = Math.min(nFe, nAS) * M.MM.mohr;
        const d = f.dish;
        const oxLoss = Math.max(0, d.ox - Math.max(0, nFe - nAS)) * M.MM.mohr;
        const formed = d.nC * M.MM.mohr;
        const left = Math.max(0, theory - oxLoss - formed);
        const deh = Math.max(0, formed - c.washLossG - ct.crystal);
        const loss = [
          ['theoretical yield, from the true masses', theory],
          ['iron(II) oxidised by the air', -oxLoss],
          ['still dissolved in the mother liquor', -left],
          ['dissolved by the wash', -c.washLossG],
          ['water of crystallisation driven off', -deh],
          ['mother liquor dried onto the crystals', ct.residue.mohr],
        ];
        const truth = { fe: s.loaded.fe, as: s.loaded.as, theory, mohr: ct.mohrTrue, total: ct.total, purity: ct.purity, wet: ct.wet, sizeMm: c.sizeMm, loss };
        return finish({ ...s, ...quiet(s), revealed: true, truth, analysis: analyse(s.log, true, truth) });
      }),
      clearRows: () => set((s) => finish({ ...s, ...quiet(s), log: [], revealed: false, truth: null, analysis: analyse([], false, null) })),
      reset: () => {
        machine.reset();
        set((s) => {
          const base = { ...SETUP(), ...BENCH(), timeScale: s.timeScale, benchNo: s.benchNo + 1, log: s.log, analysis: analyse(s.log, false, null) };
          return finish(base);
        });
      },
    };
  });

  return {
    useStore, machine,
    engine: { statusOf, flagsFor, analyse, crystalsG, display, boatSample, reagentOfBoat, canPlace, heated, liquorMl, levelMl, onPan, computeWorld, stepBench, daysIn },
  };
}
