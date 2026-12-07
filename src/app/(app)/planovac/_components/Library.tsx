"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { ITEM_KINDS } from "@/lib/labels";
import type { ItemKind } from "@/lib/types";
import { searchCrops } from "../actions";
import { cropColor, cropIcon } from "../_lib/crops";
import { formatDims } from "../_lib/geometry";
import type { CropInfo, PlanItem } from "../_lib/types";

const LIB_KINDS = (Object.keys(ITEM_KINDS) as ItemKind[]).filter((k) => ITEM_KINDS[k].library);

export function Library({
  tab,
  onTab,
  toast,
  selected,
  initialCrops,
  onAddObject,
  onAddCustom,
  onPickCrop,
}: {
  tab: "obj" | "plant";
  onTab: (t: "obj" | "plant") => void;
  toast: string;
  selected: PlanItem | null;
  initialCrops: CropInfo[];
  onAddObject: (k: ItemKind) => void;
  onAddCustom: (name: string, w: number, l: number, plantable: boolean) => void;
  onPickCrop: (c: CropInfo) => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<CropInfo[] | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const s = q.trim();
    if (s.length < 2) return;
    const t = setTimeout(() => {
      start(async () => {
        const r = await searchCrops(s);
        setResults(r);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const list = q.trim().length >= 2 && results ? results : initialCrops;

  const tabBtn = (t: "obj" | "plant", label: string) => (
    <button
      type="button"
      role="tab"
      id={`${id}-${t}`}
      aria-selected={tab === t}
      aria-controls={`${id}-${t}-panel`}
      tabIndex={tab === t ? 0 : -1}
      onClick={() => onTab(t)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          const n = t === "obj" ? "plant" : "obj";
          onTab(n);
          document.getElementById(`${id}-${n}`)?.focus();
        }
      }}
      className="min-h-10 cursor-pointer rounded-[9px] border-0 px-4 text-sm font-bold text-ink"
      style={tab === t ? { background: "var(--color-surface)", boxShadow: "0 1px 3px rgb(23 37 26 / 0.12)" } : { background: "transparent" }}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div role="tablist" aria-label="Knihovna" className="inline-flex rounded-xl bg-segment p-1">
          {tabBtn("obj", "Objekty")}
          {tabBtn("plant", "Plodiny")}
        </div>
        <span role="status" aria-live="polite" className="text-[13px] font-semibold text-primary-dark">
          {toast}
        </span>
      </div>

      {tab === "obj" ? (
        <div role="tabpanel" id={`${id}-obj-panel`} aria-labelledby={`${id}-obj`} className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">Klepněte na objekt, umístí se na volné místo. Pak ho můžete posunout nebo změnit rozměr. Záhon a cestu můžete i nakreslit nástrojem nad mapou.</p>
          <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:overflow-visible">
            {LIB_KINDS.map((k) => {
              const d = ITEM_KINDS[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onAddObject(k)}
                  className="flex min-h-14 w-[132px] shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface px-2.5 py-2 text-left text-ink hover:bg-surface-alt sm:w-auto"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px]" style={{ background: d.fill, color: d.text }}>
                    <Icon name={d.icon} size={20} strokeWidth={1.8} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[13px] leading-tight font-bold">{d.label}</span>
                    <span className="text-xs text-muted">{formatDims(d.w, d.l, d.round)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <CustomObjectForm onAdd={onAddCustom} />
        </div>
      ) : (
        <div role="tabpanel" id={`${id}-plant-panel`} aria-labelledby={`${id}-plant`} className="flex flex-col gap-3">
          {selected?.plantable ? (
            <p className="m-0 text-sm text-muted">Přidat plodinu na „{selected.name}“</p>
          ) : selected ? (
            <p className="m-0 rounded-xl bg-surface-alt p-3.5 text-sm text-ink-soft">
              {ITEM_KINDS[selected.kind].label} není plocha k pěstování. Plodiny lze sázet jen do záhonu, vyvýšeného záhonu, skleníku nebo pařeniště. Vyberte ho na mapě, nebo klepněte na plodinu a pak na záhon.
            </p>
          ) : (
            <p className="m-0 text-sm text-muted">Vyberte na mapě záhon, nebo klepněte na plodinu a potom na záhon, kam ji chcete umístit.</p>
          )}
          <label className="flex flex-col gap-1">
            <span className="text-[13px] font-semibold text-ink-soft">Hledat plodinu</span>
            <span className="relative">
              <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="např. rajče, mrkev, Allium" className="input min-h-11! pl-10!" />
            </span>
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible" aria-busy={pending}>
            {list.length ? (
              list.map((c) => (
                <button key={c.crop_pk} type="button" onClick={() => onPickCrop(c)} className="chip min-h-11! shrink-0">
                  <span className="size-2.5 rounded-full" style={{ background: cropColor(c.crop_pk) }} aria-hidden="true" />
                  <Icon name={cropIcon(c.icon)} size={16} />
                  {c.name}
                </button>
              ))
            ) : (
              <span className="text-sm text-muted">{pending ? "Hledám…" : "Nic nenalezeno."}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


const parseM = (s: string) => Number(s.replace(",", ".").trim());

/** "Vlastní objekt": own name, size in metres and whether crops can grow in it. */
function CustomObjectForm({ onAdd }: { onAdd: (name: string, w: number, l: number, plantable: boolean) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [w, setW] = useState("2");
  const [l, setL] = useState("2");
  const [plantable, setPlantable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" className="btn btn-secondary self-start" onClick={() => setOpen(true)}>
        <Icon name="plus" size={16} />
        Vlastní objekt
      </button>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface-alt p-3.5"
      aria-labelledby={`${id}-h`}
      onSubmit={(e) => {
        e.preventDefault();
        const W = parseM(w);
        const L = parseM(l);
        if (!name.trim()) return setError("Zadejte název objektu.");
        if (!(W >= 0.2 && W <= 999 && L >= 0.2 && L <= 999)) return setError("Rozměry zadejte v metrech, 0,2 až 999.");
        setError(null);
        onAdd(name, W, L, plantable);
        setName("");
        setOpen(false);
      }}
    >
      <h3 id={`${id}-h`} className="m-0 text-sm font-bold">
        Vlastní objekt
      </h3>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-n`} className="text-[13px] font-semibold text-ink-soft">
          Název
        </label>
        <input id={`${id}-n`} className="input min-h-11!" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="např. Houpačka, Úl, Lavička" autoFocus />
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-w`} className="text-[13px] font-semibold text-ink-soft">
            Šířka (m)
          </label>
          <input id={`${id}-w`} className="input min-h-11! w-28" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-l`} className="text-[13px] font-semibold text-ink-soft">
            Délka (m)
          </label>
          <input id={`${id}-l`} className="input min-h-11! w-28" inputMode="decimal" value={l} onChange={(e) => setL(e.target.value)} />
        </div>
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={plantable} onChange={(e) => setPlantable(e.target.checked)} />
        Lze v něm pěstovat plodiny
      </label>
      {error ? (
        <p role="alert" className="field-error m-0">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary">
          Přidat do plánu
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Zrušit
        </button>
      </div>
    </form>
  );
}
