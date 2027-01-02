/** Controls every station bench has. */
import { SPEEDS } from './createStation.js';

export const eyeControl = (note) => ({
  id: 'eye', type: 'segmented', label: 'Your eye is', get: (s) => s.eye, set: 'setEye',
  options: [{ value: 'left', label: 'to one side' }, { value: 'centre', label: 'straight on' }, { value: 'right', label: 'to the other' }],
  ...(note ? { note: () => note } : {}),
});

export const speedControl = (what = 'Bench time') => ({
  id: 'speed', type: 'segmented', label: what, get: (s) => s.speed, set: 'setSpeed', observable: false,
  options: SPEEDS.map((v) => ({ value: v, label: v === 0 ? 'paused' : `×${v}` })),
});

export const recordControls = (recordLabel, extra = [], { recordTitle } = {}) => ({
  id: 'record-actions', type: 'actions', items: [
    { id: 'record', label: recordLabel, run: 'record', tone: 'good', ...(recordTitle ? { title: recordTitle } : {}) },
    ...extra,
    { id: 'drop-row', label: 'Strike out the last row', run: 'dropRow', tone: 'ghost' },
    { id: 'reveal', label: 'Show the true values', run: 'reveal', tone: 'ghost', title: 'After your readings' },
    { id: 'reset', label: 'Fresh bench', run: 'reset', tone: 'ghost', title: 'Everything back as new; your notebook stays' },
    { id: 'clear-notebook', label: 'Clear the notebook', run: 'clearNotebook', tone: 'ghost' },
  ],
});

/** The observation table of a station bench: the notebook's rows. */
export const stationTable = (columns, csv, empty) => ({ columns, csv, empty, select: (s) => s.rows, clear: 'clearRows' });
