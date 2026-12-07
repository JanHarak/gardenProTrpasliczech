"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Icon } from "@/components/icons";
import { ITEM_KINDS } from "@/lib/labels";
import { SEASON_LABELS } from "@/lib/dates";
import type { Season } from "@/lib/types";
import { ROTATION_GROUP_LABELS, cropColor, cropIcon, estimatePlants, monthsText, spacingText } from "../_lib/crops";
import { area, editSize, formatDims, formatM, parseDecimal } from "../_lib/geometry";
import { groupsByYear, hasWarning, neighborText, plantingsFor, recommendNext, rotationText, type ItemWarnings, type RelMap } from "../_lib/rules";
import type { CropInfo, DiaryEntry, PlanItem, PlanSnapshot } from "../_lib/types";
import type { GardenInfo } from "./Planner";

/** Number input that commits on blur / Enter (decimal comma allowed). */
function NumField({ label, value, min, max, onCommit, suffix = "m" }: { label: string; value: number; min: number; max: number; onCommit: (v: number) => void; suffix?: string }) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  const commit = () => {
    if (text === null) return;
    const v = parseDecimal(text);
    if (v === null || v < min || v > max) {
      setErr(true);
      return;
    }
    setErr(false);
    setText(null);
    if (v !== value) onCommit(v);
  };
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-soft">
        {label} ({suffix})
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        className="input min-h-11!"
        value={text ?? formatM(value)}
        aria-invalid={err}
        aria-describedby={err ? `${id}-e` : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") {
            setText(null);
            setErr(false);
          }
        }}
      />
      {err ? (
        <p id={`${id}-e`} className="field-error">
          Zadejte číslo {formatM(min)}–{formatM(max)}.
        </p>
      ) : null}
    </div>
  );
}

function WarningBox({ children }: { children: React.ReactNode }) {
  return (
    <div role="alert" className="flex gap-2.5 rounded-xl border border-warning-border bg-warning-bg p-3">
      <Icon name="warning" size={18} className="mt-px shrink-0 text-warning-text" />
      <div className="flex flex-col gap-1 text-sm leading-snug text-warning-text">{children}</div>
    </div>
  );
}

type Props = {
  garden: GardenInfo;
  plan: PlanSnapshot;
  selected: PlanItem | null;
  crops: Map<number, CropInfo>;
  warnings: Map<string, ItemWarnings>;
  relMap: RelMap;
  year: number;
  season: Season;
  diary: DiaryEntry[];
  onRename: (id: string, name: string) => void;
  onPlantable: (id: string, plantable: boolean) => void;
  onResize: (id: string, fw: number, fh: number) => void;
  onMoveTo: (id: string, x: number, y: number) => void;
  onRotate: (id: string) => void;
  onRotateTo: (id: string, deg: number) => void;
  onRemove: (id: string) => void;
  onConfirm: (id: string) => void;
  onRemovePlanting: (id: string) => void;
  onPlantCount: (id: string, n: number | null) => void;
  onGardenSize: (w: number, l: number) => void;
  onSelect: (id: string) => void;
  onOpenCrops: () => void;
};

export function DetailPanel(p: Props) {
  const it = p.selected;
  return (
    <aside aria-labelledby="sel-h" className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5">{it ? <ItemDetail {...p} it={it} /> : <GardenDetail {...p} />}</div>
    </aside>
  );
}

function GardenDetail(p: Props) {
  const issues = p.plan.items.filter((i) => hasWarning(p.warnings.get(i.id)));
  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-dark">
          <Icon name="map" size={24} strokeWidth={1.8} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-bold tracking-[0.06em] text-primary uppercase">Zahrada</span>
          <h2 id="sel-h" className="m-0 text-[22px] font-extrabold tracking-[-0.02em]">
            {p.garden.name}
          </h2>
          <span className="text-sm text-muted">
            {formatDims(p.plan.width, p.plan.length)} · {formatM(p.plan.width * p.plan.length)} m²
          </span>
        </div>
      </div>
      {p.garden.boundaryApproximate ? <WarningBox>Hranice jsou orientační – pocházejí z méně přesné katastrální mapy.</WarningBox> : null}
      <div className="grid grid-cols-2 gap-2">
        <NumField key={`w${p.plan.width}`} label="Šířka" value={p.plan.width} min={1} max={999} onCommit={(v) => p.onGardenSize(v, p.plan.length)} />
        <NumField key={`l${p.plan.length}`} label="Délka" value={p.plan.length} min={1} max={999} onCommit={(v) => p.onGardenSize(p.plan.width, v)} />
      </div>
      <p className="m-0 text-sm text-muted">Vyberte objekt na mapě nebo v seznamu objektů. Klávesami šipek ho posunete o 0,5 m, se Shiftem o 0,1 m; R otočí, Delete odstraní.</p>
      {issues.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-bold">Upozornění v plánu</h3>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {issues.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => p.onSelect(i.id)} className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl border-0 bg-warning-bg px-3 text-left text-sm font-semibold text-warning-text">
                  <Icon name="warning" size={16} />
                  {i.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <Link href="/zahrada/nova" className="btn btn-secondary">
        <Icon name="plus" size={18} />
        Nová zahrada z katastru
      </Link>
    </>
  );
}

function ItemDetail(p: Props & { it: PlanItem }) {
  const { it } = p;
  const def = ITEM_KINDS[it.kind];
  const w = p.warnings.get(it.id);
  const f = editSize(it);
  const nameId = useId();
  const here = plantingsFor(it.id, p.year, p.season, p.plan.plantings);
  const diary = p.diary.filter((d) => d.itemId === it.id).slice(0, 3);
  const others = p.plan.items;

  const goodNeighbors = (pk: number) => {
    const names: string[] = [];
    for (const [k, v] of p.relMap) {
      if (v.relation !== "good") continue;
      const [a, b] = k.split("-").map(Number);
      const other = a === pk ? b : b === pk ? a : null;
      if (other == null) continue;
      const n = p.crops.get(other)?.name;
      if (n) names.push(n.toLocaleLowerCase("cs-CZ"));
    }
    return names.slice(0, 6).join(", ");
  };

  const years = [p.year - 2, p.year - 1, p.year];

  return (
    <>
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl" style={{ background: def.fill, color: def.text }}>
          <Icon name={def.icon} size={24} strokeWidth={1.8} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs font-bold tracking-[0.06em] text-primary uppercase">{it.plantable ? def.label : `Objekt · ${def.label}`}</span>
          <h2 id="sel-h" className="m-0 truncate text-[22px] font-extrabold tracking-[-0.02em]">
            {it.name}
          </h2>
          <span className="text-sm text-muted">
            {formatDims(it.width, it.length, def.round)}
            {it.plantable ? ` · ${formatM(area(it))} m²` : ""}
          </span>
        </div>
      </div>

      {!it.confirmed || it.needs_check ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-type-care-bg p-3 text-sm" style={{ background: "var(--type-care-bg)", color: "var(--type-care-fg)" }}>
          <span className="flex-1">Ověřte: objekt byl navržen z katastru. Zkontrolujte polohu a rozměr.</span>
          <button type="button" className="btn btn-secondary min-h-10!" onClick={() => p.onConfirm(it.id)}>
            Ponechat
          </button>
        </div>
      ) : null}

      {w && (w.overlap.length || w.outside) ? (
        <WarningBox>
          {w.outside ? <span>Objekt přesahuje hranici zahrady.</span> : null}
          {w.overlap.length ? <span>Překrývá se s: {w.overlap.map((o) => o.name).join(", ")}.</span> : null}
        </WarningBox>
      ) : null}
      {w && (w.bad.length || w.rotation.length) ? (
        <WarningBox>
          {w.bad.map((n, i) => (
            <span key={`b${i}`}>{neighborText(n)} Zvažte přesun jedné z plodin.</span>
          ))}
          {w.rotation.map((r, i) => (
            <span key={`r${i}`}>{rotationText(r)}</span>
          ))}
        </WarningBox>
      ) : null}
      {w?.good.length ? (
        <div className="flex flex-col gap-1 rounded-xl bg-primary-tint p-3 text-sm text-primary-dark">
          {w.good.map((n, i) => (
            <span key={i} className="flex gap-2">
              <Icon name="check" size={16} className="mt-0.5 shrink-0" />
              {neighborText(n)}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={nameId} className="text-[13px] font-semibold text-ink-soft">
          Název
        </label>
        <input
          id={nameId}
          key={it.id + it.name}
          className="input min-h-11!"
          defaultValue={it.name}
          maxLength={80}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== it.name) p.onRename(it.id, v);
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      </div>

      {it.kind === "custom" ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={it.plantable} onChange={(e) => p.onPlantable(it.id, e.target.checked)} />
          Lze v něm pěstovat plodiny
        </label>
      ) : null}

      {it.plantable ? (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-bold">
            Co tu roste · {SEASON_LABELS[p.season]} {p.year}
          </h3>
          {here.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed border-border-strong p-3 text-sm text-muted">
              Zatím prázdné.{" "}
              <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-primary underline" onClick={p.onOpenCrops}>
                Přidejte plodinu v knihovně
              </button>
              .
            </p>
          ) : (
            here.map((pl) => {
              const c = p.crops.get(pl.crop_pk);
              const est = estimatePlants(c, area(it) / here.length);
              const good = goodNeighbors(pl.crop_pk);
              return (
                <div key={pl.id} className="flex flex-col gap-2 rounded-xl bg-surface-alt px-3 py-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: cropColor(pl.crop_pk) }} aria-hidden="true" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      {c?.slug ? (
                        <Link href={`/plodiny/${c.slug}`} className="inline-flex items-center gap-1.5 text-[15px] font-bold text-ink">
                          <Icon name={cropIcon(c.icon)} size={16} />
                          {c.name}
                        </Link>
                      ) : (
                        <strong className="text-[15px]">{c?.name ?? "Plodina"}</strong>
                      )}
                      {c ? (
                        <span className="text-[13px] text-muted">
                          Výsev {monthsText(c.sow_months)} · sklizeň {monthsText(c.harvest_months)}
                          {c.rotation_group ? ` · ${ROTATION_GROUP_LABELS[c.rotation_group].toLocaleLowerCase("cs-CZ")}` : ""}
                        </span>
                      ) : null}
                      {good ? <span className="text-[13px] text-primary-dark">Dobří sousedé: {good}</span> : null}
                    </span>
                    <button type="button" aria-label={`Odebrat ${c?.name ?? "plodinu"}`} onClick={() => p.onRemovePlanting(pl.id)} className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-muted hover:text-danger">
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <PlantCount value={pl.plant_count} onCommit={(n) => p.onPlantCount(pl.id, n)} cropName={c?.name ?? "plodina"} />
                    <span className="pb-3 text-[12px] text-muted">
                      {est != null && c ? `Odhad ${est} ks (spon ${spacingText(c)})` : "Spon v katalogu chybí"}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : null}

      {it.plantable ? (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-bold">Střídání plodin</h3>
          <div className="grid grid-cols-4 gap-1.5">
            {years.map((y) => {
              const g = groupsByYear(it.id, p.plan.plantings, p.crops, y);
              return (
                <div key={y} className="flex flex-col gap-0.5 rounded-[10px] border border-border bg-background p-2">
                  <span className="text-xs font-bold text-muted">{y}</span>
                  <span className="text-xs leading-snug font-semibold">{g.groups.length ? g.groups.map((x) => ROTATION_GROUP_LABELS[x]).join(", ") : "–"}</span>
                </div>
              );
            })}
            <div className="flex flex-col gap-0.5 rounded-[10px] border border-[#B9D9BC] bg-primary-tint p-2 dark:border-border">
              <span className="text-xs font-bold text-muted">{p.year + 1}</span>
              <span className="text-xs leading-snug font-semibold">Doporučeno: {recommendNext(it.id, p.plan.plantings, p.crops, p.year).toLocaleLowerCase("cs-CZ")}</span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-bold">Rozměry a poloha</h3>
        <div className="grid grid-cols-2 gap-2">
          <NumField key={`fw${f.w}`} label="Šířka" value={f.w} min={0.2} max={999} onCommit={(v) => p.onResize(it.id, v, f.h)} />
          <NumField key={`fh${f.h}`} label="Délka" value={f.h} min={0.2} max={999} onCommit={(v) => p.onResize(it.id, f.w, v)} />
          <NumField key={`x${it.x}`} label="Zleva" value={it.x} min={-50} max={999} onCommit={(v) => p.onMoveTo(it.id, v, it.y)} />
          <NumField key={`y${it.y}`} label="Shora" value={it.y} min={-50} max={999} onCommit={(v) => p.onMoveTo(it.id, it.x, v)} />
          <NumField key={`r${it.rotation}`} label="Otočení" suffix="°" value={it.rotation} min={-360} max={360} onCommit={(v) => p.onRotateTo(it.id, v)} />
        </div>
      </div>

      {def.advice ? (
        <div className="flex flex-col gap-1 rounded-xl bg-surface-alt p-3.5">
          <span className="text-[13px] font-bold text-primary-dark">Vliv na zahradu</span>
          <span className="text-sm leading-normal text-ink-soft">{def.advice}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => p.onRotate(it.id)}>
          <Icon name="rotate" size={18} />
          Otočit o 90°
        </button>
        <button type="button" className="btn btn-danger" onClick={() => p.onRemove(it.id)}>
          <Icon name="trash" size={18} />
          Odstranit
        </button>
      </div>

      {it.plantable ? (
        <div className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-bold">Z deníku</h3>
          {diary.length ? (
            diary.map((d) => (
              <div key={d.id} className="flex gap-2.5 text-sm leading-snug">
                <span className="w-[60px] shrink-0 font-bold text-primary">{new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "numeric" }).format(new Date(d.date))}</span>
                <span className="line-clamp-2">{d.text}</span>
              </div>
            ))
          ) : (
            <p className="m-0 text-sm text-muted">K tomuto záhonu zatím nejsou zápisy.</p>
          )}
          <Link href={`/denik?zahon=${it.id}`} className="btn btn-primary mt-1">
            + Zapsat do deníku
          </Link>
        </div>
      ) : null}
      <span className="sr-only">{others.length} objektů na plánu</span>
    </>
  );
}

function PlantCount({ value, onCommit, cropName }: { value: number | null; onCommit: (n: number | null) => void; cropName: string }) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const t = text.trim();
    const n = t === "" ? null : Math.max(0, Math.min(100000, Math.round(Number(t))));
    setText(null);
    if (t !== "" && !Number.isFinite(n)) return;
    if (n !== value) onCommit(n);
  };
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[12px] font-semibold text-ink-soft">
        Počet rostlin <span className="sr-only">{cropName}</span>
      </label>
      <input id={id} type="number" min={0} inputMode="numeric" className="input min-h-11! w-24" value={text ?? (value ?? "")} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />
    </div>
  );
}
