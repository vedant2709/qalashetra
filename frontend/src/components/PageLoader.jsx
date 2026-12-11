/**
 * Branded full-screen loader — the Qalashetra wordmark (Fraunces) with a
 * brushstroke that paints itself in. Used for the initial auth check and lazy
 * route chunks. Pass `fullscreen={false}` for an inline (in-page) loader.
 */
export default function PageLoader({ label = "Qalashetra", fullscreen = true }) {
  const wrap = fullscreen
    ? "fixed inset-0 z-[100] grid place-items-center bg-surface texture-grain"
    : "min-h-[50vh] grid place-items-center";

  return (
    <div className={wrap}>
      <div className="flex flex-col items-center gap-3 brand-rise">
        <span className="font-headline-lg text-headline-lg text-primary tracking-tight">{label}</span>
        <svg width="140" height="14" viewBox="0 0 140 14" fill="none" aria-hidden="true">
          <path
            d="M3,8 C35,2 60,12 80,7 C100,3 125,10 137,6"
            pathLength="100"
            className="brush-draw text-secondary"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="sr-only">Loading…</span>
      </div>
    </div>
  );
}
