import { Page } from "@/components/ui";

/**
 * Instant loading skeleton for every signed-in app route. Next.js wraps each
 * page segment in a <Suspense> boundary with this file as the fallback, so a
 * navigation paints the shell (side menu, header) and this skeleton at once,
 * while the page's server data streams in. Routes with a distinct layout
 * (e.g. planovac) provide their own loading.tsx that overrides this one.
 */
export default function AppLoading() {
  return (
    <Page>
      <span role="status" className="sr-only">
        Načítá se…
      </span>
      <div aria-hidden="true" className="contents">
        {/* header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <Bar className="h-3.5 w-40" />
            <Bar className="h-8 w-56 sm:w-72" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5 max-[599px]:hidden">
            <Bar className="h-11 w-32 rounded-[10px]" />
            <Bar className="h-11 w-28 rounded-[10px]" />
          </div>
        </div>
        {/* content cards */}
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card flex flex-col gap-3.5">
              <Bar className="h-5 w-32" />
              <Bar className="h-4 w-full" />
              <Bar className="h-4 w-11/12" />
              <Bar className="h-4 w-2/3" />
              <Bar className="mt-1 h-20 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}

function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-[var(--color-border)] ${className}`} />;
}
