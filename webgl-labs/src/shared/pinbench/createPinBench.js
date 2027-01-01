/** The store of a pin-method bench (prism or slab): outline, stick the pins, look through, join the marks, read angles and distances, record. */
import { createStation } from '../station/createStation.js';
import { LABEL, PRISMS, SOURCES, analysePrism, analyseSlab, drawOutline, fringeWidth, indexOf, isRuler, joinLines, passThrough, readOff, shape, stickEmergent, stickIncident } from './physics.js';

const BOARD = { initial: 'blank', states: {
  blank: { on: { DRAW: 'outlined' } },
  outlined: { on: { PIN: 'incident', NEW: 'blank' } },
  incident: { on: { LOOK: 'looked', RETRY: 'outlined', NEW: 'blank' } },
  looked: { on: { JOIN: 'drawn', RETRY: 'outlined', NEW: 'blank' } },
  drawn: { on: { RETRY: 'outlined', NEW: 'blank' } },
} };
export const EMPTY = { i: null, e: null, delta: null, A: null, r: null, par: null, shift: null };
const clearSheet = { pins: null, ray: null, lines: null, tir: false, fringe: 0, lookedFrom: 'centre', offEye: false, fromAlong: false };

export function createPinBench({ code, kind, seed }) {
  const glassKey = (s) => (kind === 'prism' ? PRISMS[s.prism].glass : s.glass);
  const indexNow = (s) => indexOf(glassKey(s), s.source);
  const shapeNow = (s) => (kind === 'prism' ? shape('prism', s.prism, indexNow(s)) : shape('slab', s.glass, indexNow(s), s.thick));
  const sideOf = (eye) => ({ left: -1, right: 1 })[eye] ?? 0;

  return createStation({
    code, seed, speed: 0, machines: { board: BOARD },
    analyse: (rows) => (kind === 'prism' ? analysePrism(rows) : analyseSlab(rows)),
    fresh: () => ({
      prism: 'crown60', glass: 'crown', thick: 3, source: 'sodium', incidence: kind === 'prism' ? 40 : 45, gap: 6, measure: kind === 'prism' ? 'delta' : 'r', lc: 0.5, lcRule: 0.5,
      outline: null, reads: { ...EMPTY }, ...clearSheet,
    }),
    read: (s, { set }) => {
      const r = s.reads; const done = () => set({ reads: { ...EMPTY }, offEye: false, fromAlong: false });
      const truth = { close: s.gap < 3.5, eye: s.offEye, white: SOURCES[s.source].white, along: s.fromAlong };
      if (kind === 'prism') {
        if (r.A !== null && r.i === null && r.delta === null) {
          done();
          return { row: { n: s.rows.length + 1, what: 'A', i: '—', e: '—', delta: '—', A: r.A, nominalA: PRISMS[s.prism].A, set: `${s.prism}/${s.source}`, truth } };
        }
        if (r.i === null || r.delta === null) return { refuse: ['noreads', 'Read i and the deviation first', 'Choose what to measure, read it off the protractor, then record. The refracting angle A is recorded on its own.'] };
        done();
        return { row: { n: s.rows.length + 1, what: 'deviation', i: r.i, e: r.e ?? '—', delta: r.delta, A: '—', nominalA: PRISMS[s.prism].A, set: `${s.prism}/${s.source}`, truth } };
      }
      if (r.i === null || r.r === null || r.shift === null) return { refuse: ['noreads', 'Read i, r and the shift first', 'Choose what to measure, read it, then record the three together.'] };
      done();
      return { row: { n: s.rows.length + 1, what: 'slab', i: r.i, r: r.r, par: r.par ?? '—', shift: r.shift, thick: s.thick, set: s.glass, truth } };
    },
    extend: ({ get, act, say, fsm, g }) => {
      const renew = (patch = {}) => { fsm.board.send('NEW'); act({ ...patch, outline: null, reads: { ...EMPTY }, ...clearSheet }); };
      const retrial = (patch = {}) => { fsm.board.send('RETRY'); act({ ...patch, ...clearSheet, reads: { ...EMPTY, A: get().reads.A } }); };
      return {
        setPrism: (prism) => renew({ prism }), setGlass: (glass) => renew({ glass }), setThick: (thick) => renew({ thick }),
        setSource: (source) => retrial({ source }), setIncidence: (incidence) => retrial({ incidence }), setGap: (gap) => retrial({ gap }),
        setMeasure: (measure) => act({ measure }), setLc: (lc) => act({ lc }), setLcRule: (lcRule) => act({ lcRule }),
        newSheet: () => { renew(); say('new', 'muted', 'A clean sheet of paper', 'Draw the outline of the glass.'); },
        outlineIt: () => {
          if (!fsm.board.send('DRAW')) { act(); say('outline', 'muted', 'The outline is already drawn', 'Fix the incident pins, or start a clean sheet.'); return; }
          act({ outline: drawOutline(shapeNow(get()), g) }); say('outlined', 'ok', 'Outline of the glass drawn', 'Fix two pins on the incident ray.');
        },
        pinIncident: () => {
          const s = get();
          if (s.board === 'blank') { act(); say('pin', 'muted', 'Draw the outline first', ''); return; }
          if (!fsm.board.send('PIN')) { act(); say('pin', 'muted', 'The incident pins are already in', 'Change the angle to start again, or carry on.'); return; }
          const geo = shapeNow(s); const pins = stickIncident(geo, s.incidence, s.gap, g); const pass = passThrough(geo, pins, indexNow(s));
          const fringe = SOURCES[s.source].white && pass.ray ? fringeWidth(geo, pins, glassKey(s)) : 0;
          act({ pins, ray: pass.ray ? { out: pass.ray, exit: pass.pts[2] } : null, tir: !pass.ray, fringe });
          if (!pass.ray) say('tir', 'warn', 'No ray will come out', 'At this angle it is totally reflected inside the glass. Use a larger angle of incidence.');
          else say('incident', 'ok', `Pins P1 and P2 stuck ${s.gap} cm apart`, 'Now look through the other face.');
        },
        pinEmergent: () => {
          const s = get();
          if (s.board !== 'incident') { act(); say('look', 'muted', s.board === 'blank' || s.board === 'outlined' ? 'Fix the incident pins first' : 'The emergent pins are already in', ''); return; }
          if (s.tir) { act(); say('tir', 'warn', 'Nothing emerges to line pins up with', 'The ray is totally reflected. Change the angle of incidence.'); return; }
          fsm.board.send('LOOK');
          const more = stickEmergent(s.ray.out, s.ray.exit, s.gap, sideOf(s.eye), s.fringe, g);
          act({ pins: { ...s.pins, ...more }, lookedFrom: s.eye, offEye: s.offEye || s.eye !== 'centre' });
          say('looked', 'ok', 'P3 and P4 lined up with the images of P1 and P2', 'Remove the glass and join the marks.');
        },
        joinUp: () => {
          const s = get();
          if (!fsm.board.send('JOIN')) { act(); say('join', 'muted', s.board === 'drawn' ? 'The marks are already joined' : 'Fix all four pins first', ''); return; }
          act({ lines: joinLines(shapeNow(s), s.outline, s.pins, g) }); say('joined', 'ok', 'Glass and pins removed; the marks joined', 'Measure on the sheet.');
        },
        readIt: () => {
          const s = get(); const what = s.measure;
          let L = s.lines;
          if (what === 'A') {
            if (!s.outline || kind !== 'prism') { act(); say('read', 'muted', 'Draw the outline of the prism first', ''); return; }
            const [BL, T, BR] = s.outline; L = { apex: T, face1: [BL, T], face2: [T, BR] };
          } else if (s.board !== 'drawn') { act(); say('read', 'muted', 'Remove the glass and join the marks first', ''); return; }
          const value = readOff(what, L, isRuler(what) ? s.lcRule : s.lc, s.eye, g);
          if (value === null) { act(); say('read', 'warn', 'That cannot be read from this sheet', ''); return; }
          const slot = what === 'along' ? 'shift' : what;
          act({ reads: { ...s.reads, [slot]: value }, fromAlong: what === 'along' ? true : what === 'shift' ? false : s.fromAlong, offEye: s.offEye || s.eye !== 'centre' });
          say('read', 'ok', `${LABEL[what][0].toUpperCase()}${LABEL[what].slice(1)}: ${value}${isRuler(what) ? ' mm' : '°'}`, 'Record it with the others when you have them all.');
        },
      };
    },
  });
}
