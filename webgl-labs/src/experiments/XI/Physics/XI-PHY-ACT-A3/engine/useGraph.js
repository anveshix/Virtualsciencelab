import { createStation } from '../../../../../shared/station/createStation.js';
import { CFG, DATASETS, analyse, lineData, pageRows, position, readRow, ruler, scales } from './graph.js';

const drawHidden = (rnd, g) => ({ y: Object.fromEntries(Object.entries(DATASETS).map(([k, d]) => [k, d.xs.map((x) => d.f(x) + g() * d.noise * 0.8)])) });
const fresh = () => ({ dataset: 'springLoad', xScale: 'fill', yScale: 'fill', bars: 'drawn', origin: 'free', left: 1, right: 6, method: 'line', result: null });

export const station = createStation({
  code: CFG.code, seed: 0x9aa3, hidden: drawHidden, fresh, analyse, read: readRow,
  extend: ({ get, set, act, say, g }) => {
    const change = (patch) => { act({ ...patch, result: null }); set({ analysis: analyse(get().rows, get()) }); };
    return {
      setDataset: (dataset) => change({ dataset }),
      setXScale: (xScale) => change({ xScale }),
      setYScale: (yScale) => change({ yScale }),
      setBars: (bars) => change({ bars }),
      setOrigin: (origin) => change({ origin }),
      setLeft: (left) => change({ left }),
      setRight: (right) => change({ right }),
      setMethod: (method) => change({ method }),
      takeSlope: () => {
        const s = get(); const page = pageRows(s);
        if (page.length < 2) { act(); say('few', 'warn', 'Plot at least two points first', 'A slope needs a line through data.'); return; }
        const { ux, uy } = scales(s); const { yl, yr } = ruler(s); const at = (xp) => yl + ((yr - yl) * xp) / CFG.W; const read = () => g() * 0.04;
        let slope;
        if (s.method === 'line') { const a = at(1.5) + read(); const b = at(14.5) + read(); slope = ((b - a) * uy) / (13 * ux); }
        else { const a = position(s, page[0]); const b = position(s, page.at(-1)); slope = ((b.py - a.py + read()) * uy) / ((b.px - a.px) * ux); }
        const line = lineData(s);
        const within = page.filter((r) => Math.abs(r.y - (line.slope * r.x + line.intercept)) <= r.err).length;
        act({ result: { dataset: s.dataset, method: s.method, slope, intercept: (yl + read()) * uy, within, n: page.length } });
        set({ analysis: analyse(get().rows, get()) });
        say('slope', 'ok', 'Slope read from the graph', `${within} of ${page.length} points lie within their error bars of your line.`);
      },
    };
  },
});
export const useGraph = station.useStore;
