/** The imaging kit against the formulas it must never use: thin lenses, the mirror formula, the addition of powers, the gap, and the colour of glass. */
import { verifier } from '../station/verifyKit.mjs';
import { glassAt, imagesOf, makeLens, mirrorAt, natureOf, pairAt, radiusFor, thinCombo, nAt, CROWN } from './physics.js';

const v = verifier('imaging kit');
const lensView = (def, nm = 589) => { const G = glassAt(def, 0, 0, nm); return { seq: G.pass(1), reach: -def.t / 2, h0: 0, semi: def.ap, dir: 1, xE: 0 }; };

/* The lens maker: the faces it returns give the focal length asked for. */
for (const f of [10, 15, 20, 30, -20, -30]) {
  const L = makeLens({ f, t: 0.5, ap: 1.5 }); v.close(glassAt(L, 0).fParaxial(), f, 1e-6 * Math.abs(f), `faces solved for f = ${f}: paraxial focal length`);
}
v.check(radiusFor(15, 1.5168, 0.5) > 15 && radiusFor(-15, 1.5168, 0.5) > 15, 'R > f for glass of index 1.52');

/* A thin-ish lens stopped down: 1/v + 1/u = 1/f within the aberration. */
const thin = makeLens({ f: 15, t: 0.3, ap: 0.8 }); const tv = lensView(thin);
for (const u of [60, 40, 30, 22]) {
  const im = imagesOf(tv, u); const w = (u * 15) / (u - 15);
  v.close(im.real.v, w, 0.01 * w + 0.15, `real image at u = ${u}: v = ${im.real.v.toFixed(2)} (formula ${w.toFixed(2)})`);
  v.close(im.real.m, -w / u, 0.02 * (w / u) + 0.01, `and m = −v/u = ${im.real.m.toFixed(3)}`);
}
/* Opened up it is not quite the formula: the rim pulls the sharpest picture in. */
const wide = makeLens({ f: 15, t: 0.6, ap: 2.6 }); const w30 = imagesOf(lensView(wide), 30).real.v;
v.check(w30 < 30 && w30 > 27.5, `the whole of a fat lens gives v = ${w30.toFixed(2)} at u = 30, a little under 30`);
v.check(imagesOf(lensView(wide), 30).real.rho > imagesOf(tv, 30).real.rho, 'and a blurrier picture than the stopped-down one');

/* Where the image of a lens is, by region. */
const L15 = makeLens({ f: 15, t: 0.4, ap: 1.4 }); const V = lensView(L15); const at = (u) => imagesOf(V, u);
const nat = (u) => natureOf(at(u), u, 15);
v.check(nat(60).kind === 'real' && nat(60).orient === 'inverted' && nat(60).size === 'diminished', 'beyond 2F: real, inverted, diminished');
v.check(nat(30).kind === 'real' && nat(30).orient === 'inverted' && nat(30).size === 'same size', 'at 2F: real, inverted, the same size');
v.check(nat(22).kind === 'real' && nat(22).orient === 'inverted' && nat(22).size === 'enlarged', 'between F and 2F: real, inverted, enlarged');
v.check(nat(15).kind === 'none', 'at F: no image anywhere');
v.check(nat(10).kind === 'virtual' && nat(10).orient === 'erect' && nat(10).size === 'enlarged', 'inside F: virtual, erect, enlarged');
v.close(at(10).virtual.v, 30, 1.2, `the virtual image of a lamp at 10 cm from a 15 cm lens: ${at(10).virtual.v.toFixed(1)} cm on the lamp’s side (formula 30)`);
v.close(at(10).virtual.m, 3, 0.15, `magnified ${at(10).virtual.m.toFixed(2)}× (formula 3)`);
v.check(at(10).real === null, 'and no real one');
v.close(at(60).real.v < at(30).real.v && at(22).real.v > at(30).real.v ? 1 : 0, 1, 0, 'a nearer flame gives a farther picture');

/* The concave mirror. */
const M = { f: 12, ap: 2.2 }; const gm = { seq: [mirrorAt(M, 0)], reach: 0, h0: 0, semi: M.ap, dir: -1, xE: 0 };
for (const u of [50, 30, 20]) { const im = imagesOf(gm, u).real; const w = (u * 12) / (u - 12); v.close(im.v, w, 0.01 * w + 0.05, `mirror, u = ${u}: v = ${im.v.toFixed(2)} (formula ${w.toFixed(2)}), on the flame’s side`); }
v.close(imagesOf(gm, 24).real.m, -1, 0.02, 'a flame at the centre of curvature images on itself, inverted, the same size');
v.check(imagesOf(gm, 12).real === null && imagesOf(gm, 12).virtual === null, 'at the focus the mirror makes no image');
const vm = imagesOf(gm, 8).virtual; v.check(vm && vm.m > 2.5 && vm.x > 0, `inside the focus the mirror’s image is erect, ${vm.m.toFixed(2)}× and behind it`);

/* Concave lens: always virtual, erect, diminished. */
const D20 = makeLens({ f: -20, t: 0.4, ap: 1.4 }); const DV = lensView(D20);
for (const u of [80, 30, 10]) { const im = imagesOf(DV, u); const w = (u * -20) / (u + 20); v.check(im.real === null && im.virtual && Math.abs(im.virtual.m) < 1 && im.virtual.m > 0, `concave lens at u = ${u}: virtual, erect, diminished (v = ${im.virtual.v.toFixed(2)}, formula ${Math.abs(w).toFixed(2)})`); }

/* Lenses in contact: powers add; a gap weakens; a concave lens weakens. */
const mk = (f) => makeLens({ f, t: 0.3, ap: 0.9 });
const FAR_D = 3000;
const combo = (A, B, gap = 0) => imagesOf(pairAt(A, B, { gap }), FAR_D).real.v;
/* Two 0.3 cm lenses are 0.3 cm apart even when they touch (the faces meet on the axis, the middles do not): the formula is for the spacing of the middles. */
const want = (f1, f2, gap = 0) => { const F = thinCombo(f1, f2, 0.3 + gap); return (F * FAR_D) / (FAR_D - F); };
const near = (got, exp, msg) => v.close(got, exp, 0.03 * exp + 0.35, `${msg}: ${got.toFixed(2)} cm (formula ${exp.toFixed(2)}, measured from the holder’s middle)`);
near(combo(mk(15), mk(20)), want(15, 20), '+15 and +20 in contact, a far window');
near(combo(mk(10), mk(-20)), want(10, -20), '+10 with −20 gives +20');
near(combo(mk(15), mk(-20)), want(15, -20), '+15 with −20 gives +60');
near(combo(mk(15), mk(20), 3), want(15, 20, 3), 'a 3 cm gap weakens the pair');
v.check(combo(mk(15), mk(20), 3) > combo(mk(15), mk(20), 0) + 0.3, 'and it does: the focus moves away');
v.check(combo(mk(10), mk(-20)) > 18 && combo(mk(15), mk(-20)) > 54, 'a concave lens in the pair makes the combination weaker than the convex lens alone');

/* Colour: blue is bent more, so it comes to a focus nearer the lens. */
const fr = imagesOf(lensView(L15, 656), 3000).real.v; const fb = imagesOf(lensView(L15, 486), 3000).real.v;
v.check(fb < fr && fr - fb > 0.15 && fr - fb < 0.4, `blue focus ${fb.toFixed(2)} cm, red ${fr.toFixed(2)} cm: a quarter of a centimetre apart in f = 15`);
v.close(nAt(589), CROWN.nD, 1e-9, 'n at the d-line is the catalogue value'); v.check(nAt(486) - nAt(656) > 0.007, 'crown glass: n(blue) − n(red) ≈ 0.008');
v.done();
