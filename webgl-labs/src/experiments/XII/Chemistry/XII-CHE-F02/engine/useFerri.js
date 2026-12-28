/**
 * useFerri — the bench store for XII-CHE-F02. The chemistry is ferri.js (and ferrisol.js under it), the heat is the plate model in ferri.js and shared/prep/thermal.js,
 * the weighing is shared/balance; what lives here is what the student DOES and what the bench shows of it.
 *
 *   weigh the three solids (Mohr's salt, oxalic acid, potassium oxalate), dissolve Mohr's salt, pour in the oxalic acid, boil, let the yellow precipitate settle,
 *   decant and wash it, add the potassium oxalate, hold the beaker near 40 °C and add hydrogen peroxide a little at a time, boil it and add oxalic acid until the
 *   brown goes to clear green, filter it into a dish, concentrate it on the bath until the glass rod shows the crystallisation point, cool it in the dark, filter, wash,
 *   dry and weigh the green crystals, and work out the yield from the masses written down.
 *
 * Where the preparation IS is a machine (shared/machine): weighing → beaker → onBath ⇄ standing → cake. An action that does not belong to the stage you are in is refused
 * with an explanation, never half done; `window.__vlab.snapshot()` says which events it would accept now.
 *
 * Nothing is shown that a bench would not show: the level, the thermometer, the colour, the solid on the bottom, the froth, the pH paper (read to the half unit),
 * the rod, the crystals on the paper, the balance. What the masses and the beaker REALLY were comes back only after `reveal`.
 */
import { create } from 'zustand';
import { createMachine } from '../../../../../shared/machine/machine.js';
import { newBalance, stepBalance, readout, tare as tareBalance } from '../../../../../shared/balance/balance.js';
import { freshObjects, panItems, addSample, spatulaPortion, sampleOf } from '../../../../../shared/balance/objects.js';
import { equilibriumCrystals } from '../../../../../shared/prep/crystalliser.js';
import { ROOM_C, relax } from '../../../../../shared/prep/thermal.js';
import * as F from './ferri.js';

const CATALOGUE = {
  boat: { label: 'weighing boat', parts: [{ id: 'boat', label: 'weighing boat', m: 1.62, rho: 1.2 }] },
  glass: { label: 'watch glass', parts: [{ id: 'glass', label: 'watch glass', m: 21.4, rho: 2.5 }] },
};
export const REAGENTS = {
  mohr: { id: 'mohr', label: 'Mohr’s salt', name: 'ferrous ammonium sulphate', M: F.MM.mohr, rho: 1.86, target: 5, key: 'mohr' },
  oxA: { id: 'oxA', label: 'H₂C₂O₄·2H₂O', name: 'oxalic acid', M: F.MM.oxA, rho: 1.65, target: 2.5, key: 'oxA' },
  kox: { id: 'kox', label: 'K₂C₂O₄·H₂O', name: 'potassium oxalate', M: F.MM.kox, rho: 2.13, target: 3.5, key: 'kox' },
};
export const WASHES = {
  ethanol: { id: 'ethanol', label: 'Ethanol', hint: 'The salt is almost insoluble in it, and it dries off in minutes' },
  half: { id: 'half', label: 'Ethanol and water, 1 : 1', hint: 'Takes off potassium sulphate and oxalate; dissolves a little product' },
  icewater: { id: 'icewater', label: 'Ice-cold water', hint: 'Dissolves some of the crystals as it goes' },
  water: { id: 'water', label: 'Water at room temperature', hint: 'Dissolves a good deal of the product' },
};
export const COOLINGS = {
  bench: { id: 'bench', label: 'On the bench', hint: 'About forty minutes to come to room temperature' },
  slow: { id: 'slow', label: 'Covered, left to stand', hint: 'Hours: few nuclei and large crystals' },
  ice: { id: 'ice', label: 'Plunged into ice', hint: 'Minutes, to about 1 °C: a shower of tiny crystals' },
};
export const LIGHTS = {
  dark: { id: 'dark', label: 'In the dark', hint: 'Wrapped in foil, or in a cupboard' },
  room: { id: 'room', label: 'Room light', hint: 'Indoor lighting: very little of it reaches the blue and ultraviolet' },
  window: { id: 'window', label: 'On the window sill', hint: 'Daylight: the complex is photoreduced to ferrous oxalate' },
};
export const LOOKS = {
  none: 'the drop stayed clear for a minute',
  faint: 'a faint film of crystals after about half a minute',
  crystals: 'crystals on the rod within seconds',
};
const LOOK_RANK = { none: 0, faint: 1, crystals: 2 };
export const SPOON = { min: 0.05, max: 1.0 };
export const CLOCKS = { 1: '×1', 10: '×10', 60: '×60' };
export const PLATE_MAX = 200;

const MACHINE = (canDissolve) => ({
  id: 'ferri',
  initial: 'weighing',
  on: { RESET: 'weighing' },
  states: {
    weighing: { on: { DISSOLVE: { target: 'beaker', guard: (ctx, p) => canDissolve(p) } } },
    beaker: { on: { TRANSFER: { target: 'onBath', guard: (ctx, p) => Boolean(p && p.ml >= 5) } } },
    onBath: { on: { LIFT: 'standing' } },
    standing: { on: { PLACE: 'onBath', FILTER: { target: 'cake', guard: (ctx, p) => Boolean(p?.crystals) } } },
    cake: { on: {} },
  },
});

const f1 = (x) => x.toFixed(1);
const f2 = (x) => x.toFixed(2);
const pct = (x) => `${(100 * x).toFixed(0)} %`;
const PAPER_WORDS = [[2, 'red'], [4, 'orange'], [5.5, 'yellow'], [6.5, 'yellow-green'], [7.5, 'green'], [9, 'blue-green'], [10.5, 'blue'], [15, 'violet']];
export const paperWord = (pH) => PAPER_WORDS.find(([m]) => pH <= m)[1];

export function createFerri({ seed = 20270302, register = true } = {}) {
  const machine = createMachine(MACHINE((p) => Boolean(p && p.mohr > 0 && p.oxA > 0 && p.kox > 0)), { register, warn: () => {} });

  /* ── Derived ─────────────────────────────────────────────────────────── */
  const crystalsG = (s) => (s.dish ? s.dish.nC * F.MM.prod : 0);
  const display = (s) => readout(s.bal);
  const onPan = (s, id) => s.pan.includes(id);
  const boatSample = (s) => s.objects.boat.parts.find((p) => p.id === 'sample') ?? null;
  const reagentOfBoat = (s) => { const p = boatSample(s); return p && p.m > 0 ? p.reagent : null; };
  const canDissolve = (s) => s.loaded.mohr > 0 && s.loaded.oxA > 0 && s.loaded.kox > 0;
  const heated = (s) => Boolean(s.dish) && s.stage === 'onBath';
  const liquorMl = (s) => (s.dish ? F.dishView(s.dish).liquidMl : s.beaker ? s.beaker.V : 0);
  const daysIn = (s) => s.elapsed / 86400;
  /** Judged against the marks on a 100 mL beaker: to the nearest 5 mL. */
  const beakerLevelMl = (s) => (s.beaker ? Math.round(s.beaker.V / 5) * 5 : 0);
  const levelMl = (s) => (s.beaker ? beakerLevelMl(s) : Math.round(liquorMl(s)));

  const SETUP = () => ({ spoon: 0.4, reagent: 'mohr', water: 15, plate: 0, cooling: 'bench', light: 'dark', washKind: 'ethanol', washMl: 5 });
  const BENCH = () => ({
    stage: 'weighing', elapsed: 0, plateC: ROOM_C, bathC: ROOM_C, bal: { ...newBalance('top2', { seed, onFor: 4000 }), calErr: 1.5e-5, tilt: 0.04 },
    objects: freshObjects(CATALOGUE), pan: [], adds: 0, boatNoTare: false, loaded: { mohr: 0, oxA: 0, kox: 0 }, beaker: null, prep: null, dish: null, cake: null, onGlass: false,
    rod: null, rods: 0, rodBest: 'none', lifted: null, filtered: null, washes: [], ovenMin: 0, pressed: 0, scratched: false, ethAdded: 0, papers: 0, dishWater: 0,
    message: null, acts: 0, revealed: false, truth: null,
  });

  /* ── What the bench shows ────────────────────────────────────────────── */
  function cakeView(cake) {
    const ct = F.contents(cake);
    return { hex: F.crystalHex(cake), sizeMm: cake.sizeMm, words: F.crystalWords(cake), grams: ct.total, wetFrac: ct.wet / Math.max(ct.total, 1e-6) };
  }
  function computeWorld(s) {
    const bview = s.beaker ? F.beakerView(s.beaker) : null;
    const dview = s.dish ? F.dishView(s.dish) : null;
    return {
      bview, dview, view: dview ?? bview,
      cake: s.cake ? cakeView(s.cake) : null,
      liquorMl: bview ? bview.liquidMl : dview ? dview.liquidMl : 0,
      boilingBath: s.stage !== 'beaker' && s.bathC > 98.5 && s.plate > 0,
      boilingBeaker: Boolean(s.beaker) && s.beaker.tC > 99.5,
    };
  }
  const finish = (s) => ({ ...s, world: computeWorld(s) });

  const say = (s, key, tone, title, detail) => ({ acts: s.acts + 1, message: { key, tone, title, detail, at: s.acts + 1 } });
  const quiet = (s) => ({ acts: s.acts + 1, message: null });
  const refuse = (s, key, title, detail) => finish({ ...s, ...say(s, key, 'warn', title, detail) });

  /* ── Time ────────────────────────────────────────────────────────────── */
  function stepBench(s, dt, { balance = true } = {}) {
    let { plateC, bathC, beaker, dish, cake } = s;
    if (s.stage === 'beaker' && beaker) {
      beaker = F.advanceBeaker(beaker, { setC: s.plate, plateC, roomC: ROOM_C }, dt);
      plateC = beaker.plateC;
      bathC = relax(bathC, ROOM_C, 1800, dt);
    } else {
      const r = F.stepBathPlate(bathC, plateC, s.plate, dt, ROOM_C);
      bathC = r.bathC; plateC = r.plateC;
    }
    if (dish && s.stage !== 'cake') dish = F.advanceDish(dish, { onBath: s.stage === 'onBath', bathC, cooling: s.cooling, light: s.light, roomC: ROOM_C }, dt);
    if (cake) cake = F.dryCake(cake, 'air', dt / 60, s.light);
    let objects = s.objects;
    if (s.onGlass && cake) {
      const g = objects.glass;
      objects = { ...objects, glass: { ...g, parts: [g.parts[0], { id: 'sample', label: 'crystals', m: F.contents(cake).total, rho: 1.9, gain: 0 }] } };
    }
    const bal = balance ? stepBalance(s.bal, panItems(objects, s.pan), Math.min(dt, 0.5)) : s.bal;
    return { ...s, plateC, bathC, beaker, dish, cake, objects, bal, elapsed: s.elapsed + dt };
  }

  /** What went wrong in this preparation, in the words a teacher would write beside the number. Needs the truth, which is why it is only written into the notebook. */
  function flagsFor(s) {
    const flags = []; const f = s.filtered; const p = s.prep; const c = s.cake;
    if (!f || !p || !c) return flags;
    const d = f.dish; const ct = F.contents(c);
    const nFe = s.loaded.mohr / F.MM.mohr; const nK = s.loaded.kox / F.MM.kox; const nOx = s.loaded.oxA / F.MM.oxA;
    const rK = nK / nFe;
    if (rK < 1.3) flags.push(`only ${f2(rK)} mol of K₂C₂O₄ per mol of iron (1.5 is needed): the potassium runs out, and ${f1(100 * (1 - rK / 1.5))} % of the iron cannot be made into the complex`);
    else if (rK > 1.8) flags.push(`${f2(rK)} mol of K₂C₂O₄ per mol of iron — more than the 1.5 needed: the extra crystallises with the product`);
    if (nOx / nFe < 1.0) flags.push('too little oxalic acid for the first precipitation: iron(II) is left in solution');
    if (s.boatNoTare) flags.push('the weighing boat was not tared — its mass was counted as reagent');
    if (p.so4 > 0.25) flags.push(`the ferrous oxalate was washed ${Math.max(0, p.decants - 1)} time${p.decants === 2 ? '' : 's'}: ${f1(p.so4)} mmol of sulphate (and ammonium) was still in the beaker`);
    if (ct.residue.k2so4 > 0.02) flags.push(`potassium sulphate from the unwashed precipitate crystallised with the product: ${f2(ct.residue.k2so4)} g of white crystals in it`);
    if (p.lost.fines > 0.08 * p.n0.Fe) flags.push(`${pct(p.lost.fines / p.n0.Fe)} of the iron went down the sink as fine yellow particles in the supernatant: it was poured off while still cloudy, or the precipitate was boiled too little (a precipitate that is not digested stays suspended)`);
    if (p.h2o2Added > 0 && p.addMaxC > 55) flags.push(`hydrogen peroxide was added to a beaker at ${Math.round(p.addMaxC)} °C (about 40 °C is right): ${pct(p.h2o2Wasted / Math.max(p.h2o2Added, 1e-9))} of it decomposed to oxygen`);
    else if (p.h2o2Added > 0 && p.wastedWarm / p.h2o2Added > 0.9) flags.push(`${pct(p.wastedWarm / p.h2o2Added)} of the hydrogen peroxide decomposed to oxygen instead of oxidising iron: it was added far in excess, or after the iron(II) was used up`);
    if (p.oxBurnt > 2) flags.push(`hot peroxide destroyed ${f1(p.oxBurnt)} mmol of the oxalate that the complex needs (boil off the excess only after the iron is oxidised, and not for long)`);
    if (p.lostMl > 0.3) flags.push(`the beaker frothed over (${f1(p.lostMl)} mL of liquor out): peroxide was added too fast, or while hot`);
    if (p.dry) flags.push('the beaker was boiled nearly dry and the iron baked onto the glass');
    if (p.lost.baked > 0.2) flags.push(`${f1(p.lost.baked)} mmol of iron baked onto the glass`);
    if (p.yellow > 0.2) flags.push(`${f1(p.yellow)} mmol of yellow ferrous oxalate was still undissolved at the transfer: not all of the iron(II) had been oxidised`);
    if (p.brown > 0.2) flags.push(`${f1(p.brown)} mmol of brown iron(III) hydroxide was still undissolved at the transfer: more oxalic acid, boiling longer`);
    if (!p.filter && (d.junk.y > 0.1 || d.junk.b > 0.1)) flags.push('poured into the dish without filtering: the solid went along and ends up in the product');
    if (p.pH < 3.8) flags.push(`pH ${f1(p.pH)} at the transfer: more oxalic acid than the iron needs — the surplus only acidifies the liquor (about pH 5 to 7 is right) and holds some of the iron as bis(oxalato)ferrate(III), which does not crystallise as the green salt`);
    if (f.rodAtLift === 'none') flags.push('lifted off the bath before the crystallisation point: the rod test was still negative, so much of the salt stayed dissolved');
    else if (f.crystalsHotS > 60) flags.push(`crystals were already forming in the hot dish for ${Math.round(f.crystalsHotS / 60)} min — evaporated too far: they come out fine, and dehydrate on the dish`);
    if (f.dehHot > 0.03) flags.push(`${pct(f.dehHot)} of the crystals' water was driven off by heating a dish that had run dry`);
    if (f.leftG > 0.4) flags.push(`filtered while the dish was still ${f1(f.tC)} °C: about ${f1(f.leftG)} g more would have come out if it had been left`);
    if (c.sizeMm < 0.2) flags.push(`very fine crystals (${f2(c.sizeMm)} mm): cooled too fast or evaporated too far — they hold mother liquor and are hard to wash`);
    if (f.photoMmol > 0.1) flags.push(`${f2(f.photoMmol)} mmol of the complex was photoreduced to yellow iron(II) oxalate while the dish stood in the light${c.photoMmol > f.photoMmol + 0.01 ? ' and the crystals dried on the paper' : ''}`);
    else if (c.photoMmol > 0.02) flags.push(`the crystals turned yellow-green on the surface in the ${LIGHTS[s.light].label.toLowerCase()}: ${f2(c.photoMmol)} mmol photoreduced`);
    if (f.ethAdded > 0 && f.ethAdded >= 0.5 * (d.W0 * 1000)) flags.push(`${Math.round(f.ethAdded)} mL of ethanol added: a lot of potassium oxalate and sulphate came out with the product`);
    for (const w of s.washes) {
      if (w.kind === 'water') flags.push(`washed with ${w.ml} mL of water at room temperature — it dissolved ${f2(w.lossG)} g of the product`);
      else if (w.kind === 'icewater' && w.lossG > 0.15) flags.push(`${w.ml} mL of ice-cold water dissolved ${f2(w.lossG)} g of the product: use a few mL, or ethanol`);
    }
    if (!s.washes.length && f.mother.liquorG > 0 && c.sizeMm < 1.5) flags.push('not washed — the crystals are wet with mother liquor, which carries the excess oxalate and sulphate');
    if (ct.wet / Math.max(ct.total, 1e-6) > 0.03) flags.push(`weighed while still wet: ${f2(ct.wet)} g of the reading was solvent — the yield looks higher than it is`);
    if (c.dehFrac > 0.03) flags.push(`${pct(c.dehFrac)} of the water of crystallisation was lost${s.ovenMin ? ` in the oven (${s.ovenMin} min at 100 °C)` : ''}: the crystals are no longer the trihydrate`);
    if (ct.residue.k2ox > 0.03) flags.push(`${f2(ct.residue.k2ox)} g of potassium oxalate crystallised with the product (excess K₂C₂O₄ or too much ethanol)`);
    return flags;
  }

  /* ── The notebook ────────────────────────────────────────────────────── */
  function analyse(log, revealed, truth) {
    const last = (id) => [...log].reverse().find((r) => r.kind === 'reagent' && r.reagent === id) ?? null;
    const mo = last('mohr'); const ox = last('oxA'); const kx = last('kox');
    const prod = [...log].reverse().find((r) => r.kind === 'product') ?? null;
    const nFe = mo ? mo.reading / F.MM.mohr : null; const nK = kx ? kx.reading / F.MM.kox : null;
    const limiting = nFe === null || nK === null ? null : (nFe <= (2 * nK) / 3 ? REAGENTS.mohr.label : REAGENTS.kox.label);
    const theory = nFe === null || nK === null ? null : F.theoreticalG(nFe * 1000, nK * 1000);
    const out = { mohr: mo?.reading ?? null, oxA: ox?.reading ?? null, kox: kx?.reading ?? null, nFe, nK, limiting, theory, product: prod?.reading ?? null, yieldPct: null, revealed, truth: null };
    if (theory !== null && prod) out.yieldPct = (100 * prod.reading) / theory;
    if (revealed && truth) out.truth = truth;
    out.series = [{ name: 'recorded yield', points: log.filter((r) => r.kind === 'product').map((r, i) => [i + 1, theory ? (100 * r.reading) / theory : 0]) }];
    return out;
  }

  /* ── The status line: what the bench is saying now ───────────────────── */
  function statusOf(s) {
    if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone, title: s.message.title, detail: s.message.detail };
    const d = s.dish; const b = s.beaker;
    if (s.stage === 'weighing') {
      if (!canDissolve(s)) {
        const have = [s.loaded.mohr, s.loaded.oxA, s.loaded.kox].filter((x) => x > 0).length;
        const need = have === 0 ? 'Weigh the three solids' : `Weigh the remaining solid${have === 2 ? '' : 's'}`;
        return { key: 'weigh', tone: 'info', title: need, detail: 'About 5 g of Mohr’s salt, 2.5 g of oxalic acid and 3.5 g of potassium oxalate. Boat on the pan, tare it, scoop until the display is right, then note the mass and tip it into its beaker.' };
      }
      return { key: 'ready', tone: 'ok', title: 'All three solids are weighed', detail: `Choose the water for Mohr’s salt (${s.water} mL), light the plate if you like, and dissolve it with a few drops of dilute acid in the reaction beaker.` };
    }
    if (s.stage === 'cake') {
      const c = s.cake; const ct = F.contents(c);
      if (s.onGlass) return { key: 'on-glass', tone: 'info', title: 'The crystals are on the watch glass', detail: 'The display drifts down while there is solvent in them. Note the mass when it has stopped, not before.' };
      if (ct.wet / Math.max(ct.total, 1e-6) > 0.03) return { key: 'wet', tone: 'warn', title: 'The crystals are wet', detail: 'Wash them once with a little cold ethanol, then dry them: press them between filter paper and leave them in the air, out of the light. Weigh them dry.' };
      return { key: 'dry', tone: 'ok', title: 'The crystals are dry', detail: 'Tare the watch glass on the balance, transfer the crystals to it, and note the mass.' };
    }
    if (s.stage === 'beaker') {
      const v = s.world.bview;
      if (b.dry) return { key: 'dry-beaker', tone: 'bad', title: 'The beaker has boiled dry', detail: 'What is left has baked onto the glass. Start a fresh bench — and next time turn the plate down once it boils.' };
      if (v.foam > 0.95) return { key: 'froth', tone: 'bad', title: 'It is frothing over the rim', detail: 'Oxygen from the decomposing peroxide. Stop adding it and take the heat off; a hot beaker with iron(III) in it decomposes peroxide in seconds.' };
      if (b.h2o2 > 0.5 && b.tC > 55) return { key: 'hot-peroxide', tone: 'warn', title: `Peroxide in a ${Math.round(b.bulbC)} °C beaker`, detail: 'It is decomposing faster than it oxidises. Cool the beaker towards 40 °C, or wait until it has gone before heating.' };
      if (!b.added.oxA) return { key: 'dissolved', tone: 'ok', title: 'Mohr’s salt is dissolved', detail: 'Pour in the oxalic acid solution: ferrous oxalate comes down as a yellow precipitate.' };
      if (!b.added.kox) {
        if (v.yellowMmol > 1 && b.decants === 0) return { key: 'precipitate', tone: 'info', title: 'A yellow precipitate has formed', detail: b.digestS < 20 ? 'Heat it to boiling to coarsen the precipitate, then let it settle.' : v.turbid > 0.15 ? 'Let it settle, then pour off the clear liquid without disturbing it.' : 'It has settled. Pour off the clear liquid (decant), then wash the precipitate with hot water.' };
        if (b.decants > 0 && b.decants < 3) return { key: 'washing', tone: 'info', title: `Decanted ${b.decants} time${b.decants === 1 ? '' : 's'}`, detail: 'Add hot water, let the precipitate settle, and decant again. Sulphate and ammonium go down the sink with the liquid.' };
        return { key: 'ppt-ready', tone: 'ok', title: 'The precipitate is washed', detail: 'Pour in the potassium oxalate solution.' };
      }
      if (b.h2o2Added === 0) return { key: 'kox-in', tone: 'info', title: 'Potassium oxalate is in', detail: 'Warm the beaker to about 40 °C on the plate, then add hydrogen peroxide a little at a time, giving it time to react.' };
      if (v.yellowMmol > 0.3 && b.h2o2 < 0.1) return { key: 'oxidising', tone: 'info', title: 'Yellow solid is still there', detail: 'The peroxide is used up but there is iron(II) left. Add more, a little at a time, near 40 °C.' };
      if (v.yellowMmol > 0.3) return { key: 'reacting', tone: 'ok', title: 'The peroxide is reacting', detail: 'Yellow ferrous oxalate goes to brown iron(III) hydroxide and a green solution. Give it a minute between additions.' };
      if (v.brownMmol > 0.05) return { key: 'brown', tone: 'warn', title: 'Brown iron(III) hydroxide', detail: 'Heat to boiling and add oxalic acid solution, a little at a time, until it dissolves to a clear green solution.' };
      return { key: 'clear', tone: 'ok', title: 'A clear green solution', detail: `About ${beakerLevelMl(s)} mL. Filter it hot into the evaporating dish — and do not add more oxalic acid than it needs.` };
    }
    const v = F.dishView(d);
    if (s.stage === 'onBath') {
      if (d.nC * F.MM.prod > 0.3 && d.tC > 60) return { key: 'crust', tone: 'bad', title: 'Crystals are forming in the hot dish', detail: 'It has been evaporated further than the crystallisation point: add a little water, or take it off the bath now.' };
      if (v.turbid > 0.06) return { key: 'turbid', tone: 'warn', title: 'The solution in the dish is cloudy', detail: 'There is undissolved iron(II) oxalate or iron(III) hydroxide in it: it was not filtered. It will end up in the crystals.' };
      if (s.plate === 0 && s.bathC < 70) return { key: 'cold-bath', tone: 'info', title: 'The plate is off', detail: 'The bath has cooled to below 70 °C and the dish will stop evaporating.' };
      return { key: 'heating', tone: 'ok', title: `Concentrating: ${f1(d.bathS / 60)} min on the bath`, detail: `About ${levelMl(s)} mL left. Dip the glass rod from time to time: take the dish off the bath when crystals appear on it within seconds.` };
    }
    if (d.nC * F.MM.prod > 0.05) return { key: 'growing', tone: 'ok', title: `Crystals: ${f2(d.nC * F.MM.prod)} g so far`, detail: s.light === 'dark' ? 'They are still growing while the dish cools. Leave it until the dish is at room temperature.' : 'They are growing — but the dish is standing in the light.' };
    return { key: 'cooling', tone: 'info', title: `The dish is cooling: ${Math.round(d.bulbC)} °C`, detail: 'Nothing has crystallised yet: a solution can stay clear and supersaturated for a while. Be patient, add a little ethanol, or scratch the dish with the rod.' };
  }

  const INITIAL = finish({ ...SETUP(), ...BENCH(), timeScale: 1, benchNo: 1, log: [], analysis: analyse([], false, null) });

  /* ── The store ───────────────────────────────────────────────────────── */
  const useStore = create((set, get) => {
    const commit = (s) => finish({ ...s, stage: machine.state });
    const beakerOnly = (s, key) => (s.stage === 'beaker' ? null : refuse(s, key, 'The reaction beaker is not on the bench', s.stage === 'weighing' ? 'Weigh the solids and dissolve Mohr’s salt first.' : 'The solution has gone on to the dish. Use a fresh bench to start again.'));
    const pourable = (s, key) => (s.beaker && s.beaker.dry ? refuse(s, key, 'The beaker has boiled dry', 'There is nothing to add to: what is left has baked onto the glass.') : null);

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
      setWater: (v) => set((s) => (s.stage === 'weighing' ? finish({ ...s, ...quiet(s), water: Math.max(10, Math.min(30, Math.round(v))) }) : s)),
      setPlate: (v) => set((s) => finish({ ...s, ...quiet(s), plate: Math.max(0, Math.min(PLATE_MAX, Math.round(v / 5) * 5)) })),
      setCooling: (cooling) => set((s) => (COOLINGS[cooling] ? finish({ ...s, ...quiet(s), cooling }) : s)),
      setLight: (light) => set((s) => (LIGHTS[light] ? finish({ ...s, ...quiet(s), light }) : s)),
      setTimeScaleStr: (v) => set({ timeScale: Number(v) }),
      setWashKind: (washKind) => set((s) => (WASHES[washKind] ? { ...s, ...quiet(s), washKind } : s)),
      setWashMl: (v) => set((s) => ({ ...s, ...quiet(s), washMl: Math.max(1, Math.min(30, Math.round(v))) })),

      /* The balance. */
      toggleBoat: () => set((s) => finish({ ...s, ...quiet(s), pan: onPan(s, 'boat') ? s.pan.filter((x) => x !== 'boat') : [...s.pan, 'boat'] })),
      toggleGlass: () => set((s) => finish({ ...s, ...quiet(s), pan: onPan(s, 'glass') ? s.pan.filter((x) => x !== 'glass') : [...s.pan, 'glass'] })),
      tare: () => set((s) => finish({ ...s, ...quiet(s), bal: tareBalance(s.bal) })),
      scoop: () => set((s) => {
        if (s.stage !== 'weighing') return refuse(s, 'scoop-late', 'The solids are already weighed', 'Weighing is done: use a fresh bench to start again.');
        if (!onPan(s, 'boat')) return refuse(s, 'scoop-no-boat', 'Put the boat on the pan first', 'The solid goes into the boat, on the balance, so that the display shows how much has gone in.');
        const have = reagentOfBoat(s);
        if (have && have !== s.reagent) return refuse(s, 'scoop-mixed', `The boat already holds ${REAGENTS[have].label}`, 'Tip it into its beaker first: with two solids in one boat you cannot say how much of each there is.');
        const r = REAGENTS[s.reagent];
        if (s.loaded[r.key] > 0) return refuse(s, 'scoop-twice', `${r.label} is already weighed`, 'One weighing of each solid. Start a fresh bench to weigh again.');
        const g = spatulaPortion(s.spoon, seed, s.adds);
        const boat = addSample(s.objects.boat, g, { label: r.name, rho: r.rho });
        boat.parts = boat.parts.map((p) => (p.id === 'sample' ? { ...p, reagent: s.reagent } : p));
        return finish({ ...s, ...quiet(s), objects: { ...s.objects, boat }, adds: s.adds + 1 });
      }),
      /** Note the mass on the display and tip the boat into its beaker. */
      tipIn: () => set((s) => {
        const have = reagentOfBoat(s);
        if (!have) return refuse(s, 'tip-empty', 'Nothing in the boat', 'Put the boat on the pan and scoop some of the solid into it.');
        if (!onPan(s, 'boat')) return refuse(s, 'tip-off-pan', 'Note the mass with the boat on the pan', 'Put it back on the pan, wait for the display to settle, then note the mass and tip it.');
        const r = REAGENTS[have]; const rd = display(s); const o = s.objects.boat;
        const g = sampleOf(o) * 0.997;                                         // a little stays on the boat
        const row = { id: `${s.log.length}-${have}`, bench: s.benchNo, kind: 'reagent', reagent: have, what: r.label, reading: rd.value, tareG: Number(s.bal.tareG.toFixed(2)), stable: rd.stable, note: [!rd.stable ? 'display not settled when noted' : '', s.bal.tareG === 0 ? 'boat not tared' : ''].filter(Boolean).join('; ') };
        const log = [...s.log, row];
        const boat = { ...o, parts: o.parts.filter((p) => p.id !== 'sample') };
        const next = { ...s.loaded, [r.key]: s.loaded[r.key] + g };
        const left = Object.values(next).filter((x) => x === 0).length;
        return finish({
          ...s, ...say(s, 'tipped', 'ok', `${r.label}: ${f2(rd.value)} g noted and tipped in`, left ? `${left} solid${left === 1 ? '' : 's'} still to weigh: tare the boat again.` : 'All three are in. Set the water, then dissolve Mohr’s salt.'),
          log, analysis: analyse(log, false, null), objects: { ...s.objects, boat }, pan: s.pan.filter((x) => x !== 'boat'), loaded: next, boatNoTare: s.boatNoTare || s.bal.tareG === 0,
        });
      }),
      tipBack: () => set((s) => {
        const o = s.objects.boat;
        if (!reagentOfBoat(s)) return s;
        return finish({ ...s, ...quiet(s), objects: { ...s.objects, boat: { ...o, parts: o.parts.filter((p) => p.id !== 'sample') } } });
      }),

      /* The reaction beaker. */
      dissolve: () => set((s) => {
        if (s.stage !== 'weighing') return s;
        if (!canDissolve(s)) return refuse(s, 'dissolve-early', 'Weigh all three solids first', 'Mohr’s salt, the oxalic acid and the potassium oxalate: the beaker is made up from the masses you noted.');
        if (!machine.send('DISSOLVE', { mohr: s.loaded.mohr, oxA: s.loaded.oxA, kox: s.loaded.kox })) return s;
        const beaker = F.newBeaker({ moG: s.loaded.mohr, oxG: s.loaded.oxA, koxG: s.loaded.kox, waterMl: s.water, drops: 5, roomC: ROOM_C });
        return commit({ ...s, ...say(s, 'dissolved-in', 'ok', `Mohr’s salt dissolved in ${s.water} mL of water and 5 drops of dilute sulphuric acid`, 'The oxalic acid and the potassium oxalate are each in their own small beaker, made up in water.'), beaker });
      }),
      pourBottle: (which) => set((s) => {
        const no = beakerOnly(s, 'pour-no'); if (no) return no;
        const dry = pourable(s, 'pour-dry'); if (dry) return dry;
        const bot = s.beaker.bottles[which];
        if (!bot) return s;
        if (bot.used) return refuse(s, 'pour-twice', 'That solution is already in', 'It has all gone into the beaker.');
        const beaker = F.pourBottle(s.beaker, which, ROOM_C);
        const text = which === 'oxA' ? ['The oxalic acid solution is in', 'A yellow precipitate of ferrous oxalate forms at once. Heat to boiling to make it coarse.'] : ['The potassium oxalate solution is in', 'Warm the beaker to about 40 °C and add hydrogen peroxide a little at a time.'];
        return finish({ ...s, ...say(s, `poured-${which}`, 'ok', text[0], text[1]), beaker });
      }),
      addH2O2: (ml) => set((s) => {
        const no = beakerOnly(s, 'h2o2-no'); if (no) return no;
        const dry = pourable(s, 'h2o2-dry'); if (dry) return dry;
        if (!s.beaker.added.kox) return refuse(s, 'h2o2-early', 'Add the potassium oxalate first', 'The peroxide oxidises the ferrous oxalate in the presence of excess oxalate; without it the iron(III) just precipitates as the hydroxide.');
        return finish({ ...s, ...say(s, 'h2o2', 'info', `${ml} mL of 20-volume hydrogen peroxide added`, 'Give it a minute to react before the next one: it is used up as fast as the iron(II) is there to take it.'), beaker: F.addH2O2(s.beaker, ml, ROOM_C) });
      }),
      addSatOx: (ml) => set((s) => {
        const no = beakerOnly(s, 'ox-no'); if (no) return no;
        const dry = pourable(s, 'ox-dry'); if (dry) return dry;
        return finish({ ...s, ...say(s, 'satox', 'info', `${ml} mL of saturated oxalic acid solution added`, 'The brown iron(III) hydroxide dissolves slowly: it needs time, and heat, before you add more.'), beaker: F.addSatOx(s.beaker, ml, ROOM_C) });
      }),
      addHotWater: (ml) => set((s) => {
        const no = beakerOnly(s, 'water-no'); if (no) return no;
        const dry = pourable(s, 'water-dry'); if (dry) return dry;
        return finish({ ...s, ...say(s, 'hot-water', 'info', `${ml} mL of hot water added`, 'Let the solid settle, then decant it again.'), beaker: F.addWater(s.beaker, ml, true, ROOM_C) });
      }),
      /** Pour off the liquid over the settled solid, leaving a few mL behind. */
      decant: () => set((s) => {
        const no = beakerOnly(s, 'decant-no'); if (no) return no;
        const b = s.beaker;
        if (b.V <= F.SHELF.heelMl + 0.5) return refuse(s, 'decant-empty', 'There is nothing to pour off', 'Only the damp solid is left in the beaker.');
        const v = F.beakerView(b);
        if (v.solidsMmol < 0.2) return refuse(s, 'decant-clear', 'There is no solid to keep', 'Everything in the beaker is dissolved: pouring it off would throw the product away.');
        const d = F.decant(b);
        return finish({ ...s, ...say(s, 'decanted', 'ok', `Decanted: ${f1(b.V - d.V)} mL poured off`, `${f1(d.V)} mL left with the solid. ${v.turbid > 0.15 ? 'It was still cloudy: some of the solid went with it.' : 'It was clear.'}`), beaker: d });
      }),
      /** A strip of pH paper in the liquid; the colour is read against the chart to the half unit and written in the notebook. */
      phPaper: () => set((s) => {
        const no = beakerOnly(s, 'paper-no'); if (no) return no;
        const r = F.phPaper(s.beaker, seed, s.papers);
        const row = { id: `${s.log.length}-ph`, bench: s.benchNo, kind: 'ph', what: 'pH paper in the beaker', reading: r.pH, appearance: `${paperWord(r.pH)} paper`, conditions: `${Math.round(s.beaker.bulbC)} °C, ${beakerLevelMl(s)} mL`, note: '' };
        const log = [...s.log, row];
        return finish({ ...s, ...say(s, 'ph', 'ok', `pH paper: ${f1(r.pH)}`, `${paperWord(r.pH)[0].toUpperCase()}${paperWord(r.pH).slice(1)} against the chart; written in the notebook. The paper reads to the nearest half unit.`), log, papers: s.papers + 1, analysis: analyse(log, false, null) });
      }),
      /** Pour the beaker into the evaporating dish on the bath, through a fluted filter paper or straight in. */
      toDish: (filter) => set((s) => {
        const no = beakerOnly(s, 'dish-no'); if (no) return no;
        const b = s.beaker;
        if (b.V < 5) return refuse(s, 'dish-small', 'There is too little liquid', 'Under 5 mL cannot be filtered or concentrated. Add water to the beaker and start from a solution.');
        if (!machine.send('TRANSFER', { ml: b.V })) return s;
        const v = F.beakerView(b);
        const dish = F.toDish(b, { filter });
        const prep = {
          lost: { ...dish.lost }, lostMl: b.lostMl, h2o2Added: b.h2o2Added, h2o2Wasted: b.h2o2Wasted, foamMax: b.foamMax, oxBurnt: b.oxBurnt, dry: b.dry, decants: b.decants,
          so4: b.mmol.SO4, addMaxC: b.addMaxC, wastedWarm: b.wastedWarm, pH: v.pH, n0: b.n0, yellow: v.yellowMmol, brown: v.brownMmol, filter, feox: dish.tot.FeOx * 1000, feNot: dish.rest.FeNot, feOther: dish.feOther, V: b.V, satOxMl: b.added.satOx, h2o2Ml: b.added.h2o2,
        };
        return commit({ ...s, ...say(s, filter ? 'filtered-hot' : 'poured-in', 'ok', filter ? 'Filtered hot into the evaporating dish' : 'Poured into the evaporating dish', filter ? 'Whatever solid was left stays on the paper; a little liquor is lost in its folds. Concentrate it on the bath.' : 'Everything went in, solid and liquid. Concentrate it on the bath.'), beaker: null, dish, prep });
      }),

      /* The bath and the dish. */
      place: () => set((s) => {
        if (s.stage === 'onBath') return s;
        if (s.stage === 'cake') return refuse(s, 'place-late', 'The solution has been filtered', 'The crystals are on the paper. Use a fresh bench to start again.');
        if (s.stage !== 'standing') return refuse(s, 'place-no', 'There is no dish yet', 'Make the green solution in the beaker and transfer it first.');
        if (!machine.send('PLACE')) return s;
        return commit({ ...s, ...quiet(s), lifted: null });
      }),
      lift: () => set((s) => {
        if (s.stage !== 'onBath') return refuse(s, 'lift-no', 'The dish is not on the bath', 'There is nothing to lift.');
        if (!machine.send('LIFT')) return s;
        const rod = F.rodTest(s.dish);
        return commit({ ...s, ...say(s, 'lifted', 'ok', 'The dish is off the bath', 'Choose how it cools, and where it stands. Crystals take time, and the complex does not like light.'), lifted: { look: rod.look, tC: s.dish.tC, evapMl: s.dish.evapKg * 1000, at: s.elapsed } });
      }),
      /** Dip the glass rod, lift it out, watch the drop for fifteen seconds. */
      rodTest: () => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'rod-no', 'There is no dish to test', 'Transfer the green solution to the dish first.');
        const r = F.rodTest(s.dish);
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
        if (!s.dish || s.stage === 'cake') return refuse(s, 'scratch-no', 'There is no dish to scratch', 'Transfer the green solution to the dish first.');
        if (s.dish.nC > 1e-6) return refuse(s, 'scratch-have', 'There are crystals in the dish already', 'Scratching only matters in a clear solution that is supersaturated and will not start.');
        return finish({ ...s, ...say(s, 'scratched', 'info', 'The dish is scratched with the glass rod', 'The rough glass is a surface for the first crystal to form on.'), dish: F.scratch(s.dish), scratched: true });
      }),
      addWaterDish: (ml) => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'dwater-no', 'There is no dish to add water to', 'Transfer the green solution to the dish first.');
        return finish({ ...s, ...say(s, 'watered', 'info', `${ml} mL of water added to the dish`, 'Crystals in the hot dish dissolve again, and the dish evaporates it all over.'), dish: F.addWaterDish(s.dish, ml, ROOM_C), dishWater: s.dishWater + ml });
      }),
      addEthanol: (ml) => set((s) => {
        if (!s.dish || s.stage === 'cake') return refuse(s, 'eth-no', 'There is no dish to add ethanol to', 'Transfer the green solution to the dish first.');
        return finish({ ...s, ...say(s, 'ethanol', 'info', `${ml} mL of ethanol added`, 'The salt is far less soluble in ethanol than in water: it comes out as the dish cools. A lot of it brings other salts out too.'), dish: F.addEthanol(s.dish, ml, ROOM_C), ethAdded: s.ethAdded + ml });
      }),
      /** Leave the bench alone for `min` minutes. */
      wait: (min) => set((s) => {
        if (s.stage === 'weighing') return refuse(s, 'wait-no', 'Nothing is happening yet', 'Weigh the solids and dissolve Mohr’s salt first.');
        let x = { ...s, ...quiet(s) }; let left = min * 60; const h = s.stage === 'onBath' ? 5 : s.stage === 'beaker' ? 10 : 30;
        while (left > 1e-9) { const d = Math.min(h, left); left -= d; x = stepBench(x, d, { balance: false }); }
        x = { ...x, bal: stepBalance(x.bal, panItems(x.objects, x.pan), 0.5) };
        return finish(x);
      }),

      /* Isolation. */
      filter: () => set((s) => {
        if (s.stage === 'onBath') return refuse(s, 'filter-hot', 'Take the dish off the bath first', 'Crystals come out as it cools; filtering the hot liquor would take nothing.');
        if (s.stage !== 'standing') return refuse(s, 'filter-no', 'There is no dish to filter', 'Transfer the green solution to the dish first.');
        if (s.dish.nC * F.MM.prod < 0.02) return refuse(s, 'filter-empty', 'There are no crystals to filter', 'The dish holds a clear solution. Leave it to cool, scratch it with the rod, add ethanol, or put it back on the bath if it is too dilute.');
        const eqG = equilibriumCrystals(F.composition(s.dish).solute, s.dish.tot, s.dish.W0, ROOM_C) * F.MM.prod;
        if (!machine.send('FILTER', { crystals: true })) return s;
        const cake = F.filterCake(s.dish, ROOM_C);
        const v = F.dishView(s.dish);
        const filtered = {
          dish: s.dish, tC: s.dish.tC, leftG: Math.max(0, eqG - s.dish.nC * F.MM.prod), mother: cake.mother, turbid: v.turbid, crystalsHotS: s.dish.crystalsHotS, dehHot: s.dish.dehHot,
          rodAtLift: s.lifted?.look ?? 'none', photoMmol: s.dish.photoMmol, ethAdded: s.ethAdded, W0: s.dish.W0,
        };
        return commit({ ...s, ...say(s, 'filtered', 'ok', 'Filtered through the Buchner funnel', `${cake.crystalG.toFixed(2)} g of crystals on the paper, wet with mother liquor. Wash them with a little cold ethanol.`), cake, filtered, dish: null, washes: [], ovenMin: 0, pressed: 0, onGlass: false });
      }),
      wash: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'wash-no', 'There are no crystals on the paper', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'wash-glass', 'The crystals are on the watch glass', 'Wash them on the paper, before they are weighed.');
        const before = s.cake.crystalG;
        const cake = F.washCake(s.cake, s.washKind, s.washMl);
        const w = { kind: s.washKind, ml: s.washMl, lossG: before - cake.crystalG };
        return finish({ ...s, ...say(s, 'washed', 'ok', `Washed with ${s.washMl} mL of ${WASHES[s.washKind].label.toLowerCase()}`, 'Suck it dry, then press the crystals between filter paper.'), cake, washes: [...s.washes, w] });
      }),
      press: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'press-no', 'There are no crystals to press', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'press-glass', 'The crystals are on the watch glass', 'Press them on the paper, before they are weighed.');
        return finish({ ...s, ...say(s, 'pressed', 'ok', 'Pressed between folds of filter paper', 'Most of the liquid is taken up by the paper. Leave the crystals in the air to dry the rest — in the dark.'), cake: F.dryCake(s.cake, 'press'), pressed: s.pressed + 1 });
      }),
      oven: (min) => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'oven-no', 'There are no crystals to dry', 'Filter the dish first.');
        if (s.onGlass) return refuse(s, 'oven-glass', 'The crystals are on the watch glass', 'Dry them on the paper, before they are weighed.');
        return finish({ ...s, ...say(s, 'ovened', 'warn', `${min} min in the oven at 100 °C`, 'Dry, quickly — and what else did the heat do to them?'), cake: F.dryCake(s.cake, 'oven', min, s.light), ovenMin: s.ovenMin + min, elapsed: s.elapsed + min * 60 });
      }),
      /** Spread the crystals on the watch glass that is on the pan. */
      transfer: () => set((s) => {
        if (s.stage !== 'cake') return refuse(s, 'transfer-no', 'There are no crystals to weigh', 'Filter the dish first.');
        if (!onPan(s, 'glass')) return refuse(s, 'transfer-no-glass', 'Put the watch glass on the pan first', 'Tare it, then spread the crystals on it, so the display shows the crystals alone.');
        const g = s.objects.glass; const total = F.contents(s.cake).total;
        const objects = { ...s.objects, glass: { ...g, parts: [g.parts[0], { id: 'sample', label: 'crystals', m: total, rho: 1.9, gain: 0 }] } };
        return finish({ ...s, ...say(s, 'transferred', 'ok', 'The crystals are on the watch glass', 'Let the display settle.'), onGlass: true, objects });
      }),
      noteProduct: () => set((s) => {
        if (!s.onGlass || !onPan(s, 'glass')) return refuse(s, 'note-no', 'Nothing to note', 'Spread the crystals on the watch glass on the pan first.');
        const rd = display(s);
        const flags = flagsFor(s);
        if (!rd.stable) flags.unshift('the display had not settled when the mass was noted');
        const c = s.cake; const f = s.filtered; const p = s.prep;
        const how = [`${Math.max(0, p.decants - 1)} decant wash${p.decants === 2 ? '' : 'es'}`, `${p.h2o2Ml} mL H₂O₂`, p.filter ? 'filtered hot' : 'not filtered', `${f1(f.dish.bathS / 60)} min on the bath`, f.rodAtLift === 'crystals' ? 'rod test positive' : f.rodAtLift === 'faint' ? 'rod test faint' : 'rod test negative', COOLINGS[s.cooling].label.toLowerCase(), `${LIGHTS[s.light].label.toLowerCase()}`, s.ethAdded ? `${s.ethAdded} mL ethanol` : 'no ethanol', s.washes.length ? s.washes.map((w) => `${w.ml} mL ${WASHES[w.kind].label.toLowerCase()}`).join(' + ') : 'not washed', s.ovenMin ? `oven ${s.ovenMin} min` : 'air-dried'].join(', ');
        const row = { id: `${s.log.length}-p`, bench: s.benchNo, kind: 'product', what: 'crystals', reading: rd.value, appearance: F.crystalWords(c), conditions: how, note: flags.join('; '), stable: rd.stable };
        const log = [...s.log, row];
        return finish({ ...s, ...say(s, 'noted-product', 'ok', `${f2(rd.value)} g noted`, 'Calculate the theoretical yield and the percentage yield from the masses in the notebook.'), log, analysis: analyse(log, false, null), revealed: false, truth: null });
      }),

      /* The notebook. */
      reveal: () => set((s) => {
        const prod = [...s.log].reverse().find((r) => r.kind === 'product');
        if (!prod || !s.cake) return finish({ ...s, ...say(s, 'need-product', 'warn', 'Nothing to open yet', 'Weigh the crystals and note the mass first.') });
        const f = s.filtered; const p = s.prep; const c = s.cake; const ct = F.contents(c); const g = F.MM.prod / 1000;
        const nFe = (s.loaded.mohr / F.MM.mohr) * 1000; const nK = (s.loaded.kox / F.MM.kox) * 1000;
        const theory = F.theoreticalG(nFe, nK);
        const before = (p.lost.decant + p.lost.fines + p.lost.froth + p.lost.baked + p.lost.paper + p.lost.left) * g;
        const shortK = Math.max(0, nFe - (2 * nK) / 3) * g;
        const feNot = Math.max(0, p.feNot * g - shortK);
        const feOther = Math.max(0, p.feOther) * g;
        const crystalsFormed = f.dish.nC * 1000 * g;
        const photo = f.photoMmol * g;
        const dissolvedLeft = Math.max(0, p.feox * g - crystalsFormed - photo);
        const surf = c.photoMmol * g;
        const deh = Math.max(0, crystalsFormed - c.washLossG - ct.crystal - surf);
        const rows = [
          ['iron weighed, as K₃[Fe(C₂O₄)₃]·3H₂O', nFe * g],
          ['short of potassium oxalate (1.5 mol per mol of iron are needed)', -shortK],
          ['iron lost before the dish: left dissolved in the supernatant, fines poured off, froth, filter paper, baked on', -before],
          ['iron(III) that did not become the tris(oxalato) complex', -feNot],
          ['iron that is not the complex: solid carried over, iron(II) in the liquor', -feOther],
          ['still dissolved in the mother liquor', -dissolvedLeft],
          ['reduced by light', -(photo + surf)],
          ['dissolved by the wash', -c.washLossG],
          ['water of crystallisation driven off', -deh],
          ['mother liquor and other salts dried onto the crystals', ct.total - ct.crystal],
        ];
        const other = ct.total - rows.reduce((a, [, v]) => a + v, 0);
        if (Math.abs(other) > 0.03) rows.push(['rounding, and what the books do not balance', other]);
        const truth = { mohr: s.loaded.mohr, oxA: s.loaded.oxA, kox: s.loaded.kox, theory, prod: ct.k3True, total: ct.total, purity: ct.purity, wet: ct.wet, sizeMm: c.sizeMm, loss: rows, other };
        return finish({ ...s, ...quiet(s), revealed: true, truth, analysis: analyse(s.log, true, truth) });
      }),
      clearRows: () => set((s) => finish({ ...s, ...quiet(s), log: [], revealed: false, truth: null, analysis: analyse([], false, null) })),
      reset: () => {
        machine.reset();
        set((s) => {
          const base = { ...SETUP(), ...BENCH(), boatNoTare: false, timeScale: s.timeScale, benchNo: s.benchNo + 1, log: s.log, analysis: analyse(s.log, false, null) };
          return finish(base);
        });
      },
    };
  });

  return {
    useStore, machine,
    engine: { statusOf, flagsFor, analyse, crystalsG, display, boatSample, reagentOfBoat, canDissolve, heated, liquorMl, levelMl, beakerLevelMl, onPan, computeWorld, stepBench, daysIn },
  };
}
