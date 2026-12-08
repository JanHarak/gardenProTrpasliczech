"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { TypeBadge } from "@/components/ui";
import { formatNumber } from "@/lib/dates";
import { deleteJournalEntry } from "../actions";
import type { TimelineEntry } from "./model";

/** Splits the text into a heading (first line) and the rest. */
export function splitText(text: string): { title: string; body: string } {
  const t = text.trim();
  const nl = t.indexOf("\n");
  if (nl === -1) return { title: t, body: "" };
  return { title: t.slice(0, nl).trim(), body: t.slice(nl + 1).trim() };
}

export function EntryCard({ entry, onEdit, onDeleted }: { entry: TimelineEntry; onEdit: () => void; onDeleted: (msg: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { title, body } = splitText(entry.text);
  const longTitle = title.length > 140;

  async function onDelete() {
    setBusy(true);
    setError(null);
    try {
      const r = await deleteJournalEntry(entry.id);
      if (r.ok) onDeleted("Zápis smazán.");
      else setError(r.error);
    } catch {
      setError("Zápis se nepodařilo smazat. Jste online?");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <article className="flex flex-wrap gap-4 rounded-2xl border border-border bg-surface px-3.5 py-3.5 min-[600px]:px-[18px] min-[600px]:py-4">
      <div className="flex min-w-0 flex-[999_1_280px] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={entry.type} />
          {entry.item ? <span className="text-[13px] font-semibold text-primary-dark">{entry.item.name}</span> : null}
          {entry.crop ? (
            entry.crop.slug ? (
              <Link href={`/plodiny/${entry.crop.slug}`} className="text-[13px] font-semibold">
                {entry.crop.name}
              </Link>
            ) : (
              <span className="text-[13px] font-semibold text-ink-soft">{entry.crop.name}</span>
            )
          ) : null}
          <span className="text-[13px] text-muted">
            <time dateTime={`${entry.date}T${entry.time}`}>{entry.time}</time>
            {entry.weather ? ` · ${entry.weather}` : ""}
          </span>
          {!entry.own && entry.author ? <span className="text-[13px] font-semibold text-muted">· {entry.author}</span> : null}
          {entry.harvestKg != null ? (
            <span className="badge" style={{ background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" }}>
              {formatNumber(entry.harvestKg, 2)} kg
            </span>
          ) : null}
        </div>
        {longTitle ? (
          <p className="m-0 text-[15px] leading-[1.55] whitespace-pre-line text-ink-soft">{entry.text}</p>
        ) : (
          <>
            <h4 className="m-0 text-base leading-snug font-bold min-[600px]:text-[17px]">{title}</h4>
            {body ? <p className="m-0 text-[15px] leading-[1.55] whitespace-pre-line text-ink-soft">{body}</p> : null}
          </>
        )}
        {entry.fromTask ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-dark">
            <Icon name="check" size={14} strokeWidth={3} className="text-primary" />
            Splněno z doporučených úkolů
          </span>
        ) : null}

        {entry.own ? (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {confirming ? (
            <>
              <span className="mr-1 text-[13px] font-semibold text-danger">Smazat zápis{entry.photos.length ? " i s fotkami" : ""}?</span>
              <button type="button" className="btn btn-danger min-h-11 px-3.5 text-sm" onClick={onDelete} disabled={busy}>
                {busy ? "Mažu…" : "Smazat"}
              </button>
              <button type="button" className="btn btn-ghost min-h-11 px-3.5 text-sm" onClick={() => setConfirming(false)} disabled={busy}>
                Zrušit
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost min-h-11 gap-1.5 px-2.5 text-[13px]" onClick={onEdit}>
                <Icon name="edit" size={16} />
                Upravit<span className="sr-only"> zápis {title.slice(0, 40)}</span>
              </button>
              <button type="button" className="btn btn-ghost min-h-11 gap-1.5 px-2.5 text-[13px] text-muted" onClick={() => setConfirming(true)}>
                <Icon name="trash" size={16} />
                Smazat<span className="sr-only"> zápis {title.slice(0, 40)}</span>
              </button>
            </>
          )}
        </div>
        ) : null}
        {error ? (
          <p role="alert" className="field-error m-0">
            {error}
          </p>
        ) : null}
      </div>

      {entry.photos.length ? (
        <ul className={`m-0 grid w-full list-none gap-2 p-0 min-[600px]:w-auto min-[600px]:max-w-[220px] min-[600px]:flex-[1_1_160px] ${entry.photos.length > 1 ? "grid-cols-2" : "grid-cols-1"}`} aria-label="Fotky">
          {entry.photos.map((p, i) => (
            <li key={p.path}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.url}
                    alt={`Fotka ${i + 1} z ${entry.photos.length} k zápisu: ${title.slice(0, 80)}`}
                    loading="lazy"
                    decoding="async"
                    className={`block w-full object-cover ${entry.photos.length === 1 ? "aspect-[4/3] max-[599px]:h-40" : "aspect-square"}`}
                  />
                  <span className="sr-only"> (otevře se v novém okně)</span>
                </a>
              ) : (
                <span className="flex aspect-[4/3] items-center justify-center rounded-xl border border-dashed border-border-strong bg-primary-tint text-[12px] font-semibold text-muted">
                  Fotka není dostupná
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
