/** XII-CHE-E02 — two cations. */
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

const v = verifier('XII-CHE-E02');
get().reset(); get().clearNotebook(); get().setSpeed(0);
develop({ spray: 'ferrocyanide' });
v.check(bands(get()).every((b) => b.developed), 'ferrocyanide brings out both iron and copper');
const rows = measure();
v.close(rows.find((r) => r.component === 'Fe³⁺').rf, 0.86, 0.03, 'Fe³⁺');
v.close(rows.find((r) => r.component === 'Cu²⁺').rf, 0.30, 0.03, 'Cu²⁺');
v.check(!get().analysis.flags.length, `careful work is not faulted (${get().analysis.flags.join(' | ')})`);
get().clearNotebook(); develop({ sample: 'nickelCobalt', spray: 'dmg' });
v.check(bands(get()).filter((b) => b.developed).length === 1, 'dimethylglyoxime shows only nickel');
measure(); v.check(/overlap/.test(get().analysis.flags.join(' ')), 'cobalt and nickel are not separated');
get().clearNotebook(); get().newStrip(); get().setSample('copperIron'); get().spot(); get().hang(); get().advance(600); get().lift(); get().mark(); get().setSpray('ammonia'); get().sprayStrip(); measure();
v.check(/wet or twice/.test(get().analysis.flags.join(' ')), 'spraying a wet strip smears it');
v.done();
