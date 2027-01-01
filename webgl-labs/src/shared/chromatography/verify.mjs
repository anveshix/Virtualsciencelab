/** shared/chromatography — capillary climb, Rf that does not depend on the run, washing off, evaporation. */
import { verifier } from '../station/verifyKit.mjs';
import { analyse, bands, front, resolved, seenFront, submerged } from './physics.js';

const v = verifier('shared/chromatography');
const s = { sample: 'spinach', solvent: 'petAcetone', level: 1, spotLine: 2, spotting: 'dabs', lidOpen: false, lidEver: false, strip: 'running', runS: 720, outS: 0, washS: 0, pencil: null, frontAtLift: 0, sprays: [], smear: false };
v.check(front(s) > 10 && front(s) < 11.5, `about 10 cm in twelve minutes (${front(s).toFixed(1)} cm)`);
v.check(front({ ...s, runS: 2880 }) < PAPER_LIMIT(), 'the front stops at the top');
function PAPER_LIMIT() { return 15; }
const rf = (x) => bands(x).map((b) => b.d / (front(x) - x.spotLine));
const early = rf({ ...s, runS: 200 }); const late = rf(s);
v.check(late.every((r, i) => Math.abs(r - early[i]) < 1e-9), 'Rf is the same for a short run and a long one');
v.check(late[0] > 0.9 && late.at(-1) < 0.5, 'carotene near the front, chlorophyll b behind');
v.check(resolved(s), 'small spots separate');
v.check(!resolved({ ...s, spotting: 'drop', runS: 120 }), 'a big drop overlaps on a short run');
v.check(submerged({ ...s, level: 2 }) && bands({ ...s, level: 2, washS: 60 }).every((b) => b.opacity === 0), 'a drowned spot washes away');
const out = { ...s, strip: 'out', frontAtLift: 10, outS: 40 };
v.check(seenFront(out) < 10 && seenFront({ ...out, pencil: 10 }) === 10, 'an unmarked front creeps back; a pencilled one stays');
v.check(bands({ ...s, sample: 'copperIron', solvent: 'petAcetone' }).every((b) => b.d < 1), 'ions hardly move in a non-polar solvent');
const a = analyse([{ component: 'Carotene', rf: 0.94, truth: {} }, { component: 'Carotene', rf: 0.96, truth: {} }, { component: '?', rf: 0.1, truth: { stray: true } }]);
v.check(a.parts.length === 1 && Math.abs(a.parts[0].rf - 0.95) < 1e-9 && a.flags.length === 1, 'means by component; strays are named, not averaged');
v.done();
