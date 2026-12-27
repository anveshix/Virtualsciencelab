/**
 * The convex-mirror bench's pictures: the four scale lenses with the index marks of the uprights, and the pin against the image in the air as the eye
 * sees it from two head positions — the pin I against the lens's image of the pin O (mirror away), or the pin O against its own image come back from
 * the mirror (mirror in). Drawn from the traced state (auxlens.js); none of it prints the answer.
 */
import { GLASS } from '../ui/kit.jsx';
import { Lens } from '../optics/OpticsPanels.jsx';
import { EYE_DIST, touching } from './auxlens.js';
import { EYE_SIGMA } from '../optics/optics.js';

const TITLE = 'text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';
const NOTE = 'mb-1.5 text-[10px] text-slate-500';
const DIM = '#64748b';

export function makeAuxScales(useStore) {
  return function AuxScales() {
    const o = useStore((s) => s.pinOX); const l = useStore((s) => s.lensX); const m = useStore((s) => s.mirrorX); const i = useStore((s) => s.pinIX);
    const on = useStore((s) => s.mirrorOn); const needle = useStore((s) => s.needle);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={TITLE}>The bench scale under each index mark</div>
        <div className={NOTE}>read to 1 mm divisions, as with a ruler</div>
        <Lens label="Pin O upright" mark={o} probe="scale-O" />
        <Lens label="Lens upright" mark={l} probe="scale-L" />
        {on ? <Lens label="Mirror upright" mark={m} probe="scale-M" badge={needle ? 'needle in place' : null} /> : <div className="mb-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1 text-[11px] text-slate-400" data-probe="scale-M">Mirror: put away on the table</div>}
        <Lens label="Pin I upright" mark={i} probe="scale-I" badge={needle ? 'needle in place' : null} />
      </div>
    );
  };
}

const PPX = 140; const PW = 250; const PH = 190;     // pixels per cm in a view
const CX = PW / 2; const CY = 95;

/** One view: the pin, rising from below with its tip pointing up, against the image, hanging from above with its tip pointing down. */
function View({ head, shift, dy, seen, real, blur, wide, label, said }) {
  const px = CX + shift * PPX; const py = Math.min(PH - 6, Math.max(6, CY + dy * PPX));               // the pin tip: shifted sideways by parallax, lower if the image is higher
  const sd = Math.min(2.2, Math.max(0.5, blur * PPX * 0.3));
  const id = `blur${head}`;
  return (
    <div className="flex-1">
      <div className="mb-0.5 text-center text-[10px] text-slate-400">{label}</div>
      <svg viewBox={`0 0 ${PW} ${PH}`} className="w-full rounded-lg border border-white/5 bg-black/60" role="img" aria-label={`Pin and image seen with the head ${label}`} data-probe={`pin-${head}`}>
        <defs><filter id={id} x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation={sd} /></filter></defs>
        {real && seen ? (
          <g>
            <polygon data-image="tip" points={`${CX - wide},0 ${CX + wide},0 ${CX},${CY}`} fill="#fbbf24" opacity={0.85} filter={`url(#${id})`} />
            <polygon data-pin="tip" points={`${px - 3.5},${PH} ${px + 3.5},${PH} ${px},${py}`} fill="#d1d5db" stroke="#0f172a" strokeWidth={0.8} />
          </g>
        ) : <text x={PW / 2} y={PH / 2} fill={DIM} fontSize={12} textAnchor="middle">{real ? 'the eye is outside the beam: no image from here' : 'no real image to see'}</text>}
      </svg>
      <div className="mt-0.5 text-center text-[10px] text-slate-500">{said}</div>
    </div>
  );
}

export function makeAuxViews(useStore) {
  return function AuxViews() {
    const on = useStore((s) => s.mirrorOn); const vw = useStore((s) => s.vw);
    const p = on ? vw.pin2 : vw.pin1; const im = on ? vw.rv : vw.lv;
    const blur = im && im.real ? Math.hypot(im.rho / Math.SQRT2, EYE_SIGMA) : 0;
    const say = (i) => (!p.real ? 'no real image' : !p.seen[i] ? 'the image is lost from here' : Math.abs(p.dy) > 0.5 ? `the image is ${Math.abs(p.dy).toFixed(1)} cm ${p.dy > 0 ? 'above' : 'below'} the pin tip` : touching(p) ? 'the tips seem to touch' : p.shifts[i] < 0 ? 'the pin seems to the left of the image' : 'the pin seems to the right of the image');
    const wide = 3.5;
    const mk = (i, head, label) => <View key={head} head={head} shift={p.shifts[i]} dy={p.dy} seen={p.seen[i]} real={p.real} blur={blur} wide={wide} label={label} said={say(i)} />;
    const tip = (i) => (p.real && p.seen[i] ? Math.round(p.shifts[i] * PPX) : null);
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className={TITLE}>{on ? 'The pin O against its own image' : 'The pin I against the image of O'}</div>
        <div className={NOTE}>eye {EYE_DIST} cm {on ? 'in front of the pin O' : 'beyond the pin I'}; head {p.real && p.seen[0] ? `${p.e.toFixed(1)} cm` : '—'} either way</div>
        <div className="flex gap-2" data-probe="pin" data-stage={on ? 'mirror' : 'lens'} data-tip-left={tip(0) ?? ''} data-tip-right={tip(1) ?? ''}>{mk(0, 'left', 'head to the left')}{mk(1, 'right', 'head to the right')}</div>
        <div className="mt-1 text-[11px] text-slate-500">{on ? 'The tips touch from both sides only when the image has come back exactly on the pin: the light has then struck the mirror along its radii.' : 'If the pin seems to move against the image when you change sides, it is not at the image: move it to where it stays put.'}</div>
      </div>
    );
  };
}
