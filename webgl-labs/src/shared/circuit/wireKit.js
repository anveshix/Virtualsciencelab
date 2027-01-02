/**
 * wireKit — the specimen wire on its board and the two ways a student measures it that every wire-on-a-board lab shares: the SCREW GAUGE (a zero error, a wire that is
 * not round or uniform, a ratchet, the backlash of the screw, the eye) and the BOARD'S SCALE (where the wire enters each clamp, to half a millimetre, with parallax).
 * Pure (the store's actions are built here from the bench's `set/get/say/rnd`, but nothing here touches React or three).
 */
import { SCREWS, screwDisplay, restGap } from '../measure/instruments.js';
import { EYES, PARALLAX_DIV } from './meters.js';
import { gaussian } from '../numerics.js';

/* ── The board: a metre of scale in 1.5 scene units, the clamps 1.42 units apart ──────────────────────────── */
export const UNITS_PER_M = 1.5;
export const CLAMP_HALF = 0.71;
export const L_TRUE = (2 * CLAMP_HALF) / UNITS_PER_M;                                     // m: 0.947368…
export const CLAMP_MM = { A: (0.5 - CLAMP_HALF / UNITS_PER_M) * 1000, B: (0.5 + CLAMP_HALF / UNITS_PER_M) * 1000 };

/* ── The wires ─────────────────────────────────────────────────────────────────────────────────────── */
const drift = (k) => [[0.004, -0.003, 0.002, -0.003], [-0.002, 0.004, -0.004, 0.002], [0.003, 0.001, -0.002, -0.002]][k];
export const WIRES = {
  constantan: { label: 'Constantan', swg: 30, rho: 4.9e-7, alpha: 1e-5, d: 0.315e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8900, cp: 390, colour: '#c58a5a', drift: drift(0), ovality: 0.004, theta0: 20 },
  nichrome: { label: 'Nichrome', swg: 28, rho: 1.1e-6, alpha: 1.7e-4, d: 0.376e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8400, cp: 450, colour: '#9aa3ad', drift: drift(1), ovality: 0.005, theta0: 70 },
  manganin: { label: 'Manganin', swg: 32, rho: 4.4e-7, alpha: 1e-5, d: 0.274e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8400, cp: 410, colour: '#b08968', drift: drift(2), ovality: 0.003, theta0: 130 },
};
export const WIRE_IDS = Object.keys(WIRES);

/* ── The screw gauge ──────────────────────────────────────────────────────────────────────────────── */
export const GAUGE = { ...SCREWS.sg50, zeroDiv: 4, backlash: 0.012, label: 'pitch 0.5 mm, 50 divisions (L.C. 0.01 mm)' };
export const GAUGE_ZERO_MM = GAUGE.zeroDiv * GAUGE.lc;
export const PLACES = [0, 1, 2, 3]; export const ANGLES = [0, 90];
const PARALLAX = (eye) => (EYES[eye] ?? 0) * PARALLAX_DIV;

/** The width of the wire at a place along it and a turn about it: the nominal, a drift along the length, an ovality round it. */
export function widthOf(w, place, angle) {
  return w.d * 1000 + (w.drift[place] ?? 0) + w.ovality * Math.cos((2 * (angle - w.theta0) * Math.PI) / 180);
}

/** What the gauge does and shows, from where the screw has been put. */
export function gaugeView(which, g, eye) {
  const w = WIRES[which]; const width = widthOf(w, g.place, g.angle);
  const compliance = 0.02 * (g.ratchet ? 0.03 : 1);
  const rest = g.inJaws ? restGap(g.opening, width, compliance) : { gap: Math.max(0, g.opening), gripped: g.opening <= 1e-6, loose: g.opening > 1e-6, closed: g.opening <= 1e-6 };
  const shift = (g.side * GAUGE.backlash) / 2;
  const disp = screwDisplay(GAUGE, rest.gap, GAUGE_ZERO_MM + shift, { parallax: PARALLAX(eye) });
  return { width, rest, disp, shift };
}


const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));

/** D from the gauge rows and L from the board rows of a notebook, for the wire `which` — and what is wrong with how they were taken. */
export function analyseGaugeLength(nb, which) {
  const flags = [];
  const zg = nb.gaugeRows.filter((r) => r.kind === 'zero').map((r) => r.obs);
  const wg = nb.gaugeRows.filter((r) => r.kind === 'wire' && r.wire === which);
  const zeroG = zg.length ? mean(zg) : NaN;
  if (wg.length && !zg.length) flags.push('The zero error of the screw gauge was not found: it is in every diameter.');
  if (wg.some((r) => !r.ratchet)) flags.push('A diameter was read without the ratchet: the wire is squeezed a little.');
  if (wg.some((r) => !r.gripped)) flags.push('A diameter was read with the jaws not touching the wire.');
  if (wg.length && wg.length < 4) flags.push('Fewer than four diameters: the wire is not quite round or uniform, so take several, at different places and turned through a right angle.');
  const Dmm = wg.length ? mean(wg.map((r) => r.obs)) - (zg.length ? zeroG : 0) : NaN;
  const dD = wg.length ? Math.hypot(sd(wg.map((r) => r.obs)) / Math.sqrt(wg.length), GAUGE.lc / Math.sqrt(12)) : NaN;
  const A = nb.lengthRows.filter((r) => r.clamp === 'A').map((r) => r.mm); const B = nb.lengthRows.filter((r) => r.clamp === 'B').map((r) => r.mm);
  const L = A.length && B.length ? mean(B) - mean(A) : NaN;
  const dL = A.length && B.length ? Math.hypot(0.3, 0.3) : NaN;
  return { Dmm, dD, nD: wg.length, zeroG, L, dL, flags };
}

/** The notebook's state for a wire lab. */
export const wireKitFresh = () => ({ gaugeRows: [], lengthRows: [], clamp: 'A', gauge: { opening: 0, side: -1, place: 0, angle: 0, ratchet: true, inJaws: false } });
export const WIRE_KEEP = ['gaugeRows', 'lengthRows'];

/** The actions on the gauge and the scale. `which(state)` says which wire is on the board; `renew()` is called after the notebook changes. */
export function wireKitActions({ set, get, say, rnd }, { which, renew }) {
  const setGauge = (patch, move = false) => set((s) => {
    const opening = patch.opening === undefined ? s.gauge.opening : Math.min(1.5, Math.max(0, patch.opening));
    const dir = Math.sign(opening - s.gauge.opening);
    return { gauge: { ...s.gauge, ...patch, opening, side: patch.side ?? (move && dir !== 0 ? dir : s.gauge.side) }, acts: s.acts + 1, message: null };
  });
  return {
    setOpening: (v) => setGauge({ opening: Number(v) }, true),
    closeJaws: () => setGauge({ opening: 0, side: -1 }),
    setPlace: (k) => setGauge({ place: Number(k) }),
    setAngle: (a) => setGauge({ angle: Number(a) }),
    setRatchet: (v) => setGauge({ ratchet: v === true || v === 'on' }),
    setInJaws: (v) => setGauge({ inJaws: v === true || v === 'wire' }),
    readGauge: () => {
      const s = get(); const g = s.gauge; const w = which(s); const v = gaugeView(w, g, s.eye);
      const kind = g.inJaws ? 'wire' : g.opening <= 1e-6 ? 'zero' : 'open';
      if (kind === 'open') return say({ key: 'gauge-open', tone: 'warn', title: 'Nothing is between the jaws', detail: 'To find the zero error, close the jaws on nothing until the ratchet clicks, then read. To measure the wire, put it between them.' });
      const note = kind === 'wire' && !v.rest.gripped ? 'jaws not touching the wire' : kind === 'wire' && !g.ratchet ? 'no ratchet' : '';
      const row = { id: `g${s.gaugeRows.length + 1}`, kind, wire: w, place: g.place + 1, angle: g.angle, ratchet: g.ratchet, gripped: v.rest.gripped, psr: v.disp.psr, csr: v.disp.csr, obs: Number(v.disp.observed.toFixed(3)), note };
      set((st) => ({ gaugeRows: [...st.gaugeRows, row], acts: st.acts + 1, message: null }));
      return renew();
    },
    clearGauge: () => { set((s) => ({ gaugeRows: [], acts: s.acts + 1, message: null })); renew(); },
    setClamp: (c) => set((s) => ({ clamp: c, acts: s.acts + 1, message: null })),
    readLength: () => {
      const s = get(); const c = s.clamp;
      const raw = CLAMP_MM[c] + (EYES[s.eye] ?? 0) * PARALLAX_DIV + 0.2 * gaussian(rnd);
      const row = { id: `l${s.lengthRows.length + 1}`, clamp: c, mm: Math.round(raw * 2) / 2 };
      set((st) => ({ lengthRows: [...st.lengthRows, row], acts: st.acts + 1, message: null }));
      renew();
    },
    clearLengths: () => { set((s) => ({ lengthRows: [], acts: s.acts + 1, message: null })); renew(); },
  };
}

/** What the wire really is. Never shown until the student asks. */
export function wireTruth(which) {
  const w = WIRES[which]; const A = (Math.PI * w.d * w.d) / 4;
  return { rho: w.rho, d: w.d * 1000, L: L_TRUE * 1000, R20: (w.rho * L_TRUE) / A, alpha: w.alpha, zeroGauge: GAUGE_ZERO_MM };
}
