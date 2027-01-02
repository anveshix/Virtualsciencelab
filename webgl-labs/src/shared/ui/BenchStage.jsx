/**
 * BenchStage — the bench and its panels. Wide screens: panels float at the sides of a full-window bench. Narrower ones: the
 * bench keeps the top of the window and the panels scroll beneath it (see .bench-* in index.css), so they can never bury it.
 */
export function BenchStage({ background = '#070b14', title, glow, view, hud }) {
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
      </div>
      <div className="bench-hud">{hud}</div>
    </div>
  );
}
