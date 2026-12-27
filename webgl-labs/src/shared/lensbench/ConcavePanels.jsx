/**
 * The concave-lens bench's own picture: the four scale windows under the index marks of the lamp, the convex lens, the concave lens (a note when it is put away
 * on the table) and the card or pin. The card, the pin and the results are the optics kit's (../optics/OpticsPanels.jsx).
 */
import { GLASS } from '../ui/kit.jsx';
import { Lens } from '../optics/OpticsPanels.jsx';

export function makeConcaveScales(useStore) {
  return function ConcaveScales() {
    const o = useStore((s) => s.objectX); const l1 = useStore((s) => s.lensX); const l2 = useStore((s) => s.lens2X); const c = useStore((s) => s.screenX);
    const inn = useStore((s) => s.lens2On === 'in'); const needle = useStore((s) => s.needle); const pin = useStore((s) => s.screenKind === 'pin');
    return (
      <div className={`${GLASS} mb-3 p-3`}>
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400"><span>The bench scale under each index mark</span><span className="normal-case tracking-normal text-slate-500">1 mm divisions</span></div>
        <Lens label="Lamp upright" mark={o} probe="scale-obj" />
        <Lens label="Convex lens upright" mark={l1} probe="scale-lens" />
        {inn ? <Lens label="Concave lens upright" mark={l2} probe="scale-lens2" badge={needle ? 'needle in place' : null} /> : <div className="mb-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-2 py-1 text-[11px] text-slate-400" data-probe="scale-lens2">Concave lens: put away on the table</div>}
        <Lens label={pin ? 'Pin upright' : 'Screen upright'} mark={c} probe="scale-scr" badge={needle ? 'needle in place' : null} />
      </div>
    );
  };
}
