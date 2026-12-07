import type { Task } from "@/lib/types";

/**
 * Calendar layers (docs: Práce, Výsev a výsadba, Sklizeň, Moje úkoly, Počasí,
 * Svátky a jmeniny, Fáze Měsíce, Lunární doporučení) plus "Moje plodiny"
 * (tasks derived from the user's crops).
 *
 * Stored in preferences.calendar_layers as the list of enabled keys. The DB
 * default predates the "crops" layer, so that one is stored inverted
 * ("no_crops" = switched off) to keep it on for existing users.
 */
export type LayerKey = "work" | "sow" | "harvest" | "crops" | "mine" | "weather" | "holidays" | "moon" | "lunar";

export const ALL_LAYER_KEYS = ["work", "sow", "harvest", "no_crops", "mine", "weather", "holidays", "moon", "lunar"] as const;

export const LAYERS: { key: LayerKey; label: string; dot: string }[] = [
  { key: "work", label: "Práce", dot: "var(--color-primary)" },
  { key: "sow", label: "Výsev a výsadba", dot: "#7FB069" },
  { key: "harvest", label: "Sklizeň", dot: "#C2410C" },
  { key: "crops", label: "Moje plodiny", dot: "#B7791F" },
  { key: "mine", label: "Moje úkoly", dot: "#6D4BA8" },
  { key: "weather", label: "Počasí", dot: "#2B5FA0" },
  { key: "holidays", label: "Svátky a jmeniny", dot: "var(--color-holiday)" },
  { key: "moon", label: "Fáze Měsíce", dot: "#B59B3B" },
  { key: "lunar", label: "Lunární doporučení", dot: "#8B6FB8" },
];

export type LayerState = Record<LayerKey, boolean>;

export function layersFromPrefs(stored: string[] | null | undefined): LayerState {
  const s = new Set(stored ?? []);
  return {
    work: s.has("work"),
    sow: s.has("sow"),
    harvest: s.has("harvest"),
    crops: !s.has("no_crops"),
    mine: s.has("mine"),
    weather: s.has("weather"),
    holidays: s.has("holidays"),
    moon: s.has("moon"),
    lunar: s.has("lunar"),
  };
}

export function layersToPrefs(l: LayerState): string[] {
  const out: string[] = [];
  for (const k of ["work", "sow", "harvest", "mine", "weather", "holidays", "moon", "lunar"] as const) if (l[k]) out.push(k);
  if (!l.crops) out.push("no_crops");
  return out;
}

/** Whether a task is visible with the given layers. */
export function taskVisible(t: Pick<Task, "type" | "source">, l: LayerState): boolean {
  if (t.source === "custom") return l.mine;
  if (t.source === "weather") return l.weather;
  const typeOn = t.type === "sow" ? l.sow : t.type === "harvest" ? l.harvest : l.work;
  if (t.source === "crop") return typeOn && l.crops;
  return typeOn;
}

/** Chip colours + layer label for a task. */
export function taskStyle(t: Pick<Task, "type" | "source">): { label: string; bg: string; fg: string; dot: string } {
  if (t.source === "custom") return { label: "Můj úkol", bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)", dot: "#6D4BA8" };
  if (t.source === "weather") return { label: "Počasí", bg: "var(--type-care-bg)", fg: "var(--type-care-fg)", dot: "#2B5FA0" };
  if (t.type === "sow") return { label: "Výsev a výsadba", bg: "var(--type-sow-bg)", fg: "var(--type-sow-fg)", dot: "#7FB069" };
  if (t.type === "harvest") return { label: "Sklizeň", bg: "var(--type-harvest-bg)", fg: "var(--type-harvest-fg)", dot: "#C2410C" };
  if (t.type === "care") return { label: "Péče", bg: "var(--type-care-bg)", fg: "var(--type-care-fg)", dot: "var(--color-primary)" };
  if (t.type === "observe") return { label: "Pozorování", bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)", dot: "var(--color-primary)" };
  return { label: "Práce", bg: "var(--type-work-bg)", fg: "var(--type-work-fg)", dot: "var(--color-primary)" };
}
