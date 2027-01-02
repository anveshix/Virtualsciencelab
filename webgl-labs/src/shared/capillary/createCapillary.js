/** The capillary-rise bench: tube, beaker, pointer and travelling microscope. */
import { createStation, parallaxOf } from '../station/createStation.js';
import { CMC, LIQUIDS, riseCm, tensionFrom, waterT } from './physics.js';

export const FIELD = 0.12;                                                                          // half-height of the microscope field, cm

export function analyse(rows, mode) {
  const n = rows.length;
  const T = n ? rows.reduce((a, r) => a + r.T, 0) / n : NaN;
  const flags = [];
  if (rows.some((r) => r.truth.grease)) flags.push('A greasy tube: water no longer wets it, the rise is smaller and the surface tension comes out low.');
  else if (rows.some((r) => !r.truth.wetted)) flags.push('The bore was dry: wet it by lowering the tube further and lifting it before you measure.');
  if (rows.some((r) => !r.truth.bore)) flags.push('The bore was not measured: the marked value was used.');
  if (rows.some((r) => r.truth.off > 0.01)) flags.push('A cross-wire was not set on the meniscus or the pointer tip when noted.');
  if (rows.some((r) => r.truth.settling)) flags.push('A level was noted while the liquid was still moving.');
  if (mode === 'liquid') {
    const water = rows.filter((r) => r.truth.liquid === 'water');
    if (water.length && new Set(water.map((r) => r.tube)).size < 3) flags.push('Use at least three tubes: r × h should come out the same for all of them.');
  } else {
    if (n && !rows.some((r) => r.conc === 0)) flags.push('Measure clean water first: it is the comparison everything else is made against.');
    if (n && new Set(rows.map((r) => r.conc)).size < 4) flags.push('Try several concentrations to see where the fall stops.');
  }
  const pts = mode === 'liquid' ? rows.filter((r) => r.truth.liquid === 'water').map((r) => [r.invR, r.h]) : rows.map((r) => [r.conc, r.T]);
  const slope = mode === 'liquid' && pts.length ? pts.reduce((a, p) => a + p[0] * p[1], 0) / pts.reduce((a, p) => a + p[0] * p[0], 0) : null;
  const series = pts.length ? [{ name: mode === 'liquid' ? 'water: h against 1/r' : 'surface tension', points: pts, line: slope ? [[0, 0], [Math.max(...pts.map((p) => p[0])), slope * Math.max(...pts.map((p) => p[0]))]] : undefined }] : [];
  return { n, T, slope, flags, series };
}

export function createCapillary(cfg) {
  const liquidNow = (s) => (cfg.mode === 'detergent' ? 'detergent' : s.liquid);
  const target = (s) => riseCm(liquidNow(s), s, cfg.tubes[s.tube]);
  const settled = (s) => Math.abs(target(s) - s.h) < 0.002;
  const fresh = (hidden) => ({ tube: cfg.start, liquid: 'water', conc: 0, temp: cfg.mode === 'detergent' ? 25 : 20, tubeState: 'clean', wetted: false, h: 0, coarse: Math.round(hidden.surface), fine: 0, bore: null, meniscus: null, surface: null });
  const z = (s) => Math.round((s.coarse + s.fine) * 1000) / 1000;
  const meniscusAt = (s) => s.hidden.surface + s.h;
  /** What the microscope scale is read as, the eye's offset included. */
  const scale = (s) => z(s) + parallaxOf(s.eye, 0.002);
  const station = createStation({
    code: cfg.code, seed: cfg.seed, sub: 0.02, fresh,
    hidden: (rnd) => ({ surface: 2 + rnd() * 0.8, bore: Object.fromEntries(Object.entries(cfg.tubes).map(([k, r]) => [k, r * (0.985 + rnd() * 0.03)])) }),
    analyse: (rows) => analyse(rows, cfg.mode),
    step: (s, dt) => { const t = target(s); const k = Math.min(1, dt / 0.35); return { h: s.h + (t - s.h) * k }; },
    read: (s) => {
      if (s.meniscus === null || s.surface === null) return { refuse: ['unread', 'Note both levels first', 'The meniscus in the tube and the pointer tip at the free surface.'] };
      const liquid = liquidNow(s); const h = +(s.meniscus.z - s.surface.z).toFixed(3); const r = s.bore ?? cfg.tubes[s.tube];
      const T = tensionFrom(liquid === 'detergent' ? 'water' : liquid, s.temp, r, h);
      return {
        row: {
          n: s.rows.length + 1, tube: s.tube, liquid: LIQUIDS[liquid].label, conc: s.conc, radiusCm: r, radiusMm: +(r * 10).toFixed(3), invR: +(1 / r).toFixed(1), h, hMm: +(h * 10).toFixed(2), product: +(r * h).toFixed(5), productMm: +(r * h * 100).toFixed(2), temp: s.temp, T: +(T * 1000).toFixed(1),
          truth: { liquid, grease: s.tubeState === 'greasy', wetted: s.wetted, bore: s.bore !== null, off: Math.max(s.meniscus.off, s.surface.off), settling: s.meniscus.settling || s.surface.settling },
        },
      };
    },
    extend: ({ get, act, say, g }) => {
      const remount = (patch) => act({ ...patch, h: 0, wetted: false, meniscus: null, surface: null, bore: patch.tube ? null : get().bore });
      const note = (which) => {
        const s = get(); const true0 = which === 'meniscus' ? meniscusAt(s) : s.hidden.surface;
        const at = z(s);
        if (Math.abs(at - true0) > FIELD) { act(); say('blank', 'warn', `The ${which === 'meniscus' ? 'meniscus' : 'pointer tip'} is not in the field`, 'Move the microscope until you can see it.'); return; }
        const value = Math.round((scale(s) + g() * 0.0004) * 1000) / 1000;
        act({ [which]: { z: value, off: Math.abs(at - true0), settling: which === 'meniscus' && !settled(s) } });
        say(which, 'ok', `${which === 'meniscus' ? 'Meniscus' : 'Pointer tip'} noted at ${value.toFixed(3)} cm`, '');
      };
      return {
        setTube: (tube) => { remount({ tube }); say('tube', 'info', `Tube ${tube} mounted`, 'Wet the bore before you measure.'); },
        setLiquid: (liquid) => remount({ liquid }),
        setConc: (conc) => remount({ conc }),
        setTemp: (temp) => act({ temp, meniscus: null }),
        setTubeState: (tubeState) => remount({ tubeState }),
        wet: () => { act({ wetted: true, meniscus: null }); say('wet', 'ok', 'Tube pushed down and lifted: the bore is wet', ''); },
        setCoarse: (coarse) => act({ coarse }),
        setFine: (fine) => act({ fine }),
        measureBore: () => { const r = Math.round((get().hidden.bore[get().tube] + g() * 0.0002) * 10000) / 10000; act({ bore: r }); say('bore', 'ok', `Bore radius measured: ${r.toFixed(4)} cm`, ''); },
        noteMeniscus: () => note('meniscus'),
        noteSurface: () => note('surface'),
      };
    },
  });
  return { ...station, cfg, z, scale, meniscusAt, settled, liquidNow, target };
}
export { CMC, waterT };
