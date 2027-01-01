/** XI-PHY-ACT-B2 — bimetallic strip. */
import { verifier } from '../../../../shared/station/verifyKit.mjs';
import { useBimetal } from './engine/useBimetal.js';
import { curvature, dAlpha, tipRise } from './engine/bimetal.js';

const v = verifier('XI-PHY-ACT-B2');
const get = () => useBimetal.getState();
v.close(dAlpha('invarBrass') * 1e6, 17.8, 1e-9, 'brass expands 17.8 millionths per kelvin more than invar');
v.check(curvature('invarBrass', 80, 0.8) > 0, 'the strip bends towards the invar, brass outside');
v.close(tipRise('invarBrass', 80, 100, 0.8), 13.3, 0.4, 'about 13 mm at the tip for 80 K, 100 mm, 0.8 mm');
get().reset(); get().clearNotebook();
v.check(get().record() === null, 'no deflection without a cold position');
get().noteZero(); get().light();
for (const t of [40, 80, 120, 160]) { get().setFlame(t); get().advance(200); get().record(); }
let a = get().analysis;
v.check(a.n === 4, 'four temperatures');
v.close(a.dAlpha, 17.8e-6, 2.5e-6, 'the expansivity difference within the sheet’s tolerance');
v.check(!a.flags.length, `a careful run is not faulted (${a.flags.join(' | ')})`);
get().douse(); get().advance(300); get().setFlame(240); get().light(); get().advance(200); get().douse(); get().advance(400); get().noteZero(); get().light(); get().setFlame(80); get().advance(200); get().record();
v.check(get().analysis.flags.some((f) => /overheated/.test(f)), 'overheating leaves the strip bent');
get().clearNotebook(); get().setPair('brassBrass'); get().noteZero(); get().light(); get().setFlame(120); get().advance(200); get().record();
v.check(Math.abs(get().rows.at(-1).deflection) <= 0.5 && get().analysis.flags.some((f) => /same metal/.test(f)), 'two strips of brass do not bend');
get().clearNotebook(); get().setPair('invarBrass'); get().light(); get().advance(60); get().noteZero(); get().setFlame(150); get().advance(5); get().record();
v.check(get().analysis.flags.some((f) => /still warm/.test(f)) && get().analysis.flags.some((f) => /still changing/.test(f)), 'a warm zero and an unsteady reading are named');
v.done();
