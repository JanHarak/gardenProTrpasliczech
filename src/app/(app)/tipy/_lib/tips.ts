import type { Json } from "@/lib/supabase/database.types";
import type { Tip } from "@/lib/types";

/** Topics (tips.topic check constraint) → Czech label and badge colours (design A-tipy). */
export const TOPICS = {
  sowing: { label: "Výsev a sadba", bg: "var(--type-sow-bg)", fg: "var(--type-sow-fg)" },
  care: { label: "Péče a zálivka", bg: "var(--type-care-bg)", fg: "var(--type-care-fg)" },
  protection: { label: "Ochrana bez chemie", bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)" },
  wintering: { label: "Zazimování", bg: "var(--type-care-bg)", fg: "var(--color-frost)" },
  harvest: { label: "Sklizeň a uskladnění", bg: "var(--type-harvest-bg)", fg: "var(--type-harvest-fg)" },
  compost: { label: "Kompost a půda", bg: "var(--type-work-bg)", fg: "var(--type-work-fg)" },
} as const;

export type TopicKey = keyof typeof TOPICS;
export const TOPIC_KEYS = Object.keys(TOPICS) as TopicKey[];

/** URL slugs for the topic filter (Czech, readable) */
export const TOPIC_SLUGS: Record<TopicKey, string> = {
  sowing: "vysev",
  care: "pece",
  protection: "ochrana",
  wintering: "zazimovani",
  harvest: "sklizen",
  compost: "kompost",
};

export function topicFromSlug(slug: string | undefined): TopicKey | null {
  if (!slug) return null;
  return (TOPIC_KEYS.find((k) => TOPIC_SLUGS[k] === slug) ?? null) as TopicKey | null;
}

export function topicInfo(topic: string) {
  return TOPICS[topic as TopicKey] ?? { label: topic, bg: "var(--color-segment)", fg: "var(--color-ink-soft)" };
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** [11,12,1,2] → "XI–II"; [4,5] → "IV–V"; [] → "celý rok" */
export function monthsLabel(months: number[] | null | undefined): string {
  const ms = [...new Set(months ?? [])].filter((m) => m >= 1 && m <= 12);
  if (!ms.length || ms.length === 12) return "celý rok";
  const set = new Set(ms);
  // find the start of a run (month whose predecessor is not in the set)
  const starts = ms.filter((m) => !set.has(m === 1 ? 12 : m - 1)).sort((a, b) => a - b);
  const runs = starts.map((s) => {
    let e = s;
    while (set.has(e === 12 ? 1 : e + 1) && (e === 12 ? 1 : e + 1) !== s) e = e === 12 ? 1 : e + 1;
    return s === e ? ROMAN[s - 1] : `${ROMAN[s - 1]}–${ROMAN[e - 1]}`;
  });
  return runs.length ? runs.join(", ") : ms.map((m) => ROMAN[m - 1]).join(", ");
}

export function readLabel(minutes: number) {
  return `${minutes} min čtení`;
}

/** tips.steps is jsonb: ["…"] or [{ title?, text }] */
export function tipSteps(steps: Json): string[] {
  if (!Array.isArray(steps)) return [];
  return steps
    .map((s) => {
      if (typeof s === "string") return s;
      if (s && typeof s === "object" && !Array.isArray(s)) {
        const o = s as Record<string, unknown>;
        const title = typeof o.title === "string" ? o.title : "";
        const text = typeof o.text === "string" ? o.text : "";
        return [title, text].filter(Boolean).join(": ");
      }
      return "";
    })
    .filter(Boolean);
}

export type WeatherTrigger = "frost" | "drought" | "storm" | "heat";

export const TRIGGER_REASON: Record<WeatherTrigger, string> = {
  frost: "podle předpovědi hrozí mráz",
  drought: "půda vysychá a déšť je v nedohlednu",
  storm: "předpověď hlásí bouřky nebo silný vítr",
  heat: "přichází vedro",
};

export type TipContext = {
  month: number;
  triggers: Set<WeatherTrigger>;
  cropNames: Map<number, string>; // crops the user grows (crop_pk → name)
};

/** Score for "Pro vás teď": weather trigger > my crops > current month. */
export function tipScore(t: Pick<Tip, "weather_trigger" | "crop_pks" | "months">, c: TipContext): number {
  let s = 0;
  const trig = t.weather_trigger as WeatherTrigger | null;
  if (trig && c.triggers.has(trig)) s += 100;
  if (t.crop_pks.some((pk) => c.cropNames.has(pk))) s += 20;
  if (t.months.includes(c.month)) s += 10;
  else if (t.months.length === 0) s += 2;
  return s;
}

/** "Proč vám: …" sentence */
export function tipReason(t: Pick<Tip, "weather_trigger" | "crop_pks" | "months">, c: TipContext, monthLoc: string): string {
  const parts: string[] = [];
  const trig = t.weather_trigger as WeatherTrigger | null;
  const mine = t.crop_pks.map((pk) => c.cropNames.get(pk)).filter(Boolean) as string[];
  if (mine.length) parts.push(`pěstujete ${mine.slice(0, 2).join(" a ")}`);
  if (trig && c.triggers.has(trig)) parts.push(TRIGGER_REASON[trig]);
  if (!parts.length) {
    if (t.months.includes(c.month)) return `Sezónní tip, teď v ${monthLoc} je na to správný čas.`;
    return "Obecná rada, která se hodí kdykoli.";
  }
  const s = parts.join(" a ");
  return s.charAt(0).toLocaleUpperCase("cs-CZ") + s.slice(1) + ".";
}

/** Stable "Tip dne": best-scoring tips, rotated by day of year. */
export function pickTipOfDay<T extends Pick<Tip, "weather_trigger" | "crop_pks" | "months">>(tips: T[], c: TipContext, todayIso: string): T | null {
  if (!tips.length) return null;
  const scored = tips.map((t) => ({ t, s: tipScore(t, c) }));
  const top = Math.max(...scored.map((x) => x.s));
  const best = scored.filter((x) => x.s === top).map((x) => x.t);
  const day = Math.floor(Date.parse(todayIso + "T12:00:00Z") / 86_400_000);
  return best[day % best.length];
}
