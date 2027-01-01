/** The store of a paper-chromatography bench: rule the line, spot, hang, lift, mark, dry, spray, and measure from the picture. */
import { createStation, parallaxOf } from '../station/createStation.js';
import { PAPER, SAMPLES, analyse, bands, front, resolved, seenFront, submerged } from './physics.js';

const STRIP = { initial: 'plain', states: { plain: { on: { SPOT: 'spotted' } }, spotted: { on: { HANG: 'running', NEW: 'plain' } }, running: { on: { LIFT: 'out', NEW: 'plain' } }, out: { on: { NEW: 'plain' } } } };
const blank = { runS: 0, outS: 0, washS: 0, frontAtLift: 0, pencil: null, markedAtS: null, dryS: null, dry: false, sprays: [], smear: false, lidEver: false, frontRead: null };
export const round = (v, lc) => +(Math.round(v / lc) * lc).toFixed(2);
export const LC = { mm: 0.1, half: 0.05 };

export function createChroma({ code, sample, seed }) {
  return createStation({
    code, seed, sub: 1, analyse, machines: { strip: STRIP }, speed: 60,
    fresh: () => ({ sample, solvent: SAMPLES[sample].solvent, level: 1, spotLine: 2, spotting: 'dabs', lidOpen: false, scale: 'mm', spray: 'none', cursor: 0, ...blank }),
    step: (s, dt) => {
      const out = {};
      if (s.strip === 'running') { out.runS = s.runS + dt; out.lidEver = s.lidEver || s.lidOpen; if (submerged(s)) out.washS = s.washS + dt; }
      if (s.strip === 'out') { out.outS = s.outS + dt; if (s.dryS !== null && !s.dry) { out.dryS = s.dryS + dt; out.dry = out.dryS > 60; } }
      return out;
    },
    read: (s, { g }) => {
      if (s.strip !== 'out' && s.strip !== 'running') return { refuse: ['nostrip', 'Nothing to measure yet', 'Spot the strip, run it and lift it out.'] };
      if (s.strip === 'running') return { refuse: ['inside', 'Lift the strip out first', 'Measure it on the bench, not in the jar.'] };
      if (s.frontRead === null) return { refuse: ['nofront', 'Measure the solvent front first', 'Put the cursor on the front and read it.'] };
      const lc = LC[s.scale]; const d = round(s.cursor + parallaxOf(s.eye, lc) + g() * lc * 0.2, lc);
      const list = bands(s).filter((b) => b.opacity > 0.05);
      const near = list.map((b) => ({ b, off: Math.abs(b.d - d) })).sort((a, z) => a.off - z.off)[0];
      const hit = near && near.off <= Math.max(0.35, near.b.width / 2) ? near.b : null;
      const rf = +(d / s.frontRead).toFixed(2);
      return {
        row: {
          n: s.rows.length + 1, sample: SAMPLES[s.sample].label, component: hit ? hit.name : '?', distance: d, front: s.frontRead, rf,
          truth: {
            stray: !hit, open: s.lidEver, late: s.markedAtS !== null && s.markedAtS > 15, unmarked: s.pencil === null && s.outS > 15, smear: s.smear,
            drop: s.spotting === 'drop', wrong: (SAMPLES[s.sample].kind === 'pigment') !== (s.solvent === 'petAcetone') && s.solvent !== 'butanol', unresolved: !resolved(s), top: s.frontAtLift >= PAPER - 0.25,
          },
        },
      };
    },
    extend: ({ get, act, say, fsm, g }) => {
      const renew = (patch = {}) => { if (!fsm.strip.matches('plain')) fsm.strip.send('NEW'); act({ ...patch, ...blank }); };
      return {
        setSample: (v) => renew({ sample: v, solvent: SAMPLES[v].solvent }), setSolvent: (solvent) => renew({ solvent }), setLevel: (level) => renew({ level }), setSpotLine: (spotLine) => renew({ spotLine }),
        setSpotting: (spotting) => renew({ spotting }), newStrip: () => { renew(); say('new', 'muted', 'A fresh strip', ''); },
        setLid: (v) => act({ lidOpen: v === 'off' }), setScale: (scale) => act({ scale }), setSpray: (spray) => act({ spray }), setCursor: (cursor) => act({ cursor }),
        spot: () => { if (!fsm.strip.send('SPOT')) { act(); say('spotted', 'muted', 'The strip is already spotted', ''); return; } act(); say('spot', 'ok', 'Sample on the pencil line', 'Hang the strip with its foot in the solvent.'); },
        hang: () => { if (!fsm.strip.send('HANG')) { act(); say('hang', 'warn', 'Spot a strip first', ''); return; } act(); if (submerged(get())) say('drowned', 'danger', 'The solvent covers the spot', 'It will wash off into the jar.'); else say('running', 'info', 'The solvent is climbing', 'Lift it before the front reaches the top.'); },
        lift: () => {
          const s = get(); const f = front(s);
          if (!fsm.strip.send('LIFT')) { act(); say('lift', 'muted', 'Nothing is in the jar', ''); return; }
          act({ frontAtLift: f, outS: 0 }); say('lifted', 'info', 'Out of the jar', 'Mark the front at once.');
        },
        mark: () => { const s = get(); if (s.strip !== 'out') { act(); say('mark', 'muted', 'Mark the front once the strip is out', ''); return; } act({ pencil: +(seenFront(s) + g() * 0.03).toFixed(2), markedAtS: s.outS }); say('marked', 'ok', 'Front marked in pencil', ''); },
        dryStrip: () => { const s = get(); if (s.strip !== 'out') { act(); say('dry', 'muted', 'Take it out first', ''); return; } act({ dryS: s.dryS ?? 0 }); say('drying', 'info', 'Drying the strip', 'About a minute.'); },
        sprayStrip: () => {
          const s = get();
          if (s.strip !== 'out' || s.spray === 'none') { act(); say('spray', 'muted', s.spray === 'none' ? 'Choose a reagent first' : 'Take the strip out first', ''); return; }
          act({ sprays: [...s.sprays, s.spray], smear: s.smear || !s.dry || s.sprays.length >= 2 });
          say('sprayed', 'info', `Sprayed with ${s.spray}`, s.dry ? '' : 'The strip was still wet.');
        },
        readFront: () => {
          const s = get();
          if (s.strip !== 'out') { act(); say('front', 'muted', 'Lift the strip out first', ''); return; }
          const lc = LC[s.scale]; const d = round(s.cursor + parallaxOf(s.eye, lc) + g() * lc * 0.2, lc);
          if (d <= 0) { act(); say('front0', 'warn', 'Put the cursor on the front first', ''); return; }
          act({ frontRead: d }); say('frontread', 'ok', `Front at ${d} cm above the line`, 'Now measure the bands.');
        },
      };
    },
  });
}
