/** A careful student's method for one specimen: the diode range first, then the ohms ranges that stretch a slow reading out, both ways round, and a verdict only from readings that show something. */
import { readingsShow } from './engine/specimens.js';
export const ATTEMPTS = [['diode', 0], ['ohm', 3], ['ohm', 4]];
export const WAIT = { diode: 3.2, ohm: 6 };   // seconds of bench time to watch before noting
export const settled = (f, b) => { const v = readingsShow(f, b); return v !== 'nothing' && v !== 'unclear'; };
