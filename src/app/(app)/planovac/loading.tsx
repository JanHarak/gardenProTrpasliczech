/**
 * Loading skeleton for the planner. The planner fills the viewport (no Page
 * wrapper, its own full-height canvas), so this mirrors that shape instead of
 * the generic card-grid skeleton in the parent (app)/loading.tsx.
 */
export default function PlannerLoading() {
  return (
    <div className="flex h-[calc(100dvh-6rem)] w-full flex-col gap-3 px-[clamp(16px,3vw,40px)] pt-5 sm:pt-8">
      <span role="status" className="sr-only">
        Načítám plánovač…
      </span>
      <div aria-hidden="true" className="flex items-center justify-between gap-4">
        <div className="h-7 w-48 animate-pulse rounded-md bg-[var(--color-border)]" />
        <div className="flex gap-2.5">
          <div className="h-10 w-24 animate-pulse rounded-[10px] bg-[var(--color-border)]" />
          <div className="h-10 w-24 animate-pulse rounded-[10px] bg-[var(--color-border)]" />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="flex flex-1 animate-pulse items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface-alt"
      >
        <span className="text-sm text-muted">Načítám plán zahrady…</span>
      </div>
    </div>
  );
}
