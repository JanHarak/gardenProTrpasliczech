"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { CheckSquare } from "@/components/ui-client";
import { setTaskDone } from "../actions";

export type TodayTask = { id: string; title: string; meta: string | null; done: boolean; overdue: boolean };

/**
 * "Doporučeno na dnes": tick-off list with optimistic UI and progress.
 * After ticking a task the user is offered to write it into the journal.
 * Mobile shows the first 4 tasks (docs: "zkrácený přehled se 4 úkoly").
 */
export function TodayTasks({ tasks, titleId, mobileLimit = 4 }: { tasks: TodayTask[]; titleId: string; mobileLimit?: number }) {
  const [optimistic, setOptimistic] = useOptimistic(tasks, (state, change: { id: string; done: boolean }) =>
    state.map((t) => (t.id === change.id ? { ...t, done: change.done } : t)),
  );
  const [, startTransition] = useTransition();
  const [offer, setOffer] = useState<{ id: string; title: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doneCount = optimistic.filter((t) => t.done).length;
  const total = optimistic.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  function toggle(t: TodayTask) {
    const next = !t.done;
    setError(null);
    setOffer(next ? { id: t.id, title: t.title } : offer?.id === t.id ? null : offer);
    startTransition(async () => {
      setOptimistic({ id: t.id, done: next });
      const res = await setTaskDone(t.id, next);
      if ("error" in res) {
        setError(res.error);
        setOffer(null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="card-title">
          <span className="min-[600px]:hidden">Na dnes</span>
          <span className="max-[599px]:hidden">Doporučeno na dnes</span>
        </h2>
        <span className="text-[13px] font-semibold text-primary" aria-live="polite">
          {doneCount} z {total} hotovo
        </span>
      </div>
      <div role="progressbar" aria-label="Splněné úkoly na dnes" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-[3px] bg-segment">
        <div className="h-full rounded-[3px] bg-primary transition-[width]" style={{ width: `${pct}%` }} />
      </div>

      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {optimistic.map((t, i) => (
          <li key={t.id} className={i >= mobileLimit ? "max-[599px]:hidden" : undefined}>
            <button
              type="button"
              aria-pressed={t.done}
              onClick={() => toggle(t)}
              className="flex min-h-[52px] w-full cursor-pointer items-start gap-3 rounded-[10px] border-0 bg-transparent px-2 py-2.5 text-left text-ink hover:bg-surface-alt"
            >
              <CheckSquare done={t.done} />
              <span className="flex min-w-0 flex-col gap-[3px]">
                <span className={`text-[15px] font-semibold ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                {t.meta || t.overdue ? (
                  <span className="text-[13px] text-muted">
                    {t.overdue ? <span className="font-semibold text-danger">Nestihli jste · </span> : null}
                    {t.meta}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="empty:hidden">
        {offer ? (
          <div className="flex flex-wrap items-center gap-2 rounded-[12px] bg-primary-tint px-3.5 py-2.5 text-sm text-primary-dark">
            <Icon name="check" size={18} />
            <span className="min-w-0 flex-1">Hotovo. Zapsat do deníku?</span>
            <Link href={`/denik?z-ukolu=${offer.id}`} className="inline-flex min-h-11 items-center font-bold">
              Zapsat do deníku
            </Link>
            <button type="button" onClick={() => setOffer(null)} aria-label="Nezapisovat" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-primary-dark">
              <Icon name="x" size={18} />
            </button>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="m-0 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
