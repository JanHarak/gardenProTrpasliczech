"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { JOURNAL_QUEUE_EVENT, flushJournalQueue, isQueueSupported, listQueuedJournalEntries, type QueuedJournalEntry } from "@/components/journal/offline-queue";
import { Sheet } from "@/components/ui-client";
import { TYPE_STYLES } from "@/lib/labels";
import { EntryCard } from "./EntryCard";
import { EntryForm, emptyDraft } from "./EntryForm";
import type { Draft, ItemOption, MonthGroup, TimelineEntry } from "./model";
import { sendQueuedEntry } from "./sync";

type Msg = { text: string; ok: boolean } | null;

/**
 * Client part of the journal: new entry panel (desktop) / sheet (mobile),
 * timeline with edit + delete, offline queue status and flushing.
 */
export function JournalWorkspace({
  userId,
  gardenId,
  canEdit,
  items,
  weatherHint,
  prefill,
  autoOpen,
  months,
  filters,
  emptyText,
  truncated,
}: {
  userId: string;
  gardenId: string;
  /** False for a viewer of a shared garden: no new entries, no edit/delete. */
  canEdit: boolean;
  items: ItemOption[];
  weatherHint: string | null;
  prefill: Draft | null;
  autoOpen: boolean;
  months: MonthGroup[];
  filters: ReactNode;
  emptyText: string;
  truncated: boolean;
}) {
  const router = useRouter();
  const [sheet, setSheet] = useState<{ mode: "new" } | { mode: "edit"; entry: TimelineEntry } | null>(null);
  const [panelKey, setPanelKey] = useState(0);
  const [msg, setMsg] = useState<Msg>(null);
  const [pending, setPending] = useState<QueuedJournalEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [initial] = useState<Draft>(() => prefill ?? emptyDraft());

  const reloadPending = useCallback(async () => {
    if (!isQueueSupported()) return;
    try {
      setPending(await listQueuedJournalEntries(userId));
    } catch {
      // IndexedDB unavailable (private mode) – nothing queued
    }
  }, [userId]);

  const flush = useCallback(async () => {
    if (!isQueueSupported() || !navigator.onLine) return;
    setSyncing(true);
    try {
      const sent = await flushJournalQueue(userId, (r) => sendQueuedEntry(r, userId));
      if (sent > 0) {
        setMsg({ text: sent === 1 ? "Odeslán 1 zápis uložený offline." : `Odesláno ${sent} zápisů uložených offline.`, ok: true });
        router.refresh();
      }
    } catch (err) {
      console.error("journal queue", err);
    } finally {
      setSyncing(false);
      reloadPending();
    }
  }, [userId, router, reloadPending]);

  useEffect(() => {
    // Initial read of IndexedDB + flush, deferred out of the effect body.
    const t = setTimeout(() => void flush(), 0);
    const onQueue = () => void reloadPending();
    const onOnline = () => void flush();
    window.addEventListener(JOURNAL_QUEUE_EVENT, onQueue);
    window.addEventListener("online", onOnline);
    // Background Sync in public/sw.js posts { type: "zc-flush-journal" } to open pages
    const onSwMessage = (e: MessageEvent) => {
      if (e.data?.type === "zc-flush-journal") void flush();
    };
    navigator.serviceWorker?.addEventListener("message", onSwMessage);
    return () => {
      window.removeEventListener(JOURNAL_QUEUE_EVENT, onQueue);
      window.removeEventListener("online", onOnline);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
      clearTimeout(t);
    };
  }, [flush, reloadPending]);

  // ?z-ukolu= on a phone: open the sheet straight away (desktop has the inline panel).
  useEffect(() => {
    if (!autoOpen || !window.matchMedia("(max-width: 599px)").matches) return;
    const t = setTimeout(() => setSheet({ mode: "new" }), 0);
    return () => clearTimeout(t);
  }, [autoOpen]);

  function onSaved(text: string) {
    setMsg({ text, ok: true });
    setSheet(null);
    setPanelKey((k) => k + 1);
    if (autoOpen) router.replace("/denik", { scroll: false });
  }

  const editDraft = (e: TimelineEntry): Draft => ({
    id: e.id,
    type: e.type,
    date: e.date,
    time: e.time,
    text: e.text,
    gardenItemId: e.item?.id ?? null,
    crop: e.crop,
    harvestKg: e.harvestKg != null ? String(e.harvestKg).replace(".", ",") : "",
    fromTaskId: null,
    fromTaskTitle: null,
    photos: e.photos,
  });

  const formProps = { userId, gardenId, items, weatherHint };
  const isEmpty = months.length === 0;

  return (
    <>
      {canEdit ? (
        <section aria-labelledby="new-h" className="hidden flex-col gap-3 rounded-2xl border border-border bg-surface p-[18px] min-[600px]:flex">
          <h2 id="new-h" className="m-0 text-base font-bold">
            Nový zápis
          </h2>
          <EntryForm key={`panel-${panelKey}`} {...formProps} initial={panelKey === 0 ? initial : emptyDraft()} variant="panel" onSaved={onSaved} autoFocus={autoOpen && panelKey === 0} />
        </section>
      ) : (
        <p className="m-0 rounded-2xl border border-border bg-surface px-[18px] py-3.5 text-sm text-muted">
          Tuto zahradu máte sdílenou jen pro čtení. Zápisy do deníku může přidávat její vlastník nebo člen s oprávněním k úpravám.
        </p>
      )}

      <p role="status" className={msg ? "m-0 text-[13px] font-semibold" : "sr-only"} style={{ color: msg?.ok ? "var(--color-primary-dark)" : "var(--color-danger)" }}>
        {msg?.text ?? ""}
      </p>

      {filters}

      {pending.length > 0 ? (
        <section aria-labelledby="queue-h" className="flex flex-col gap-2 rounded-2xl border border-warning-border bg-warning-bg p-4 text-warning-text">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="queue-h" className="m-0 flex items-center gap-2 text-[15px] font-bold">
              <Icon name="clock" size={18} />
              Čeká na odeslání ({pending.length})
            </h2>
            <button type="button" className="btn btn-secondary min-h-11 px-3.5 text-sm" onClick={() => void flush()} disabled={syncing}>
              {syncing ? "Odesílám…" : "Odeslat teď"}
            </button>
          </div>
          <p className="m-0 text-sm">Tyto zápisy jsou uložené jen v tomto zařízení a odešlou se, jakmile budete online.</p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {pending.map((r) => (
              <li key={r.clientId} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="badge" style={{ background: TYPE_STYLES[r.payload.type].bg, color: TYPE_STYLES[r.payload.type].fg }}>
                  {TYPE_STYLES[r.payload.type].label}
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.payload.text.split("\n")[0]}</span>
                {r.photos.length ? <span className="text-[13px]">{r.photos.length} × foto</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-7">
        {months.map((m) => (
          <section key={m.key} aria-labelledby={`m-${m.key}`} className="flex flex-col gap-5">
            <h2 id={`m-${m.key}`} className="m-0 text-[19px] font-bold tracking-[-0.01em]">
              {m.label}
            </h2>
            {m.days.map((d) => (
              <section key={d.date} aria-labelledby={`d-${d.date}`} className="flex flex-col gap-2.5">
                <h3 id={`d-${d.date}`} className="m-0 text-sm font-bold tracking-[0.02em] text-muted">
                  {d.label}
                </h3>
                {d.entries.map((e) => (
                  <EntryCard key={e.id} entry={e} onEdit={() => setSheet({ mode: "edit", entry: e })} onDeleted={(text) => setMsg({ text, ok: true })} />
                ))}
              </section>
            ))}
          </section>
        ))}
        {isEmpty ? <p className="m-0 rounded-2xl border border-dashed border-border-strong p-6 text-center text-muted">{emptyText}</p> : null}
        {truncated ? <p className="m-0 text-center text-[13px] text-muted">Zobrazeny jsou nejnovější zápisy. Starší najdete po výběru roku ve filtrech.</p> : null}
      </div>

      {canEdit ? (
        <button
          type="button"
          onClick={() => setSheet({ mode: "new" })}
          className="fixed right-5 bottom-[calc(80px+env(safe-area-inset-bottom))] z-30 flex h-14 cursor-pointer items-center gap-2 rounded-[18px] border-0 bg-primary px-5 text-[15px] font-bold text-on-primary shadow-[0_8px_20px_rgba(46,125,50,0.35)] min-[600px]:hidden"
        >
          <Icon name="plus" size={20} strokeWidth={2.5} />
          Zápis
          <span className="sr-only"> – nový zápis do deníku</span>
        </button>
      ) : null}

      <Sheet open={sheet !== null} onClose={() => setSheet(null)} title={sheet?.mode === "edit" ? "Upravit zápis" : "Nový zápis"}>
        {sheet ? (
          <EntryForm
            key={sheet.mode === "edit" ? `edit-${sheet.entry.id}` : `new-${panelKey}`}
            {...formProps}
            initial={sheet.mode === "edit" ? editDraft(sheet.entry) : panelKey === 0 ? initial : emptyDraft()}
            variant="sheet"
            onSaved={onSaved}
            onCancel={() => setSheet(null)}
            autoFocus
          />
        ) : null}
      </Sheet>
    </>
  );
}
