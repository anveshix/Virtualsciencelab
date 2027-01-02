/**
 * The circuit bench's pictures for the panel: the face of a moving-coil meter with its needle (seen from where the eye is), and the list of leads on the bench with a
 * button to take each off. A lab builds its own instruments from the same state; these are the ones every bench has.
 */
import { useMemo } from 'react';
import { GLASS } from '../ui/kit.jsx';
import { KINDS, termShort } from './parts.js';
import { SWEEP, EYES, PARALLAX_DIV, angleOf, lcOfRange, markLabel } from './meters.js';

const INK = '#cbd5e1'; const DIM = '#64748b';
const CX = 200; const CY = 236; const RINGS = [186, 140, 96];                  // the pivot of the needle and the radii of the scales, in the lens

const pt = (r, deg) => [CX + r * Math.sin((deg * Math.PI) / 180), CY - r * Math.cos((deg * Math.PI) / 180)];
const fmt = (x, dp) => x.toFixed(dp);

/** The face of a meter as the student sees it: both scales (outer for range 0, inner for range 1), the needle, and the mirror strip under the outer scale. */
export function makeDial(useStore, defs, id) {
  const d = defs.find((x) => x.id === id);
  const unit = KINDS[d.kind].dial(d, { range: 0 }).unit;
  const face = d.ranges.map((r, k) => {
    const marks = [];
    for (let m = 0; m <= r.div; m += 1) {
      const a = angleOf(m, r.div); const label = markLabel(r, m, k >= 2); const long = label !== null; const mid = (r.centre ? m - r.div / 2 : m) % 5 === 0; const len = long ? 15 : mid ? 11 : 7; const R = RINGS[k] ?? RINGS.at(-1);
      const [x1, y1] = pt(R - len, a); const [x2, y2] = pt(R, a); const [lx, ly] = pt(R - 26, a);
      marks.push(<line key={`${k}-${m}`} data-div={m} data-range={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1b1b1b" strokeWidth={long ? 2.1 : 1.2} />);
      if (long) marks.push(<text key={`l${k}-${m}`} x={lx} y={ly + 4} fontSize={[13, 11, 10][k] ?? 10} fontWeight={600} textAnchor="middle" fill="#1b1b1b">{label}</text>);
    }
    return marks;
  });
  return function Dial() {
    const theta = useStore((s) => Math.round(s.p[id].theta * 50) / 50);
    const range = useStore((s) => s.p[id].range); const eye = useStore((s) => s.eye); const burnt = useStore((s) => s.p[id].burnt);
    const kk = d.ranges[range].k ?? 1; const fsShown = +(d.ranges[range].fs * kk).toPrecision(6); const n = d.ranges[range].div; const lc = lcOfRange(d.ranges[range]) * kk; const centre = Boolean(d.ranges[range].centre);
    const apparent = theta + (EYES[eye] ?? 0) * PARALLAX_DIV;
    const tip = pt(RINGS[0] + 8, angleOf(apparent, n)); const bl = pt(4, angleOf(apparent, n) + 90); const br = pt(4, angleOf(apparent, n) - 90);
    const image = pt(RINGS[0] - 18, angleOf(theta, n)); const image2 = pt(RINGS[0] - 5, angleOf(theta, n));
    const [mx1, my1] = pt(RINGS[0] - 22, -SWEEP / 2 - 4); const [mx2, my2] = pt(RINGS[0] - 22, SWEEP / 2 + 4);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          <span>{d.name}</span>
          <span className={burnt ? 'text-rose-300' : 'text-slate-400'}>{burnt ? 'burnt out' : centre ? `${fsShown}–0–${fsShown} ${unit}` : `range 0–${fsShown} ${unit}`}</span>
        </div>
        <svg viewBox="0 0 400 252" className="w-full rounded-xl border border-white/5 bg-black/40" role="img" aria-label={`${d.name} dial`} data-probe={`dial-${id}`} data-pointer-theta={theta.toFixed(2)}>
          <path d={`M ${pt(RINGS[0] + 20, -SWEEP / 2 - 8).join(' ')} A ${RINGS[0] + 20} ${RINGS[0] + 20} 0 0 1 ${pt(RINGS[0] + 20, SWEEP / 2 + 8).join(' ')} L ${CX} ${CY} Z`} fill="#efe9d6" />
          <path d={`M ${mx1} ${my1} A ${RINGS[0] - 22} ${RINGS[0] - 22} 0 0 1 ${mx2} ${my2}`} fill="none" stroke="#b8bcc4" strokeWidth={5} opacity={0.85} />
          {d.ranges.map((r, k) => {
            const R = RINGS[k] ?? RINGS.at(-1); const [ax, ay] = pt(R, -SWEEP / 2); const [bx, by] = pt(R, SWEEP / 2);
            return <path key={k} d={`M ${ax} ${ay} A ${R} ${R} 0 0 1 ${bx} ${by}`} fill="none" stroke="#1b1b1b" strokeWidth={1.4} />;
          })}
          {face}
          <text x={CX} y={CY - (d.ranges.length > 2 ? 34 : 60)} fontSize={d.ranges.length > 2 ? 18 : 22} fontWeight={700} textAnchor="middle" fill="#1b1b1b">{unit}</text>
          <line x1={image[0]} y1={image[1]} x2={image2[0]} y2={image2[1]} stroke="#7c1d1d" strokeWidth={2} opacity={0.55} />
          <polygon data-pointer="tip" points={`${tip[0]},${tip[1]} ${bl[0]},${bl[1]} ${br[0]},${br[1]}`} fill={burnt ? '#6b7280' : '#b91c1c'} />
          <circle cx={CX} cy={CY} r={7} fill="#111827" />
          <desc>{`${d.name} needle at ${fmt(Math.round(apparent * 20) / 20, 2)} divisions of ${n} as seen from your position, scale ${fsShown} ${unit}, eye ${eye}${centre ? ', centre zero' : ''}`}</desc>
        </svg>
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
          <span>{n} divisions · {fmt(lc, lc >= 0.1 ? 2 : 3)} {unit} each</span>
          <button type="button" data-action={`tap-${id}`} onClick={() => useStore.getState().tapMeter(id)} className="rounded-lg border border-white/15 px-2 py-0.5 text-[11px] text-slate-300 transition hover:bg-white/10">Tap the case</button>
        </div>
      </div>
    );
  };
}

/** The leads on the bench, each with its two ends named and a button to take it off. */
export function makeLeadList(useStore, defs) {
  const nameOf = (post) => { const dot = post.indexOf('.'); const d = defs.find((x) => x.id === post.slice(0, dot)); return d ? termShort(d, post.slice(dot + 1)) : post; };
  return function LeadList() {
    const key = useStore((s) => s.leads.map((l) => `${l.id}:${l.a}:${l.b}`).join('|'));
    const sel = useStore((s) => `${s.sel.a}|${s.sel.b}`);
    const leads = useMemo(() => useStore.getState().leads, [key]);          // eslint-disable-line react-hooks/exhaustive-deps
    const [a, b] = sel.split('|');
    return (
      <div className={`${GLASS} mb-3 p-3`} data-probe="lead-list">
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">Leads on the bench — {leads.length}</div>
        {a || b ? <div className="mb-1 rounded-lg bg-sky-400/10 px-2 py-1 text-[11px] text-sky-200">{a ? nameOf(a) : '…'} to {b ? nameOf(b) : '…'}{a && b ? '' : ' — choose the other end'}</div> : null}
        {leads.length === 0 ? <div className="text-[11px] text-slate-500">Nothing is connected. Click a binding post on the bench, then another, or choose the two ends below.</div> : (
          <ul className="space-y-1">
            {leads.map((l) => (
              <li key={l.id} className="flex items-center justify-between rounded-lg bg-black/20 px-2 py-1 text-[12px] text-slate-200">
                <span>{nameOf(l.a)} <span className="text-slate-500">→</span> {nameOf(l.b)}</span>
                <button type="button" data-action={`lead-off-${l.id}`} onClick={() => useStore.getState().disconnect(l.id)} className="ml-2 rounded-md border border-white/15 px-1.5 text-[11px] text-slate-400 transition hover:bg-white/10" aria-label="Take this lead off">×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };
}

/** The controls every bench has for wiring: two lists of posts, a button to fix the lead, a button for all of them off — and the list. */
export function wiringControls(terminals, defs, LeadList) {
  const options = [{ value: '', label: '— choose a post —' }, ...terminals.map((t) => ({ value: t.value, label: t.label, group: defs.find((d) => d.id === t.part).name }))];
  return [
    {
      id: 'wiring', type: 'group', label: 'Wiring',
      children: [
        { id: 'wire-from', type: 'select', label: 'Lead from', get: (s) => s.sel.a, set: 'setSelA', options },
        { id: 'wire-to', type: 'select', label: 'to', get: (s) => s.sel.b, set: 'setSelB', options },
        { id: 'wire-actions', type: 'actions', items: [
          { id: 'connect', label: 'Fix the lead', run: 'connectSelected', tone: 'primary', title: 'Joins the two posts with a length of copper wire' },
          { id: 'clear-leads', label: 'Take every lead off', run: 'clearLeads', tone: 'ghost' },
          { id: 'replace', label: 'Replace what failed', run: 'replace', tone: 'warn', title: 'A new fuse, or a new meter: whatever caused the failure is still in the circuit' },
        ] },
        { id: 'lead-list', type: 'custom', Component: LeadList },
      ],
    },
  ];
}
