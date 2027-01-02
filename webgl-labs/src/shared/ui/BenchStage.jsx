/**
 * BenchStage — the bench and its panels. Wide screens: panels float at the sides of a full-window bench. Narrower ones: the
 * bench keeps the top of the window and the panels scroll beneath it (see .bench-* in index.css), so they can never bury it.
 */
export function BenchStage({ background = '#070b14', title, glow, view, hud }) {
  return (
    <div className="bench-stage relative h-dvh w-full overflow-hidden" style={{ background }}>
      <div className="bench-view">
        <div className="pointer-events-none absolute inset-0" style={{ background: glow }} />
        {view}
        {title ? <p className="pointer-events-none absolute inset-x-0 bottom-1 px-4 text-center text-xs font-semibold text-slate-200 xl:hidden">{title}</p> : null}
      </div>
      <div className="bench-hud">{hud}</div>
    </div>
  );
}
