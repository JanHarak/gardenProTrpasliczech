"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { ITEM_KINDS } from "@/lib/labels";
import { SEASON_LABELS } from "@/lib/dates";
import type { ItemKind, Season } from "@/lib/types";
import { dismissSetup, loadCropContext, syncPlan } from "../actions";
import { AERIAL_LABEL, AERIAL_OPACITY, aerialUnderlay, nextAerialLevel, parseOrigin, type AerialLevel } from "../_lib/aerial";
import { estimatePlants } from "../_lib/crops";
import { findFreeSpot, formatDims, area, resizeFootprint, rotateItem, rotateTo, round2, type Rect } from "../_lib/geometry";
import { buildRelMap, computeWarnings, plantingsFor } from "../_lib/rules";
import type { CropInfo, DiaryEntry, NeighborRel, PlanItem, PlanPlanting, PlanSnapshot, SyncInput, Tool } from "../_lib/types";
import { DetailPanel } from "./DetailPanel";
import { Library } from "./Library";
import { ObjectList } from "./ObjectList";
import { PlanCanvas } from "./PlanCanvas";

const Planner3D = dynamic(() => import("./Planner3D"), {
  ssr: false,
  loading: () => <p className="flex h-full items-center justify-center text-sm text-muted">Načítám 3D zobrazení…</p>,
});

export type GardenInfo = {
  id: string;
  name: string;
  width: number;
  length: number;
  northRotation: number;
  boundaryApproximate: boolean;
  setupDismissed: boolean;
  outline: unknown;
  /** WGS 84 of the plan's top-left corner (gardens from the cadastre) */
  origin: unknown;
};

type Props = {
  garden: GardenInfo;
  initialItems: PlanItem[];
  initialPlantings: PlanPlanting[];
  crops: CropInfo[];
  rels: NeighborRel[];
  commonCropPks: number[];
  diary: DiaryEntry[];
  currentYear: number;
  currentSeason: Season;
  pendingCropPk: number | null;
  /** Viewer of a shared garden: the plan is shown but cannot be changed. */
  readOnly?: boolean;
};

type SaveState = "saved" | "dirty" | "saving" | "error";

const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
const TOOLS: { id: Tool; label: string; icon: IconName }[] = [
  { id: "select", label: "Vybrat", icon: "cursor" },
  { id: "bed", label: "Záhon", icon: "square" },
  { id: "path", label: "Cesta", icon: "path" },
  { id: "measure", label: "Měřit", icon: "ruler" },
];

function uuid() {
  return crypto.randomUUID();
}

function diff(a: PlanSnapshot, b: PlanSnapshot, gardenId: string): SyncInput | null {
  const out: SyncInput = { gardenId, upsertItems: [], deleteItemIds: [], upsertPlantings: [], deletePlantingIds: [] };
  const ai = new Map(a.items.map((i) => [i.id, JSON.stringify(i)]));
  const bi = new Set(b.items.map((i) => i.id));
  for (const it of b.items) if (ai.get(it.id) !== JSON.stringify(it)) out.upsertItems.push(it);
  for (const id of ai.keys()) if (!bi.has(id)) out.deleteItemIds.push(id);
  const ap = new Map(a.plantings.map((p) => [p.id, JSON.stringify(p)]));
  const bp = new Set(b.plantings.map((p) => p.id));
  for (const p of b.plantings) if (ap.get(p.id) !== JSON.stringify(p)) out.upsertPlantings.push(p);
  for (const id of ap.keys()) if (!bp.has(id)) out.deletePlantingIds.push(id);
  if (a.width !== b.width || a.length !== b.length) out.garden = { width_m: b.width, length_m: b.length };
  const empty = !out.garden && !out.upsertItems.length && !out.deleteItemIds.length && !out.upsertPlantings.length && !out.deletePlantingIds.length;
  return empty ? null : out;
}

export function Planner(props: Props) {
  const { garden } = props;
  const readOnly = Boolean(props.readOnly);
  const initial = useMemo<PlanSnapshot>(
    () => ({ items: props.initialItems, plantings: props.initialPlantings, width: garden.width, length: garden.length }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [plan, setPlan] = useState<PlanSnapshot>(initial);
  const planRef = useRef(plan);
  const past = useRef<PlanSnapshot[]>([]);
  const future = useRef<PlanSnapshot[]>([]);
  const gestureBase = useRef<PlanSnapshot | null>(null);
  const [histLen, setHistLen] = useState({ past: 0, future: 0 });

  const [crops, setCrops] = useState(() => new Map(props.crops.map((c) => [c.crop_pk, c])));
  const [rels, setRels] = useState<NeighborRel[]>(props.rels);
  const loadedRelPks = useRef(new Set<number>(props.initialPlantings.map((p) => p.crop_pk).concat(props.pendingCropPk ? [props.pendingCropPk] : [])));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [shadows, setShadows] = useState(false);
  const origin = useMemo(() => parseOrigin(garden.origin), [garden.origin]);
  const [aerialLevel, setAerialLevel] = useState<AerialLevel>(origin ? "soft" : "off");
  const aerial = useMemo(
    () => (origin && aerialLevel !== "off" ? aerialUnderlay(origin, garden.northRotation, plan.width, plan.length) : null),
    [origin, aerialLevel, garden.northRotation, plan.width, plan.length],
  );
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const [year, setYear] = useState(props.currentYear);
  const [season, setSeason] = useState<Season>(props.currentSeason);
  const [libTab, setLibTab] = useState<"obj" | "plant">(props.pendingCropPk ? "plant" : "obj");
  const [toast, setToast] = useState("");
  const [pendingCrop, setPendingCrop] = useState<CropInfo | null>(() => (props.pendingCropPk ? (props.crops.find((c) => c.crop_pk === props.pendingCropPk) ?? null) : null));
  const [guide, setGuide] = useState(!garden.setupDismissed);
  const [saveState, setSaveState] = useState<SaveState>("saved");

  // ----- history -----
  const apply = useCallback((next: PlanSnapshot, history = true) => {
    // Read-only (viewer of a shared garden): freeze the plan, so no edit, autosave or error loop.
    if (readOnly) return;
    if (history) {
      past.current.push(planRef.current);
      if (past.current.length > 100) past.current.shift();
      future.current = [];
      setHistLen({ past: past.current.length, future: 0 });
    }
    planRef.current = next;
    setPlan(next);
  }, [readOnly]);
  const update = useCallback((fn: (s: PlanSnapshot) => PlanSnapshot, history = true) => apply(fn(planRef.current), history), [apply]);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(planRef.current);
    planRef.current = prev;
    setPlan(prev);
    setHistLen({ past: past.current.length, future: future.current.length });
    setToast("Krok vrácen zpět");
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(planRef.current);
    planRef.current = next;
    setPlan(next);
    setHistLen({ past: past.current.length, future: future.current.length });
    setToast("Krok obnoven");
  }, []);

  const onGestureStart = useCallback(() => {
    gestureBase.current = planRef.current;
  }, []);
  const onGestureEnd = useCallback(() => {
    const base = gestureBase.current;
    gestureBase.current = null;
    if (base && base !== planRef.current) {
      past.current.push(base);
      future.current = [];
      setHistLen({ past: past.current.length, future: 0 });
    }
  }, []);

  // ----- autosave (debounced server action) -----
  const saved = useRef<PlanSnapshot>(initial);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inFlight.current) return;
    const target = planRef.current;
    const d = diff(saved.current, target, garden.id);
    if (!d) {
      setSaveState("saved");
      return;
    }
    inFlight.current = true;
    setSaveState("saving");
    try {
      const res = await syncPlan(d);
      if ("error" in res) throw new Error(res.error);
      saved.current = target;
      inFlight.current = false;
      if (planRef.current !== target) void flushRef.current();
      else setSaveState("saved");
    } catch {
      inFlight.current = false;
      setSaveState("error");
    }
  }, [garden.id]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  useEffect(() => {
    if (plan === saved.current) return;
    setSaveState((s) => (s === "saving" ? s : "dirty"));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1200);
  }, [plan, flush]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (diff(saved.current, planRef.current, garden.id)) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [garden.id]);

  // Ctrl+Z / Ctrl+Shift+Z anywhere in the planner except text fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // ----- derived -----
  const relMap = useMemo(() => buildRelMap(rels), [rels]);
  const seasonPlantings = useMemo(() => plan.plantings.filter((p) => p.year === year && p.season === season), [plan.plantings, year, season]);
  const warnings = useMemo(() => computeWarnings(plan.items, plan.plantings, plan.width, plan.length, year, season, crops, relMap), [plan, year, season, crops, relMap]);
  const selected = plan.items.find((i) => i.id === selectedId) ?? null;
  const nPlant = plan.items.filter((i) => i.plantable).length;
  const nObj = plan.items.length - nPlant;

  const mergeCropContext = useCallback(async (pks: number[]) => {
    const missing = pks.filter((pk) => !loadedRelPks.current.has(pk));
    if (!missing.length) return;
    missing.forEach((pk) => loadedRelPks.current.add(pk));
    try {
      const ctx = await loadCropContext(missing);
      setCrops((prev) => {
        const m = new Map(prev);
        for (const c of ctx.crops) m.set(c.crop_pk, c);
        return m;
      });
      setRels((prev) => {
        const seen = new Set(prev.map((r) => `${r.a}-${r.b}-${r.relation}`));
        return prev.concat(ctx.rels.filter((r) => !seen.has(`${r.a}-${r.b}-${r.relation}`)));
      });
    } catch {
      missing.forEach((pk) => loadedRelPks.current.delete(pk));
    }
  }, []);

  // ----- item operations -----
  const nextName = (kind: ItemKind, items: PlanItem[]) => {
    const label = ITEM_KINDS[kind].label;
    const n = items.filter((i) => i.kind === kind).length;
    return kind === "bed" || n > 0 ? `${label} ${n + 1}` : label;
  };

  const newItem = (kind: ItemKind, r: Rect, items: PlanItem[]): PlanItem => ({
    id: uuid(),
    kind,
    name: nextName(kind, items),
    x: round2(r.x),
    y: round2(r.y),
    width: round2(r.w),
    length: round2(r.h),
    rotation: 0,
    plantable: ITEM_KINDS[kind].plantable,
    source: "manual",
    confirmed: true,
    needs_check: false,
  });

  const addObject = (kind: ItemKind) => {
    const d = ITEM_KINDS[kind];
    const s = planRef.current;
    const spot = findFreeSpot(d.w, d.l, s.items, s.width, s.length);
    const it = newItem(kind, { x: spot?.x ?? 0, y: spot?.y ?? 0, w: d.w, h: d.l }, s.items);
    apply({ ...s, items: [...s.items, it] });
    setSelectedId(it.id);
    setToast(spot ? `Přidáno: ${it.name}` : `Přidáno: ${it.name}. Na mapě už není volné místo, objekt se překrývá – přesuňte ho.`);
  };

  const addCustom = (name: string, w: number, l: number, plantable: boolean) => {
    const s = planRef.current;
    const W = round2(Math.min(s.width, Math.max(0.2, w)));
    const L = round2(Math.min(s.length, Math.max(0.2, l)));
    const spot = findFreeSpot(W, L, s.items, s.width, s.length);
    const it = { ...newItem("custom", { x: spot?.x ?? 0, y: spot?.y ?? 0, w: W, h: L }, s.items), name: name.trim().slice(0, 80) || "Vlastní objekt", plantable };
    apply({ ...s, items: [...s.items, it] });
    setSelectedId(it.id);
    setToast(spot ? `Přidáno: ${it.name}` : `Přidáno: ${it.name}. Na mapě už není volné místo, objekt se překrývá – přesuňte ho.`);
  };

  const onDraw = (kind: "bed" | "path", r: Rect) => {
    const s = planRef.current;
    const it = newItem(kind, r, s.items);
    apply({ ...s, items: [...s.items, it] });
    setSelectedId(it.id);
    setTool("select");
    setToast(`Přidáno: ${it.name} (${formatDims(it.width, it.length)})`);
  };

  const patchItem = (id: string, patch: Partial<PlanItem>, history = true) =>
    update((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }), history);

  const removeItem = (id: string) => {
    const it = planRef.current.items.find((i) => i.id === id);
    if (!it) return;
    update((s) => ({ ...s, items: s.items.filter((i) => i.id !== id), plantings: s.plantings.filter((p) => p.garden_item_id !== id) }));
    setSelectedId(null);
    setToast(`Odstraněno: ${it.name}. Vrátit lze tlačítkem Zpět.`);
  };

  const rotate = (id: string) => {
    const it = planRef.current.items.find((i) => i.id === id);
    if (!it) return;
    patchItem(id, rotateItem(it));
  };

  /** Free rotation: absolute angle in degrees, around the object's centre. */
  const rotateToAngle = (id: string, deg: number) => {
    const it = planRef.current.items.find((i) => i.id === id);
    if (!it) return;
    patchItem(id, rotateTo(it, deg));
  };

  const nudge = (dx: number, dy: number) => {
    if (!selectedId) return;
    const it = planRef.current.items.find((i) => i.id === selectedId);
    if (!it) return;
    patchItem(selectedId, { x: round2(it.x + dx), y: round2(it.y + dy) });
  };

  const resize = (id: string, fw: number, fh: number, history = true) => {
    const it = planRef.current.items.find((i) => i.id === id);
    if (!it) return;
    patchItem(id, resizeFootprint(it, fw, fh), history);
  };

  const setGardenSize = (w: number, l: number) => {
    update((s) => ({ ...s, width: round2(Math.min(999, Math.max(1, w))), length: round2(Math.min(999, Math.max(1, l))) }));
  };

  // ----- crops -----
  const addCrop = (item: PlanItem, crop: CropInfo) => {
    if (!item.plantable) {
      setToast(`${ITEM_KINDS[item.kind].label} není plocha k pěstování. Plodiny lze sázet jen do záhonu, vyvýšeného záhonu, skleníku nebo pařeniště.`);
      return false;
    }
    const s = planRef.current;
    const here = plantingsFor(item.id, year, season, s.plantings);
    if (here.some((p) => p.crop_pk === crop.crop_pk)) {
      setToast(`${crop.name} už tu je`);
      return false;
    }
    setCrops((prev) => (prev.has(crop.crop_pk) ? prev : new Map(prev).set(crop.crop_pk, crop)));
    const count = estimatePlants(crop, area(item) / (here.length + 1));
    const p: PlanPlanting = { id: uuid(), garden_item_id: item.id, crop_pk: crop.crop_pk, year, season, plant_count: count };
    apply({ ...s, plantings: [...s.plantings, p] });
    setToast(`Přidáno: ${crop.name} → ${item.name}`);
    void mergeCropContext([crop.crop_pk, ...here.map((h) => h.crop_pk)]);
    return true;
  };

  const removePlanting = (id: string) => update((s) => ({ ...s, plantings: s.plantings.filter((p) => p.id !== id) }));
  const setPlantCount = (id: string, n: number | null) => update((s) => ({ ...s, plantings: s.plantings.map((p) => (p.id === id ? { ...p, plant_count: n } : p)) }));

  const onSelect = (id: string | null) => {
    if (id && pendingCrop) {
      const it = planRef.current.items.find((i) => i.id === id);
      if (it && addCrop(it, pendingCrop)) setPendingCrop(null);
    }
    setSelectedId(id);
  };

  const onPickCrop = (crop: CropInfo) => {
    if (selected?.plantable) addCrop(selected, crop);
    else {
      setPendingCrop(crop);
      setToast(`Vyberte na mapě záhon, skleník nebo pařeniště pro plodinu ${crop.name}.`);
    }
  };

  const steps = [
    { done: true, label: `Rozměr pozemku ${formatDims(plan.width, plan.length)}` },
    { done: plan.items.length > 0, label: "Přidat záhony a objekty" },
    { done: plan.plantings.length > 0, label: "Osázet záhony: vyberte záhon a klepněte na plodinu" },
  ];

  const saveLabel = { saved: "Uloženo", dirty: "Neuložené změny", saving: "Ukládám…", error: "Uložení selhalo" }[saveState];
  const seasonNow = (s: Season) => s === props.currentSeason && year === props.currentYear;

  return (
    <div className="flex w-full flex-col gap-[18px] px-[clamp(16px,3vw,36px)] pt-5 pb-8 sm:pt-7">
      <header className="flex flex-wrap items-end justify-between gap-3.5">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="eyebrow">
            {garden.name} · {formatDims(plan.width, plan.length)} · {nPlant} {nPlant === 1 ? "plocha" : nPlant >= 2 && nPlant <= 4 ? "plochy" : "ploch"} k pěstování · {nObj} {nObj === 1 ? "objekt" : nObj >= 2 && nObj <= 4 ? "objekty" : "objektů"}
          </p>
          <h1 className="page-title">Plánovač zahrady</h1>
        </div>
        {readOnly ? (
          <span className="badge bg-surface-alt text-muted">Jen pro čtení</span>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <span role="status" className={`text-[13px] font-semibold ${saveState === "error" ? "text-danger" : "text-muted"}`}>
              {saveLabel}
            </span>
            <button type="button" className="btn btn-secondary px-0! size-11" aria-label="Zpět (Ctrl+Z)" title="Zpět" disabled={!histLen.past} onClick={undo}>
              <Icon name="rotate" size={18} style={{ transform: "scaleX(-1)" }} />
            </button>
            <button type="button" className="btn btn-secondary px-0! size-11" aria-label="Znovu (Ctrl+Shift+Z)" title="Znovu" disabled={!histLen.future} onClick={redo}>
              <Icon name="rotate" size={18} />
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void flush()} disabled={saveState === "saving"}>
              {saveState === "error" ? "Zkusit znovu uložit" : "Uložit plán"}
            </button>
          </div>
        )}
      </header>

      {readOnly ? (
        <p className="m-0 rounded-[14px] border border-border bg-surface px-[18px] py-3 text-sm text-muted">
          Tuto zahradu máte sdílenou jen pro čtení. Plán si můžete prohlédnout, ale nejde upravovat.
        </p>
      ) : null}

      {guide ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[14px] border border-[#D3E6D5] bg-primary-tint px-[18px] py-3.5 dark:border-border">
          <span className="text-sm font-bold text-primary-dark">Nastavení zahrady</span>
          <ol className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
            {steps.map((s, i) => (
              <li key={i} className={`inline-flex items-center gap-2 text-sm ${s.done ? "text-primary-dark" : "font-bold text-ink"}`}>
                <span className={`inline-flex size-[22px] items-center justify-center rounded-full text-xs font-bold ${s.done ? "bg-primary text-on-primary" : "border-2 border-primary text-primary"}`}>
                  {s.done ? <Icon name="check" size={12} strokeWidth={3.5} /> : i + 1}
                </span>
                {s.label}
                {s.done ? <span className="sr-only"> (hotovo)</span> : null}
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="btn btn-ghost ml-auto min-h-10! px-3!"
            onClick={() => {
              setGuide(false);
              void dismissSetup(garden.id);
            }}
          >
            Skrýt
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="toolbar" aria-label="Nástroje" className="flex flex-wrap gap-1 rounded-xl border border-border bg-surface p-1">
          {(readOnly ? TOOLS.filter((t) => t.id === "select") : TOOLS).map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={tool === t.id}
              disabled={mode === "3d" && t.id !== "select"}
              onClick={() => setTool(t.id)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[9px] border-0 px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              style={tool === t.id ? { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" } : { background: "transparent", color: "var(--color-ink-soft)" }}
            >
              <Icon name={t.icon} size={16} />
              {t.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={shadows}
            disabled={mode === "3d"}
            onClick={() => setShadows((v) => !v)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[9px] border-0 px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            style={shadows ? { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" } : { background: "transparent", color: "var(--color-ink-soft)" }}
          >
            <Icon name="shade" size={16} />
            Stín
          </button>
          <button
            type="button"
            aria-pressed={aerialLevel !== "off"}
            disabled={mode === "3d" || !origin}
            title={origin ? "Letecký snímek pod plánem: vypnuto, jemně, výrazně" : "Letecký snímek je k dispozici pro zahradu založenou z katastru"}
            onClick={() => setAerialLevel(nextAerialLevel)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[9px] border-0 px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            style={aerialLevel !== "off" ? { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" } : { background: "transparent", color: "var(--color-ink-soft)" }}
          >
            <Icon name="map" size={16} />
            Snímek: {AERIAL_LABEL[aerialLevel]}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-xl border border-border bg-surface p-1" role="group" aria-label="Rok">
            <button type="button" className="flex size-10 cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent text-ink" aria-label="Předchozí rok" onClick={() => setYear((y) => y - 1)}>
              <Icon name="chevronLeft" size={18} />
            </button>
            <span className="min-w-12 text-center text-sm font-bold" aria-live="polite">
              {year}
            </span>
            <button type="button" className="flex size-10 cursor-pointer items-center justify-center rounded-[9px] border-0 bg-transparent text-ink" aria-label="Další rok" onClick={() => setYear((y) => y + 1)}>
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
          <div role="group" aria-label="Roční období" className="inline-flex flex-wrap rounded-xl border border-border bg-surface p-1">
            {SEASONS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={season === s}
                onClick={() => setSeason(s)}
                className="min-h-10 cursor-pointer rounded-[9px] border-0 px-3 text-sm font-semibold"
                style={season === s ? { background: "var(--color-primary)", color: "var(--color-on-primary)" } : { background: "transparent", color: "var(--color-ink-soft)" }}
              >
                {SEASON_LABELS[s]}
                {seasonNow(s) ? " · teď" : ""}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Zobrazení" className="inline-flex rounded-xl border border-border bg-surface p-1">
            {(["2d", "3d"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  if (m === "3d") setTool("select");
                }}
                className="min-h-10 min-w-[52px] cursor-pointer rounded-[9px] border-0 text-sm font-bold"
                style={mode === m ? { background: "var(--color-primary)", color: "var(--color-on-primary)" } : { background: "transparent", color: "var(--color-ink-soft)" }}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {pendingCrop ? (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3 text-sm text-warning-text">
          <Icon name="info" size={18} />
          <span className="flex-1">
            Klepněte na záhon, skleník nebo pařeniště, kam chcete umístit plodinu <strong>{pendingCrop.name}</strong> ({SEASON_LABELS[season].toLocaleLowerCase("cs-CZ")} {year}).
          </span>
          <button type="button" className="btn btn-secondary min-h-10!" onClick={() => setPendingCrop(null)}>
            Zrušit
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-stretch gap-[18px]">
        <section aria-label="Mapa zahrady" className="flex min-w-0 flex-[999_1_460px] flex-col gap-3">
          <div className="relative h-[clamp(300px,55vh,620px)] overflow-hidden rounded-2xl border border-border bg-surface">
            {mode === "2d" ? (
              <PlanCanvas
                items={plan.items}
                seasonPlantings={seasonPlantings}
                crops={crops}
                width={plan.width}
                length={plan.length}
                northRotation={garden.northRotation}
                season={season}
                outline={garden.outline}
                selectedId={selectedId}
                warnings={warnings}
                tool={tool}
                shadows={shadows}
                aerial={aerial}
                aerialOpacity={AERIAL_OPACITY[aerialLevel]}
                onSelect={onSelect}
                onGestureStart={onGestureStart}
                onGestureEnd={onGestureEnd}
                onLiveMove={(id, x, y) => patchItem(id, { x, y }, false)}
                onLivePatch={(id, patch) => patchItem(id, patch, false)}
                onDraw={onDraw}
                onNudge={nudge}
                onRotate={() => selectedId && rotate(selectedId)}
                onRotateBy={(d) => {
                  const it = selectedId ? planRef.current.items.find((i) => i.id === selectedId) : null;
                  if (it) rotateToAngle(it.id, it.rotation + d);
                }}
                onDelete={() => selectedId && removeItem(selectedId)}
              />
            ) : (
              <Planner3D items={plan.items} width={plan.width} length={plan.length} northRotation={garden.northRotation} season={season} selectedId={selectedId} onSelect={onSelect} />
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span>1 čtverec = 1 m · tažením posunete, rohem změníte velikost, kroužkem nad objektem otočíte (se Shiftem jemně)</span>
            <span>Tečky = počet rostlin podle doporučeného sponu</span>
          </div>

          <Library
            tab={libTab}
            onTab={setLibTab}
            toast={toast}
            selected={selected}
            initialCrops={props.commonCropPks.map((pk) => crops.get(pk)).filter((c): c is CropInfo => !!c)}
            onAddObject={addObject}
            onAddCustom={addCustom}
            onPickCrop={onPickCrop}
          />

          <ObjectList
            items={plan.items}
            seasonPlantings={seasonPlantings}
            crops={crops}
            warnings={warnings}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </section>

        <DetailPanel
          garden={garden}
          plan={plan}
          selected={selected}
          crops={crops}
          warnings={warnings}
          relMap={relMap}
          year={year}
          season={season}
          diary={props.diary}
          onRename={(id, name) => patchItem(id, { name })}
          onPlantable={(id, plantable) => patchItem(id, { plantable })}
          onResize={(id, w, h) => resize(id, w, h)}
          onMoveTo={(id, x, y) => patchItem(id, { x: round2(x), y: round2(y) })}
          onRotate={rotate}
          onRotateTo={rotateToAngle}
          onRemove={removeItem}
          onConfirm={(id) => patchItem(id, { confirmed: true, needs_check: false })}
          onRemovePlanting={removePlanting}
          onPlantCount={setPlantCount}
          onGardenSize={setGardenSize}
          onSelect={setSelectedId}
          onOpenCrops={() => setLibTab("plant")}
        />
      </div>
    </div>
  );
}
