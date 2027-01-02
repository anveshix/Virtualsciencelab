/** Searle's apparatus. Pure. Extension and screw positions in mm, loads in kg (on top of the 1 kg dead load). */
export const CFG = {
  code: 'XI-PHY-B01', g: 9.81, dead: 1, loads: Array.from({ length: 13 }, (_, i) => i * 0.5), gain: 60, lag: 0.35,
  camera: { position: [0, 1.25, 4.6], fov: 40, target: [0, 1.05, 0], min: 1, max: 8 },
};
export const WIRES = {
  steel: { label: 'Steel', Y: 2.0e11, d: 0.45, yield: 430e6, ult: 560e6, colour: '#aeb6c3' },
  copper: { label: 'Copper', Y: 1.15e11, d: 0.56, yield: 200e6, ult: 270e6, colour: '#c9783e' },
  brass: { label: 'Brass', Y: 0.97e11, d: 0.5, yield: 300e6, ult: 380e6, colour: '#c8a84b' },
  aluminium: { label: 'Aluminium', Y: 0.7e11, d: 0.6, yield: 150e6, ult: 210e6, colour: '#d6dbe1' },
};

export const drawHidden = (rnd) => ({
  Y: Object.fromEntries(Object.entries(WIRES).map(([k, w]) => [k, w.Y * (0.97 + rnd() * 0.06)])),
  d: Object.fromEntries(Object.entries(WIRES).map(([k, w]) => [k, w.d + (rnd() - 0.5) * 0.012])),
  wobble: rnd() * 6.28, gaugeZero: (rnd() < 0.5 ? -1 : 1) * (0.01 + Math.round(rnd() * 2) / 100), L: 1.95 + rnd() * 0.1, start: 2.4 + rnd() * 1.2,
});
export const freshBench = () => ({ material: 'steel', load: 0, screw: 2, lastTurn: 1, ext: 0, kink: 0, set: 0, L: null, gauges: [], zeroGauge: null });

export const area = (dMm) => Math.PI * ((dMm / 1000) / 2) ** 2;
export const stress = (s, load = s.load) => ((load + CFG.dead) * CFG.g) / area(s.hidden.d[s.material]);
export const kinkOf = (load) => 0.14 * (1 - Math.exp(-load / 0.9));                           // kinks straighten under the first loads
export const plasticOf = (s, load = s.load) => Math.max(0, 7 * (stress(s, load) / WIRES[s.material].yield - 1));
export const elasticOf = (s, load = s.load) => ((load * CFG.g * s.hidden.L) / (area(s.hidden.d[s.material]) * s.hidden.Y[s.material])) * 1000;
export const target = (s) => elasticOf(s) + Math.max(s.kink, kinkOf(s.load)) + Math.max(s.set, plasticOf(s));
export const settled = (s) => Math.abs(s.ext - target(s)) < 0.0015;
export const snaps = (s, load) => stress(s, load) > WIRES[s.material].ult;

export function advance(s, dt) {
  const k = Math.min(1, dt / CFG.lag);
  return { ext: s.ext + (target(s) - s.ext) * k, kink: Math.max(s.kink, kinkOf(s.load)), set: Math.max(s.set, plasticOf(s)) };
}
/** Where the screw's nose really is: backlash lags it by 6 µm after a downward turn. */
export const nose = (s) => s.screw + (s.lastTurn < 0 ? 0.006 : 0);
/** Bubble displacement along the vial (mm); zero when the screw exactly meets the frame. */
export const bubble = (s) => Math.max(-9, Math.min(9, (s.hidden.start + s.ext - nose(s)) * CFG.gain));
export const level = (s) => Math.abs(bubble(s)) < 0.4;
export const reading = (s) => Math.round(s.screw * 100) / 100;
export const zeroRow = (s, material = s.material) => s.rows.findLast((r) => r.key === material && r.load === 0);

export function readRow(s) {
  if (s.wire === 'snapped') return { refuse: ['snapped', 'The wire has snapped', 'Fit a new wire.'] };
  if (!settled(s)) return { refuse: ['moving', 'The bubble is still moving', 'Wait for the frame to come to rest.'] };
  const zero = zeroRow(s);
  if (s.load > 0 && !zero) return { refuse: ['zero', 'Read the screw with no added load first', 'Every extension is measured from that reading.'] };
  const r = reading(s); const prev = s.rows.filter((x) => x.key === s.material).at(-1);
  const dia = s.gauges.length ? s.gauges.reduce((a, x) => a + x, 0) / s.gauges.length - (s.zeroGauge ?? 0) : WIRES[s.material].d;
  const ext = s.load === 0 ? 0 : +(r - zero.reading).toFixed(3); const F = s.load * CFG.g;
  return {
    row: {
      n: s.rows.length + 1, key: s.material, material: WIRES[s.material].label, load: s.load, F: +F.toFixed(2), reading: r, ext, stress: +(F / area(dia) / 1e6).toFixed(1),
      way: !prev || s.load >= prev.load ? 'loading' : 'unloading', drift: s.load === 0 && zero ? +(r - zero.reading).toFixed(3) : null,
      truth: { level: level(s), turn: s.lastTurn, L: s.L, dia, measured: s.gauges.length >= 3, zeroNoted: s.zeroGauge !== null },
    },
  };
}

/** Least squares with an intercept: extension against force (mm per newton). */
function fit(pts) {
  const n = pts.length; const mx = pts.reduce((a, p) => a + p.F, 0) / n; const my = pts.reduce((a, p) => a + p.ext, 0) / n;
  const sxx = pts.reduce((a, p) => a + (p.F - mx) ** 2, 0); const slope = pts.reduce((a, p) => a + (p.F - mx) * (p.ext - my), 0) / sxx;
  return { slope, c: my - slope * mx };
}

export function analyse(rows, state) {
  const mat = state?.material ?? 'steel'; const mine = rows.filter((r) => r.key === mat); const loading = mine.filter((r) => r.way === 'loading' && r.load > 0).sort((a, b) => a.load - b.load);
  const flags = []; let slope = null; let limit = null;
  if (loading.length >= 2) {
    let used = loading.slice(0, Math.min(3, loading.length)); let line = fit(used);
    for (const p of loading.slice(used.length)) {
      if (p.ext - (line.slope * p.F + line.c) > Math.max(0.05, 0.08 * p.ext)) { limit = p; break; }
      used = [...used, p]; line = fit(used);
    }
    slope = line.slope;
  }
  const last = mine.at(-1);
  const L = last?.truth.L ?? 2.0; const dia = last?.truth.dia ?? WIRES[mat].d;
  const Y = slope > 0 ? L / (area(dia) * (slope / 1000)) : null;
  const zero = mine.find((r) => r.load === 0); const back = mine.findLast((r) => r.load === 0 && r !== zero);
  if (mine.length && loading.length < 5) flags.push('Take at least five loading steps so that the straight line is well fixed.');
  if (limit) flags.push(`At ${limit.load} kg the extension left the straight line: the elastic limit was passed, and that reading is not used.`);
  if (loading.length >= 3 && !mine.some((r) => r.way === 'unloading')) flags.push('Unload in the same steps too: the readings should retrace, and if they do not the wire has been overstretched.');
  if (back && Math.abs(back.drift) > 0.06) flags.push(`The unloaded reading came back ${back.drift.toFixed(2)} mm higher: the wire kept a permanent set (or still had kinks when you started).`);
  if (mine.some((r) => !r.truth.level)) flags.push('A reading was taken with the bubble off centre: that is not the extension of the wire.');
  if (new Set(mine.map((r) => r.truth.turn)).size > 1) flags.push('The screw was brought up to the bubble from both sides: backlash shifts the readings between them.');
  if (last && last.truth.L === null) flags.push('The length of the wire was not measured: 2.00 m was assumed.');
  if (last && !last.truth.measured) flags.push('Gauge the diameter at several places: area goes as its square.');
  else if (last && !last.truth.zeroNoted) flags.push('The screw gauge’s zero error was never noted, so every diameter carries it.');
  const series = mine.length ? [{ name: `${WIRES[mat].label} loading`, points: loading.map((r) => [r.F, r.ext]), line: slope ? [[0, fit(loading.slice(0, Math.max(3, limit ? loading.indexOf(limit) : loading.length))).c], [loading.at(-1).F, fit(loading.slice(0, Math.max(3, limit ? loading.indexOf(limit) : loading.length))).c + slope * loading.at(-1).F]] : undefined }] : [];
  const unload = mine.filter((r) => r.way === 'unloading');
  if (unload.length) series.push({ name: 'unloading', points: unload.map((r) => [r.F, r.ext]), colour: '#fbbf24' });
  return { n: mine.length, slope, Y, limit, flags, series };
}
