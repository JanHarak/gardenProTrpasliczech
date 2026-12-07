"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { compressImage } from "@/components/journal/image";
import { enqueueJournalEntry, isQueueSupported } from "@/components/journal/offline-queue";
import { isoToPragueLocal } from "@/components/journal/time";
import { MAX_PHOTOS, type JournalEntryPayload } from "@/components/journal/types";
import { JOURNAL_TYPES, TYPE_STYLES } from "@/lib/labels";
import type { JournalType } from "@/lib/types";
import { saveJournalEntry } from "../actions";
import { CropPicker } from "./CropPicker";
import type { CropRef, Draft, ItemOption, PhotoRef } from "./model";
import { discardJournalPhotos, isNetworkError, uploadJournalPhotos } from "./sync";

type NewPhoto = { key: string; blob: Blob; url: string };

export function emptyDraft(): Draft {
  const now = isoToPragueLocal(Date.now());
  return { id: null, type: "care", date: now.date, time: now.time, text: "", gardenItemId: null, crop: null, harvestKg: "", fromTaskId: null, fromTaskTitle: null, photos: [] };
}

/**
 * New / edit entry form. Used inline on desktop (panel) and inside the
 * bottom Sheet on mobile and for editing.
 */
export function EntryForm({
  userId,
  gardenId,
  items,
  weatherHint,
  initial,
  variant,
  onSaved,
  onCancel,
  autoFocus = false,
}: {
  userId: string;
  gardenId: string;
  items: ItemOption[];
  weatherHint: string | null;
  initial: Draft;
  variant: "panel" | "sheet";
  onSaved: (message: string, queued: boolean) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const editing = Boolean(initial.id);
  const [type, setType] = useState<JournalType>(initial.type);
  const [text, setText] = useState(initial.text);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [itemId, setItemId] = useState(initial.gardenItemId ?? "");
  const [crop, setCrop] = useState<CropRef | null>(initial.crop);
  const [kg, setKg] = useState(initial.harvestKg);
  const [fromTaskId, setFromTaskId] = useState(initial.fromTaskId);
  const [kept, setKept] = useState<PhotoRef[]>(initial.photos);
  const [added, setAdded] = useState<NewPhoto[]>([]);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const clientIdRef = useRef<string | null>(null);
  const addedRef = useRef(added);
  useEffect(() => {
    addedRef.current = added;
  }, [added]);

  useEffect(() => {
    if (autoFocus) textRef.current?.focus();
  }, [autoFocus]);

  // Free object URLs of previews on unmount.
  useEffect(() => () => addedRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const photoCount = kept.length + added.length;
  const [today] = useState(() => isoToPragueLocal(Date.now()).date);

  function reset() {
    const d = emptyDraft();
    setType(d.type);
    setText("");
    setDate(d.date);
    setTime(d.time);
    setItemId("");
    setCrop(null);
    setKg("");
    setFromTaskId(null);
    setKept([]);
    added.forEach((p) => URL.revokeObjectURL(p.url));
    setAdded([]);
    clientIdRef.current = null;
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photoCount;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > room) setError({ msg: `K zápisu lze přidat nejvýš ${MAX_PHOTOS} fotky.`, field: "photos" });
    else setError(null);
    setProcessing(true);
    const next: NewPhoto[] = [];
    for (const f of list) {
      try {
        const blob = await compressImage(f);
        next.push({ key: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) });
      } catch {
        setError({ msg: `Fotku „${f.name}“ se nepodařilo načíst. Zkuste formát JPEG.`, field: "photos" });
      }
    }
    setAdded((a) => [...a, ...next]);
    setProcessing(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || processing) return;
    if (!text.trim()) {
      setError({ msg: "Napište, co se na zahradě dělo.", field: "text" });
      textRef.current?.focus();
      return;
    }
    if (type === "harvest" && kg.trim() && !(Number(kg.replace(",", ".")) > 0)) {
      setError({ msg: "Zadejte množství v kilogramech, např. 1,5.", field: "harvestKg" });
      return;
    }
    setError(null);
    clientIdRef.current ??= crypto.randomUUID();
    const payload: JournalEntryPayload = {
      clientId: clientIdRef.current,
      id: initial.id,
      gardenId,
      type,
      date,
      time,
      text: text.trim(),
      gardenItemId: itemId || null,
      cropPk: crop?.cropPk ?? null,
      harvestKg: type === "harvest" && kg.trim() ? Number(kg.replace(",", ".")) : null,
      fromTaskId,
      photos: kept.map((p) => p.path),
    };

    const queue = async () => {
      await enqueueJournalEntry(
        userId,
        payload,
        added.map((p, i) => ({ name: `foto-${i + 1}.jpg`, type: "image/jpeg", blob: p.blob })),
      );
      reset();
      onSaved("Jste offline. Zápis je uložený v zařízení a odešle se, jakmile budete online.", true);
    };

    setSaving(true);
    try {
      if (!editing && !navigator.onLine && isQueueSupported()) {
        await queue();
        return;
      }
      let uploaded: string[] = [];
      try {
        uploaded = await uploadJournalPhotos(userId, added.map((p) => p.blob));
      } catch (err) {
        if (!editing && isNetworkError(err) && isQueueSupported()) {
          await queue();
          return;
        }
        setError({ msg: "Fotky se nepodařilo nahrát. Zkuste to prosím znovu.", field: "photos" });
        return;
      }
      let result;
      try {
        result = await saveJournalEntry({ ...payload, photos: [...payload.photos, ...uploaded] });
      } catch (err) {
        await discardJournalPhotos(uploaded);
        if (!editing && isNetworkError(err) && isQueueSupported()) {
          await queue();
          return;
        }
        throw err;
      }
      if (!result.ok) {
        setError({ msg: result.error, field: result.field });
        return;
      }
      const itemName = items.find((i) => i.id === itemId)?.name;
      const msg = editing ? "Zápis upraven." : itemName ? `Zápis uložen k záhonu ${itemName}.` : "Zápis uložen.";
      if (!editing) reset();
      onSaved(msg, false);
    } catch (err) {
      console.error(err);
      setError({ msg: "Zápis se nepodařilo uložit. Zkuste to prosím znovu." });
    } finally {
      setSaving(false);
    }
  }

  const isSheet = variant === "sheet";
  const errId = `${id}-err`;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      {fromTaskId && initial.fromTaskTitle ? (
        <div className="flex items-center justify-between gap-2 rounded-[10px] bg-primary-tint py-1 pr-1 pl-3 text-[13px] font-semibold text-primary-dark">
          <span className="flex items-center gap-1.5">
            <Icon name="check" size={14} strokeWidth={3} />Z úkolu: {initial.fromTaskTitle}
          </span>
          <button type="button" onClick={() => setFromTaskId(null)} className="flex size-11 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-primary-dark" aria-label="Zrušit vazbu na úkol">
            <Icon name="x" size={16} />
          </button>
        </div>
      ) : null}

      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">Typ zápisu</legend>
        <div className={isSheet ? "grid grid-cols-4 gap-1.5" : "flex flex-wrap gap-2"}>
          {JOURNAL_TYPES.map((t) => {
            const on = t === type;
            const s = TYPE_STYLES[t];
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => setType(t)}
                className={`cursor-pointer border font-bold ${isSheet ? "min-h-11 rounded-xl px-1 text-[12px]" : "min-h-11 rounded-full px-3.5 text-[13px]"}`}
                style={{ background: on ? s.bg : "var(--color-surface)", color: on ? s.fg : "var(--color-ink-soft)", borderColor: on ? s.fg : "var(--color-border-strong)" }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5">
        <span className={isSheet ? "text-[13px] font-semibold" : "sr-only"}>{isSheet ? "Co se dělo?" : "Text zápisu"}</span>
        <textarea
          ref={textRef}
          rows={3}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error?.field === "text") setError(null);
          }}
          required
          maxLength={5000}
          aria-invalid={error?.field === "text"}
          aria-describedby={error ? errId : `${id}-hint`}
          placeholder={isSheet ? "Např. Zakryla jsem jahodník textilií." : "Co se dnes na zahradě dělo? Třeba: Zakryla jsem jahodník textilií."}
          className="input bg-background text-[15px] leading-normal"
        />
        <span id={`${id}-hint`} className="text-[12px] text-muted">
          První řádek se zobrazí jako nadpis zápisu.
        </span>
      </label>

      <div className="grid grid-cols-2 gap-2.5 min-[600px]:grid-cols-[1fr_1fr_1.4fr]">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
          Datum
          <input type="date" className="input min-h-11" value={date} max={today} required onChange={(e) => setDate(e.target.value)} aria-invalid={error?.field === "date"} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
          Čas
          <input type="time" className="input min-h-11" value={time} required onChange={(e) => setTime(e.target.value)} />
        </label>
        <label className="col-span-2 flex flex-col gap-1.5 text-[13px] font-semibold text-ink-soft min-[600px]:col-span-1">
          Záhon
          <select className="input min-h-11" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">Celá zahrada</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className={`grid gap-2.5 ${type === "harvest" ? "min-[600px]:grid-cols-[1.4fr_1fr]" : ""}`}>
        <CropPicker value={crop} onChange={setCrop} />
        {type === "harvest" ? (
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
            Sklizeno (kg)
            <input
              type="text"
              inputMode="decimal"
              className="input min-h-11"
              placeholder="např. 1,5"
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              aria-invalid={error?.field === "harvestKg"}
              aria-describedby={error?.field === "harvestKg" ? errId : undefined}
            />
          </label>
        ) : null}
      </div>

      {photoCount > 0 ? (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Fotky k zápisu">
          {kept.map((p, i) => (
            <li key={p.path} className="relative">
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt={`Fotka ${i + 1}`} className="size-20 rounded-[10px] border border-border object-cover" />
              ) : (
                <span className="flex size-20 items-center justify-center rounded-[10px] bg-segment text-muted">
                  <Icon name="image" />
                </span>
              )}
              <RemovePhoto label={`Odebrat fotku ${i + 1}`} onClick={() => setKept((k) => k.filter((x) => x.path !== p.path))} />
            </li>
          ))}
          {added.map((p, i) => (
            <li key={p.key} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Nová fotka ${i + 1}`} className="size-20 rounded-[10px] border border-border object-cover" />
              <RemovePhoto
                label={`Odebrat novou fotku ${i + 1}`}
                onClick={() => {
                  URL.revokeObjectURL(p.url);
                  setAdded((a) => a.filter((x) => x.key !== p.key));
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}

      <div className={`flex flex-wrap items-center justify-between gap-2.5 ${isSheet ? "" : "border-t border-border pt-3"}`}>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} id={`${id}-file`} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => onFiles(e.target.files)} disabled={photoCount >= MAX_PHOTOS || processing} />
          <label
            htmlFor={`${id}-file`}
            aria-disabled={photoCount >= MAX_PHOTOS}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-[10px] border border-dashed border-checkbox bg-surface px-3 text-[13px] font-semibold text-ink-soft focus-within:outline-3 focus-within:outline-primary ${photoCount >= MAX_PHOTOS ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:bg-surface-alt"}`}
          >
            <Icon name="camera" size={16} />
            {processing ? "Zpracovávám fotku…" : photoCount ? `Přidat fotku (${photoCount}/${MAX_PHOTOS})` : "Přidat fotku"}
          </label>
          {!editing ? (
            <span className="text-[13px] text-muted">{weatherHint ? `Počasí ${weatherHint} se připojí samo` : "Počasí se připojí samo"}</span>
          ) : null}
        </div>
        <div className={`flex gap-2 ${isSheet ? "w-full" : ""}`}>
          {onCancel && editing ? (
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              Zrušit
            </button>
          ) : null}
          <button type="submit" className={`btn btn-primary ${isSheet ? "min-h-12 flex-1" : ""}`} disabled={saving || processing} aria-busy={saving}>
            {saving ? "Ukládám…" : editing ? "Uložit změny" : "Uložit zápis"}
          </button>
        </div>
      </div>

      <p id={errId} role="alert" className={error ? "field-error m-0 font-semibold" : "sr-only"}>
        {error?.msg ?? ""}
      </p>
    </form>
  );
}

function RemovePhoto({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="absolute -top-2 -right-2 flex size-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0"
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-ink text-surface shadow">
        <Icon name="x" size={14} strokeWidth={2.5} />
      </span>
    </button>
  );
}
