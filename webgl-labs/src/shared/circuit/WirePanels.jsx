/**
 * The windows and controls that every wire-on-a-board lab shares: the screw gauge through the hand lens, the board's scale at a clamp through the lens, the notebook of what
 * was read from them, and the two groups of controls (gauge, length) that drive them. Built against a lab's own store.
 */
import { useMemo } from 'react';
import { GLASS } from '../ui/kit.jsx';
import { ScrewSVG } from '../measure/ReadingWindow.jsx';
import { EYES, PARALLAX_DIV } from './meters.js';
import { GAUGE, CLAMP_MM, gaugeView } from './wireKit.js';

/** `which(state)` says which wire is on the board. */
export function makeWirePanels(useStore, which) {
  function GaugeWindow() {
    const key = useStore((s) => `${which(s)}|${s.gauge.opening}|${s.gauge.place}|${s.gauge.angle}|${s.gauge.ratchet}|${s.gauge.inJaws}|${s.gauge.side}|${s.eye}`);
    const v = useMemo(() => { const s = useStore.getState(); return gaugeView(which(s), s.gauge, s.eye); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
    const g = useStore.getState().gauge; const eye = useStore((s) => s.eye);
    const jaws = !g.inJaws ? (v.rest.closed ? 'closed on nothing' : 'open, nothing between them') : v.rest.gripped ? 'closed on the wire' : 'loose round the wire';
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>Screw gauge, through the hand lens</span><span>{GAUGE.pitch} mm pitch · {GAUGE.n} divisions</span></div>
        <ScrewSVG inst={GAUGE} pos={v.disp.pos} parallax={(EYES[eye] ?? 0) * PARALLAX_DIV} label="screw gauge" rim="thimble" />
        <div className="mt-1 text-[11px] text-slate-400" data-probe="gauge-state">Jaws {jaws} · place {g.place + 1} · turned {g.angle}° · ratchet {g.ratchet ? 'on' : 'off'}</div>
      </div>
    );
  }

  function LengthWindow() {
    const clamp = useStore((s) => s.clamp); const eye = useStore((s) => s.eye);
    const centre = CLAMP_MM[clamp]; const par = (EYES[eye] ?? 0) * PARALLAX_DIV; const PX = 26; const CX = 320;
    const first = Math.ceil(centre - 12.5); const ticks = [];
    for (let mm = first; mm <= centre + 12.5; mm += 1) {
      const x = CX + (mm - centre) * PX; const ten = mm % 10 === 0; const five = mm % 5 === 0;
      ticks.push(<line key={mm} data-mm={mm} x1={x} x2={x} y1={92} y2={92 - (ten ? 42 : five ? 30 : 18)} stroke="#1b1b1b" strokeWidth={ten ? 2.2 : 1.2} />);
      if (ten) ticks.push(<text key={`t${mm}`} x={x} y={132} fontSize={24} fontWeight={600} textAnchor="middle" fill="#cbd5e1">{mm / 10}</text>);
    }
    const wx = CX + par * PX;
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Board scale at the {clamp === 'A' ? 'left' : 'right'} clamp, through the lens (cm)</div>
        <svg viewBox="0 0 640 150" className="w-full rounded-xl border border-white/5 bg-black/30" role="img" aria-label="Board scale" data-probe="length-window" data-end-x={wx.toFixed(1)}>
          <rect x={0} y={40} width={640} height={60} fill="#d9c9a4" />
          {ticks}
          <rect x={clamp === 'A' ? wx - 160 : wx} y={14} width={160} height={22} rx={3} fill="#a67c2e" />
          <polygon data-pointer="tip" points={`${wx - 5},36 ${wx + 5},36 ${wx},96`} fill="#dc2626" stroke="#450a0a" strokeWidth={0.8} />
          <desc>{`Wire end seen at ${(centre + par).toFixed(2)} mm of the scale (${clamp} clamp), eye ${eye}`}</desc>
        </svg>
      </div>
    );
  }

  /** The gauge readings and the length readings, as written down. */
  function GaugeNotebook() {
    const g = useStore((s) => s.gaugeRows); const l = useStore((s) => s.lengthRows);
    const th = 'px-1.5 py-1 text-left font-semibold text-slate-400'; const td = 'px-1.5 py-0.5 font-mono text-slate-300';
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="notebook">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Screw gauge readings</div>
        {g.length === 0 ? <div className="text-[11px] text-slate-500">None yet. First the zero error, with the jaws closed on nothing; then the wire.</div> : (
          <table className="w-full text-[11px]"><thead><tr><th className={th}>#</th><th className={th}>what</th><th className={th}>place</th><th className={th}>turn</th><th className={th}>P.S.R.</th><th className={th}>H.S.R.</th><th className={th}>mm</th><th className={th}> </th></tr></thead>
            <tbody>{g.map((r, i) => <tr key={r.id}><td className={td}>{i + 1}</td><td className={td}>{r.kind === 'zero' ? 'zero' : r.kind}</td><td className={td}>{r.kind === 'wire' ? r.place : '—'}</td><td className={td}>{r.kind === 'wire' ? `${r.angle}°` : '—'}</td><td className={td}>{r.psr.toFixed(1)}</td><td className={td}>{r.csr}</td><td className={td}>{r.obs.toFixed(2)}</td><td className="px-1.5 py-0.5 text-amber-200">{r.note}</td></tr>)}</tbody></table>
        )}
        <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Board scale readings (mm)</div>
        <div className="font-mono text-[12px] text-slate-200" data-probe="length-rows">{l.length ? l.map((r) => `${r.clamp} ${r.mm.toFixed(1)}`).join('  ·  ') : <span className="text-[11px] text-slate-500">None yet. Read each clamp: where the wire enters it.</span>}</div>
      </div>
    );
  }
  return { GaugeWindow, LengthWindow, GaugeNotebook };
}

/** The two control groups (gauge, length) for a spec's `controls`. */
export const wireControls = [
  {
    id: 'gauge', type: 'group', label: 'Screw gauge',
    children: [
      { id: 'gauge-wire', type: 'segmented', label: 'Between the jaws', get: (s) => (s.gauge.inJaws ? 'wire' : 'out'), set: 'setInJaws', options: [{ value: 'out', label: 'Nothing' }, { value: 'wire', label: 'The wire' }] },
      { id: 'gauge-opening', type: 'slider', min: 0, max: 1.2, step: 0.005, get: (s) => s.gauge.opening, set: 'setOpening', label: () => 'Thimble', accent: 'bg-gradient-to-r from-slate-700 to-slate-400', note: () => 'Turn it in until the ratchet clicks. Turning it back first and then in again is not the same as turning it in from the other side: the screw has a little backlash.' },
      { id: 'gauge-ratchet', type: 'segmented', label: 'Ratchet', get: (s) => (s.gauge.ratchet ? 'on' : 'off'), set: 'setRatchet', options: [{ value: 'on', label: 'Use it' }, { value: 'off', label: 'Turn by the thimble' }] },
      { id: 'gauge-place', type: 'segmented', label: 'Place along the wire', get: (s) => s.gauge.place, set: 'setPlace', options: [0, 1, 2, 3].map((k) => ({ value: k, label: `${k + 1}` })) },
      { id: 'gauge-angle', type: 'segmented', label: 'Wire turned to', get: (s) => s.gauge.angle, set: 'setAngle', options: [{ value: 0, label: '0°' }, { value: 90, label: '90°' }], note: () => 'A wire is not exactly round, nor the same all along.' },
      { id: 'gauge-actions', type: 'actions', items: [
        { id: 'gauge-close', label: 'Close the jaws', run: 'closeJaws', tone: 'ghost' },
        { id: 'read-gauge', label: 'Record the reading', run: 'readGauge', tone: 'primary', title: 'Writes down the two scales as you now see them' },
        { id: 'clear-gauge', label: 'Clear these', run: 'clearGauge', tone: 'ghost' },
      ] },
    ],
  },
  {
    id: 'length', type: 'group', label: 'Length of the wire',
    children: [
      { id: 'length-clamp', type: 'segmented', label: 'Read the scale at the', get: (s) => s.clamp, set: 'setClamp', options: [{ value: 'A', label: 'left clamp' }, { value: 'B', label: 'right clamp' }] },
      { id: 'length-actions', type: 'actions', items: [
        { id: 'read-length', label: 'Record the reading', run: 'readLength', tone: 'primary', title: 'Where the wire enters the clamp, to half a millimetre' },
        { id: 'clear-lengths', label: 'Clear these', run: 'clearLengths', tone: 'ghost' },
      ] },
    ],
  },
];
