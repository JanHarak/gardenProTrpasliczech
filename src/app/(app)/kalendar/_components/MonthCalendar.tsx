"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/icons";
import { CheckSquare, Sheet } from "@/components/ui-client";
import { addDays, formatWithWeekday, MONTHS_GEN, monthGrid, parseISO, relativeDay, weekdayHeaders } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { addOwnTask, deleteOwnTask, saveCalendarLayers, setTaskDone, updateOwnTask } from "../actions";
import { LAYERS, layersToPrefs, taskStyle, taskVisible, type LayerKey, type LayerState } from "../_lib/layers";
import type { DayInfo } from "../_lib/types";

const MOON_ICON: Record<NonNullable<DayInfo["moonPrincipal"]>, IconName> = {
  new: "moonNew",
  first_quarter: "moonFirst",
  full: "moonFull",
  last_quarter: "moonLast",
};

const LUNAR_SHORT: Record<DayInfo["lunar"]["kind"], string> = {
  sow_above: "Nadzemní plodiny",
  sow_roots: "Kořenová zelenina",
  harvest_prune: "Sklizeň a řez",
  rest: "Odpočinek",
};

type Props = {
  year: number;
  month: number;
  today: string;
  initialSelected: string;
  weekStart: 0 | 1;
  days: DayInfo[];
  tasks: Task[];
  initialLayers: LayerState;
};

export function MonthCalendar({ year, month, today, initialSelected, weekStart, days, tasks, initialLayers }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState(initialSelected);
  // follow ?den= when it changes from a server navigation ("Dnes" link)
  const [prevInitial, setPrevInitial] = useState(initialSelected);
  if (initialSelected !== prevInitial) {
    setPrevInitial(initialSelected);
    setSelected(initialSelected);
  }
  const [layers, setLayers] = useState(initialLayers);
  const [layerError, setLayerError] = useState<string | null>(null);
  const [, startLayer] = useTransition();
  const [optimisticTasks, applyOptimistic] = useOptimistic(tasks, (state: Task[], patch: { id: string; done: boolean }) =>
    state.map((t) => (t.id === patch.id ? { ...t, done: patch.done } : t)),
  );
  const [, startTask] = useTransition();
  const focusAfterMove = useRef(false);
  const cellRefs = useRef(new Map<string, HTMLDivElement>());

  const dayMap = new Map(days.map((d) => [d.iso, d]));
  const grid = monthGrid(year, month, weekStart);
  const tasksByDay = new Map<string, Task[]>();
  for (const t of optimisticTasks) {
    const list = tasksByDay.get(t.date) ?? [];
    list.push(t);
    tasksByDay.set(t.date, list);
  }
  const visibleOn = (iso: string) => (tasksByDay.get(iso) ?? []).filter((t) => taskVisible(t, layers));

  // keep the URL shareable without a server round trip
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("mesic", `${year}-${String(month).padStart(2, "0")}`);
    url.searchParams.set("den", selected);
    window.history.replaceState(null, "", url.pathname + url.search);
  }, [selected, year, month]);

  useEffect(() => {
    if (focusAfterMove.current) {
      focusAfterMove.current = false;
      cellRefs.current.get(selected)?.focus();
    }
  }, [selected]);

  const toggleLayer = (k: LayerKey) => {
    const next = { ...layers, [k]: !layers[k] };
    setLayers(next);
    setLayerError(null);
    startLayer(async () => {
      const res = await saveCalendarLayers(layersToPrefs(next));
      if ("error" in res) setLayerError(res.error);
    });
  };

  const toggleTask = (t: Task) => {
    startTask(async () => {
      applyOptimistic({ id: t.id, done: !t.done });
      await setTaskDone(t.id, !t.done);
    });
  };

  const moveTo = (iso: string) => {
    const [y, m] = [Number(iso.slice(0, 4)), Number(iso.slice(5, 7))];
    if (y === year && m === month) {
      focusAfterMove.current = true;
      setSelected(iso);
    } else {
      router.push(`/kalendar?mesic=${iso.slice(0, 7)}&den=${iso}`, { scroll: false });
    }
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = parseISO(selected);
    const dow = (d.getDay() - weekStart + 7) % 7;
    const map: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -dow, End: 6 - dow };
    if (e.key in map) {
      e.preventDefault();
      moveTo(addDays(selected, map[e.key]));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const nd = new Date(d.getFullYear(), d.getMonth() + (e.key === "PageUp" ? -1 : 1), 1, 12);
      const last = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
      nd.setDate(Math.min(d.getDate(), last));
      const iso = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
      moveTo(iso);
    }
  };

  const day = dayMap.get(selected) ?? days[0];

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Co zobrazit v kalendáři" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 md:flex-wrap">
        {LAYERS.map((l) => {
          const on = layers[l.key];
          return (
            <button
              key={l.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggleLayer(l.key)}
              title={l.key === "lunar" ? "Podle lunárního kalendáře – lidová tradice, není vědecky ověřeno" : undefined}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3 text-[13px] font-semibold ${on ? "border-border-strong bg-surface text-ink" : "border-border bg-segment text-muted"}`}
            >
              <span className="size-2.5 rounded-full" style={{ background: l.dot, opacity: on ? 1 : 0.35 }} />
              {l.label}
              <span className="sr-only">{on ? "(zapnuto)" : "(vypnuto)"}</span>
            </button>
          );
        })}
        {layerError ? (
          <span role="alert" className="self-center text-[13px] text-danger">
            {layerError}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-start gap-[18px]">
        {/* Month grid */}
        <section aria-labelledby="month-h" className="min-w-0 flex-[999_1_560px] overflow-x-auto rounded-2xl border border-border bg-surface">
          <div role="grid" aria-labelledby="month-h" onKeyDown={onGridKey} className="md:min-w-[640px]">
            <div role="row" className="grid grid-cols-7 border-b border-border">
              {weekdayHeaders(weekStart).map((w) => (
                <span key={w} role="columnheader" className="px-1 py-2.5 text-center text-xs font-bold tracking-[0.05em] text-muted uppercase md:px-2.5 md:text-left">
                  {w}
                </span>
              ))}
            </div>
            {grid.map((week, wi) => (
              <div role="row" key={wi} className="grid grid-cols-7">
                {week.map((iso, di) => {
                  if (!iso) return <span key={`e${di}`} role="gridcell" aria-hidden="true" className="min-h-[52px] border-r border-b border-[var(--color-segment)] bg-background md:min-h-[116px]" />;
                  const info = dayMap.get(iso)!;
                  const all = visibleOn(iso);
                  const isToday = iso === today;
                  const isSel = iso === selected;
                  const holiday = layers.holidays ? info.holiday : null;
                  const n = Number(iso.slice(8));
                  const aria = [
                    `${n}. ${MONTHS_GEN[month - 1]}`,
                    isToday ? "dnes" : null,
                    holiday,
                    all.length ? `${all.length} ${all.length === 1 ? "úkol" : all.length < 5 ? "úkoly" : "úkolů"}` : null,
                  ]
                    .filter(Boolean)
                    .join(", ");
                  return (
                    <div
                      key={iso}
                      ref={(el) => {
                        if (el) cellRefs.current.set(iso, el);
                        else cellRefs.current.delete(iso);
                      }}
                      role="gridcell"
                      aria-selected={isSel}
                      aria-label={aria}
                      aria-current={isToday ? "date" : undefined}
                      tabIndex={isSel ? 0 : -1}
                      onClick={() => setSelected(iso)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(iso);
                          document.getElementById("day-h")?.focus();
                        }
                      }}
                      className="relative flex min-h-[52px] min-w-0 cursor-pointer flex-col items-center gap-1 overflow-hidden border-r border-b border-[var(--color-segment)] p-1 text-ink md:min-h-[116px] md:items-stretch md:p-2"
                      style={{ background: isSel ? "var(--color-primary-tint)" : "var(--color-surface)", boxShadow: isSel ? "inset 0 0 0 2px var(--color-primary)" : "none" }}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span
                          className="flex size-7 items-center justify-center rounded-full text-sm font-extrabold"
                          style={{
                            background: isToday ? "var(--color-primary)" : "transparent",
                            color: isToday ? "var(--color-on-primary)" : holiday ? "var(--color-danger)" : "var(--color-ink)",
                          }}
                        >
                          {n}
                        </span>
                        <span className="hidden items-center gap-1 md:flex">
                          {layers.weather && info.weather ? (
                            <span className="text-[11px] font-bold" style={{ color: info.weather.frost ? "var(--color-frost)" : "var(--color-muted)" }}>
                              {info.weather.max} / {info.weather.min}
                            </span>
                          ) : null}
                          {layers.moon && info.moonPrincipal ? <Icon name={MOON_ICON[info.moonPrincipal]} size={14} className="text-[#B59B3B]" /> : null}
                        </span>
                      </span>
                      {/* compact (mobile): dots + moon */}
                      <span className="flex h-[5px] gap-0.5 md:hidden" aria-hidden="true">
                        {all.slice(0, 3).map((t) => (
                          <span key={t.id} className="size-[5px] rounded-full" style={{ background: taskStyle(t).dot }} />
                        ))}
                        {holiday ? <span className="size-[5px] rounded-full" style={{ background: "var(--color-holiday)" }} /> : null}
                      </span>
                      {layers.moon && info.moonPrincipal ? <Icon name={MOON_ICON[info.moonPrincipal]} size={9} className="absolute top-1 right-1 text-[#B59B3B] md:hidden" /> : null}
                      {/* full cells (≥768 px) */}
                      {layers.holidays && info.nameday && !info.holiday ? <span className="hidden truncate text-[11px] text-muted md:block">{info.nameday}</span> : null}
                      {holiday ? <span className="hidden truncate text-[11px] font-bold text-danger md:block">{holiday}</span> : null}
                      {layers.lunar ? (
                        <span className="hidden truncate text-[10.5px] font-semibold text-[#6B4FA0] md:block" title="Podle lunárního kalendáře">
                          ☾ {LUNAR_SHORT[info.lunar.kind]}
                        </span>
                      ) : null}
                      {all.slice(0, 2).map((t) => {
                        const s = taskStyle(t);
                        return (
                          <span key={t.id} className={`hidden truncate rounded-[5px] px-1.5 py-0.5 text-[11px] font-semibold md:block ${t.done ? "line-through opacity-70" : ""}`} style={{ background: s.bg, color: s.fg }}>
                            {t.title}
                          </span>
                        );
                      })}
                      {all.length > 2 ? <span className="hidden text-[11px] font-bold text-primary-dark md:block">+ {all.length - 2} další</span> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="m-0 border-t border-border px-3 py-2 text-xs text-muted">
            Šipkami se pohybujete po dnech, PageUp a PageDown přepínají měsíc.
          </p>
        </section>

        <DayPanel
          day={day}
          today={today}
          layers={layers}
          tasks={(tasksByDay.get(day.iso) ?? []).filter((t) => t.source !== "weather" || layers.weather)}
          hiddenCount={(tasksByDay.get(day.iso) ?? []).filter((t) => !taskVisible(t, layers) && t.source !== "weather").length}
          onToggle={toggleTask}
        />
      </div>
    </div>
  );
}

function DayPanel({
  day,
  today,
  layers,
  tasks,
  hiddenCount,
  onToggle,
}: {
  day: DayInfo;
  today: string;
  layers: LayerState;
  tasks: Task[];
  hiddenCount: number;
  onToggle: (t: Task) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<Task | null>(null);
  const shown = tasks.filter((t) => taskVisible(t, layers));

  const add = () => {
    const title = draft.trim();
    if (!title) {
      setError("Napište, co je potřeba udělat.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await addOwnTask(day.iso, title);
      if ("error" in res) setError(res.error);
      else setDraft("");
    });
  };

  return (
    <aside aria-labelledby="day-h" className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-2xl border border-border bg-surface p-5">
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-bold text-primary">{relativeDay(day.iso, today)}</span>
        <h2 id="day-h" tabIndex={-1} className="m-0 text-[22px] font-extrabold tracking-[-0.02em]">
          {formatWithWeekday(day.iso, false)}
        </h2>
        {layers.holidays ? <span className="text-sm text-ink-soft">{day.nameLine && day.nameLine !== day.holiday ? day.nameLine : day.holiday ? "" : "Bez jmenin"}</span> : null}
        {layers.holidays && day.holiday ? (
          <span className="mt-1 self-start rounded-full px-2.5 py-1 text-[13px] font-bold" style={{ background: "var(--color-warning-bg)", color: "var(--color-danger)" }}>
            {day.holiday}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-0.5 rounded-xl bg-surface-alt p-3">
          <span className="text-xs text-muted">Počasí</span>
          <strong className="text-sm">{day.weather ? `${day.weather.max} / ${day.weather.min}, ${day.weather.label.toLocaleLowerCase("cs-CZ")}` : "Předpověď zatím není"}</strong>
        </div>
        <div className="flex flex-col gap-0.5 rounded-xl bg-surface-alt p-3">
          <span className="text-xs text-muted">Měsíc</span>
          <strong className="text-sm">{day.moonLabel}</strong>
        </div>
      </div>

      {layers.lunar ? (
        <div className="flex flex-col gap-0.5 rounded-xl border border-border p-3">
          <span className="text-xs font-semibold text-[#6B4FA0]">Podle lunárního kalendáře</span>
          <strong className="text-sm">{day.lunar.label}</strong>
          <span className="text-xs text-muted">Lidová tradice, není vědecky ověřená.</span>
        </div>
      ) : null}

      {layers.weather
        ? day.alerts.map((a, i) => (
            <div key={i} role="alert" className="rounded-xl border border-warning-border bg-warning-bg p-3 text-sm text-warning-text">
              <strong className="block">{a.title}</strong>
              {a.advice}
            </div>
          ))
        : null}

      <div className="flex flex-col gap-1.5">
        <h3 className="m-0 text-[15px] font-bold">Na zahradě</h3>
        {shown.length ? (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {shown.map((t) => {
              const s = taskStyle(t);
              const own = t.source === "custom";
              return (
                <li key={t.id} className="flex items-start gap-1">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={t.done}
                    onClick={() => onToggle(t)}
                    className="flex min-h-12 flex-1 cursor-pointer items-start gap-2.5 rounded-[10px] border-0 bg-background px-2.5 py-2 text-left text-ink"
                  >
                    <CheckSquare done={t.done} />
                    <span className="flex flex-col gap-[3px]">
                      <span className={`text-sm font-semibold ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full px-[7px] py-px text-[11px] font-bold" style={{ background: s.bg, color: s.fg }}>
                          {s.label}
                        </span>
                        {t.meta ? <span className="text-xs text-muted">{t.meta}</span> : null}
                      </span>
                    </span>
                  </button>
                  {own ? (
                    <button
                      type="button"
                      onClick={() => setEditing(t)}
                      aria-label={`Upravit úkol: ${t.title}`}
                      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-muted hover:bg-surface-alt hover:text-ink"
                    >
                      <Icon name="edit" size={18} />
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="m-0 rounded-[10px] border border-dashed border-border-strong p-3 text-sm text-muted">Na tento den nic naplánováno nemáte.</p>
        )}
        {hiddenCount ? (
          <p className="m-0 text-xs text-muted">
            {hiddenCount} {hiddenCount === 1 ? "úkol je skrytý" : hiddenCount < 5 ? "úkoly jsou skryté" : "úkolů je skrytých"} vypnutou vrstvou.
          </p>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="flex flex-col gap-1"
      >
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Nový úkol na {formatWithWeekday(day.iso, false)}</span>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Přidat vlastní úkol"
              maxLength={200}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "add-task-err" : undefined}
              className="input !min-h-11 text-sm"
            />
          </label>
          <button type="submit" disabled={pending} className="btn btn-primary !px-3.5 text-sm">
            <Icon name="plus" size={18} className="sm:hidden" />
            <span className="max-sm:sr-only">Přidat</span>
          </button>
        </div>
        {error ? (
          <p id="add-task-err" role="alert" className="field-error">
            {error}
          </p>
        ) : null}
      </form>

      <Link href={`/denik?datum=${day.iso}`} className="btn btn-secondary text-sm">
        Zapsat tento den do deníku
      </Link>

      {editing ? <EditTaskSheet task={editing} onClose={() => setEditing(null)} /> : null}
    </aside>
  );
}

function EditTaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [date, setDate] = useState(task.date);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const save = () =>
    startTransition(async () => {
      setError(null);
      const res = await updateOwnTask(task.id, date, title);
      if ("error" in res) return setError(res.error);
      onClose();
      if (date.slice(0, 7) !== task.date.slice(0, 7)) router.push(`/kalendar?mesic=${date.slice(0, 7)}&den=${date}`, { scroll: false });
    });

  const remove = () =>
    startTransition(async () => {
      setError(null);
      const res = await deleteOwnTask(task.id);
      if ("error" in res) return setError(res.error);
      onClose();
    });

  return (
    <Sheet
      open
      onClose={onClose}
      title="Upravit úkol"
      footer={
        confirmDelete ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-sm font-semibold">Opravdu smazat tento úkol?</span>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(false)} disabled={pending}>
              Ponechat
            </button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={pending}>
              <Icon name="trash" size={18} />
              Smazat
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="btn btn-ghost !px-2 text-danger" onClick={() => setConfirmDelete(true)} disabled={pending}>
              <Icon name="trash" size={18} />
              Smazat
            </button>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={pending}>
                Zrušit
              </button>
              <button type="submit" form="edit-task-form" className="btn btn-primary" disabled={pending}>
                Uložit
              </button>
            </div>
          </div>
        )
      }
    >
      <form
        id="edit-task-form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="flex flex-col gap-4"
      >
        <div>
          <label htmlFor="edit-task-title" className="field-label">
            Co udělat
          </label>
          <input id="edit-task-title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="edit-task-date" className="field-label">
            Datum
          </label>
          <input id="edit-task-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        {error ? (
          <p role="alert" className="field-error">
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  );
}
