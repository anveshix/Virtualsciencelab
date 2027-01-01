/** XII-CHE-E01 — pigments. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { bands, resolved } from '../../../../shared/chromatography/physics.js';
import { useLab } from './engine/useStrip.js';

const get = () => useLab.getState();
const snap = (v) => +(Math.round(v / 0.05) * 0.05).toFixed(2);
/** Spot, hang, run, lift, mark, dry. */
const develop = ({ sample, solvent, minutes = 12, spotting = 'dabs', lid = 'on', markDelay = 0, spray } = {}) => {
  get().newStrip(); if (sample) get().setSample(sample); if (solvent) get().setSolvent(solvent); get().setSpotting(spotting); get().setLid(lid);
  get().spot(); get().hang(); get().advance(minutes * 60); get().lift(); get().advance(markDelay); get().mark(); get().dryStrip(); get().advance(90);
  if (spray) { get().setSpray(spray); get().sprayStrip(); }
};
/** Read the front, then every band, off the ruler. */
const measure = () => {
  get().setCursor(snap((get().pencil ?? get().frontAtLift) - get().spotLine)); get().readFront();
  return bands(get()).map((b) => { get().setCursor(snap(b.d)); return get().record(); });
};

const v = verifier('XII-CHE-E01');
get().reset(); get().clearNotebook(); get().setSpeed(0);
v.check(get().record() === null, 'nothing to measure on a plain strip');
develop(); v.check(resolved(get()), 'five pigments separate');
const rows = measure();
v.check(rows.length === 5 && rows.every((r) => r.component !== '?'), 'each band is found');
const want = { Carotene: 0.95, Pheophytin: 0.83, Xanthophyll: 0.71, 'Chlorophyll a': 0.65, 'Chlorophyll b': 0.45 };
v.check(rows.every((r) => Math.abs(r.rf - want[r.component]) <= 0.03), `Rf values agree (${rows.map((r) => r.rf).join(', ')})`);
v.check(!get().analysis.flags.length, `careful work is not faulted (${get().analysis.flags.join(' | ')})`);
develop({ minutes: 6 }); measure();
v.check(Math.abs(get().analysis.parts.find((p) => p.name === 'Chlorophyll b').rf - 0.45) <= 0.02, 'a shorter run gives the same Rf');
v.check(/overlap/.test(get().analysis.flags.join(' ')), 'but on so short a run xanthophyll and chlorophyll a are not yet apart');
const faults = (opts) => { get().clearNotebook(); develop(opts); measure(); return get().analysis.flags.join(' | '); };
v.check(/marked late/.test(faults({ markDelay: 60 })), 'a late pencil mark is named');
v.check(get().rows[0].rf > 0.96, 'and raises Rf');
v.check(/left open/.test(faults({ lid: 'off' })), 'an open jar is named');
v.check(/big drop/.test(faults({ spotting: 'drop', minutes: 4 })) && /overlap/.test(get().analysis.flags.join(' ')), 'a big drop smears into its neighbours');
v.check(/suits the other/.test(faults({ solvent: 'acetoneHcl' })), 'the ion solvent is the wrong one for pigments');
get().clearNotebook(); get().newStrip(); get().setSample('spinach'); get().setLevel(2.5); get().spot(); get().hang(); get().advance(400);
v.check(bands(get()).every((b) => b.opacity === 0), 'with the spot under the solvent nothing is left to measure');
get().lift(); get().setCursor(3); get().readFront(); get().record(); v.check(get().rows.at(-1).component === '?', 'and what is measured then is nothing');
v.done();
