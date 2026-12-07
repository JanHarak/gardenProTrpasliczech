import type { LunarAdvice } from "@/lib/moon";

/** Serializable per-day data for the month grid and the day panel. */
export type DayInfo = {
  iso: string;
  holiday: string | null;
  nameday: string | null;
  /** "Svátek má Zina" / holiday name / "" */
  nameLine: string;
  /** principal phase on this exact day (icon in the grid) */
  moonPrincipal: "new" | "first_quarter" | "full" | "last_quarter" | null;
  /** "Úplněk", "Dorůstající Měsíc", … */
  moonLabel: string;
  lunar: LunarAdvice;
  weather: { max: string; min: string; label: string; frost: boolean } | null;
  alerts: { title: string; advice: string }[];
};
