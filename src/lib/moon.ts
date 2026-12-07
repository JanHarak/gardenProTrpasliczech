import { parseISO } from "./dates";

/**
 * Moon phase from the synodic month (29.530588853 days), accurate to about
 * a day, as in the prototype. Production may swap in an astronomy library;
 * results can be precomputed (docs/podklady.md, "Fáze Měsíce").
 */
const SYNODIC = 29.530588853;
/** Known new moon: 2000-01-06 18:14 UTC */
const REF_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

export type MoonPhaseKey = "new" | "waxing_crescent" | "first_quarter" | "waxing_gibbous" | "full" | "waning_gibbous" | "last_quarter" | "waning_crescent";

export const MOON_LABELS: Record<MoonPhaseKey, string> = {
  new: "Nov",
  waxing_crescent: "Dorůstající srpek",
  first_quarter: "První čtvrť",
  waxing_gibbous: "Dorůstající Měsíc",
  full: "Úplněk",
  waning_gibbous: "Ubývající Měsíc",
  last_quarter: "Poslední čtvrť",
  waning_crescent: "Ubývající srpek",
};

/** Age of the moon in days (0 … 29.53) at local noon of the ISO date */
export function moonAge(iso: string): number {
  const d = parseISO(iso);
  const t = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 11);
  const age = ((t - REF_NEW_MOON) / 86_400_000) % SYNODIC;
  return age < 0 ? age + SYNODIC : age;
}

/** Illuminated fraction 0 … 1 */
export function moonIllumination(iso: string): number {
  return (1 - Math.cos((2 * Math.PI * moonAge(iso)) / SYNODIC)) / 2;
}

export function isWaxing(iso: string): boolean {
  return moonAge(iso) < SYNODIC / 2;
}

export function moonPhase(iso: string): MoonPhaseKey {
  const a = moonAge(iso);
  const p = a / SYNODIC;
  if (p < 0.0339 || p >= 0.9661) return "new";
  if (p < 0.2161) return "waxing_crescent";
  if (p < 0.2839) return "first_quarter";
  if (p < 0.4661) return "waxing_gibbous";
  if (p < 0.5339) return "full";
  if (p < 0.7161) return "waning_gibbous";
  if (p < 0.7839) return "last_quarter";
  return "waning_crescent";
}

/**
 * The single day closest to each principal phase (new, quarters, full),
 * so the calendar shows one icon per event, not a 2-day band.
 */
export function principalPhaseOn(iso: string): "new" | "first_quarter" | "full" | "last_quarter" | null {
  const targets = [
    { key: "new" as const, at: 0 },
    { key: "first_quarter" as const, at: SYNODIC / 4 },
    { key: "full" as const, at: SYNODIC / 2 },
    { key: "last_quarter" as const, at: (3 * SYNODIC) / 4 },
  ];
  const a = moonAge(iso);
  for (const t of targets) {
    let diff = a - t.at;
    if (diff > SYNODIC / 2) diff -= SYNODIC;
    if (diff < -SYNODIC / 2) diff += SYNODIC;
    if (diff >= -0.5 && diff < 0.5) return t.key;
  }
  return null;
}

/**
 * Traditional lunar-calendar recommendation. Not scientifically verified:
 * the UI must label it "podle lunárního kalendáře" and keep the layer
 * switchable. The client will supply the definitive rules with the crop data.
 * Rule set used until then (common Czech folk practice):
 *   - waxing moon: sowing and planting of crops grown for above-ground parts
 *   - waning moon: root crops, harvest for storage, pruning
 *   - 1 day around new and full moon: rest (no sowing)
 */
export type LunarAdvice = { kind: "sow_above" | "sow_roots" | "harvest_prune" | "rest"; label: string };

export function lunarAdvice(iso: string): LunarAdvice {
  const a = moonAge(iso);
  if (a < 1 || a > SYNODIC - 1 || Math.abs(a - SYNODIC / 2) < 1) return { kind: "rest", label: "Den odpočinku" };
  if (a < SYNODIC / 2) return { kind: "sow_above", label: "Výsev a výsadba nadzemních plodin" };
  if (a < (3 * SYNODIC) / 4) return { kind: "sow_roots", label: "Výsev a výsadba kořenové zeleniny" };
  return { kind: "harvest_prune", label: "Sklizeň k uskladnění a řez" };
}
