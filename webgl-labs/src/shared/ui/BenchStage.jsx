/**
 * BenchStage — the bench and its panels. Wide screens: panels float at the sides of a full-window bench, and can be put
 * away for a bigger view. Narrower ones: the bench keeps the top of the window and the panels scroll beneath it (see
 * .bench-* in index.css), so they can never bury it.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { view as stageView, viewKey, viewState, watchView } from '../view.js';
import { reveal, revealOffer, revealState, watchReveal } from '../reveal.js';

const CHIP = 'rounded-md border border-white/15 bg-slate-950/80 px-2.5 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800';

export function BenchStage({ background = '#070b14', title, glow, view, hud }) {
  const focused = useSyncExternalStore(watchView, viewState) === 'focus';
  const offer = useSyncExternalStore(watchReveal, revealOffer);
  const shown = useSyncExternalStore(watchReveal, revealState) === 'on';
  const revealButton = (where) => (offer ? (
    <button type="button" aria-pressed={shown} onClick={() => reveal.send('TOGGLE')} className={`${CHIP} ${where} ${shown ? 'border-yellow-300/70 text-yellow-200' : ''}`} title="Dots run the way conventional current does, faster for more current. A teaching aid: no one can see it at a real bench.">
      {shown ? `Hide ${offer}` : `Show ${offer} (I)`}
    </button>
  ) : null);

  useEffect(() => {
    const onKey = (e) => {
      const event = viewKey(e);
      if (event === 'REVEAL') { if (revealOffer()) { e.preventDefault(); reveal.send('TOGGLE'); } return; }
      if (event && stageView.can(event)) { e.preventDefault(); stageView.send(event); }
    };
    window.addEventListener('keydown', onKey);
    /* The next bench starts with its controls showing. */
    return () => { window.removeEventListener('keydown', onKey); if (stageView.can('EXIT')) stageView.send('EXIT'); };
  }, []);

  return (
    <div className="bench-stage relative h-dvh w-full overflow-hidden" style={{ background }}>
      {/* Above the bench, not on it: over the canvas the title hid the foot of whatever stood there. */}
      <header className="bench-title flex items-center gap-2 px-3 py-1.5 xl:hidden">
        <a href="#/" aria-label="All experiments" className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-[11px] text-slate-300">←</a>
        <p className="flex-1 text-center text-xs font-semibold leading-snug text-slate-200">{title}</p>
      </header>
      <div className="bench-view">
        <div className="pointer-events-none absolute inset-0" style={{ background: glow }} />
        {view}
        {revealButton('absolute bottom-2 right-2 xl:hidden')}
      </div>
      <div className="bench-hud">{hud}</div>
      <div className="absolute left-1/2 top-0.5 hidden -translate-x-1/2 gap-2 xl:flex">
        <button type="button" aria-pressed={focused} onClick={() => stageView.send('TOGGLE')} className={CHIP}>
          {focused ? 'Show controls (Esc)' : '⤢ Bigger view (F)'}
        </button>
        {revealButton('')}
      </div>
    </div>
  );
}
